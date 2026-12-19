/**
 * Download every source into data-raw/ and write data-raw/manifest.json with
 * the resolved URL, commit pins, size, SHA-256 and fetch date.
 *
 *   npm run data:fetch            # download missing files
 *   npm run data:fetch -- --force # re-download everything
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { EnvHttpProxyAgent, setGlobalDispatcher } from 'undici';
import { SOURCES, type Source } from './sources';

// Respect HTTPS_PROXY / NO_PROXY when set (no effect otherwise).
setGlobalDispatcher(new EnvHttpProxyAgent());

const RAW = resolve(import.meta.dirname, '../data-raw');
const MANIFEST = join(RAW, 'manifest.json');

export interface ManifestEntry {
  id: string;
  file: string;
  url: string;
  license: string;
  commit?: string;
  bytes: number;
  sha256: string;
  fetchedAt: string;
}

/** Resolve "owner/repo@branch" to a commit hash with git (no API token needed). */
function resolveCommit(pin: string): string {
  const [repo, branch] = pin.split('@');
  const out = execFileSync(
    'git',
    ['ls-remote', `https://github.com/${repo}`, `refs/heads/${branch}`],
    {
      encoding: 'utf8',
    },
  );
  const sha = out.split(/\s/)[0];
  if (!sha || !/^[0-9a-f]{40}$/.test(sha)) throw new Error(`Could not resolve ${pin}`);
  return sha;
}

async function download(src: Source): Promise<ManifestEntry> {
  const commit = src.pinGithub ? resolveCommit(src.pinGithub) : undefined;
  const url = commit ? src.url.replace('{ref}', commit) : src.url;
  process.stdout.write(`↓ ${src.id} ${url}\n`);
  const res = await fetch(url, { headers: { 'User-Agent': 'mandarin-sprint-data' } });
  if (!res.ok) throw new Error(`${src.id}: HTTP ${res.status} for ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(join(RAW, src.file), buf);
  return {
    id: src.id,
    file: src.file,
    url,
    license: src.license,
    ...(commit ? { commit } : {}),
    bytes: buf.length,
    sha256: createHash('sha256').update(buf).digest('hex'),
    fetchedAt: new Date().toISOString(),
  };
}

async function main() {
  const force = process.argv.includes('--force');
  mkdirSync(RAW, { recursive: true });
  const old: ManifestEntry[] = existsSync(MANIFEST)
    ? JSON.parse(readFileSync(MANIFEST, 'utf8'))
    : [];
  const manifest: ManifestEntry[] = [];
  for (const src of SOURCES) {
    const prev = old.find((e) => e.id === src.id);
    if (!force && prev && existsSync(join(RAW, src.file))) {
      process.stdout.write(`✓ ${src.id} (cached)\n`);
      manifest.push(prev);
      continue;
    }
    manifest.push(await download(src));
    // Save after each file so an interrupted run keeps what it has.
    writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + '\n');
  }
  writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + '\n');
  const mb = manifest.reduce((n, e) => n + e.bytes, 0) / 1e6;
  process.stdout.write(`Done: ${manifest.length} files, ${mb.toFixed(1)} MB in data-raw/\n`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
