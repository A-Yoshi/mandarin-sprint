/** Simplified vs traditional detection, using the CC-CEDICT headwords. */
import type { CedictEntry } from './cedict';

export function isHan(ch: string): boolean {
  return /\p{Script=Han}/u.test(ch);
}

/** Characters that only ever appear in traditional headwords. */
export function traditionalOnlyChars(entries: Iterable<CedictEntry[]>): Set<string> {
  const simp = new Set<string>();
  const trad = new Set<string>();
  for (const list of entries) {
    for (const e of list) {
      for (const ch of e.simplified) simp.add(ch);
      for (const ch of e.traditional) trad.add(ch);
    }
  }
  return new Set([...trad].filter((ch) => !simp.has(ch)));
}

/** True if the text contains no traditional-only characters. */
export function isSimplified(text: string, tradOnly: Set<string>): boolean {
  for (const ch of text) if (tradOnly.has(ch)) return false;
  return true;
}
