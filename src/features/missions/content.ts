/**
 * Shared logic for missions and reading passages: what's unlocked, what's
 * done, and how course-written lines are spoken and checked.
 */
import type { AuthoredLine } from '../../data/schema';
import { syllables, type Syllable } from '../../lib/pinyin';
import type { DerivedState } from '../../srs/engine';
import type { ActivityEvent } from '../../srs/events';
import { PUNCT } from '../study/sentenceText';

export const SLOT = '＿';

export interface Unlockable {
  id: string;
  wordIds: readonly string[];
}

export interface ContentStatus {
  /** Words of it the learner has learned. */
  learned: number;
  total: number;
  /** Every word learned. */
  unlocked: boolean;
  /** Best score of a finished run (0–1), or null if never finished. */
  best: number | null;
}

/** Unlocked once every word is learned; done once an activity event names it. */
export function contentStatus(
  item: Unlockable,
  state: Pick<DerivedState, 'learned' | 'effective'>,
  kind: ActivityEvent['kind'],
): ContentStatus {
  const learned = item.wordIds.filter((id) => state.learned.has(id)).length;
  let best: number | null = null;
  for (const e of state.effective)
    if (e.type === 'activity' && e.kind === kind && e.ref === item.id)
      best = Math.max(best ?? 0, e.score ?? 1);
  return { learned, total: item.wordIds.length, unlocked: learned === item.wordIds.length, best };
}

/** Text for the speech voice: the name slot becomes a short pause. */
export function spokenLine(hanzi: string): string {
  return hanzi.replaceAll(SLOT, '，');
}

export function hasSlot(line: Pick<AuthoredLine, 'tokens'>): boolean {
  return line.tokens.includes(SLOT);
}

/** The line's syllables (for comparing with what speech recognition heard). */
export function lineSyllables(line: Pick<AuthoredLine, 'tokens' | 'pinyin'>): Syllable[] {
  const py = line.pinyin.split(' | ');
  return line.tokens.flatMap((t, i) => (t === SLOT || PUNCT.test(t) ? [] : syllables(py[i] ?? '')));
}

/** Fisher–Yates with an injectable random source (for tests). */
export function shuffled<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

const OPENING = /^[“‘（《「]+$/u;

/** Token indices grouped so punctuation stays on the line of the word before it. */
export function groupTokens(tokens: readonly string[]): number[][] {
  const groups: number[][] = [];
  tokens.forEach((t, i) => {
    const prev = groups.at(-1);
    const prevTok = prev ? tokens[prev.at(-1)!]! : '';
    if (prev && ((PUNCT.test(t) && !OPENING.test(t)) || OPENING.test(prevTok))) prev.push(i);
    else groups.push([i]);
  });
  return groups;
}

/** Longest run time saved for a mission or passage, so a tab left open doesn't count. */
export const MAX_RUN_MS = 20 * 60_000;
export const runMs = (startedAt: number, now = Date.now()) =>
  Math.max(0, Math.min(MAX_RUN_MS, now - startedAt));
