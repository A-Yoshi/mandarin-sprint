import { TONE_SHAPES } from '../lib/tones';
import {
  classifyTone,
  cleanContour,
  contour,
  rangeFromTrack,
  resample,
  shapeDistance,
  splitSyllables,
  toChao,
  voicedSegments,
  yin,
} from './pitch';

const SR = 16_000;

/** A voice-like signal (fundamental + harmonics) following an F0 curve. */
function voice(f0: (t: number) => number, seconds: number, amp = 0.3): Float32Array {
  const n = Math.round(SR * seconds);
  const out = new Float32Array(n);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    phase += (2 * Math.PI * f0(i / SR)) / SR;
    out[i] = amp * (Math.sin(phase) + 0.5 * Math.sin(2 * phase) + 0.25 * Math.sin(3 * phase));
  }
  return out;
}

const concat = (...parts: Float32Array[]) => {
  const out = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
};

describe('yin', () => {
  it.each([90, 140, 220, 330])('finds %i Hz within 1%', (hz) => {
    const f = voice(() => hz, 0.05);
    expect(yin(f, SR)!).toBeCloseTo(hz, -Math.log10(hz * 0.01));
    expect(Math.abs(yin(f, SR)! - hz) / hz).toBeLessThan(0.01);
  });

  it('returns null for noise and silence', () => {
    let seed = 1;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
    const noise = Float32Array.from({ length: 800 }, rand);
    expect(yin(noise, SR)).toBeNull();
    expect(yin(new Float32Array(800), SR)).toBeNull();
  });
});

describe('contour', () => {
  it('tracks a rising pitch and marks silence as null', () => {
    const rise = voice((t) => 150 + 200 * t, 0.4);
    const track = contour(concat(new Float32Array(SR * 0.1), rise), SR);
    expect(track.slice(0, 5).every((v) => v === null)).toBe(true);
    const voiced = track.filter((v): v is number => v !== null);
    expect(voiced.length).toBeGreaterThan(25);
    expect(voiced.at(-1)! - voiced[0]!).toBeGreaterThan(50);
  });

  it('cleanContour fixes octave jumps and drops short blips', () => {
    const t = [null, 200, 200, 400, 200, 200, 201, null, null, 300, null, null];
    const c = cleanContour(t);
    expect(c[3]).toBe(200);
    expect(c[9]).toBeNull();
    expect(cleanContour([null, null])).toEqual([null, null]);
  });

  it('finds voiced segments with small gaps bridged', () => {
    expect(voicedSegments([null, 1, 1, null, 1, null, null, null, null, null, null, 1, 1])).toEqual(
      [
        [1, 5],
        [11, 13],
      ],
    );
  });
});

describe('range and Chao scale', () => {
  it('maps the range ends to 1 and 5', () => {
    const r = { lowHz: 100, highHz: 200 };
    expect(toChao(100, r)).toBeCloseTo(1);
    expect(toChao(200, r)).toBeCloseTo(5);
    expect(toChao(Math.SQRT2 * 100, r)).toBeCloseTo(3);
    expect(toChao(1000, r)).toBe(5.5);
  });

  it('guesses a range at least 6 semitones wide', () => {
    const r = rangeFromTrack([200, 201, 202, 203, 200])!;
    expect(12 * Math.log2(r.highHz / r.lowHz)).toBeGreaterThanOrEqual(5.99);
    expect(rangeFromTrack([null, 100])).toBeNull();
  });
});

describe('tone classification', () => {
  it('matches each target shape to its own tone', () => {
    for (const t of [1, 2, 3, 4] as const)
      expect(classifyTone(resample(TONE_SHAPES[t], 20)).tone).toBe(t);
  });

  it('accepts a half third tone (low, no rise) as tone 3', () => {
    expect(classifyTone([2, 1.6, 1.2, 1, 1, 1]).tone).toBe(3);
  });

  it('classifies synthetic voices end to end', () => {
    const range = { lowHz: 110, highHz: 220 };
    const shapes: Record<1 | 2 | 3 | 4, (t: number) => number> = {
      1: () => 215,
      2: (t) => 150 + 180 * t,
      3: (t) => (t < 0.25 ? 130 - 80 * t : 110 + 140 * (t - 0.25)),
      4: (t) => 220 - 280 * t,
    };
    for (const tone of [1, 2, 3, 4] as const) {
      const track = cleanContour(contour(voice(shapes[tone], 0.4), SR));
      const values = track.filter((v): v is number => v !== null).map((hz) => toChao(hz, range));
      expect(classifyTone(values).tone).toBe(tone);
    }
  });

  it('shape distance ignores a small overall height offset more than movement', () => {
    const t = TONE_SHAPES[4];
    expect(shapeDistance([4, 2, 0], t)).toBeLessThan(shapeDistance([5, 5, 5], t));
  });

  it('splits syllables by voiced segments or evenly', () => {
    const two = [null, 1, 1, 1, null, null, null, null, null, null, null, 2, 2, 2];
    expect(splitSyllables(two, 2)).toEqual([
      [1, 1, 1],
      [2, 2, 2],
    ]);
    expect(splitSyllables([1, 1, 2, 2], 2)).toEqual([
      [1, 1],
      [2, 2],
    ]);
  });
});
