/**
 * Numbers for the stats page, all derived from the event log (via the
 * derived state), so they are recomputed after an import like everything else.
 */
import { PLAN } from '../data/plan';
import type { CardType } from './cards';
import type { DerivedState } from './engine';
import type { ActivityEvent, ProgressEvent } from './events';

/** Words planned by the end of each journey day (1-based), at `perDay` after the bootcamp. */
export function plannedWords(day: number, perDay: number, total: number): number {
  const boot = Math.min(day, PLAN.bootcampDays) * PLAN.bootcampWordsPerDay;
  const after = Math.max(0, day - PLAN.bootcampDays) * perDay;
  return Math.min(total, boot + after);
}

/** Cumulative words learned at the end of each journey day 1..days. */
export function learnedByDay(
  state: Pick<DerivedState, 'learned' | 'startDay'>,
  days: number,
): number[] {
  const out = new Array<number>(days).fill(0);
  if (state.startDay === null) return out;
  for (const w of state.learned.values()) {
    const i = w.learnedDay - state.startDay;
    if (i >= 0 && i < days) out[i]!++;
  }
  for (let i = 1; i < days; i++) out[i]! += out[i - 1]!;
  return out;
}

export interface Retention {
  type: CardType;
  passed: number;
  total: number;
}

/**
 * True retention per card type: of reviews made at least a day after the
 * card's previous review (so not first sightings or same-day relearning),
 * the share not rated Again.
 */
export function retentionByType(
  state: Pick<DerivedState, 'cards' | 'dayOf' | 'learned'>,
): Retention[] {
  const by = new Map<CardType, Retention>();
  for (const card of state.cards.values()) {
    // The first review is compared with the day the word was learned.
    let prevDay = state.learned.get(card.spec.wordId)?.learnedDay ?? Infinity;
    for (const { at, rating } of card.history) {
      const day = state.dayOf(at);
      const later = day > prevDay;
      prevDay = day;
      if (!later) continue;
      const r = by.get(card.spec.type) ?? { type: card.spec.type, passed: 0, total: 0 };
      r.total++;
      if (rating > 1) r.passed++;
      by.set(card.spec.type, r);
    }
  }
  const order: CardType[] = ['recognition', 'listening', 'sentence', 'production', 'writing'];
  return order.map((t) => by.get(t)).filter((r): r is Retention => !!r);
}

/**
 * Words that have stuck, not just been met: one of the word's cards was
 * recalled (not Again) on a later study day than its previous review (or,
 * for its first review, than the day the word was learned), and the
 * word's most recent review wasn't Again. A lapse takes the word out until it
 * is recalled again.
 */
export function rememberedWords(
  state: Pick<DerivedState, 'cards' | 'dayOf' | 'learned'>,
): Set<string> {
  const recalled = new Set<string>();
  const last = new Map<string, { at: number; rating: number }>();
  for (const card of state.cards.values()) {
    const h = card.history;
    const id = card.spec.wordId;
    // The first review is compared with the day the word was learned.
    let prevDay = state.learned.get(id)?.learnedDay ?? Infinity;
    for (const r of h) {
      const day = state.dayOf(r.at);
      if (r.rating > 1 && day > prevDay) recalled.add(id);
      prevDay = day;
    }
    const end = h[h.length - 1];
    if (end && (last.get(id)?.at ?? -Infinity) <= end.at)
      last.set(id, { at: end.at, rating: end.rating });
  }
  for (const id of recalled) if ((last.get(id)?.rating ?? 1) <= 1) recalled.delete(id);
  return recalled;
}

/** Seconds assumed for events that don't record their own time. */
export const ESTIMATED_SECONDS: Record<'review' | 'learned' | ActivityEvent['kind'], number> = {
  review: 12,
  learned: 60,
  bootcamp: 150,
  'tone-drill': 150,
  listening: 15,
  shadowing: 30,
  speaking: 15,
  mission: 300,
  reading: 240,
  exercise: 20,
  conversation: 120,
};

/** Seconds spent on one event: its own time if recorded, else an estimate. */
export function eventSeconds(e: ProgressEvent): number {
  switch (e.type) {
    case 'review':
      return e.ms !== undefined ? e.ms / 1000 : ESTIMATED_SECONDS.review;
    case 'learned':
      return ESTIMATED_SECONDS.learned;
    case 'activity':
      return e.ms !== undefined ? e.ms / 1000 : ESTIMATED_SECONDS[e.kind];
    default:
      return 0;
  }
}

/** Minutes studied per study day (keys are study days). */
export function minutesByDay(
  events: readonly ProgressEvent[],
  dayOf: (ms: number) => number,
): Map<number, number> {
  const out = new Map<number, number>();
  for (const e of events) {
    const s = eventSeconds(e);
    if (!s) continue;
    const d = dayOf(e.at);
    out.set(d, (out.get(d) ?? 0) + s / 60);
  }
  return out;
}

export interface WeakWord {
  wordId: string;
  /** Times forgotten (FSRS lapses), summed over the word's cards. */
  lapses: number;
  leech: boolean;
}

/** Words forgotten most often (at least `min` lapses), worst first. */
export function weakestWords(state: Pick<DerivedState, 'cards'>, n = 10, min = 2): WeakWord[] {
  const by = new Map<string, WeakWord>();
  for (const c of state.cards.values()) {
    const lapses = c.fsrs?.lapses ?? 0;
    if (!lapses && !c.leech) continue;
    const w = by.get(c.spec.wordId) ?? { wordId: c.spec.wordId, lapses: 0, leech: false };
    w.lapses += lapses;
    w.leech ||= c.leech;
    by.set(c.spec.wordId, w);
  }
  return [...by.values()]
    .filter((w) => w.lapses >= min || w.leech)
    .sort((a, b) => Number(b.leech) - Number(a.leech) || b.lapses - a.lapses)
    .slice(0, n);
}

/** Ids of missions or passages finished at least once. */
export function finished(
  events: readonly ProgressEvent[],
  kind: 'mission' | 'reading',
): Set<string> {
  const out = new Set<string>();
  for (const e of events) if (e.type === 'activity' && e.kind === kind && e.ref) out.add(e.ref);
  return out;
}
