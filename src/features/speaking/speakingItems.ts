import type { Word } from '../../data/schema';
import type { DerivedState } from '../../srs/engine';

/**
 * Learned words to say aloud, the ones practised least recently first (never
 * practised before anything else, newest-learned first among those).
 */
export function speakingWords(
  state: DerivedState,
  wordsById: ReadonlyMap<string, Word>,
  limit: number,
): Word[] {
  const lastSpoken = new Map<string, number>();
  for (const e of state.effective)
    if (e.type === 'activity' && e.kind === 'speaking' && e.ref) lastSpoken.set(e.ref, e.at);
  return [...state.learned.values()]
    .map((p) => ({ word: wordsById.get(p.wordId), learnedAt: p.learnedAt }))
    .filter((x): x is { word: Word; learnedAt: number } => !!x.word)
    .sort((a, b) => {
      const la = lastSpoken.get(a.word.id) ?? 0;
      const lb = lastSpoken.get(b.word.id) ?? 0;
      return la - lb || b.learnedAt - a.learnedAt;
    })
    .slice(0, limit)
    .map((x) => x.word);
}
