import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { create } from 'zustand';
import { sfx } from '../audio/sfx';
import { useProgress } from '../state/progress';
import { useRewards } from '../state/rewards';
import { Button } from '../ui/Button';
import { celebrate } from '../ui/celebrate';
import { Hanzi } from '../ui/Hanzi';
import { Modal } from '../ui/Modal';
import { Pinyin } from '../ui/Pinyin';
import { toast } from '../ui/toast';

const KEY = 'mandarin-sprint.rewards';

/** The level-up dialog's state (a store, so the effect below can open it). */
const useLevelUp = create<{ level: number | null }>(() => ({ level: null }));
const closeLevelUp = () => useLevelUp.setState({ level: null });

interface Seen {
  achievements: string[];
  level: number;
}

function readSeen(): Seen | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Seen) : null;
  } catch {
    return null;
  }
}

function writeSeen(s: Seen) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage full or blocked: celebrations may repeat, nothing else breaks */
  }
}

/**
 * Celebrates level-ups and new achievements as they happen. Rewards are
 * derived from the event log; this only remembers which were already shown.
 * Big jumps (an import, a first run) are recorded quietly.
 */
export function RewardWatcher() {
  const rewards = useRewards();
  const eventCount = useProgress((s) => s.events.length);
  const { pathname } = useLocation();
  const levelUp = useLevelUp((s) => s.level);
  const lastCount = useRef<number | null>(null);

  useEffect(() => {
    if (rewards.status !== 'ready') return;
    const earned = rewards.achievements.filter((a) => a.earned);
    const level = rewards.summary.level.level;
    const now: Seen = { achievements: earned.map((a) => a.achievement.id), level };
    const seen = readSeen();
    const prevCount = lastCount.current;
    lastCount.current = eventCount;
    // First run, first render, or many events at once (an import): just record.
    if (!seen || prevCount === null || eventCount - prevCount > 3 || eventCount < prevCount) {
      writeSeen(now);
      return;
    }
    const fresh = earned.filter((a) => !seen.achievements.includes(a.achievement.id));
    if (!fresh.length && level <= seen.level) return;
    writeSeen({
      achievements: [...new Set([...seen.achievements, ...now.achievements])],
      level: Math.max(level, seen.level),
    });
    for (const a of fresh) toast(`Achievement: ${a.achievement.title}`, 'reward');
    if (level > seen.level) {
      sfx.play('levelUp');
      void celebrate();
      // Never interrupt a study session with a dialog.
      if (pathname.startsWith('/session')) toast(`Level ${level}!`, 'reward');
      else useLevelUp.setState({ level });
    } else if (fresh.length) sfx.play('combo');
  }, [rewards, eventCount, pathname]);

  return (
    <Modal open={levelUp !== null} title="Level up!" onClose={closeLevelUp}>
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
        <p style={{ margin: 0, color: 'var(--text-dim)' }}>
          “Keep going!” You reached level {levelUp}.
        </p>
        <Button variant="reward" onClick={closeLevelUp}>
          Continue
        </Button>
      </div>
    </Modal>
  );
}
