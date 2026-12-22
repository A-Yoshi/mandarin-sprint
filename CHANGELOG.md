# Changelog

## Unreleased

### Added (phase 12: conversations)

- **Practice → Conversations:** listen to a whole mission dialogue with the
  text hidden (normal or slow, or one line at a time). Then three "what does
  this line mean?" questions, then read along, revealing pinyin, characters
  and English one layer at a time. About 20 XP each. Each conversation opens
  once you've learned its words, like the missions.
- **New mission, "Sound natural":** a casual chat with a friend using
  fillers (那个 "um", 就是 "I mean", 然后 "and then"), quick reactions (是吗？,
  真的假的？, 还行吧, 对对对) and "能说慢一点吗？" for when someone talks too
  fast. It uses only words already in the course and opens around day 30.
  Two lines are real Tatoeba sentences; the rest are marked unreviewed.

### Added (phase 11: exercises)

- **Exercises**, six kinds, all built from sentences and words you've already
  learned (no new Chinese): build a sentence from tiles (Chinese or
  English), listen and build, type the pinyin (from the meaning, the sound
  or the characters), match pairs, fill the gap, and pick the tones. A combo
  counter shows answers in a row; there are no lives to lose.
- **Practice → Exercises:** rounds of ten, mixed or one kind. Extra practice:
  your review schedule doesn't change.
- **Lesson after new words** (Settings, on by default): after each batch of
  new words the session runs a short lesson on them (a match, then one
  exercise per word and their sentences) instead of the first flashcard
  review. A word you miss in the lesson is rated Again, so it comes back
  sooner.
- **Exercises in reviews** (Settings: Off / Some / All, default Some): some
  due sentence cards become building or fill-the-gap exercises, and meaning
  cards become "type the pinyin". They rate themselves: right is Good, the
  right words in the wrong order or the right sounds with wrong tones is
  Hard or Again (see docs/DECISIONS.md).
- Each exercise is worth 3 XP (about 20 seconds of study).
- **Pinyin after you answer** (now the default; Settings → Appearance →
  Pinyin: Always / After you answer / Never). Pinyin is hidden while you
  think and shows with the answer. Tap "Show pinyin", or a word in a
  sentence, to peek. A peek counts as a hint: Easy is off for that card,
  and a right exercise answer counts as Hard. This replaces "Show pinyin"
  and "Pinyin on the front of cards"; saved settings move to the new
  default.

### Fixed

- Importing a backup now restores the "Pause writing cards" and
  speech-recognition settings, and the pinyin choice; they were dropped
  before.
- Punctuation in sentences no longer wraps onto a line by itself.

### Changed

- **Faster first load and no jumping:** Today keeps its layout while loading,
  the Chinese font no longer blocks the first paint, and the first download
  is smaller. Buttons and links are at least 44px tall on touch screens.
- **XP now follows study time** (about 10 XP a minute), and a card earns the
  same XP whatever you rate it. Today's goal is your session length in XP
  (150 / 300 / 450); a day counts for the streak at 100 XP (about ten
  minutes). Journey stars: ★ studied, ★★ streak day, ★★★ a full session.
  Levels and totals are recalculated on the new scale, so they are lower
  than before; your saved progress is unchanged.
- **Honest pace:** Settings, Stats and the journey show how many new words a
  day your session length keeps up with (about one per three minutes),
  instead of implying 33 a day fits in 30 minutes.

### Added

- **Works offline.** Once opened, the app and the course data stay on your
  device, so you can study with no connection. New versions still wait for
  you to tap Reload; they never switch mid-session.
- **Remembered words** on Today and Stats: words you recalled on a later day
  and haven't forgotten since. Three new achievements for 100, 250 and 500.

