/**
 * Export and import of progress as a JSON file. Import validates the file,
 * shows a preview, and the caller backs up current progress before replacing
 * it. Loaded lazily (it pulls in zod), so it isn't in the initial bundle.
 */
import { z } from 'zod';
import { EVENT_SCHEMA_VERSION, type ProgressEvent } from '../srs/events';
import { migrateEvents } from './migrations';
import { DEFAULT_SETTINGS, legacyPinyinMode, type Settings } from './settings';

export const EXPORT_APP = 'mandarin-sprint';
/** Version of the export file wrapper (separate from the event format). */
export const EXPORT_FORMAT = 1;
/** Refuse files bigger than this (a 30-day log is well under 5 MB). */
export const MAX_IMPORT_BYTES = 50 * 1024 * 1024;

const id = z.string().min(1).max(64);
const at = z.number().int().nonnegative();
const base = { id, at };

const rating = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]);
const ms = z.number().nonnegative().optional();

export const EventSchema = z.discriminatedUnion('type', [
  z.object({ ...base, type: z.literal('learned'), wordId: z.string().regex(/^w\d{4}$/) }),
  z.object({ ...base, type: z.literal('review'), cardId: z.string().min(3).max(80), rating, ms }),
  z.object({ ...base, type: z.literal('undo'), targetId: id }),
  z.object({
    ...base,
    type: z.enum(['suspend', 'unsuspend', 'bury']),
    cardId: z.string().min(3).max(80),
  }),
  z.object({
    ...base,
    type: z.literal('activity'),
    kind: z.enum([
      'bootcamp',
      'tone-drill',
      'listening',
      'shadowing',
      'speaking',
      'mission',
      'reading',
      'exercise',
      'conversation',
    ]),
    ref: z.string().max(80).optional(),
    score: z.number().min(0).max(1).optional(),
    ms,
    detail: z
      .record(z.string(), z.tuple([z.number().int().nonnegative(), z.number().int().nonnegative()]))
      .optional(),
  }),
]);

const SettingsSchema = z
  .object({
    theme: z.enum(['dark', 'light']),
    masterVolume: z.number().min(0).max(1),
    sfxVolume: z.number().min(0).max(1),
    voiceVolume: z.number().min(0).max(1),
    muted: z.boolean(),
    voiceURI: z.string().nullable(),
    slowRate: z.number().min(0.3).max(1),
    pinyinMode: z.enum(['always', 'answer', 'never']),
    showToneNumbers: z.boolean(),
    newWordsPerDay: z.number().int().min(5).max(60),
    targetRetention: z.number().min(0.7).max(0.97),
    pitchLowHz: z.number().min(40).max(600).nullable(),
    pitchHighHz: z.number().min(40).max(1000).nullable(),
    knownLanguages: z.array(z.string().max(8)).max(20),
    sessionMinutes: z.union([z.literal(15), z.literal(30), z.literal(45)]),
    useRecognition: z.boolean(),
    pauseWriting: z.boolean(),
    lessons: z.boolean(),
    exerciseReviews: z.enum(['off', 'some', 'all']),
  })
  .partial();

const WrapperSchema = z.object({
  app: z.literal(EXPORT_APP),
  format: z.number().int().positive(),
  eventSchema: z.number().int().positive(),
  exportedAt: z.number(),
  events: z.array(z.unknown()),
  settings: z.record(z.string(), z.unknown()).optional(),
});

export interface ExportFile {
  app: typeof EXPORT_APP;
  format: number;
  eventSchema: number;
  exportedAt: number;
  events: ProgressEvent[];
  settings: Settings;
}

export function buildExport(
  events: readonly ProgressEvent[],
  settings: Settings,
  now = Date.now(),
): ExportFile {
  return {
    app: EXPORT_APP,
    format: EXPORT_FORMAT,
    eventSchema: EVENT_SCHEMA_VERSION,
    exportedAt: now,
    events: [...events],
    settings,
  };
}

