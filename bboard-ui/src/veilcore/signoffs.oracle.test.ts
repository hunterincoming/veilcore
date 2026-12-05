// A second differential test, with an oracle of a different shape from signoffs.reference.ts. An
// independent reviewer wrote it from the text of SPEC 11.13.5 (points 1 to 6, and Order) alone,
// for a narrow world. One charter (A; B with two keys, B and E; C; in the chain world also D;
// threshold 2; recovery key R). A staff key `mal`, enrolled to C (E1, signed by A and B), then to
// another person (E2, signed by B and C), and listed as C's admin key in a second charter under
// which everything else is made: a backdated confirmed suspension of A, B or C can take back E1
// or E2, and so change whose staff key `mal` is. Suspensions (pauses, confirmations, backdated
// ones, recovery acts), reinstatements, cancels and checkpoints. It reads events, not objects,
// and never looks at signoffs.ts.
//
// Ported from the reviewer's oracle13 (thirteenth review). Its world, its builder and its rules
// for voiding a recovery act are unchanged. One part follows the rule round 13 chose (11.13.5
// Order): statuses (pauses and refused suspensions, reinstatements, whose staff key `mal` is) are
// judged afresh, in time order, with every decision known, after each decision; the reviewer's
// version judged them once when first read, let reinstatements only fall, and read pauses again
// at the end.
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { genesisOrg, readHistory, signoffObjectId, type HistoryInput, type HistoryReport } from './signoffs';
import { contradictions } from './signoffs.consistency';
import { didKeyOf } from './vc';

const CTX = ['https://www.w3.org/ns/credentials/v2'];
const D = 86400;
const W = 7 * D;
const T0 = Date.UTC(2027, 2, 2, 9) / 1000;
const X = T0 + 3600;
const E1T = T0 - 9 * D;
const E2T = T0 - 8 * D;
const iso = (s: number) => new Date(s * 1000).toISOString().replace('.000Z', 'Z');
const hex = (n: number, len = 64) => n.toString(16).padStart(len, '0');
const KEY: Record<string, string> = {};
['A', 'B', 'E', 'C', 'D', 'R', 'mal'].forEach((k, i) => (KEY[k] = didKeyOf(hex(300 + i))));
const PID: Record<string, string> = { A: hex(1, 32), B: hex(2, 32), C: hex(3, 32), D: hex(4, 32), other: hex(5, 32) };
const proof = (d: string) => ({
  type: 'DataIntegrityProof',
  cryptosuite: 'eddsa-jcs-2022',
  verificationMethod: `${d}#${d.slice('did:key:'.length)}`,
  proofPurpose: 'assertionMethod',
  '@context': CTX,
  proofValue: `z${'2'.repeat(86)}`,
});
const verify = (o: Record<string, unknown>) =>
  (o.proof as { verificationMethod: string }[]).map((p) => p.verificationMethod.split('#')[0]);
const rng = (seed: number) => () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;

type Ev = {
  kind: 'sus' | 'rein' | 'can' | 'cp';
  id: string;
  t: number;
  signers: string[];
  key?: string;
  from?: number;
  lifts?: string;
  cancels?: string;
};
type St = { valid: boolean; why?: string; kind?: string; pending?: boolean };

