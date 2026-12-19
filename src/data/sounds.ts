/**
 * How to say each Mandarin sound, with IPA and comparisons to other
 * languages. Comparisons are approximations to get you close; the audio is
 * the reference. English is always shown; other languages appear when picked
 * in Settings → Languages I speak.
 */
export const LANGUAGES = {
  es: 'Spanish',
  fr: 'French',
  de: 'German',
  it: 'Italian',
  pt: 'Portuguese',
  ru: 'Russian',
  pl: 'Polish',
  hi: 'Hindi',
  gu: 'Gujarati',
  pa: 'Punjabi',
  ja: 'Japanese',
  ko: 'Korean',
  vi: 'Vietnamese',
} as const;

export type LangCode = keyof typeof LANGUAGES;

export interface SoundInfo {
  id: string;
  /** How it's written in pinyin. */
  label: string;
  ipa: string;
  /** English approximation and how to make it. */
  en: string;
  compare?: Partial<Record<LangCode, string>>;
  /** Example syllables (numbered pinyin), played with real characters. */
  examples: string[];
}

const UNASPIRATED = {
  es: 'Spanish p/t/k are already unaspirated: use them for b/d/g.',
  fr: 'French p/t/k are unaspirated: use them for b/d/g.',
  it: 'Italian p/t/c are unaspirated: use them for b/d/g.',
  pt: 'Portuguese p/t/k are unaspirated: use them for b/d/g.',
  ru: 'Russian п/т/к are unaspirated: use them for b/d/g (not б/д/г).',
  pl: 'Polish p/t/k are unaspirated: use them for b/d/g.',
  ja: 'Japanese p/t/k are lightly aspirated; aim softer for b/d/g.',
  hi: 'Exactly the Hindi difference between pal and phal (पल, फल), tak and thaali, kal and khaana: b/d/g are the plain pa/ta/ka, p/t/k the breathy pha/tha/kha.',
  gu: 'Exactly the Gujarati difference between kaal and khaavu (કાલ, ખાવું), tame and thaali: b/d/g are the plain pa/ta/ka, p/t/k the breathy pha/tha/kha (say pha with a real puff, not as f).',
  pa: 'This is exactly Punjabi ਪ/ਤ/ਕ vs ਫ/ਥ/ਖ: unaspirated vs aspirated.',
  ko: 'Like Korean ㅂ/ㄷ/ㄱ (lax) vs ㅍ/ㅌ/ㅋ (aspirated).',
} satisfies Partial<Record<LangCode, string>>;

