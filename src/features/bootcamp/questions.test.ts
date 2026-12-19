import type { PinyinChart, Word } from '../../data/schema';
import { BOOTCAMP } from './curriculum';
import {
  buildTest,
  itemFor,
  minimalSets,
  pairOptions,
  pairWords,
  rng,
  spokenPattern,
  statKey,
  toneItems,
} from './questions';

const row = (syllable: string, initial: string, final: string, tones: Record<string, string>) => ({
  syllable,
  initial,
  final,
  tones,
});
const chart: PinyinChart = {
  initials: [],
  finals: [],
  hardSounds: [],
  syllables: [
    row('ma', 'm', 'a', { 1: '妈', 2: '麻', 3: '马', 4: '骂' }),
    row('ba', 'b', 'a', { 1: '八', 2: '拔', 3: '把', 4: '爸' }),
    row('pa', 'p', 'a', { 1: '趴', 2: '爬', 4: '怕' }),
    row('bu', 'b', 'u', { 3: '捕', 4: '不' }),
    row('pu', 'p', 'u', { 3: '普', 4: '铺' }),
    row('lu', 'l', 'u', { 4: '路' }),
    row('lü', 'l', 'ü', { 4: '绿', 3: '旅' }),
  ],
};

let n = 0;
const word = (simplified: string, pinyin: string, tones: number[]): Word =>
  ({
    id: `w${String(n).padStart(4, '0')}`,
    simplified,
    pinyin,
    tones,
    glosses: ['x'],
    learnOrder: n++,
  }) as unknown as Word;
const words = [
  word('你好', 'nǐ hǎo', [3, 3]),
  word('朋友', 'péng you', [2, 5]),
  word('今天', 'jīn tiān', [1, 1]),
  word('不是', 'bù shì', [4, 4]),
  word('学生', 'xué sheng', [2, 5]),
  word('明天', 'míng tiān', [2, 1]),
  word('我', 'wǒ', [3]),
];

describe('items', () => {
  it('finds syllables with audio characters only', () => {
    expect(itemFor(chart, 'ma3')).toEqual({ hanzi: '马', pinyin: 'mǎ', tones: [3] });
    expect(itemFor(chart, 'pa3')).toBeNull();
    expect(itemFor(chart, 'xx1')).toBeNull();
    const items = toneItems(chart, ['b', 'p'], ['a']);
    expect(items.map((i) => i.hanzi)).toEqual(['八', '拔', '把', '爸', '趴', '爬', '怕']);
  });

  it('builds minimal sets that differ in one sound and share the tone', () => {
    const sets = minimalSets(chart, { kind: 'initial', options: ['b', 'p'], title: 'b/p' });
    const flat = sets.map((s) => s.members.map((m) => m.item.pinyin).join('/'));
    expect(flat).toEqual(['bā/pā', 'bá/pá', 'bà/pà', 'bǔ/pǔ', 'bù/pù']);
    const u = minimalSets(chart, { kind: 'final', options: ['u', 'ü'], title: 'u/ü' });
    expect(u.map((s) => s.members.map((m) => m.item.hanzi).join(''))).toEqual(['路绿']);
  });

  it('groups two-character words by pattern, leaving 不/一 words to the sandhi drill', () => {
    const p = pairWords(words);
    expect(p.get('3-3')!.map((w) => w.simplified)).toEqual(['你好']);
    expect(p.get('2-5')!.map((w) => w.simplified)).toEqual(['朋友', '学生']);
    expect(p.has('4-4')).toBe(false);
  });

  it('knows how a pattern is said', () => {
    expect(spokenPattern({ hanzi: '你好', pinyin: 'nǐ hǎo', tones: [3, 3] })).toBe('2-3');
    expect(spokenPattern({ hanzi: '不是', pinyin: 'bù shì', tones: [4, 4] })).toBe('2-4');
  });

  it('never offers 2-3 next to a 3-3 answer', () => {
    for (let s = 0; s < 50; s++) {
      const o = pairOptions('3-3', rng(s));
      expect(o).toHaveLength(4);
      expect(o).toContain('3-3');
      expect(o).not.toContain('2-3');
      expect(new Set(o).size).toBe(4);
    }
  });
});

describe('buildTest', () => {
  const spec = {
    initials: ['m', 'b', 'p'],
    finals: ['a', 'u'],
    pairFirst: [1, 2, 3] as const,
    contrasts: [{ kind: 'initial' as const, options: ['b', 'p'], title: 'b/p' }],
    count: 10,
  };

  it('mixes question kinds and is reproducible from the seed', () => {
    const a = buildTest({ ...spec, pairFirst: [...spec.pairFirst] }, chart, words, 42);
    const b = buildTest({ ...spec, pairFirst: [...spec.pairFirst] }, chart, words, 42);
    expect(a).toEqual(b);
    expect(a.length).toBe(10);
    const kinds = new Set(a.map((q) => q.kind));
    expect(kinds).toEqual(new Set(['tone', 'pair', 'contrast']));
    for (const q of a) {
      expect(q.options).toContain(q.answer as never);
    }
  });

  it('does not repeat a character within a test', () => {
    const qs = buildTest({ ...spec, pairFirst: [...spec.pairFirst] }, chart, words, 7);
    const hanzi = qs.map((q) => q.item.hanzi);
    expect(new Set(hanzi).size).toBe(hanzi.length);
  });

  it('feeds tone statistics by tone or pattern', () => {
    const qs = buildTest({ ...spec, pairFirst: [...spec.pairFirst] }, chart, words, 3);
    for (const q of qs) {
      const k = statKey(q);
      if (q.kind === 'contrast') expect(k).toBeNull();
      else expect(k).toMatch(/^[1-4](-[1-5])?$/);
    }
  });

  it('every bootcamp day has lessons and a sensible test size', () => {
    expect(BOOTCAMP.map((d) => d.day)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    for (const d of BOOTCAMP) {
      expect(d.lessons.length).toBeGreaterThan(2);
      expect(d.test.count).toBeGreaterThanOrEqual(10);
    }
  });
});

describe('spokenPinyin', () => {
  it('shows sandhi in the marks', async () => {
    const { spokenPinyin } = await import('./questions');
    expect(spokenPinyin({ hanzi: '你好', pinyin: 'nǐ hǎo', tones: [3, 3] })).toBe('ní hǎo');
    expect(spokenPinyin({ hanzi: '不是', pinyin: 'bù shì', tones: [4, 4] })).toBe('bú shì');
    expect(spokenPinyin({ hanzi: '朋友', pinyin: 'péng you', tones: [2, 5] })).toBe('péng you');
  });
});