export function exportFileName(now = Date.now()): string {
  const d = new Date(now);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `mandarin-sprint-progress-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;
}

export interface ImportSummary {
  events: number;
  wordsLearned: number;
  reviews: number;
  activities: number;
  firstAt: number | null;
  lastAt: number | null;
  exportedAt: number;
  studyDays: number;
}

export type ImportResult =
  | {
      ok: true;
      events: ProgressEvent[];
      settings: Partial<Settings> | null;
      summary: ImportSummary;
      warnings: string[];
    }
  | { ok: false; error: string };

const MAX_ERRORS = 5;

/** Parses and validates an export file. Never throws. */
export function parseImport(text: string): ImportResult {
  if (text.length > MAX_IMPORT_BYTES)
    return { ok: false, error: 'That file is too large to be a progress export.' };
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return {
      ok: false,
      error: 'That file isn’t valid JSON. Choose a file exported from Mandarin Sprint.',
    };
  }
  const wrapper = WrapperSchema.safeParse(json);
  if (!wrapper.success) {
    return { ok: false, error: 'That file isn’t a Mandarin Sprint progress export.' };
  }
  const w = wrapper.data;
  if (w.format > EXPORT_FORMAT || w.eventSchema > EVENT_SCHEMA_VERSION) {
    return {
      ok: false,
      error:
        'This export was made by a newer version of the app. Reload the app to update, then try again.',
    };
  }

  let raw: unknown[];
  try {
    raw = migrateEvents(w.events, w.eventSchema);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }

  const events: ProgressEvent[] = [];
  const errors: string[] = [];
  raw.forEach((ev, i) => {
    const r = EventSchema.safeParse(ev);
    if (r.success) events.push(r.data as ProgressEvent);
    else if (errors.length < MAX_ERRORS)
      errors.push(`entry ${i + 1}: ${r.error.issues[0]?.message ?? 'invalid'}`);
  });
  if (raw.length && events.length < raw.length) {
    return {
      ok: false,
      error: `${raw.length - events.length} of ${raw.length} entries are invalid (${errors.join('; ')}). Nothing was imported.`,
    };
  }

  const warnings: string[] = [];
  const seen = new Set<string>();
  const unique = events.filter((e) => (seen.has(e.id) ? false : (seen.add(e.id), true)));
  if (unique.length < events.length)
    warnings.push(`${events.length - unique.length} duplicate entries were skipped.`);
  unique.sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));

  let settings: Partial<Settings> | null = null;
  if (w.settings) {
    // Keep only known, valid settings; drop anything else.
    const known: Record<string, unknown> = Object.fromEntries(
      Object.entries(w.settings).filter(([k]) => k in DEFAULT_SETTINGS),
    );
    // Files from before pinyinMode had two pinyin switches.
    const legacy = legacyPinyinMode(w.settings);
    if (legacy && !('pinyinMode' in known)) known.pinyinMode = legacy;
    const s = SettingsSchema.safeParse(known);
    if (s.success) settings = s.data as Partial<Settings>;
    else warnings.push('Settings in the file were invalid and will be ignored.');
  }

  return {
    ok: true,
    events: unique,
    settings,
    summary: summarizeEvents(unique, w.exportedAt),
    warnings,
  };
}

export function summarizeEvents(
  events: readonly ProgressEvent[],
  exportedAt: number,
): ImportSummary {
  const days = new Set<string>();
  let wordsLearned = 0;
  let reviews = 0;
  let activities = 0;
  for (const e of events) {
    if (e.type === 'learned') wordsLearned++;
    else if (e.type === 'review') reviews++;
    else if (e.type === 'activity') activities++;
    if (e.type !== 'undo') days.add(new Date(e.at).toDateString());
  }
  return {
    events: events.length,
    wordsLearned,
    reviews,
    activities,
    firstAt: events[0]?.at ?? null,
    lastAt: events.at(-1)?.at ?? null,
    exportedAt,
    studyDays: days.size,
  };
}

export { exportReminderDue, EXPORT_REMINDER_DAYS } from './exportReminder';
