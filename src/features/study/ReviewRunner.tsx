import { useRef, useState } from 'react';
import { useHotkey } from '../../app/useHotkey';
import { sfx } from '../../audio/sfx';
import { tts } from '../../audio/tts';
import type { StudyDeck } from '../../srs/deck';
import { MAX_CARD_MS, type Rating } from '../../srs/events';
import { eventXp } from '../../srs/progress';
import { buildQueue, type QueueItem } from '../../srs/queue';
import { formatInterval, pickNext, previewIntervals, type CardFilter } from '../../srs/session';
import { useProgress } from '../../state/progress';
import { useSettings } from '../../state/settings';
import { dayEndFor, latestState, skippedTypes } from '../../state/study';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { Kbd } from '../../ui/Kbd';
import { toast } from '../../ui/toast';
import { CardView } from './CardView';
import { cardAudio } from './cardText';
import styles from './study.module.css';

export interface ReviewResult {
  reviewed: number;
  correct: number;
  xp: number;
}

export interface ReviewRunnerProps {
  deck: StudyDeck;
  filter?: CardFilter;
  /** Stop after this many ratings. */
  limit: number;
  onDone: (r: ReviewResult) => void;
}

const RATINGS: { rating: Rating; label: string; variant: 'secondary' | 'primary' }[] = [
  { rating: 1, label: 'Again', variant: 'secondary' },
  { rating: 2, label: 'Hard', variant: 'secondary' },
  { rating: 3, label: 'Good', variant: 'primary' },
  { rating: 4, label: 'Easy', variant: 'secondary' },
];

function nextItem(deck: StudyDeck, filter: CardFilter, avoid: string | null): QueueItem | null {
  const now = Date.now();
  const state = latestState(deck);
  const opts = { now, dayEnd: dayEndFor(state, now), skipTypes: skippedTypes() };
  return pickNext(buildQueue(state, opts), now, {
    avoid,
    filter,
  });
}

/**
 * Runs SRS cards one at a time: reveal, rate 1–4, undo with Z, bury or
 * suspend. Each rating is saved straight away.
 */
