import { syllables } from '../../lib/pinyin';
import { compareSyllables, splitSyllable } from './compare';

const s = (text: string) => syllables(text);

describe('compareSyllables', () => {
  it('scores an exact match as 1', () => {
    const r = compareSyllables(s('nǐ hǎo'), s('nǐ hǎo'));
    expect(r.results.map((x) => x.match)).toEqual(['match', 'match']);
    expect(r.score).toBe(1);
  });

  it('separates tone slips, near misses and misses', () => {
    const r = compareSyllables(s('mǎi shū'), s('mài sū'));
    expect(r.results.map((x) => x.match)).toEqual(['tone', 'close']);
  });

  it('keeps alignment when a syllable is missing or extra', () => {
    const missing = compareSyllables(s('wǒ shì xué sheng'), s('wǒ xué sheng'));
    expect(missing.results.map((x) => x.match)).toEqual(['match', 'miss', 'match', 'match']);
    const extra = compareSyllables(s('wǒ shì'), [...s('wǒ ā shì')]);
    expect(extra.results.map((x) => x.match)).toEqual(['match', 'match']);
  });

  it('counts unknown heard characters as misses', () => {
    const r = compareSyllables(s('nǐ'), [null]);
    expect(r.results[0]!.match).toBe('miss');
    expect(r.score).toBe(0);
  });

  it('splits initials and finals', () => {
    expect(splitSyllable('zhang')).toEqual(['zh', 'ang']);
    expect(splitSyllable('an')).toEqual(['', 'an']);
    expect(splitSyllable('er')).toEqual(['', 'er']);
  });
});
