import { Link } from 'react-router-dom';
import { useBootcampStatus } from '../../state/useDerived';
import { Card } from '../../ui/Card';
import styles from './practice.module.css';

const ITEMS = [
  {
    to: '/bootcamp',
    title: 'Pinyin & tones bootcamp',
    text: 'Week 1: sounds, tones and daily tests.',
  },
  {
    to: '/practice/tones',
    title: 'Tone trainer',
    text: 'Single tones, all 20 pairs and tone changes. Hear or say them.',
  },
  { to: '/practice/chart', title: 'Pinyin chart', text: 'Every syllable, every tone, with audio.' },
];

export function PracticeHub() {
  const status = useBootcampStatus();
  return (
    <div className={`${styles.stack} anim-fade-in`}>
      <h1 style={{ fontSize: 'var(--text-2xl)', margin: 0 }}>Practice</h1>
      <div
        className={styles.grid2}
        style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))' }}
      >
        {ITEMS.map((i) => (
          <Link key={i.to} to={i.to} style={{ color: 'inherit', textDecoration: 'none' }}>
            <Card style={{ height: '100%' }}>
              <h2 style={{ fontSize: 'var(--text-lg)', marginTop: 0 }}>{i.title}</h2>
              <p className={styles.dim}>{i.text}</p>
              {i.to === '/bootcamp' && (
                <p className={styles.note}>
                  {status.complete ? 'Complete ✓' : `${status.passed.size} of 7 days passed`}
                </p>
              )}
            </Card>
          </Link>
        ))}
        <Card style={{ opacity: 0.7 }}>
          <h2 style={{ fontSize: 'var(--text-lg)', marginTop: 0 }}>Listening &amp; speaking</h2>
          <p className={styles.dim}>
            Listening mode, shadowing and speaking practice arrive in phase 6.
          </p>
        </Card>
      </div>
    </div>
  );
}
