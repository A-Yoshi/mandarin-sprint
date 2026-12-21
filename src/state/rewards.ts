/**
 * Everything the journey, achievements and stats need, derived in one place
 * from the learner's state and the course data.
 */
import { useMemo } from 'react';
import { useNow } from '../app/useNow';
import { useDataset } from '../data/load';
import type { Word } from '../data/schema';
import { patternKey, TONE_PAIRS } from '../lib/tones';
import {
  achievementStatus,
  MASTERY_RATE,
  MASTERY_TRIES,
  type AchievementInput,
  type AchievementStatus,
} from '../srs/achievements';
import type { DerivedState } from '../srs/engine';
import { bootcampStatus, toneAccuracy } from '../srs/practice';
import { summarize, type ProgressSummary } from '../srs/progress';
import { finished, rememberedWords } from '../srs/stats';
import { useStudy } from './study';

/** Characters in the words learned so far. */
export function knownCharacters(
  state: Pick<DerivedState, 'learned'>,
  wordsById: ReadonlyMap<string, Pick<Word, 'characters'>>,
): Set<string> {
  const out = new Set<string>();
  for (const id of state.learned.keys())
    for (const ch of wordsById.get(id)?.characters ?? []) out.add(ch);
  return out;
}

export function achievementInput(args: {
  state: DerivedState;
  summary: ProgressSummary;
  wordsById: ReadonlyMap<string, Pick<Word, 'characters'>>;
  missionsTotal: number;
  passagesTotal: number;
}): AchievementInput {
  const { state, summary } = args;
  const tones = toneAccuracy(state.effective);
  const tonePairsMastered = TONE_PAIRS.filter((p) => {
    const a = tones.get(patternKey(p));
    return !!a && a.total >= MASTERY_TRIES && a.correct / a.total >= MASTERY_RATE;
  }).length;
  return {
    wordsLearned: state.learned.size,
    wordsRemembered: rememberedWords(state).size,
    totalWords: args.wordsById.size,
    charactersKnown: knownCharacters(state, args.wordsById).size,
    bootcampPassed: bootcampStatus(state.effective).passed.size,
    tonePairsMastered,
    missionsDone: finished(state.effective, 'mission').size,
    missionsTotal: args.missionsTotal,
    passagesDone: finished(state.effective, 'reading').size,
    passagesTotal: args.passagesTotal,
    bestStreak: summary.bestStreak,
    level: summary.level.level,
  };
}

export type RewardsData =
  | { status: 'loading' }
  | { status: 'error'; error: string }
  | {
      status: 'ready';
      state: DerivedState;
      today: number;
      summary: ProgressSummary;
      input: AchievementInput;
      achievements: AchievementStatus[];
      wordsById: ReadonlyMap<string, Word>;
    };

/** Study state plus XP summary and achievements (needs missions and passages loaded). */
export function useRewards(): RewardsData {
  const study = useStudy();
  const now = useNow();
  const words = useDataset('words');
  const missions = useDataset('missions');
  const passages = useDataset('passages');
  const state = study.status === 'ready' ? study.state : null;
  const wordsById = useMemo(
    () => (words.status === 'ready' ? new Map(words.data.map((w) => [w.id, w])) : null),
    [words],
  );
  const missionsTotal = missions.status === 'ready' ? missions.data.length : null;
  const passagesTotal = passages.status === 'ready' ? passages.data.length : null;
  const today = state ? state.dayOf(now) : null;

  const derived = useMemo(() => {
    if (!state || !wordsById || missionsTotal === null || passagesTotal === null || today === null)
      return null;
    const summary = summarize(state.effective, state.dayOf, today);
    const input = achievementInput({ state, summary, wordsById, missionsTotal, passagesTotal });
    return { summary, input, achievements: achievementStatus(input) };
  }, [state, wordsById, missionsTotal, passagesTotal, today]);

  if (study.status === 'error') return { status: 'error', error: study.error };
  for (const d of [missions, passages])
    if (d.status === 'error') return { status: 'error', error: d.error };
  if (!state || !derived || !wordsById || today === null) return { status: 'loading' };
  return { status: 'ready', state, today, wordsById, ...derived };
}
