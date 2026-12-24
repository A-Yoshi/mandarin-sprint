# Decisions

Short entries: decision, why, alternatives.

## 2026-12-09: Learner settings

- **Decision:** plan option (b): steady ~33 new words/day after the week-1
  bootcamp, ~850–900 words in 30 days. Simplified characters only. Dark theme
  by default.
- **Why:** keeps the daily review load manageable.
- **Alternatives:** ~1,000 words with ~38–40/day after week 1 (kept as a setting).

## 2026-12-09: Feedback colors never reuse tone colors

- **Decision:** tones are red/orange/green/blue/grey; "correct" is a gold glow
  with a ✓, "wrong" is neutral grey with a ✕ and a shake; the primary accent
  is violet (#8b7bff), not red.
- **Why:** a green tone-3 word must not look "correct" and a red tone-1 word
  must not look "wrong". Feedback never relies on color alone.
- **Alternatives:** green/red feedback (rejected: clashes with tone colors).

## 2026-12-09: ESLint 9, not 10

- **Decision:** pin `eslint@^9`.
- **Why:** `eslint-plugin-jsx-a11y` 6.10 does not yet declare ESLint 10 support.
- **Alternatives:** ESLint 10 with `--legacy-peer-deps` (rejected: fragile).

## 2026-12-09: Base path from the environment

- **Decision:** `vite.config.ts` reads `VITE_BASE`; the deploy workflow sets it to
  `/<repo-name>/`; locally it is `/`.
- **Why:** works for any repo name and keeps local dev at the root.
- **Alternatives:** hard-coding the repo name.

## 2026-12-09: Hash router (planned, phase 1)

- **Decision:** use hash-based routing; the deploy also copies `index.html` to `404.html`.
- **Why:** GitHub Pages has no server-side rewrites, so deep links must not 404.

## 2026-12-09: Event log as the source of truth (planned, phase 3)

- **Decision:** store an append-only event log in IndexedDB; XP, streaks and
  stats are derived from it.
- **Why:** import/export and later features can recompute everything without
  resetting progress.

## 2026-12-09: License findings

- Make Me a Hanzi `dictionary.txt` is LGPL-3.0-or-later (not Arphic);
  `graphics.txt` and hanzi-writer-data are Arphic Public License.
- complete-hsk-vocabulary is MIT but bundles CC-CEDICT definitions; only its
  HSK level tags are used.
- CC-CEDICT, Tatoeba and SUBTLEX-CH could not be checked yet: their hosts
  (mdbg.net, tatoeba.org, ugent.be) are blocked in the build environment.

## 2026-12-16: Settings in localStorage, progress in IndexedDB

- **Decision:** small preferences (theme, volumes, voice) persist to localStorage
  via Zustand; learning progress will use IndexedDB (phase 3).
- **Why:** settings are tiny and needed synchronously at startup.

## 2026-12-16: Private repo for now

- **Decision:** the GitHub repo was created private (the build session can only
  create private repos). The Pages deploy workflow skips itself while the repo
  is private.
- **Why:** free GitHub Pages needs a public repo. Make the repo public
  (Settings → General → Danger zone → Change visibility) to turn deploys on.

## 2026-12-16: Motion library

- **Decision:** use `motion` (the current name of Framer Motion), with
  `MotionConfig reducedMotion="user"`.

## 2026-12-16: `--text-faint` raised for contrast

- **Decision:** faint text is #8f93b8 (dark) / #5c6080 (light) so it passes
  4.5:1 on every surface. Caught by axe in the e2e tests.

## 2026-12-16: Word list size and plan

- **Decision:** build 1,000 words; the default plan teaches 850 in 30 days
  (13/day in week 1, then 33/day). Words 851–1,000 are bonus.

## 2026-12-16: Reading choice for polyphonic words

- **Decision:** a hand-made table (`scripts/config/readings.ts`) for common
  polyphonic words, neutral tone for particles by part of speech, otherwise the
  CC-CEDICT reading with the most senses.
- **Why:** neither HSK nor SUBTLEX-CH orders readings by frequency (both are
  alphabetical), so 行 came out as háng and 吗 as má.

## 2026-12-16: SUBTLEX-CH duplicate rows are merged

- **Why:** 381 words (你, 了, 这…) have a second small row; keeping the last one
  ranked 你 at 3,362 instead of 3.

## 2026-12-16: Proper nouns allowed for core words

- **Decision:** CC-CEDICT entries with capitalized pinyin are names and are skipped,
  except for HSK 1–4 and mission words (中国, 中文, 微信).

## 2026-12-16: Mission words scheduled by deadline

- **Decision:** earliest-deadline-first scheduling over the frequency order.
- **Why:** inserting late words before the cutoff pushed the mission's own
  on-time words past it.

## 2026-12-16: Stroke data copied at build time

- **Decision:** `prebuild` copies the ~950 needed files from `hanzi-writer-data`
  into `public/data/strokes/` (gitignored), named by code point.
- **Why:** keeps 4 MB of generated files out of git; CI has node_modules.

## 2026-12-16: Generated sentences wait for the word-list review

- **Decision:** no generated sentences yet. The ~130 words without a real sentence
  get generated (unreviewed) sentences after the word list is frozen.

## 2026-12-16: Same-day example sentences

- **Decision:** a word may also use sentences whose words are all taught on its
  day or earlier (not only sentences it introduces).
- **Why:** a day's words are learned together; otherwise the first ~30 words
  (的, 我, 你…) could never have a sentence.

## 2026-12-16: Progress is an event log

- **Decision:** IndexedDB stores the list of actions (learned, review, undo,
  suspend, bury, activity), not card states. Card states, XP and streaks are
  derived by replaying the log with FSRS.
- **Why:**
  - Undo is just another event.
  - Import/export is one array.
  - A scheduler change or bug fix can recompute every card without losing data.
  - Later phases add event types without migrating old ones.
- **Cost:** replaying ~10k events on load takes milliseconds. A cache can come
  later if needed.

## 2026-12-16: Sibling cards and card delays

- **Decision:** a word's recognition, listening, production and writing cards
  form one sibling group: at most one is shown per study day.
- **Sentence cards are their own group.** They test a different skill (reading
  a whole sentence), and one sentence can contain many words.
- **The first sentence card starts the day after the word is learned,** because
  the learn screen already shows the sentence. So learn day only adds the
  recognition card.
- **Delays:** listening +1 day, production +3, writing +4, second sentence +6.
  This keeps the daily load of new cards near 1 card per word on any day.

## 2026-12-16: Study day rolls over at 4 am

- **Decision:** a study day runs 4 am to 4 am local time, as in Anki.
- **Why:** a 1 am session shouldn't break the streak or count as tomorrow.
  Times are computed with the device's offset at each event, so travel and DST
  changes just shift the boundary.

## 2026-12-16: Leeches, throttle and streak freezes

- **Leeches:** at 8 lapses a card is flagged and suspended (Anki's default), and
  again every 4 lapses after that. The UI (phase 5) will suggest a mnemonic and
  let you unsuspend.
- **Throttle:** "reviews due" counts learning and review cards due today, not
  new cards.
- **Freezes:** one is earned per 7 consecutive goal days, held up to 2. A freeze
  is spent automatically on a missed day. Today never counts as missed until it
  is over.

## 2026-12-16: Export file format

- **Decision:** `{app, format, eventSchema, exportedAt, events, settings}`.
- **Import is all-or-nothing:** one invalid entry rejects the whole file, with
  the first errors listed, so a damaged file never half-imports.
- **Cleanup:** unknown settings and duplicate entries are dropped, with a
  warning.
- **Versions:** older event formats are migrated on import. Newer ones are
  refused with "reload to update".

## 2026-12-18: Bootcamp built from data, not hand-written Chinese

- **Decision:** example Chinese in the bootcamp comes from the data:
  - minimal pairs and single tones from the pinyin chart's sample characters;
  - tone pairs and tone changes from the word list.
- **Why:** nothing generated needs review. The sample characters are ones
  CC-CEDICT gives only one reading, so the voice can't pick the wrong one.
- **Exception:** a common character with more than one reading (rank ≤ 1500)
  fills a gap, using its main reading, e.g. 好 for hǎo.

## 2026-12-18: Sound comparisons are opt-in

- **Decision:** English and IPA are always shown. Comparisons for 12 other
  languages are shown only for those picked in Settings.
- **Why:** comparisons only help for languages the learner knows, and too many
  notes clutter a lesson. More languages can be added.

## 2026-12-18: Pitch tracking on the main thread

- **Decision:** YIN on an AnalyserNode's buffer once per animation frame, not
  an AudioWorklet.
- **Why:** simpler and works everywhere. 2048 samples at about 60 fps is
  plenty for a tone contour.
- **Scoring:** compares the shape of the movement more than the absolute
  height, because height depends on calibration.
- **The tone guess is a hint.** The score is your self-grade.

## 2026-12-18: Bootcamp gate and tone stats

- **Gate:** the next day unlocks only after passing a test, not by calendar.
  Tests can be taken early (test-out).
- **Tone stats:** identify questions count toward per-tone and per-pair
  accuracy. Speak rounds count by self-grade.
- **Sandhi drills don't feed pair stats,** because their answer is the spoken
  pattern (你好 → 2+3), which would muddy the 2+3 numbers.

## 2026-12-18: Visual direction "Ink & Seal", paper theme by default

- **Context:** the first UI (purple-on-navy with glows) read as generic. Four
  directions were mocked up: A Ink & Seal, B Instrument, C Tactile and
  D Night Study. A was preferred, with parts of C and D.
- **Decision:** A is the system. D becomes its dark theme ("Night"), and C
  contributes the pressable button ledge.
  - Paper becomes the default theme, replacing the earlier "dark default". A
    stored theme preference is kept, so nobody is switched silently.
  - Theme values stay `light`/`dark` in storage and export files for
    compatibility. Only the labels changed (Paper/Night).
- **Tone colours vs. brand:** the seal red (#b8322a) sits close to tone 1, so
  `--brand` is chrome only (logo stamp, eyebrows, active-nav dot) and never
  appears next to pinyin. At night `--brand` is gold. The tokens test checks
  that brand, correct and primary never equal a tone colour, and that every
  text colour passes 4.5:1 on every surface in both themes.
- **Fonts:** self-hosted via Fontsource (OFL). Noto Serif SC ships as about
  100 unicode-range subsets, so a page only fetches the glyphs it shows. This
  adds about 14 MB of files to dist, but little per visit.

## 2026-12-19: Sentence cards wait until every word is known

- **Problem:** 26 words had an example sentence that needed words taught later,
  and 131 had no sentence that targets them.
- **Decision:** the deck builder (`src/srs/deck.ts`) gives each word up to two
  sentences that contain it. It prefers ones readable as soon as the word is
  learned (ideally ones that target it), then 4–12 characters long. A
  sentence that isn't readable yet gets its card when its last unknown word is
  learned (`laterSentenceIds`).
  - Result: 852 words are taught with a sentence. 72 get one later (median:
    60 words later, about two days). 76 have none in the current data.
- **Not done yet:** generating sentences for the 76. The spec asks to keep
  generated Chinese to a minimum, so this waits for a decision.
- **Stability:** card ids are `sentence:<tatoeba id>`, so the data can change
  without losing review history, as long as sentence ids stay the same.

## 2026-12-19: The daily session plan

- **Decision:** `planSession` budgets time per activity: review 12 s,
  listening card 15 s, new word 70 s plus its first review, practice round
  150 s. It aims for 45/25/15/15 and gives time a part can't use to new words,
  within the day's limit.
  - Steps are interleaved: reviews, then new words followed by their first
    review, then listening, then practice.
  - "Cards due" counts reviews plus newly unlocked cards of learned words, so
    sessions aren't underestimated when listening and production cards unlock.
- **Next card:** due learning cards and reviews first, then new cards, then
  learning cards that are nearly due. The card just answered is avoided
  unless it is the only one left.
- **Learn check:** answering it (right or wrong) counts the word as learned.
  It is practice, and FSRS handles the rest. A wrong answer still reveals
  the meaning.
- **Writing cards** are self-graded on paper until the stroke-order quizzes
  arrive in phase 7. Their FSRS state carries over.

## Everyday meaning first

The app shows a word's first gloss as its meaning, and CC-CEDICT orders senses
roughly by history, not by how often they are used today. Rather than reorder
by a heuristic, a short hand-written list (scripts/config/glosses.ts) gives the
learner order for words where the dictionary's first sense misleads. It holds
English only, so it isn't generated Chinese, but it is listed in
docs/DATA_REPORT.md for review. The build refuses entries for words not in the
list, so it can't drift from the frozen word list.

## Tatoeba sentences are read before they're used

Tatoeba is written by volunteers, and the build picks the shortest English
translation, so some pairs are ungrammatical or mistranslated. Every sentence
the build uses was read against its English. Rejects and per-sentence readings
live in scripts/config/sentences.ts with a reason each; rebuilding shows any
newly chosen sentence in the data diff so it can be read too. Dropping a
sentence never touches saved progress: reviews of a card that no longer exists
are skipped on replay.

## Pinyin shows dictionary tones

Pinyin is shown with dictionary tones (一个 yī ge, 不是 bù shì), as in most
dictionaries; the tone-change lessons teach the spoken forms and the audio
speaks them. Many textbooks print the changed tones for 一 and 不 instead:
this could become a setting.

## Meanings are checked against translated sentences

The HSK list takes its meanings from CC-CEDICT, so it can't check them.
Tatoeba's human translations are an independent signal: if a word's first
meaning almost never appears in the English of sentences that use it while a
later meaning often does, the order is wrong for a learner. scripts/audit.ts
reports these; it's a guide, not a rule (外 keeps "outside" first although
"foreign" scores higher, because that comes mostly from 外国).

## Readings are cross-checked with a second source

No native speaker reviews the content, so every reading is checked against
independent tools instead: the HSK list (all 993 shared words agree) and the
pypinyin library (word and sentence readings). Each difference is read by hand;
the remaining ones are cases where the app is right in context (只 zhī after a
number, 得 děi "must", 谁 shéi, 长 cháng) or neutral-tone conventions. Example
sentences are also checked against each word's meanings, so a sentence that
uses a sense the card doesn't teach either gets that sense added or is dropped.

## Updates are checked, not cached by a service worker

A home-screen app has no address bar or pull-to-refresh, and GitHub Pages lets
browsers reuse the page for 10 minutes. Each build writes `version.json` with
its commit time; the app fetches it with `cache: 'no-store'` on open and when it
returns to the front (at most once a minute), and offers a Reload when it is
newer. Reload re-fetches the page with the cache bypassed and opens it at a new
`?v=` URL so the old copy can't come back. A service worker would add offline
use but also the risk of a stale app that never updates, so it waits for later.
_Phase 10 adds one; see "Offline, without a stale app" below._

## Listening answers feed the sentence card only when it's due

"Did you understand it?" maps to Good / Hard / Again for the sentence's own
SRS card, but only when that card is in today's queue. Rating a card that
isn't due would pull its schedule around every time you practise, so answers
on other sentences are saved as listening activity (XP, stats) instead.

## Speech recognition is opt-in

Chrome and Safari send recognition audio to Google or Apple. Shadowing and
record-and-compare keep recordings on the device, so recognition is off by
default and the toggle says where the audio goes. Recognisers return whole
words, which hides most tone errors; the UI says so and points to the pitch
line for tones. Transcripts are turned into pinyin with the course's own word
list (longest word first) and characters, and unknown characters count as
"not heard" rather than being guessed.

## Shadowing records right after the voice ends

Recording starts when speech synthesis reports the end of the sentence, and
stops after 1.2 s of silence (pauses at commas are shorter than that) or a
time limit based on the sentence's length. Each take opens and closes the
microphone, so it is never left on between sentences.

## Characters are recognised first, written later

Speaking and reading are the goals; handwriting is the costliest skill and the
least needed early on (typing uses pinyin). So writing cards are paused by
default. (Pinyin on the front of cards was the default until phase 11; see
"Pinyin after you answer".) Both are settings, not deletions:
paused cards are only filtered out of the queue and forecast, so turning the
setting off brings them back with their history intact.

## Character explanations come from the data, not invented stories

Breakdowns use Make Me a Hanzi's decomposition and etymology only. For
sound-meaning characters the stored hint is just the meaning part's gloss, so
the app builds the line itself: which part gives the meaning, which gives the
sound, and whether that sound still matches (same, tone differs, similar, or
drifted), computed from the course's own pinyin. No new Chinese is generated.
Components are shown before the whole character on every learn screen, which
is how "components first" is taught without a separate lesson.

## Missions and passages are written for the course, and checked by the build

Real Tatoeba sentences rarely form a coherent conversation, so mission
dialogues and reading passages are written for the course
(`scripts/config/dialogues.ts`). To keep that safe:

- The build segments each line using only words taught by its unlock day and
  fails if a line needs anything else. Tokens and pinyin come from the word
  list, so they match what the learner was taught.
- A line that exactly matches a Tatoeba sentence is credited to its author;
  every other line is `source: "generated", reviewed: false`, shown as
  "Unreviewed" in the app, and listed in `docs/REVIEW_GENERATED.md`, which
  `data:check` verifies.
- Readings were cross-checked with pypinyin; the only differences were
  pypinyin's own error (多长时间 is cháng) and the 哪儿 erhua spelling.

Missions and passages unlock when every word they use is learned, not on a
calendar day, so a slower pace never opens content the learner can't follow.
They can still be opened early from a direct link, with a note.

## The mission partner gets a second voice

Two speakers are easier to follow than one. The partner uses another
mainland Mandarin voice when the device has one, otherwise the same voice at a
higher pitch. A Taiwan-accented voice is never used for the partner, so the
learner doesn't hear two accents in one conversation.

## Role-play is graded by the learner, helped by recognition when it's on

As with speaking practice, recognition is opt-in and hears words rather than
tones, so the learner always confirms the grade. Lines with the name slot are
never sent to recognition (it can't know the learner's name). Each hint used
lowers that line's score a little; only the final run is saved.

## Journey stars, achievements and stats are derived, never stored

Stars, achievements, XP, levels and every stat are computed from the event
log, so an import or an undo recomputes them. The only stored reward state is
which achievements and level have already been _celebrated_
(`mandarin-sprint.rewards` in localStorage); losing it just means a
celebration may be skipped or repeated. A jump of more than three events at
once (an import, first load) is recorded without celebrating.

- **Stars:** ★ any XP that day, ★★ the daily goal (50 XP), ★★★ the goal plus
  the day's planned new words (bootcamp days: that day's test passed).
  _Changed in phase 10, see "XP follows study time" below._ Days
  follow the learner's own start day, not the calendar.
- **True retention** per card type: reviews at least one study day after the
  card's previous review (the first review: after the day the word was learned), not rated Again. First sightings and same-day
  relearning are excluded, as FSRS's "true retention" does.
- **Time studied:** reviews record their time (capped at a minute per card),
  and missions and reading runs now record theirs (capped at 20 minutes).
  Everything else uses a per-activity estimate (`ESTIMATED_SECONDS`), so the
  page says "≈" and notes it.
- **The daily goal stays in XP.** The spec allowed minutes instead, but time
  is partly estimated, and changing what counts as a goal day would rewrite
  past streaks. Revisit if timing is added to every activity. _Phase 10 keeps
  XP but makes it track time; see below._
- **Charts** are hand-made SVG (no chart library): one data color validated
  for contrast and colour-blind separation on both themes, a dashed reference
  line for the plan, hover/touch/arrow-key readouts and a table view.

## XP follows study time, and "remembered" sits beside "learned" (phase 10)

The first XP table made the 50 XP goal take about a minute (four new words),
reached level 45 in a month, and paid up to 5× more for a card rated Easy than
Again, a reason to rate generously, which makes FSRS schedule worse.

- **About 10 XP per minute** of study, using the same per-item times as the
  session planner: a review 2 XP (any rating), a new word 10, a listening or
  speaking item 2, a shadowed sentence 5, a tone round or bootcamp lesson 25,
  a reading passage 40, a mission 50. Activities with a score still scale
  from half to full XP.
- **Today's goal is the session length** in XP (15 / 30 / 45 min → 150 / 300 /
  450). The **streak** needs 100 XP (about ten minutes), a fixed bar, so
  changing the session length never rewrites past streaks.
