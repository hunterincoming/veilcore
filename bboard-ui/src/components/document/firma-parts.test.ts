// The firma digital line and its details, drawn in every language (FirmaParts.tsx): the Spanish
// line is the one Argentine readers expect, and every date in the details formats (a dateStyle
// with a time once broke the page).
// SPDX-License-Identifier: Apache-2.0
import { afterEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { makeTranslator, type Translator } from '../../i18n/translate';
import { appEn } from '../../i18n/app/en';
import { appDe } from '../../i18n/app/de';
import { appEs } from '../../i18n/app/es';
import { appFr } from '../../i18n/app/fr';
import { appJa } from '../../i18n/app/ja';
import { FirmaDetails, FirmaLine, type FirmaView } from './FirmaParts';

const LANGS = { en: appEn, de: appDe, es: appEs, fr: appFr, ja: appJa } as const;
type Lang = keyof typeof LANGS;
let current: Translator = makeTranslator('en', appEn);
vi.mock('../../i18n/app', async (actual) => ({
  ...(await actual<Record<string, unknown>>()),
  useT: () => current,
}));

const render = async (el: React.ReactElement, lang: Lang): Promise<string> => {
  current = makeTranslator(lang, LANGS[lang]);
  const { LanguageProvider } = await import('../../i18n');
  vi.stubGlobal('window', {
    localStorage: { getItem: () => null, setItem: () => undefined },
    location: { search: '', origin: 'https://test.veilcore.org' },
  });
  try {
    return renderToStaticMarkup(React.createElement(LanguageProvider, null, el));
  } finally {
    vi.unstubAllGlobals();
  }
};
afterEach(() => vi.unstubAllGlobals());

const digital: FirmaView = {
  digital: true,
  name: 'María Pérez',
  id: 'CUIL 20123456786',
  org: 'Laboratorio S.A.',
  issuer: 'AC ONTI',
  root: 'AC Raíz 2016',
  signingTime: '2026-11-30T14:02:11Z',
  timestamp: { time: '2026-11-30T14:02:12Z', tsa: 'Some TSA', traced: false },
  whole: true,
  revocation: { kind: 'revoked', at: '2026-12-01T00:00:00Z', crlDate: '2026-12-02T00:00:00Z' },
};

describe('the firma digital line', () => {
  it('in Spanish: Firmado digitalmente por: name, organisation, certificado emitido por the certifier', async () => {
    const html = await render(React.createElement(FirmaLine, { v: digital }), 'es');
    expect(html).toContain('Firmado digitalmente por: María Pérez, Laboratorio S.A., certificado emitido por AC ONTI');
  });

  for (const lang of ['en', 'de', 'es', 'fr', 'ja'] as const)
    it(`its details draw in ${lang}, every date included`, async () => {
      for (const v of [
        digital,
        {
          ...digital,
          digital: false,
          reason: 'no-chain' as const,
          root: undefined,
          issuer: 'Other CA',
          signingTime: undefined,
        },
        {
          ...digital,
          timestamp: { ...digital.timestamp!, traced: true },
          revocation: { kind: 'good' as const, crlDate: '2026-11-30T00:00:00Z' },
        },
      ]) {
        const html = await render(React.createElement(FirmaDetails, { v }), lang);
        expect(html).toContain('2026');
        expect(html).not.toMatch(/\{[a-z]+\}/);
      }
    });
});
