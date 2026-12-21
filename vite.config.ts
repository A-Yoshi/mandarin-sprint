/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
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

// Offline use: a service worker keeps the app, its fonts and the course data.
// It never swaps versions by itself; a new one waits until the learner taps
// Reload (see src/app/updates.ts), so a session is never interrupted.
const pwa = VitePWA({
  registerType: 'prompt',
  injectRegister: false,
  manifest: false, // public/manifest.webmanifest
  workbox: {
    cacheId: 'mandarin-sprint',
    globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}', 'data/*.json'],
    globIgnores: ['version.json'],
    maximumFileSizeToCacheInBytes: 3_000_000,
    navigateFallback: 'index.html',
    navigateFallbackDenylist: [/\/data\//, /version\.json/],
    cleanupOutdatedCaches: true,
    runtimeCaching: [
      {
        // Font files load by unicode range as glyphs are needed; they are
        // content-hashed, so a cached copy never goes stale.
        urlPattern: ({ url }) => /\/assets\/.*\.woff2$/.test(url.pathname),
        handler: 'CacheFirst',
        options: {
          cacheName: 'mandarin-sprint-fonts',
          expiration: { maxEntries: 200 },
        },
      },
      {
        urlPattern: ({ url }) => /\/data\/strokes\/[0-9a-f]+\.json$/.test(url.pathname),
        handler: 'StaleWhileRevalidate',
        options: {
          cacheName: 'mandarin-sprint-strokes',
          expiration: { maxEntries: 1200 },
        },
      },
    ],
  },
});

// On GitHub Pages the site lives at /<repo-name>/. The deploy workflow sets
// VITE_BASE to that path; locally the app is served from the root.
export default defineConfig({
  base: process.env.VITE_BASE ?? '/',
  plugins: [react(), versionFile, pwa],
  css: {
    postcss: {
      plugins: [
        {
          // Fontsource lists a .woff fallback beside each .woff2. Every browser
          // the app supports reads woff2, and the extra URLs nearly double the
          // render-blocking CSS (the Chinese font has ~100 subsets).
          postcssPlugin: 'woff2-only',
          AtRule: {
            'font-face': (rule) => {
              rule.walkDecls('src', (d) => {
                d.value = d.value
                  .split(/,(?![^(]*\))/)
                  .filter((part) => !/format\(["']?woff["']?\)/.test(part))
                  .join(',');
              });
            },
          },
        },
      ],
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}'],
  },
});
