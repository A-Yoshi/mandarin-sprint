import type { CSSProperties } from 'react';

export interface HanziProps {
  text: string;
  size?: 'sm' | 'md' | 'lg';
  /** Color each character by tone (pass tones in order). */
  tones?: readonly number[];
  className?: string;
}

/** Simplified Chinese text with the right language tag and font. */
export function Hanzi({ text, size = 'md', tones, className }: HanziProps) {
  const style: CSSProperties = {
    fontFamily: 'var(--font-han)',
    fontSize: `var(--hanzi-${size})`,
    lineHeight: 1.15,
    fontWeight: 500,
  };
  return (
    <span lang="zh-Hans" className={className} style={style}>
      {tones
        ? [...text].map((ch, i) => (
            <span
              key={i}
              style={tones[i] && tones[i] !== 5 ? { color: `var(--tone-${tones[i]})` } : undefined}
            >
              {ch}
            </span>
          ))
        : text}
    </span>
  );
}
