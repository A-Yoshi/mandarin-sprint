import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const css = readFileSync(resolve(import.meta.dirname, '../src/styles/tokens.css'), 'utf8');

function block(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  const body = css.slice(start, css.indexOf('\n}', start));
  const vars: Record<string, string> = {};
  for (const m of body.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6});/gi)) vars[m[1]!] = m[2]!;
  return vars;
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

// Light (paper) is the default and is declared on `:root, [data-theme='light']`.
const light = block("[data-theme='light']");
const dark = { ...light, ...block("[data-theme='dark']") };

const FOREGROUNDS = [
  'text',
  'text-dim',
  'text-faint',
  'primary-strong',
  'accent',
  'brand',
  'correct',
  'info',
  'tone-1',
  'tone-2',
  'tone-3',
  'tone-4',
  'tone-5',
];
const BACKGROUNDS = ['bg', 'surface', 'surface-2'];

describe.each([
  ['dark', dark],
  ['light', light],
])('%s theme contrast (WCAG AA, 4.5:1)', (_name, t) => {
  for (const fg of FOREGROUNDS) {
    for (const bg of BACKGROUNDS) {
      it(`${fg} on ${bg}`, () => {
        expect(contrast(t[fg]!, t[bg]!)).toBeGreaterThanOrEqual(4.5);
      });
    }
  }

  it('primary button text is readable', () => {
    expect(contrast(t['on-primary']!, t['primary']!)).toBeGreaterThanOrEqual(4.5);
  });

  it('reward button text is readable', () => {
    expect(contrast(t['on-accent-fill']!, t['accent-fill']!)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('feedback colors never reuse tone colors', () => {
  it.each([
    ['dark', dark],
    ['light', light],
  ])('%s', (_name, t) => {
    const tones = [1, 2, 3, 4].map((n) => t[`tone-${n}`]!.toLowerCase());
    expect(tones).not.toContain(t['accent']!.toLowerCase());
    expect(tones).not.toContain(t['primary']!.toLowerCase());
    expect(tones).not.toContain(t['correct']!.toLowerCase());
    expect(tones).not.toContain(t['brand']!.toLowerCase());
  });
});
