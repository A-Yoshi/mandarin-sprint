import { useState } from 'react';
import { micSupported } from '../../audio/mic';
import { recognitionSupported } from '../../audio/recognize';
import { LANGUAGES, type LangCode } from '../../data/sounds';
import { useSettings } from '../../state/settings';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { CalibrationDialog } from '../practice/CalibrationDialog';
import styles from './SettingsPage.module.css';

export function SpeakingSection() {
  const known = useSettings((s) => s.knownLanguages);
  const low = useSettings((s) => s.pitchLowHz);
  const high = useSettings((s) => s.pitchHighHz);
  const update = useSettings((s) => s.update);
  const useRecognition = useSettings((s) => s.useRecognition);
  const [calibrating, setCalibrating] = useState(false);

  const toggle = (code: LangCode, on: boolean) =>
    update({
      knownLanguages: on ? [...new Set([...known, code])] : known.filter((c) => c !== code),
    });

  return (
    <Card className={styles.section} aria-labelledby="set-speaking">
      <h2 id="set-speaking" className={styles.sectionTitle}>
        Sounds and speaking
      </h2>
      <fieldset className={styles.fieldset}>
        <legend>Languages I speak</legend>
        <p className={styles.hint} style={{ margin: 0 }}>
          Sound lessons compare Mandarin sounds to these (English is always shown).
        </p>
        <div className={styles.langs}>
          {(Object.entries(LANGUAGES) as [LangCode, string][]).map(([code, name]) => (
            <label key={code} className={styles.inline}>
              <input
                type="checkbox"
                className={styles.check}
                checked={known.includes(code)}
                onChange={(e) => toggle(code, e.target.checked)}
              />
              {name}
            </label>
          ))}
        </div>
      </fieldset>
      <div className={styles.row}>
        <span className={styles.label}>
          <span>Voice range</span>
          <span className={styles.hint}>
            {low && high
              ? `${low}–${high} Hz`
              : 'Not calibrated: the pitch chart guesses from each recording.'}
          </span>
        </span>
        <span style={{ display: 'flex', gap: 'var(--space-2)' }}>
          <Button
            variant="secondary"
            size="sm"
            disabled={!micSupported()}
            onClick={() => setCalibrating(true)}
          >
            {low && high ? 'Recalibrate' : 'Calibrate'}
          </Button>
          {low && high && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => update({ pitchLowHz: null, pitchHighHz: null })}
            >
              Clear
            </Button>
          )}
        </span>
      </div>
      <div className={styles.row}>
        <label htmlFor="set-recognition" className={styles.label}>
          <span>Check speaking with speech recognition</span>
          <span className={styles.hint}>
            {recognitionSupported()
              ? 'Your browser sends each recording to Apple or Google to turn it into text. Off: recordings never leave this device.'
              : 'Not available in this browser. Speaking practice uses record-and-compare instead.'}
          </span>
        </label>
        <input
          id="set-recognition"
          type="checkbox"
          className={styles.check}
          checked={useRecognition && recognitionSupported()}
          disabled={!recognitionSupported()}
          onChange={(e) => update({ useRecognition: e.target.checked })}
        />
      </div>
      <CalibrationDialog open={calibrating} onClose={() => setCalibrating(false)} />
    </Card>
  );
}
