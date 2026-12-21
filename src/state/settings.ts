import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type Theme = 'dark' | 'light';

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
  showPinyin: boolean;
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
  /** Show pinyin on the front of word and sentence cards (training wheels for characters). */
  pinyinOnFront: boolean;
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
  showPinyin: true,
  showToneNumbers: false,
  newWordsPerDay: 33,
  targetRetention: 0.9,
  pitchLowHz: null,
  pitchHighHz: null,
  knownLanguages: [],
  sessionMinutes: 30,
  useRecognition: false,
  pinyinOnFront: true,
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
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (s): Settings => ({
        theme: s.theme,
        masterVolume: s.masterVolume,
        sfxVolume: s.sfxVolume,
        voiceVolume: s.voiceVolume,
        muted: s.muted,
        voiceURI: s.voiceURI,
        slowRate: s.slowRate,
        showPinyin: s.showPinyin,
        showToneNumbers: s.showToneNumbers,
        newWordsPerDay: s.newWordsPerDay,
        targetRetention: s.targetRetention,
        pitchLowHz: s.pitchLowHz,
        pitchHighHz: s.pitchHighHz,
        knownLanguages: s.knownLanguages,
        sessionMinutes: s.sessionMinutes,
        useRecognition: s.useRecognition,
        pinyinOnFront: s.pinyinOnFront,
        pauseWriting: s.pauseWriting,
        lessons: s.lessons,
        exerciseReviews: s.exerciseReviews,
      }),
    },
  ),
);
