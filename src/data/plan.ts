/**
 * The 30-day plan (option b): a light week-1 bootcamp, then a steady pace.
 * The app may change the pace in settings; these are the defaults the data
 * pipeline uses to suggest a day for each word.
 */
export const PLAN = {
  days: 30,
  bootcampDays: 7,
  bootcampWordsPerDay: 13,
  wordsPerDay: 33,
} as const;

/** Total words the default plan covers in 30 days (91 + 23 × 33 = 850). */
export const PLAN_TOTAL_WORDS =
  PLAN.bootcampDays * PLAN.bootcampWordsPerDay + (PLAN.days - PLAN.bootcampDays) * PLAN.wordsPerDay;

/** Suggested study day (1-based) for the word at learn-order index `i` (0-based). */
export function suggestedDay(i: number, plan: typeof PLAN = PLAN): number {
  const bootcampTotal = plan.bootcampDays * plan.bootcampWordsPerDay;
  if (i < bootcampTotal) return Math.floor(i / plan.bootcampWordsPerDay) + 1;
  return plan.bootcampDays + 1 + Math.floor((i - bootcampTotal) / plan.wordsPerDay);
}

/** Learn-order index of the first word taught on `day` (inverse of suggestedDay). */
export function firstIndexOfDay(day: number, plan: typeof PLAN = PLAN): number {
  const bootcampTotal = plan.bootcampDays * plan.bootcampWordsPerDay;
  if (day <= plan.bootcampDays) return (day - 1) * plan.bootcampWordsPerDay;
  return bootcampTotal + (day - plan.bootcampDays - 1) * plan.wordsPerDay;
}
