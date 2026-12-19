import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { makeEvent, type ProgressEvent } from '../srs/events';
import { buildExport, exportFileName, exportReminderDue, parseImport } from './backup';
import {
  addBackup,
  appendEvent,
  getMeta,
  listBackups,
  loadAndMigrate,
  loadEvents,
  MAX_BACKUPS,
  openProgressDb,
  setMeta,
} from './db';
import { migrateEvents } from './migrations';
import { resetProgressStoreForTests, useProgress } from './progress';
import { DEFAULT_SETTINGS, useSettings } from './settings';

const T = Date.parse('2026-12-20T10:00:00Z');
const sample = (): ProgressEvent[] => [
  makeEvent({ type: 'learned', wordId: 'w0001' }, T),
  makeEvent({ type: 'review', cardId: 'recognition:w0001', rating: 3, ms: 4200 }, T + 1000),
  makeEvent(
    { type: 'activity', kind: 'tone-drill', score: 0.8, detail: { '3-3': [4, 5] } },
    T + 2000,
  ),
  makeEvent({ type: 'bury', cardId: 'listening:w0001' }, T + 3000),
];

beforeEach(() => {
  // A fresh, empty IndexedDB for every test.
  globalThis.indexedDB = new IDBFactory();
  resetProgressStoreForTests();
  useSettings.getState().reset();
});

describe('IndexedDB storage', () => {
  it('saves events and loads them back in time order', async () => {
    const db = await openProgressDb();
    const events = sample();
    for (const e of [...events].reverse()) await appendEvent(db, e);
    expect(await loadEvents(db)).toEqual(events);
    db.close();
    const again = await openProgressDb();
    expect(await loadAndMigrate(again)).toEqual(events);
    expect(await getMeta(again, 'eventSchema')).toBe(1);
  });

  it('keeps only the newest backups', async () => {
    const db = await openProgressDb();
    for (let i = 0; i < MAX_BACKUPS + 3; i++) {
      await addBackup(db, { eventSchema: 1, events: sample().slice(0, (i % 4) + 1) }, 'manual');
    }
    const list = await listBackups(db);
    expect(list).toHaveLength(MAX_BACKUPS);
    expect(list[0]!.id).toBeGreaterThan(list.at(-1)!.id!);
  });

  it('refuses to load progress from a newer app version', async () => {
    const db = await openProgressDb();
    await setMeta(db, 'eventSchema', 99);
    await expect(loadAndMigrate(db)).rejects.toThrow(/newer version/);
  });
});

describe('migrations', () => {
  it('runs each step in order and refuses gaps or downgrades', () => {
    const steps = {
      1: (es: unknown[]) => es.map((e) => ({ ...(e as object), v2: true })),
      2: (es: unknown[]) => es.map((e) => ({ ...(e as object), v3: true })),
    };
    const out = migrateEvents([{ id: 'a' }], 1, steps, 3);
    expect(out).toEqual([{ id: 'a', v2: true, v3: true }]);
    expect(migrateEvents([{ id: 'a' }], 3, steps, 3)).toEqual([{ id: 'a' }]);
    expect(() => migrateEvents([], 1, { 1: steps[1] }, 3)).toThrow(
      /No migration from progress format 2/,
    );
    expect(() => migrateEvents([], 4, steps, 3)).toThrow(/downgrade/);
  });
});

describe('progress store', () => {
  it('saves every action immediately and survives a reload', async () => {
    await useProgress.getState().init();
    const e = await useProgress.getState().record({ type: 'learned', wordId: 'w0002' });
    await useProgress.getState().undo(e.id);
    expect(useProgress.getState().events).toHaveLength(2);
    resetProgressStoreForTests(); // simulate closing the tab
    await useProgress.getState().init();
    const events = useProgress.getState().events;
    expect(events.map((x) => x.type)).toEqual(['learned', 'undo']);
    expect(useProgress.getState().status).toBe('ready');
  });

  it('import replaces progress, applies settings and keeps a backup that can be restored', async () => {
    await useProgress.getState().init();
    await useProgress.getState().record({ type: 'learned', wordId: 'w0009' }, T);
    const before = useProgress.getState().events;

    const imported = sample();
    await useProgress.getState().replaceAll(imported, { theme: 'dark' });
    expect(useProgress.getState().events).toEqual(imported);
    expect(useSettings.getState().theme).toBe('dark');

    const [backup] = await useProgress.getState().backups();
    expect(backup!.reason).toBe('before-import');
    expect(backup!.events).toEqual(before);
    expect(backup!.settings!.theme).toBe('light');

    await useProgress.getState().restoreBackup(backup!.id!);
    expect(useProgress.getState().events).toEqual(before);
    expect(useSettings.getState().theme).toBe('light');
  });

  it('remembers the last export', async () => {
    await useProgress.getState().init();
    await useProgress.getState().markExported(T);
    resetProgressStoreForTests();
    await useProgress.getState().init();
    expect(useProgress.getState().lastExportAt).toBe(T);
  });
});

