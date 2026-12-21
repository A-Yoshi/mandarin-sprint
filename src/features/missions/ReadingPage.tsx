import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { sfx } from '../../audio/sfx';
import { tts } from '../../audio/tts';
import { useHotkey } from '../../app/useHotkey';
import type { Passage, Word } from '../../data/schema';
import type { DerivedState } from '../../srs/engine';
import { eventXp } from '../../srs/progress';
import { useProgress } from '../../state/progress';
import { Button } from '../../ui/Button';
import { ButtonLink } from '../../ui/ButtonLink';
import { Card } from '../../ui/Card';
import { celebrate } from '../../ui/celebrate';
import { IconSpeaker } from '../../ui/icons';
import { Pinyin } from '../../ui/Pinyin';
import { SpeakButton } from '../../ui/SpeakButton';
import studyStyles from '../study/study.module.css';
import { contentStatus, runMs, shuffled, spokenLine, type ContentStatus } from './content';
import { LineCredit, LineView, UnreviewedMark } from './LineView';
import { ContentTile } from './MissionsPage';
import styles from './missions.module.css';
import { useCourse } from './useCourse';

/** Words learned within this many days count as "new" for the pinyin setting. */
const NEW_DAYS = 7;
const DAY_MS = 86_400_000;

function Loading({ error }: { error?: string }) {
  return error ? (
    <Card role="alert">Couldn’t load the reading passages. {error}</Card>
  ) : (
    <p aria-live="polite" className={studyStyles.dim}>
      Loading…
    </p>
  );
}

