/**
 * Build public/data from data-raw. Run "npm run data:fetch" first.
 * Writes: words.json, characters.json, sentences.json, missions.json,
 * passages.json, pinyin.json, meta.json, ATTRIBUTION.md, plus review docs in docs/.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { numberedToMarked, parseMarked, parseNumbered, type Tone } from '../src/lib/pinyin';
import { suggestedDay } from '../src/data/plan';
import type {
  AuthoredLine,
  Character,
  Mission,
  Passage,
  PinyinChart,
  Sentence,
  Word,
} from '../src/data/schema';
import { EXCLUDE, EXCLUDE_POS } from './config/exclude';
import { DIALOGUES, PASSAGES } from './config/dialogues';
import { MISSIONS } from './config/missions';
import { CHAR_GLOSSES, GLOSSES, MEASURE_WORDS } from './config/glosses';
import { READINGS } from './config/readings';
import { EXCLUDE_SENTENCES, SENTENCE_READINGS } from './config/sentences';
import { cleanGlosses, isProperNoun, measureWordsOf, parseCedict, pickEntry } from './lib/cedict';
import { directComponents, parseHanziDictionary } from './lib/hanzi';
import { parseHsk } from './lib/hsk';
import {
  OUT,
  RAW,
  ROOT,
  bunzipText,
  gunzipText,
  raw,
  strokeFile,
  unzipFile,
  writeJson,
  writeJsonLines,
  writeText,
} from './lib/io';
import { characterDays, orderWithMissions } from './lib/order';
import { isHan, isSimplified, traditionalOnlyChars } from './lib/script';
import { segment } from './lib/segment';
import { SLOT, analyse, type WordInfo } from './lib/authored';
import {
  exampleSentences,
  matchSentences,
  type MatchedSentence,
  type SentenceCandidate,
} from './lib/sentences';
import { selectWords } from './lib/select';
import { parseCharFreq, parseWordFreq } from './lib/subtlex';
import {
  HARD_SOUNDS,
  INITIALS,
  collectSyllables,
  splitSyllable,
  toneExamples,
} from './lib/syllables';
import { parseLinks, parseSentences } from './lib/tatoeba';
import { buildAttribution } from './lib/attribution';
import type { ManifestEntry } from './fetch';

const TARGET_WORDS = 1000;
const POOL_SIZE = 4000;

const log = (msg: string) => process.stdout.write(msg + '\n');

// ---------------------------------------------------------------- load
log('Loading sources…');
const cedict = parseCedict(gunzipText(raw('cedict.txt.gz')));
const wordFreq = parseWordFreq(
  new TextDecoder('utf-8').decode(unzipFile(raw('subtlex-ch-wf-pos.zip'), /\.utf8$/i)),
);
const charRanks = parseCharFreq(
  new TextDecoder('gbk').decode(unzipFile(raw('subtlex-ch-chr.zip'), /CHR$/)),
);
const hsk = parseHsk(JSON.parse(raw('hsk-complete.min.json').toString('utf8')));
const hanzi = parseHanziDictionary(raw('makemeahanzi-dictionary.txt').toString('utf8'));
const tradOnly = traditionalOnlyChars(cedict.values());
log(
  `  CC-CEDICT ${cedict.size} headwords, SUBTLEX-CH ${wordFreq.size} words, HSK ${hsk.size}, Make Me a Hanzi ${hanzi.size}`,
);

// ---------------------------------------------------------------- select
const missionWordSet = new Set(MISSIONS.flatMap((m) => m.words));

function entryFor(word: string) {
  const entries = cedict.get(word);
  if (!entries) return null;
  const level = hsk.get(word)?.level ?? null;
  // Proper nouns (中国, 中文, 微信) only for core HSK words and mission words.
  const allowNames = (level !== null && level <= 4) || missionWordSet.has(word);
  const pos = wordFreq.get(word)?.pos ?? '';
  const entry = pickEntry(entries, {
    reading: READINGS[word],
    hskReadings: hsk.get(word)?.pinyin ?? [],
    allowProperNouns: allowNames,
    particle: ['u', 'y'].includes(pos),
  });
  if (!entry) return null;
  const sylCount = entry.pinyin.split(/\s+/).length;
  if (sylCount !== [...word].length) return null; // skip odd entries (punctuation, letters)
  return entry;
}

const usable = (word: string) =>
  [...word].every(isHan) && isSimplified(word, tradOnly) && entryFor(word) !== null;

const missionWords = MISSIONS.flatMap((m) => m.words);
const missing = missionWords.filter((w) => !usable(w));
if (missing.length) log(`  ⚠ Mission words not in CC-CEDICT (skipped): ${missing.join(' ')}`);

const chosen = selectWords({
  freq: wordFreq,
  hsk,
  usable,
  exclude: EXCLUDE,
  excludePos: EXCLUDE_POS,
  forced: missionWords,
  poolSize: POOL_SIZE,
  target: TARGET_WORDS,
});
const scoreOf = new Map(chosen.map((c) => [c.word, c]));
const order = orderWithMissions(
  chosen.map((c) => c.word),
  MISSIONS.map((m) => ({ id: m.id, unlockDay: m.unlockDay, words: m.words.filter(usable) })),
);
log(`Selected ${order.length} words`);

// ---------------------------------------------------------------- sentences
log('Matching Tatoeba sentences…');
const cmn = parseSentences(bunzipText(raw('tatoeba-cmn-sentences-detailed.tsv.bz2')));
const links = parseLinks(bunzipText(raw('tatoeba-cmn-eng-links.tsv.bz2')));
const neededEng = new Set<number>();
for (const ids of links.values()) for (const id of ids) neededEng.add(id);
const eng = new Map<number, { text: string; author: string }>();
for (const line of bunzipText(raw('tatoeba-eng-sentences-detailed.tsv.bz2')).split('\n')) {
  const tab = line.indexOf('\t');
  const id = Number(line.slice(0, tab));
  if (!neededEng.has(id)) continue;
  const [, , text, author] = line.split('\t');
  if (text)
    eng.set(id, { text: text.trim(), author: author && author !== '\\N' ? author : 'unknown' });
}

const dict = new Set(cedict.keys());
const wordSet = new Set(order);
const candidates: SentenceCandidate[] = [];
for (const s of cmn.values()) {
  if (EXCLUDE_SENTENCES.has(s.id)) continue;
  if (!isSimplified(s.text, tradOnly)) continue;
  if (/[A-Za-z0-9０-９]/.test(s.text)) continue; // skip Latin letters and digits
  const engIds = (links.get(s.id) ?? []).filter((id) => eng.has(id));
  if (!engIds.length) continue;
  const best = engIds
    .map((id) => ({ id, ...eng.get(id)! }))
    .sort((a, b) => a.text.length - b.text.length)[0]!;
  candidates.push({
    id: s.id,
    text: s.text,
    author: s.author,
    english: best,
    tokens: segment(s.text, dict, { preferred: wordSet }),
  });
}
const matchOpts = { minLength: 3, maxLength: 14, perWord: 2 };
const matched = matchSentences(order, candidates, matchOpts);
const orderIndex = new Map(order.map((w, i) => [w, i]));
const examples = exampleSentences(
  order,
  (w) => suggestedDay(orderIndex.get(w)!),
  candidates,
  matchOpts,
);
// Sentences for each word: the ones it introduces first, then same-day examples, up to 2.
const sentencesFor = new Map<string, MatchedSentence[]>();
for (const w of order) {
  const list = [...(matched.get(w) ?? [])];
  for (const e of examples.get(w) ?? []) {
    if (list.length >= 2) break;
    if (!list.some((s) => s.id === e.id)) list.push(e);
  }
  sentencesFor.set(w, list);
}
log(
  `  ${candidates.length} simplified sentences with English; ${new Set([...sentencesFor.values()].flat().map((s) => s.id)).size} used`,
);

// ---------------------------------------------------------------- words
const wordId = (i: number) => `w${String(i).padStart(4, '0')}`;
const idOf = new Map(order.map((w, i) => [w, wordId(i)]));
const missionsOf = new Map<string, string[]>();
for (const m of MISSIONS)
  for (const w of m.words) missionsOf.set(w, [...(missionsOf.get(w) ?? []), m.id]);

const words: Word[] = order.map((w, i) => {
  const entry = entryFor(w)!;
  const numbered = entry.pinyin.replace(/u:/g, 'ü');
  const syls = numbered.split(/\s+/).map((p) => parseNumbered(p.toLowerCase()));
  const c = scoreOf.get(w)!;
  return {
    id: wordId(i),
    simplified: w,
    pinyin: numberedToMarked(numbered.toLowerCase()),
    pinyinNumbered: syls.map((s) => `${s.base}${s.tone}`).join(' '),
    tones: syls.map((s) => s.tone as Tone),
    glosses: GLOSSES[w] ?? cleanGlosses(entry.defs).glosses,
    measureWords:
      MEASURE_WORDS[w] ?? measureWordsOf(cedict.get(w)!.filter((e) => !isProperNoun(e))),
    pos: c.freq?.pos ?? hsk.get(w)?.pos[0] ?? null,
    frequencyRank: c.freq?.rank ?? null,
    hskLevel: c.hskLevel,
    characters: [...w],
    sentenceIds: (sentencesFor.get(w) ?? []).map((s) => `t${s.id}`),
    learnOrder: i,
    day: suggestedDay(i),
    missions: missionsOf.get(w) ?? [],
  };
});
const wordByText = new Map(words.map((w) => [w.simplified, w]));

/** 只 after a number or 这/那/几/每 is the measure word zhī (一只猫), not zhǐ "only". */
const COUNTERS = new Set([...'一两二三四五六七八九十几这那每哪半']);
const isCounted = (prev: string | undefined) => !!prev && COUNTERS.has([...prev].at(-1)!);

