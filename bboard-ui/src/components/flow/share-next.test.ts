// When "Show someone" is the next step on a record's page (share-next.ts; review of #431).
// SPDX-License-Identifier: Apache-2.0
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  dateIsNext,
  dnaIsNext,
  readyIsNext,
  sampleIsNext,
  labNeedsYou,
  ownWaitingIsNext,
  shareLeads,
  type ShareFacts,
} from './share-next';
import { LAB_REPORT_METHOD, labReportNotes } from '../stage/lab-report-notes';
import type { SavedReport } from '../../veilcore/saved-report';
import { defaultDisclosure, forgetLink, linkMade, registerGrantKeeper, saveGrant } from '../../veilcore/disclosure';
import type { StrainRecord } from '../../veilcore/records';
import { appDe } from '../../i18n/app/de';
import { appEn } from '../../i18n/app/en';
import { appEs } from '../../i18n/app/es';
import { appFr } from '../../i18n/app/fr';
import { appJa } from '../../i18n/app/ja';

const ready: ShareFacts = {
  own: true,
  backupIsNext: false,
  sent: true,
  shareable: true,
  labNeedsYou: false,
  shared: false,
};

describe('Show someone leads until a link is made', () => {
  it('for the holder’s own record, backed up and sent, and only then', () => {
    expect(shareLeads(ready)).toBe(true);
    for (const not of [
      { shared: true },
      { backupIsNext: true },
      { sent: false },
      { own: false },
      { shareable: false },
      { labNeedsYou: true },
    ] satisfies Partial<ShareFacts>[])
      expect(shareLeads({ ...ready, ...not }), JSON.stringify(not)).toBe(false);
  });

  it('never goes by the key date stamp: it isn’t one of the facts', () => {
    expect(Object.keys(ready).sort()).toEqual(['backupIsNext', 'labNeedsYou', 'own', 'sent', 'shareable', 'shared']);
  });
});

describe('a lab report that needs the holder comes before Show someone', () => {
  const saved = { dnaFingerprint: 'ef'.repeat(32) };
  it('withdrawn, replaced, or waiting to be opened; and while a saved report’s standing isn’t known', () => {
    expect(labNeedsYou(saved, { saved: { kind: 'withdrawn', lab: 'Lab' }, waiting: 0 })).toBe(true);
    expect(labNeedsYou(saved, { saved: { kind: 'replaced', lab: 'Lab' }, waiting: 0 })).toBe(true);
    expect(labNeedsYou({}, { saved: { kind: 'none' }, waiting: 1 })).toBe(true);
    expect(labNeedsYou(saved, { saved: null, waiting: 0 })).toBe(true);
  });
  it('never a report that stands, the holder’s own, or none', () => {
    expect(labNeedsYou(saved, { saved: { kind: 'self' }, waiting: 0 })).toBe(false);
    expect(labNeedsYou({}, { saved: { kind: 'none' }, waiting: 0 })).toBe(false);
    expect(labNeedsYou({}, { saved: null, waiting: 0 })).toBe(false);
  });
});

describe('the DNA step stands in for its rows only while it is the step', () => {
  const r = { id: 'VEIL-D' } as StrainRecord;
  const none: SavedReport = { kind: 'none' };
  const o = { backupIsNext: false, labOnly: false, saved: none, waiting: 0, shareIsNext: false };
  it('with nothing before it and no report saved', () => {
    expect(dnaIsNext(r, o)).toBe(true);
    for (const not of [{ backupIsNext: true }, { labOnly: true }, { waiting: 1 }, { shareIsNext: true }])
      expect(dnaIsNext(r, { ...o, ...not }), JSON.stringify(not)).toBe(false);
    expect(dnaIsNext({ ...r, dnaFingerprint: 'ef'.repeat(32) }, o)).toBe(false);
    expect(dnaIsNext({ ...r, receivedFrom: 'x' }, o)).toBe(false);
  });
});

describe('dating the report, then sending a sample: each is the step only when nothing comes first', () => {
  const sha = 'a1'.repeat(32);
  const r = { id: 'VEIL-T', dnaFingerprint: 'ef'.repeat(32) } as StrainRecord;
  const saved: SavedReport = { kind: 'self', sha };
  const o = { backupIsNext: false, labOnly: false, saved, waiting: 0, shareIsNext: false };
  const dated = [
    {
      id: 'VEIL-U',
      strainName: 'x',
      breedingMethod: LAB_REPORT_METHOD,
      notes: labReportNotes({ sha }),
      parents: [{ name: 'x', recordId: 'VEIL-T' }],
    } as StrainRecord,
  ];
  const none = { kind: 'none' } as const;
  const signed = { kind: 'signed' } as const;
  it('a saved report not dated yet is dated first, whether or not a lab signed for a sample', () => {
    expect(dateIsNext(r, o, [])).toBe(true);
    for (const receipt of [none, signed, null]) expect(sampleIsNext(r, { ...o, receipt }, [])).toBe(false);
  });
  it('once dated, a sample is next until a lab signs for one', () => {
    expect(dateIsNext(r, o, dated)).toBe(false);
    expect(sampleIsNext(r, { ...o, receipt: none }, dated)).toBe(true);
    expect(sampleIsNext(r, { ...o, receipt: null }, dated)).toBe(true);
    expect(sampleIsNext(r, { ...o, receipt: signed }, dated)).toBe(false);
    // Then it is ready to use, and only then.
    expect(readyIsNext(r, { ...o, receipt: signed }, dated)).toBe(true);
    expect(readyIsNext(r, { ...o, receipt: signed }, [])).toBe(false);
    for (const receipt of [none, null]) expect(readyIsNext(r, { ...o, receipt }, dated)).toBe(false);
  });
  it('a report saved with no file code can’t be dated: a sample is next', () => {
    const old = { ...o, saved: { kind: 'self' } as SavedReport };
    expect(dateIsNext(r, old, [])).toBe(false);
    expect(sampleIsNext(r, { ...old, receipt: none }, [])).toBe(true);
  });
  it('neither while something else is the step, so the list keeps its own form and row', () => {
    for (const not of [
      { backupIsNext: true },
      { labOnly: true },
      { waiting: 1 },
      { shareIsNext: true },
      { saved: null },
      { saved: { kind: 'withdrawn', lab: 'Lab' } as SavedReport },
      { saved: { kind: 'replaced', lab: 'Lab' } as SavedReport },
    ]) {
      expect(dateIsNext(r, { ...o, ...not }, []), JSON.stringify(not)).toBe(false);
      expect(sampleIsNext(r, { ...o, ...not, receipt: none }, dated), JSON.stringify(not)).toBe(false);
      expect(readyIsNext(r, { ...o, ...not, receipt: signed }, dated), JSON.stringify(not)).toBe(false);
    }
    expect(dateIsNext({ ...r, receivedFrom: 'x' }, o, [])).toBe(false);
    expect(dateIsNext({ ...r, dnaFingerprint: undefined }, o, [])).toBe(false);
  });
});

