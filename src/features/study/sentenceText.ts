import type { Sentence } from '../../data/schema';

export const PUNCT = /^[\p{P}\s]+$/u;

/** Pinyin of a whole sentence as plain marked text (for screen readers and plain views). */
export function sentencePinyin(sentence: Sentence): string {
  return sentence.pinyin
    .split(' | ')
    .filter((p) => !PUNCT.test(p))
    .join(' ');
}
