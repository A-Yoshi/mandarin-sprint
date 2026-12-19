import { useState } from 'react';
import { Card } from '../../ui/Card';
import { ListeningDone, NothingYet } from './ListeningPage';
import { ShadowRunner, type ShadowResult } from './ShadowRunner';
import { usePracticeSentences } from './usePracticeSentences';
import styles from '../study/study.module.css';

const PLAYLIST = 10;

export function ShadowingPage() {
  const [round, setRound] = useState(() => ({ n: 0, at: Date.now() }));
  const [result, setResult] = useState<ShadowResult | null>(null);
  const data = usePracticeSentences(PLAYLIST, round.at);
  const again = () => {
    setResult(null);
    setRound((r) => ({ n: r.n + 1, at: Date.now() }));
  };
  return (
    <div className={`${styles.stack} anim-fade-in`}>
      <h1 style={{ fontSize: 'var(--text-2xl)', margin: 0 }}>Shadowing</h1>
      <p className={styles.dim} style={{ margin: 0 }}>
        Hear a sentence and say it straight back, copying the rhythm and melody. Your recording
        stays on this device.
      </p>
      {data.status === 'error' && <Card role="alert">Couldn’t load sentences. {data.error}</Card>}
      {data.status === 'loading' && (
        <p aria-live="polite" className={styles.dim}>
          Loading…
        </p>
      )}
      {data.status === 'ready' &&
        (data.items.length === 0 ? (
          <NothingYet />
        ) : result ? (
          <ListeningDone count={result.count} xp={result.xp} verb="shadowed" onAgain={again} />
        ) : (
          <ShadowRunner key={round.n} items={data.items} onDone={setResult} />
        ))}
    </div>
  );
}
