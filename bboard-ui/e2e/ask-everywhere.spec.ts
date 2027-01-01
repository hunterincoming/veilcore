// Ask in plain sight on every page, on a phone and a computer, in all five languages (the founder
// looked for it and couldn't find it, Dec 2026):
//   - in the header's first line on the public pages, and on the app's pages on a phone, forms
//     included; the bubble on the app's pages on a computer;
//   - it covers nothing, and the phone's first line stays one line at 360 and 390px;
//   - never on an agreement's screens;
//   - on the public pages it answers with the site's own words, on this device: its files come only
//     when it is pressed, typing sends nothing and keeps nothing, and with no answer it says so.
// ASK_SHOTS=<dir> saves everywhere-*.png for review.
// SPDX-License-Identifier: Apache-2.0
import fs from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { REAL_REGISTRY, expectNoErrors, isolate, watch } from './helpers';

test.skip(REAL_REGISTRY, 'this uses the stand-in registry');

const LANGS = ['en', 'de', 'es', 'fr', 'ja'];
/** A line of the site's words, read from its file (which needs Vite to load). */
const words = (lang: string, key: string): string => {
  const src = fs.readFileSync(new URL(`../src/i18n/${lang}.ts`, import.meta.url), 'utf8');
  const m = new RegExp(
    `^  '${key.replaceAll('.', '\\.')}':\\s*(?:'((?:[^'\\\\]|\\\\.)*)'|"((?:[^"\\\\]|\\\\.)*)")`,
    'm',
  ).exec(src);
  if (!m) throw new Error(`${lang} has no ${key}`);
  return (m[1] ?? m[2]).replace(/\\(.)/g, '$1');
};
const PUBLIC = ['/', '/how-it-works', '/help', '/verify', '/verify/example', '/for-labs'];
const APP = ['/records', '/restore', '/new', '/documents/new', '/records/import'];

const shot = async (page: Page, name: string) => {
  const dir = process.env.ASK_SHOTS;
  if (dir) await page.screenshot({ path: `${dir}/everywhere-${name}.png` });
};

/** Where Ask and the rest of the header's row are, and what is on top at Ask's own place. */
const look = (page: Page) =>
  page.evaluate(() => {
    const box = (el: Element | null) => {
      const r = el?.getBoundingClientRect();
      return r && r.width > 0 ? { l: r.left, r: r.right, t: r.top, b: r.bottom, mid: (r.top + r.bottom) / 2 } : null;
    };
    const ask = document.querySelector('[data-ask-open]') as HTMLElement;
    const header = document.querySelector('[data-site-header]') as HTMLElement;
    const a = ask.getBoundingClientRect();
    const others = [...header.querySelectorAll('a, button, [role="combobox"]')]
      .filter((el) => el !== ask && !el.hasAttribute('data-skip-link'))
      .map(box)
      .filter((x) => x !== null);
    return {
      ask: box(ask),
      inHeader: header.contains(ask),
      fixed: getComputedStyle(ask).position === 'fixed',
      onTop: [0.2, 0.5, 0.8].every((x) =>
        ask.contains(document.elementFromPoint(a.left + a.width * x, a.top + a.height / 2)),
      ),
      // Anything else in the header it touches.
      touching: others.filter(
        (o) => o.l < a.right - 0.5 && o.r > a.left + 0.5 && o.t < a.bottom - 0.5 && o.b > a.top + 0.5,
      ).length,
      mark: box(header.querySelector('a[href="/"]')),
      menu: box(header.querySelector('[data-site-menu-button]')),
      language: box(header.querySelector('[data-language-picker]')),
      mainRight: ((m) => m.getBoundingClientRect().right - parseFloat(getComputedStyle(m).paddingRight))(
        document.querySelector('main')!,
      ),
      sideways: document.documentElement.scrollWidth - innerWidth,
    };
  });

