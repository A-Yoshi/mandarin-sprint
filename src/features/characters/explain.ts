/**
 * Explains a character from its parts, using only the course data (Make Me a
 * Hanzi decompositions and etymology). Picture and idea characters keep their
 * origin story; sound-meaning characters get a structured explanation, since
 * their stored hint is just the meaning part's gloss.
 */
import type { Character } from '../../data/schema';
import { syllables } from '../../lib/pinyin';

export type PartRole = 'meaning' | 'sound' | 'part';

export interface CharPart {
  char: string;
  /** Short meaning, or '' if the course has none. */
  gloss: string;
  pinyin: string | null;
  role: PartRole;
}

export type SoundMatch = 'same' | 'tone' | 'similar' | 'drifted';

export interface CharExplanation {
  parts: CharPart[];
  /** One-line memory story, or null. */
  story: string | null;
  /** For sound-meaning characters: how close the sound part still is. */
  sound: SoundMatch | null;
}

/**
 * Learner names for parts whose dictionary gloss is unhelpful as a part
 * (stroke shapes, radical forms, or a Korean grammar term for 乛/丷).
 */
const PART_GLOSSES: Record<string, string> = {
  亻: 'person',
  讠: 'speech',
  刂: 'knife',
  冫: 'ice',
  丨: 'vertical line',
  丿: 'slash',
  丶: 'dot',
  乛: 'hook stroke',
  乚: 'hook stroke',
  亅: 'hook',
  丷: 'two dots',
  '⺀': 'two dots',
  '⺈': 'bent stroke',
  '⺊': 'divination (卜)',
  '⺌': 'small (top of 小)',
  '⺍': 'small (top of 小)',
  '⺮': 'bamboo',
  '⺼': 'meat, flesh',
};

/** "man, person; people" → "man, person"; "(completed action marker)" stays. */
export function shortGloss(gloss: string): string {
  const first = gloss.split(';')[0]!.trim();
  return first.length > 28 ? `${first.slice(0, 26).trimEnd()}…` : first;
}

function soundMatch(charPinyin: string, partPinyin: string): SoundMatch {
  const a = syllables(charPinyin)[0];
  const b = syllables(partPinyin)[0];
  if (!a || !b) return 'drifted';
  if (a.base === b.base) return a.tone === b.tone ? 'same' : 'tone';
  // Same final or same initial: still a useful hint.
  const fin = (s: string) => s.replace(/^(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])/, '');
  const ini = (s: string) => s.slice(0, s.length - fin(s).length);
  return fin(a.base) === fin(b.base) || (ini(a.base) && ini(a.base) === ini(b.base))
    ? 'similar'
    : 'drifted';
}

const SOUND_TEXT: Record<SoundMatch, string> = {
  same: 'sounds exactly the same',
  tone: 'sounds the same apart from the tone',
  similar: 'sounds similar',
  drifted: 'once gave the sound, but it has drifted',
};

/** The short meaning to show for a character or part. */
export function displayGloss(c: Character): string {
  return PART_GLOSSES[c.char] ?? shortGloss(c.gloss.replace(/^\((.*)\)$/, '$1'));
}

export function explainCharacter(
  c: Character,
  charsByChar: ReadonlyMap<string, Character>,
): CharExplanation {
  const info = (ch: string) => {
    const p = charsByChar.get(ch);
    const gloss = PART_GLOSSES[ch] ?? (p ? shortGloss(p.gloss) : '');
    return { gloss, pinyin: p?.pinyin[0] ?? null };
  };
  const pictophonetic =
    c.decompositionType === 'pictophonetic' && !!c.semantic && !!c.phonetic && !!c.pinyin[0];
  const parts: CharPart[] = c.components.map((ch) => ({
    char: ch,
    ...info(ch),
    role: pictophonetic
      ? ch === c.semantic
        ? 'meaning'
        : ch === c.phonetic
          ? 'sound'
          : 'part'
      : 'part',
  }));

  if (pictophonetic) {
    const sem = info(c.semantic!);
    const pho = info(c.phonetic!);
    const sound = pho.pinyin ? soundMatch(c.pinyin[0]!, pho.pinyin) : 'drifted';
    const semText = sem.gloss ? `${c.semantic} (${sem.gloss})` : c.semantic!;
    const phoText = pho.pinyin ? `${c.phonetic} (${pho.pinyin})` : c.phonetic!;
    return {
      parts,
      sound,
      story: `${semText} hints at the meaning; ${phoText} ${SOUND_TEXT[sound]}.`,
    };
  }
  return { parts, sound: null, story: c.hint };
}

/** Characters in the course that contain `part` (examples for a component). */
export function charactersWithPart(part: string, characters: readonly Character[]): Character[] {
  return characters.filter((c) => c.char !== part && c.components.includes(part));
}
