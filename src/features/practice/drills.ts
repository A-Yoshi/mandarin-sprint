/** Builds tone-trainer rounds: single tones, tone pairs and sandhi, weighted toward weak spots. */
import type { PinyinChart, Word } from '../../data/schema';
import type { Tone } from '../../lib/pinyin';
import { patternKey, TONE_PAIRS } from '../../lib/tones';
import type { Accuracy } from '../../srs/practice';
import {
  pairOptions,
  pairWords,
  rng,
  shuffle,
  spokenPattern,
  toneItems,
  wordItem,
  type AudioItem,
  type Question,
} from '../bootcamp/questions';

export type DrillSet = 'singles' | 'pairs' | 'sandhi';
export const ROUND_SIZE = 10;

const COMMON_FINALS = [
  'a',
  'o',
  'e',
  'i',
  'u',
  'ai',
  'ei',
  'ao',
  'ou',
  'an',
  'en',
  'ang',
  'eng',
  'ong',
  'ing',
  'ian',
  'ü',
];
const ALL_INITIALS = [
  '',
  'b',
  'p',
  'm',
  'f',
  'd',
  't',
  'n',
  'l',
  'g',
  'k',
  'h',
  'j',
  'q',
  'x',
  'zh',
  'ch',
  'sh',
  'r',
  'z',
  'c',
  's',
];

/** Weight for a key: unseen or weak keys come up more often. */
function weight(acc: Accuracy, key: string): number {
  const a = acc.get(key);
  if (!a || a.total < 3) return 2;
  return 0.5 + 2 * (1 - a.correct / a.total);
}

function weightedPick<T>(
  items: readonly T[],
  w: (t: T) => number,
  n: number,
  rand: () => number,
): T[] {
  const pool = [...items];
  const out: T[] = [];
  while (out.length < n && pool.length) {
    const total = pool.reduce((s, x) => s + w(x), 0);
    let r = rand() * total;
    let i = 0;
    for (; i < pool.length - 1; i++) {
      r -= w(pool[i]!);
      if (r <= 0) break;
    }
    out.push(pool.splice(i, 1)[0]!);
  }
  return out;
}

/** Sandhi examples: 3-3 words and words starting with 不 or 一. */
export function sandhiItems(words: readonly Word[]): AudioItem[] {
  const two = [...words]
    .sort((a, b) => a.learnOrder - b.learnOrder)
    .filter((w) => [...w.simplified].length === 2 && w.tones.length === 2);
  const t33 = two.filter((w) => w.tones[0] === 3 && w.tones[1] === 3);
  const bu = two.filter((w) => w.simplified.startsWith('不'));
  const yi = two.filter((w) => w.simplified.startsWith('一'));
  return [...t33.slice(0, 15), ...bu.slice(0, 10), ...yi.slice(0, 10)].map(wordItem);
}

export function drillItems(
  set: DrillSet,
  chart: PinyinChart,
  words: readonly Word[],
  acc: Accuracy,
  seed: number,
): AudioItem[] {
  const rand = rng(seed);
  if (set === 'singles') {
    const items = toneItems(chart, ALL_INITIALS, COMMON_FINALS);
    return weightedPick(items, (it) => weight(acc, String(it.tones[0])), ROUND_SIZE, rand);
  }
  if (set === 'pairs') {
    const pairs = pairWords(words);
    const keys = weightedPick(
      TONE_PAIRS.map((p) => patternKey(p)).filter((k) => pairs.has(k)),
      (k) => weight(acc, k),
      ROUND_SIZE,
      rand,
    );
    return keys.map((k) => {
      const ws = pairs.get(k)!.slice(0, 6);
      return wordItem(ws[Math.floor(rand() * ws.length)]!);
    });
  }
  return shuffle(sandhiItems(words), rand).slice(0, ROUND_SIZE);
}

/** Identify questions for a drill set. Sandhi asks how the word is *said*. */
export function drillQuestions(
  set: DrillSet,
  items: readonly AudioItem[],
  seed: number,
): Question[] {
  const rand = rng(seed + 1);
  return items.map((item) => {
    if (set === 'singles')
      return { kind: 'tone', item, answer: item.tones[0]!, options: [1, 2, 3, 4] as Tone[] };
    if (set === 'pairs') {
      const answer = patternKey(item.tones);
      return { kind: 'pair', item, answer, options: pairOptions(answer, rand) };
    }
    const answer = spokenPattern(item);
    const written = patternKey(item.tones);
    // Offer the written pattern as the tempting wrong answer.
    const extra = pairOptions(answer, rand).filter((o) => o !== answer && o !== written);
    return {
      kind: 'pair',
      item,
      answer,
      options: shuffle([answer, written, ...extra].slice(0, 4), rand),
    };
  });
}
