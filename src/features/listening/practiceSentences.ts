/**
 * Which sentences the learner can practise by ear: the sentence cards of words
 * already learned that have unlocked. Sentences whose card is in today's
 * queue come first, because rating them also moves the card's SRS schedule.
 */
import type { Sentence } from '../../data/schema';
import type { DerivedState } from '../../srs/engine';
import type { Rating } from '../../srs/events';
import { buildQueue } from '../../srs/queue';

export interface PracticeSentence {
  sentence: Sentence;
  cardId: string;
  /** In today's queue: answering it counts as the card's review. */
  due: boolean;
}

export function practiceSentences(
  state: DerivedState,
  sentencesById: ReadonlyMap<string, Sentence>,
  opts: { now: number; dayEnd: number; limit: number },
): PracticeSentence[] {
  const today = state.dayOf(opts.now);
  const queued = new Set(
    buildQueue(state, { now: opts.now, dayEnd: opts.dayEnd }).map((i) => i.card.spec.id),
  );
  const out: (PracticeSentence & { order: number })[] = [];
  for (const card of state.cards.values()) {
    const { spec } = card;
    if (spec.type !== 'sentence' || card.suspended || spec.availableDay > today) continue;
    const sentence = sentencesById.get(spec.ref);
    if (!sentence) continue;
    const due = queued.has(spec.id);
    const last = card.history.at(-1)?.at ?? 0;
    // Due first; then sentences already seen, least recently first; then unseen ones.
    const order = due ? 0 : last ? 1 + last / 1e15 : 3 + spec.availableDay / 1e6;
    out.push({ sentence, cardId: spec.id, due, order });
  }
  return out
    .sort((a, b) => a.order - b.order)
    .slice(0, opts.limit)
    .map(({ sentence, cardId, due }) => ({ sentence, cardId, due }));
}

export type Comprehension = 'yes' | 'partly' | 'no';

/** "Did you understand?" as an SRS rating for the sentence card. */
export const COMPREHENSION_RATING: Record<Comprehension, Rating> = { yes: 3, partly: 2, no: 1 };
export const COMPREHENSION_SCORE: Record<Comprehension, number> = { yes: 1, partly: 0.5, no: 0 };
