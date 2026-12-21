import { useMemo } from 'react';
import { PLAN } from '../../data/plan';
import type { Word } from '../../data/schema';
import { patternKey, TONE_PAIRS } from '../../lib/tones';
import type { AchievementStatus } from '../../srs/achievements';
import type { CardType } from '../../srs/cards';
import { toneAccuracy, weakest } from '../../srs/practice';
import { forecast } from '../../srs/queue';
import { sustainableNewWords } from '../../srs/session';
import {
  learnedByDay,
  minutesByDay,
  plannedWords,
  retentionByType,
  weakestWords,
} from '../../srs/stats';
import { dayToIso } from '../../srs/time';
import { knownCharacters, useRewards } from '../../state/rewards';
import { useSettings } from '../../state/settings';
import { skippedTypes } from '../../state/study';
import { Card } from '../../ui/Card';
import { BarList, ColumnChart, LineWithTarget } from '../../ui/charts';
import { Pinyin } from '../../ui/Pinyin';
import { XPBar } from '../../ui/XPBar';
import styles from './stats.module.css';

const DATE = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});
const dateOf = (day: number) => DATE.format(new Date(dayToIso(day)));
const pct = (x: number) => `${Math.round(x * 100)}%`;

const TYPE_NAMES: Record<CardType, string> = {
  recognition: 'Word → meaning',
  listening: 'Listening',
  sentence: 'Sentences',
  production: 'Meaning → word',
  writing: 'Writing',
};

export function StatsPage() {
  const r = useRewards();
  const perDay = useSettings((s) => s.newWordsPerDay);
  const minutesSetting = useSettings((s) => s.sessionMinutes);
  const pace = Math.min(perDay, sustainableNewWords(minutesSetting));
  const retention = useSettings((s) => s.targetRetention);

  const data = useMemo(() => {
    if (r.status !== 'ready') return null;
    const { state, today, wordsById } = r;
    const current = state.startDay === null ? 1 : today - state.startDay + 1;
    const days = Math.max(PLAN.days, current);
    const learned = learnedByDay(state, days).slice(0, current);
    const target = Array.from({ length: days }, (_, i) =>
      plannedWords(i + 1, pace, wordsById.size),
    );
    const minutes = minutesByDay(state.effective, state.dayOf);
    const recent = Array.from({ length: 14 }, (_, i) => today - 13 + i);
    const totalMinutes = [...minutes.values()].reduce((a, b) => a + b, 0);
    const tones = toneAccuracy(state.effective);
    return {
      days,
      learned,
      target,
      time: recent.map((d) => ({
        label: d === today ? 'Today' : dateOf(d),
        short: d === today ? 'Today' : dateOf(d),
        value: Math.round(minutes.get(d) ?? 0),
      })),
      totalMinutes,
      retention: retentionByType(state),
      tones,
      weakPairs: weakest(
        new Map(
          TONE_PAIRS.map((p) => patternKey(p)).flatMap((k) =>
            tones.has(k) ? [[k, tones.get(k)!]] : [],
          ),
        ),
        3,
      ),
      weakWords: weakestWords(state),
      forecast: forecast(state, today, 14, skippedTypes()).map((f, i) => ({
        label: i === 0 ? 'Today' : dateOf(f.day),
        short: i === 0 ? 'Today' : dateOf(f.day),
        value: f.reviews + f.unlocking,
      })),
      characters: knownCharacters(state, wordsById).size,
    };
  }, [r, pace]);

  if (r.status === 'error') return <Card role="alert">Couldn’t load your stats. {r.error}</Card>;
  if (r.status !== 'ready' || !data)
    return (
      <p aria-live="polite" className={styles.dim}>
        Loading…
      </p>
    );

  const { summary, input, achievements, wordsById } = r;
  const earned = achievements.filter((a) => a.earned).length;

  return (
    <div className={`${styles.page} anim-fade-in`}>
      <h1 style={{ fontSize: 'var(--text-2xl)', margin: 0 }}>Stats</h1>

      <Card>
        <dl className={styles.tiles}>
          <Tile label="Words learned" value={input.wordsLearned} of={input.totalWords} />
          <Tile label="Words remembered" value={input.wordsRemembered} />
          <Tile label="Characters known" value={data.characters} />
          <Tile
            label="Level"
            value={summary.level.level}
            sub={`${summary.totalXp.toLocaleString('en')} XP`}
          />
          <Tile label="Streak" value={summary.streak} sub={`best ${summary.bestStreak}`} />
          <Tile label="Time studied" value={`≈ ${formatMinutes(data.totalMinutes)}`} />
          <Tile label="Missions" value={input.missionsDone} of={input.missionsTotal} />
          <Tile label="Reading" value={input.passagesDone} of={input.passagesTotal} />
          <Tile label="Achievements" value={earned} of={achievements.length} />
        </dl>
        <XPBar
          level={summary.level.level}
          current={summary.level.into}
          needed={summary.level.span}
        />
      </Card>

      <Card>
        <LineWithTarget
          title="Words learned"
          unit="words"
          columns={['Day', 'Learned', 'Your pace']}
          xs={Array.from({ length: data.days }, (_, i) => `Day ${i + 1}`)}
          values={data.learned}
          target={data.target}
          valueName="learned"
          targetName="Your pace"
        />
        <p className={styles.note}>
          The dashed line is {pace} new words a day after the bootcamp week: what {minutesSetting}
          -minute sessions keep up with
          {pace < perDay ? ` (your setting allows ${perDay})` : ''}. That’s about{' '}
          {plannedWords(PLAN.days, pace, wordsById.size)} words by day {PLAN.days}.{' '}
          <strong>Remembered</strong> counts words you recalled on a later day and haven’t forgotten
          since.
        </p>
      </Card>

      <Card>
        <ColumnChart
          title="Minutes studied, last 14 days"
          unit="min"
          columns={['Day', 'Minutes']}
          data={data.time}
        />
        <p className={styles.note}>
          Reviews and mission and reading runs are timed; other practice is estimated.
        </p>
      </Card>

      <Card className={styles.section}>
        <h2>How much you remember</h2>
        {data.retention.length ? (
          <>
            <BarList
              label="Share of reviews remembered, by card type"
              items={data.retention.map((x) => ({
                label: TYPE_NAMES[x.type],
                share: x.passed / x.total,
                value: pct(x.passed / x.total),
                note: `of ${x.total}`,
              }))}
            />
            <p className={styles.note}>
              Reviews made a day or more after the last one that weren’t rated “Again”. Your target
              is {pct(retention)}; well below it on one type means those cards need more attention.
            </p>
          </>
        ) : (
          <p className={styles.dim}>Shows up after your first reviews on a later day.</p>
        )}
      </Card>

      <Card className={styles.section}>
        <h2>Tones</h2>
        {data.tones.size ? (
          <>
            <BarList
              label="Accuracy by tone"
              items={(['1', '2', '3', '4'] as const).map((t) => {
                const a = data.tones.get(t);
                return {
                  label: `Tone ${t}`,
                  share: a ? a.correct / a.total : 0,
                  value: a ? pct(a.correct / a.total) : '–',
                  note: a ? `of ${a.total}` : undefined,
                };
              })}
            />
            {data.weakPairs.length > 0 && (
              <>
                <h3>Weakest tone pairs</h3>
                <BarList
                  label="Weakest tone pairs"
                  items={data.weakPairs.map((p) => ({
                    label: `Tones ${p.key.replace('-', ' + ').replace('5', 'neutral')}`,
                    share: p.rate,
                    value: pct(p.rate),
                    note: `of ${p.total}`,
                  }))}
                />
              </>
            )}
          </>
        ) : (
          <p className={styles.dim}>Do a tone drill or bootcamp test to see your tone accuracy.</p>
        )}
      </Card>

      <Card className={styles.section}>
        <h2>Words you forget most</h2>
        {data.weakWords.length ? (
          <ul className={styles.words}>
            {data.weakWords.map((w) => (
              <WeakWordRow
                key={w.wordId}
                word={wordsById.get(w.wordId)}
                lapses={w.lapses}
                leech={w.leech}
              />
            ))}
          </ul>
        ) : (
          <p className={styles.dim}>None yet: no word has been forgotten twice.</p>
        )}
      </Card>

      <Card>
        <ColumnChart
          title="Cards coming up, next 14 days"
          unit="cards"
          columns={['Day', 'Cards']}
          data={data.forecast}
        />
        <p className={styles.note}>
          Reviews already scheduled plus cards unlocking from words you know. New words add to this.
        </p>
      </Card>

      <Card className={styles.section}>
        <h2>
          Achievements{' '}
          <span className={styles.dim} style={{ fontSize: 'var(--text-md)' }}>
            {earned} of {achievements.length}
          </span>
        </h2>
        <ul className={styles.badges}>
          {achievements.map((a) => (
            <Badge key={a.achievement.id} a={a} />
          ))}
        </ul>
      </Card>
    </div>
  );
}

