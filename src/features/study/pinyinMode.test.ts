import { canPeek, pinyinShown } from './pinyinMode';

describe('pinyin mode', () => {
  it('shows pinyin always, after answering, or never', () => {
    expect(pinyinShown('always', false)).toBe(true);
    expect(pinyinShown('answer', false)).toBe(false);
    expect(pinyinShown('answer', true)).toBe(true);
    expect(pinyinShown('never', true)).toBe(false);
  });

  it('offers a peek only while pinyin waits for the answer', () => {
    expect(canPeek('answer', false)).toBe(true);
    expect(canPeek('answer', true)).toBe(false);
    expect(canPeek('always', false)).toBe(false);
    expect(canPeek('never', false)).toBe(false);
  });
});