const world = (chain: boolean) => {
  const PERSON: Record<string, string> = chain
    ? { A: 'A', B: 'B', E: 'B', C: 'C', D: 'D', mal: 'C' }
    : { A: 'A', B: 'B', E: 'B', C: 'C', mal: 'C' };
  const ADM = Object.keys(PERSON);
  const PEOPLE = [...new Set(Object.values(PERSON))];
  const base = ADM.filter((k) => k !== 'mal');

  const build = (seed: number): { input: HistoryInput; evs: Ev[]; e1: string; e2: string } => {
    const r = rng(seed);
    const pick = <T>(a: readonly T[]): T => a[Math.floor(r() * a.length)];
    const settings = {
      soleOperator: false,
      unlock: 'standard',
      idleMinutes: 15,
      gapLimitSeconds: 3600,
      approvalLimitDays: 7,
      reviewBeforeApproval: false,
      recovery: KEY.R,
    };
    const admins = (keys: string[]) =>
      keys.map((k) => ({ personId: PID[PERSON[k]], key: KEY[k] })).sort((a, b) => (a.key < b.key ? -1 : 1));
    const subject1 = { format: 'veilcore/charter/v1', version: 1, admins: admins(base), threshold: 2, ...settings };
    const org = genesisOrg(subject1);
    const fake = (type: string, format: string, cs: Record<string, unknown>, signers: string[]) => ({
      '@context': CTX,
      type: ['VerifiableCredential', type],
      issuer: `urn:veilcore:org:${org}`,
      credentialSubject: { format, ...cs },
      proof: [...new Set(signers.map((s) => KEY[s]))].sort().map(proof),
    });
    const c1 = fake(
      'VeilCoreCharter',
      'veilcore/charter/v1',
      { ...subject1, org },
      chain ? ['A', 'B', 'C', 'D'] : ['A', 'B', 'C'],
    );
    const c1id = signoffObjectId(c1);
    const enrol = (person: string, t: number, signers: string[]) =>
      fake(
        'VeilCoreStaffEnrolment',
        'veilcore/staff-enrolment/v1',
        {
          charter: c1id,
          personId: PID[person],
          staffKey: KEY.mal,
          roles: ['made'],
          validFrom: iso(t),
          nameCommit: hex(9),
          identityCheck: 'seen',
        },
        ['mal', ...signers],
      );
    const e1 = enrol('C', E1T, ['A', 'B']);
    const e2 = enrol('other', E2T, ['B', 'C']);
    const c = fake(
      'VeilCoreCharter',
      'veilcore/charter/v1',
      { ...subject1, version: 2, previous: c1id, admins: admins(ADM), org },
      ['A', 'B', 'C'],
    );
    const cid = signoffObjectId(c);
    const objs: { o: Record<string, unknown>; t: number; ev?: Ev }[] = [
      { o: c1, t: T0 - 10 * D },
      { o: e1, t: E1T },
      { o: e2, t: E2T },
      { o: c, t: T0 - 7 * D },
    ];
    const offs = chain
      ? [0, D, 2 * D, 3 * D, 4 * D, 5 * D, 6 * D, 7 * D, 8 * D, W, W + 1]
      : [0, 1, D, D + 1, 2 * D, 3 * D, W - 1, W, W + 1, W + D, 2 * W, 2 * W + 1, 2 * W + D];
    const sus: { id: string; key: string; rec: boolean }[] = [];
    const uniq = (a: string[]) => [...new Set(a)];
    const n = 10 + Math.floor(r() * 20);
    for (let i = 0; i < n; i++) {
      const t = X + pick(offs) + (r() < 0.15 ? 2 : 0);
      const x = r();
      const kc = (cs: Record<string, unknown>, signers: string[]) =>
        fake(
          'VeilCoreKeyChange',
          'veilcore/key-change/v1',
          { charter: cid, reason: `r${i}`, signedAt: iso(t), timeZone: 'UTC', ...cs },
          signers,
        );
      if (x < (chain ? 0.4 : 0.3)) {
        const key = pick(ADM);
        const backTo = r() < 0.4 ? t - pick([60, D, 3 * D, 12 * D, 30 * D]) : undefined;
        const k = r();
        const signers = k < 0.45 ? [pick(ADM), pick(ADM)] : k < 0.7 ? ['R'] : k < 0.85 ? ['R', pick(ADM)] : [pick(ADM)];
        const o = kc(
          {
            personId: PID[PERSON[key]],
            staffKey: KEY[key],
            change: 'suspend',
            ...(backTo !== undefined ? { compromisedFrom: iso(backTo) } : {}),
          },
          signers,
        );
        const id = signoffObjectId(o);
        sus.push({ id, key, rec: signers.includes('R') });
        objs.push({ o, t, ev: { kind: 'sus', id, key, signers: uniq(signers), t, from: Math.min(t, backTo ?? t) } });
      } else if (x < (chain ? 0.8 : 0.55) && sus.length) {
        const s = pick(sus);
        const signers = r() < 0.85 ? [pick(ADM), pick(ADM)] : [pick(ADM), pick(ADM), pick(ADM)];
        const o = kc({ personId: PID[PERSON[s.key]], staffKey: KEY[s.key], change: 'reinstate', lifts: s.id }, signers);
        objs.push({
          o,
          t,
          ev: { kind: 'rein', id: signoffObjectId(o), key: s.key, lifts: s.id, signers: uniq(signers), t },
        });
      } else if (x < 0.62 && sus.some((s) => s.rec)) {
        const s = pick(sus.filter((y) => y.rec));
        const signers = [pick(ADM), pick(ADM)];
        const o = kc({ change: 'cancel', cancels: s.id, reason: `x${i}` }, signers);
        objs.push({ o, t, ev: { kind: 'can', id: signoffObjectId(o), cancels: s.id, signers: uniq(signers), t } });
      } else {
        const key = pick(ADM);
        const o = fake(
          'VeilCoreCheckpoint',
          'veilcore/checkpoint/v1',
          { charter: cid, keys: [], previous: [], signedAt: iso(t), timeZone: 'UTC' },
          [key],
        );
        objs.push({ o, t, ev: { kind: 'cp', id: signoffObjectId(o), key, signers: [key], t } });
      }
    }
    // A final checkpoint past every wait.
    const tEnd = X + 5 * W;
    const oEnd = fake(
      'VeilCoreCheckpoint',
      'veilcore/checkpoint/v1',
      { charter: cid, keys: [], previous: [], signedAt: iso(tEnd), timeZone: 'UTC' },
      ['A'],
    );
    objs.push({ o: oEnd, t: tEnd, ev: { kind: 'cp', id: signoffObjectId(oEnd), key: 'A', signers: ['A'], t: tEnd } });
    const seen = new Set<string>();
    const list = objs.filter(({ o }) => {
      const id = signoffObjectId(o);
      return seen.has(id) ? false : (seen.add(id), true);
    });
    const dates = Object.fromEntries(
      list.map(({ o, t }) => [signoffObjectId(o), { rfc3161: iso(t), pinned: true as const }]),
    );
    const input: HistoryInput = { org, objects: list.map((x) => x.o), dates };
    return {
      input,
      evs: list.flatMap((x) => (x.ev ? [x.ev] : [])),
      e1: signoffObjectId(e1),
      e2: signoffObjectId(e2),
    };
  };

  // ---- the oracle, from the SPEC text ----
  const oracle = (evs: Ev[]) => {
    const horizon = Math.max(...evs.map((e) => e.t));
    const st = new Map<string, St>();
    const confirmed: { id: string; key: string; dated: number; from: number }[] = [];
    let pauses: { id: string; key: string; dated: number }[] = [];
    let reins: Ev[] = []; // standing reinstatements
    const cancels = new Set<string>();
    const read: Ev[] = []; // statuses read so far
    let falls = 0;
    const lifted = (sid: string, sd: number, t: number) => reins.some((r) => r.lifts === sid && r.t > sd && r.t < t);
    const confAt = (k: string, t: number) =>
      confirmed.some((s) => s.key === k && s.from <= t && !lifted(s.id, s.dated, t));
    const pausedAt = (k: string, t: number, earlier: boolean) =>
      pauses.some((p) => p.key === k && (earlier ? p.dated < t : p.dated <= t) && !lifted(p.id, p.dated, t));
    // Whose staff key mal is, as the history stands: E1 holds unless A's or B's signature on it is
    // taken back; then E2 holds unless B's or C's is.
    const e1ok = () => !confAt('A', E1T) && !confAt('B', E1T);
    const e2ok = () => !e1ok() && !confAt('B', E2T) && !confAt('C', E2T);
    const malOther = (t: number) => e2ok() && t > E2T;
    const voters = (signers: string[], t: number) =>
      signers.filter((s) => PERSON[s] && !confAt(s, t) && !(s === 'mal' && malOther(t)));
    const votes = (signers: string[], t: number) => new Set(voters(signers, t).map((s) => PERSON[s])).size;
    // Statuses, from scratch, in time order: suspensions before reinstatements in a second, then by id.
    const rejudge = () => {
      const before = new Set(reins.map((r) => r.id));
      pauses = [];
      reins = [];
      const order = [...read].sort(
        (a, b) =>
          a.t - b.t ||
          (a.kind === 'sus' ? 0 : 1) - (b.kind === 'sus' ? 0 : 1) ||
          (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
      );
      for (const e of order) {
        if (e.kind === 'sus') {
          const standing = e.signers.filter((s) => !confAt(s, e.t) && !pausedAt(s, e.t, true));
          if (standing.length) {
            st.set(e.id, { valid: true, kind: 'pause' });
            pauses.push({ id: e.id, key: e.key!, dated: e.t });
          } else st.set(e.id, { valid: false, why: 'signer-suspended' });
          continue;
        }
        if (e.signers.some((s) => !PERSON[s])) {
          st.set(e.id, { valid: false, why: 'unknown-signer' });
          continue;
        }
        if (votes(e.signers, e.t) < 2) {
          st.set(e.id, { valid: false, why: 'too-few-admins' });
          if (before.has(e.id)) falls++;
          continue;
        }
        const s = evs.find((y) => y.id === e.lifts);
        if (!s || s.key !== e.key || s.t >= e.t) {
          st.set(e.id, { valid: false, why: 'unknown-suspension' });
          continue;
        }
        st.set(e.id, { valid: true });
        reins.push(e);
      }
    };
    const valid = (id: string) => st.get(id)?.valid === true;
    const isRecovery = (id: string) => st.get(id)?.kind === 'recovery';
    const voidOf = (act: Ev, end: number) => {
      if (cancels.has(act.id) || reins.some((r) => r.lifts === act.id && r.t > act.t && r.t < end)) return 'cancelled';
      const exempt = new Set(voters(act.signers, act.t).map((s) => PERSON[s]));
      const eligible = new Set(PEOPLE.filter((p) => !exempt.has(p) && p !== PERSON[act.key!]));
      for (const x of evs) {
        if (x === act || x.t <= act.t || x.t > end) continue;
        if (x.kind !== 'cp' && (!valid(x.id) || isRecovery(x.id))) continue;
        for (const k of x.signers) {
          if (!PERSON[k] || !eligible.has(PERSON[k])) continue;
          if (confAt(k, x.t)) continue;
          if (k === 'mal' && malOther(x.t)) continue;
          if (x.kind === 'cp' && pausedAt(k, x.t, false)) continue;
          if (x.kind === 'sus' && st.get(x.id)!.kind === 'pause' && pausedAt(k, x.t, true)) continue;
          return 'admins-active';
        }
      }
      return null;
    };
    const secs = [...new Set(evs.flatMap((e) => (e.kind === 'sus' ? [e.t, e.t + W] : [e.t])))].sort((a, b) => a - b);
    for (const T of secs) {
      const sus = evs.filter((e) => e.kind === 'sus' && e.t === T);
      const decided = sus.map((e): [Ev, string] => {
        if (votes(e.signers, T) >= 2) return [e, 'confirmed'];
        if (e.signers.includes('R')) return [e, 'recovery'];
        return [e, 'status'];
      });
      for (const [e, as] of decided) {
        if (as === 'status') {
          read.push(e);
          continue;
        }
        st.set(e.id, { valid: true, kind: as });
        if (as === 'confirmed') confirmed.push({ id: e.id, key: e.key!, dated: T, from: e.from! });
      }
      rejudge();
      for (const e of evs
        .filter((y) => y.t === T && (y.kind === 'rein' || y.kind === 'can'))
        .sort((a, b) => (a.id < b.id ? -1 : 1))) {
        if (e.kind === 'rein') {
          read.push(e);
          rejudge();
          continue;
        }
        if (e.signers.some((s) => !PERSON[s])) {
          st.set(e.id, { valid: false, why: 'unknown-signer' });
          continue;
        }
        if (votes(e.signers, T) < 2) {
          st.set(e.id, { valid: false, why: 'too-few-admins' });
          continue;
        }
        const a = evs.find((y) => y.id === e.cancels);
        if (!a || !isRecovery(a.id) || a.t >= T) {
          st.set(e.id, { valid: false, why: 'unknown-recovery-act' });
          continue;
        }
        if (T - a.t >= W) {
          st.set(e.id, { valid: false, why: 'too-late' });
          continue;
        }
        st.set(e.id, { valid: true });
        cancels.add(a.id);
      }
      const ending = evs.filter(
        (e) => e.kind === 'sus' && e.t + W === T && st.get(e.id)!.kind === 'recovery' && st.get(e.id)!.valid,
      );
      const dec = ending.map((a): [Ev, string | null] => [a, voidOf(a, T)]);
      for (const [a, why] of dec) {
        if (why) st.set(a.id, { valid: false, why, kind: 'recovery' });
        else if (T > horizon) st.set(a.id, { valid: true, kind: 'recovery', pending: true });
        else confirmed.push({ id: a.id, key: a.key!, dated: a.t, from: a.t });
      }
      if (dec.length) rejudge();
    }
    rejudge();
    const out: Record<string, string> = {};
    for (const e of evs) {
      if (e.kind === 'cp')
        out[e.id] =
          e.key === 'mal' && malOther(e.t)
            ? 'invalid not-allowed'
            : !PERSON[e.key!] || confAt(e.key!, e.t) || pausedAt(e.key!, e.t, false)
              ? 'invalid signer-suspended'
              : 'valid';
      else {
        const s = st.get(e.id)!;
        out[e.id] = s.valid ? `valid${s.pending ? ' pending' : ''}` : `invalid ${s.why}`;
      }
    }
    out.E1 = e1ok() ? 'valid' : 'invalid';
    out.E2 = e2ok() ? 'valid' : 'invalid';
    return { out, falls };
  };
  return { build, oracle };
};

const fromReport = (rep: HistoryReport, e1: string, e2: string) => {
  const out: Record<string, string> = {};
  for (const k of rep.keyChanges)
    out[k.id] = k.valid
      ? `valid${k.findings.includes('recovery-pending') ? ' pending' : ''}`
      : `invalid ${k.findings[0]}`;
  for (const c of rep.checkpoints.list) out[c.id] = c.valid ? 'valid' : `invalid ${c.findings[0]}`;
  const enrolled = new Map(rep.enrolments.map((e) => [e.id, e.valid ? 'valid' : 'invalid']));
  out.E1 = enrolled.get(e1)!;
  out.E2 = enrolled.get(e2)!;
  return out;
};

export const oracleWorld = world;
export const oracleReport = fromReport;

const TRIALS = Number(process.env.ORACLE_TRIALS ?? 500);
describe(`readHistory against an independent oracle of SPEC 11.13.5, on ${TRIALS} histories in each of two worlds`, () => {
  for (const chain of [false, true])
    it(
      chain
        ? 'the chain world (four admin people, dense in reinstatements)'
        : 'the wait world (dense in recovery waits)',
      () => {
        const { build, oracle } = world(chain);
        let falls = 0;
        let malMoved = 0;
        for (let seed = 1; seed <= TRIALS; seed++) {
          const { input, evs, e1, e2 } = build(seed);
          const got = fromReport(readHistory(input, { verify }), e1, e2);
          const o = oracle(evs);
          falls += o.falls;
          if (o.out.E1 === 'invalid') malMoved++;
          const bad = Object.keys(o.out).filter((id) => o.out[id] !== got[id]);
          if (bad.length)
            expect({ seed, got: bad.map((id) => got[id]) }).toEqual({ seed, got: bad.map((id) => o.out[id]) });
          // The report never contradicts itself (thirteenth review).
          expect({ seed, contradictions: contradictions(input, verify) }).toEqual({ seed, contradictions: [] });
        }
        // The histories reach what this oracle was written for: reinstatements that fall, and
        // histories where a backdated confirmation changes whose staff key mal is.
        expect(falls).toBeGreaterThan(chain ? TRIALS / 20 : TRIALS / 40);
        expect(malMoved).toBeGreaterThan(TRIALS / 20);
      },
      600_000,
    );
});
