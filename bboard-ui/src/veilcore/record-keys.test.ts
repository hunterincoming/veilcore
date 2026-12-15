// The secrets never leave the browser: nothing the app sends to the registry, and nothing
// it exports as a record, carries a record secret, recovery secret or the vault key.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const local = new Map<string, string>();
const sent: string[] = [];
/** What the stand-in registry holds, by id. */
const held = new Map<string, unknown>();

beforeAll(() => {
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => local.get(k) ?? null,
    setItem: (k: string, v: string) => void local.set(k, v),
    removeItem: (k: string) => void local.delete(k),
  });
  vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
    sent.push(
      `${String(url)}\n${JSON.stringify(init?.headers ?? {})}\n${typeof init?.body === 'string' ? init.body : ''}`,
    );
    const method = init?.method ?? 'GET';
    // Keeps the records it is sent and gives them back, as the registry does: a correction reads
    // the registry first (records.ts issueCorrection), and an empty answer would be a registry
    // that lost the record.
    const path = new URL(String(url)).pathname;
    if (method === 'PUT') {
      // An older copy than the one held is not taken (the registry's rev check, CONTRACT.md
      // #20): two saves on their way at once can arrive in either order.
      if (path === '/api/records' && typeof init?.body === 'string')
        for (const r of JSON.parse(init.body) as { id: string; rev?: number }[]) {
          const have = held.get(r.id) as { rev?: number } | undefined;
          if (!have || (r.rev ?? 0) >= (have.rev ?? 0)) held.set(r.id, r);
        }
      return Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    }
    const rows = path === '/api/records' ? [...held.values()] : [];
    return Promise.resolve(new Response(JSON.stringify(rows), { status: 200 }));
  });
});
// Since round 3 (L1) nothing is sealed and sent before the key is in a checked backup: as a holder does first.
beforeAll(async () => {
  const vault = await import('./vault');
  vault.mintVault();
  vault.markVaultBackedUp();
});
afterAll(() => vi.unstubAllGlobals());

const forms = (hex: string): string[] => [hex, hex.toUpperCase(), Buffer.from(hex, 'hex').toString('base64')];

describe('record secrets stay in the browser, or sealed in the record', () => {
  it('no registry request and no exported envelope carries a secret, through anchor, pairing and correction', async () => {
    const records = await import('./records');
    const { ensureKeys, setAnchor, setDnaOnChain } = await import('./record-keys');
    const { sealEnvelope } = await import('./envelope');
    const { fingerprintRecord, newNonce } = await import('./commitment');
    const { identityOf } = await import('./chain/actions');
    const { dnaPairBinding } = await import('./chain/pairing');

    const nonce = newNonce();
    const fields = {
      nonce,
      strainName: 'Test cultivar',
      bredBy: 'Tester',
      dateCreated: '2026-10-03',
      notes: '',
      loggedAt: Date.now(),
    };
    const rec = records.createRecord({ ...fields, recordFingerprint: await fingerprintRecord(fields) });

    const keys = ensureKeys(rec.id);
    const identity = identityOf(Buffer.from(keys.recordSecret, 'hex'));
    setAnchor(rec.id, {
      identity,
      network: 'preprod',
      contractAddress: 'c0'.repeat(32),
      txId: 'aa'.repeat(32),
      txHash: 'bb'.repeat(32),
      blockHeight: 1,
    });
    records.pairDna(rec.id, 'd7'.repeat(32), 'report.pdf');
    const salt = 'a1b2'.repeat(16);
    const binding = dnaPairBinding('d7'.repeat(32), identity, salt);
    setDnaOnChain(rec.id, { fingerprint: 'd7'.repeat(32), salt, identity, binding, status: 'sending' });
    setDnaOnChain(rec.id, {
      fingerprint: 'd7'.repeat(32),
      salt,
      identity,
      binding,
      status: 'paired',
      txId: 'cc'.repeat(32),
      txHash: 'dd'.repeat(32),
      blockHeight: 2,
    });
    await records.issueCorrection(rec.id, { notes: 'fixed' }, 'typo');
    // Every save of this page has its answer (not a guess at how long that takes).
    await new Promise((r) => setTimeout(r, 0));
    await records.recordSavesSettled();

    const puts = sent.filter((s) => s.includes('/api/records'));
    // At least one save each for the record, its pairing and its correction (the registry
    // client on main sends one write per change), so the check below sees real traffic.
    expect(puts.length).toBeGreaterThanOrEqual(3);
    const env = JSON.stringify(await sealEnvelope(records.getRecord(rec.id)!, 'holder'));
    // Neither secret, and not even the public on-chain identity: the registry knows which
    // holder holds which record, so with the identity it could join a holder to their
    // on-chain activity.
    for (const value of [keys.recordSecret, keys.recoverySecret, identity, salt, binding]) {
      for (const f of forms(value)) {
        for (const s of sent) expect(s.includes(f)).toBe(false);
        expect(env.includes(f)).toBe(false);
        // Round 4 (F5): the two secrets go inside the record's sealed part (`secrets`), so the
        // browser's own copy of the record holds them; the identity, salt and binding never.
        if (value !== keys.recordSecret && value !== keys.recoverySecret)
          expect(JSON.stringify(records.allRecords()).includes(f)).toBe(false);
      }
    }
    expect(records.getRecord(rec.id)?.secrets?.recordSecret).toBe(keys.recordSecret);
    // Nor the vault key that seals every record (vault.ts), in any form, nor anything private
    // the records hold: what went to the registry is sealed.
    const { vaultKeyIfAny } = await import('./vault');
    const vault = vaultKeyIfAny();
    expect(vault).toBeTruthy();
    const bytes = Buffer.from(vault!, 'base64url');
    for (const f of [vault!, bytes.toString('base64'), bytes.toString('hex'), bytes.toString('hex').toUpperCase()]) {
      for (const s of sent) expect(s.includes(f)).toBe(false);
      expect(env.includes(f)).toBe(false);
    }
    for (const s of puts) expect(s.includes('Tester')).toBe(false);
  });
});

