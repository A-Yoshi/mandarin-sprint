import type { Sentence } from '../../data/schema';
import { derive, type Deck } from '../../srs/engine';
import { makeEvent, type ProgressEvent } from '../../srs/events';
import { dayStartMs, studyDay } from '../../srs/time';
import { COMPREHENSION_RATING, practiceSentences } from './practiceSentences';

const dayOf = (ms: number) => studyDay(ms, 0);
const D0 = studyDay(Date.parse('2026-12-20T12:00:00Z'), 0);
const at = (n: number, hour = 10) => dayStartMs(D0 + n - 1, 0) + (hour - 4) * 3_600_000;
const dayEnd = (n: number) => dayStartMs(D0 + n, 0);

const deck: Deck = {
  words: [
    { id: 'w1', characters: ['你'], sentenceIds: ['t1'] },
    { id: 'w2', characters: ['我'], sentenceIds: ['t2', 't3'] },
  ],
  writingChars: new Set(),
};
const sentence = (id: string): Sentence => ({
  id,
  hanzi: '你好。',
  pinyin: 'nǐ hǎo | 。',
  english: 'Hello.',
  tokens: ['你好', '。'],
  wordIds: ['w1'],
  targetWordId: 'w1',
  length: 2,
  knownFrom: 0,
  source: 'tatoeba',
  reviewed: true,
  tatoeba: null,
});
const byId = new Map(['t1', 't2', 't3'].map((id) => [id, sentence(id)]));

function state(events: ProgressEvent[]) {
  return derive(events, deck, { dayOf });
}

describe('practiceSentences', () => {
  it('only offers sentences of learned words once their card has unlocked', () => {
    const events = [makeEvent({ type: 'learned', wordId: 'w1' }, at(1))];
    // Sentence cards unlock the day after the word is learned.
    expect(
      practiceSentences(state(events), byId, { now: at(1, 12), dayEnd: dayEnd(1), limit: 10 }),
    ).toEqual([]);
    const day2 = practiceSentences(state(events), byId, {
      now: at(2),
      dayEnd: dayEnd(2),
      limit: 10,
    });
    expect(day2.map((p) => p.cardId)).toEqual(['sentence:t1']);
    expect(day2[0]!.due).toBe(true);
  });

  it('puts due sentences first and respects the limit', () => {
    const events = [
      makeEvent({ type: 'learned', wordId: 'w1' }, at(1)),
      makeEvent({ type: 'learned', wordId: 'w2' }, at(1, 11)),
      makeEvent({ type: 'review', cardId: 'sentence:t1', rating: 4 }, at(2)),
    ];
    const list = practiceSentences(state(events), byId, {
      now: at(2, 12),
      dayEnd: dayEnd(2),
      limit: 10,
    });
    // t2 is new and unlocked today (due); t1 was just reviewed (not due); t3 unlocks on day 7.
    expect(list.map((p) => [p.cardId, p.due])).toEqual([
      ['sentence:t2', true],
      ['sentence:t1', false],
    ]);
    expect(
      practiceSentences(state(events), byId, { now: at(2, 12), dayEnd: dayEnd(2), limit: 1 }),
    ).toHaveLength(1);
  });

  it('maps comprehension to ratings', () => {
    expect(COMPREHENSION_RATING).toEqual({ yes: 3, partly: 2, no: 1 });
  });
});

describe('sentenceSyllables', () => {
  it('pairs each character with its tone and skips punctuation', async () => {
    const { sentenceSyllables } = await import('./sentenceTargets');
    expect(sentenceSyllables(sentence('t1'))).toEqual([
      { hanzi: '你', tone: 3 },
      { hanzi: '好', tone: 3 },
    ]);
    expect(sentenceSyllables({ ...sentence('t1'), pinyin: 'nǐ | 。' })).toBeNull();
  });
});
