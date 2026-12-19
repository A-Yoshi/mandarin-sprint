import { useToasts } from './toast';
import styles from './ToastRegion.module.css';

/** Toasts are announced politely to screen readers. */
export function ToastRegion() {
  const toasts = useToasts((s) => s.toasts);
  return (
    <div className={styles.region} role="status" aria-live="polite">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={[styles.toast, t.tone === 'reward' && styles.reward].filter(Boolean).join(' ')}
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}
