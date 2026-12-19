import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { sfx } from '../../audio/sfx';
import type { PinyinChart, Word } from '../../data/schema';
import { lessonRef, testRef, BOOTCAMP_PASS } from '../../srs/practice';
import { eventXp } from '../../srs/progress';
import { useProgress } from '../../state/progress';
import { useBootcampStatus } from '../../state/useDerived';
import { Button } from '../../ui/Button';
import { ButtonLink } from '../../ui/ButtonLink';
import { Card } from '../../ui/Card';
import { celebrate } from '../../ui/celebrate';
import { Hanzi } from '../../ui/Hanzi';
import { Pinyin } from '../../ui/Pinyin';
import { SpeakButton } from '../../ui/SpeakButton';
import { DataGate } from '../practice/DataGate';
import { QuizRunner, type QuizResult } from '../practice/QuizRunner';
import practice from '../practice/practice.module.css';
import { BOOTCAMP, lessonTitle, type BootcampDay } from './curriculum';
import { LessonView } from './lessons';
import { buildTest } from './questions';
import styles from './bootcamp.module.css';

export function BootcampDayPage() {
  const { day: param } = useParams();
  const day = BOOTCAMP.find((d) => String(d.day) === param);
  const status = useBootcampStatus();
  if (!day) {
    return (
      <Card>
        That day doesn’t exist. <Link to="/bootcamp">Back to the bootcamp</Link>
      </Card>
    );
  }
  if (day.day > status.unlockedThrough) {
    return (
      <Card className={styles.page}>
        <h1 style={{ fontSize: 'var(--text-xl)', margin: 0 }}>Day {day.day} is locked</h1>
        <p className={styles.dim}>Pass the day {day.day - 1} test to unlock it.</p>
        <ButtonLink to={`/bootcamp/${day.day - 1}`}>Go to day {day.day - 1}</ButtonLink>
      </Card>
    );
  }
  return (
    <DataGate>
      {(d) => <DayContent key={day.day} day={day} chart={d.pinyin} words={d.words} />}
    </DataGate>
  );
}

