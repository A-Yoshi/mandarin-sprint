import { useState } from 'react';
import { useSettings } from '../../state/settings';
import { Pinyin } from '../../ui/Pinyin';
import { canPeek, pinyinShown } from './pinyinMode';
import styles from './study.module.css';

export interface PeekPinyinProps {
  text: string;
  /** True once the answer is showing. */
  answered: boolean;
  /** Called the first time the learner peeks before answering. */
  onPeek?: () => void;
  className?: string;
}

/**
 * A word's pinyin, following the pinyin setting. With "after you answer" it
 * is a "Show pinyin" button until the answer shows.
 */
export function PeekPinyin({ text, answered, onPeek, className }: PeekPinyinProps) {
  const mode = useSettings((s) => s.pinyinMode);
  const [peeked, setPeeked] = useState(false);
  if (pinyinShown(mode, answered) || (peeked && mode === 'answer')) {
    return <Pinyin text={text} {...(className ? { className } : {})} />;
  }
  if (!canPeek(mode, answered)) return null;
  return (
    <button
      type="button"
      className={styles.peek}
      onClick={() => {
        setPeeked(true);
        onPeek?.();
      }}
    >
      Show pinyin
    </button>
  );
}
