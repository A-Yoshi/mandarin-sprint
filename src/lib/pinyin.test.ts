import {
  markIndex,
  markedToNumbered,
  numberedToMarked,
  parseMarked,
  parseNumbered,
  syllables,
} from './pinyin';

describe('numberedToMarked', () => {
  it.each([
    ['ni3 hao3', 'nǐ hǎo'],
    ['ma1 ma2 ma3 ma4 ma5', 'mā má mǎ mà ma'],
    ['xie4 xie5', 'xiè xie'],
    ['gou3', 'gǒu'],
    ['liu2', 'liú'],
    ['gui4', 'guì'],
    ['lv4', 'lǜ'],
    ['nu:3', 'nǚ'],
    ['lu:e4', 'lüè'],
    ['er4', 'èr'],
    ['zhong1 guo2', 'zhōng guó'],
    ['Bei3 jing1', 'Běi jīng'],
    ['ma0', 'ma'],
  ])('%s -> %s', (input, expected) => {
    expect(numberedToMarked(input)).toBe(expected);
  });

  it('keeps punctuation', () => {
    expect(numberedToMarked('ni3 hao3, shi4 ma5?')).toBe('nǐ hǎo, shì ma?');
  });
});

describe('markedToNumbered', () => {
  it.each([
    ['nǐ hǎo', 'ni3 hao3'],
    ['lǜ', 'lv4'],
    ['ma', 'ma5'],
    ['Běi jīng', 'Bei3 jing1'],
  ])('%s -> %s', (input, expected) => {
    expect(markedToNumbered(input)).toBe(expected);
  });

  it('round-trips with numberedToMarked', () => {
    const numbered = 'wo3 you3 yi2 ge4 wen4 ti2';
    expect(markedToNumbered(numberedToMarked(numbered))).toBe(numbered);
  });
});

describe('markIndex', () => {
  it('prefers a, then e, then the o of ou, then the last vowel', () => {
    expect(markIndex('hao')).toBe(1);
    expect(markIndex('xie')).toBe(2);
    expect(markIndex('gou')).toBe(1);
    expect(markIndex('gui')).toBe(2);
    expect(markIndex('liu')).toBe(2);
    expect(markIndex('m')).toBe(-1);
  });
});

describe('parse', () => {
  it('parses numbered and marked syllables to the same parts', () => {
    expect(parseNumbered('nv3')).toEqual({ base: 'nü', tone: 3, marked: 'nǚ' });
    expect(parseMarked('nǚ')).toEqual({ base: 'nü', tone: 3, marked: 'nǚ' });
  });

  it('treats a syllable without a mark or digit as neutral tone', () => {
    expect(parseMarked('de').tone).toBe(5);
    expect(parseNumbered('de').tone).toBe(5);
  });

  it('splits mixed input into syllables', () => {
    expect(syllables('wǒ you3  yí').map((s) => s.tone)).toEqual([3, 3, 2]);
  });
});
