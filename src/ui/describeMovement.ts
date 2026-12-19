/** Plain-words description of a pitch movement, for screen readers. */
export function describeMovement(values: readonly number[]): string {
  if (values.length < 3) return 'too short to read';
  const n = values.length;
  const third = Math.max(1, Math.floor(n / 3));
  const avg = (a: readonly number[]) => a.reduce((s, x) => s + x, 0) / a.length;
  const a = avg(values.slice(0, third));
  const b = avg(values.slice(third, n - third));
  const c = avg(values.slice(n - third));
  const move = (from: number, to: number) =>
    to - from > 0.6 ? 'rises' : from - to > 0.6 ? 'falls' : 'stays level';
  const first = move(a, b);
  const second = move(b, c);
  const height = avg(values) > 3.5 ? 'high' : avg(values) < 2.5 ? 'low' : 'mid';
  return first === second ? `${height}, ${first}` : `${height}, ${first} then ${second}`;
}
