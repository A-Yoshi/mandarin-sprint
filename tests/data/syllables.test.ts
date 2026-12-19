import { collectSyllables, splitSyllable } from '../../scripts/lib/syllables';

describe('splitSyllable', () => {
  it.each([
    ['zhuang', '', 'zh', 'uang'],
    ['ma', '', 'm', 'a'],
    ['xue', '', 'x', 'üe'],
    ['ju', '', 'j', 'ü'],
    ['lü', '', 'l', 'ü'],
    ['yi', '', '', 'i'],
    ['ya', '', '', 'ia'],
    ['yu', '', '', 'ü'],
    ['yuan', '', '', 'üan'],
    ['wu', '', '', 'u'],
    ['wo', '', '', 'uo'],
    ['an', '', '', 'an'],
    ['er', '', '', 'er'],
  ])('%s', (syl, _x, initial, final) => {
    expect(splitSyllable(syl)).toEqual({ initial, final });
  });
});

describe('collectSyllables', () => {
  it('collects toneless syllables and normalizes ü', () => {
    expect([...collectSyllables(['wen4 ti2', 'nu:3 er2', 'lv4', 'r5'])].sort()).toEqual(
      ['er', 'nü', 'lü', 'ti', 'wen'].sort(),
    );
  });
});

describe('toneExamples', () => {
  const e = (pinyin: string, defs = ['x']) => ({ pinyin, defs });
  it('picks the most frequent single-reading character per syllable and tone', async () => {
    const { toneExamples } = await import('../../scripts/lib/syllables');
    const entries: [string, ReturnType<typeof e>[]][] = [
      ['妈', [e('ma1')]],
      ['麻', [e('ma2')]],
      ['马', [e('ma3'), e('Ma3', ['surname Ma'])]],
      ['骂', [e('ma4')]],
      ['吗', [e('ma5'), e('ma3')]], // two readings: only fills gaps
      ['好', [e('hao3'), e('hao4')]], // polyphone fills the hao3 gap
      ['蚂', [e('ma3')]], // rarer than 马
      ['女', [e('nu:3')]],
      ['嗎', [e('ma1', ['variant of 吗'])]],
    ];
    const ranks = new Map([...'妈麻马骂吗蚂女嗎好'].map((c, i) => [c, i + 1]));
    const out = toneExamples(entries, ranks);
    expect(out.get('ma')).toEqual({ 1: '妈', 2: '麻', 3: '马', 4: '骂' });
    expect(out.get('nü')).toEqual({ 3: '女' });
    expect(out.get('hao')).toEqual({ 3: '好' });
    expect(out.get('ma')![3]).toBe('马');
  });
});
