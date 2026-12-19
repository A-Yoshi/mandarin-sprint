import { CardState, createScheduler, newCard } from './scheduler';
import { cardsForWord, parseCardId } from './cards';

const T0 = Date.parse('2026-12-20T10:00:00Z');
const MIN = 60_000;
const DAY = 86_400_000;

describe('scheduler', () => {
  const s = createScheduler();

  it('steps a new card through learning (1 min, 10 min) into review', () => {
    let c = newCard(T0);
    c = s.review(c, 3, T0);
    expect(c.state).toBe(CardState.Learning);
    expect(c.due - T0).toBe(10 * MIN);
    c = s.review(c, 3, T0 + 10 * MIN);
    expect(c.state).toBe(CardState.Review);
    expect(c.due - (T0 + 10 * MIN)).toBeGreaterThanOrEqual(DAY);
  });

  it('Again on a review card counts a lapse and relearns', () => {
    let c = s.review(s.review(newCard(T0), 3, T0), 3, T0 + 10 * MIN);
    c = s.review(c, 1, c.due);
    expect(c.state).toBe(CardState.Relearning);
    expect(c.lapses).toBe(1);
  });

  it('Easy schedules further out than Good, Good further than Hard', () => {
    const base = s.review(s.review(newCard(T0), 3, T0), 3, T0 + 10 * MIN);
    const at = base.due;
    const due = (r: 2 | 3 | 4) => s.review(base, r, at).due;
    expect(due(4)).toBeGreaterThan(due(3));
    expect(due(3)).toBeGreaterThan(due(2));
  });

  it('is deterministic (replaying gives identical states)', () => {
    const run = () => {
      let c = newCard(T0);
      let t = T0;
      for (const r of [3, 3, 3, 1, 3, 4, 2, 3] as const) {
        c = s.review(c, r, t);
        t = Math.max(c.due, t + MIN);
      }
      return c;
    };
    expect(run()).toEqual(run());
  });

  it('serializes to plain JSON', () => {
    const c = s.review(newCard(T0), 3, T0);
    expect(JSON.parse(JSON.stringify(c))).toEqual(c);
  });

  it('reports retrievability that falls over time', () => {
    const c = s.review(s.review(newCard(T0), 3, T0), 3, T0 + 10 * MIN);
    expect(s.retrievability(c, c.lastReview! + DAY)).toBeGreaterThan(
      s.retrievability(c, c.lastReview! + 30 * DAY),
    );
    expect(s.retrievability(newCard(T0), T0)).toBe(0);
  });
});

describe('cardsForWord', () => {
  const word = { id: 'w0001', characters: ['问', '题'], sentenceIds: ['t1', 't2', 't3'] };

  it('creates recognition, listening, production, up to two sentence cards and writing cards', () => {
    const cards = cardsForWord(word, 100, new Set(['问', '题']), new Set());
    expect(cards.map((c) => c.id)).toEqual([
      'recognition:w0001',
      'listening:w0001',
      'production:w0001',
      'sentence:t1',
      'sentence:t2',
      'writing:问',
      'writing:题',
    ]);
  });

  it('staggers harder cards over the following days', () => {
    const day = (id: string) =>
      cardsForWord(word, 100, new Set(['问']), new Set()).find((c) => c.id === id)!.availableDay;
    expect(day('recognition:w0001')).toBe(100);
    expect(day('sentence:t1')).toBe(101);
    expect(day('listening:w0001')).toBe(101);
    expect(day('production:w0001')).toBe(103);
    expect(day('writing:问')).toBe(104);
    expect(day('sentence:t2')).toBe(106);
  });

  it('gives each character only one writing card overall', () => {
    const claimed = new Set<string>();
    cardsForWord(word, 1, new Set(['问']), claimed);
    const again = cardsForWord(
      { id: 'w0002', characters: ['问'], sentenceIds: [] },
      2,
      new Set(['问']),
      claimed,
    );
    expect(again.some((c) => c.type === 'writing')).toBe(false);
  });

  it('adds cards for later sentences that this word makes readable', () => {
    const cards = cardsForWord(
      { id: 'w0009', characters: [], sentenceIds: [], laterSentenceIds: ['t7'] },
      10,
      new Set(),
      new Set(),
    );
    const s = cards.find((c) => c.id === 'sentence:t7')!;
    expect(s.availableDay).toBe(11);
    expect(s.group).toBe('sentence:t7');
  });

  it('groups word cards as siblings but not sentence cards', () => {
    const cards = cardsForWord(word, 1, new Set(), new Set());
    expect(new Set(cards.filter((c) => c.ref === 'w0001').map((c) => c.group)).size).toBe(1);
    expect(cards.find((c) => c.type === 'sentence')!.group).toBe('sentence:t1');
    expect(parseCardId('sentence:t1')).toEqual({ type: 'sentence', ref: 't1' });
  });
});