- **Phase 9: journey, achievements and stats.**
  - **Journey** (bottom nav): the 30 days as a winding path through five
    regions (Sound Garden, Market Street, Campus, Tea House, Night Train).
    Each day earns up to three stars: ★ you studied, ★★ you met the daily
    goal, ★★★ you also learned that day's new words (in week 1: passed that
    day's test). Missions and reading passages sit along the path where they
    open, with how many of their words you know. Tap a day for its XP and
    words.
  - **Stats** (bottom nav): words learned against the plan, minutes studied
    per day, how much you remember by card type, accuracy per tone and your
    weakest tone pairs, the words you forget most, the next 14 days of cards,
    characters known, missions and passages done. Charts work with hover,
    touch and the arrow keys, and each has a table view.
  - **17 achievements** (first word, bootcamp, all 20 tone pairs, 100 / 250 /
    500 / 850 / 1,000 words, 100 and 500 characters, missions, reading,
    7- and 30-day streaks, level 10), shown on the Stats page.
  - **Celebrations:** a toast when you earn an achievement and a "Level up!"
    moment when you reach a new level (a toast instead during a session, so
    it never interrupts a card). An import updates everything quietly.
  - Missions and reading passages now save how long the run took.
- **Phase 8: missions and reading.**
  - **Missions** (Practice → Missions, and on Today when one is ready): 11
    everyday conversations, from introducing yourself to ordering food,
    bubble tea, directions, shopping, plans, a taxi, the doctor, a classmate
    and swapping contacts. Each opens once you've learned its words. Four
    steps: key phrases; listen to the whole conversation (the partner gets a
    second voice, or a higher pitch if your device has only one Mandarin
    voice); role-play, where the app says the partner's lines and you say
    yours (hints: pinyin, then characters, then audio; speech recognition
    checks you if it's on); and a final run by ear with English prompts only.
    ＿＿ is where you say your own name.
  - **Reading** (Practice → Reading): 8 short everyday texts (a new friend,
    milk tea, a little brother, the weekend, the commute, a cold, a
    classmate, a birthday) that use only words you've learned. Tap any word
    for its pinyin, meaning and audio; pinyin over all words, only words
    learned in the last 7 days, or none; English on demand; "Read it to me"
    highlights each sentence; two comprehension questions with shuffled
    answers.
  - All of this Chinese was written for the course, so it is marked
    **Unreviewed** in the app and listed with pinyin and English in
    `docs/REVIEW_GENERATED.md`. The build checks that every line uses only
    words taught by its unlock day, credits any line that matches a real
    Tatoeba sentence (11 do), and the readings were cross-checked with an
    independent pinyin library.
- **Phase 7: characters.**
  - **Memory hooks everywhere:** the new-word screen and every word card's
    answer show each character's parts with their meanings (好 = 女 woman +
    子 child) and its origin story. Sound-meaning characters say which part
    gives the meaning and which gives the sound, and how close that sound
    still is (妈: 女 for the meaning, 马 mǎ for the sound).
  - **Characters page** (Practice → Characters): every character from your
    learned words, plus the building blocks they're made of. Each character
    has its own page: parts assembling into the whole, pinyin and audio,
    stroke-order animation, an optional draw-it-yourself quiz (a hint after
    two misses), the words you know with it, and the characters it's part of.
  - **Writing cards** (still paused by default) now have the stroke quiz on
    the front, a suggested rating from your slips, and the breakdown on the
    back.
  - Stroke-shaped parts get plain names (乛 "hook stroke", 丨 "vertical line")
    instead of their dictionary glosses.
- **Pinyin on the front of cards** (Settings → Study plan, on by default):
  word and sentence cards show pinyin before you reveal the answer, so early
  reviews test meaning and sound while characters become familiar.
- **Pause writing cards** (Settings → Study plan, on by default): writing
  cards are held back from sessions and the forecast. Nothing is deleted;
  turning it off brings them back with their progress.
