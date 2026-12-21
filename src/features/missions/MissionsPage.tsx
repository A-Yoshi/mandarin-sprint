import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  recognitionSupported,
  recognizeOnce,
  RECOGNIZE_ERROR_TEXT,
  type RecognizeSession,
} from '../../audio/recognize';
import { sfx } from '../../audio/sfx';
import { tts } from '../../audio/tts';
import { useHotkey } from '../../app/useHotkey';
import type { DialogueLine, Mission, Word } from '../../data/schema';
import { hanziToSyllables, type PinyinDict } from '../../lib/hanziPinyin';
import { eventXp } from '../../srs/progress';
import { useProgress } from '../../state/progress';
import { useSettings } from '../../state/settings';
import { Button } from '../../ui/Button';
import { ButtonLink } from '../../ui/ButtonLink';
import { Card } from '../../ui/Card';
import { celebrate } from '../../ui/celebrate';
import { IconLock, IconSpeaker } from '../../ui/icons';
import { Pinyin } from '../../ui/Pinyin';
import { SpeakButton } from '../../ui/SpeakButton';
import { compareSyllables } from '../speaking/compare';
import studyStyles from '../study/study.module.css';
import {
  contentStatus,
  hasSlot,
  lineSyllables,
  runMs,
  spokenLine,
  type ContentStatus,
} from './content';
import { LineCredit, LineView, UnreviewedMark } from './LineView';
import styles from './missions.module.css';
import { useCourse } from './useCourse';

const pct = (x: number) => `${Math.round(x * 100)}%`;

function Loading({ error }: { error?: string }) {
  return error ? (
    <Card role="alert">Couldn’t load missions. {error}</Card>
  ) : (
    <p aria-live="polite" className={studyStyles.dim}>
      Loading…
    </p>
  );
}

// ---------------------------------------------------------------- list

