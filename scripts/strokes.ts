/**
 * Copy Hanzi Writer stroke data for our characters into public/data/strokes/
 * (gitignored). Runs before every build, so CI needs no raw downloads.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { OUT, strokeFile } from './lib/io';

const chars = JSON.parse(readFileSync(join(OUT, 'characters.json'), 'utf8')) as { char: string }[];
const dir = join(OUT, 'strokes');
rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true });
let copied = 0;
for (const { char } of chars) {
  const src = strokeFile(char);
  if (!existsSync(src)) continue;
  // Name files by code point: safe on every filesystem and URL.
  copyFileSync(src, join(dir, `${char.codePointAt(0)!.toString(16)}.json`));
  copied++;
}
console.log(`Copied stroke data for ${copied}/${chars.length} characters to public/data/strokes/`);
