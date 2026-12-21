import styles from './AnswerFeedback.module.css';

export interface AnswerFeedbackProps {
  /** 'close': nearly right, e.g. the right words in another order. */
  result: 'correct' | 'close' | 'wrong';
  /** XP to float up on a correct answer. */
  xp?: number;
  /** Shown after "Not quite" on a wrong answer, e.g. the right answer. */
  detail?: string;
}

/**
 * Instant answer feedback. Never color-only: an icon and a word go with it.
 * Remount (change `key`) to replay the animation.
 */
export function AnswerFeedback({ result, xp, detail }: AnswerFeedbackProps) {
  const correct = result === 'correct';
  return (
    <span className={`${styles.wrap} ${correct ? styles.correct : styles.wrong}`} role="status">
      <span aria-hidden="true">{correct ? '✓' : '✕'}</span>
      {correct ? 'Correct' : result === 'close' ? 'Almost' : 'Not quite'}
      {!correct && detail && <span style={{ fontWeight: 500 }}>: {detail}</span>}
      {correct && xp ? (
        <span className={styles.xp} aria-hidden="true">
          +{xp} XP
        </span>
      ) : null}
    </span>
  );
}
