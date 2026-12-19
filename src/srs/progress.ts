/**
 * XP, levels and streaks, derived from the event log. A day counts toward the
 * streak once the learner earns DAILY_GOAL_XP. Every 7 days of streak earns a
 * freeze, which covers one missed day automatically.
 */
import type { ProgressEvent } from './events';

export const XP = {
  review: { 1: 2, 2: 6, 3: 8, 4: 10 },
  learned: 15,
  activity: {
    bootcamp: 20,
    'tone-drill': 10,
    // Per sentence or word practised (phase 6).
    listening: 4,
    shadowing: 8,
    speaking: 6,
    mission: 40,
    reading: 30,
  },
} as const;

export const DAILY_GOAL_XP = 50;
export const FREEZE_EVERY = 7;
export const MAX_FREEZES = 2;

export function eventXp(e: ProgressEvent): number {
  switch (e.type) {
    case 'review':
      return XP.review[e.rating];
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

/** XP needed to reach `level` (level 1 needs 0): 100, 300, 600, 1000, ... */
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
  /** Has today's goal been met? */
  goalMet: boolean;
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
  const active = (d: number) => (xpByDay.get(d) ?? 0) >= DAILY_GOAL_XP;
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
    goalMet: todayXp >= DAILY_GOAL_XP,
  };
}