- **Stars:** ★ studied, ★★ 100 XP (the streak counted), ★★★ a full session's
  XP, and on bootcamp days that day's test too. "The day's planned words" is
  dropped: the plan's 33/day isn't reachable in a normal session (below).
- XP, levels and stars are recomputed from the log, so existing totals drop
  to the new scale. Nothing saved changes; achievements already celebrated
  stay celebrated.
- **Remembered words:** a word counts once one of its cards is recalled (not
  Again) on a later study day than its previous review, and leaves again if
  its latest review is Again. Shown on Today and Stats; three new
  achievements (100 / 250 / 500 remembered). The "learn N words" ones stay.
- **Honest pace:** a 30-day simulation of the planner (12% of reviews
  forgotten) shows a session keeps up with about one new word per three
  minutes (15 min ≈ 5, 30 ≈ 10, 45 ≈ 15 a day). 33/day needs about two hours
  a day by week three. The new-words setting stays as the ceiling; Settings,
  Stats and the journey now show the pace the session length supports.

## Offline, without a stale app (phase 10)

A service worker (vite-plugin-pwa, generateSW) now keeps the app, the course
data and the fonts and stroke files already used, so the home-screen app
opens and studies with no connection. Progress stays in IndexedDB as before;
the worker never reads or clears it.

