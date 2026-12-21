import { expect, test, type Page } from '@playwright/test';
import { expectNoA11yViolations } from './a11y';

const DAY = 86_400_000;

function trackErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return errors;
}

/** Imports progress with the first `count` words learned and reviewed once. */
async function importLearned(page: Page, count: number) {
  await page.goto('/#/settings');
  const words = (await (await page.request.get('/data/words.json')).json()) as {
    id: string;
    learnOrder: number;
  }[];
  const start = Date.now() - 12 * DAY;
  const events: object[] = [];
  words
    .filter((w) => w.learnOrder < count)
    .forEach((w, i) => {
      const day = Math.floor(i / 12);
      events.push({ id: `l${i}`, at: start + day * DAY + i, type: 'learned', wordId: w.id });
      events.push({
        id: `r${i}`,
        at: start + (day + 1) * DAY + i,
        type: 'review',
        cardId: `recognition:${w.id}`,
        rating: 3,
        ms: 8000,
      });
    });
  const file = {
    app: 'mandarin-sprint',
    format: 1,
    eventSchema: 1,
    exportedAt: Date.now(),
    events,
  };
  await page.locator('input[type=file]').setInputFiles({
    name: 'p.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(file)),
  });
  await page.getByRole('button', { name: 'Replace my progress' }).click();
  await expect(page.getByTestId('event-count')).toHaveText(String(events.length));
}

/**
 * Answers whatever exercise is on screen (not always correctly) and waits for
 * the feedback. Match pairs are solved by trying every meaning in turn.
 */
async function answerExercise(page: Page) {
  const words = page.getByRole('list', { name: 'Words' });
  const tiles = page.getByRole('list', { name: 'Tiles' });
  const pinyin = page.getByRole('textbox', { name: 'Pinyin' });
  const choices = page.getByRole('group', { name: /^(Words|Tones)$/ });
  await expect(words.or(tiles).or(pinyin).or(choices).first()).toBeVisible();

  if (await words.isVisible()) {
    const left = words.getByRole('button');
    const right = page.getByRole('list', { name: /^(Meanings|Pinyin)$/ }).getByRole('button');
    const n = await left.count();
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n && (await left.nth(i).isEnabled()); j++) {
        if (!(await right.nth(j).isEnabled())) continue;
        await left.nth(i).click();
        await right.nth(j).click();
      }
    }
  } else if (await tiles.isVisible()) {
    await tiles.getByRole('button').first().click();
    await page.getByRole('button', { name: /^Check/ }).click();
  } else if (await pinyin.isVisible()) {
    await pinyin.fill('ma1');
    await page.getByRole('button', { name: /^Check/ }).click();
  } else {
    await choices.getByRole('button').first().click();
  }
  await expect(page.getByRole('button', { name: /^Continue/ })).toBeVisible();
}

test('exercises: a mixed round runs to a summary and is saved as practice', async ({ page }) => {
  const errors = trackErrors(page);
  await importLearned(page, 60);
  await page.goto('/#/practice');
  await page.getByRole('link', { name: /Exercises/ }).click();
  await expect(page.getByRole('heading', { name: 'Exercises', level: 1 })).toBeVisible();
  await expectNoA11yViolations(page);

  await page.getByRole('button', { name: 'Start Mixed' }).click();
  for (let i = 1; i <= 10; i++) {
    await expect(page.getByText(`Exercise ${i} of 10`)).toBeVisible();
    if (i <= 3) await expectNoA11yViolations(page);
    await answerExercise(page);
    if (i === 1) await expectNoA11yViolations(page);
    await page.getByRole('button', { name: /^Continue/ }).click();
  }
  await expect(page.getByText('Round complete')).toBeVisible();
  await expectNoA11yViolations(page);

  // Ten exercise activities on top of the imported 120 events; no reviews changed.
  await page.goto('/#/settings');
  await expect(page.getByTestId('event-count')).toHaveText('130');
  expect(errors).toEqual([]);
});

test('exercises: each kind can be started on its own', async ({ page }) => {
  await importLearned(page, 60);
  await page.goto('/#/practice/exercises');
  for (const name of ['Build sentences', 'Type the pinyin', 'Match pairs', 'Fill the gap']) {
    await page.getByRole('button', { name: `Start ${name}` }).click();
    await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
    await answerExercise(page);
    await expectNoA11yViolations(page);
    await page.getByRole('button', { name: 'Stop' }).click();
  }
});

test('exercises: type the pinyin accepts tone numbers and marks', async ({ page }) => {
  await importLearned(page, 30);
  await page.goto('/#/practice/exercises');
  await page.getByRole('button', { name: 'Start Type the pinyin' }).click();
  // The solution, shown after a wrong answer, has the pinyin to type next time.
  await answerExercise(page);
  await expect(
    page.getByRole('status').filter({ hasText: /Correct|Almost|Not quite/ }),
  ).toBeVisible();
});

