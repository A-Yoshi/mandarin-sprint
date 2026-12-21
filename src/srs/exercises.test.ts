import { readFileSync } from 'node:fs';
import type { Sentence, Word } from '../data/schema';
import {
  ALL_TYPES,
  buildExercise,
  checkPinyin,
  clozeExercise,
  exerciseForCard,
  gradeBuild,
  lessonFor,
  makeExercise,
  matchExercise,
  practiceRound,
  ratingFor,
  shapeOfInput,
  synonymTyped,
  tonePickable,
  tonePickExercise,
  type ExercisePool,
} from './exercises';

const words = JSON.parse(readFileSync('public/data/words.json', 'utf8')) as Word[];
const sentences = JSON.parse(readFileSync('public/data/sentences.json', 'utf8')) as Sentence[];
const byId = new Map(words.map((w) => [w.id, w]));
const w = (simplified: string) => words.find((x) => x.simplified === simplified)!;

/** A seeded random source (mulberry32), so failures repeat. */
function seeded(seed = 1) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const known = words.filter((x) => x.learnOrder < 300);
const knownIds = new Set(known.map((x) => x.id));
const readable = sentences.filter((s) => s.wordIds.every((id) => knownIds.has(id)));
const pool: ExercisePool = { known, sentences: readable, canListen: true };

describe('pinyin answers', () => {
  it('accepts tone numbers, tone marks, spaces or none, v for ü', () => {
    expect(
      checkPinyin('ni3 hao3', w('你好') ?? { simplified: '你好', pinyinNumbered: 'ni3 hao3' }),
    ).toBe('correct');
    const nihao = { simplified: '你好', pinyinNumbered: 'ni3 hao3' };
    expect(checkPinyin('ni3hao3', nihao)).toBe('correct');
    expect(checkPinyin(' Nǐ hǎo ', nihao)).toBe('correct');
    expect(checkPinyin('nǐhǎo', nihao)).toBe('correct');
    expect(checkPinyin('nv3', { simplified: '女', pinyinNumbered: 'nv3' })).toBe('correct');
    expect(checkPinyin('nü3', { simplified: '女', pinyinNumbered: 'nv3' })).toBe('correct');
  });

  it('lets neutral tones go without a number, but not a wrong one', () => {
    const shenme = { simplified: '什么', pinyinNumbered: 'shen2 me5' };
    expect(checkPinyin('shen2 me', shenme)).toBe('correct');
    expect(checkPinyin('shen2 me5', shenme)).toBe('correct');
    expect(checkPinyin('shén me', shenme)).toBe('correct');
    expect(checkPinyin('shen2 me1', shenme)).toBe('close');
  });

  it('calls right sounds with wrong tones close, other sounds wrong', () => {
    const nihao = { simplified: '你好', pinyinNumbered: 'ni3 hao3' };
    expect(checkPinyin('ni2 hao3', nihao)).toBe('close');
    expect(checkPinyin('nihao', nihao)).toBe('close');
    expect(checkPinyin('ni3 hai3', nihao)).toBe('wrong');
  });

  it('accepts the spoken tones of 一 and 不, but keeps 3-3 in dictionary form', () => {
    const yiding = { simplified: '一定', pinyinNumbered: 'yi1 ding4' };
    expect(checkPinyin('yi1 ding4', yiding)).toBe('correct');
    expect(checkPinyin('yi2 ding4', yiding)).toBe('correct');
    expect(checkPinyin('yi4 ding4', yiding)).toBe('close');
    const buyao = { simplified: '不要', pinyinNumbered: 'bu4 yao4' };
    expect(checkPinyin('bu2 yao4', buyao)).toBe('correct');
    expect(checkPinyin('ni2 hao3', { simplified: '你好', pinyinNumbered: 'ni3 hao3' })).toBe(
      'close',
    );
  });

  it('reads the shape of mixed input', () => {
    expect(shapeOfInput('hǎo')).toEqual({ letters: 'hao', tones: [3] });
    expect(shapeOfInput('lu:4')).toEqual({ letters: 'lü', tones: [4] });
  });
});