describe('a link made (disclosure.ts linkMade)', () => {
  let n = 0;
  const kept = new Map<string, string>();
  const rec = (more: Partial<StrainRecord> = {}): StrainRecord =>
    ({ id: `VEIL-SHARE-${++n}`, strainName: 'x', recordFingerprint: 'ab'.repeat(32), ...more }) as StrainRecord;
  beforeEach(() => {
    kept.clear();
    kept.set('veilcore.holder.v1', 'cd'.repeat(32));
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => kept.set(k, v),
      removeItem: (k: string) => kept.delete(k),
    });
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

  it('a refused link is still no link after a reload, until a save succeeds; deleting the record forgets it', async () => {
    const r = rec();
    const after: StrainRecord = { ...r, grant: ['existence'] };
    answers(500);
    await saveGrant(r, defaultDisclosure());
    vi.resetModules();
    const again = await import('../../veilcore/disclosure');
    expect(again.linkMade(after)).toBe(false);
    again.registerGrantKeeper((id, show) => Promise.resolve(rec({ id, grant: show })));
    answers(200);
    expect(await again.saveGrant(after, defaultDisclosure())).not.toHaveProperty('error');
    vi.resetModules();
    expect((await import('../../veilcore/disclosure')).linkMade(after)).toBe(true);
    expect(kept.has('veilcore.link-not-made.v1')).toBe(false);
    answers(500);
    const other = rec();
    await saveGrant(other, defaultDisclosure());
    expect(kept.has('veilcore.link-not-made.v1')).toBe(true);
    forgetLink(other.id);
    expect(kept.has('veilcore.link-not-made.v1')).toBe(false);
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

describe('waiting for a sample sent to a lab’s own form (sample-number.ts)', () => {
  const sha = 'a1'.repeat(32);
  const out = { sampleNumbers: { 'OWN-MJ0A1B2C-0A1B2C3D': '48271-95306' } };
  const none: SavedReport = { kind: 'none' };
  const o = { backupIsNext: false, labOnly: false, saved: none, waiting: 0, shareIsNext: false };
  it('before a report: it is the step, which saves one, so the DNA step’s rows stay hidden', () => {
    const r = { id: 'VEIL-W', ...out } as unknown as StrainRecord;
    expect(ownWaitingIsNext(r, o, [])).toBe(true);
    expect(dnaIsNext(r, o)).toBe(true);
    expect(ownWaitingIsNext({ ...r, sampleNumbers: {} }, o, [])).toBe(false);
    // Answered: an entry added for it, and nothing waits.
    const answered = {
      ...r,
      sampleNumbers: { ...out.sampleNumbers, 'OWN-MJ0A1B2C-0A1B2C3D-DMJ0A1B2D': '48271-95306' },
    };
    expect(ownWaitingIsNext(answered, o, [])).toBe(false);
    for (const not of [{ backupIsNext: true }, { labOnly: true }, { waiting: 1 }, { shareIsNext: true }])
      expect(ownWaitingIsNext(r, { ...o, ...not }, []), JSON.stringify(not)).toBe(false);
  });
  it('after a report: once it is dated, before sending or licensing', () => {
    const r = { id: 'VEIL-T', dnaFingerprint: 'ef'.repeat(32), ...out } as unknown as StrainRecord;
    const saved: SavedReport = { kind: 'self', sha };
    const withReport = { ...o, saved };
    const dated = [
      {
        id: 'VEIL-U',
        strainName: 'x',
        breedingMethod: LAB_REPORT_METHOD,
        notes: labReportNotes({ sha }),
        parents: [{ name: 'x', recordId: 'VEIL-T' }],
      } as StrainRecord,
    ];
    expect(ownWaitingIsNext(r, withReport, [])).toBe(false);
    expect(dateIsNext(r, withReport, [])).toBe(true);
    expect(ownWaitingIsNext(r, withReport, dated)).toBe(true);
    expect(sampleIsNext(r, { ...withReport, receipt: { kind: 'none' } }, dated)).toBe(false);
    expect(readyIsNext(r, { ...withReport, receipt: { kind: 'signed' } }, dated)).toBe(false);
  });
});
