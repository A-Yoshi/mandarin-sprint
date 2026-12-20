import { useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { tts } from '../../audio/tts';
import type { Character, Word } from '../../data/schema';
import { useStudy } from '../../state/study';
import { Button } from '../../ui/Button';
import { ButtonLink } from '../../ui/ButtonLink';
import { Card } from '../../ui/Card';
import { IconSpeaker } from '../../ui/icons';
import { Pinyin } from '../../ui/Pinyin';
import { CharacterAssembly } from './CharacterBreakdown';
import { charactersWithPart, displayGloss } from './explain';
import { StrokeWriter, type QuizSummary, type StrokeWriterHandle } from './StrokeWriter';
import styles from './characters.module.css';
import page from '../study/study.module.css';

/** Characters of learned words, in the order you met them, plus the parts they're built from. */
function knownCharacters(
  words: readonly Word[],
  learned: ReadonlySet<string>,
  charsByChar: ReadonlyMap<string, Character>,
): { chars: Character[]; parts: Character[] } {
  const chars: Character[] = [];
  const parts: Character[] = [];
  const seen = new Set<string>();
  for (const w of words) {
    if (!learned.has(w.id)) continue;
    for (const ch of w.characters) {
      const c = charsByChar.get(ch);
      if (!c || seen.has(ch)) continue;
      seen.add(ch);
      chars.push(c);
    }
  }
  for (const c of chars)
    for (const p of c.components) {
      const pc = charsByChar.get(p);
      if (!pc || seen.has(p)) continue;
      seen.add(p);
      parts.push(pc);
    }
  return { chars, parts };
}

function Tile({ c }: { c: Character }) {
  return (
    <li>
      <Link to={`/practice/characters/${encodeURIComponent(c.char)}`} className={styles.tile}>
        <span className={styles.tileGlyph} lang="zh-Hans">
          {c.char}
        </span>
        <span className={styles.tileGloss}>{displayGloss(c) || '—'}</span>
      </Link>
    </li>
  );
}

export function CharactersPage() {
  const study = useStudy();
  if (study.status === 'error') return <Card role="alert">{study.error}</Card>;
  if (study.status === 'loading')
    return (
      <p aria-live="polite" className={page.dim}>
        Loading…
      </p>
    );
  const { deck, state } = study;
  const { chars, parts } = knownCharacters(
    deck.words,
    new Set(state.learned.keys()),
    deck.charsByChar,
  );

  return (
    <div className={`${page.stack} anim-fade-in`}>
      <h1 style={{ fontSize: 'var(--text-2xl)', margin: 0 }}>Characters</h1>
      <p className={page.dim} style={{ margin: 0 }}>
        Every character in the words you’ve learned. Tap one to see what it’s built from, watch its
        strokes, or practise writing it.
      </p>
      {chars.length === 0 ? (
        <Card className={page.center}>
          <p className={page.prompt}>No characters yet.</p>
          <p className={page.dim}>They appear here as you learn words.</p>
          <ButtonLink to="/session">Start today’s session</ButtonLink>
        </Card>
      ) : (
        <>
          <section aria-labelledby="chars-known" className={page.stack}>
            <h2 id="chars-known" style={{ fontSize: 'var(--text-lg)', margin: 0 }}>
              Characters ({chars.length})
            </h2>
            <ul className={styles.grid} style={{ listStyle: 'none', padding: 0, margin: 0 }}>
              {chars.map((c) => (
                <Tile key={c.char} c={c} />
              ))}
            </ul>
          </section>
          {parts.length > 0 && (
            <section aria-labelledby="chars-parts" className={page.stack}>
              <h2 id="chars-parts" style={{ fontSize: 'var(--text-lg)', margin: 0 }}>
                Building blocks ({parts.length})
              </h2>
              <p className={page.note} style={{ margin: 0 }}>
                Parts that your characters are made of. Knowing them makes new characters easier.
              </p>
              <ul className={styles.grid} style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                {parts.map((c) => (
                  <Tile key={c.char} c={c} />
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}

export function CharacterDetailPage() {
  const { char = '' } = useParams();
  // A fresh page (quiz state included) for each character.
  return <CharacterDetail key={char} char={char} />;
}

function CharacterDetail({ char }: { char: string }) {
  const study = useStudy();
  const writer = useRef<StrokeWriterHandle>(null);
  const [quizResult, setQuizResult] = useState<QuizSummary | null>(null);
  const [quizzing, setQuizzing] = useState(false);

  const info = useMemo(() => {
    if (study.status !== 'ready') return null;
    const { deck, state } = study;
    const c = deck.charsByChar.get(char);
    if (!c) return { c: null };
    const learned = new Set(state.learned.keys());
    const words = deck.words.filter((w) => w.characters.includes(char));
    const known = words.filter((w) => learned.has(w.id));
    const usedIn = charactersWithPart(char, [...deck.charsByChar.values()]).sort(
      (a, b) => a.firstDay - b.firstDay,
    );
    return { c, known, next: words.filter((w) => !learned.has(w.id)).slice(0, 3), usedIn };
  }, [study, char]);

  if (study.status === 'error') return <Card role="alert">{study.error}</Card>;
  if (!info)
    return (
      <p aria-live="polite" className={page.dim}>
        Loading…
      </p>
    );
  if (!info.c)
    return (
      <Card className={page.center}>
        <p className={page.prompt}>That character isn’t in the course.</p>
        <ButtonLink to="/practice/characters">All characters</ButtonLink>
      </Card>
    );
  const { c, known = [], next = [], usedIn = [] } = info;
  const charsByChar = study.status === 'ready' ? study.deck.charsByChar : new Map();

  return (
    <div className={`${page.stack} anim-fade-in`}>
      <Link to="/practice/characters" className="link-button">
        ← All characters
      </Link>
      <Card className={page.stack}>
        <h1 className="visually-hidden">
          {c.char}: {c.gloss}
        </h1>
        <CharacterAssembly char={c} charsByChar={charsByChar} />
        <div className={page.center}>
          {c.pinyin[0] && <Pinyin text={c.pinyin[0]} className={page.bigPinyin} />}
          <p style={{ margin: 0 }}>{c.gloss || '—'}</p>
          {c.pinyin[0] && (
            <Button variant="secondary" size="sm" onClick={() => void tts.speak(c.char)}>
              <IconSpeaker /> Listen
            </Button>
          )}
          {c.componentOnly && (
            <p className={page.note} style={{ margin: 0 }}>
              Mostly used as a part of other characters.
            </p>
          )}
        </div>
      </Card>

      <Card className={page.stack}>
        <h2 style={{ fontSize: 'var(--text-lg)', margin: 0 }}>Strokes</h2>
        <StrokeWriter
          key={c.char}
          ref={writer}
          char={c.char}
          onQuizDone={(s) => {
            setQuizResult(s);
            setQuizzing(false);
          }}
        />
        <div className={page.row} style={{ justifyContent: 'center' }}>
          <Button
            variant="secondary"
            onClick={() => {
              setQuizzing(false);
              writer.current?.animate();
            }}
          >
            Watch the strokes
          </Button>
          <Button
            onClick={() => {
              setQuizResult(null);
              setQuizzing(true);
              writer.current?.quiz();
            }}
          >
            {quizzing ? 'Start over' : 'Practise writing'}
          </Button>
        </div>
        <p className={page.note} style={{ margin: 0 }}>
          {quizResult
            ? 'Writing is optional: recognising characters matters most for reading.'
            : 'Draw with your finger, stroke by stroke. After two misses the next stroke is highlighted.'}
          {c.strokeCount ? ` ${c.strokeCount} strokes.` : ''}
        </p>
      </Card>

      {(known.length > 0 || next.length > 0) && (
        <Card className={page.stack}>
          <h2 style={{ fontSize: 'var(--text-lg)', margin: 0 }}>Words with {c.char}</h2>
          <ul className={page.steps} style={{ margin: 0 }}>
            {known.map((w) => (
              <li key={w.id}>
                <span lang="zh-Hans">{w.simplified}</span>
                <span>
                  {w.pinyin} · {w.glosses[0]}
                </span>
              </li>
            ))}
            {next.map((w) => (
              <li key={w.id} className={page.dim}>
                <span lang="zh-Hans">{w.simplified}</span>
                <span>coming up (day {w.day})</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {usedIn.length > 0 && (
        <Card className={page.stack}>
          <h2 style={{ fontSize: 'var(--text-lg)', margin: 0 }}>Also a part of</h2>
          <ul className={styles.grid} style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {usedIn.slice(0, 18).map((u) => (
              <Tile key={u.char} c={u} />
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
