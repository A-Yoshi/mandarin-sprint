import { derive, effectiveEvents, type Deck } from './engine';
import { makeEvent, type NewEvent, type ProgressEvent, type Rating } from './events';
import { buildQueue, forecast, learnedOnDay, newWordLimit, nextWords } from './queue';
import { CardState, LEECH_LAPSES } from './scheduler';
import { dayStartMs, studyDay } from './time';

const OFFSET = 0;
const dayOf = (ms: number) => studyDay(ms, OFFSET);
const D0 = studyDay(Date.parse('2026-12-20T12:00:00Z'), OFFSET);
const MIN = 60_000;
/** ms at `hour` local on journey day `n` (1-based). */
const at = (n: number, hour = 10, min = 0) =>
  dayStartMs(D0 + n - 1, OFFSET) + (hour - 4) * 3_600_000 + min * MIN;
const dayEnd = (n: number) => dayStartMs(D0 + n, OFFSET);

const deck: Deck = {
  words: [
    { id: 'w0001', characters: ['你', '好'], sentenceIds: ['t1'] },
    { id: 'w0002', characters: ['我'], sentenceIds: ['t1', 't2'] },
    { id: 'w0003', characters: ['是'], sentenceIds: [] },
  ],
  writingChars: new Set(['你', '好', '我']),
};

class Log {
  events: ProgressEvent[] = [];
  add(e: NewEvent, t: number) {
    const ev = makeEvent(e, t);
    this.events.push(ev);
    return ev;
  }
  learn(wordId: string, t: number) {
    return this.add({ type: 'learned', wordId }, t);
  }
  review(cardId: string, rating: Rating, t: number) {
    return this.add({ type: 'review', cardId, rating }, t);
  }
  state() {
    return derive(this.events, deck, { dayOf });
  }
}

const ids = (q: ReturnType<typeof buildQueue>) => q.map((i) => i.card.spec.id);

describe('derive', () => {
  it('creates cards when a word is learned, each with its own FSRS state', () => {
    const log = new Log();
    log.learn('w0001', at(1));
    const s = log.state();
    expect([...s.cards.keys()]).toEqual([
      'recognition:w0001',
      'listening:w0001',
      'production:w0001',
      'sentence:t1',
      'writing:你',
      'writing:好',
    ]);
    expect([...s.cards.values()].every((c) => c.fsrs === null)).toBe(true);
    expect(s.startDay).toBe(D0);
  });

  it('shares a sentence card between words instead of duplicating it', () => {
    const log = new Log();
    log.learn('w0001', at(1));
    log.learn('w0002', at(1, 11));
    const s = log.state();
    expect(s.cards.get('sentence:t1')!.spec.wordId).toBe('w0001');
    expect(s.cards.has('sentence:t2')).toBe(true);
  });

  it('applies reviews and ignores unknown cards and words', () => {
    const log = new Log();
    log.learn('w0001', at(1));
    log.learn('w9999', at(1));
    log.review('recognition:w0001', 3, at(1, 10, 1));
    log.review('recognition:w0404', 3, at(1, 10, 2));
    const s = log.state();
    expect(s.cards.get('recognition:w0001')!.fsrs!.state).toBe(CardState.Learning);
    expect(s.learned.size).toBe(1);
  });

  it('undo removes exactly the targeted event, and replay is order-independent', () => {
    const log = new Log();
    log.learn('w0001', at(1));
    log.review('recognition:w0001', 3, at(1, 10, 1));
    const bad = log.review('recognition:w0001', 1, at(1, 10, 12));
    log.add({ type: 'undo', targetId: bad.id }, at(1, 10, 13));
    const withUndo = log.state().cards.get('recognition:w0001')!;
    expect(withUndo.history).toHaveLength(1);
    expect(withUndo.fsrs!.lapses).toBe(0);

    const shuffled = [...log.events].reverse();
    expect(derive(shuffled, deck, { dayOf }).cards.get('recognition:w0001')).toEqual(withUndo);
    expect(effectiveEvents(log.events).map((e) => e.type)).toEqual(['learned', 'review']);
  });

  it('undoing a learn removes the word and its cards', () => {
    const log = new Log();
    const e = log.learn('w0001', at(1));
    log.add({ type: 'undo', targetId: e.id }, at(1, 11));
    const s = log.state();
    expect(s.learned.size).toBe(0);
    expect(s.cards.size).toBe(0);
  });

  it('flags and suspends a leech after 8 lapses', () => {
    const log = new Log();
    log.learn('w0001', at(1));
    let t = at(1);
    const id = 'recognition:w0001';
    // Graduate, then fail it repeatedly.
    log.review(id, 3, (t += MIN));
    log.review(id, 3, (t += 10 * MIN));
    for (let i = 0; i < LEECH_LAPSES; i++) {
      const s = log.state().cards.get(id)!;
      expect(s.leech).toBe(false);
      t = Math.max(t + MIN, s.fsrs!.due);
      log.review(id, 1, t); // lapse
      t += 10 * MIN;
      log.review(id, 3, t); // relearn
    }
    const card = log.state().cards.get(id)!;
    expect(card.fsrs!.lapses).toBe(LEECH_LAPSES);
    expect(card.leech).toBe(true);
    expect(card.suspended).toBe(true);
    log.add({ type: 'unsuspend', cardId: id }, t + MIN);
    expect(log.state().cards.get(id)!.suspended).toBe(false);
    expect(log.state().cards.get(id)!.leech).toBe(true);
  });
});

