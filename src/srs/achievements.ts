/**
 * Badges for meaningful milestones. Each is a pure check on numbers derived
 * from the event log, so they are recalculated after an import.
 */
export interface AchievementInput {
  wordsLearned: number;
  /** Words recalled on a later day and not lapsed since (see rememberedWords). */
  wordsRemembered: number;
  totalWords: number;
  charactersKnown: number;
  bootcampPassed: number;
  /** Tone pairs answered at least MASTERY_TRIES times with MASTERY_RATE accuracy. */
  tonePairsMastered: number;
  missionsDone: number;
  missionsTotal: number;
  passagesDone: number;
  passagesTotal: number;
  bestStreak: number;
  level: number;
}

export const MASTERY_TRIES = 5;
export const MASTERY_RATE = 0.8;

export interface Achievement {
  id: string;
  title: string;
  description: string;
  /** Current value toward the target. */
  progress: (a: AchievementInput) => number;
  target: (a: AchievementInput) => number;
}

const words = (n: number, title: string): Achievement => ({
  id: `words-${n}`,
  title,
  description: `Learn ${n.toLocaleString('en')} words.`,
  progress: (a) => a.wordsLearned,
  target: () => n,
});

const remembered = (n: number, title: string): Achievement => ({
  id: `remembered-${n}`,
  title,
  description: `Remember ${n} words: recalled on a later day, with no lapse since.`,
  progress: (a) => a.wordsRemembered,
  target: () => n,
});

export const ACHIEVEMENTS: readonly Achievement[] = [
  {
    id: 'first-word',
    title: 'First word',
    description: 'Learn your first word.',
    progress: (a) => a.wordsLearned,
    target: () => 1,
  },
  {
    id: 'bootcamp',
    title: 'Sound Garden graduate',
    description: 'Pass all seven bootcamp tests.',
    progress: (a) => a.bootcampPassed,
    target: () => 7,
  },
  {
    id: 'tone-pairs',
    title: 'Tone master',
    description: `Get every one of the 20 tone pairs right ${Math.round(MASTERY_RATE * 100)}% of the time (at least ${MASTERY_TRIES} tries each).`,
    progress: (a) => a.tonePairsMastered,
    target: () => 20,
  },
  words(100, 'First 100 words'),
  words(250, '250 words'),
  words(500, '500 words'),
  remembered(100, 'They stuck: 100'),
  remembered(250, 'They stuck: 250'),
  remembered(500, 'They stuck: 500'),
  {
    id: 'words-plan',
    title: 'Month one',
    description: 'Learn every word in the 30-day plan (850).',
    progress: (a) => a.wordsLearned,
    target: () => 850,
  },
  {
    id: 'words-all',
    title: 'The whole list',
    description: 'Learn all 1,000 words.',
    progress: (a) => a.wordsLearned,
    target: (a) => a.totalWords,
  },
  {
    id: 'chars-100',
    title: '100 characters',
    description: 'Know 100 characters through the words you’ve learned.',
    progress: (a) => a.charactersKnown,
    target: () => 100,
  },
  {
    id: 'chars-500',
    title: '500 characters',
    description: 'Know 500 characters through the words you’ve learned.',
    progress: (a) => a.charactersKnown,
    target: () => 500,
  },
  {
    id: 'first-mission',
    title: 'First conversation',
    description: 'Complete a mission.',
    progress: (a) => a.missionsDone,
    target: () => 1,
  },
  {
    id: 'all-missions',
    title: 'Ready for anything',
    description: 'Complete every mission.',
    progress: (a) => a.missionsDone,
    target: (a) => a.missionsTotal,
  },
  {
    id: 'first-reading',
    title: 'First read',
    description: 'Finish a reading passage.',
    progress: (a) => a.passagesDone,
    target: () => 1,
  },
  {
    id: 'all-reading',
    title: 'Bookworm',
    description: 'Finish every reading passage.',
    progress: (a) => a.passagesDone,
    target: (a) => a.passagesTotal,
  },
  {
    id: 'streak-7',
    title: 'One week',
    description: 'Study 10 minutes or more 7 days in a row.',
    progress: (a) => a.bestStreak,
    target: () => 7,
  },
  {
    id: 'streak-30',
    title: 'Thirty days',
    description: 'Study 10 minutes or more 30 days in a row.',
    progress: (a) => a.bestStreak,
    target: () => 30,
  },
  {
    id: 'level-10',
    title: 'Level 10',
    description: 'Reach level 10.',
    progress: (a) => a.level,
    target: () => 10,
  },
];

export interface AchievementStatus {
  achievement: Achievement;
  earned: boolean;
  progress: number;
  target: number;
}

export function achievementStatus(input: AchievementInput): AchievementStatus[] {
  return ACHIEVEMENTS.map((a) => {
    const target = Math.max(1, a.target(input));
    const progress = Math.min(target, a.progress(input));
    return { achievement: a, earned: progress >= target, progress, target };
  });
}
