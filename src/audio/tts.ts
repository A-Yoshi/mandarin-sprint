/**
 * Mandarin text-to-speech via the Web Speech API (speechSynthesis).
 *
 * Handles the usual browser quirks: voices load asynchronously, Chrome cuts
 * off long utterances (so text is split at punctuation), and speaking while
 * something is already playing needs a cancel first.
 */

import { spokenText } from './spoken';

export const NORMAL_RATE = 1;
export const SLOW_RATE = 0.65;

/** Mandarin (Mainland) language tags. zh-HK is Cantonese and is excluded. */
const MANDARIN_LANG = /^(zh[-_](CN|Hans|SG)|cmn)/i;
const TAIWAN_LANG = /^zh[-_]TW/i;

/** Name hints for good voices, best first. */
const PREFERRED_NAMES = [
  /xiaoxiao/i,
  /xiaoyi|yunxi|yunjian|xiaohan|xiaomo/i,
  /google.*(普通话|mandarin|中国|chinese)/i,
  /tingting|ting-ting/i,
  /microsoft/i,
  /google/i,
];

export interface VoiceLike {
  name: string;
  lang: string;
  voiceURI: string;
  localService: boolean;
  default: boolean;
}

/** Score a voice: higher is better; -1 means "not Mandarin". */
export function scoreVoice(v: VoiceLike): number {
  let base: number;
  if (MANDARIN_LANG.test(v.lang)) base = 100;
  else if (TAIWAN_LANG.test(v.lang))
    base = 20; // Mandarin, but Taiwan accent
  else return -1;
  const hint = PREFERRED_NAMES.findIndex((re) => re.test(v.name));
  const nameBonus = hint >= 0 ? (PREFERRED_NAMES.length - hint) * 10 : 0;
  return base + nameBonus;
}

/** All usable Mandarin voices, best first. */
export function mandarinVoices<V extends VoiceLike>(voices: readonly V[]): V[] {
  return voices
    .map((v) => [v, scoreVoice(v)] as const)
    .filter(([, s]) => s >= 0)
    .sort((a, b) => b[1] - a[1])
    .map(([v]) => v);
}

/** The user's chosen voice if still available, else the best Mandarin voice. */
export function pickVoice<V extends VoiceLike>(
  voices: readonly V[],
  preferredURI?: string | null,
): V | null {
  const usable = mandarinVoices(voices);
  if (preferredURI) {
    const chosen = usable.find((v) => v.voiceURI === preferredURI);
    if (chosen) return chosen;
  }
  return usable[0] ?? null;
}

/**
 * Split text into chunks short enough for Chrome, breaking after Chinese or
 * Latin punctuation. Punctuation stays attached so prosody is kept.
 */
export function splitForSpeech(text: string, maxLen = 40): string[] {
  const parts = text.match(/[^。！？；，、,.!?;]+[。！？；，、,.!?;]*/g) ?? [];
  const chunks: string[] = [];
  let current = '';
  for (const part of parts) {
    if (current && (current + part).length > maxLen) {
      chunks.push(current.trim());
      current = '';
    }
    current += part;
  }
  if (current.trim()) chunks.push(current.trim());
  return chunks.flatMap((c) => hardSplit(c, maxLen));
}

function hardSplit(s: string, maxLen: number): string[] {
  if (s.length <= maxLen) return [s];
  const out: string[] = [];
  for (let i = 0; i < s.length; i += maxLen) out.push(s.slice(i, i + maxLen));
  return out;
}

export type SpeakResult = 'done' | 'cancelled' | 'error' | 'unsupported';

export interface SpeakOptions {
  rate?: number;
  /** Speak as a second person (a mission's partner): another voice, or a higher pitch. */
  partner?: boolean;
}

/**
 * A second speaker for dialogues: a different Mandarin voice if there is
 * one, else the main voice at a higher pitch so the two still sound apart.
 */
export function partnerVoice<V extends VoiceLike>(
  voices: readonly V[],
  main: V | null,
): { voice: V | null; pitch: number } {
  // Mainland voices only: a Taiwan accent for one speaker would be confusing.
  const other = mandarinVoices(voices).find(
    (v) => v.voiceURI !== main?.voiceURI && scoreVoice(v) >= 100,
  );
  return other ? { voice: other, pitch: 1 } : { voice: main, pitch: 1.35 };
}

type Listener = (speaking: boolean) => void;

export class TtsEngine {
  private voices: SpeechSynthesisVoice[] = [];
  private voicesReady: Promise<SpeechSynthesisVoice[]> | null = null;
  private generation = 0;
  private listeners = new Set<Listener>();
  private speaking = false;
  /** A silent utterance spoken on the first tap to unlock speech on phones. */
  private priming = false;
  private primed = false;
  volume = 1;
  preferredVoiceURI: string | null = null;

  constructor(private readonly synth: SpeechSynthesis | null = defaultSynth()) {}

  get supported(): boolean {
    return this.synth !== null && typeof SpeechSynthesisUtterance !== 'undefined';
  }

