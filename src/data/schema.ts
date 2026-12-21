/**
 * Shapes of the generated JSON in public/data. Validated with zod by
 * `npm run data:check`; the app imports only the inferred types.
 */
import { z } from 'zod';

const tone = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]);

export const WordSchema = z.object({
  id: z.string().regex(/^w\d{4}$/),
  simplified: z.string().min(1),
  /** Pinyin with tone marks, syllables separated by spaces: "wèn tí". */
  pinyin: z.string().min(1),
  /** Pinyin with tone numbers: "wen4 ti2". */
  pinyinNumbered: z.string().min(1),
  tones: z.array(tone).min(1),
  /** 1–3 short English senses. */
  glosses: z.array(z.string().min(1)).min(1).max(3),
  /** Measure words used with this word (simplified), e.g. ["个"]. */
  measureWords: z.array(z.string()),
  /** Part of speech (SUBTLEX-CH / PKU tag, e.g. "n", "v", "a"), or null. */
  pos: z.string().nullable(),
  /** 1 = most frequent (SUBTLEX-CH word rank), null if not in SUBTLEX-CH. */
  frequencyRank: z.number().int().positive().nullable(),
  /** HSK 3.0 level 1–7 (7 = levels 7–9), null if not in the list. */
  hskLevel: z.number().int().min(1).max(7).nullable(),
  characters: z.array(z.string().length(1)).min(1),
  sentenceIds: z.array(z.string()),
  /** 0-based position in the teaching order. */
  learnOrder: z.number().int().nonnegative(),
  /** Suggested day in the default 30-day plan (may exceed 30 for bonus words). */
  day: z.number().int().positive(),
  /** Mission ids that need this word. */
  missions: z.array(z.string()),
});

export const CharacterSchema = z.object({
  char: z.string().length(1),
  pinyin: z.array(z.string()),
  gloss: z.string(),
  /** Direct components (from the character's decomposition), taught first. */
  components: z.array(z.string().length(1)),
  radical: z.string().nullable(),
  /** Make Me a Hanzi etymology type: ideographic, pictographic, pictophonetic. */
  decompositionType: z.string().nullable(),
  /** Short memory hint (from Make Me a Hanzi etymology), or null. */
  hint: z.string().nullable(),
  /** Phonetic / semantic components for pictophonetic characters. */
  phonetic: z.string().nullable(),
  semantic: z.string().nullable(),
  strokeCount: z.number().int().positive().nullable(),
  /** 1 = most frequent (SUBTLEX-CH character rank). */
  frequencyRank: z.number().int().positive().nullable(),
  /** First day it appears in a word, or is needed as a component. */
  firstDay: z.number().int().positive(),
  /** True if only needed as a component of another character. */
  componentOnly: z.boolean(),
});

export const SentenceSchema = z.object({
  id: z.string(),
  hanzi: z.string().min(1),
  /** Pinyin per token, space-separated syllables, tokens separated by " | ". */
  pinyin: z.string().min(1),
  english: z.string().min(1),
  /** Segmented tokens, in order (punctuation included). */
  tokens: z.array(z.string()),
  /** Word ids used (only words from words.json). */
  wordIds: z.array(z.string()),
  /** The word this sentence teaches. */
  targetWordId: z.string(),
  /** Hanzi length without punctuation. */
  length: z.number().int().positive(),
  /** Highest learnOrder among its words: usable once that word is learned. */
  knownFrom: z.number().int().nonnegative(),
  source: z.enum(['tatoeba', 'generated']),
  reviewed: z.boolean(),
  tatoeba: z
    .object({
      id: z.number().int(),
      author: z.string(),
      englishId: z.number().int(),
      englishAuthor: z.string(),
    })
    .nullable(),
});

export const SyllableSchema = z.object({
  syllable: z.string(),
  initial: z.string(),
  final: z.string(),
  /** A character read only as this syllable in each tone, for TTS. */
  tones: z.partialRecord(z.enum(['1', '2', '3', '4']), z.string().length(1)),
});

export const PinyinChartSchema = z.object({
  initials: z.array(z.string()),
  finals: z.array(z.string()),
  syllables: z.array(SyllableSchema),
  hardSounds: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      contrast: z.array(z.string()),
      examples: z.array(z.array(z.string())),
    }),
  ),
});

/** A line of course Chinese written for a mission or reading passage. */
export const AuthoredLineSchema = z.object({
  hanzi: z.string().min(1),
  /** Segmented tokens; "＿" is a slot for the learner's own name. */
  tokens: z.array(z.string()).min(1),
  /** Pinyin per token, tokens separated by " | " (as in sentences). */
  pinyin: z.string().min(1),
  english: z.string().min(1),
  wordIds: z.array(z.string()),
  /** "tatoeba" when the line exactly matches a real Tatoeba sentence. */
  source: z.enum(['tatoeba', 'generated']),
  reviewed: z.boolean(),
  tatoeba: z.object({ id: z.number().int(), author: z.string() }).nullable(),
});

export const DialogueLineSchema = AuthoredLineSchema.extend({
  /** The learner plays B. */
  who: z.enum(['A', 'B']),
});

export const MissionSchema = z.object({
  id: z.string(),
  title: z.string(),
  unlockDay: z.number().int().positive(),
  wordIds: z.array(z.string()).min(1),
  /** Who the learner talks to ("a waiter"). */
  partner: z.string().min(1),
  dialogue: z.array(DialogueLineSchema).min(2),
});

export const PassageSchema = z.object({
  id: z.string(),
  title: z.string(),
  unlockDay: z.number().int().positive(),
  lines: z.array(AuthoredLineSchema).min(1),
  /** English questions; the first option is right (the app shuffles them). */
  questions: z.array(
    z.object({ q: z.string().min(1), options: z.array(z.string().min(1)).length(3) }),
  ),
  /** Every word the passage uses. */
  wordIds: z.array(z.string()).min(1),
});

export const MetaSchema = z.object({
  schemaVersion: z.literal(1),
  builtAt: z.string(),
  counts: z.record(z.string(), z.number()),
  sources: z.array(
    z.object({
      id: z.string(),
      url: z.string(),
      license: z.string(),
      commit: z.string().optional(),
      sha256: z.string(),
      fetchedAt: z.string(),
    }),
  ),
});

export type Word = z.infer<typeof WordSchema>;
export type Character = z.infer<typeof CharacterSchema>;
export type Sentence = z.infer<typeof SentenceSchema>;
export type PinyinChart = z.infer<typeof PinyinChartSchema>;
export type Mission = z.infer<typeof MissionSchema>;
export type AuthoredLine = z.infer<typeof AuthoredLineSchema>;
export type DialogueLine = z.infer<typeof DialogueLineSchema>;
export type Passage = z.infer<typeof PassageSchema>;
export type DataMeta = z.infer<typeof MetaSchema>;
