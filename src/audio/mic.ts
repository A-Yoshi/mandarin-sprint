/**
 * Microphone capture with live pitch tracking and an optional recording for
 * playback. Everything is feature-detected: without a mic, permission or
 * MediaRecorder, callers get a clear error and the app keeps working.
 */
import { sfx } from './sfx';
import { rms, SILENCE_RMS, yin } from './pitch';

export type MicError = 'unsupported' | 'denied' | 'no-device' | 'insecure' | 'failed';

export const MIC_ERROR_TEXT: Record<MicError, string> = {
  unsupported: 'This browser can’t use a microphone. Try Chrome or Edge.',
  denied: 'Microphone access was blocked. Allow it in the address bar (🔒 icon), then try again.',
  'no-device': 'No microphone was found.',
  insecure: 'The microphone only works over HTTPS or on localhost.',
  failed: 'The microphone couldn’t start.',
};

export function micSupported(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
}

export function classifyMicError(e: unknown): MicError {
  const name = (e as { name?: string } | null)?.name ?? '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'no-device';
  return 'failed';
}

export interface PitchPoint {
  /** Seconds since capture started. */
  t: number;
  /** Hz, or null when silent/unvoiced. */
  hz: number | null;
  /** Loudness (RMS) of the frame. */
  level: number;
}

export interface CaptureResult {
  points: PitchPoint[];
  /** Recording for playback, if MediaRecorder is available. */
  audio: Blob | null;
  durationS: number;
}

export interface CaptureOptions {
  onPoint?: (p: PitchPoint) => void;
  /** Stop automatically after this much silence following speech. */
  autoStopSilenceMs?: number;
  /** Hard limit. */
  maxMs?: number;
  /** Keep a recording for playback. */
  record?: boolean;
}

/** One capture session: start(), then stop() or wait for auto-stop. */
export class PitchCapture {
  private stream: MediaStream | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private raf = 0;
  private startedAt = 0;
  private points: PitchPoint[] = [];
  private resolveDone: ((r: CaptureResult) => void) | null = null;
  readonly done: Promise<CaptureResult>;
  private stopped = false;

  constructor(private readonly opts: CaptureOptions = {}) {
    this.done = new Promise((r) => (this.resolveDone = r));
  }

  /** Throws a MicError string if the mic can't start. */
  async start(): Promise<void> {
    if (!micSupported())
      throw (window.isSecureContext === false ? 'insecure' : 'unsupported') as MicError;
    const ctx = sfx.context();
    if (!ctx) throw 'unsupported' as MicError;
    if (ctx.state === 'suspended') await ctx.resume();
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: true, autoGainControl: false },
      });
    } catch (e) {
      throw classifyMicError(e);
    }
    sfx.setDucked(true, 'mic');
    this.source = ctx.createMediaStreamSource(this.stream);
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 2048;
    this.source.connect(this.analyser);
    if (this.opts.record !== false && typeof MediaRecorder !== 'undefined') {
      try {
        this.recorder = new MediaRecorder(this.stream);
        this.recorder.ondataavailable = (e) => e.data.size && this.chunks.push(e.data);
        this.recorder.start();
      } catch {
        this.recorder = null;
      }
    }
    this.startedAt = performance.now();
    this.loop(ctx.sampleRate);
  }

  private loop(sampleRate: number) {
    const buf = new Float32Array(this.analyser!.fftSize);
    const { autoStopSilenceMs = 700, maxMs = 4000 } = this.opts;
    let heardAt = -1;
    let lastVoiceAt = -1;
    const tick = () => {
      if (this.stopped || !this.analyser) return;
      this.analyser.getFloatTimeDomainData(buf);
      const now = performance.now() - this.startedAt;
      const level = rms(buf);
      const hz = level < SILENCE_RMS ? null : yin(buf, sampleRate, { minHz: 60, maxHz: 500 });
      const p = { t: now / 1000, hz, level };
      this.points.push(p);
      this.opts.onPoint?.(p);
      if (hz !== null) {
        if (heardAt < 0) heardAt = now;
        lastVoiceAt = now;
      }
      const silentFor = lastVoiceAt < 0 ? 0 : now - lastVoiceAt;
      if (now > maxMs || (heardAt >= 0 && silentFor > autoStopSilenceMs)) {
        void this.stop();
        return;
      }
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  async stop(): Promise<CaptureResult> {
    if (this.stopped) return this.done;
    this.stopped = true;
    cancelAnimationFrame(this.raf);
    const audio = await new Promise<Blob | null>((resolve) => {
      const rec = this.recorder;
      if (!rec || rec.state === 'inactive') return resolve(null);
      rec.onstop = () =>
        resolve(this.chunks.length ? new Blob(this.chunks, { type: rec.mimeType }) : null);
      rec.stop();
    });
    this.source?.disconnect();
    this.stream?.getTracks().forEach((t) => t.stop());
    sfx.setDucked(false, 'mic');
    const result = {
      points: this.points,
      audio,
      durationS: (performance.now() - this.startedAt) / 1000,
    };
    this.resolveDone?.(result);
    return result;
  }
}

/** Plays a recorded clip, ducking SFX meanwhile. Resolves when it ends. */
export function playBlob(blob: Blob, volume = 1): Promise<void> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.volume = Math.max(0, Math.min(1, volume));
    sfx.setDucked(true, 'playback');
    const end = () => {
      sfx.setDucked(false, 'playback');
      URL.revokeObjectURL(url);
      resolve();
    };
    audio.onended = end;
    audio.onerror = end;
    audio.play().catch(end);
  });
}
