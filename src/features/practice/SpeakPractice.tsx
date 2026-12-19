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
import { useSettings } from '../../state/settings';
import { Button } from '../../ui/Button';
import { IconSlow, IconSpeaker } from '../../ui/icons';
import { ContourChart } from '../../ui/ContourChart';
import { Hanzi } from '../../ui/Hanzi';
import { Pinyin } from '../../ui/Pinyin';
import { spokenPinyin, type AudioItem } from '../bootcamp/questions';
import { CalibrationDialog } from './CalibrationDialog';
import { judgeTake, toChart, type SyllableVerdict } from './pitchView';
import styles from './practice.module.css';

export interface SpeakPracticeProps {
  item: AudioItem;
  /** Called with the learner's self-grade. */
  onGrade: (ok: boolean) => void;
  gradeLabels?: [string, string];
}

/**
 * See → hear → say. Records the learner, draws their pitch over the target
 * shape, gives an approximate per-syllable tone guess, and asks for a
 * self-grade (the guess is a hint, not the score).
 */
export function SpeakPractice({
  item,
  onGrade,
  gradeLabels = ['Sounded right', 'Not yet'],
}: SpeakPracticeProps) {
  const low = useSettings((s) => s.pitchLowHz);
  const high = useSettings((s) => s.pitchHighHz);
  const slowRate = useSettings((s) => s.slowRate);
  const voiceVolume = useSettings((s) => s.voiceVolume * s.masterVolume * (s.muted ? 0 : 1));
  const range = low && high ? { lowHz: low, highHz: high } : null;
  const [points, setPoints] = useState<PitchPoint[]>([]);
  const [recording, setRecording] = useState(false);
  const [take, setTake] = useState<{ points: PitchPoint[]; audio: Blob | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [calibrating, setCalibrating] = useState(false);
  const capture = useRef<PitchCapture | null>(null);

  const targets = useMemo(
    () => targetShapes([...item.hanzi].map((hanzi, i) => ({ hanzi, tone: item.tones[i] ?? 5 }))),
    [item],
  );
  const said = spokenPinyin(item);

  // Callers remount with key={item} for a new item; this just cleans up.
  useEffect(() => {
    return () => {
      void capture.current?.stop();
      tts.cancel();
    };
  }, [item]);

  const hear = (rate = 1) => void tts.speak(item.hanzi, { rate });

  const record = async () => {
    if (recording) {
      await capture.current?.stop();
      return;
    }
    setError(null);
    setTake(null);
    setPoints([]);
    tts.cancel();
    const buffer: PitchPoint[] = [];
    const cap = new PitchCapture({
      maxMs: 2500 + 900 * item.tones.length,
      autoStopSilenceMs: 800,
      onPoint: (p) => {
        buffer.push(p);
        if (buffer.length % 2 === 0) setPoints([...buffer]);
      },
    });
    capture.current = cap;
    try {
      await cap.start();
      setRecording(true);
      sfx.play('tap');
      const result = await cap.done;
      setPoints(result.points);
      setTake({ points: result.points, audio: result.audio });
    } catch (e) {
      setError(MIC_ERROR_TEXT[(typeof e === 'string' ? e : 'failed') as MicError] ?? String(e));
    } finally {
      setRecording(false);
    }
  };

  const verdicts: SyllableVerdict[] = useMemo(
    () =>
      take
        ? judgeTake(
            take.points,
            targets.map((t) => t.spoken),
            range,
          )
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- range is derived from low/high
    [take, targets, low, high],
  );

  const playMine = () => take?.audio && void playBlob(take.audio, voiceVolume);
  const playBoth = async () => {
    await tts.speak(item.hanzi);
    if (take?.audio) await playBlob(take.audio, voiceVolume);
  };

  useHotkey(' ', () => hear());
  useHotkey(' ', () => hear(slowRate), { shift: true });
  useHotkey('r', () => void record());

  const chartPoints = take ? toChart(take.points, range) : toChart(points, range, false);
  const noMic = !micSupported();

  return (
    <div className={styles.center}>
      <Hanzi text={item.hanzi} size="lg" tones={targets.map((t) => t.spoken)} />
      <Pinyin text={item.pinyin} />
      {said !== item.pinyin && <p className={styles.note}>Said: {said}</p>}
      {item.gloss && <p className={styles.dim}>{item.gloss}</p>}
      <ContourChart targets={targets} user={chartPoints} mode={take ? 'fit' : 'live'} />
      <div className={styles.row} style={{ justifyContent: 'center' }}>
        <Button variant="secondary" onClick={() => hear()}>
          <IconSpeaker /> Listen
        </Button>
        <Button variant="ghost" onClick={() => hear(slowRate)} aria-label="Listen slowly">
          <IconSlow />
        </Button>
        {!noMic && (
          <Button
            onClick={() => void record()}
            className={recording ? styles.recording : undefined}
            aria-pressed={recording}
          >
            <span aria-hidden="true">🎙</span> {recording ? 'Stop' : take ? 'Again' : 'Say it'}{' '}
            <span className={styles.key}>R</span>
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" style={{ margin: 0 }}>
          {error} You can still listen, repeat aloud and grade yourself.
        </p>
      )}
      {noMic && (
        <p className={styles.note}>No microphone here: listen, repeat aloud and grade yourself.</p>
      )}
      <div aria-live="polite" className={styles.center}>
        {take && verdicts.length > 0 && (
          <div className={styles.verdicts}>
            {verdicts.map((v, i) => (
              <span key={i} className={styles.chip}>
                {v.heard === null
                  ? `Syllable ${i + 1}: couldn’t tell`
                  : v.heard === v.expected
                    ? `✓ Syllable ${i + 1}: sounded like tone ${v.heard}`
                    : `Syllable ${i + 1}: sounded like tone ${v.heard} (aim for ${v.expected})`}
              </span>
            ))}
          </div>
        )}
        {take?.audio && (
          <div className={styles.row} style={{ justifyContent: 'center' }}>
            <Button size="sm" variant="secondary" onClick={playMine}>
              Play mine
            </Button>
            <Button size="sm" variant="secondary" onClick={() => void playBoth()}>
              Model, then mine
            </Button>
          </div>
        )}
      </div>
      <div className={styles.row} style={{ justifyContent: 'center' }}>
        <Button variant="reward" onClick={() => onGrade(true)}>
          ✓ {gradeLabels[0]}
        </Button>
        <Button variant="ghost" onClick={() => onGrade(false)}>
          {gradeLabels[1]}
        </Button>
      </div>
      <p className={styles.note}>
        The pitch line is approximate: noise, a laptop mic or a creaky low voice all throw it off.
        Trust your ears first.{' '}
        {!noMic && (
          <button type="button" className="link-button" onClick={() => setCalibrating(true)}>
            {range ? 'Recalibrate your range' : 'Calibrate your range'}
          </button>
        )}
      </p>
      <CalibrationDialog open={calibrating} onClose={() => setCalibrating(false)} />
    </div>
  );
}