describe('a record that names its own key', () => {
  it('sends the binding to the registry, never the key, its salt or the secrets (a correction too)', async () => {
    const records = await import('./records');
    const { ensureKeys, keysFor } = await import('./record-keys');
    const { bindingForSecret } = await import('./key-binding');
    const { fingerprintRecord, newNonce } = await import('./commitment');
    sent.length = 0;
    // As the logging flow seals: the key first, then the record naming it.
    const id = records.newRecordId();
    const keys = ensureKeys(id);
    const { identity, keySalt, keyBinding } = bindingForSecret(keys.recordSecret);
    const fields = {
      nonce: newNonce(),
      keyBinding,
      strainName: 'Bound cultivar',
      bredBy: 'Tester',
      dateCreated: '2026-10-14',
      notes: '',
      loggedAt: Date.now(),
    };
    const rec = records.createRecord({ ...fields, id, recordFingerprint: await fingerprintRecord(fields) });
    expect(rec.id).toBe(id);
    expect(await records.checkIntegrity(rec)).toBe('match');
    const fixed = await records.issueCorrection(rec.id, { notes: 'fixed' }, 'typo');
    await new Promise((r) => setTimeout(r, 0));
    await records.recordSavesSettled();

    // The correction is a new record with a key of its own, never the original's.
    const theirs = bindingForSecret(keysFor(fixed!.id)!.recordSecret);
    expect(fixed?.keyBinding).toBe(theirs.keyBinding);
    expect(fixed?.keyBinding).not.toBe(keyBinding);
    expect(await records.checkIntegrity(fixed!)).toBe('match');

    const puts = sent.filter((x) => x.includes('/api/records'));
    expect(puts.some((x) => x.includes(keyBinding))).toBe(true);
    const k2 = keysFor(fixed!.id)!;
    for (const value of [
      keys.recordSecret,
      keys.recoverySecret,
      identity,
      keySalt,
      k2.recordSecret,
      k2.recoverySecret,
      theirs.identity,
      theirs.keySalt,
    ]) {
      for (const f of forms(value)) for (const x of sent) expect(x.includes(f)).toBe(false);
    }
  });

  it('only its own key is used on chain: lost keys are restored, never remade', async () => {
    const { ensureKeys, ensureKeysFor, forgetKeys, keysFitRecord } = await import('./record-keys');
    const { bindingForSecret } = await import('./key-binding');
    const k = ensureKeys('VEIL-BOUND');
    const record = { id: 'VEIL-BOUND', keyBinding: bindingForSecret(k.recordSecret).keyBinding };
    expect(keysFitRecord(k, record)).toBe(true);
    expect(ensureKeysFor(record)).toEqual(k);
    expect(keysFitRecord({ recordSecret: 'ee'.repeat(32) }, record)).toBe(false);
    forgetKeys('VEIL-BOUND');
    expect(() => ensureKeysFor(record)).toThrow(/backup file/);
    // An older record (no binding) gets keys made, as before.
    expect(ensureKeysFor({ id: 'VEIL-OLDER' }).recordId).toBe('VEIL-OLDER');
  });

  it('a missing key is named for what the record is, in every language', async () => {
    const { ensureKeysFor, keysNotThisRecords, KEYS_NOT_THIS_RECORDS } = await import('./record-keys');
    const { stampVerdict } = await import('./chain/key-stamp');
    const { errorWords } = await import('../i18n/error-words');
    const { makeTranslator } = await import('../i18n/translate');
    const { ANIMAL_PROFILE } = await import('./animal-profile');
    const { STRAIN_PROFILE } = await import('./strain-profile');
    const { DOCUMENT_PROFILE } = await import('./document-profile');
    const { appEn } = await import('../i18n/app/en');
    const dicts = {
      de: (await import('../i18n/app/de')).appDe,
      es: (await import('../i18n/app/es')).appEs,
      fr: (await import('../i18n/app/fr')).appFr,
      ja: (await import('../i18n/app/ja')).appJa,
    } as Record<string, Record<string, string>>;
    const kinds = [
      [undefined, 'app.plant.anchor.keysNotHere', 'This plant’s key'],
      [ANIMAL_PROFILE, 'app.animal.v.app.plant.anchor.keysNotHere', 'This animal’s key'],
      [STRAIN_PROFILE, 'app.strain.v.app.plant.anchor.keysNotHere', 'This strain’s key'],
      [DOCUMENT_PROFILE, 'app.doc.keysNotHere', 'This record’s key'],
    ] as const;
    expect(KEYS_NOT_THIS_RECORDS).toBe((appEn as Record<string, string>)['app.plant.anchor.keysNotHere']);
    for (const [profile, key, lead] of kinds) {
      const record = { id: `VEIL-${key}`, keyBinding: 'ff'.repeat(32), ...(profile ? { profile } : {}) };
      expect(() => ensureKeysFor(record)).toThrow(lead);
      const said = keysNotThisRecords(record);
      // The app's own sentence, word for word, so each language says it whole.
      expect(said, key).toBe((appEn as Record<string, string>)[key]);
      for (const [lang, d] of Object.entries(dicts))
        expect(errorWords(new Error(said), makeTranslator(lang as 'de', d as never)), `${lang} ${key}`).toBe(d[key]);
      // Still a stamp this site can't make: not tried again by itself.
      expect(stampVerdict(said, 1).kind, key).toBe('cannot');
    }
  });
});

