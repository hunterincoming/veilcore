// Named sign-offs (SDK SPEC 11.13, a draft): this module against the SDK's vectors, which were
// made from the specification's text with node:crypto alone (veilcore-sdk,
// conformance/signoffs-vectors.mjs), and copied here unchanged as fixtures/signoffs-v1.json.
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import vectors from './fixtures/signoffs-v1.json';
import {
  checkSignoffObject,
  disclosureOpens,
  nameCommit,
  proofSigners,
  genesisOrg,
  readHistory,
  signoffObjectId,
  type HistoryInput,
} from './signoffs';
import { didKeyOf } from './vc';

describe('name commitments (SPEC 11.13.1)', () => {
  for (const v of vectors.nameCommits) {
    it(v.name, () => {
      if ('refused' in v) expect(nameCommit(v.salt, v.fullName, v.staffId)).toBeUndefined();
      else {
        expect(nameCommit(v.salt, v.fullName, v.staffId)).toBe(v.nameCommit);
        expect(disclosureOpens([v.salt, v.fullName, v.staffId], v.nameCommit)).toBe(true);
        expect(disclosureOpens([v.salt, `${v.fullName}x`, v.staffId], v.nameCommit)).toBe(false);
      }
    });
  }
});

describe('objects of correct form (SPEC 11.13.2)', () => {
  for (const v of vectors.objects) {
    it(`${v.kind}: its form, its id, its proofs`, () => {
      expect(checkSignoffObject(v.object)).toEqual({ ok: true, kind: v.kind });
      expect(signoffObjectId(v.object)).toBe(v.id);
      expect(proofSigners(v.object as Record<string, unknown>)).toBeDefined();
    });
  }
});

describe('objects refused for their form (SPEC 11.13.2 to 11.13.8)', () => {
  for (const v of vectors.refusals) {
    it(v.name, () => {
      expect(checkSignoffObject(v.object).ok).toBe(false);
    });
  }
});

describe('histories: what a verifier reports (SPEC 11.13.9)', () => {
  for (const v of vectors.histories) {
    it(v.name, () => {
      expect(readHistory(v.input as unknown as HistoryInput)).toEqual(v.expect);
    });
  }
});

describe('the counts the SPEC states', () => {
  it('6 name commitments, 5 objects, 65 refusals, 57 histories', () => {
    expect([
      vectors.nameCommits.length,
      vectors.objects.length,
      vectors.refusals.length,
      vectors.histories.length,
    ]).toEqual([6, 5, 65, 57]);
  });
});

