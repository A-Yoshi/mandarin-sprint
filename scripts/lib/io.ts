/** Reading raw downloads and writing diff-friendly JSON. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { gunzipSync } from 'node:zlib';
import Bunzip from 'seek-bzip';
import { unzipSync } from 'fflate';

export const ROOT = resolve(import.meta.dirname, '../..');
export const RAW = join(ROOT, 'data-raw');
export const OUT = join(ROOT, 'public/data');

export function raw(file: string): Buffer {
  const p = join(RAW, file);
  if (!existsSync(p)) throw new Error(`Missing ${p}. Run "npm run data:fetch" first.`);
  return readFileSync(p);
}

export const gunzipText = (buf: Buffer) => gunzipSync(buf).toString('utf8');
export const bunzipText = (buf: Buffer) => Bunzip.decode(buf).toString('utf8');

/** Return the first file in a zip whose name matches. */
export function unzipFile(buf: Buffer, match: RegExp): Uint8Array {
  const files = unzipSync(new Uint8Array(buf));
  const name = Object.keys(files).find((n) => match.test(n));
  if (!name)
    throw new Error(`No file matching ${match} in zip (has: ${Object.keys(files).join(', ')})`);
  return files[name]!;
}

/** JSON array with one item per line: small diffs, still valid JSON. */
export function writeJsonLines(path: string, items: unknown[]): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, '[\n' + items.map((i) => JSON.stringify(i)).join(',\n') + '\n]\n');
}

export function writeJson(path: string, value: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
}

export function writeText(path: string, text: string): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

export function strokeFile(ch: string): string {
  return join(ROOT, 'node_modules/hanzi-writer-data', `${ch}.json`);
}
