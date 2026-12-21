import {
  TtsEngine,
  mandarinVoices,
  partnerVoice,
  pickVoice,
  scoreVoice,
  splitForSpeech,
} from './tts';

const voice = (name: string, lang: string) => ({
  name,
  lang,
  voiceURI: `${name}-${lang}`,
  localService: true,
  default: false,
});

describe('voice selection', () => {
  const voices = [
    voice('Samantha', 'en-US'),
    voice('Sin-ji', 'zh-HK'),
    voice('Mei-Jia', 'zh-TW'),
    voice('Tingting', 'zh-CN'),
    voice('Google 普通话（中国大陆）', 'zh-CN'),
    voice('Microsoft Xiaoxiao Online (Natural)', 'zh-CN'),
  ];

  it('excludes non-Mandarin voices, including Cantonese (zh-HK)', () => {
    expect(scoreVoice(voice('Samantha', 'en-US'))).toBe(-1);
    expect(scoreVoice(voice('Sin-ji', 'zh-HK'))).toBe(-1);
  });

  it('ranks Mainland natural voices first and Taiwan voices last', () => {
    const names = mandarinVoices(voices).map((v) => v.name);
    expect(names[0]).toMatch(/Xiaoxiao/);
    expect(names.at(-1)).toBe('Mei-Jia');
    expect(names).not.toContain('Sin-ji');
  });

  it('respects a chosen voice when it is available', () => {
    expect(pickVoice(voices, 'Tingting-zh-CN')?.name).toBe('Tingting');
    expect(pickVoice(voices, 'gone')?.name).toMatch(/Xiaoxiao/);
  });

  it('returns null when no Mandarin voice is installed', () => {
    expect(pickVoice([voice('Samantha', 'en-US')])).toBeNull();
  });
});

describe('partnerVoice', () => {
  it('uses another mainland voice when there is one', () => {
    const a = voice('Tingting', 'zh-CN');
    const b = voice('Lili', 'zh-CN');
    expect(partnerVoice([a, b], a)).toEqual({ voice: b, pitch: 1 });
  });

  it('raises the pitch of the main voice otherwise (never a Taiwan voice)', () => {
    const a = voice('Tingting', 'zh-CN');
    const tw = voice('Meijia', 'zh-TW');
    expect(partnerVoice([a, tw], a)).toEqual({ voice: a, pitch: 1.35 });
    expect(partnerVoice([], null)).toEqual({ voice: null, pitch: 1.35 });
  });
});

describe('splitForSpeech', () => {
  it('keeps short text whole', () => {
    expect(splitForSpeech('我有一个问题。')).toEqual(['我有一个问题。']);
  });

  it('splits long text after punctuation', () => {
    const text = '今天天气很好，我们去公园散步吧。你觉得怎么样？我觉得很好！';
    const chunks = splitForSpeech(text, 16);
    expect(chunks.join('')).toBe(text);
    for (const c of chunks) expect(c.length).toBeLessThanOrEqual(16);
  });

  it('hard-splits text without punctuation', () => {
    const chunks = splitForSpeech('一二三四五六七八九十', 4);
    expect(chunks).toEqual(['一二三四', '五六七八', '九十']);
  });
});

class FakeUtterance {
  lang = '';
  rate = 1;
  volume = 1;
  voice: unknown = null;
  onend: (() => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  constructor(public text: string) {}
}

function fakeSynth(voices = [voice('Tingting', 'zh-CN')]) {
  const spoken: FakeUtterance[] = [];
  const synth = {
    speaking: false,
    pending: false,
    paused: false,
    getVoices: () => voices,
    addEventListener: vi.fn(),
    resume: vi.fn(),
    cancel: vi.fn(() => {
      synth.speaking = false;
    }),
    speak: vi.fn((u: FakeUtterance) => {
      spoken.push(u);
      synth.speaking = true;
      queueMicrotask(() => {
        synth.speaking = false;
        u.onend?.();
      });
    }),
  };
  return { synth: synth as unknown as SpeechSynthesis, spoken, raw: synth };
}

describe('TtsEngine', () => {
  beforeAll(() => vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance));
  afterAll(() => vi.unstubAllGlobals());

  it('reports unsupported without speechSynthesis', async () => {
    const engine = new TtsEngine(null);
    expect(await engine.speak('你好')).toBe('unsupported');
  });

  it('speaks with a Mandarin voice and the requested rate', async () => {
    const { synth, spoken } = fakeSynth();
    const engine = new TtsEngine(synth);
    expect(await engine.speak('你好', { rate: 0.65 })).toBe('done');
    expect(spoken[0]).toMatchObject({ text: '你好', lang: 'zh-CN', rate: 0.65 });
  });

  it('notifies listeners so sound effects can duck', async () => {
    const { synth } = fakeSynth();
    const engine = new TtsEngine(synth);
    const states: boolean[] = [];
    engine.onSpeakingChange((s) => states.push(s));
    await engine.speak('你好');
    expect(states).toEqual([true, false]);
  });

  it('cancels the previous utterance when a new one starts', async () => {
    const { synth } = fakeSynth();
    const engine = new TtsEngine(synth);
    const first = engine.speak('第一句');
    const second = engine.speak('第二句');
    expect(await first).toBe('cancelled');
    expect(await second).toBe('done');
    expect(synth.cancel).toHaveBeenCalled();
  });

  it('calls the browser synchronously, so a tap still counts on phones', () => {
    const { synth, spoken } = fakeSynth();
    void new TtsEngine(synth).speak('你好');
    expect(spoken.map((u) => u.text)).toEqual(['你好']);
  });

  it('speaks a lone character with several readings as a same-sounding one', () => {
    const { synth, spoken } = fakeSynth();
    const engine = new TtsEngine(synth);
    void engine.speak('只');
    void engine.speak('只要');
    expect(spoken.map((u) => u.text)).toEqual(['纸', '只要']);
  });

  it('speaks straight away by language when voices have not loaded (iOS)', () => {
    const { synth, spoken } = fakeSynth([]);
    void new TtsEngine(synth).speak('你好');
    expect(spoken[0]).toMatchObject({ text: '你好', lang: 'zh-CN' });
  });

  it('does not cancel an idle synth (that drops the next utterance on some phones)', async () => {
    const { synth } = fakeSynth();
    await new TtsEngine(synth).speak('你好');
    expect(synth.cancel).not.toHaveBeenCalled();
  });

  it('unlocks speech once with a silent utterance, without cutting off the next word', () => {
    const { synth, spoken } = fakeSynth();
    const engine = new TtsEngine(synth);
    engine.prime();
    engine.prime();
    void engine.speak('你好');
    expect(spoken.map((u) => [u.text, u.volume])).toEqual([
      [' ', 0],
      ['你好', 1],
    ]);
    expect(synth.cancel).not.toHaveBeenCalled();
  });

  it('resumes speech left paused after the app was in the background', () => {
    const { synth, raw } = fakeSynth();
    raw.paused = true;
    void new TtsEngine(synth).speak('你好');
    expect(synth.resume).toHaveBeenCalled();
  });
});
