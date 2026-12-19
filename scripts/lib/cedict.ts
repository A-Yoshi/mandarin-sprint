/** CC-CEDICT parsing and gloss cleaning. Format: "TRAD SIMP [pin1 yin1] /def 1/def 2/". */

export interface CedictEntry {
  traditional: string;
  simplified: string;
  /** Numbered pinyin as in the file, e.g. "wen4 ti2", "nu:3". */
  pinyin: string;
  defs: string[];
}

const LINE = /^(\S+) (\S+) \[([^\]]*)\] \/(.*)\/\s*$/;

export function parseCedictLine(line: string): CedictEntry | null {
  if (!line || line.startsWith('#')) return null;
  const m = LINE.exec(line);
  if (!m) return null;
  return {
    traditional: m[1]!,
    simplified: m[2]!,
    pinyin: m[3]!.trim(),
    defs: m[4]!
      .split('/')
      .map((d) => d.trim())
      .filter(Boolean),
  };
}

/** Map of simplified headword -> entries (in file order). */
export function parseCedict(text: string): Map<string, CedictEntry[]> {
  const map = new Map<string, CedictEntry[]>();
  for (const line of text.split(/\r?\n/)) {
    const e = parseCedictLine(line);
    if (!e) continue;
    const list = map.get(e.simplified);
    if (list) list.push(e);
    else map.set(e.simplified, [e]);
  }
  return map;
}

/** Entries whose pinyin starts with a capital letter are names/places. */
export function isProperNoun(e: CedictEntry): boolean {
  return /^[A-Z]/.test(e.pinyin);
}

const DROP_DEF = [
  /^(old |archaic |erhua |japanese |korean )?variant of /i,
  /^also (pr\.|written)/i,
  /^(Taiwan|Tw) pr\./i,
  /^see (also )?\S/i,
  /^used in /i,
  /^surname /i,
  /^abbr\. (for|of) /i,
  /^\((literary|archaic|old|dialect|Cantonese|Wu dialect|Tw|Taiwan|Buddhism|onom\.)\)/i,
  /^old name for /i,
  /^CL:/,
];