describe('export / import', () => {
  it('round-trips events and settings exactly', () => {
    const events = sample();
    const file = buildExport(events, { ...DEFAULT_SETTINGS, theme: 'light' }, T + 5000);
    const r = parseImport(JSON.stringify(file));
    if (!r.ok) throw new Error(r.error);
    expect(r.events).toEqual(events);
    expect(r.settings!.theme).toBe('light');
    expect(r.summary).toMatchObject({
      events: 4,
      wordsLearned: 1,
      reviews: 1,
      activities: 1,
      firstAt: T,
      exportedAt: T + 5000,
    });
    expect(r.warnings).toEqual([]);
  });

  it('round-trips through IndexedDB: export → import into a fresh database', async () => {
    await useProgress.getState().init();
    for (const e of sample()) await useProgress.getState().record(e as never, e.at);
    const file = buildExport(useProgress.getState().events, DEFAULT_SETTINGS);
    globalThis.indexedDB = new IDBFactory();
    resetProgressStoreForTests();
    await useProgress.getState().init();
    const r = parseImport(JSON.stringify(file));
    if (!r.ok) throw new Error(r.error);
    await useProgress.getState().replaceAll(r.events, r.settings);
    resetProgressStoreForTests();
    await useProgress.getState().init();
    expect(useProgress.getState().events).toEqual(file.events);
  });

  it('rejects files that are not exports, invalid, or from a newer version', () => {
    expect(parseImport('not json')).toMatchObject({
      ok: false,
      error: expect.stringMatching(/valid JSON/),
    });
    expect(parseImport('{"hello":1}')).toMatchObject({
      ok: false,
      error: expect.stringMatching(/isn’t a Mandarin Sprint/),
    });
    const file = buildExport(sample(), DEFAULT_SETTINGS);
    expect(parseImport(JSON.stringify({ ...file, eventSchema: 99 }))).toMatchObject({
      ok: false,
      error: expect.stringMatching(/newer version/),
    });
    const bad = {
      ...file,
      events: [
        ...file.events,
        { id: 'x', at: 1, type: 'review', cardId: 'recognition:w0001', rating: 7 },
      ],
    };
    const r = parseImport(JSON.stringify(bad));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/1 of 5 entries are invalid.*entry 5.*Nothing was imported/);
  });

  it('skips duplicates and drops unknown or invalid settings with a warning', () => {
    const events = sample();
    const file = {
      ...buildExport([...events, events[0]!], DEFAULT_SETTINGS),
      settings: { theme: 'light', evil: '<script>' },
    };
    const r = parseImport(JSON.stringify(file));
    if (!r.ok) throw new Error(r.error);
    expect(r.events).toHaveLength(4);
    expect(r.settings).toEqual({ theme: 'light' });
    expect(r.warnings[0]).toMatch(/1 duplicate/);
    const r2 = parseImport(JSON.stringify({ ...file, settings: { masterVolume: 9 } }));
    expect(r2.ok && r2.settings).toBe(null);
    expect(r2.ok && r2.warnings.some((w) => /Settings/.test(w))).toBe(true);
  });

  it('names files by date and reminds weekly', () => {
    expect(exportFileName(new Date(2026, 11, 5, 12).getTime())).toBe(
      'mandarin-sprint-progress-2026-12-05.json',
    );
    const day = 86_400_000;
    expect(
      exportReminderDue({
        now: T,
        lastExportAt: undefined,
        snoozedAt: undefined,
        firstEventAt: undefined,
      }),
    ).toBe(false);
    expect(
      exportReminderDue({
        now: T + 6 * day,
        lastExportAt: undefined,
        snoozedAt: undefined,
        firstEventAt: T,
      }),
    ).toBe(false);
    expect(
      exportReminderDue({
        now: T + 7 * day,
        lastExportAt: undefined,
        snoozedAt: undefined,
        firstEventAt: T,
      }),
    ).toBe(true);
    expect(
      exportReminderDue({
        now: T + 8 * day,
        lastExportAt: T + 2 * day,
        snoozedAt: undefined,
        firstEventAt: T,
      }),
    ).toBe(false);
    expect(
      exportReminderDue({
        now: T + 8 * day,
        lastExportAt: undefined,
        snoozedAt: T + 7 * day,
        firstEventAt: T,
      }),
    ).toBe(false);
  });
});
