import { toast } from '../ui/toast';
import { useProgress } from './progress';
import { useSettings } from './settings';

/** Downloads the current progress as JSON and records the export time. */
export async function exportProgress(): Promise<void> {
  const { buildExport, exportFileName } = await import('./backup');
  const { events, markExported } = useProgress.getState();
  const settings = useSettings.getState();
  const file = buildExport(events, settings);
  const blob = new Blob([JSON.stringify(file)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = exportFileName();
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  await markExported();
  toast('Progress exported');
}
