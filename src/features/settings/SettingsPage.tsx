import { useId } from 'react';
import { sfx } from '../../audio/sfx';
import { tts } from '../../audio/tts';
import { useMandarinVoices, voiceInstallHelp } from '../../audio/useVoices';
import { formatUpdated } from '../../lib/formatUpdated';
import { reloadToLatest, useUpdates } from '../../app/updates';
import { useSettings, type Settings } from '../../state/settings';
import { sustainableNewWords } from '../../srs/session';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { toast } from '../../ui/toast';
import { ProgressSection } from './ProgressSection';
import { SpeakingSection } from './SpeakingSection';
import styles from './SettingsPage.module.css';

function Slider({
  label,
  hint,
  value,
  min = 0,
  max = 1,
  step = 0.05,
  format = (v: number) => `${Math.round(v * 100)}%`,
  onChange,
  onCommit,
}: {
  label: string;
  hint?: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  format?: (v: number) => string;
  onChange: (v: number) => void;
  onCommit?: () => void;
}) {
  const id = useId();
  return (
    <div className={styles.row}>
      <label htmlFor={id} className={styles.label}>
        <span>
          {label} <span className={styles.hint}>{format(value)}</span>
        </span>
        {hint && <span className={styles.hint}>{hint}</span>}
      </label>
      <input
        id={id}
        className={styles.range}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={format(value)}
        onChange={(e) => onChange(Number(e.target.value))}
        onPointerUp={onCommit}
        onKeyUp={onCommit}
      />
    </div>
  );
}

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  const id = useId();
  return (
    <div className={styles.row}>
      <label htmlFor={id} className={styles.label}>
        <span>{label}</span>
        {hint && <span className={styles.hint}>{hint}</span>}
      </label>
      <input
        id={id}
        className={styles.check}
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
    </div>
  );
}

