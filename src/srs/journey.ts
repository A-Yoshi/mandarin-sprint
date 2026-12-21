/**
 * The 30-day journey: one node per day in themed regions, with 0–3 stars
 * earned from that day's events. Derived, so an import redraws it.
 */
import { PLAN } from '../data/plan';
import type { DerivedState } from './engine';
import { bootcampStatus } from './practice';
import { DAILY_GOAL_XP, summarize } from './progress';
import { plannedWords } from './stats';
import { journeyDay } from './time';

export interface Region {
  name: string;
  /** First and last journey day. */
  from: number;
  to: number;
  blurb: string;
}

export const REGIONS: readonly Region[] = [
  { name: 'Sound Garden', from: 1, to: 7, blurb: 'Pinyin, tones and your first words.' },
  { name: 'Market Street', from: 8, to: 13, blurb: 'Introductions, food and prices.' },
  { name: 'Campus', from: 14, to: 19, blurb: 'Classes, directions and shopping.' },
  { name: 'Tea House', from: 20, to: 25, blurb: 'Plans, travel and everyday chat.' },
  { name: 'Night Train', from: 26, to: 30, blurb: 'Health, friends and keeping in touch.' },
];

export type NodeStatus = 'done' | 'missed' | 'today' | 'locked';

export interface JourneyNode {
  day: number;
  region: string;
  status: NodeStatus;
  stars: 0 | 1 | 2 | 3;
  xp: number;
  wordsLearned: number;
  /** New words planned for the day. */
  wordsPlanned: number;
}

/**
 * ★ studied that day · ★★ daily goal met · ★★★ goal met and the day's new
 * words learned (bootcamp days: that day's test passed instead).
 */
export function journeyNodes(
  state: Pick<DerivedState, 'learned' | 'startDay' | 'effective' | 'dayOf'>,
  today: number,
  perDay: number,
  totalWords: number,
): JourneyNode[] {
  const start = state.startDay ?? today;
  const current = journeyDay(today, start);
  const { xpByDay } = summarize(state.effective, state.dayOf, today);
  const boot = bootcampStatus(state.effective);
  const learnedOn = new Map<number, number>();
  for (const w of state.learned.values())
    learnedOn.set(w.learnedDay, (learnedOn.get(w.learnedDay) ?? 0) + 1);
  const learnedTotal = state.learned.size;

  return Array.from({ length: PLAN.days }, (_, i) => {
    const day = i + 1;
    const studyDay = start + i;
    const xp = xpByDay.get(studyDay) ?? 0;
    const wordsLearned = learnedOn.get(studyDay) ?? 0;
    const wordsPlanned =
      plannedWords(day, perDay, totalWords) - plannedWords(day - 1, perDay, totalWords);
    const fullDay =
      day <= PLAN.bootcampDays
        ? boot.passed.has(day)
        : wordsLearned >= wordsPlanned || learnedTotal >= totalWords;
    const stars: JourneyNode['stars'] = xp <= 0 ? 0 : xp < DAILY_GOAL_XP ? 1 : fullDay ? 3 : 2;
    const status: NodeStatus =
      day > current ? 'locked' : day === current ? 'today' : stars > 0 ? 'done' : 'missed';
    const region = REGIONS.find((r) => day >= r.from && day <= r.to)!.name;
    return {
      day,
      region,
      status,
      stars: status === 'locked' ? 0 : stars,
      xp,
      wordsLearned,
      wordsPlanned,
    };
  });
}
