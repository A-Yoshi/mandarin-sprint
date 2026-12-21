import { useEffect, useId, useRef, useState } from 'react';
import { isTypingTarget, useHotkey } from '../../app/useHotkey';
import { sfx } from '../../audio/sfx';
import { tts } from '../../audio/tts';
import type { Sentence, Word } from '../../data/schema';
import {
  checkPinyin,
  gradeBuild,
  shortMeaning,
  synonymTyped,
  wordsIn,
  type Exercise,
  type Outcome,
  type Tile,
} from '../../srs/exercises';
import { useSettings } from '../../state/settings';
import { AnswerFeedback } from '../../ui/AnswerFeedback';
import { Button } from '../../ui/Button';
import { Hanzi } from '../../ui/Hanzi';
import { Kbd } from '../../ui/Kbd';
import { Pinyin } from '../../ui/Pinyin';
import { SpeakButton } from '../../ui/SpeakButton';
import { canPeek, pinyinShown } from '../study/pinyinMode';
import { SentenceCredit, SentenceView } from '../study/SentenceView';
import studyStyles from '../study/study.module.css';
import styles from './exercises.module.css';

export interface ExerciseResult {
  outcome: Outcome;
  /** Words the learner got wrong (all of the exercise's words unless it says otherwise). */
  missed: string[];
  ms: number;
  /** Peeked at the pinyin before answering. */
  hinted: boolean;
}

export interface ExerciseViewProps {
  exercise: Exercise;
  /** Known words, to accept a synonym typed from a meaning. */
  known: readonly Word[];
  /** Called once, when the answer is checked. */
  onAnswer: (r: ExerciseResult) => void;
  /** Called when the learner moves on. */
  onContinue: () => void;
  /** XP to show with a correct answer. */
  xp?: number;
}

const TITLES: Record<Exercise['type'], string> = {
  build: 'Build the sentence',
  'listen-build': 'Tap what you hear',
  'type-pinyin': 'Type the pinyin',
  match: 'Match the pairs',
  cloze: 'Fill the gap',
  'tone-pick': 'Which tones?',
};

