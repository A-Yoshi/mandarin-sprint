import {
  cleanContour,
  rangeFromTrack,
  splitSyllables,
  toChao,
  classifyTone,
  type PitchRange,
} from '../../audio/pitch';
import type { PitchPoint } from '../../audio/mic';
import type { Tone } from '../../lib/pinyin';
import type { ContourPoint } from '../../ui/ContourChart';

/** Converts captured points to chart points using the calibrated range, or one guessed from the take. */
export function toChart(
  points: readonly PitchPoint[],
  calibrated: PitchRange | null,
  clean = true,
): ContourPoint[] {
  const hz = clean ? cleanContour(points.map((p) => p.hz)) : points.map((p) => p.hz);
  const range = calibrated ?? rangeFromTrack(hz);
  if (!range) return points.map((p) => ({ t: p.t, v: null }));
  return points.map((p, i) => ({ t: p.t, v: hz[i] == null ? null : toChao(hz[i]!, range) }));
}

export interface SyllableVerdict {
  expected: Tone;
  heard: Tone | null;
}

/** Best-guess tone for each syllable of a take. Neutral tones aren't judged. */
export function judgeTake(
  points: readonly PitchPoint[],
  spoken: readonly Tone[],
  calibrated: PitchRange | null,
): SyllableVerdict[] {
  const hz = cleanContour(points.map((p) => p.hz));
  const range = calibrated ?? rangeFromTrack(hz);
  const parts = splitSyllables(hz, spoken.length);
  return spoken.map((expected, i) => {
    const values = (parts[i] ?? []).map((v) => (range ? toChao(v, range) : 3));
    if (expected === 5 || values.length < 4) return { expected, heard: null };
    return { expected, heard: classifyTone(values).tone };
  });
}
