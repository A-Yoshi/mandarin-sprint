import { readFileSync } from 'node:fs';
import type { PinyinChart, Word } from '../../data/schema';
import { drillItems, drillQuestions, ROUND_SIZE, sandhiItems } from './drills';

const chart = JSON.parse(readFileSync('public/data/pinyin.json', 'utf8')) as PinyinChart;
const words = JSON.parse(readFileSync('public/data/words.json', 'utf8')) as Word[];

describe('tone trainer drills', () => {
  it.each(['singles', 'pairs', 'sandhi'] as const)(
    'builds a full %s round with valid questions',
    (set) => {
      const items = drillItems(set, chart, words, new Map(), 5);
      expect(items).toHaveLength(ROUND_SIZE);
      for (const q of drillQuestions(set, items, 5)) {
        expect(q.options).toContain(q.answer as never);
        expect(new Set(q.options.map(String)).size).toBe(q.options.length);
      }
    },
  );

  it('sandhi questions want the spoken pattern and tempt with the written one', () => {
    const nihao = sandhiItems(words).find((i) => i.hanzi === '你好')!;
    const [q] = drillQuestions('sandhi', [nihao], 1);
    expect(q!.answer).toBe('2-3');
    expect(q!.options).toContain('3-3');
  });

  it('favours weak tones', () => {
    const acc = new Map([
      ['1', { correct: 10, total: 10 }],
      ['2', { correct: 10, total: 10 }],
      ['4', { correct: 10, total: 10 }],
      ['3', { correct: 1, total: 10 }],
    ]);
    let threes = 0;
    for (let s = 0; s < 20; s++)
      threes += drillItems('singles', chart, words, acc, s).filter((i) => i.tones[0] === 3).length;
    expect(threes / (20 * ROUND_SIZE)).toBeGreaterThan(0.4);
  });
});
