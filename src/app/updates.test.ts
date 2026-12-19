import { isNewer, useUpdates } from './updates';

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
