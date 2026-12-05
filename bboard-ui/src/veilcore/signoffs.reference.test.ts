// Differential fuzz: readHistory against the slow reference read from the SPEC text
// (signoffs.reference.ts), on random histories dense in pauses, confirmed suspensions,
// reinstatements, backdating, same-second acts, staff keys, recovery acts, cancels, restarts and
// charter changes. Any difference is a bug in one of them or a gap in the SPEC. Every object given
// is also checked to appear in the report exactly once.
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import {
  genesisOrg,
  readHistory,
  RECOVERY_WAIT,
  signoffObjectId,
  type HistoryInput,
  type HistoryReport,
} from './signoffs';
import { referenceRead, reportedOnce } from './signoffs.reference';
import { didKeyOf } from './vc';

const CTX = ['https://www.w3.org/ns/credentials/v2'];
const D = 86400;
const H = 3600;
const W = RECOVERY_WAIT;
const T = Date.UTC(2027, 2, 2, 9) / 1000;
const iso = (s: number) => new Date(s * 1000).toISOString().replace('.000Z', 'Z');
const hex = (n: number, len = 64) => n.toString(16).padStart(len, '0');
const did = (n: number) => didKeyOf(hex(n));
const KEY: Record<string, string> = {};
['A', 'B', 'E', 'C', 'R', 'Rx', 'jane', 'ken', 'sam', 'lee', 'mal', 'F'].forEach((k, i) => (KEY[k] = did(100 + i)));
const PERSON: Record<string, string> = {
  A: hex(1, 32),
  B: hex(2, 32),
  C: hex(3, 32),
  F: hex(4, 32),
  jane: hex(5, 32),
  ken: hex(6, 32),
  D: hex(7, 32),
};
const proof = (d: string) => ({
  type: 'DataIntegrityProof',
  cryptosuite: 'eddsa-jcs-2022',
  verificationMethod: `${d}#${d.slice('did:key:'.length)}`,
  proofPurpose: 'assertionMethod',
  '@context': CTX,
  proofValue: `z${'1'.repeat(64)}`,
});
const verify = (o: Record<string, unknown>) =>
  (o.proof as { verificationMethod: string }[]).map((p) => p.verificationMethod.split('#')[0]);

// A small seeded generator, so every failure can be replayed.
const rng = (seed: number) => () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;

