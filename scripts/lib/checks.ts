/** Cross-file integrity rules for public/data. Pure: returns a list of problems. */
import type {
  AuthoredLine,
  Character,
  Mission,
  Passage,
  Sentence,
  Word,
} from '../../src/data/schema';
import { firstIndexOfDay } from '../../src/data/plan';

export interface DataSet {
  words: Word[];
  characters: Character[];
  sentences: Sentence[];
  missions: Mission[];
  passages: Passage[];
  attribution: string;
  /** docs/REVIEW_GENERATED.md: must list every generated line. */
  reviewDoc: string;
  /** Characters that have stroke data available. */
  hasStrokes: (ch: string) => boolean;
}

/** Text every attribution file must contain (one per source). */
export const REQUIRED_ATTRIBUTION = [
  'CC-CEDICT',
  'CC BY-SA 4.0',
  'SUBTLEX-CH',
  'Cai, Q., & Brysbaert, M. (2010)',
  'complete-hsk-vocabulary',
  'Make Me a Hanzi',
  'LGPL',
  'Arphic Public License',
  'Tatoeba',
  'CC BY 2.0 FR',
];

export function checkData(d: DataSet): string[] {
  const problems: string[] = [];
  const wordById = new Map(d.words.map((w) => [w.id, w]));
  const sentenceIds = new Set(d.sentences.map((s) => s.id));
  const sentenceById = new Map(d.sentences.map((s) => [s.id, s]));
  const charMap = new Map(d.characters.map((c) => [c.char, c]));

  // Unique ids and consistent learn order.
  if (wordById.size !== d.words.length) problems.push('Duplicate word ids');
  if (sentenceIds.size !== d.sentences.length) problems.push('Duplicate sentence ids');
  const orders = d.words.map((w) => w.learnOrder).sort((a, b) => a - b);
  if (orders.some((o, i) => o !== i)) problems.push('learnOrder must be 0..n-1 with no gaps');

  for (const w of d.words) {
    if (!w.glosses.length) problems.push(`${w.simplified}: no gloss`);
    if (!w.pinyin.trim()) problems.push(`${w.simplified}: no pinyin`);
    if (w.tones.length !== w.pinyin.split(' ').length)
      problems.push(`${w.simplified}: tones/pinyin mismatch`);
    for (const ch of w.characters)
      if (!charMap.has(ch)) problems.push(`${w.simplified}: character ${ch} missing`);
    for (const sid of w.sentenceIds) {
      const s = sentenceById.get(sid);
      if (!s) {
        problems.push(`${w.simplified}: unknown sentence ${sid}`);
        continue;
      }
      if (!s.wordIds.includes(w.id))
        problems.push(`${w.simplified}: sentence ${sid} does not contain it`);
      // Words of one day are learned together, so a sentence is usable from its newest word's day.
      const target = wordById.get(s.targetWordId);
      if (target && target.day > w.day)
        problems.push(
          `${w.simplified}: sentence ${sid} needs day ${target.day} but the word is taught on day ${w.day}`,
        );
    }
  }

  // Sentences only use words learned by the time they are taught.
  for (const s of d.sentences) {
    const target = wordById.get(s.targetWordId);
    if (!target) {
      problems.push(`${s.id}: unknown target word`);
      continue;
    }
    for (const id of s.wordIds) {
      const w = wordById.get(id);
      if (!w) problems.push(`${s.id}: unknown word ${id}`);
      else if (w.learnOrder > target.learnOrder)
        problems.push(`${s.id} (${s.hanzi}): uses "${w.simplified}" before it is taught`);
    }
    if (s.knownFrom !== target.learnOrder)
      problems.push(`${s.id}: knownFrom should equal the target's learnOrder`);
    if (s.source === 'tatoeba' && !s.tatoeba)
      problems.push(`${s.id}: Tatoeba sentence without attribution`);
    if (s.source === 'generated' && s.tatoeba)
      problems.push(`${s.id}: generated sentence with Tatoeba attribution`);
  }

  // Characters: stroke data and components-first ordering.
  for (const c of d.characters) {
    if (!c.componentOnly && !d.hasStrokes(c.char)) problems.push(`${c.char}: no stroke data`);
    for (const comp of c.components) {
      const cc = charMap.get(comp);
      if (cc && cc.firstDay > c.firstDay)
        problems.push(
          `${c.char}: component ${comp} is taught on day ${cc.firstDay}, after day ${c.firstDay}`,
        );
    }
  }

  // Missions unlock only once their words are learned.
  for (const m of d.missions) {
    const cutoff = firstIndexOfDay(m.unlockDay);
    for (const id of m.wordIds) {
      const w = wordById.get(id);
      if (!w) problems.push(`${m.id}: unknown word ${id}`);
      else if (w.learnOrder >= cutoff)
        problems.push(`${m.id}: "${w.simplified}" is taught after unlock day ${m.unlockDay}`);
    }
  }

  // First cells of the review doc's tables (prettier pads them).
  const listed = new Set(
    d.reviewDoc.split('\n').map((r) => r.match(/^\|\s*([^|]*?)\s*\|/)?.[1] ?? ''),
  );
  // Course-written lines: only words taught by the unlock day, honest sources.
  const checkLine = (where: string, day: number, l: AuthoredLine) => {
    const label = `${where} (${l.hanzi})`;
    if (l.tokens.join('') !== l.hanzi) problems.push(`${label}: tokens don't spell the line`);
    if (l.pinyin.split(' | ').length !== l.tokens.length)
      problems.push(`${label}: pinyin/token count mismatch`);
    for (const id of l.wordIds) {
      const w = wordById.get(id);
      if (!w) problems.push(`${label}: unknown word ${id}`);
      else if (w.day > day)
        problems.push(`${label}: uses "${w.simplified}" (day ${w.day}) before day ${day}`);
    }
    if (l.source === 'tatoeba' && (!l.tatoeba || !l.reviewed))
      problems.push(`${label}: Tatoeba line without attribution`);
    if (l.source === 'generated') {
      if (l.tatoeba || l.reviewed) problems.push(`${label}: generated line marked reviewed`);
      if (!listed.has(l.hanzi))
        problems.push(`${label}: generated line missing from docs/REVIEW_GENERATED.md`);
    }
  };
  for (const m of d.missions) {
    if (!m.dialogue.some((l) => l.who === 'B')) problems.push(`${m.id}: no lines for the learner`);
    for (const l of m.dialogue) checkLine(m.id, m.unlockDay, l);
  }
  const passageIds = new Set<string>();
  for (const p of d.passages) {
    if (passageIds.has(p.id)) problems.push(`Duplicate passage id ${p.id}`);
    passageIds.add(p.id);
    for (const l of p.lines) checkLine(p.id, p.unlockDay, l);
    const used = new Set(p.lines.flatMap((l) => l.wordIds));
    if (used.size !== p.wordIds.length || p.wordIds.some((id) => !used.has(id)))
      problems.push(`${p.id}: wordIds don't match its lines`);
    for (const q of p.questions)
      if (new Set(q.options).size !== q.options.length)
        problems.push(`${p.id}: duplicate options in "${q.q}"`);
  }

  for (const text of REQUIRED_ATTRIBUTION)
    if (!d.attribution.includes(text)) problems.push(`ATTRIBUTION.md is missing "${text}"`);

  return problems;
}
