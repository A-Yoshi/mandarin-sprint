import { useEffect, useRef, useState } from 'react';
import { sfx } from '../../audio/sfx';
import { tts } from '../../audio/tts';
import { useHotkey } from '../../app/useHotkey';
import type { Tone } from '../../lib/pinyin';
import { useSettings } from '../../state/settings';
import { AnswerFeedback } from '../../ui/AnswerFeedback';
import { Button } from '../../ui/Button';
import { Hanzi } from '../../ui/Hanzi';
import { Pinyin } from '../../ui/Pinyin';
import { spokenPinyin, spokenPattern, type Question } from '../bootcamp/questions';
import { patternLabel, patternSpeech, toneLabel } from './labels';
import styles from './practice.module.css';
import { IconSlow, IconSpeaker } from '../../ui/icons';

export interface ListenQuizProps {
  question: Question;
  index: number;
  total: number;
  /** Streak of correct answers before this one (for the combo sound). */
  combo?: number;
  onAnswer: (correct: boolean) => void;
  onNext: () => void;
}

const PROMPT: Record<Question['kind'], string> = {
  tone: 'Which tone did you hear?',
  pair: 'Which tone pattern did you hear?',
  contrast: 'Which one did you hear?',
};

/** Hear → pick. Space replays (Shift+Space slow), 1–4 answer, Enter continues. */
export function ListenQuiz({
  question: q,
  index,
  total,
  combo = 0,
  onAnswer,
  onNext,
}: ListenQuizProps) {
  const slowRate = useSettings((s) => s.slowRate);
  const [chosen, setChosen] = useState<string | null>(null);
  const answered = chosen !== null;
  const correct = chosen === String(q.answer);

  const nextRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (answered) nextRef.current?.focus();
  }, [answered]);

  const play = (rate = 1) => void tts.speak(q.item.hanzi, { rate });

  useEffect(() => {
    void tts.speak(q.item.hanzi);
    return () => tts.cancel();
  }, [q]);

  const choose = (opt: string) => {
    if (answered) return;
    setChosen(opt);
    const ok = opt === String(q.answer);
    if (ok) sfx.play(combo >= 2 ? 'combo' : 'correct', { step: combo });
    else sfx.play('wrong');
    onAnswer(ok);
  };

  useHotkey(' ', () => play());
  useHotkey(' ', () => play(slowRate), { shift: true });
  useHotkey('Enter', () => answered && onNext(), { enabled: answered });
  const pick = (i: number) => q.options[i] !== undefined && choose(String(q.options[i]));
  useHotkey('1', () => pick(0));
  useHotkey('2', () => pick(1));
  useHotkey('3', () => pick(2));
  useHotkey('4', () => pick(3));

  const label = (opt: string | number) => {
    if (q.kind === 'tone') return <span>{toneLabel(opt as Tone)}</span>;
    if (q.kind === 'pair')
      return <span aria-label={patternSpeech(String(opt))}>{patternLabel(String(opt))}</span>;
    return <Pinyin text={String(opt)} toneNumbers={false} />;
  };

  const said = q.kind === 'pair' ? spokenPattern(q.item) : null;

  return (
    <div className={styles.center}>
      <p className={styles.counter}>
        {index + 1} / {total}
        {q.kind === 'contrast' && ` · ${q.title}`}
      </p>
      <h2 style={{ fontSize: 'var(--text-lg)', margin: 0 }}>{PROMPT[q.kind]}</h2>
      <div className={styles.row}>
        <Button variant="secondary" onClick={() => play()} aria-label="Play again (Space)">
          <IconSpeaker /> Play
        </Button>
        <Button
          variant="ghost"
          onClick={() => play(slowRate)}
          aria-label="Play slowly (Shift+Space)"
        >
          <IconSlow /> Slow
        </Button>
      </div>
      <div className={styles.options} role="group" aria-label="Answers">
        {q.options.map((opt, i) => {
          const o = String(opt);
          const state =
            answered && o === String(q.answer)
              ? styles.optionCorrect
              : answered && o === chosen
                ? styles.optionWrong
                : '';
          return (
            <button
              key={o}
              type="button"
              className={`${styles.option} ${state}`}
              disabled={answered}
              onClick={() => choose(o)}
            >
              {label(opt)}
              <span className={styles.key} aria-hidden="true">
                {i + 1}
              </span>
            </button>
          );
        })}
      </div>
      <div aria-live="polite" className={styles.center} style={{ minHeight: 120 }}>
        {answered && (
          <>
            <AnswerFeedback key={index} result={correct ? 'correct' : 'wrong'} />
            <Hanzi text={q.item.hanzi} size="md" tones={q.item.tones} />
            <Pinyin text={q.item.pinyin} />
            {said && said !== q.answer && (
              <p className={styles.note}>
                Written {patternLabel(String(q.answer))}, said{' '}
                <Pinyin text={spokenPinyin(q.item)} /> (tone sandhi).
              </p>
            )}
            {q.item.gloss && <p className={styles.dim}>{q.item.gloss}</p>}
            <Button onClick={onNext} ref={nextRef}>
              {index + 1 < total ? 'Next' : 'See results'} <span className={styles.key}>Enter</span>
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
