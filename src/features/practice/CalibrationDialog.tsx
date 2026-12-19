import { useState } from 'react';
import { MIC_ERROR_TEXT, PitchCapture, type MicError } from '../../audio/mic';
import { cleanContour } from '../../audio/pitch';
import { useSettings } from '../../state/settings';
import { Button } from '../../ui/Button';
import { Modal } from '../../ui/Modal';
import { toast } from '../../ui/toast';
import styles from './practice.module.css';

type Step = 'low' | 'high';

async function captureNote(): Promise<number | null> {
  const cap = new PitchCapture({ maxMs: 3000, autoStopSilenceMs: 500, record: false });
  await cap.start();
  const { points } = await cap.done;
  const hz = cleanContour(points.map((p) => p.hz)).filter((v): v is number => v !== null);
  if (hz.length < 8) return null;
  hz.sort((a, b) => a - b);
  return hz[Math.floor(hz.length / 2)]!;
}

/** Two notes (low and high) set the range the pitch chart is scaled to. */
export function CalibrationDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const update = useSettings((s) => s.update);
  const [step, setStep] = useState<Step>('low');
  const [low, setLow] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setStep('low');
    setLow(null);
    setError(null);
  };

  const record = async () => {
    setBusy(true);
    setError(null);
    try {
      const hz = await captureNote();
      if (hz === null) {
        setError(
          'I couldn’t hear a steady note. Hold “ah” for about two seconds, a little louder.',
        );
        return;
      }
      if (step === 'low') {
        setLow(hz);
        setStep('high');
        return;
      }
      if (!low || hz < low * 1.25) {
        setError(
          'That wasn’t much higher than your low note. Try a clearly higher “ah”, like calling someone.',
        );
        return;
      }
      update({ pitchLowHz: Math.round(low), pitchHighHz: Math.round(hz) });
      toast('Voice range saved');
      reset();
      onClose();
    } catch (e) {
      setError(MIC_ERROR_TEXT[(typeof e === 'string' ? e : 'failed') as MicError] ?? String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Calibrate your voice range"
      onClose={() => {
        reset();
        onClose();
      }}
    >
      <div className={styles.stack}>
        <p className={styles.dim}>
          Everyone’s voice sits at a different height. Two notes let the chart place your pitch on
          the 1–5 tone scale.
        </p>
        <p style={{ margin: 0 }}>
          <strong>Step {step === 'low' ? 1 : 2} of 2:</strong>{' '}
          {step === 'low'
            ? 'Say a long, relaxed “ah” at the lowest pitch that’s still comfortable.'
            : 'Now a long “ah” at a high but comfortable pitch, like calling across a room.'}
        </p>
        {low && step === 'high' && <p className={styles.note}>Low note: {Math.round(low)} Hz</p>}
        {error && (
          <p role="alert" style={{ margin: 0 }}>
            {error}
          </p>
        )}
        <div className={styles.row}>
          <Button
            onClick={() => void record()}
            disabled={busy}
            className={busy ? styles.recording : undefined}
          >
            {busy ? 'Listening…' : `🎙 Record ${step} note`}
          </Button>
          {step === 'high' && (
            <Button variant="ghost" onClick={reset} disabled={busy}>
              Start over
            </Button>
          )}
        </div>
      </div>
    </Modal>
  );
}
