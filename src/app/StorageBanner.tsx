import { useProgress } from '../state/progress';

/** Tells the learner when progress can't be loaded or saved, instead of failing silently. */
export function StorageBanner() {
  const status = useProgress((s) => s.status);
  const error = useProgress((s) => s.error);
  const saveError = useProgress((s) => s.saveError);
  if (status === 'error') {
    return (
      <div role="alert" className="storage-banner">
        Your progress couldn’t be loaded: {error} Private browsing or blocked storage can cause
        this.
      </div>
    );
  }
  if (saveError) {
    return (
      <div role="alert" className="storage-banner">
        Your last answer couldn’t be saved ({saveError}). Export your progress from Settings to be
        safe.
      </div>
    );
  }
  return null;
}
