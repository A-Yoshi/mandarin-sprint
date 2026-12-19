/**
 * Week 1: the pinyin and tones bootcamp. Each day introduces a set of sounds,
 * a tone topic and listening/speaking practice, and ends with a short test.
 * Passing a day's test (80%) unlocks the next day. All Chinese examples come
 * from the data (pinyin chart and word list), not written by hand.
 */
import { SANDHI_RULES } from '../../data/sounds';
import type { Tone } from '../../lib/pinyin';

export type Contrast = { kind: 'initial' | 'final'; options: readonly string[]; title: string };

export type Lesson =
  | { kind: 'tones-intro' }
  | { kind: 'sounds'; title: string; ids: readonly string[] }
  | { kind: 'tone-pairs'; first: readonly Tone[] }
  | { kind: 'sandhi'; rule: '3-3' | 'bu' | 'yi' }
  | { kind: 'minimal-pairs'; contrast: Contrast }
  | { kind: 'speak'; title: string; syllables: readonly string[] };

export type QuestionKind = 'tone' | 'pair' | 'contrast';

export interface BootcampDay {
  day: number;
  title: string;
  summary: string;
  lessons: readonly Lesson[];
  test: {
    /** Initials and finals whose syllables may appear in single-tone questions. */
    initials: readonly string[];
    finals: readonly string[];
    /** Tone pairs (first tones) for pattern questions. */
    pairFirst: readonly Tone[];
    contrasts: readonly Contrast[];
    count: number;
  };
}

const ASPIRATION: Contrast = { kind: 'initial', options: ['b', 'p'], title: 'b / p' };
const ASP_DT: Contrast = { kind: 'initial', options: ['d', 't'], title: 'd / t' };
const ASP_GK: Contrast = { kind: 'initial', options: ['g', 'k'], title: 'g / k' };
const JQX: Contrast = { kind: 'initial', options: ['j', 'q', 'x'], title: 'j / q / x' };
const ZH_Z_J: Contrast = { kind: 'initial', options: ['zh', 'z', 'j'], title: 'zh / z / j' };
const CH_C_Q: Contrast = { kind: 'initial', options: ['ch', 'c', 'q'], title: 'ch / c / q' };
const SH_S_X: Contrast = { kind: 'initial', options: ['sh', 's', 'x'], title: 'sh / s / x' };
const R_L: Contrast = { kind: 'initial', options: ['r', 'l'], title: 'r / l' };
const AN_ANG: Contrast = { kind: 'final', options: ['an', 'ang'], title: 'an / ang' };
const EN_ENG: Contrast = { kind: 'final', options: ['en', 'eng'], title: 'en / eng' };
const IN_ING: Contrast = { kind: 'final', options: ['in', 'ing'], title: 'in / ing' };
const U_UE: Contrast = { kind: 'final', options: ['u', 'ü'], title: 'u / ü' };

const SIMPLE_FINALS = ['a', 'o', 'e', 'i', 'u'];

