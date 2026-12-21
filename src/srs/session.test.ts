import type { CardRecord } from './engine';
import type { QueueItem } from './queue';
import { createScheduler } from './scheduler';
import {
  formatInterval,
  pickNext,
  planSession,
  previewIntervals,
  SECONDS,
  stepSeconds,
  type PlanInput,
  type Step,
} from './session';

const base: PlanInput = {
  minutes: 30,
  mode: 'today',
  due: 300,
  listeningDue: 100,
  newRemaining: 33,
  bootcampDay: null,
};
const total = (steps: Step[]) => steps.reduce((t, s) => t + stepSeconds(s), 0);
const secondsOf = (steps: Step[], pred: (s: Step) => boolean) =>
  steps.filter(pred).reduce((t, s) => t + stepSeconds(s), 0);

describe('planSession', () => {
  it('follows each batch of new words with a lesson when lessons are on', () => {
    const steps = planSession({ ...base, lessons: true });
    const i = steps.findIndex((s) => s.kind === 'learn');
    expect(i).toBeGreaterThanOrEqual(0);
    const learn = steps[i]!;
    expect(steps[i + 1]).toEqual({
      kind: 'lesson',
      count: learn.kind === 'learn' ? learn.count : 0,
    });
    expect(steps.some((s) => s.kind === 'review' && s.label === 'First review')).toBe(false);
    expect(total(steps)).toBeLessThanOrEqual(30 * 60 * 1.05);
  });

  it('splits a busy day roughly 45/25/15/15 and fits the time', () => {
    const steps = planSession(base);
    const t = total(steps);
    expect(t).toBeLessThanOrEqual(30 * 60 * 1.05);
    const reviews = secondsOf(steps, (s) => s.kind === 'review' && s.filter === 'all');
    const listening = secondsOf(steps, (s) => s.kind === 'review' && s.filter === 'listening');
    const learn = secondsOf(steps, (s) => s.kind === 'learn');
    const practice = secondsOf(steps, (s) => s.kind === 'tones' || s.kind === 'bootcamp');
    expect(reviews / t).toBeGreaterThan(0.4);
    expect(reviews / t).toBeLessThan(0.65);
    expect(learn / t).toBeGreaterThan(0.15);
    expect(listening / t).toBeGreaterThan(0.1);
    expect(practice / t).toBeGreaterThan(0.1);
  });

  it('interleaves activities instead of one block of flashcards', () => {
    const kinds = planSession(base).map((s) => s.kind);
    expect(kinds[0]).toBe('review');
    expect(kinds.indexOf('learn')).toBeLessThan(kinds.lastIndexOf('review'));
    expect(kinds).toContain('tones');
  });

  it('follows every learn step with a first review of those words', () => {
    const steps = planSession(base);
    steps.forEach((s, i) => {
      if (s.kind === 'learn')
        expect(steps[i + 1]).toMatchObject({ kind: 'review', count: s.count });
    });
  });

  it('gives unused review time to new words, within the daily limit', () => {
    const light = planSession({ ...base, due: 0, listeningDue: 0, newRemaining: 33 });
    const learned = light
      .filter((s) => s.kind === 'learn')
      .reduce((n, s) => n + (s as { count: number }).count, 0);
    expect(learned).toBeGreaterThan(10);
    expect(learned).toBeLessThanOrEqual(33);
    const capped = planSession({ ...base, due: 0, listeningDue: 0, newRemaining: 4 });
    expect(
      capped
        .filter((s) => s.kind === 'learn')
        .reduce((n, s) => n + (s as { count: number }).count, 0),
    ).toBe(4);
  });

  it('alternates shadowing and tone drills once there are sentences to shadow', () => {
    const kinds = (n: number) =>
      planSession({ ...base, minutes: 45, shadowSentences: n })
        .filter((s) => s.kind === 'shadow' || s.kind === 'tones')
        .map((s) => s.kind);
    expect(kinds(0).every((k) => k === 'tones')).toBe(true);
    expect(kinds(2).every((k) => k === 'tones')).toBe(true);
    const mixed = kinds(12);
    expect(mixed[0]).toBe('shadow');
    expect(mixed).toContain('tones');
    expect(planSession({ ...base, shadowSentences: 12 })).toContainEqual({
      kind: 'shadow',
      count: 5,
    });
  });

  it('puts the bootcamp lesson in the practice slot during week 1', () => {
    expect(planSession({ ...base, bootcampDay: 3 })).toContainEqual({ kind: 'bootcamp', day: 3 });
  });

  it('has quick modes for just reviews and just listening', () => {
    expect(planSession({ ...base, mode: 'reviews' })).toEqual([
      { kind: 'review', count: 300, filter: 'all', label: 'Reviews' },
    ]);
    expect(planSession({ ...base, mode: 'listening' })).toEqual([
      { kind: 'review', count: 100, filter: 'listening', label: 'Listening' },
    ]);
    expect(planSession({ ...base, mode: 'reviews', due: 0 })).toEqual([]);
  });

  it('scales with session length', () => {
    expect(total(planSession({ ...base, minutes: 15 }))).toBeLessThan(
      total(planSession({ ...base, minutes: 45 })),
    );
    expect(SECONDS.review).toBeGreaterThan(0);
  });
});

const item = (
  id: string,
  kind: QueueItem['kind'],
  due: number,
  type = 'recognition',
): QueueItem => ({
  kind,
  due,
  card: { spec: { id, type, group: id } } as unknown as CardRecord,
});

describe('pickNext', () => {
  const now = 1_000_000;

  it('shows due learning cards and reviews before new cards', () => {
    const q = [item('l', 'learning', now - 1), item('r', 'review', now - 5), item('n', 'new', 0)];
    expect(pickNext(q, now)!.card.spec.id).toBe('l');
  });

  it('waits on learning cards that are not due yet if anything else is left', () => {
    const q = [item('l', 'learning', now + 60_000), item('n', 'new', 0)];
    expect(pickNext(q, now)!.card.spec.id).toBe('n');
    expect(pickNext([q[0]!], now)!.card.spec.id).toBe('l');
  });

  it('avoids the card just answered unless it is the only one', () => {
    const q = [item('a', 'learning', now - 1), item('b', 'review', now)];
    expect(pickNext(q, now, { avoid: 'a' })!.card.spec.id).toBe('b');
    expect(pickNext([q[0]!], now, { avoid: 'a' })!.card.spec.id).toBe('a');
  });

  it('filters to listening cards', () => {
    const q = [item('r', 'review', 0), item('s', 'review', 0, 'sentence')];
    expect(pickNext(q, now, { filter: 'listening' })!.card.spec.id).toBe('s');
    expect(pickNext([], now)).toBeNull();
  });
});

describe('intervals', () => {
  it('previews longer intervals for better ratings', () => {
    const card = { fsrs: null } as unknown as CardRecord;
    const p = previewIntervals(createScheduler(), card, Date.parse('2026-12-20T10:00:00Z'));
    expect(p[1]).toBeLessThan(p[3]);
    expect(p[3]).toBeLessThanOrEqual(p[4]);
  });

  it('formats intervals compactly', () => {
    expect(formatInterval(30_000)).toBe('1m');
    expect(formatInterval(10 * 60_000)).toBe('10m');
    expect(formatInterval(5 * 3_600_000)).toBe('5h');
    expect(formatInterval(3 * 86_400_000)).toBe('3d');
    expect(formatInterval(90 * 86_400_000)).toBe('3mo');
    expect(formatInterval(500 * 86_400_000)).toBe('1.4y');
  });
});
