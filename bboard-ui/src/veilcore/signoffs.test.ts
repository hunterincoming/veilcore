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
import { contradictions } from './signoffs.consistency';
import { reportedOnce } from './signoffs.reference';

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
  // The two caps (11.13.2) are refused for their own rule, so removing either cap fails its vector.
  const ruleWhy: Record<string, string> = {
    depth: 'text not in NFC, or nested too deep',
    proofs: 'more than 64 proofs',
    'no-way-back': 'no-way-back',
  };
  // The vectors file holds no lone surrogate (strict JSON readers refuse one): a refusal that needs
  // one names a marker, replaced here with the lone code unit U+D800.
  const withLone = (v: unknown, mark: string): unknown =>
    typeof v === 'string'
      ? v.replaceAll(mark, '\ud800')
      : Array.isArray(v)
        ? v.map((x) => withLone(x, mark))
        : v !== null && typeof v === 'object'
          ? Object.fromEntries(Object.entries(v).map(([k, x]) => [withLone(k, mark), withLone(x, mark)]))
          : v;
  for (const v of vectors.refusals as { name: string; object: unknown; rule?: string; loneSurrogate?: string }[]) {
    it(v.name, () => {
      const object = v.loneSurrogate === undefined ? v.object : withLone(v.object, v.loneSurrogate);
      if (v.loneSurrogate !== undefined) expect(checkSignoffObject(v.object).ok).toBe(true);
      const r = checkSignoffObject(object);
      expect(r.ok).toBe(false);
      if (v.rule !== undefined) expect(r).toEqual({ ok: false, why: ruleWhy[v.rule] });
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
  it('6 name commitments, 5 objects, 74 refusals, 142 histories', () => {
    expect([
      vectors.nameCommits.length,
      vectors.objects.length,
      vectors.refusals.length,
      vectors.histories.length,
    ]).toEqual([6, 5, 74, 142]);
  });
});

// The report never contradicts itself (thirteenth review, SPEC 11.13.5 Order): every status is what
// the report's own statuses and owners give, and every decision reads the same in the report of
// the history cut where it was read, with the votes or work that report shows.
describe('every vector history: the report never contradicts itself', () => {
  for (const v of vectors.histories) {
    it(v.name, () => {
      expect(contradictions(v.input as unknown as HistoryInput)).toEqual([]);
    });
  }
});

// Nothing vanishes (eleventh review): every object given appears in the report once, counting
// distinct ids, and each object whose id cannot be worked out on its own.
describe('every object given in a history is reported exactly once', () => {
  for (const v of vectors.histories) {
    it(v.name, () => {
      const input = v.input as unknown as HistoryInput;
      const once = reportedOnce(input, readHistory(input));
      expect(once.reported).toBe(once.given);
    });
  }
  it('objects too deep to have an id, and ones with a lone surrogate, are each listed', () => {
    let deep: unknown = 'x';
    for (let i = 0; i < 20000; i++) deep = { a: deep };
    const objects = [deep, deep, { a: 'bad \ud800 text' }, { b: '\udc00' }];
    const input = { org: '0'.repeat(32), objects, dates: {} } as unknown as HistoryInput;
    const rep = readHistory(input);
    expect(rep.setAside.map((s) => s.why)).toEqual(['form', 'form', 'form', 'form']);
    expect(reportedOnce(input, rep)).toEqual({ given: 4, reported: 4 });
  });
});

// The order objects are given in never matters (sixth review): each history, shuffled 20 ways
// with a fixed seed, gives the same report.
describe('every history read in 20 other orders gives the same report', () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const shuffle = <T>(a: readonly T[]): T[] => {
    const b = [...a];
    for (let i = b.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [b[i], b[j]] = [b[j], b[i]];
    }
    return b;
  };
  for (const v of vectors.histories) {
    it(v.name, () => {
      const input = v.input as unknown as HistoryInput;
      const base = readHistory(input);
      for (let k = 0; k < 20; k++) expect(readHistory({ ...input, objects: shuffle(input.objects) })).toEqual(base);
    });
  }
});

