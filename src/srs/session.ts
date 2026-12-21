/**
 * The daily session: which activities to do, in what order, and which card
 * to show next. Pure functions; the React runners call them.
 */
import type { CardType } from './cards';
import type { CardRecord } from './engine';
import type { Rating } from './events';
import type { QueueItem } from './queue';
import { newCard, type Scheduler } from './scheduler';

/** Rough time per item, used to fit a session into the chosen length. */
export const SECONDS = {
  review: 12,
  listening: 15,
  /** A new word: intro, sentence and a quick check. */
  learn: 70,
  /** One tone-drill round or bootcamp lesson. */
  practice: 150,
  /** One sentence shadowed: hear, repeat, compare. */
  shadow: 30,
  /** Per word in the lesson after new words (about 1.3 exercises a word). */
  lesson: 25,
} as const;

/** Target share of a session's time for each activity. */
export const SHARES = { reviews: 0.45, learn: 0.25, listening: 0.15, practice: 0.15 } as const;

export const SESSION_LENGTHS = [15, 30, 45] as const;

/**
 * New words a day that one session of this length keeps up with once reviews
 * build up: about one per three minutes. From a 30-day simulation of this
 * planner (12% of reviews forgotten): 15 min ≈ 5, 30 min ≈ 10, 45 min ≈ 15.
 * Setting more new words a day than this doesn't make sessions longer; the
 * extra words just wait.
 */
export const sustainableNewWords = (minutes: number) => Math.round(minutes / 3);
export type SessionLength = (typeof SESSION_LENGTHS)[number];
export type SessionMode = 'today' | 'reviews' | 'listening';

/** Card types that start from audio. */
export const LISTENING_TYPES: ReadonlySet<CardType> = new Set(['listening', 'sentence']);
export type CardFilter = 'all' | 'listening';

export const matchesFilter = (card: CardRecord, filter: CardFilter) =>
  filter === 'all' || LISTENING_TYPES.has(card.spec.type);

export type Step =
  | { kind: 'review'; count: number; filter: CardFilter; label: string }
  | { kind: 'learn'; count: number }
  /** Exercises on the words just learned (replaces their first flashcard review). */
  | { kind: 'lesson'; count: number }
  | { kind: 'tones' }
  | { kind: 'shadow'; count: number }
  | { kind: 'bootcamp'; day: number };

/** Sentences per shadowing step in the daily session. */
export const SHADOW_COUNT = 5;

export function stepSeconds(s: Step): number {
  switch (s.kind) {
    case 'review':
      return s.count * (s.filter === 'listening' ? SECONDS.listening : SECONDS.review);
    case 'learn':
      return s.count * SECONDS.learn;
    case 'lesson':
      return s.count * SECONDS.lesson;
    case 'shadow':
      return s.count * SECONDS.shadow;
    default:
      return SECONDS.practice;
  }
}

export interface PlanInput {
  minutes: number;
  mode: SessionMode;
  /** Cards to study today (due reviews plus newly unlocked cards of learned words). */
  due: number;
  /** Of those, cards that start from audio. */
  listeningDue: number;
  /** New words still allowed today. */
  newRemaining: number;
  /** Bootcamp day to do today, or null when the bootcamp is done. */
  bootcampDay: number | null;
  /** Learned sentences available for shadowing. */
  shadowSentences?: number;
  /** Follow each batch of new words with a lesson of exercises (else a flashcard review). */
  lessons?: boolean;
}

const LEARN_CHUNK = 5;
const REVIEW_CHUNK = 15;

function chunks(total: number, size: number): number[] {
  const out: number[] = [];
  for (let left = total; left > 0; left -= size) out.push(Math.min(size, left));
  return out;
}

/**
 * A balanced plan: about 45% reviews, 25% new words, 15% listening and 15%
 * speaking (bootcamp, shadowing, tones), interleaved so it isn't one long block of flashcards. Time
 * a part can't use (e.g. few reviews due) goes to new words, up to today's limit.
 */
