import { useEffect, useId, useRef, useState } from 'react';
import type { ImportResult } from '../../state/backup';
import type { BackupRecord } from '../../state/db';
import { useProgress } from '../../state/progress';
import { exportProgress } from '../../state/exportProgress';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Modal } from '../../ui/Modal';
import { toast } from '../../ui/toast';
import styles from './SettingsPage.module.css';

const fmt = (ms: number | null | undefined) =>
  ms ? new Date(ms).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—';

export function ProgressSection() {
  const status = useProgress((s) => s.status);
  const events = useProgress((s) => s.events);
  const lastExportAt = useProgress((s) => s.lastExportAt);
  const replaceAll = useProgress((s) => s.replaceAll);
  const restoreBackup = useProgress((s) => s.restoreBackup);
  const listBackups = useProgress((s) => s.backups);
  const fileRef = useRef<HTMLInputElement>(null);
  const fileId = useId();
  const [preview, setPreview] = useState<ImportResult | null>(null);
  const [applySettings, setApplySettings] = useState(true);
  const [busy, setBusy] = useState(false);
  const [backups, setBackups] = useState<BackupRecord[]>([]);
  const [restoring, setRestoring] = useState<BackupRecord | null>(null);

  useEffect(() => {
    if (status !== 'ready') return;
    let live = true;
    void listBackups().then((b) => live && setBackups(b));
    return () => {
      live = false;
    };
  }, [status, listBackups, events]);

  async function onFile(file: File | undefined) {
    if (!file) return;
    const [{ parseImport }, text] = await Promise.all([import('../../state/backup'), file.text()]);
    setPreview(parseImport(text));
    setApplySettings(true);
    if (fileRef.current) fileRef.current.value = '';
  }

  async function confirmImport() {
    if (!preview?.ok) return;
    setBusy(true);
    try {
      await replaceAll(preview.events, applySettings ? preview.settings : null);
      toast('Progress imported. Your previous progress was backed up.');
      setPreview(null);
    } catch (e) {
      toast(`Import failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  }

  async function confirmRestore() {
    if (!restoring?.id) return;
    setBusy(true);
    try {
      await restoreBackup(restoring.id);
      toast('Backup restored. Your progress before restoring was backed up too.');
      setRestoring(null);
    } catch (e) {
      toast(`Restore failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  }

  const ready = status === 'ready';

  return (
    <Card className={styles.section} aria-labelledby="set-progress">
      <h2 id="set-progress" className={styles.sectionTitle}>
        Your progress
      </h2>
      <p className={styles.hint} style={{ margin: 0 }}>
        Progress is saved in this browser after every answer. Export it now and then: clearing
        browser data deletes it, and an export lets you move to another device.
      </p>
      <dl className={styles.facts}>
        <div>
          <dt>Saved actions</dt>
          <dd data-testid="event-count">{ready ? events.length : '…'}</dd>
        </div>
        <div>
          <dt>Last export</dt>
          <dd>{fmt(lastExportAt)}</dd>
        </div>
      </dl>
      <div className={styles.actions}>
        <Button variant="secondary" disabled={!ready} onClick={() => void exportProgress()}>
          Export progress
        </Button>
        <Button variant="secondary" disabled={!ready} onClick={() => fileRef.current?.click()}>
          Import progress…
        </Button>
        <label htmlFor={fileId} className="visually-hidden">
          Progress file to import
        </label>
        <input
          id={fileId}
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => void onFile(e.target.files?.[0])}
        />
      </div>

      {backups.length > 0 && (
        <details>
          <summary className={styles.summary}>Automatic backups ({backups.length})</summary>
          <ul className={styles.backups}>
            {backups.map((b) => (
              <li key={b.id}>
                <span>
                  {fmt(b.createdAt)} · {b.eventCount} actions ·{' '}
                  {b.reason === 'before-import'
                    ? 'before an import'
                    : b.reason === 'before-migration'
                      ? 'before an update'
                      : 'manual'}
                </span>
                <Button size="sm" variant="ghost" onClick={() => setRestoring(b)}>
                  Restore
                </Button>
              </li>
            ))}
          </ul>
        </details>
      )}

      <Modal open={preview !== null} title="Import progress" onClose={() => setPreview(null)}>
        {preview && !preview.ok && (
          <>
            <p role="alert">{preview.error}</p>
            <Button onClick={() => setPreview(null)}>OK</Button>
          </>
        )}
        {preview?.ok && (
          <div className={styles.section}>
            <p style={{ margin: 0 }}>This file contains:</p>
            <dl className={styles.facts}>
              <div>
                <dt>Words learned</dt>
                <dd>{preview.summary.wordsLearned}</dd>
              </div>
              <div>
                <dt>Reviews</dt>
                <dd>{preview.summary.reviews}</dd>
              </div>
              <div>
                <dt>Study days</dt>
                <dd>{preview.summary.studyDays}</dd>
              </div>
              <div>
                <dt>Exported</dt>
                <dd>{fmt(preview.summary.exportedAt)}</dd>
              </div>
              <div>
                <dt>Last activity</dt>
                <dd>{fmt(preview.summary.lastAt)}</dd>
              </div>
            </dl>
            {preview.warnings.map((w) => (
              <p key={w} className={styles.hint} style={{ margin: 0 }}>
                {w}
              </p>
            ))}
            {preview.settings && (
              <label className={styles.inline}>
                <input
                  type="checkbox"
                  className={styles.check}
                  checked={applySettings}
                  onChange={(e) => setApplySettings(e.target.checked)}
                />
                Also use the settings from this file
              </label>
            )}
            <p className={styles.warnText}>
              This replaces the progress in this browser ({events.length} actions). It’s backed up
              first, so you can restore it from “Automatic backups”.
            </p>
            <div className={styles.actions}>
              <Button disabled={busy} onClick={() => void confirmImport()}>
                Replace my progress
              </Button>
              <Button variant="ghost" onClick={() => setPreview(null)}>
                Cancel
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={restoring !== null} title="Restore backup" onClose={() => setRestoring(null)}>
        {restoring && (
          <div className={styles.section}>
            <p style={{ margin: 0 }}>
              Restore the backup from {fmt(restoring.createdAt)} ({restoring.eventCount} actions)?
              Your current progress is backed up first.
            </p>
            <div className={styles.actions}>
              <Button disabled={busy} onClick={() => void confirmRestore()}>
                Restore
              </Button>
              <Button variant="ghost" onClick={() => setRestoring(null)}>
                Cancel
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </Card>
  );
}
