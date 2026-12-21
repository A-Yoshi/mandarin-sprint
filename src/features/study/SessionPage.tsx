import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { sfx } from '../../audio/sfx';
import { useDataset } from '../../data/load';
import type { Word } from '../../data/schema';
import { BOOTCAMP } from '../bootcamp/curriculum';
import type { StudyDeck } from '../../srs/deck';
import { dailyGoalXp } from '../../srs/progress';
import { nextWords } from '../../srs/queue';
import { planSession, stepSeconds, type SessionMode, type Step } from '../../srs/session';
import { useSettings } from '../../state/settings';
import { latestState, todayNumbers, useStudy } from '../../state/study';
import { Button } from '../../ui/Button';
import { ButtonLink } from '../../ui/ButtonLink';
import { Card } from '../../ui/Card';
import { celebrate } from '../../ui/celebrate';
import { ShadowRunner, type ShadowResult } from '../listening/ShadowRunner';
import { usePracticeSentences } from '../listening/usePracticeSentences';
import { Round } from '../practice/ToneTrainer';
import { LearnRunner, type LearnResult } from './LearnRunner';
import { ReviewRunner, type ReviewResult } from './ReviewRunner';
import { useMandarinVoices } from '../../audio/useVoices';
import { cardId } from '../../srs/cards';
import { lessonFor } from '../../srs/exercises';
import { ExerciseRunner, type RunnerResult } from '../exercises/ExerciseRunner';
import { exercisePool } from '../exercises/pool';
import styles from './study.module.css';

const MODES: readonly SessionMode[] = ['today', 'reviews', 'listening'];

export function SessionPage() {
  const [params] = useSearchParams();
  const raw = params.get('mode');
  const mode: SessionMode = MODES.includes(raw as SessionMode) ? (raw as SessionMode) : 'today';
  const study = useStudy();
  const location = useLocation();

  if (study.status === 'error')
    return (
      <Card role="alert">
        Couldn’t load your study data. Check your connection and reload. {study.error}
      </Card>
    );
  if (study.status === 'loading')
    return (
      <p aria-live="polite" className={styles.dim}>
        Loading…
      </p>
    );
  return <Session key={`${mode}:${location.key}`} deck={study.deck} mode={mode} />;
}

interface Totals {
  reviewed: number;
  correct: number;
  learned: number;
  xp: number;
}

function stepTitle(s: Step): string {
  switch (s.kind) {
    case 'review':
      return `${s.label}: ${s.count} card${s.count === 1 ? '' : 's'}`;
    case 'learn':
      return `New words: ${s.count}`;
    case 'lesson':
      return 'Practise the new words';
    case 'tones':
      return 'Tone drill';
    case 'shadow':
      return `Shadowing: ${s.count} sentences`;
    case 'bootcamp':
      return `Bootcamp day ${s.day}`;
  }
}

function Session({ deck, mode }: { deck: StudyDeck; mode: SessionMode }) {
  const minutes = useSettings((s) => s.sessionMinutes);
  const perDay = useSettings((s) => s.newWordsPerDay);
  const lessons = useSettings((s) => s.lessons);
  const [startedAt] = useState(() => Date.now());
  const [plan] = useState(() => {
    const t = todayNumbers(latestState(deck), Date.now(), perDay);
    return {
      steps: planSession({
        minutes,
        mode,
        due: t.cardsToday,
        listeningDue: t.listeningToday,
        newRemaining: t.newWords.remaining,
        bootcampDay: t.bootcampDay,
        shadowSentences: t.practiceSentences,
        lessons,
      }),
      goalMetAtStart: t.summary.todayXp >= dailyGoalXp(minutes),
    };
  });
  const [index, setIndex] = useState(0);
  const [totals, setTotals] = useState<Totals>({ reviewed: 0, correct: 0, learned: 0, xp: 0 });
  const steps = plan.steps;
  const done = index >= steps.length;

  const next = () => setIndex((i) => i + 1);
  const onReviews = (r: ReviewResult) => {
    setTotals((t) => ({
      ...t,
      reviewed: t.reviewed + r.reviewed,
      correct: t.correct + r.correct,
      xp: t.xp + r.xp,
    }));
    next();
  };
  const onShadow = (r: ShadowResult) => {
    setTotals((t) => ({ ...t, xp: t.xp + r.xp }));
    next();
  };
  const onLesson = (r: RunnerResult) => {
    setTotals((t) => ({
      ...t,
      reviewed: t.reviewed + r.done,
      correct: t.correct + r.correct,
      xp: t.xp + r.xp,
    }));
    next();
  };
  const onLearn = (r: LearnResult) => {
    setTotals((t) => ({ ...t, learned: t.learned + r.learned, xp: t.xp + r.xp }));
    next();
  };

  if (steps.length === 0) {
    return (
      <Card className={styles.center}>
        <p className={styles.eyebrow}>All clear</p>
        <p className={styles.prompt}>
          {mode === 'today' ? 'Nothing left for today.' : 'Nothing due in this mode right now.'}
        </p>
        <p className={styles.dim}>Come back later, or practise tones in the meantime.</p>
        <div className={styles.row}>
          <ButtonLink to="/">Back to Today</ButtonLink>
          <ButtonLink to="/practice/tones" variant="secondary">
            Tone trainer
          </ButtonLink>
        </div>
      </Card>
    );
  }

  if (done) return <Summary totals={totals} goalMetAtStart={plan.goalMetAtStart} deck={deck} />;

  const step = steps[index]!;
  const left = Math.ceil(steps.slice(index).reduce((s, st) => s + stepSeconds(st), 0) / 60);

  return (
    <div className={`${styles.stack} anim-fade-in`}>
      <div className={styles.progress}>
        <div className={styles.spread}>
          <p className={styles.eyebrow}>
            {mode === 'today' ? 'Today' : mode === 'reviews' ? 'Just reviews' : 'Just listening'} ·
            part {index + 1} of {steps.length}
          </p>
          <p className={styles.note}>about {left} min left</p>
        </div>
        <div
          className={styles.track}
          role="progressbar"
          aria-label="Session progress"
          aria-valuemin={0}
          aria-valuemax={steps.length}
          aria-valuenow={index}
        >
          <div className={styles.fill} style={{ width: `${(index / steps.length) * 100}%` }} />
        </div>
        <div className={styles.spread}>
          <h1 style={{ fontSize: 'var(--text-xl)' }}>{stepTitle(step)}</h1>
          <Button variant="ghost" size="sm" onClick={next} aria-label="Skip this part">
            Skip
          </Button>
        </div>
      </div>
      <StepView
        key={index}
        step={step}
        deck={deck}
        onReviews={onReviews}
        onLearn={onLearn}
        onLesson={onLesson}
        startedAt={startedAt}
        onShadow={onShadow}
        onNext={next}
      />
    </div>
  );
}

