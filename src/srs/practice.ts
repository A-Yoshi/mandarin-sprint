/**
 * Derived practice state: per-tone and per-pair accuracy (for the tone
 * trainer and the stats page) and bootcamp progress. Computed from effective
 * events, so it survives import and undo like everything else.
 */
import type { ActivityEvent, ProgressEvent } from './events';

export type Accuracy = Map<string, { correct: number; total: number }>;

const isActivity = (e: ProgressEvent): e is ActivityEvent => e.type === 'activity';

/** Accuracy per tone ("1".."4") and tone pair ("3-4") from drills and tests. */
export function toneAccuracy(events: readonly ProgressEvent[]): Accuracy {
  const acc: Accuracy = new Map();
  for (const e of events) {
    if (!isActivity(e) || !e.detail) continue;
    if (e.kind !== 'tone-drill' && e.kind !== 'bootcamp') continue;
    for (const [key, [c, t]] of Object.entries(e.detail)) {
      if (!/^[1-5](-[1-5])?$/.test(key)) continue;
      const cur = acc.get(key) ?? { correct: 0, total: 0 };
      acc.set(key, { correct: cur.correct + c, total: cur.total + t });
    }
  }
  return acc;
}

/** The weakest keys with at least `minTries` answers, lowest accuracy first. */
export function weakest(
  acc: Accuracy,
  n = 3,
  minTries = 3,
): { key: string; rate: number; total: number }[] {
  return [...acc.entries()]
    .filter(([, v]) => v.total >= minTries)
    .map(([key, v]) => ({ key, rate: v.correct / v.total, total: v.total }))
    .sort((a, b) => a.rate - b.rate || b.total - a.total)
    .slice(0, n);
}

export const BOOTCAMP_DAYS = 7;
export const BOOTCAMP_PASS = 0.8;
export const testRef = (day: number) => `bootcamp-test-${day}`;
export const lessonRef = (day: number, index: number) => `bootcamp-${day}-lesson-${index}`;

export interface BootcampStatus {
  /** Best test score per day. */
  best: Map<number, number>;
  passed: Set<number>;
  /** Lessons finished, as "day:index". */
  lessonsDone: Set<string>;
  /** Highest unlocked day (1–7). */
  unlockedThrough: number;
  /** All seven tests passed. */
  complete: boolean;
}

export function bootcampStatus(events: readonly ProgressEvent[]): BootcampStatus {
  const best = new Map<number, number>();
  const lessonsDone = new Set<string>();
  for (const e of events) {
    if (!isActivity(e) || e.kind !== 'bootcamp' || !e.ref) continue;
    const test = /^bootcamp-test-(\d)$/.exec(e.ref);
    if (test) {
      const d = Number(test[1]);
      best.set(d, Math.max(best.get(d) ?? 0, e.score ?? 0));
      continue;
    }
    const lesson = /^bootcamp-(\d)-lesson-(\d+)$/.exec(e.ref);
    if (lesson) lessonsDone.add(`${lesson[1]}:${lesson[2]}`);
  }
  const passed = new Set([...best].filter(([, s]) => s >= BOOTCAMP_PASS).map(([d]) => d));
  let unlockedThrough = 1;
  while (unlockedThrough < BOOTCAMP_DAYS && passed.has(unlockedThrough)) unlockedThrough++;
  return { best, passed, lessonsDone, unlockedThrough, complete: passed.size >= BOOTCAMP_DAYS };
}
