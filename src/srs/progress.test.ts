import { makeEvent, type ProgressEvent } from './events';
import { dailyGoalXp, eventXp, levelFor, STREAK_XP, summarize, XP, xpForLevel } from './progress';
import { dayStartMs, studyDay } from './time';

const dayOf = (ms: number) => studyDay(ms, 0);
const D0 = studyDay(Date.parse('2026-12-20T12:00:00Z'), 0);
const noon = (d: number) => dayStartMs(D0 + d, 0) + 8 * 3_600_000;

/** Just enough XP for day offset d to count toward the streak. */
const goal = (d: number): ProgressEvent[] =>
  Array.from({ length: Math.ceil(STREAK_XP / XP.review) }, (_, i) =>
    makeEvent({ type: 'review', cardId: `recognition:w000${i}`, rating: 4 }, noon(d) + i),
  );
const days = (...ds: number[]) => ds.flatMap(goal);

describe('XP and levels', () => {
  it('scores events', () => {
    expect(eventXp(makeEvent({ type: 'review', cardId: 'x', rating: 1 }))).toBe(2);
    expect(eventXp(makeEvent({ type: 'learned', wordId: 'w0001' }))).toBe(10);
    expect(eventXp(makeEvent({ type: 'activity', kind: 'mission', score: 1 }))).toBe(50);
    expect(eventXp(makeEvent({ type: 'activity', kind: 'mission', score: 0 }))).toBe(25);
    expect(eventXp(makeEvent({ type: 'bury', cardId: 'x' }))).toBe(0);
  });

  it('gives the same XP whatever the rating', () => {
    const xp = ([1, 2, 3, 4] as const).map((rating) =>
      eventXp(makeEvent({ type: 'review', cardId: 'x', rating })),
    );
    expect(new Set(xp).size).toBe(1);
  });

  it('sets the daily goal from the session length', () => {
    expect(dailyGoalXp(15)).toBe(150);
    expect(dailyGoalXp(30)).toBe(300);
    expect(dailyGoalXp(45)).toBe(450);
  });

  it('levels up on a rising curve', () => {
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(2)).toBe(100);
    expect(xpForLevel(3)).toBe(300);
    expect(levelFor(0)).toEqual({ level: 1, into: 0, span: 100 });
    expect(levelFor(350)).toEqual({ level: 3, into: 50, span: 300 });
  });
});

describe('streaks', () => {
  it('counts consecutive goal days and does not break on an unfinished today', () => {
    const s = summarize(days(0, 1, 2), dayOf, D0 + 3);
    expect(s.streak).toBe(3);
    expect(s.streakMet).toBe(false);
    expect(summarize(days(0, 1, 2, 3), dayOf, D0 + 3).streakMet).toBe(true);
  });

  it('resets after a missed day without a freeze', () => {
    expect(summarize(days(0, 1, 3, 4), dayOf, D0 + 4).streak).toBe(2);
    expect(summarize(days(0, 1, 3, 4), dayOf, D0 + 4).bestStreak).toBe(2);
  });

  it('earns a freeze every 7 days and spends it on a missed day', () => {
    const s = summarize(days(0, 1, 2, 3, 4, 5, 6, 8, 9), dayOf, D0 + 9);
    expect(s.frozenDays).toEqual([D0 + 7]);
    expect(s.streak).toBe(9);
    expect(s.freezes).toBe(0);
    // A second miss with no freeze left ends it.
    expect(summarize(days(0, 1, 2, 3, 4, 5, 6, 8, 10), dayOf, D0 + 10).streak).toBe(1);
  });

  it('a day just below the goal does not count', () => {
    const almost = goal(0).slice(1);
    expect(summarize(almost, dayOf, D0 + 1).streak).toBe(0);
  });

  it('counts a session after midnight toward the previous study day', () => {
    // 01:30 on the next calendar day is before the 4 am rollover.
    const late = goal(0).map((e) => ({ ...e, at: dayStartMs(D0 + 1, 0) - 2.5 * 3_600_000 }));
    const s = summarize([...late, ...goal(1)], dayOf, D0 + 1);
    expect(s.xpByDay.get(D0)).toBeGreaterThanOrEqual(STREAK_XP);
    expect(s.streak).toBe(2);
  });
});
