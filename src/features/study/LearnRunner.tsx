import { useEffect, useState } from 'react';
import { useHotkey } from '../../app/useHotkey';
import { sfx } from '../../audio/sfx';
import { tts } from '../../audio/tts';
import type { Word } from '../../data/schema';
import type { StudyDeck } from '../../srs/deck';
import { eventXp } from '../../srs/progress';
import { useProgress } from '../../state/progress';
import { useSettings } from '../../state/settings';
import { latestState } from '../../state/study';
import { AnswerFeedback } from '../../ui/AnswerFeedback';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Hanzi } from '../../ui/Hanzi';
import { Kbd } from '../../ui/Kbd';
import { Pinyin } from '../../ui/Pinyin';
import { SpeakButton } from '../../ui/SpeakButton';
import { posName } from './cardText';
import { Glosses } from './Glosses';
import { meaningOptions } from './learnCheck';
import { SentenceCredit, SentenceView, UnreviewedBadge } from './SentenceView';
import styles from './study.module.css';

export interface LearnResult {
  learned: number;
  xp: number;
}

type Stage = 'word' | 'sentence' | 'check';

/**
 * Teaches new words one at a time: the word and its characters, then a
 * sentence that uses it, then a quick meaning check. A word counts as learned
 * (and its cards start) once its check is answered.
 */
export function LearnRunner({
  deck,
  words,
  onDone,
}: {
  deck: StudyDeck;
  words: readonly Word[];
  onDone: (r: LearnResult) => void;
}) {
  const [index, setIndex] = useState(0);
  const [tally, setTally] = useState<LearnResult>({ learned: 0, xp: 0 });
  const word = words[index];

  if (!word) {
    return (
      <Card className={styles.center}>
        <p className={styles.dim}>No new words to learn right now.</p>
        <Button onClick={() => onDone(tally)}>Continue</Button>
      </Card>
    );
  }

  const next = (xp: number, learned: boolean) => {
    const t = { learned: tally.learned + (learned ? 1 : 0), xp: tally.xp + xp };
    setTally(t);
    if (index + 1 >= words.length) onDone(t);
    else setIndex(index + 1);
  };

  return (
    <div className={styles.stack}>
      <p className={styles.note}>
        New word {index + 1} of {words.length}
      </p>
      <LearnWord key={word.id} deck={deck} word={word} onNext={next} />
    </div>
  );
}

