import { useEffect, useMemo, useRef, useState } from 'react';
import {
  MIC_ERROR_TEXT,
  micSupported,
  PitchCapture,
  playBlob,
  type MicError,
  type PitchPoint,
} from '../../audio/mic';
import { sfx } from '../../audio/sfx';
import { tts } from '../../audio/tts';
import { useHotkey } from '../../app/useHotkey';
import { targetShapes } from '../../lib/tones';
import { eventXp } from '../../srs/progress';
import { useProgress } from '../../state/progress';
import { useSettings } from '../../state/settings';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { ContourChart } from '../../ui/ContourChart';
import { toChart } from '../practice/pitchView';
import { SentenceCredit, SentenceView, UnreviewedBadge } from '../study/SentenceView';
import type { PracticeSentence } from './practiceSentences';
import { sentenceSyllables } from './sentenceTargets';
import styles from '../study/study.module.css';

export interface ShadowResult {
  count: number;
  xp: number;
}

type Phase = 'idle' | 'model' | 'recording' | 'review';
type Take = { points: PitchPoint[]; audio: Blob | null };

const GRADES = [
  { score: 1, label: 'Close match', key: '1' },
  { score: 0.5, label: 'Partly', key: '2' },
  { score: 0, label: 'Not yet', key: '3' },
] as const;

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Shadowing: hear a sentence, and recording starts as soon as the voice
 * stops, so you repeat it straight away. Then compare: model, yours, both,
 * and the two pitch lines. Hands-free mode plays the comparison and moves on.
 */
