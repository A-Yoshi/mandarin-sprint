/**
 * Small accessible SVG charts: one data color, recessive grid, hover and
 * keyboard tooltips (arrow keys move between points), and a table view.
 */
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import styles from './charts.module.css';

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(320);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setWidth(Math.max(200, el.clientWidth));
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Clean axis maximum: 1, 2, 2.5 or 5 times a power of ten. */
function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

const fmt = (n: number) => (Number.isInteger(n) ? n.toLocaleString('en') : n.toFixed(1));

/** Column top with 4px rounded corners, square at the baseline. */
function columnPath(x: number, y: number, w: number, h: number): string {
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}

interface Frame {
  title: string;
  /** Unit for tooltips and the table, e.g. "min". */
  unit: string;
  height?: number;
  /** Headers for the table view. */
  columns: [string, ...string[]];
}

function useActive(count: number) {
  const [active, setActive] = useState<number | null>(null);
  const onKeyDown = (e: KeyboardEvent) => {
    if (!count) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const d = e.key === 'ArrowRight' ? 1 : -1;
      setActive((a) =>
        a === null ? (d > 0 ? 0 : count - 1) : Math.max(0, Math.min(count - 1, a + d)),
      );
    } else if (e.key === 'Escape') setActive(null);
  };
  return { active, setActive, onKeyDown };
}