/** One exercise: the task, then feedback with the right answer and a Continue button. */
export function ExerciseView({ exercise, known, onAnswer, onContinue, xp }: ExerciseViewProps) {
  const [result, setResult] = useState<{ outcome: Outcome; note?: string } | null>(null);
  const start = useRef(0);
  useEffect(() => {
    start.current = Date.now();
  }, []);
  const [hinted, setHinted] = useState(false);
  const hint = () => setHinted(true);

  const answer = (outcome: Outcome, opts: { missed?: string[]; note?: string } = {}) => {
    if (result) return;
    setResult({ outcome, ...(opts.note ? { note: opts.note } : {}) });
    sfx.play(outcome === 'correct' ? 'correct' : 'wrong');
    onAnswer({
      outcome,
      missed: opts.missed ?? (outcome === 'correct' ? [] : wordsIn(exercise)),
      ms: Date.now() - start.current,
      hinted,
    });
  };

  useHotkey('Enter', onContinue, { enabled: result !== null });

  // On a phone the answer can push Continue below the fold: bring it into view.
  const continueRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (result) continueRef.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
  }, [result]);

  const ex = exercise;
  return (
    <div className={styles.exercise}>
      <p className={studyStyles.eyebrow}>{TITLES[ex.type]}</p>
      {(ex.type === 'build' || ex.type === 'listen-build') && (
        <BuildExercise exercise={ex} done={result !== null} onAnswer={answer} onHint={hint} />
      )}
      {ex.type === 'type-pinyin' && (
        <TypePinyin exercise={ex} known={known} done={result !== null} onAnswer={answer} />
      )}
      {ex.type === 'match' && <MatchPairs exercise={ex} onAnswer={answer} />}
      {(ex.type === 'cloze' || ex.type === 'tone-pick') && (
        <ChoiceExercise exercise={ex} done={result !== null} onAnswer={answer} onHint={hint} />
      )}
      {result && (
        <div className={styles.result}>
          <AnswerFeedback
            key={result.outcome}
            result={result.outcome}
            {...(result.outcome === 'correct' && xp ? { xp } : {})}
            {...(result.note ? { detail: result.note } : {})}
          />
          {result.outcome === 'correct' && result.note && (
            <p className={styles.hint}>{result.note}</p>
          )}
          {result.outcome === 'correct' && hinted && (
            <p className={styles.hint}>With a pinyin hint, so it counts as Hard.</p>
          )}
          <Solution exercise={ex} />
          <div ref={continueRef} className={styles.continue} style={{ width: '100%' }}>
            <Button size="lg" block onClick={onContinue}>
              Continue <Kbd>Enter</Kbd>
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/** The right answer, shown after checking. */
function Solution({ exercise: ex }: { exercise: Exercise }) {
  const showPinyin = useSettings((s) => pinyinShown(s.pinyinMode, true));
  switch (ex.type) {
    case 'build':
    case 'listen-build':
    case 'cloze':
      return <FullSentence sentence={ex.sentence} showPinyin={showPinyin} />;
    case 'type-pinyin':
    case 'tone-pick':
      return (
        <div className={styles.result}>
          <Hanzi text={ex.word.simplified} tones={ex.word.tones} />
          <Pinyin text={ex.word.pinyin} />
          <p className={styles.hint}>{ex.word.glosses.join('; ')}</p>
          <SpeakButton text={ex.word.simplified} size="sm" />
        </div>
      );
    case 'match':
      return null;
  }
}

function FullSentence({ sentence, showPinyin }: { sentence: Sentence; showPinyin: boolean }) {
  return (
    <div className={styles.result}>
      <SentenceView sentence={sentence} showPinyin={showPinyin} />
      <p className={styles.english}>{sentence.english}</p>
      <SpeakButton text={sentence.hanzi} size="sm" />
      <SentenceCredit sentence={sentence} />
    </div>
  );
}

type Answer = (outcome: Outcome, opts?: { missed?: string[]; note?: string }) => void;

/** Number keys 1–9 (not while typing). */
function useDigitKeys(handler: (n: number) => void, enabled: boolean) {
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || isTypingTarget(e.target)) return;
      if (!/^[1-9]$/.test(e.key)) return;
      e.preventDefault();
      ref.current(Number(e.key));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [enabled]);
}

/** Plays `text` once when the exercise opens. */
function useAutoPlay(text: string | null) {
  useEffect(() => {
    if (text) void tts.speak(text);
  }, [text]);
}

/** A peek at the pinyin before answering: the answer then counts as Hard. */
function PinyinHint({ onClick }: { onClick: () => void }) {
  return (
    <div className={styles.listen}>
      <button type="button" className={studyStyles.peek} onClick={onClick}>
        Show pinyin
      </button>
    </div>
  );
}

function ListenButtons({ text }: { text: string }) {
  return (
    <div className={styles.listen}>
      <SpeakButton text={text} />
    </div>
  );
}

function BuildExercise({
  exercise: ex,
  done,
  onAnswer,
  onHint,
}: {
  exercise: Extract<Exercise, { type: 'build' | 'listen-build' }>;
  done: boolean;
  onAnswer: Answer;
  onHint: () => void;
}) {
  const mode = useSettings((s) => s.pinyinMode);
  const [peek, setPeek] = useState(false);
  const showPinyin = pinyinShown(mode, done) || (peek && !done && mode === 'answer');
  const [chosen, setChosen] = useState<string[]>([]);
  const toZh = ex.type === 'listen-build' || ex.to === 'zh';
  const byKey = new Map(ex.tiles.map((t) => [t.key, t]));
  const answerId = useId();
  useAutoPlay(ex.type === 'listen-build' ? ex.sentence.hanzi : null);

  const add = (t: Tile) => {
    if (done || chosen.includes(t.key)) return;
    sfx.play('tap');
    setChosen([...chosen, t.key]);
  };
  const remove = (key: string) => !done && setChosen(chosen.filter((k) => k !== key));
  const check = () => {
    if (done || !chosen.length) return;
    const built = chosen.map((k) => byKey.get(k)!.text);
    onAnswer(gradeBuild(ex.answer, built, toZh ? 'zh' : 'en'));
  };

  useHotkey('Enter', check, { enabled: !done && chosen.length > 0 });
  useHotkey('Backspace', () => !done && setChosen(chosen.slice(0, -1)), { enabled: !done });
  const bank = ex.tiles;
  useDigitKeys((n) => bank[n - 1] && add(bank[n - 1]!), !done);

  const tileLabel = (t: Tile) => (
    <>
      <span className={toZh ? styles.tileZh : undefined} lang={toZh ? 'zh-Hans' : 'en'}>
        {t.text}
      </span>
      {toZh && showPinyin && t.pinyin && (
        <span className={styles.tilePinyin} aria-hidden="true">
          {t.pinyin}
        </span>
      )}
    </>
  );

  return (
    <>
      {ex.type === 'listen-build' ? (
        <ListenButtons text={ex.sentence.hanzi} />
      ) : ex.to === 'zh' ? (
        <p className={styles.english}>{ex.sentence.english}</p>
      ) : (
        <div className={styles.result}>
          <SentenceView
            sentence={ex.sentence}
            showPinyin={pinyinShown(mode, done)}
            {...(canPeek(mode, done) ? { onPeek: onHint } : {})}
          />
          <SpeakButton text={ex.sentence.hanzi} size="sm" />
        </div>
      )}
      <ol className={styles.answerLine} id={answerId} aria-label="Your answer" aria-live="polite">
        {chosen.map((k) => {
          const t = byKey.get(k)!;
          return (
            <li key={k}>
              <button
                type="button"
                className={styles.tile}
                onClick={() => remove(k)}
                disabled={done}
                aria-label={`${t.text}, tap to remove`}
              >
                {tileLabel(t)}
              </button>
            </li>
          );
        })}
      </ol>
      <ul className={styles.bank} aria-label="Tiles">
        {bank.map((t, i) => {
          const used = chosen.includes(t.key);
          return (
            <li key={t.key}>
              <button
                type="button"
                className={`${styles.tile} ${used ? styles.tileUsed : ''}`}
                onClick={() => add(t)}
                disabled={done || used}
                aria-label={used ? `${t.text} (placed)` : `${t.text}${i < 9 ? ` (${i + 1})` : ''}`}
              >
                {tileLabel(t)}
              </button>
            </li>
          );
        })}
      </ul>
      {toZh && canPeek(mode, done) && !peek && (
        <PinyinHint
          onClick={() => {
            setPeek(true);
            onHint();
          }}
        />
      )}
      {!done && (
        <div className={styles.continue}>
          <Button size="lg" block onClick={check} disabled={!chosen.length}>
            Check <Kbd>Enter</Kbd>
          </Button>
        </div>
      )}
    </>
  );
}

function TypePinyin({
  exercise: ex,
  known,
  done,
  onAnswer,
}: {
  exercise: Extract<Exercise, { type: 'type-pinyin' }>;
  known: readonly Word[];
  done: boolean;
  onAnswer: Answer;
}) {
  const [value, setValue] = useState('');
  const inputId = useId();
  const hintId = useId();
  const w = ex.word;
  useAutoPlay(ex.cue === 'audio' ? w.simplified : null);

  const check = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (done || !value.trim()) return;
    const outcome = checkPinyin(value, w);
    if (outcome === 'correct') return onAnswer('correct');
    if (ex.cue === 'meaning') {
      const other = synonymTyped(value, w, known);
      if (other)
        return onAnswer('correct', {
          note: `That’s ${other.simplified} ${other.pinyin}, which also fits. This card’s word is ${w.simplified}.`,
        });
    }
    onAnswer(outcome, outcome === 'close' ? { note: 'right sounds, check the tones' } : {});
  };

  const syllables = w.pinyinNumbered.split(/\s+/).length;
  return (
    <form onSubmit={check} className={styles.exercise}>
      {ex.cue === 'meaning' && (
        <p className={styles.prompt}>
          “{w.glosses[0]}”{' '}
          <span className={styles.hint}>
            ({syllables} syllable{syllables > 1 ? 's' : ''})
          </span>
        </p>
      )}
      {ex.cue === 'audio' && <ListenButtons text={w.simplified} />}
      {ex.cue === 'hanzi' && (
        <div className={styles.result}>
          <Hanzi text={w.simplified} size="lg" />
          <p className={styles.hint}>{shortMeaning(w)}</p>
        </div>
      )}
      <label htmlFor={inputId} className="visually-hidden">
        Pinyin
      </label>
      <div className={styles.typeRow}>
        <input
          id={inputId}
          className={styles.input}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          disabled={done}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          inputMode="text"
          aria-describedby={hintId}
          placeholder="ni3 hao3"
          // eslint-disable-next-line jsx-a11y/no-autofocus -- the input is the whole task
          autoFocus
        />
        {!done && (
          <Button type="submit" disabled={!value.trim()}>
            Check
          </Button>
        )}
      </div>
      <p id={hintId} className={styles.hint}>
        Tones as numbers (ni3 hao3) or marks (nǐ hǎo). Type ü as v.
      </p>
    </form>
  );
}

