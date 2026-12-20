/**
 * Study state for React: the course deck, the learner's derived SRS state and
 * today's numbers. Derivation is cached on the event log, so the hook and the
 * session runners (which read the latest state inside event handlers) share
 * one replay per change.
 */
import { useMemo } from 'react';
import { useDataset } from '../data/load';
import { BOOTCAMP_DAYS, bootcampStatus } from '../srs/practice';
import type { CardType } from '../srs/cards';
import { buildDeck, type StudyDeck } from '../srs/deck';
import { derive, type DerivedState } from '../srs/engine';
import type { ProgressEvent } from '../srs/events';
import { summarize, type ProgressSummary } from '../srs/progress';
import {
  buildQueue,
  dueCount,
  forecast,
  learnedOnDay,
  newWordLimit,
  type ForecastDay,
} from '../srs/queue';
import { LISTENING_TYPES } from '../srs/session';
import { dayStartMs, journeyDay, localOffsetMinutes } from '../srs/time';
import { useProgress } from './progress';
import { useSettings } from './settings';

let cache: {
  events: readonly ProgressEvent[];
  deck: StudyDeck;
  retention: number;
  state: DerivedState;
} | null = null;

/** Derived state for the current event log (cached). */
export function deriveFor(
  events: readonly ProgressEvent[],
  deck: StudyDeck,
  retention: number,
): DerivedState {
  if (cache && cache.events === events && cache.deck === deck && cache.retention === retention)
    return cache.state;
  const state = derive(events, deck, { retention });
  cache = { events, deck, retention, state };
  return state;
}

/** Latest derived state, for use inside event handlers. */
export function latestState(deck: StudyDeck): DerivedState {
  return deriveFor(useProgress.getState().events, deck, useSettings.getState().targetRetention);
}

const WRITING_ONLY: ReadonlySet<CardType> = new Set(['writing']);

/** Card types the learner's settings hold back right now. */
export function skippedTypes(): ReadonlySet<CardType> | undefined {
  return useSettings.getState().pauseWriting ? WRITING_ONLY : undefined;
}

/** End of the study day containing `now`. */
export function dayEndFor(state: DerivedState, now: number): number {
  return dayStartMs(state.dayOf(now) + 1, localOffsetMinutes(now));
}

export interface Today {
  today: number;
  journeyDay: number;
  /** Non-new cards due today. */
  due: number;
  listeningDue: number;
  /** Unseen cards of learned words that are available today. */
  newCards: number;
  /** Everything to study today from words already learned: due + new cards. */
  cardsToday: number;
  /** Of those, cards that start from audio. */
  listeningToday: number;
  newWords: ReturnType<typeof newWordLimit>;
  learnedToday: number;
  forecast: ForecastDay[];
  summary: ProgressSummary;
  bootcampDay: number | null;
  leeches: number;
  /** Unlocked sentence cards: sentences available for listening and shadowing. */
  practiceSentences: number;
}

export function todayNumbers(state: DerivedState, now: number, perDay: number): Today {
  const today = state.dayOf(now);
  const jd = state.startDay === null ? 1 : journeyDay(today, state.startDay);
  const skipTypes = skippedTypes();
  const opts = { now, dayEnd: dayEndFor(state, now), skipTypes };
  const queue = buildQueue(state, opts);
  const due = dueCount(state, opts);
  const learnedToday = learnedOnDay(state, today);
  const boot = bootcampStatus(state.effective);
  let leeches = 0;
  let practiceSentences = 0;
  for (const c of state.cards.values()) {
    if (c.leech) leeches++;
    if (c.spec.type === 'sentence' && !c.suspended && c.spec.availableDay <= today)
      practiceSentences++;
  }
  const newCards = queue.filter((i) => i.kind === 'new').length;
  return {
    today,
    journeyDay: jd,
    due,
    listeningDue: queue.filter((i) => i.kind !== 'new' && LISTENING_TYPES.has(i.card.spec.type))
      .length,
    newCards,
    cardsToday: due + newCards,
    listeningToday: queue.filter((i) => LISTENING_TYPES.has(i.card.spec.type)).length,
    newWords: newWordLimit({ journeyDay: jd, due, perDay, learnedToday }),
    learnedToday,
    forecast: forecast(state, today, 7, skipTypes),
    summary: summarize(state.effective, state.dayOf, today),
    bootcampDay: boot.complete ? null : Math.min(boot.unlockedThrough, BOOTCAMP_DAYS),
    leeches,
    practiceSentences,
  };
}

export type StudyData =
  | { status: 'loading' }
  | { status: 'error'; error: string }
  | { status: 'ready'; deck: StudyDeck; state: DerivedState };

/** The deck plus derived state, once the course data and progress have loaded. */
export function useStudy(): StudyData {
  const words = useDataset('words');
  const sentences = useDataset('sentences');
  const characters = useDataset('characters');
  const events = useProgress((s) => s.events);
  const progressStatus = useProgress((s) => s.status);
  const progressError = useProgress((s) => s.error);
  const retention = useSettings((s) => s.targetRetention);

  const deck = useMemo(
    () =>
      words.status === 'ready' && sentences.status === 'ready' && characters.status === 'ready'
        ? buildDeck(words.data, sentences.data, characters.data)
        : null,
    [words, sentences, characters],
  );
  const state = useMemo(
    () => (deck ? deriveFor(events, deck, retention) : null),
    [deck, events, retention],
  );

  for (const d of [words, sentences, characters])
    if (d.status === 'error') return { status: 'error', error: d.error };
  if (progressStatus === 'error')
    return { status: 'error', error: progressError ?? 'Couldn’t open saved progress.' };
  if (!deck || !state || progressStatus !== 'ready') return { status: 'loading' };
  return { status: 'ready', deck, state };
}