export const SOUNDS: Record<string, SoundInfo> = {
  // ---- initials
  b: {
    id: 'b',
    label: 'b',
    ipa: 'p',
    en: 'A p with no puff of air, like the p in “spin”. Not voiced like English b.',
    compare: UNASPIRATED,
    examples: ['ba1', 'bu4', 'bo2'],
  },
  p: {
    id: 'p',
    label: 'p',
    ipa: 'pʰ',
    en: 'A p with a strong puff, like “pin”. Hold a hand in front of your mouth: you should feel air on p, not on b.',
    compare: UNASPIRATED,
    examples: ['pa4', 'pu3', 'po1'],
  },
  m: { id: 'm', label: 'm', ipa: 'm', en: 'As in English.', examples: ['ma1', 'mi3'] },
  f: { id: 'f', label: 'f', ipa: 'f', en: 'As in English.', examples: ['fa1', 'fu2'] },
  d: {
    id: 'd',
    label: 'd',
    ipa: 't',
    en: 'A t with no puff, like the t in “stop”.',
    compare: {
      ...UNASPIRATED,
      hi: 'Like the t in “tum” or “tak”, but with the tongue a little further back on the ridge behind the teeth: between the soft t of “tum” and the hard ṭ of “ṭopi”.',
      gu: 'Like the t in “tame”, but with the tongue a little further back on the ridge behind the teeth: between the soft t of “tame” and the hard ṭ of “ṭopi”.',
    },
    examples: ['da4', 'di4', 'du1'],
  },
  t: {
    id: 't',
    label: 't',
    ipa: 'tʰ',
    en: 'A t with a strong puff, like “top”.',
    compare: {
      ...UNASPIRATED,
      hi: 'Like the th in “thaali” (थाली), with the tongue on the ridge behind the teeth.',
      gu: 'Like the th in “thaali” (થાળી), with the tongue on the ridge behind the teeth.',
    },
    examples: ['ta1', 'ti2', 'tu3'],
  },
  n: { id: 'n', label: 'n', ipa: 'n', en: 'As in English.', examples: ['na4', 'ni3'] },
  l: {
    id: 'l',
    label: 'l',
    ipa: 'l',
    en: 'A clear l, as at the start of “leaf”.',
    examples: ['la1', 'lu4'],
  },
  g: {
    id: 'g',
    label: 'g',
    ipa: 'k',
    en: 'A k with no puff, like the k in “skin”.',
    compare: UNASPIRATED,
    examples: ['ge1', 'gu3', 'gai3'],
  },
  k: {
    id: 'k',
    label: 'k',
    ipa: 'kʰ',
    en: 'A k with a strong puff, like “kite”.',
    compare: UNASPIRATED,
    examples: ['ke4', 'ku1', 'ka3'],
  },
  h: {
    id: 'h',
    label: 'h',
    ipa: 'x',
    en: 'Rougher than English h: air rubbing at the back of the mouth, like Scottish “loch” but softer.',
    compare: {
      es: 'Like Spanish j in “jamón”, a little softer.',
      de: 'Like German ch in “ach”, a little softer.',
      ru: 'Like Russian х.',
      pl: 'Like Polish ch / h.',
      hi: 'Like the Urdu-style kh in “khabar” or “khud” (ख़), but softer.',
      pa: 'Like ਖ਼, softer.',
    },
    examples: ['he1', 'hu2', 'hao3'],
  },
  j: {
    id: 'j',
    label: 'j',
    ipa: 'tɕ',
    en: 'Tongue tip down behind the lower teeth, middle of the tongue up: like “j” in “jeep” but voiceless and flatter. No puff.',
    compare: {
      ru: 'Very close to Russian ч (without a puff).',
      pl: 'Like Polish ć / ci.',
      ja: 'Like the consonant of ち, without a puff.',
      ko: 'Like Korean ㅈ in 지.',
      it: 'Like ci in “ciao”, with the tongue flatter.',
    },
    examples: ['ji1', 'jia1', 'jiu3'],
  },
  q: {
    id: 'q',
    label: 'q',
    ipa: 'tɕʰ',
    en: 'Same mouth as j, with a strong puff: like “ch” in “cheap” with the tongue tip down.',
    compare: {
      ru: 'Russian ч with a puff of air.',
      pl: 'Polish ć / ci with a puff.',
      ja: 'ち with a strong puff.',
      ko: 'Like Korean ㅊ in 치.',
    },
    examples: ['qi1', 'qu4', 'qian2'],
  },
  x: {
    id: 'x',
    label: 'x',
    ipa: 'ɕ',
    en: 'Between “s” and “sh”: say “see” with the tongue tip behind the lower teeth.',
    compare: {
      ru: 'Like Russian щ (soft).',
      pl: 'Like Polish ś / si.',
      ja: 'Like し (shi).',
      ko: 'Like Korean 시.',
      de: 'Between the ch in “ich” and s.',
    },
    examples: ['xi3', 'xie4', 'xiao3'],
  },
  zh: {
    id: 'zh',
    label: 'zh',
    ipa: 'ʈʂ',
    en: 'Tongue tip curled up and back behind the gum ridge: like “j” in “jug” but voiceless and further back. No puff.',
    compare: {
      hi: 'Put your tongue where it goes for the hard ṭ in “ṭopi” or “ṭamaṭar” (ट), then release it into a “sh”.',
      gu: 'Put your tongue where it goes for the hard ṭ in “ṭopi” (ટોપી), then release it into a “sh”.',
      pa: 'Tongue where it is for ਟ, released with a “sh”.',
      pl: 'Like Polish cz (hard, not ć).',
      ru: 'Like Russian ч said with the tongue curled back (тш).',
    },
    examples: ['zhi1', 'zhe4', 'zhong1'],
  },
  ch: {
    id: 'ch',
    label: 'ch',
    ipa: 'ʈʂʰ',
    en: 'Same mouth as zh, with a strong puff: like “ch” in “church” with the tongue curled back.',
    compare: {
      hi: 'Tongue where it goes for the ṭh in “ṭhanda” (ठंडा), released into a “sh” with a puff.',
      gu: 'Tongue where it goes for the ṭh in “ṭhandu” (ઠંડું), released into a “sh” with a puff.',
      pl: 'Polish cz with a puff.',
    },
    examples: ['chi1', 'che1', 'chu1'],
  },
  sh: {
    id: 'sh',
    label: 'sh',
    ipa: 'ʂ',
    en: 'Like “sh” in “shirt”, with the tongue tip curled back.',
    compare: {
      ru: 'Very close to Russian ш.',
      pl: 'Very close to Polish sz.',
      hi: 'A “sh” as in “shaam”, with the tongue tip curled back to where it goes for the ṭ in “ṭopi”.',
      gu: 'A “sh” as in “shaak”, with the tongue tip curled back to where it goes for the ṭ in “ṭopi”.',
    },
    examples: ['shi4', 'shu1', 'shang4'],
  },
  r: {
    id: 'r',
    label: 'r',
    ipa: 'ʐ ~ ɻ',
    en: 'Like the “s” in “pleasure” with the tongue curled back, or an American r with a little buzz. Not a rolled or French r.',
    compare: {
      ru: 'Like Russian ж with the tongue curled back.',
      pl: 'Like Polish ż / rz.',
      fr: 'Like the j in “jour” with the tongue curled back (not French r).',
    },
    examples: ['re4', 'ri4', 'rou4'],
  },
  z: {
    id: 'z',
    label: 'z',
    ipa: 'ts',
    en: 'Like “ds” in “kids”, but voiceless. No puff. Never like English z.',
    compare: {
      de: 'Like German z in “Zeit”, without the puff.',
      it: 'Like Italian z in “pizza”.',
      ru: 'Like Russian ц.',
      pl: 'Like Polish c.',
      ja: 'Like the consonant of つ.',
    },
    examples: ['zi4', 'zai4', 'zuo4'],
  },
  c: {
    id: 'c',
    label: 'c',
    ipa: 'tsʰ',
    en: 'Like “ts” in “cats” followed by a puff of air.',
    compare: {
      de: 'German z in “Zeit” with a strong puff.',
      ru: 'Russian ц with a puff.',
      pl: 'Polish c with a puff.',
    },
    examples: ['ci2', 'cai4', 'cuo4'],
  },
  s: {
    id: 's',
    label: 's',
    ipa: 's',
    en: 'As in English “see”.',
    examples: ['si4', 'san1', 'suo3'],
  },

  // ---- vowels and finals
  a: {
    id: 'a',
    label: 'a',
    ipa: 'a',
    en: 'Open “ah”, as in “father”.',
    compare: {
      es: 'Spanish a.',
      it: 'Italian a.',
      hi: 'The aa in “aam”.',
      gu: 'The aa in “paani”.',
    },
    examples: ['ma1', 'ta1'],
  },
  o: {
    id: 'o',
    label: 'o',
    ipa: 'uo',
    en: 'After b, p, m, f it sounds like “wo”: bo ≈ “bwo”.',
    examples: ['bo1', 'po2', 'wo3'],
  },
  e: {
    id: 'e',
    label: 'e',
    ipa: 'ɤ',
    en: 'Say “oo”, then spread your lips without moving your tongue: a “uh” from the back of the throat. Not like English e.',
    compare: {
      ko: 'Close to Korean ㅓ (어), with the tongue a little higher.',
      vi: 'Like Vietnamese ơ.',
      ru: 'Between Russian ы and э, from the back of the mouth.',
    },
    examples: ['e4', 'he1', 'ke4'],
  },
  i: {
    id: 'i',
    label: 'i',
    ipa: 'i',
    en: 'Like “ee” in “see”. (After z, c, s, zh, ch, sh, r it’s a different sound: see the buzzing i.)',
    compare: { es: 'Spanish i.', hi: 'The ee in “paani” or “teen”.', gu: 'The ee in “paani”.' },
    examples: ['yi1', 'mi3', 'ni3'],
  },
  u: {
    id: 'u',
    label: 'u',
    ipa: 'u',
    en: 'Like “oo” in “food”, lips well rounded.',
    compare: { es: 'Spanish u.', hi: 'The oo in “phool” or “doodh”.', gu: 'The oo in “doodh”.' },
    examples: ['wu3', 'bu4', 'lu4'],
  },
  ü: {
    id: 'ü',
    label: 'ü',
    ipa: 'y',
    en: 'Say “ee” and round your lips as for “oo”, keeping the tongue still. After j, q, x and y it’s written u (ju, qu, xu, yu) but is still ü.',
    compare: {
      fr: 'French u in “tu”.',
      de: 'German ü in “über”.',
      ko: 'Like Korean 위 held without gliding.',
    },
    examples: ['lü4', 'nü3', 'yu2', 'qu4'],
  },
  'buzzing-i': {
    id: 'buzzing-i',
    label: 'zi ci si / zhi chi shi ri',
    ipa: 'ɹ̩ / ɻ̩',
    en: 'Here i is not “ee”. Hold the consonant’s tongue position and just add voice: si ≈ “sss” turning into a buzz; shi ≈ “shr” with no vowel.',
    examples: ['si4', 'zi4', 'shi4', 'chi1', 'ri4'],
  },
  er: {
    id: 'er',
    label: 'er',
    ipa: 'ɚ',
    en: 'Like American “are” or “err”, with the tongue curled.',
    examples: ['er4', 'er2'],
  },
  ai: { id: 'ai', label: 'ai', ipa: 'ai', en: 'Like “eye”.', examples: ['ai4', 'lai2', 'mai3'] },
  ei: {
    id: 'ei',
    label: 'ei',
    ipa: 'ei',
    en: 'Like “ay” in “say”.',
    examples: ['mei3', 'gei3', 'bei4'],
  },
  ao: {
    id: 'ao',
    label: 'ao',
    ipa: 'au',
    en: 'Like “ow” in “cow”.',
    examples: ['hao3', 'dao4', 'mao1'],
  },
  ou: { id: 'ou', label: 'ou', ipa: 'ou', en: 'Like “oh”.', examples: ['dou1', 'zou3', 'gou3'] },
  'n-ng': {
    id: 'n-ng',
    label: '-n / -ng',
    ipa: 'n / ŋ',
    en: 'Like “sin” vs “sing”. In an vs ang the vowel also moves: an is front (“ahn”), ang is back like “father” + ng. en is “un”, eng is “ung” as in “sung”.',
    compare: {
      es: 'Spanish has both: -n as in “pan”, -ng as in “tengo” (the n before g).',
      de: 'German “dann” vs “lang”.',
      hi: '-n like the end of “jaan”, -ng like the end of “rang” (colour).',
      gu: '-n like the end of “kaan”, -ng like the end of “rang” (colour).',
    },
    examples: ['ban1', 'bang1', 'fen1', 'feng1', 'xin1', 'xing1'],
  },
  ie: {
    id: 'ie',
    label: 'ie / ian',
    ipa: 'iɛ / iɛn',
    en: 'ie ≈ “ye” in “yes”. ian is written with a but sounds like “yen”.',
    examples: ['xie4', 'tian1', 'nian2'],
  },
  spelling: {
    id: 'spelling',
    label: 'iu, ui, un, y and w',
    ipa: '',
    en: 'Spelling shortcuts: iu = iou (liù ≈ “lyoh”), ui = uei (guì ≈ “gway”), un = uen (lùn ≈ “lwun”). At the start of a syllable i is written y (ya, ye) and u is written w (wa, wo).',
    examples: ['liu4', 'gui4', 'lun4', 'ya1', 'wo3'],
  },
};

