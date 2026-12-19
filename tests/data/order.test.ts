import { characterDays, orderWithMissions } from '../../scripts/lib/order';
import { exampleSentences, matchSentences } from '../../scripts/lib/sentences';
import { scoreWord, selectWords } from '../../scripts/lib/select';
import { firstIndexOfDay } from '../../src/data/plan';

describe('orderWithMissions', () => {
  const words = Array.from({ length: 300 }, (_, i) => `w${i}`);

  it('moves mission words before the unlock day and keeps everything else in order', () => {
    const order = orderWithMissions(words, [
      { id: 'm', unlockDay: 8, words: ['w200', 'w250', 'w5'] },
    ]);
    const cutoff = firstIndexOfDay(8);
    expect(order.indexOf('w200')).toBeLessThan(cutoff);
    expect(order.indexOf('w250')).toBeLessThan(cutoff);
    expect(order.indexOf('w5')).toBe(5);
    expect(order).toHaveLength(300);
    expect(new Set(order).size).toBe(300);
    const others = order.filter((w) => !['w200', 'w250'].includes(w));
    expect(others).toEqual(words.filter((w) => !['w200', 'w250'].includes(w)));
  });

  it('does not push a mission word that was already in time past the cutoff', () => {
    const cutoff = firstIndexOfDay(8);
    const nearCutoff = `w${cutoff - 1}`;
    const order = orderWithMissions(words, [
      { id: 'm', unlockDay: 8, words: [nearCutoff, 'w250', 'w260'] },
    ]);
    for (const w of [nearCutoff, 'w250', 'w260']) expect(order.indexOf(w)).toBeLessThan(cutoff);
  });

  it('handles several missions, earliest first', () => {
    const order = orderWithMissions(words, [
      { id: 'b', unlockDay: 10, words: ['w290'] },
      { id: 'a', unlockDay: 9, words: ['w280'] },
    ]);
    expect(order.indexOf('w280')).toBeLessThan(firstIndexOfDay(9));
    expect(order.indexOf('w290')).toBeLessThan(firstIndexOfDay(10));
  });
});

describe('characterDays', () => {
  const parts: Record<string, string[]> = {
    好: ['女', '子'],
    字: ['宀', '子'],
    女: [],
    子: [],
    宀: [],
  };
  const days = characterDays(
    [
      { word: '好', day: 1 },
      { word: '女', day: 3 },
      { word: '字', day: 5 },
    ],
    (ch) => parts[ch] ?? [],
  );

  it('introduces components no later than the characters that use them', () => {
    expect(days.get('女')?.day).toBe(1);
    expect(days.get('子')?.day).toBe(1);
    expect(days.get('宀')?.day).toBe(5);
    expect(days.get('字')?.day).toBe(5);
  });

  it('marks pure components', () => {
    expect(days.get('宀')?.componentOnly).toBe(true);
    expect(days.get('女')?.componentOnly).toBe(false);
  });
});

describe('matchSentences', () => {
  const english = { id: 100, text: 'I have a question.', author: 'x' };
  const cand = (id: number, text: string, tokens: string[]) => ({
    id,
    text,
    author: 'a',
    english,
    tokens,
  });
  const order = ['我', '有', '一个', '问题', '你'];

  it('assigns a sentence to its newest word and requires all words known', () => {
    const m = matchSentences(
      order,
      [
        cand(1, '我有一个问题。', ['我', '有', '一个', '问题', '。']),
        cand(2, '我有猫。', ['我', '有', '猫', '。']),
      ],
      { minLength: 2, maxLength: 12, perWord: 2 },
    );
    expect(m.get('问题')?.map((s) => s.id)).toEqual([1]);
    expect([...m.values()].flat().map((s) => s.id)).not.toContain(2);
  });

  it('respects the length limits', () => {
    const m = matchSentences(order, [cand(3, '我有。', ['我', '有', '。'])], {
      minLength: 4,
      maxLength: 12,
      perWord: 2,
    });
    expect(m.size).toBe(0);
  });
});

describe('selectWords', () => {
  const freq = new Map([
    ['的', { word: '的', count: 1000, cdPercent: 100, pos: 'u', rank: 1 }],
    ['嗯', { word: '嗯', count: 900, cdPercent: 100, pos: 'e', rank: 2 }],
    ['约翰', { word: '约翰', count: 800, cdPercent: 50, pos: 'nr', rank: 3 }],
    ['问题', { word: '问题', count: 100, cdPercent: 90, pos: 'n', rank: 4 }],
    ['罕见', { word: '罕见', count: 90, cdPercent: 5, pos: 'a', rank: 5 }],
  ]);
  const hsk = new Map([['问题', { level: 2, pinyin: [], pos: [] }]]);

  it('drops excluded words and names, keeps forced words, and ranks by score', () => {
    const chosen = selectWords({
      freq,
      hsk,
      usable: (w) => w !== '罕见' || true,
      exclude: new Set(['嗯']),
      excludePos: new Set(['nr', 'e']),
      forced: ['奶茶'],
      poolSize: 10,
      target: 3,
    }).map((c) => c.word);
    expect(chosen).not.toContain('嗯');
    expect(chosen).not.toContain('约翰');
    expect(chosen).toContain('奶茶');
    expect(chosen).toContain('的');
    expect(chosen).toHaveLength(3);
  });

  it('gives low HSK levels a bonus', () => {
    const f = { word: 'x', count: 99, cdPercent: 1, pos: 'n', rank: 1 };
    expect(scoreWord(f, 1)).toBeGreaterThan(scoreWord(f, 4));
    expect(scoreWord(f, 4)).toBeGreaterThan(scoreWord(f, null));
  });
});

describe('exampleSentences', () => {
  const english = { id: 100, text: 'x', author: 'x' };
  const cand = (id: number, text: string, tokens: string[]) => ({
    id,
    text,
    author: 'a',
    english,
    tokens,
  });
  const order = ['的', '我', '你', '是', '问题'];
  const day: Record<string, number> = { 的: 1, 我: 1, 你: 1, 是: 1, 问题: 2 };

  it('gives early words sentences made of same-day words', () => {
    const m = exampleSentences(
      order,
      (w) => day[w]!,
      [cand(1, '我是你的。', ['我', '是', '你', '的', '。'])],
      {
        minLength: 3,
        maxLength: 12,
        perWord: 2,
      },
    );
    for (const w of ['的', '我', '你', '是']) expect(m.get(w)?.map((s) => s.id)).toEqual([1]);
  });

  it('does not give a word a sentence that needs a later day', () => {
    const m = exampleSentences(
      order,
      (w) => day[w]!,
      [cand(2, '我的问题。', ['我', '的', '问题', '。'])],
      {
        minLength: 3,
        maxLength: 12,
        perWord: 2,
      },
    );
    expect(m.get('我')).toBeUndefined();
    expect(m.get('问题')?.map((s) => s.id)).toEqual([2]);
  });
});
