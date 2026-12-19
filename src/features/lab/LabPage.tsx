import { useState } from 'react';
import { sfx, type SfxName } from '../../audio/sfx';
import { tts } from '../../audio/tts';
import { useHotkey } from '../../app/useHotkey';
import { useSettings } from '../../state/settings';
import { AnswerFeedback } from '../../ui/AnswerFeedback';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { celebrate } from '../../ui/celebrate';
import { FlipCard } from '../../ui/FlipCard';
import { Hanzi } from '../../ui/Hanzi';
import { Modal } from '../../ui/Modal';
import { Pinyin } from '../../ui/Pinyin';
import { ProgressRing } from '../../ui/ProgressRing';
import { SpeakButton } from '../../ui/SpeakButton';
import { toast } from '../../ui/toast';
import { XPBar } from '../../ui/XPBar';

const TONES = [
  { hanzi: '妈', pinyin: 'mā', gloss: 'mother', tone: 1 },
  { hanzi: '麻', pinyin: 'má', gloss: 'hemp', tone: 2 },
  { hanzi: '马', pinyin: 'mǎ', gloss: 'horse', tone: 3 },
  { hanzi: '骂', pinyin: 'mà', gloss: 'to scold', tone: 4 },
  { hanzi: '吗', pinyin: 'ma', gloss: 'question particle', tone: 5 },
];

const SOUNDS: SfxName[] = ['tap', 'reveal', 'correct', 'wrong', 'combo', 'levelUp', 'complete'];

const section = { display: 'grid', gap: 'var(--space-4)' } as const;
const row = {
  display: 'flex',
  gap: 'var(--space-2)',
  flexWrap: 'wrap',
  alignItems: 'center',
} as const;

