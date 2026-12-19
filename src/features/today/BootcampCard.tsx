import { BOOTCAMP } from '../bootcamp/curriculum';
import { useBootcampStatus } from '../../state/useDerived';
import { ButtonLink } from '../../ui/ButtonLink';
import { Card } from '../../ui/Card';
import styles from './TodayPage.module.css';

/** The next step in week 1, or what to practise once the bootcamp is done. */
export function BootcampCard() {
  const status = useBootcampStatus();
  const next = BOOTCAMP.find((d) => !status.passed.has(d.day)) ?? null;
  return (
    <Card aria-labelledby="today-next">
      {next ? (
        <>
          <p className={styles.eyebrow}>Bootcamp · day {next.day} of 7</p>
          <h2 id="today-next" style={{ fontSize: 'var(--text-xl)', margin: 'var(--space-1) 0' }}>
            {next.title}
          </h2>
          <p className={styles.dim}>{next.summary}</p>
          <div
            style={{
              display: 'flex',
              gap: 'var(--space-2)',
              marginTop: 'var(--space-4)',
              flexWrap: 'wrap',
            }}
          >
            <ButtonLink to={`/bootcamp/${next.day}`} variant="secondary">
              {status.lessonsDone.size || status.best.size ? 'Continue' : 'Start'}
            </ButtonLink>
            <ButtonLink to="/practice/tones" variant="ghost">
              Tone trainer
            </ButtonLink>
          </div>
        </>
      ) : (
        <>
          <h2 id="today-next" style={{ fontSize: 'var(--text-xl)', margin: 0 }}>
            Bootcamp complete ✓
          </h2>
          <p className={styles.dim}>
            Daily word sessions arrive in the next update. Keep your tones sharp in the tone trainer
            meanwhile.
          </p>
          <div style={{ marginTop: 'var(--space-4)' }}>
            <ButtonLink to="/practice/tones">Tone trainer</ButtonLink>
          </div>
        </>
      )}
    </Card>
  );
}
