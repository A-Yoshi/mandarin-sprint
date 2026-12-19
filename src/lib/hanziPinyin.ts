/**
 * Hanzi to pinyin for text the app didn't write itself (speech recognition
 * output): longest dictionary word first, then single characters. Unknown
 * characters give null so callers can say "couldn't tell" instead of guessing.
 */
import { syllables, type Syllable } from './pinyin';

const DIGITS: Record<string, string> = {
  '0': '零',
  '1': '一',
  '2': '二',
  '3': '三',
  '4': '四',
  '5': '五',
  '6': '六',
  '7': '七',
  '8': '八',
  '9': '九',
};

/** Keeps hanzi only; single digits become their characters (recognisers often write 1 for 一). */
export function normalizeHanzi(text: string): string {
  return [...text]
    .map((c) => DIGITS[c] ?? c)
    .filter((c) => /\p{Script=Han}/u.test(c))
    .join('');
}

export interface PinyinDict {
  /** Simplified word → marked pinyin with spaces between syllables. */
  words: ReadonlyMap<string, string>;
  /** Character → its main marked reading. */
  chars: ReadonlyMap<string, string>;
}

const MAX_WORD = 4;

/** One entry per character of the normalised text. */
export function hanziToSyllables(text: string, dict: PinyinDict): (Syllable | null)[] {
  const chars = [...normalizeHanzi(text)];
  const out: (Syllable | null)[] = [];
  let i = 0;
  while (i < chars.length) {
    let matched = false;
    for (let n = Math.min(MAX_WORD, chars.length - i); n >= 2; n--) {
      const py = dict.words.get(chars.slice(i, i + n).join(''));
      const sy = py ? syllables(py) : [];
      if (sy.length === n) {
        out.push(...sy);
        i += n;
        matched = true;
        break;
      }
    }
    if (matched) continue;
    const ch = chars[i]!;
    const py = dict.words.get(ch) ?? dict.chars.get(ch);
    const sy = py ? syllables(py) : [];
    out.push(sy.length === 1 ? sy[0]! : null);
    i++;
  }
  return out;
}
