import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useHotkey } from '../../app/useHotkey';
import { sfx } from '../../audio/sfx';
import { tts } from '../../audio/tts';
import type { DialogueLine, Mission } from '../../data/schema';
import { eventXp } from '../../srs/progress';
import { useProgress } from '../../state/progress';
import { useSettings } from '../../state/settings';
import { AnswerFeedback } from '../../ui/AnswerFeedback';
import { Button } from '../../ui/Button';
import { ButtonLink } from '../../ui/ButtonLink';
import { Card } from '../../ui/Card';
import { IconSpeaker } from '../../ui/icons';
import { contentStatus, runMs, spokenLine, type ContentStatus } from '../missions/content';
import { LineCredit, LineView, UnreviewedMark } from '../missions/LineView';
import { ContentTile } from '../missions/MissionsPage';
import missionStyles from '../missions/missions.module.css';
import { useCourse } from '../missions/useCourse';
import studyStyles from '../study/study.module.css';
import { conversationQuiz, type QuizQuestion } from './quiz';

const speak = (l: Pick<DialogueLine, 'hanzi' | 'who'>, rate?: number) =>
  tts.speak(spokenLine(l.hanzi), { partner: l.who === 'A', ...(rate ? { rate } : {}) });

const who = (l: DialogueLine, m: Mission) => (l.who === 'A' ? m.partner : 'you');

// ---------------------------------------------------------------- list

