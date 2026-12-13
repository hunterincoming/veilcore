// Assembling the evidence bundle: what goes in, what is refused, and the words around it.
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it, beforeEach } from 'vitest';
import { unzipSync, strFromU8 } from 'fflate';
import { generateKeypair, signAttestation, signRetraction } from 'veilcore-records';
import type { InclusionProof } from 'veilcore-records';
import { pairingFingerprintOfSha } from '../commitment';
import { bindingForSecret } from '../key-binding';
import type { RecordKeys } from '../record-keys';
import type { StrainRecord } from '../records';
import {
  CONTRACTS_PACKAGE,
  SCRIPT_INDEXER_ENV,
  buildEvidence,
  checkScriptFor,
  type Evidence,
  bundleFiles,
  BundleRefusal,
  gatherEvidence,
  anchorLookup,
  bitcoinSteps,
  midnightSteps,
  readmeText,
  CHECK_YOURSELF,
  LAB_SAMPLE,
  reconcile,
  safeFileName,
  signatureLines,
  specSectionsText,
  zipFiles,
  type Gathered,
} from './bundle';
import { loadPageVerifier, practiceBatch, practiceRecord, secretFor } from './test-records';
import { pinnedContractsForPage, verifyPageHtml } from './verify-page';
import { MAINNET_PINNED, PREPROD_PINNED, pinnedContractsFrom } from '../../../../api/src/pinned-contracts';
import fs from 'node:fs';

const mem = new Map<string, string>();
(globalThis as unknown as { localStorage: Partial<Storage> }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null,
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
};
const HOLDER = 'ab'.repeat(32);
const API = 'https://registry.test';
const NOW = new Date('2026-10-15T12:00:00Z');

const sha256 = async (b: Uint8Array) =>
  Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b as unknown as BufferSource)), (x) =>
    x.toString(16).padStart(2, '0'),
  ).join('');

const OTS = new Uint8Array([...new TextEncoder().encode('\x00OpenTimestamps\x00\x00Proof\x00'), 0xbf, 0x89, 1, 2, 3]);
const TX = 'c3'.repeat(32);
// The test site's pinned main contract: the page and README date nothing on any other (rule 10).
const CONTRACT = PREPROD_PINNED.find((e) => e.kind === 'veilcore' && e.version === 'v1')?.address ?? '';

/** A record with a lab report saved, a batch it is in, a lab's signature on the report. */
const setup = async (n = 2) => {
  const report = new TextEncoder().encode('practice lab report, test data');
  const fileSha = await sha256(report);
  const base = await practiceRecord(n);
  const record: StrainRecord = {
    ...base,
    dnaFingerprint: pairingFingerprintOfSha(fileSha),
    dnaFileName: 'Lab report 2026-10-15.pdf',
    dnaFileSha256: fileSha,
    dnaPairedAt: Date.parse('2026-10-15T10:00:00Z'),
  };
  const others = await Promise.all([3, 4, 5].map((i) => practiceRecord(i)));
  const batch = await practiceBatch([record, ...others]);
  const proof = {
    ...batch.proofs[record.recordFingerprint],
    anchor: {
      chain: 'midnight',
      network: 'preprod',
      contractAddress: CONTRACT,
      txHash: TX,
      blockHeight: 77,
      anchoredAt: '2026-10-15T11:00:00.000Z',
      testNetwork: true,
    },
    anchors: [{ kind: 'opentimestamps', status: 'pending', ots: `/batches/${batch.batchId}/root.bin.ots` }],
  } as unknown as InclusionProof;
  const kp = await generateKeypair();
  const signed = await signAttestation(
    {
      attestationId: 'att_practice_1',
      type: 'laboratory-report',
      subjectCommitment: record.recordFingerprint,
      documentHash: fileSha,
      hashAlgorithm: 'sha256',
      issuedAt: '2026-10-15T09:00:00Z',
      attester: { publicKey: kp.publicKey, displayName: 'Practice Lab' },
    },
    kp.privateKey,
  );
  const keys: RecordKeys = {
    recordId: record.id,
    recordSecret: secretFor(n),
    recoverySecret: 'ee'.repeat(32),
    createdAt: 1,
    anchor: {
      identity: bindingForSecret(secretFor(n)).identity,
      network: 'preprod',
      contractAddress: CONTRACT,
      txId: 'f1'.repeat(32),
      txHash: 'f1'.repeat(32),
      blockHeight: 5,
      anchoredAt: Date.parse('2026-10-14T00:00:00Z'),
    },
  };
  const evidenceBody = {
    format: 'veilcore-record-evidence/v1',
    recordId: record.id,
    record,
    registryFirstSeen: '2026-10-15T10:30:00.000Z',
    proof,
    batch: {
      batchId: batch.batchId,
      root: batch.root,
      sealedAt: '2026-10-15T12:00:00.000Z',
      recordCount: 4,
      anchor: proof.anchor,
      earlierAnchors: [
        {
          chain: 'midnight',
          network: 'preview',
          txHash: 'd4'.repeat(32),
          contractAddress: '11'.repeat(32),
          replacedAt: '2026-10-15T11:00:00.000Z',
        },
      ],
      opentimestamps: {
        available: true,
        status: 'pending',
        calendars: ['https://a.pool.opentimestamps.org'],
        ots: btoa(String.fromCharCode(...OTS)),
      },
    },
    attestations: [{ ...signed, strength: 'signed', registeredAs: null, retraction: null }],
  };
  return { record, others, batch, proof, keys, report, fileSha, kp, signed, evidenceBody };
};

type Call = { url: string; headers: Record<string, string> };
const stubFetch =
  (routes: Record<string, () => Response>, calls: Call[] = []): typeof fetch =>
  (input: RequestInfo | URL, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : input instanceof URL ? input.href : input;
    calls.push({ url, headers: (init?.headers ?? {}) as Record<string, string> });
    const path = url.replace(API, '').split('?')[0];
    const h = Object.entries(routes).find(([p]) => (p.endsWith('*') ? path.startsWith(p.slice(0, -1)) : path === p));
    return Promise.resolve(h ? h[1]() : new Response(JSON.stringify({ error: 'not found' }), { status: 404 }));
  };
const jsonRes = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => mem.clear());

