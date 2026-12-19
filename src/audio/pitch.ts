/**
 * Pitch (F0) estimation and tone comparison. Pure functions, no Web Audio, so
 * they can be unit-tested with synthetic signals.
 *
 * YIN: de Cheveigné & Kawahara (2002), "YIN, a fundamental frequency
 * estimator for speech and music". Results are approximate: background noise,
 * creaky voice (common on third tones) and a laptop mic all add error.
 */
import type { Shape } from '../lib/tones';
import type { Tone } from '../lib/pinyin';
import { TONE_SHAPES } from '../lib/tones';

export interface YinOptions {
  threshold?: number;
  minHz?: number;
  maxHz?: number;
}

/** Fundamental frequency of one frame in Hz, or null if unvoiced. */
export function yin(frame: Float32Array, sampleRate: number, opts: YinOptions = {}): number | null {
  const { threshold = 0.15, minHz = 60, maxHz = 600 } = opts;
  const maxLag = Math.min(Math.floor(sampleRate / minHz), Math.floor(frame.length / 2));
  const minLag = Math.max(2, Math.floor(sampleRate / maxHz));
  if (maxLag <= minLag) return null;
  const w = frame.length - maxLag;
  const d = new Float32Array(maxLag + 1);
  for (let tau = 1; tau <= maxLag; tau++) {
    let sum = 0;
    for (let i = 0; i < w; i++) {
      const diff = frame[i]! - frame[i + tau]!;
      sum += diff * diff;
    }
    d[tau] = sum;
  }
  // Cumulative mean normalized difference.
  const cmnd = new Float32Array(maxLag + 1);
  cmnd[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= maxLag; tau++) {
    running += d[tau]!;
    cmnd[tau] = running === 0 ? 1 : (d[tau]! * tau) / running;
  }
  let tau = -1;
  for (let t = minLag; t <= maxLag; t++) {
    if (cmnd[t]! < threshold) {
      while (t + 1 <= maxLag && cmnd[t + 1]! < cmnd[t]!) t++;
      tau = t;
      break;
    }
  }
  if (tau < 0) return null;
  // Parabolic interpolation for sub-sample accuracy.
  const a = cmnd[tau - 1] ?? cmnd[tau]!;
  const b = cmnd[tau]!;
  const c = cmnd[tau + 1] ?? cmnd[tau]!;
  const denom = a + c - 2 * b;
  const shift = denom !== 0 ? (a - c) / (2 * denom) : 0;
  const hz = sampleRate / (tau + shift);
  return hz >= minHz && hz <= maxHz ? hz : null;
}

export function rms(frame: Float32Array): number {
  let s = 0;
  for (let i = 0; i < frame.length; i++) s += frame[i]! * frame[i]!;
  return Math.sqrt(s / Math.max(1, frame.length));
}

/** Frames quieter than this are treated as silence. */
export const SILENCE_RMS = 0.01;

export interface ContourOptions extends YinOptions {
  frameMs?: number;
  hopMs?: number;
  silence?: number;
}

/** F0 track of a recording, one value per hop (null = silent/unvoiced). */
export function contour(
  samples: Float32Array,
  sampleRate: number,
  opts: ContourOptions = {},
): (number | null)[] {
  const { frameMs = 40, hopMs = 10, silence = SILENCE_RMS } = opts;
  const frame = Math.round((sampleRate * frameMs) / 1000);
  const hop = Math.round((sampleRate * hopMs) / 1000);
  const out: (number | null)[] = [];
  for (let start = 0; start + frame <= samples.length; start += hop) {
    const f = samples.subarray(start, start + frame);
    out.push(rms(f) < silence ? null : yin(f, sampleRate, opts));
  }
  return out;
}

/**
 * Cleans a raw track: removes octave jumps against the median, median-filters,
 * and drops voiced islands shorter than `minRun` frames (clicks, noise).
 */
export function cleanContour(track: readonly (number | null)[], minRun = 4): (number | null)[] {
  const voiced = track.filter((v): v is number => v !== null).sort((a, b) => a - b);
  if (!voiced.length) return track.map(() => null);
  const median = voiced[Math.floor(voiced.length / 2)]!;
  // Fix octave errors (YIN's most common failure).
  const fixed = track.map((v) => {
    if (v === null) return null;
    if (v > median * 1.8) return v / 2;
    if (v < median / 1.8) return v * 2;
    return v;
  });
  // Median filter of width 5 over voiced neighbours.
  const smooth = fixed.map((v, i) => {
    if (v === null) return null;
    const win = fixed.slice(Math.max(0, i - 2), i + 3).filter((x): x is number => x !== null);
    win.sort((a, b) => a - b);
    return win[Math.floor(win.length / 2)]!;
  });
  // Drop short islands.
  const out = [...smooth];
  let i = 0;
  while (i < out.length) {
    if (out[i] === null) {
      i++;
      continue;
    }
    let j = i;
    while (j < out.length && out[j] !== null) j++;
    if (j - i < minRun) for (let k = i; k < j; k++) out[k] = null;
    i = j;
  }
  return out;
}

