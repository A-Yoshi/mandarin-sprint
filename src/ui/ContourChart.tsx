import { resample } from '../audio/pitch';
import type { SyllableTarget } from '../lib/tones';
import { describeMovement } from './describeMovement';
import styles from './ContourChart.module.css';

export interface ContourPoint {
  /** Seconds. */
  t: number;
  /** Chao level (≈1–5), or null for silence. */
  v: number | null;
}

export interface ContourChartProps {
  targets: readonly SyllableTarget[];
  /** Your pitch, on the Chao scale. */
  user?: readonly ContourPoint[];
  /** 'fit' stretches your voiced span over the chart; 'live' scrolls by time. */
  mode?: 'fit' | 'live';
  /** Width of the live window in seconds. */
  windowS?: number;
  label?: string;
  className?: string;
}

const W = 320;
const H = 160;
const PAD = { l: 26, r: 10, t: 12, b: 12 };
const x0 = PAD.l;
const x1 = W - PAD.r;
const yOf = (v: number) => PAD.t + ((5.5 - v) / 5) * (H - PAD.t - PAD.b);

function smoothPath(pts: [number, number][]): string {
  if (!pts.length) return '';
  let d = `M${pts[0]![0].toFixed(1)},${pts[0]![1].toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const [px, py] = pts[i - 1]!;
    const [x, y] = pts[i]!;
    const mx = (px + x) / 2;
    d += ` Q${px.toFixed(1)},${py.toFixed(1)} ${mx.toFixed(1)},${((py + y) / 2).toFixed(1)}`;
  }
  const [lx, ly] = pts.at(-1)!;
  return `${d} L${lx.toFixed(1)},${ly.toFixed(1)}`;
}

/**
 * Target tone shapes (thick, tone-colored) with the learner's pitch on top.
 * Colors are paired with tone numbers, and an accessible description is given.
 */
export function ContourChart({
  targets,
  user = [],
  mode = 'fit',
  windowS = 3,
  label,
  className,
}: ContourChartProps) {
  const n = Math.max(1, targets.length);
  const slot = (x1 - x0) / n;
  const gap = n > 1 ? 10 : 0;

  // User line: split at silences.
  const voiced = user.filter((p) => p.v !== null);
  let tStart = 0;
  let tEnd = windowS;
  if (mode === 'fit' && voiced.length) {
    tStart = voiced[0]!.t;
    tEnd = Math.max(tStart + 0.05, voiced.at(-1)!.t);
  } else if (mode === 'live' && user.length) {
    tEnd = Math.max(windowS, user.at(-1)!.t);
    tStart = tEnd - windowS;
  }
  const xOfT = (t: number) => x0 + ((t - tStart) / (tEnd - tStart)) * (x1 - x0);
  const runs: [number, number][][] = [];
  let cur: [number, number][] = [];
  for (const p of user) {
    if (p.t < tStart - 0.01) continue;
    if (p.v === null) {
      if (cur.length) runs.push(cur);
      cur = [];
    } else cur.push([xOfT(p.t), yOf(p.v)]);
  }
  if (cur.length) runs.push(cur);

  const targetText = targets.map((t) => `tone ${t.spoken}`).join(' then ');
  const userText = voiced.length
    ? `Your pitch: ${describeMovement(voiced.map((p) => p.v!))}.`
    : 'No voice yet.';

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className={[styles.chart, className].filter(Boolean).join(' ')}
      role="img"
      aria-label={label ?? `Pitch chart. Target: ${targetText}. ${userText}`}
    >
      {[1, 2, 3, 4, 5].map((lvl) => (
        <g key={lvl}>
          <line x1={x0} x2={x1} y1={yOf(lvl)} y2={yOf(lvl)} className={styles.grid} />
          <text x={x0 - 8} y={yOf(lvl) + 4} className={styles.axis} textAnchor="end">
            {lvl}
          </text>
        </g>
      ))}
      {targets.map((t, i) => {
        const left = x0 + i * slot + gap / 2;
        const width = slot - gap;
        const pts = resample(t.shape, 16).map((v, k, arr): [number, number] => [
          left + (k / (arr.length - 1)) * width,
          yOf(v),
        ]);
        return (
          <g key={i}>
            <path
              d={smoothPath(pts)}
              className={styles.target}
              style={{ stroke: `var(--tone-${t.spoken})` }}
            />
            <text
              x={left + width / 2}
              y={H - 1}
              className={styles.toneNum}
              textAnchor="middle"
              style={{ fill: `var(--tone-${t.spoken})` }}
            >
              {t.spoken !== t.written ? `${t.written}→${t.spoken}` : t.spoken}
            </text>
          </g>
        );
      })}
      {runs.map((r, i) =>
        r.length === 1 ? (
          <circle key={i} cx={r[0]![0]} cy={r[0]![1]} r={2.5} className={styles.dot} />
        ) : (
          <polyline
            key={i}
            points={r.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')}
            className={styles.user}
          />
        ),
      )}
    </svg>
  );
}
