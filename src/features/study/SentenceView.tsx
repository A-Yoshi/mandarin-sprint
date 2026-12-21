import { useState } from 'react';
import type { Sentence } from '../../data/schema';
import { syllables } from '../../lib/pinyin';
import styles from './study.module.css';

import { PUNCT } from './sentenceText';

export interface SentenceViewProps {
  sentence: Sentence;
  /** Simplified forms to underline (the word being taught). */
  highlight?: readonly string[];
  showPinyin?: boolean;
  /**
   * With pinyin hidden: each word is a button that shows its own pinyin
   * (a peek before answering). Called on each peek.
   */
  onPeek?: () => void;
  /** Font size of the hanzi, e.g. "28px". */
  size?: string;
}

const NONE: ReadonlySet<number> = new Set();

/** A sentence word by word, with tone-colored pinyin over each word. */
export function SentenceView({
  sentence,
  highlight = [],
  showPinyin = true,
  onPeek,
  size,
}: SentenceViewProps) {
  const pinyin = sentence.pinyin.split(' | ');
  // Peeked words, for this sentence only.
  const [peeked, setPeeked] = useState<{ id: string; words: ReadonlySet<number> }>({
    id: sentence.id,
    words: NONE,
  });
  const shown = peeked.id === sentence.id ? peeked.words : NONE;
  const peekable = !showPinyin && !!onPeek;

  const pinyinOf = (i: number) => (
    <span className={styles.tokenPinyin}>
      {(showPinyin || shown.has(i)) &&
        syllables(pinyin[i] ?? '').map((s, j) => (
          <span key={j} style={{ color: `var(--tone-${s.tone})` }}>
            {j > 0 ? ' ' : ''}
            {s.marked}
          </span>
        ))}
    </span>
  );

  return (
    <p
      className={styles.sentence}
      lang="zh-Hans"
      style={size ? ({ '--sentence-size': size } as React.CSSProperties) : undefined}
    >
      {!peekable && <span className="visually-hidden">{sentence.hanzi}</span>}
      {groups(sentence.tokens).map((group) => (
        // Punctuation stays on the line of the word before it.
        <span
          key={group[0]}
          aria-hidden={peekable ? undefined : true}
          className={styles.tokenGroup}
        >
          {group.map((i) => {
            const tok = sentence.tokens[i]!;
            const punct = PUNCT.test(tok);
            const cls = `${styles.token} ${highlight.includes(tok) ? styles.highlight : ''}`;
            if (peekable && !punct && !shown.has(i)) {
              return (
                <button
                  key={i}
                  type="button"
                  className={`${cls} ${styles.tokenButton}`}
                  aria-label={`${tok}: show pinyin`}
                  onClick={() => {
                    setPeeked({ id: sentence.id, words: new Set(shown).add(i) });
                    onPeek?.();
                  }}
                >
                  {pinyinOf(i)}
                  <span className={styles.tokenHanzi}>{tok}</span>
                </button>
              );
            }
            return (
              <span key={i} className={cls}>
                {(showPinyin || peekable) && !punct && pinyinOf(i)}
                {(showPinyin || peekable) && punct && <span className={styles.tokenPinyin} />}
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
