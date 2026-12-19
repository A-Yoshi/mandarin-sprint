/** Choose the learner's word list from frequency + HSK data. */
import type { HskInfo } from './hsk';
import type { WordFreq } from './subtlex';

export interface Candidate {
  word: string;
  score: number;
  freq: WordFreq | null;
  hskLevel: number | null;
  forced: boolean;
}

const HSK_BONUS: Record<number, number> = { 1: 1.5, 2: 1.0, 3: 0.6, 4: 0.3 };
const NOT_CORE_HSK = -0.5;

/** Higher is more useful: log frequency plus a bonus for low HSK 3.0 levels. */
export function scoreWord(freq: WordFreq | null, hskLevel: number | null): number {
  const base = freq ? Math.log10(freq.count + 1) : 0;
  const bonus = hskLevel !== null && hskLevel <= 4 ? HSK_BONUS[hskLevel]! : NOT_CORE_HSK;
  return base + bonus;
}

export interface SelectInput {
  freq: Map<string, WordFreq>;
  hsk: Map<string, HskInfo>;
  /** Word is usable: has a dictionary entry with a real gloss, simplified, etc. */
  usable: (word: string) => boolean;
  exclude: Set<string>;
  excludePos: Set<string>;
  /** Words that must be included (mission vocabulary). */
  forced: string[];
  /** How many SUBTLEX-CH words to consider. */
  poolSize: number;
  target: number;
}

export function selectWords(input: SelectInput): Candidate[] {
  const pool = new Map<string, Candidate>();
  const add = (word: string, forced: boolean) => {
    if (pool.has(word)) {
      if (forced) pool.get(word)!.forced = true;
      return;
    }
    const freq = input.freq.get(word) ?? null;
    const hskLevel = input.hsk.get(word)?.level ?? null;
    pool.set(word, { word, score: scoreWord(freq, hskLevel), freq, hskLevel, forced });
  };

  for (const w of input.forced) if (input.usable(w)) add(w, true);
  for (const [word, f] of input.freq) {
    if (f.rank > input.poolSize) continue;
    if (input.exclude.has(word)) continue;
    const hskLevel = input.hsk.get(word)?.level ?? null;
    const coreHsk = hskLevel !== null && hskLevel <= 2;
    if (f.pos && input.excludePos.has(f.pos) && !coreHsk) continue;
    if (!input.usable(word)) continue;
    add(word, false);
  }
  for (const [word, info] of input.hsk) {
    if (info.level !== null && info.level <= 2 && !input.exclude.has(word) && input.usable(word))
      add(word, false);
  }

  const all = [...pool.values()];
  const forced = all.filter((c) => c.forced);
  const rest = all.filter((c) => !c.forced).sort((a, b) => b.score - a.score);
  const chosen = [...forced, ...rest.slice(0, Math.max(0, input.target - forced.length))];
  return chosen.sort((a, b) => b.score - a.score);
}
