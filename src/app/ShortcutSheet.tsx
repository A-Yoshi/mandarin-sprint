import { Kbd } from '../ui/Kbd';
import { Modal } from '../ui/Modal';

const SHORTCUTS: [string, string][] = [
  ['Space', 'Play audio'],
  ['Shift + Space', 'Play audio slowly'],
  ['Enter', 'Reveal / continue'],
  ['1 2 3 4', 'Rate: Again, Hard, Good, Easy'],
  ['R', 'Record yourself'],
  ['Z', 'Undo last rating'],
  ['M', 'Sound on/off'],
  ['?', 'Show this list'],
];

export function ShortcutSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} title="Keyboard shortcuts" onClose={onClose}>
      <dl style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '10px 16px', margin: 0 }}>
        {SHORTCUTS.map(([key, what]) => (
          <div key={key} style={{ display: 'contents' }}>
            <dt>
              <Kbd>{key}</Kbd>
            </dt>
            <dd style={{ margin: 0, color: 'var(--text-dim)' }}>{what}</dd>
          </div>
        ))}
      </dl>
      <p style={{ color: 'var(--text-faint)', fontSize: 'var(--text-sm)', marginBottom: 0 }}>
        Shortcuts are off while you type in a text field. Some arrive in later phases.
      </p>
    </Modal>
  );
}
