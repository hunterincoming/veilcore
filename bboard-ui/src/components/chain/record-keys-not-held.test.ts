// A record's key section when this browser has no keys for it (RecordKeysPanel.tsx), drawn: a
// passkey user is told both ways back and gets a visible link to the passkey restore beside the
// file button; anyone else sees exactly what they saw before. In all five languages.
// SPDX-License-Identifier: Apache-2.0
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { makeTranslator, type Translator } from '../../i18n/translate';
import { appEn } from '../../i18n/app/en';
import { appDe } from '../../i18n/app/de';
import { appEs } from '../../i18n/app/es';
import { appFr } from '../../i18n/app/fr';
import { appJa } from '../../i18n/app/ja';

const LANGS = { en: appEn, de: appDe, es: appEs, fr: appFr, ja: appJa } as const;
let current: Translator = makeTranslator('en', appEn);
vi.mock('../../i18n/app', async (actual) => ({
  ...(await actual<Record<string, unknown>>()),
  useT: () => current,
}));

// No keys for this record in this browser (the state under test), and no locked copy covering them.
vi.mock('../../veilcore/record-keys', async (actual) => ({
  ...(await actual<Record<string, unknown>>()),
  useRecordKeys: () => ({}),
}));
vi.mock('../flow/useSealedCopyHolds', () => ({ useSealedCopyHolds: () => false }));
// Whether the record's locked copy on VeilCore holds its keys (set per test).
const locked = { now: false };
vi.mock('../flow/keys-only-here', async (actual) => ({
  ...(await actual<Record<string, unknown>>()),
  keysHeldBySealedCopy: () => locked.now,
}));

import { RecordKeysPanel } from './RecordKeysPanel';
import type { StrainRecord } from '../../veilcore/records';

const escape = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');

const stored = new Map<string, string>();
beforeEach(() => {
  stored.clear();
  vi.stubGlobal('localStorage', {
    get length() {
      return stored.size;
    },
    key: (i: number) => [...stored.keys()][i] ?? null,
    getItem: (k: string) => stored.get(k) ?? null,
    setItem: (k: string, v: string) => void stored.set(k, v),
    removeItem: (k: string) => void stored.delete(k),
  });
});
afterEach(() => {
  locked.now = false;
  vi.unstubAllGlobals();
  current = makeTranslator('en', appEn);
});

const RECORD = { id: 'VEIL-0123456789ABCDEF0123456789ABCDEF', strainName: 'Test plant (test data)' } as StrainRecord;
const draw = () =>
  renderToStaticMarkup(
    React.createElement(MemoryRouter, null, React.createElement(RecordKeysPanel, { record: RECORD })),
  );
const VAULT_KEY = 'k'.repeat(43);

describe('a record’s keys not in this browser', () => {
  it('a passkey user: both ways back, the file button, and a visible link to the passkey restore', () => {
    stored.set('veilcore.vault.v1', JSON.stringify({ key: VAULT_KEY, backedUpAt: 1, backedUpVia: 'copy' }));
    for (const [lang, d] of Object.entries(LANGS)) {
      current = makeTranslator(lang as never, d);
      const html = draw();
      const how = d['app.account.how.passkey'];
      expect(html, lang).toContain('data-record-keys-not-held="passkey"');
      expect(html, lang).toContain(escape(d['app.plant.keys.notHeldPasskey'].replace('{how}', how)));
      expect(html, lang).not.toContain(escape(d['app.plant.keys.notHeld']));
      // The file button stays; the passkey route is a link to /restore beside it.
      expect(html, lang).toContain(escape(d['app.plant.keys.restore']));
      const link = /<a [^>]*data-record-keys-passkey-restore=""[^>]*>/.exec(html)?.[0] ?? '';
      expect(link, lang).toContain('href="/restore"');
      expect(html, lang).toContain(escape(d['app.plant.keys.restorePasskey'].replace('{how}', how)));
    }
  });

  it('anyone else: the file line and the file button, as before, and no passkey link', () => {
    for (const vault of [JSON.stringify({ key: VAULT_KEY, backedUpAt: 1 }), JSON.stringify({ key: VAULT_KEY }), null]) {
      stored.clear();
      if (vault) stored.set('veilcore.vault.v1', vault);
      for (const [lang, d] of Object.entries(LANGS)) {
        current = makeTranslator(lang as never, d);
        const html = draw();
        expect(html, lang).toContain('data-record-keys-not-held="file"');
        expect(html, lang).toContain(escape(d['app.plant.keys.notHeld']));
        expect(html, lang).toContain(escape(d['app.plant.keys.restore']));
        expect(html, lang).not.toContain('data-record-keys-passkey-restore');
      }
    }
  });
});

// Keys removed from this browser on purpose (record-keys.ts forgetKeys): this browser never takes
// them back but from a file that holds them (removed-keys.test.ts), so no link to the passkey
// restore, which can't help here; the line says where they do come back.
describe('a record’s keys removed from this browser', () => {
  const removedHere = () => stored.set('veilcore.record-keys.forgotten.v1', JSON.stringify([RECORD.id]));

  it('a passkey user, with a locked copy: another device brings them back with the passkey or the file; no /restore link', () => {
    locked.now = true;
    for (const [lang, d] of Object.entries(LANGS)) {
      stored.clear();
      stored.set('veilcore.vault.v1', JSON.stringify({ key: VAULT_KEY, backedUpAt: 1, backedUpVia: 'copy' }));
      removedHere();
      current = makeTranslator(lang as never, d);
      const html = draw();
      const how = d['app.account.how.passkey'];
      expect(html, lang).toContain('data-record-keys-removed-here="app.plant.keys.notHeldRemoved"');
      expect(html, lang).toContain(escape(d['app.plant.keys.notHeldRemovedPasskey'].replace('{how}', how)));
      expect(html, lang).not.toContain(escape(d['app.plant.keys.notHeldPasskey'].replace('{how}', how)));
      expect(html, lang).not.toContain('data-record-keys-passkey-restore');
      // A file that holds them still works here.
      expect(html, lang).toContain(escape(d['app.plant.keys.restore']));
    }
  });

  it('kept on this device only (no locked copy): only a file that holds them, for a passkey user and anyone else', () => {
    for (const vault of [
      JSON.stringify({ key: VAULT_KEY, backedUpAt: 1, backedUpVia: 'copy' }),
      JSON.stringify({ key: VAULT_KEY, backedUpAt: 1 }),
    ])
      for (const [lang, d] of Object.entries(LANGS)) {
        stored.clear();
        stored.set('veilcore.vault.v1', vault);
        removedHere();
        current = makeTranslator(lang as never, d);
        const html = draw();
        expect(html, lang).toContain('data-record-keys-removed-here="app.plant.keys.notHeldRemovedGone"');
        expect(html, lang).toContain(escape(d['app.plant.keys.notHeldRemovedGone']));
        expect(html, lang).not.toContain('data-record-keys-passkey-restore');
      }
  });

  it('someone whose backup is a file, with a locked copy: the file here, the file on another device', () => {
    locked.now = true;
    for (const [lang, d] of Object.entries(LANGS)) {
      stored.clear();
      stored.set('veilcore.vault.v1', JSON.stringify({ key: VAULT_KEY, backedUpAt: 1 }));
      removedHere();
      current = makeTranslator(lang as never, d);
      const html = draw();
      expect(html, lang).toContain('data-record-keys-not-held="file"');
      expect(html, lang).toContain(escape(d['app.plant.keys.notHeldRemoved']));
      expect(html, lang).not.toContain('{how}');
      expect(html, lang).not.toContain('data-record-keys-passkey-restore');
    }
  });
});