  /** Resolves with all voices once the browser has loaded them (or after a timeout). */
  loadVoices(timeoutMs = 2500): Promise<SpeechSynthesisVoice[]> {
    const synth = this.synth;
    if (!synth) return Promise.resolve([]);
    if (this.voicesReady) return this.voicesReady;
    this.voicesReady = new Promise((resolve) => {
      const done = () => {
        this.voices = synth.getVoices();
        resolve(this.voices);
      };
      if (synth.getVoices().length > 0) return done();
      const timer = setTimeout(done, timeoutMs);
      synth.addEventListener?.('voiceschanged', () => {
        clearTimeout(timer);
        done();
      });
    });
    return this.voicesReady;
  }

  /** The voice that will be used, or null if no Mandarin voice is installed. */
  async currentVoice(): Promise<SpeechSynthesisVoice | null> {
    const voices = await this.loadVoices();
    return pickVoice(voices, this.preferredVoiceURI);
  }

  /** Subscribe to speaking start/stop (used to duck sound effects). */
  onSpeakingChange(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  get isSpeaking(): boolean {
    return this.speaking;
  }

  /** Stop anything playing. Pending speak() calls resolve with "cancelled". */
  cancel(): void {
    this.generation++;
    const synth = this.synth;
    // Cancelling an idle synth and speaking straight after drops the new
    // utterance on some phones, so only cancel when something is queued.
    // The unlock utterance is left to finish: it is silent and very short.
    if (synth && !this.priming && (synth.speaking || synth.pending)) synth.cancel();
    this.setSpeaking(false);
  }

  /**
   * Call from the first tap or key press. iOS (and some Android browsers) only
   * allow speech that starts inside a user gesture; a silent utterance spoken
   * then unlocks speech for the rest of the visit, including speech that
   * starts on its own (like a card's audio).
   */
  prime(): void {
    const synth = this.synth;
    if (!this.supported || !synth || this.primed) return;
    this.primed = true;
    void this.loadVoices();
    try {
      const u = new SpeechSynthesisUtterance(' ');
      u.volume = 0;
      u.lang = 'zh-CN';
      this.priming = true;
      const done = () => {
        this.priming = false;
      };
      u.onend = done;
      u.onerror = done;
      setTimeout(done, 1500);
      synth.speak(u);
    } catch {
      this.priming = false;
    }
  }

  /**
   * Speak Mandarin text. Cancels whatever is playing first. The browser's
   * speak() is called synchronously, before any await, so a call made from a
   * tap still counts as part of that tap on phones.
   */
  speak(text: string, opts: SpeakOptions = {}): Promise<SpeakResult> {
    if (!this.supported || !this.synth) return Promise.resolve('unsupported');
    this.cancel();
    const gen = this.generation;
    if (this.synth.paused) this.synth.resume(); // iOS can leave speech paused after backgrounding
    const now = this.synth.getVoices();
    if (now.length) this.voices = now;
    else void this.loadVoices(); // for next time; speak now by language alone
    const main = pickVoice(this.voices, this.preferredVoiceURI);
    const { voice, pitch } = opts.partner
      ? partnerVoice(this.voices, main)
      : { voice: main, pitch: 1 };
    return this.run(spokenText(text), voice, { ...opts, pitch }, gen);
  }

  private async run(
    text: string,
    voice: SpeechSynthesisVoice | null,
    opts: SpeakOptions & { pitch: number },
    gen: number,
  ): Promise<SpeakResult> {
    const chunks = splitForSpeech(text);
    this.setSpeaking(true);
    try {
      for (const chunk of chunks) {
        const result = await this.speakOne(chunk, voice, opts.rate ?? NORMAL_RATE, opts.pitch, gen);
        if (result !== 'done') return result;
      }
      return 'done';
    } finally {
      if (gen === this.generation) this.setSpeaking(false);
    }
  }

  private speakOne(
    text: string,
    voice: SpeechSynthesisVoice | null,
    rate: number,
    pitch: number,
    gen: number,
  ): Promise<SpeakResult> {
    const synth = this.synth!;
    return new Promise((resolve) => {
      if (gen !== this.generation) return resolve('cancelled');
      const u = new SpeechSynthesisUtterance(text);
      u.lang = voice?.lang ?? 'zh-CN';
      if (voice) u.voice = voice;
      u.rate = rate;
      if (pitch !== 1) u.pitch = pitch;
      u.volume = this.volume;
      u.onend = () => resolve(gen === this.generation ? 'done' : 'cancelled');
      u.onerror = (e) => {
        const reason = (e as SpeechSynthesisErrorEvent).error;
        resolve(reason === 'interrupted' || reason === 'canceled' ? 'cancelled' : 'error');
      };
      synth.speak(u);
    });
  }

  private setSpeaking(speaking: boolean): void {
    if (speaking === this.speaking) return;
    this.speaking = speaking;
    for (const fn of this.listeners) fn(speaking);
  }
}

function defaultSynth(): SpeechSynthesis | null {
  return typeof window !== 'undefined' && 'speechSynthesis' in window
    ? window.speechSynthesis
    : null;
}

/** App-wide instance. */
export const tts = new TtsEngine();
