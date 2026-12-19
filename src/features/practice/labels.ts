import type { Tone } from '../../lib/pinyin';

/** Tone mark shapes, so options never rely on color. */
export const TONE_MARK: Record<Tone, string> = { 1: 'ˉ', 2: 'ˊ', 3: 'ˇ', 4: 'ˋ', 5: '·' };

export const toneLabel = (t: Tone) => `${t} ${TONE_MARK[t]}`;

export function patternLabel(key: string): string {
  return key
    .split('-')
    .map((t) => `${t}${TONE_MARK[Number(t) as Tone]}`)
    .join(' + ');
}

export function patternSpeech(key: string): string {
  return key
    .split('-')
    .map((t) => (t === '5' ? 'neutral' : `tone ${t}`))
    .join(' then ');
}
