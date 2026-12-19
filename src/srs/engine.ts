/**
 * Derives the learner's state by replaying the event log: which words are
 * learned, every card's FSRS state, suspensions, leeches and what was studied
 * today. Pure and deterministic, so it is easy to test and safe to re-run
 * after an import or a schema migration.
 */
import { cardsForWord, type CardSpec, type WordForCards } from './cards';
import type { ProgressEvent, Rating } from './events';
import {
  CardState,
  createScheduler,
  DEFAULT_RETENTION,
  LEECH_LAPSES,
  newCard,
  type FsrsCard,
  type Scheduler,
} from './scheduler';
import { studyDay as studyDayAt } from './time';

export interface CardRecord {
  spec: CardSpec;
  /** null until the card is first reviewed. */
  fsrs: FsrsCard | null;
  suspended: boolean;
  leech: boolean;
  /** Study day the card was buried for, if any. */
  buriedDay: number | null;
  /** Study day of the last review. */
  lastReviewDay: number | null;
  /** Ratings in order (for stats and leech detection). */
  history: { at: number; rating: Rating }[];
}

export interface WordProgress {
  wordId: string;
  learnedAt: number;
  learnedDay: number;
}

export interface Deck {
  /** All words in learning order. */
  words: readonly WordForCards[];
  /** Characters that get writing cards. */
  writingChars: ReadonlySet<string>;
}

export interface EngineOptions {
  retention?: number;
  /** Maps a timestamp to a study day. Defaults to local time with a 4 am rollover. */
  dayOf?: (ms: number) => number;
}

export interface DerivedState {
  cards: Map<string, CardRecord>;
  learned: Map<string, WordProgress>;
  /** First study day with any activity, or null if nothing has happened yet. */
  startDay: number | null;
  /** Events that are in effect (undone events and undo markers removed), oldest first. */
  effective: ProgressEvent[];
  /** For each sibling group, the study day and card of its most recent review. */
  groupReviews: Map<string, { day: number; cardId: string }>;
  scheduler: Scheduler;
  dayOf: (ms: number) => number;
}

export const compareEvents = (a: ProgressEvent, b: ProgressEvent) =>
  a.at - b.at || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

/** Removes undone events. Undos apply to the event they name; an undo can't itself be undone. */
export function effectiveEvents(events: readonly ProgressEvent[]): ProgressEvent[] {
  const undone = new Set<string>();
  for (const e of events) if (e.type === 'undo') undone.add(e.targetId);
  return events.filter((e) => e.type !== 'undo' && !undone.has(e.id)).sort(compareEvents);
}

export function derive(
  events: readonly ProgressEvent[],
  deck: Deck,
  opts: EngineOptions = {},
): DerivedState {
  const dayOf = opts.dayOf ?? ((ms: number) => studyDayAt(ms));
  const scheduler = createScheduler(opts.retention ?? DEFAULT_RETENTION);
  const wordsById = new Map(deck.words.map((w) => [w.id, w]));
  const cards = new Map<string, CardRecord>();
  const learned = new Map<string, WordProgress>();
  const groupReviews = new Map<string, { day: number; cardId: string }>();
  const claimedChars = new Set<string>();
  const effective = effectiveEvents(events);
  let startDay: number | null = null;

  for (const e of effective) {
    const day = dayOf(e.at);
    if (startDay === null && (e.type === 'learned' || e.type === 'review' || e.type === 'activity'))
      startDay = day;
    switch (e.type) {
      case 'learned': {
        const word = wordsById.get(e.wordId);
        if (!word || learned.has(word.id)) break;
        learned.set(word.id, { wordId: word.id, learnedAt: e.at, learnedDay: day });
        for (const spec of cardsForWord(word, day, deck.writingChars, claimedChars)) {
          if (cards.has(spec.id)) continue; // a sentence shared with an earlier word keeps its card
          cards.set(spec.id, {
            spec,
            fsrs: null,
            suspended: false,
            leech: false,
            buriedDay: null,
            lastReviewDay: null,
            history: [],
          });
        }
        break;
      }
      case 'review': {
        const card = cards.get(e.cardId);
        if (!card) break;
        const before = card.fsrs ?? newCard(e.at);
        card.fsrs = scheduler.review(before, e.rating, e.at);
        card.lastReviewDay = day;
        card.history.push({ at: e.at, rating: e.rating });
        groupReviews.set(card.spec.group, { day, cardId: card.spec.id });
        const lapses = card.fsrs.lapses;
        if (lapses > before.lapses && lapses >= LEECH_LAPSES && (lapses - LEECH_LAPSES) % 4 === 0) {
          // Like Anki: flag and suspend at 8 lapses, and again every 4 after that.
          card.leech = true;
          card.suspended = true;
        }
        break;
      }
      case 'suspend':
      case 'unsuspend':
      case 'bury': {
        const card = cards.get(e.cardId);
        if (!card) break;
        if (e.type === 'bury') card.buriedDay = day;
        else card.suspended = e.type === 'suspend';
        break;
      }
      case 'activity':
        break;
    }
  }
  return { cards, learned, startDay, effective, groupReviews, scheduler, dayOf };
}

/** Is the card hidden today because a sibling was already reviewed today? */
export function siblingBuried(state: DerivedState, card: CardRecord, today: number): boolean {
  const g = state.groupReviews.get(card.spec.group);
  return !!g && g.day === today && g.cardId !== card.spec.id;
}

export const isNew = (c: CardRecord) => c.fsrs === null || c.fsrs.state === CardState.New;