- **Phase 6: listening, shadowing and speaking.**
  - **Listening mode** (Practice → Listening): up to 15 learned sentences
    with the text hidden. Reveal pinyin, then characters, then English, and
    answer "Did you understand it?" (Yes / Partly / No, keys 1–3). If the
    sentence card is due today the answer is its review (Good / Hard / Again);
    otherwise it is saved as listening practice. **Hands-free** plays each
    sentence normally, slowly, then normally with the text.
  - **Shadowing** (Practice → Shadowing): hear a sentence, and recording starts
    as soon as the voice stops. Then play the model, yours, or both, see your
    pitch over the sentence's tone shapes, and grade yourself. Hands-free mode
    plays the comparison and moves on. Recordings stay on the device.
  - **Speaking** (Practice → Speaking): see a learned word's meaning, say it,
    then check with record-and-compare, or with the browser's speech
    recognition if you turn it on (Settings → Sounds and speaking; off by
    default because it sends audio to Apple or Google). Recognition results
    are compared syllable by syllable (sound and tone), forgivingly.
  - The daily session's speaking slot alternates **shadowing** (5 sentences)
    and tone drills once you have sentences to shadow.
  - XP: 4 per sentence listened, 8 per sentence shadowed, 6 per word spoken.

- **"Content updated" date** at the bottom of Settings, so you can tell
  whether you have the latest version.
- **Update check:** when the app opens or comes back to the front, it asks the
  site (skipping the browser cache) whether a newer version exists, and shows a
  "Reload" bar if so. Settings also has a "Check for updates" button.

### Fixes

- **Keyboard hints on dark buttons** now use the button's text color, so they
  meet contrast requirements.
- **Second-source checks:** every word and sentence reading was compared with
  an independent pinyin library (pypinyin). It found 喂 "to feed" read as wéi;
  it is now wèi in its three sentences and has its own meaning. Every word's
  example sentences were also checked against its meanings: 想, 走, 快, 会, 哪,
  叫, 家, 名 and 活 gained the everyday senses their sentences use, and eight
  sentences that taught the wrong word (surnames 钱 and 高, 本 "should have",
  and splits like 有时 + 间) were dropped.
- **Meanings checked against real sentences:** a new audit
  (`npm run data:audit`) compares each word's meanings with how ~35,000
  translated Tatoeba sentences render it. 85 words now lead with the meaning
  people actually use (一直 "always", not "straight"; 考 "to take an exam";
  不过 "but; however"; 请 "please"), and key grammar uses were added (过 after
  a verb: 去过 "have been"; 掉 after a verb: "away, off"). Every word reading
  was also checked against the HSK list: all 993 HSK words agree.
- **Quick check:** a wrong option can no longer share a meaning with the
  right answer (能 "can" next to 会 "can"), so there's only ever one right
  answer.
- **Measure words:** 51 words regain measure words that were stuck inside a
  meaning (人 个/位/名, 猫 只); 词 "word" takes 个, not the poem form's 首.
- **Content audit before studying:** every sentence, reading and meaning
  checked by hand.
  - **Sentences:** 59 Tatoeba sentences left out (ungrammatical, a wrong
    character, English that doesn't match, slang, or idioms whose English
    would mislead). The replacements were checked too.
  - **Pinyin in context:** 只 as a measure word reads zhī (一只猫), and 11
    sentences get the reading their context needs (我得走 děi, 着急 zháo,
    倒在地上 dǎo, 种树 zhòng, 数到 shǔ, 按打 dá …).
  - **Characters:** a character that is also a word shows that word's
    corrected meaning and reading; others show the reading of the first word
    that uses them (只 zhǐ, 长 cháng, 便 pián). Five character meanings rewritten.
  - **Meanings:** dictionary shorthand spelled out ("sb" → someone), and
    cut-off meanings rewritten (呢, 住, 除了).
  - **Audio:** a lone character with more than one reading is spoken as a
    same-sounding character with only one (只 → 纸 zhǐ), so the voice can't pick
    the other reading.
- **Word meanings:** the meaning shown first is now the everyday one. The
  dictionary often lists an old or literal sense first (先生 "teacher", 跟
  "heel", 被 "quilt"), so 157 words get a hand-ordered meaning list
  (scripts/config/glosses.ts, listed in docs/DATA_REPORT.md). The build no
  longer picks a variant spelling's entry (年 showed "grain", 当 "ding dong"),
  and measure words written inside a sense no longer leave scraps like
  "person; people 个,位,名)". Word ids, readings and sentences are unchanged,
  so saved progress is untouched.
