import { useMemo } from 'react';
import { useNow } from '../../app/useNow';
import { useMandarinVoices, voiceInstallHelp } from '../../audio/useVoices';
import { PLAN } from '../../data/plan';
import { dailyGoalXp, STREAK_XP } from '../../srs/progress';
import { rememberedWords } from '../../srs/stats';
import { SESSION_LENGTHS, SECONDS } from '../../srs/session';
import { dayToIso } from '../../srs/time';
import { useSettings } from '../../state/settings';
import { todayNumbers, useStudy, type Today } from '../../state/study';
import { Button } from '../../ui/Button';
import { ButtonLink } from '../../ui/ButtonLink';
import { Card } from '../../ui/Card';
import { ProgressRing } from '../../ui/ProgressRing';
import { XPBar } from '../../ui/XPBar';
import { BootcampCard } from './BootcampCard';
import { ContentCard } from './ContentCard';
import { ExportReminder } from './ExportReminder';
import styles from './TodayPage.module.css';

export function TodayPage() {
  const voice = useMandarinVoices();
  const study = useStudy();
  const now = useNow();
  const perDay = useSettings((s) => s.newWordsPerDay);
  const goal = dailyGoalXp(useSettings((s) => s.sessionMinutes));
  const state = study.status === 'ready' ? study.state : null;
  const t = useMemo(() => (state ? todayNumbers(state, now, perDay) : null), [state, now, perDay]);
  const learnedTotal = state?.learned.size ?? 0;
  const remembered = useMemo(() => (state ? rememberedWords(state).size : 0), [state]);

  return (
    <div className={`${styles.page} anim-fade-in`}>
      <ExportReminder />
      {!voice.loading && voice.voices.length === 0 && (
        <Card className={styles.warn} role="alert">
          <strong>No Mandarin voice found.</strong>
          <p className={styles.dim}>
            {voice.supported
              ? voiceInstallHelp()
              : 'This browser has no speech support. Try Chrome or Edge.'}
          </p>
        </Card>
      )}

      {study.status === 'error' && (
        <Card role="alert">
          Couldn’t load the course data. Check your connection and reload. {study.error}
        </Card>
      )}

      {study.status === 'loading' ? (
        // Holds the page's height while the data loads, so nothing jumps.
        <div className={styles.loading} role="status">
          <span className="visually-hidden">Loading today…</span>
        </div>
      ) : (
        <>
          <SessionCard t={t} />

          {t && (
            <Card className={styles.stats} aria-label="Progress">
              <ProgressRing
                value={t.summary.todayXp / goal}
                label="Today’s goal progress"
                color="var(--primary)"
              >
                <span className={styles.ringText}>
                  {Math.min(t.summary.todayXp, goal)}
                  <span className={styles.ringSub}>/ {goal} XP</span>
                </span>
              </ProgressRing>
              <div className={styles.statText}>
                <dl className={styles.facts}>
                  <div>
                    <dt>Streak</dt>
                    <dd>
                      {t.summary.streak} day{t.summary.streak === 1 ? '' : 's'}
                      {t.summary.freezes > 0 && (
                        <span className={styles.sub}>
                          {' '}
                          · {t.summary.freezes} freeze{t.summary.freezes > 1 ? 's' : ''}
                        </span>
                      )}
                      {!t.summary.streakMet && (
                        <span className={styles.sub}>
                          {' '}
                          · {STREAK_XP - t.summary.todayXp} XP to count today
                        </span>
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>Words</dt>
                    <dd>
                      {learnedTotal} <span className={styles.sub}>· {remembered} remembered</span>
                    </dd>
                  </div>
                </dl>
                <XPBar
                  level={t.summary.level.level}
                  current={t.summary.level.into}
                  needed={t.summary.level.span}
                />
              </div>
            </Card>
          )}

          {state && <ContentCard state={state} />}

          {t && <Forecast t={t} />}

          <BootcampCard />
        </>
      )}
    </div>
  );
}

function SessionCard({ t }: { t: Today | null }) {
  const minutes = useSettings((s) => s.sessionMinutes);
  const update = useSettings((s) => s.update);
  const region = t && t.journeyDay <= PLAN.bootcampDays ? 'Sound Garden' : null;
  const nothingLeft = t !== null && t.cardsToday === 0 && t.newWords.remaining === 0;
  const estimate = t
    ? Math.ceil(
        (t.cardsToday * SECONDS.review +
          Math.min(t.newWords.remaining, 99) * (SECONDS.learn + SECONDS.review)) /
          60,
      )
    : null;

  return (
    <Card raised className={styles.hero} aria-labelledby="today-title">
      <p className={styles.eyebrow}>
        {t ? `Day ${t.journeyDay}${region ? ` · ${region}` : ` of ${PLAN.days}`}` : 'Today'}
      </p>
      <h1 id="today-title" className={styles.title}>
        {nothingLeft ? 'All done for today' : 'Today’s session'}
      </h1>
      {t ? (
        <dl className={styles.counts}>
          <div>
            <dt>Cards due</dt>
            <dd>{t.cardsToday}</dd>
          </div>
          <div>
            <dt>New words left</dt>
            <dd>{t.newWords.remaining}</dd>
          </div>
          <div>
            <dt>Time for all</dt>
            <dd>
              {estimate}
              <span className={styles.sub}> min</span>
            </dd>
          </div>
        </dl>
      ) : (
        <p className={styles.dim} aria-live="polite">
          Loading your progress…
        </p>
      )}
      {t?.newWords.reason === 'reduced' && (
        <p className={styles.note}>
          Lots of reviews are due, so today’s new words are halved to {t.newWords.limit}.
        </p>
      )}
      {t?.newWords.reason === 'paused' && (
        <p className={styles.note}>
          Over 300 reviews are due, so new words are paused until the backlog drops.
        </p>
      )}
      {t?.newWords.reason === 'bootcamp' && t.learnedToday === 0 && (
        <p className={styles.note}>
          Bootcamp week: {t.newWords.limit} new words a day while you learn the sounds.
        </p>
      )}

      <div className={styles.lengths} role="radiogroup" aria-label="Session length">
        {SESSION_LENGTHS.map((m) => (
          <Button
            key={m}
            size="sm"
            variant={m === minutes ? 'primary' : 'secondary'}
            role="radio"
            aria-checked={m === minutes}
            onClick={() => update({ sessionMinutes: m })}
          >
            {m} min
          </Button>
        ))}
      </div>
      <ButtonLink to="/session?mode=today" size="lg" block>
        {nothingLeft ? 'Practise anyway' : 'Start today'}
      </ButtonLink>
      <div className={styles.quick}>
        <ButtonLink to="/session?mode=reviews" variant="ghost" size="sm">
          Just reviews{t ? ` (${t.cardsToday})` : ''}
        </ButtonLink>
        <ButtonLink to="/session?mode=listening" variant="ghost" size="sm">
          Just listening{t ? ` (${t.listeningToday})` : ''}
        </ButtonLink>
      </div>
    </Card>
  );
}

const WEEKDAY = new Intl.DateTimeFormat(undefined, { weekday: 'short', timeZone: 'UTC' });

function Forecast({ t }: { t: Today }) {
  const max = Math.max(1, ...t.forecast.map((d) => d.reviews + d.unlocking));
  return (
    <Card aria-labelledby="forecast-title">
      <h2 id="forecast-title" className={styles.cardTitle}>
        Next 7 days
      </h2>
      <p className={styles.note}>
        Reviews already scheduled, plus cards that unlock from words you know. New words you learn
        will add to this.
      </p>
      <ol className={styles.forecast}>
        {t.forecast.map((d, i) => {
          const total = d.reviews + d.unlocking;
          const label = i === 0 ? 'Today' : WEEKDAY.format(new Date(dayToIso(d.day)));
          return (
            <li key={d.day} aria-label={`${label}: ${d.reviews} reviews, ${d.unlocking} unlocking`}>
              <span className={styles.barNum} aria-hidden="true">
                {total}
              </span>
              <span className={styles.barTrack} aria-hidden="true">
                <span
                  className={styles.barUnlock}
                  style={{ height: `${(d.unlocking / max) * 100}%` }}
                />
                <span className={styles.bar} style={{ height: `${(d.reviews / max) * 100}%` }} />
              </span>
              <span className={styles.barDay} aria-hidden="true">
                {label}
              </span>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}