const build = (seed: number): HistoryInput => {
  const r = rng(seed);
  const pick = <T>(a: readonly T[]): T => a[Math.floor(r() * a.length)];
  const subject = {
    format: 'veilcore/charter/v1',
    version: 1,
    admins: [
      { personId: PERSON.A, key: KEY.A },
      { personId: PERSON.B, key: KEY.B },
      { personId: PERSON.B, key: KEY.E },
      { personId: PERSON.C, key: KEY.C },
    ].sort((a, b) => (a.key < b.key ? -1 : 1)),
    threshold: 2,
    soleOperator: false,
    unlock: 'standard',
    idleMinutes: 15,
    gapLimitSeconds: 3600,
    approvalLimitDays: 7,
    reviewBeforeApproval: false,
    recovery: KEY.R,
  };
  const org = genesisOrg(subject);
  const objects: Record<string, unknown>[] = [];
  const dates: Record<string, { rfc3161: string; pinned: true }> = {};
  const doc = (type: string, format: string, cs: Record<string, unknown>, signers: string[]) => ({
    '@context': CTX,
    type: ['VerifiableCredential', type],
    issuer: `urn:veilcore:org:${org}`,
    credentialSubject: { format, ...cs },
    proof: [...new Set(signers.map((s) => KEY[s]))].sort().map(proof),
  });
  const add = (o: Record<string, unknown>, t: number) => {
    objects.push(o);
    dates[signoffObjectId(o)] = { rfc3161: iso(t), pinned: true };
    return signoffObjectId(o);
  };
  const c1 = add(doc('VeilCoreCharter', 'veilcore/charter/v1', { ...subject, org }, ['A', 'B', 'C']), T - 10 * D);
  const staff: Record<string, string> = { jane: 'jane', ken: 'ken', sam: 'B', lee: 'C' };
  for (const [key, person] of Object.entries(staff))
    add(
      doc(
        'VeilCoreStaffEnrolment',
        'veilcore/staff-enrolment/v1',
        {
          charter: c1,
          personId: PERSON[person],
          staffKey: KEY[key],
          roles: ['made'],
          validFrom: iso(T - 9 * D),
          nameCommit: hex(9),
          identityCheck: 'seen',
        },
        [key, ...(person === 'C' ? ['A', 'B'] : ['A', 'C'])],
      ),
      T - 9 * D,
    );
  const times = [
    T,
    T + 1,
    T + H,
    T + D,
    T + D + 1,
    T + 3 * D,
    T + W - 1,
    T + W,
    T + W + 1,
    T + W + H,
    T + 2 * W,
    T + 2 * W + 1,
  ];
  const time = () => pick(times) + (r() < 0.2 ? Math.floor(r() * 3) : 0);
  const admins = ['A', 'B', 'E', 'C'];
  const personOf = (k: string) => (k === 'E' ? 'B' : (staff[k] ?? k));
  const targets = ['A', 'B', 'E', 'C', 'jane', 'ken', 'sam', 'lee'];
  const suspends: { id: string; key: string }[] = [];
  const acts: string[] = [];
  const kc = (cs: Record<string, unknown>, signers: string[], t: number) =>
    add(
      doc(
        'VeilCoreKeyChange',
        'veilcore/key-change/v1',
        { charter: c1, reason: 'r', signedAt: iso(t), timeZone: 'UTC', ...cs },
        signers,
      ),
      t,
    );
  const n = 12 + Math.floor(r() * 18);
  for (let i = 0; i < n; i++) {
    const t = time();
    const x = r();
    const back = r() < 0.3 ? { compromisedFrom: iso(t - pick([60, D, 3 * D])) } : {};
    if (x < 0.15) {
      const key = pick(targets);
      const signers = r() < 0.8 ? [pick(admins)] : [pick([...admins, 'sam', 'lee'])];
      suspends.push({
        id: kc(
          { personId: PERSON[personOf(key)], staffKey: KEY[key], change: 'suspend', reason: `p${i}`, ...back },
          signers,
          t,
        ),
        key,
      });
    } else if (x < 0.3) {
      const key = pick(targets);
      const a = pick(admins);
      const b = pick(admins.filter((y) => y !== a));
      suspends.push({
        id: kc(
          { personId: PERSON[personOf(key)], staffKey: KEY[key], change: 'suspend', reason: `c${i}`, ...back },
          [a, b],
          t,
        ),
        key,
      });
    } else if (x < 0.45) {
      const key = pick(targets);
      const id = kc(
        { personId: PERSON[personOf(key)], staffKey: KEY[key], change: 'suspend', reason: `r${i}`, ...back },
        r() < 0.5 ? ['R'] : ['R', pick(admins)],
        t,
      );
      suspends.push({ id, key });
      acts.push(id);
    } else if (x < 0.55 && suspends.length) {
      const s = pick(suspends);
      const a = pick(admins);
      kc(
        { personId: PERSON[personOf(s.key)], staffKey: KEY[s.key], change: 'reinstate', lifts: s.id, reason: `l${i}` },
        r() < 0.8 ? [a, pick(admins.filter((y) => y !== a))] : [a],
        t,
      );
    } else if (x < 0.6 && acts.length) {
      const a = pick(admins);
      kc({ change: 'cancel', cancels: pick(acts), reason: `x${i}` }, [a, pick(admins.filter((y) => y !== a))], t);
    } else if (x < 0.66) {
      const restart = r() < 0.4;
      const keep = pick(admins.filter((k) => k !== 'E'));
      const cs = {
        ...subject,
        org,
        version: 2,
        ...(restart ? { restartOf: c1 } : { previous: c1 }),
        admins: [
          { personId: PERSON[personOf(keep)], key: KEY[keep] },
          { personId: PERSON.F, key: KEY.F },
        ].sort((a, b) => (a.key < b.key ? -1 : 1)),
        threshold: 1,
        recovery: r() < 0.5 ? KEY.R : KEY.Rx,
        idleMinutes: 1 + i,
      };
      const signers = restart ? ['R', 'F'] : r() < 0.5 ? [keep, 'R', 'F'] : [keep, pick(admins), 'F'];
      const id = add(doc('VeilCoreCharter', 'veilcore/charter/v1', cs, signers), t);
      if (restart || signers.includes('R')) acts.push(id);
    } else if (x < 0.8) {
      add(
        doc(
          'VeilCoreCheckpoint',
          'veilcore/checkpoint/v1',
          { charter: c1, keys: [], previous: [], signedAt: iso(t), timeZone: 'UTC' },
          [pick(admins)],
        ),
        t,
      );
    } else if (x < 0.95) {
      const key = pick(['jane', 'ken', 'sam', 'lee']);
      add(
        doc(
          'VeilCoreSignoff',
          'veilcore/signoff/v1',
          {
            charter: c1,
            personId: PERSON[personOf(key)],
            subject: hex(1000 + i),
            meaning: 'made',
            signedAt: iso(t),
            timeZone: 'UTC',
            seq: 1,
          },
          [key],
        ),
        t,
      );
    } else {
      const who = pick(['jane', 'B', 'D']);
      const a = pick(admins);
      add(
        doc(
          'VeilCoreStaffEnrolment',
          'veilcore/staff-enrolment/v1',
          {
            charter: c1,
            personId: PERSON[who],
            staffKey: KEY.mal,
            roles: ['made'],
            validFrom: iso(t),
            nameCommit: hex(9),
            identityCheck: 'seen',
          },
          ['mal', a, pick(admins.filter((y) => y !== a))],
        ),
        t,
      );
    }
  }
  const input: HistoryInput = { org, objects, dates };
  return input;
};

