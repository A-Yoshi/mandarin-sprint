import type { Tone } from './pinyin';
import { applySandhi } from './sandhi';

const s = (hanzi: string, tones: number[]) =>
  [...hanzi].map((h, i) => ({ hanzi: h, tone: tones[i] as Tone }));

describe('applySandhi', () => {
  it('3 + 3 → 2 + 3', () => {
    expect(applySandhi(s('你好', [3, 3]))).toEqual([2, 3]);
    expect(applySandhi(s('可以', [3, 3]))).toEqual([2, 3]);
  });

  it('turns all but the last of a third-tone run into second tones', () => {
    expect(applySandhi(s('我也很好', [3, 3, 3, 3]))).toEqual([2, 2, 2, 3]);
  });

  it('leaves other tone pairs alone', () => {
    expect(applySandhi(s('中国', [1, 2]))).toEqual([1, 2]);
    expect(applySandhi(s('好吃', [3, 1]))).toEqual([3, 1]);
  });

  it('不 becomes bú before a fourth tone only', () => {
    expect(applySandhi(s('不是', [4, 4]))).toEqual([2, 4]);
    expect(applySandhi(s('不好', [4, 3]))).toEqual([4, 3]);
    expect(applySandhi(s('不吃', [4, 1]))).toEqual([4, 1]);
  });

  it('一 becomes yí before a fourth tone and yì before others', () => {
    expect(applySandhi(s('一个', [1, 4]))).toEqual([2, 4]);
    expect(applySandhi(s('一天', [1, 1]))).toEqual([4, 1]);
    expect(applySandhi(s('一起', [1, 3]))).toEqual([4, 3]);
    expect(applySandhi(s('一年', [1, 2]))).toEqual([4, 2]);
  });

  it('一 keeps its first tone at the end and in numbers', () => {
    expect(applySandhi(s('统一', [3, 1]))).toEqual([3, 1]);
    expect(applySandhi(s('第一', [4, 1]))).toEqual([4, 1]);
    expect(applySandhi(s('十一', [2, 1]))).toEqual([2, 1]);
    expect(applySandhi(s('一百', [1, 3]))).toEqual([1, 3]);
  });

  it('applies 一 before checking 3-3', () => {
    // 一起 yì qǐ: 一 becomes 4, so no 3-3 chain forms with what follows.
    expect(applySandhi(s('一起走', [1, 3, 3]))).toEqual([4, 2, 3]);
  });
});
