import { useMemo } from 'react';
import { effectiveEvents } from '../srs/engine';
import { bootcampStatus, toneAccuracy } from '../srs/practice';
import { useProgress } from './progress';

/** Events with undos applied, memoized on the log. */
export function useEffectiveEvents() {
  const events = useProgress((s) => s.events);
  return useMemo(() => effectiveEvents(events), [events]);
}

export function useBootcampStatus() {
  const events = useEffectiveEvents();
  return useMemo(() => bootcampStatus(events), [events]);
}

export function useToneAccuracy() {
  const events = useEffectiveEvents();
  return useMemo(() => toneAccuracy(events), [events]);
}
