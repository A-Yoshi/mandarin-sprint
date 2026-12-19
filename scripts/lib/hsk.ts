/** HSK word list from drkameleon/complete-hsk-vocabulary (minified JSON). Levels only. */

interface RawEntry {
  s: string;
  l: string[];
  p?: string[];
  f?: { i?: { n?: string } }[];
}

export interface HskInfo {
  /** HSK 3.0 level 1–7 ("7" covers 7–9), or null if only in HSK 2.0. */
  level: number | null;
  /** Numbered pinyin readings, e.g. ["wen4 ti2"]. */
  pinyin: string[];
  pos: string[];
}

export function parseHsk(json: unknown): Map<string, HskInfo> {
  if (!Array.isArray(json)) throw new Error('HSK: expected an array');
  const map = new Map<string, HskInfo>();
  for (const e of json as RawEntry[]) {
    const newLevels = e.l.filter((l) => /^n\d$/.test(l)).map((l) => Number(l.slice(1)));
    const level = newLevels.length ? Math.min(...newLevels) : null;
    const pinyin = (e.f ?? []).map((f) => f.i?.n ?? '').filter(Boolean);
    const prev = map.get(e.s);
    if (prev) {
      prev.level =
        prev.level === null ? level : level === null ? prev.level : Math.min(prev.level, level);
      prev.pinyin.push(...pinyin);
    } else {
      map.set(e.s, { level, pinyin, pos: e.p ?? [] });
    }
  }
  return map;
}