// How the rules scale (third review): the proofs are stood in for, so this times the reading of a
// history, not Ed25519. A real history pays one signature check per object on top.
describe('a large history is read in seconds, and a long checkpoint chain does not overflow', () => {
  const did = (n: number) => didKeyOf(n.toString(16).padStart(64, '0'));
  const vm = (d: string) => `${d}#${d.slice('did:key:'.length)}`;
  const CTX = ['https://www.w3.org/ns/credentials/v2'];
  const proof = (d: string) => ({
    type: 'DataIntegrityProof',
    cryptosuite: 'eddsa-jcs-2022',
    verificationMethod: vm(d),
    proofPurpose: 'assertionMethod',
    '@context': CTX,
    proofValue: `z${'1'.repeat(64)}`,
  });
  const doc = (type: string, format: string, org: string, subject: Record<string, unknown>, signers: string[]) => ({
    '@context': CTX,
    type: ['VerifiableCredential', type],
    issuer: `urn:veilcore:org:${org}`,
    credentialSubject: { format, ...subject },
    proof: [...signers].sort().map(proof),
  });
  const verify = (o: Record<string, unknown>) =>
    (o.proof as { verificationMethod: string }[]).map((p) => p.verificationMethod.split('#')[0]);
  const hex = (n: number, len = 64) => n.toString(16).padStart(len, '0');
  const iso = (s: number) => new Date(s * 1000).toISOString().replace('.000Z', 'Z');
  const T = Date.UTC(2027, 2, 2) / 1000;
  const A = did(1);
  const B = did(2);
  const JANE = did(3);
  const KEN = did(4);
  const build = (records: number, checkpoints: number) => {
    const admins = [
      { personId: hex(10, 32), key: A },
      { personId: hex(11, 32), key: B },
    ].sort((x, y) => (x.key < y.key ? -1 : 1));
    const subject = {
      format: 'veilcore/charter/v1',
      version: 1,
      admins,
      threshold: 2,
      soleOperator: false,
      unlock: 'standard',
      idleMinutes: 15,
      gapLimitSeconds: 3600,
      approvalLimitDays: 7,
      reviewBeforeApproval: true,
    };
    const org = genesisOrg(subject);
    const objects: Record<string, unknown>[] = [];
    const dates: Record<string, { rfc3161: string; pinned: true }> = {};
    const add = (o: Record<string, unknown>, t: number) => {
      objects.push(o);
      dates[signoffObjectId(o)] = { rfc3161: iso(t), pinned: true };
      return signoffObjectId(o);
    };
    const charter = add(
      doc('VeilCoreCharter', 'veilcore/charter/v1', org, { ...subject, org }, [A, B]),
      T - 10 * 86400,
    );
    const enrol = (key: string, person: number, roles: string[]) =>
      add(
        doc(
          'VeilCoreStaffEnrolment',
          'veilcore/staff-enrolment/v1',
          org,
          {
            charter,
            personId: hex(person, 32),
            staffKey: key,
            roles,
            validFrom: iso(T - 9 * 86400),
            nameCommit: hex(person),
            identityCheck: 'passport seen',
          },
          [key, A, B],
        ),
        T - 9 * 86400,
      );
    enrol(JANE, 20, ['made']);
    enrol(KEN, 21, ['approved', 'reviewed']);
    const last: Record<string, string | undefined> = {};
    const seq: Record<string, number> = {};
    const so = (key: string, person: number, meaning: string, subj: string, t: number) => {
      seq[key] = (seq[key] ?? 0) + 1;
      last[key] = add(
        doc(
          'VeilCoreSignoff',
          'veilcore/signoff/v1',
          org,
          {
            charter,
            personId: hex(person, 32),
            subject: subj,
            meaning,
            signedAt: iso(t - 5),
            timeZone: 'UTC',
            seq: seq[key],
            ...(seq[key] > 1 ? { prev: last[key] } : {}),
          },
          [key],
        ),
        t,
      );
    };
    for (let i = 0; i < records; i++) {
      const subj = hex(1_000_000 + i);
      const t = T + i * 600;
      so(JANE, 20, 'made', subj, t);
      so(KEN, 21, 'reviewed', subj, t + 60);
      so(KEN, 21, 'approved', subj, t + 120);
    }
    let prev: string[] = [];
    let first = '';
    for (let i = 0; i < checkpoints; i++) {
      const id = add(
        doc(
          'VeilCoreCheckpoint',
          'veilcore/checkpoint/v1',
          org,
          { charter, keys: [], previous: prev, signedAt: iso(T + i * 60 - 5), timeZone: 'UTC' },
          [A],
        ),
        T + i * 60,
      );
      if (i === 0) first = id;
      prev = [id];
    }
    return { input: { org, objects, dates, keptHeads: first ? [first] : [] } as HistoryInput };
  };

  it('24,000 sign-offs (8,000 records made, reviewed and approved) in a few seconds', () => {
    const { input } = build(8000, 0);
    const start = performance.now();
    const r = readHistory(input, { verify });
    const ms = performance.now() - start;
    expect(r.signoffs).toHaveLength(24000);
    expect(r.signoffs.every((s) => s.counts && s.findings.length === 0)).toBe(true);
    expect(r.keys.map((k) => k.missing)).toEqual([[], []]);
    expect(ms).toBeLessThan(15000);
  }, 120_000);

  it('a chain of 12,000 checkpoints: one head, and the first one kept still continues', () => {
    const { input } = build(0, 12000);
    const r = readHistory(input, { verify });
    expect(r.checkpoints.heads).toHaveLength(1);
    expect(r.continues).toEqual([{ head: input.keptHeads![0], continues: true }]);
  }, 120_000);
});