function Shell({
  frame,
  summary,
  rows,
  tooltip,
  children,
  containerRef,
  onKeyDown,
  onBlur,
}: {
  frame: Frame;
  summary: string;
  rows: ReactNode[][];
  tooltip: { x: number; content: ReactNode } | null;
  children: ReactNode;
  containerRef: React.RefObject<HTMLDivElement>;
  onKeyDown: (e: KeyboardEvent) => void;
  onBlur: () => void;
}) {
  const id = useId();
  return (
    <figure className={styles.figure}>
      <figcaption className={styles.caption}>{frame.title}</figcaption>
      {/* A focusable chart: arrow keys step through the values, read out by the live region. */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
      <div
        ref={containerRef}
        className={styles.plot}
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        role="application"
        aria-roledescription="chart"
        aria-label={`${frame.title}. ${summary} Use the arrow keys to read each value.`}
        aria-describedby={`${id}-live`}
        onKeyDown={onKeyDown}
        onBlur={onBlur}
      >
        {children}
        {tooltip && (
          <div className={styles.tooltip} style={{ left: tooltip.x }} aria-hidden="true">
            {tooltip.content}
          </div>
        )}
        <span id={`${id}-live`} className="visually-hidden" aria-live="polite">
          {tooltip ? textOf(tooltip.content) : ''}
        </span>
      </div>
      <details className={styles.table}>
        <summary>Show as a table</summary>
        <table>
          <thead>
            <tr>
              {frame.columns.map((c) => (
                <th key={c} scope="col">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {r.map((c, j) =>
                  j === 0 ? (
                    <th key={j} scope="row">
                      {c}
                    </th>
                  ) : (
                    <td key={j}>{c}</td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

/** Plain text of tooltip content (for the live region). */
function textOf(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join(' ');
  if (typeof node === 'object' && 'props' in node)
    return textOf((node.props as { children?: ReactNode }).children);
  return '';
}

const PAD = { top: 12, right: 12, bottom: 22, left: 34 };

function YAxis({ max, height, width }: { max: number; height: number; width: number }) {
  const ticks = [0, max / 2, max];
  const plotH = height - PAD.top - PAD.bottom;
  return (
    <g aria-hidden="true">
      {ticks.map((t) => {
        const y = PAD.top + plotH - (t / max) * plotH;
        return (
          <g key={t}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y} y2={y} className={styles.grid} />
            <text x={PAD.left - 6} y={y} className={styles.tick} textAnchor="end" dy="0.32em">
              {fmt(t)}
            </text>
          </g>
        );
      })}
    </g>
  );
}

export interface ColumnDatum {
  label: string;
  /** Short label under the column (every few columns get one). */
  short?: string;
  value: number;
}

/** Single-series column chart. */
export function ColumnChart({ data, ...frame }: Frame & { data: ColumnDatum[] }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const { active, setActive, onKeyDown } = useActive(data.length);
  const height = frame.height ?? 160;
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
  const plotW = width - PAD.left - PAD.right;
  const plotH = height - PAD.top - PAD.bottom;
  const slot = plotW / Math.max(1, data.length);
  const barW = Math.min(24, Math.max(2, slot - 2));
  const labelEvery = Math.ceil(data.length / Math.max(1, Math.floor(plotW / 52)));
  const total = data.reduce((a, d) => a + d.value, 0);
  const a = active !== null ? data[active] : null;

  return (
    <Shell
      frame={frame}
      summary={`${data.length} values, total ${fmt(total)} ${frame.unit}.`}
      rows={data.map((d) => [d.label, `${fmt(d.value)} ${frame.unit}`])}
      tooltip={
        a
          ? {
              x: PAD.left + slot * active! + slot / 2,
              content: (
                <>
                  <strong>
                    {fmt(a.value)} {frame.unit}
                  </strong>{' '}
                  <span>{a.label}</span>
                </>
              ),
            }
          : null
      }
      containerRef={ref}
      onKeyDown={onKeyDown}
      onBlur={() => setActive(null)}
    >
      <svg width={width} height={height} aria-hidden="true" onPointerLeave={() => setActive(null)}>
        <YAxis max={max} height={height} width={width} />
        {data.map((d, i) => {
          const h = (d.value / max) * plotH;
          const x = PAD.left + slot * i + (slot - barW) / 2;
          return (
            <g key={i} onPointerEnter={() => setActive(i)}>
              <rect
                x={PAD.left + slot * i}
                y={PAD.top}
                width={slot}
                height={plotH}
                fill="transparent"
              />
              {h > 0 && (
                <path
                  d={columnPath(x, PAD.top + plotH - h, barW, h)}
                  className={`${styles.bar} ${active === i ? styles.barActive : ''}`}
                />
              )}
              {(data.length - 1 - i) % labelEvery === 0 && (
                <text
                  x={PAD.left + slot * i + slot / 2}
                  y={height - 6}
                  className={styles.tick}
                  textAnchor="middle"
                >
                  {d.short ?? d.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </Shell>
  );
}

/**
 * A cumulative line (drawn up to `values.length`) against a dashed reference
 * line covering every x (e.g. the plan).
 */
export function LineWithTarget({
  xs,
  values,
  target,
  valueName,
  targetName,
  ...frame
}: Frame & {
  /** Labels for every x. */
  xs: string[];
  values: number[];
  target: number[];
  valueName: string;
  targetName: string;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const { active, setActive, onKeyDown } = useActive(xs.length);
  const height = frame.height ?? 200;
  const max = niceMax(Math.max(1, ...values, ...target));
  const plotW = width - PAD.left - PAD.right - 44; // room for end labels
  const plotH = height - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (xs.length > 1 ? (i / (xs.length - 1)) * plotW : 0);
  const y = (v: number) => PAD.top + plotH - (v / max) * plotH;
  const line = (vs: number[]) => vs.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join('');
  const last = values.length - 1;
  const labelEvery = Math.ceil(xs.length / Math.max(1, Math.floor(plotW / 48)));

  const pick = (clientX: number) => {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    const i = Math.round(((clientX - box.left - PAD.left) / plotW) * (xs.length - 1));
    setActive(Math.max(0, Math.min(xs.length - 1, i)));
  };

  return (
    <Shell
      frame={frame}
      summary={
        last >= 0
          ? `${valueName}: ${fmt(values[last]!)} by ${xs[last]}. ${targetName}: ${fmt(target[last]!)} by then, ${fmt(target.at(-1)!)} by ${xs.at(-1)}.`
          : `Nothing yet. ${targetName}: ${fmt(target.at(-1) ?? 0)} by ${xs.at(-1)}.`
      }
      rows={xs.map((label, i) => [label, i <= last ? fmt(values[i]!) : '–', fmt(target[i] ?? 0)])}
      tooltip={
        active !== null
          ? {
              x: x(active),
              content: (
                <>
                  <span className={styles.ttHead}>{xs[active]}</span>
                  {active <= last && (
                    <span className={styles.ttRow}>
                      <i className={styles.keyLine} />
                      <strong>{fmt(values[active]!)}</strong> {valueName}
                    </span>
                  )}
                  <span className={styles.ttRow}>
                    <i className={styles.keyDash} />
                    <strong>{fmt(target[active] ?? 0)}</strong> {targetName}
                  </span>
                </>
              ),
            }
          : null
      }
      containerRef={ref}
      onKeyDown={onKeyDown}
      onBlur={() => setActive(null)}
    >
      <svg
        width={width}
        height={height}
        aria-hidden="true"
        onPointerMove={(e) => pick(e.clientX)}
        onPointerLeave={() => setActive(null)}
      >
        <YAxis max={max} height={height} width={width - 44} />
        {xs.map(
          (l, i) =>
            (xs.length - 1 - i) % labelEvery === 0 && (
              <text key={i} x={x(i)} y={height - 6} className={styles.tick} textAnchor="middle">
                {l}
              </text>
            ),
        )}
        <path d={line(target)} className={styles.ref} />
        <text
          x={x(xs.length - 1) + 6}
          y={y(target.at(-1) ?? 0)}
          className={styles.endLabel}
          dy="0.32em"
        >
          {targetName} {fmt(target.at(-1) ?? 0)}
        </text>
        {last >= 0 && (
          <>
            <path
              d={`${line(values)}L${x(last)},${y(0)}L${x(0)},${y(0)}Z`}
              className={styles.wash}
            />
            <path d={line(values)} className={styles.line} />
            <circle cx={x(last)} cy={y(values[last]!)} r={4} className={styles.dot} />
            <text
              x={x(last)}
              y={y(values[last]!) - 10}
              className={styles.endLabel}
              textAnchor={last === xs.length - 1 ? 'end' : 'middle'}
            >
              {fmt(values[last]!)}
            </text>
          </>
        )}
        {active !== null && (
          <line
            x1={x(active)}
            x2={x(active)}
            y1={PAD.top}
            y2={PAD.top + plotH}
            className={styles.crosshair}
          />
        )}
      </svg>
    </Shell>
  );
}

export interface BarItem {
  label: ReactNode;
  /** 0..1 */
  share: number;
  value: string;
  note?: string;
}

/** Horizontal bars with the value at the tip; plain HTML, every value visible. */
export function BarList({ items, label }: { items: BarItem[]; label: string }) {
  return (
    <ul className={styles.barList} aria-label={label}>
      {items.map((it, i) => (
        <li key={i}>
          <span className={styles.barLabel}>{it.label}</span>
          <span className={styles.barTrack} aria-hidden="true">
            <span
              className={styles.barFill}
              style={{ width: `${Math.max(0, Math.min(1, it.share)) * 100}%` }}
            />
          </span>
          <span className={styles.barValue}>
            {it.value}
            {it.note && <span className={styles.barNote}> {it.note}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}
