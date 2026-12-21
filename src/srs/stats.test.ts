import { achievementStatus, type AchievementInput } from './achievements';
import { derive, type Deck } from './engine';
import { makeEvent, type NewEvent, type ProgressEvent } from './events';
import { journeyNodes } from './journey';
import {
  eventSeconds,
  finished,
  learnedByDay,
  minutesByDay,
  plannedWords,
  rememberedWords,
  retentionByType,
  weakestWords,
} from './stats';
import { dayStartMs, studyDay } from './time';

const dayOf = (ms: number) => studyDay(ms, 0);
const D0 = studyDay(Date.parse('2026-12-20T12:00:00Z'), 0);
/** 10 am on journey day n (1-based). */
const at = (n: number, min = 0) => dayStartMs(D0 + n - 1, 0) + 6 * 3_600_000 + min * 60_000;

const deck: Deck = {
  words: [
    { id: 'w0001', characters: ['你', '好'], sentenceIds: [] },
    { id: 'w0002', characters: ['我'], sentenceIds: [] },
    { id: 'w0003', characters: ['是'], sentenceIds: [] },
  ],
  writingChars: new Set(),
};

function log(items: [NewEvent, number][]): ProgressEvent[] {
  return items.map(([e, t]) => makeEvent(e, t));
}
const state = (events: ProgressEvent[]) => derive(events, deck, { dayOf });

describe('plannedWords', () => {
  it('follows the bootcamp, then the daily pace, capped at the list', () => {
    expect(plannedWords(0, 33, 1000)).toBe(0);
    expect(plannedWords(7, 33, 1000)).toBe(91);
    expect(plannedWords(8, 33, 1000)).toBe(124);
    expect(plannedWords(30, 33, 1000)).toBe(850);
    expect(plannedWords(30, 50, 1000)).toBe(1000);
  });
});

describe('learnedByDay', () => {
  it('is cumulative per journey day', () => {
    const s = state(
      log([
        [{ type: 'learned', wordId: 'w0001' }, at(1)],
        [{ type: 'learned', wordId: 'w0002' }, at(1, 5)],
        [{ type: 'learned', wordId: 'w0003' }, at(3)],
      ]),
    );
    expect(learnedByDay(s, 4)).toEqual([2, 2, 3, 3]);
    expect(learnedByDay(state([]), 2)).toEqual([0, 0]);
  });
});

describe('retentionByType', () => {
  it('counts only reviews a day or more after the previous one', () => {
    const s = state(
      log([
        [{ type: 'learned', wordId: 'w0001' }, at(1)],
        [{ type: 'review', cardId: 'recognition:w0001', rating: 3 }, at(1, 1)],
        [{ type: 'review', cardId: 'recognition:w0001', rating: 1 }, at(1, 10)], // same day
        [{ type: 'review', cardId: 'recognition:w0001', rating: 3 }, at(2)],
        [{ type: 'review', cardId: 'recognition:w0001', rating: 1 }, at(5)],
      ]),
    );
    expect(retentionByType(s)).toEqual([{ type: 'recognition', passed: 1, total: 2 }]);
  });

  it('counts a first review on a later day than learning', () => {
    const s = state(
      log([
        [{ type: 'learned', wordId: 'w0002' }, at(1)],
        [{ type: 'review', cardId: 'recognition:w0002', rating: 3 }, at(2)],
      ]),
    );
    expect(retentionByType(s)).toEqual([{ type: 'recognition', passed: 1, total: 1 }]);
  });
});

describe('rememberedWords', () => {
  const learn = (w: string): [NewEvent, number] => [{ type: 'learned', wordId: w }, at(1)];
  const rev = (w: string, rating: 1 | 3, n: number, min = 0): [NewEvent, number] => [
    { type: 'review', cardId: `recognition:${w}`, rating },
    at(n, min),
  ];

  it('needs a recall on a later day, and drops a word after a lapse', () => {
    const s = state(
      log([
        learn('w0001'),
        learn('w0002'),
        learn('w0003'),
        rev('w0001', 3, 1, 1),
        rev('w0001', 3, 1, 5), // same day only: not yet
        rev('w0002', 3, 1, 1),
        rev('w0002', 3, 2), // next day: remembered
        rev('w0003', 3, 1, 1),
        rev('w0003', 3, 2),
        rev('w0003', 1, 4), // lapsed since
      ]),
    );
    expect([...rememberedWords(s)]).toEqual(['w0002']);
  });

  it('counts a word again once a lapse is recalled', () => {
    const s = state(
      log([
        learn('w0003'),
        rev('w0003', 3, 1, 1),
        rev('w0003', 3, 2),
        rev('w0003', 1, 4),
        rev('w0003', 3, 4, 10),
      ]),
    );
    expect([...rememberedWords(s)]).toEqual(['w0003']);
  });

  it('counts a first review on a later day than learning', () => {
    const s = state(
      log([learn('w0001'), rev('w0001', 3, 2), learn('w0002'), rev('w0002', 3, 1, 5)]),
    );
    expect([...rememberedWords(s)]).toEqual(['w0001']);
  });
});

