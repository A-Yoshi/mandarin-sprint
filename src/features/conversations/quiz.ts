import type { DialogueLine } from '../../data/schema';
import { hasSlot } from '../missions/content';

export interface QuizQuestion {
  /** Index of the line that is played. */
  line: number;
  /** English options; exactly one is the line's own. */
  options: { text: string; correct: boolean }[];
}

/**
 * "Which line did you hear?" questions from a dialogue: play a line, pick its
 * meaning from three of the dialogue's own English lines. Nothing is written
 * for the quiz, so it can't add anything unchecked. Lines with the name slot
 * and lines whose English repeats are skipped.
 */
export function conversationQuiz(
  dialogue: readonly DialogueLine[],
  rand: () => number,
  count = 3,
): QuizQuestion[] {
  const english = dialogue.map((l) => l.english);
  const unique = (i: number) => english.filter((e) => e === english[i]).length === 1;
  const usable = dialogue.map((_, i) => i).filter((i) => !hasSlot(dialogue[i]!) && unique(i));
  if (usable.length < 3) return [];
  const picked = shuffle(usable, rand).slice(0, count);
  return picked
    .sort((a, b) => a - b)
    .map((i) => {
      const others = shuffle(
        usable.filter((j) => j !== i),
        rand,
      ).slice(0, 2);
      return {
        line: i,
        options: shuffle(
          [
            { text: english[i]!, correct: true },
            ...others.map((j) => ({ text: english[j]!, correct: false })),
          ],
          rand,
        ),
      };
    });
}

function shuffle<T>(xs: readonly T[], rand: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}
