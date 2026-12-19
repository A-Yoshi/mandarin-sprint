import type { Word } from '../../data/schema';
import { meaningOptions } from './learnCheck';

const w = (id: number, gloss: string): Word =>
  ({ id: `w${id}`, simplified: `字${id}`, glosses: [gloss], learnOrder: id }) as unknown as Word;

describe('meaningOptions', () => {
  const words = [
    w(0, 'of'),
    w(1, 'I; me'),
    w(2, 'you'),
    w(3, 'to be'),
    w(4, 'you'),
    w(90, 'far away'),
  ];

  it('offers the right meaning plus distinct nearby ones', () => {
    let seed = 1;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const opts = meaningOptions(words[1]!, words, rand);
    expect(opts).toHaveLength(4);
    expect(opts.filter((o) => o.correct)).toEqual([{ text: 'I; me', correct: true }]);
    expect(new Set(opts.map((o) => o.text)).size).toBe(4);
    expect(opts.map((o) => o.text)).not.toContain('far away');
  });
});
