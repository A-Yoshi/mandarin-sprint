/** Tatoeba exports (tab-separated). */

export interface TatoebaSentence {
  id: number;
  lang: string;
  text: string;
  author: string;
}

/** sentences_detailed: id, lang, text, username, date_added, date_modified. */
export function parseSentences(text: string): Map<number, TatoebaSentence> {
  const map = new Map<number, TatoebaSentence>();
  for (const line of text.split(/\r?\n/)) {
    if (!line) continue;
    const [id, lang, body, author] = line.split('\t');
    const n = Number(id);
    if (!Number.isInteger(n) || !body) continue;
    map.set(n, {
      id: n,
      lang: lang ?? '',
      text: body.trim(),
      author: author && author !== '\\N' ? author : 'unknown',
    });
  }
  return map;
}

/** links: sentence_id, translation_id. Returns id -> translation ids. */
export function parseLinks(text: string): Map<number, number[]> {
  const map = new Map<number, number[]>();
  for (const line of text.split(/\r?\n/)) {
    const [a, b] = line.split('\t').map(Number);
    if (!Number.isInteger(a) || !Number.isInteger(b)) continue;
    const list = map.get(a!);
    if (list) list.push(b!);
    else map.set(a!, [b!]);
  }
  return map;
}
