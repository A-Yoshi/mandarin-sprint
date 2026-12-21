import { useRef, useState } from 'react';
import { sfx } from '../../audio/sfx';
import type { Word } from '../../data/schema';
import { cardId } from '../../srs/cards';
import { ratingFor, type Exercise } from '../../srs/exercises';
import { eventXp } from '../../srs/progress';
import { useProgress } from '../../state/progress';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import studyStyles from '../study/study.module.css';
import { ExerciseView, type ExerciseResult } from './ExerciseView';

export interface RunnerResult {
  done: number;
  correct: number;
  xp: number;
}

export interface ExerciseRunnerProps {
  exercises: readonly Exercise[];
  known: readonly Word[];
  /**
   * Words just learned: when the round ends, each one's first review is
   * recorded from how it went (Good, or Again if any exercise on it was missed).
   */
  lessonWords?: readonly string[];
  onDone: (r: RunnerResult) => void;
}

/** Runs exercises one after another, saving each result as it is answered. */
export function ExerciseRunner({ exercises, known, lessonWords, onDone }: ExerciseRunnerProps) {
  const record = useProgress((s) => s.record);
  const [index, setIndex] = useState(0);
  const [xp, setXp] = useState(0);
  const [combo, setCombo] = useState(0);
  const tally = useRef<RunnerResult>({ done: 0, correct: 0, xp: 0 });
  const missed = useRef(new Set<string>());
  const finished = useRef(false);

  const finish = async () => {
    if (finished.current) return;
    finished.current = true;
    for (const id of lessonWords ?? []) {
      // ms 0: the time is already in the exercises.
      const e = await record({
        type: 'review',
        cardId: cardId('recognition', id),
        rating: missed.current.has(id) ? 1 : 3,
        ms: 0,
      });
      tally.current.xp += eventXp(e);
    }
    onDone({ ...tally.current });
  };

  if (!exercises.length) {
    return (
      <Card className={studyStyles.center}>
        <p className={studyStyles.dim}>No exercises here yet. Learn a few more words first.</p>
        <Button onClick={() => void finish()}>Continue</Button>
      </Card>
    );
  }

  const ex = exercises[index]!;
  const answered = async (r: ExerciseResult) => {
    r.missed.forEach((id) => missed.current.add(id));
    const score = r.outcome === 'correct' ? (r.hinted ? 0.5 : 1) : r.outcome === 'close' ? 0.5 : 0;
    const e = await record({
      type: 'activity',
      kind: 'exercise',
      ref: ex.type,
      score,
      ms: Math.min(r.ms, 120_000),
    });
    const gained = eventXp(e);
    setXp(gained);
    const t = tally.current;
    t.done++;
    t.xp += gained;
    if (ratingFor(r.outcome, ex.type) >= 3) t.correct++;
    const next = r.outcome === 'correct' ? combo + 1 : 0;
    setCombo(next);
    if (next >= 3) sfx.play('combo', { step: next });
  };

  const next = () => {
    if (index + 1 >= exercises.length) void finish();
    else {
      setIndex(index + 1);
      setXp(0);
    }
  };

  return (
    <div className={studyStyles.stack}>
      <div className={studyStyles.spread}>
        <p className={studyStyles.note}>
          Exercise {index + 1} of {exercises.length}
        </p>
        {combo >= 3 && (
          <p className={studyStyles.note} role="status">
            {combo} in a row
          </p>
        )}
      </div>
      <Card raised>
        <ExerciseView
          key={`${index}:${ex.id}`}
          exercise={ex}
          known={known}
          xp={xp}
          onAnswer={(r) => void answered(r)}
          onContinue={next}
        />
      </Card>
    </div>
  );
}