export function ReadingPage() {
  const course = useCourse('passages');
  return (
    <div className={`${studyStyles.stack} anim-fade-in`}>
      <h1 style={{ fontSize: 'var(--text-2xl)', margin: 0 }}>Reading</h1>
      <p className={studyStyles.dim} style={{ margin: 0 }}>
        Short everyday texts that use only words you’ve learned. Each opens once you know all its
        words.
      </p>
      {course.status !== 'ready' ? (
        <Loading error={course.status === 'error' ? course.error : undefined} />
      ) : (
        <ul className={styles.list}>
          {course.items.map((p) => (
            <li key={p.id}>
              <ContentTile
                to={`/reading/${p.id}`}
                title={p.title}
                sub={`${p.lines.length} sentences · ${p.questions.length} questions`}
                status={contentStatus(p, course.state, 'reading')}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function PassagePage() {
  const { id } = useParams();
  const course = useCourse('passages');
  if (course.status !== 'ready')
    return <Loading error={course.status === 'error' ? course.error : undefined} />;
  const passage = course.items.find((p) => p.id === id);
  if (!passage)
    return (
      <Card>
        <p>That passage doesn’t exist.</p>
        <ButtonLink to="/reading">All passages</ButtonLink>
      </Card>
    );
  return (
    <PassageReader
      key={passage.id}
      passage={passage}
      status={contentStatus(passage, course.state, 'reading')}
      state={course.state}
      wordsByText={course.wordsByText}
    />
  );
}

type PinyinMode = 'all' | 'new' | 'none';
const PINYIN_LABELS: Record<PinyinMode, string> = { all: 'All', new: 'New words', none: 'Off' };

function PassageReader({
  passage,
  status,
  state,
  wordsByText,
}: {
  passage: Passage;
  status: ContentStatus;
  state: DerivedState;
  wordsByText: ReadonlyMap<string, Word>;
}) {
  const [openedAt] = useState(() => Date.now());
  const [mode, setMode] = useState<PinyinMode>('all');
  const [english, setEnglish] = useState(false);
  const [selected, setSelected] = useState<{ line: number; token: number } | null>(null);
  const [playing, setPlaying] = useState<number | null>(null);
  const run = useRef(0);

  // Token positions (per line) that get pinyin under "New words".
  const newTokens = useMemo(
    () =>
      passage.lines.map(
        (l) =>
          new Set(
            l.tokens.flatMap((t, i) => {
              const w = wordsByText.get(t);
              const p = w && state.learned.get(w.id);
              return w && (!p || openedAt - p.learnedAt < NEW_DAYS * DAY_MS) ? [i] : [];
            }),
          ),
      ),
    [passage, wordsByText, state, openedAt],
  );

  const stop = () => {
    run.current++;
    tts.cancel();
    setPlaying(null);
  };
  useEffect(() => stop, []);

  const readFrom = async (start: number) => {
    const id = ++run.current;
    for (let i = start; i < passage.lines.length; i++) {
      setPlaying(i);
      const r = await tts.speak(spokenLine(passage.lines[i]!.hanzi));
      if (run.current !== id || r === 'cancelled') return;
      await new Promise((res) => setTimeout(res, 300));
      if (run.current !== id) return;
    }
    setPlaying(null);
  };
  useHotkey(' ', () => (playing !== null ? stop() : void readFrom(0)));

  const selectedWord =
    selected && wordsByText.get(passage.lines[selected.line]!.tokens[selected.token]!);

  return (
    <div className={`${studyStyles.stack} anim-fade-in`}>
      <p className={studyStyles.eyebrow} style={{ margin: 0 }}>
        <Link to="/reading" style={{ color: 'inherit' }}>
          Reading
        </Link>
      </p>
      <h1 style={{ fontSize: 'var(--text-2xl)', margin: 0 }}>{passage.title}</h1>
      {!status.unlocked && (
        <Card>
          <p style={{ margin: 0 }}>
            You’ve learned {status.learned} of {status.total} words in this passage. Tap any word
            you don’t know yet.
          </p>
        </Card>
      )}

      <Card className={studyStyles.stack}>
        <div className={studyStyles.row}>
          <Button
            onClick={() => (playing !== null ? stop() : void readFrom(0))}
            aria-pressed={playing !== null}
          >
            <IconSpeaker /> {playing !== null ? 'Stop' : 'Read it to me'}{' '}
            <span className={studyStyles.key}>Space</span>
          </Button>
          <span className={studyStyles.row} style={{ gap: 'var(--space-2)' }}>
            <span className={studyStyles.dim} id="pinyin-mode">
              Pinyin
            </span>
            <span className={styles.segmented} role="group" aria-labelledby="pinyin-mode">
              {(Object.keys(PINYIN_LABELS) as PinyinMode[]).map((m) => (
                <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)}>
                  {PINYIN_LABELS[m]}
                </button>
              ))}
            </span>
          </span>
          <Button
            size="sm"
            variant="secondary"
            aria-pressed={english}
            onClick={() => setEnglish((v) => !v)}
          >
            English {english ? 'on' : 'off'}
          </Button>
        </div>
        <p className={studyStyles.note} style={{ margin: 0 }}>
          Tap a word for its pinyin and meaning. “New words” shows pinyin only for words you learned
          in the last {NEW_DAYS} days.
        </p>

        <div>
          {passage.lines.map((l, li) => (
            <div
              key={li}
              className={`${styles.passageLine} ${playing === li ? styles.lineActive : ''}`}
            >
              <div className={styles.lineTools}>
                <Button
                  variant="ghost"
                  size="sm"
                  iconOnly
                  aria-label={`Read sentence ${li + 1} aloud`}
                  onClick={() => {
                    stop();
                    void tts.speak(spokenLine(l.hanzi));
                  }}
                >
                  <IconSpeaker />
                </Button>
                <UnreviewedMark line={l} />
                <LineCredit line={l} />
              </div>
              <LineView
                line={l}
                align="start"
                size="28px"
                pinyin={mode === 'new' ? newTokens[li]! : mode}
                selected={selected?.line === li ? selected.token : null}
                onTap={(token) =>
                  setSelected((s) =>
                    s?.line === li && s.token === token ? null : { line: li, token },
                  )
                }
              />
              {english && <p className={styles.lineEnglish}>{l.english}</p>}
            </div>
          ))}
        </div>

        <div aria-live="polite">
          {selectedWord && (
            <WordPanel word={selectedWord} learned={state.learned.has(selectedWord.id)} />
          )}
        </div>
      </Card>

      <Questions
        key={passage.id}
        passage={passage}
        firstTime={status.best === null}
        openedAt={openedAt}
      />
    </div>
  );
}

function WordPanel({ word, learned }: { word: Word; learned: boolean }) {
  useEffect(() => {
    void tts.speak(word.simplified);
  }, [word]);
  return (
    <div className={styles.wordPanel}>
      <span lang="zh-Hans" style={{ fontFamily: 'var(--font-han)', fontSize: '32px' }}>
        {word.simplified}
      </span>
      <Pinyin text={word.pinyin} />
      <span>{word.glosses.join('; ')}</span>
      <SpeakButton text={word.simplified} size="sm" />
      {!learned && <span className={studyStyles.badge}>Not learned yet</span>}
    </div>
  );
}

function Questions({
  passage,
  firstTime,
  openedAt,
}: {
  passage: Passage;
  firstTime: boolean;
  openedAt: number;
}) {
  const record = useProgress((s) => s.record);
  // Options shuffled once per visit; the first in the data is the right one.
  const [order] = useState(() =>
    passage.questions.map((q) => shuffled(q.options.map((text, i) => ({ text, right: i === 0 })))),
  );
  const [answers, setAnswers] = useState<(number | null)[]>(() =>
    passage.questions.map(() => null),
  );
  const [result, setResult] = useState<{ score: number; xp: number } | null>(null);
  const saving = useRef(false);
  const all = answers.every((a) => a !== null);
  const correct = answers.filter((a, qi) => a !== null && order[qi]![a]!.right).length;

  const choose = (qi: number, oi: number) => {
    if (answers[qi] !== null) return;
    sfx.play(order[qi]![oi]!.right ? 'correct' : 'wrong');
    setAnswers((a) => a.map((x, i) => (i === qi ? oi : x)));
  };

  const finish = async () => {
    if (saving.current) return;
    saving.current = true;
    const score = correct / passage.questions.length;
    const e = await record({
      type: 'activity',
      kind: 'reading',
      ref: passage.id,
      score,
      ms: runMs(openedAt),
    });
    setResult({ score, xp: eventXp(e) });
    sfx.play('complete');
    if (firstTime) void celebrate();
  };

  return (
    <Card className={studyStyles.stack}>
      <h2 style={{ fontSize: 'var(--text-lg)', margin: 0 }}>Did you get it?</h2>
      {passage.questions.map((q, qi) => (
        <fieldset key={qi} style={{ border: 'none', margin: 0, padding: 0 }}>
          <legend style={{ marginBottom: 'var(--space-2)' }}>{q.q}</legend>
          <div className={studyStyles.options}>
            {order[qi]!.map((o, oi) => {
              const chosen = answers[qi];
              const cls =
                chosen === null
                  ? ''
                  : o.right
                    ? studyStyles.optionCorrect
                    : chosen === oi
                      ? studyStyles.optionWrong
                      : '';
              return (
                <button
                  key={oi}
                  type="button"
                  className={`${studyStyles.option} ${cls}`}
                  disabled={chosen !== null}
                  aria-pressed={chosen === oi}
                  onClick={() => choose(qi, oi)}
                >
                  {o.text}
                </button>
              );
            })}
          </div>
        </fieldset>
      ))}
      {result ? (
        <div className={studyStyles.center}>
          <p className={studyStyles.eyebrow}>Passage complete</p>
          <p className={studyStyles.big}>+{result.xp} XP</p>
          <p className={studyStyles.dim}>
            {correct} of {passage.questions.length} right.
          </p>
          <ButtonLink to="/reading" variant="secondary">
            All passages
          </ButtonLink>
        </div>
      ) : (
        <div className={studyStyles.row} style={{ justifyContent: 'flex-end' }}>
          <Button disabled={!all} onClick={() => void finish()}>
            Finish
          </Button>
        </div>
      )}
    </Card>
  );
}