- **It never updates itself mid-session.** `registerType: 'prompt'`: a new
  worker installs in the background and waits; the update banner appears (from
  the worker or from `version.json`), and **Reload** tells the waiting worker to
  take over, then loads the new page.
- **No way to get stuck.** If Reload finds no waiting worker (it hasn't seen
  the new build yet), it unregisters this app's worker and deletes only this
  app's precache, so the reload comes from the network, and the next visit
  installs the new worker. Only caches named `mandarin-sprint…` are touched,
  since other projects can share the GitHub Pages origin.
- **What's cached:** JS, CSS, HTML, icons and `data/*.json` (about 2.4 MB) are
  precached by content hash, so the data always matches the app version. Font
  subsets (hashed, so cache-first) and stroke files (stale-while-revalidate)
  are cached as they're used. `version.json` is never cached.
- **Not offline:** speech recognition may need a connection, depending on the
  device. Text-to-speech uses the device's own voices.
- e2e tests block service workers (they would answer requests tests count),
  except `e2e/offline.spec.ts`, which goes offline after the first visit.
- `npm audit` reports moderate issues in glob/minimatch pulled in by
  workbox-build. They run only at build time on our own files, never in the
  app.

## Performance and touch targets (phase 10)

Lighthouse (mobile, simulated slow 4G, cold cache) went from 53 to 78;
desktop 97; a return visit on mobile, served by the service worker, 100.
Accessibility and best practices are 100.

