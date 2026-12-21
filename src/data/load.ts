/**
 * Loads the static JSON datasets from /data (validated in CI by data:check).
 * Each file is fetched once and cached for the session.
 */
import { useEffect, useState } from 'react';
import type { Character, Mission, Passage, PinyinChart, Sentence, Word } from './schema';

export interface Datasets {
  words: Word[];
  characters: Character[];
  sentences: Sentence[];
  missions: Mission[];
  passages: Passage[];
  pinyin: PinyinChart;
}

export type DatasetName = keyof Datasets;

const cache = new Map<DatasetName, Promise<unknown>>();
const loaded = new Map<DatasetName, unknown>();

export function dataUrl(name: string): string {
  return `${import.meta.env.BASE_URL}data/${name}.json`;
}

export function loadDataset<K extends DatasetName>(name: K): Promise<Datasets[K]> {
  let p = cache.get(name);
  if (!p) {
    p = fetch(dataUrl(name))
      .then((r) => {
        if (!r.ok) throw new Error(`Couldn’t load ${name} (${r.status}).`);
        return r.json() as Promise<unknown>;
      })
      .then((data) => {
        loaded.set(name, data);
        return data;
      })
      .catch((e: unknown) => {
        cache.delete(name); // allow a retry
        throw e;
      });
    cache.set(name, p);
  }
  return p as Promise<Datasets[K]>;
}

export type DataState<T> =
  { status: 'loading' } | { status: 'error'; error: string } | { status: 'ready'; data: T };

/** React hook: the dataset, loading it if needed. */
export function useDataset<K extends DatasetName>(name: K): DataState<Datasets[K]> {
  const [state, setState] = useState<DataState<Datasets[K]>>(() =>
    loaded.has(name)
      ? { status: 'ready', data: loaded.get(name) as Datasets[K] }
      : { status: 'loading' },
  );
  useEffect(() => {
    if (loaded.has(name)) return;
    let live = true;
    loadDataset(name).then(
      (data) => live && setState({ status: 'ready', data }),
      (e: unknown) =>
        live && setState({ status: 'error', error: e instanceof Error ? e.message : String(e) }),
    );
    return () => {
      live = false;
    };
  }, [name]);
  return state;
}

/** For tests: preload a dataset without fetching. */
export function primeDataset<K extends DatasetName>(name: K, data: Datasets[K]): void {
  loaded.set(name, data);
  cache.set(name, Promise.resolve(data));
}
