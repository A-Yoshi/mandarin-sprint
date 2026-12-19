import { syllables, type Tone } from '../lib/pinyin';
import { useSettings } from '../state/settings';
import styles from './Pinyin.module.css';

const TONE_NAMES: Record<Tone, string> = {
  1: 'first tone',
  2: 'second tone',
  3: 'third tone',
  4: 'fourth tone',
  5: 'neutral tone',
};

export interface PinyinProps {
  /** Space-separated pinyin, marked ("nǐ hǎo") or numbered ("ni3 hao3"). */
  text: string;
  /** Override the "show tone numbers" setting. */
  toneNumbers?: boolean;
  className?: string;
}

/** Pinyin colored by tone, with optional tone numbers so color is never the only signal. */
export function Pinyin({ text, toneNumbers, className }: PinyinProps) {
  const settingNumbers = useSettings((s) => s.showToneNumbers);
  const showNumbers = toneNumbers ?? settingNumbers;
  const syls = syllables(text);
  const label = syls.map((s) => `${s.marked}, ${TONE_NAMES[s.tone]}`).join('; ');
  return (
    <span className={[styles.pinyin, className].filter(Boolean).join(' ')}>
      <span className="visually-hidden">{label}</span>
      <span aria-hidden="true">
        {syls.map((s, i) => (
          <span key={i} className={styles.syl} style={{ color: `var(--tone-${s.tone})` }}>
            {s.marked}
            {showNumbers && <span className={styles.num}>{s.tone}</span>}
          </span>
        ))}
      </span>
    </span>
  );
}
