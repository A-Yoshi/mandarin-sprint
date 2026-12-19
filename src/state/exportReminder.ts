/** Weekly export reminder: due when the last export (or first activity) was 7+ days ago. */
export const EXPORT_REMINDER_DAYS = 7;
export function exportReminderDue(args: {
  now: number;
  lastExportAt: number | undefined;
  snoozedAt: number | undefined;
  firstEventAt: number | undefined;
}): boolean {
  const { now, lastExportAt, snoozedAt, firstEventAt } = args;
  if (firstEventAt === undefined) return false;
  const since = Math.max(lastExportAt ?? firstEventAt, snoozedAt ?? 0);
  return now - since >= EXPORT_REMINDER_DAYS * 86_400_000;
}
