import { readFileSync } from 'node:fs';
import type { Character, Sentence, Word } from '../data/schema';
import { buildDeck } from '../srs/deck';
import { makeEvent, type ProgressEvent } from '../srs/events';
import { nextWords } from '../srs/queue';
import { planSession } from '../srs/session';
import { deriveFor, todayNumbers } from './study';

const load = <T>(name: string) => JSON.parse(readFileSync(`public/data/${name}.json`, 'utf8')) as T;
const deck = buildDeck(
  load<Word[]>('words'),
  load<Sentence[]>('sentences'),
  load<Character[]>('characters'),
);
const DAY = 86_400_000;
const T0 = new Date(2026, 11, 20, 10, 0).getTime();

describe('today’s numbers over the first days', () => {
  it('limits day 1 to the bootcamp quota, then brings reviews and unlocked cards on day 2', () => {
    let events: ProgressEvent[] = [];
    let t = todayNumbers(deriveFor(events, deck, 0.9), T0, 33);
    expect(t).toMatchObject({ journeyDay: 1, cardsToday: 0, newWords: { remaining: 13 } });

    const state0 = deriveFor(events, deck, 0.9);
    const words = nextWords(deck.words, state0, t.newWords.remaining);
    events = words.map((w, i) => makeEvent({ type: 'learned', wordId: w.id }, T0 + i * 1000));
    t = todayNumbers(deriveFor(events, deck, 0.9), T0 + 60_000, 33);
    expect(t.newWords.remaining).toBe(0);
    expect(t.cardsToday).toBe(13); // one recognition card per new word

    const day2 = todayNumbers(deriveFor(events, deck, 0.9), T0 + DAY, 33);
    expect(day2.journeyDay).toBe(2);
    expect(day2.newWords.remaining).toBe(13);
    // Recognition (not yet reviewed) plus a sibling per word at most: listening/sentence cards unlock.
    expect(day2.cardsToday).toBeGreaterThanOrEqual(13);
    expect(day2.listeningToday).toBeGreaterThan(0);

    const plan = planSession({
      minutes: 30,
      mode: 'today',
      due: day2.cardsToday,
      listeningDue: day2.listeningToday,
      newRemaining: day2.newWords.remaining,
      bootcampDay: day2.bootcampDay,
    });
    expect(plan.some((s) => s.kind === 'learn')).toBe(true);
    expect(plan).toContainEqual({ kind: 'bootcamp', day: 1 });
  });
});
