import { readFileSync } from 'node:fs';
import type { PinyinChart, Word } from '../../data/schema';
import { SOUNDS } from '../../data/sounds';
import { BOOTCAMP } from './curriculum';
import { buildTest, itemFor, minimalSets } from './questions';

const load = <T>(name: string) => JSON.parse(readFileSync(`public/data/${name}.json`, 'utf8')) as T;
const chart = load<PinyinChart>('pinyin');
const words = load<Word[]>('words');

describe('bootcamp with the real data', () => {
  it.each(BOOTCAMP.map((d) => [d.day, d] as const))('day %i builds a full test', (_day, d) => {
    for (let seed = 1; seed <= 5; seed++) {
      const qs = buildTest(d.test, chart, words, seed);
      expect(qs).toHaveLength(d.test.count);
      if (d.test.contrasts.length) expect(qs.some((q) => q.kind === 'contrast')).toBe(true);
      if (d.test.pairFirst.length) expect(qs.some((q) => q.kind === 'pair')).toBe(true);
    }
  });

  it('every contrast in the curriculum has minimal sets', () => {
    for (const d of BOOTCAMP)
      for (const l of d.lessons)
        if (l.kind === 'minimal-pairs')
          expect(minimalSets(chart, l.contrast).length, l.contrast.title).toBeGreaterThan(2);
  });

  it('every example syllable has audio, and every sound lesson exists', () => {
    const missing: string[] = [];
    for (const s of Object.values(SOUNDS))
      for (const ex of s.examples) if (!itemFor(chart, ex)) missing.push(`${s.id}: ${ex}`);
    for (const d of BOOTCAMP)
      for (const l of d.lessons) {
        if (l.kind === 'sounds')
          for (const id of l.ids) if (!SOUNDS[id]) missing.push(`sound ${id}`);
        if (l.kind === 'speak')
          for (const ex of l.syllables) if (!itemFor(chart, ex)) missing.push(`speak ${ex}`);
      }
    expect(missing).toEqual([]);
  });
});
