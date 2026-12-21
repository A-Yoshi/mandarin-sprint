import { useDataset } from '../../data/load';
import type { DerivedState } from '../../srs/engine';
import { ButtonLink } from '../../ui/ButtonLink';
import { Card } from '../../ui/Card';
import { contentStatus } from '../missions/content';
import styles from './TodayPage.module.css';

/** A mission or passage that's ready (or the next one to unlock). */
export function ContentCard({ state }: { state: DerivedState }) {
  const missions = useDataset('missions');
  const passages = useDataset('passages');
  if (missions.status !== 'ready' || passages.status !== 'ready') return null;

  const withStatus = [
    ...missions.data.map((m) => ({
      kind: 'Mission',
      to: `/missions/${m.id}`,
      title: m.title,
      s: contentStatus(m, state, 'mission'),
    })),
    ...passages.data.map((p) => ({
      kind: 'Reading',
      to: `/reading/${p.id}`,
      title: p.title,
      s: contentStatus(p, state, 'reading'),
    })),
  ];
  const ready = withStatus.filter((x) => x.s.unlocked && x.s.best === null);
  const next = withStatus
    .filter((x) => !x.s.unlocked)
    .sort((a, b) => b.s.learned / b.s.total - a.s.learned / a.s.total)[0];

  return (
    <Card aria-labelledby="today-content">
      {ready.length > 0 ? (
        <>
          <p className={styles.eyebrow}>
            {ready.length === 1 ? 'Ready for you' : `${ready.length} ready for you`}
          </p>
          <h2 id="today-content" style={{ fontSize: 'var(--text-xl)', margin: 'var(--space-1) 0' }}>
            {ready[0]!.kind}: {ready[0]!.title}
          </h2>
          <p className={styles.dim}>You know all the words. Put them to use.</p>
          <div
            style={{
              display: 'flex',
              gap: 'var(--space-2)',
              marginTop: 'var(--space-4)',
              flexWrap: 'wrap',
            }}
          >
            <ButtonLink to={ready[0]!.to} variant="secondary">
              Start
            </ButtonLink>
            <ButtonLink
              to={ready[0]!.kind === 'Mission' ? '/missions' : '/reading'}
              variant="ghost"
            >
              See all
            </ButtonLink>
          </div>
        </>
      ) : next ? (
        <>
          <p className={styles.eyebrow}>Coming up</p>
          <h2 id="today-content" style={{ fontSize: 'var(--text-xl)', margin: 'var(--space-1) 0' }}>
            {next.kind}: {next.title}
          </h2>
          <p className={styles.dim}>
            {next.s.learned} of {next.s.total} words learned. It opens when you know them all.
          </p>
        </>
      ) : (
        <>
          <h2 id="today-content" style={{ fontSize: 'var(--text-xl)', margin: 0 }}>
            Every mission and passage is done ✓
          </h2>
          <p className={styles.dim}>Replay any of them from Practice.</p>
        </>
      )}
    </Card>
  );
}