const sentences: Sentence[] = [];
const emitted = new Set<number>();
for (const s of [...sentencesFor.values()].flat()) {
  if (emitted.has(s.id)) continue;
  emitted.add(s.id);
  const target = wordByText.get(s.target)!;
  const ids: string[] = [];
  const pinyinParts: string[] = [];
  const fixes = SENTENCE_READINGS[s.id] ?? {};
  s.tokens.forEach((t, i) => {
    const tw = wordByText.get(t);
    if (!tw) return void pinyinParts.push(t);
    if (!ids.includes(tw.id)) ids.push(tw.id);
    pinyinParts.push(fixes[t] ?? (t === '只' && isCounted(s.tokens[i - 1]) ? 'zhī' : tw.pinyin));
  });
  sentences.push({
    id: `t${s.id}`,
    hanzi: s.text,
    pinyin: pinyinParts.join(' | '),
    english: s.english.text,
    tokens: s.tokens,
    wordIds: ids,
    targetWordId: target.id,
    length: s.length,
    knownFrom: target.learnOrder,
    source: 'tatoeba',
    reviewed: true,
    tatoeba: {
      id: s.id,
      author: s.author,
      englishId: s.english.id,
      englishAuthor: s.english.author,
    },
  });
}
sentences.sort((a, b) => a.knownFrom - b.knownFrom || a.id.localeCompare(b.id));

