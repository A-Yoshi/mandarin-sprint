import type { Sentence, Word } from '../../data/schema';
import type { StudyDeck } from '../../srs/deck';
import type { DerivedState } from '../../srs/engine';
import type { ExercisePool } from '../../srs/exercises';

/** Learned words and the sentences made only of them. */
export function exercisePool(
  deck: StudyDeck,
  state: Pick<DerivedState, 'learned'>,
  canListen: boolean,
): ExercisePool {
  const known: Word[] = [];
  for (const id of state.learned.keys()) {
    const w = deck.wordsById.get(id);
    if (w) known.push(w);
  }
  const sentences: Sentence[] = [];
  for (const s of deck.sentencesById.values())
    if (s.wordIds.every((id) => state.learned.has(id))) sentences.push(s);
  return { known, sentences, canListen };
}