function StepView({
  step,
  deck,
  onReviews,
  onLearn,
  onLesson,
  startedAt,
  onShadow,
  onNext,
}: {
  step: Step;
  deck: StudyDeck;
  onReviews: (r: ReviewResult) => void;
  onLearn: (r: LearnResult) => void;
  onLesson: (r: RunnerResult) => void;
  startedAt: number;
  onShadow: (r: ShadowResult) => void;
  onNext: () => void;
}) {
  switch (step.kind) {
    case 'review':
      return (
        <ReviewRunner deck={deck} filter={step.filter} limit={step.count} onDone={onReviews} />
      );
    case 'learn':
      return <LearnStep deck={deck} count={step.count} onDone={onLearn} />;
    case 'lesson':
      return <LessonStep deck={deck} since={startedAt} count={step.count} onDone={onLesson} />;
    case 'tones':
      return <ToneStep onDone={onNext} />;
    case 'shadow':
      return <ShadowStep count={step.count} onDone={onShadow} />;
    case 'bootcamp': {
      const day = BOOTCAMP.find((d) => d.day === step.day);
      return (
        <Card className={styles.stack}>
          <p className={styles.eyebrow}>Speaking and tones</p>
          <h2 style={{ fontSize: 'var(--text-xl)' }}>{day ? day.title : `Day ${step.day}`}</h2>
          {day && <p className={styles.dim}>{day.summary}</p>}
          <p className={styles.note}>
            Today’s bootcamp lessons are your speaking practice. Do a lesson or the day test, then
            come back with the Today button.
          </p>
          <div className={styles.row}>
            <ButtonLink to={`/bootcamp/${step.day}`}>Open bootcamp day {step.day}</ButtonLink>
            <Button variant="ghost" onClick={onNext}>
              Skip for now
            </Button>
          </div>
        </Card>
      );
    }
  }
}

/**
 * Exercises on the words learned in this session that haven't had their
 * first review yet (so skipping part of the new words still works).
 */
function LessonStep({
  deck,
  since,
  count,
  onDone,
}: {
  deck: StudyDeck;
  since: number;
  count: number;
  onDone: (r: RunnerResult) => void;
}) {
  const voices = useMandarinVoices();
  if (voices.loading) return <p className={styles.note}>Getting the exercises ready…</p>;
  return (
    <Lesson
      deck={deck}
      since={since}
      count={count}
      canListen={voices.voices.length > 0}
      onDone={onDone}
    />
  );
}

