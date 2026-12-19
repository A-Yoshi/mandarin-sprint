/**
 * Builds listening questions from the real data: single syllables use the
 * pinyin chart's per-tone characters, tone pairs use two-character words from
 * the word list, and minimal pairs are syllables that differ in one sound.
 */
import { markedToNumbered, numberedToMarked, type Tone } from '../../lib/pinyin';
import { applySandhi } from '../../lib/sandhi';
import { patternKey } from '../../lib/tones';
import type { PinyinChart, Word } from '../../data/schema';
import type { Contrast } from './curriculum';

export interface AudioItem {
  hanzi: string;
  /** Marked pinyin, as written. */
  pinyin: string;
  /** Tones as written. */
  tones: Tone[];
  gloss?: string;
}

export type Question =
  | { kind: 'tone'; item: AudioItem; answer: Tone; options: Tone[] }
  | { kind: 'pair'; item: AudioItem; answer: string; options: string[] }
  | { kind: 'contrast'; item: AudioItem; answer: string; options: string[]; title: string };

type Row = PinyinChart['syllables'][number];

/** Small deterministic RNG (mulberry32), so a test can be reproduced. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(arr: readonly T[], rand: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

export function syllableItem(row: Row, tone: Tone): AudioItem | null {
  const hanzi = row.tones[String(tone) as '1'];
  if (!hanzi) return null;
  return { hanzi, pinyin: numberedToMarked(`${row.syllable}${tone}`), tones: [tone] };
}

/** Looks up a numbered syllable like "ma3" in the chart. */
export function itemFor(chart: PinyinChart, numbered: string): AudioItem | null {
  const m = /^([a-zü]+)([1-4])$/.exec(numbered);
  if (!m) return null;
  const row = chart.syllables.find((s) => s.syllable === m[1]);
  return row ? syllableItem(row, Number(m[2]) as Tone) : null;
}

/** Syllables (with audio) built only from the given initials and finals. */
export function toneItems(
  chart: PinyinChart,
  initials: readonly string[],
  finals: readonly string[],
): AudioItem[] {
  const out: AudioItem[] = [];
  for (const row of chart.syllables) {
    if (!initials.includes(row.initial) || !finals.includes(row.final)) continue;
    for (const t of [1, 2, 3, 4] as const) {
      const it = syllableItem(row, t);
      if (it) out.push(it);
    }
  }
  return out;
}

export interface MinimalSet {
  /** One entry per contrast option that exists for this frame. */
  members: { option: string; item: AudioItem }[];
}