describe('buildQueue', () => {
  it('shows only day-0 cards on the learn day, then unlocks the rest over the following days', () => {
    const log = new Log();
    log.learn('w0001', at(1));
    const q1 = buildQueue(log.state(), { now: at(1, 10, 1), dayEnd: dayEnd(1) });
    expect(ids(q1)).toEqual(['recognition:w0001']);
    // Day 4: production is available but siblings share a group: only one word card is offered.
    const q4 = buildQueue(log.state(), { now: at(4), dayEnd: dayEnd(4) });
    expect(ids(q4).filter((id) => id.endsWith('w0001'))).toHaveLength(1);
    expect(ids(q4)).toContain('sentence:t1');
  });

  it('never shows a sibling on the same day once one card of the word was reviewed', () => {
    const log = new Log();
    log.learn('w0001', at(1));
    let t = at(5);
    log.review('recognition:w0001', 3, t);
    // Still in learning steps: the same card comes back, siblings do not.
    t += 11 * MIN;
    let q = buildQueue(log.state(), { now: t, dayEnd: dayEnd(5) });
    expect(ids(q)).toContain('recognition:w0001');
    expect(ids(q)).not.toContain('listening:w0001');
    expect(ids(q)).not.toContain('production:w0001');
    log.review('recognition:w0001', 3, t);
    q = buildQueue(log.state(), { now: t + MIN, dayEnd: dayEnd(5) });
    expect(ids(q).some((id) => id.endsWith(':w0001'))).toBe(false);
    // Next day a sibling is offered again.
    q = buildQueue(log.state(), { now: at(6), dayEnd: dayEnd(6) });
    expect(ids(q).filter((id) => id.endsWith(':w0001'))).toHaveLength(1);
  });

  it('respects suspend and bury (bury lasts until the next study day)', () => {
    const log = new Log();
    log.learn('w0003', at(1));
    log.add({ type: 'bury', cardId: 'recognition:w0003' }, at(1, 10, 1));
    expect(ids(buildQueue(log.state(), { now: at(1, 23), dayEnd: dayEnd(1) }))).toEqual([]);
    // 2 am the next calendar day is still the same study day.
    expect(ids(buildQueue(log.state(), { now: at(2, 2) - 0, dayEnd: dayEnd(1) }))).not.toContain(
      'recognition:w0003',
    );
    expect(ids(buildQueue(log.state(), { now: at(2), dayEnd: dayEnd(2) }))).toContain(
      'recognition:w0003',
    );
    log.add({ type: 'suspend', cardId: 'recognition:w0003' }, at(2));
    expect(ids(buildQueue(log.state(), { now: at(2, 11), dayEnd: dayEnd(2) }))).not.toContain(
      'recognition:w0003',
    );
  });

  it('orders learning cards, then reviews, then new cards', () => {
    const log = new Log();
    log.learn('w0001', at(1));
    log.learn('w0003', at(1));
    log.review('recognition:w0001', 3, at(1, 10, 1));
    log.review('recognition:w0001', 3, at(1, 10, 12)); // graduated: due in a day or more
    log.review('recognition:w0003', 1, at(3, 10));
    log.learn('w0002', at(3, 10));
    const s = log.state();
    const due = s.cards.get('recognition:w0001')!.fsrs!.due;
    const q = buildQueue(s, { now: at(3, 10, 2), dayEnd: dayEnd(3) });
    expect(q[0]!.card.spec.id).toBe('recognition:w0003');
    expect(q[0]!.kind).toBe('learning');
    const kinds = q.map((i) => i.kind);
    expect(kinds.indexOf('new')).toBeGreaterThan(kinds.lastIndexOf('review'));
    expect(due).toBeLessThan(dayEnd(3));
  });
});

