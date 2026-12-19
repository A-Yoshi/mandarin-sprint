import { formatUpdated } from './formatUpdated';

describe('formatUpdated', () => {
  it('formats a date with month, day, year and time', () => {
    const out = formatUpdated('2026-12-19T21:46:05+00:00');
    expect(out).toMatch(/^[A-Z][a-z]{2} \d{1,2}, 2026, \d{1,2}:\d{2}\s?[AP]M$/);
  });

  it('returns null for missing or broken values', () => {
    expect(formatUpdated(undefined)).toBeNull();
    expect(formatUpdated('not a date')).toBeNull();
  });
});
