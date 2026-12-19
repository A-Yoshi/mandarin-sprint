import type { ReactNode } from 'react';
import { useDataset, type Datasets } from '../../data/load';
import { Card } from '../../ui/Card';

/** Renders children once the pinyin chart and word list have loaded. */
export function DataGate({
  children,
}: {
  children: (d: Pick<Datasets, 'pinyin' | 'words'>) => ReactNode;
}) {
  const pinyin = useDataset('pinyin');
  const words = useDataset('words');
  if (pinyin.status === 'error' || words.status === 'error') {
    return (
      <Card role="alert">
        Couldn’t load the course data. Check your connection and reload.{' '}
        {pinyin.status === 'error' ? pinyin.error : words.status === 'error' ? words.error : ''}
      </Card>
    );
  }
  if (pinyin.status !== 'ready' || words.status !== 'ready') {
    return (
      <p aria-live="polite" style={{ color: 'var(--text-dim)' }}>
        Loading…
      </p>
    );
  }
  return <>{children({ pinyin: pinyin.data, words: words.data })}</>;
}
