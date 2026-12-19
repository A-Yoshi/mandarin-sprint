/**
 * Study days. A study day runs from 4 am to 4 am local time (like Anki), so a
 * late-night session still counts for "today". Days are integers (days since
 * 1970-01-01 in local time, shifted by the rollover hour).
 */
export const DAY_MS = 86_400_000;
export const ROLLOVER_HOUR = 4;

/** Minutes to add to UTC to get local time at `ms` (e.g. +60 for CET). */
export function localOffsetMinutes(ms: number): number {
  return -new Date(ms).getTimezoneOffset();
}

/** Study day number for a timestamp. */
export function studyDay(
  ms: number,
  offsetMinutes = localOffsetMinutes(ms),
  rolloverHour = ROLLOVER_HOUR,
): number {
  const local = ms + offsetMinutes * 60_000 - rolloverHour * 3_600_000;
  return Math.floor(local / DAY_MS);
}

/** Timestamp at which a study day starts. */
export function dayStartMs(
  day: number,
  offsetMinutes: number,
  rolloverHour = ROLLOVER_HOUR,
): number {
  return day * DAY_MS + rolloverHour * 3_600_000 - offsetMinutes * 60_000;
}

/** Day of the 30-day journey (1-based) given the first study day. */
export function journeyDay(today: number, startDay: number): number {
  return today - startDay + 1;
}

/** ISO date (YYYY-MM-DD) of a study day, for display and file names. */
export function dayToIso(day: number): string {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}
