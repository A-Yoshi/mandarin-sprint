/**
 * Target tone shapes on the 5-level Chao scale (1 = bottom of your range,
 * 5 = top). These are textbook shapes; real speech varies, so they guide
 * practice rather than define "correct".
 */
import type { Tone } from './pinyin';
import { applySandhi } from './sandhi';

/** Pitch points (Chao levels) across a syllable, evenly spaced in time. */
export type Shape = readonly number[];

export const TONE_SHAPES: Record<Tone, Shape> = {
  1: [5, 5, 5],
  2: [3, 4, 5],
  3: [2, 1, 1.5, 4], // full 214, said alone or at the end of a phrase
  4: [5, 3, 1],
  5: [3, 3],
};

/** Half third tone (21): a third tone followed by another syllable usually stays low. */
export const HALF_THIRD: Shape = [2, 1, 1];

/** Neutral tone height depends on the tone before it. */
const NEUTRAL_AFTER: Record<Tone, Shape> = {
  1: [2, 2],
  2: [3, 3],
  3: [4, 4],
  4: [1, 1],
  5: [3, 3],
};

export const TONE_NAMES: Record<Tone, string> = {
  1: 'high and level',
  2: 'rising',
  3: 'low (dipping)',
  4: 'falling',
  5: 'neutral (light)',
};

export interface SyllableTarget {
  /** Tone as written in pinyin. */
  written: Tone;
  /** Tone as said, after sandhi. */
  spoken: Tone;
  shape: Shape;
}

/**
 * Target shapes for a word: applies tone sandhi (3-3, 不, 一), shortens a
 * third tone before another syllable, and places neutral tones by context.
 */
export function targetShapes(
  syllables: readonly { hanzi: string; tone: Tone }[],
): SyllableTarget[] {
  const spoken = applySandhi(syllables);
  return syllables.map((s, i) => {
    const t = spoken[i]!;
    const isLast = i === syllables.length - 1;
    let shape: Shape = TONE_SHAPES[t];
    if (t === 3 && !isLast) shape = HALF_THIRD;
    if (t === 5 && i > 0) shape = NEUTRAL_AFTER[spoken[i - 1]!];
    return { written: s.tone, spoken: t, shape };
  });
}

/** "3-4" style key for a tone pattern. */
export const patternKey = (tones: readonly Tone[]) => tones.join('-');

/** All 20 two-syllable patterns drilled in the bootcamp: 4×4 plus each tone + neutral. */
export const TONE_PAIRS: readonly (readonly [Tone, Tone])[] = [
  ...([1, 2, 3, 4] as const).flatMap((a) => ([1, 2, 3, 4] as const).map((b) => [a, b] as const)),
  ...([1, 2, 3, 4] as const).map((a) => [a, 5] as const),
];
