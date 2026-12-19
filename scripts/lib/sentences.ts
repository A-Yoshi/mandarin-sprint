/** Match Tatoeba sentences to words so each sentence teaches exactly one new word. */
import { isHan } from './script';

export interface SentenceCandidate {
  id: number;
  text: string;
  author: string;
  english: { id: number; text: string; author: string };
  tokens: string[];
}

export interface MatchedSentence extends SentenceCandidate {
  target: string;
  /** Han characters only. */
  length: number;
}

export interface MatchOptions {
  minLength: number;
  maxLength: number;
  perWord: number;
}

export function hanLength(text: string): number {
  let n = 0;
  for (const ch of text) if (isHan(ch)) n++;
  return n;
}

/**
 * For each word in teaching order, pick up to `perWord` sentences where the
 * word appears and every other word was taught earlier. Each sentence is used
 * once. Preference: length near 7 characters, then shorter English.
 */
export function matchSentences(
  order: string[],
  candidates: SentenceCandidate[],
  opts: MatchOptions,
): Map<string, MatchedSentence[]> {
  const index = new Map(order.map((w, i) => [w, i]));
  const byTarget = new Map<string, MatchedSentence[]>();
  for (const c of candidates) {
    const len = hanLength(c.text);
    if (len < opts.minLength || len > opts.maxLength) continue;
    let max = -1;
    let ok = true;
    for (const t of c.tokens) {
      if (![...t].some(isHan)) continue;
      const i = index.get(t);
      if (i === undefined) {
        ok = false;
        break;
      }
      max = Math.max(max, i);
    }
    if (!ok || max < 0) continue;
    const target = order[max]!;
    const list = byTarget.get(target) ?? [];
    list.push({ ...c, target, length: len });
    byTarget.set(target, list);
  }
  const out = new Map<string, MatchedSentence[]>();
  for (const [target, list] of byTarget) {
    list.sort(
      (a, b) =>
        Math.abs(a.length - 7) - Math.abs(b.length - 7) ||
        a.english.text.length - b.english.text.length ||
        a.id - b.id,
    );
    // Avoid near-duplicates (same text apart from punctuation).
    const seen = new Set<string>();
    const picked: MatchedSentence[] = [];
    for (const s of list) {
      const key = [...s.text].filter(isHan).join('');
      if (seen.has(key)) continue;
      seen.add(key);
      picked.push(s);
      if (picked.length >= opts.perWord) break;
    }
    out.set(target, picked);
  }
  return out;
}

/**
 * Extra example sentences for each word: sentences that contain the word and
 * whose words are all taught on the same day or earlier (`dayOf`). Words of
 * one day are learned together, so these are usable by the end of that day.
 * Returns up to `perWord` candidates per word, best first.
 */
export function exampleSentences(
  order: string[],
  dayOf: (word: string) => number,
  candidates: SentenceCandidate[],
  opts: MatchOptions,
): Map<string, MatchedSentence[]> {
  const index = new Map(order.map((w, i) => [w, i]));
  const byWord = new Map<string, MatchedSentence[]>();
  for (const c of candidates) {
    const len = hanLength(c.text);
    if (len < opts.minLength || len > opts.maxLength) continue;
    const words: string[] = [];
    let ok = true;
    for (const t of c.tokens) {
      if (![...t].some(isHan)) continue;
      if (!index.has(t)) {
        ok = false;
        break;
      }
      if (!words.includes(t)) words.push(t);
    }
    if (!ok || words.length === 0) continue;
    const target = words.reduce((a, b) => (index.get(b)! > index.get(a)! ? b : a));
    const sentenceDay = dayOf(target);
    for (const w of words) {
      if (dayOf(w) < sentenceDay) continue; // only usable once the sentence's last word is taught
      const list = byWord.get(w) ?? [];
      list.push({ ...c, target, length: len });
      byWord.set(w, list);
    }
  }
  for (const [w, list] of byWord) {
    list.sort(
      (a, b) =>
        Math.abs(a.length - 7) - Math.abs(b.length - 7) ||
        a.english.text.length - b.english.text.length ||
        a.id - b.id,
    );
    const seen = new Set<string>();
    byWord.set(
      w,
      list
        .filter((s) => {
          const key = [...s.text].filter(isHan).join('');
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        })
        .slice(0, opts.perWord),
    );
  }
  return byWord;
}
