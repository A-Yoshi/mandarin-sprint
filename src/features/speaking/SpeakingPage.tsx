import { useEffect, useMemo, useRef, useState } from 'react';
import {
  recognitionSupported,
  recognizeOnce,
  RECOGNIZE_ERROR_TEXT,
  type RecognizeSession,
} from '../../audio/recognize';
import { sfx } from '../../audio/sfx';
import { tts } from '../../audio/tts';
import { useHotkey } from '../../app/useHotkey';
import { useDataset } from '../../data/load';
import type { Word } from '../../data/schema';
import { hanziToSyllables, normalizeHanzi, type PinyinDict } from '../../lib/hanziPinyin';
import { syllables, type Tone } from '../../lib/pinyin';
import { eventXp } from '../../srs/progress';
import { useProgress } from '../../state/progress';
import { useSettings } from '../../state/settings';
import { latestState, useStudy } from '../../state/study';
import { Button } from '../../ui/Button';
import { ButtonLink } from '../../ui/ButtonLink';
import { Card } from '../../ui/Card';
import { Hanzi } from '../../ui/Hanzi';
import { IconSpeaker } from '../../ui/icons';
import { Pinyin } from '../../ui/Pinyin';
import { SpeakPractice } from '../practice/SpeakPractice';
import { compareSyllables, type SyllableResult } from './compare';
import { speakingWords } from './speakingItems';
import styles from '../study/study.module.css';

const ROUND = 10;

const MATCH_TEXT: Record<SyllableResult['match'], string> = {
  match: '✓',
  tone: 'tone differs',
  close: 'sound differs a little',
  miss: 'not heard',
};

export function SpeakingPage() {
  const study = useStudy();
  const words = useDataset('words');
  const characters = useDataset('characters');
  const [round, setRound] = useState(0);

  const deck = study.status === 'ready' ? study.deck : null;
  const wordList = words.status === 'ready' ? words.data : null;
  const items = useMemo(() => {
    if (!deck || !wordList) return null;
    const byId = new Map(wordList.map((w) => [w.id, w]));
    return speakingWords(latestState(deck), byId, ROUND);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- round only forces a new list
  }, [deck, wordList, round]);
  const dict = useMemo<PinyinDict | null>(
    () =>
      wordList && characters.status === 'ready'
        ? {
            words: new Map(wordList.map((w) => [w.simplified, w.pinyin])),
            chars: new Map(characters.data.map((c) => [c.char, c.pinyin[0] ?? ''])),
          }
        : null,
    [wordList, characters],
  );

  const failed =
    study.status === 'error' ? study.error : words.status === 'error' ? words.error : null;

  return (
    <div className={`${styles.stack} anim-fade-in`}>
      <h1 style={{ fontSize: 'var(--text-2xl)', margin: 0 }}>Speaking</h1>
      <p className={styles.dim} style={{ margin: 0 }}>
        See the meaning, say the word out loud, then check it.
      </p>
      {failed && <Card role="alert">Couldn’t load your words. {failed}</Card>}
      {!failed && (!items || !dict) && (
        <p aria-live="polite" className={styles.dim}>
          Loading…
        </p>
      )}
      {items && dict && items.length === 0 && (
        <Card className={styles.center}>
          <p className={styles.prompt}>No words to practise yet.</p>
          <p className={styles.dim}>Learn a few words in today’s session first.</p>
          <ButtonLink to="/session">Start today’s session</ButtonLink>
        </Card>
      )}
      {items && dict && items.length > 0 && (
        <SpeakRound key={round} items={items} dict={dict} onAgain={() => setRound((r) => r + 1)} />
      )}
    </div>
  );
}

