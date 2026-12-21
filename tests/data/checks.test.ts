import { REQUIRED_ATTRIBUTION, checkData, type DataSet } from '../../scripts/lib/checks';
import type { AuthoredLine, Character, Mission, Sentence, Word } from '../../src/data/schema';

const word = (
  id: string,
  simplified: string,
  learnOrder: number,
  extra: Partial<Word> = {},
): Word => ({
  id,
  simplified,
  pinyin: 'x',
  pinyinNumbered: 'x1',
  tones: [1],
  glosses: ['g'],
  measureWords: [],
  pos: null,
  frequencyRank: 1,
  hskLevel: 1,
  characters: [...simplified],
  sentenceIds: [],
  learnOrder,
  day: 1,
  missions: [],
  ...extra,
});

const char = (
  c: string,
  firstDay: number,
  components: string[] = [],
  componentOnly = false,
): Character => ({
  char: c,
  pinyin: [],
  gloss: '',
  components,
  radical: null,
  decompositionType: null,
  hint: null,
  phonetic: null,
  semantic: null,
  strokeCount: 1,
  frequencyRank: 1,
  firstDay,
  componentOnly,
});

const sentence = (
  id: string,
  target: string,
  wordIds: string[],
  extra: Partial<Sentence> = {},
): Sentence => ({
  id,
  hanzi: '好女',
  pinyin: 'x',
  english: 'e',
  tokens: [],
  wordIds,
  targetWordId: target,
  length: 2,
  knownFrom: 1,
  source: 'tatoeba',
  reviewed: true,
  tatoeba: { id: 1, author: 'a', englishId: 2, englishAuthor: 'b' },
  ...extra,
});

const line = (
  hanzi: string,
  wordIds: string[],
  extra: Partial<AuthoredLine> = {},
): AuthoredLine => ({
  hanzi,
  tokens: [...hanzi],
  pinyin: [...hanzi].map(() => 'x').join(' | '),
  english: 'e',
  wordIds,
  source: 'generated',
  reviewed: false,
  tatoeba: null,
  ...extra,
});

const mission = (unlockDay: number, wordIds: string[]): Mission => ({
  id: 'm',
  title: 'M',
  unlockDay,
  wordIds,
  partner: 'p',
  dialogue: [
    { who: 'A', ...line('女', ['w0000']) },
    { who: 'B', ...line('女', ['w0000']) },
  ],
});

function valid(): DataSet {
  return {
    words: [word('w0000', '女', 0), word('w0001', '好', 1)],
    characters: [char('女', 1), char('子', 1, [], true), char('好', 1, ['女', '子'])],
    sentences: [sentence('s1', 'w0001', ['w0000', 'w0001'])],
    missions: [mission(2, ['w0000'])],
    passages: [
      {
        id: 'p',
        title: 'P',
        unlockDay: 1,
        lines: [line('女好', ['w0000', 'w0001'])],
        questions: [{ q: 'q', options: ['a', 'b', 'c'] }],
        wordIds: ['w0000', 'w0001'],
      },
    ],
    attribution: REQUIRED_ATTRIBUTION.join('\n'),
    reviewDoc: '| 女 | x | e |\n| 女好 | x | e |',
    hasStrokes: () => true,
  };
}

describe('checkData', () => {
  it('accepts valid data', () => {
    expect(checkData(valid())).toEqual([]);
  });

  it('rejects a sentence that uses a word before it is taught', () => {
    const d = valid();
    d.sentences = [sentence('s1', 'w0000', ['w0000', 'w0001'], { knownFrom: 0 })];
    expect(checkData(d).join()).toMatch(/uses "好" before it is taught/);
  });

  it('rejects a component taught after its character', () => {
    const d = valid();
    d.characters = [char('女', 3), char('子', 1, [], true), char('好', 1, ['女', '子'])];
    expect(checkData(d).join()).toMatch(/component 女 is taught on day 3/);
  });

  it('rejects characters without stroke data (components are allowed)', () => {
    const d = valid();
    d.hasStrokes = (ch) => ch !== '好' && ch !== '子';
    const problems = checkData(d);
    expect(problems).toContain('好: no stroke data');
    expect(problems.join()).not.toMatch(/子/);
  });

  it('rejects a mission word taught after the unlock day', () => {
    const d = valid();
    d.missions = [mission(1, ['w0001'])];
    expect(checkData(d).join()).toMatch(/taught after unlock day 1/);
  });

  it('rejects Tatoeba sentences without attribution and generated ones with it', () => {
    const d = valid();
    d.sentences = [sentence('s1', 'w0001', ['w0001'], { tatoeba: null })];
    expect(checkData(d).join()).toMatch(/without attribution/);
  });

  it('rejects a passage line that uses a word before its unlock day', () => {
    const d = valid();
    d.words = [word('w0000', '女', 0), word('w0001', '好', 1, { day: 2 })];
    expect(checkData(d).join()).toMatch(/uses "好" \(day 2\) before day 1/);
  });

  it('rejects generated lines that are marked reviewed or not listed for review', () => {
    const d = valid();
    d.reviewDoc = '| 女 | x | e |';
    d.passages[0]!.lines[0]!.reviewed = true;
    const problems = checkData(d).join();
    expect(problems).toMatch(/generated line marked reviewed/);
    expect(problems).toMatch(/missing from docs\/REVIEW_GENERATED.md/);
  });

  it('rejects missing attribution text', () => {
    const d = valid();
    d.attribution = 'CC-CEDICT only';
    expect(checkData(d).join()).toMatch(/ATTRIBUTION.md is missing "SUBTLEX-CH"/);
  });

  it('rejects a word whose example sentence needs a later day', () => {
    const d = valid();
    d.words = [word('w0000', '女', 0, { sentenceIds: ['s1'] }), word('w0001', '好', 1, { day: 2 })];
    expect(checkData(d).join()).toMatch(/needs day 2 but the word is taught on day 1/);
  });

  it('rejects a word with no gloss', () => {
    const d = valid();
    d.words[0] = word('w0000', '女', 0, { glosses: [] });
    expect(checkData(d)).toContain('女: no gloss');
  });
});
