import type { Sentence } from '../../data/schema';
import { syllables } from '../../lib/pinyin';
import styles from './study.module.css';

import { PUNCT } from './sentenceText';

export interface SentenceViewProps {
  sentence: Sentence;
  /** Simplified forms to underline (the word being taught). */
  highlight?: readonly string[];
  showPinyin?: boolean;
  /** Font size of the hanzi, e.g. "28px". */
  size?: string;
}

/** A sentence word by word, with tone-colored pinyin over each word. */
export function SentenceView({
  sentence,
  highlight = [],
  showPinyin = true,
  size,
}: SentenceViewProps) {
  const pinyin = sentence.pinyin.split(' | ');
  return (
    <p
      className={styles.sentence}
      lang="zh-Hans"
      style={size ? ({ '--sentence-size': size } as React.CSSProperties) : undefined}
    >
      <span className="visually-hidden">{sentence.hanzi}</span>
      {groups(sentence.tokens).map((group) => (
        // Punctuation stays on the line of the word before it.
        <span key={group[0]} aria-hidden="true" className={styles.tokenGroup}>
          {group.map((i) => {
            const tok = sentence.tokens[i]!;
            const py = pinyin[i] ?? '';
            const punct = PUNCT.test(tok);
            return (
              <span
                key={i}
                className={`${styles.token} ${highlight.includes(tok) ? styles.highlight : ''}`}
              >
                {showPinyin && (
                  <span className={styles.tokenPinyin}>
                    {!punct &&
                      syllables(py).map((s, j) => (
                        <span key={j} style={{ color: `var(--tone-${s.tone})` }}>
                          {j > 0 ? ' ' : ''}
                          {s.marked}
                        </span>
                      ))}
                  </span>
                )}
                <span className={styles.tokenHanzi}>{tok}</span>
              </span>
            );
          })}
        </span>
      ))}
    </p>
  );
}

/** Token indexes, with each punctuation mark joined to the word before it. */
function groups(tokens: readonly string[]): number[][] {
  const out: number[][] = [];
  tokens.forEach((tok, i) => {
    const last = out[out.length - 1];
    if (last && PUNCT.test(tok)) last.push(i);
    else out.push([i]);
  });
  return out;
}

/** Marker for generated Chinese that a native speaker hasn't checked yet. */
export function UnreviewedBadge({ sentence }: { sentence: Sentence }) {
  if (sentence.source !== 'generated' || sentence.reviewed) return null;
  return (
    <span
      className={styles.badge}
      title="Written by the app, not yet checked by a native speaker. It may sound unnatural."
    >
      Unreviewed
    </span>
  );
}

/** CC BY attribution for Tatoeba sentences. */
export function SentenceCredit({ sentence }: { sentence: Sentence }) {
  const t = sentence.tatoeba;
  if (!t) return null;
  return (
    <p className={styles.credit}>
      Sentence{' '}
      <a href={`https://tatoeba.org/sentences/show/${t.id}`} target="_blank" rel="noreferrer">
        #{t.id}
      </a>{' '}
      by {t.author}, translation by {t.englishAuthor} · Tatoeba, CC BY 2.0 FR
    </p>
  );
}