// ---------------------------------------------------------------- characters
const componentsOf = (ch: string) =>
  directComponents(hanzi.get(ch)?.decomposition ?? '', ch).filter((c) => hanzi.has(c));
const days = characterDays(
  words.map((w) => ({ word: w.simplified, day: w.day })),
  componentsOf,
);
const strokeCount = (ch: string): number | null => {
  const f = strokeFile(ch);
  if (!existsSync(f)) return null;
  return (JSON.parse(readFileSync(f, 'utf8')) as { strokes: unknown[] }).strokes.length;
};
// A character's reading and meaning should match how the learner meets it:
// as a word of its own (only, 只 zhǐ), else in the first word that uses it.
const firstWordWith = new Map<string, Word>();
for (const w of words)
  for (const ch of w.characters) if (!firstWordWith.has(ch)) firstWordWith.set(ch, w);
function readingsFor(ch: string, own: string[]): string[] {
  let pick = wordByText.get(ch)?.pinyin;
  const w = firstWordWith.get(ch);
  if (!pick && w) {
    const syl = w.pinyin.split(' ')[[...w.simplified].indexOf(ch)];
    if (syl) {
      const p = parseMarked(syl);
      // Neutral in this word (认识 shi): use the character's own toned reading.
      pick = p.tone === 5 ? own.find((o) => parseMarked(o).base === p.base) : syl;
    }
  }
  return pick ? [pick, ...own.filter((o) => o !== pick)] : own;
}

