/** Teaching order and character/component days. */
import { firstIndexOfDay, suggestedDay } from '../../src/data/plan';

export interface MissionPin {
  id: string;
  unlockDay: number;
  words: string[];
}

/**
 * Keep `words` in their given order (most useful first) but make sure every
 * mission word is taught before its mission's unlock day. Each such word gets
 * a deadline index; at each position we take the next word in the original
 * order unless a deadline would otherwise be missed (earliest deadline first).
 */
export function orderWithMissions(words: string[], missions: MissionPin[]): string[] {
  const deadline = new Map<string, number>();
  for (const m of missions) {
    const cutoff = firstIndexOfDay(m.unlockDay);
    for (const w of m.words) {
      if (!words.includes(w)) continue;
      deadline.set(w, Math.min(deadline.get(w) ?? Infinity, cutoff));
    }
  }
  const placed = new Set<string>();
  const result: string[] = [];
  let next = 0; // pointer into `words`
  const pending = () =>
    [...deadline.entries()]
      .filter(([w]) => !placed.has(w))
      .sort((a, b) => a[1] - b[1] || words.indexOf(a[0]) - words.indexOf(b[0]));

  while (result.length < words.length) {
    const i = result.length;
    const p = pending();
    // Tight if placing anything else now would make some pending word miss its deadline.
    const tight = p.some(([, d], k) => i + k + 1 >= d);
    let w: string;
    if (tight) {
      w = p[0]![0];
    } else {
      while (placed.has(words[next]!)) next++;
      w = words[next]!;
    }
    placed.add(w);
    result.push(w);
  }
  return result;
}

/**
 * First day for every character used by the words, plus their components
 * (recursively). A component's day is never later than any character that
 * uses it, so components are always introduced first.
 */
export function characterDays(
  wordDays: { word: string; day: number }[],
  componentsOf: (ch: string) => string[],
): Map<string, { day: number; componentOnly: boolean }> {
  const out = new Map<string, { day: number; componentOnly: boolean }>();
  const visit = (ch: string, day: number, componentOnly: boolean, depth: number) => {
    const prev = out.get(ch);
    if (prev && prev.day <= day && (componentOnly || !prev.componentOnly)) return;
    out.set(ch, {
      day: prev ? Math.min(prev.day, day) : day,
      componentOnly: prev ? prev.componentOnly && componentOnly : componentOnly,
    });
    if (depth > 6) return;
    for (const c of componentsOf(ch)) visit(c, day, true, depth + 1);
  };
  for (const { word, day } of [...wordDays].sort((a, b) => a.day - b.day)) {
    for (const ch of word) visit(ch, day, false, 0);
  }
  return out;
}

export { suggestedDay };