describe('record keys', () => {
  it('are made once per record and kept apart from the records', async () => {
    const { ensureKeys, keysFor, keysWithoutBackup } = await import('./record-keys');
    const a = ensureKeys('VEIL-A');
    expect(ensureKeys('VEIL-A')).toEqual(a);
    expect(a.recordSecret).not.toBe(a.recoverySecret);
    expect(keysFor('VEIL-A')).toEqual(a);
    expect(keysWithoutBackup().some((k) => k.recordId === 'VEIL-A')).toBe(true);
    // (Besides the list of records whose keys the holder removed here, round 4, and when each was
    // removed or brought back, which the account copy carries: easy mode step 2.)
    const lists = ['.forgotten.v1', '.forgotten-at.v1', '.restored.v1'];
    expect([...local.keys()].filter((k) => k.includes('record-keys') && !lists.some((l) => k.endsWith(l)))).toEqual([
      'veilcore.record-keys.v1',
    ]);
  });

  it('restore from a backup file, and refuse one that would replace different keys', async () => {
    const { ensureKeys, backupFile, restoreBackup, forgetKeys, keysFor } = await import('./record-keys');
    const a = ensureKeys('VEIL-B');
    const file = { text: () => Promise.resolve(backupFile(a, {})) } as unknown as File;
    forgetKeys('VEIL-B');
    expect(keysFor('VEIL-B')).toBeUndefined();
    const back = await restoreBackup(file);
    expect(back.recordSecret).toBe(a.recordSecret);
    expect(back.backedUpAt).toBeDefined();
    const other = {
      text: () => Promise.resolve(backupFile({ ...a, recordSecret: 'ee'.repeat(32) }, {})),
    } as unknown as File;
    await expect(restoreBackup(other)).rejects.toThrow(/different keys/);
    const junk = { text: () => Promise.resolve('{"format":"x"}') } as unknown as File;
    await expect(restoreBackup(junk)).rejects.toThrow(/not a VeilCore/);
  });

  it('a pairing salt goes in the backup, comes back on restore, and a new one asks for a fresh backup', async () => {
    const { ensureKeys, backupFile, restoreBackup, forgetKeys, keysFor, setDnaOnChain, downloadBackup } =
      await import('./record-keys');
    vi.stubGlobal('URL', { ...URL, createObjectURL: () => 'blob:x', revokeObjectURL: () => undefined });
    vi.stubGlobal('document', { createElement: () => ({ click: () => undefined }) });
    const k = ensureKeys('VEIL-D');
    downloadBackup(k, {});
    expect(keysFor('VEIL-D')?.backedUpAt).toBeDefined();
    const d = {
      fingerprint: 'd7'.repeat(32),
      salt: '5a'.repeat(31) + '01',
      identity: 'e0'.repeat(32),
      binding: 'b0'.repeat(32),
      status: 'sending' as const,
    };
    setDnaOnChain('VEIL-D', d);
    expect(keysFor('VEIL-D')?.backedUpAt).toBeUndefined(); // the old backup lacks this salt
    downloadBackup(keysFor('VEIL-D')!, {}); // a backup made while the send is in flight…
    setDnaOnChain('VEIL-D', { ...d, status: 'paired', txId: 'cc'.repeat(32) });
    expect(keysFor('VEIL-D')?.backedUpAt).toBeUndefined(); // …is not current once it lands
    const withSalt = keysFor('VEIL-D')!;
    const file = { text: () => Promise.resolve(backupFile(withSalt, {})) } as unknown as File;
    forgetKeys('VEIL-D');
    const back = await restoreBackup(file);
    expect(back.dnaOnChain).toMatchObject({ salt: d.salt, status: 'paired' });
    expect(back.backedUpAt).toBeDefined(); // the file holds everything kept

    // An older backup, made before the pairing, does not wipe this browser's salt.
    const old = {
      text: () => Promise.resolve(backupFile({ ...withSalt, dnaOnChain: undefined }, {})),
    } as unknown as File;
    const kept = await restoreBackup(old);
    expect(kept.dnaOnChain?.salt).toBe(d.salt);
    expect(kept.backedUpAt).toBeUndefined(); // the browser holds a salt that file does not
    vi.unstubAllGlobals();
  });

  it('a change the browser could not write is not hidden by the older stored copy', async () => {
    const { setDnaOnChain, keysFor } = await import('./record-keys');
    const stored = JSON.stringify({
      'VEIL-E': { recordId: 'VEIL-E', recordSecret: '11'.repeat(32), recoverySecret: '22'.repeat(32), createdAt: 1 },
    });
    vi.stubGlobal('localStorage', {
      getItem: () => stored,
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => undefined,
    });
    const d = {
      fingerprint: 'd7'.repeat(32),
      salt: '5a'.repeat(31) + '02',
      identity: 'e0'.repeat(32),
      binding: 'b1'.repeat(32),
      status: 'sending' as const,
    };
    setDnaOnChain('VEIL-E', d);
    expect(keysFor('VEIL-E')?.dnaOnChain?.salt).toBe(d.salt);
    vi.unstubAllGlobals();
  });

  it('when the browser will not store anything, keys last for the session and the app can tell', async () => {
    const { storageKeeps, ensureKeys, keysFor } = await import('./record-keys');
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => undefined,
    });
    expect(storageKeeps()).toBe(false);
    const k = ensureKeys('VEIL-C');
    expect(keysFor('VEIL-C')).toEqual(k);
  });
});
