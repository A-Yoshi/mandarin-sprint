import type { Character } from '../../data/schema';
import { charactersWithPart, explainCharacter, shortGloss } from './explain';

const ch = (char: string, over: Partial<Character> = {}): Character => ({
  char,
  pinyin: [],
  gloss: '',
  components: [],
  radical: null,
  decompositionType: null,
  hint: null,
  phonetic: null,
  semantic: null,
  strokeCount: 3,
  frequencyRank: 1,
  firstDay: 1,
  componentOnly: false,
  ...over,
});

const all = [
  ch('女', { pinyin: ['nǚ'], gloss: 'woman; female' }),
  ch('子', { pinyin: ['zǐ'], gloss: 'child; son' }),
  ch('马', { pinyin: ['mǎ'], gloss: 'horse' }),
  ch('口', { pinyin: ['kǒu'], gloss: 'mouth' }),
  ch('好', {
    pinyin: ['hǎo'],
    gloss: 'good',
    components: ['女', '子'],
    decompositionType: 'ideographic',
    hint: 'A woman 女 with a son 子',
  }),
  ch('妈', {
    pinyin: ['mā'],
    gloss: 'mom',
    components: ['女', '马'],
    decompositionType: 'pictophonetic',
    semantic: '女',
    phonetic: '马',
    hint: 'woman',
  }),
  ch('吗', {
    pinyin: ['ma'],
    gloss: 'question particle',
    components: ['口', '马'],
    decompositionType: 'pictophonetic',
    semantic: '口',
    phonetic: '马',
  }),
];
const by = new Map(all.map((c) => [c.char, c]));

describe('explainCharacter', () => {
  it('keeps the origin story for idea characters, with each part’s meaning', () => {
    const e = explainCharacter(by.get('好')!, by);
    expect(e.parts.map((p) => [p.char, p.gloss, p.role])).toEqual([
      ['女', 'woman', 'part'],
      ['子', 'child', 'part'],
    ]);
    expect(e.story).toBe('A woman 女 with a son 子');
    expect(e.sound).toBeNull();
  });

  it('names the meaning part and the sound part of sound-meaning characters', () => {
    const e = explainCharacter(by.get('妈')!, by);
    expect(e.parts.map((p) => p.role)).toEqual(['meaning', 'sound']);
    expect(e.sound).toBe('tone');
    expect(e.story).toBe(
      '女 (woman) hints at the meaning; 马 (mǎ) sounds the same apart from the tone.',
    );
  });

  it('treats a neutral-tone reading as a tone difference', () => {
    expect(explainCharacter(by.get('吗')!, by).sound).toBe('tone');
  });
});

describe('helpers', () => {
  it('shortens glosses to their first sense', () => {
    expect(shortGloss('man, person; people')).toBe('man, person');
  });
  it('finds characters that use a part', () => {
    expect(charactersWithPart('马', all).map((c) => c.char)).toEqual(['妈', '吗']);
  });
});

describe('displayGloss', () => {
  it('uses learner names for stroke parts and drops wrapping parentheses', async () => {
    const { displayGloss } = await import('./explain');
    expect(displayGloss(ch('乛', { gloss: 'kwukyel' }))).toBe('hook stroke');
    expect(displayGloss(ch('了', { gloss: '(completed action marker)' }))).toBe(
      'completed action marker',
    );
  });
});
