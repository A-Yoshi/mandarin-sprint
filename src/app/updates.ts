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
 * Loads the newest build. Progress is already saved in IndexedDB, so nothing
 * is lost. The page is fetched once with the cache bypassed (refreshing the
 * copy the home-screen app reopens), then opened at a new URL so the browser
 * can't hand back the old page.
 */
export async function reloadToLatest(version: string | null): Promise<void> {
  const { pathname, hash } = window.location;
  try {
    await fetch(pathname, { cache: 'reload' });
  } catch {
    // Offline or blocked: the new URL below still forces a fresh load.
  }
  const v = encodeURIComponent(version ?? String(Date.now()));
  window.location.replace(`${pathname}?v=${v}${hash}`);
}
