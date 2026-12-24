// When "Show someone" is the next step on a record's page (share-next.ts; review of #431).
// SPDX-License-Identifier: Apache-2.0
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { shareLeads, type ShareFacts } from './share-next';
import { defaultDisclosure, linkMade, registerGrantKeeper, saveGrant } from '../../veilcore/disclosure';
import type { StrainRecord } from '../../veilcore/records';
import { appDe } from '../../i18n/app/de';
import { appEn } from '../../i18n/app/en';
import { appEs } from '../../i18n/app/es';
import { appFr } from '../../i18n/app/fr';
import { appJa } from '../../i18n/app/ja';

const ready: ShareFacts = { own: true, backupIsNext: false, sent: true, shareable: true, shared: false };

describe('Show someone leads until a link is made', () => {
  it('for the holder’s own record, backed up and sent, and only then', () => {
    expect(shareLeads(ready)).toBe(true);
    for (const not of [
      { shared: true },
      { backupIsNext: true },
      { sent: false },
      { own: false },
      { shareable: false },
    ] satisfies Partial<ShareFacts>[])
      expect(shareLeads({ ...ready, ...not }), JSON.stringify(not)).toBe(false);
  });

  it('never goes by the key date stamp: it isn’t one of the facts', () => {
    expect(Object.keys(ready).sort()).toEqual(['backupIsNext', 'own', 'sent', 'shareable', 'shared']);
  });
});

describe('a link made (disclosure.ts linkMade)', () => {
  let n = 0;
  const rec = (more: Partial<StrainRecord> = {}): StrainRecord =>
    ({ id: `VEIL-SHARE-${++n}`, strainName: 'x', recordFingerprint: 'ab'.repeat(32), ...more }) as StrainRecord;
  beforeEach(() => {
    vi.stubGlobal('localStorage', { getItem: () => 'cd'.repeat(32), setItem: () => undefined });
    registerGrantKeeper((id, show) => Promise.resolve(rec({ id, grant: show })));
  });
  afterEach(() => vi.unstubAllGlobals());
  const answers = (status: number) =>
    vi.stubGlobal('fetch', (_u: string, init: { body: string }) =>
      Promise.resolve(
        new Response(
          JSON.stringify(
            status === 200 ? { show: (JSON.parse(init.body) as { show: string[] }).show } : { error: 'no' },
          ),
          { status },
        ),
      ),
    );

  it('goes by the choice kept with the record, an empty one too, or one it still has to be asked about', () => {
    expect(linkMade(rec())).toBe(false);
    expect(linkMade(rec({ grant: [] }))).toBe(true);
    expect(linkMade(rec({ grant: ['existence'] }))).toBe(true);
    expect(linkMade(rec({ grantToConfirm: ['name'] }))).toBe(true);
  });

  it('a link the registry refused is no link, though the choice was kept; the next try makes it', async () => {
    const r = rec();
    answers(500);
    expect(await saveGrant(r, defaultDisclosure())).toHaveProperty('error');
    expect(linkMade({ ...r, grant: ['existence'] })).toBe(false);
    answers(200);
    expect(await saveGrant(r, defaultDisclosure())).not.toHaveProperty('error');
    expect(linkMade(r)).toBe(true);
  });

  it('a failed change to a record already shared leaves it shared', async () => {
    const r = rec({ grant: ['existence'] });
    answers(500);
    expect(await saveGrant(r, defaultDisclosure())).toHaveProperty('error');
    expect(linkMade(r)).toBe(true);
  });
});

describe('the check page before a record’s date', () => {
  it('promises no time, in any language: a buyer’s page can’t know dating is running', () => {
    for (const [lang, d] of Object.entries({ en: appEn, de: appDe, es: appEs, fr: appFr, ja: appJa }))
      for (const k of ['app.verify.verdict.notYet', 'app.verify.verdict.notYetStamped'] as const)
        expect(d[k], `${lang} ${k}`).not.toMatch(/hour|minute|stunde|hora|heure|時間|分/i);
  });
});
