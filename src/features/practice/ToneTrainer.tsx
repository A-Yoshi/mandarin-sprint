import { useMemo, useState } from 'react';
import { sfx } from '../../audio/sfx';
import type { PinyinChart, Word } from '../../data/schema';
import { patternKey } from '../../lib/tones';
import { eventXp } from '../../srs/progress';
import { weakest } from '../../srs/practice';
import { useProgress } from '../../state/progress';
import { useToneAccuracy } from '../../state/useDerived';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { DataGate } from './DataGate';
import { drillItems, drillQuestions, type DrillSet } from './drills';
import { patternLabel } from './labels';
import { QuizRunner, type QuizResult } from './QuizRunner';
import { SpeakPractice } from './SpeakPractice';
import styles from './practice.module.css';

export type Mode = 'identify' | 'speak';

const SETS: { id: DrillSet; label: string; hint: string }[] = [
  { id: 'singles', label: 'Single tones', hint: 'One syllable, four tones.' },
  { id: 'pairs', label: 'Tone pairs', hint: 'All 20 two-syllable patterns.' },
  { id: 'sandhi', label: 'Tone changes', hint: '3+3, 不 and 一.' },
];

export function ToneTrainer() {
  return <DataGate>{(d) => <Trainer chart={d.pinyin} words={d.words} />}</DataGate>;
}

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { id: T; label: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className={styles.row} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <Button
          key={o.id}
          variant={o.id === value ? 'primary' : 'secondary'}
          size="sm"
          role="radio"
          aria-checked={o.id === value}
          onClick={() => onChange(o.id)}
        >
          {o.label}
        </Button>
      ))}
    </div>
  );
}

function Trainer({ chart, words }: { chart: PinyinChart; words: Word[] }) {
  const acc = useToneAccuracy();
  const [set, setSet] = useState<DrillSet>('singles');
  const [mode, setMode] = useState<Mode>('identify');
  const [seed, setSeed] = useState<number | null>(null);
  const weak = weakest(acc, 3);

  return (
    <div className={`${styles.stack} anim-fade-in`}>
      <h1 style={{ fontSize: 'var(--text-2xl)', margin: 0 }}>Tone trainer</h1>
      {seed === null ? (
        <Card className={styles.stack}>
          <Segmented label="Drill" value={set} options={SETS} onChange={setSet} />
          <p className={styles.note}>{SETS.find((s) => s.id === set)!.hint}</p>
          <Segmented
            label="Mode"
            value={mode}
            options={[
              { id: 'identify', label: 'Identify (hear → pick)' },
              { id: 'speak', label: 'Speak (see → say)' },
            ]}
            onChange={setMode}
          />
          {weak.length > 0 && (
            <p className={styles.note}>
              Your weakest so far:{' '}
              {weak
                .map(
                  (w) =>
                    `${w.key.includes('-') ? patternLabel(w.key) : `tone ${w.key}`} (${Math.round(w.rate * 100)}%)`,
                )
                .join(', ')}
              . Rounds favour these.
            </p>
          )}
          <div>
            <Button onClick={() => setSeed(Date.now())}>Start a round</Button>
          </div>
        </Card>
      ) : (
        <Card>
          <Round
            key={seed}
            set={set}
            mode={mode}
            chart={chart}
            words={words}
            seed={seed}
            onAgain={() => setSeed(Date.now())}
            onExit={() => setSeed(null)}
          />
        </Card>
      )}
    </div>
  );
}

/** One drill round. In a daily session, `onContinue` replaces the "again / change" buttons. */
export function Round({
  set,
  mode,
  chart,
  words,
  seed,
  onAgain,
  onExit,
  onContinue,
}: {
  set: DrillSet;
  mode: Mode;
  chart: PinyinChart;
  words: Word[];
  seed: number;
  onAgain?: () => void;
  onExit?: () => void;
  onContinue?: () => void;
}) {
  const acc = useToneAccuracy();
  const record = useProgress((s) => s.record);
  // Freeze the accuracy used to pick items when the round starts.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const items = useMemo(() => drillItems(set, chart, words, acc, seed), [set, chart, words, seed]);
  const questions = useMemo(() => drillQuestions(set, items, seed), [set, items, seed]);
  const [xp, setXp] = useState(0);
  const [speakIndex, setSpeakIndex] = useState(0);
  const [speakTally, setSpeakTally] = useState<QuizResult>({
    correct: 0,
    total: 0,
    detail: {},
    missed: [],
  });

  const finish = (r: QuizResult) => {
    sfx.play('complete');
    // Sandhi rounds don't feed per-pattern stats: their answers are spoken patterns.
    const detail = set === 'sandhi' ? undefined : r.detail;
    void record({
      type: 'activity',
      kind: 'tone-drill',
      ref: `${set}-${mode}`,
      score: r.total ? r.correct / r.total : 0,
      ...(detail ? { detail } : {}),
    }).then((e) => setXp(eventXp(e)));
  };

  const summary = (r: QuizResult) => (
    <div className={styles.center} role="status">
      <p style={{ fontSize: 'var(--text-2xl)', fontWeight: 800, margin: 0 }}>
        {r.correct} / {r.total}
      </p>
      {mode === 'speak' && <p className={styles.note}>Self-graded.</p>}
      {xp > 0 && <p className={styles.note}>+{xp} XP</p>}
      {set !== 'sandhi' && (
        <div className={styles.verdicts}>
          {Object.entries(r.detail)
            .sort()
            .map(([k, [c, n]]) => (
              <span key={k} className={styles.chip}>
                {k.includes('-') ? patternLabel(k) : `Tone ${k}`}: {c}/{n}
              </span>
            ))}
        </div>
      )}
      <div className={styles.row} style={{ justifyContent: 'center' }}>
        {onContinue ? (
          <Button onClick={onContinue}>Continue</Button>
        ) : (
          <>
            <Button onClick={onAgain}>Another round</Button>
            <Button variant="ghost" onClick={onExit}>
              Change drill
            </Button>
          </>
        )}
      </div>
    </div>
  );

  if (mode === 'identify')
    return <QuizRunner questions={questions} onFinish={finish} renderSummary={summary} />;

  if (speakIndex >= items.length) return summary(speakTally);
  const item = items[speakIndex]!;
  const grade = (ok: boolean) => {
    const key = set === 'singles' ? String(item.tones[0]) : patternKey(item.tones);
    const [c, n] = speakTally.detail[key] ?? [0, 0];
    const next: QuizResult = {
      correct: speakTally.correct + (ok ? 1 : 0),
      total: speakTally.total + 1,
      detail: { ...speakTally.detail, [key]: [c + (ok ? 1 : 0), n + 1] },
      missed: ok ? speakTally.missed : [...speakTally.missed],
    };
    setSpeakTally(next);
    sfx.play(ok ? 'correct' : 'tap');
    if (speakIndex + 1 >= items.length) finish(next);
    setSpeakIndex(speakIndex + 1);
  };
  return (
    <div className={styles.stack}>
      <p className={styles.counter} style={{ textAlign: 'center' }}>
        {speakIndex + 1} / {items.length}
      </p>
      <SpeakPractice key={speakIndex} item={item} onGrade={grade} />
    </div>
  );
}
