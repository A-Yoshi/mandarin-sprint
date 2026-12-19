import { useState } from 'react';
import { exportReminderDue } from '../../state/exportReminder';
import { exportProgress } from '../../state/exportProgress';
import { useProgress } from '../../state/progress';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';

/** Weekly nudge to download a backup of progress. */
export function ExportReminder() {
  const events = useProgress((s) => s.events);
  const lastExportAt = useProgress((s) => s.lastExportAt);
  const snoozedAt = useProgress((s) => s.exportSnoozedAt);
  const snooze = useProgress((s) => s.snoozeExportReminder);
  const status = useProgress((s) => s.status);
  const [now] = useState(() => Date.now());
  if (status !== 'ready') return null;
  const due = exportReminderDue({
    now,
    lastExportAt,
    snoozedAt,
    firstEventAt: events[0]?.at,
  });
  if (!due) return null;
  return (
    <Card role="region" aria-label="Backup reminder">
      <p style={{ margin: 0 }}>
        <strong>Back up your progress?</strong> It’s been a week. An export keeps your progress safe
        if browser data is cleared.
      </p>
      <div
        style={{
          display: 'flex',
          gap: 'var(--space-2)',
          marginTop: 'var(--space-3)',
          flexWrap: 'wrap',
        }}
      >
        <Button variant="secondary" onClick={() => void exportProgress()}>
          Export now
        </Button>
        <Button variant="ghost" onClick={() => void snooze()}>
          Remind me next week
        </Button>
      </div>
    </Card>
  );
}
