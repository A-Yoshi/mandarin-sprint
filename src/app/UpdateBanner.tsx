import { useEffect } from 'react';
import { Button } from '../ui/Button';
import { reloadToLatest, useUpdates } from './updates';

const MIN_GAP_MS = 60_000;

/** Checks for a newer build on open and whenever the app comes back to the front. */
export function UpdateBanner() {
  const available = useUpdates((s) => s.available);

  useEffect(() => {
    if (!import.meta.env.PROD) return;
    const maybeCheck = () => {
      const { lastCheck, check } = useUpdates.getState();
      if (document.visibilityState === 'visible' && Date.now() - lastCheck > MIN_GAP_MS) {
        void check();
      }
    };
    maybeCheck();
    document.addEventListener('visibilitychange', maybeCheck);
    return () => document.removeEventListener('visibilitychange', maybeCheck);
  }, []);

  if (!available) return null;
  return (
    <div role="status" className="update-banner">
      <span>A new version is ready. Your progress is saved.</span>
      <Button size="sm" onClick={() => void reloadToLatest(available)}>
        Reload
      </Button>
    </div>
  );
}
