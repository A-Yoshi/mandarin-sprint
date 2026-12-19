import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '../src');
const globalCss = readFileSync(join(root, 'styles/animations.css'), 'utf8');
const mainTsx = readFileSync(join(root, 'main.tsx'), 'utf8');
const defined = new Set([...globalCss.matchAll(/@keyframes ([\w-]+)/g)].map((m) => m[1]));

function moduleFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? moduleFiles(join(dir, e.name))
      : e.name.endsWith('.module.css')
        ? [join(dir, e.name)]
        : [],
  );
}

describe('shared animations', () => {
  it('global animations.css is imported by the app entry', () => {
    expect(mainTsx).toContain('./styles/animations.css');
  });

  it('CSS modules reference shared keyframes through global(), so names are not hashed', () => {
    for (const file of moduleFiles(root)) {
      const css = readFileSync(file, 'utf8');
      const localKeyframes = new Set([...css.matchAll(/@keyframes ([\w-]+)/g)].map((m) => m[1]));
      for (const name of defined) {
        if (localKeyframes.has(name)) continue;
        const bare = new RegExp(`animation[^;]*(?<!global\\()\\b${name}\\b`, 's');
        expect(bare.test(css), `${file} uses "${name}" without global()`).toBe(false);
      }
    }
  });
});