- **No layout shift:** Today holds its height while the data loads instead of
  drawing the bootcamp card first and pushing it down (CLS 0.43 → 0).
- **Smaller render-blocking CSS:** the Chinese font's ~100 `@font-face` rules
  load after first paint (Chinese shows in the system font for a moment on a
  first visit), and a small PostCSS step drops the `.woff` fallbacks every
  supported browser ignores. The app's own CSS is now 4 KB gzipped.
- **motion** is no longer in the first bundle (only the flip card uses it;
  it already honours reduced motion itself). First-load JS is about
  105 KB gzipped, under the 300 KB budget.
- The three data files every page needs are preloaded at low priority, so
  they start early without slowing the app's own code.
- **What's left:** a first visit downloads about 260 KB of course data
  (gzipped) before Today can be drawn, which caps the cold mobile score.
  Splitting the sentence data so Today needs only an index would help; not
  worth the risk to the core state code this phase, since every later visit
  is served offline.
- **Touch targets:** on touch screens small buttons, segmented controls,
  back links, chart "Show as a table", journey landmarks and the header link
  are at least 44px. Exceptions: pinyin chart cells (32px, a dense reference
  grid; still above the 24px WCAG 2.2 AA minimum) and Settings checkboxes,
  whose whole label row is the tap target.

