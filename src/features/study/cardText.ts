import type { StudyDeck } from '../../srs/deck';
import type { CardRecord } from '../../srs/engine';

/** What a card plays when you press Space. */
export function cardAudio(card: CardRecord, deck: StudyDeck): string | null {
  const { type, ref } = card.spec;
  if (type === 'sentence') return deck.sentencesById.get(ref)?.hanzi ?? null;
  if (type === 'writing') return ref;
  return deck.wordsById.get(ref)?.simplified ?? null;
}

/** Does the front start from sound (so it plays on its own)? */
export const audioFirst = (card: CardRecord) =>
  card.spec.type === 'listening' || card.spec.type === 'sentence';

export const CARD_PROMPTS: Record<CardRecord['spec']['type'], string> = {
  recognition: 'What does it mean, and how is it said?',
  listening: 'What did you hear?',
  production: 'Say it in Mandarin',
  sentence: 'Understand it, then say it',
  writing: 'Write it (on paper or with your finger)',
};

const POS: Record<string, string> = {
  n: 'noun',
  v: 'verb',
  a: 'adjective',
  d: 'adverb',
  r: 'pronoun',
  p: 'preposition',
  c: 'conjunction',
  u: 'particle',
  y: 'particle',
  m: 'number',
  q: 'measure word',
  f: 'place word',
  t: 'time word',
  s: 'place word',
  e: 'interjection',
  nr: 'name',
  ns: 'place name',
  vn: 'verb / noun',
  an: 'adjective / noun',
  ad: 'adjective / adverb',
  k: 'suffix',
  l: 'set phrase',
  g: 'morpheme',
  b: 'attributive',
  z: 'descriptive',
  cc: 'conjunction',
};

export function posName(pos: string): string {
  return POS[pos] ?? POS[pos[0] ?? ''] ?? pos;
}