describe('time and weak words', () => {
  it('uses recorded time when there is one, else an estimate', () => {
    expect(eventSeconds(makeEvent({ type: 'review', cardId: 'x', rating: 3, ms: 30_000 }))).toBe(
      30,
    );
    expect(eventSeconds(makeEvent({ type: 'review', cardId: 'x', rating: 3 }))).toBe(12);
    expect(eventSeconds(makeEvent({ type: 'activity', kind: 'mission' }))).toBe(300);
    expect(eventSeconds(makeEvent({ type: 'undo', targetId: 'x' }))).toBe(0);
    const m = minutesByDay(
      log([
        [{ type: 'review', cardId: 'x', rating: 3, ms: 60_000 }, at(1)],
        [{ type: 'activity', kind: 'reading', ms: 120_000 }, at(1, 2)],
      ]),
      dayOf,
    );
    expect(m.get(D0)).toBe(3);
  });

  it('lists words forgotten at least twice, worst first', () => {
    const events: [NewEvent, number][] = [
      [{ type: 'learned', wordId: 'w0001' }, at(1)],
      [{ type: 'learned', wordId: 'w0002' }, at(1)],
    ];
    // Learn, then forget w0001 three times and w0002 once, on separate days.
    for (let d = 2; d <= 7; d++) {
      events.push([
        { type: 'review', cardId: 'recognition:w0001', rating: d % 2 ? 1 : 4 },
        at(d * 4),
      ]);
    }
    events.push([{ type: 'review', cardId: 'recognition:w0002', rating: 4 }, at(2)]);
    events.push([{ type: 'review', cardId: 'recognition:w0002', rating: 1 }, at(9)]);
    const weak = weakestWords(state(log(events)));
    expect(weak.map((w) => w.wordId)).toEqual(['w0001']);
    expect(weak[0]!.lapses).toBeGreaterThanOrEqual(2);
  });

  it('collects finished missions and passages', () => {
    const e = log([
      [{ type: 'activity', kind: 'mission', ref: 'm1', score: 0.5 }, at(1)],
      [{ type: 'activity', kind: 'mission', ref: 'm1', score: 1 }, at(2)],
      [{ type: 'activity', kind: 'reading', ref: 'p1' }, at(2)],
    ]);
    expect([...finished(e, 'mission')]).toEqual(['m1']);
    expect([...finished(e, 'reading')]).toEqual(['p1']);
  });
});

describe('journeyNodes', () => {
  const reviews = (n: number, count: number) =>
    Array.from(
      { length: count },
      (_, i) => [{ type: 'review', cardId: 'x', rating: 4 }, at(n, i)] as [NewEvent, number],
    );

  it('gives stars per day: studied, streak day, and a full session', () => {
    const s = state(
      log([
        ...reviews(1, 2), // 4 XP: one star
        ...reviews(2, 80), // 160 XP: a full session, but day 2's test not passed
        [{ type: 'activity', kind: 'bootcamp', ref: 'bootcamp-test-3', score: 1 }, at(3)],
        ...reviews(3, 70), // 25 + 140 XP and test 3 passed: three stars
      ]),
    );
    const nodes = journeyNodes(s, D0 + 4, 33, 1000, 150);
    expect(nodes).toHaveLength(30);
    expect(nodes.slice(0, 6).map((n) => [n.status, n.stars])).toEqual([
      ['done', 1],
      ['done', 2],
      ['done', 3],
      ['missed', 0],
      ['today', 0],
      ['locked', 0],
    ]);
    expect(nodes[0]!.region).toBe('Sound Garden');
    expect(nodes[29]!.region).toBe('Night Train');
    expect(nodes[7]!.wordsPlanned).toBe(33);
  });

  it('gives a post-bootcamp day three stars for a full session alone', () => {
    const s = state(log([...reviews(1, 1), ...reviews(8, 50), ...reviews(9, 75)]));
    const nodes = journeyNodes(s, D0 + 10, 33, 1000, 150);
    expect(nodes[7]!.stars).toBe(2); // 100 XP
    expect(nodes[8]!.stars).toBe(3); // 150 XP
  });

  it('starts at day 1 before anything is studied', () => {
    const nodes = journeyNodes(state([]), D0, 33, 1000, 150);
    expect(nodes[0]!.status).toBe('today');
    expect(nodes[1]!.status).toBe('locked');
  });
});

describe('achievements', () => {
  const base: AchievementInput = {
    wordsLearned: 0,
    wordsRemembered: 0,
    totalWords: 1000,
    charactersKnown: 0,
    bootcampPassed: 0,
    tonePairsMastered: 0,
    missionsDone: 0,
    missionsTotal: 11,
    passagesDone: 0,
    passagesTotal: 8,
    bestStreak: 0,
    level: 1,
  };
  const earned = (i: AchievementInput) =>
    achievementStatus(i)
      .filter((a) => a.earned)
      .map((a) => a.achievement.id);

  it('earns nothing at the start', () => {
    expect(earned(base)).toEqual([]);
  });

  it('earns milestones from the derived numbers', () => {
    expect(
      earned({ ...base, wordsLearned: 120, missionsDone: 1, bestStreak: 7, bootcampPassed: 7 }),
    ).toEqual(['first-word', 'bootcamp', 'words-100', 'first-mission', 'streak-7']);
    const tone = achievementStatus({ ...base, tonePairsMastered: 12 }).find(
      (a) => a.achievement.id === 'tone-pairs',
    )!;
    expect([tone.progress, tone.target, tone.earned]).toEqual([12, 20, false]);
  });
});
