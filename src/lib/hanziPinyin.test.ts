import { hanziToSyllables, normalizeHanzi, type PinyinDict } from './hanziPinyin';

const dict: PinyinDict = {
  words: new Map([
    ['你好', 'nǐ hǎo'],
    ['我', 'wǒ'],
    ['是', 'shì'],
    ['学生', 'xué sheng'],
  ]),
  chars: new Map([
    ['学', 'xué'],
    ['生', 'shēng'],
    ['一', 'yī'],
  ]),
};

describe('hanziToSyllables', () => {
  it('prefers whole words, then characters, and marks unknown characters', () => {
    const out = hanziToSyllables('我是学生，龘', dict);
    expect(out.map((s) => s && s.marked)).toEqual(['wǒ', 'shì', 'xué', 'sheng', null]);
  });

  it('drops punctuation and turns digits into characters', () => {
    expect(normalizeHanzi('你好！1 a')).toBe('你好一');
    expect(hanziToSyllables('1', dict)[0]!.marked).toBe('yī');
  });
});