## Exercises: what they check and how they rate (phase 11)

Six exercise kinds, built in the app's own style. They only use checked
Tatoeba sentences and words the learner has already learned, so they never
show new or unreviewed Chinese.

- **Build a sentence** (tiles → Chinese, or Chinese → English tiles), plus 2
  decoy tiles. Decoys are known words of one or two characters that aren't
  in the sentence; 一 and 不 are never decoys. Only the original word order is
  accepted. The right words in another order count as "Almost" (Hard), since
  Chinese word order is often fixed, and some other orders are valid. Only
  sentences of 3–9 words with short English are used.
- **Type the pinyin:** tone numbers or marks, spaces optional, `v` or `u:` for
  ü, and the neutral tone with or without 5. Right sounds with wrong tones
  count as "Almost" but are rated **Again**: tones are the point.
  - For words with 一 or 不, the spoken tone change is accepted as well as the
    dictionary tone. Third-tone sandhi isn't: the dictionary form is expected.
  - When the cue is only the meaning, another learned word with the same
    meaning is accepted (e.g. 能 for 会, "can") with a note.
- **Match pairs:** five words. No two share a sense, a label or characters,
  so each pair has only one answer. Any wrong try makes the result Hard.
- **Fill the gap:** the English translation is always shown, so the gap has
  one answer.
  - The gap is a learned content word (noun, verb, adjective, adverb or
    number), never a particle.
  - The three wrong options are the same kind of word where possible. They
    don't share a sense with the answer, aren't in the sentence, and don't
    sound like the answer without tones, so 他/她 and 他们/她们 never appear
    together.
