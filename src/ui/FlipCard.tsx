import { motion, useReducedMotion } from 'motion/react';
import styles from './FlipCard.module.css';

export interface FlipCardProps {
  flipped: boolean;
  onFlip: () => void;
  front: React.ReactNode;
  back: React.ReactNode;
  /** Accessible name for the flip action. */
  label?: string;
}

/** 3D flip (350ms). With reduced motion it cross-fades instead. */
export function FlipCard({ flipped, onFlip, front, back, label = 'Flip card' }: FlipCardProps) {
  const reduce = useReducedMotion();
  if (reduce) {
    return (
      <button
        type="button"
        className={styles.card}
        onClick={onFlip}
        aria-label={label}
        aria-pressed={flipped}
      >
        <div className={styles.face} style={{ position: 'relative' }}>
          {flipped ? back : front}
        </div>
      </button>
    );
  }
  return (
    <div className={styles.scene}>
      <motion.button
        type="button"
        className={styles.card}
        onClick={onFlip}
        aria-label={label}
        aria-pressed={flipped}
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className={styles.face} aria-hidden={flipped}>
          {front}
        </div>
        <div className={`${styles.face} ${styles.back}`} aria-hidden={!flipped}>
          {back}
        </div>
      </motion.button>
    </div>
  );
}