- **Home screen:** a proper icon (a gold 说 "speak" seal on charcoal), a web app manifest and iPhone
  tags, so it opens full screen without Safari's bars.
- **Audio on phones:** speech now starts inside the tap that asks for it
  (iOS and some Android browsers drop speech that starts later), a silent
  first utterance unlocks speech for the visit, and paused speech resumes
  after the app was in the background.

### Phase 5: learn flow, reviews and the daily session

- **Start today:** builds a balanced session from what is due, sized to 15,
  30 or 45 minutes. The mix is ~45% reviews, ~25% new words, ~15% listening
  cards and ~15% tone drill (or the bootcamp lesson in week 1), interleaved.
  It shows the parts left and about how long they take, and any part can be
  skipped. Quick modes: just reviews, just listening.
- **Learn screen:** the word with tone-colored hanzi and pinyin, its senses,
  and its characters with parts and hints. Then a real Tatoeba sentence with
  the word underlined and pinyin over each word, then a quick meaning check.
  The word's cards start once the check is answered.
- **Reviews:** recognition, listening, production, sentence and writing cards.
  - Ratings 1–4 show when the card comes back.
  - Undo (Z), bury until tomorrow, suspend.
  - A leech notice after 8 lapses.
  - A combo sound for runs of correct answers.
  - Rating buttons stay pinned in reach on phones.
- **Sentences only once readable:** a sentence card waits until every word
  in it is learned. Words without a sentence of their own get a real sentence
  that contains them, once it becomes readable.
- **Today page:** cards due, new words left (with the throttle reason), daily
  goal ring, streak, words learned, level, and a 7-day forecast.
- Tatoeba attribution is shown under every sentence (CC BY 2.0 FR).
- New setting: session length. Saved progress needs no migration.
- Sound comparisons cover more languages. Notes for languages written in
  non-Latin scripts use everyday words in Latin letters, with the script in
  brackets.

### Visual redesign: "Ink & Seal"

- New look after reviewing four directions on a design canvas. Paper background,
  ink text, hairline rules and no glows or gradients. Headings are set in
  Newsreader and Chinese in Noto Serif SC.
- **Paper (light) is now the default theme.** The dark theme becomes "Night",
  in warm charcoal with gold. A theme you already chose is kept.
- Buttons sit on a hard 3px ledge and press down onto it (the tactile idea
  from the game-like direction).
- Fonts are self-hosted (Inter, Newsreader, Noto Serif SC; SIL OFL). Chinese
  glyphs download in small subsets, only as needed.
- Emoji icons replaced with line icons (speaker, slow, lock).
- No data or storage changes: saved progress is untouched.

### Phase 4: pinyin & tones bootcamp and tone trainer

- **Bootcamp (week 1):** 7 days, each with sound lessons, tone topics,
  minimal-pair listening, speaking practice and a test. Passing a test (80%)
  unlocks the next day, and you can take a test early. The day's words are
  listed with audio.
- **Sound explanations:** IPA, English, and optional comparisons for 12
  languages, chosen in Settings → Languages I speak.
- **Tone trainer:** single tones, all 20 tone pairs, and tone changes (3+3, 不,
  一). Two modes: identify (hear → pick) and speak (see → say). Rounds favour
  your weakest tones and pairs.
- **Live pitch contour:** pitch detection (YIN) from the microphone, drawn over
  the target tone shape in tone colours. Gives a per-syllable tone guess,
  labelled approximate.
  - Two-note voice-range calibration.
  - Playback of mine, or the model then mine.
  - Self-grading. Works without a microphone.
- **Pinyin chart:** every syllable with audio for each tone. A real character
  read only that way is played, because speech engines can't read bare pinyin.
- **Tracking:** accuracy per tone and per tone pair, ready for the stats page.
- **Data:** the pinyin chart now has a sample character per syllable and tone
  (from CC-CEDICT readings and SUBTLEX-CH frequency). The word list is
  unchanged.

### Phase 3: spaced repetition and saving

