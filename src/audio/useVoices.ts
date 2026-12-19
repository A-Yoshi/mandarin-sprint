import { useEffect, useState } from 'react';
import { mandarinVoices, tts } from './tts';

export interface VoiceState {
  loading: boolean;
  supported: boolean;
  voices: SpeechSynthesisVoice[];
}

/** Mandarin voices available in this browser, best first. */
export function useMandarinVoices(): VoiceState {
  const [state, setState] = useState<VoiceState>({
    loading: tts.supported,
    supported: tts.supported,
    voices: [],
  });
  useEffect(() => {
    if (!tts.supported) return;
    let alive = true;
    void tts.loadVoices().then((all) => {
      if (alive) setState({ loading: false, supported: true, voices: mandarinVoices(all) });
    });
    return () => {
      alive = false;
    };
  }, []);
  return state;
}

/** Plain-language help for adding a Chinese voice on the current OS. */
export function voiceInstallHelp(
  ua = typeof navigator !== 'undefined' ? navigator.userAgent : '',
): string {
  if (/Windows/i.test(ua))
    return 'Windows: Settings → Time & language → Speech → Add voices → Chinese (Simplified, China). Then restart the browser. Microsoft Edge also has natural online voices built in.';
  if (/iPhone|iPad/i.test(ua))
    return 'iPhone/iPad: Settings → Accessibility → Spoken Content → Voices → Chinese (China mainland) → download a voice.';
  if (/Mac OS X/i.test(ua))
    return 'Mac: System Settings → Accessibility → Spoken Content → System voice → Manage Voices → Chinese (China mainland) → download Tingting or another voice. Then restart the browser.';
  if (/Android/i.test(ua))
    return 'Android: Settings → Accessibility → Text-to-speech → Google Speech Services → Install voice data → Chinese (Mandarin).';
  return 'Use Chrome or Edge, which include online Mandarin voices, or install a Chinese (China) voice in your operating system’s speech settings.';
}
