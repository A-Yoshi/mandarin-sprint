import { Link } from 'react-router-dom';
import { useBootcampStatus } from '../../state/useDerived';
import { Card } from '../../ui/Card';
import { ProgressRing } from '../../ui/ProgressRing';
import { BOOTCAMP } from './curriculum';
import styles from './bootcamp.module.css';
import { IconLock } from '../../ui/icons';

export function BootcampHome() {
  const status = useBootcampStatus();
  return (
    <div className={`${styles.page} anim-fade-in`}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Week 1 · Sound Garden</p>
          <h1 style={{ fontSize: 'var(--text-2xl)', margin: 0 }}>Pinyin &amp; tones bootcamp</h1>
          <p className={styles.dim}>
            Seven short days of sounds and tones. Pass each day’s test (80%) to unlock the next. You
            can take a test early if a day feels easy.
          </p>
        </div>
        <ProgressRing value={status.passed.size / BOOTCAMP.length} label="Bootcamp progress">
          {status.passed.size}/7
        </ProgressRing>
      </header>
      <ol className={styles.days}>
        {BOOTCAMP.map((d) => {
          const locked = d.day > status.unlockedThrough;
          const best = status.best.get(d.day);
          const passed = status.passed.has(d.day);
          const body = (
            <>
              <span className={styles.dayNum} aria-hidden="true">
                {passed ? '✓' : locked ? <IconLock /> : d.day}
              </span>
              <span className={styles.dayText}>
                <span className={styles.dayTitle}>
                  Day {d.day}: {d.title}
                </span>
                <span className={styles.dim}>{d.summary}</span>
                <span className={styles.note}>
                  {passed
                    ? `Passed · best ${Math.round(best! * 100)}%`
                    : locked
                      ? `Locked: pass day ${d.day - 1} first`
                      : best !== undefined
                        ? `Best so far ${Math.round(best * 100)}%`
                        : 'Ready'}
                </span>
              </span>
            </>
          );
          return (
            <li key={d.day}>
              {locked ? (
                <Card className={`${styles.day} ${styles.locked}`} aria-disabled="true">
                  {body}
                </Card>
              ) : (
                <Link to={`/bootcamp/${d.day}`} className={styles.dayLink}>
                  <Card className={`${styles.day} ${passed ? styles.passed : ''}`}>{body}</Card>
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