const characters: Character[] = [...days.entries()]
  .sort(
    (a, b) => a[1].day - b[1].day || (charRanks.get(a[0]) ?? 1e9) - (charRanks.get(b[0]) ?? 1e9),
  )
  .map(([ch, info]) => {
    const h = hanzi.get(ch);
    const single = cedict.get(ch);
    const entry = single ? pickEntry(single, { reading: READINGS[ch] }) : null;
    return {
      char: ch,
      pinyin: readingsFor(
        ch,
        h?.pinyin.length ? h.pinyin : entry ? [numberedToMarked(entry.pinyin.toLowerCase())] : [],
      ),
      gloss: (
        CHAR_GLOSSES[ch] ||
        wordByText.get(ch)?.glosses[0] ||
        h?.definition ||
        (entry ? cleanGlosses(entry.defs, 1).glosses[0] : '') ||
        ''
      ).slice(0, 80),
      components: componentsOf(ch),
      radical: h?.radical ?? null,
      decompositionType: h?.etymology?.type ?? null,
      hint: h?.etymology?.hint?.replace(/\bblanklets\b/, 'blankets') ?? null,
      phonetic: h?.etymology?.phonetic ?? null,
      semantic: h?.etymology?.semantic ?? null,
      strokeCount: strokeCount(ch),
      frequencyRank: charRanks.get(ch) ?? null,
      firstDay: info.day,
      componentOnly: info.componentOnly,
    };
  });

// ---------------------------------------------------------------- missions + passages
// Lines written for the course. One that exactly matches a real Tatoeba
// sentence is credited to it; the rest are "generated" and unreviewed.
const wordInfo = new Map<string, WordInfo>(
  words.map((w) => [
    w.simplified,
    { id: w.id, simplified: w.simplified, pinyin: w.pinyin, day: w.day },
  ]),
);
const tatoebaByText = new Map<string, { id: number; author: string }>();
for (const s of [...cmn.values()].sort((a, b) => a.id - b.id))
  if (!tatoebaByText.has(s.text)) tatoebaByText.set(s.text, { id: s.id, author: s.author });
const authoredProblems: string[] = [];
const generatedLines: { where: string; line: AuthoredLine }[] = [];
function authored(where: string, day: number, zh: string, en: string): AuthoredLine {
  const a = analyse(zh, day, wordInfo);
  for (const p of a.problems) authoredProblems.push(`${where}: ${zh}: ${p}`);
  const match = tatoebaByText.get(zh) ?? null;
  const line: AuthoredLine = {
    hanzi: zh,
    tokens: a.tokens,
    pinyin: a.pinyin,
    english: en,
    wordIds: a.wordIds,
    source: match ? 'tatoeba' : 'generated',
    reviewed: !!match,
    tatoeba: match,
  };
  if (!match) generatedLines.push({ where, line });
  return line;
}

