/**
 * Meaning audit: do translated Tatoeba sentences support each word's first
 * meaning? Flags words whose first meaning is rarely how the word is
 * translated while a later one often is (LATER-SENSE), and words where no
 * meaning matches (NO-SUPPORT, mostly grammar words, where that's expected).
 * Run after changing glosses: npm run data:audit (needs npm run data:fetch).
 */
import { readFileSync } from 'node:fs';
import type { Word } from '../src/data/schema';
import { parseCedict } from './lib/cedict';
import { bunzipText, gunzipText, raw } from './lib/io';
import { segment } from './lib/segment';
import { parseLinks, parseSentences } from './lib/tatoeba';

const W: Word[] = JSON.parse(readFileSync('public/data/words.json', 'utf8'));
const cedict = parseCedict(gunzipText(raw('cedict.txt.gz')));
const dict = new Set(cedict.keys());
const wordSet = new Set<string>(W.map((w) => w.simplified));
const cmn = parseSentences(bunzipText(raw('tatoeba-cmn-sentences-detailed.tsv.bz2')));
const links = parseLinks(bunzipText(raw('tatoeba-cmn-eng-links.tsv.bz2')));
const need = new Set<number>();
for (const ids of links.values()) for (const id of ids) need.add(id);
const eng = new Map<number, string>();
for (const line of bunzipText(raw('tatoeba-eng-sentences-detailed.tsv.bz2')).split('\n')) {
  const t = line.indexOf('\t');
  const id = Number(line.slice(0, t));
  if (!need.has(id)) continue;
  const text = line.split('\t')[2];
  if (text) eng.set(id, text.toLowerCase());
}
const byWord = new Map<string, string[]>();
for (const s of cmn.values()) {
  const en = (links.get(s.id) ?? []).map((i) => eng.get(i)).filter(Boolean) as string[];
  if (!en.length) continue;
  const joined = ' ' + en.join(' | ').replace(/[^a-z' |]/g, ' ') + ' ';
  for (const t of new Set(segment(s.text, dict, { preferred: wordSet }))) {
    if (!wordSet.has(t)) continue;
    let l = byWord.get(t);
    if (!l) byWord.set(t, (l = []));
    if (l.length < 400) l.push(joined);
  }
}
const STOP = new Set(
  'a an the of to be in on at for and or with as by sb sth someone something one oneself is it etc'.split(
    ' ',
  ),
);
const keys = (gloss: string) =>
  gloss
    .split(/[;,]/)
    .map((s) =>
      s
        .replace(/\([^)]*\)/g, ' ')
        .toLowerCase()
        .replace(/[^a-z' ]/g, ' ')
        .trim(),
    )
    .map((s) => s.split(/\s+/).filter((x) => x && !STOP.has(x)))
    .filter((ws) => ws.length)
    .map((ws) => ws.map((x) => (x.length >= 5 ? x.slice(0, x.length - 2) : x)));
const hit = (en: string, sense: string[]) => sense.every((w) => new RegExp(`\\b${w}`).test(en));
const rows: string[] = [];
const flags: string[] = [];
for (const w of W) {
  const sents = byWord.get(w.simplified) ?? [];
  const scores = w.glosses.map((g: string) => {
    const ks = keys(g);
    if (!ks.length || /^\(/.test(g.trim())) return null;
    return sents.filter((en) => ks.some((k) => hit(en, k))).length / (sents.length || 1);
  });
  rows.push(
    `${w.simplified}\t${sents.length}\t${w.glosses
      .map((g, i) => {
        const sc = scores[i];
        return `${g} [${sc == null ? '-' : Math.round(sc * 100)}%]`;
      })
      .join(' | ')}`,
  );
  const first = scores[0];
  if (sents.length < 8 || first == null) continue;
  const best = Math.max(...scores.slice(1).filter((x): x is number => x !== null), 0);
  if (first < 0.12 && best >= 0.25) flags.push(`LATER-SENSE ${rows.at(-1)}`);
  else if (scores.every((x) => x === null || x < 0.08)) flags.push(`NO-SUPPORT ${rows.at(-1)}`);
}

console.log(flags.join('\n'));
console.log(
  'words',
  W.length,
  'with 8+ sentences',
  W.filter((w) => (byWord.get(w.simplified) ?? []).length >= 8).length,
  'flagged',
  flags.length,
);