export const TONE_EXPLANATIONS: Record<1 | 2 | 3 | 4 | 5, { name: string; how: string }> = {
  1: {
    name: 'First tone (ā)',
    how: 'High and level, like holding a sung note. Higher than you think.',
  },
  2: { name: 'Second tone (á)', how: 'Rising from the middle, like a surprised “What?”' },
  3: {
    name: 'Third tone (ǎ)',
    how: 'Low. Alone it dips and comes back up; before another syllable it just stays low (often creaky). Think of a reluctant “hmm…”.',
  },
  4: { name: 'Fourth tone (à)', how: 'Falls sharply from high to low, like a firm “No!”' },
  5: {
    name: 'Neutral tone (a)',
    how: 'Short and light, no tone of its own. Its height depends on the syllable before.',
  },
};

export const TONE_COMPARE: Partial<Record<LangCode, string>> = {
  vi: 'You already use tones: ngang ≈ first tone, sắc ≈ second, hỏi ≈ a full third tone, and huyền (low falling) is close to a third tone before another syllable. Mandarin’s fourth tone starts higher and falls further than any Vietnamese tone.',
  pa: 'Punjabi tones help: you already hear pitch as part of a word. Mandarin’s are more distinct and every syllable has one.',
  ja: 'Japanese pitch accent helps: you already hear high vs low. Mandarin adds contours (rising, dipping, falling) on every syllable.',
};

export const SANDHI_RULES = {
  '3-3': {
    title: 'Third tone + third tone',
    rule: 'When two third tones meet, the first is said as a second tone. It’s still written as ǎ: 你好 nǐ hǎo is said ní hǎo.',
  },
  bu: {
    title: '不 bù',
    rule: '不 is fourth tone, but becomes second tone before another fourth tone: 不是 bù shì is said bú shì. Before tones 1–3 it stays bù.',
  },
  yi: {
    title: '一 yī',
    rule: '一 is first tone when counting or at the end. Before a fourth tone it becomes second (一个 yí gè); before tones 1–3 it becomes fourth (一起 yì qǐ, 一天 yì tiān).',
  },
} as const;
