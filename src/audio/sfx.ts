/**
 * Synthesized sound effects (Web Audio API, no samples).
 *
 * One AudioContext, created lazily on the first user gesture. SFX are ducked
 * (quietened) while Mandarin voice audio plays so they never cover it.
 */

export type SfxName = 'correct' | 'wrong' | 'combo' | 'levelUp' | 'tap' | 'reveal' | 'complete';

export interface PlayOptions {
  /** For "combo": current streak; pitch rises one semitone per step (capped). */
  step?: number;
}

interface Note {
  /** Frequency in Hz. */
  freq: number;
  /** Start offset in seconds. */
  at: number;
  /** Decay time in seconds. */
  decay: number;
  type?: OscillatorType;
  gain?: number;
}

const A4 = 440;
/** Frequency of a note `semitones` above A4. */
export const semitone = (semitones: number) => A4 * 2 ** (semitones / 12);

const C5 = semitone(3);
const E5 = semitone(7);
const G5 = semitone(10);
const C6 = semitone(15);

/** Note recipes. Pure data so they can be tested without audio. */
export function recipe(name: SfxName, opts: PlayOptions = {}): Note[] {
  switch (name) {
    case 'correct':
      return [
        { freq: E5, at: 0, decay: 0.12, type: 'triangle' },
        { freq: C6, at: 0.07, decay: 0.18, type: 'triangle' },
      ];
    case 'wrong':
      return [{ freq: 140, at: 0, decay: 0.2, type: 'sine', gain: 0.9 }];
    case 'combo': {
      const step = Math.min(Math.max(opts.step ?? 1, 1), 12);
      const base = semitone(3 + step);
      return [
        { freq: base, at: 0, decay: 0.1, type: 'triangle' },
        { freq: base * 1.5, at: 0.05, decay: 0.14, type: 'sine', gain: 0.6 },
      ];
    }
    case 'levelUp':
      return [C5, E5, G5, C6].map((freq, i) => ({
        freq,
        at: i * 0.09,
        decay: 0.35,
        type: 'triangle' as const,
      }));
    case 'complete':
      return [
        { freq: C5, at: 0, decay: 0.6, type: 'sine' },
        { freq: E5, at: 0, decay: 0.6, type: 'sine' },
        { freq: G5, at: 0, decay: 0.6, type: 'sine' },
        { freq: C6, at: 0.12, decay: 0.5, type: 'triangle', gain: 0.6 },
      ];
    case 'reveal':
      return [{ freq: G5, at: 0, decay: 0.08, type: 'sine', gain: 0.5 }];
    case 'tap':
      return [{ freq: 1800, at: 0, decay: 0.03, type: 'sine', gain: 0.3 }];
  }
}

const ATTACK = 0.005;
const DUCK_LEVEL = 0.25;

type ContextFactory = () => AudioContext;

export class SfxEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private volume = 0.7;
  private muted = false;
  private duckReasons = new Set<string>();
  private get ducked(): boolean {
    return this.duckReasons.size > 0;
  }

  constructor(private readonly createContext: ContextFactory | null = defaultFactory()) {}

  /** True if the browser supports Web Audio. */
  get supported(): boolean {
    return this.createContext !== null;
  }

  /** Call from a user gesture (click/key) so browsers allow audio. */
  unlock(): void {
    const ctx = this.ensure();
    if (ctx && ctx.state === 'suspended') void ctx.resume();
  }

  setVolume(volume: number): void {
    this.volume = Math.min(Math.max(volume, 0), 1);
    this.applyGain();
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    this.applyGain();
  }

  /**
   * Lower SFX while voice audio plays. Several sources (speech, a recording
   * playing back, the mic) can duck at once; SFX return when all are done.
   */
  setDucked(ducked: boolean, reason = 'tts'): void {
    if (ducked) this.duckReasons.add(reason);
    else this.duckReasons.delete(reason);
    this.applyGain();
  }

  /** The shared AudioContext (created on demand), for the mic and playback. */
  context(): AudioContext | null {
    return this.ensure();
  }

  play(name: SfxName, opts: PlayOptions = {}): void {
    if (this.muted || this.volume === 0) return;
    const ctx = this.ensure();
    if (!ctx || !this.master) return;
    const now = ctx.currentTime;
    for (const note of recipe(name, opts)) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = note.type ?? 'sine';
      osc.frequency.value = note.freq;
      const start = now + note.at;
      const peak = 0.25 * (note.gain ?? 1);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(peak, start + ATTACK);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + ATTACK + note.decay);
      osc.connect(gain).connect(this.master);
      osc.start(start);
      osc.stop(start + ATTACK + note.decay + 0.02);
    }
  }

  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (!this.createContext) return null;
    try {
      this.ctx = this.createContext();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
      this.applyGain();
    } catch {
      this.ctx = null;
    }
    return this.ctx;
  }

  /** Current master gain value (0 when muted). Exposed for tests. */
  get effectiveGain(): number {
    if (this.muted) return 0;
    return this.volume * (this.ducked ? DUCK_LEVEL : 1);
  }

  private applyGain(): void {
    if (!this.ctx || !this.master) return;
    this.master.gain.setTargetAtTime(this.effectiveGain, this.ctx.currentTime, 0.03);
  }
}

function defaultFactory(): ContextFactory | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  return Ctor ? () => new Ctor() : null;
}

/** App-wide instance. */
export const sfx = new SfxEngine();