export function MissionsPage() {
  const course = useCourse('missions');
  return (
    <div className={`${studyStyles.stack} anim-fade-in`}>
      <h1 style={{ fontSize: 'var(--text-2xl)', margin: 0 }}>Missions</h1>
      <p className={studyStyles.dim} style={{ margin: 0 }}>
        Short real-life conversations. Each one opens once you’ve learned its words.
      </p>
      {course.status !== 'ready' ? (
        <Loading error={course.status === 'error' ? course.error : undefined} />
      ) : (
        <ul className={styles.list}>
          {course.items.map((m) => (
            <li key={m.id}>
              <ContentTile
                to={`/missions/${m.id}`}
                title={m.title}
                sub={`With ${m.partner} · ${m.dialogue.length} lines`}
                status={contentStatus(m, course.state, 'mission')}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** A mission or passage in a list: locked until its words are learned. */
export function ContentTile({
  to,
  title,
  sub,
  status,
}: {
  to: string;
  title: string;
  sub: string;
  status: ContentStatus;
}) {
  const body = (
    <Card className={status.unlocked ? undefined : styles.locked}>
      <div className={styles.itemHead}>
        <h2>
          {!status.unlocked && (
            <span aria-hidden="true">
              <IconLock />{' '}
            </span>
          )}
          {title}
        </h2>
        {status.best !== null && (
          <span className={studyStyles.badge}>Done ✓ {pct(status.best)}</span>
        )}
      </div>
      <p className={studyStyles.dim} style={{ margin: '4px 0' }}>
        {sub}
      </p>
      {status.unlocked ? (
        <p className={studyStyles.note} style={{ margin: 0 }}>
          {status.best === null ? 'Ready' : 'Play again any time'}
        </p>
      ) : (
        <>
          <div
            className={studyStyles.track}
            role="progressbar"
            aria-label={`${title}: words learned`}
            aria-valuemin={0}
            aria-valuemax={status.total}
            aria-valuenow={status.learned}
          >
            <div
              className={studyStyles.fill}
              style={{ width: pct(status.learned / status.total) }}
            />
          </div>
          <p className={studyStyles.note} style={{ margin: '4px 0 0' }}>
            {status.learned} of {status.total} words learned. Opens when you’ve learned them all.
          </p>
        </>
      )}
    </Card>
  );
  return status.unlocked ? (
    <Link to={to} className={styles.itemLink}>
      {body}
    </Link>
  ) : (
    <div aria-label={`${title} (locked)`}>{body}</div>
  );
}

// ---------------------------------------------------------------- one mission

const STEPS = ['Key phrases', 'Listen', 'Role-play', 'Final run'] as const;

export function MissionPage() {
  const { id } = useParams();
  const course = useCourse('missions');
  if (course.status !== 'ready')
    return <Loading error={course.status === 'error' ? course.error : undefined} />;
  const mission = course.items.find((m) => m.id === id);
  if (!mission)
    return (
      <Card>
        <p>That mission doesn’t exist.</p>
        <ButtonLink to="/missions">All missions</ButtonLink>
      </Card>
    );
  const status = contentStatus(mission, course.state, 'mission');
  return (
    <MissionRunner
      key={mission.id}
      mission={mission}
      status={status}
      wordsById={course.wordsById}
      dict={course.dict}
    />
  );
}

function MissionRunner({
  mission,
  status,
  wordsById,
  dict,
}: {
  mission: Mission;
  status: ContentStatus;
  wordsById: ReadonlyMap<string, Word>;
  dict: PinyinDict;
}) {
  const record = useProgress((s) => s.record);
  const [step, setStep] = useState(0);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [result, setResult] = useState<{ score: number; xp: number } | null>(null);
  const wasDone = useRef(status.best !== null);
  const words = mission.wordIds.map((w) => wordsById.get(w)).filter((w): w is Word => !!w);

  useEffect(() => () => tts.cancel(), []);

  const finish = async (score: number) => {
    const e = await record({
      type: 'activity',
      kind: 'mission',
      ref: mission.id,
      score,
      ms: runMs(startedAt),
    });
    setResult({ score, xp: eventXp(e) });
    sfx.play('complete');
    if (!wasDone.current) void celebrate();
  };

  return (
    <div className={`${studyStyles.stack} anim-fade-in`}>
      <p className={studyStyles.eyebrow} style={{ margin: 0 }}>
        <Link to="/missions" style={{ color: 'inherit' }}>
          Missions
        </Link>{' '}
        · with {mission.partner}
      </p>
      <h1 style={{ fontSize: 'var(--text-2xl)', margin: 0 }}>{mission.title}</h1>
      {!status.unlocked && (
        <Card>
          <p style={{ margin: 0 }}>
            You’ve learned {status.learned} of {status.total} words for this mission. You can look
            around, but it’s easier once you’ve learned them all.
          </p>
        </Card>
      )}
      <ol
        className={`${styles.segmented} ${styles.stepper}`}
        aria-label="Steps"
        style={{ listStyle: 'none', padding: 0, margin: 0 }}
      >
        {STEPS.map((s, i) => (
          <li key={s}>
            <button
              type="button"
              aria-pressed={step === i && !result}
              aria-current={step === i && !result ? 'step' : undefined}
              onClick={() => {
                tts.cancel();
                setResult(null);
                setStep(i);
              }}
            >
              {i + 1}. {s}
            </button>
          </li>
        ))}
      </ol>

      {result ? (
        <Card raised className={studyStyles.center}>
          <p className={studyStyles.eyebrow}>Mission complete</p>
          <p className={studyStyles.big}>+{result.xp} XP</p>
          <p className={studyStyles.dim}>You got {pct(result.score)} of your lines.</p>
          <div className={studyStyles.row} style={{ justifyContent: 'center' }}>
            <Button
              onClick={() => {
                setResult(null);
                setStartedAt(Date.now());
                setStep(3);
              }}
            >
              Run it again
            </Button>
            <ButtonLink to="/missions" variant="secondary">
              All missions
            </ButtonLink>
          </div>
        </Card>
      ) : step === 0 ? (
        <KeyPhrases words={words} onNext={() => setStep(1)} />
      ) : step === 1 ? (
        <ListenStep mission={mission} onNext={() => setStep(2)} />
      ) : (
        <RolePlay
          key={step}
          mission={mission}
          dict={dict}
          final={step === 3}
          onDone={(score) => (step === 3 ? void finish(score) : setStep(3))}
        />
      )}
    </div>
  );
}

function KeyPhrases({ words, onNext }: { words: Word[]; onNext: () => void }) {
  return (
    <Card className={studyStyles.stack}>
      <p style={{ margin: 0 }}>The words you’ll need. Tap to hear each one.</p>
      <ul className={styles.list} style={{ gap: 'var(--space-2)' }}>
        {words.map((w) => (
          <li key={w.id} className={styles.wordPanel} style={{ paddingTop: 'var(--space-2)' }}>
            <SpeakButton text={w.simplified} withSlow={false} size="sm" />
            <span lang="zh-Hans" style={{ fontFamily: 'var(--font-han)', fontSize: '24px' }}>
              {w.simplified}
            </span>
            <Pinyin text={w.pinyin} />
            <span className={studyStyles.dim}>{w.glosses[0]}</span>
          </li>
        ))}
      </ul>
      <div className={studyStyles.row} style={{ justifyContent: 'flex-end' }}>
        <Button onClick={onNext}>Next: hear the conversation</Button>
      </div>
    </Card>
  );
}

const speakLine = (l: Pick<DialogueLine, 'hanzi' | 'who'>, rate?: number) =>
  tts.speak(spokenLine(l.hanzi), { partner: l.who === 'A', ...(rate ? { rate } : {}) });

function Bubble({
  line,
  partner,
  active,
  showPinyin,
  showEnglish,
}: {
  line: DialogueLine;
  partner: string;
  active?: boolean;
  showPinyin: boolean;
  showEnglish: boolean;
}) {
  return (
    <li
      className={`${styles.bubble} ${line.who === 'A' ? styles.bubbleA : styles.bubbleB} ${active ? styles.bubbleActive : ''}`}
    >
      <span className={styles.who}>
        {line.who === 'A' ? partner : 'You'}
        <Button
          variant="ghost"
          size="sm"
          iconOnly
          aria-label={`Play: ${line.english}`}
          onClick={() => void speakLine(line)}
        >
          <IconSpeaker />
        </Button>
        <UnreviewedMark line={line} />
      </span>
      <LineView line={line} pinyin={showPinyin ? 'all' : 'none'} size="26px" align="start" />
      {showEnglish && <p className={styles.lineEnglish}>{line.english}</p>}
      <LineCredit line={line} />
    </li>
  );
}

function ListenStep({ mission, onNext }: { mission: Mission; onNext: () => void }) {
  const [playing, setPlaying] = useState<number | null>(null);
  const [showPinyin, setShowPinyin] = useState(true);
  const [showEnglish, setShowEnglish] = useState(true);
  const run = useRef(0);

  const playAll = async () => {
    if (playing !== null) {
      run.current++;
      tts.cancel();
      setPlaying(null);
      return;
    }
    const id = ++run.current;
    for (let i = 0; i < mission.dialogue.length; i++) {
      setPlaying(i);
      const r = await speakLine(mission.dialogue[i]!);
      if (run.current !== id || r === 'cancelled') return;
      await new Promise((res) => setTimeout(res, 350));
      if (run.current !== id) return;
    }
    setPlaying(null);
  };
  useEffect(
    () => () => {
      run.current++;
    },
    [],
  );
  useHotkey(' ', () => void playAll());

  return (
    <Card className={studyStyles.stack}>
      <div className={studyStyles.row}>
        <Button onClick={() => void playAll()} aria-pressed={playing !== null}>
          {playing !== null ? 'Stop' : 'Play the conversation'}{' '}
          <span className={studyStyles.key}>Space</span>
        </Button>
        <Button
          size="sm"
          variant="secondary"
          aria-pressed={showPinyin}
          onClick={() => setShowPinyin((v) => !v)}
        >
          Pinyin {showPinyin ? 'on' : 'off'}
        </Button>
        <Button
          size="sm"
          variant="secondary"
          aria-pressed={showEnglish}
          onClick={() => setShowEnglish((v) => !v)}
        >
          English {showEnglish ? 'on' : 'off'}
        </Button>
      </div>
      <ol className={styles.chat}>
        {mission.dialogue.map((l, i) => (
          <Bubble
            key={i}
            line={l}
            partner={mission.partner}
            active={playing === i}
            showPinyin={showPinyin}
            showEnglish={showEnglish}
          />
        ))}
      </ol>
      <p className={studyStyles.note} style={{ margin: 0 }}>
        ＿＿ is where you say your own name. Lines marked “Unreviewed” were written for this course
        and haven’t been checked by a native speaker yet.
      </p>
      <div className={studyStyles.row} style={{ justifyContent: 'flex-end' }}>
        <Button onClick={onNext}>Next: your turn</Button>
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------- role-play

type Check =
  | { kind: 'listening' }
  | { kind: 'heard'; text: string; score: number }
  | { kind: 'error'; message: string };

/**
 * The app says the partner's lines; you say yours. In the final run the
 * partner's text is hidden and your prompts are English only.
 */
function RolePlay({
  mission,
  dict,
  final,
  onDone,
}: {
  mission: Mission;
  dict: PinyinDict;
  final: boolean;
  onDone: (score: number) => void;
}) {
  const [index, setIndex] = useState(0);
  const scores = useRef<number[]>([]);
  const line = mission.dialogue[index];
  const history = mission.dialogue.slice(0, index);

  const next = (score?: number) => {
    if (score !== undefined) scores.current.push(score);
    if (index + 1 >= mission.dialogue.length) {
      const s = scores.current;
      onDone(s.length ? s.reduce((a, b) => a + b, 0) / s.length : 1);
    } else setIndex(index + 1);
  };

  if (!line) return null;
  return (
    <Card className={studyStyles.stack}>
      <p className={studyStyles.eyebrow} style={{ margin: 0 }}>
        {final ? 'Final run: by ear, no text' : 'Role-play'} · line {index + 1} of{' '}
        {mission.dialogue.length}
      </p>
      {history.length > 0 && (
        <ol className={styles.chat} aria-label="So far">
          {history.slice(-3).map((l, i) => (
            <Bubble
              key={history.length - 3 + i}
              line={l}
              partner={mission.partner}
              showPinyin={!final}
              showEnglish={false}
            />
          ))}
        </ol>
      )}
      {line.who === 'A' ? (
        <PartnerTurn
          key={index}
          line={line}
          partner={mission.partner}
          final={final}
          onNext={() => next()}
        />
      ) : (
        <YourTurn key={index} line={line} dict={dict} final={final} onDone={next} />
      )}
    </Card>
  );
}

function PartnerTurn({
  line,
  partner,
  final,
  onNext,
}: {
  line: DialogueLine;
  partner: string;
  final: boolean;
  onNext: () => void;
}) {
  const [showText, setShowText] = useState(!final);
  const [spoken, setSpoken] = useState(false);
  useEffect(() => {
    let live = true;
    void speakLine(line).then(() => live && setSpoken(true));
    return () => {
      live = false;
    };
  }, [line]);
  useHotkey('Enter', onNext);
  useHotkey(' ', () => void speakLine(line));

  return (
    <div className={studyStyles.stack}>
      <p className={studyStyles.dim} style={{ margin: 0 }}>
        {partner[0]!.toUpperCase() + partner.slice(1)} says{spoken ? ':' : '…'}
      </p>
      {showText ? (
        <div className={studyStyles.center}>
          <LineView line={line} pinyin={final ? 'none' : 'all'} size="30px" />
          <p className={studyStyles.english}>{line.english}</p>
          <UnreviewedMark line={line} />
        </div>
      ) : (
        <p className={studyStyles.center} style={{ margin: 0 }}>
          <Button variant="ghost" size="sm" onClick={() => setShowText(true)}>
            Show what they said
          </Button>
        </p>
      )}
      <div className={studyStyles.row} style={{ justifyContent: 'center' }}>
        <Button variant="secondary" onClick={() => void speakLine(line)}>
          <IconSpeaker /> Again <span className={studyStyles.key}>Space</span>
        </Button>
        <Button onClick={onNext}>
          Reply <span className={studyStyles.key}>Enter</span>
        </Button>
      </div>
    </div>
  );
}

function YourTurn({
  line,
  dict,
  final,
  onDone,
}: {
  line: DialogueLine;
  dict: PinyinDict;
  final: boolean;
  onDone: (score: number) => void;
}) {
  const canRecognize =
    useSettings((s) => s.useRecognition) && recognitionSupported() && !hasSlot(line);
  const [hint, setHint] = useState<0 | 1 | 2>(0);
  const [revealed, setRevealed] = useState(false);
  const [check, setCheck] = useState<Check | null>(null);
  const session = useRef<RecognizeSession | null>(null);
  const target = useMemo(() => lineSyllables(line), [line]);

  useEffect(() => () => session.current?.abort(), []);

  const reveal = () => {
    setRevealed(true);
    void speakLine(line);
  };

  const listen = async () => {
    if (check?.kind === 'listening') {
      session.current?.stop();
      return;
    }
    tts.cancel();
    setCheck({ kind: 'listening' });
    const s = recognizeOnce({ maxMs: 4000 + 400 * target.length });
    session.current = s;
    const r = await s.result;
    if (session.current !== s) return;
    if (!r.ok) {
      setCheck({ kind: 'error', message: RECOGNIZE_ERROR_TEXT[r.error] });
      return;
    }
    const best = r.alternatives
      .map((text) => ({ text, ...compareSyllables(target, hanziToSyllables(text, dict)) }))
      .sort((a, b) => b.score - a.score)[0]!;
    setCheck({ kind: 'heard', text: best.text, score: best.score });
    sfx.play(best.score >= 0.8 ? 'correct' : 'tap');
    setRevealed(true);
  };

  const grade = (ok: boolean) => {
    sfx.play(ok ? 'correct' : 'tap');
    // Hints cost a little; a recogniser score caps the self-grade.
    const base = ok ? 1 - 0.15 * hint : 0;
    onDone(check?.kind === 'heard' ? Math.min(Math.max(base, check.score), ok ? 1 : 0.5) : base);
  };

  useHotkey('r', () => void listen(), { enabled: canRecognize });
  useHotkey('Enter', reveal, { enabled: !revealed });
  useHotkey('h', () => setHint((h) => (h < 2 ? ((h + 1) as 1 | 2) : h)), { enabled: !revealed });
  useHotkey('1', () => grade(true), { enabled: revealed });
  useHotkey('2', () => grade(false), { enabled: revealed });

  return (
    <div className={studyStyles.stack}>
      <div className={studyStyles.center}>
        <p className={studyStyles.dim} style={{ margin: 0 }}>
          Your turn. Say:
        </p>
        <p className={studyStyles.prompt} style={{ margin: 0 }}>
          {line.english}
        </p>
        {hasSlot(line) && (
          <p className={studyStyles.note} style={{ margin: 0 }}>
            Use your own name.
          </p>
        )}
        {!revealed && hint > 0 && (
          <LineView line={line} pinyin="all" hanzi={hint >= 2} size="30px" />
        )}
      </div>

      {!revealed && (
        <div className={studyStyles.row} style={{ justifyContent: 'center' }}>
          {hint < 2 && (
            <Button variant="ghost" size="sm" onClick={() => setHint((h) => (h + 1) as 1 | 2)}>
              {hint === 0 ? 'Hint: pinyin' : 'Hint: characters'}{' '}
              <span className={studyStyles.key}>H</span>
            </Button>
          )}
          {!final && (
            <Button variant="ghost" size="sm" onClick={() => void speakLine(line)}>
              <IconSpeaker /> Hint: hear it
            </Button>
          )}
        </div>
      )}

      {canRecognize && (
        <div className={studyStyles.center}>
          <Button
            onClick={() => void listen()}
            aria-pressed={check?.kind === 'listening'}
            variant={check?.kind === 'heard' ? 'secondary' : 'primary'}
          >
            <span aria-hidden="true">🎙</span>{' '}
            {check?.kind === 'listening' ? 'Done' : check ? 'Say it again' : 'Say it'}{' '}
            <span className={studyStyles.key}>R</span>
          </Button>
          <div aria-live="polite" className={studyStyles.center}>
            {check?.kind === 'listening' && <p style={{ margin: 0 }}>Listening… say it now.</p>}
            {check?.kind === 'error' && (
              <p role="alert" style={{ margin: 0 }}>
                {check.message}
              </p>
            )}
            {check?.kind === 'heard' && (
              <p style={{ margin: 0 }}>
                Heard: <span lang="zh-Hans">{check.text}</span> ({pct(check.score)} of the sounds)
              </p>
            )}
          </div>
        </div>
      )}

      {!revealed && (
        <div className={studyStyles.row} style={{ justifyContent: 'center' }}>
          <Button variant={canRecognize ? 'ghost' : 'primary'} onClick={reveal}>
            {canRecognize ? 'Show the answer' : 'I said it: show the answer'}{' '}
            <span className={studyStyles.key}>Enter</span>
          </Button>
        </div>
      )}

      {revealed && (
        <div className={studyStyles.center}>
          <LineView line={line} pinyin="all" size="30px" />
          <UnreviewedMark line={line} />
          <Button variant="secondary" size="sm" onClick={() => void speakLine(line)}>
            <IconSpeaker /> Listen
          </Button>
          <div className={studyStyles.row} role="group" aria-label="How did it go?">
            <Button variant="reward" onClick={() => grade(true)}>
              ✓ I said it <span className={studyStyles.key}>1</span>
            </Button>
            <Button variant="ghost" onClick={() => grade(false)}>
              Not yet <span className={studyStyles.key}>2</span>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