- **Pick the tones:** words of one or two syllables, without 一, 不, 儿 or two
  third tones, so the dictionary tones are what you hear.
- **Rating** (in reviews and lessons): right → Good, "Almost" → Hard for
  building (word order) and Again otherwise, wrong → Again. Easy is never
  given automatically.
- **Lesson after new words:** it replaces the first flashcard review of that
  batch. The recognition card gets one review (Good, or Again if the word was
  missed) with 0 ms, because the time is already counted on each exercise's
  activity. Practice rounds change no cards.
- **Exercises in reviews:** "Some" turns about half of the due sentence and
  production cards into exercises. The choice for a card is a hash of
  the card and the day, so it doesn't change on reload. Undo brings the card
  back as a flashcard.
- **XP:** 3 per exercise (about 20 seconds), in line with ~10 XP a minute.
- **Not copied:** no hearts or lives, no mascot, and nothing taken from
  another app's look or wording. The combo counter is only encouragement.

## Pinyin after you answer (phase 11)

Learning without pinyin turned out to work better for the learner. With
pinyin on screen, the eye reads the Latin letters and skips the character.
The letters also pull toward the sounds they have in other languages
(x, q, c, zh, the e in de). Hiding it makes you link character and sound
yourself, from the audio, which is harder and remembered better.

