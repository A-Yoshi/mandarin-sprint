import { useEffect, useLayoutEffect, useRef } from 'react';

/** True if the event comes from somewhere the user is typing. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const type = (target as HTMLInputElement).type;
    return !['checkbox', 'radio', 'range', 'button', 'submit'].includes(type);
  }
  return false;
}

export interface HotkeyOptions {
  shift?: boolean;
  enabled?: boolean;
}

/**
 * Bind a single key (KeyboardEvent.key, case-insensitive for letters).
 * Ignored while typing and when Ctrl/Alt/Meta are held.
 */
export function useHotkey(
  key: string,
  handler: (e: KeyboardEvent) => void,
  opts: HotkeyOptions = {},
) {
  const ref = useRef(handler);
  useLayoutEffect(() => {
    ref.current = handler;
  });
  const { shift = false, enabled = true } = opts;

  useEffect(() => {
    if (!enabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (isTypingTarget(e.target)) return;
      const match = e.key.length === 1 ? e.key.toLowerCase() === key.toLowerCase() : e.key === key;
      // "?" is produced with Shift on most layouts, so don't require Shift to match.
      if (!match || (key !== '?' && e.shiftKey !== shift)) return;
      e.preventDefault();
      ref.current(e);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [key, shift, enabled]);
}