export const semitones = (hz: number, refHz: number) => 12 * Math.log2(hz / refHz);

export interface PitchRange {
  lowHz: number;
  highHz: number;
}

/**
 * Maps Hz to the Chao scale (1–5) using the speaker's range. Values outside
 * the range are clamped a little beyond it (0.5–5.5) so overshoot still shows.
 */
export function toChao(hz: number, range: PitchRange): number {
  const span = semitones(range.highHz, range.lowHz);
  const v = 1 + (4 * semitones(hz, range.lowHz)) / (span || 1);
  return Math.max(0.5, Math.min(5.5, v));
}

/**
 * Range guessed from a single utterance (5th–95th percentile, at least 6
 * semitones wide), for when the learner hasn't calibrated.
 */
export function rangeFromTrack(track: readonly (number | null)[]): PitchRange | null {
  const v = track.filter((x): x is number => x !== null).sort((a, b) => a - b);
  if (v.length < 4) return null;
  const lo = v[Math.floor(v.length * 0.05)]!;
  const hi = v[Math.min(v.length - 1, Math.floor(v.length * 0.95))]!;
  const mid = Math.sqrt(lo * hi);
  const minHalf = 2 ** (3 / 12);
  return { lowHz: Math.min(lo, mid / minHalf), highHz: Math.max(hi, mid * minHalf) };
}

/** Splits a track into voiced segments [start, end) (indices). */
export function voicedSegments(track: readonly (number | null)[], maxGap = 5): [number, number][] {
  const segs: [number, number][] = [];
  let start = -1;
  let lastVoiced = -1;
  track.forEach((v, i) => {
    if (v === null) return;
    if (start < 0) start = i;
    else if (i - lastVoiced > maxGap) {
      segs.push([start, lastVoiced + 1]);
      start = i;
    }
    lastVoiced = i;
  });
  if (start >= 0) segs.push([start, lastVoiced + 1]);
  return segs;
}

/** Resamples a polyline of values (evenly spaced) to n points. */
export function resample(values: readonly number[], n: number): number[] {
  if (!values.length) return [];
  if (values.length === 1) return Array.from({ length: n }, () => values[0]!);
  return Array.from({ length: n }, (_, i) => {
    const x = (i / (n - 1)) * (values.length - 1);
    const lo = Math.floor(x);
    const hi = Math.min(values.length - 1, lo + 1);
    return values[lo]! + (values[hi]! - values[lo]!) * (x - lo);
  });
}

/**
 * Distance between a sung shape and a target shape. Compares the *movement*
 * (both centred on their mean) more than the absolute height, because
 * height depends heavily on calibration.
 */
export function shapeDistance(user: readonly number[], target: Shape, n = 12): number {
  const u = resample(user, n);
  const t = resample(target, n);
  const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length;
  const mu = mean(u);
  const mt = mean(t);
  let movement = 0;
  for (let i = 0; i < n; i++) movement += Math.abs(u[i]! - mu - (t[i]! - mt));
  return movement / n + 0.25 * Math.abs(mu - mt);
}

/** Best-matching tone (1–4) for one syllable's pitch values on the Chao scale. */
export function classifyTone(values: readonly number[]): {
  tone: Tone;
  distances: Record<1 | 2 | 3 | 4, number>;
} {
  const distances = {
    1: shapeDistance(values, TONE_SHAPES[1]),
    2: shapeDistance(values, TONE_SHAPES[2]),
    3: Math.min(shapeDistance(values, TONE_SHAPES[3]), shapeDistance(values, [2, 1, 1])),
    4: shapeDistance(values, TONE_SHAPES[4]),
  };
  let tone: 1 | 2 | 3 | 4 = 1;
  for (const t of [2, 3, 4] as const) if (distances[t] < distances[tone]) tone = t;
  return { tone, distances };
}

/**
 * Splits a cleaned track into `count` syllables: by voiced segments when the
 * count matches, else evenly by time across the voiced span.
 */
export function splitSyllables(track: readonly (number | null)[], count: number): number[][] {
  const segs = voicedSegments(track);
  if (!segs.length) return Array.from({ length: count }, () => []);
  const pick = (a: number, b: number) => track.slice(a, b).filter((v): v is number => v !== null);
  if (segs.length === count) return segs.map(([a, b]) => pick(a, b));
  const start = segs[0]![0];
  const end = segs.at(-1)![1];
  const len = (end - start) / count;
  return Array.from({ length: count }, (_, i) =>
    pick(Math.round(start + i * len), Math.round(start + (i + 1) * len)),
  );
}