- One setting, **Pinyin: Always / After you answer / Never**, replaces "Show
  pinyin" and "Pinyin on the front of cards". The default and the migration
  for saved settings are both **After you answer**, which is the point of the
  change. A backup file from before keeps its exact old choice (front →
  Always, back only → After you answer, off → Never).
- **After you answer**: new words, card fronts, sentence fronts and exercise
  tiles and options hide pinyin.
  - "Show pinyin" peeks at a word; each word of a sentence can be tapped
    for its own pinyin.
  - Pinyin shows with the answer: the card's back, the quick check after
    you pick, and the exercise's solution.
- **A peek is a hint.** On a flashcard it turns Easy off, since you needed
  help. In an exercise, a right answer after a peek is rated Hard and scores
  half. Peeking at a new word while it's being taught costs nothing.
- Not affected: the bootcamp, the tone trainer and the pinyin chart (they
  teach pinyin itself); type-the-pinyin and pick-the-tones (pinyin is the
  answer); and listening, missions and reading, which keep their own staged
  reveal and pinyin switches.
- New-word characters keep their tone colours, so tones stay visible
  without letters.

## Conversations and the "Sound natural" mission (phase 12)

- Listening to conversations reuses the mission dialogues instead of new
  text, so nothing unchecked is added for it. The quiz asks which of the
  dialogue's own English lines was just played, skipping the name-slot
  line and repeated English.
