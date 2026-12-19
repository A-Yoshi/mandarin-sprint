import { useMemo } from 'react';
import { useDataset } from '../../data/load';
import type { Sentence } from '../../data/schema';
import { dayEndFor, latestState, useStudy } from '../../state/study';
import { practiceSentences, type PracticeSentence } from './practiceSentences';

export type PracticeSentencesData =
  | { status: 'loading' }
  | { status: 'error'; error: string }
  | { status: 'ready'; items: PracticeSentence[] };

/**
 * A playlist of learned sentences as of `openedAt` (when the screen or round
 * started). It stays fixed while answers are saved; a new `openedAt` builds a new one.
 */
export function usePracticeSentences(limit: number, openedAt: number): PracticeSentencesData {
  const study = useStudy();
  const sentences = useDataset('sentences');
  const byId = useMemo(
    () =>
      sentences.status === 'ready'
        ? new Map<string, Sentence>(sentences.data.map((s) => [s.id, s]))
        : null,
    [sentences],
  );
  const deck = study.status === 'ready' ? study.deck : null;
  const items = useMemo(() => {
    if (!deck || !byId) return null;
    const state = latestState(deck);
    return practiceSentences(state, byId, {
      now: openedAt,
      dayEnd: dayEndFor(state, openedAt),
      limit,
    });
  }, [deck, byId, limit, openedAt]);
  if (study.status === 'error') return { status: 'error', error: study.error };
  if (sentences.status === 'error') return { status: 'error', error: sentences.error };
  if (!items) return { status: 'loading' };
  return { status: 'ready', items };
}

/** Pinyin of a whole sentence as one string, punctuation dropped. */
export function sentencePinyin(sentence: Sentence): string {
  return sentence.pinyin
    .split(' | ')
    .filter((_, i) => !/^[\p{P}\s]+$/u.test(sentence.tokens[i] ?? ''))
    .join(' ');
}
