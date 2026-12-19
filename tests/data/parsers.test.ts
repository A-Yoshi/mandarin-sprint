import { parseCharFreq, parseWordFreq } from '../../scripts/lib/subtlex';
import { parseHsk } from '../../scripts/lib/hsk';
import { directComponents, parseHanziDictionary } from '../../scripts/lib/hanzi';
import { parseLinks, parseSentences } from '../../scripts/lib/tatoeba';
import { isSimplified, traditionalOnlyChars } from '../../scripts/lib/script';
import { segment } from '../../scripts/lib/segment';
import { parseCedict } from '../../scripts/lib/cedict';

describe('SUBTLEX-CH', () => {
  it('parses word frequencies and ranks by count', () => {
    const text =
      String.fromCharCode(0xfeff) +
      'Word\tLength\tPinyin\tPinyin.Input\tWCount\tW.million\tlog10W\tW-CD\tW-CD%\tlog10CD\tDominant.PoS\n' +
      '我\t1\two3\two\t100\t1\t1\t1\t99.9\t1\tr\n' +
      '的\t1\tde5\tde\t200\t1\t1\t1\t100\t1\tu\n';
    const map = parseWordFreq(text);
    expect(map.get('的')).toMatchObject({ rank: 1, pos: 'u', cdPercent: 100 });
    expect(map.get('我')?.rank).toBe(2);
  });

  it("merges duplicate rows, keeping the larger row's PoS", () => {
    const text =
      'Word\tWCount\tW-CD%\tDominant.PoS\n' +
      '你\t1000\t99\tr\n' +
      '他\t500\t90\tr\n' +
      '你\t10\t1\tn\n';
    const map = parseWordFreq(text);
    expect(map.get('你')).toMatchObject({ count: 1010, pos: 'r', rank: 1 });
    expect(map.get('他')?.rank).toBe(2);
  });

  it('parses character frequencies after the banner lines', () => {
    const text =
      '"Total character count: 1"\t\t\n"Context number: 1"\t\t\nCharacter\tCHRCount\n我\t20\n的\t10\n';
    const ranks = parseCharFreq(text);
    expect([...ranks]).toEqual([
      ['我', 1],
      ['的', 2],
    ]);
  });
});

describe('HSK', () => {
  it('keeps the lowest HSK 3.0 level and the readings', () => {
    const map = parseHsk([
      { s: '问题', l: ['n2', 'o2'], f: [{ i: { n: 'wen4 ti2' } }] },
      { s: '老', l: ['o3'], f: [{ i: { n: 'lao3' } }] },
    ]);
    expect(map.get('问题')).toEqual({ level: 2, pinyin: ['wen4 ti2'], pos: [] });
    expect(map.get('老')?.level).toBeNull();
  });
});

describe('Make Me a Hanzi', () => {
  it('parses entries and direct components', () => {
    const map = parseHanziDictionary(
      '{"character":"好","definition":"good","pinyin":["hǎo"],"decomposition":"⿰女子","radical":"女","etymology":{"type":"ideographic","hint":"A woman 女 with a son 子"}}\n',
    );
    expect(map.get('好')?.radical).toBe('女');
    expect(directComponents('⿰女子', '好')).toEqual(['女', '子']);
    expect(directComponents('？')).toEqual([]);
    expect(directComponents('⿱⿰木木木')).toEqual(['木']);
  });
});

describe('Tatoeba', () => {
  it('parses sentences and links', () => {
    const s = parseSentences('2\tcmn\t我该去睡觉了。\tfucongcong\t\\N\t\\N\n');
    expect(s.get(2)).toEqual({ id: 2, lang: 'cmn', text: '我该去睡觉了。', author: 'fucongcong' });
    expect(parseLinks('1\t10\n1\t11\n2\t20\n').get(1)).toEqual([10, 11]);
  });
});

describe('simplified filter', () => {
  const cedict = parseCedict(
    '這 这 [zhe4] /this/\n們 们 [men5] /plural marker/\n我 我 [wo3] /I/\n',
  );
  const tradOnly = traditionalOnlyChars(cedict.values());

  it('rejects text with traditional-only characters', () => {
    expect(isSimplified('这是我们', tradOnly)).toBe(true);
    expect(isSimplified('這是我們', tradOnly)).toBe(false);
  });
});

describe('segment', () => {
  const dict = new Set([
    '我',
    '有',
    '一个',
    '问题',
    '一',
    '个',
    '问',
    '题',
    '学生',
    '中国',
    '中国人',
    '人',
  ]);

  it('segments with the fewest tokens', () => {
    expect(segment('我有一个问题。', dict)).toEqual(['我', '有', '一个', '问题', '。']);
    expect(segment('我是中国人', dict)).toEqual(['我', '是', '中国人']);
  });

  it('prefers words from the learner list on ties', () => {
    const d = new Set(['研究', '生命', '研究生', '命']);
    expect(segment('研究生命', d, { preferred: new Set(['生命']) })).toEqual(['研究', '生命']);
  });

  it('keeps Latin text and punctuation as tokens', () => {
    expect(segment('我有iPhone，你呢？', dict)).toEqual([
      '我',
      '有',
      'iPhone',
      '，',
      '你',
      '呢',
      '？',
    ]);
  });
});
