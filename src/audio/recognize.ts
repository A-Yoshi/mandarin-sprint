/**
 * Speech recognition (zh-CN) where the browser has it. Chrome and Safari send
 * the audio to Google's or Apple's servers, so the app only uses it when the
 * learner turns it on. Everything is feature-detected and errors become a
 * plain result, never a crash.
 */

interface RecognitionAlternative {
  transcript: string;
  confidence: number;
}
interface RecognitionResultEvent {
  results: ArrayLike<ArrayLike<RecognitionAlternative> & { isFinal: boolean }>;
}
interface RecognitionErrorEvent {
  error: string;
}
interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((e: RecognitionResultEvent) => void) | null;
  onerror: ((e: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => Recognition;

function ctor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const recognitionSupported = () => ctor() !== null;

export type RecognizeError = 'unsupported' | 'denied' | 'no-speech' | 'network' | 'failed';

export const RECOGNIZE_ERROR_TEXT: Record<RecognizeError, string> = {
  unsupported: 'This browser can’t recognise speech.',
  denied:
    'Speech recognition was blocked. Allow the microphone and speech recognition, then try again.',
  'no-speech': 'Nothing was heard. Try again a little louder and closer to the mic.',
  network: 'Speech recognition needs an internet connection.',
  failed: 'Speech recognition stopped unexpectedly.',
};

export type RecognizeResult =
  { ok: true; alternatives: string[] } | { ok: false; error: RecognizeError };

function classify(code: string): RecognizeError {
  if (code === 'not-allowed' || code === 'service-not-allowed') return 'denied';
  if (code === 'no-speech' || code === 'aborted') return 'no-speech';
  if (code === 'network') return 'network';
  return 'failed';
}

export interface RecognizeSession {
  result: Promise<RecognizeResult>;
  /** Stop listening and use what was heard so far. */
  stop: () => void;
  /** Stop and discard. */
  abort: () => void;
}

/** Listens for one utterance in Mandarin. */
export function recognizeOnce(opts: { maxMs?: number } = {}): RecognizeSession {
  const C = ctor();
  if (!C) {
    return {
      result: Promise.resolve({ ok: false, error: 'unsupported' }),
      stop: () => {},
      abort: () => {},
    };
  }
  const rec = new C();
  rec.lang = 'zh-CN';
  rec.interimResults = false;
  rec.continuous = false;
  rec.maxAlternatives = 5;
  let settled = false;
  let alternatives: string[] = [];
  let error: RecognizeError | null = null;
  let timer = 0;
  const result = new Promise<RecognizeResult>((resolve) => {
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (alternatives.length) resolve({ ok: true, alternatives });
      else resolve({ ok: false, error: error ?? 'no-speech' });
    };
    rec.onresult = (e) => {
      const out: string[] = [];
      for (let i = 0; i < e.results.length; i++) {
        const r = e.results[i]!;
        for (let k = 0; k < r.length; k++) {
          const t = r[k]!.transcript.trim();
          if (t && !out.includes(t)) out.push(t);
        }
      }
      if (out.length) alternatives = out;
    };
    rec.onerror = (e) => {
      error = classify(e.error);
    };
    rec.onend = finish;
    try {
      rec.start();
    } catch {
      error = 'failed';
      finish();
      return;
    }
    timer = window.setTimeout(() => rec.stop(), opts.maxMs ?? 8000);
  });
  return {
    result,
    stop: () => {
      try {
        rec.stop();
      } catch {
        /* already stopped */
      }
    },
    abort: () => {
      alternatives = [];
      try {
        rec.abort();
      } catch {
        /* already stopped */
      }
    },
  };
}