function LearnWord({
  deck,
  word,
  onNext,
}: {
  deck: StudyDeck;
  word: Word;
  onNext: (xp: number, learned: boolean) => void;
}) {
  const record = useProgress((s) => s.record);
  const showPinyin = useSettings((s) => s.showPinyin);
  const slowRate = useSettings((s) => s.slowRate);
  const sentence = deck.teachingSentence.get(word.id) ?? null;
  const [stage, setStage] = useState<Stage>('word');
  const [options] = useState(() => meaningOptions(word, deck.words, Math.random));
  const [picked, setPicked] = useState<number | null>(null);
  const [xp, setXp] = useState(0);

  const audio = stage === 'sentence' && sentence ? sentence.hanzi : word.simplified;
  useEffect(() => {
    if (stage !== 'check') void tts.speak(audio);
  }, [stage, audio]);

  const advance = () => {
    if (stage === 'word') setStage(sentence ? 'sentence' : 'check');
    else if (stage === 'sentence') setStage('check');
    else if (picked !== null) onNext(xp, true);
  };

  const answer = async (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    const ok = options[i]!.correct;
    sfx.play(ok ? 'correct' : 'wrong');
    // Learned either way: the check is practice, and the card's reviews do the rest.
    if (latestState(deck).learned.has(word.id)) return;
    const e = await record({ type: 'learned', wordId: word.id });
    setXp(eventXp(e));
  };

  useHotkey(' ', () => void tts.speak(audio));
  useHotkey(' ', () => void tts.speak(audio, { rate: slowRate }), { shift: true });
  useHotkey('Enter', advance, { enabled: stage !== 'check' || picked !== null });
  useHotkey('1', () => void answer(0), { enabled: stage === 'check' });
  useHotkey('2', () => void answer(1), { enabled: stage === 'check' });
  useHotkey('3', () => void answer(2), { enabled: stage === 'check' });
  useHotkey('4', () => void answer(3), { enabled: stage === 'check' });

  const chars = word.characters
    .map((ch) => deck.charsByChar.get(ch))
    .filter((c): c is NonNullable<typeof c> => !!c);

  return (
    <>
      <Card raised>
        <div className={styles.card}>
          {stage === 'word' && (
            <>
              <p className={styles.eyebrow}>New word</p>
              <div className={styles.face}>
                <Hanzi text={word.simplified} size="lg" tones={word.tones} />
                {showPinyin && <Pinyin text={word.pinyin} className={styles.bigPinyin} />}
                <Glosses glosses={word.glosses} />
                <p className={styles.meta}>
                  {[
                    word.pos ? posName(word.pos) : null,
                    word.measureWords.length
                      ? `measure word ${word.measureWords.join(', ')}`
                      : null,
                    word.hskLevel ? `HSK ${word.hskLevel === 7 ? '7–9' : word.hskLevel}` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                <SpeakButton text={word.simplified} />
              </div>
              {chars.length > 0 && (
                <ul className={styles.chars} aria-label="Characters">
                  {chars.map((c) => (
                    <li key={c.char}>
                      <span className={styles.charGlyph} lang="zh-Hans">
                        {c.char}
                      </span>
                      <span>
                        <strong>{c.gloss || '—'}</strong>
                        {c.components.length > 0 && (
                          <span className={styles.meta}>
                            {' '}
                            · <span lang="zh-Hans">{c.components.join(' + ')}</span>
                          </span>
                        )}
                        {c.hint && (
                          <span className={styles.note} style={{ display: 'block' }}>
                            {c.hint}
                          </span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {stage === 'sentence' && sentence && (
            <>
              <p className={styles.eyebrow}>In a sentence</p>
              <div className={styles.face}>
                <SentenceView
                  sentence={sentence}
                  highlight={[word.simplified]}
                  showPinyin={showPinyin}
                />
                <p className={styles.english}>{sentence.english}</p>
                <SpeakButton text={sentence.hanzi} />
                <UnreviewedBadge sentence={sentence} />
                <SentenceCredit sentence={sentence} />
              </div>
            </>
          )}

          {stage === 'check' && (
            <>
              <p className={styles.eyebrow}>Quick check</p>
              <div className={styles.face}>
                <p className={styles.prompt}>
                  What does <span lang="zh-Hans">{word.simplified}</span> mean?
                </p>
                <div className={styles.options} role="group" aria-label="Meanings">
                  {options.map((o, i) => {
                    const state =
                      picked === null
                        ? ''
                        : o.correct
                          ? styles.optionCorrect
                          : picked === i
                            ? styles.optionWrong
                            : '';
                    return (
                      <button
                        key={i}
                        type="button"
                        className={`${styles.option} ${state}`}
                        disabled={picked !== null}
                        onClick={() => void answer(i)}
                      >
                        <span className={styles.key} aria-hidden="true">
                          {i + 1}
                        </span>
                        {o.text}
                        {picked !== null && o.correct && <span aria-hidden="true"> ✓</span>}
                      </button>
                    );
                  })}
                </div>
                {picked !== null && (
                  <AnswerFeedback
                    result={options[picked]!.correct ? 'correct' : 'wrong'}
                    xp={xp}
                    detail={options.find((o) => o.correct)!.text}
                  />
                )}
              </div>
            </>
          )}
        </div>
      </Card>
      {(stage !== 'check' || picked !== null) && (
        <div className={styles.actions}>
          <Button size="lg" block onClick={advance}>
            {stage === 'check'
              ? 'Next'
              : stage === 'word' && sentence
                ? 'See it in a sentence'
                : 'Continue'}{' '}
            <Kbd>Enter</Kbd>
          </Button>
        </div>
      )}
      {stage === 'word' && !sentence && (
        <p className={styles.note}>
          {[...deck.sentenceFor.values()].some((ids) => ids.includes(word.id))
            ? 'Its example sentence comes later, once you know the other words in it.'
            : 'No example sentence for this word yet.'}
        </p>
      )}
    </>
  );
}
