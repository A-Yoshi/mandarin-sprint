import styles from './study.module.css';

/** The main meaning large, other senses small underneath. */
export function Glosses({ glosses, prompt }: { glosses: readonly string[]; prompt?: boolean }) {
  const [main, ...rest] = glosses;
  return (
    <div className={styles.glosses}>
      <p className={prompt ? styles.prompt : styles.gloss}>{main}</p>
      {rest.length > 0 && <p className={styles.meta}>also: {rest.join('; ')}</p>}
    </div>
  );
}