/** "您[nin2]" -> "您", "自個兒|自个儿[zi4 ge3 r5]" -> "自个儿". */
export function stripInlineRefs(def: string): string {
  return def.replace(/(?:[^\s[|/]+\|)?([^\s[|/]+)\[[^\]]*\]/g, '$1');
}

export interface CleanGlosses {
  glosses: string[];
  measureWords: string[];
}

/** Turn raw CEDICT defs into 1–3 short learner glosses plus measure words. */
export function cleanGlosses(defs: string[], max = 3): CleanGlosses {
  const measureWords: string[] = [];
  const glosses: string[] = [];
  for (const def of defs) {
    // An inline "(CL:...)" inside a sense holds measure words, not meaning.
    let raw = def;
    for (const cl of def.matchAll(/\s*\(CL:([^)]*)\)/g)) {
      for (const m of cl[1]!.matchAll(/(?:[^,[|]+\|)?([^,[|]+)\[[^\]]*\]/g)) {
        const mw = m[1]!.trim();
        if (mw && !measureWords.includes(mw)) measureWords.push(mw);
      }
      raw = raw.replace(cl[0], '');
    }
    raw = raw.trim();
    if (raw.startsWith('CL:')) {
      for (const m of raw.slice(3).matchAll(/(?:[^,[|]+\|)?([^,[|]+)\[[^\]]*\]/g)) {
        const mw = m[1]!.trim();
        if (mw && !measureWords.includes(mw)) measureWords.push(mw);
      }
      continue;
    }
    if (DROP_DEF.some((re) => re.test(raw))) continue;
    let g = stripInlineRefs(raw)
      .replace(/^\(bound form\)\s*/i, '')
      .replace(/\bsb\b/g, 'someone')
      .replace(/\bsth\b/g, 'something')
      .replace(/\s+/g, ' ')
      .trim();
    // Drop long usage notes in parentheses when there is a real gloss besides them.
    const withoutNotes = g
      .replace(/\s*\([^()]{22,}\)\s*/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (withoutNotes && !/^\([^()]*\)$/.test(withoutNotes)) g = withoutNotes;
    // Keep at most the first two "; "-separated alternatives.
    const parts = g.split('; ');
    if (parts.length > 2) g = parts.slice(0, 2).join('; ');
    if (g.length > 60) {
      // Cut at a natural break (", " or " (") when there is one; else shorten with "…".
      const brk = g.slice(15, 60).search(/, | \(|: /);
      g = brk >= 0 ? g.slice(0, 15 + brk) : g.slice(0, 57).replace(/[ ,;]+\S*$/, '') + '…';
    }
    if (g && !glosses.some((x) => x.toLowerCase() === g.toLowerCase())) glosses.push(g);
    if (glosses.length >= max) break;
  }
  return { glosses, measureWords };
}

function normPinyin(p: string): string {
  return p
    .toLowerCase()
    .replace(/u:/g, 'v')
    .replace(/ü/g, 'v')
    .trim()
    .split(/\s+/)
    .map((syl) => (/[0-5]$/.test(syl) ? syl.replace(/0$/, '5') : `${syl}5`))
    .join(' ');
}

const isNeutral = (e: CedictEntry) => /^([a-z:]+5\s*)+$/i.test(e.pinyin);

export interface PickOptions {
  /** A known everyday reading (numbered pinyin); wins when present. */
  reading?: string;
  /** Readings listed by HSK; narrows the choice. */
  hskReadings?: string[];
  /** Allow proper-noun entries (中国, 中文) when nothing else exists. */
  allowProperNouns?: boolean;
  /** Grammatical particle (了, 吗, 的): prefer the neutral-tone reading. */
  particle?: boolean;
}

/**
 * Choose the dictionary entry for a word. Skips proper nouns (unless allowed
 * and nothing else exists) and entries with no usable gloss. Then: explicit
 * reading > HSK readings > neutral tone for particles > most senses.
 */
export function pickEntry(entries: CedictEntry[], opts: PickOptions = {}): CedictEntry | null {
  const glossed = entries.filter((e) => cleanGlosses(e.defs).glosses.length > 0);
  let usable = glossed.filter((e) => !isProperNoun(e));
  if (usable.length === 0 && opts.allowProperNouns) usable = glossed;
  if (usable.length === 0) return null;

  if (opts.reading) {
    const exact = usable.filter((e) => normPinyin(e.pinyin) === normPinyin(opts.reading!));
    if (exact.length) return best(exact);
  }
  const hsk = (opts.hskReadings ?? []).map(normPinyin);
  const matches = hsk.length ? usable.filter((e) => hsk.includes(normPinyin(e.pinyin))) : [];
  const pool = matches.length ? matches : usable;
  if (opts.particle) {
    const neutral = pool.filter(isNeutral);
    if (neutral.length) return best(neutral);
  }
  return best(pool);
}

/**
 * Entries that point to another form (variant spellings such as 秊 for 年,
 * sound words such as 噹 "ding dong" for 当) are never the everyday word.
 */
const VARIANT_OF = /variant of (?:[^\s[|]+\|)?([^\s[|]+)\[/i;
const isSecondary = (e: CedictEntry) =>
  /^\(onom\.\)/i.test(e.defs[0] ?? '') ||
  e.defs.some((d) => VARIANT_OF.exec(d)?.[1] === e.simplified);

/** Prefer main entries; among those, the reading with the most senses is usually the everyday one. */
function best(pool: CedictEntry[]): CedictEntry {
  return [...pool].sort(
    (a, b) =>
      Number(isSecondary(a)) - Number(isSecondary(b)) ||
      cleanGlosses(b.defs, 10).glosses.length - cleanGlosses(a.defs, 10).glosses.length,
  )[0]!;
}

/** All measure words across a word's entries (CL: often sits on one reading only). */
export function measureWordsOf(entries: CedictEntry[]): string[] {
  const out: string[] = [];
  for (const e of entries)
    for (const mw of cleanGlosses(e.defs).measureWords) if (!out.includes(mw)) out.push(mw);
  return out;
}