for (const width of [360, 390, 1280])
  for (const lang of LANGS)
    test(`${width}px, ${lang}: Ask is on every page, covers nothing and doesn't break the header's line`, async ({
      page,
    }) => {
      const errors = watch(page);
      await page.setViewportSize({ width, height: 800 });
      await isolate(page);
      const phone = width < 600;
      for (const path of [...PUBLIC, ...APP]) {
        const where = `${path} ${lang} ${width}`;
        await page.goto(`${path}?lang=${lang}`);
        const ask = page.locator('[data-ask-open]');
        await expect(ask, where).toHaveCount(1);
        await expect(ask, where).toBeInViewport({ ratio: 1 });
        await expect(ask, where).toHaveAccessibleName(
          phone || PUBLIC.includes(path) ? words(lang, 'm.ask.title') : /\S/,
        );
        await expect(page.locator('[data-site-header] [data-language-picker]'), where).toBeVisible();
        const seen = await look(page);
        expect(seen.onTop, where).toBe(true);
        expect(seen.sideways, where).toBeLessThanOrEqual(0);
        expect(seen.ask!.b - seen.ask!.t, where).toBeGreaterThanOrEqual(43.5);
        if (seen.inHeader) {
          // In the page's flow, in the header's first line, touching nothing in it.
          expect(seen.fixed, where).toBe(false);
          expect(seen.touching, where).toBe(0);
          expect(Math.abs(seen.ask!.mid - seen.mark!.mid), where).toBeLessThanOrEqual(2);
          if (phone)
            for (const part of [seen.menu, seen.language])
              expect(Math.abs(part!.mid - seen.ask!.mid), where).toBeLessThanOrEqual(2);
        } else {
          // The bubble, on a computer: beside the page's main column, never over it.
          expect(phone, where).toBe(false);
          expect(APP, where).toContain(path);
          expect(seen.mainRight, where).toBeLessThanOrEqual(seen.ask!.l);
        }
        if (['/', '/new', '/records'].includes(path))
          await shot(page, `${width}-${lang}-${path === '/' ? 'home' : path.slice(1)}`);
      }
      expectNoErrors(errors);
    });

test('Ask stays off an agreement’s screens: on the public frame at any width, in the app on a phone', async ({
  page,
}) => {
  const errors = watch(page);
  await isolate(page);
  const frame = ['/license-invite/INV-E2E', '/prove-license/LIC-E2E', '/license/LIC-E2E/sign', '/claim', '/lender'];
  for (const [width, paths] of [
    [390, [...frame, '/license/LIC-E2E', '/record/VEIL-0E2E/license']],
    [1280, frame],
  ] as const) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of paths) {
      await page.goto(path);
      await expect(page.locator('[data-language-picker]'), path).toBeVisible();
      await page.waitForTimeout(500);
      await expect(page.locator('[data-ask-open]'), `${path} ${width}`).toHaveCount(0);
    }
  }
  expectNoErrors(errors);
});

test('on the landing page: fetched only when pressed; answers in the site’s own words, sends and keeps nothing', async ({
  page,
}) => {
  const errors = watch(page);
  await isolate(page);
  const asked: string[] = [];
  page.on('request', (r) => asked.push(r.url()));
  await page.goto('/');
  await expect(page.locator('[data-ask-open]')).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(asked.filter((u) => /PublicAskSheet/.test(u))).toEqual([]);
  await page.locator('[data-ask-open]').click();
  const sheet = page.locator('[data-ask-sheet="public"]');
  await expect(sheet).toBeVisible();
  expect(asked.some((u) => /PublicAskSheet/.test(u))).toBe(true);
  await page.waitForLoadState('networkidle');
  const kept = () =>
    page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie, location.href]));
  const before = await kept();
  const requests = asked.length;

  const answer = page.locator('[data-ask-answer]');
  const ask = async (text: string) => {
    await sheet.locator('[data-ask-input]').fill(text);
    await sheet.locator('[data-ask-input]').press('Enter');
  };
  for (const [text, id, says] of [
    ['what is this?', 'start.1', words('en', 'm.help.start.1a')],
    ['How do I check a record?', 'check.1', words('en', 'm.help.check.1a')],
    ['Is my data private?', 'privacy', words('en', 'm.trust.code')],
    ['What does it cost?', 'start.3', words('en', 'm.help.start.3a')],
    ['Does it prove I own the plant?', 'check.3', "It doesn't show who has rights in the material"],
    ['is this audited', 'audit', 'No independent security audit yet.'],
    ['my backup was stolen', 'backup.2', 'Anyone with the file can open your records'],
    ['how do i make a recrod', 'start.2', 'A phone or computer'],
  ]) {
    await ask(text);
    await expect(answer).toHaveAttribute('data-ask-answer', id);
    await expect(answer).toContainText(says);
  }
  await shot(page, 'answer');
  // The title and the way out stay in view after a long answer.
  await ask('Is my data private?');
  await expect(sheet.getByRole('heading', { level: 2 })).toBeInViewport({ ratio: 1 });
  await expect(sheet.getByRole('button', { name: 'Close' })).toBeInViewport({ ratio: 1 });
  // Unclear: no answer, up to three of our questions, and a tap answers.
  await ask('do i need a lawyer');
  await expect(answer).toHaveAttribute('data-ask-answer', 'ask');
  await expect(answer).toContainText('Did you mean one of these?');
  await shot(page, 'maybe');
  await answer.locator('[data-ask-question="dispute"]').click();
  await expect(answer).toHaveAttribute('data-ask-answer', 'dispute');
  // Not ours: never an answer.
  await ask('is it safe to eat');
  await expect(answer).toHaveAttribute('data-ask-answer', 'none');
  // No answer: it says so, and Help is one tap away.
  await ask('Who will win the football?');
  await expect(answer).toHaveAttribute('data-ask-answer', 'none');
  await expect(answer).toContainText('I don’t have an answer to that.');
  await shot(page, 'no-answer');
  await expect(sheet.locator('[data-ask-help]')).toBeVisible();
  // The buttons answer too.
  for (const id of ['start.1', 'check.1', 'privacy', 'start.3']) {
    await sheet.locator(`[data-ask-question="${id}"]`).click();
    await expect(answer).toHaveAttribute('data-ask-answer', id);
  }
  expect(asked.slice(requests)).toEqual([]);
  expect(await kept()).toBe(before);

  // Closed, focus goes back to the button, and nothing typed is left when it opens again.
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(page.locator('[data-ask-open]')).toBeFocused();
  await page.locator('[data-ask-open]').click();
  await expect(answer).toHaveCount(0);
  await expect(sheet.locator('[data-ask-yours]')).toHaveCount(0);
  await sheet.locator('[data-ask-help]').click();
  await expect(page).toHaveURL(/\/help$/);
  await expect(sheet).toBeHidden();
  expectNoErrors(errors);
});

