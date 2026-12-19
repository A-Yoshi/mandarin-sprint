/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { execSync } from 'node:child_process';

// "Updated" date shown in Settings: the time of the commit being built, so it
// changes with every update and you can tell which version you have.
function updatedAt(): string {
  try {
    return execSync('git log -1 --format=%cI', { encoding: 'utf8' }).trim();
  } catch {
    return new Date().toISOString();
  }
}
process.env.VITE_UPDATED_AT ??= updatedAt();

// Writes dist/version.json so an open app can ask whether a newer build exists.
const versionFile: Plugin = {
  name: 'version-file',
  apply: 'build',
  generateBundle() {
    this.emitFile({
      type: 'asset',
      fileName: 'version.json',
      source: JSON.stringify({ updatedAt: process.env.VITE_UPDATED_AT }),
    });
  },
};

// On GitHub Pages the site lives at /<repo-name>/. The deploy workflow sets
// VITE_BASE to that path; locally the app is served from the root.
export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  plugins: [react(), versionFile],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}'],
  },
});