describe('synonyms', () => {
  it('accepts another known word with the same meaning when only the meaning is shown', () => {
    const neng = w('能');
    const hui = w('会');
    expect(synonymTyped('hui4', neng, known)?.simplified).toBe('会');
    expect(synonymTyped('neng2', hui, known)?.simplified).toBe('能');
    expect(synonymTyped('ta1', neng, known)).toBeNull();
  });
});

describe('sentence building', () => {
  const s = readable.find((x) => x.tokens.length >= 5 && x.tokens.length <= 8)!;

  it('uses every word of the sentence plus two decoys, never punctuation', () => {
    const ex = buildExercise(s, 'zh', known, readable, seeded());
    if (ex.type !== 'build') throw new Error();
    expect(ex.tiles).toHaveLength(ex.answer.length + 2);
    expect(ex.answer.join('')).toBe(s.hanzi.replace(/[\p{P}\p{S}]/gu, ''));
    for (const t of ex.tiles) expect(t.text).not.toMatch(/^[\p{P}]+$/u);
    const decoys = ex.tiles.filter((t) => t.key.startsWith('d'));
    for (const d of decoys) expect(s.hanzi.includes(d.text)).toBe(false);
  });

  it('builds the English the other way, with decoys not in the translation', () => {
    const ex = buildExercise(s, 'en', known, readable, seeded(3));
    if (ex.type !== 'build') throw new Error();
    const own = new Set(ex.answer.map((x) => x.toLowerCase()));
    for (const d of ex.tiles.filter((t) => t.key.startsWith('d')))
      expect(own.has(d.text.toLowerCase())).toBe(false);
  });

  it('grades the order, and right words in another order as close', () => {
    expect(gradeBuild(['我', '是', '你'], ['我', '是', '你'], 'zh')).toBe('correct');
    expect(gradeBuild(['我', '是', '你'], ['你', '是', '我'], 'zh')).toBe('close');
    expect(gradeBuild(['我', '是', '你'], ['我', '是'], 'zh')).toBe('wrong');
    expect(gradeBuild(['I', 'am', 'you'], ['i', 'am', 'you'], 'en')).toBe('correct');
    // The same characters split differently still count.
    expect(gradeBuild(['我们', '去'], ['我', '们', '去'], 'zh')).toBe('correct');
  });

  it('rates: correct Good, close order Hard, close tones Again', () => {
    expect(ratingFor('correct', 'type-pinyin')).toBe(3);
    expect(ratingFor('close', 'build')).toBe(2);
    expect(ratingFor('close', 'type-pinyin')).toBe(1);
    expect(ratingFor('wrong', 'cloze')).toBe(1);
  });
});