const missions: Mission[] = MISSIONS.map((m) => {
  const d = DIALOGUES.find((x) => x.missionId === m.id);
  if (!d) throw new Error(`No dialogue for mission ${m.id} in scripts/config/dialogues.ts`);
  return {
    id: m.id,
    title: m.title,
    unlockDay: m.unlockDay,
    wordIds: m.words.map((w) => idOf.get(w)).filter((x): x is string => !!x),
    partner: d.partner,
    dialogue: d.lines.map((l) => ({
      who: l.who,
      ...authored(`${m.id} (${m.title})`, m.unlockDay, l.zh, l.en),
    })),
  };
});
for (const d of DIALOGUES)
  if (!MISSIONS.some((m) => m.id === d.missionId))
    throw new Error(`Dialogue for unknown mission ${d.missionId}`);

const passages: Passage[] = PASSAGES.map((p) => {
  const lines = p.lines.map((l) => authored(`${p.id} (${p.title})`, p.unlockDay, l.zh, l.en));
  return {
    id: p.id,
    title: p.title,
    unlockDay: p.unlockDay,
    lines,
    questions: p.questions.map((q) => ({ q: q.q, options: [...q.options] })),
    wordIds: [...new Set(lines.flatMap((l) => l.wordIds))],
  };
});
if (authoredProblems.length)
  throw new Error(
    `Dialogues/passages use words not taught by their day:\n  ${authoredProblems.join('\n  ')}`,
  );

// ---------------------------------------------------------------- pinyin chart
const FINALS = [
  'a',
  'o',
  'e',
  'ai',
  'ei',
  'ao',
  'ou',
  'an',
  'en',
  'ang',
  'eng',
  'ong',
  'er',
  'i',
  'ia',
  'ie',
  'iao',
  'iou',
  'ian',
  'in',
  'iang',
  'ing',
  'iong',
  'u',
  'ua',
  'uo',
  'uai',
  'uei',
  'uan',
  'uen',
  'uang',
  'ueng',
  'ü',
  'üe',
  'üan',
  'ün',
];
const normFinal = (f: string) => ({ iu: 'iou', ui: 'uei', un: 'uen' })[f] ?? f;
const allPinyin: string[] = [];
for (const list of cedict.values())
  for (const e of list) if (!isProperNoun(e)) allPinyin.push(e.pinyin);
const syllableRows = [...collectSyllables(allPinyin)]
  .map((syllable) => {
    const { initial, final } = splitSyllable(syllable);
    return { syllable, initial, final: normFinal(final) };
  })
  .filter((s) => FINALS.includes(s.final))
  .sort(
    (a, b) =>
      FINALS.indexOf(a.final) - FINALS.indexOf(b.final) || a.syllable.localeCompare(b.syllable),
  );
const toneChars = toneExamples(
  [...cedict.entries()].filter(([w]) => [...w].length === 1),
  charRanks,
  (ch) => isSimplified(ch, tradOnly),
);
const pinyinChart: PinyinChart = {
  initials: ['', ...INITIALS],
  finals: FINALS,
  syllables: syllableRows.map((s) => ({ ...s, tones: toneChars.get(s.syllable) ?? {} })),
  hardSounds: HARD_SOUNDS.map((h) => ({
    id: h.id,
    title: h.title,
    contrast: [...h.contrast],
    examples: h.examples.map((e) => [...e]),
  })),
};

