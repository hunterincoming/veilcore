// What the 28 Nov 2026 mainnet run of the license list found on screen, each held here:
// the royalty home card's period, the obligation picker's and line's words, the licensor's page
// and the new holder's terms after a hand-on, hand-on wording that reads as holding, not owning,
// "revoked" after a revoke, and the license proof's time with its time zone.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { nextStartsKey } from './RoyaltyLedger';
import { obligationWords, pickerName } from './OffspringRoyalty';
import { termsAppliesTo } from './DealTerms';
import { ANIMAL_PROFILE } from '../../veilcore/animal-profile';
import { afterHandOn, holderRows, newHolderSteps } from '../../veilcore/hand-on';
import type { License, LicenseTerms, OnChainLicense } from '../../veilcore/licenses';
import type { StrainRecord } from '../../veilcore/records';
import { periodsOf } from '../../veilcore/royalty-periods';
import { localStamp } from '../../veilcore/time';
import { appEn } from '../../i18n/app/en';
import { appDe } from '../../i18n/app/de';
import { appEs } from '../../i18n/app/es';
import { appFr } from '../../i18n/app/fr';
import { appJa } from '../../i18n/app/ja';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const src = (f: string) => fs.readFileSync(path.join(HERE, f), 'utf8');
const ALL = { en: appEn, de: appDe, es: appEs, fr: appFr, ja: appJa } as Record<string, Record<string, string>>;

describe('royalty home card: the period that starts next', () => {
  it('says "first" only for period 1, "next" after it (bug 1)', () => {
    const ps = periodsOf({ every: 'quarter', reportDueDays: 30, paymentDueDays: 14 }, '2026-11-26', '2027-11-26');
    expect(nextStartsKey(ps[0])).toBe('app.roy.home.nextStarts');
    expect(ps[1].from).toBe('2027-02-26');
    expect(nextStartsKey(ps[1])).toBe('app.roy.home.nextPeriodStarts');
    for (const [l, a] of Object.entries(ALL)) expect(a['app.roy.home.nextPeriodStarts'], l).toBeTruthy();
    expect(appEn['app.roy.home.nextPeriodStarts']).toBe('The next period starts on');
  });
});