test('the sheet can’t be fetched: Help opens instead', async ({ page }) => {
  await isolate(page);
  await page.goto('/how-it-works');
  await page.route(/PublicAskSheet/, (r) => r.abort());
  await page.locator('[data-ask-open]').click();
  await expect(page).toHaveURL(/\/help$/);
});

test('with records in this browser, the public Ask leads to them', async ({ page }) => {
  await isolate(page);
  await page.addInitScript(() => localStorage.setItem('veilcore.holder.v1', 'a'.repeat(64)));
  await page.goto('/how-it-works');
  await page.locator('[data-ask-open]').click();
  await expect(page.locator('[data-ask-yours]')).toHaveAttribute('href', '/records');
});

// The word beside the icon: shown wherever the line has room for it, by widths measured here.
test('the word "Ask" shows where it fits, at the measured width in each language, and nothing wraps', async ({
  page,
}) => {
  test.setTimeout(400_000);
  await isolate(page);
  const file = fs.readFileSync(new URL('../src/components/ask/AskHeaderButton.tsx', import.meta.url), 'utf8');
  for (const lang of LANGS) {
    const room = Number(new RegExp(`\\b${lang}: (\\d+)`).exec(/ASK_WORD_ROOM[^\n]*/.exec(file)![0])![1]);
    const natural: number[] = [];
    for (const path of ['/', '/verify/example', '/records']) {
      for (const width of [320, 340, 345, 346, 360, 375, 390, 412, 430, 599]) {
        await page.setViewportSize({ width, height: 800 });
        if (width === 320) await page.goto(`${path}?lang=${lang}`);
        const where = `${path} ${lang} ${width}`;
        await expect(page.locator('[data-ask-open]'), where).toBeVisible();
        await expect(page.locator('[data-site-header] [data-language-picker] svg').first(), where).toBeVisible();
        const seen = await look(page);
        for (const part of [seen.mark, seen.menu, seen.language])
          expect(Math.abs(part!.mid - seen.ask!.mid), where).toBeLessThanOrEqual(2);
        expect(seen.touching, where).toBe(0);
        expect(seen.sideways, where).toBeLessThanOrEqual(0);
        const w = await page.evaluate(() => {
          const button = document.querySelector('[data-ask-open]') as HTMLElement;
          const word = button.querySelector('span') as HTMLElement;
          const shown = getComputedStyle(word).display !== 'none';
          const place = button.parentElement!.getBoundingClientRect().width;
          const was = word.style.display;
          word.style.display = 'inline';
          const natural = button.getBoundingClientRect().width;
          word.style.display = was;
          return { shown, place, natural };
        });
        natural.push(w.natural);
        // Shown exactly when the place has the room, and then it fits.
        expect(w.shown, `${where} ${JSON.stringify(w)}`).toBe(w.place >= room);
        if (w.shown) expect.soft(w.natural, where).toBeLessThanOrEqual(w.place + 0.01);
        if (lang === 'en' && width >= 360) expect(w.shown, `${where} ${JSON.stringify(w)}`).toBe(true);
      }
    }
    const widest = Math.max(...natural);
    if (process.env.ASK_SHOTS) console.log(lang, 'measured', widest, 'listed', room);
    expect.soft(room, `${lang}: measured ${widest}`).toBeGreaterThanOrEqual(widest);
    expect(room - widest, `${lang}: measured ${widest}`).toBeLessThan(9);
  }
});

