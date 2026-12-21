/**
 * Validate public/data: zod schemas plus the cross-file rules in lib/checks.ts.
 * Exits with code 1 on any problem. Needs no raw downloads, so CI can run it.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import {
  CharacterSchema,
  MetaSchema,
  MissionSchema,
  PassageSchema,
  PinyinChartSchema,
  SentenceSchema,
  WordSchema,
} from '../src/data/schema';
import { checkData } from './lib/checks';
import { OUT, strokeFile } from './lib/io';

const problems: string[] = [];

function load<T>(file: string, schema: z.ZodType<T>): T {
  const path = join(OUT, file);
  if (!existsSync(path)) {
    problems.push(`${file}: missing (run npm run data:build)`);
    return undefined as T;
  }
  const result = schema.safeParse(JSON.parse(readFileSync(path, 'utf8')));
  if (!result.success) {
    for (const issue of result.error.issues.slice(0, 20))
      problems.push(`${file}: ${issue.path.join('.')}: ${issue.message}`);
    return undefined as T;
  }
  return result.data;
}

const words = load('words.json', z.array(WordSchema));
const characters = load('characters.json', z.array(CharacterSchema));
const sentences = load('sentences.json', z.array(SentenceSchema));
const missions = load('missions.json', z.array(MissionSchema));
const passages = load('passages.json', z.array(PassageSchema));
load('pinyin.json', PinyinChartSchema);
const meta = load('meta.json', MetaSchema);
const attributionPath = join(OUT, 'ATTRIBUTION.md');
const attribution = existsSync(attributionPath) ? readFileSync(attributionPath, 'utf8') : '';
const reviewPath = join(OUT, '../../docs/REVIEW_GENERATED.md');
const reviewDoc = existsSync(reviewPath) ? readFileSync(reviewPath, 'utf8') : '';

if (words && characters && sentences && missions && passages) {
  problems.push(
    ...checkData({
      words,
      characters,
      sentences,
      missions,
      passages,
      attribution,
      reviewDoc,
      hasStrokes: (ch) => existsSync(strokeFile(ch)),
    }),
  );
}
if (meta && words && meta.counts.words !== words.length)
  problems.push('meta.json counts are out of date');

if (problems.length) {
  console.error(`✗ ${problems.length} problem(s) in public/data:`);
  for (const p of problems.slice(0, 50)) console.error(`  - ${p}`);
  process.exit(1);
}
const generated = sentences.filter((s) => s.source === 'generated');
console.log(
  `✓ public/data is valid: ${words.length} words, ${characters.length} characters, ${sentences.length} sentences ` +
    `(${generated.length} generated, ${generated.filter((s) => !s.reviewed).length} unreviewed), ${missions.length} missions, ${passages.length} passages`,
);
