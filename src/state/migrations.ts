/**
 * Event-format migrations. Each function upgrades events from version N to
 * N+1. Add a step when EVENT_SCHEMA_VERSION goes up; never change old steps,
 * because old exports and old databases must keep upgrading the same way.
 */
import { EVENT_SCHEMA_VERSION, type ProgressEvent } from '../srs/events';

type Step = (events: unknown[]) => unknown[];

/** MIGRATIONS[n] upgrades version n to n+1. Version 1 is the first. */
export const MIGRATIONS: Record<number, Step> = {};

export function migrateEvents(
  events: unknown[],
  from: number,
  steps: Record<number, Step> = MIGRATIONS,
  to: number = EVENT_SCHEMA_VERSION,
): ProgressEvent[] {
  if (from > to) throw new Error(`Can't downgrade progress from format ${from} to ${to}.`);
  let out = events;
  for (let v = from; v < to; v++) {
    const step = steps[v];
    if (!step) throw new Error(`No migration from progress format ${v} to ${v + 1}.`);
    out = step(out);
  }
  return out as ProgressEvent[];
}