export function SettingsPage() {
  const s = useSettings();
  const update = (patch: Partial<Settings>) => s.update(patch);
  const voices = useMandarinVoices();
  const voiceSelectId = useId();
  const sample = '我有一个问题。';
  const updated = formatUpdated(import.meta.env.VITE_UPDATED_AT);
  const updateAvailable = useUpdates((u) => u.available);
  const checking = useUpdates((u) => u.checking);
  const checkForUpdates = async () => {
    const newer = await useUpdates.getState().check();
    if (!newer) toast('You have the latest version');
  };

  return (
    <div className={`${styles.page} anim-fade-in`}>
      <h1 style={{ fontSize: 'var(--text-2xl)' }}>Settings</h1>

      <Card className={styles.section} aria-labelledby="set-appearance">
        <h2 id="set-appearance" className={styles.sectionTitle}>
          Appearance
        </h2>
        <div className={styles.row}>
          <span id="theme-label">Theme</span>
          <div className={styles.segmented} role="radiogroup" aria-labelledby="theme-label">
            {(['light', 'dark'] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={s.theme === t}
                className={styles.segment}
                onClick={() => update({ theme: t })}
              >
                {t === 'dark' ? 'Night' : 'Paper'}
              </button>
            ))}
          </div>
        </div>
        <div className={`${styles.row} ${styles.rowStack}`}>
          <span id="pinyin-mode-label" className={styles.label}>
            <span>Pinyin</span>
            <span className={styles.hint}>
              In new words, reviews and exercises. “After you answer” hides it while you think: tap
              “Show pinyin” or a word to peek (a peek counts as a hint).
            </span>
          </span>
          <div className={styles.segmented} role="radiogroup" aria-labelledby="pinyin-mode-label">
            {(
              [
                ['always', 'Always'],
                ['answer', 'After you answer'],
                ['never', 'Never'],
              ] as const
            ).map(([v, label]) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={s.pinyinMode === v}
                className={styles.segment}
                onClick={() => update({ pinyinMode: v })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <Toggle
          label="Show tone numbers"
          hint="Adds 1–4 next to each syllable, so tones never rely on color alone."
          checked={s.showToneNumbers}
          onChange={(v) => update({ showToneNumbers: v })}
        />
      </Card>

      <Card className={styles.section} aria-labelledby="set-sound">
        <h2 id="set-sound" className={styles.sectionTitle}>
          Sound
        </h2>
        <Toggle
          label="Mute everything"
          hint="Shortcut: M"
          checked={s.muted}
          onChange={(v) => update({ muted: v })}
        />
        <Slider
          label="Master volume"
          value={s.masterVolume}
          onChange={(v) => update({ masterVolume: v })}
          onCommit={() => sfx.play('tap')}
        />
        <Slider
          label="Sound effects"
          value={s.sfxVolume}
          onChange={(v) => update({ sfxVolume: v })}
          onCommit={() => sfx.play('correct')}
        />
        <Slider
          label="Mandarin voice"
          value={s.voiceVolume}
          onChange={(v) => update({ voiceVolume: v })}
          onCommit={() => void tts.speak('你好')}
        />
      </Card>

      <Card className={styles.section} aria-labelledby="set-voice">
        <h2 id="set-voice" className={styles.sectionTitle}>
          Mandarin voice
        </h2>
        {voices.loading ? (
          <p className={styles.hint}>Looking for voices…</p>
        ) : voices.voices.length === 0 ? (
          <p role="alert" style={{ margin: 0 }}>
            No Mandarin voice found.{' '}
            {voices.supported ? voiceInstallHelp() : 'This browser has no speech support.'}
          </p>
        ) : (
          <div className={styles.row}>
            <label htmlFor={voiceSelectId} className={styles.label}>
              <span>Voice</span>
              <span className={styles.hint}>
                {voices.voices.length} available. Natural/online voices sound best.
              </span>
            </label>
            <select
              id={voiceSelectId}
              className={styles.select}
              value={s.voiceURI ?? ''}
              onChange={(e) => update({ voiceURI: e.target.value || null })}
            >
              <option value="">Best available ({voices.voices[0]?.name})</option>
              {voices.voices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          </div>
        )}
        <Slider
          label="Slow speed"
          hint="Used by the slow (hourglass) button."
          value={s.slowRate}
          min={0.4}
          max={0.9}
          format={(v) => `${v.toFixed(2)}×`}
          onChange={(v) => update({ slowRate: v })}
        />
        <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
          <Button variant="secondary" onClick={() => void tts.speak(sample)}>
            Test normal
          </Button>
          <Button variant="secondary" onClick={() => void tts.speak(sample, { rate: s.slowRate })}>
            Test slow
          </Button>
        </div>
        <p className={styles.hint} lang="zh-Hans" style={{ margin: 0 }}>
          {sample} <span lang="en">(“I have a question.”)</span>
        </p>
      </Card>

      <Card className={styles.section} aria-labelledby="set-study">
        <h2 id="set-study" className={styles.sectionTitle}>
          Study plan
        </h2>
        <Slider
          label="New words per day (after week 1)"
          hint={`The most a day can bring. Sessions fit the length you pick on Today: ${s.sessionMinutes} minutes a day keeps up with about ${sustainableNewWords(s.sessionMinutes)} new words; 33 a day (850 words in 30 days) takes about 2 hours a day once reviews build up.`}
          value={s.newWordsPerDay}
          min={15}
          max={45}
          step={1}
          format={(v) => String(v)}
          onChange={(v) => update({ newWordsPerDay: v })}
        />
        <Slider
          label="Target retention"
          hint="How likely you are to remember a card when it comes back. 90% is a good balance; higher means many more reviews."
          value={s.targetRetention}
          min={0.8}
          max={0.95}
          step={0.01}
          onChange={(v) => update({ targetRetention: v })}
        />
        <Toggle
          label="Pause writing cards"
          hint="Holds back character-writing cards. Nothing is deleted: turn this off and they come back where they left off."
          checked={s.pauseWriting}
          onChange={(v) => update({ pauseWriting: v })}
        />
        <Toggle
          label="Lesson after new words"
          hint="After each batch of new words, a few exercises on them (match, type the pinyin, build their sentences) instead of flashcards."
          checked={s.lessons}
          onChange={(v) => update({ lessons: v })}
        />
        <div className={`${styles.row} ${styles.rowStack}`}>
          <span id="exercise-reviews-label" className={styles.label}>
            <span>Exercises in reviews</span>
            <span className={styles.hint}>
              Sentence cards become building or fill-the-gap exercises, and meaning cards become
              “type the pinyin”. They rate themselves from your answer.
            </span>
          </span>
          <div
            className={styles.segmented}
            role="radiogroup"
            aria-labelledby="exercise-reviews-label"
          >
            {(
              [
                ['off', 'Off'],
                ['some', 'Some'],
                ['all', 'All'],
              ] as const
            ).map(([v, label]) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={s.exerciseReviews === v}
                className={styles.segment}
                onClick={() => update({ exerciseReviews: v })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      <SpeakingSection />

      <ProgressSection />

      <div>
        <Button
          variant="ghost"
          onClick={() => {
            s.reset();
            toast('Settings reset to defaults');
          }}
        >
          Reset settings
        </Button>
      </div>

      <div className={styles.updates}>
        {updated && <p className={styles.updated}>Content updated {updated}</p>}
        {updateAvailable ? (
          <Button onClick={() => void reloadToLatest(updateAvailable)}>Reload to update</Button>
        ) : (
          <Button variant="secondary" disabled={checking} onClick={() => void checkForUpdates()}>
            {checking ? 'Checking…' : 'Check for updates'}
          </Button>
        )}
      </div>
    </div>
  );
}
