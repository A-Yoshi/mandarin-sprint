/** Pinyin syllable inventory and initial/final split, for the pinyin chart. */

export const INITIALS = [
  'b',
  'p',
  'm',
  'f',
  'd',
  't',
  'n',
  'l',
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
] as const;

/** Split a toneless syllable ("zhuang", "lü", "yue") into initial and final. */
export function splitSyllable(syl: string): { initial: string; final: string } {
  const s = syl.toLowerCase();
  for (const ini of ['zh', 'ch', 'sh'])
    if (s.startsWith(ini)) return { initial: ini, final: s.slice(2) };
  const first = s[0] ?? '';
  if ((INITIALS as readonly string[]).includes(first)) {
    let final = s.slice(1);
    // After j/q/x, written "u" is really ü.
    if ('jqx'.includes(first) && final.startsWith('u')) final = 'ü' + final.slice(1);
    return { initial: first, final };
  }
  // Zero initial: y/w are spelling, not sounds. yi→i, ya→ia, yu→ü, wu→u, wa→ua.
  if (s.startsWith('yu')) return { initial: '', final: 'ü' + s.slice(2) };
  if (s.startsWith('yi')) return { initial: '', final: s.slice(1) };
  if (s.startsWith('y')) return { initial: '', final: 'i' + s.slice(1) };
  if (s.startsWith('wu')) return { initial: '', final: s.slice(1) };
  if (s.startsWith('w')) return { initial: '', final: 'u' + s.slice(1) };
  return { initial: '', final: s };
}

/** Collect toneless syllables from numbered pinyin strings ("wen4 ti2"). */
export function collectSyllables(pinyins: Iterable<string>): Set<string> {
  const out = new Set<string>();
  for (const p of pinyins) {
    for (const tok of p.toLowerCase().split(/\s+/)) {
      const base = tok
        .replace(/[1-5]$/, '')
        .replace(/u:/g, 'ü')
        .replace(/v/g, 'ü');
      if (/^[a-zü]+$/.test(base) && base !== 'r' && base !== 'xx') out.add(base);
    }
  }
  return out;
}

/** Contrasts beginners find hardest, with example syllables (marked pinyin, hanzi). */
export const HARD_SOUNDS = [
  {
    id: 'zh-z-j',
    title: 'zh / z / j',
    contrast: ['zh', 'z', 'j'],
    examples: [
      ['zhū 猪', 'zū 租', 'jū 居'],
      ['zhǐ 纸', 'zǐ 子', 'jǐ 几'],
    ],
  },
  {
    id: 'ch-c-q',
    title: 'ch / c / q',
    contrast: ['ch', 'c', 'q'],
    examples: [
      ['chū 出', 'cū 粗', 'qū 区'],
      ['chī 吃', 'cí 词', 'qī 七'],
    ],
  },
  {
    id: 'sh-s-x',
    title: 'sh / s / x',
    contrast: ['sh', 's', 'x'],
    examples: [
      ['shū 书', 'sū 苏', 'xū 需'],
      ['shí 十', 'sì 四', 'xǐ 洗'],
    ],
  },
  {
    id: 'r',
    title: 'r',
    contrast: ['r', 'l', 'sh'],
    examples: [
      ['rè 热', 'lè 乐', 'shè 社'],
      ['ròu 肉', 'lòu 漏', 'shòu 瘦'],
    ],
  },
  {
    id: 'u-umlaut',
    title: 'u / ü',
    contrast: ['u', 'ü'],
    examples: [
      ['lù 路', 'lǜ 绿'],
      ['nǚ 女', 'nǔ 努'],
    ],
  },
  {
    id: 'n-ng',
    title: '-n / -ng',
    contrast: ['an', 'ang', 'en', 'eng', 'in', 'ing'],
    examples: [
      ['fàn 饭', 'fàng 放'],
      ['mén 门', 'méng 蒙'],
      ['xìn 信', 'xìng 姓'],
    ],
  },
  {
    id: 'e',
    title: 'e',
    contrast: ['e', 'ie', 'ei'],
    examples: [['hē 喝', 'xiè 谢', 'hēi 黑']],
  },
  {
    id: 'buzzing-i',
    title: 'the "i" in zi, ci, si, zhi, chi, shi, ri',
    contrast: ['zi', 'zhi', 'ji'],
    examples: [
      ['zì 字', 'zhǐ 只', 'jǐ 几'],
      ['sì 四', 'shì 是', 'xì 戏'],
    ],
  },
] as const;

const VARIANT_DEF = /^(old |archaic |erhua )?variant of |^see |^used in |^surname /i;

/**
 * For each syllable and tone, a common character that is read only that way,
 * so the browser's Mandarin voice can pronounce the syllable (TTS can't read
 * bare pinyin reliably). Characters with several readings are skipped to
 * avoid the voice choosing the other one.
 */
export function toneExamples(
  singleCharEntries: Iterable<[string, { pinyin: string; defs: string[] }[]]>,
  charRanks: Map<string, number>,
  accept: (ch: string) => boolean = () => true,
  maxRank = 8000,
): Map<string, Partial<Record<1 | 2 | 3 | 4, string>>> {
  const best = new Map<string, { ch: string; rank: number }>();
  for (const [ch, entries] of singleCharEntries) {
    if ([...ch].length !== 1 || !accept(ch)) continue;
    const rank = charRanks.get(ch);
    if (rank === undefined || rank > maxRank) continue;
    const readings = new Set(
      entries
        .filter((e) => !/^[A-Z]/.test(e.pinyin) && !e.defs.every((d) => VARIANT_DEF.test(d)))
        .map((e) => e.pinyin.toLowerCase().replace(/u:/g, 'ü').replace(/v/g, 'ü')),
    );
    // Prefer single-reading characters; a common polyphone may fill a gap with
    // its first (main) reading, at a rank penalty so a single-reading one wins.
    const first = [...readings][0];
    if (readings.size !== 1 && !(rank <= 1500 && first)) continue;
    const reading = first;
    const score = readings.size === 1 ? rank : rank + 100_000;
    const m = /^([a-zü]+)([1-4])$/.exec(reading!);
    if (!m) continue;
    const key = `${m[1]}${m[2]}`;
    const cur = best.get(key);
    if (!cur || score < cur.rank) best.set(key, { ch, rank: score });
  }
  const out = new Map<string, Partial<Record<1 | 2 | 3 | 4, string>>>();
  for (const [key, { ch }] of best) {
    const syl = key.slice(0, -1);
    const tone = Number(key.slice(-1)) as 1 | 2 | 3 | 4;
    out.set(syl, { ...out.get(syl), [tone]: ch });
  }
  return out;
}