export function planSession(p: PlanInput): Step[] {
  if (p.mode === 'reviews')
    return p.due > 0 ? [{ kind: 'review', count: p.due, filter: 'all', label: 'Reviews' }] : [];
  if (p.mode === 'listening')
    return p.listeningDue > 0
      ? [{ kind: 'review', count: p.listeningDue, filter: 'listening', label: 'Listening' }]
      : [];

  const budget = p.minutes * 60;
  const listening = Math.min(
    p.listeningDue,
    Math.floor((budget * SHARES.listening) / SECONDS.listening),
  );
  const reviews = Math.min(
    p.due - listening,
    Math.floor((budget * SHARES.reviews) / SECONDS.review),
  );
  const practiceRounds = Math.max(1, Math.round((budget * SHARES.practice) / SECONDS.practice));
  const used =
    reviews * SECONDS.review + listening * SECONDS.listening + practiceRounds * SECONDS.practice;
  // Each new word also brings its first review right after it is taught.
  const perWord = SECONDS.learn + (p.lessons ? SECONDS.lesson : SECONDS.review);
  const learn = Math.max(0, Math.min(p.newRemaining, Math.floor((budget - used) / perWord)));

  const reviewQ = chunks(reviews, REVIEW_CHUNK).map((count): Step => ({
    kind: 'review',
    count,
    filter: 'all',
    label: 'Reviews',
  }));
  const learnQ = chunks(learn, LEARN_CHUNK);
  const listenQ = chunks(listening, 10).map((count): Step => ({
    kind: 'review',
    count,
    filter: 'listening',
    label: 'Listening',
  }));
  // Speaking slot: the bootcamp lesson first in week 1, then shadowing and
  // tone drills take turns once there are sentences to shadow.
  const shadowCount = Math.min(SHADOW_COUNT, p.shadowSentences ?? 0);
  let nextShadow = shadowCount >= 3;
  const practiceQ: Step[] = Array.from({ length: practiceRounds }, (_, i): Step => {
    if (i === 0 && p.bootcampDay !== null) return { kind: 'bootcamp', day: p.bootcampDay };
    const step: Step = nextShadow ? { kind: 'shadow', count: shadowCount } : { kind: 'tones' };
    if (shadowCount >= 3) nextShadow = !nextShadow;
    return step;
  });

  const steps: Step[] = [];
  while (reviewQ.length || learnQ.length || listenQ.length || practiceQ.length) {
    if (reviewQ.length) steps.push(reviewQ.shift()!);
    const n = learnQ.shift();
    if (n) {
      steps.push({ kind: 'learn', count: n });
      steps.push(
        p.lessons
          ? { kind: 'lesson', count: n }
          : { kind: 'review', count: n, filter: 'all', label: 'First review' },
      );
    }
    if (listenQ.length) steps.push(listenQ.shift()!);
    if (practiceQ.length) steps.push(practiceQ.shift()!);
  }
  return steps;
}

/**
 * The next card to show. Cards that are due now come first (learning, then
 * reviews), then new cards, then learning cards due a little later. The card
 * just answered is avoided unless nothing else is left.
 */
export function pickNext(
  queue: readonly QueueItem[],
  now: number,
  opts: { avoid?: string | null; filter?: CardFilter } = {},
): QueueItem | null {
  const items = queue.filter((i) => matchesFilter(i.card, opts.filter ?? 'all'));
  const ok = (i: QueueItem) => i.card.spec.id !== opts.avoid;
  return (
    items.find((i) => ok(i) && (i.kind === 'review' || (i.kind === 'learning' && i.due <= now))) ??
    items.find((i) => ok(i) && i.kind === 'new') ??
    items.find((i) => ok(i) && i.kind === 'learning') ??
    items[0] ??
    null
  );
}

/** Time until the card would be due again for each rating. */
export function previewIntervals(
  scheduler: Scheduler,
  card: CardRecord,
  now: number,
): Record<Rating, number> {
  const base = card.fsrs ?? newCard(now);
  const out = {} as Record<Rating, number>;
  for (const r of [1, 2, 3, 4] as const) out[r] = scheduler.review(base, r, now).due - now;
  return out;
}

/** "1m", "10m", "3h", "4d", "2mo", "1.5y". */
export function formatInterval(ms: number): string {
  const m = ms / 60_000;
  if (m < 60) return `${Math.max(1, Math.round(m))}m`;
  const h = m / 60;
  if (h < 24) return `${Math.round(h)}h`;
  const d = h / 24;
  if (d < 30) return `${Math.round(d)}d`;
  if (d < 365) return `${Math.round(d / 30)}mo`;
  return `${Math.round((d / 365) * 10) / 10}y`;
}
