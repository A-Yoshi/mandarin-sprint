import { Link } from 'react-router-dom';
import { useBootcampStatus } from '../../state/useDerived';
import { Card } from '../../ui/Card';
import styles from './practice.module.css';

const ITEMS = [
  {
    to: '/practice/exercises',
    title: 'Exercises',
    text: 'Build sentences, type pinyin, match pairs, fill gaps and pick tones.',
  },
  {
    to: '/practice/conversations',
    title: 'Conversations',
    text: 'Hear whole conversations with the text hidden, check what you caught, then read along.',
  },
  {
    to: '/missions',
    title: 'Missions',
    text: 'Real-life conversations: hear them, then play your part out loud.',
  },
  {
    to: '/reading',
    title: 'Reading',
    text: 'Short everyday texts using only words you know, with questions.',
  },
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
  {
    to: '/practice/listen',
    title: 'Listening',
    text: 'Hear sentences you’ve learned with the text hidden, then reveal it step by step.',
  },
  {
    to: '/practice/shadow',
    title: 'Shadowing',
    text: 'Hear a sentence, say it straight back, and compare your voice with the model.',
  },
  {
    to: '/practice/speak',
    title: 'Speaking',
    text: 'See a meaning, say the word out loud, then check it.',
  },
  {
    to: '/practice/characters',
    title: 'Characters',
    text: 'What each character is built from, its stroke order, and optional writing practice.',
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
      </div>
    </div>
  );
}
