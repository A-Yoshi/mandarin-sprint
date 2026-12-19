import { useMemo, useState } from 'react';
import type { PinyinChart, Word } from '../../data/schema';
import {
  LANGUAGES,
  SANDHI_RULES,
  SOUNDS,
  TONE_COMPARE,
  TONE_EXPLANATIONS,
  type LangCode,
} from '../../data/sounds';
import { targetShapes, TONE_PAIRS, patternKey } from '../../lib/tones';
import type { Tone } from '../../lib/pinyin';
import { useSettings } from '../../state/settings';
import { Button } from '../../ui/Button';
import { ContourChart } from '../../ui/ContourChart';
import { Hanzi } from '../../ui/Hanzi';
import { Pinyin } from '../../ui/Pinyin';
import { SpeakButton } from '../../ui/SpeakButton';
import { patternLabel } from '../practice/labels';
import styles from '../practice/practice.module.css';
import { QuizRunner } from '../practice/QuizRunner';
import { SpeakPractice } from '../practice/SpeakPractice';
import type { Contrast, Lesson } from './curriculum';
import {
  itemFor,
  minimalSets,
  pairWords,
  rng,
  shuffle,
  spokenPinyin,
  wordItem,
  type AudioItem,
  type Question,
} from './questions';

interface Ctx {
  chart: PinyinChart;
  words: Word[];
}

function Compare({ compare }: { compare?: Partial<Record<LangCode, string>> }) {
  const known = useSettings((s) => s.knownLanguages);
  const lines = known.filter((l): l is LangCode => l in LANGUAGES && !!compare?.[l as LangCode]);
  if (!lines.length) return null;
  return (
    <ul className={styles.note} style={{ paddingLeft: '1.1em', margin: 0 }}>
      {lines.map((l) => (
        <li key={l}>
          <strong>{LANGUAGES[l]}:</strong> {compare![l]}
        </li>
      ))}
    </ul>
  );
}

function ItemChip({ item }: { item: AudioItem }) {
  return (
    <span className={styles.row} style={{ gap: 'var(--space-1)' }}>
      <Hanzi text={item.hanzi} size="sm" />
      <Pinyin text={item.pinyin} />
      <SpeakButton text={item.hanzi} size="sm" withSlow={false} />
    </span>
  );
}

function ToneIntro({ chart }: Ctx) {
  return (
    <div className={styles.stack}>
      <p className={styles.dim}>
        Every syllable has a tone, and the tone changes the word. Listen to the same syllable in
        each tone. The chart shows each tone’s shape on a 1–5 scale (1 = bottom of your voice, 5 =
        top).
      </p>
      <Compare compare={TONE_COMPARE} />
      <div className={styles.grid2}>
        {([1, 2, 3, 4] as const).map((t) => {
          const item = itemFor(chart, `ma${t}`);
          return (
            <div key={t} className={styles.tile}>
              <p className={styles.tileTitle} style={{ color: `var(--tone-${t})` }}>
                {TONE_EXPLANATIONS[t].name}
              </p>
              <ContourChart targets={targetShapes([{ hanzi: item?.hanzi ?? '', tone: t }])} />
              <p className={styles.note}>{TONE_EXPLANATIONS[t].how}</p>
              {item && <ItemChip item={item} />}
            </div>
          );
        })}
      </div>
      <p className={styles.note}>
        <strong>{TONE_EXPLANATIONS[5].name}:</strong> {TONE_EXPLANATIONS[5].how}
      </p>
    </div>
  );
}

