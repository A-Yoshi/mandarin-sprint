import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type HanziWriter from 'hanzi-writer';
import styles from './characters.module.css';

export interface StrokeWriterHandle {
  animate: () => void;
  quiz: () => void;
  reveal: () => void;
}

export interface QuizSummary {
  mistakes: number;
  strokes: number;
}

export interface StrokeWriterProps {
  char: string;
  size?: number;
  /** Start in quiz mode with the character hidden (only a faint grid). */
  startQuiz?: boolean;
  onQuizDone?: (s: QuizSummary) => void;
}

const hex = (ch: string) => ch.codePointAt(0)!.toString(16);

function cssVar(name: string, fallback: string): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

/**
 * Hanzi Writer, loaded only when a character needs it: stroke-order animation
 * and a draw-it-yourself quiz with a hint after two misses.
 */
export const StrokeWriter = forwardRef<StrokeWriterHandle, StrokeWriterProps>(function StrokeWriter(
  { char, size = 220, startQuiz, onQuizDone },
  ref,
) {
  const host = useRef<HTMLDivElement>(null);
  const writer = useRef<HanziWriter | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [progress, setProgress] = useState<string | null>(null);
  const strokes = useRef(0);
  const onDone = useRef(onQuizDone);
  useEffect(() => {
    onDone.current = onQuizDone;
  });

  const startQuizNow = () => {
    const w = writer.current;
    if (!w) return;
    setProgress('Draw the first stroke.');
    void w.quiz({
      showHintAfterMisses: 2,
      onCorrectStroke: (d) => {
        strokes.current = d.strokeNum + 1 + d.strokesRemaining;
        setProgress(`Stroke ${d.strokeNum + 1} of ${strokes.current}`);
      },
      onMistake: (d) =>
        setProgress(
          d.mistakesOnStroke >= 2
            ? 'Follow the highlighted stroke.'
            : 'Not quite: try that stroke again.',
        ),
      onComplete: (d) => {
        setProgress(
          d.totalMistakes === 0
            ? 'Perfect.'
            : `Done, with ${d.totalMistakes} slip${d.totalMistakes === 1 ? '' : 's'}.`,
        );
        onDone.current?.({ mistakes: d.totalMistakes, strokes: strokes.current });
      },
    });
  };

  useImperativeHandle(ref, () => ({
    animate: () => {
      writer.current?.cancelQuiz();
      setProgress(null);
      void writer.current?.animateCharacter();
    },
    quiz: () => {
      void writer.current?.hideCharacter();
      startQuizNow();
    },
    reveal: () => {
      writer.current?.cancelQuiz();
      void writer.current?.showCharacter();
    },
  }));

  useEffect(() => {
    // Callers key this component by character, so status starts at 'loading' for each one.
    let live = true;
    void import('hanzi-writer')
      .then(({ default: HW }) => {
        if (!live || !host.current) return;
        host.current.innerHTML = '';
        const w = HW.create(host.current, char, {
          width: size,
          height: size,
          padding: 12,
          showCharacter: !startQuiz,
          showOutline: !startQuiz,
          strokeAnimationSpeed: 1.2,
          delayBetweenStrokes: 250,
          strokeColor: cssVar('--text', '#1b1a17'),
          outlineColor: cssVar('--border', '#d6cfbf'),
          drawingColor: cssVar('--text', '#1b1a17'),
          highlightColor: cssVar('--tone-2', '#2f6f4f'),
          radicalColor: cssVar('--tone-1', '#b8322a'),
          charDataLoader: (ch, onLoad, onError) => {
            fetch(`${import.meta.env.BASE_URL}data/strokes/${hex(ch)}.json`)
              .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
              .then(onLoad, onError);
          },
          onLoadCharDataSuccess: () => live && setStatus('ready'),
          onLoadCharDataError: () => live && setStatus('error'),
        });
        writer.current = w;
        if (startQuiz) startQuizNow();
      })
      .catch(() => live && setStatus('error'));
    return () => {
      live = false;
      writer.current?.cancelQuiz();
      writer.current = null;
    };
  }, [char, size, startQuiz]);

  return (
    <div className={styles.writerWrap}>
      <div
        ref={host}
        className={styles.writer}
        style={{ width: size, height: size }}
        role="img"
        aria-label={`Stroke order for ${char}`}
      />
      <p aria-live="polite" className={styles.writerStatus}>
        {status === 'loading' && 'Loading strokes…'}
        {status === 'error' && 'Stroke data couldn’t load. Check your connection.'}
        {status === 'ready' && progress}
      </p>
    </div>
  );
});
