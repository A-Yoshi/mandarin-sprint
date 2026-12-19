import { useEffect, useRef, useState } from 'react';
import { tts } from '../../audio/tts';
import { sfx } from '../../audio/sfx';
import { useHotkey } from '../../app/useHotkey';
import { eventXp } from '../../srs/progress';
import { useProgress } from '../../state/progress';
import { useSettings } from '../../state/settings';
import { Button } from '../../ui/Button';
import { ButtonLink } from '../../ui/ButtonLink';
import { Card } from '../../ui/Card';
import { IconSlow, IconSpeaker } from '../../ui/icons';
import { Pinyin } from '../../ui/Pinyin';
import { SentenceCredit, SentenceView, UnreviewedBadge } from '../study/SentenceView';
import {
  COMPREHENSION_RATING,
  COMPREHENSION_SCORE,
  type Comprehension,
  type PracticeSentence,
} from './practiceSentences';
import { sentencePinyin, usePracticeSentences } from './usePracticeSentences';
import styles from '../study/study.module.css';

const PLAYLIST = 15;

const STAGES = ['Show pinyin', 'Show characters', 'Show English'] as const;

const ANSWERS: { value: Comprehension; label: string; key: string }[] = [
  { value: 'yes', label: 'Yes', key: '1' },
  { value: 'partly', label: 'Partly', key: '2' },
  { value: 'no', label: 'No', key: '3' },
];

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Listening mode: hear learned sentences with the text hidden, reveal in steps. */
export function ListeningPage() {
  const [round, setRound] = useState(() => ({ n: 0, at: Date.now() }));
  const [handsFree, setHandsFree] = useState(false);
  const data = usePracticeSentences(PLAYLIST, round.at);

  return (
    <div className={`${styles.stack} anim-fade-in`}>
      <h1 style={{ fontSize: 'var(--text-2xl)', margin: 0 }}>Listening</h1>
      <div className={styles.row} role="radiogroup" aria-label="Listening style">
        {[
          { v: false, label: 'Step by step' },
          { v: true, label: 'Hands-free' },
        ].map((o) => (
          <Button
            key={o.label}
            size="sm"
            variant={handsFree === o.v ? 'primary' : 'secondary'}
            role="radio"
            aria-checked={handsFree === o.v}
            onClick={() => setHandsFree(o.v)}
          >
            {o.label}
          </Button>
        ))}
      </div>
      {data.status === 'error' && <Card role="alert">Couldn’t load sentences. {data.error}</Card>}
      {data.status === 'loading' && (
        <p aria-live="polite" className={styles.dim}>
          Loading…
        </p>
      )}
      {data.status === 'ready' &&
        (data.items.length === 0 ? (
          <NothingYet />
        ) : handsFree ? (
          <HandsFree
            key={`hf${round.n}`}
            items={data.items}
            onAgain={() => setRound((r) => ({ n: r.n + 1, at: Date.now() }))}
          />
        ) : (
          <StepByStep
            key={`sb${round.n}`}
            items={data.items}
            onAgain={() => setRound((r) => ({ n: r.n + 1, at: Date.now() }))}
          />
        ))}
    </div>
  );
}

export function NothingYet() {
  return (
    <Card className={styles.center}>
      <p className={styles.prompt}>No sentences to practise yet.</p>
      <p className={styles.dim}>
        A word’s example sentence unlocks the day after you learn the word. Learn a few words in
        today’s session, then come back tomorrow.
      </p>
      <ButtonLink to="/session">Start today’s session</ButtonLink>
    </Card>
  );
}

export function ListeningDone({
  count,
  xp,
  verb = 'heard',
  onAgain,
}: {
  count: number;
  xp: number;
  verb?: string;
  onAgain: () => void;
}) {
  useEffect(() => sfx.play('complete'), []);
  return (
    <Card raised className={styles.center}>
      <p className={styles.eyebrow}>Round complete</p>
      <p className={styles.big}>+{xp} XP</p>
      <p className={styles.dim}>
        {count} sentence{count === 1 ? '' : 's'} {verb}.
      </p>
      <div className={styles.row} style={{ justifyContent: 'center' }}>
        <Button onClick={onAgain}>Another round</Button>
        <ButtonLink to="/practice" variant="secondary">
          Back to Practice
        </ButtonLink>
      </div>
    </Card>
  );
}