/** Sets of syllables that differ only in the contrasted initial or final (same tone). */
export function minimalSets(chart: PinyinChart, contrast: Contrast): MinimalSet[] {
  const key = (r: Row) => (contrast.kind === 'initial' ? r.final : r.initial);
  const part = (r: Row) => (contrast.kind === 'initial' ? r.initial : r.final);
  const groups = new Map<string, Row[]>();
  for (const r of chart.syllables) {
    if (!contrast.options.includes(part(r))) continue;
    // The ü after j/q/x is a different vowel from u, so "ju" is never a u/ü pair partner of "zhu".
    const k = key(r);
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  const sets: MinimalSet[] = [];
  for (const rows of groups.values()) {
    for (const t of [1, 2, 3, 4] as const) {
      const members = rows
        .map((r) => ({ option: part(r), item: syllableItem(r, t) }))
        .filter((m): m is { option: string; item: AudioItem } => m.item !== null);
      if (new Set(members.map((m) => m.option)).size >= 2) sets.push({ members });
    }
  }
  return sets;
}

export function wordItem(w: Word): AudioItem {
  return { hanzi: w.simplified, pinyin: w.pinyin, tones: w.tones as Tone[], gloss: w.glosses[0] };
}

/** Two-character words grouped by written tone pattern ("3-4"), most frequent first. */
export function pairWords(words: readonly Word[]): Map<string, Word[]> {
  const out = new Map<string, Word[]>();
  const sorted = [...words].sort((a, b) => a.learnOrder - b.learnOrder);
  for (const w of sorted) {
    if ([...w.simplified].length !== 2 || w.tones.length !== 2) continue;
    // Skip words whose first syllable changes tone (不, 一): those belong to the sandhi drills.
    const [a, b] = [...w.simplified];
    if (a === '不' || a === '一' || b === '不' || b === '一') continue;
    const k = patternKey(w.tones as Tone[]);
    out.set(k, [...(out.get(k) ?? []), w]);
  }
  return out;
}

/** The pattern as it's said, after sandhi. */
export function spokenPattern(item: AudioItem): string {
  return patternKey(
    applySandhi([...item.hanzi].map((hanzi, i) => ({ hanzi, tone: item.tones[i] ?? 5 }))),
  );
}

const PATTERNS = ['1', '2', '3', '4'].flatMap((a) =>
  ['1', '2', '3', '4', '5'].map((b) => `${a}-${b}`),
);

/** Options for a pair question: the answer and 3 near misses (one syllable different). */
export function pairOptions(answer: string, rand: () => number): string[] {
  const [a, b] = answer.split('-');
  // 3-3 is said 2-3, so offering both would be unfair.
  const confusable = answer === '3-3' ? '2-3' : answer === '2-3' ? '3-3' : null;
  const near = PATTERNS.filter(
    (p) => p !== answer && p !== confusable && (p.startsWith(`${a}-`) || p.endsWith(`-${b}`)),
  );
  return shuffle([answer, ...shuffle(near, rand).slice(0, 3)], rand);
}

export interface TestSpec {
  initials: readonly string[];
  finals: readonly string[];
  pairFirst: readonly Tone[];
  contrasts: readonly Contrast[];
  count: number;
}

/** A mixed test: single tones, tone pairs and minimal pairs. */
export function buildTest(
  spec: TestSpec,
  chart: PinyinChart,
  words: readonly Word[],
  seed: number,
): Question[] {
  const rand = rng(seed);
  const singles = shuffle(toneItems(chart, spec.initials, spec.finals), rand);
  const pairs = pairWords(words);
  const pairPool = shuffle(
    [...pairs.entries()]
      .filter(([k]) => spec.pairFirst.includes(Number(k[0]) as Tone))
      .map(([, ws]) => ws.slice(0, 3))
      .flat(),
    rand,
  );
  const contrastPool = shuffle(
    spec.contrasts.flatMap((c) => minimalSets(chart, c).map((s) => ({ c, s }))),
    rand,
  );

  const kinds: Question['kind'][] = [];
  const wantPairs = pairPool.length ? Math.round(spec.count * 0.3) : 0;
  const wantContrast = contrastPool.length ? Math.round(spec.count * 0.3) : 0;
  for (let i = 0; i < wantPairs; i++) kinds.push('pair');
  for (let i = 0; i < wantContrast; i++) kinds.push('contrast');
  while (kinds.length < spec.count) kinds.push('tone');

  const qs: Question[] = [];
  const used = new Set<string>();
  for (const kind of shuffle(kinds, rand)) {
    if (kind === 'pair') {
      const w = pairPool.find((x) => !used.has(x.simplified));
      if (!w) continue;
      used.add(w.simplified);
      const item = wordItem(w);
      const answer = patternKey(item.tones);
      qs.push({ kind, item, answer, options: pairOptions(answer, rand) });
    } else if (kind === 'contrast') {
      const pick = contrastPool.find(({ s }) => s.members.every((m) => !used.has(m.item.hanzi)));
      if (!pick) continue;
      const target = pick.s.members[Math.floor(rand() * pick.s.members.length)]!;
      pick.s.members.forEach((m) => used.add(m.item.hanzi));
      qs.push({
        kind,
        item: target.item,
        answer: target.item.pinyin,
        options: shuffle(
          pick.s.members.map((m) => m.item.pinyin),
          rand,
        ),
        title: pick.c.title,
      });
    } else {
      const item = singles.find((x) => !used.has(x.hanzi));
      if (!item) continue;
      used.add(item.hanzi);
      qs.push({ kind, item, answer: item.tones[0]!, options: [1, 2, 3, 4] });
    }
  }
  return qs;
}

/** Which tone-stat keys a question feeds: "1".."4" for singles, "3-4" for pairs. */
export function statKey(q: Question): string | null {
  if (q.kind === 'tone') return String(q.answer);
  if (q.kind === 'pair') return q.answer;
  return null;
}

/** Marked pinyin as it's actually said (tone sandhi applied). */
export function spokenPinyin(item: AudioItem): string {
  const spoken = applySandhi(
    [...item.hanzi].map((hanzi, i) => ({ hanzi, tone: item.tones[i] ?? 5 })),
  );
  const bases = item.pinyin.split(/\s+/).map((s) => markedToNumbered(s).replace(/[1-5]$/, ''));
  if (bases.length !== spoken.length) return item.pinyin;
  return bases.map((b, i) => numberedToMarked(`${b}${spoken[i]}`)).join(' ');
}
