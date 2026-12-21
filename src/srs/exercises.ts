/**
 * Exercises built from the course data: sentence building, listening, typing
 * pinyin, matching pairs, filling a gap and picking tones. Pure functions:
 * they only rearrange words and checked sentences the learner already knows,
 * so no new Chinese is ever made up here.
 */
import type { Sentence, Word } from '../data/schema';
import { parseMarked, parseNumbered, type Tone } from '../lib/pinyin';
import { applySandhi } from '../lib/sandhi';
import { senses } from '../features/study/learnCheck';
import type { Rating } from './events';

export type ExerciseType =
  'build' | 'listen-build' | 'type-pinyin' | 'match' | 'cloze' | 'tone-pick';

export interface Tile {
  /** Unique within the exercise (two tiles can show the same text). */
  key: string;
  text: string;
  /** Pinyin for Chinese tiles. */
  pinyin?: string;
}

export type Exercise =
  | {
      type: 'build';
      id: string;
      sentence: Sentence;
      /** 'zh': see the English, build the Chinese. 'en': the reverse. */
      to: 'zh' | 'en';
      tiles: Tile[];
      answer: string[];
    }
  | { type: 'listen-build'; id: string; sentence: Sentence; tiles: Tile[]; answer: string[] }
  | {
      type: 'type-pinyin';
      id: string;
      word: Word;
      /** What the learner sees: the meaning (recall the word), the sound (dictation) or the characters (read it). */
      cue: PinyinCue;
    }
  | { type: 'match'; id: string; side: 'meaning' | 'pinyin'; pairs: MatchPair[] }
  | {
      type: 'cloze';
      id: string;
      sentence: Sentence;
      /** Index into sentence.tokens of the gap. */
      gap: number;
      options: ChoiceOption[];
    }
  | { type: 'tone-pick'; id: string; word: Word; options: ChoiceOption[] };

export type PinyinCue = 'meaning' | 'audio' | 'hanzi';

export interface MatchPair {
  wordId: string;
  hanzi: string;
  other: string;
}

export interface ChoiceOption {
  /** Word id for cloze options; tone pattern ("3-4") for tone picks. */
  id: string;
  text: string;
  pinyin?: string;
  correct: boolean;
}

/** How an answer went: right, nearly (right words in another order, or right sounds with the wrong tones), or wrong. */
export type Outcome = 'correct' | 'close' | 'wrong';

/** Exercises rate their card automatically. "Close" counts as remembered with difficulty only for word order. */
export function ratingFor(outcome: Outcome, type: ExerciseType): Rating {
  if (outcome === 'correct') return 3;
  if (outcome === 'close' && (type === 'build' || type === 'listen-build')) return 2;
  return 1;
}

/** Word ids an exercise tests (to credit or fault each word). */
export function wordsIn(ex: Exercise): string[] {
  switch (ex.type) {
    case 'build':
    case 'listen-build':
      return ex.sentence.wordIds;
    case 'cloze':
      return [ex.options.find((o) => o.correct)!.id];
    case 'type-pinyin':
    case 'tone-pick':
      return [ex.word.id];
    case 'match':
      return ex.pairs.map((p) => p.wordId);
  }
}

const PUNCT = /^[\p{P}\p{S}]+$/u;
const isPunct = (t: string) => PUNCT.test(t);