export function LabPage() {
  const slowRate = useSettings((s) => s.slowRate);
  const [flipped, setFlipped] = useState(false);
  const [feedback, setFeedback] = useState<{ result: 'correct' | 'wrong'; n: number } | null>(null);
  const [combo, setCombo] = useState(0);
  const [xp, setXp] = useState(40);
  const [levelUp, setLevelUp] = useState(false);

  const word = '问题';
  useHotkey(' ', () => void tts.speak(word));
  useHotkey(' ', () => void tts.speak(word, { rate: slowRate }), { shift: true });
  useHotkey('Enter', () => setFlipped((f) => !f));

  const answer = (correct: boolean) => {
    if (correct) {
      const next = combo + 1;
      setCombo(next);
      sfx.play(next >= 3 ? 'combo' : 'correct', { step: next });
      const total = xp + 5;
      if (total >= 100) {
        setXp(total - 100);
        sfx.play('levelUp');
        void celebrate();
        setLevelUp(true);
      } else setXp(total);
    } else {
      setCombo(0);
      sfx.play('wrong');
    }
    setFeedback((f) => ({ result: correct ? 'correct' : 'wrong', n: (f?.n ?? 0) + 1 }));
  };

  return (
    <div className="anim-fade-in" style={{ display: 'grid', gap: 'var(--space-5)' }}>
      <div>
        <h1 style={{ fontSize: 'var(--text-2xl)' }}>Component lab</h1>
        <p style={{ color: 'var(--text-dim)', margin: '4px 0 0' }}>
          A playground for the design system, sounds and animations.
        </p>
      </div>

      <Card style={section} aria-labelledby="lab-tones">
        <h2 id="lab-tones" style={{ fontSize: 'var(--text-lg)' }}>
          Tones
        </h2>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
            gap: 'var(--space-3)',
          }}
        >
          {TONES.map((t) => (
            <button
              key={t.hanzi}
              type="button"
              onClick={() => void tts.speak(t.hanzi)}
              aria-label={`Play ${t.hanzi}, ${t.pinyin}, ${t.gloss}`}
              style={{
                display: 'grid',
                justifyItems: 'center',
                gap: 4,
                padding: 'var(--space-3)',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border)',
                borderTop: `4px solid var(--tone-${t.tone})`,
                background: 'var(--surface-2)',
                cursor: 'pointer',
              }}
            >
              <Hanzi text={t.hanzi} size="sm" />
              <Pinyin text={t.pinyin} toneNumbers />
              <span style={{ color: 'var(--text-faint)', fontSize: 'var(--text-xs)' }}>
                {t.gloss}
              </span>
            </button>
          ))}
        </div>
      </Card>

      <Card style={section} aria-labelledby="lab-card">
        <h2 id="lab-card" style={{ fontSize: 'var(--text-lg)' }}>
          Flashcard
        </h2>
        <FlipCard
          flipped={flipped}
          onFlip={() => {
            setFlipped((f) => !f);
            sfx.play('reveal');
          }}
          label={flipped ? 'Show front' : 'Reveal answer'}
          front={
            <>
              <Hanzi text={word} size="lg" />
              <span style={{ color: 'var(--text-faint)', fontSize: 'var(--text-sm)' }}>
                Tap or press Enter
              </span>
            </>
          }
          back={
            <>
              <Hanzi text={word} size="md" tones={[4, 2]} />
              <Pinyin text="wèn tí" />
              <span>question, problem</span>
              <span lang="zh-Hans" style={{ color: 'var(--text-dim)' }}>
                我有一个<strong style={{ color: 'var(--accent)' }}>问题</strong>。
              </span>
            </>
          }
        />
        <div style={row}>
          <SpeakButton text={word} />
          <span style={{ color: 'var(--text-faint)', fontSize: 'var(--text-sm)' }}>
            Space / Shift+Space
          </span>
        </div>
      </Card>

      <Card style={section} aria-labelledby="lab-feedback">
        <h2 id="lab-feedback" style={{ fontSize: 'var(--text-lg)' }}>
          Answer feedback
        </h2>
        <div style={row}>
          <Button onClick={() => answer(true)}>Answer correctly</Button>
          <Button variant="secondary" onClick={() => answer(false)}>
            Answer wrong
          </Button>
          <span aria-live="polite" style={{ color: 'var(--accent)', fontWeight: 700 }}>
            {combo >= 2 ? `Combo ×${combo}` : ''}
          </span>
        </div>
        <div style={{ minHeight: 48 }}>
          {feedback && (
            <AnswerFeedback
              key={feedback.n}
              result={feedback.result}
              xp={5}
              detail="wèn tí, question"
            />
          )}
        </div>
        <XPBar level={1} current={xp} needed={100} />
      </Card>

      <Card style={section} aria-labelledby="lab-progress">
        <h2 id="lab-progress" style={{ fontSize: 'var(--text-lg)' }}>
          Progress
        </h2>
        <div style={row}>
          <ProgressRing value={xp / 100} label="XP to next level">
            {xp}%
          </ProgressRing>
          <ProgressRing value={0.66} size={72} stroke={8} color="var(--primary)" label="Daily goal">
            ⅔
          </ProgressRing>
        </div>
      </Card>

      <Card style={section} aria-labelledby="lab-sounds">
        <h2 id="lab-sounds" style={{ fontSize: 'var(--text-lg)' }}>
          Sounds &amp; extras
        </h2>
        <div style={row}>
          {SOUNDS.map((name) => (
            <Button
              key={name}
              variant="secondary"
              size="sm"
              onClick={() => sfx.play(name, { step: 4 })}
            >
              {name}
            </Button>
          ))}
        </div>
        <div style={row}>
          <Button variant="secondary" onClick={() => toast('Saved. Nice work!')}>
            Toast
          </Button>
          <Button variant="reward" onClick={() => toast('+30 XP: daily goal reached', 'reward')}>
            Reward toast
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              sfx.play('levelUp');
              void celebrate();
              setLevelUp(true);
            }}
          >
            Level-up moment
          </Button>
        </div>
      </Card>

      <Modal open={levelUp} title="Level up!" onClose={() => setLevelUp(false)}>
        <div
          style={{
            display: 'grid',
            gap: 'var(--space-4)',
            justifyItems: 'center',
            textAlign: 'center',
          }}
        >
          <Hanzi text="加油" size="md" />
          <Pinyin text="jiā yóu" />
          <p style={{ margin: 0, color: 'var(--text-dim)' }}>“Keep going!” You reached level 2.</p>
          <Button variant="reward" onClick={() => setLevelUp(false)}>
            Continue
          </Button>
        </div>
      </Modal>
    </div>
  );
}
