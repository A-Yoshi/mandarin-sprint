import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useNow } from '../../app/useNow';
import { journeyNodes, REGIONS, type JourneyNode } from '../../srs/journey';
import { dailyGoalXp, STREAK_XP } from '../../srs/progress';
import { sustainableNewWords } from '../../srs/session';
import { useSettings } from '../../state/settings';
import { Card } from '../../ui/Card';
import { contentStatus, type ContentStatus } from '../missions/content';
import { useCourse } from '../missions/useCourse';
import styles from './journey.module.css';

const HEADER_H = 76;
const NODE_H = 92;
const pct = (x: number) => `${Math.round(x * 100)}%`;

interface Landmark {
  kind: 'mission' | 'reading';
  id: string;
  title: string;
  day: number;
  status: ContentStatus;
}

/** Horizontal position (percent) of a day's node on the winding path. */
const nodeX = (day: number) => 50 + 26 * Math.sin((day - 1) * 0.85);

export function JourneyPage() {
  const missions = useCourse('missions');
  const passages = useCourse('passages');
  const maxPerDay = useSettings((s) => s.newWordsPerDay);
  const minutes = useSettings((s) => s.sessionMinutes);
  const goalXp = dailyGoalXp(minutes);
  // Planned words per day at the pace the session length keeps up with.
  const perDay = Math.min(maxPerDay, sustainableNewWords(minutes));
  const now = useNow();
  const [selected, setSelected] = useState<number | null>(null);
  const todayRef = useRef<HTMLButtonElement>(null);

  const ready = missions.status === 'ready' && passages.status === 'ready';
  const map = useMemo(() => {
    if (missions.status !== 'ready' || passages.status !== 'ready') return null;
    const state = missions.state;
    const today = state.dayOf(now);
    const nodes = journeyNodes(state, today, perDay, missions.wordsById.size, goalXp);
    const landmarks: Landmark[] = [
      ...missions.items.map((m) => ({
        kind: 'mission' as const,
        id: m.id,
        title: m.title,
        day: m.unlockDay,
        status: contentStatus(m, state, 'mission'),
      })),
      ...passages.items.map((p) => ({
        kind: 'reading' as const,
        id: p.id,
        title: p.title,
        day: p.unlockDay,
        status: contentStatus(p, state, 'reading'),
      })),
    ];
    return { nodes, landmarks };
  }, [missions, passages, perDay, goalXp, now]);

  const current = map?.nodes.find((n) => n.status === 'today')?.day ?? null;
  useEffect(() => {
    if (ready) todayRef.current?.scrollIntoView?.({ block: 'center' });
  }, [ready]);

  const error =
    missions.status === 'error'
      ? missions.error
      : passages.status === 'error'
        ? passages.error
        : null;
  if (error) return <Card role="alert">Couldn’t load your journey. {error}</Card>;
  if (!map)
    return (
      <p aria-live="polite" style={{ color: 'var(--text-dim)' }}>
        Loading…
      </p>
    );

  // Layout: a header per region, then a row per day.
  const rows: { kind: 'region'; region: (typeof REGIONS)[number]; y: number }[] = [];
  const pos = new Map<number, number>();
  let y = 0;
  for (const region of REGIONS) {
    rows.push({ kind: 'region', region, y });
    y += HEADER_H;
    for (let d = region.from; d <= region.to; d++) {
      pos.set(d, y + NODE_H / 2);
      y += NODE_H;
    }
  }
  const height = y;
  const path = map.nodes
    .map((n, i) => {
      const x = nodeX(n.day);
      const ny = pos.get(n.day)!;
      if (i === 0) return `M${x},${ny}`;
      const py = pos.get(n.day - 1)!;
      const px = nodeX(n.day - 1);
      const mid = (py + ny) / 2;
      return `C${px},${mid} ${x},${mid} ${x},${ny}`;
    })
    .join('');
  const reached = map.nodes.filter((n) => n.status !== 'locked').at(-1)?.day ?? 1;
  const reachedPath = path.split('C').slice(0, reached).join('C');
  const show = map.nodes.find((n) => n.day === (selected ?? current ?? 1))!;
  const stars = map.nodes.reduce((a, n) => a + n.stars, 0);

  return (
    <div className={`${styles.page} anim-fade-in`}>
      <h1 style={{ fontSize: 'var(--text-2xl)', margin: 0 }}>Journey</h1>
      <p className={styles.dim} style={{ margin: 0 }}>
        {current !== null && current <= 30
          ? `Day ${current} of 30 · ${stars} of 90 stars`
          : `${stars} of 90 stars`}
        . ★ you studied · ★★ {STREAK_XP} XP (the streak counts) · ★★★ a full session, {goalXp} XP
        (in week 1, also the day’s test).
      </p>

      <DayDetail node={show} landmarks={map.landmarks.filter((l) => l.day === show.day)} />

      <div className={styles.map} style={{ height }}>
        <svg
          className={styles.path}
          viewBox={`0 0 100 ${height}`}
          preserveAspectRatio="none"
          width="100%"
          height={height}
          aria-hidden="true"
        >
          <path d={path} className={styles.road} vectorEffect="non-scaling-stroke" />
          <path d={reachedPath} className={styles.roadDone} vectorEffect="non-scaling-stroke" />
        </svg>

        {rows.map((r) => (
          <div key={r.region.name} className={styles.region} style={{ top: r.y }}>
            <h2>{r.region.name}</h2>
            <p>
              Days {r.region.from}–{r.region.to} · {r.region.blurb}
            </p>
          </div>
        ))}

        <ol className={styles.nodes}>
          {map.nodes.map((n) => {
            const x = nodeX(n.day);
            const marks = map.landmarks.filter((l) => l.day === n.day);
            return (
              <li key={n.day} style={{ top: pos.get(n.day)!, left: `${x}%` }}>
                <button
                  ref={n.status === 'today' ? todayRef : undefined}
                  type="button"
                  className={`${styles.node} ${styles[n.status]}`}
                  aria-pressed={show.day === n.day}
                  aria-current={n.status === 'today' ? 'date' : undefined}
                  aria-label={`Day ${n.day}, ${n.region}: ${nodeText(n)}`}
                  onClick={() => setSelected(n.day)}
                >
                  {n.day}
                </button>
                <span className={styles.stars} aria-hidden="true">
                  {n.status === 'locked' ? '' : '★'.repeat(n.stars) + '☆'.repeat(3 - n.stars)}
                </span>
                {marks.length > 0 && (
                  <span
                    className={`${styles.marks} ${x > 50 ? styles.marksLeft : styles.marksRight}`}
                  >
                    {marks.map((l) => (
                      <LandmarkLink key={l.id} l={l} />
                    ))}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

function nodeText(n: JourneyNode): string {
  if (n.status === 'locked') return 'not reached yet';
  if (n.status === 'missed') return 'no study';
  const s = `${n.stars} of 3 stars`;
  return n.status === 'today' ? `today, ${s} so far` : s;
}

function landmarkStatus(s: ContentStatus): string {
  if (s.best !== null) return `done ✓ ${pct(s.best)}`;
  if (s.unlocked) return 'ready';
  return `${s.learned}/${s.total} words`;
}

function LandmarkLink({ l }: { l: Landmark }) {
  const to = l.kind === 'mission' ? `/missions/${l.id}` : `/reading/${l.id}`;
  return (
    <Link
      to={to}
      className={`${styles.mark} ${l.status.unlocked ? styles.markReady : ''}`}
      aria-label={`${l.kind === 'mission' ? 'Mission' : 'Reading'}: ${l.title}, ${landmarkStatus(l.status)}`}
    >
      <span>
        <span aria-hidden="true">{l.kind === 'mission' ? '⚑' : '❖'}</span> {l.title}
      </span>
      <span className={styles.markStatus}>{landmarkStatus(l.status)}</span>
    </Link>
  );
}

function DayDetail({ node, landmarks }: { node: JourneyNode; landmarks: Landmark[] }) {
  return (
    <Card className={styles.detail} aria-live="polite">
      <p className={styles.eyebrow}>
        Day {node.day} · {node.region}
        {node.status !== 'locked' && (
          <span className={styles.detailStars} aria-label={`, ${node.stars} of 3 stars`}>
            {' '}
            {'★'.repeat(node.stars) + '☆'.repeat(3 - node.stars)}
          </span>
        )}
      </p>
      <p style={{ margin: 0 }}>
        {node.status === 'locked'
          ? 'Not reached yet. Each day opens as you go.'
          : `${node.xp} XP · ${node.wordsLearned} new word${node.wordsLearned === 1 ? '' : 's'}` +
            (node.wordsPlanned > 0 ? ` (plan: ${node.wordsPlanned})` : '') +
            (node.status === 'missed' ? ' · a day off' : '')}
      </p>
      {landmarks.length > 0 && (
        <p style={{ margin: 0 }}>
          Opens around here:{' '}
          {landmarks.map((l, i) => (
            <span key={l.id}>
              {i > 0 && ', '}
              <Link to={l.kind === 'mission' ? `/missions/${l.id}` : `/reading/${l.id}`}>
                {l.title}
              </Link>
            </span>
          ))}
        </p>
      )}
    </Card>
  );
}
