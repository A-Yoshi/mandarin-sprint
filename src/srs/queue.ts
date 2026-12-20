/**
 * What to study now: due cards (with sibling burying), new cards that have
 * become available, the daily new-word limit with throttling, and a 7-day
 * review forecast.
 */
import type { CardRecord, DerivedState } from './engine';
import { isNew, siblingBuried } from './engine';
import type { CardType } from './cards';
import { CardState } from './scheduler';

/** Learning cards due within this window can be shown early, so a session doesn't stall. */
export const LEARN_AHEAD_MS = 20 * 60_000;

/** Daily new-word limits. */
export const NEW_WORD_RULES = {
  bootcampDays: 7,
  bootcampLimit: 13,
  /** More reviews due than this halves today's new words. */
  reduceAbove: 200,
  /** More reviews due than this pauses new words for the day. */
  pauseAbove: 300,
} as const;

export interface QueueItem {
  card: CardRecord;
  kind: 'learning' | 'review' | 'new';
  /** When it is/was due (ms); new cards use the start of their available day. */
  due: number;
}

export interface QueueOptions {
  now: number;
  /** End of the current study day (ms). Review cards due before it are due today. */
  dayEnd: number;
  /** Card types held back by a setting (e.g. paused writing cards). */
  skipTypes?: ReadonlySet<CardType>;
}

function eligible(
  state: DerivedState,
  card: CardRecord,
  today: number,
  skipTypes?: ReadonlySet<CardType>,
): boolean {
  return (
    !card.suspended &&
    !skipTypes?.has(card.spec.type) &&
    card.buriedDay !== today &&
    card.spec.availableDay <= today &&
    !siblingBuried(state, card, today)
  );
}

/**
 * Cards to study now, at most one per sibling group (except the card already
 * in progress for that group today). Order: learning cards due now, then
 * reviews (most overdue first), then new cards in the order they became available.
 */
export function buildQueue(
  state: DerivedState,
  { now, dayEnd, skipTypes }: QueueOptions,
): QueueItem[] {
  const today = state.dayOf(now);
  const items: QueueItem[] = [];
  for (const card of state.cards.values()) {
    if (!eligible(state, card, today, skipTypes)) continue;
    const f = card.fsrs;
    if (isNew(card)) {
      items.push({ card, kind: 'new', due: card.spec.availableDay });
    } else if (f && (f.state === CardState.Learning || f.state === CardState.Relearning)) {
      if (f.due <= now + LEARN_AHEAD_MS) items.push({ card, kind: 'learning', due: f.due });
    } else if (f && f.due < dayEnd) {
      items.push({ card, kind: 'review', due: f.due });
    }
  }
  const rank = { learning: 0, review: 1, new: 2 } as const;
  items.sort(
    (a, b) =>
      rank[a.kind] - rank[b.kind] || a.due - b.due || (a.card.spec.id < b.card.spec.id ? -1 : 1),
  );

  // One card per sibling group per day. A group already reviewed today keeps
  // only the card that was reviewed (e.g. a recognition card in its learning steps).
  const seen = new Set<string>();
  return items.filter((it) => {
    const g = it.card.spec.group;
    if (seen.has(g)) return false;
    seen.add(g);
    return true;
  });
}

/** Number of non-new cards due today (the review load). */
export function dueCount(state: DerivedState, opts: QueueOptions): number {
  return buildQueue(state, opts).filter((i) => i.kind !== 'new').length;
}

/**
 * How many new words may be introduced today. Week 1 uses the bootcamp
 * limit; afterwards the setting. Heavy review days halve it, very heavy days pause it.
 */
export function newWordLimit(args: {
  journeyDay: number;
  due: number;
  perDay: number;
  learnedToday: number;
}): {
  limit: number;
  remaining: number;
  reason: 'bootcamp' | 'normal' | 'reduced' | 'paused';
} {
  const { journeyDay, due, perDay, learnedToday } = args;
  let limit: number;
  let reason: 'bootcamp' | 'normal' | 'reduced' | 'paused';
  if (due > NEW_WORD_RULES.pauseAbove) {
    limit = 0;
    reason = 'paused';
  } else {
    const base = journeyDay <= NEW_WORD_RULES.bootcampDays ? NEW_WORD_RULES.bootcampLimit : perDay;
    reason = journeyDay <= NEW_WORD_RULES.bootcampDays ? 'bootcamp' : 'normal';
    limit = base;
    if (due > NEW_WORD_RULES.reduceAbove) {
      limit = Math.floor(base / 2);
      reason = 'reduced';
    }
  }
  return { limit, remaining: Math.max(0, limit - learnedToday), reason };
}

/** The next words to learn, in order, skipping those already learned. */
export function nextWords<W extends { id: string }>(
  words: readonly W[],
  state: DerivedState,
  count: number,
): W[] {
  const out: W[] = [];
  for (const w of words) {
    if (out.length >= count) break;
    if (!state.learned.has(w.id)) out.push(w);
  }
  return out;
}

export function learnedOnDay(state: DerivedState, day: number): number {
  let n = 0;
  for (const w of state.learned.values()) if (w.learnedDay === day) n++;
  return n;
}

export interface ForecastDay {
  day: number;
  /** Reviews of cards already studied that fall due this day (today includes overdue). */
  reviews: number;
  /** Cards of already-learned words that unlock this day (production, writing, ...). */
  unlocking: number;
}

/**
 * Review forecast for the next `days` study days, from the cards that exist
 * now. It doesn't include words not yet learned, so later days are a floor.
 */
export function forecast(
  state: DerivedState,
  today: number,
  days = 7,
  skipTypes?: ReadonlySet<CardType>,
): ForecastDay[] {
  const out: ForecastDay[] = Array.from({ length: days }, (_, i) => ({
    day: today + i,
    reviews: 0,
    unlocking: 0,
  }));
  for (const card of state.cards.values()) {
    if (card.suspended || skipTypes?.has(card.spec.type)) continue;
    if (isNew(card)) {
      const i = Math.max(0, card.spec.availableDay - today);
      if (card.spec.availableDay > today && i < days) out[i]!.unlocking++;
      continue;
    }
    const i = Math.max(0, state.dayOf(card.fsrs!.due) - today);
    if (i < days) out[i]!.reviews++;
  }
  return out;
}
