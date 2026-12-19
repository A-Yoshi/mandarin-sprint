/** Thin wrapper over ts-fsrs with a plain, serializable card state. */
import { createEmptyCard, fsrs, generatorParameters, type Card, type Grade } from 'ts-fsrs';
import type { Rating } from './events';

export const enum CardState {
  New = 0,
  Learning = 1,
  Review = 2,
  Relearning = 3,
}

/** JSON-friendly FSRS card (dates as epoch ms). */
export interface FsrsCard {
  due: number;
  stability: number;
  difficulty: number;
  scheduledDays: number;
  learningSteps: number;
  reps: number;
  lapses: number;
  state: CardState;
  lastReview: number | null;
}

export const DEFAULT_RETENTION = 0.9;
/** A card that lapses this many times is a "leech". */
export const LEECH_LAPSES = 8;

function toCard(c: FsrsCard): Card {
  return {
    due: new Date(c.due),
    stability: c.stability,
    difficulty: c.difficulty,
    elapsed_days: 0,
    scheduled_days: c.scheduledDays,
    learning_steps: c.learningSteps,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state as number,
    ...(c.lastReview !== null ? { last_review: new Date(c.lastReview) } : {}),
  };
}

function fromCard(c: Card): FsrsCard {
  return {
    due: c.due.getTime(),
    stability: c.stability,
    difficulty: c.difficulty,
    scheduledDays: c.scheduled_days,
    learningSteps: c.learning_steps,
    reps: c.reps,
    lapses: c.lapses,
    state: c.state as number as CardState,
    lastReview: c.last_review ? c.last_review.getTime() : null,
  };
}

export function newCard(at: number): FsrsCard {
  return fromCard(createEmptyCard(new Date(at)));
}

export interface Scheduler {
  review(card: FsrsCard, rating: Rating, at: number): FsrsCard;
  /** Chance (0..1) of recalling the card at `at`. */
  retrievability(card: FsrsCard, at: number): number;
}

export function createScheduler(retention = DEFAULT_RETENTION): Scheduler {
  const f = fsrs(
    generatorParameters({
      request_retention: retention,
      enable_fuzz: true,
      enable_short_term: true,
    }),
  );
  return {
    review: (card, rating, at) =>
      fromCard(f.next(toCard(card), new Date(at), rating as Grade).card),
    retrievability: (card, at) =>
      card.state === CardState.New
        ? 0
        : (f.get_retrievability(toCard(card), new Date(at), false) as number),
  };
}
