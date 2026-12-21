/**
 * Turns hand-written course Chinese (mission dialogues, reading passages)
 * into tokens and pinyin, using only words taught by a given day.
 */
import { segment } from './segment';

export const SLOT = '＿';
const PUNCT = /^[\p{P}\s]+$/u;

export interface WordInfo {
  id: string;
  simplified: string;
  pinyin: string;
  day: number;
}

export interface AuthoredText {
  tokens: string[];
  /** Pinyin per token, " | " separated (punctuation and the slot repeat themselves). */
  pinyin: string;
  wordIds: string[];
  /** Words used that aren't taught by the day, or aren't words at all. */
  problems: string[];
}

/** Counters before which 只 is the measure word zhī. */
const COUNTERS = new Set([...'一两二三四五六七八九十几这那每哪半']);

export function analyse(
  text: string,
  day: number,
  words: ReadonlyMap<string, WordInfo>,
  readings: Record<string, string> = {},
): AuthoredText {
  const known = new Set([...words.values()].filter((w) => w.day <= day).map((w) => w.simplified));
  const parts = text.split(SLOT);
  const tokens: string[] = [];
  parts.forEach((p, i) => {
    if (i > 0) tokens.push(SLOT);
    if (p) tokens.push(...segment(p, known, { preferred: known }));
  });
  const problems: string[] = [];
  const ids: string[] = [];
  const pinyin = tokens.map((t, i) => {
    if (t === SLOT || PUNCT.test(t)) return t;
    const w = words.get(t);
    if (!w || w.day > day) {
      problems.push(w ? `${t} (taught on day ${w.day})` : `${t} (not in the word list)`);
      return t;
    }
    if (!ids.includes(w.id)) ids.push(w.id);
    const prev = tokens[i - 1];
    if (t === '只' && prev && COUNTERS.has([...prev].at(-1)!)) return 'zhī';
    return readings[t] ?? w.pinyin;
  });
  return { tokens, pinyin: pinyin.join(' | '), wordIds: ids, problems };
}
