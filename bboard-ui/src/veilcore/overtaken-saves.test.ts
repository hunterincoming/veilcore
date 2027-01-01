// Saves that stall, lose their answer or are overtaken, in one tab or several: nothing a person added
// goes without being said, nothing they undid comes back, and nobody else's save waits for it.
// SPDX-License-Identifier: Apache-2.0

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeRegistry, type FakeRegistry } from './fixtures/fake-registry';
import { browser, fileOf, installStorage, settle, stores, type Browser } from './fixtures/browsers';
import { stubWebLocks } from './fixtures/web-locks';

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;
type Hook = (real: Fetch, url: string, init?: RequestInit) => Promise<Response> | undefined;
let reg: FakeRegistry;
let hook: Hook | undefined;
let puts: { path: string; ids: string[] }[];

beforeEach(() => {
  vi.unstubAllGlobals();
  installStorage();
  reg = fakeRegistry();
  hook = undefined;
  puts = [];
  const real = reg.fetch as Fetch;
  vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
    if (init?.method === 'PUT' && /\/api\/(records|licenses)$/.test(url))
      puts.push({
        path: new URL(url).pathname,
        ids: (JSON.parse(init.body as string) as { id: string }[]).map((r) => r.id),
      });
    return hook?.(real, url, init) ?? real(url, init);
  });
  stubWebLocks();
});

const isPut = (url: string, init: RequestInit | undefined, kind: 'records' | 'licenses') =>
  init?.method === 'PUT' && url.endsWith(`/api/${kind}`);
/** The next save of this kind reaches the registry only after `ms`. */
const stallNext = (kind: 'records' | 'licenses', ms: number) => {
  let done = false;
  hook = (real, url, init) => {
    if (done || !isPut(url, init, kind)) return undefined;
    done = true;
    return settle(ms).then(() => real(url, init));
  };
};
/** The next save is stored, and nobody hears. */
const loseNextAnswer = (kind: 'records' | 'licenses') => {
  let done = false;
  hook = (real, url, init) => {
    if (done || !isPut(url, init, kind)) return undefined;
    done = true;
    return real(url, init).then(() => {
      throw new TypeError('connection lost');
    });
  };
};

const PLANT = {
  strainName: 'Harbour Pippin',
  bredBy: 'Test Breeder',
  dateCreated: '2026-12-01',
  notes: '',
  parents: [],
  photoFingerprints: [],
  refId: '',
  taxon: '',
  breedingMethod: '',
};
const claim = (n: number) =>
  ({
    kind: 'value',
    contract: 'c'.repeat(64),
    txId: String(n).repeat(64),
    record: 'd'.repeat(64),
    schema: 's',
    slot: n,
    value: '1',
  }) as never;
const slots = (b: Browser, id: string) =>
  (b.m.records.getRecord(id)?.claims ?? []).map((c) => (c as { slot: number }).slot).sort();
const royalties = (b: Browser, id: string) => (b.m.licenses.getLicense(id)?.royaltyLog ?? []).map((e) => e.note).sort();
const said = (b: Browser) => (b.m.saveStatus.saveProblemNow()?.refused ?? []).map((r) => r.words ?? r.reason);

/** Short, so a stalled save is overtaken within the test. */
const quick = (b: Browser) => void (b.m.api.OVERTAKE.ms = 100);
const start = async () => {
  const b = await browser('A');
  quick(b);
  await b.run(async () => {
    b.m.holder.holderKey();
    b.m.vault.mintVault();
    b.m.vault.markVaultBackedUp();
    await b.m.records.hydrate();
    b.m.licenses.startLicenseSync();
    await settle(60);
  });
  return b;
};
const tab = async (name: string) => {
  const b = await browser(name, {}, 'A');
  quick(b);
  await b.run(async () => {
    await b.m.records.hydrate();
    b.m.licenses.startLicenseSync();
    await settle(120);
  });
  return b;
};
const make = (b: Browser) =>
  b.run(async () => {
    const r = b.m.records.createRecord(await b.m.seal.sealRecord(PLANT));
    await settle(120);
    return r.id;
  });
const agreement = (b: Browser, recordId = 'VEIL-X') =>
  b.run(async () => {
    const l = b.m.licenses.createLicense({
      type: 'license',
      recordId,
      recordFingerprint: 'ab'.repeat(32),
      terms: { royaltyType: 'percent', royaltyAmount: '5' } as never,
      agreementFingerprint: 'cd'.repeat(32),
    });
    await settle(120);
    return l.id;
  });
const share = (b: Browser, id: string, keys: string[]) =>
  b.run(() => b.m.disclosure.saveGrant(b.m.records.getRecord(id)!, b.m.disclosure.disclosureFrom(keys)));

