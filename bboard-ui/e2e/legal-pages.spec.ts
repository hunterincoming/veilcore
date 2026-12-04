// The terms of use in all five languages, on a phone: each language shows its own text, says
// which version governs (the Spanish for users in Argentina), has the section for Argentina with
// its link to the privacy policy's section, and fits the screen. The privacy policy itself is in
// a mainnet build only; site-mainnet.test.ts reads its section for Argentina in Spanish.
// SPDX-License-Identifier: Apache-2.0
import { expect, test } from '@playwright/test';
import { expectNoErrors, isolate, watch } from './helpers';

const PAGES = [
  {
    lang: 'en',
    h1: 'Terms of use',
    governs: 'For users in Argentina, the Spanish version of these terms governs.',
    ar: 'If you are in Argentina',
  },
  {
    lang: 'es',
    h1: 'Términos de uso',
    governs: 'Si usted está en la Argentina, rige la versión en español de estos términos.',
    ar: 'Si usted está en la Argentina',
  },
  {
    lang: 'de',
    h1: 'Nutzungsbedingungen',
    governs: 'Für Nutzer in Argentinien gilt die spanische Fassung dieser Bedingungen.',
    ar: 'Wenn Sie in Argentinien sind',
  },
  {
    lang: 'fr',
    h1: 'Conditions d’utilisation',
    governs: 'Pour les utilisateurs en Argentine, la version espagnole de ces conditions fait foi.',
    ar: 'Si vous êtes en Argentine',
  },
  {
    lang: 'ja',
    h1: '利用規約',
    governs: 'アルゼンチンの利用者には、この規約のスペイン語版が適用されます。',
    ar: 'アルゼンチンにお住まいの方へ',
  },
] as const;

for (const p of PAGES)
  test(`the terms of use in ${p.lang}: its own text, which version governs, and the section for Argentina`, async ({
    page,
  }) => {
    const errors = watch(page);
    await isolate(page);
    await page.goto(`/terms?lang=${p.lang}`);
    await expect(page.locator('html')).toHaveAttribute('lang', p.lang);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(p.h1);
    await expect(page.locator('[data-terms-governs]')).toContainText(p.governs);
    await expect(page.locator('[data-terms-updated]')).toBeVisible();
    // No English left in a translation: the old "the English text governs" line is gone.
    if (p.lang !== 'en') await expect(page.getByText('Using VeilCore is free.')).toHaveCount(0);
    const ar = page.locator('#argentina');
    await expect(ar.locator('dt')).toHaveText(p.ar);
    await expect(ar.locator('a[href="/privacy#argentina"]')).toHaveText(p.ar);
    // Fits a phone: nothing runs off the side.
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    if (p.lang === 'es') await page.screenshot({ path: 'test-results/terms-es.png', fullPage: true });
    expectNoErrors(errors);
  });