describe('gathering what the registry has', () => {
  it('one call to /records/:id/evidence with the holder key, checked against the record', async () => {
    const s = await setup();
    mem.set('veilcore.holder.v1', HOLDER);
    const calls: Call[] = [];
    const g = await gatherEvidence(
      s.record,
      stubFetch({ [`/records/${s.record.id}/evidence`]: () => jsonRes(s.evidenceBody) }, calls),
    );
    expect('error' in g).toBe(false);
    const got = g as Gathered;
    expect(calls).toHaveLength(1);
    expect(calls[0].headers['x-holder-key']).toBe(HOLDER);
    expect(got.source).toBe('evidence-route');
    expect(got.proof?.commitment).toBe(s.record.recordFingerprint);
    expect(got.batch?.root).toBe(s.batch.root);
    expect(got.batch?.earlierAnchors).toHaveLength(1);
    expect(got.batch?.opentimestamps).toMatchObject({ available: true, status: 'pending', file: 'proof/root.bin.ots' });
    expect(Array.from(got.ots ?? [])).toEqual(Array.from(OTS));
    expect(got.attestations).toHaveLength(1);
    expect(got.registryFirstSeen).toBe('2026-10-15T10:30:00.000Z');
  });

  it('an older registry (no evidence route): the public proof, signatures and stamp file', async () => {
    const s = await setup();
    mem.set('veilcore.holder.v1', HOLDER);
    const calls: Call[] = [];
    const g = (await gatherEvidence(
      s.record,
      stubFetch(
        {
          [`/proof/${s.record.recordFingerprint}`]: () => jsonRes(s.proof),
          [`/attestations/subject/${s.record.recordFingerprint}`]: () =>
            jsonRes({ attestations: s.evidenceBody.attestations }),
          [`/batches/${s.batch.batchId}/root.bin.ots`]: () => new Response(OTS),
        },
        calls,
      ),
    )) as Gathered;
    expect(g.source).toBe('public-routes');
    expect(calls.map((c) => c.url.replace(API, '').split('?')[0])).toEqual([
      `/records/${s.record.id}/evidence`,
      `/proof/${s.record.recordFingerprint}`,
      `/attestations/subject/${s.record.recordFingerprint}`,
      `/batches/${s.batch.batchId}/root.bin.ots`,
    ]);
    expect(g.proof?.root).toBe(s.batch.root);
    expect(g.batch?.earlierAnchors).toBe(null);
    expect(g.batch?.anchor).toMatchObject({ txHash: TX });
    expect(g.batch?.opentimestamps.available).toBe(true);
    expect(g.attestations).toHaveLength(1);
  });

  it('no holder key in this browser: straight to the public routes', async () => {
    const s = await setup();
    const calls: Call[] = [];
    await gatherEvidence(s.record, stubFetch({}, calls));
    expect(calls[0].url).toContain('/proof/');
  });

  it('a limit or no network is said plainly; nothing is made', async () => {
    const s = await setup();
    mem.set('veilcore.holder.v1', HOLDER);
    expect(
      await gatherEvidence(s.record, stubFetch({ [`/records/${s.record.id}/evidence`]: () => jsonRes({}, 429) })),
    ).toEqual({
      error: expect.stringMatching(/limited to a few a minute/) as unknown,
    });
    const offline = (() => Promise.reject(new TypeError('network'))) as unknown as typeof fetch;
    expect(await gatherEvidence(s.record, offline)).toEqual({
      error: expect.stringMatching(/Couldn’t reach VeilCore/) as unknown,
    });
  });

  it('a proof about another record, one that does not fold, or a batch that is not the proof’s, is not taken', async () => {
    const s = await setup();
    const other = s.batch.proofs[s.others[0].recordFingerprint];
    let g = await reconcile(s.record.recordFingerprint, { source: 'evidence-route', proof: other });
    expect(g.proof).toBe(null);
    expect(g.proofRefused).toBe(true);
    g = await reconcile(s.record.recordFingerprint, {
      source: 'evidence-route',
      proof: { ...s.proof, root: 'ee'.repeat(32) },
    });
    expect(g.proof).toBe(null);
    g = await reconcile(s.record.recordFingerprint, {
      source: 'evidence-route',
      proof: s.proof,
      batch: { ...s.evidenceBody.batch, root: 'ee'.repeat(32) },
      ots: OTS,
    });
    expect(g.batch?.root).toBe(s.batch.root);
    expect(g.batch?.earlierAnchors).toBe(null);
    // Signatures about other records, and a file that isn't an OpenTimestamps file, are left out.
    g = await reconcile(s.record.recordFingerprint, {
      source: 'evidence-route',
      proof: s.proof,
      ots: new Uint8Array([1, 2, 3]),
      attestations: [{ ...s.signed, subjectCommitment: 'ee'.repeat(32) }],
    });
    expect(g.ots).toBe(null);
    expect(g.batch?.opentimestamps.available).toBe(false);
    expect(g.attestations).toEqual([]);
  });
});

describe('building the evidence', () => {
  const gathered = async (s: Awaited<ReturnType<typeof setup>>) =>
    await reconcile(s.record.recordFingerprint, {
      source: 'evidence-route',
      registryFirstSeen: s.evidenceBody.registryFirstSeen,
      proof: s.proof,
      batch: s.evidenceBody.batch,
      ots: OTS,
      attestations: s.evidenceBody.attestations,
    });

  it('the sealed fields exactly as fingerprinted, and the key and lab file only when ticked', async () => {
    const s = await setup();
    const g = await gathered(s);
    const plain = await buildEvidence(s.record, g, { includeKey: false, now: NOW });
    expect(plain.record.fingerprint).toBe(s.record.recordFingerprint);
    expect(plain.record.fingerprintAlgorithm).toBe('sha256/key-bound/v1');
    expect(plain.record.sealedFields.keyBinding).toBe(s.record.keyBinding);
    expect(plain.key).toBe(null);
    expect(plain.labReport).toEqual({
      pairingFingerprint: s.record.dnaFingerprint,
      fileSha256: s.fileSha,
      fileName: 'Lab report 2026-10-15.pdf',
      pairedAt: '2026-10-15T10:00:00.000Z',
    });
    // Never in the sealed fields: the lab report, the holder's private notes.
    expect(Object.keys(plain.record.sealedFields)).not.toContain('dnaFingerprint');

    const full = await buildEvidence(
      s.record,
      g,
      { includeKey: true, labFile: { name: 'report.pdf', bytes: s.report }, now: NOW },
      s.keys,
    );
    const b = bindingForSecret(secretFor(2));
    expect(full.key).toMatchObject({ identity: b.identity, keySalt: b.keySalt, keyBinding: s.record.keyBinding });
    expect(full.key?.keyStamp).toMatchObject({ txHash: 'f1'.repeat(32), network: 'preprod' });
    expect(full.labReport?.fileIncluded).toBe('lab/report/report.pdf');
  });

  it('refuses, with words, rather than ship something that does not hold together', async () => {
    const s = await setup();
    const g = await gathered(s);
    const refusal = (p: Promise<unknown>) => expect(p).rejects.toBeInstanceOf(BundleRefusal);
    await refusal(buildEvidence({ ...s.record, strainName: 'edited' }, g, { includeKey: false }));
    await refusal(buildEvidence({ ...s.record, nonce: undefined }, g, { includeKey: false }));
    await refusal(buildEvidence(s.record, g, { includeKey: true }));
    await refusal(buildEvidence(s.record, g, { includeKey: true }, { ...s.keys, recordSecret: secretFor(99) }));
    await refusal(
      buildEvidence(s.record, g, { includeKey: false, labFile: { name: 'other.pdf', bytes: new Uint8Array([9]) } }),
    );
    const old = await practiceRecord(0);
    await refusal(buildEvidence(old, g, { includeKey: true }, s.keys));
    await refusal(buildEvidence(old, g, { includeKey: false, labFile: { name: 'x', bytes: s.report } }));
  });

  it('an older pairing (no SHA-256 kept): the SHA-256 from the lab signature that matches it', async () => {
    const s = await setup();
    const { dnaFileSha256: _drop, ...older } = s.record;
    void _drop;
    const ev = await buildEvidence(older, await gathered(s), { includeKey: false });
    expect(ev.labReport?.fileSha256).toBe(s.fileSha);
  });
});

