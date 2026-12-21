import type { AuthoredLine } from '../../data/schema';
import { syllables } from '../../lib/pinyin';
import { PUNCT } from '../study/sentenceText';
import studyStyles from '../study/study.module.css';
import { SLOT, groupTokens } from './content';
import styles from './missions.module.css';

type LineLike = Pick<AuthoredLine, 'hanzi' | 'tokens' | 'pinyin'>;

export interface LineViewProps {
  line: LineLike;
  /** Pinyin over every word, or only over the token indices given. */
  pinyin: 'all' | 'none' | ReadonlySet<number>;
  /** Makes words tappable. */
  onTap?: (index: number) => void;
  selected?: number | null;
  size?: string;
  align?: 'center' | 'start';
  /** False shows only the pinyin (a hint before the characters). */
  hanzi?: boolean;
}

/** A course-written line word by word; the name slot shows as a blank. */
export function LineView({
  line,
  pinyin,
  onTap,
  selected = null,
  size,
  align = 'center',
  hanzi = true,
}: LineViewProps) {
  const py = line.pinyin.split(' | ');
  const showFor = (i: number) =>
    pinyin === 'all' ? true : pinyin === 'none' ? false : pinyin.has(i);
  return (
    <p
      className={studyStyles.sentence}
      lang="zh-Hans"
      style={{
        justifyContent: align === 'start' ? 'flex-start' : 'center',
        ...(size ? { '--sentence-size': size } : {}),
      }}
    >
      {!onTap && hanzi && (
        <span className="visually-hidden">{line.hanzi.replaceAll(SLOT, '…')}</span>
      )}
      {groupTokens(line.tokens).map((group) => {
        const items = group.map((i) => renderToken(i));
        return items.length === 1 ? (
          items[0]
        ) : (
          <span key={group[0]} className={styles.group}>
            {items}
          </span>
        );
      })}
    </p>
  );

  function renderToken(i: number) {
    const tok = line.tokens[i]!;
    const punct = PUNCT.test(tok);
    const slot = tok === SLOT;
    const inner = (
      <>
        {pinyin !== 'none' && (
          <span
            className={studyStyles.tokenPinyin}
            aria-hidden={onTap || !hanzi ? undefined : true}
          >
            {showFor(i) &&
              !punct &&
              !slot &&
              syllables(py[i] ?? '').map((s, j) => (
                <span key={j} style={{ color: `var(--tone-${s.tone})` }}>
                  {j > 0 ? ' ' : ''}
                  {s.marked}
                </span>
              ))}
          </span>
        )}
        {(hanzi || slot) && (
          <span className={`${studyStyles.tokenHanzi} ${slot ? styles.slot : ''}`}>
            {slot ? '＿＿' : tok}
          </span>
        )}
      </>
    );
    if (onTap && !punct && !slot)
      return (
        <button
          key={i}
          type="button"
          className={`${studyStyles.token} ${styles.tokenButton} ${selected === i ? styles.tokenSelected : ''}`}
          aria-pressed={selected === i}
          onClick={() => onTap(i)}
        >
          {inner}
        </button>
      );
    return (
      <span key={i} aria-hidden={onTap ? undefined : true} className={studyStyles.token}>
        {inner}
      </span>
    );
  }
}

/** Marker for course-written Chinese a native speaker hasn't checked yet. */
export function UnreviewedMark({ line }: { line: Pick<AuthoredLine, 'source' | 'reviewed'> }) {
  if (line.source !== 'generated' || line.reviewed) return null;
  return (
    <span
      className={studyStyles.badge}
      title="Written for this course, not yet checked by a native speaker. It may sound unnatural."
    >
      Unreviewed
    </span>
  );
}

/** CC BY credit for a line that matches a Tatoeba sentence. */
export function LineCredit({ line }: { line: Pick<AuthoredLine, 'tatoeba'> }) {
  const t = line.tatoeba;
  if (!t) return null;
  return (
    <span className={studyStyles.credit}>
      Same as Tatoeba{' '}
      <a href={`https://tatoeba.org/sentences/show/${t.id}`} target="_blank" rel="noreferrer">
        #{t.id}
      </a>{' '}
      by {t.author} (CC BY 2.0 FR)
    </span>
  );
}