export const BOOTCAMP: readonly BootcampDay[] = [
  {
    day: 1,
    title: 'Four tones',
    summary:
      'Tones are part of every word. Meet the four tones and the simple vowels with b, p, m, f.',
    lessons: [
      { kind: 'tones-intro' },
      { kind: 'sounds', title: 'Simple vowels', ids: ['a', 'o', 'e', 'i', 'u'] },
      { kind: 'sounds', title: 'Lips: b p m f', ids: ['b', 'p', 'm', 'f'] },
      { kind: 'minimal-pairs', contrast: ASPIRATION },
      { kind: 'speak', title: 'Say the four tones', syllables: ['ma1', 'ma2', 'ma3', 'ma4'] },
    ],
    test: {
      initials: ['', 'b', 'p', 'm', 'f'],
      finals: SIMPLE_FINALS,
      pairFirst: [],
      contrasts: [ASPIRATION],
      count: 10,
    },
  },
  {
    day: 2,
    title: 'Puffs of air',
    summary:
      'd t n l g k h. In Mandarin the difference is a puff of air, not voicing. Tone pairs starting with tones 1 and 2.',
    lessons: [
      { kind: 'sounds', title: 'Tongue tip: d t n l', ids: ['d', 't', 'n', 'l'] },
      { kind: 'sounds', title: 'Back of the tongue: g k h', ids: ['g', 'k', 'h'] },
      { kind: 'minimal-pairs', contrast: ASP_DT },
      { kind: 'minimal-pairs', contrast: ASP_GK },
      { kind: 'tone-pairs', first: [1, 2] },
      { kind: 'speak', title: 'Say these pairs', syllables: ['ta1', 'tai2', 'ge1', 'ke4'] },
    ],
    test: {
      initials: ['b', 'p', 'd', 't', 'n', 'l', 'g', 'k', 'h'],
      finals: [...SIMPLE_FINALS, 'ai', 'ao'],
      pairFirst: [1, 2],
      contrasts: [ASP_DT, ASP_GK],
      count: 12,
    },
  },
  {
    day: 3,
    title: 'j q x and the third tone',
    summary:
      'The tongue-flat sounds j q x, and the low third tone, including how two third tones change.',
    lessons: [
      { kind: 'sounds', title: 'Flat tongue: j q x', ids: ['j', 'q', 'x'] },
      { kind: 'minimal-pairs', contrast: JQX },
      { kind: 'sandhi', rule: '3-3' },
      { kind: 'tone-pairs', first: [3] },
      { kind: 'speak', title: 'Say these', syllables: ['ji1', 'qi2', 'xi3', 'xie4'] },
    ],
    test: {
      initials: ['j', 'q', 'x', 'd', 't', 'g', 'k', 'h'],
      finals: ['i', 'ia', 'ie', 'iao', 'iou', 'ü'],
      pairFirst: [1, 2, 3],
      contrasts: [JQX, ASP_GK],
      count: 12,
    },
  },
  {
    day: 4,
    title: 'Curled tongue: zh ch sh r',
    summary:
      'zh ch sh r against z c s and j q x, the buzzing i, and the falling fourth tone in pairs.',
    lessons: [
      { kind: 'sounds', title: 'Curled back: zh ch sh r', ids: ['zh', 'ch', 'sh', 'r'] },
      { kind: 'sounds', title: 'Teeth: z c s', ids: ['z', 'c', 's'] },
      { kind: 'sounds', title: 'The buzzing i', ids: ['buzzing-i'] },
      { kind: 'minimal-pairs', contrast: ZH_Z_J },
      { kind: 'minimal-pairs', contrast: CH_C_Q },
      { kind: 'minimal-pairs', contrast: SH_S_X },
      { kind: 'minimal-pairs', contrast: R_L },
      { kind: 'tone-pairs', first: [4] },
      { kind: 'speak', title: 'Say these', syllables: ['zhi1', 'chi1', 'shi4', 'ri4', 'si4'] },
    ],
    test: {
      initials: ['zh', 'ch', 'sh', 'r', 'z', 'c', 's'],
      finals: ['i', 'u', 'e', 'a', 'ai', 'ao', 'ou'],
      pairFirst: [1, 2, 3, 4],
      contrasts: [ZH_Z_J, CH_C_Q, SH_S_X],
      count: 12,
    },
  },
  {
    day: 5,
    title: '-n or -ng',
    summary: 'Nasal endings, the common diphthongs, the neutral tone, and how 不 changes.',
    lessons: [
      { kind: 'sounds', title: 'Diphthongs', ids: ['ai', 'ei', 'ao', 'ou'] },
      { kind: 'sounds', title: '-n vs -ng', ids: ['n-ng'] },
      { kind: 'minimal-pairs', contrast: AN_ANG },
      { kind: 'minimal-pairs', contrast: EN_ENG },
      { kind: 'minimal-pairs', contrast: IN_ING },
      { kind: 'tone-pairs', first: [5] },
      { kind: 'sandhi', rule: 'bu' },
      {
        kind: 'speak',
        title: 'Say these',
        syllables: ['fan4', 'fang4', 'men2', 'meng2', 'xin1', 'xing1'],
      },
    ],
    test: {
      initials: ['b', 'p', 'm', 'f', 'd', 't', 'g', 'k', 'h', 'zh', 'sh'],
      finals: ['an', 'ang', 'en', 'eng', 'in', 'ing', 'ong', 'ai', 'ei', 'ao', 'ou'],
      pairFirst: [1, 2, 3, 4, 5],
      contrasts: [AN_ANG, EN_ENG, IN_ING],
      count: 12,
    },
  },
  {
    day: 6,
    title: 'ü and spelling rules',
    summary:
      'The rounded ü, pinyin spelling shortcuts (iu, ui, un, y, w), ie/ian, and how 一 changes.',
    lessons: [
      { kind: 'sounds', title: 'ü', ids: ['ü'] },
      { kind: 'minimal-pairs', contrast: U_UE },
      { kind: 'sounds', title: 'ie and ian', ids: ['ie'] },
      { kind: 'sounds', title: 'Spelling shortcuts', ids: ['spelling'] },
      { kind: 'sandhi', rule: 'yi' },
      { kind: 'speak', title: 'Say these', syllables: ['lü4', 'nü3', 'qu4', 'xue2', 'tian1'] },
    ],
    test: {
      initials: ['', 'l', 'n', 'j', 'q', 'x', 'd', 't'],
      finals: ['ü', 'üe', 'üan', 'ün', 'u', 'ie', 'ian', 'iou', 'uei', 'uen'],
      pairFirst: [1, 2, 3, 4, 5],
      contrasts: [U_UE, JQX],
      count: 12,
    },
  },
  {
    day: 7,
    title: 'Putting it together',
    summary:
      'The tricky e and er, then a review of all 20 tone pairs and every hard sound. The final bootcamp test.',
    lessons: [
      { kind: 'sounds', title: 'e and er', ids: ['e', 'er'] },
      { kind: 'tone-pairs', first: [1, 2, 3, 4, 5] },
      { kind: 'minimal-pairs', contrast: SH_S_X },
      { kind: 'minimal-pairs', contrast: AN_ANG },
      { kind: 'speak', title: 'Say these', syllables: ['e4', 'er4', 'he2', 'ke3'] },
    ],
    test: {
      initials: [
        '',
        'b',
        'p',
        'd',
        't',
        'g',
        'k',
        'h',
        'j',
        'q',
        'x',
        'zh',
        'ch',
        'sh',
        'r',
        'z',
        'c',
        's',
      ],
      finals: ['a', 'e', 'i', 'u', 'ü', 'ai', 'ao', 'an', 'ang', 'en', 'eng', 'ing', 'er'],
      pairFirst: [1, 2, 3, 4, 5],
      contrasts: [ZH_Z_J, CH_C_Q, SH_S_X, AN_ANG, EN_ENG, U_UE, ASPIRATION],
      count: 15,
    },
  },
];

/** Score needed to pass a day's test. */
export const PASS_SCORE = 0.8;

export function lessonTitle(l: Lesson): string {
  switch (l.kind) {
    case 'tones-intro':
      return 'The four tones';
    case 'sounds':
      return l.title;
    case 'tone-pairs':
      return l.first.length >= 4
        ? 'All 20 tone pairs'
        : `Tone pairs starting with ${l.first.join(', ').replace('5', 'neutral endings')}`;
    case 'sandhi':
      return `Tone change: ${SANDHI_RULES[l.rule].title}`;
    case 'minimal-pairs':
      return `Hear the difference: ${l.contrast.title}`;
    case 'speak':
      return l.title;
  }
}
