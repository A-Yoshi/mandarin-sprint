import { useEffect, useRef, useState } from 'react';
import { tts } from '../../audio/tts';
import type { Sentence, Word } from '../../data/schema';
import type { StudyDeck } from '../../srs/deck';
import type { CardRecord } from '../../srs/engine';
import { useSettings } from '../../state/settings';
import { Hanzi } from '../../ui/Hanzi';
import { Pinyin } from '../../ui/Pinyin';
import { SpeakButton } from '../../ui/SpeakButton';
import { CharacterAssembly, CharacterHooks } from '../characters/CharacterBreakdown';
import { StrokeWriter, type StrokeWriterHandle } from '../characters/StrokeWriter';
import { Glosses } from './Glosses';
import { PeekPinyin } from './PeekPinyin';
import { canPeek, pinyinShown } from './pinyinMode';
import { SentenceCredit, SentenceView, UnreviewedBadge } from './SentenceView';
import styles from './study.module.css';
import { audioFirst, CARD_PROMPTS, cardAudio, posName } from './cardText';

export interface CardViewProps {
  card: CardRecord;
  deck: StudyDeck;
  revealed: boolean;
  /** Called when the learner peeks at the pinyin before revealing. */
  onPeek?: () => void;
}

/** One SRS card: the front, and the answer once revealed. Plays audio on its own where it helps. */
export function CardView({ card, deck, revealed, onPeek }: CardViewProps) {
  const mode = useSettings((s) => s.pinyinMode);
  const pinyinOnFront = mode === 'always';
  const text = cardAudio(card, deck);
  const autoplay = revealed ? !audioFirst(card) && card.spec.type !== 'writing' : audioFirst(card);

  useEffect(() => {
    if (autoplay && text) void tts.speak(text);
  }, [autoplay, text, card.spec.id]);

  const { type, ref } = card.spec;
  if (type === 'sentence') {
    const s = deck.sentencesById.get(ref);
    if (!s) return <Missing />;
    return (
      <SentenceCard sentence={s} deck={deck} revealed={revealed} {...(onPeek ? { onPeek } : {})} />
    );
  }
  if (type === 'writing') return <WritingCard char={ref} deck={deck} revealed={revealed} />;
  const w = deck.wordsById.get(ref);
  if (!w) return <Missing />;

  const answer = (
    <div className={styles.answer}>
      {type !== 'recognition' && <Hanzi text={w.simplified} size="lg" />}
      {type !== 'recognition' && pinyinShown(mode, true) && (
        <Pinyin text={w.pinyin} className={styles.bigPinyin} />
      )}
      {type !== 'production' && <Glosses glosses={w.glosses} />}
      <WordMeta word={w} />
      <SpeakButton text={w.simplified} />
      <CharacterHooks
        chars={w.characters
          .map((ch) => deck.charsByChar.get(ch))
          .filter((c): c is NonNullable<typeof c> => !!c)}
        charsByChar={deck.charsByChar}
      />
    </div>
  );

  return (
    <div className={styles.card}>
      <p className={styles.eyebrow}>
        {type === 'recognition' && pinyinOnFront ? 'What does it mean?' : CARD_PROMPTS[type]}
      </p>
      <div className={styles.face}>
        {type === 'recognition' && <Hanzi text={w.simplified} size="lg" />}
        {type === 'recognition' && (
          <PeekPinyin
            text={w.pinyin}
            answered={revealed}
            className={styles.bigPinyin}
            {...(onPeek ? { onPeek } : {})}
          />
        )}
        {type === 'listening' && <SpeakButton text={w.simplified} />}
        {type === 'production' && (
          <>
            <Glosses glosses={w.glosses} prompt />
            <p className={styles.meta}>
              {w.tones.length} syllable{w.tones.length > 1 ? 's' : ''}
              {w.pos ? ` · ${posName(w.pos)}` : ''}
            </p>
          </>
        )}
      </div>
      {revealed && answer}
    </div>
  );
}

function WordMeta({ word }: { word: Word }) {
  const bits = [
    word.pos ? posName(word.pos) : null,
    word.measureWords.length ? `measure word ${word.measureWords.join(', ')}` : null,
  ].filter(Boolean);
  if (!bits.length) return null;
  return (
    <p className={styles.meta} lang="en">
      {bits.join(' · ')}
    </p>
  );
}

function SentenceCard({
  sentence,
  deck,
  revealed,
  onPeek,
}: {
  sentence: Sentence;
  deck: StudyDeck;
  revealed: boolean;
  onPeek?: () => void;
}) {
  const mode = useSettings((s) => s.pinyinMode);
  const forWords = (deck.sentenceFor.get(sentence.id) ?? [])
    .map((id) => deck.wordsById.get(id)?.simplified)
    .filter((s): s is string => !!s);
  return (
    <div className={styles.card}>
      <p className={styles.eyebrow}>{CARD_PROMPTS.sentence}</p>
      <div className={styles.face}>
        <SentenceView
          sentence={sentence}
          showPinyin={pinyinShown(mode, revealed)}
          {...(canPeek(mode, revealed) ? { onPeek: onPeek ?? (() => {}) } : {})}
          highlight={revealed ? forWords : []}
        />
        <SpeakButton text={sentence.hanzi} />
        <UnreviewedBadge sentence={sentence} />
      </div>
      {revealed && (
        <div className={styles.answer}>
          <p className={styles.english}>{sentence.english}</p>
          <p className={styles.note}>Now say it aloud, then rate how well you understood it.</p>
          <SentenceCredit sentence={sentence} />
        </div>
      )}
    </div>
  );
}

function WritingCard({
  char,
  deck,
  revealed,
}: {
  char: string;
  deck: StudyDeck;
  revealed: boolean;
}) {
  const c = deck.charsByChar.get(char);
  const writer = useRef<StrokeWriterHandle>(null);
  const [result, setResult] = useState<string | null>(null);
  useEffect(() => {
    if (revealed) writer.current?.reveal();
  }, [revealed]);
  return (
    <div className={styles.card}>
      <p className={styles.eyebrow}>{CARD_PROMPTS.writing}</p>
      <div className={styles.face}>
        <p className={styles.prompt}>{c?.gloss || 'this character'}</p>
        {c && c.pinyin[0] && <Pinyin text={c.pinyin[0]} className={styles.bigPinyin} />}
        <StrokeWriter
          key={char}
          ref={writer}
          char={char}
          size={200}
          startQuiz
          onQuizDone={(s) =>
            setResult(
              s.mistakes === 0
                ? 'No slips: Good or Easy.'
                : s.mistakes <= 2
                  ? 'A couple of slips: Hard or Good.'
                  : 'Several slips: Again or Hard.',
            )
          }
        />
        {!revealed && (
          <p className={styles.meta}>
            Draw it here or on paper{c?.strokeCount ? ` · ${c.strokeCount} strokes` : ''}
          </p>
        )}
        {result && <p className={styles.note}>{result}</p>}
      </div>
      {revealed && c && (
        <div className={styles.answer}>
          <CharacterAssembly char={c} charsByChar={deck.charsByChar} />
          <button type="button" className="link-button" onClick={() => writer.current?.animate()}>
            Watch the strokes
          </button>
        </div>
      )}
    </div>
  );
}

function Missing() {
  return (
    <p className={styles.dim}>
      This card’s content is missing from the course data. Bury it to move on.
    </p>
  );
}