describe('match, gap and tones', () => {
  it('pairs words whose meanings never overlap', () => {
    for (let seed = 1; seed < 30; seed++) {
      const ex = matchExercise(known, 'meaning', seeded(seed));
      if (ex?.type !== 'match') throw new Error();
      expect(ex.pairs.length).toBe(5);
      expect(new Set(ex.pairs.map((p) => p.other.toLowerCase())).size).toBe(5);
      expect(new Set(ex.pairs.map((p) => p.hanzi)).size).toBe(5);
    }
  });

  it('fills a gap with one right answer and options not in the sentence', () => {
    let made = 0;
    for (const s of readable.slice(0, 300)) {
      const ex = clozeExercise(s, known, seeded(made + 1));
      if (!ex || ex.type !== 'cloze') continue;
      made++;
      expect(ex.options).toHaveLength(4);
      expect(ex.options.filter((o) => o.correct)).toHaveLength(1);
      const answer = ex.options.find((o) => o.correct)!;
      expect(s.tokens[ex.gap]).toBe(answer.text);
      for (const o of ex.options.filter((o) => !o.correct)) {
        expect(s.hanzi.includes(o.text)).toBe(false);
        expect(knownIds.has(o.id)).toBe(true);
        const sound = (id: string) => byId.get(id)!.pinyinNumbered.replace(/\d/g, '');
        expect(sound(o.id)).not.toBe(sound(answer.id));
      }
      // Never a particle in the gap.
      expect(['u', 'y', 'e']).not.toContain(byId.get(answer.id)!.pos);
    }
    expect(made).toBeGreaterThan(150);
  });

  it('picks tones only for words recorded with their dictionary tones', () => {
    expect(tonePickable({ simplified: '你好', pinyinNumbered: 'ni3 hao3' })).toBe(false);
    expect(tonePickable({ simplified: '一定', pinyinNumbered: 'yi1 ding4' })).toBe(false);
    expect(tonePickable({ simplified: '知道', pinyinNumbered: 'zhi1 dao4' })).toBe(true);
    const ex = tonePickExercise(w('知道'), seeded());
    if (ex?.type !== 'tone-pick') throw new Error();
    expect(ex.options.find((o) => o.correct)!.text).toBe('zhī dào');
    expect(new Set(ex.options.map((o) => o.text)).size).toBe(ex.options.length);
    for (const o of ex.options) expect(o.id).not.toMatch(/3-3/);
  });
});

describe('rounds, lessons and review cards', () => {
  it('makes every type from a pool, and none that need audio without a voice', () => {
    for (const t of ALL_TYPES) expect(makeExercise(t, pool, seeded(5))).not.toBeNull();
    expect(makeExercise('listen-build', { ...pool, canListen: false }, seeded())).toBeNull();
    expect(makeExercise('tone-pick', { ...pool, canListen: false }, seeded())).toBeNull();
  });

  it('makes a practice round without repeats', () => {
    const round = practiceRound(ALL_TYPES, pool, seeded(9), 10);
    expect(round).toHaveLength(10);
    expect(new Set(round.map((e) => e.id)).size).toBe(10);
  });

  it('builds a lesson for new words that covers each word', () => {
    const batch = words.filter((x) => x.learnOrder >= 150 && x.learnOrder < 155);
    const teaching = new Map<string, Sentence>();
    for (const b of batch) {
      const s = readable.find((x) => x.wordIds.includes(b.id) && x.tokens.length < 9);
      if (s) teaching.set(b.id, s);
    }
    const lesson = lessonFor(batch, teaching, pool, seeded(2));
    expect(lesson[0]!.type).toBe('match');
    const perWord = lesson.filter((e) => ['type-pinyin', 'tone-pick', 'cloze'].includes(e.type));
    expect(perWord).toHaveLength(5);
    expect(lesson.length).toBeGreaterThanOrEqual(7);
  });

  it('turns about half the sentence and production cards into exercises', () => {
    const s = readable.find((x) => x.tokens.length >= 4 && x.tokens.length <= 8)!;
    let shown = 0;
    for (let day = 0; day < 200; day++) {
      const ex = exerciseForCard(
        { type: 'sentence', ref: s.id, wordId: s.targetWordId },
        'some',
        day,
        { sentence: s, pool },
        seeded(day + 1),
      );
      if (ex) shown++;
    }
    expect(shown).toBeGreaterThan(60);
    expect(shown).toBeLessThan(140);
    const recognition = exerciseForCard(
      { type: 'recognition', ref: 'w0001', wordId: 'w0001' },
      'all',
      0,
      { pool },
      seeded(),
    );
    expect(recognition).toBeNull();
    const prod = exerciseForCard(
      { type: 'production', ref: 'w0002', wordId: 'w0002' },
      'all',
      0,
      { word: byId.get('w0002')!, pool },
      seeded(),
    );
    expect(prod?.type).toBe('type-pinyin');
  });
});