describe('the bundle', () => {
  const make = async (opts: { key?: boolean; lab?: boolean; batched?: boolean } = {}) => {
    const s = await setup();
    const g = await reconcile(s.record.recordFingerprint, {
      source: 'evidence-route',
      registryFirstSeen: s.evidenceBody.registryFirstSeen,
      proof: opts.batched === false ? null : s.proof,
      batch: s.evidenceBody.batch,
      ots: OTS,
      attestations: s.evidenceBody.attestations,
    });
    const options = {
      includeKey: !!opts.key,
      ...(opts.lab ? { labFile: { name: 'Lab report.pdf', bytes: s.report } } : {}),
      now: NOW,
    };
    const ev = await buildEvidence(s.record, g, options, s.keys);
    const files = await bundleFiles(ev, g, options);
    return { s, ev, files, zip: zipFiles(files, NOW) };
  };

  it('holds every file, under one folder, and unzips to the same bytes', async () => {
    const { s, files, zip } = await make({ key: true, lab: true });
    const dir = `${s.record.id}-evidence`;
    expect(Object.keys(files).sort()).toEqual(
      [
        'DECLARATION-TEMPLATE.txt',
        'EXAMINER-SUMMARY.html',
        'README.txt',
        'evidence.json',
        'key/key-binding.json',
        'lab/lab-report-pairing.json',
        'lab/report/Lab report.pdf',
        'lab/signatures.json',
        'proof/anchors.json',
        'proof/batch-root.txt',
        'proof/check-on-midnight.mjs',
        'proof/inclusion-proof.json',
        'proof/root.bin',
        'proof/root.bin.ots',
        'record/proof-code.txt',
        'record/sealed-fields.canonical.json',
        'record/sealed-fields.json',
        'spec/SPEC-sections.md',
        'verify.html',
      ].map((f) => `${dir}/${f}`),
    );
    const out = unzipSync(zip);
    for (const [k, v] of Object.entries(files)) expect(Array.from(out[k]), k).toEqual(Array.from(v));
    expect(Array.from(out[`${dir}/proof/root.bin`])).toEqual(Array.from(Buffer.from(s.batch.root, 'hex')));
    expect(strFromU8(out[`${dir}/record/proof-code.txt`]).trim()).toBe(s.record.recordFingerprint);
    expect(Array.from(out[`${dir}/lab/report/Lab report.pdf`])).toEqual(Array.from(s.report));
  });

  it('without the ticks: no key file, no lab report file; not in a batch: no proof files', async () => {
    const { files } = await make();
    const names = Object.keys(files).map((k) => k.split('/').slice(1).join('/'));
    expect(names).not.toContain('key/key-binding.json');
    expect(names.some((n) => n.startsWith('lab/') && !/pairing|signatures/.test(n))).toBe(false);
    const unbatched = await make({ batched: false });
    const names2 = Object.keys(unbatched.files).map((k) => k.split('/').slice(1).join('/'));
    expect(names2.filter((n) => n.startsWith('proof/'))).toEqual([]);
  });

  it('evidence.json passes the page’s own checks: fingerprint, proof, key, pairing, signature', async () => {
    const { s, files } = await make({ key: true });
    const ev: unknown = JSON.parse(strFromU8(files[`${s.record.id}-evidence/evidence.json`]));
    const V = loadPageVerifier<{
      checkAll: (e: unknown) => Promise<{
        fingerprint: { ok: boolean };
        proof: { status: string };
        key: { status: string };
        pairing: { status: string };
        signatures: { signature: string; aboutThisRecord: boolean }[];
        lookups: { midnight: { txHash: string }[]; bitcoin: { status: string } | null };
      }>;
    }>();
    const r = await V.checkAll(ev);
    expect(r.fingerprint.ok).toBe(true);
    expect(r.proof.status).toBe('ok');
    expect(r.key.status).toBe('ok');
    expect(r.pairing.status).toBe('ok');
    expect(r.signatures).toMatchObject([{ signature: 'valid', aboutThisRecord: true }]);
    expect(r.lookups.midnight.map((m) => m.txHash)).toEqual([TX, 'd4'.repeat(32)]);
    expect(r.lookups.bitcoin?.status).toBe('pending');
  });

  it('README: what each file is, what it proves and what it does not, in plain words', async () => {
    const { s, files } = await make({ key: true, lab: true });
    const raw = strFromU8(files[`${s.record.id}-evidence/README.txt`]);
    const readme = raw.replace(/\s+/g, ' ');
    expect(readme).toContain(`Search for transaction ${TX}.`);
    expect(readme).toContain(s.batch.root);
    // The registry's date, in UTC and labelled as its report; the explorer named for the network.
    expect(readme).toContain("VeilCore's registry reported it is in block 77, at 2026-10-15 11:00 UTC");
    expect(readme).toContain(
      'Open the Midnight explorer for Midnight preprod (a test network): https://preprod.midnightexplorer.com/',
    );
    // Persona review (17 Oct): honest about explorers, and one command that needs no VeilCore server.
    expect(readme).toMatch(/We haven't confirmed that any Midnight explorer shows the batch root/);
    expect(readme).toMatch(/we know of no way to see it without running a command/);
    expect(readme).toMatch(/check-on-midnight\.mjs/);
    expect(readme).toContain('npm install --save-exact @veilcore/contracts@0.5.0');
    // The kit the script installs is this repository's partner kit (partner-kit/test/bundle-batch.test.ts
    // runs its checkBatchAnchor on real batches from both sides of the Ledger 9 fork, named by hash
    // as here). 0.2.0 and 0.3.0 read Ledger 8 states only and look transactions up by identifier.
    const { readFileSync } = await import('node:fs');
    const kit = JSON.parse(readFileSync(new URL('../../../../partner-kit/package.json', import.meta.url), 'utf8')) as {
      name: string;
      version: string;
    };
    expect(CONTRACTS_PACKAGE).toBe(`${kit.name}@${kit.version}`);
    const script = strFromU8(files[`${s.record.id}-evidence/proof/check-on-midnight.mjs`]);
    expect(script).toContain(`txId: "${TX}"`);
    expect(script).toContain(`root: Buffer.from("${s.batch.root}", 'hex')`);
    expect(script).toContain('network: "preprod"');
    expect(script).toContain("import { checkBatchAnchor } from '@veilcore/contracts';");
    expect(script).not.toMatch(/veilcore\.org|VITE_API_BASE|fetch\(/);
    // The test site's pinned contract: the script names its version from preprod's list.
    expect(script).toContain('    contractVersion: "v1",\n');
    // It parses as a Node module (not run here: it needs the network and an indexer).
    const { mkdtempSync, writeFileSync } = await import('node:fs');
    const { join } = await import('node:path');
    const { tmpdir } = await import('node:os');
    const { execFileSync } = await import('node:child_process');
    const f = join(mkdtempSync(join(tmpdir(), 'vc-check-')), 'check-on-midnight.mjs');
    writeFileSync(f, script);
    expect(() => execFileSync(process.execPath, ['--check', f])).not.toThrow();
    // "batch root" explained once, in plain words.
    expect(readme.match(/one code that stands for every record/g)?.length).toBeGreaterThanOrEqual(1);
    expect(readme).toMatch(/existed, unchanged, by the date of that transaction/);
    expect(readme).toMatch(/held this record by that date/);
    expect(readme).toMatch(/test network.*practice data/);
    expect(readme).toMatch(
      /The key [0-9a-f]{64} \(it calls itself "Practice Lab"; not verified\) signed a lab report with SHA-256/,
    );
    expect(readme).toMatch(/It is the lab report saved to this plant/);
    expect(readme).toMatch(/doesn't vouch for anyone/);
    expect(readme).toMatch(/with it, anyone can tie this record to everything its key does/);
    expect(readme).toMatch(/ots verify root\.bin\.ots/);
    expect(readme).toMatch(/registry's own clock, its word only/);
    // Product rules: never "own"/"ownership", never "track and trace", nothing vouched.
    expect(readme).not.toMatch(/\b(owns|owned|owners?|ownership)\b|\b(you|they|holder|breeder) owns?\b/i);
    expect(readme).not.toMatch(/track and trace|certif|guarantee/i);
    // Short lines for any text reader; a long value is never broken across two.
    expect(raw.split('\n').filter((l) => l.length > 78 && !/[0-9a-f]{64}/.test(l))).toEqual([]);
    expect(readme).toContain(`spec version 0.1`);
  });

  // Summit 5b items 10 and 15: the bundle is shown to someone else, and its own page could be edited.
  it('README and verify.html say to check it yourself, and what a lab signature covers', async () => {
    const { s, files } = await make({ key: true, lab: true });
    const readme = strFromU8(files[`${s.record.id}-evidence/README.txt`]).replace(/\s+/g, ' ');
    const page = strFromU8(files[`${s.record.id}-evidence/verify.html`]);
    // Nothing from VeilCore needed, and never "go to veilcore.org" under that heading.
    expect(CHECK_YOURSELF).toBe(
      'If someone sent you this bundle, check it with a checker you got yourself, not one they sent.',
    );
    expect(readme).toContain(`HOW TO CHECK IT (nothing from VeilCore needed) ${CHECK_YOURSELF}`);
    expect(readme).toContain(`- What the sample was. ${LAB_SAMPLE}`);
    // Never says who took the sample: VeilCore doesn't know (SPEC 7).
    expect(LAB_SAMPLE).toBe(
      'The lab tested the sample it received under this record. This result doesn’t show who took the sample or that it came from this record’s material, and it applies only to the portion tested.',
    );
    expect(LAB_SAMPLE).not.toMatch(/didn’t take/);
    expect(page).toContain(`<p class="muted" id="check-yourself">${CHECK_YOURSELF}</p>`);
    expect(page).toContain(`<li>What a lab’s sample was. ${LAB_SAMPLE}</li>`);
  });

  it('the check script names the contract version off mainnet when preprod’s pinned list knows it', () => {
    const ev = (network: string, contractAddress: string) =>
      ({ batch: { root: 'aa'.repeat(32), anchor: { network, txHash: TX, contractAddress } } }) as unknown as Evidence;
    const testSite = PREPROD_PINNED.find((e) => e.kind === 'veilcore')?.address ?? '';
    expect(checkScriptFor(ev('preprod', testSite))).toContain('  contractVersion: "v1",\n');
    // On mainnet the kit's own pinned list decides; the script reads as before.
    const v1 = MAINNET_PINNED.find((e) => e.kind === 'veilcore')?.address ?? '';
    expect(checkScriptFor(ev('mainnet', v1))).not.toContain('contractVersion');
    expect(checkScriptFor(ev('mainnet', v1))).toContain(`    address: "${v1}",\n`);
  });

  // Security audit, 4 Dec 2026: a project id after the command stays in the shell's history file.
  // The script also takes any Midnight indexer's address (Blockfrost takes no new accounts since
  // 1 Dec 2026 and is closing); an address can carry a key, so the same rule covers it, and
  // nothing the script prints may carry any part of the address. A downloaded bundle can never be
  // changed, so these run the real script against stand-in indexers that echo what they were asked.
  describe('the check script: any indexer address or a Blockfrost id, hidden, never on the command line', () => {
    const ID = 'test-project-id';
    type Run = { status: number | null; stdout: string; stderr: string; all: string };
    const setUp = async () => {
      const { mkdtempSync, mkdirSync, writeFileSync } = await import('node:fs');
      const { join } = await import('node:path');
      const { tmpdir } = await import('node:os');
      const { spawn } = await import('node:child_process');
      const v1 = MAINNET_PINNED.find((e) => e.kind === 'veilcore')?.address ?? '';
      const script =
        checkScriptFor({
          batch: { root: 'aa'.repeat(32), anchor: { network: 'mainnet', txHash: TX, contractAddress: v1 } },
        } as unknown as Evidence) ?? '';
      // A stand-in @veilcore/contracts. With an address it really asks that indexer and, like the
      // worst case, repeats the whole address and the indexer's whole answer in what it returns or
      // throws. VC_TEST_REFUSE: the published kit's own refusal, which names the host.
      const dir = mkdtempSync(join(tmpdir(), 'vc-check-id-'));
      const kit = join(dir, 'node_modules', '@veilcore', 'contracts');
      mkdirSync(kit, { recursive: true });
      writeFileSync(
        join(kit, 'package.json'),
        JSON.stringify({ name: '@veilcore/contracts', type: 'module', exports: './index.js' }),
      );
      writeFileSync(
        join(kit, 'index.js'),
        [
          'export const checkBatchAnchor = async (o) => {',
          "  const base = { network: o.network, idGiven: 'blockfrostProjectId' in o, indexerGiven: 'indexer' in o };",
          '  if (process.env.VC_TEST_REFUSE)',
          "    throw new Error('Refusing: the network is mainnet but the indexer ' + new URL(o.indexer).hostname + ' is not. Nothing was read.');",
          '  if (o.indexer === undefined) {',
          "    if (process.env.VC_TEST_THROW) throw new Error('Blockfrost refused project ' + o.blockfrostProjectId);",
          "    return { ...base, accepted: true, gotId: o.blockfrostProjectId === 'test-project-id', reason: 'asked with ' + o.blockfrostProjectId };",
          '  }',
          "  if (process.env.VC_TEST_ECHO) return { ...base, accepted: true, reason: 'asked ' + o.indexer, deep: [{ where: o.indexer }], blockHeight: 12n };",
          "  const res = await fetch(o.indexer, { method: 'POST', body: '{}' });",
          '  const body = await res.text();',
          '  // VC_TEST_SAY: fail with exactly this, after really asking (for the kit\u2019s own sentences).',
          "  if (process.env.VC_TEST_SAY) throw new Error(process.env.VC_TEST_SAY.replace('<body>', body).replace('<status>', String(res.status)));",
          "  if (!res.ok) throw new Error('The indexer at ' + o.indexer + ' answered ' + res.status + ': ' + body);",
          "  return { ...base, accepted: !process.env.VC_TEST_NO, reason: 'asked ' + o.indexer + ' and it said ' + body, blockHeight: 12n };",
          '};',
          '',
        ].join('\n'),
      );
      const file = join(dir, 'check-on-midnight.mjs');
      writeFileSync(file, script);
      const env = { ...process.env };
      delete env.BLOCKFROST_PROJECT_ID;
      delete env.MIDNIGHT_INDEXER_URL;
      for (const k of Object.keys(env)) if (k.startsWith('VC_TEST_')) delete env[k];
      // Not spawnSync: the stand-in indexer below lives in this process and has to answer meanwhile.
      const run = (args: string[], extra: Record<string, string> = {}) =>
        new Promise<Run>((resolve) => {
          const child = spawn(process.execPath, [file, ...args], {
            cwd: dir,
            env: { ...env, ...extra },
            stdio: ['ignore', 'pipe', 'pipe'],
          });
          let stdout = '';
          let stderr = '';
          child.stdout.on('data', (d: Buffer) => (stdout += d.toString('utf8')));
          child.stderr.on('data', (d: Buffer) => (stderr += d.toString('utf8')));
          child.on('close', (status) => resolve({ status, stdout, stderr, all: stdout + stderr }));
        });
      return { script, run };
    };
    /** A stand-in indexer on this computer: answers with everything it was asked, 403 under /deny. */
    const standIn = async () => {
      const http = await import('node:http');
      const seen: string[] = [];
      const server = http.createServer((req, res) => {
        seen.push(req.url ?? '');
        res.statusCode = (req.url ?? '').includes('/deny') ? 403 : 200;
        res.end(`you asked ${req.headers.host ?? ''}${req.url ?? ''} with ${JSON.stringify(req.headers)}`);
      });
      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
      const port = (server.address() as { port: number }).port;
      return { port, seen, close: () => new Promise<void>((resolve) => server.close(() => resolve())) };
    };

    it('reads neither from the command line, and names no indexer of its own', async () => {
      const { script, run } = await setUp();
      expect(script).not.toMatch(/process\.argv\[/);
      expect(script).not.toContain('YOUR_BLOCKFROST_PROJECT_ID');
      expect(script).toContain('//   node check-on-midnight.mjs\n');
      expect(script).toContain(`read -s ${SCRIPT_INDEXER_ENV}`);
      expect(script).toContain(`process.env.${SCRIPT_INDEXER_ENV}`);
      expect(script).toContain('process.env.BLOCKFROST_PROJECT_ID');
      expect(script).toContain('input.setRawMode(true);');
      // No address is written into it: the only "https://" in it are the examples, with no host.
      expect(script).not.toMatch(/:\/\/[a-z0-9[]/i);
      expect(script).not.toMatch(/blockfrost\.io|veilcore\.org|railway\.app/);
      // After the command: refused, and neither an id nor an address is printed back.
      for (const typed of [ID, 'https://indexer.example.org/ownIndexerKey_73xQ41/api/v4/graphql']) {
        const argv = await run([typed]);
        expect(argv.status).toBe(2);
        expect(argv.stderr).toMatch(/never after the command/);
        expect(argv.all).not.toContain(typed);
        expect(argv.all).not.toMatch(/example\.org|ownIndexerKey/);
      }
      // Neither, and no terminal to ask in: stops and says how.
      const none = await run([]);
      expect(none.status).toBe(2);
      expect(none.stderr).toMatch(/No indexer address and no Blockfrost project id/);
      expect(none.stderr).toContain(SCRIPT_INDEXER_ENV);
    });

    it('an indexer address from the environment is the one asked, and no Blockfrost id is passed', async () => {
      const { run } = await setUp();
      const indexer = await standIn();
      try {
        const address = `http://127.0.0.1:${indexer.port}/api/v4/graphql`;
        const r = await run([], { MIDNIGHT_INDEXER_URL: ` ${address}\n` });
        expect(r.status).toBe(0);
        expect(JSON.parse(r.stdout)).toMatchObject({
          accepted: true,
          idGiven: false,
          indexerGiven: true,
          network: 'mainnet',
          blockHeight: '12',
        });
        expect(indexer.seen).toEqual(['/api/v4/graphql']);
        // The address wins over a Blockfrost id that is also set.
        const both = await run([], { MIDNIGHT_INDEXER_URL: address, BLOCKFROST_PROJECT_ID: ID });
        expect(JSON.parse(both.stdout)).toMatchObject({ idGiven: false, indexerGiven: true });
        // Asked, and the answer is no: exit 1, with the reason.
        const no = await run([], { MIDNIGHT_INDEXER_URL: address, VC_TEST_NO: '1' });
        expect(no.status).toBe(1);
        expect(JSON.parse(no.stdout)).toMatchObject({ accepted: false });
      } finally {
        await indexer.close();
      }
      // An indexer anywhere but this computer may not be plain http; nothing is asked.
      for (const bad of [
        'http://indexer.example.org/api/v4/graphql',
        'wss://indexer.example.org/x',
        'not an address',
      ]) {
        const refused = await run([], { MIDNIGHT_INDEXER_URL: bad });
        expect(refused.status).toBe(2);
        expect(refused.stderr).toMatch(/an indexer address starts with https:\/\//);
        expect(refused.stdout).toBe('');
        expect(refused.all).not.toContain('example.org');
      }
    });

    it('a Blockfrost project id from the environment still works, and is never printed', async () => {
      const { run } = await setUp();
      const fromEnv = await run([], { BLOCKFROST_PROJECT_ID: ` ${ID}\n` });
      expect(fromEnv.status).toBe(0);
      expect(JSON.parse(fromEnv.stdout)).toMatchObject({
        accepted: true,
        gotId: true,
        indexerGiven: false,
        network: 'mainnet',
        reason: 'asked with [hidden]',
      });
      expect(fromEnv.all).not.toContain(ID);
      const failed = await run([], { BLOCKFROST_PROJECT_ID: ID, VC_TEST_THROW: '1' });
      expect(failed.status).toBe(2);
      expect(failed.stderr).toBe(
        'Could not check: the indexer could not be asked, or its answer could not be used.\n' +
          'It was asked with a Blockfrost project id, for Midnight mainnet. Nothing else about it is shown.\n',
      );
      expect(failed.all).not.toContain(ID);
    });

    // The kit's sentences for a definite "no" from the chain, and what the script says for each.
    const NOS: [string, string][] = [
      ['No such transaction.', 'the indexer has no such transaction on Midnight mainnet'],
      [
        'That transaction did not succeed.',
        'that transaction is on Midnight mainnet but it failed, so it wrote nothing',
      ],
      [
        'That transaction is not a single anchorBatch call on this contract.',
        'that transaction is not a single batch-dating call (anchorBatch) on a VeilCore contract',
      ],
      [
        'That transaction is not a single anchorBatch call on one of VeilCore’s pinned contracts.',
        'that transaction is not a single batch-dating call (anchorBatch) on a VeilCore contract',
      ],
    ];

    it('the sentences it matches are the kit’s own, word for word', () => {
      const lookup = fs.readFileSync(new URL('../../../../api/src/presentation-lookup.ts', import.meta.url), 'utf8');
      const verify = fs.readFileSync(new URL('../../../../partner-kit/src/verify.ts', import.meta.url), 'utf8');
      expect(lookup).toContain("throw new Error('No such transaction.');");
      expect(lookup).toContain("throw new Error('That transaction did not succeed.');");
      expect(lookup).toContain('throw new Error(`The indexer answered ${res.status}.`);');
      expect(verify).toContain("'That transaction is not a single anchorBatch call on this contract.'");
      expect(verify).toContain(
        "'That transaction is not a single anchorBatch call on one of VeilCore’s pinned contracts.'",
      );
    });

    it('a failure that only contains one of those sentences is not taken for it', async () => {
      const { run } = await setUp();
      const indexer = await standIn();
      try {
        const address = `http://127.0.0.1:${indexer.port}/keyforindexer/api/v4/graphql`;
        // An indexer's own error text, passed on by the kit, can say anything: "answered 200",
        // "No such transaction.", or another network's refusal. None changes what the script says.
        for (const said of [
          'The indexer refused the query: upstream answered 200 OK for <body>',
          'The indexer refused the query: The indexer answered 200.',
          'The indexer answered 200. <body>',
          'The indexer refused the query: No such transaction.',
          'No such transaction. <body>',
          'The indexer refused the query: Refusing: the network is mainnet but the indexer x is not. Nothing was read.',
          'That transaction did not succeed. Really, <body>',
        ]) {
          const r = await run([], { MIDNIGHT_INDEXER_URL: address, VC_TEST_SAY: said });
          expect(r.status, said).toBe(2);
          expect(r.stdout, said).toBe('');
          expect(r.stderr, said).toBe(
            'Could not check: the indexer could not be asked, or its answer could not be used.\n' +
              'It was asked with an http address on this computer, for Midnight mainnet. Nothing else about it is shown.\n',
          );
        }
      } finally {
        await indexer.close();
      }
    });

    // Every form a key can take in an address. The stand-in indexer and the stand-in kit repeat
    // the whole request, on the answer that is printed and on the failure that is not.
    const KEYS: { name: string; address: (port: number) => string; never: (port: number) => string[] }[] = [
      {
        name: 'a 13-character all-lowercase key in the path',
        address: (port) => `http://127.0.0.1:${port}/keyforindexer/api/v4/graphql`,
        never: () => ['keyforindexer'],
      },
      {
        name: 'a 13-character key with digits in the path',
        address: (port) => `http://127.0.0.1:${port}/api/v4/Ab3dE6gH9jK2m/graphql`,
        never: () => ['Ab3dE6gH9jK2m'],
      },
      {
        name: 'short and long query values',
        address: (port) => `http://127.0.0.1:${port}/api/v4/graphql?k=ab&t=7&api_key=QueryKey99887766`,
        never: () => ['k=ab', 't=7', '=ab', 'QueryKey99887766'],
      },
      {
        name: 'a percent-encoded query value',
        address: (port) => `http://127.0.0.1:${port}/api/v4/graphql?key=Ab%2BcD%2FeF`,
        never: () => ['Ab%2BcD%2FeF', 'Ab+cD/eF'],
      },
      {
        name: 'a fragment',
        address: (port) => `http://127.0.0.1:${port}/api/v4/graphql#frag=zz9&x`,
        never: () => ['zz9', 'frag='],
      },
      {
        name: 'the host name and port, on this computer',
        address: (port) => `http://localhost:${port}/api/v4/graphql`,
        never: (port) => ['localhost', String(port)],
      },
    ];
    it.each(KEYS)('never prints $name: not in the answer, and not when the indexer refuses', async (k) => {
      const { run } = await setUp();
      const indexer = await standIn();
      try {
        const address = k.address(indexer.port);
        const never = [...k.never(indexer.port), address, '127.0.0.1', `:${indexer.port}`];
        // 1. The indexer answers, and the answer repeats the request: printed, with those parts hidden.
        const ok = await run([], { MIDNIGHT_INDEXER_URL: address });
        expect(ok.status, ok.all).toBe(0);
        expect(indexer.seen.length).toBe(1);
        const answer = JSON.parse(ok.stdout) as { accepted: boolean; reason: string };
        expect(answer.accepted).toBe(true);
        expect(answer.reason).toMatch(/^asked \[hidden\] and it said you asked /);
        for (const part of never) expect(ok.all, part).not.toContain(part);
        // 2. The kit repeats the whole address at every depth of its answer.
        const echo = await run([], { MIDNIGHT_INDEXER_URL: address, VC_TEST_ECHO: '1' });
        expect(echo.status).toBe(0);
        expect(JSON.parse(echo.stdout)).toMatchObject({ reason: 'asked [hidden]', deep: [{ where: '[hidden]' }] });
        for (const part of never) expect(echo.all, part).not.toContain(part);
        // 3. The indexer refuses, and the failure carries the address and the indexer's echo of
        //    the request path: none of it is printed, only the script's own sentence.
        const u = new URL(address);
        u.pathname = `${u.pathname}/deny`;
        const denied = await run([], { MIDNIGHT_INDEXER_URL: u.href });
        expect(denied.status).toBe(2);
        expect(denied.stdout).toBe('');
        // The stand-in kit's failure is not the kit's own whole sentence, so no status is read out of it.
        expect(denied.stderr).toBe(
          'Could not check: the indexer could not be asked, or its answer could not be used.\n' +
            'It was asked with an http address on this computer, for Midnight mainnet. Nothing else about it is shown.\n',
        );
        // 4. The kit's own sentence for a refused request, whole: the status is said, and nothing else.
        const status = await run([], { MIDNIGHT_INDEXER_URL: u.href, VC_TEST_SAY: 'The indexer answered <status>.' });
        expect(status.status).toBe(2);
        expect(status.stderr).toBe(
          'Could not check: the indexer answered 403.\n' +
            'It was asked with an http address on this computer, for Midnight mainnet. Nothing else about it is shown.\n',
        );
        // 5. A definite no from the chain, in each of the kit's sentences: exit 1, this script's own
        //    sentence, and still no part of the address, though the indexer echoed all of it.
        for (const [said, reason] of NOS) {
          const no = await run([], { MIDNIGHT_INDEXER_URL: address, VC_TEST_SAY: said });
          expect(no.status, said).toBe(1);
          expect(no.stderr, said).toBe('');
          expect(JSON.parse(no.stdout), said).toEqual({ accepted: false, reason });
          for (const part of never) expect(no.all, part).not.toContain(part);
        }
      } finally {
        await indexer.close();
      }
    });

    it('never prints a user name or password before "@", though the failure names the whole address', async () => {
      const { run } = await setUp();
      const indexer = await standIn();
      try {
        // Node refuses to ask an address with a user name in it, and its error repeats the address.
        const r = await run([], { MIDNIGHT_INDEXER_URL: `http://us:pw@127.0.0.1:${indexer.port}/api/v4/graphql` });
        expect(r.status).toBe(2);
        expect(r.stderr).toBe(
          'Could not check: the indexer could not be asked, or its answer could not be used.\n' +
            'It was asked with an http address on this computer, for Midnight mainnet. Nothing else about it is shown.\n',
        );
        // And when the kit repeats it in an answer, each part is hidden, short as they are.
        const echo = await run([], {
          MIDNIGHT_INDEXER_URL: `http://us:pw@127.0.0.1:${indexer.port}/api/v4/graphql`,
          VC_TEST_ECHO: '1',
        });
        expect(echo.status).toBe(0);
        expect(echo.all).not.toMatch(/us:pw|pw@|127\.0\.0\.1/);
      } finally {
        await indexer.close();
      }
    });

    it('never prints a key in the host name, not even in the kit’s own refusal, which names the host', async () => {
      const { run } = await setUp();
      const address = 'https://hostkey77abc.indexer.example.org/api/v4/graphql';
      const refused = await run([], { MIDNIGHT_INDEXER_URL: address, VC_TEST_REFUSE: '1' });
      expect(refused.status).toBe(2);
      expect(refused.stdout).toBe('');
      expect(refused.stderr).toBe(
        'Could not check: the address names another Midnight network than mainnet.\n' +
          'It was asked with an https address, for Midnight mainnet. Nothing else about it is shown.\n',
      );
      const echo = await run([], { MIDNIGHT_INDEXER_URL: address, VC_TEST_ECHO: '1' });
      expect(echo.status).toBe(0);
      expect(JSON.parse(echo.stdout)).toMatchObject({ accepted: true, reason: 'asked [hidden]' });
      expect(echo.all).not.toMatch(/hostkey77abc|example\.org/);
    });

    it('says in its own header exactly what it hides and how it ends', async () => {
      const { script } = await setUp();
      const header = script.slice(0, script.indexOf('import { checkBatchAnchor }')).replace(/\n\/\/ ?/g, ' ');
      expect(header).toMatch(/exit 0 +"accepted": true/);
      expect(header).toMatch(/exit 1 +"accepted": false, with the reason: the indexer was asked, and the answer is no/);
      expect(header).toMatch(/exit 2 +nothing could be checked/);
      expect(header).toMatch(
        /The transaction wrote a different root, or the indexer has no such transaction, +or the transaction failed, or it is not a single batch-dating call \(anchorBatch\) +on a VeilCore contract/,
      );
      expect(header).toMatch(
        /"the indexer has no such transaction" \(exit 1\) is never confused with "the indexer could not be asked" \(exit 2\)/,
      );
      expect(header).toMatch(
        /the host name \(and port\), anything before an "@", every query value and every value after a "#", and every part of the path except the words api, graphql, ws and a version \(v0 to v9\); and a Blockfrost project id/,
      );
      expect(header).toMatch(/a shorter one where it stands by itself, not inside a longer word or number/);
      expect(header).toMatch(/never the words of the indexer or of the checking code/);
    });

    it('the README says the same: any indexer, pasted when asked, never after the command', async () => {
      const { s, files } = await make({ key: true, lab: true });
      const readme = strFromU8(files[`${s.record.id}-evidence/README.txt`]).replace(/\s+/g, ' ');
      expect(readme).toMatch(
        /node check-on-midnight\.mjs, and paste the address of a Midnight preprod indexer when it asks \(your own or a provider's;/,
      );
      expect(readme).toMatch(/Blockfrost takes no new accounts since 1 December 2026 and is closing/);
      expect(readme).toMatch(/Never type the address or an id after the command: your shell keeps it in its history/);
      expect(readme).toMatch(/Any indexer for that Midnight network will do/);
      // The three ways it ends, and what it never prints.
      expect(readme).toMatch(
        /\(exit 0\); "accepted": false and the reason when the indexer was asked and the answer is no, which is a different root, no such transaction, a transaction that failed, or one that is not a single anchorBatch call on a VeilCore contract \(exit 1\)/,
      );
      expect(readme).toMatch(/one sentence of its own when nothing could be checked[^.]*\(exit 2\)/);
      expect(readme).toMatch(/It never prints the address or any part of it that can be a key \(the host name,/);
      // Nothing tells a reader to get what can no longer be got.
      expect(readme).not.toMatch(/free from blockfrost\.io|free Blockfrost|need a project id\./);
      expect(readme).not.toMatch(/followed by your Blockfrost project id/);
    });
  });

  it('README: formulas only under “For technical readers”, at the end', async () => {
    const { s, files } = await make({ key: true, lab: true });
    const raw = strFromU8(files[`${s.record.id}-evidence/README.txt`]);
    const at = raw.indexOf('FOR TECHNICAL READERS');
    expect(at).toBeGreaterThan(0);
    const body = raw.slice(0, at);
    expect(body).not.toMatch(/H\(|veilcore:v1:|spec section|keyBinding|SHA-256 of the canonical/);
    expect(raw.slice(at)).toMatch(/H\("veilcore:v1:keyrecord", keyBinding, contentHash\)/);
    expect(raw.slice(at)).toMatch(/lastBatchRoot/);
    // Nothing after it but technical lines.
    expect(
      raw
        .slice(at)
        .split('\n')
        .filter((l) => /^[A-Z ]{6,}$/.test(l)),
    ).toEqual(['FOR TECHNICAL READERS']);
  });

  it('README: no step 3 and no “or Bitcoin” when there is no stamp file', async () => {
    const s = await setup();
    const g = await reconcile(s.record.recordFingerprint, {
      source: 'evidence-route',
      proof: s.proof,
      batch: { ...s.evidenceBody.batch, opentimestamps: { available: false, status: 'none' } },
      ots: null,
      attestations: [],
    });
    const options = { includeKey: false, now: NOW };
    const ev = await buildEvidence(s.record, g, options);
    const files = await bundleFiles(ev, g, options);
    const readme = strFromU8(files[`${s.record.id}-evidence/README.txt`]).replace(/\s+/g, ' ');
    expect(readme).not.toMatch(/\b3\. |step 3|Bitcoin block|root\.bin\.ots/);
    expect(readme).toMatch(/WHAT THIS PROVES, once step 2 checks out/);
    expect(Object.keys(files).some((k) => k.endsWith('root.bin.ots'))).toBe(false);
  });

  it('README says the same Midnight and Bitcoin steps as verify.html, word for word', async () => {
    const { s, ev } = await make({ key: true });
    const V = loadPageVerifier<{
      checkAll: (e: unknown, f: unknown[], o: unknown) => Promise<{ lookups: { midnight: Record<string, unknown>[] } }>;
      midnightSteps: (a: unknown) => string[];
      bitcoinSteps: (pending: boolean) => string[];
    }>();
    const plain = (t: string) => t.replace(/[’‘]/g, "'").replace(/[“”]/g, '"');
    // The list the page carries (verify-page.ts puts it in).
    const contracts = pinnedContractsForPage();
    const page = await V.checkAll(JSON.parse(JSON.stringify(ev)), [], { contracts });
    expect(page.lookups.midnight.length).toBe(2);
    const anchors = [ev.batch?.anchor, ...(ev.batch?.earlierAnchors ?? [])];
    for (const [i, a] of page.lookups.midnight.entries()) {
      const ours = anchorLookup(anchors[i] as Record<string, unknown>, s.batch.root);
      expect(ours).not.toBe(null);
      expect(midnightSteps(ours as NonNullable<typeof ours>)).toEqual(V.midnightSteps(a).map(plain));
    }
    // Without a block or time, and on a network with no explorer listed.
    const bare = { network: 'undeployed', txHash: TX, root: s.batch.root };
    const pageBare = await V.checkAll(
      {
        ...JSON.parse(JSON.stringify(ev)),
        batch: { ...ev.batch, anchor: { chain: 'midnight', ...bare }, earlierAnchors: [] },
      },
      [],
      { contracts },
    );
    expect(midnightSteps(anchorLookup(bare, s.batch.root) as NonNullable<ReturnType<typeof anchorLookup>>)).toEqual(
      V.midnightSteps(pageBare.lookups.midnight[0]).map(plain),
    );
    for (const pending of [true, false]) expect(bitcoinSteps(pending)).toEqual(V.bitcoinSteps(pending).map(plain));
  });

  // Rule 10 (docs/contract-v2.md 3.1): the page and the README name a transaction's contract by
  // the pinned list alone. Version 2 is pinned here the way it will be: in a copy of
  // deployments/*.json (as partner-kit/test/two-contracts.test.ts does).
  describe('the pinned contracts (rule 10)', () => {
    const V2 = 'f2'.repeat(32);
    const V2_PREPROD = 'e2'.repeat(32);
    const read = (n: string) =>
      JSON.parse(fs.readFileSync(new URL(`../../../../deployments/${n}.json`, import.meta.url), 'utf8')) as {
        contracts: Record<string, unknown>[];
      };
    const withV2 = (d: { contracts: Record<string, unknown>[] }, address: string) => ({
      ...d,
      contracts: [
        ...d.contracts,
        {
          ...structuredClone(d.contracts.find((c) => c.name === 'veilcore')),
          address,
          contractVersion: 2,
          keyStates: [
            {
              retired: false,
              committee: 1,
              threshold: 1,
              counter: 24,
              block: 3600000,
              label: 'one key, not yet handed to the committee',
            },
          ],
        },
      ],
    });
    const fakeLists = {
      mainnet: pinnedContractsFrom(withV2(read('mainnet'), V2), 'mainnet'),
      preprod: pinnedContractsFrom(withV2(read('preprod'), V2_PREPROD), 'preprod'),
    };
    const forPage = (l: typeof fakeLists) => ({
      mainnet: l.mainnet.map((e) => ({ address: e.address, kind: e.kind, version: e.version === 'v1' ? 1 : 2 })),
      preprod: l.preprod.map((e) => ({ address: e.address, kind: e.kind, version: e.version === 'v1' ? 1 : 2 })),
    });
    const V = () =>
      loadPageVerifier<{
        checkAll: (
          e: unknown,
          f: unknown[],
          o: unknown,
        ) => Promise<{ lookups: { midnight: Record<string, unknown>[] } }>;
        midnightSteps: (a: unknown) => string[];
      }>();
    const plain = (t: string) => t.replace(/[’‘]/g, "'").replace(/[“”]/g, '"');
    const v1Main = MAINNET_PINNED.find((e) => e.kind === 'veilcore' && e.version === 'v1')?.address ?? '';
    const v1Claims = MAINNET_PINNED.find((e) => e.kind === 'claims')?.address ?? '';
    const evOn = (anchor: Record<string, unknown>) => ({ batch: { root: 'ab'.repeat(32), anchor } });
    /** The page's steps and the README's, for one anchor and one list: they must be the same. */
    const both = async (anchor: Record<string, unknown>, lists: typeof fakeLists | undefined) => {
      const page = await V().checkAll(evOn(anchor), [], {
        contracts: lists ? forPage(lists) : pinnedContractsForPage(),
      });
      const m = page.lookups.midnight[0];
      const ours = anchorLookup(anchor, 'ab'.repeat(32), lists);
      const readme = midnightSteps(ours as NonNullable<typeof ours>);
      expect(readme).toEqual(V().midnightSteps(m).map(plain));
      return { m, readme: readme.join('\n') };
    };
    const at = (network: string, contractAddress?: string) => ({
      chain: 'midnight',
      network,
      txHash: TX,
      ...(contractAddress === undefined ? {} : { contractAddress }),
    });

    it('the page carries exactly the contracts in deployments/*.json', () => {
      const html = verifyPageHtml({ any: 'evidence' });
      const m = /<script type="application\/json" id="veilcore-contracts">([^<]*)<\/script>/.exec(html);
      expect(m).not.toBe(null);
      const embedded = JSON.parse((m as RegExpExecArray)[1]) as Record<
        string,
        { address: string; kind: string; version: number }[]
      >;
      expect(Object.keys(embedded).sort()).toEqual(['mainnet', 'preprod']);
      // Read from the files themselves, not through pinned-contracts.ts.
      const byAddress = (a: { address: string }, b: { address: string }) => a.address.localeCompare(b.address);
      for (const n of ['mainnet', 'preprod']) {
        const want = read(n).contracts.map((c) => ({
          address: String(c.address).toLowerCase(),
          kind: c.name === 'veilcore' ? 'veilcore' : 'claims',
          version: (c.contractVersion as number | undefined) ?? 1,
        }));
        expect([...embedded[n]].sort(byAddress)).toEqual(want.sort(byAddress));
      }
    });

    it('a version 1 batch on mainnet: the steps name version 1 and the whole list, version 2 included', async () => {
      const { m, readme } = await both(at('mainnet', v1Main), undefined);
      expect(m).toMatchObject({ onList: true, contractVersion: 1 });
      expect(readme).toContain(`called VeilCore contract version 1, ${v1Main}, and no other VeilCore contract`);
      expect(readme).toContain(`${v1Claims} (version 1, claims)`);
      // Version 2 is pinned since 25 November 2026: listed, so a call on it counts, but this batch is v1's.
      for (const c of read('mainnet').contracts.filter((x) => x.contractVersion === 2))
        expect(readme).toContain(`${String(c.address)} (version 2${c.name === 'veilcore' ? '' : ', claims'})`);
      expect(readme).not.toContain('deployed on mainnet for testing');
      // Upper case and 0x in the bundle: the same contract.
      expect((await both(at('mainnet', `0x${v1Main.toUpperCase()}`), undefined)).m).toMatchObject({ onList: true });
    });

    it('a contract not on the list, or the claims contract, dates nothing', async () => {
      for (const c of ['ab'.repeat(32), v1Claims, V2]) {
        const { m, readme } = await both(at('mainnet', c), undefined);
        expect(m.onList).toBe(false);
        expect(readme).toMatch(/^Don't use this transaction to date the record\./);
        expect(readme).toContain('Nothing here dates the record.');
        expect(readme).not.toContain('Search for transaction');
      }
      // The same on preprod, against preprod's own list.
      expect((await both(at('preprod', v1Main), undefined)).m.onList).toBe(false);
    });

    it('no contract named: every pinned main contract is a candidate, never a default one', async () => {
      const { m, readme } = await both(at('mainnet'), undefined);
      expect(m.onList).toBe(null);
      expect(readme).toContain("called one of VeilCore's main contracts and no other VeilCore contract");
      expect(readme).toContain(v1Main);
    });

    it('version 2 pinned: named by its own entry, with how it is described until its public switch', async () => {
      const { m, readme } = await both(at('mainnet', V2), fakeLists);
      expect(m).toMatchObject({ onList: true, contractVersion: 2 });
      expect(readme).toContain(`called VeilCore contract version 2, ${V2}, and no other VeilCore contract`);
      expect(readme).toContain(
        'deployed on mainnet for testing by VeilCore. It is not yet independently reviewed and not for your records.',
      );
      // Version 1 reads as before, with version 2 in the list it must not also have called.
      const v1 = await both(at('mainnet', v1Main), fakeLists);
      expect(v1.m).toMatchObject({ onList: true, contractVersion: 1 });
      expect(v1.readme).toContain(`${V2} (version 2)`);
      expect(v1.readme).not.toContain('for testing by VeilCore');
      // Preprod's version 2, against preprod's list; no mainnet wording on a test network.
      const pre = await both(at('preprod', V2_PREPROD), fakeLists);
      expect(pre.m).toMatchObject({ onList: true, contractVersion: 2 });
      expect(pre.readme).not.toContain('deployed on mainnet');
      // A version 2 address of one network is not VeilCore's on the other.
      expect((await both(at('preprod', V2), fakeLists)).m.onList).toBe(false);
    });

    it('a network with no list (a local chain, Preview) reads as before', async () => {
      const { m, readme } = await both(at('undeployed', 'ab'.repeat(32)), fakeLists);
      expect(m.onList).toBe(null);
      expect(readme).toContain(`called VeilCore's contract ${'ab'.repeat(32)}. Note its block`);
    });

    it('a page given no list takes nothing on mainnet as VeilCore’s', async () => {
      const page = await V().checkAll(evOn(at('mainnet', v1Main)), [], {});
      expect(page.lookups.midnight[0].onList).toBe(false);
    });
  });

  it('README lists exactly the files in the zip, even when the lab report is named like a bundle file', async () => {
    for (const name of [
      'signatures.json',
      'README.txt',
      'lab-report-pairing.json',
      'evidence.json',
      '../verify.html',
    ]) {
      const s = await setup();
      const g = await reconcile(s.record.recordFingerprint, {
        source: 'evidence-route',
        registryFirstSeen: s.evidenceBody.registryFirstSeen,
        proof: s.proof,
        batch: s.evidenceBody.batch,
        ots: OTS,
        attestations: s.evidenceBody.attestations,
      });
      const options = { includeKey: true, labFile: { name, bytes: s.report }, now: NOW };
      const ev = await buildEvidence(s.record, g, options, s.keys);
      const files = await bundleFiles(ev, g, options);
      const dir = `${s.record.id}-evidence/`;
      const inZip = Object.keys(unzipSync(zipFiles(files, NOW)))
        .map((k) => k.slice(dir.length))
        .sort();
      const raw = strFromU8(files[`${dir}README.txt`]);
      const section = raw.slice(raw.indexOf('WHAT EACH FILE IS\n') + 18, raw.indexOf('\n\nWHAT THIS PROVES'));
      const listed = section
        .split(/\n(?=- )/)
        .map((entry) => entry.replace(/\n\s+/g, ' ').replace(/^- /, ''))
        .map((entry) => entry.slice(0, entry.indexOf(': ')))
        .sort();
      expect(listed, name).toEqual(inZip);
      // The bundle's own files are untouched; the lab report sits in its own folder.
      expect(strFromU8(files[`${dir}lab/signatures.json`])).toMatch(/"attestationId"/);
      expect(strFromU8(files[`${dir}README.txt`])).toMatch(/^VeilCore evidence bundle/);
      expect(ev.labReport?.fileIncluded).toMatch(/^lab\/report\/[^/]+$/);
      expect(Array.from(files[`${dir}${ev.labReport?.fileIncluded}`])).toEqual(Array.from(s.report));
    }
  });

  it('verify.html carries the stamp file, so it reads what the file shows', async () => {
    const { s, files } = await make();
    const html = strFromU8(files[`${s.record.id}-evidence/verify.html`]);
    const m = /id="veilcore-stamp">([^<]*)</.exec(html);
    expect(m).not.toBe(null);
    expect(JSON.parse((m as RegExpExecArray)[1])).toBe(btoa(String.fromCharCode(...OTS)));
  });

  it('README says how many of the record’s parents are locked in this browser and left out (review L8)', async () => {
    const { ev } = await make();
    expect(readmeText(ev, [])).not.toMatch(/locked in the browser/);
    const one = readmeText(ev, [], undefined, undefined, 1).replace(/\s+/g, ' ');
    expect(one).toMatch(
      /1 of this record's linked parents is the holder's own record, locked in the browser this bundle was made in/,
    );
    const two = readmeText(ev, [], undefined, undefined, 2).replace(/\s+/g, ' ');
    expect(two).toMatch(/2 of this record's linked parents are the holder's own records/);
  });

  it('README on mainnet says nothing about practice data; unbatched says nothing dates it yet', async () => {
    const { ev } = await make();
    const main = {
      ...ev,
      batch: ev.batch ? { ...ev.batch, anchor: { ...ev.batch.anchor, network: 'mainnet' } } : null,
    };
    expect(readmeText(main, [])).not.toMatch(/practice data/);
    const { ev: unbatched } = await make({ batched: false });
    expect(readmeText(unbatched, [])).toMatch(/isn't in a batch yet/);
  });

  it('signature lines: a withdrawn one says so; a forged one is not described as signed', async () => {
    const s = await setup();
    const retraction = await signRetraction(
      {
        attestationId: s.signed.attestationId,
        attesterPublicKey: s.kp.publicKey,
        reason: 'superseded',
        retractedAt: '2026-10-16T00:00:00Z',
      },
      s.kp.privateKey,
    );
    const lines = await signatureLines(
      [
        { ...s.signed, retraction },
        { ...s.signed, documentHash: 'cd'.repeat(32) },
      ],
      s.record.recordFingerprint,
      s.fileSha,
    );
    expect(lines[0]).toMatchObject({ ok: true, withdrawn: true });
    expect(lines[0].text).toMatch(/withdrew it at 2026-10-16T00:00:00Z \(superseded\)/);
    expect(lines[1]).toMatchObject({ ok: false });
    expect(lines[1].text).toMatch(/does not check/);
  });

  it('the spec sections the checks follow, with the version', () => {
    const t = specSectionsText();
    expect(t).toMatch(/^Version 0\.1/m);
    for (const h of ['#### 3.6.1', '### 3.7', '### 4.4', '## 5 ', '### 5.4', '## 7 ', '## 9 ']) expect(t).toContain(h);
    expect(t).not.toContain('## 6 - Corrections');
  });

  it('file names are safe in any zip tool', () => {
    expect(safeFileName('../../etc/passwd')).toBe('..-..-etc-passwd'.replace(/^\.+/, ''));
    expect(safeFileName('Lab report: "final" é.pdf')).toBe('Lab report final .pdf');
    expect(safeFileName('')).toBe('lab-report.bin');
    expect(safeFileName('a  :  b.pdf')).toBe('a b.pdf');
  });
});
