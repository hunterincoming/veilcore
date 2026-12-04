// One list of what a backup carries (backup.ts backupParts), read both for "is there anything to
// back up" and for "is it all backed up" (review of PR 319). Start over and "Remove VeilCore from
// this device" said a checked backup held everything while held licenses, deal keys, a lender's
// claims and lab deliveries were in none, and deleted them. Here, each kind on its own: present,
// counted as not backed up, named in the question's lines, and backed up once a checked file
// holds it.
// SPDX-License-Identifier: Apache-2.0
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';

const local = new Map<string, string>();
const fileOf = (text: string) => ({ text: () => Promise.resolve(text) }) as unknown as File;
const hex = (c: string) => c.repeat(64);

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
  vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
});

/** Each kind the reviewer found missing, put in this browser as the app keeps it. */
const KINDS = {
  heldLicenses: {
    seed: () =>
      local.set(
        'veilcore.held-licenses.v1',
        JSON.stringify([
          {
            inviteId: 'inv-1',
            secret: hex('1'),
            commitment: hex('2'),
            identity: hex('3'),
            issuerRecord: hex('4'),
            licenseeNonce: hex('5'),
            label: 'A license (test data)',
            acceptedAt: 1,
          },
        ]),
      ),
    line: 'A license you hold isn’t in a checked backup.',
  },
  issuerDeals: {
    seed: () =>
      local.set('veilcore.issuer-deals.v1', JSON.stringify({ 'lic-1': { inviteId: 'inv-2', partySecret: hex('6') } })),
    line: 'The keys of a license you gave aren’t in a checked backup.',
  },
  lender: {
    seed: () =>
      local.set(
        'veilcore.lender.v1',
        JSON.stringify({
          name: 'A lender (test data)',
          secret: hex('7'),
          recoverySecret: hex('8'),
          identity: hex('9'),
          createdAt: 1,
          claims: [{ record: hex('a'), claim: hex('b'), words: 'pledged (test data)', salt: hex('c'), createdAt: 2 }],
        }),
      ),
    line: 'Your lender key and claims aren’t in a checked backup.',
  },
  deliveries: {
    seed: () =>
      local.set(
        'veilcore.lab-deliveries.v1',
        JSON.stringify({ 'T-1': { transferId: 'T-1', receivedRecordId: 'VEIL-1', recipient: 'lock', receivedAt: 1 } }),
      ),
    line: 'A delivery you received as a lab isn’t in a checked backup.',
  },
} as const;

describe('what the wipe question counts', () => {
  for (const [part, kind] of Object.entries(KINDS))
    it(`${part}: counted, named in the question, and backed up once a checked file holds it`, async () => {
      kind.seed();
      const backup = await import('./backup');
      const { wipeState, wipeLostLines } = await import('../components/flow/wipe-state');
      const state = () => backup.backupParts().find((p) => p.part === part)!;
      expect(state().present).toBe(true);
      expect(state().notBackedUp.length).toBe(1);
      expect(backup.hasAnythingToBackUp()).toBe(true);
      const before = wipeState([]);
      expect(before.backedUp).toBe(false);
      expect(wipeLostLines(before).join('\n')).toContain(kind.line);

      // A checked backup file that holds it.
      const text = JSON.stringify(backup.backupContents());
      expect((await backup.checkBackup(fileOf(text))).ok).toBe(true);
      expect(state().notBackedUp).toEqual([]);
      const after = wipeState([]);
      expect(after.backedUp).toBe(true);
      expect(wipeLostLines(after)).toEqual([]);
    });

  it('a delivery changed since the backup asks for one again', async () => {
    KINDS.deliveries.seed();
    const backup = await import('./backup');
    const labs = await import('./lab-results');
    await backup.checkBackup(fileOf(JSON.stringify(backup.backupContents())));
    expect(labs.deliveriesNotBackedUp()).toEqual([]);
    labs.rememberDelivery({ transferId: 'T-2', receivedRecordId: 'VEIL-2', receivedAt: 3 });
    expect(labs.deliveriesNotBackedUp()).toEqual(['T-2']);
  });

  it('the account copy’s marks go with the copy (security review S1), deliveries too', async () => {
    KINDS.deliveries.seed();
    const backup = await import('./backup');
    const labs = await import('./lab-results');
    labs.markDeliveriesBackedUp(backup.backupContents().labDeliveries, 'copy');
    expect(labs.deliveriesNotBackedUp()).toEqual([]);
    backup.clearCopyMarks();
    expect(labs.deliveriesNotBackedUp()).toEqual(['T-1']);
  });

  it('every kind the file carries is in the one list, and nothing else decides "anything to back up"', async () => {
    const src = readFileSync(new URL('./backup.ts', import.meta.url), 'utf8');
    const has = src.slice(src.indexOf('export const hasAnythingToBackUp'));
    expect(has.slice(0, has.indexOf(';') + 1)).toMatch(/=> backupParts\(\)\.some\(\(p\) => p\.present\);$/);
    const backup = await import('./backup');
    expect(backup.backupParts().map((p) => p.part)).toEqual([
      'keys',
      'recordKeys',
      'labKey',
      'deliveries',
      'heldLicenses',
      'issuerDeals',
      'receiving',
      'lender',
      'deviceOnly',
    ]);
    // The wipe question reads the same list, and says every kind in its lines.
    const state = readFileSync(new URL('../components/flow/wipe-state.ts', import.meta.url), 'utf8');
    expect(state).toContain('backupParts(');
    for (const part of ['recordKeys', 'labKey', 'deliveries', 'heldLicenses', 'issuerDeals', 'lender', 'receiving'])
      expect(state).toContain(`'app.wipe.lost.${part}'`);
  });
});
