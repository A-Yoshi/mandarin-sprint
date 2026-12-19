import type { HTMLAttributes } from 'react';
import styles from './Card.module.css';

export function Card({
  raised,
  className,
  ...rest
}: HTMLAttributes<HTMLElement> & { raised?: boolean }) {
  return (
    <section
      className={[styles.card, raised && styles.raised, className].filter(Boolean).join(' ')}
      {...rest}
    />
  );
}
