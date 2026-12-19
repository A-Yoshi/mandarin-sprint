/** Make Me a Hanzi dictionary.txt (one JSON object per line). */

export interface HanziInfo {
  character: string;
  definition: string;
  pinyin: string[];
  decomposition: string;
  radical: string | null;
  etymology: { type?: string; hint?: string; phonetic?: string; semantic?: string } | null;
}

export function parseHanziDictionary(text: string): Map<string, HanziInfo> {
  const map = new Map<string, HanziInfo>();
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const o = JSON.parse(line) as Partial<HanziInfo>;
    if (!o.character) continue;
    map.set(o.character, {
      character: o.character,
      definition: o.definition ?? '',
      pinyin: o.pinyin ?? [],
      decomposition: o.decomposition ?? '',
      radical: o.radical ?? null,
      etymology: o.etymology ?? null,
    });
  }
  return map;
}

/** Ideographic description characters (⿰⿱…) and the unknown-part marker. */
const IDS = /[⿰-⿿？]/u;

/** Direct components from an IDS decomposition, e.g. "⿰女子" -> ["女", "子"]. */
export function directComponents(decomposition: string, self?: string): string[] {
  const out: string[] = [];
  for (const ch of decomposition) {
    if (IDS.test(ch) || ch === self || out.includes(ch)) continue;
    // Skip private-use and unencoded parts.
    const cp = ch.codePointAt(0)!;
    if (cp >= 0xe000 && cp <= 0xf8ff) continue;
    out.push(ch);
  }
  return out;
}