function Lesson({
  deck,
  since,
  count,
  canListen,
  onDone,
}: {
  deck: StudyDeck;
  since: number;
  count: number;
  canListen: boolean;
  onDone: (r: RunnerResult) => void;
}) {
  const [lesson] = useState(() => {
    const state = latestState(deck);
    const words = [...state.learned.values()]
      .filter(
        (l) =>
          l.learnedAt >= since &&
          !(state.cards.get(cardId('recognition', l.wordId))?.history.length ?? 0),
      )
      .sort((a, b) => b.learnedAt - a.learnedAt)
      .slice(0, count)
      .map((l) => deck.wordsById.get(l.wordId))
      .filter((w): w is Word => !!w)
      .reverse();
    const pool = exercisePool(deck, state, canListen);
    return {
      words,
      exercises: words.length ? lessonFor(words, deck.teachingSentence, pool, Math.random) : [],
      known: pool.known,
    };
  });
  return (
    <ExerciseRunner
      exercises={lesson.exercises}
      known={lesson.known}
      lessonWords={lesson.words.map((w) => w.id)}
      onDone={onDone}
    />
  );
}

function LearnStep({
  deck,
  count,
  onDone,
}: {
  deck: StudyDeck;
  count: number;
  onDone: (r: LearnResult) => void;
}) {
  const perDay = useSettings((s) => s.newWordsPerDay);
  // Decide the words when the step starts, against the latest progress and limit.
  const [words] = useState<Word[]>(() => {
    const state = latestState(deck);
    const t = todayNumbers(state, Date.now(), perDay);
    return nextWords(deck.words, state, Math.min(count, t.newWords.remaining));
  });
  return <LearnRunner deck={deck} words={words} onDone={onDone} />;
}

function ShadowStep({ count, onDone }: { count: number; onDone: (r: ShadowResult) => void }) {
  const [openedAt] = useState(() => Date.now());
  const data = usePracticeSentences(count, openedAt);
  const skipped = useRef(false);
  const empty = data.status === 'ready' && data.items.length === 0;
  useEffect(() => {
    // Nothing to shadow after all (e.g. sentences suspended): move on.
    if (empty && !skipped.current) {
      skipped.current = true;
      onDone({ count: 0, xp: 0 });
    }
  }, [empty, onDone]);
  if (data.status === 'error') return <Card role="alert">{data.error}</Card>;
  if (data.status !== 'ready' || empty)
    return (
      <p aria-live="polite" className={styles.dim}>
        Loading…
      </p>
    );
  return <ShadowRunner items={data.items} onDone={onDone} />;
}

function ToneStep({ onDone }: { onDone: () => void }) {
  const pinyin = useDataset('pinyin');
  const words = useDataset('words');
  const [seed] = useState(() => Date.now());
  if (pinyin.status !== 'ready' || words.status !== 'ready')
    return (
      <p aria-live="polite" className={styles.dim}>
        Loading…
      </p>
    );
  return (
    <Card>
      <Round
        set={seed % 2 ? 'pairs' : 'singles'}
        mode="identify"
        chart={pinyin.data}
        words={words.data}
        seed={seed}
        onContinue={onDone}
      />
    </Card>
  );
}

function Summary({
  totals,
  goalMetAtStart,
  deck,
}: {
  totals: Totals;
  goalMetAtStart: boolean;
  deck: StudyDeck;
}) {
  const perDay = useSettings((s) => s.newWordsPerDay);
  const goal = dailyGoalXp(useSettings((s) => s.sessionMinutes));
  const [info] = useState(() => {
    const t = todayNumbers(latestState(deck), Date.now(), perDay);
    return { t, firstGoal: !goalMetAtStart && t.summary.todayXp >= goal };
  });
  const { t, firstGoal } = info;
  const played = useRef(false);
  useEffect(() => {
    if (played.current) return;
    played.current = true;
    sfx.play(firstGoal ? 'levelUp' : 'complete');
    // Big celebrations stay rare: only the first time the daily goal is met.
    if (firstGoal) void celebrate();
  }, [firstGoal]);
  const accuracy = totals.reviewed ? Math.round((totals.correct / totals.reviewed) * 100) : null;
  return (
    <Card raised className={`${styles.center} anim-fade-in`}>
      <p className={styles.eyebrow}>{firstGoal ? 'Daily goal reached' : 'Session complete'}</p>
      <p className={styles.big}>+{totals.xp} XP</p>
      <ul className={styles.steps} style={{ width: '100%', textAlign: 'left' }}>
        <li>
          <span>New words learned</span>
          <strong>{totals.learned}</strong>
        </li>
        <li>
          <span>Cards reviewed</span>
          <strong>
            {totals.reviewed}
            {accuracy !== null ? ` · ${accuracy}% Good or Easy` : ''}
          </strong>
        </li>
        <li>
          <span>Today</span>
          <strong>
            {t.summary.todayXp} / {goal} XP
          </strong>
        </li>
        <li>
          <span>Streak</span>
          <strong>
            {t.summary.streak} day{t.summary.streak === 1 ? '' : 's'}
          </strong>
        </li>
      </ul>
      <div className={styles.row} style={{ justifyContent: 'center' }}>
        <ButtonLink to="/">Back to Today</ButtonLink>
        {t.cardsToday > 0 && (
          <Link to="/session?mode=reviews" className="link-button">
            {t.cardsToday} more due: keep reviewing
          </Link>
        )}
      </div>
    </Card>
  );
}