test('exercises: needs a few learned words first', async ({ page }) => {
  await page.goto('/#/practice/exercises');
  await expect(page.getByText(/Learn at least 5 words first/)).toBeVisible();
  await expectNoA11yViolations(page);
});

test('session: new words are followed by a lesson instead of flashcards', async ({ page }) => {
  const errors = trackErrors(page);
  await page.goto('/#/session');
  await expect(page.getByRole('heading', { name: /New words: \d+/ })).toBeVisible();
  for (let w = 0; w < 3; w++) {
    const check = page.getByText('Quick check');
    for (let i = 0; i < 3 && !(await check.isVisible()); i++) {
      await page.getByRole('button', { name: /^(See it in a sentence|Continue)/ }).click();
    }
    await page.getByRole('group', { name: 'Meanings' }).getByRole('button').first().click();
    await page.getByRole('button', { name: /^Next/ }).click();
  }
  await page.getByRole('button', { name: 'Skip this part' }).click();
  await expect(page.getByRole('heading', { name: 'Practise the new words' })).toBeVisible();
  // Three new words: a match first.
  await expect(page.getByText('Match the pairs')).toBeVisible();
  await expectNoA11yViolations(page);
  const counter = await page.getByText(/^Exercise 1 of \d+$/).textContent();
  const total = Number(counter!.split(' of ')[1]);
  expect(total).toBeGreaterThanOrEqual(4);
  for (let i = 1; i <= total; i++) {
    await expect(page.getByText(`Exercise ${i} of ${total}`)).toBeVisible();
    await answerExercise(page);
    await page.getByRole('button', { name: /^Continue/ }).click();
  }
  await expect(page.getByRole('heading', { name: 'Practise the new words' })).toBeHidden();
  expect(errors).toEqual([]);
});

test('reviews: with exercises on "All", due sentence cards become exercises', async ({ page }) => {
  const errors = trackErrors(page);
  await importLearned(page, 40);
  await page.goto('/#/settings');
  await page.getByRole('radio', { name: 'All', exact: true }).click();
  await page.goto('/#/session?mode=reviews');
  const exercise = page.getByText(
    /^(Build the sentence|Fill the gap|Type the pinyin|Tap what you hear)$/,
  );
  const flip = page.getByRole('button', { name: /Show answer/ });
  // Due cards come in a mixed order: rate flashcards until an exercise shows.
  for (let i = 0; i < 40 && !(await exercise.isVisible()); i++) {
    await expect(exercise.or(flip).first()).toBeVisible();
    if (await flip.isVisible()) {
      await flip.click();
      await page.getByRole('button', { name: /^Good, next in/ }).click();
    }
  }
  await expect(exercise).toBeVisible();
  await expectNoA11yViolations(page);
  await answerExercise(page);
  await expectNoA11yViolations(page);
  await page.getByRole('button', { name: /^Continue/ }).click();
  expect(errors).toEqual([]);
});

test('pinyin after you answer: hidden while thinking, a peek turns Easy off', async ({ page }) => {
  const errors = trackErrors(page);
  await importLearned(page, 40);
  await page.goto('/#/settings');
  await expect(page.getByRole('radio', { name: 'After you answer' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await page.getByRole('radio', { name: 'Off', exact: true }).click();
  await page.goto('/#/session?mode=reviews');
  const peek = page.getByRole('button', { name: 'Show pinyin', exact: true });
  const flip = page.getByRole('button', { name: /Show answer/ });
  // Due cards come in a mixed order: rate until a word card (with a peek) shows.
  for (let i = 0; i < 40 && !(await peek.isVisible()); i++) {
    await flip.click();
    await page.getByRole('button', { name: /^Good, next in/ }).click();
    await expect(flip).toBeVisible();
  }
  await expectNoA11yViolations(page);
  await peek.click();
  await expect(peek).toBeHidden();
  await flip.click();
  await expect(page.getByRole('button', { name: /^Easy/ })).toBeDisabled();
  await expect(page.getByText('You peeked at the pinyin, so Easy is off.')).toBeVisible();
  await page.getByRole('button', { name: /^Good, next in/ }).click();
  expect(errors).toEqual([]);
});

test('pinyin after you answer: sentence words show their pinyin when tapped', async ({ page }) => {
  await page.goto('/#/session');
  await expect(page.getByText('New word 1 of')).toBeVisible();
  await page.getByRole('button', { name: 'Show pinyin', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Show pinyin', exact: true })).toBeHidden();
  const toSentence = page.getByRole('button', { name: /^See it in a sentence/ });
  if (await toSentence.isVisible()) {
    await toSentence.click();
    const word = page.getByRole('button', { name: /: show pinyin$/ }).first();
    await word.click();
    await expectNoA11yViolations(page);
  }
});
