import { effectiveEvents } from './engine';
import { makeEvent, type NewEvent } from './events';
import { bootcampStatus, lessonRef, testRef, toneAccuracy, weakest } from './practice';

const ev = (e: NewEvent, at = 1) => makeEvent(e, at);

describe('toneAccuracy', () => {
  it('sums drills and tests per tone and pair, ignoring other keys', () => {
    const acc = toneAccuracy([
      ev({ type: 'activity', kind: 'tone-drill', detail: { '3': [1, 2], '3-4': [2, 2] } }),
      ev({
        type: 'activity',
        kind: 'bootcamp',
        ref: testRef(1),
        score: 1,
        detail: { '3': [3, 3], junk: [1, 1] },
      }),
      ev({ type: 'activity', kind: 'listening', detail: { '1': [0, 9] } }),
    ]);
    expect(acc.get('3')).toEqual({ correct: 4, total: 5 });
    expect(acc.get('3-4')).toEqual({ correct: 2, total: 2 });
    expect(acc.has('junk')).toBe(false);
    expect(acc.has('1')).toBe(false);
  });

  it('lists the weakest with enough tries', () => {
    const acc = new Map([
      ['1', { correct: 9, total: 10 }],
      ['3', { correct: 2, total: 10 }],
      ['2-3', { correct: 0, total: 1 }],
      ['4', { correct: 5, total: 10 }],
    ]);
    expect(weakest(acc, 2).map((w) => w.key)).toEqual(['3', '4']);
  });
});

describe('bootcampStatus', () => {
  it('unlocks the next day after passing, keeps the best score, and tracks lessons', () => {
    let s = bootcampStatus([]);
    expect(s.unlockedThrough).toBe(1);
    const events = [
      ev({ type: 'activity', kind: 'bootcamp', ref: lessonRef(1, 0) }),
      ev({ type: 'activity', kind: 'bootcamp', ref: testRef(1), score: 0.6 }),
      ev({ type: 'activity', kind: 'bootcamp', ref: testRef(1), score: 0.9 }),
      ev({ type: 'activity', kind: 'bootcamp', ref: testRef(2), score: 0.7 }),
    ];
    s = bootcampStatus(events);
    expect(s.best.get(1)).toBe(0.9);
    expect([...s.passed]).toEqual([1]);
    expect(s.unlockedThrough).toBe(2);
    expect(s.lessonsDone.has('1:0')).toBe(true);
    expect(s.complete).toBe(false);
  });

  it('undoing a passing test locks the next day again', () => {
    const pass = ev({ type: 'activity', kind: 'bootcamp', ref: testRef(1), score: 1 });
    const undo = ev({ type: 'undo', targetId: pass.id }, 2);
    expect(bootcampStatus(effectiveEvents([pass, undo])).unlockedThrough).toBe(1);
  });

  it('is complete after all seven tests', () => {
    const all = [1, 2, 3, 4, 5, 6, 7].map((d) =>
      ev({ type: 'activity', kind: 'bootcamp', ref: testRef(d), score: 0.8 }),
    );
    const s = bootcampStatus(all);
    expect(s.complete).toBe(true);
    expect(s.unlockedThrough).toBe(7);
  });
});
