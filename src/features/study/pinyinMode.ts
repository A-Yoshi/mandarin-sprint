import type { PinyinMode } from '../../state/settings';

/**
 * Whether pinyin shows on its own. "After you answer" hides it while you
 * think (a tap can still peek) and shows it with the answer.
 */
export function pinyinShown(mode: PinyinMode, answered: boolean): boolean {
  return mode === 'always' || (mode === 'answer' && answered);
}

/** Whether a "Show pinyin" peek is offered. */
export function canPeek(mode: PinyinMode, answered: boolean): boolean {
  return mode === 'answer' && !answered;
}