describe('offspring obligation: names and words', () => {
  const rec = (r: Partial<StrainRecord>) => ({ id: 'VEIL-1BB0', strainName: '', ...r }) as StrainRecord;

  it('the picker calls an animal by its name, or its individual ID, never the record ID when it has one (bug 2)', () => {
    const calf = rec({ strainName: 'Ridge Red calf 1', profile: ANIMAL_PROFILE });
    expect(pickerName([calf], 'VEIL-1BB0')).toBe('Ridge Red calf 1');
    const tagOnly = rec({ refId: 'US840003', profile: ANIMAL_PROFILE });
    expect(pickerName([tagOnly], 'VEIL-1BB0')).toBe('US840003');
    // Not loaded yet (or not on this device): the record ID, as before.
    expect(pickerName([], 'VEIL-1BB0')).toBe('VEIL-1BB0');
    // It reads the records as they load, not a one-off snapshot taken before they had.
    expect(src('OffspringRoyalty.tsx')).toMatch(/const records = useRecords\(\);/);
    expect(src('OffspringRoyalty.tsx')).not.toMatch(/allRecords\(\)/);
  });

  it('the licensee’s own page says "Your record", and that a proposal is theirs to answer (bug 3)', () => {
    expect(obligationWords('licensee', false, 'proposed', true)).toEqual({
      line: 'app.lic.off.ownRecord',
      state: 'app.lic.off.proposedYou',
    });
    expect(obligationWords('issuer', false, 'proposed', false)).toEqual({
      line: 'app.lic.off.theirRecord',
      state: 'app.lic.off.proposed',
    });
    expect(obligationWords('licensee', false, 'in-force', true).state).toBe('app.lic.off.inForce');
    for (const [l, a] of Object.entries(ALL)) {
      expect(a['app.lic.off.ownRecord'], l).toMatch(/<b>\{name\}<\/b> \{key\} · \{state\}/);
      expect(a['app.lic.off.proposedYou'], l).toBeTruthy();
    }
    expect(appEn['app.lic.off.ownRecord']).toMatch(/^Your record/);
    expect(appEn['app.lic.off.proposedYou']).not.toMatch(/waiting for the licensee/);
  });

  it('after a hand-on the licensor still sees the obligation on the earlier holder’s record (bug 4)', () => {
    expect(obligationWords('issuer', true, 'in-force', false).line).toBe('app.lic.off.earlierRecord');
    for (const [l, a] of Object.entries(ALL)) expect(a['app.lic.off.earlierRecord'], l).toMatch(/\{holder\}/);
    // The licensor's page hands the earlier holder's deal to the panel, and never offers to put
    // a new obligation on the earlier holder's record.
    expect(src('RealLicensePanel.tsx')).toMatch(/earlier=\{/);
    expect(src('OffspringRoyalty.tsx')).toMatch(
      /plant && !before && side === 'issuer' && issuerSecret && status === 'none'/,
    );
  });
});

describe('after a hand-on', () => {
  const H = (c: string) => c.repeat(64);
  const terms = { licensee: 'Farm B', licensor: 'Farm A' } as LicenseTerms;
  const handed: OnChainLicense = afterHandOn(
    {
      inviteId: 'LI-OLD',
      acceptToken: 'a',
      issuerToken: 'i',
      identity: H('1'),
      label: '',
      invitedAt: 1,
      issuerNonce: H('2'),
      partySecret: H('3'),
      termsSentAt: 5,
      commitment: H('4'),
      issuerRecord: H('5'),
      licenseeNonce: H('6'),
      activatedAt: 3,
      handOn: {
        inviteId: 'LI-NEW',
        acceptToken: 'na',
        issuerToken: 'ni',
        label: 'Farm C',
        invitedAt: 10,
        commitHash: H('9'),
        issuerNonce: H('a'),
        partySecret: H('b'),
        commitment: H('c'),
        licenseeNonce: H('d'),
        termsSentAt: 11,
      },
    },
    H('e'),
    20,
  );
  const license = { id: 'LIC-1', type: 'license', terms, onChain: handed } as unknown as License;

  it('the licensor’s terms name today’s holder, and who it was handed on from; the terms are unchanged (bug 4)', () => {
    const rows = holderRows(license);
    expect(rows[0]).toEqual({ k: 'Licensee', v: 'Farm C' });
    expect(rows[1]).toEqual({ k: 'Handed on from', v: 'Farm B' });
    expect(license.terms.licensee).toBe('Farm B');
    // Never handed on: the rows are the terms' own.
    const plain = { ...license, onChain: { ...handed, previous: undefined } } as License;
    expect(holderRows(plain)[0]).toEqual({ k: 'Licensee', v: 'Farm B' });
    for (const [l, a] of Object.entries(ALL)) expect(a['app.lic.row.handedOnFrom'], l).toBeTruthy();
  });

  it('the new holder sees who the terms apply to, only when it differs from the name in them (bug 5)', () => {
    expect(termsAppliesTo(terms, 'Farm C')).toBe('Farm C');
    expect(termsAppliesTo(terms, 'Farm B')).toBeUndefined();
    expect(termsAppliesTo(terms, undefined)).toBeUndefined();
    for (const [l, a] of Object.entries(ALL)) expect(a['app.lic.inv.termsName'], l).toMatch(/\{old\}.*\{name\}/s);
  });

  it('the new holder reads the terms under step 4, not under the code step (bug 5)', () => {
    const steps = newHolderSteps({ accepted: true, backedUp: true, agreed: false, live: false, termsIn: true });
    expect(steps.map((s) => s.state)).toEqual(['done', 'done', 'done', 'now', 'later']);
    expect(steps[3].title).toBe('Read the terms and agree');
    // Before the terms arrive, the code is still the step.
    const before = newHolderSteps({ accepted: true, backedUp: true, agreed: false, live: false, termsIn: false });
    expect(before[2].state).toBe('now');
    expect(src('LicenseInvitePage.tsx')).toMatch(/termsIn: offered\?\.ok === true/);
  });

  it('hand-on wording says who holds the license, never whose it is (bug 6)', () => {
    const KEYS = [
      'app.lic.inv.handedOn',
      'app.lic.hh.proposedTo',
      'app.lic.hh.proposed',
      'app.lic.hh.offer',
      'app.lic.hh.takeBackQ',
      'app.lic.hi.ready',
      'app.lic.inv.howHandOn',
    ];
    const OWNING: Record<string, RegExp> = {
      en: /\byours\b|\{name\}’s|theirs/,
      es: /\bsuya\b|\bes de \{name\}|ser de/,
      ja: /のものに|あなたのもの/,
    };
    for (const [l, re] of Object.entries(OWNING)) for (const k of KEYS) expect(ALL[l][k], `${l} ${k}`).not.toMatch(re);
    expect(appEn['app.lic.inv.handedOn']).toMatch(/passes to \{name\}, and you no longer hold it/);
  });
});

describe('after a revoke, and the proof’s time', () => {
  it('a license that was live and is gone says "revoked"; one gone before it was live says "cancelled" (bug 7)', () => {
    const page = src('LicenseInvitePage.tsx');
    expect(page).toMatch(/const wasLive = Boolean\(held\?\.activateTx \|\| held\?\.activatedAt\)/);
    expect(page).toMatch(/wasLive \? 'app\.lic\.inv\.h\.revoked' : 'app\.lic\.inv\.h\.cancelled'/);
    expect(page).toMatch(/wasLive \? 'app\.lic\.inv\.goneRevoked' : 'app\.lic\.inv\.gone'/);
    for (const [l, a] of Object.entries(ALL)) {
      expect(a['app.lic.inv.h.revoked'], l).toBeTruthy();
      expect(a['app.lic.inv.goneRevoked'], l).toBeTruthy();
    }
    expect(appEn['app.lic.inv.h.revoked']).toBe('This license was revoked');
    expect(appEn['app.lic.inv.goneRevoked']).not.toMatch(/cancel/);
  });

  it('the license proof’s time carries its time zone, as the prove-by-link answer does (bug 8)', () => {
    const proof = src('LicenseProof.tsx');
    expect(proof).toMatch(/when: localStamp\(ask\.confirmed\.at, tr\.locale\)/);
    expect(proof).not.toMatch(/toLocaleString\(/);
    expect(localStamp(Date.parse('2026-11-28T15:58:36Z'), 'en-US')).toMatch(/(UTC|GMT|[A-Z]{2,5})$/);
  });
});
