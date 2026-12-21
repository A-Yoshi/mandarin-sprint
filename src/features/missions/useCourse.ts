import { useMemo } from 'react';
import { useDataset } from '../../data/load';
import type { Mission, Passage, Word } from '../../data/schema';
import type { PinyinDict } from '../../lib/hanziPinyin';
import type { DerivedState } from '../../srs/engine';
import { useStudy } from '../../state/study';

export type CourseData<T> =
  | { status: 'loading' }
  | { status: 'error'; error: string }
  | {
      status: 'ready';
      items: T[];
      state: DerivedState;
      wordsById: ReadonlyMap<string, Word>;
      wordsByText: ReadonlyMap<string, Word>;
      dict: PinyinDict;
    };

/** Missions or passages, plus the learner's state and word lookups. */
export function useCourse<K extends 'missions' | 'passages'>(
  name: K,
): CourseData<K extends 'missions' ? Mission : Passage> {
  const study = useStudy();
  const items = useDataset(name);
  const words = useDataset('words');
  const characters = useDataset('characters');
  const lookups = useMemo(() => {
    if (words.status !== 'ready' || characters.status !== 'ready') return null;
    return {
      wordsById: new Map(words.data.map((w) => [w.id, w])),
      wordsByText: new Map(words.data.map((w) => [w.simplified, w])),
      dict: {
        words: new Map(words.data.map((w) => [w.simplified, w.pinyin])),
        chars: new Map(characters.data.map((c) => [c.char, c.pinyin[0] ?? ''])),
      },
    };
  }, [words, characters]);

  if (study.status === 'error') return { status: 'error', error: study.error };
  for (const d of [items, words, characters])
    if (d.status === 'error') return { status: 'error', error: d.error };
  if (study.status !== 'ready' || items.status !== 'ready' || !lookups)
    return { status: 'loading' };
  return {
    status: 'ready',
    items: items.data as (K extends 'missions' ? Mission : Passage)[],
    state: study.state,
    ...lookups,
  };
}