function MatchPairs({
  exercise: ex,
  onAnswer,
}: {
  exercise: Extract<Exercise, { type: 'match' }>;
  onAnswer: Answer;
}) {
  const [right] = useState(() => {
    const r = [...ex.pairs];
    for (let i = r.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [r[i], r[j]] = [r[j]!, r[i]!];
    }
    return r;
  });
  const [left, setLeft] = useState<string | null>(null);
  const [rightSel, setRightSel] = useState<string | null>(null);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [missed, setMissed] = useState<Set<string>>(new Set());
  const [shake, setShake] = useState<string | null>(null);
  const [status, setStatus] = useState('');

  const tryPair = (l: string, r: string) => {
    setLeft(null);
    setRightSel(null);
    if (l === r) {
      const next = new Set(matched).add(l);
      setMatched(next);
      sfx.play('correct', { step: next.size });
      const p = ex.pairs.find((x) => x.wordId === l)!;
      setStatus(`Matched ${p.hanzi} with ${p.other}.`);
      if (next.size === ex.pairs.length) {
        onAnswer(missed.size ? 'close' : 'correct', { missed: [...missed] });
      }
    } else {
      const m = new Set(missed).add(l).add(r);
      setMissed(m);
      setShake(`${l}|${r}`);
      sfx.play('tap');
      setStatus('Not a pair. Try again.');
    }
  };

  const pickLeft = (id: string) => {
    if (matched.has(id)) return;
    if (rightSel) tryPair(id, rightSel);
    else setLeft(left === id ? null : id);
  };
  const pickRight = (id: string) => {
    if (matched.has(id)) return;
    if (left) tryPair(left, id);
    else setRightSel(rightSel === id ? null : id);
  };

  const cls = (id: string) =>
    `${styles.pairButton} ${matched.has(id) ? styles.pairMatched : ''} ${
      shake?.split('|').includes(id) ? styles.pairMissed : ''
    }`;

  return (
    <>
      <p className={styles.hint}>
        Tap a word, then its {ex.side === 'meaning' ? 'meaning' : 'pinyin'}.
      </p>
      <div className={styles.columns}>
        <ul className={styles.column} aria-label="Words">
          {ex.pairs.map((p) => (
            <li key={p.wordId}>
              <button
                type="button"
                className={`${cls(p.wordId)} ${styles.pairZh}`}
                lang="zh-Hans"
                aria-pressed={left === p.wordId}
                disabled={matched.has(p.wordId)}
                onClick={() => pickLeft(p.wordId)}
                onAnimationEnd={() => setShake(null)}
              >
                {p.hanzi}
              </button>
            </li>
          ))}
        </ul>
        <ul className={styles.column} aria-label={ex.side === 'meaning' ? 'Meanings' : 'Pinyin'}>
          {right.map((p) => (
            <li key={p.wordId}>
              <button
                type="button"
                className={cls(p.wordId)}
                aria-pressed={rightSel === p.wordId}
                disabled={matched.has(p.wordId)}
                onClick={() => pickRight(p.wordId)}
                onAnimationEnd={() => setShake(null)}
              >
                {p.other}
              </button>
            </li>
          ))}
        </ul>
      </div>
      <p className="visually-hidden" role="status">
        {status}
      </p>
    </>
  );
}