function formatMinutes(m: number): string {
  if (m < 60) return `${Math.round(m)} min`;
  const h = Math.floor(m / 60);
  return `${h} h ${Math.round(m - h * 60)} min`;
}

function Tile({
  label,
  value,
  of,
  sub,
}: {
  label: string;
  value: number | string;
  of?: number;
  sub?: string;
}) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        {typeof value === 'number' ? value.toLocaleString('en') : value}
        {of !== undefined && <span className={styles.sub}> / {of.toLocaleString('en')}</span>}
        {sub && <span className={styles.sub}> {sub}</span>}
      </dd>
    </div>
  );
}

function WeakWordRow({ word, lapses, leech }: { word?: Word; lapses: number; leech: boolean }) {
  if (!word) return null;
  return (
    <li>
      <span lang="zh-Hans" className={styles.hanzi}>
        {word.simplified}
      </span>
      <Pinyin text={word.pinyin} />
      <span className={styles.dim}>{word.glosses[0]}</span>
      <span className={styles.lapses}>
        forgotten {lapses}×{leech && <span className={styles.badgeTag}>paused</span>}
      </span>
    </li>
  );
}

function Badge({ a }: { a: AchievementStatus }) {
  return (
    <li className={a.earned ? styles.earned : styles.unearned}>
      <span className={styles.badgeIcon} aria-hidden="true">
        {a.earned ? '★' : '☆'}
      </span>
      <span>
        <strong>{a.achievement.title}</strong>
        <span className="visually-hidden">{a.earned ? ' (earned)' : ' (not yet)'}</span>
        <br />
        <span className={styles.dim}>{a.achievement.description}</span>
        {!a.earned && a.target > 1 && (
          <span className={styles.badgeProgress}>
            <span className={styles.progressTrack} aria-hidden="true">
              <span style={{ width: pct(a.progress / a.target) }} />
            </span>
            {a.progress.toLocaleString('en')} / {a.target.toLocaleString('en')}
          </span>
        )}
      </span>
    </li>
  );
}
