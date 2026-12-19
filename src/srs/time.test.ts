import { DAY_MS, dayStartMs, dayToIso, journeyDay, studyDay } from './time';

const at = (iso: string) => Date.parse(iso);

describe('studyDay', () => {
  it('rolls over at 4 am local time, not midnight', () => {
    // UTC+0
    const d = studyDay(at('2026-12-20T12:00:00Z'), 0);
    expect(studyDay(at('2026-12-20T23:59:00Z'), 0)).toBe(d);
    expect(studyDay(at('2026-12-21T03:59:00Z'), 0)).toBe(d); // after midnight, still "today"
    expect(studyDay(at('2026-12-21T04:00:00Z'), 0)).toBe(d + 1);
  });

  it('uses the local offset', () => {
    // 02:00 UTC is 21:00 the previous evening in New York (UTC-5): same day as 15:00 UTC the day before.
    expect(studyDay(at('2026-12-21T02:00:00Z'), -300)).toBe(
      studyDay(at('2026-12-20T15:00:00Z'), -300),
    );
    // In Tokyo (UTC+9), 02:00 UTC is 11:00 local on the 21st.
    expect(studyDay(at('2026-12-21T02:00:00Z'), 540)).toBe(
      studyDay(at('2026-12-20T15:00:00Z'), 540) + 1,
    );
  });

  it('dayStartMs is the first moment of a study day', () => {
    for (const offset of [-300, 0, 60, 540]) {
      const day = studyDay(at('2026-12-20T12:00:00Z'), offset);
      const start = dayStartMs(day, offset);
      expect(studyDay(start, offset)).toBe(day);
      expect(studyDay(start - 1, offset)).toBe(day - 1);
      expect(dayStartMs(day + 1, offset) - start).toBe(DAY_MS);
    }
  });

  it('formats days and counts journey days', () => {
    const day = studyDay(at('2026-12-20T12:00:00Z'), 0);
    expect(dayToIso(day)).toBe('2026-12-20');
    expect(journeyDay(day, day)).toBe(1);
    expect(journeyDay(day + 29, day)).toBe(30);
  });
});
