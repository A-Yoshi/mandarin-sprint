/** SUBTLEX-CH (Cai & Brysbaert, 2010). Only counts, contextual diversity and PoS are used. */

export interface WordFreq {
  word: string;
  count: number;
  /** % of films the word appears in (contextual diversity). */
  cdPercent: number;
  /** Dominant PKU part-of-speech tag, e.g. "n", "v", "r". */
  pos: string | null;
  /** 1-based rank by count. */
  rank: number;
}

/** Parse the combined word-frequency + PoS file (tab-separated, header row). */
export function parseWordFreq(text: string): Map<string, WordFreq> {
  const clean = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text; // strip byte-order mark
  const lines = clean.split(/\r?\n/);
  const header = lines[0]!.split('\t');
  const col = (name: string) => {
    const i = header.indexOf(name);
    if (i < 0) throw new Error(`SUBTLEX-CH: missing column ${name}`);
    return i;
  };
  const [iWord, iCount, iCd, iPos] = [
    col('Word'),
    col('WCount'),
    col('W-CD%'),
    col('Dominant.PoS'),
  ];
  // Some words appear twice (a large row and a small "#" row). Merge them:
  // sum the counts, keep the PoS and diversity of the larger row.
  const merged = new Map<string, Omit<WordFreq, 'rank'>>();
  for (const line of lines.slice(1)) {
    if (!line.trim()) continue;
    const f = line.split('\t');
    const count = Number(f[iCount]);
    if (!f[iWord] || !Number.isFinite(count)) continue;
    const row = { word: f[iWord]!, count, cdPercent: Number(f[iCd]) || 0, pos: f[iPos] || null };
    const prev = merged.get(row.word);
    if (!prev) merged.set(row.word, row);
    else {
      const big = prev.count >= row.count ? prev : row;
      merged.set(row.word, { ...big, count: prev.count + row.count });
    }
  }
  const rows = [...merged.values()].sort((a, b) => b.count - a.count);
  return new Map(rows.map((r, i) => [r.word, { ...r, rank: i + 1 }]));
}

/** Parse the character frequency file (GBK text, two banner lines, then a header). */
export function parseCharFreq(text: string): Map<string, number> {
  const ranks = new Map<string, number>();
  let rank = 0;
  for (const line of text.split(/\r?\n/)) {
    const [ch, count] = line.split('\t');
    if (!ch || [...ch].length !== 1 || !Number.isFinite(Number(count)) || count === '') continue;
    ranks.set(ch, ++rank);
  }
  return ranks;
}
