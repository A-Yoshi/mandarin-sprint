/**
 * Mandarin tone sandhi: how dictionary tones change in speech.
 *  - 3 + 3 → 2 + 3 (in a run of third tones, all but the last become second)
 *  - 不 bù → bú before a fourth tone
 *  - 一 yī → yí before a fourth tone, yì before tones 1–3; stays yī at the
 *    end, in numbers and ordinals (第一, 十一, 一月 is left to the caller).
 * This is the standard textbook simplification; real speech groups 3rd tones by phrase.
 */
import type { Tone } from './pinyin';

export interface SandhiSyllable {
  /** The character (needed for 一 and 不). */
  hanzi: string;
  tone: Tone;
}

const NUMERALS = new Set([...'〇零一二三四五六七八九十百千万亿两第']);

export function applySandhi(syllables: readonly SandhiSyllable[]): Tone[] {
  const tones = syllables.map((s) => s.tone);
  const n = syllables.length;

  for (let i = 0; i < n; i++) {
    const s = syllables[i]!;
    const nextTone = i + 1 < n ? syllables[i + 1]!.tone : null;
    if (s.hanzi === '不' && s.tone === 4 && nextTone === 4) tones[i] = 2;
    if (s.hanzi === '一' && s.tone === 1 && nextTone !== null) {
      const prev = i > 0 ? syllables[i - 1]!.hanzi : '';
      const next = syllables[i + 1]!.hanzi;
      if (NUMERALS.has(prev) || NUMERALS.has(next)) continue;
      if (nextTone === 4 || nextTone === 5) tones[i] = 2;
      else tones[i] = 4;
    }
  }

  // 3-3 sandhi on the (possibly already changed) tones.
  let i = 0;
  while (i < n) {
    if (tones[i] !== 3) {
      i++;
      continue;
    }
    let j = i;
    while (j + 1 < n && tones[j + 1] === 3) j++;
    for (let k = i; k < j; k++) tones[k] = 2;
    i = j + 1;
  }
  return tones;
}