/** The list src/ask/in-app.test.ts reads, here typed into the real sheet. */
const inAppQuestions = fs
  .readFileSync(new URL('../src/ask/in-app-questions.tsv', import.meta.url), 'utf8')
  .split('\n')
  .filter((l) => l && !l.startsWith('#'))
  .map((l) => l.split('\t'));

test('in the app, in every language: a question never opens a new record, a request does', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = watch(page);
  await isolate(page);
  for (const lang of LANGS) {
    await page.goto(`/records?lang=${lang}`);
    await page.locator('[data-ask-open]').click();
    const sheet = page.locator('[data-ask-sheet]');
    for (const [, right, text] of inAppQuestions.filter((q) => q[0] === lang)) {
      const where = `${lang} "${text}"`;
      const before = await sheet.locator('[data-ask-turn]').count();
      await sheet.locator('[data-ask-input]').fill(text);
      await sheet.locator('[data-ask-input]').press('Enter');
      // The sheet keeps the last 20 turns.
      if (before < 20) await expect(sheet.locator('[data-ask-turn]'), where).toHaveCount(before + 1);
      const turn = sheet.locator('[data-ask-turn]').last();
      await expect(turn, where).toContainText(text.trim());
      if (right.startsWith('!')) await expect(turn.locator('[data-ask-draft]'), where).toHaveCount(1);
      else {
        await expect(turn.locator('[data-ask-draft]'), where).toHaveCount(0);
        await expect(turn.locator('[data-ask-card="go"]'), where).toHaveCount(0);
        if (right.startsWith('='))
          await expect(turn.locator('[data-ask-answer]'), where).toHaveAttribute('data-ask-answer', right.slice(1));
      }
    }
  }
  expectNoErrors(errors);
});

test('in the app, in every language: a button’s own words, typed, do what the button does', async ({ page }) => {
  test.setTimeout(200_000);
  await isolate(page);
  for (const lang of LANGS) {
    await page.goto(`/records?lang=${lang}`);
    await page.locator('[data-ask-open]').click();
    const sheet = page.locator('[data-ask-sheet]');
    const cards = sheet.locator('[data-ask-turn]');
    const does = () =>
      cards
        .last()
        .evaluate(
          (el) =>
            `${el.getAttribute('data-ask-turn')} ${el.querySelector('[data-ask-draft]')?.getAttribute('data-ask-draft') ?? el.querySelector('[data-ask-card="go"]')?.textContent ?? ''}`,
        );
    for (const action of ['record', 'clones', 'offspring', 'cross', 'due', 'explain', 'search']) {
      const chip = sheet.locator(`[data-ask-chip="${action}"]`).first();
      const label = (await chip.textContent())!;
      await chip.click();
      const pressed = await does();
      const before = await cards.count();
      await sheet.locator('[data-ask-input]').fill(label);
      await sheet.locator('[data-ask-input]').press('Enter');
      if (before < 20) await expect(cards, `${lang} ${label}`).toHaveCount(before + 1);
      await expect(cards.last(), `${lang} ${label}`).toContainText(label);
      expect(await does(), `${lang} ${label}`).toBe(pressed);
    }
  }
});

test('in the app: record actions first; a general question gets the site’s own answer', async ({ page }) => {
  const errors = watch(page);
  await isolate(page);
  await page.goto('/records');
  await page.locator('[data-ask-open]').click();
  const sheet = page.locator('[data-ask-sheet]');
  const ask = async (text: string) => {
    await sheet.locator('[data-ask-input]').fill(text);
    await sheet.locator('[data-ask-input]').press('Enter');
  };
  await ask('new plant Silver Lantern');
  await expect(sheet.locator('[data-ask-draft]')).toBeVisible();
  await expect(sheet.locator('[data-ask-answer]')).toHaveCount(0);
  await ask('what does it cost?');
  await expect(sheet.locator('[data-ask-answer="start.3"]')).toContainText(words('en', 'm.help.start.3a'));
  await ask('is weed legal');
  await expect(sheet.locator('[data-ask-turn]').last().locator('[data-ask-answer]')).toHaveCount(0);
  await expect(sheet.locator('[data-ask-card="miss"]')).toHaveCount(1);
  await ask('do i need a lawyer');
  const last = sheet.locator('[data-ask-turn]').last();
  await last.locator('[data-ask-question="dispute"]').click();
  await expect(last.locator('[data-ask-answer="dispute"]')).toBeVisible();
  await shot(page, 'app-answer');
  expectNoErrors(errors);
});
