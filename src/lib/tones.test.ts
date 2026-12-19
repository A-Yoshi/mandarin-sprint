import { HALF_THIRD, TONE_PAIRS, TONE_SHAPES, patternKey, targetShapes } from './tones';

describe('targetShapes', () => {
  it('uses full shapes for single syllables', () => {
    expect(targetShapes([{ hanzi: '马', tone: 3 }])[0]!.shape).toEqual(TONE_SHAPES[3]);
  });

  it('applies 3-3 sandhi and the half third tone', () => {
    const t = targetShapes([
      { hanzi: '你', tone: 3 },
      { hanzi: '好', tone: 3 },
    ]);
    expect(t.map((s) => [s.written, s.spoken])).toEqual([
      [3, 2],
      [3, 3],
    ]);
    const t2 = targetShapes([
      { hanzi: '每', tone: 3 },
      { hanzi: '天', tone: 1 },
    ]);
    expect(t2[0]!.shape).toEqual(HALF_THIRD);
  });

  it('changes 不 before a fourth tone and places neutral tones by context', () => {
    const bu = targetShapes([
      { hanzi: '不', tone: 4 },
      { hanzi: '是', tone: 4 },
    ]);
    expect(bu[0]!.spoken).toBe(2);
    const neutral = targetShapes([
      { hanzi: '妈', tone: 1 },
      { hanzi: '妈', tone: 5 },
    ]);
    expect(neutral[1]!.shape).toEqual([2, 2]);
  });

  it('lists the 20 tone pairs', () => {
    expect(TONE_PAIRS).toHaveLength(20);
    expect(new Set(TONE_PAIRS.map(patternKey)).size).toBe(20);
    expect(patternKey([3, 5])).toBe('3-5');
  });
});
