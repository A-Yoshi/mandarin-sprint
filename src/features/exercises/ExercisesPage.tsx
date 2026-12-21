import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMandarinVoices } from '../../audio/useVoices';
import type { Word } from '../../data/schema';
import type { StudyDeck } from '../../srs/deck';
import {
  ALL_TYPES,
  AUDIO_TYPES,
  practiceRound,
  type Exercise,
  type ExerciseType,
} from '../../srs/exercises';
import { latestState, useStudy } from '../../state/study';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import studyStyles from '../study/study.module.css';
import { ExerciseRunner, type RunnerResult } from './ExerciseRunner';
import { exercisePool } from './pool';
import styles from './exercises.module.css';

/** Fewest learned words for a practice round. */
const MIN_WORDS = 5;

const CHOICES: { id: string; title: string; text: string; types: readonly ExerciseType[] }[] = [
  { id: 'mixed', title: 'Mixed', text: 'A bit of everything.', types: ALL_TYPES },
  {
    id: 'build',
    title: 'Build sentences',
    text: 'Put word tiles in order, Chinese or English.',
    types: ['build'],
  },
  {
    id: 'listen',
    title: 'Listen and build',
    text: 'Hear a sentence, tap the words you heard.',
    types: ['listen-build'],
  },
  {
    id: 'pinyin',
    title: 'Type the pinyin',
    text: 'From a meaning, a sound or the characters.',
    types: ['type-pinyin'],
  },
  {
    id: 'match',
    title: 'Match pairs',
    text: 'Words with their meanings or pinyin.',
    types: ['match'],
  },
  {
    id: 'cloze',
    title: 'Fill the gap',
    text: 'Pick the word that gives the sentence its meaning.',
    types: ['cloze'],
  },
  {
    id: 'tones',
    title: 'Which tones?',
    text: 'Hear a word, pick its tones.',
    types: ['tone-pick'],
  },
];

export function ExercisesPage() {
  const study = useStudy();
  const voices = useMandarinVoices();
  if (study.status === 'error')
    return <Card role="alert">Couldn’t load the course data. {study.error}</Card>;
  if (study.status === 'loading' || voices.loading)
    return (
      <p aria-live="polite" className={studyStyles.dim}>
        Loading…
      </p>
    );
  return <Practice deck={study.deck} canListen={voices.voices.length > 0} />;
}

function Practice({ deck, canListen }: { deck: StudyDeck; canListen: boolean }) {
  const [round, setRound] = useState<{
    key: number;
    choice: string;
    exercises: Exercise[];
    known: readonly Word[];
  } | null>(null);
  const [result, setResult] = useState<RunnerResult | null>(null);
  const learned = latestState(deck).learned.size;

  const start = (choice: string) => {
    const types = CHOICES.find((c) => c.id === choice)!.types;
    const pool = exercisePool(deck, latestState(deck), canListen);
    setResult(null);
    setRound({
      key: Date.now(),
      choice,
      exercises: practiceRound(types, pool, Math.random, 10),
      known: pool.known,
    });
  };

  if (round && !result) {
    return (
      <div className={`${studyStyles.stack} anim-fade-in`}>
        <div className={studyStyles.spread}>
          <h1 style={{ fontSize: 'var(--text-xl)', margin: 0 }}>
            {CHOICES.find((c) => c.id === round.choice)!.title}
          </h1>
          <Button variant="ghost" size="sm" onClick={() => setRound(null)}>
            Stop
          </Button>
        </div>
        <ExerciseRunner
          key={round.key}
          exercises={round.exercises}
          known={round.known}
          onDone={setResult}
        />
      </div>
    );
  }

  return (
    <div className={`${studyStyles.stack} anim-fade-in`}>
      <p className={studyStyles.eyebrow}>
        <Link to="/practice">Practice</Link>
      </p>
      <h1 style={{ fontSize: 'var(--text-2xl)', margin: 0 }}>Exercises</h1>
      <p className={studyStyles.dim}>
        Ten quick exercises with words you’ve learned. Extra practice: your review schedule isn’t
        changed.
      </p>

      {round && result && (
        <Card raised className={studyStyles.center} aria-live="polite">
          <p className={studyStyles.eyebrow}>Round complete</p>
          <p className={studyStyles.big}>
            {result.correct} of {result.done}
          </p>
          <p className={studyStyles.dim}>+{result.xp} XP</p>
          <div className={studyStyles.row} style={{ justifyContent: 'center' }}>
            <Button onClick={() => start(round.choice)}>Another round</Button>
            <Button variant="secondary" onClick={() => setRound(null)}>
              Choose another
            </Button>
          </div>
        </Card>
      )}

      {learned < MIN_WORDS ? (
        <Card>
          <p className={studyStyles.dim} style={{ margin: 0 }}>
            Learn at least {MIN_WORDS} words first. Today’s session teaches them.
          </p>
        </Card>
      ) : (
        <ul className={styles.choices}>
          {CHOICES.map((c) => {
            const needsAudio = c.types.every((t) => AUDIO_TYPES.has(t));
            const off = needsAudio && !canListen;
            return (
              <li key={c.id}>
                <Card>
                  <h2 style={{ fontSize: 'var(--text-lg)', margin: 0 }}>{c.title}</h2>
                  <p className={studyStyles.dim}>{off ? 'Needs a Mandarin voice.' : c.text}</p>
                  <Button
                    variant={c.id === 'mixed' ? 'primary' : 'secondary'}
                    disabled={off}
                    onClick={() => start(c.id)}
                  >
                    Start
                    <span className="visually-hidden"> {c.title}</span>
                  </Button>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
