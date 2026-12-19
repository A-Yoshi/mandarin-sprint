/**
 * The progress store: the event log in memory, mirrored to IndexedDB. Every
 * call to `record` is saved immediately. Derived state (cards, XP, streaks)
 * is computed from `events` by the SRS engine.
 */
import { create } from 'zustand';
import { makeEvent, type NewEvent, type ProgressEvent } from '../srs/events';
import {
  addBackup,
  getBackup,
  getMeta,
  listBackups,
  loadAndMigrate,
  openProgressDb,
  replaceEvents,
  appendEvent,
  setMeta,
  type BackupRecord,
  type Db,
} from './db';
import { EVENT_SCHEMA_VERSION } from '../srs/events';
import { DEFAULT_SETTINGS, useSettings, type Settings } from './settings';

type Status = 'idle' | 'loading' | 'ready' | 'error';

interface ProgressStore {
  status: Status;
  error: string | null;
  events: ProgressEvent[];
  lastExportAt: number | undefined;
  exportSnoozedAt: number | undefined;
  /** Set when the last save failed (e.g. storage full or private mode). */
  saveError: string | null;
  init: (opts?: { dbName?: string }) => Promise<void>;
  record: (e: NewEvent, at?: number) => Promise<ProgressEvent>;
  /** Undo an event by appending an undo marker (itself saved). */
  undo: (targetId: string) => Promise<void>;
  replaceAll: (events: ProgressEvent[], settings: Partial<Settings> | null) => Promise<number>;
  restoreBackup: (id: number) => Promise<void>;
  backups: () => Promise<BackupRecord[]>;
  markExported: (at?: number) => Promise<void>;
  snoozeExportReminder: (at?: number) => Promise<void>;
}

let db: Db | null = null;
let opening: Promise<void> | null = null;

function requireDb(): Db {
  if (!db) throw new Error('Progress storage is not open yet.');
  return db;
}

const settingsSnapshot = (): Record<string, unknown> => {
  const state = useSettings.getState();
  return Object.fromEntries(
    Object.keys(DEFAULT_SETTINGS).map((k) => [k, state[k as keyof Settings]]),
  );
};

export const useProgress = create<ProgressStore>()((set, get) => ({
  status: 'idle',
  error: null,
  events: [],
  lastExportAt: undefined,
  exportSnoozedAt: undefined,
  saveError: null,

  init: (opts) => {
    if (opening) return opening;
    set({ status: 'loading' });
    opening = (async () => {
      try {
        db = await openProgressDb(opts?.dbName);
        const events = await loadAndMigrate(db);
        const [lastExportAt, exportSnoozedAt] = await Promise.all([
          getMeta(db, 'lastExportAt'),
          getMeta(db, 'exportReminderSnoozedAt'),
        ]);
        set({ status: 'ready', events, lastExportAt, exportSnoozedAt, error: null });
      } catch (e) {
        set({ status: 'error', error: e instanceof Error ? e.message : String(e) });
      }
    })();
    return opening;
  },

  record: async (input, at) => {
    const e = makeEvent(input, at);
    set((s) => ({ events: [...s.events, e] }));
    try {
      await appendEvent(requireDb(), e);
      if (get().saveError) set({ saveError: null });
    } catch (err) {
      set({ saveError: err instanceof Error ? err.message : String(err) });
    }
    return e;
  },

  undo: async (targetId) => {
    await get().record({ type: 'undo', targetId });
  },

  replaceAll: async (events, settings) => {
    const d = requireDb();
    const backupId = await addBackup(
      d,
      { eventSchema: EVENT_SCHEMA_VERSION, events: get().events, settings: settingsSnapshot() },
      'before-import',
    );
    await replaceEvents(d, events);
    if (settings) useSettings.getState().update(settings);
    set({ events: [...events] });
    return backupId;
  },

  restoreBackup: async (id) => {
    const d = requireDb();
    const b = await getBackup(d, id);
    if (!b) throw new Error('That backup no longer exists.');
    const { migrateEvents } = await import('./migrations');
    const events = migrateEvents(b.events as unknown[], b.eventSchema);
    await get().replaceAll(events, (b.settings as Partial<Settings> | undefined) ?? null);
  },

  backups: () => listBackups(requireDb()),

  markExported: async (at = Date.now()) => {
    await setMeta(requireDb(), 'lastExportAt', at);
    set({ lastExportAt: at });
  },

  snoozeExportReminder: async (at = Date.now()) => {
    await setMeta(requireDb(), 'exportReminderSnoozedAt', at);
    set({ exportSnoozedAt: at });
  },
}));

/** For tests: forget the open database so `init` can run again. */
export function resetProgressStoreForTests() {
  db?.close();
  db = null;
  opening = null;
  useProgress.setState({
    status: 'idle',
    error: null,
    events: [],
    lastExportAt: undefined,
    exportSnoozedAt: undefined,
    saveError: null,
  });
}
