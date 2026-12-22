# Mandarin Sprint

A game-like web app for learning to **speak and read Mandarin Chinese from
zero**, built around the most common words. Designed for a 30-day push:
a week-long pinyin and tones bootcamp, then up to 33 new words a day (about
10 in a 30-minute session) taught inside short, useful sentences, with spaced
repetition (FSRS), listening and shadowing, speaking practice, missions and
reading.

> Status: **phase 12** (conversations): daily sessions (new words in sentences, a
> lesson of exercises on them, FSRS reviews, listening cards, shadowing, tone
> drills), sentence building, type-the-pinyin, match pairs, fill-the-gap and
> tone exercises, the 7-day pinyin & tones bootcamp,
> a tone trainer with a live pitch contour, a pinyin chart, listening,
> shadowing and speaking practice, character breakdowns with stroke order,
> role-play missions, graded reading passages, a 30-day journey map,
> achievements and a stats page. Works offline once opened.
> See `CHANGELOG.md`.
> Try the component playground at `/#/lab`.

<p>
  <img src="docs/screenshots/today.png" width="200" alt="Today: the day's session with cards due, new words left and a session-length choice." />
  <img src="docs/screenshots/review.png" width="200" alt="A review card showing 的 with its pinyin, asking what it means." />
  <img src="docs/screenshots/mission-night.png" width="200" alt="A mission in the night theme: key phrases for introducing yourself, with tone-coloured pinyin." />
  <img src="docs/screenshots/journey-night.png" width="200" alt="The journey map in the night theme: numbered days with stars along a winding path, and missions beside them." />
  <img src="docs/screenshots/stats.png" width="200" alt="Stats: words learned and remembered, characters, level, streak and time studied." />
</p>

_Phone-size screenshots with sample progress._

## Run it locally

Requires Node 20+.

```bash
npm install
npm run dev        # http://localhost:5173
```

| Command                                            | What it does                          |
| -------------------------------------------------- | ------------------------------------- |
| `npm run dev`                                      | Start the dev server                  |
| `npm run build`                                    | Typecheck and build to `dist/`        |
| `npm run preview`                                  | Serve the built app                   |
| `npm run lint` / `npm run format`                  | ESLint / Prettier                     |
| `npm run typecheck`                                | TypeScript, no emit                   |
| `npm test`                                         | Unit and component tests (Vitest)     |
| `npm run test:e2e`                                 | Playwright smoke tests (builds first) |
| `npm run data:fetch` / `data:build` / `data:check` | Rebuild the word database (phase 2)   |

For end-to-end tests, either run `npx playwright install chromium` once or
point `PW_CHROMIUM_PATH` at an existing Chromium binary.

## Rebuilding the data

The generated data in `public/data/` is committed, so the app builds without
downloading anything. To rebuild it:

```bash
npm run data:fetch   # ~50 MB of sources into data-raw/ (not committed), with checksums
npm run data:build   # writes public/data/*.json and docs/WORD_LIST.md, docs/DATA_REPORT.md
npm run data:check   # schemas + rules (also runs in CI)
```

What to edit:

| File                         | Purpose                                                |
| ---------------------------- | ------------------------------------------------------ |
| `scripts/config/exclude.ts`  | Words to drop from the list                            |
| `scripts/config/readings.ts` | Everyday reading of polyphonic words (行 xíng, 雨 yǔ…) |
| `scripts/config/missions.ts` | Mission vocabulary and unlock days                     |
| `src/data/plan.ts`           | Words per day (13 in week 1, then 33)                  |

`data:check` fails if a sentence uses a word before it is taught, a character has
no stroke data, a component is taught after a character that uses it, a mission
word comes after its unlock day, or attribution is missing. Stroke files are
copied from `hanzi-writer-data` into `public/data/strokes/` before every build.

## Studying

Press **Start today** on the Today page. A session (15, 30 or 45 minutes)
mixes about 45% reviews, 25% new words, 15% listening cards and 15% speaking
(the bootcamp in week 1, then shadowing and tone drills in turn). **Just
reviews** and **Just listening** are quick modes.

- New words: the word and its characters, a real sentence that uses it, then a
  quick meaning check. A short **lesson** of exercises on the batch follows
  (Settings: "Lesson after new words"). Its cards start after that.
- Practice → **Exercises**: rounds of ten with learned words and sentences:
  build a sentence from tiles, listen and build, type the pinyin, match
  pairs, fill the gap, pick the tones. Settings → "Exercises in reviews"
  turns some due cards into these too; they rate themselves.
- Cards: recognition (hanzi → meaning), listening (audio → meaning),
  production (meaning → say it), sentences, and writing for the top 300
  characters. Harder card types arrive a few days after you learn a word.
- Practice → **Conversations**: a mission dialogue with the text hidden,
  three questions on what you heard, then read along layer by layer.
- Practice → **Listening**: learned sentences with the text hidden; reveal
  pinyin, then characters, then English, and say whether you understood. If
  the sentence's card is due, that answer is its review. **Hands-free** plays
  each sentence normally, slowly, then with the text.
- Practice → **Shadowing**: hear a sentence; recording starts when the voice
  stops; compare the model, your take and both pitch lines, then grade
  yourself. Recordings never leave the device.
- Practice → **Speaking**: see a meaning, say the word, then check it by
  recording and comparing, or (if you turn it on) with the browser's speech
  recognition, which sends audio to Apple or Google.
- Practice → **Characters**: each character's parts and origin, stroke-order
  animation and an optional writing quiz. New words and card answers show the
  same breakdown as a memory hook.
- Keys: Space plays audio (Shift+Space slowly), Enter reveals, 1–4 rate
  (Again, Hard, Good, Easy), Z undoes the last rating, ? lists everything.

## Your progress

Progress is stored only in your browser (IndexedDB), saved after every action.
Use **Settings → Your progress → Export** to download a JSON backup, and
**Import** to restore it or move to another device. The app reminds you weekly
and keeps automatic backups before any import.

## Data sources and licenses

Code is MIT (see `LICENSE`). Language data comes from CC-CEDICT, Make Me a
Hanzi, Hanzi Writer data, Tatoeba, SUBTLEX-CH and an HSK 3.0 word list, each
under its own license. See `DATA_LICENSES.md`.

## Deploy to GitHub Pages (free)

Free Pages needs a **public** repo. The deploy workflow skips itself while the
repo is private.

1. Create the repo and push:
   ```bash
   gh repo create mandarin-sprint --public --source=. --remote=origin --push
   ```
   Or on github.com: **New repository** → name `mandarin-sprint` → no README →
   **Create**, then:
   ```bash
   git remote add origin https://github.com/<your-username>/mandarin-sprint.git
   git push -u origin main
   ```
2. On GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. The **Deploy to GitHub Pages** workflow runs on every push to `main`
   (or run it by hand from the **Actions** tab). When it finishes, the URL
   is shown on the workflow run and in Settings → Pages:
   `https://<your-username>.github.io/mandarin-sprint/`.

The build uses the repository name as the base path, so renaming the repo
needs no code change.
