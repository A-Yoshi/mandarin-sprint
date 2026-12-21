import { describe, expect, it } from 'vitest';
import type { DerivedState } from '../../srs/engine';
import type { ProgressEvent } from '../../srs/events';
import {
  contentStatus,
  groupTokens,
  hasSlot,
  lineSyllables,
  runMs,
  shuffled,
  spokenLine,
} from './content';

const state = (learned: string[], effective: ProgressEvent[] = []) =>
  ({
    learned: new Map(learned.map((wordId) => [wordId, { wordId, learnedAt: 0 }])),
    effective,
  }) as unknown as Pick<DerivedState, 'learned' | 'effective'>;

const activity = (kind: 'mission' | 'reading', ref: string, score?: number): ProgressEvent => ({
  id: `${ref}-${score}`,
  at: 1,
  type: 'activity',
  kind,
  ref,
  ...(score === undefined ? {} : { score }),
});

describe('contentStatus', () => {
  const item = { id: 'm1', wordIds: ['w1', 'w2', 'w3'] };

  it('unlocks once every word is learned', () => {
    expect(contentStatus(item, state(['w1', 'w2']), 'mission')).toEqual({
      learned: 2,
      total: 3,
      unlocked: false,
      best: null,
    });
    expect(contentStatus(item, state(['w1', 'w2', 'w3']), 'mission').unlocked).toBe(true);
  });

  it('keeps the best score of its own kind and id', () => {
    const events = [
      activity('mission', 'm1', 0.5),
      activity('mission', 'm1', 0.75),
      activity('mission', 'm1', 0.6),
      activity('reading', 'm1', 1),
      activity('mission', 'm2', 1),
    ];
    expect(contentStatus(item, state([], events), 'mission').best).toBe(0.75);
  });
});

describe('dialogue lines', () => {
  const line = {
    hanzi: '我叫＿。',
    tokens: ['我', '叫', '＿', '。'],
    pinyin: 'wǒ | jiào | ＿ | 。',
  };

  it('speaks the name slot as a pause', () => {
    expect(spokenLine(line.hanzi)).toBe('我叫，。');
    expect(hasSlot(line)).toBe(true);
    expect(hasSlot({ tokens: ['你好', '！'] })).toBe(false);
  });

  it('lists the syllables to say, without punctuation or the slot', () => {
    expect(lineSyllables(line).map((s) => s.marked)).toEqual(['wǒ', 'jiào']);
    expect(
      lineSyllables({ tokens: ['名字', '？'], pinyin: 'míng zi | ？' }).map((s) => s.tone),
    ).toEqual([2, 5]);
  });
});

describe('shuffled', () => {
  it('returns a permutation and leaves the input alone', () => {
    const input = [1, 2, 3, 4];
    const out = shuffled(input, () => 0);
    expect(out).toEqual([2, 3, 4, 1]);
    expect(input).toEqual([1, 2, 3, 4]);
    expect([...shuffled(input)].sort()).toEqual(input);
  });
});

describe('groupTokens', () => {
  it('keeps punctuation with the word before it, and opening quotes with the word after', () => {
    expect(groupTokens(['她', '说', '：', '“', '谢谢', '！', '”'])).toEqual([
      [0],
      [1, 2],
      [3, 4, 5, 6],
    ]);
  });
});

describe('runMs', () => {
  it('caps the saved time of a run', () => {
    expect(runMs(1000, 61_000)).toBe(60_000);
    expect(runMs(0, 3 * 3_600_000)).toBe(20 * 60_000);
    expect(runMs(5000, 1000)).toBe(0);
  });
});
