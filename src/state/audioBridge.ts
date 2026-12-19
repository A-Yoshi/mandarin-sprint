import { sfx } from '../audio/sfx';
import { tts } from '../audio/tts';
import { useSettings, type Settings } from './settings';

/** Push settings into the audio engines and wire SFX ducking under speech. */
export function connectAudio(): () => void {
  const apply = (s: Settings) => {
    sfx.setVolume(s.masterVolume * s.sfxVolume);
    sfx.setMuted(s.muted);
    tts.volume = s.muted ? 0 : s.masterVolume * s.voiceVolume;
    tts.preferredVoiceURI = s.voiceURI;
  };
  apply(useSettings.getState());
  const unsubSettings = useSettings.subscribe(apply);
  const unsubDuck = tts.onSpeakingChange((speaking) => sfx.setDucked(speaking));

  // Browsers only allow audio after a user gesture.
  const unlock = () => {
    sfx.unlock();
    tts.prime();
  };
  // On touch screens only the end of a tap counts as a gesture (not pointerdown).
  for (const type of ['click', 'touchend', 'pointerup', 'keydown'])
    window.addEventListener(type, unlock, { once: true, capture: true });

  return () => {
    unsubSettings();
    unsubDuck();
  };
}

/** Keep <html data-theme> in sync with the theme setting. */
export function connectTheme(): () => void {
  const apply = (theme: Settings['theme']) => {
    document.documentElement.dataset.theme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#141311' : '#f6f1e7');
  };
  apply(useSettings.getState().theme);
  return useSettings.subscribe((s) => apply(s.theme));
}
