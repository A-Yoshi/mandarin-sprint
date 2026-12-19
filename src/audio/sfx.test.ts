import { SfxEngine, recipe, semitone } from './sfx';

function fakeContext() {
  const started: number[] = [];
  const param = () => ({
    value: 0,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn(),
  });
  const node = () => ({ connect: vi.fn((n: unknown) => n), gain: param() });
  const ctx = {
    currentTime: 0,
    state: 'running',
    destination: {},
    resume: vi.fn(),
    createGain: vi.fn(node),
    createOscillator: vi.fn(() => ({
      ...node(),
      type: 'sine',
      frequency: param(),
      start: vi.fn((t: number) => started.push(t)),
      stop: vi.fn(),
    })),
  };
  return { ctx: ctx as unknown as AudioContext, started };
}

describe('recipe', () => {
  it('correct is a rising two-note arpeggio', () => {
    const [a, b] = recipe('correct');
    expect(b!.freq).toBeGreaterThan(a!.freq);
    expect(b!.at).toBeGreaterThan(a!.at);
  });

  it('combo pitch rises one semitone per step and is capped', () => {
    const f = (step: number) => recipe('combo', { step })[0]!.freq;
    expect(f(2) / f(1)).toBeCloseTo(2 ** (1 / 12));
    expect(f(50)).toBe(f(12));
  });

  it('level-up is a four-note major arpeggio', () => {
    const notes = recipe('levelUp');
    expect(notes).toHaveLength(4);
    expect(notes[0]!.freq).toBeCloseTo(semitone(3));
  });

  it('all notes have short envelopes', () => {
    for (const name of ['correct', 'wrong', 'combo', 'levelUp', 'tap', 'reveal'] as const) {
      for (const n of recipe(name)) expect(n.decay).toBeLessThanOrEqual(0.6);
    }
  });
});

describe('SfxEngine', () => {
  it('does nothing without Web Audio support', () => {
    const engine = new SfxEngine(null);
    expect(engine.supported).toBe(false);
    expect(() => engine.play('correct')).not.toThrow();
  });

  it('creates the context lazily and plays one oscillator per note', () => {
    const { ctx, started } = fakeContext();
    const factory = vi.fn(() => ctx);
    const engine = new SfxEngine(factory);
    expect(factory).not.toHaveBeenCalled();
    engine.play('correct');
    expect(factory).toHaveBeenCalledTimes(1);
    expect(started).toHaveLength(2);
  });

  it('is silent when muted', () => {
    const { ctx, started } = fakeContext();
    const engine = new SfxEngine(() => ctx);
    engine.setMuted(true);
    engine.play('correct');
    expect(started).toHaveLength(0);
    expect(engine.effectiveGain).toBe(0);
  });

  it('ducks under voice audio', () => {
    const engine = new SfxEngine(null);
    engine.setVolume(0.8);
    engine.setDucked(true);
    expect(engine.effectiveGain).toBeCloseTo(0.2);
    engine.setDucked(false);
    expect(engine.effectiveGain).toBeCloseTo(0.8);
  });

  it('stays ducked until every source is done', () => {
    const engine = new SfxEngine(null);
    engine.setVolume(0.8);
    engine.setDucked(true, 'tts');
    engine.setDucked(true, 'mic');
    engine.setDucked(false, 'tts');
    expect(engine.effectiveGain).toBeCloseTo(0.2);
    engine.setDucked(false, 'mic');
    expect(engine.effectiveGain).toBeCloseTo(0.8);
  });
});
