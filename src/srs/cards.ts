/**
 * Which cards a word creates, and when they become available. Recognition and
 * the first sentence come on the day the word is learned; harder card types
 * follow a few days later so the daily load of new cards stays manageable.
 */
export type CardType = 'recognition' | 'listening' | 'production' | 'sentence' | 'writing';

export interface CardSpec {
  id: string;
  type: CardType;
  /** Word that created the card. */
  wordId: string;
  /** What the card shows: word id, sentence id or character. */
  ref: string;
  /** Cards in the same group are siblings: at most one per study day. */
  group: string;
  /** Study day from which the card can be shown. */
  availableDay: number;
}

/** Days after learning a word before each card type appears. */
export const CARD_DELAYS = {
  recognition: 0,
  sentence: 1,
  listening: 1,
  production: 3,
  writing: 4,
  secondSentence: 6,
} as const;

/** Characters among the most frequent this many get writing cards. */
export const WRITING_CHAR_LIMIT = 300;

export const cardId = (type: CardType, ref: string) => `${type}:${ref}`;

export function parseCardId(id: string): { type: CardType; ref: string } {
  const i = id.indexOf(':');
  return { type: id.slice(0, i) as CardType, ref: id.slice(i + 1) };
}

export interface WordForCards {
  id: string;
  characters: string[];
  /** Sentences that teach this word and are readable once it is learned (best first; two are used). */
  sentenceIds: string[];
  /**
   * Sentences chosen for EARLIER words that only become readable when this
   * word is learned (it was their last unknown word). Each gets a card then.
   */
  laterSentenceIds?: string[];
}

/**
 * Cards for a word learned on `day`. `writingChars` are characters that get a
 * writing card; `claimedChars` are those already given one by an earlier word
 * (mutated: each character gets one writing card overall).
 */
export function cardsForWord(
  word: WordForCards,
  day: number,
  writingChars: ReadonlySet<string>,
  claimedChars: Set<string>,
): CardSpec[] {
  const g = `word:${word.id}`;
  const cards: CardSpec[] = [
    {
      id: cardId('recognition', word.id),
      type: 'recognition',
      wordId: word.id,
      ref: word.id,
      group: g,
      availableDay: day + CARD_DELAYS.recognition,
    },
    {
      id: cardId('listening', word.id),
      type: 'listening',
      wordId: word.id,
      ref: word.id,
      group: g,
      availableDay: day + CARD_DELAYS.listening,
    },
    {
      id: cardId('production', word.id),
      type: 'production',
      wordId: word.id,
      ref: word.id,
      group: g,
      availableDay: day + CARD_DELAYS.production,
    },
  ];
  word.sentenceIds.slice(0, 2).forEach((sid, i) => {
    cards.push({
      id: cardId('sentence', sid),
      type: 'sentence',
      wordId: word.id,
      ref: sid,
      group: `sentence:${sid}`,
      availableDay: day + (i === 0 ? CARD_DELAYS.sentence : CARD_DELAYS.secondSentence),
    });
  });
  for (const sid of word.laterSentenceIds ?? []) {
    cards.push({
      id: cardId('sentence', sid),
      type: 'sentence',
      wordId: word.id,
      ref: sid,
      group: `sentence:${sid}`,
      availableDay: day + CARD_DELAYS.sentence,
    });
  }
  for (const ch of word.characters) {
    if (!writingChars.has(ch) || claimedChars.has(ch)) continue;
    claimedChars.add(ch);
    cards.push({
      id: cardId('writing', ch),
      type: 'writing',
      wordId: word.id,
      ref: ch,
      group: `char:${ch}`,
      availableDay: day + CARD_DELAYS.writing,
    });
  }
  return cards;
}