export function ConversationsPage() {
  const course = useCourse('missions');
  return (
    <div className={`${studyStyles.stack} anim-fade-in`}>
      <p className={studyStyles.eyebrow}>
        <Link to="/practice">Practice</Link>
      </p>
      <h1 style={{ fontSize: 'var(--text-2xl)', margin: 0 }}>Conversations</h1>
      <p className={studyStyles.dim} style={{ margin: 0 }}>
        Listen to whole conversations with the text hidden, check what you caught, then read along.
        They’re the mission dialogues, and each opens once you’ve learned its words.
      </p>
      {course.status === 'error' ? (
        <Card role="alert">Couldn’t load conversations. {course.error}</Card>
      ) : course.status !== 'ready' ? (
        <p aria-live="polite" className={studyStyles.dim}>
          Loading…
        </p>
      ) : (
        <ul className={missionStyles.list}>
          {course.items.map((m) => (
            <li key={m.id}>
              <ContentTile
                to={`/practice/conversations/${m.id}`}
                title={m.title}
                sub={`With ${m.partner} · ${m.dialogue.length} lines`}
                status={contentStatus(m, course.state, 'conversation')}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- one conversation

export function ConversationPage() {
  const { id } = useParams();
  const course = useCourse('missions');
  if (course.status === 'error') return <Card role="alert">{course.error}</Card>;
  if (course.status !== 'ready')
    return (
      <p aria-live="polite" className={studyStyles.dim}>
        Loading…
      </p>
    );
  const mission = course.items.find((m) => m.id === id);
  if (!mission)
    return (
      <Card>
        <p>That conversation doesn’t exist.</p>
        <ButtonLink to="/practice/conversations">All conversations</ButtonLink>
      </Card>
    );
  return (
    <Runner
      key={mission.id}
      mission={mission}
      status={contentStatus(mission, course.state, 'conversation')}
    />
  );
}

type Stage = 'listen' | 'quiz' | 'read';

function Runner({ mission, status }: { mission: Mission; status: ContentStatus }) {
  const record = useProgress((s) => s.record);
  const [stage, setStage] = useState<Stage>('listen');
  const [startedAt] = useState(() => Date.now());
  const [quiz] = useState(() => conversationQuiz(mission.dialogue, Math.random));
  const [result, setResult] = useState<{ correct: number; xp: number } | null>(null);

  useEffect(() => () => tts.cancel(), []);

  const finish = async (correct: number) => {
    const score = quiz.length ? correct / quiz.length : 1;
    const e = await record({
      type: 'activity',
      kind: 'conversation',
      ref: mission.id,
      score,
      ms: runMs(startedAt),
    });
    setResult({ correct, xp: eventXp(e) });
    sfx.play('complete');
    setStage('read');
  };

  return (
    <div className={`${studyStyles.stack} anim-fade-in`}>
      <p className={studyStyles.eyebrow} style={{ margin: 0 }}>
        <Link to="/practice/conversations" style={{ color: 'inherit' }}>
          Conversations
        </Link>{' '}
        · with {mission.partner}
      </p>
      <h1 style={{ fontSize: 'var(--text-2xl)', margin: 0 }}>{mission.title}</h1>
      {!status.unlocked && (
        <Card>
          <p style={{ margin: 0 }}>
            You’ve learned {status.learned} of {status.total} words for this conversation. It’s
            easier once you’ve learned them all.
          </p>
        </Card>
      )}
      {stage === 'listen' && (
        <Listen
          mission={mission}
          onNext={() => (quiz.length ? setStage('quiz') : void finish(0))}
        />
      )}
      {stage === 'quiz' && (
        <Quiz mission={mission} quiz={quiz} onDone={(correct) => void finish(correct)} />
      )}
      {stage === 'read' && (
        <Read
          mission={mission}
          result={result}
          total={quiz.length}
          onAgain={() => setStage('listen')}
        />
      )}
    </div>
  );
}

/** Plays the dialogue line by line; returns the line playing (or null) and a toggle. */
function usePlayAll(mission: Mission, rate: number | undefined) {
  const [playing, setPlaying] = useState<number | null>(null);
  const run = useRef(0);
  useEffect(
    () => () => {
      run.current++;
    },
    [],
  );
  const toggle = async (onEnd?: () => void) => {
    if (playing !== null) {
      run.current++;
      tts.cancel();
      setPlaying(null);
      return;
    }
    const id = ++run.current;
    for (let i = 0; i < mission.dialogue.length; i++) {
      setPlaying(i);
      const r = await speak(mission.dialogue[i]!, rate);
      if (run.current !== id || r === 'cancelled') return;
      await new Promise((res) => setTimeout(res, 450));
      if (run.current !== id) return;
    }
    setPlaying(null);
    onEnd?.();
  };
  return { playing, toggle };
}

function Listen({ mission, onNext }: { mission: Mission; onNext: () => void }) {
  const slowRate = useSettings((s) => s.slowRate);
  const [slow, setSlow] = useState(false);
  const [heard, setHeard] = useState(false);
  const { playing, toggle } = usePlayAll(mission, slow ? slowRate : undefined);
  const play = () => {
    setHeard(true);
    void toggle();
  };
  useHotkey(' ', play);

  return (
    <Card className={studyStyles.stack}>
      <p style={{ margin: 0 }}>
        Listen first, with the text hidden. Play it as often as you like, or replay single lines.
      </p>
      <div className={studyStyles.row}>
        <Button onClick={play} aria-pressed={playing !== null}>
          {playing !== null ? 'Stop' : 'Play the conversation'}{' '}
          <span className={studyStyles.key}>Space</span>
        </Button>
        <Button
          size="sm"
          variant="secondary"
          aria-pressed={slow}
          onClick={() => setSlow((v) => !v)}
        >
          Slow {slow ? 'on' : 'off'}
        </Button>
      </div>
      <ol className={missionStyles.chat} aria-label="Conversation, text hidden">
        {mission.dialogue.map((l, i) => (
          <li
            key={i}
            className={`${missionStyles.bubble} ${l.who === 'A' ? missionStyles.bubbleA : missionStyles.bubbleB} ${playing === i ? missionStyles.bubbleActive : ''}`}
          >
            <span className={missionStyles.who}>
              {who(l, mission)}
              <Button
                variant="ghost"
                size="sm"
                iconOnly
                aria-label={`Play line ${i + 1} (${who(l, mission)})`}
                onClick={() => {
                  setHeard(true);
                  void speak(l, slow ? slowRate : undefined);
                }}
              >
                <IconSpeaker />
              </Button>
            </span>
            <span aria-hidden="true" className={studyStyles.dim}>
              · · ·
            </span>
          </li>
        ))}
      </ol>
      <p className={studyStyles.note} style={{ margin: 0 }}>
        On iPhone, keep the screen on: speech stops when it locks.
      </p>
      <div className={studyStyles.row} style={{ justifyContent: 'flex-end' }}>
        <Button
          variant={heard ? 'primary' : 'secondary'}
          onClick={() => {
            tts.cancel();
            onNext();
          }}
        >
          Next: what did you catch?
        </Button>
      </div>
    </Card>
  );
}

function Quiz({
  mission,
  quiz,
  onDone,
}: {
  mission: Mission;
  quiz: QuizQuestion[];
  onDone: (correct: number) => void;
}) {
  const slowRate = useSettings((s) => s.slowRate);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [correct, setCorrect] = useState(0);
  const q = quiz[index]!;
  const line = mission.dialogue[q.line]!;

  useEffect(() => {
    void speak(line);
  }, [line]);

  const choose = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    const ok = q.options[i]!.correct;
    sfx.play(ok ? 'correct' : 'wrong');
    if (ok) setCorrect((c) => c + 1);
  };
  const next = () => {
    if (picked === null) return;
    if (index + 1 >= quiz.length) onDone(correct);
    else {
      setIndex(index + 1);
      setPicked(null);
    }
  };
  useHotkey('1', () => choose(0), { enabled: picked === null });
  useHotkey('2', () => choose(1), { enabled: picked === null });
  useHotkey('3', () => choose(2), { enabled: picked === null });
  useHotkey('Enter', next, { enabled: picked !== null });
  useHotkey(' ', () => void speak(line));

  return (
    <Card raised className={studyStyles.stack}>
      <p className={studyStyles.eyebrow} style={{ margin: 0 }}>
        Question {index + 1} of {quiz.length}
      </p>
      <p className={studyStyles.prompt} style={{ margin: 0 }}>
        What does this line mean?
      </p>
      <div className={studyStyles.row}>
        <Button variant="secondary" onClick={() => void speak(line)}>
          <IconSpeaker /> Play the line <span className={studyStyles.key}>Space</span>
        </Button>
        <Button variant="ghost" onClick={() => void speak(line, slowRate)}>
          Slowly
        </Button>
      </div>
      <div className={studyStyles.options} role="group" aria-label="Meanings">
        {q.options.map((o, i) => {
          const state =
            picked === null
              ? ''
              : o.correct
                ? studyStyles.optionCorrect
                : picked === i
                  ? studyStyles.optionWrong
                  : '';
          return (
            <button
              key={o.text}
              type="button"
              className={`${studyStyles.option} ${state}`}
              disabled={picked !== null}
              onClick={() => choose(i)}
            >
              <span className={studyStyles.key} aria-hidden="true">
                {i + 1}
              </span>
              {o.text}
              {picked !== null && o.correct && <span aria-hidden="true"> ✓</span>}
            </button>
          );
        })}
      </div>
      {picked !== null && (
        <>
          <AnswerFeedback result={q.options[picked]!.correct ? 'correct' : 'wrong'} />
          <LineView line={line} pinyin="all" size="26px" />
          <div className={studyStyles.row} style={{ justifyContent: 'flex-end' }}>
            <Button onClick={next}>
              {index + 1 >= quiz.length ? 'See the whole conversation' : 'Next'}{' '}
              <span className={studyStyles.key}>Enter</span>
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}

function Read({
  mission,
  result,
  total,
  onAgain,
}: {
  mission: Mission;
  result: { correct: number; xp: number } | null;
  total: number;
  onAgain: () => void;
}) {
  const slowRate = useSettings((s) => s.slowRate);
  const [pinyin, setPinyin] = useState(false);
  const [chars, setChars] = useState(false);
  const [english, setEnglish] = useState(false);
  const { playing, toggle } = usePlayAll(mission, undefined);
  useHotkey(' ', () => void toggle());

  return (
    <>
      {result && (
        <Card raised className={studyStyles.center}>
          <p className={studyStyles.eyebrow}>Conversation done</p>
          <p className={studyStyles.big}>+{result.xp} XP</p>
          {total > 0 && (
            <p className={studyStyles.dim}>
              You caught {result.correct} of {total} lines.
            </p>
          )}
        </Card>
      )}
      <Card className={studyStyles.stack}>
        <p style={{ margin: 0 }}>
          Now read along. Reveal one layer at a time and play it again; tap a line to hear it alone.
        </p>
        <div className={studyStyles.row}>
          <Button onClick={() => void toggle()} aria-pressed={playing !== null}>
            {playing !== null ? 'Stop' : 'Play it again'}{' '}
            <span className={studyStyles.key}>Space</span>
          </Button>
          <Button
            size="sm"
            variant="secondary"
            aria-pressed={pinyin}
            onClick={() => setPinyin((v) => !v)}
          >
            Pinyin
          </Button>
          <Button
            size="sm"
            variant="secondary"
            aria-pressed={chars}
            onClick={() => setChars((v) => !v)}
          >
            Characters
          </Button>
          <Button
            size="sm"
            variant="secondary"
            aria-pressed={english}
            onClick={() => setEnglish((v) => !v)}
          >
            English
          </Button>
        </div>
        <ol className={missionStyles.chat}>
          {mission.dialogue.map((l, i) => (
            <li
              key={i}
              className={`${missionStyles.bubble} ${l.who === 'A' ? missionStyles.bubbleA : missionStyles.bubbleB} ${playing === i ? missionStyles.bubbleActive : ''}`}
            >
              <span className={missionStyles.who}>
                {who(l, mission)}
                <Button
                  variant="ghost"
                  size="sm"
                  iconOnly
                  aria-label={`Play line ${i + 1} slowly (${who(l, mission)})`}
                  onClick={() => void speak(l, slowRate)}
                >
                  <IconSpeaker />
                </Button>
                <UnreviewedMark line={l} />
              </span>
              {pinyin || chars ? (
                <LineView
                  line={l}
                  pinyin={pinyin ? 'all' : 'none'}
                  hanzi={chars}
                  size="24px"
                  align="start"
                />
              ) : (
                <span aria-hidden="true" className={studyStyles.dim}>
                  · · ·
                </span>
              )}
              {english && <p className={missionStyles.lineEnglish}>{l.english}</p>}
              {chars && <LineCredit line={l} />}
            </li>
          ))}
        </ol>
        <p className={studyStyles.note} style={{ margin: 0 }}>
          Lines marked “Unreviewed” were written for this course and haven’t been checked by a
          native speaker.
        </p>
        <div className={studyStyles.row} style={{ justifyContent: 'flex-end' }}>
          <Button variant="secondary" onClick={onAgain}>
            Listen again
          </Button>
          <ButtonLink to={`/missions/${mission.id}`} variant="secondary">
            Play your part
          </ButtonLink>
          <ButtonLink to="/practice/conversations">All conversations</ButtonLink>
        </div>
      </Card>
    </>
  );
}
