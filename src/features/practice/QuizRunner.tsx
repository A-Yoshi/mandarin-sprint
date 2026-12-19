import { useRef, useState } from 'react';
import type { Question } from '../bootcamp/questions';
import { statKey } from '../bootcamp/questions';
import { ListenQuiz } from './ListenQuiz';

export interface QuizResult {
  correct: number;
  total: number;
  /** Per tone / tone-pair results: key → [correct, total]. */
  detail: Record<string, [number, number]>;
  /** Questions answered wrong, for review. */
  missed: Question[];
}

export interface QuizRunnerProps {
  questions: readonly Question[];
  onFinish: (r: QuizResult) => void;
  renderSummary: (r: QuizResult) => React.ReactNode;
}

/** Runs a list of listening questions, then shows a summary. */
export function QuizRunner({ questions, onFinish, renderSummary }: QuizRunnerProps) {
  const [index, setIndex] = useState(0);
  const [combo, setCombo] = useState(0);
  const [result, setResult] = useState<QuizResult | null>(null);
  const tally = useRef<QuizResult>({ correct: 0, total: 0, detail: {}, missed: [] });

  if (result) return <>{renderSummary(result)}</>;
  const q = questions[index];
  if (!q) return null;

  const onAnswer = (ok: boolean) => {
    const t = tally.current;
    t.total++;
    if (ok) t.correct++;
    else t.missed.push(q);
    const key = statKey(q);
    if (key) {
      const [c, n] = t.detail[key] ?? [0, 0];
      t.detail[key] = [c + (ok ? 1 : 0), n + 1];
    }
    setCombo(ok ? combo + 1 : 0);
  };

  const onNext = () => {
    if (index + 1 < questions.length) setIndex(index + 1);
    else {
      const r = { ...tally.current };
      setResult(r);
      onFinish(r);
    }
  };

  return (
    <ListenQuiz
      key={index}
      question={q}
      index={index}
      total={questions.length}
      combo={combo}
      onAnswer={onAnswer}
      onNext={onNext}
    />
  );
}
