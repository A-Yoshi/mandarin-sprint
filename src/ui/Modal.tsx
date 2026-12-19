import { useEffect, useId, useRef } from 'react';
import { Button } from './Button';
import styles from './Modal.module.css';

export interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

/** Native <dialog>: focus trapping, Esc to close and inert background for free. */
export function Modal({ open, title, onClose, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal?.();
    if (!open && d.open) d.close?.();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className={styles.header}>
        <h2 id={titleId} style={{ fontSize: 'var(--text-lg)' }}>
          {title}
        </h2>
        <Button variant="ghost" size="sm" iconOnly aria-label="Close" onClick={onClose}>
          ✕
        </Button>
      </div>
      <div className={styles.body}>{open && children}</div>
    </dialog>
  );
}