// How the rules scale (third review): the proofs are stood in for, so this times the reading of a
// history, not Ed25519. A real history pays one signature check per object on top.
let buildOne: (
  made: number,
  approvals: number,
  forks: number,
) => { input: HistoryInput; verify: (o: Record<string, unknown>) => string[] };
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
  const build = (
    records: number,
    checkpoints: number,
    oneRecord?: { made: number; approvals: number; forks?: number },
    suspensions = 0,
    confirmLater = false,
    pauses = 0,
    acts = 0,
    restarts = 0,
  ) => {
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
      recovery: did(9),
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
    if (oneRecord) {
      const subj = hex(7);
      for (let i = 0; i < oneRecord.made; i++) so(JANE, 20, 'made', subj, T + i);
      for (let i = 0; i < oneRecord.approvals; i++) so(KEN, 21, 'approved', subj, T + oneRecord.made + i);
      // Many sign-offs sharing counter numbers 1 and 2 of one key (forks), each 2 naming no 1.
      for (let i = 0; i < (oneRecord.forks ?? 0); i++) {
        for (const n of [1, 2])
          last[`f${n}`] = add(
            doc(
              'VeilCoreSignoff',
              'veilcore/signoff/v1',
              org,
              {
                charter,
                personId: hex(22, 32),
                subject: hex(8 + i),
                meaning: 'made',
                signedAt: iso(T + i - 5),
                timeZone: 'UTC',
                seq: n,
                ...(n === 2 ? { prev: hex(9) } : {}),
              },
              [did(5)],
            ),
            T + i,
          );
      }
    }
    // N pauses of Jane's key (her own, or A's), each reinstated by both admins, then N of her
    // sign-offs. With confirmLater, both admins then confirm B's key stolen from before them all,
    // so every reinstatement falls, in the fixed point.
    if (suspensions > 0) {
      let t = T;
      for (let i = 0; i < suspensions; i++) {
        const kc = (change: string, extra: Record<string, unknown>, signers: string[]) =>
          doc(
            'VeilCoreKeyChange',
            'veilcore/key-change/v1',
            org,
            {
              charter,
              personId: hex(20, 32),
              staffKey: JANE,
              change,
              reason: `${change} ${i}`,
              signedAt: iso(t - 5),
              timeZone: 'UTC',
              ...extra,
            },
            signers,
          );
        const sid = add(kc('suspend', {}, [confirmLater ? A : JANE]), t);
        t += 10;
        add(kc('reinstate', { lifts: sid }, [A, B]), t);
        t += 10;
      }
      if (confirmLater) {
        add(
          doc(
            'VeilCoreKeyChange',
            'veilcore/key-change/v1',
            org,
            {
              charter,
              personId: hex(11, 32),
              staffKey: B,
              change: 'suspend',
              compromisedFrom: iso(T - 60),
              reason: 'stolen',
              signedAt: iso(t - 5),
              timeZone: 'UTC',
            },
            [A, B],
          ),
          t,
        );
        t += 10;
      }
      for (let i = 0; i < suspensions; i++) so(JANE, 20, 'made', hex(2_000_000 + i), t + i);
    }
    // N suspensions of Jane's key by the recovery key alone, every other one cancelled by both
    // admins, among N of her sign-offs: every wait is checked for the admins' activity.
    for (let i = 0; i < acts; i++) {
      const t = T + 10 * i;
      const act = add(
        doc(
          'VeilCoreKeyChange',
          'veilcore/key-change/v1',
          org,
          {
            charter,
            personId: hex(20, 32),
            staffKey: JANE,
            change: 'suspend',
            reason: `act ${i}`,
            signedAt: iso(t - 5),
            timeZone: 'UTC',
          },
          [did(9)],
        ),
        t,
      );
      if (i % 2)
        add(
          doc(
            'VeilCoreKeyChange',
            'veilcore/key-change/v1',
            org,
            { charter, change: 'cancel', cancels: act, reason: `cancel ${i}`, signedAt: iso(t), timeZone: 'UTC' },
            [A, B],
          ),
          t + 5,
        );
      so(JANE, 20, 'made', hex(4_000_000 + i), t + 3);
    }
    // N restarts of the charter by the recovery key, none in force when the history ends.
    for (let i = 0; i < restarts; i++)
      add(
        doc(
          'VeilCoreCharter',
          'veilcore/charter/v1',
          org,
          {
            ...subject,
            org,
            version: 2,
            restartOf: charter,
            admins: [{ personId: hex(12, 32), key: did(10) }],
            threshold: 1,
            recovery: did(11),
            idleMinutes: 1 + (i % 480),
            gapLimitSeconds: 60 + i,
          },
          [did(9), did(10)],
        ),
        T + (i % 50),
      );
    // N pauses of Jane's key by one admin, each from a day back, among N of her sign-offs.
    for (let i = 0; i < pauses; i++) {
      add(
        doc(
          'VeilCoreKeyChange',
          'veilcore/key-change/v1',
          org,
          {
            charter,
            personId: hex(20, 32),
            staffKey: JANE,
            change: 'suspend',
            compromisedFrom: iso(T - 86400),
            reason: `pause ${i}`,
            signedAt: iso(T + 2 * i - 5),
            timeZone: 'UTC',
          },
          [B],
        ),
        T + 2 * i,
      );
      so(JANE, 20, 'made', hex(3_000_000 + i), T + 2 * i - 1);
    }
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
  buildOne = (made, approvals, forks) => ({ ...build(0, 0, { made, approvals, forks }), verify });

  it('3,000 recovery acts, half cancelled, among 3,000 sign-offs: every wait checked, in seconds', () => {
    const { input } = build(0, 0, undefined, 0, false, 0, 3000);
    const start = performance.now();
    const r = readHistory(input, { verify });
    expect(r.keyChanges.filter((k) => k.findings.includes('cancelled'))).toHaveLength(1500);
    expect(performance.now() - start).toBeLessThan(15_000);
  }, 300_000);

  it('2,000 restarts by the recovery key, none in force yet: each still waiting, in seconds', () => {
    const { input } = build(0, 0, undefined, 0, false, 0, 0, 2000);
    const start = performance.now();
    const r = readHistory(input, { verify });
    expect(r.charters.filter((c) => c.findings.includes('recovery-pending'))).toHaveLength(2000);
    expect(performance.now() - start).toBeLessThan(15_000);
  }, 300_000);

  it('30,000 pauses of one key among 30,000 of its sign-offs: windows looked up, not compared pairwise', () => {
    const { input } = build(0, 0, undefined, 0, false, 30_000);
    const start = performance.now();
    const r = readHistory(input, { verify });
    expect(r.keyChanges.every((k) => k.valid)).toBe(true);
    expect(r.signoffs.filter((s) => s.counts)).toHaveLength(1);
    expect(performance.now() - start).toBeLessThan(15_000);
  }, 300_000);

  it('3,000 suspensions of one key, each reinstated, then 3,000 sign-offs: seconds, not minutes', () => {
    const { input } = build(0, 0, undefined, 3000);
    const start = performance.now();
    const r = readHistory(input, { verify });
    expect(r.keyChanges.every((k) => k.valid)).toBe(true);
    expect(r.signoffs.every((s) => s.counts)).toBe(true);
    expect(performance.now() - start).toBeLessThan(15_000);
  }, 300_000);

  it('3,000 reinstatements all falling to one confirmed suspension, then 3,000 sign-offs: seconds, not minutes', () => {
    const { input } = build(0, 0, undefined, 3000, true);
    const start = performance.now();
    const r = readHistory(input, { verify });
    expect(r.keyChanges.filter((k) => !k.valid)).toHaveLength(3000);
    expect(r.keyChanges.filter((k) => !k.valid).every((k) => k.findings[0] === 'too-few-admins')).toBe(true);
    expect(r.signoffs.filter((s) => s.counts)).toHaveLength(0);
    expect(performance.now() - start).toBeLessThan(15_000);
  }, 300_000);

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

// Everything on ONE record (fourth review): no spreading the work across records.
describe('one busy record', () => {
  const big = (made: number, approvals: number, forks = 0) => {
    // Reuses the large-history builder above through its one-record mode.
    return buildOne(made, approvals, forks);
  };
  it('130,000 makes and one approval: no crash, and the approval is read', () => {
    const { input, verify } = big(130_000, 1);
    const r = readHistory(input, { verify });
    expect(r.signoffs).toHaveLength(130_001);
    const approval = r.signoffs[r.signoffs.length - 1];
    expect(approval.counts).toBe(true);
  }, 300_000);
  it('20,000 makes and 20,000 approvals of one record in seconds', () => {
    const { input, verify } = big(20_000, 20_000);
    const start = performance.now();
    const r = readHistory(input, { verify });
    expect(r.signoffs).toHaveLength(40_000);
    expect(performance.now() - start).toBeLessThan(15_000);
  }, 300_000);
  it('20,000 sign-offs at counter 1 and 20,000 at counter 2 of one key: forks and breaks without comparing every pair', () => {
    const { input, verify } = big(0, 0, 20_000);
    const start = performance.now();
    const r = readHistory(input, { verify });
    const key = r.keys.find((k) => k.forks.length > 0)!;
    expect(key.forks).toEqual([1, 2]);
    expect(key.breaks).toEqual([2]);
    expect(performance.now() - start).toBeLessThan(15_000);
  }, 300_000);
});

describe('odd input is refused, never a crash', () => {
  const base = vectors.histories[0].input as unknown as HistoryInput;
  const first = signoffObjectId(base.objects[0]);
  const odd: [string, unknown][] = [
    [
      'junk objects',
      {
        ...base,
        objects: [
          ...base.objects,
          null,
          5,
          'x',
          [],
          {},
          { proof: null },
          { '@context': null },
          { credentialSubject: [] },
        ],
      },
    ],
    ['a dating that is null', { ...base, dates: { ...base.dates, [first]: null } }],
    ['a dating that is [null]', { ...base, dates: { ...base.dates, [first]: [null] } }],
    [
      'a dating of the wrong types',
      { ...base, dates: { ...base.dates, [first]: { rfc3161: 5, pinned: 'yes', batch: {} } } },
    ],
    ['an empty list of datings', { ...base, dates: { ...base.dates, [first]: [] } }],
    ['dates that is null', { ...base, dates: null }],
    [
      'dates with __proto__',
      { ...base, dates: JSON.parse('{"__proto__": {"rfc3161": "2027-01-01T00:00:00Z", "pinned": true}}') as unknown },
    ],
    ['records of junk', { ...base, records: { [first]: null, x: 5 } }],
    ['records that is a number', { ...base, records: 5 }],
    ['keptHeads of junk', { ...base, keptHeads: [null, 5, 'zz'] }],
    ['keptHeads that is not a list', { ...base, keptHeads: 'x' }],
    ['org that is null', { ...base, org: null }],
    ['objects that is not a list', { ...base, objects: {} }],
  ];
  for (const [name, input] of odd)
    it(`${name}: a report, no throw`, () => {
      expect(() => readHistory(input as HistoryInput)).not.toThrow();
    });
  it('a dating not in form sets that object aside for its form', () => {
    const r = readHistory({ ...base, dates: { ...base.dates, [first]: [null] } } as unknown as HistoryInput);
    expect(r.setAside).toContainEqual({ id: first, why: 'form' });
  });

  // Every member of every object of correct form, replaced by null or a value of the wrong type:
  // the form check answers, and null is never in form.
  it('fuzz: null and wrong types in every member of every object', () => {
    const paths = (v: unknown, at: (string | number)[] = []): (string | number)[][] =>
      v !== null && typeof v === 'object'
        ? Object.entries(v).flatMap(([k, x]) => [
            [...at, Array.isArray(v) ? Number(k) : k],
            ...paths(x, [...at, Array.isArray(v) ? Number(k) : k]),
          ])
        : [];
    const setAt = (v: unknown, path: (string | number)[], x: unknown): unknown => {
      if (path.length === 0) return x;
      const copy = (Array.isArray(v) ? [...(v as unknown[])] : { ...(v as object) }) as Record<
        string | number,
        unknown
      >;
      copy[path[0]] = setAt(copy[path[0]], path.slice(1), x);
      return copy;
    };
    let tried = 0;
    for (const { object } of vectors.objects)
      for (const path of paths(object))
        for (const x of [null, 5, -1, 1.5, 'x', '', true, [], {}, [null], { a: null }]) {
          const o = setAt(object, path, x);
          let r: ReturnType<typeof checkSignoffObject> | undefined;
          expect(() => (r = checkSignoffObject(o))).not.toThrow();
          if (x === null) expect(r!.ok).toBe(false);
          tried += 1;
        }
    expect(tried).toBeGreaterThan(1000);
  });

  it('a value nested 10,000 deep is set aside for its form', () => {
    const base = vectors.objects[0].object as Record<string, unknown>;
    let deep: unknown = 'x';
    for (let i = 0; i < 10_000; i++) deep = [deep];
    const odd = { ...base, credentialSubject: { ...(base.credentialSubject as object), version: deep } };
    expect(checkSignoffObject(odd)).toEqual({ ok: false, why: 'text not in NFC, or nested too deep' });
    const r = readHistory({ org: 'a'.repeat(32), objects: [odd], dates: {} });
    expect(r.setAside).toHaveLength(1);
    expect(r.setAside[0].why).toBe('form');
  });
  it('a charter with 100,000 proofs is refused quickly', () => {
    const base = vectors.objects[0].object as { proof: unknown[] };
    const odd = { ...base, proof: Array.from({ length: 100_000 }, () => base.proof[0]) };
    const start = performance.now();
    expect(checkSignoffObject(odd)).toEqual({ ok: false, why: 'more than 64 proofs' });
    expect(performance.now() - start).toBeLessThan(1000);
  });
});
