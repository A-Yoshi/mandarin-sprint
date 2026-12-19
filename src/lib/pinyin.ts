/**
 * Pinyin helpers: tone numbers <-> tone marks, and syllable parsing.
 * Numbered form: "ni3 hao3", "lv4", "lu:4", "ma5" (5 or 0 = neutral tone).
 */

export type Tone = 1 | 2 | 3 | 4 | 5;

export interface Syllable {
  /** Syllable without tone, with ü written as "ü" (e.g. "nü"). */
  base: string;
  tone: Tone;
  /** Syllable with tone mark (e.g. "nǚ"). Neutral tone has no mark. */
  marked: string;
}

const MARKS: Record<string, readonly [string, string, string, string]> = {
  a: ['ā', 'á', 'ǎ', 'à'],
  e: ['ē', 'é', 'ě', 'è'],
  i: ['ī', 'í', 'ǐ', 'ì'],
  o: ['ō', 'ó', 'ǒ', 'ò'],
  u: ['ū', 'ú', 'ǔ', 'ù'],
  ü: ['ǖ', 'ǘ', 'ǚ', 'ǜ'],
};

/** Reverse lookup: marked vowel -> [plain vowel, tone]. */
const UNMARK = new Map<string, [string, Tone]>();
for (const [vowel, marks] of Object.entries(MARKS)) {
  marks.forEach((m, i) => {
    UNMARK.set(m, [vowel, (i + 1) as Tone]);
    UNMARK.set(m.toUpperCase(), [vowel.toUpperCase(), (i + 1) as Tone]);
  });
}

const VOWELS = 'aeiouü';

function normalizeU(s: string): string {
  return s
    .replace(/u:/gi, (m) => (m[0] === 'U' ? 'Ü' : 'ü'))
    .replace(/v/g, 'ü')
    .replace(/V/g, 'Ü');
}

/** Index of the vowel that carries the tone mark, following standard rules. */
export function markIndex(base: string): number {
  const lower = base.toLowerCase();
  const a = lower.indexOf('a');
  if (a >= 0) return a;
  const e = lower.indexOf('e');
  if (e >= 0) return e;
  const ou = lower.indexOf('ou');
  if (ou >= 0) return ou;
  for (let i = lower.length - 1; i >= 0; i--) {
    if (VOWELS.includes(lower[i]!)) return i;
  }
  return -1;
}

function applyMark(base: string, tone: Tone): string {
  if (tone === 5) return base;
  const idx = markIndex(base);
  if (idx < 0) return base;
  const ch = base[idx]!;
  const marks = MARKS[ch.toLowerCase()];
  if (!marks) return base;
  const marked = marks[tone - 1];
  if (!marked) return base;
  const out = ch === ch.toUpperCase() ? marked.toUpperCase() : marked;
  return base.slice(0, idx) + out + base.slice(idx + 1);
}

/** Parse one numbered syllable ("hao3", "lv4", "ma") into parts. No digit = neutral. */
export function parseNumbered(syllable: string): Syllable {
  const m = /^(.*?)([0-5])?$/.exec(syllable.trim());
  const base = normalizeU(m?.[1] ?? '');
  const digit = m?.[2] ? Number(m[2]) : 5;
  const tone = (digit === 0 ? 5 : digit) as Tone;
  return { base, tone, marked: applyMark(base, tone) };
}

/** Parse one syllable written with tone marks ("hǎo", "ma") into parts. */
export function parseMarked(syllable: string): Syllable {
  let tone: Tone = 5;
  let base = '';
  for (const ch of syllable.normalize('NFC')) {
    const hit = UNMARK.get(ch);
    if (hit) {
      base += hit[0];
      tone = hit[1];
    } else {
      base += ch;
    }
  }
  base = normalizeU(base);
  return { base, tone, marked: applyMark(base, tone) };
}

/** "ni3 hao3" -> "nǐ hǎo". Non-syllable tokens (punctuation) are kept. */
export function numberedToMarked(text: string): string {
  return text.replace(/[A-Za-zÜü:]+[0-5]?/g, (tok) => parseNumbered(tok).marked);
}

/** "nǐ hǎo" -> "ni3 hao3" (neutral tone gets 5). Syllables must be space-separated. */
export function markedToNumbered(text: string): string {
  return text.normalize('NFC').replace(/[\p{L}]+/gu, (tok) => {
    const s = parseMarked(tok);
    return `${s.base.replace(/ü/g, 'v').replace(/Ü/g, 'V')}${s.tone}`;
  });
}

/** Split a space-separated pinyin string (marked or numbered) into syllables. */
export function syllables(text: string): Syllable[] {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((tok) => (/[0-5]$/.test(tok) ? parseNumbered(tok) : parseMarked(tok)));
}