function shuffle<T>(items: readonly T[], rand: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

function pick<T>(items: readonly T[], n: number, rand: () => number): T[] {
  return shuffle(items, rand).slice(0, n);
}

/** Sentences that suit building: checked, 3–9 words. */
export function buildable(s: Sentence): boolean {
  if (s.source !== 'tatoeba' && !s.reviewed) return false;
  const words = s.tokens.filter((t) => !isPunct(t)).length;
  return words >= 3 && words <= 9 && englishWords(s.english).length <= 12;
}

/** Chinese tiles: the sentence's words (no punctuation), with their pinyin. */
function chineseTiles(s: Sentence): Tile[] {
  const py = s.pinyin.split(' | ');
  return s.tokens.flatMap((text, i) =>
    isPunct(text) ? [] : [{ key: `t${i}`, text, pinyin: py[i] ?? '' }],
  );
}

export function englishWords(english: string): string[] {
  return english
    .split(/\s+/)
    .map((w) => w.replace(/^[^\p{L}\p{N}']+|[^\p{L}\p{N}']+$/gu, ''))
    .filter(Boolean);
}

/** Two known words that aren't in the sentence, as decoy tiles. */
function chineseDecoys(s: Sentence, known: readonly Word[], rand: () => number): Tile[] {
  const pool = known.filter(
    (w) =>
      w.simplified.length <= 2 && !s.hanzi.includes(w.simplified) && !/[一不]/.test(w.simplified),
  );
  return pick(pool, 2, rand).map((w, i) => ({
    key: `d${i}`,
    text: w.simplified,
    pinyin: w.pinyin,
  }));
}

export function buildExercise(
  s: Sentence,
  to: 'zh' | 'en',
  known: readonly Word[],
  others: readonly Sentence[],
  rand: () => number,
): Exercise {
  if (to === 'zh') {
    const tiles = chineseTiles(s);
    return {
      type: 'build',
      id: `build-zh:${s.id}`,
      sentence: s,
      to,
      answer: tiles.map((t) => t.text),
      tiles: shuffle([...tiles, ...chineseDecoys(s, known, rand)], rand),
    };
  }
  const words = englishWords(s.english);
  const own = new Set(words.map((w) => w.toLowerCase()));
  const decoyPool = [
    ...new Set(
      others
        .filter((o) => o.id !== s.id)
        .flatMap((o) => englishWords(o.english))
        .filter((w) => w.length > 2 && !own.has(w.toLowerCase()))
        .map((w) => w.toLowerCase()),
    ),
  ];
  const decoys = pick(decoyPool, 2, rand);
  return {
    type: 'build',
    id: `build-en:${s.id}`,
    sentence: s,
    to,
    answer: words,
    tiles: shuffle(
      [
        ...words.map((text, i) => ({ key: `e${i}`, text })),
        ...decoys.map((text, i) => ({ key: `d${i}`, text })),
      ],
      rand,
    ),
  };
}

export function listenBuildExercise(
  s: Sentence,
  known: readonly Word[],
  rand: () => number,
): Exercise {
  const tiles = chineseTiles(s);
  return {
    type: 'listen-build',
    id: `listen:${s.id}`,
    sentence: s,
    answer: tiles.map((t) => t.text),
    tiles: shuffle([...tiles, ...chineseDecoys(s, known, rand)], rand),
  };
}

/** Grades a built sentence. Chinese compares the characters; English ignores case. */
export function gradeBuild(
  answer: readonly string[],
  built: readonly string[],
  to: 'zh' | 'en',
): Outcome {
  const norm = (xs: readonly string[]) =>
    to === 'zh' ? xs.join('') : xs.map((x) => x.toLowerCase()).join(' ');
  if (norm(answer) === norm(built)) return 'correct';
  const bag = (xs: readonly string[]) =>
    [...xs]
      .map((x) => x.toLowerCase())
      .sort()
      .join('|');
  return bag(answer) === bag(built) ? 'close' : 'wrong';
}

interface PinyinShape {
  /** Letters only, ü as "ü". */
  letters: string;
  /** Tones of the syllables that have one (neutral tones are left out). */
  tones: Tone[];
}

function shapeOfNumbered(text: string): PinyinShape {
  const parts = text.toLowerCase().match(/[a-zü:v]+[0-5]?/g) ?? [];
  const sylls = parts.map(parseNumbered);
  return {
    letters: sylls.map((s) => s.base).join(''),
    tones: sylls.map((s) => s.tone).filter((t) => t !== 5),
  };
}

function shapeOfMarked(text: string): PinyinShape {
  const s = parseMarked(text.toLowerCase().replace(/[\s'’-]+/g, ''));
  // parseMarked keeps only one tone; collect every marked vowel in order.
  const tones: Tone[] = [];
  for (const ch of text.normalize('NFC')) {
    const t = parseMarked(ch).tone;
    if (t !== 5) tones.push(t);
  }
  return { letters: s.base, tones };
}

/** The learner's typed pinyin: tone numbers ("ni3 hao3", "ni3hao3") or tone marks ("nǐ hǎo"). */
export function shapeOfInput(input: string): PinyinShape {
  const text = input.trim().normalize('NFC');
  return /\d/.test(text) ? shapeOfNumbered(text) : shapeOfMarked(text);
}

/**
 * Checks typed pinyin against a word. Tones must match the dictionary tones;
 * for words with 一 or 不 the spoken (changed) tones are accepted too, as many
 * textbooks write them. Neutral tones may be left without a number.
 */
export function checkPinyin(
  input: string,
  word: Pick<Word, 'pinyinNumbered' | 'simplified'>,
): Outcome {
  const got = shapeOfInput(input);
  const want = shapeOfNumbered(word.pinyinNumbered);
  if (got.letters !== want.letters) return 'wrong';
  const same = (a: readonly Tone[], b: readonly Tone[]) =>
    a.length === b.length && a.every((t, i) => t === b[i]);
  if (same(got.tones, want.tones)) return 'correct';
  if (/[一不]/.test(word.simplified)) {
    const sylls = word.pinyinNumbered.split(/\s+/).map(parseNumbered);
    const chars = [...word.simplified];
    if (chars.length === sylls.length) {
      const spoken = applySandhi(sylls.map((s, i) => ({ hanzi: chars[i]!, tone: s.tone })));
      // Only the 一/不 change: keep 3-3 in dictionary form.
      const yiBu = spoken.map((t, i) => (/[一不]/.test(chars[i]!) ? t : sylls[i]!.tone));
      if (
        same(
          got.tones,
          yiBu.filter((t) => t !== 5),
        )
      )
        return 'correct';
    }
  }
  return 'close';
}

/**
 * From a meaning alone, another known word can be right too (能 and 会 both
 * mean "can"). Returns that word when the typed pinyin is one with a shared
 * meaning, so it can be accepted.
 */
export function synonymTyped(input: string, word: Word, known: readonly Word[]): Word | null {
  const own = new Set(word.glosses.flatMap(senses));
  for (const k of known) {
    if (k.id === word.id || k.simplified === word.simplified) continue;
    if (!k.glosses.flatMap(senses).some((x) => own.has(x))) continue;
    if (checkPinyin(input, k) === 'correct') return k;
  }
  return null;
}

/** A short label for a word's meaning: its first sense ("to have; there is" → "to have"). */
export function shortMeaning(w: Pick<Word, 'glosses'>): string {
  return w.glosses[0]!.split(';')[0]!.trim();
}

/** 3–5 words to pair with their meaning or pinyin; labels never overlap. */
export function matchExercise(
  words: readonly Word[],
  side: 'meaning' | 'pinyin',
  rand: () => number,
  size = 5,
): Exercise | null {
  const chosen: Word[] = [];
  const usedSenses = new Set<string>();
  const usedLabels = new Set<string>();
  const usedHanzi = new Set<string>();
  for (const w of shuffle(words, rand)) {
    if (chosen.length >= size) break;
    const label = side === 'meaning' ? shortMeaning(w) : w.pinyin.toLowerCase();
    const ss = w.glosses.flatMap(senses);
    if (usedHanzi.has(w.simplified) || usedLabels.has(label.toLowerCase())) continue;
    if (side === 'meaning' && ss.some((s) => usedSenses.has(s))) continue;
    chosen.push(w);
    usedHanzi.add(w.simplified);
    usedLabels.add(label.toLowerCase());
    ss.forEach((s) => usedSenses.add(s));
  }
  if (chosen.length < 3) return null;
  return {
    type: 'match',
    id: `match:${side}:${chosen.map((w) => w.id).join(',')}`,
    side,
    pairs: chosen.map((w) => ({
      wordId: w.id,
      hanzi: w.simplified,
      other: side === 'meaning' ? shortMeaning(w) : w.pinyin,
    })),
  };
}

/** Rough word classes, for choosing gap-fill options of the same kind. */
function wordClass(pos: string | null): string | null {
  if (!pos) return null;
  if (/^(n|nr|ns|nz|s|r)$/.test(pos)) return 'nominal';
  if (/^(v|vd|a)$/.test(pos)) return 'predicate';
  if (pos === 'd') return 'adverb';
  if (/^(m|q|mq|qt|qv)$/.test(pos)) return 'number';
  // Particles, prepositions, conjunctions, time and place words are left out:
  // too often two of them would fit the same gap.
  return null;
}

/**
 * Fill the gap: the English is shown, so the right word is the one that gives
 * that meaning. Options are words of the same kind whose meanings don't
 * overlap with the answer's.
 */
export function clozeExercise(
  s: Sentence,
  known: readonly Word[],
  rand: () => number,
  prefer?: string,
): Exercise | null {
  const bySimplified = new Map(known.map((w) => [w.simplified, w]));
  const counts = new Map<string, number>();
  s.tokens.forEach((t) => counts.set(t, (counts.get(t) ?? 0) + 1));
  const candidates = s.tokens
    .map((t, i) => ({ i, w: bySimplified.get(t) }))
    .filter(
      (c): c is { i: number; w: Word } =>
        !!c.w && counts.get(c.w.simplified) === 1 && wordClass(c.w.pos) !== null,
    );
  if (!candidates.length) return null;
  const target = candidates.find((c) => c.w.id === prefer) ?? pick(candidates, 1, rand)[0]!;
  const cls = wordClass(target.w.pos);
  const ownSenses = new Set(target.w.glosses.flatMap(senses));
  // Same sound, e.g. 他/她 tā: English "they" can't tell 他们 from 她们.
  const sound = (w: Word) => w.pinyinNumbered.replace(/\d/g, '');
  const ok = (w: Word) =>
    w.id !== target.w.id &&
    sound(w) !== sound(target.w) &&
    !s.hanzi.includes(w.simplified) &&
    !w.glosses.flatMap(senses).some((x) => ownSenses.has(x));
  const same = known.filter((w) => ok(w) && wordClass(w.pos) === cls);
  const pool = same.length >= 3 ? same : known.filter((w) => ok(w) && wordClass(w.pos) !== null);
  const distinct = [...new Map(pool.map((w) => [w.simplified, w])).values()];
  if (distinct.length < 3) return null;
  const picks = pick(distinct, 3, rand);
  return {
    type: 'cloze',
    id: `cloze:${s.id}:${target.i}`,
    sentence: s,
    gap: target.i,
    options: shuffle(
      [target.w, ...picks].map((w) => ({
        id: w.id,
        text: w.simplified,
        pinyin: w.pinyin,
        correct: w.id === target.w.id,
      })),
      rand,
    ),
  };
}

/**
 * Words whose recording matches their dictionary tones, so "which tones do you
 * hear?" has one answer: no 3-3 runs, no 一 or 不, no erhua, at most 2 syllables.
 */
export function tonePickable(w: Pick<Word, 'pinyinNumbered' | 'simplified'>): boolean {
  const sylls = w.pinyinNumbered.split(/\s+/);
  if (sylls.length > 2 || /[一不儿]/.test(w.simplified)) return false;
  const tones = sylls.map((s) => parseNumbered(s).tone);
  return !tones.some((t, i) => t === 3 && tones[i + 1] === 3);
}

export function tonePickExercise(w: Word, rand: () => number): Exercise | null {
  if (!tonePickable(w)) return null;
  const sylls = w.pinyinNumbered.split(/\s+/).map(parseNumbered);
  const key = (tones: readonly Tone[]) => tones.join('-');
  const right = sylls.map((s) => s.tone);
  const seen = new Set([key(right)]);
  const patterns: Tone[][] = [right];
  for (let tries = 0; patterns.length < 4 && tries < 200; tries++) {
    const p = right.map((t) => (t === 5 ? 5 : ((1 + Math.floor(rand() * 4)) as Tone)));
    // Skip 3-3: it sounds like 2-3, so it could be the right answer too.
    if (p.some((t, i) => t === 3 && p[i + 1] === 3)) continue;
    if (seen.has(key(p))) continue;
    seen.add(key(p));
    patterns.push(p);
  }
  if (patterns.length < 2) return null;
  return {
    type: 'tone-pick',
    id: `tones:${w.id}`,
    word: w,
    options: shuffle(
      patterns.map((p) => ({
        id: key(p),
        text: sylls.map((s, i) => parseNumbered(`${s.base}${p[i]}`).marked).join(' '),
        correct: key(p) === key(right),
      })),
      rand,
    ),
  };
}

export interface ExercisePool {
  /** Words the learner has learned. */
  known: readonly Word[];
  /** Sentences whose words are all learned. */
  sentences: readonly Sentence[];
  /** Is there a Mandarin voice for listening exercises? */
  canListen: boolean;
}

/** Exercise types that need audio. */
export const AUDIO_TYPES: ReadonlySet<ExerciseType> = new Set(['listen-build', 'tone-pick']);

/** One exercise of `type` from the pool, or null if the pool can't make one. */
export function makeExercise(
  type: ExerciseType,
  pool: ExercisePool,
  rand: () => number,
): Exercise | null {
  if (AUDIO_TYPES.has(type) && !pool.canListen) return null;
  const sentences = pool.sentences.filter(buildable);
  switch (type) {
    case 'build': {
      const s = pick(sentences, 1, rand)[0];
      return s
        ? buildExercise(s, rand() < 0.5 ? 'zh' : 'en', pool.known, pool.sentences, rand)
        : null;
    }
    case 'listen-build': {
      const s = pick(sentences, 1, rand)[0];
      return s ? listenBuildExercise(s, pool.known, rand) : null;
    }
    case 'type-pinyin': {
      const w = pick(pool.known, 1, rand)[0];
      if (!w) return null;
      const cues: PinyinCue[] = pool.canListen
        ? ['meaning', 'audio', 'hanzi']
        : ['meaning', 'hanzi'];
      return { type, id: `pinyin:${w.id}`, word: w, cue: cues[Math.floor(rand() * cues.length)]! };
    }
    case 'match':
      return matchExercise(pool.known, rand() < 0.7 ? 'meaning' : 'pinyin', rand);
    case 'cloze': {
      for (const s of pick(pool.sentences, 8, rand)) {
        const ex = clozeExercise(s, pool.known, rand);
        if (ex) return ex;
      }
      return null;
    }
    case 'tone-pick': {
      for (const w of pick(pool.known, 10, rand)) {
        const ex = tonePickExercise(w, rand);
        if (ex) return ex;
      }
      return null;
    }
  }
}

export const ALL_TYPES: readonly ExerciseType[] = [
  'build',
  'listen-build',
  'type-pinyin',
  'match',
  'cloze',
  'tone-pick',
];

/** A practice round: `count` exercises of the given types, mixed, no repeats. */
export function practiceRound(
  types: readonly ExerciseType[],
  pool: ExercisePool,
  rand: () => number,
  count = 10,
): Exercise[] {
  const out: Exercise[] = [];
  const ids = new Set<string>();
  for (let tries = 0; out.length < count && tries < count * 6; tries++) {
    const type = types[tries % types.length]!;
    const ex = makeExercise(type, pool, rand);
    if (!ex || ids.has(ex.id)) continue;
    ids.add(ex.id);
    out.push(ex);
  }
  return shuffle(out, rand);
}

/**
 * The lesson after a batch of new words: match them up, then one exercise per
 * word (type its pinyin, pick its tones or fill it into its sentence), then
 * build up to two of their sentences.
 */
export function lessonFor(
  words: readonly Word[],
  teaching: ReadonlyMap<string, Sentence>,
  pool: ExercisePool,
  rand: () => number,
): Exercise[] {
  const out: Exercise[] = [];
  if (words.length >= 3) {
    const m = matchExercise(words, 'meaning', rand, words.length);
    if (m) out.push(m);
  }
  const perWord: Exercise[] = [];
  words.forEach((w, i) => {
    const s = teaching.get(w.id);
    const kinds = ['type-pinyin', 'tone-pick', 'cloze'] as const;
    const order = [kinds[i % 3]!, ...kinds.filter((k) => k !== kinds[i % 3])];
    for (const k of order) {
      let ex: Exercise | null = null;
      if (k === 'type-pinyin')
        ex = {
          type: k,
          id: `pinyin:${w.id}`,
          word: w,
          cue: pool.canListen && i % 2 ? 'audio' : 'meaning',
        };
      if (k === 'tone-pick' && pool.canListen) ex = tonePickExercise(w, rand);
      if (k === 'cloze' && s) ex = clozeExercise(s, pool.known, rand, w.id);
      if (ex) {
        perWord.push(ex);
        break;
      }
    }
  });
  out.push(...shuffle(perWord, rand));
  const sentences = [
    ...new Map(
      words.flatMap((w) => {
        const s = teaching.get(w.id);
        return s && buildable(s) ? [[s.id, s] as const] : [];
      }),
    ).values(),
  ].slice(0, 2);
  sentences.forEach((s, i) => {
    out.push(
      i === 0 && pool.canListen
        ? listenBuildExercise(s, pool.known, rand)
        : buildExercise(s, 'zh', pool.known, pool.sentences, rand),
    );
  });
  return out;
}

/**
 * Which review cards show as an exercise instead of a flashcard. Sentence
 * cards become a building or gap-fill exercise; production cards become
 * "type the pinyin". "some" does it for about half of them, varying by day.
 */
export function exerciseForCard(
  card: { type: string; ref: string; wordId: string },
  mode: 'off' | 'some' | 'all',
  day: number,
  data: {
    sentence?: Sentence;
    word?: Word;
    pool: ExercisePool;
  },
  rand: () => number,
): Exercise | null {
  if (mode === 'off') return null;
  if (card.type !== 'sentence' && card.type !== 'production') return null;
  const h = hash(`${card.ref}:${day}`);
  if (mode === 'some' && h % 2 === 1) return null;
  if (card.type === 'production') {
    return data.word
      ? { type: 'type-pinyin', id: `pinyin:${data.word.id}`, word: data.word, cue: 'meaning' }
      : null;
  }
  const s = data.sentence;
  if (!s) return null;
  const variant = (h >> 1) % 4;
  if (variant === 3) {
    const ex = clozeExercise(s, data.pool.known, rand, card.wordId);
    if (ex) return ex;
  }
  if (!buildable(s)) return null;
  if (variant === 0 && data.pool.canListen) return listenBuildExercise(s, data.pool.known, rand);
  return buildExercise(s, variant === 1 ? 'en' : 'zh', data.pool.known, data.pool.sentences, rand);
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
