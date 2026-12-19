import { PLAN_TOTAL_WORDS, firstIndexOfDay, suggestedDay } from './plan';

describe('plan', () => {
  it('covers 850 words in 30 days (option b)', () => {
    expect(PLAN_TOTAL_WORDS).toBe(850);
    expect(suggestedDay(PLAN_TOTAL_WORDS - 1)).toBe(30);
    expect(suggestedDay(PLAN_TOTAL_WORDS)).toBe(31);
  });

  it('uses 13 words/day in the bootcamp, then 33/day', () => {
    expect(suggestedDay(0)).toBe(1);
    expect(suggestedDay(12)).toBe(1);
    expect(suggestedDay(13)).toBe(2);
    expect(suggestedDay(90)).toBe(7);
    expect(suggestedDay(91)).toBe(8);
    expect(suggestedDay(91 + 33)).toBe(9);
  });

  it('firstIndexOfDay is the inverse of suggestedDay', () => {
    for (let day = 1; day <= 32; day++) {
      const i = firstIndexOfDay(day);
      expect(suggestedDay(i)).toBe(day);
      if (i > 0) expect(suggestedDay(i - 1)).toBe(day - 1);
    }
  });
});
