/**
 * IndexedDB storage for learning progress. Every action is written as soon as
 * it happens (one event per transaction), so closing the tab never loses work.
 *
 * Stores:
 * - events:  the append-only progress log (keyPath id)
 * - meta:    small key/value records (last export time, schema info, ...)
 * - backups: full snapshots taken automatically before an import or migration
 *
 * DB_VERSION is the IndexedDB structure version; EVENT_SCHEMA_VERSION (in
 * srs/events.ts) is the version of the event format. Both upgrade in place:
 * nothing here ever deletes progress.
 */
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { EVENT_SCHEMA_VERSION, type ProgressEvent } from '../srs/events';
import { migrateEvents } from './migrations';

export const DB_NAME = 'mandarin-sprint';
export const DB_VERSION = 1;
/** Keep this many automatic backups. */
export const MAX_BACKUPS = 5;

export interface Snapshot {
  eventSchema: number;
  events: ProgressEvent[];
  settings?: Record<string, unknown>;
}

export interface BackupRecord extends Snapshot {
  id?: number;
  createdAt: number;
  reason: 'before-import' | 'before-migration' | 'manual';
  eventCount: number;
}

interface MetaValues {
  eventSchema: number;
  lastExportAt: number;
  exportReminderSnoozedAt: number;
}

interface ProgressDB extends DBSchema {
  events: { key: string; value: ProgressEvent; indexes: { at: number } };
  meta: { key: keyof MetaValues; value: { key: keyof MetaValues; value: number } };
  backups: { key: number; value: BackupRecord; indexes: { createdAt: number } };
}

export type Db = IDBPDatabase<ProgressDB>;

export function openProgressDb(name = DB_NAME): Promise<Db> {
  return openDB<ProgressDB>(name, DB_VERSION, {
    upgrade(db, oldVersion) {
      // Each step upgrades from the previous version; add new steps below, never edit old ones.
      if (oldVersion < 1) {
        const events = db.createObjectStore('events', { keyPath: 'id' });
        events.createIndex('at', 'at');
        db.createObjectStore('meta', { keyPath: 'key' });
        const backups = db.createObjectStore('backups', { keyPath: 'id', autoIncrement: true });
        backups.createIndex('createdAt', 'createdAt');
      }
    },
    blocked() {
      // Another tab has an older version open; it will close on versionchange.
    },
  });
}

export async function getMeta<K extends keyof MetaValues>(
  db: Db,
  key: K,
): Promise<MetaValues[K] | undefined> {
  return (await db.get('meta', key))?.value as MetaValues[K] | undefined;
}

export async function setMeta<K extends keyof MetaValues>(
  db: Db,
  key: K,
  value: MetaValues[K],
): Promise<void> {
  await db.put('meta', { key, value });
}

export async function appendEvent(db: Db, e: ProgressEvent): Promise<void> {
  await db.put('events', e);
}

/** All events, oldest first. */
export async function loadEvents(db: Db): Promise<ProgressEvent[]> {
  return db.getAllFromIndex('events', 'at');
}

/**
 * Loads progress and upgrades stored events to the current schema if needed,
 * taking a backup first. Returns the upgraded events.
 */
export async function loadAndMigrate(db: Db): Promise<ProgressEvent[]> {
  const stored = (await getMeta(db, 'eventSchema')) ?? EVENT_SCHEMA_VERSION;
  const events = await loadEvents(db);
  if (stored === EVENT_SCHEMA_VERSION) {
    await setMeta(db, 'eventSchema', EVENT_SCHEMA_VERSION);
    return events;
  }
  if (stored > EVENT_SCHEMA_VERSION) {
    throw new Error(
      `Your saved progress was made by a newer version of the app (format ${stored}). Reload to update.`,
    );
  }
  await addBackup(db, { eventSchema: stored, events }, 'before-migration');
  const migrated = migrateEvents(events as unknown[], stored);
  await replaceEvents(db, migrated);
  return migrated;
}

/** Replaces all events in one transaction (used by import and migrations). */
export async function replaceEvents(db: Db, events: readonly ProgressEvent[]): Promise<void> {
  const tx = db.transaction(['events', 'meta'], 'readwrite');
  const store = tx.objectStore('events');
  await store.clear();
  for (const e of events) void store.put(e);
  void tx.objectStore('meta').put({ key: 'eventSchema', value: EVENT_SCHEMA_VERSION });
  await tx.done;
}

export async function addBackup(
  db: Db,
  snap: Snapshot,
  reason: BackupRecord['reason'],
): Promise<number> {
  const id = await db.add('backups', {
    ...snap,
    createdAt: Date.now(),
    reason,
    eventCount: snap.events.length,
  });
  // Prune the oldest beyond MAX_BACKUPS.
  const keys = await db.getAllKeysFromIndex('backups', 'createdAt');
  const ordered = await Promise.all(keys.map((k) => db.get('backups', k)));
  const sorted = ordered
    .filter((b): b is BackupRecord => !!b)
    .sort((a, b) => a.createdAt - b.createdAt || a.id! - b.id!);
  for (const b of sorted.slice(0, Math.max(0, sorted.length - MAX_BACKUPS)))
    await db.delete('backups', b.id!);
  return id;
}

/** Backups, newest first. */
export async function listBackups(db: Db): Promise<BackupRecord[]> {
  const all = await db.getAll('backups');
  return all.sort((a, b) => b.createdAt - a.createdAt || b.id! - a.id!);
}

export async function getBackup(db: Db, id: number): Promise<BackupRecord | undefined> {
  return db.get('backups', id);
}
