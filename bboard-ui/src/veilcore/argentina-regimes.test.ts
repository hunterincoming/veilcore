// Which Argentine rules a sentence cites, and for whom (docs/argentina-rules.md). Res. ARICCAME
// 69/2026 is the licence regime for non-psychoactive hemp: its duties bind hemp licensees, not an
// association under REPROCANN, which works under Res. MS 800/2021 art. 4 ter (as incorporated by
// Res. MS 1780/2025). A legal review (13 Dec 2026) found on-screen text stating hemp licensees'
// duties as if they bound anyone in Argentina. This keeps every sentence that cites 69/2026 saying
// who it is for, in all five languages, and keeps the association's line where the feature is
// also useful to one.
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { appEn, type AppKey } from '../i18n/app/en';
import { appDe } from '../i18n/app/de';
import { appEs } from '../i18n/app/es';
import { appFr } from '../i18n/app/fr';
import { appJa } from '../i18n/app/ja';

const APP: Record<string, Record<string, string>> = {
  en: appEn,
  de: appDe,
  es: appEs,
  fr: appFr,
  ja: appJa,
};

/** The words that say "for hemp licensees" in each language. */
const HEMP: Record<string, RegExp> = {
  en: /hemp licensees/i,
  de: /Hanflizenz/,
  es: /licencia de cáñamo/,
  fr: /licence de chanvre/,
  ja: /ヘンプの免許保有者/,
};

/** Where the feature is also useful to an association, the sentence says what applies to one. */
const ASSOCIATION_TOO: readonly AppKey[] = [
  'app.lotsheet.intro',
  'app.lotsheet.doc.rule',
  'app.doc.chain.f.lotIdHint',
  'app.doc.transfer.text',
  'app.doc.chain.formed.help.combined',
  'app.doc.chain.formed.help.split',
  'app.discard.guide.not',
];

describe('Argentine rules name who they apply to', () => {
  it('every sentence citing Res. ARICCAME 69/2026 says it is for hemp licensees', () => {
    for (const [lang, strings] of Object.entries(APP)) {
      const cites = Object.entries(strings).filter(([, v]) => /69\/2026/.test(v));
      expect(cites.length, lang).toBeGreaterThanOrEqual(8);
      for (const [key, v] of cites) expect(v, `${lang} ${key}`).toMatch(HEMP[lang]);
    }
  });

  it('where an association can use the feature too, it says what applies to one', () => {
    for (const [lang, strings] of Object.entries(APP))
      for (const key of ASSOCIATION_TOO) expect(strings[key], `${lang} ${key}`).toMatch(/REPROCANN/);
  });

  it('cites the association’s own rules, and never a lot format or procedure they don’t have', () => {
    for (const [lang, strings] of Object.entries(APP)) {
      // Production record: Res. MS 800/2021 art. 4 ter, item (inc.) h.
      for (const key of ['app.lotsheet.intro', 'app.lotsheet.doc.rule', 'app.discard.guide.not'] as const)
        expect(strings[key], `${lang} ${key}`).toMatch(/800\/2021/);
      // Moving material: the Carta de Porte through TAD (Res. MS 1780/2025, Anexo IV).
      expect(strings['app.doc.transfer.text'], lang).toMatch(/Carta de Porte/);
      expect(strings['app.doc.transfer.text'], lang).toMatch(/1780\/2025, Anexo IV|1780\/2025 Anexo IV/);
      // Res. 1780/2025 sets no lot ID format and no combine/split procedure: nothing cites it for one.
      for (const key of [
        'app.doc.chain.f.lotIdHint',
        'app.doc.chain.formed.help.combined',
        'app.doc.chain.formed.help.split',
      ] as const)
        expect(strings[key], `${lang} ${key}`).not.toMatch(/1780|800\/2021/);
    }
  });

  it('the Spanish keeps the hemp qualifier next to the citation', () => {
    expect(APP.es['app.lotsheet.doc.rule']).toMatch(/^Para quien tiene licencia de cáñamo \(Res\. ARICCAME 69\/2026\)/);
    expect(APP.es['app.lotsheet.intro']).toContain('Si tiene licencia de cáñamo (Res. ARICCAME 69/2026)');
    expect(APP.es['app.discard.guide.not']).toContain('Si tiene licencia de cáñamo (Res. ARICCAME 69/2026, Anexo VI)');
  });
});
