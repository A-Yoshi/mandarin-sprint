import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type Theme = 'dark' | 'light';

/**
 * When pinyin shows in study (new words, reviews, exercises):
 * always; only after you answer, with a tap to peek before; or never.
 */
export type PinyinMode = 'always' | 'answer' | 'never';

export interface Settings {
  theme: Theme;
  /** 0..1 */
  masterVolume: number;
  sfxVolume: number;
  voiceVolume: number;
  muted: boolean;
  /** voiceURI of the chosen Mandarin voice; null = best available. */
  voiceURI: string | null;
  /** speechSynthesis rate used for "slow" playback. */
  slowRate: number;
  pinyinMode: PinyinMode;
  showToneNumbers: boolean;
  /** New words per day after the bootcamp (plan option b). */
  newWordsPerDay: number;
  /** FSRS target retention: chance of remembering a card when it comes due. */
  targetRetention: number;
  /** Your voice range from the pitch calibration (Hz); null until calibrated. */
  pitchLowHz: number | null;
  pitchHighHz: number | null;
  /** Languages you speak, used to explain Mandarin sounds by comparison. */
  knownLanguages: string[];
  /** Length of the daily session in minutes. */
  sessionMinutes: 15 | 30 | 45;
  /** Check speaking with the browser's speech recognition (sends audio to Apple/Google). */
  useRecognition: boolean;
  /** Hold back character-writing cards until turned off. Nothing is deleted. */
  pauseWriting: boolean;
  /** After each batch of new words, a short lesson of exercises instead of flashcards. */
  lessons: boolean;
  /** How many sentence and production reviews show as exercises. */
  exerciseReviews: 'off' | 'some' | 'all';
}

export const DEFAULT_SETTINGS: Settings = {
  theme: 'light',
  masterVolume: 0.8,
  sfxVolume: 0.7,
  voiceVolume: 1,
  muted: false,
  voiceURI: null,
  slowRate: 0.65,
  pinyinMode: 'answer',
  showToneNumbers: false,
  newWordsPerDay: 33,
  targetRetention: 0.9,
  pitchLowHz: null,
  pitchHighHz: null,
  knownLanguages: [],
  sessionMinutes: 30,
  useRecognition: false,
  pauseWriting: true,
  lessons: true,
  exerciseReviews: 'some',
};

interface SettingsStore extends Settings {
  update: (patch: Partial<Settings>) => void;
  toggleMute: () => void;
  reset: () => void;
}

/**
 * Small preferences live in localStorage. Learning progress goes to IndexedDB
 * (src/state/db.ts), because it outgrows localStorage. New fields get
 * their defaults automatically, because persist merges stored values over them.
 */
export const useSettings = create<SettingsStore>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      update: (patch) => set(patch),
      toggleMute: () => set((s) => ({ muted: !s.muted })),
      reset: () => set(DEFAULT_SETTINGS),
    }),
    {
      name: 'mandarin-sprint.settings',
      version: 2,
      storage: createJSONStorage(() => localStorage),
      migrate: (stored, version) => migrateSettings(stored, version) as unknown as SettingsStore,
      partialize: (s): Settings => ({
        theme: s.theme,
        masterVolume: s.masterVolume,
        sfxVolume: s.sfxVolume,
        voiceVolume: s.voiceVolume,
        muted: s.muted,
        voiceURI: s.voiceURI,
        slowRate: s.slowRate,
        pinyinMode: s.pinyinMode,
        showToneNumbers: s.showToneNumbers,
        newWordsPerDay: s.newWordsPerDay,
        targetRetention: s.targetRetention,
        pitchLowHz: s.pitchLowHz,
        pitchHighHz: s.pitchHighHz,
        knownLanguages: s.knownLanguages,
        sessionMinutes: s.sessionMinutes,
        useRecognition: s.useRecognition,
        pauseWriting: s.pauseWriting,
        lessons: s.lessons,
        exerciseReviews: s.exerciseReviews,
      }),
    },
  ),
);

/**
 * Version 1 had two switches, "Show pinyin" and "Pinyin on the front of
 * cards". Version 2 replaces them with pinyinMode. Saved settings all move
 * to "after you answer" (hidden while you think, a tap to peek, shown with
 * the answer): that's the point of the change, and "Never" is one tap away.
 */
export function migrateSettings(stored: unknown, version: number): Record<string, unknown> {
  const s = { ...((stored ?? {}) as Record<string, unknown>) };
  if (version < 2) {
    s.pinyinMode = 'answer';
    delete s.showPinyin;
    delete s.pinyinOnFront;
  }
  return s;
}

/**
 * The same for a backup file's settings, which keep the old choice exactly:
 * pinyin on the front of cards was "always", pinyin on the back only was
 * "after you answer".
 */
export function legacyPinyinMode(s: Record<string, unknown>): PinyinMode | null {
  if (typeof s.showPinyin !== 'boolean') return null;
  if (!s.showPinyin) return 'never';
  return s.pinyinOnFront === false ? 'answer' : 'always';
}
