// A document record's check page by ID (/verify/<id>, as a printed pack's QR code opens it): no
// plant's "not shared by the holder" list, no genetics line, and the way to the document check
// (Argentina walkthrough, 3 Dec 2026, blocker 3). A plant's page is unchanged.
// SPDX-License-Identifier: Apache-2.0
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { makeTranslator, type Translator } from '../../i18n/translate';
import { appEn } from '../../i18n/app/en';
import { appDe } from '../../i18n/app/de';
import { appEs } from '../../i18n/app/es';
import { appFr } from '../../i18n/app/fr';
import { appJa } from '../../i18n/app/ja';

const LANGS: Record<string, Translator> = {
  en: makeTranslator('en', appEn),
  de: makeTranslator('de', appDe),
  es: makeTranslator('es', appEs),
  fr: makeTranslator('fr', appFr),
  ja: makeTranslator('ja', appJa),
};
const state: { tr: Translator } = { tr: LANGS.en };

vi.mock('../../i18n/app', async (orig) => ({
  ...(await orig<typeof import('../../i18n/app')>()),
  useT: () => state.tr,
}));

const { SharedFacts } = await import('./DisclosedFacts');

const draw = (subjectKind?: string) =>
  renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(SharedFacts, { data: { disclosed: [], ...(subjectKind ? { subjectKind } : {}) } }),
    ),
  );

describe('a document record on /verify', () => {
  it('says it is a document and links to the document check, in five languages, with no plant lines', () => {
    for (const [lang, tr] of Object.entries(LANGS)) {
      state.tr = tr;
      const html = draw('document');
      expect(html, lang).toContain('data-verify-document=""');
      expect(html, lang).toContain('href="/check-document"');
      expect(html, lang).toContain(tr.t('app.verify.doc.title'));
      // Neither "Not shared by the holder: …" nor "nothing beyond the basics", nor the genetics line.
      const notShared = tr.t('app.verify.notShared', { list: '' }).split(':')[0].split('：')[0];
      expect(html, lang).not.toContain(notShared);
      expect(html, lang).not.toContain(tr.t('app.verify.sharedNothing'));
    }
    state.tr = LANGS.es;
    expect(draw('document')).not.toContain('No compartido por el titular');
  });

  it('a plant’s page still lists what was not shared', () => {
    state.tr = LANGS.es;
    const html = draw();
    expect(html).toContain('No compartido por el titular');
    expect(html).not.toContain('data-verify-document');
  });
});