function SpeakRound({
  items,
  dict,
  onAgain,
}: {
  items: Word[];
  dict: PinyinDict;
  onAgain: () => void;
}) {
  const record = useProgress((s) => s.record);
  const [index, setIndex] = useState(0);
  const [xp, setXp] = useState(0);
  const saving = useRef(false);
  const word = items[index];

  const done = async (score: number) => {
    if (!word || saving.current) return;
    saving.current = true;
    const e = await record({ type: 'activity', kind: 'speaking', ref: word.id, score });
    setXp((x) => x + eventXp(e));
    saving.current = false;
    setIndex((i) => i + 1);
  };

  useEffect(() => {
    if (!word) sfx.play('complete');
  }, [word]);

  if (!word)
    return (
      <Card raised className={styles.center}>
        <p className={styles.eyebrow}>Round complete</p>
        <p className={styles.big}>+{xp} XP</p>
        <p className={styles.dim}>{items.length} words said out loud.</p>
        <div className={styles.row} style={{ justifyContent: 'center' }}>
          <Button onClick={onAgain}>Another round</Button>
          <ButtonLink to="/practice" variant="secondary">
            Back to Practice
          </ButtonLink>
        </div>
      </Card>
    );

  return (
    <SpeakItem
      key={word.id}
      word={word}
      dict={dict}
      position={`Word ${index + 1} of ${items.length}`}
      onDone={(score) => void done(score)}
    />
  );
}

type Check =
  | { kind: 'listening' }
  | { kind: 'heard'; text: string; results: SyllableResult[]; score: number }
  | { kind: 'error'; message: string };