describe('newWordLimit', () => {
  it('uses the bootcamp limit in week 1 and the setting afterwards', () => {
    expect(newWordLimit({ journeyDay: 1, due: 0, perDay: 33, learnedToday: 0 })).toEqual({
      limit: 13,
      remaining: 13,
      reason: 'bootcamp',
    });
    expect(newWordLimit({ journeyDay: 8, due: 0, perDay: 33, learnedToday: 10 })).toEqual({
      limit: 33,
      remaining: 23,
      reason: 'normal',
    });
  });

  it('halves above 200 reviews and pauses above 300', () => {
    expect(newWordLimit({ journeyDay: 9, due: 200, perDay: 33, learnedToday: 0 }).limit).toBe(33);
    expect(newWordLimit({ journeyDay: 9, due: 201, perDay: 33, learnedToday: 0 })).toEqual({
      limit: 16,
      remaining: 16,
      reason: 'reduced',
    });
    expect(newWordLimit({ journeyDay: 9, due: 300, perDay: 33, learnedToday: 20 })).toEqual({
      limit: 16,
      remaining: 0,
      reason: 'reduced',
    });
    expect(newWordLimit({ journeyDay: 9, due: 301, perDay: 33, learnedToday: 0 })).toEqual({
      limit: 0,
      remaining: 0,
      reason: 'paused',
    });
  });

  it('picks the next unlearned words in order and counts today’s', () => {
    const log = new Log();
    log.learn('w0002', at(1));
    const s = log.state();
    expect(nextWords(deck.words, s, 2).map((w) => w.id)).toEqual(['w0001', 'w0003']);
    expect(learnedOnDay(s, D0)).toBe(1);
    expect(learnedOnDay(s, D0 + 1)).toBe(0);
  });
});

describe('forecast', () => {
  it('counts reviews per day (overdue today) and cards unlocking', () => {
    const log = new Log();
    log.learn('w0001', at(1));
    log.review('recognition:w0001', 3, at(1, 10, 1));
    log.review('recognition:w0001', 3, at(1, 10, 12));
    const s = log.state();
    const f = forecast(s, D0 + 2, 7);
    expect(f).toHaveLength(7);
    expect(f.map((d) => d.day)).toEqual([0, 1, 2, 3, 4, 5, 6].map((i) => D0 + 2 + i));
    // The graduated card (due on day 2 or 3 → overdue/due by the 3rd day) is in the forecast once.
    expect(f.reduce((n, d) => n + d.reviews, 0)).toBe(1);
    // production unlocks on day 4 (D0+3) and writing on day 5 (D0+4).
    expect(f[1]!.unlocking).toBe(1);
    expect(f[2]!.unlocking).toBe(2);
  });
});

describe('paused card types', () => {
  it('holds writing cards back from the queue and forecast without touching them', () => {
    const log = new Log();
    log.learn('w0001', at(1));
    const s = log.state();
    const opts = { now: at(6), dayEnd: dayEnd(6) };
    const writing = (q: ReturnType<typeof buildQueue>) =>
      ids(q).filter((id) => id.startsWith('writing:'));
    expect(writing(buildQueue(s, opts))).not.toEqual([]);
    const skipTypes = new Set(['writing'] as const);
    expect(writing(buildQueue(s, { ...opts, skipTypes }))).toEqual([]);
    expect(s.cards.get('writing:你')!.fsrs).toBeNull();
    const unlocking = (f: ReturnType<typeof forecast>) => f.reduce((n, d) => n + d.unlocking, 0);
    expect(unlocking(forecast(s, D0, 7, skipTypes))).toBeLessThan(unlocking(forecast(s, D0, 7)));
  });
});
