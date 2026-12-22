/**
 * XP, levels and streaks, derived from the event log. XP tracks study time:
 * about 10 XP per minute, whatever the answer, so there's nothing to gain by
 * rating a card higher than it deserves. A day counts toward the streak once
 * the learner earns STREAK_XP (about ten minutes); the daily goal on Today is
 * the chosen session length in XP. Every 7 days of streak earns a freeze,
 * which covers one missed day automatically.
 */
import type { ProgressEvent } from './events';

/** XP per minute of study, the scale every value below follows. */
export const XP_PER_MINUTE = 10;

export const XP = {
  // ~12 s a card. The same for every rating, on purpose.
  review: 2,
  // ~60 s to meet a word: hear it, see it, write it.
  learned: 10,
  activity: {
    // Per lesson or test (~2.5 min).
    bootcamp: 25,
    // Per round (~2.5 min).
    'tone-drill': 25,
    // Per sentence or word practised.
    listening: 2,
    shadowing: 5,
    speaking: 2,
    // Per mission (~5 min) or passage (~4 min).
    mission: 50,
    reading: 40,
    // Per exercise (~20 s).
    exercise: 3,
    // Per conversation: listen, three questions, read along (~2 min).
    conversation: 20,
  },
} as const;

/** XP that makes a day count for the streak: about ten minutes of study. */
export const STREAK_XP = 100;

/** Today's goal: the chosen session length, in XP. */
export const dailyGoalXp = (sessionMinutes: number) => sessionMinutes * XP_PER_MINUTE;
export const FREEZE_EVERY = 7;
export const MAX_FREEZES = 2;

export function eventXp(e: ProgressEvent): number {
  switch (e.type) {
    case 'review':
      return XP.review;
    case 'learned':
      return XP.learned;
    case 'activity': {
      const base = XP.activity[e.kind];
      return Math.round(
        base * (e.score === undefined ? 1 : 0.5 + 0.5 * Math.max(0, Math.min(1, e.score))),
      );
    }
    default:
      return 0;
  }
}

/** XP needed to reach `level` (level 1 needs 0): 100, 300, 600, 1000, ... (level 10 ≈ 15 days of 30-minute sessions) */
export const xpForLevel = (level: number) => (100 * (level - 1) * level) / 2;

export function levelFor(xp: number): { level: number; into: number; span: number } {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level++;
  const start = xpForLevel(level);
  return { level, into: xp - start, span: xpForLevel(level + 1) - start };
}

export interface ProgressSummary {
  totalXp: number;
  xpByDay: Map<number, number>;
  todayXp: number;
  level: ReturnType<typeof levelFor>;
  streak: number;
  /** Longest streak so far. */
  bestStreak: number;
  freezes: number;
  /** Days that a freeze covered. */
  frozenDays: number[];
  /** Has today counted for the streak yet? */
  streakMet: boolean;
}

/** `events` must be effective events (undos applied). */
export function summarize(
  events: readonly ProgressEvent[],
  dayOf: (ms: number) => number,
  today: number,
): ProgressSummary {
  const xpByDay = new Map<number, number>();
  let totalXp = 0;
  for (const e of events) {
    const xp = eventXp(e);
    if (!xp) continue;
    totalXp += xp;
    const d = dayOf(e.at);
    xpByDay.set(d, (xpByDay.get(d) ?? 0) + xp);
  }
  const active = (d: number) => (xpByDay.get(d) ?? 0) >= STREAK_XP;
  const days = [...xpByDay.keys()];
  let streak = 0;
  let best = 0;
  let freezes = 0;
  const frozenDays: number[] = [];
  if (days.length) {
    const first = Math.min(...days);
    for (let d = first; d <= today; d++) {
      if (active(d)) {
        streak++;
        if (streak % FREEZE_EVERY === 0) freezes = Math.min(MAX_FREEZES, freezes + 1);
      } else if (d < today) {
        // A missed day (today isn't missed yet: there's still time).
        if (streak > 0 && freezes > 0) {
          freezes--;
          frozenDays.push(d);
        } else {
          streak = 0;
        }
      }
      best = Math.max(best, streak);
    }
  }
  const todayXp = xpByDay.get(today) ?? 0;
  return {
    totalXp,
    xpByDay,
    todayXp,
    level: levelFor(totalXp),
    streak,
    bestStreak: best,
    freezes,
    frozenDays,
    streakMet: todayXp >= STREAK_XP,
  };
}