function SpeakItem({
  word,
  dict,
  position,
  onDone,
}: {
  word: Word;
  dict: PinyinDict;
  position: string;
  onDone: (score: number) => void;
}) {
  const useRecognition = useSettings((s) => s.useRecognition) && recognitionSupported();
  const update = useSettings((s) => s.update);
  const [revealed, setRevealed] = useState(false);
  const [showPinyin, setShowPinyin] = useState(false);
  const [check, setCheck] = useState<Check | null>(null);
  const session = useRef<RecognizeSession | null>(null);
  const target = useMemo(() => syllables(word.pinyin), [word]);
  const gloss = word.glosses[0] ?? '';

  useEffect(() => () => session.current?.abort(), []);

  const listen = async () => {
    if (check?.kind === 'listening') {
      session.current?.stop();
      return;
    }
    tts.cancel();
    setCheck({ kind: 'listening' });
    sfx.play('tap');
    const s = recognizeOnce({ maxMs: 6000 });
    session.current = s;
    const r = await s.result;
    if (session.current !== s) return;
    if (!r.ok) {
      setCheck({ kind: 'error', message: RECOGNIZE_ERROR_TEXT[r.error] });
      return;
    }
    // The recogniser offers a few guesses: keep the one closest to the target.
    const best = r.alternatives
      .map((text) => ({ text, ...compareSyllables(target, hanziToSyllables(text, dict)) }))
      .sort((a, b) => b.score - a.score)[0]!;
    setCheck({ kind: 'heard', ...best });
    setRevealed(true);
    sfx.play(best.score >= 0.85 ? 'correct' : 'tap');
  };

  useHotkey('r', () => void listen(), { enabled: useRecognition });
  useHotkey('Enter', () => setRevealed(true), { enabled: !revealed });
  // SpeakPractice has its own Space key once the answer is shown.
  useHotkey(' ', () => void tts.speak(word.simplified), { enabled: !revealed || useRecognition });

  const audioItem = useMemo(
    () => ({
      hanzi: word.simplified,
      pinyin: word.pinyin,
      tones: target.map((s) => s.tone as Tone),
      gloss,
    }),
    [word, target, gloss],
  );

  return (
    <Card className={styles.stack}>
      <p className={styles.eyebrow}>{position}</p>
      <div className={styles.center}>
        <p className={styles.dim} style={{ margin: 0 }}>
          How do you say…
        </p>
        <p className={styles.prompt}>{gloss}</p>
        {showPinyin && !revealed && <Pinyin text={word.pinyin} />}
      </div>

      {!revealed && (
        <div className={styles.row} style={{ justifyContent: 'center' }}>
          {!showPinyin && (
            <Button variant="ghost" size="sm" onClick={() => setShowPinyin(true)}>
              Hint: pinyin
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => void tts.speak(word.simplified)}>
            <IconSpeaker /> Hint: hear it
          </Button>
        </div>
      )}

      {useRecognition && (
        <div className={styles.center}>
          <Button
            onClick={() => void listen()}
            aria-pressed={check?.kind === 'listening'}
            variant={check?.kind === 'heard' ? 'secondary' : 'primary'}
          >
            <span aria-hidden="true">🎙</span>{' '}
            {check?.kind === 'listening' ? 'Done' : check ? 'Say it again' : 'Say it'}{' '}
            <span className={styles.key}>R</span>
          </Button>
          <div aria-live="polite" className={styles.center}>
            {check?.kind === 'listening' && <p style={{ margin: 0 }}>Listening… say it now.</p>}
            {check?.kind === 'error' && (
              <p role="alert" style={{ margin: 0 }}>
                {check.message}
              </p>
            )}
            {check?.kind === 'heard' && <HeardResult check={check} />}
          </div>
        </div>
      )}

      {!revealed && (
        <div className={styles.row} style={{ justifyContent: 'center' }}>
          <Button variant={useRecognition ? 'ghost' : 'primary'} onClick={() => setRevealed(true)}>
            {useRecognition ? 'Show the answer' : 'I said it: show the answer'}{' '}
            <span className={styles.key}>Enter</span>
          </Button>
        </div>
      )}

      {revealed && useRecognition && (
        <div className={styles.center}>
          <Hanzi text={word.simplified} size="lg" />
          <Pinyin text={word.pinyin} />
          <Button variant="secondary" size="sm" onClick={() => void tts.speak(word.simplified)}>
            <IconSpeaker /> Listen
          </Button>
          <div className={styles.row} style={{ justifyContent: 'center' }}>
            <Button
              variant="reward"
              onClick={() => onDone(check?.kind === 'heard' ? Math.max(check.score, 0.85) : 1)}
            >
              ✓ I said it right
            </Button>
            <Button
              variant="ghost"
              onClick={() => onDone(check?.kind === 'heard' ? Math.min(check.score, 0.5) : 0)}
            >
              Not yet
            </Button>
          </div>
        </div>
      )}

      {revealed && !useRecognition && (
        <SpeakPractice
          item={audioItem}
          onGrade={(ok) => onDone(ok ? 1 : 0)}
          gradeLabels={['I said it right', 'Not yet']}
        />
      )}

      <p className={styles.note} style={{ margin: 0 }}>
        {useRecognition ? (
          <>
            Speech recognition hears whole words, not tones: a wrong tone often still “passes”. Use
            your ears and the pitch line in the tone trainer for tones.{' '}
            <button
              type="button"
              className="link-button"
              onClick={() => update({ useRecognition: false })}
            >
              Turn recognition off
            </button>
          </>
        ) : recognitionSupported() ? (
          <>
            Want an automatic check?{' '}
            <button
              type="button"
              className="link-button"
              onClick={() => update({ useRecognition: true })}
            >
              Turn on speech recognition
            </button>{' '}
            (your browser sends the recording to Apple or Google).
          </>
        ) : (
          'Record yourself, compare with the model and grade yourself.'
        )}
      </p>
    </Card>
  );
}

function HeardResult({ check }: { check: Extract<Check, { kind: 'heard' }> }) {
  const heard = normalizeHanzi(check.text) || check.text;
  return (
    <div className={styles.center}>
      <p style={{ margin: 0 }}>
        Heard: <span lang="zh-Hans">{heard}</span>
      </p>
      <ul
        className={styles.row}
        style={{ listStyle: 'none', padding: 0, margin: 0, justifyContent: 'center' }}
      >
        {check.results.map((r, i) => (
          <li key={i} className={styles.badge} style={{ textTransform: 'none' }}>
            {r.target.marked}: {MATCH_TEXT[r.match]}
            {r.heard && r.match !== 'match' ? ` (heard ${r.heard.marked})` : ''}
          </li>
        ))}
      </ul>
    </div>
  );
}