- SRS core in `src/srs` (pure TypeScript, no UI): FSRS via ts-fsrs, target
  retention 0.9 (Settings slider 80–95%).
- Five card types per word, each with its own FSRS state: recognition (learn
  day), sentence and listening (+1 day), production (+3), writing (+4, top 300
  characters, one card per character), second sentence (+6).
- Sibling burying: at most one card of a word per study day.
- Review queue: learning steps first, then due reviews, then unlocked new cards.
  Leeches flagged and suspended at 8 lapses. Suspend, bury, and undo for any action.
- New-word limit: 13 a day in week 1, then the setting (33). Halved above 200 due
  reviews, paused above 300. 7-day review forecast.
- XP, levels, daily goal (50 XP) and streaks. A freeze is earned every 7 streak
  days (hold up to 2) and covers a missed day automatically.
- Study days roll over at 4 am local time, so late-night sessions count for the
  day before.
- Progress is an append-only event log in IndexedDB. Each action is saved as it
  happens. Both the database and the event format are versioned, and migrations
  take a backup first.
- Export/import as JSON in Settings → Your progress:
  - Import validates the file, shows a preview, and backs up current progress
    before replacing it.
  - The last 5 automatic backups can be restored.
- Weekly export reminder on Today. A banner appears if progress can't be loaded
  or saved.

### Phase 2: word database

- Reproducible pipeline: `data:fetch` (8 sources, commit pins, SHA-256 checksums),
  `data:build`, `data:check` (zod schemas + integrity rules, runs in CI).
- 1,000 words chosen from SUBTLEX-CH frequency with an HSK 3.0 level 1–4 bonus,
  noise/names excluded; 810 are HSK level 1–2. Teaching order keeps frequency
  order but schedules mission words before each mission unlocks.
- 667 characters plus 286 component-only parts, with components always
  introduced no later than the characters that use them; stroke counts from
  Hanzi Writer data.
- 1,591 real Tatoeba sentences (simplified only, with English). Each teaches
  one new word; words also borrow sentences made only of same-day words.
  88% of the 30-day plan's words (74% in week 1) have one.
- Pinyin chart (422 syllables, 36 finals) and 8 hard-sound groups.
- Tone sandhi (3-3, 不, 一) in `src/lib/sandhi.ts`.
- Review docs: `docs/WORD_LIST.md` (by part of speech) and `docs/DATA_REPORT.md`
  (coverage, polyphonic words, words without a sentence).

### Phase 1: design system

- Full dark/light design tokens with a WCAG AA contrast test (64 checks); feedback
  colors (gold ✓ / neutral ✕) kept apart from tone colors.
- Synthesized sound effects (Web Audio): correct, wrong, combo (rising pitch),
  level-up, tap, reveal, complete; volume, mute and ducking under speech.
- Mandarin TTS wrapper: best zh-CN voice ranking (Cantonese excluded), chosen
  voice, slow speed, long-text splitting, cancel-before-speak.
- Pinyin utilities: tone numbers <-> tone marks.
- Components: Button, ButtonLink, Card, Pinyin (tone colors + optional numbers),
  Hanzi, ProgressRing, XPBar, Kbd, toasts, Modal, SpeakButton, AnswerFeedback,
  FlipCard (3D, reduced-motion fallback), confetti.
- App shell: hash router with lazy pages, bottom nav (mobile) / side nav
  (desktop), skip link, shortcut sheet (?), mute (M).
- Pages: Today (preview), Settings (theme, pinyin, volumes, voice, slow speed,
  words/day), Component lab; placeholders for Journey, Practice, Stats.
- Playwright tests with axe accessibility checks on desktop and mobile.

### Phase 0: scaffold

- Vite + React 18 + TypeScript (strict) app with a dark hello page.
- ESLint 9 (typescript-eslint, react-hooks, jsx-a11y), Prettier.
- Vitest + Testing Library unit tests; Playwright smoke test (desktop + mobile).
- GitHub Actions: CI (lint, format, typecheck, test, build, e2e) and GitHub Pages deploy.
- README, MIT license, data license notes, decision log.