function DayContent({
  day,
  chart,
  words,
}: {
  day: BootcampDay;
  chart: PinyinChart;
  words: Word[];
}) {
  const status = useBootcampStatus();
  const record = useProgress((s) => s.record);
  const firstOpen = day.lessons.findIndex((_, i) => !status.lessonsDone.has(`${day.day}:${i}`));
  const [open, setOpen] = useState<number | null>(firstOpen === -1 ? null : firstOpen);
  const [testSeed, setTestSeed] = useState<number | null>(null);
  const todaysWords = useMemo(() => words.filter((w) => w.day === day.day), [words, day.day]);
  const ctx = { chart, words };
  const allDone = firstOpen === -1;

  const finishLesson = (i: number) => {
    if (!status.lessonsDone.has(`${day.day}:${i}`))
      void record({ type: 'activity', kind: 'bootcamp', ref: lessonRef(day.day, i) });
    sfx.play('reveal');
    const next = day.lessons.findIndex(
      (_, k) => k > i && !status.lessonsDone.has(`${day.day}:${k}`),
    );
    setOpen(next === -1 ? null : next);
  };

  return (
    <div className={`${styles.page} anim-fade-in`}>
      <header>
        <p className={styles.eyebrow}>
          <Link to="/bootcamp" style={{ color: 'inherit' }}>
            Bootcamp
          </Link>{' '}
          · Day {day.day}
        </p>
        <h1 style={{ fontSize: 'var(--text-2xl)', margin: 0 }}>{day.title}</h1>
        <p className={styles.dim}>{day.summary}</p>
      </header>

      <ol className={styles.steps}>
        {day.lessons.map((lesson, i) => {
          const done = status.lessonsDone.has(`${day.day}:${i}`);
          const isOpen = open === i;
          return (
            <li key={i}>
              <Card>
                <h2 style={{ margin: 0, fontSize: 'inherit' }}>
                  <button
                    type="button"
                    className={styles.stepHead}
                    aria-expanded={isOpen}
                    onClick={() => setOpen(isOpen ? null : i)}
                  >
                    <span
                      className={`${styles.stepMark} ${done ? styles.stepDone : ''}`}
                      aria-hidden="true"
                    >
                      {done ? '✓' : i + 1}
                    </span>
                    {lessonTitle(lesson)}
                    {done && <span className="visually-hidden"> (done)</span>}
                  </button>
                </h2>
                {isOpen && (
                  <div className={styles.stepBody}>
                    <LessonView lesson={lesson} ctx={ctx} />
                    <div>
                      <Button onClick={() => finishLesson(i)}>
                        {done ? 'Continue' : 'Done, next'}
                      </Button>
                    </div>
                  </div>
                )}
              </Card>
            </li>
          );
        })}
      </ol>

      <Card aria-labelledby="day-test">
        <h2 id="day-test" style={{ fontSize: 'var(--text-xl)', marginTop: 0 }}>
          Day {day.day} test
        </h2>
        {testSeed === null ? (
          <div className={practice.stack}>
            <p className={styles.dim}>
              {day.test.count} listening questions. Score {Math.round(BOOTCAMP_PASS * 100)}% to{' '}
              {day.day < 7 ? `unlock day ${day.day + 1}` : 'finish the bootcamp'}.
              {!allDone && ' You can take it before finishing the lessons.'}
            </p>
            {status.best.has(day.day) && (
              <p className={styles.note}>
                Best so far: {Math.round(status.best.get(day.day)! * 100)}%
              </p>
            )}
            <div>
              <Button onClick={() => setTestSeed(Date.now())}>Start the test</Button>
            </div>
          </div>
        ) : (
          <DayTest
            key={testSeed}
            day={day}
            chart={chart}
            words={words}
            seed={testSeed}
            onRetry={() => setTestSeed(Date.now())}
          />
        )}
      </Card>

      {todaysWords.length > 0 && (
        <Card aria-labelledby="day-words">
          <h2 id="day-words" style={{ fontSize: 'var(--text-lg)', marginTop: 0 }}>
            Words for day {day.day}
          </h2>
          <p className={styles.note} style={{ marginBottom: 'var(--space-3)' }}>
            Listen to them now; you’ll learn them with reviews in the daily session.
          </p>
          <ul className={styles.words}>
            {todaysWords.map((w) => (
              <li key={w.id}>
                <span className={practice.row} style={{ justifyContent: 'space-between' }}>
                  <Hanzi text={w.simplified} size="sm" tones={w.tones} />
                  <SpeakButton text={w.simplified} size="sm" withSlow={false} />
                </span>
                <Pinyin text={w.pinyin} />
                <span className={styles.note}>{w.glosses[0]}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

function DayTest({
  day,
  chart,
  words,
  seed,
  onRetry,
}: {
  day: BootcampDay;
  chart: PinyinChart;
  words: Word[];
  seed: number;
  onRetry: () => void;
}) {
  const record = useProgress((s) => s.record);
  const questions = useMemo(
    () => buildTest(day.test, chart, words, seed),
    [day, chart, words, seed],
  );
  const [xp, setXp] = useState(0);

  const onFinish = (r: QuizResult) => {
    const score = r.total ? r.correct / r.total : 0;
    void record({
      type: 'activity',
      kind: 'bootcamp',
      ref: testRef(day.day),
      score,
      detail: r.detail,
    }).then((e) => setXp(eventXp(e)));
    if (score >= BOOTCAMP_PASS) {
      sfx.play('levelUp');
      void celebrate();
    } else sfx.play('complete');
  };

  return (
    <QuizRunner
      questions={questions}
      onFinish={onFinish}
      renderSummary={(r) => {
        const score = r.total ? r.correct / r.total : 0;
        const passed = score >= BOOTCAMP_PASS;
        return (
          <div className={practice.center} role="status">
            <p style={{ fontSize: 'var(--text-2xl)', fontWeight: 800, margin: 0 }}>
              {Math.round(score * 100)}%
            </p>
            <p style={{ margin: 0 }}>
              {passed
                ? day.day < 7
                  ? `Passed! Day ${day.day + 1} is unlocked.`
                  : 'Bootcamp complete! Your ears are ready for the daily sessions.'
                : `${r.correct} of ${r.total}. You need ${Math.round(BOOTCAMP_PASS * 100)}%. Review the ones you missed and try again.`}
            </p>
            {xp > 0 && <p className={practice.note}>+{xp} XP</p>}
            {r.missed.length > 0 && (
              <ul
                className={practice.verdicts}
                style={{ listStyle: 'none', padding: 0 }}
                aria-label="Missed"
              >
                {r.missed.map((q, i) => (
                  <li key={i} className={practice.chip}>
                    <span lang="zh-Hans">{q.item.hanzi}</span> {q.item.pinyin}{' '}
                    <SpeakButton text={q.item.hanzi} size="sm" withSlow={false} />
                  </li>
                ))}
              </ul>
            )}
            <div className={practice.row} style={{ justifyContent: 'center' }}>
              {passed && day.day < 7 && (
                <ButtonLink to={`/bootcamp/${day.day + 1}`}>Go to day {day.day + 1}</ButtonLink>
              )}
              <Button variant={passed ? 'ghost' : 'primary'} onClick={onRetry}>
                {passed ? 'Take it again' : 'Try again'}
              </Button>
            </div>
          </div>
        );
      }}
    />
  );
}
