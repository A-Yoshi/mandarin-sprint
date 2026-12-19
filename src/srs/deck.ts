/**
 * Turns the course data into a study deck: words in teaching order, which
 * example sentences each word gets, and which characters get writing cards.
 *
 * Sentence rule: a sentence is only shown once every word in it is learned.
 * Each word gets up to two sentences that contain it, preferring ones readable
 * as soon as the word is learned (ideally sentences that target it), then
 * short ones. If none is readable yet, the earliest-readable sentence is used,
 * and its card is created when its last unknown word is learned.
 */
import type { Character, Sentence, Word } from '../data/schema';
import { WRITING_CHAR_LIMIT, type WordForCards } from './cards';
import type { Deck } from './engine';

export const SENTENCES_PER_WORD = 2;
/** Sentence length (hanzi) that reads comfortably on a card. */
const IDEAL_MIN = 4;
const IDEAL_MAX = 12;

export interface StudyDeck extends Deck {
  words: readonly (WordForCards & Word)[];
  wordsById: ReadonlyMap<string, Word>;
  sentencesById: ReadonlyMap<string, Sentence>;
  charsByChar: ReadonlyMap<string, Character>;
  /** The sentence shown on the learn screen, if one is readable when the word is learned. */
  teachingSentence: ReadonlyMap<string, Sentence>;
  /** Words a sentence was chosen for (to highlight them). */
  sentenceFor: ReadonlyMap<string, readonly string[]>;
}

const lengthPenalty = (s: Sentence) =>
  s.length < IDEAL_MIN ? IDEAL_MIN - s.length : s.length > IDEAL_MAX ? s.length - IDEAL_MAX : 0;

export function chooseSentences(
  word: Pick<Word, 'id' | 'learnOrder'>,
  containing: readonly Sentence[],
  n = SENTENCES_PER_WORD,
): { sentence: Sentence; unlockOrder: number }[] {
  return containing
    .map((sentence) => ({ sentence, unlockOrder: Math.max(sentence.knownFrom, word.learnOrder) }))
    .sort(
      (a, b) =>
        a.unlockOrder - b.unlockOrder ||
        Number(b.sentence.targetWordId === word.id) - Number(a.sentence.targetWordId === word.id) ||
        lengthPenalty(a.sentence) - lengthPenalty(b.sentence) ||
        (a.sentence.id < b.sentence.id ? -1 : 1),
    )
    .slice(0, n);
}

export function buildDeck(
  words: readonly Word[],
  sentences: readonly Sentence[],
  characters: readonly Character[],
): StudyDeck {
  const ordered = [...words].sort((a, b) => a.learnOrder - b.learnOrder);
  const byOrder = new Map(ordered.map((w) => [w.learnOrder, w]));
  const containing = new Map<string, Sentence[]>();
  for (const s of sentences) {
    for (const id of new Set(s.wordIds)) {
      let list = containing.get(id);
      if (!list) containing.set(id, (list = []));
      list.push(s);
    }
  }

  const own = new Map<string, string[]>();
  const later = new Map<string, string[]>();
  const placed = new Set<string>();
  const teachingSentence = new Map<string, Sentence>();
  const sentenceFor = new Map<string, string[]>();
  for (const w of ordered) {
    for (const { sentence, unlockOrder } of chooseSentences(w, containing.get(w.id) ?? [])) {
      const forList = sentenceFor.get(sentence.id) ?? [];
      forList.push(w.id);
      sentenceFor.set(sentence.id, forList);
      if (unlockOrder === w.learnOrder) {
        if (!teachingSentence.has(w.id)) teachingSentence.set(w.id, sentence);
        if (placed.has(sentence.id)) continue; // already has a card from an earlier word
        const list = own.get(w.id) ?? [];
        list.push(sentence.id);
        own.set(w.id, list);
        placed.add(sentence.id);
      } else if (!placed.has(sentence.id)) {
        const unlocker = byOrder.get(unlockOrder);
        if (!unlocker) continue;
        const list = later.get(unlocker.id) ?? [];
        list.push(sentence.id);
        later.set(unlocker.id, list);
        placed.add(sentence.id);
      }
    }
  }

  const deckWords = ordered.map((w) => ({
    ...w,
    sentenceIds: own.get(w.id) ?? [],
    laterSentenceIds: later.get(w.id) ?? [],
  }));

  const usedChars = new Set(ordered.flatMap((w) => w.characters));
  const writingChars = new Set(
    characters
      .filter((c) => usedChars.has(c.char) && !c.componentOnly && c.frequencyRank !== null)
      .sort((a, b) => a.frequencyRank! - b.frequencyRank!)
      .slice(0, WRITING_CHAR_LIMIT)
      .map((c) => c.char),
  );

  return {
    words: deckWords,
    writingChars,
    wordsById: new Map(ordered.map((w) => [w.id, w])),
    sentencesById: new Map(sentences.map((s) => [s.id, s])),
    charsByChar: new Map(characters.map((c) => [c.char, c])),
    teachingSentence,
    sentenceFor,
  };
}
