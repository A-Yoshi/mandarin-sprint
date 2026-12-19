import { readFileSync } from 'node:fs';
import type { Character, Sentence, Word } from '../data/schema';
import { cardsForWord } from './cards';
import { buildDeck, chooseSentences } from './deck';

const load = <T>(name: string) => JSON.parse(readFileSync(`public/data/${name}.json`, 'utf8')) as T;

const sentence = (id: string, knownFrom: number, target: string, length = 6): Sentence =>
  ({ id, knownFrom, targetWordId: target, length, wordIds: [] }) as unknown as Sentence;

describe('chooseSentences', () => {
  const word = { id: 'w0010', learnOrder: 10 };

  it('prefers sentences readable right away, then ones that target the word, then good lengths', () => {
    const picked = chooseSentences(word, [
      sentence('late', 40, 'w0040'),
      sentence('other', 8, 'w0008'),
      sentence('mine-long', 10, 'w0010', 20),
      sentence('mine', 10, 'w0010'),
    ]);
    expect(picked.map((p) => p.sentence.id)).toEqual(['mine', 'mine-long']);
  });

  it('falls back to the earliest-readable sentence, unlocking later', () => {
    const picked = chooseSentences(word, [sentence('a', 50, 'w0050'), sentence('b', 30, 'w0030')]);
    expect(picked.map((p) => [p.sentence.id, p.unlockOrder])).toEqual([
      ['b', 30],
      ['a', 50],
    ]);
  });
});

describe('buildDeck with the real data', () => {
  const words = load<Word[]>('words');
  const sentences = load<Sentence[]>('sentences');
  const deck = buildDeck(words, sentences, load<Character[]>('characters'));
  const order = new Map(words.map((w) => [w.id, w.learnOrder]));

  it('only creates a sentence card once every word in the sentence is learned', () => {
    const claimed = new Set<string>();
    for (const w of deck.words) {
      for (const card of cardsForWord(w, 1, deck.writingChars, claimed)) {
        if (card.type !== 'sentence') continue;
        const s = deck.sentencesById.get(card.ref)!;
        const latest = Math.max(...s.wordIds.map((id) => order.get(id)!));
        expect(latest, `${s.hanzi} on ${w.simplified}`).toBeLessThanOrEqual(w.learnOrder);
      }
    }
  });

  it('teaches with a sentence that contains the word', () => {
    for (const [wordId, s] of deck.teachingSentence) expect(s.wordIds).toContain(wordId);
  });

  it('gives each sentence at most one card', () => {
    const ids = deck.words.flatMap((w) => [...w.sentenceIds, ...(w.laterSentenceIds ?? [])]);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('gives writing cards to at most 300 characters', () => {
    expect(deck.writingChars.size).toBeGreaterThan(200);
    expect(deck.writingChars.size).toBeLessThanOrEqual(300);
  });
});