describe('a save that stalled is never sent again over a newer one', () => {
  it('an agreement revoked meanwhile stays revoked, with its royalty', async () => {
    const a = await start();
    const id = await agreement(a);
    stallNext('licenses', 400);
    await a.run(async () => {
      a.m.licenses.addRoyalty(id, 1, 1, 'one');
      await settle(200); // overtaken by now
      a.m.licenses.revokeLicense(id, 'over');
      await settle(600);
    });
    const end = await tab('end');
    expect(end.m.licenses.getLicense(id)?.state).toBe('revoked');
    expect(royalties(end, id)).toEqual(['one']);
    expect(said(a)).toEqual([]);
  });

  it('a note corrected on a received record stays corrected', async () => {
    const a = await start();
    const id = await make(a);
    // Any note the fingerprint doesn't cover will do; only a received record has these.
    await a.run(async () => {
      const r = a.m.records.getRecord(id)!;
      (r as { receivedFrom?: string }).receivedFrom = 'VEIL-SRC';
      a.m.records.updateReceivedNotes(id, { labRef: 'FIRST' });
      await settle(120);
    });
    stallNext('records', 400);
    await a.run(async () => {
      a.m.records.updateReceivedNotes(id, { labRef: 'WRONG' });
      await settle(200);
      a.m.records.updateReceivedNotes(id, { labRef: 'RIGHT' });
      await settle(600);
    });
    expect((await tab('end')).m.records.getRecord(id)?.labRef).toBe('RIGHT');
    expect(said(a)).toEqual([]);
  });

  it('a stored save whose answer was lost: what came after goes on top, and nothing is said', async () => {
    const a = await start();
    const id = await agreement(a);
    loseNextAnswer('licenses');
    await a.run(async () => {
      a.m.licenses.addRoyalty(id, 1, 1, 'one');
      await settle(60);
      a.m.licenses.addRoyalty(id, 1, 1, 'two');
      await settle(300);
    });
    expect(royalties(await tab('end'), id)).toEqual(['one', 'two']);
    expect(said(a)).toEqual([]);
  });
});

describe('saves that never answer', () => {
  it('hold up no other record, and what is changed meanwhile is in this browser’s storage at once', async () => {
    const a = await start();
    const held = [await make(a), await make(a), await make(a)];
    hook = (_real, url, init) =>
      isPut(url, init, 'records') && held.some((id) => (init!.body as string).includes(id))
        ? new Promise<Response>(() => undefined)
        : undefined;
    for (const id of held)
      await a.run(async () => {
        a.m.records.addClaim(id, claim(1));
        await settle(20);
      });
    puts = [];
    const free = await a.run(async () => {
      const r = a.m.records.createRecord(await a.m.seal.sealRecord(PLANT));
      // The moment it is made, before anything is sent.
      a.m.records.addClaim(held[0], claim(2));
      expect(a.m.outbox.outboxRecords()[held[0]].claims).toHaveLength(2);
      await settle(80);
      return r.id;
    });
    expect(puts.filter((p) => p.ids.includes(free))).toHaveLength(1);
    expect(reg.records.has(free)).toBe(true);
    // The page is closed: the next one has both claims, and sends them.
    hook = undefined;
    const next = await tab('next');
    await settle(200);
    await next.run(() => next.m.records.hydrate());
    expect(slots(next, held[0])).toEqual([1, 2]);
    expect(said(next)).toEqual([]);
  });
});

describe('a tab opened while another tab’s save lands', () => {
  it('shows the record: VeilCore’s answer is from before the save, and it waits here no longer', async () => {
    const a = await start();
    let down = true;
    let release = () => undefined as void;
    const held = new Promise<void>((r) => (release = r));
    let reads = 0;
    hook = (real, url, init) => {
      if (init?.method === 'PUT' && down) return Promise.reject(new TypeError('offline'));
      // The new tab's first read is answered before the save, and arrives after it.
      if (!init?.method && url.endsWith('/api/records') && ++reads === 1)
        return real(url, init).then(async (answer) => {
          await held;
          return answer;
        });
      return undefined;
    };
    const id = await make(a);
    const b = await browser('B', {}, 'A');
    const opened = b.run(() => b.m.records.hydrate());
    await settle(60);
    down = false;
    await make(a); // sends both
    expect(await a.run(() => a.m.outbox.inOutbox(id))).toBe(false);
    release();
    await opened;
    expect(b.m.records.getRecord(id)).toBeDefined();
  });
});

