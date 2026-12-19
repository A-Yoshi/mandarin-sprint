import type { Sentence } from '../../data/schema';
import { syllables, type Tone } from '../../lib/pinyin';

/**
 * One { hanzi, tone } per spoken syllable of a sentence, for drawing target
 * pitch shapes. Returns null if a token's characters and syllables don't line
 * up (numbers, letters), so the chart is skipped rather than drawn wrong.
 */
export function sentenceSyllables(sentence: Sentence): { hanzi: string; tone: Tone }[] | null {
  const pinyin = sentence.pinyin.split(' | ');
  const out: { hanzi: string; tone: Tone }[] = [];
  for (let i = 0; i < sentence.tokens.length; i++) {
    const tok = sentence.tokens[i]!;
    if (/^[\p{P}\s]+$/u.test(tok)) continue;
    const chars = [...tok];
    const syls = syllables(pinyin[i] ?? '');
    if (chars.length !== syls.length) return null;
    chars.forEach((hanzi, k) => out.push({ hanzi, tone: syls[k]!.tone }));
  }
  return out.length ? out : null;
}