/** The parts of readHistory's report the reference also decides. */
const comparable = (rep: HistoryReport) => {
  const KC = new Set(['pause', 'recovery', 'recovery-pending', 'retroactive']);
  const SO = new Set([
    'undated',
    'unknown-charter',
    'not-enrolled',
    'enrolment-taken-back',
    'before-enrolment',
    'after-suspension',
    'marked-suspect',
    'marked-suspect-by-pause',
    'marked-suspect-by-recovery',
  ]);
  const vw = (x: { valid: boolean; findings: readonly string[] }) => ({
    valid: x.valid,
    ...(x.valid ? {} : { why: x.findings[0] }),
  });
  return {
    charters: Object.fromEntries(
      rep.charters.map((c) => [
        c.id,
        { ...vw(c), ...(c.findings.includes('recovery-pending') ? { pending: true } : {}) },
      ]),
    ),
    enrolments: Object.fromEntries(rep.enrolments.map((e) => [e.id, vw(e)])),
    keyChanges: Object.fromEntries(
      rep.keyChanges.map((k) => [k.id, { ...vw(k), flags: k.valid ? k.findings.filter((f) => KC.has(f)) : [] }]),
    ),
    checkpoints: Object.fromEntries(rep.checkpoints.list.map((c) => [c.id, vw(c)])),
    signoffs: Object.fromEntries(rep.signoffs.map((s) => [s.id, s.findings.filter((f) => SO.has(f))])),
  };
};
const referenceComparable = (input: HistoryInput) => {
  const ref = referenceRead({ ...input, verify });
  const flags = (f: string[]) => f.filter((x) => x !== 'admin-key-suspended');
  return {
    ...ref,
    keyChanges: Object.fromEntries(
      Object.entries(ref.keyChanges).map(([id, k]) => [id, { ...k, flags: flags(k.flags) }]),
    ),
  };
};

const TRIALS = Number(process.env.FUZZ_TRIALS ?? 3000);
describe(`readHistory against the slow reference, on ${TRIALS} random histories`, () => {
  it('agrees on every charter, enrolment, key change, checkpoint and sign-off finding the reference decides', () => {
    let tried = 0;
    // What the histories exercised, so a generator that only makes refusals cannot pass quietly.
    const seen: Record<string, number> = {};
    const count = (k: string) => (seen[k] = (seen[k] ?? 0) + 1);
    for (let seed = 1; seed <= TRIALS; seed++) {
      const input = build(seed);
      const rep = readHistory(input, { verify });
      const got = comparable(rep);
      const want = referenceComparable(input);
      if (JSON.stringify(got) !== JSON.stringify(want)) expect({ seed, got }).toEqual({ seed, got: want });
      const once = reportedOnce(input, rep);
      expect(once.reported, `seed ${seed}`).toBe(once.given);
      for (const k of rep.keyChanges)
        count(k.valid ? `key change valid ${k.findings.join(',') || 'plain'}` : `key change ${k.findings[0]}`);
      for (const c of rep.charters.slice(1))
        count(c.valid ? 'charter change valid' : `charter change ${c.findings[0]}`);
      for (const e of rep.enrolments) count(e.valid ? 'enrolment valid' : `enrolment ${e.findings[0]}`);
      for (const c of rep.checkpoints.list) count(c.valid ? 'checkpoint valid' : `checkpoint ${c.findings[0]}`);
      for (const o of rep.signoffs) count(o.counts ? 'sign-off counts' : `sign-off ${o.findings[0]}`);
      tried++;
    }
    console.log(
      JSON.stringify(
        Object.entries(seen).sort((x, y) => y[1] - x[1]),
        null,
        0,
      ).replaceAll('],[', '],\n['),
    );
    expect(tried).toBe(TRIALS);
    const atLeast = (re: RegExp) =>
      Object.entries(seen)
        .filter(([k]) => re.test(k))
        .reduce((n, [, v]) => n + v, 0);
    for (const re of [
      /valid.*pause/,
      /valid.*recovery(?!-pending)/,
      /valid.*recovery-pending/,
      /valid.*retroactive/,
      /valid plain/,
      /^key change cancelled/,
      /^key change admins-active/,
      /^charter change valid/,
      /^sign-off counts/,
      /^sign-off (?!counts)/,
      /^checkpoint valid/,
    ])
      expect(atLeast(re), String(re)).toBeGreaterThan(TRIALS / 50);
  }, 600_000);
});