// ---------------------------------------------------------------- write
const manifest = JSON.parse(readFileSync(join(RAW, 'manifest.json'), 'utf8')) as ManifestEntry[];
writeJsonLines(join(OUT, 'words.json'), words);
writeJsonLines(join(OUT, 'characters.json'), characters);
writeJsonLines(join(OUT, 'sentences.json'), sentences);
writeJson(join(OUT, 'missions.json'), missions);
writeJson(join(OUT, 'passages.json'), passages);
writeJson(join(OUT, 'pinyin.json'), pinyinChart);
writeJson(join(OUT, 'meta.json'), {
  schemaVersion: 1,
  builtAt: new Date().toISOString(),
  counts: {
    words: words.length,
    characters: characters.filter((c) => !c.componentOnly).length,
    components: characters.filter((c) => c.componentOnly).length,
    sentences: sentences.length,
    wordsWithSentence: words.filter((w) => w.sentenceIds.length).length,
    missions: missions.length,
    passages: passages.length,
    generatedLines: generatedLines.length,
    syllables: syllableRows.length,
  },
  sources: manifest.map(({ id, url, license, commit, sha256, fetchedAt }) => ({
    id,
    url,
    license,
    ...(commit ? { commit } : {}),
    sha256,
    fetchedAt,
  })),
});
writeText(join(OUT, 'ATTRIBUTION.md'), buildAttribution(manifest));

// ---------------------------------------------------------------- review docs
const POS_NAMES: Record<string, string> = {
  n: 'Nouns',
  v: 'Verbs',
  a: 'Adjectives',
  d: 'Adverbs',
  r: 'Pronouns',
  m: 'Numerals',
  q: 'Measure words',
  p: 'Prepositions',
  c: 'Conjunctions',
  u: 'Particles',
  y: 'Modal particles',
  t: 'Time words',
  f: 'Locations',
  s: 'Places',
  vn: 'Verbal nouns',
  ad: 'Adverbial adjectives',
  an: 'Nominal adjectives',
  l: 'Set phrases',
  i: 'Idioms',
  z: 'Descriptive words',
  b: 'Non-predicate adjectives',
  vd: 'Verbs',
  nr: 'Names',
  ns: 'Place names',
};
const groups = new Map<string, Word[]>();
for (const w of words) {
  const key = POS_NAMES[w.pos ?? ''] ?? 'Other';
  groups.set(key, [...(groups.get(key) ?? []), w]);
}
let list = `# Word list for review (${words.length} words)\n\nGenerated by \`npm run data:build\`. Grouped by part of speech (SUBTLEX-CH dominant PoS), then teaching order.\n"Day" is the suggested day in the default plan (13/day in week 1, then 33/day; words after day 30 are bonus).\nMark anything to drop in \`scripts/config/exclude.ts\`.\n\n`;
for (const [name, ws] of [...groups.entries()].sort((a, b) => b[1].length - a[1].length)) {
  list += `## ${name} (${ws.length})\n\n| Day | Word | Pinyin | Meaning | HSK |\n|---|---|---|---|---|\n`;
  for (const w of ws)
    list += `| ${w.day} | ${w.simplified} | ${w.pinyin} | ${w.glosses.join('; ').replace(/\|/g, '/')} | ${w.hskLevel ?? '–'} |\n`;
  list += '\n';
}
writeText(join(ROOT, 'docs/WORD_LIST.md'), list);

const noSentence = words.filter((w) => w.sentenceIds.length === 0);
const unknownGlosses = Object.keys(GLOSSES).filter((w) => !words.some((x) => x.simplified === w));
if (unknownGlosses.length)
  throw new Error(
    `scripts/config/glosses.ts lists words not in the list: ${unknownGlosses.join(' ')}`,
  );
const polyphones = words.filter((w) => {
  const readings = new Set(
    (cedict.get(w.simplified) ?? [])
      .filter((e) => !isProperNoun(e))
      .map((e) => e.pinyin.toLowerCase()),
  );
  return readings.size > 1;
});
const within = (n: number) => words.slice(0, n);
const pct = (ws: Word[]) =>
  `${Math.round((100 * ws.filter((w) => w.sentenceIds.length).length) / ws.length)}%`;