export function ShadowRunner({
  items,
  onDone,
}: {
  items: PracticeSentence[];
  onDone: (r: ShadowResult) => void;
}) {
  const record = useProgress((s) => s.record);
  const low = useSettings((s) => s.pitchLowHz);
  const high = useSettings((s) => s.pitchHighHz);
  const voiceVolume = useSettings((s) => s.voiceVolume * s.masterVolume * (s.muted ? 0 : 1));
  const range = useMemo(() => (low && high ? { lowHz: low, highHz: high } : null), [low, high]);
  const [index, setIndexState] = useState(0);
  // Async steps (hands-free chains) read the current item from here, not a stale render.
  const indexRef = useRef(0);
  const setIndex = (i: number) => {
    indexRef.current = i;
    setIndexState(i);
  };
  const [phase, setPhase] = useState<Phase>('idle');
  const [live, setLive] = useState<PitchPoint[]>([]);
  const [take, setTake] = useState<Take | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showText, setShowText] = useState(true);
  const [handsFree, setHandsFree] = useState(false);
  const capture = useRef<PitchCapture | null>(null);
  const run = useRef(0);
  const tally = useRef<ShadowResult>({ count: 0, xp: 0 });
  const finished = useRef(false);
  const grading = useRef(false);
  const item = items[index];
  const noMic = !micSupported();

  const targets = useMemo(() => {
    const syl = item ? sentenceSyllables(item.sentence) : null;
    return syl && syl.length <= 16 ? targetShapes(syl) : null;
  }, [item]);

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    onDone({ ...tally.current });
  };

  const cancelAll = () => {
    run.current++;
    tts.cancel();
    void capture.current?.stop();
  };

  useEffect(() => () => cancelAll(), []);

  /** Records one take. Resolves to the take, or null if the mic failed. */
  const recordTake = async (id: number, syllableCount: number): Promise<Take | null> => {
    const buffer: PitchPoint[] = [];
    const cap = new PitchCapture({
      maxMs: 2500 + 550 * syllableCount,
      autoStopSilenceMs: 1200,
      onPoint: (p) => {
        buffer.push(p);
        if (buffer.length % 3 === 0) setLive([...buffer]);
      },
    });
    capture.current = cap;
    try {
      await cap.start();
      if (run.current !== id) {
        void cap.stop();
        return null;
      }
      setPhase('recording');
      const result = await cap.done;
      return { points: result.points, audio: result.audio };
    } catch (e) {
      setError(MIC_ERROR_TEXT[(typeof e === 'string' ? e : 'failed') as MicError] ?? String(e));
      return null;
    }
  };

  /** Model → record → compare, for item i. */
  const start = async (i: number, auto = handsFree) => {
    const it = items[i];
    if (!it) return;
    cancelAll();
    const id = run.current;
    setError(null);
    setTake(null);
    setLive([]);
    setPhase('model');
    const spoken = await tts.speak(it.sentence.hanzi);
    if (run.current !== id) return;
    // Only a cancel stops here: with no voice ('unsupported'/'error') you can
    // still read the sentence and record yourself.
    if (spoken === 'cancelled') {
      setPhase('idle');
      return;
    }
    let got: Take | null = null;
    if (!noMic) got = await recordTake(id, it.sentence.length);
    if (run.current !== id) return;
    setTake(got);
    setPhase('review');
    if (auto && got) {
      await wait(400);
      if (run.current !== id) return;
      await tts.speak(it.sentence.hanzi);
      if (run.current !== id) return;
      if (got.audio) await playBlob(got.audio, voiceVolume);
      if (run.current !== id) return;
      await grade(i, undefined, id);
    }
  };

  /** Saves the item (with a self-grade, unless hands-free) and moves on. */
  const grade = async (i: number, score: number | undefined, autoId?: number) => {
    const it = items[i];
    if (!it || i !== indexRef.current || (autoId === undefined && phase !== 'review')) return;
    if (grading.current) return;
    grading.current = true;
    const e = await record({
      type: 'activity',
      kind: 'shadowing',
      ref: it.sentence.id,
      ...(score === undefined ? {} : { score }),
    });
    grading.current = false;
    tally.current.count++;
    tally.current.xp += eventXp(e);
    if (score !== undefined) sfx.play(score > 0 ? 'correct' : 'tap');
    const next = i + 1;
    if (next >= items.length) return finish();
    setIndex(next);
    setPhase('idle');
    setTake(null);
    setLive([]);
    if (autoId !== undefined && run.current === autoId) {
      await wait(800);
      if (run.current === autoId) void start(next, true);
    }
  };

  const playModel = () => item && void tts.speak(item.sentence.hanzi);
  const playMine = () => take?.audio && void playBlob(take.audio, voiceVolume);
  const playBoth = async () => {
    if (!item) return;
    await tts.speak(item.sentence.hanzi);
    if (take?.audio) await playBlob(take.audio, voiceVolume);
  };

  const busy = phase === 'model' || phase === 'recording';
  useHotkey(' ', () => (busy ? cancelAll() : void start(index)));
  useHotkey('r', () => void start(index, false), { enabled: !busy });
  useHotkey('1', () => void grade(index, 1), { enabled: phase === 'review' && !handsFree });
  useHotkey('2', () => void grade(index, 0.5), { enabled: phase === 'review' && !handsFree });
  useHotkey('3', () => void grade(index, 0), { enabled: phase === 'review' && !handsFree });

  if (!item) return null;
  const { sentence } = item;
  const chartUser =
    phase === 'recording' ? toChart(live, range, false) : take ? toChart(take.points, range) : [];

  return (
    <Card className={styles.stack}>
      <p className={styles.eyebrow}>
        Sentence {index + 1} of {items.length}
      </p>
      <div className={styles.row}>
        <Button size="sm" variant="secondary" onClick={() => setShowText((v) => !v)}>
          {showText ? 'Hide text' : 'Show text'}
        </Button>
        <Button
          size="sm"
          variant={handsFree ? 'primary' : 'secondary'}
          aria-pressed={handsFree}
          onClick={() => setHandsFree((v) => !v)}
        >
          Hands-free {handsFree ? 'on' : 'off'}
        </Button>
      </div>

      <div className={styles.center} style={{ minHeight: '5rem' }}>
        {showText || phase === 'review' ? (
          <>
            <SentenceView sentence={sentence} />
            <p className={styles.english}>{sentence.english}</p>
            <UnreviewedBadge sentence={sentence} />
          </>
        ) : (
          <p className={styles.dim}>Text hidden: shadow by ear.</p>
        )}
      </div>

      {targets && !noMic && (
        <ContourChart
          targets={targets}
          user={chartUser}
          mode={phase === 'recording' ? 'live' : 'fit'}
          label="Pitch: the sentence’s tones and your voice"
        />
      )}

      <p aria-live="polite" className={styles.center} style={{ margin: 0, minHeight: '1.5em' }}>
        {phase === 'model' && 'Listen…'}
        {phase === 'recording' && (
          <strong>
            <span aria-hidden="true">🎙 </span>Your turn: say it now
          </strong>
        )}
        {phase === 'idle' &&
          (noMic
            ? 'Press play, then repeat it aloud straight after.'
            : 'Press play. Recording starts when the voice stops.')}
      </p>

      {error && (
        <p role="alert" style={{ margin: 0 }}>
          {error} You can still listen, repeat aloud and grade yourself.
        </p>
      )}

      <div className={styles.row} style={{ justifyContent: 'center' }}>
        {busy ? (
          <Button variant="secondary" onClick={cancelAll}>
            Stop <span className={styles.key}>Space</span>
          </Button>
        ) : (
          <Button onClick={() => void start(index)}>
            {phase === 'review' ? 'Again' : 'Play and shadow'}{' '}
            <span className={styles.key}>Space</span>
          </Button>
        )}
        {phase === 'review' && (
          <>
            <Button variant="secondary" onClick={playModel}>
              Model
            </Button>
            {take?.audio && (
              <>
                <Button variant="secondary" onClick={playMine}>
                  Mine
                </Button>
                <Button variant="secondary" onClick={() => void playBoth()}>
                  Model, then mine
                </Button>
              </>
            )}
          </>
        )}
      </div>

      {phase === 'review' && !handsFree && (
        <div className={styles.center}>
          <p style={{ margin: 0 }}>How close was it?</p>
          <div className={styles.row} role="group" aria-label="How close was it?">
            {GRADES.map((g) => (
              <Button
                key={g.key}
                variant={g.score === 1 ? 'reward' : 'secondary'}
                onClick={() => void grade(index, g.score)}
              >
                {g.label} <span className={styles.key}>{g.key}</span>
              </Button>
            ))}
          </div>
        </div>
      )}

      {!noMic && (
        <p className={styles.note} style={{ margin: 0 }}>
          The pitch line is approximate, and sentences blur tones more than single words do. Use it
          for the overall rise and fall, and trust your ears first.
        </p>
      )}
      <SentenceCredit sentence={sentence} />
    </Card>
  );
}