- Listening comes first with no text at all, then the quiz, then reading
  along. Hearing before reading trains the ear rather than the eye.
- XP 20 per conversation (about two minutes), scaled by the quiz score as
  other activities are.
- "Sound natural" (m12) teaches fillers and reactions that make speech sound
  natural. Every word it needs is already taught by day 30, its unlock day,
  so the build pulls nothing forward. A rebuild was compared with the
  previous data: words.json and sentences.json are unchanged except the
  new mission tag on its 11 words. 13 of its 15 lines are generated and
  listed in docs/REVIEW_GENERATED.md.
- Real recordings (Tatoeba audio) and links to outside listening weren't
  added. Each recording has its own license, which needs checking first, and
  outside links can't be checked from here.
- The phone's built-in voices stop when an iPhone locks its screen, so the
  page says to keep the screen on.

## 2026-12-21: HSK bonus words (planned)

The 1,000-word list is frequency-based, so it covers about 85% of HSK 3.0
level 1 and 65% of levels 1–2 (95% / 90% of HSK 2.0 levels 1 / 1–2). A later
phase adds a "Toward HSK" set:

- The missing HSK 3.0 level 1–2 words (about 445), level 1 first, then by
  SUBTLEX-CH frequency. They are **appended** after w0999 (ids w1000 on), so
  the existing ids, order and saved progress are untouched.
- Sentences from Tatoeba as for the main list; any generated ones are marked
  unreviewed and listed in docs/REVIEW_GENERATED.md.
- A "no pinyin" reading/review mode, since HSK papers above the lowest levels
  are in characters only.
- Optional per learner: the set starts after the 30-day plan, or can be
  switched on in Settings.
- Before it ships, the new words and sentences get the same checks as the
  main list:
  - `npm run data:check`: schema, word days, sentence sources, review list.
  - `npm run data:audit`: each meaning against its Tatoeba translations.
  - Readings cross-checked with pypinyin; polyphones and tone changes
    (一, 不, 只, 长…) reviewed by hand.
  - Meanings against a second dictionary source; a check that existing word
    ids, order and saved progress are unchanged.
  - Then unit tests, end-to-end and accessibility tests, and phone-size
    screenshots.

## 2026-12-24: Grammar notes (planned)

Short grammar pages, added when the learner asks for them. Each pattern is
shown with a real sentence from the course (with audio) once its key word is
learned.

- The sentence skeleton first: who/what → when → adverbs (也, 都, 不, 很) →
  where → verb + 了/着/过 → object → sentence-end particles (吧, 吗, 呢, 了).
- Patterns:
  - 也 and 都 go after the subject.
  - 很 links adjectives, since 是 isn't used with them.
  - 吧 suggests or guesses; 吗 and 呢 ask.
  - 那 versus 哪, with measure words.
  - 了 has two slots: after the verb (done) and at the end (change, "now").
  - 的, 得 and 地 all sound like "de"; each has its own slot.
  - 着 marks a state; 在 marks an action in progress; 过 marks experience.
  - 把 puts the object before the verb.
- Optional comparisons with the languages chosen in Settings, as the sound
  lessons already do.
- No new Chinese: examples come from Tatoeba sentences already in the course.

## 2026-12-24: "How do I say…?" (planned)

Words stick better when you went looking for them. A search box (Practice,
and a button on Today) for something you want to say, in English:

- It searches the course offline: word meanings and the English of every
  Tatoeba sentence. It shows the closest words and real sentences, with
  pinyin, audio and what each word means.
- "Learn this next" puts those words at the front of your new words. Saved as
  an event like everything else, so it's in backups and can be undone. The
  word list, its ids and its order stay as they are; only what you learn next
  changes.
- If nothing in the course fits, it says so plainly instead of making up
  Chinese. A sentence written by the app would be marked unreviewed like all
  generated lines, and only if the learner chooses to see one.
- Searches stay on the device.
- Same checks as other features: unit tests for the search ranking,
  end-to-end and accessibility tests, phone screenshots.

## Other ideas waiting for a decision

- Teaching new words inside a small scene, as missions do.
- A memory hook for each word (sound + meaning image), marked as unchecked.
- Tatoeba's native-speaker recordings, after checking each recording's
  license.