function ChoiceExercise({
  exercise: ex,
  done,
  onAnswer,
  onHint,
}: {
  exercise: Extract<Exercise, { type: 'cloze' | 'tone-pick' }>;
  done: boolean;
  onAnswer: Answer;
  onHint: () => void;
}) {
  const mode = useSettings((s) => s.pinyinMode);
  const [peek, setPeek] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const answered = done || picked !== null;
  const showPinyin = pinyinShown(mode, answered) || (peek && mode === 'answer');
  useAutoPlay(ex.type === 'tone-pick' ? ex.word.simplified : null);

  const choose = (i: number) => {
    if (done || picked !== null || !ex.options[i]) return;
    setPicked(i);
    const right = ex.options.find((o) => o.correct)!;
    onAnswer(ex.options[i]!.correct ? 'correct' : 'wrong', { note: right.text });
  };
  useDigitKeys((n) => choose(n - 1), !done);

  return (
    <>
      {ex.type === 'cloze' ? (
        <>
          <p className={styles.english}>{ex.sentence.english}</p>
          <p className={styles.sentence} lang="zh-Hans">
            {ex.sentence.tokens.map((t, i) =>
              i === ex.gap ? (
                <span key={i} className={styles.gap}>
                  <span className="visually-hidden">blank</span>
                  {picked !== null ? ex.options[picked]!.text : '\u00a0'}
                </span>
              ) : (
                <span key={i}>{t}</span>
              ),
            )}
          </p>
        </>
      ) : (
        <>
          {/* Plain characters: tone colors would give the answer away. */}
          <p className={styles.toneWord} lang="zh-Hans">
            {ex.word.simplified}
          </p>
          <p className={styles.hint} style={{ textAlign: 'center' }}>
            {shortMeaning(ex.word)}
          </p>
          <ListenButtons text={ex.word.simplified} />
        </>
      )}
      <div
        className={studyStyles.options}
        role="group"
        aria-label={ex.type === 'cloze' ? 'Words' : 'Tones'}
      >
        {ex.options.map((o, i) => {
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
              key={o.id}
              type="button"
              className={`${studyStyles.option} ${state}`}
              disabled={done}
              onClick={() => choose(i)}
            >
              <span className={studyStyles.key} aria-hidden="true">
                {i + 1}
              </span>
              <span lang={ex.type === 'cloze' ? 'zh-Hans' : undefined}>
                {o.text}
                {ex.type === 'cloze' && showPinyin && o.pinyin && (
                  <span className={styles.optionPinyin}>{o.pinyin}</span>
                )}
              </span>
              {picked !== null && o.correct && <span aria-hidden="true"> ✓</span>}
            </button>
          );
        })}
      </div>
      {ex.type === 'cloze' && canPeek(mode, answered) && !peek && (
        <PinyinHint
          onClick={() => {
            setPeek(true);
            onHint();
          }}
        />
      )}
    </>
  );
}