writeText(
  join(ROOT, 'docs/DATA_REPORT.md'),
  `# Data build report\n\nBuilt ${new Date().toISOString().slice(0, 10)}.\n\n` +
    `- Words: ${words.length} (${words.filter((w) => w.hskLevel !== null && w.hskLevel <= 2).length} are HSK 3.0 level 1–2)\n` +
    `- Characters: ${characters.filter((c) => !c.componentOnly).length}, plus ${characters.filter((c) => c.componentOnly).length} component-only parts\n` +
    `- Tatoeba sentences: ${sentences.length}\n` +
    `- Words with at least one real sentence: ${pct(words)} overall, ${pct(within(91))} in week 1, ${pct(within(850))} in the 30-day plan\n` +
    `- Pinyin syllables in the chart: ${syllableRows.length}\n\n` +
    `## Words with several readings (${polyphones.length})\n\nThe reading chosen for each (from scripts/config/readings.ts, part of speech, or the most dictionary senses). Worth a check.\n\n` +
    polyphones
      .map((w) => {
        const others = [
          ...new Set(
            (cedict.get(w.simplified) ?? [])
              .filter((e) => !isProperNoun(e))
              .map((e) => numberedToMarked(e.pinyin.toLowerCase())),
          ),
        ].filter((p) => p !== w.pinyin);
        return `- ${w.simplified} **${w.pinyin}** (also: ${others.join(', ')})`;
      })
      .join('\n') +
    '\n\n' +
    `## Hand-ordered meanings (${Object.keys(GLOSSES).length})\n\nThe dictionary lists these with an old or literal sense first, so scripts/config/glosses.ts puts the everyday meaning first. Worth a check.\n\n` +
    words
      .filter((w) => GLOSSES[w.simplified])
      .map((w) => `- ${w.simplified} ${w.pinyin}: ${w.glosses.join('; ')}`)
      .join('\n') +
    '\n\n' +
    `## Sentence fixes\n\n${EXCLUDE_SENTENCES.size} Tatoeba sentences are left out and ${Object.keys(SENTENCE_READINGS).length} get a reading that fits their context (scripts/config/sentences.ts, with the reason for each). 只 after a number or 这/那 reads zhī.\n\n` +
    `## Words without a sentence (${noSentence.length})\n\nThese need a generated sentence (marked unreviewed) or will be taught on their own.\n\n` +
    noSentence.map((w) => `${w.simplified}`).join(' ') +
    '\n',
);
const pinyinText = (l: AuthoredLine) =>
  l.pinyin
    .split(' | ')
    .filter((p, i) => p !== l.tokens[i] || p === SLOT)
    .join(' ');
writeText(
  join(ROOT, 'docs/REVIEW_GENERATED.md'),
  `# Generated Chinese text for review\n\nGenerated by \`npm run data:build\`. Every line of Chinese written for this course (not taken from Tatoeba) is listed here until a native speaker approves it. The app marks these lines "unreviewed".\n\n` +
    `Each line uses only words taught by its unlock day; tokens and pinyin come from the word list. ＿ is a slot for the learner's name.\n\n` +
    `${generatedLines.length} generated lines; ${missions.flatMap((m) => m.dialogue).length + passages.flatMap((p) => p.lines).length - generatedLines.length} lines exactly match a Tatoeba sentence and are credited to it.\n\n` +
    [...new Set(generatedLines.map((g) => g.where))]
      .map(
        (where) =>
          `## ${where}\n\n| Hanzi | Pinyin | English |\n|---|---|---|\n` +
          generatedLines
            .filter((g) => g.where === where)
            .map((g) => `| ${g.line.hanzi} | ${pinyinText(g.line)} | ${g.line.english} |`)
            .join('\n'),
      )
      .join('\n\n') +
    '\n',
);

log(
  `Wrote ${words.length} words, ${characters.length} characters, ${sentences.length} sentences to public/data`,
);
log(`Sentence coverage: ${pct(words)} of all words, ${pct(within(850))} of the 30-day plan`);