function SoundsLesson({ ids, chart }: Ctx & { ids: readonly string[] }) {
  return (
    <div
      className={styles.grid2}
      style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))' }}
    >
      {ids.map((id) => {
        const s = SOUNDS[id]!;
        return (
          <div key={id} className={styles.tile}>
            <p className={styles.tileTitle}>
              <span style={{ fontSize: 'var(--text-xl)' }}>{s.label}</span>{' '}
              {s.ipa && <span className={styles.note}>[{s.ipa}]</span>}
            </p>
            <p style={{ margin: 0 }}>{s.en}</p>
            <Compare compare={s.compare} />
            <div className={styles.row}>
              {s.examples.map((ex) => {
                const it = itemFor(chart, ex);
                return it ? <ItemChip key={ex} item={it} /> : null;
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function TonePairsLesson({ first, words }: Ctx & { first: readonly Tone[] }) {
  const pairs = useMemo(() => pairWords(words), [words]);
  return (
    <div className={styles.stack}>
      <p className={styles.dim}>
        Tones change shape next to each other, so practise them in pairs. Listen to each pattern’s
        example words, and watch the shape.
      </p>
      <div
        className={styles.grid2}
        style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))' }}
      >
        {TONE_PAIRS.filter(([a, b]) => first.includes(a) || (first.includes(5) && b === 5)).map(
          (p) => {
            const key = patternKey(p);
            const examples = (pairs.get(key) ?? []).slice(0, 2);
            const ex = examples[0];
            return (
              <div key={key} className={styles.tile}>
                <p className={styles.tileTitle}>{patternLabel(key)}</p>
                {ex && (
                  <ContourChart
                    targets={targetShapes(
                      [...ex.simplified].map((hanzi, i) => ({
                        hanzi,
                        tone: (ex.tones[i] ?? 5) as Tone,
                      })),
                    )}
                  />
                )}
                {examples.map((w) => (
                  <div key={w.id} className={styles.row} style={{ gap: 'var(--space-1)' }}>
                    <Hanzi text={w.simplified} size="sm" />
                    <Pinyin text={w.pinyin} />
                    <SpeakButton text={w.simplified} size="sm" withSlow={false} />
                    <span className={styles.note}>{w.glosses[0]}</span>
                  </div>
                ))}
                {!examples.length && (
                  <p className={styles.note}>No common word with this pattern.</p>
                )}
              </div>
            );
          },
        )}
      </div>
    </div>
  );
}

function SandhiLesson({ rule, words }: Ctx & { rule: keyof typeof SANDHI_RULES }) {
  const examples = useMemo(() => {
    const two = words.filter((w) => [...w.simplified].length === 2 && w.tones.length === 2);
    if (rule === '3-3') return two.filter((w) => w.tones[0] === 3 && w.tones[1] === 3).slice(0, 6);
    const ch = rule === 'bu' ? '不' : '一';
    const withCh = two.filter((w) => w.simplified.startsWith(ch));
    // Show both sides of the rule: before a 4th tone and before others.
    return [
      ...withCh.filter((w) => w.tones[1] === 4).slice(0, 3),
      ...withCh.filter((w) => w.tones[1] !== 4).slice(0, 3),
    ];
  }, [rule, words]);
  const r = SANDHI_RULES[rule];
  return (
    <div className={styles.stack}>
      <p style={{ margin: 0 }}>{r.rule}</p>
      <div className={styles.grid2}>
        {examples.map((w) => {
          const item = wordItem(w);
          return (
            <div key={w.id} className={styles.tile}>
              <Hanzi text={w.simplified} size="md" />
              <p className={styles.note}>
                Written <Pinyin text={w.pinyin} />
              </p>
              <p style={{ margin: 0 }}>
                Said <Pinyin text={spokenPinyin(item)} />
              </p>
              <span className={styles.note}>{w.glosses[0]}</span>
              <SpeakButton text={w.simplified} size="sm" />
            </div>
          );
        })}
      </div>
    </div>
  );
}

function MinimalPairsLesson({ contrast, chart }: Ctx & { contrast: Contrast }) {
  const [seed, setSeed] = useState(1);
  const questions = useMemo<Question[]>(() => {
    const rand = rng(seed * 97 + contrast.title.length);
    return shuffle(minimalSets(chart, contrast), rand)
      .slice(0, 6)
      .map((set) => {
        const target = set.members[Math.floor(rand() * set.members.length)]!;
        return {
          kind: 'contrast' as const,
          item: target.item,
          answer: target.item.pinyin,
          options: shuffle(
            set.members.map((m) => m.item.pinyin),
            rand,
          ),
          title: contrast.title,
        };
      });
  }, [chart, contrast, seed]);
  const explained = contrast.options.filter((o) => SOUNDS[o]);
  return (
    <div className={styles.stack}>
      {explained.length > 0 && (
        <ul className={styles.note} style={{ margin: 0, paddingLeft: '1.1em' }}>
          {explained.map((o) => (
            <li key={o}>
              <strong>{o}</strong> [{SOUNDS[o]!.ipa}]: {SOUNDS[o]!.en}
            </li>
          ))}
        </ul>
      )}
      <QuizRunner
        key={seed}
        questions={questions}
        onFinish={() => {}}
        renderSummary={(r) => (
          <div className={styles.center}>
            <p style={{ margin: 0 }}>
              {r.correct} / {r.total} right.
            </p>
            <Button variant="secondary" onClick={() => setSeed(seed + 1)}>
              Practise again
            </Button>
          </div>
        )}
      />
    </div>
  );
}

function SpeakLesson({ syllables, chart }: Ctx & { syllables: readonly string[] }) {
  const items = syllables.map((s) => itemFor(chart, s)).filter((x): x is AudioItem => x !== null);
  const [i, setI] = useState(0);
  const item = items[i % items.length];
  if (!item) return null;
  return (
    <div className={styles.stack}>
      <p className={styles.counter} style={{ textAlign: 'center' }}>
        {(i % items.length) + 1} / {items.length}
      </p>
      <SpeakPractice
        key={`${item.hanzi}-${i}`}
        item={item}
        onGrade={() => setI(i + 1)}
        gradeLabels={['Next', 'Skip']}
      />
    </div>
  );
}

export function LessonView({ lesson, ctx }: { lesson: Lesson; ctx: Ctx }) {
  switch (lesson.kind) {
    case 'tones-intro':
      return <ToneIntro {...ctx} />;
    case 'sounds':
      return <SoundsLesson {...ctx} ids={lesson.ids} />;
    case 'tone-pairs':
      return <TonePairsLesson {...ctx} first={lesson.first} />;
    case 'sandhi':
      return <SandhiLesson {...ctx} rule={lesson.rule} />;
    case 'minimal-pairs':
      return <MinimalPairsLesson {...ctx} contrast={lesson.contrast} />;
    case 'speak':
      return <SpeakLesson {...ctx} syllables={lesson.syllables} />;
  }
}
