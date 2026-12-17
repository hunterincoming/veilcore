// A license commitment the issuer revoked is never issued or approved again from this browser
// (our own check, 1 Dec 2026, gap 4): the contract keeps no record of a revocation, so the issuer's browser
// does, and the backup file carries it so a restore keeps the rule. Nothing is sent anywhere.
// SPDX-License-Identifier: Apache-2.0
import { beforeEach, describe, expect, it, vi } from 'vitest';

const local = new Map<string, string>();
const fileOf = (text: string) => ({ text: () => Promise.resolve(text) }) as unknown as File;
const C1 = 'a1'.repeat(32);
const C2 = 'b2'.repeat(32);

beforeEach(() => {
  vi.unstubAllGlobals();
  local.clear();
  vi.resetModules();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => local.get(k) ?? null,
    setItem: (k: string, v: string) => void local.set(k, v),
    removeItem: (k: string) => void local.delete(k),
    key: (i: number) => [...local.keys()][i] ?? null,
    get length() {
      return local.size;
    },
  });
  // Nothing about a revocation goes to the registry: any request fails the test.
  vi.stubGlobal('fetch', () => {
    throw new Error('no request expected');
  });
});

describe('licenses revoked before', () => {
  it('a revoked commitment is refused; another is not; nothing is sent', async () => {
    const lic = await import('./licenses');
    expect(lic.revokedBefore(C1)).toBe(false);
    lic.rememberRevokedLicense(C1.toUpperCase());
    expect(lic.revokedBefore(C1)).toBe(true);
    expect(lic.revokedBefore(C1.toUpperCase())).toBe(true);
    expect(lic.revokedBefore(C2)).toBe(false);
    expect(lic.revokedBefore(undefined)).toBe(false);
    expect(() => lic.refuseRevokedBefore(C1, 'You revoked this license before.')).toThrow(lic.RevokedBeforeError);
    expect(() => lic.refuseRevokedBefore(C1, 'You revoked this license before.')).toThrow(
      'You revoked this license before.',
    );
    expect(() => lic.refuseRevokedBefore(C2, 'x')).not.toThrow();
    // Kept once, in this browser only.
    lic.rememberRevokedLicense(C1);
    expect(JSON.parse(local.get('veilcore.issuer-revoked.v1')!)).toEqual([C1]);
  });

  it('junk in storage or a file is ignored, never refused as a license', async () => {
    local.set('veilcore.issuer-revoked.v1', JSON.stringify(['not hex', 7, C2]));
    const lic = await import('./licenses');
    expect(lic.revokedLicensesForBackup()).toEqual([C2]);
    expect(lic.mergeRevokedLicenses({ C1 })).toBe(0);
    expect(lic.mergeRevokedLicenses(['zz', 3, null])).toBe(0);
    expect(lic.revokedLicensesForBackup()).toEqual([C2]);
    local.set('veilcore.issuer-revoked.v1', '{broken');
    expect(lic.revokedLicensesForBackup()).toEqual([]);
  });

  it('a license revoked in a restored file’s deal entry counts too', async () => {
    const lic = await import('./licenses');
    lic.mergeIssuerDeals({
      'LIC-1': { inviteId: 'LI-1', partySecret: 'cd'.repeat(32), commitment: C2, revokeTx: 'tx-1' },
      'LIC-2': { inviteId: 'LI-2', partySecret: 'ef'.repeat(32), commitment: C1 },
    });
    expect(lic.revokedBefore(C2)).toBe(true);
    // Issued but never revoked: not refused.
    expect(lic.revokedBefore(C1)).toBe(false);
  });
});

describe('in the backup file', () => {
  it('the file carries them, a file without them is not a full backup, and a restore keeps the rule', async () => {
    const lic = await import('./licenses');
    const backup = await import('./backup');
    expect(backup.backupContents().revokedLicenses).toBeUndefined();
    lic.rememberRevokedLicense(C1);
    const contents = backup.backupContents();
    expect(contents.revokedLicenses).toEqual([C1]);

    // A file made before the revocation doesn't hold it: it isn't counted as a full backup.
    const { revokedLicenses: _r, ...older } = contents;
    void _r;
    const stale = await backup.checkBackup(fileOf(JSON.stringify(older)));
    expect(stale.ok).toBe(false);
    expect((await backup.checkBackup(fileOf(JSON.stringify(contents)))).ok).toBe(true);

    // A new device: nothing here, then the file restored.
    local.clear();
    vi.resetModules();
    const fresh = await import('./licenses');
    expect(fresh.revokedBefore(C1)).toBe(false);
    const restoreWith = await import('./backup');
    await restoreWith.restoreAny(fileOf(JSON.stringify(contents)));
    expect(fresh.revokedBefore(C1)).toBe(true);
    // A later restore of an older file never takes one away.
    fresh.mergeRevokedLicenses([C2]);
    expect(fresh.revokedLicensesForBackup()).toEqual([C1, C2].sort());
  });
});

describe('a backup file made before the revoked list existed', () => {
  const ended = { inviteId: 'LI-1', partySecret: 'cd'.repeat(32), commitment: C1, revokeTx: 'tx-1' };
  const gone = { inviteId: 'LI-2', partySecret: 'ef'.repeat(32), commitment: C2, goneSeenAt: 5 };

  it('its deal entries that show a license revoked or gone count as holding it: no needless prompt', async () => {
    const lic = await import('./licenses');
    lic.rememberRevokedLicense(C1);
    lic.rememberRevokedLicense(C2);
    // No revokedLicenses at all, but both licenses ended in its deal entries.
    expect(lic.revokedLicensesMissingFrom(undefined, { 'LIC-1': ended, 'LIC-2': gone })).toEqual([]);
    // A deal entry that only says it was issued doesn't hold the revocation.
    const live = { ...ended, revokeTx: undefined };
    expect(lic.revokedLicensesMissingFrom(undefined, { 'LIC-1': live, 'LIC-2': gone })).toEqual([C1]);
    // Junk in the file's deals is ignored.
    expect(lic.revokedLicensesMissingFrom([], { x: { commitment: C1, revokeTx: 't' } })).toEqual([C1, C2].sort());

    const backup = await import('./backup');
    const { revokedLicenses: _r, ...older } = backup.backupContents();
    void _r;
    const file = { ...older, issuerDeals: { 'LIC-1': ended, 'LIC-2': gone } };
    expect((await backup.checkBackup(fileOf(JSON.stringify(file)))).ok).toBe(true);
    // Without those deal entries, the same file is missing them.
    expect((await backup.checkBackup(fileOf(JSON.stringify(older)))).ok).toBe(false);
  });

  it('restoring it keeps the rule for the licenses its deal entries show ended', async () => {
    const lic = await import('./licenses');
    expect(lic.mergeRevokedLicenses(undefined, { 'LIC-1': ended, 'LIC-2': gone })).toBe(2);
    expect(JSON.parse(local.get('veilcore.issuer-revoked.v1')!)).toEqual([C1, C2].sort());
    expect(lic.revokedBefore(C1)).toBe(true);
    expect(lic.revokedBefore(C2)).toBe(true);
  });
});
