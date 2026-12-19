/**
 * Forgiving syllable-by-syllable comparison of what a speech recogniser heard
 * with what the learner meant to say. Recognisers guess whole words, so a
 * wrong tone usually shows up as a different word (or not at all): the tone
 * part is a weak signal and the UI says so.
 */
import type { Syllable } from '../../lib/pinyin';

export type SyllableMatch = 'match' | 'tone' | 'close' | 'miss';

export interface SyllableResult {
  target: Syllable;
  heard: Syllable | null;
  match: SyllableMatch;
}

const INITIALS = [
  'zh',
  'ch',
  'sh',
  'b',
  'p',
  'm',
  'f',
  'd',
  't',
  'n',
  'l',
  'g',
  'k',
  'h',
  'j',
  'q',
  'x',
  'r',
  'z',
  'c',
  's',
  'y',
  'w',
];

/** Splits a toneless syllable into initial and final ("zhang" → ["zh", "ang"]). */
export function splitSyllable(base: string): [string, string] {
  const ini = INITIALS.find((i) => base.startsWith(i) && base.length > i.length) ?? '';
  return [ini, base.slice(ini.length)];
}

export const MATCH_SCORE: Record<SyllableMatch, number> = {
  match: 1,
  tone: 0.7,
  close: 0.4,
  miss: 0,
};

function classify(target: Syllable, heard: Syllable): SyllableMatch {
  if (target.base === heard.base) return target.tone === heard.tone ? 'match' : 'tone';
  const [ti, tf] = splitSyllable(target.base);
  const [hi, hf] = splitSyllable(heard.base);
  return ti === hi || tf === hf ? 'close' : 'miss';
}

/**
 * Aligns heard syllables to target ones (longest common run of toneless
 * syllables, then position), so an extra or missing word doesn't shift
 * every later syllable into a miss.
 */
export function compareSyllables(
  target: readonly Syllable[],
  heard: readonly (Syllable | null)[],
): { results: SyllableResult[]; score: number } {
  const n = target.length;
  const m = heard.length;
  const lcs: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--)
    for (let j = m - 1; j >= 0; j--)
      lcs[i]![j] =
        heard[j] && heard[j]!.base === target[i]!.base
          ? lcs[i + 1]![j + 1]! + 1
          : Math.max(lcs[i + 1]![j]!, lcs[i]![j + 1]!);
  const pairs: (Syllable | null)[] = new Array<Syllable | null>(n).fill(null);
  const used = new Set<number>();
  for (let i = 0, j = 0; i < n && j < m;) {
    if (heard[j] && heard[j]!.base === target[i]!.base) {
      pairs[i] = heard[j]!;
      used.add(j);
      i++;
      j++;
    } else if (lcs[i + 1]![j]! >= lcs[i]![j + 1]!) i++;
    else j++;
  }
  // Unmatched targets take the unmatched heard syllable in the same slot, if any.
  const free = heard.map((h, j) => (used.has(j) ? null : h));
  const results = target.map((t, i) => {
    const h = pairs[i] ?? free[i] ?? null;
    return { target: t, heard: h, match: h ? classify(t, h) : ('miss' as const) };
  });
  const score = n ? results.reduce((s, r) => s + MATCH_SCORE[r.match], 0) / n : 0;
  return { results, score };
}
