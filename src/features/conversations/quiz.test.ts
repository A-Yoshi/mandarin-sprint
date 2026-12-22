import type { DialogueLine } from '../../data/schema';
import { conversationQuiz } from './quiz';

const line = (hanzi: string, english: string): DialogueLine =>
  ({
    who: 'A',
    hanzi,
    tokens: [...hanzi],
    pinyin: [...hanzi].map(() => 'a').join(' | '),
    english,
    wordIds: [],
    source: 'generated',
    reviewed: false,
    tatoeba: null,
  }) as DialogueLine;

function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('conversation quiz', () => {
  const dialogue = [
    line('你好', 'Hello!'),
    line('我叫＿', 'My name is ___.'),
    line('谢谢', 'Thanks!'),
    line('再见', 'Bye!'),
    line('你好', 'Hello!'),
    line('好', 'OK.'),
    line('对', 'Right.'),
  ];

  it('asks about three different lines, in order, each with one right answer', () => {
    for (let seed = 1; seed < 30; seed++) {
      const quiz = conversationQuiz(dialogue, mulberry32(seed));
      expect(quiz).toHaveLength(3);
      const lines = quiz.map((q) => q.line);
      expect(new Set(lines).size).toBe(3);
      expect([...lines].sort((a, b) => a - b)).toEqual(lines);
      for (const q of quiz) {
        expect(q.options).toHaveLength(3);
        expect(q.options.filter((o) => o.correct)).toEqual([
          { text: dialogue[q.line]!.english, correct: true },
        ]);
        expect(new Set(q.options.map((o) => o.text)).size).toBe(3);
      }
    }
  });

  it('skips the name slot and repeated English', () => {
    for (let seed = 1; seed < 30; seed++) {
      for (const q of conversationQuiz(dialogue, mulberry32(seed))) {
        expect([1, 0, 4]).not.toContain(q.line);
        expect(q.options.map((o) => o.text)).not.toContain('My name is ___.');
      }
    }
  });

  it('gives no quiz when the dialogue is too short', () => {
    expect(conversationQuiz(dialogue.slice(0, 3), mulberry32(1))).toEqual([]);
  });
});
