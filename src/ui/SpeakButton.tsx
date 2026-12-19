import { useEffect, useState } from 'react';
import { tts } from '../audio/tts';
import { useSettings } from '../state/settings';
import { Button } from './Button';
import { IconSlow, IconSpeaker } from './icons';

export interface SpeakButtonProps {
  text: string;
  /** Show a second "slow" button. */
  withSlow?: boolean;
  size?: 'sm' | 'md';
}

/** Play Mandarin audio for `text`, at normal or slow speed. */
export function SpeakButton({ text, withSlow = true, size = 'md' }: SpeakButtonProps) {
  const slowRate = useSettings((s) => s.slowRate);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => tts.onSpeakingChange(setSpeaking), []);

  const play = (rate: number) => void tts.speak(text, { rate });

  return (
    <span style={{ display: 'inline-flex', gap: 'var(--space-2)' }}>
      <Button
        variant="secondary"
        size={size === 'sm' ? 'sm' : 'md'}
        iconOnly
        aria-label={`Play "${text}"`}
        aria-pressed={speaking}
        onClick={() => play(1)}
      >
        <IconSpeaker />
      </Button>
      {withSlow && (
        <Button
          variant="secondary"
          size={size === 'sm' ? 'sm' : 'md'}
          iconOnly
          aria-label={`Play "${text}" slowly`}
          onClick={() => play(slowRate)}
        >
          <IconSlow />
        </Button>
      )}
    </span>
  );
}