describe('a sharing choice', () => {
  it('off goes through after an answer that was lost', async () => {
    const a = await start();
    const id = await make(a);
    await share(a, id, ['name']);
    loseNextAnswer('records');
    await a.run(async () => {
      a.m.records.addClaim(id, claim(1));
      await settle(60);
    });
    expect(await share(a, id, [])).not.toHaveProperty('error');
    const end = await tab('end');
    expect(end.m.records.getRecord(id)?.grant).toEqual([]);
    expect(slots(end, id)).toEqual([1]);
  });

  it('off, on a page that already shows off, still stops what another tab started', async () => {
    const a = await start();
    const id = await make(a);
    await share(a, id, []);
    const b = await tab('B');
    await share(b, id, ['name']);
    expect(a.m.records.getRecord(id)?.grant).toEqual([]);
    expect(await share(a, id, [])).not.toHaveProperty('error');
    expect((await tab('end')).m.records.getRecord(id)?.grant).toEqual([]);
  });
});

describe('agreements from several tabs', () => {
  it('three quick royalties over another tab’s keep all four', async () => {
    const a = await start();
    const id = await agreement(a);
    const b = await tab('B');
    await b.run(async () => {
      b.m.licenses.addRoyalty(id, 1, 1, 'B');
      await settle(120);
    });
    await a.run(async () => {
      for (const n of ['a1', 'a2', 'a3']) a.m.licenses.addRoyalty(id, 1, 1, n);
      await settle(400);
    });
    expect(royalties(await tab('end'), id)).toEqual(['B', 'a1', 'a2', 'a3']);
    expect(said(a)).toEqual([]);
  });

  it('a public number above the sealed one doesn’t refuse changes for good', async () => {
    const a = await start();
    const id = await agreement(a);
    const row = reg.licenses.get(id) as unknown as { rev: number };
    reg.licenses.set(id, { ...row, rev: row.rev + 4 } as never);
    const b = await tab('B');
    await b.run(async () => {
      b.m.licenses.addRoyalty(id, 1, 1, 'kept');
      await settle(200);
    });
    expect(royalties(await tab('end'), id)).toEqual(['kept']);
  });

  it('both sign it differently: VeilCore’s stays, and the other page says so', async () => {
    const a = await start();
    const id = await agreement(a);
    const b = await tab('B');
    await a.run(async () => {
      a.m.licenses.setOnChain(id, () => ({ inviteId: 'one', acceptToken: 'x', issuerToken: 'y' }) as never);
      await settle(150);
    });
    await b.run(async () => {
      b.m.licenses.setOnChain(id, () => ({ inviteId: 'two', acceptToken: 'x', issuerToken: 'y' }) as never);
      await settle(300);
    });
    expect((await tab('end')).m.licenses.getLicense(id)?.onChain?.inviteId).toBe('one');
    expect(said(b)).toEqual(['app.sealed.refuse.olderCopy']);
  });
});

describe('letting go of what waits', () => {
  /** A record made with no connection, waiting in the storage both tabs share. */
  const waiting = async () => {
    const a = await start();
    hook = (_real, _url, init) => (init?.method === 'PUT' ? Promise.reject(new TypeError('offline')) : undefined);
    const id = await make(a);
    return { a, b: await tab('B'), id };
  };

  it('storage full: refused, said, nothing removed, and what another tab restores stays', async () => {
    const { a, b, id } = await waiting();
    const file = await a.run(async () =>
      JSON.stringify(await a.m.backup.withRecordsAndProofs(a.m.backup.backupContents())),
    );
    stores.get('A')!.throwOnSet = true;
    expect(await a.run(() => a.m.records.discardUnsaved(id, 'discard'))).toBe('full');
    expect(a.m.records.getRecord(id)).toBeDefined();
    expect(await a.run(() => a.m.keys.keysFor(id))).toBeDefined();
    stores.get('A')!.throwOnSet = false;
    // Room again: it goes, is put back on purpose in the other tab, and the first tab leaves it be.
    expect(await a.run(() => a.m.records.discardUnsaved(id, 'discard'))).toBe('ok');
    await b.run(() => b.m.backup.restoreAny(fileOf(file)));
    hook = undefined;
    await make(a);
    await b.run(() => b.m.records.hydrate());
    await settle(150);
    const end = await tab('end');
    expect(end.m.records.getRecord(id)).toBeDefined();
    expect(await end.run(() => end.m.keys.keysFor(id))).toBeDefined();
  });

  it('an undo never takes a change another tab added, which this page hasn’t shown', async () => {
    const a = await start();
    const id = await make(a);
    const b = await tab('B');
    hook = (_real, _url, init) => (init?.method === 'PUT' ? Promise.reject(new TypeError('offline')) : undefined);
    for (const [t, n] of [[a, 1] as const, [b, 2] as const])
      await t.run(async () => {
        t.m.records.addClaim(id, claim(n));
        await settle(60);
      });
    expect(await a.run(() => a.m.records.discardUnsaved(id, 'undo'))).toBe('changed');
    expect(slots(a, id)).toEqual([1, 2]);
    // Seen, and asked again: now it goes.
    expect(await a.run(() => a.m.records.discardUnsaved(id, 'undo'))).toBe('ok');
    expect(slots(a, id)).toEqual([]);
  });
});
