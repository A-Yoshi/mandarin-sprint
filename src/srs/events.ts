/**
 * The event log is the source of truth for progress. Everything else (card
 * states, XP, streaks, stats) is derived by replaying it, so import/export and
 * later features never lose or corrupt progress.
 */
export const EVENT_SCHEMA_VERSION = 1;

export type Rating = 1 | 2 | 3 | 4; // Again, Hard, Good, Easy

interface Base {
  /** Unique, sortable id. */
  id: string;
  /** Epoch milliseconds. */
  at: number;
}

/** A word was introduced (its cards become available). */
export interface LearnedEvent extends Base {
  type: 'learned';
  wordId: string;
}

/** A card was rated. */
export interface ReviewEvent extends Base {
  type: 'review';
  cardId: string;
  rating: Rating;
  /** Time spent on the card in ms (capped). */
  ms?: number;
}

/** Undo an earlier event (only reviews and learns can be undone). */
export interface UndoEvent extends Base {
  type: 'undo';
  targetId: string;
}

/** Suspend: hide until unsuspended. Bury: hide until the next study day. */
export interface SuspendEvent extends Base {
  type: 'suspend' | 'unsuspend' | 'bury';
  cardId: string;
}

/** Non-card practice: drills, listening, shadowing, missions, reading. */
export interface ActivityEvent extends Base {
  type: 'activity';
  kind:
    | 'bootcamp'
    | 'tone-drill'
    | 'listening'
    | 'shadowing'
    | 'speaking'
    | 'mission'
    | 'reading'
    /** One exercise in a lesson or practice round; ref is its type. */
    | 'exercise'
    | 'conversation';
  /** What was practised (e.g. a mission id or tone pair). */
  ref?: string;
  /** 0..1 where it makes sense. */
  score?: number;
  ms?: number;
  /** Per-item detail, e.g. tone results: { "3-3": [correct, total] }. */
  detail?: Record<string, [number, number]>;
}

export type ProgressEvent = LearnedEvent | ReviewEvent | UndoEvent | SuspendEvent | ActivityEvent;

/** Distributive Omit, so each event type keeps its own fields. */
export type NewEvent = ProgressEvent extends infer E
  ? E extends ProgressEvent
    ? Omit<E, 'id' | 'at'>
    : never
  : never;

let counter = 0;

/** Sortable unique id: time in base 36, then a counter and random suffix. */
export function eventId(at: number): string {
  counter = (counter + 1) % 1296;
  const rand = Math.floor(Math.random() * 1296);
  return `${at.toString(36).padStart(9, '0')}-${counter.toString(36).padStart(2, '0')}${rand.toString(36).padStart(2, '0')}`;
}

export function makeEvent(e: NewEvent, at = Date.now()): ProgressEvent {
  return { ...e, id: eventId(at), at } as ProgressEvent;
}

/** Max time counted for one card, so a card left open doesn't inflate stats. */
export const MAX_CARD_MS = 60_000;
