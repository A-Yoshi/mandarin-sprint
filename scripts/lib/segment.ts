/**
 * Dictionary-based word segmentation. Dynamic programming over Han runs:
 * fewest tokens wins; ties prefer tokens that are in `preferred` (our word
 * list) and then longer earlier tokens. Non-Han text becomes its own tokens.
 */
import { isHan } from './script';

export interface SegmentOptions {
  maxWordLength?: number;
  /** Words to prefer (e.g. the learner's word list). */
  preferred?: Set<string>;
}

export function segment(text: string, dict: Set<string>, opts: SegmentOptions = {}): string[] {
  const maxLen = opts.maxWordLength ?? 6;
  const preferred = opts.preferred ?? new Set<string>();
  const chars = [...text];
  const tokens: string[] = [];
  let i = 0;
  while (i < chars.length) {
    if (!isHan(chars[i]!)) {
      let j = i;
      while (j < chars.length && !isHan(chars[j]!)) j++;
      for (const t of chars.slice(i, j).join('').split(/(\s+)/))
        if (t.trim()) tokens.push(...splitPunct(t));
      i = j;
      continue;
    }
    let j = i;
    while (j < chars.length && isHan(chars[j]!)) j++;
    tokens.push(...segmentRun(chars.slice(i, j), dict, preferred, maxLen));
    i = j;
  }
  return tokens;
}

function splitPunct(s: string): string[] {
  return s.match(/[\p{L}\p{N}]+|[^\p{L}\p{N}]/gu) ?? [];
}

function segmentRun(
  chars: string[],
  dict: Set<string>,
  preferred: Set<string>,
  maxLen: number,
): string[] {
  const n = chars.length;
  // best[i] = [tokenCount, -preferredCount] for the suffix starting at i
  const cost: [number, number][] = Array.from({ length: n + 1 }, () => [Infinity, 0]);
  const next: number[] = new Array(n + 1).fill(n);
  cost[n] = [0, 0];
  for (let i = n - 1; i >= 0; i--) {
    for (let len = Math.min(maxLen, n - i); len >= 1; len--) {
      const w = chars.slice(i, i + len).join('');
      if (len > 1 && !dict.has(w)) continue;
      const rest = cost[i + len]!;
      const c: [number, number] = [rest[0] + 1, rest[1] - (preferred.has(w) ? 1 : 0)];
      const cur = cost[i]!;
      if (c[0] < cur[0] || (c[0] === cur[0] && c[1] < cur[1])) {
        cost[i] = c;
        next[i] = i + len;
      }
    }
  }
  const out: string[] = [];
  for (let i = 0; i < n; i = next[i]!) out.push(chars.slice(i, next[i]).join(''));
  return out;
}
