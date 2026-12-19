import { useMemo, useState } from 'react';
import { tts } from '../../audio/tts';
import type { PinyinChart } from '../../data/schema';
import { numberedToMarked, type Tone } from '../../lib/pinyin';
import { useSettings } from '../../state/settings';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Hanzi } from '../../ui/Hanzi';
import { DataGate } from './DataGate';
import chartStyles from './PinyinChartPage.module.css';
import styles from './practice.module.css';

export function PinyinChartPage() {
  return <DataGate>{(d) => <ChartView chart={d.pinyin} />}</DataGate>;
}

type Row = PinyinChart['syllables'][number];

function ChartView({ chart }: { chart: PinyinChart }) {
  const slowRate = useSettings((s) => s.slowRate);
  const [selected, setSelected] = useState<Row | null>(null);
  const grid = useMemo(() => {
    const m = new Map<string, Row>();
    for (const s of chart.syllables) m.set(`${s.initial}|${s.final}`, s);
    return m;
  }, [chart]);
  const finals = chart.finals.filter((f) => chart.initials.some((i) => grid.has(`${i}|${f}`)));

  const play = (row: Row, tone: Tone, rate = 1) => {
    const ch = row.tones[String(tone) as '1'];
    if (ch) void tts.speak(ch, { rate });
  };

  return (
    <div className={`${styles.stack} anim-fade-in`}>
      <h1 style={{ fontSize: 'var(--text-2xl)', margin: 0 }}>Pinyin chart</h1>
      <p className={styles.dim}>
        Every syllable of Mandarin: initials across, finals down. Pick a syllable, then play each
        tone. Each tone plays a real character read that way.
      </p>
      <Card className={chartStyles.panel} aria-live="polite">
        {selected ? (
          <div className={styles.stack}>
            <p className={styles.tileTitle} style={{ fontSize: 'var(--text-xl)' }}>
              {selected.syllable}
            </p>
            <div className={styles.row}>
              {([1, 2, 3, 4] as const).map((t) => {
                const ch = selected.tones[String(t) as '1'];
                return (
                  <Button
                    key={t}
                    variant="secondary"
                    disabled={!ch}
                    onClick={() => play(selected, t)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      play(selected, t, slowRate);
                    }}
                    aria-label={
                      ch
                        ? `Play ${numberedToMarked(`${selected.syllable}${t}`)} (${ch})`
                        : `No common character for tone ${t}`
                    }
                  >
                    <span style={{ color: `var(--tone-${t})`, fontWeight: 700 }}>
                      {numberedToMarked(`${selected.syllable}${t}`)}
                    </span>
                    {ch && <Hanzi text={ch} size="sm" />}
                  </Button>
                );
              })}
            </div>
          </div>
        ) : (
          <p className={styles.note}>Choose a syllable below.</p>
        )}
      </Card>
      <div className={chartStyles.scroll}>
        <table className={chartStyles.table}>
          <thead>
            <tr>
              <th scope="col">
                <span className="visually-hidden">Final</span>
              </th>
              {chart.initials.map((i) => (
                <th key={i || 'none'} scope="col">
                  {i || '–'}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {finals.map((f) => (
              <tr key={f}>
                <th scope="row">{f}</th>
                {chart.initials.map((i) => {
                  const row = grid.get(`${i}|${f}`);
                  return (
                    <td key={i || 'none'}>
                      {row && (
                        <button
                          type="button"
                          className={`${chartStyles.cell} ${selected === row ? chartStyles.active : ''}`}
                          aria-pressed={selected === row}
                          onClick={() => {
                            setSelected(row);
                            const first = ([1, 2, 3, 4] as const).find(
                              (t) => row.tones[String(t) as '1'],
                            );
                            if (first) play(row, first);
                          }}
                        >
                          {row.syllable}
                        </button>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