/** Hear → reveal pinyin, characters, English → "did you understand?" */
function StepByStep({ items, onAgain }: { items: PracticeSentence[]; onAgain: () => void }) {
  const record = useProgress((s) => s.record);
  const slowRate = useSettings((s) => s.slowRate);
  const [index, setIndex] = useState(0);
  const [stage, setStage] = useState(0);
  const [answered, setAnswered] = useState<Comprehension | null>(null);
  const [xp, setXp] = useState(0);
  const busy = useRef(false);
  const item = items[index];

  useEffect(() => {
    if (item) void tts.speak(item.sentence.hanzi);
    return () => tts.cancel();
  }, [item]);

  const hear = (rate = 1) => item && void tts.speak(item.sentence.hanzi, { rate });
  const revealMore = () => setStage((s) => Math.min(3, s + 1));

  const answer = async (value: Comprehension) => {
    if (!item || answered || busy.current) return;
    busy.current = true;
    setAnswered(value);
    setStage(3);
    const e = item.due
      ? await record({ type: 'review', cardId: item.cardId, rating: COMPREHENSION_RATING[value] })
      : await record({
          type: 'activity',
          kind: 'listening',
          ref: item.sentence.id,
          score: COMPREHENSION_SCORE[value],
        });
    setXp((x) => x + eventXp(e));
    sfx.play(value === 'no' ? 'tap' : 'correct');
    busy.current = false;
  };

  const next = () => {
    setIndex((i) => i + 1);
    setStage(0);
    setAnswered(null);
  };

  useHotkey(' ', () => hear());
  useHotkey(' ', () => hear(slowRate), { shift: true });
  useHotkey('Enter', () => (answered ? next() : revealMore()));
  useHotkey('1', () => void answer('yes'), { enabled: !answered });
  useHotkey('2', () => void answer('partly'), { enabled: !answered });
  useHotkey('3', () => void answer('no'), { enabled: !answered });

  if (!item) return <ListeningDone count={items.length} xp={xp} onAgain={onAgain} />;
  const { sentence } = item;

  return (
    <Card className={styles.stack}>
      <p className={styles.eyebrow}>
        Sentence {index + 1} of {items.length}
        {item.due ? ' · counts as today’s review' : ''}
      </p>
      <div className={styles.row} style={{ justifyContent: 'center' }}>
        <Button variant="secondary" onClick={() => hear()}>
          <IconSpeaker /> Listen
        </Button>
        <Button variant="ghost" onClick={() => hear(slowRate)} aria-label="Listen slowly">
          <IconSlow />
        </Button>
      </div>
      <div aria-live="polite" className={styles.center} style={{ minHeight: '6rem' }}>
        {stage === 0 && <p className={styles.dim}>Listen first. The text is hidden.</p>}
        {stage === 1 && <Pinyin text={sentencePinyin(sentence)} />}
        {stage >= 2 && <SentenceView sentence={sentence} />}
        {stage >= 3 && (
          <>
            <p className={styles.english}>{sentence.english}</p>
            <UnreviewedBadge sentence={sentence} />
          </>
        )}
      </div>
      {stage < 3 && !answered && (
        <div className={styles.row} style={{ justifyContent: 'center' }}>
          <Button variant="secondary" onClick={revealMore}>
            {STAGES[stage]} <span className={styles.key}>Enter</span>
          </Button>
        </div>
      )}
      {!answered ? (
        <div className={styles.center}>
          <p style={{ margin: 0 }}>Did you understand it?</p>
          <div className={styles.row} role="group" aria-label="Did you understand it?">
            {ANSWERS.map((a) => (
              <Button
                key={a.value}
                variant={a.value === 'yes' ? 'primary' : 'secondary'}
                onClick={() => void answer(a.value)}
              >
                {a.label} <span className={styles.key}>{a.key}</span>
              </Button>
            ))}
          </div>
        </div>
      ) : (
        <div className={styles.row} style={{ justifyContent: 'center' }}>
          <Button onClick={next}>
            {index + 1 < items.length ? 'Next sentence' : 'Finish'}{' '}
            <span className={styles.key}>Enter</span>
          </Button>
        </div>
      )}
      <SentenceCredit sentence={sentence} />
    </Card>
  );
}

/** Plays each sentence: normal, slow, then normal with the text shown, then the next. */
function HandsFree({ items, onAgain }: { items: PracticeSentence[]; onAgain: () => void }) {
  const record = useProgress((s) => s.record);
  const slowRate = useSettings((s) => s.slowRate);
  const [index, setIndex] = useState(0);
  const [showText, setShowText] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [xp, setXp] = useState(0);
  const run = useRef(0);

  const stop = () => {
    run.current++;
    tts.cancel();
    setPlaying(false);
  };

  const play = async (from: number) => {
    const id = ++run.current;
    setPlaying(true);
    for (let i = from; i < items.length; i++) {
      const text = items[i]!.sentence.hanzi;
      setIndex(i);
      setShowText(false);
      const steps: (() => Promise<unknown>)[] = [
        () => tts.speak(text),
        () => wait(1500),
        () => tts.speak(text, { rate: slowRate }),
        () => wait(1200),
        async () => setShowText(true),
        () => tts.speak(text),
        () => wait(2500),
      ];
      for (const step of steps) {
        if (run.current !== id) return;
        const r = await step();
        if (r === 'unsupported') {
          stop();
          return;
        }
      }
      if (run.current !== id) return;
      const e = await record({ type: 'activity', kind: 'listening', ref: items[i]!.sentence.id });
      setXp((x) => x + eventXp(e));
    }
    if (run.current === id) {
      setIndex(items.length);
      setPlaying(false);
    }
  };

  useEffect(() => () => stop(), []);

  useHotkey(' ', () => (playing ? stop() : void play(index)));

  if (index >= items.length)
    return <ListeningDone count={items.length} xp={xp} onAgain={onAgain} />;
  const { sentence } = items[index]!;

  return (
    <Card className={styles.stack}>
      <p className={styles.eyebrow}>
        Sentence {index + 1} of {items.length}
      </p>
      <p className={styles.dim} style={{ margin: 0 }}>
        Each sentence plays at normal speed, then slowly, then again with the text. Good for a walk
        or the bus. Keep the screen on: iPhones pause speech when the screen locks.
      </p>
      <div aria-live="polite" className={styles.center} style={{ minHeight: '6rem' }}>
        {showText ? (
          <>
            <SentenceView sentence={sentence} />
            <p className={styles.english}>{sentence.english}</p>
          </>
        ) : (
          <p className={styles.dim}>{playing ? 'Listening…' : 'Press play to start.'}</p>
        )}
      </div>
      <div className={styles.row} style={{ justifyContent: 'center' }}>
        {playing ? (
          <Button variant="secondary" onClick={stop}>
            Pause <span className={styles.key}>Space</span>
          </Button>
        ) : (
          <Button onClick={() => void play(index)}>
            {index === 0 ? 'Play' : 'Resume'} <span className={styles.key}>Space</span>
          </Button>
        )}
      </div>
      <SentenceCredit sentence={sentence} />
    </Card>
  );
}
