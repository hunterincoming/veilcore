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
import { FirmaDetails, FirmaLine, signedFileName, type FirmaView } from './FirmaParts';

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
  it('in Spanish: Firmado digitalmente por: the person, certificado emitido por the certifier; green', async () => {
    const html = await render(React.createElement(FirmaLine, { v: { ...digital, certifierListed: true } }), 'es');
    expect(html).toContain('Firmado digitalmente por: María Pérez, certificado emitido por AC ONTI');
    // The organisation is in the details, never in the line: a certificate names a person.
    expect(html).not.toContain('María Pérez, Laboratorio');
    expect(html).toContain('data-firma="digital"');
  });

  it('never green when something was added after signing, or the certifier is off today’s list', async () => {
    for (const lang of ['en', 'de', 'es', 'fr', 'ja'] as const) {
      const notWhole = await render(
        React.createElement(FirmaLine, { v: { ...digital, certifierListed: true, whole: false } }),
        lang,
      );
      expect(notWhole).toContain('data-firma="digital-not-whole"');
      expect(notWhole).not.toContain('MuiAlert-colorSuccess');
      const former = await render(React.createElement(FirmaLine, { v: { ...digital, certifierListed: false } }), lang);
      expect(former).toContain('data-firma="digital-former"');
      expect(former).not.toContain('MuiAlert-colorSuccess');
    }
    const es = await render(
      React.createElement(FirmaLine, { v: { ...digital, certifierListed: true, whole: false } }),
      'es',
    );
    expect(es).toContain('se le agregó algo después de la firma');
  });

  it('only signatures, time stamps or revocation data came after: blue, never green, for the signed version', async () => {
    for (const lang of ['en', 'de', 'es', 'fr', 'ja'] as const) {
      const v = {
        ...digital,
        certifierListed: true,
        whole: false,
        laterOnly: true,
        added: ['signature', 'validation'] as const,
      };
      const html = await render(React.createElement(FirmaLine, { v, onSaveSigned: () => undefined }), lang);
      expect(html).toContain('data-firma="digital-later"');
      expect(html).toContain('MuiAlert-colorInfo');
      expect(html).not.toContain('MuiAlert-colorSuccess');
      expect(html).toContain('data-firma-added="known"');
      expect(html).toContain('data-firma-save=""');
      const T = (k: string) => (LANGS[lang] as Record<string, string>)[k] ?? (appEn as Record<string, string>)[k];
      expect(html).toContain(T('app.doc.firma.saveSigned'));
      expect(html).toContain(T('app.doc.firma.added.signature'));
      const details = await render(React.createElement(FirmaDetails, { v }), lang);
      expect(details).toContain(LANGS[lang]['app.doc.firma.d.laterOnly'] ?? appEn['app.doc.firma.d.laterOnly']);
    }
    const es = await render(
      React.createElement(FirmaDetails, { v: { ...digital, whole: false, laterOnly: true } }),
      'es',
    );
    expect(es).toContain('solo se le agregaron otras firmas, sellos de tiempo o listas de certificados revocados');
    const esLine = await render(
      React.createElement(FirmaLine, {
        v: { ...digital, certifierListed: true, whole: false, laterOnly: true, added: ['signature', 'validation'] },
      }),
      'es',
    );
    expect(esLine).toContain('Esta comprobación es de la versión que se firmó.');
    expect(esLine).toContain(
      'Agregado después de la firma: otra firma y datos para comprobar los certificados más adelante.',
    );
    // No file at hand (the record's own page): no save button.
    expect(esLine).not.toContain('data-firma-save');
  });

  it('anything else added: amber, says so, and offers the signed version; whole: no save button', async () => {
    const notWhole = await render(
      React.createElement(FirmaLine, {
        v: { ...digital, certifierListed: true, whole: false },
        onSaveSigned: () => undefined,
      }),
      'en',
    );
    expect(notWhole).toContain('data-firma="digital-not-whole"');
    expect(notWhole).toContain('MuiAlert-colorWarning');
    expect(notWhole).toContain('Save the signed version');
    // The headline already says something was added: no second line repeating it.
    expect(notWhole).not.toContain('data-firma-added');
    const electronic = await render(
      React.createElement(FirmaLine, {
        v: { ...digital, digital: false, whole: false },
        onSaveSigned: () => undefined,
      }),
      'en',
    );
    expect(electronic).toContain('data-firma-added="unknown"');
    expect(electronic).toContain('Something was added after signing that this site can’t identify.');
    const whole = await render(
      React.createElement(FirmaLine, { v: { ...digital, certifierListed: true }, onSaveSigned: () => undefined }),
      'en',
    );
    expect(whole).toContain('data-firma="digital"');
    expect(whole).not.toContain('data-firma-save');
  });

  it('the saved file is named in the page’s language', () => {
    const tr = (lang: 'en' | 'es' | 'ja') => makeTranslator(lang, LANGS[lang]);
    expect(signedFileName('informe.PDF', tr('en'))).toBe('informe (signed version).pdf');
    expect(signedFileName('informe.pdf', tr('es'))).toBe('informe (version firmada).pdf');
    expect(signedFileName('informe.pdf', tr('ja'))).toBe('informe (signed version).pdf');
    expect(signedFileName('análisis ñ.pdf', tr('es'))).toBe('analisis_n (version firmada).pdf');
    expect(signedFileName('報告.pdf', tr('en'))).toBe('document (signed version).pdf');
    // Nothing that could be a path or a hidden trick, and never too long.
    for (const n of [
      '../../etc/passwd.pdf',
      'a/b\\c.pdf',
      'a:b*?"<>|.pdf',
      '\u202ecod.exe.pdf',
      'x'.repeat(400) + '.pdf',
    ]) {
      const out = signedFileName(n, tr('es'));
      expect(out).toMatch(/^[A-Za-z0-9._-]+ \(version firmada\)\.pdf$/);
      expect(out.length).toBeLessThanOrEqual(90);
    }
    expect(signedFileName('../../etc/passwd.pdf', tr('en'))).toBe('etc_passwd (signed version).pdf');
  });

  it('a time stamp whose certificate is revoked says so, not that it leads nowhere', async () => {
    const v = { ...digital, timestamp: { ...digital.timestamp!, revoked: true } };
    const en = await render(React.createElement(FirmaDetails, { v }), 'en');
    expect(en).toContain('has its certificate revoked, so it wasn’t used');
    expect(en).not.toContain('doesn’t lead to AC Raíz, so it wasn’t used');
  });

  it('firma electrónica that leads nowhere: a certificate nobody checked', async () => {
    const html = await render(
      React.createElement(FirmaLine, { v: { ...digital, digital: false, reason: 'no-chain', root: undefined } }),
      'es',
    );
    expect(html).toContain(
      'Firma electrónica, no firma digital: un certificado que nadie comprobó dice que firmó María Pérez.',
    );
  });

  for (const lang of ['en', 'de', 'es', 'fr', 'ja'] as const)
    it(`its details draw in ${lang}, every date included`, async () => {
      for (const v of [
        digital,
        { ...digital, revocation: { kind: 'stale' as const, crlDate: '2025-02-01T00:00:00Z' } },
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
