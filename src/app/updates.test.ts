import { handOverServiceWorker, isNewer, useUpdates } from './updates';

describe('isNewer', () => {
  it('is true only for a later build', () => {
    expect(isNewer('2026-12-20T10:00:00Z', '2026-12-19T21:56:43+00:00')).toBe(true);
    expect(isNewer('2026-12-19T21:56:43Z', '2026-12-19T21:56:43+00:00')).toBe(false);
    expect(isNewer('2026-12-18T00:00:00Z', '2026-12-19T00:00:00Z')).toBe(false);
  });

  it('ignores missing or broken values', () => {
    expect(isNewer(undefined, '2026-12-19T00:00:00Z')).toBe(false);
    expect(isNewer('nonsense', '2026-12-19T00:00:00Z')).toBe(false);
    expect(isNewer('2026-12-19T00:00:00Z', '')).toBe(false);
  });
});

describe('useUpdates.check', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    useUpdates.setState({ available: null, checking: false, lastCheck: 0 });
  });

  it('asks the server without the cache and finds nothing when offline', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('offline'));
    vi.stubGlobal('fetch', fetchMock);
    await expect(useUpdates.getState().check()).resolves.toBe(false);
    expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining('version.json?t='), {
      cache: 'no-store',
    });
    expect(useUpdates.getState().available).toBeNull();
  });

  it('records a newer build', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue({ ok: true, json: async () => ({ updatedAt: '2999-01-01T00:00:00Z' }) }),
    );
    // Tests build with VITE_UPDATED_AT set by vite.config.ts.
    await expect(useUpdates.getState().check()).resolves.toBe(true);
    expect(useUpdates.getState().available).toBe('2999-01-01T00:00:00Z');
  });
});

describe('handOverServiceWorker', () => {
  const original = Object.getOwnPropertyDescriptor(navigator, 'serviceWorker');
  afterEach(() => {
    vi.unstubAllGlobals();
    if (original) Object.defineProperty(navigator, 'serviceWorker', original);
    else delete (navigator as { serviceWorker?: unknown }).serviceWorker;
  });

  function stubContainer(reg: unknown) {
    const listeners = new Set<() => void>();
    const container = {
      getRegistration: vi.fn().mockResolvedValue(reg),
      addEventListener: (_: string, fn: () => void) => listeners.add(fn),
      removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
      fire: () => [...listeners].forEach((fn) => fn()),
    };
    Object.defineProperty(navigator, 'serviceWorker', { value: container, configurable: true });
    return container;
  }

  it('activates a waiting worker instead of clearing anything', async () => {
    const container = stubContainer(null);
    const waiting = { postMessage: vi.fn(() => container.fire()) };
    const reg = { update: vi.fn().mockResolvedValue(undefined), waiting, unregister: vi.fn() };
    container.getRegistration.mockResolvedValue(reg);
    const cachesMock = { keys: vi.fn(), delete: vi.fn() };
    vi.stubGlobal('caches', cachesMock);
    await handOverServiceWorker();
    expect(waiting.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
    expect(reg.unregister).not.toHaveBeenCalled();
    expect(cachesMock.delete).not.toHaveBeenCalled();
  });

  it('otherwise unregisters and clears only this app’s precache', async () => {
    const reg = {
      update: vi.fn().mockRejectedValue(new Error('offline')),
      waiting: null,
      installing: null,
      unregister: vi.fn().mockResolvedValue(true),
    };
    stubContainer(reg);
    const cachesMock = {
      keys: vi
        .fn()
        .mockResolvedValue([
          'mandarin-sprint-precache-v2-https://example.test/',
          'mandarin-sprint-fonts',
          'another-app-precache-v2',
        ]),
      delete: vi.fn().mockResolvedValue(true),
    };
    vi.stubGlobal('caches', cachesMock);
    await handOverServiceWorker();
    expect(reg.unregister).toHaveBeenCalled();
    expect(cachesMock.delete.mock.calls).toEqual([
      ['mandarin-sprint-precache-v2-https://example.test/'],
    ]);
  });

  it('does nothing without a service worker', async () => {
    stubContainer(undefined);
    await expect(handOverServiceWorker()).resolves.toBeUndefined();
  });
});