export function ReviewRunner({ deck, filter = 'all', limit, onDone }: ReviewRunnerProps) {
  const record = useProgress((s) => s.record);
  const undo = useProgress((s) => s.undo);
  const slowRate = useSettings((s) => s.slowRate);
  const [item, setItem] = useState<QueueItem | null>(() => nextItem(deck, filter, null));
  const [revealed, setRevealed] = useState(false);
  const [intervals, setIntervals] = useState<Record<Rating, number> | null>(null);
  const [shownAt, setShownAt] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [combo, setCombo] = useState(0);
  const [undoable, setUndoable] = useState(0);
  const tally = useRef<ReviewResult>({ reviewed: 0, correct: 0, xp: 0 });
  const history = useRef<{ eventId: string; cardId: string; correct: boolean; xp: number }[]>([]);
  const finished = useRef(false);

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    onDone({ ...tally.current });
  };

  const show = (next: QueueItem | null) => {
    if (!next) return finish();
    setItem(next);
    setRevealed(false);
    setIntervals(null);
    setShownAt(Date.now());
  };

  const reveal = () => {
    if (!item || revealed) return;
    const state = latestState(deck);
    const card = state.cards.get(item.card.spec.id) ?? item.card;
    setIntervals(previewIntervals(state.scheduler, card, Date.now()));
    setRevealed(true);
    sfx.play('reveal');
  };

  const rate = async (rating: Rating) => {
    if (!item || !revealed || busy) return;
    setBusy(true);
    const cardId = item.card.spec.id;
    const ms = Math.min(Date.now() - shownAt, MAX_CARD_MS);
    const e = await record({ type: 'review', cardId, rating, ms });
    const xp = eventXp(e);
    const correct = rating >= 3;
    history.current.push({ eventId: e.id, cardId, correct, xp });
    setUndoable(history.current.length);
    const t = tally.current;
    t.reviewed++;
    t.xp += xp;
    if (correct) t.correct++;
    const nextCombo = correct ? combo + 1 : 0;
    setCombo(nextCombo);
    if (correct) sfx.play(nextCombo >= 3 ? 'combo' : 'correct', { step: nextCombo });
    else sfx.play('tap');

    const after = latestState(deck).cards.get(cardId);
    if (after?.leech && !item.card.leech) {
      toast(
        'That card keeps slipping, so it’s been set aside as a leech. Try a memory hook from its characters, then unsuspend it in Stats.',
      );
    }
    setBusy(false);
    if (t.reviewed >= limit) return finish();
    show(nextItem(deck, filter, cardId));
  };

  const undoLast = async () => {
    if (busy) return;
    const last = history.current.pop();
    if (!last) return;
    setUndoable(history.current.length);
    setBusy(true);
    await undo(last.eventId);
    const t = tally.current;
    t.reviewed--;
    t.xp -= last.xp;
    if (last.correct) t.correct--;
    setCombo(0);
    const card = latestState(deck).cards.get(last.cardId);
    setBusy(false);
    if (card) show({ card, kind: 'review', due: Date.now() });
    toast('Undid the last rating.');
  };

  const setAside = async (type: 'bury' | 'suspend') => {
    if (!item || busy) return;
    setBusy(true);
    await record({ type, cardId: item.card.spec.id });
    setBusy(false);
    toast(type === 'bury' ? 'Buried until tomorrow.' : 'Suspended. Unsuspend it from Stats.');
    show(nextItem(deck, filter, item.card.spec.id));
  };

  const audio = item ? cardAudio(item.card, deck) : null;
  const play = (rate?: number) => audio && void tts.speak(audio, rate ? { rate } : {});

  useHotkey(' ', () => play());
  useHotkey(' ', () => play(slowRate), { shift: true });
  useHotkey('Enter', reveal, { enabled: !revealed });
  useHotkey('1', () => void rate(1), { enabled: revealed });
  useHotkey('2', () => void rate(2), { enabled: revealed });
  useHotkey('3', () => void rate(3), { enabled: revealed });
  useHotkey('4', () => void rate(4), { enabled: revealed });
  useHotkey('z', () => void undoLast());

  if (!item) {
    return (
      <Card className={styles.center}>
        <p className={styles.dim}>Nothing to review here right now.</p>
        <Button onClick={finish}>Continue</Button>
      </Card>
    );
  }

  return (
    <div className={styles.stack}>
      <Card raised>
        <CardView key={item.card.spec.id} card={item.card} deck={deck} revealed={revealed} />
      </Card>
      <div className={styles.actions}>
        {!revealed ? (
          <Button size="lg" block onClick={reveal}>
            Show answer <Kbd>Enter</Kbd>
          </Button>
        ) : (
          <div className={styles.ratings} role="group" aria-label="How well did you know it?">
            {RATINGS.map((r) => (
              <Button
                key={r.rating}
                variant={r.variant}
                className={styles.rate}
                disabled={busy}
                onClick={() => void rate(r.rating)}
                aria-label={`${r.label}${intervals ? `, next in ${formatInterval(intervals[r.rating])}` : ''} (${r.rating})`}
              >
                <span className={styles.rateLabel}>{r.label}</span>
                <span className={styles.rateMeta}>
                  {intervals ? formatInterval(intervals[r.rating]) : ''} · {r.rating}
                </span>
              </Button>
            ))}
          </div>
        )}
      </div>
      <div className={styles.tools}>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => void undoLast()}
          disabled={busy || undoable === 0}
        >
          Undo (Z)
        </Button>
        <Button variant="ghost" size="sm" onClick={() => void setAside('bury')} disabled={busy}>
          Bury till tomorrow
        </Button>
        <Button variant="ghost" size="sm" onClick={() => void setAside('suspend')} disabled={busy}>
          Suspend
        </Button>
        {combo >= 3 && (
          <span className={styles.note} role="status">
            {combo} in a row
          </span>
        )}
      </div>
    </div>
  );
}
