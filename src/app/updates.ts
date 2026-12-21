import { create } from 'zustand';

/** The build this page came from (see vite.config.ts). */
export const CURRENT_VERSION = import.meta.env.VITE_UPDATED_AT ?? '';

const versionUrl = () => `${import.meta.env.BASE_URL}version.json?t=${Date.now()}`;

/** Is `latest` a newer build than `current`? Both are ISO times. */
export function isNewer(latest: string | undefined, current: string): boolean {
  if (!latest || !current) return false;
  const a = Date.parse(latest);
  const b = Date.parse(current);
  return Number.isFinite(a) && Number.isFinite(b) && a > b;
}

interface UpdateStore {
  /** The newer build's time, once one is found. */
  available: string | null;
  checking: boolean;
  lastCheck: number;
  /** Asks the server, skipping every cache. Resolves to whether an update exists. */
  check: () => Promise<boolean>;
}

export const useUpdates = create<UpdateStore>((set, get) => ({
  available: null,
  checking: false,
  lastCheck: 0,
  check: async () => {
    if (get().checking) return get().available !== null;
    set({ checking: true, lastCheck: Date.now() });
    // Also ask the service worker to look for a new version (it reports
    // back through registerServiceWorker's onNeedRefresh).
    void navigator.serviceWorker
      ?.getRegistration()
      .then((reg) => reg?.update())
      .catch(() => undefined);
    try {
      const res = await fetch(versionUrl(), { cache: 'no-store' });
      if (!res.ok) return false;
      const data = (await res.json()) as { updatedAt?: string };
      const newer = isNewer(data.updatedAt, CURRENT_VERSION);
      if (newer) set({ available: data.updatedAt ?? null });
      return newer;
    } catch {
      return false; // offline: try again later
    } finally {
      set({ checking: false });
    }
  },
}));

/**
 * Registers the offline service worker (production only). A new version
 * waits instead of taking over, and shows the update banner; the learner's
 * Reload hands over to it.
 */
export async function registerServiceWorker(): Promise<void> {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  try {
    const { registerSW } = await import('virtual:pwa-register');
    registerSW({
      immediate: true,
      onNeedRefresh: () =>
        useUpdates.setState((s) => ({ available: s.available ?? new Date().toISOString() })),
    });
  } catch {
    // No service worker (private mode, old browser): the app still works online.
  }
}

/** Waits for `worker` to take over the page, or gives up after `ms`. */
function activate(worker: ServiceWorker, ms = 4000): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      navigator.serviceWorker.removeEventListener('controllerchange', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    navigator.serviceWorker.addEventListener('controllerchange', done);
    worker.postMessage({ type: 'SKIP_WAITING' });
  });
}

/** Waits until a new worker has finished installing (or failed), up to `ms`. */
function installed(worker: ServiceWorker, ms = 10_000): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      worker.removeEventListener('statechange', onChange);
      resolve();
    };
    const onChange = () => {
      if (worker.state !== 'installing') done();
    };
    const timer = setTimeout(done, ms);
    worker.addEventListener('statechange', onChange);
  });
}

/**
 * Hands over to the newest service worker. If none is waiting (it hasn't
 * seen the new build yet), removes this app's worker and its copy of the
 * app, so the reload below comes from the network. Progress lives in
 * IndexedDB, which this never touches; only caches named for this app go.
 */
export async function handOverServiceWorker(): Promise<void> {
  const sw = navigator.serviceWorker as ServiceWorkerContainer | undefined;
  const reg = await sw?.getRegistration().catch(() => undefined);
  if (!reg) return;
  try {
    await reg.update();
  } catch {
    // Offline: fall through to the clean-up below.
  }
  const installing = reg.installing;
  if (installing && !reg.waiting) await installed(installing);
  if (reg.waiting) {
    await activate(reg.waiting);
    return;
  }
  await reg.unregister().catch(() => false);
  if (typeof caches === 'undefined') return;
  const keys = await caches.keys().catch(() => [] as string[]);
  await Promise.all(
    keys
      .filter((k) => k.startsWith('mandarin-sprint') && k.includes('precache'))
      .map((k) => caches.delete(k)),
  );
}

/**
 * Loads the newest build. Progress is already saved in IndexedDB, so nothing
 * is lost. The page is fetched once with the cache bypassed (refreshing the
 * copy the home-screen app reopens), then opened at a new URL so the browser
 * can't hand back the old page.
 */
export async function reloadToLatest(version: string | null): Promise<void> {
  const { pathname, hash } = window.location;
  try {
    await handOverServiceWorker();
  } catch {
    // Carry on: the reload below still fetches what it can.
  }
  try {
    await fetch(pathname, { cache: 'reload' });
  } catch {
    // Offline or blocked: the new URL below still forces a fresh load.
  }
  const v = encodeURIComponent(version ?? String(Date.now()));
  window.location.replace(`${pathname}?v=${v}${hash}`);
}
