import { Link } from 'react-router-dom';
import type { Character } from '../../data/schema';
import { explainCharacter, type PartRole } from './explain';
import styles from './characters.module.css';

const ROLE_TEXT: Record<PartRole, string | null> = {
  meaning: 'meaning',
  sound: 'sound',
  part: null,
};

/** Parts first, then the whole character they build, with its memory story. */
export function CharacterAssembly({
  char,
  charsByChar,
}: {
  char: Character;
  charsByChar: ReadonlyMap<string, Character>;
}) {
  const e = explainCharacter(char, charsByChar);
  return (
    <div className={styles.assembly}>
      {e.parts.length > 0 && (
        <>
          <ul
            className={styles.parts}
            aria-label="Parts"
            style={{ listStyle: 'none', padding: 0, margin: 0 }}
          >
            {e.parts.map((p) => (
              <li key={p.char} className={styles.part}>
                <span className={styles.partGlyph} lang="zh-Hans">
                  {p.char}
                </span>
                <span className={styles.partGloss}>{p.gloss || '—'}</span>
                {ROLE_TEXT[p.role] && <span className={styles.role}>{ROLE_TEXT[p.role]}</span>}
              </li>
            ))}
          </ul>
          <span className={styles.equals} aria-hidden="true">
            ↓
          </span>
        </>
      )}
      <span className={styles.whole} lang="zh-Hans">
        {char.char}
      </span>
      {e.story && <p className={styles.story}>{e.story}</p>}
    </div>
  );
}

/** One line per character of a word: meaning, parts and story (a memory hook). */
export function CharacterHooks({
  chars,
  charsByChar,
  linkable = false,
}: {
  chars: readonly Character[];
  charsByChar: ReadonlyMap<string, Character>;
  /** Link each character to its page. */
  linkable?: boolean;
}) {
  if (!chars.length) return null;
  return (
    <ul className={styles.hooks} aria-label="Characters">
      {chars.map((c) => {
        const e = explainCharacter(c, charsByChar);
        const glyph = linkable ? (
          <Link
            to={`/practice/characters/${encodeURIComponent(c.char)}`}
            className={styles.hookGlyph}
            lang="zh-Hans"
            aria-label={`${c.char}: open character page`}
          >
            {c.char}
          </Link>
        ) : (
          <span className={styles.hookGlyph} lang="zh-Hans">
            {c.char}
          </span>
        );
        return (
          <li key={c.char}>
            {glyph}
            <span>
              <strong>{c.gloss ? c.gloss.split(';')[0] : '—'}</strong>
              {e.parts.length > 0 && (
                <span className={styles.hookParts}>
                  {e.parts.map((p, i) => (
                    <span key={p.char}>
                      {i > 0 && ' + '}
                      <span lang="zh-Hans">{p.char}</span>
                      {p.gloss && ` ${p.gloss}`}
                      {p.role !== 'part' && ` (${p.role})`}
                    </span>
                  ))}
                </span>
              )}
              {e.story && <span className={styles.hookStory}>{e.story}</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
