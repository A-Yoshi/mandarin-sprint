import type { Word } from '../../data/schema';
import { meaningOptions, senses } from './learnCheck';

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

  it('never offers a second right answer', () => {
    const pool = [
      w(1, 'can'),
      w(2, 'can; to have the skill'),
      w(3, 'where?'),
      w(4, 'to eat'),
      w(5, 'red'),
      w(6, 'cold'),
    ];
    for (let i = 0; i < 20; i++) {
      const texts = meaningOptions(pool[0]!, pool, Math.random).map((o) => o.text);
      expect(texts).not.toContain('can; to have the skill');
    }
  });

  it('normalizes senses for comparing', () => {
    expect(senses('to see; to watch (a film)')).toEqual(['see', 'watch']);
    expect(senses('where?')).toEqual(['where']);
  });
});
