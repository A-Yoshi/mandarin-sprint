import type { Word } from '../../data/schema';

export interface MeaningOption {
  text: string;
  correct: boolean;
}

const WINDOW = 40;

/** A gloss's senses, normalized for comparing: "to see; to watch (a film)" → ["see", "watch"]. */
export function senses(gloss: string): string[] {
  return gloss
    .split(/[;,]/)
    .map((s) =>
      s
        .replace(/\([^)]*\)/g, '')
        .replace(/[!?.~…]/g, '')
        .trim()
        .toLowerCase()
        .replace(/^to /, ''),
    )
    .filter((s) => s.length > 1);
}

/**
 * Four meanings for a quick check: the word's own first gloss and three from
 * words taught nearby (similar difficulty), with distinct wording.
 */
export function meaningOptions(
  word: Word,
  words: readonly Word[],
  rand: () => number,
  count = 4,
): MeaningOption[] {
  const own = word.glosses[0]!;
  // A distractor must not share a sense with any of the word's meanings:
  // 能 "can" next to 会 "can" would make two right answers.
  const ownSenses = new Set(word.glosses.flatMap(senses));
  const near = words
    .filter(
      (w) =>
        w.id !== word.id &&
        w.simplified !== word.simplified &&
        Math.abs(w.learnOrder - word.learnOrder) <= WINDOW,
    )
    .map((w) => w.glosses[0]!)
    .filter(
      (g, i, all) => g !== own && all.indexOf(g) === i && !senses(g).some((x) => ownSenses.has(x)),
    );
  const picks: string[] = [];
  const pool = [...near];
  while (picks.length < count - 1 && pool.length) {
    picks.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]!);
  }
  const options = [
    { text: own, correct: true },
    ...picks.map((text) => ({ text, correct: false })),
  ];
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [options[i], options[j]] = [options[j]!, options[i]!];
  }
  return options;
}
