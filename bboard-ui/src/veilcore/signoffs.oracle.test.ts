// A second differential test, with an oracle of a different shape from signoffs.reference.ts. It
// was written by an independent reviewer from the text of SPEC 11.13.5 (points 1 to 6, and Order)
// alone, for a narrow world: one charter (A; B with two keys, B and E; C; and in the chain world
// also D; threshold 2; recovery key R), suspensions (pauses, confirmations, backdated ones,
// recovery acts), reinstatements, cancels and checkpoints. No charter changes, enrolments or
// sign-offs. It reads events, not objects, and never looks at signoffs.ts. Ported here unchanged
// in its rules; only the object builder is this file's own.
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { genesisOrg, readHistory, signoffObjectId, type HistoryInput, type HistoryReport } from './signoffs';
import { didKeyOf } from './vc';

const CTX = ['https://www.w3.org/ns/credentials/v2'];
const D = 86400;
const W = 7 * D;
const T0 = Date.UTC(2027, 2, 2, 9) / 1000;
const X = T0 + 3600;
const iso = (s: number) => new Date(s * 1000).toISOString().replace('.000Z', 'Z');
const hex = (n: number, len = 64) => n.toString(16).padStart(len, '0');
const KEY: Record<string, string> = {};
['A', 'B', 'E', 'C', 'D', 'R'].forEach((k, i) => (KEY[k] = didKeyOf(hex(300 + i))));
const PID: Record<string, string> = { A: hex(1, 32), B: hex(2, 32), C: hex(3, 32), D: hex(4, 32) };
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

const world = (chain: boolean) => {
  const PERSON: Record<string, string> = chain
    ? { A: 'A', B: 'B', E: 'B', C: 'C', D: 'D' }
    : { A: 'A', B: 'B', E: 'B', C: 'C' };
  const ADM = Object.keys(PERSON);
  const PEOPLE = [...new Set(Object.values(PERSON))];

  const build = (seed: number): { input: HistoryInput; evs: Ev[] } => {
    const r = rng(seed);
    const pick = <T>(a: readonly T[]): T => a[Math.floor(r() * a.length)];
    const subject = {
      format: 'veilcore/charter/v1',
      version: 1,
      admins: ADM.map((k) => ({ personId: PID[PERSON[k]], key: KEY[k] })).sort((a, b) => (a.key < b.key ? -1 : 1)),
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
    const fake = (type: string, format: string, cs: Record<string, unknown>, signers: string[]) => ({
      '@context': CTX,
      type: ['VerifiableCredential', type],
      issuer: `urn:veilcore:org:${org}`,
      credentialSubject: { format, ...cs },
      proof: [...new Set(signers.map((s) => KEY[s]))].sort().map(proof),
    });
    const c = fake(
      'VeilCoreCharter',
      'veilcore/charter/v1',
      { ...subject, org },
      chain ? ['A', 'B', 'C', 'D'] : ['A', 'B', 'C'],
    );
    const cid = signoffObjectId(c);
    const objs: { o: Record<string, unknown>; t: number; ev?: Ev }[] = [{ o: c, t: T0 - 10 * D }];
    const offs = chain
      ? [0, D, 2 * D, 3 * D, 4 * D, 5 * D, 6 * D, 7 * D, 8 * D, W, W + 1]
      : [0, 1, D, D + 1, 2 * D, 3 * D, W - 1, W, W + 1, W + D, 2 * W, 2 * W + 1, 2 * W + D];
    const sus: { id: string; key: string; rec: boolean }[] = [];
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
      const uniq = (a: string[]) => [...new Set(a)];
      if (x < (chain ? 0.4 : 0.3)) {
        const key = pick(ADM);
        const backTo = r() < 0.4 ? t - pick([60, D, 3 * D, 12 * D]) : undefined;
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
    return { input, evs: list.flatMap((x) => (x.ev ? [x.ev] : [])) };
  };

  // ---- the oracle, from the SPEC text ----
  const oracle = (evs: Ev[]) => {
    const horizon = Math.max(...evs.map((e) => e.t));
    const st = new Map<string, { valid: boolean; why?: string; kind?: string; pending?: boolean }>();
    const confirmed: { id: string; key: string; dated: number; from: number }[] = [];
    let pauses: { id: string; key: string; dated: number }[] = [];
    const reins: { e: Ev; fallen: boolean }[] = [];
    const cancels = new Set<string>();
    let falls = 0;
    const lifted = (sid: string, sd: number, t: number) =>
      reins.some((r) => !r.fallen && r.e.lifts === sid && r.e.t > sd && r.e.t < t);
    const confAt = (k: string, t: number) =>
      confirmed.some((s) => s.key === k && s.from <= t && !lifted(s.id, s.dated, t));
    const pausedAt = (k: string, t: number, earlier: boolean) =>
      pauses.some((p) => p.key === k && (earlier ? p.dated < t : p.dated <= t) && !lifted(p.id, p.dated, t));
    const voters = (signers: string[], t: number) => signers.filter((s) => PERSON[s] && !confAt(s, t));
    const votes = (signers: string[], t: number) => new Set(voters(signers, t).map((s) => PERSON[s])).size;
    const settle = () => {
      for (let ch = true; ch; ) {
        ch = false;
        for (const r of reins)
          if (!r.fallen && votes(r.e.signers, r.e.t) < 2) {
            r.fallen = true;
            ch = true;
            falls++;
            st.set(r.e.id, { valid: false, why: 'too-few-admins' });
          }
      }
    };
    const valid = (id: string) => st.get(id)?.valid === true;
    const isRecovery = (id: string) => st.get(id)?.kind === 'recovery';
    const voidOf = (act: Ev, end: number) => {
      if (cancels.has(act.id) || reins.some((r) => !r.fallen && r.e.lifts === act.id && r.e.t > act.t && r.e.t < end))
        return 'cancelled';
      const exempt = new Set(voters(act.signers, act.t).map((s) => PERSON[s]));
      const eligible = new Set(PEOPLE.filter((p) => !exempt.has(p) && p !== PERSON[act.key!]));
      for (const x of evs) {
        if (x === act || x.t <= act.t || x.t > end) continue;
        if (x.kind !== 'cp' && (!valid(x.id) || isRecovery(x.id))) continue;
        for (const k of x.signers) {
          if (!PERSON[k] || !eligible.has(PERSON[k])) continue;
          if (confAt(k, x.t)) continue;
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
        const standing = e.signers.filter((s) => !confAt(s, T) && !pausedAt(s, T, true));
        return [e, standing.length ? 'pause' : 'signer-suspended'];
      });
      for (const [e, as] of decided) {
        if (as === 'signer-suspended') st.set(e.id, { valid: false, why: as });
        else st.set(e.id, { valid: true, kind: as });
        if (as === 'confirmed') confirmed.push({ id: e.id, key: e.key!, dated: T, from: e.from! });
        if (as === 'pause') pauses.push({ id: e.id, key: e.key!, dated: T });
      }
      settle();
      for (const e of evs.filter((y) => y.t === T && (y.kind === 'rein' || y.kind === 'can'))) {
        if (e.signers.some((s) => !PERSON[s])) {
          st.set(e.id, { valid: false, why: 'unknown-signer' });
          continue;
        }
        if (votes(e.signers, T) < 2) {
          st.set(e.id, { valid: false, why: 'too-few-admins' });
          continue;
        }
        if (e.kind === 'rein') {
          const s = evs.find((y) => y.id === e.lifts);
          if (!s || s.key !== e.key || s.t >= T) {
            st.set(e.id, { valid: false, why: 'unknown-suspension' });
            continue;
          }
          st.set(e.id, { valid: true });
          reins.push({ e, fallen: false });
        } else {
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
      if (dec.length) settle();
    }
    settle();
    // The last reading: pauses again in time order, with every confirmed suspension known.
    const old = pauses;
    pauses = [];
    const again = evs
      .filter((e) => e.kind === 'sus' && (old.some((p) => p.id === e.id) || st.get(e.id)!.why === 'signer-suspended'))
      .sort((a, b) => a.t - b.t);
    for (const e of again) {
      const standing = e.signers.filter((s) => !confAt(s, e.t) && !pausedAt(s, e.t, true));
      if (standing.length) {
        st.set(e.id, { valid: true, kind: 'pause' });
        pauses.push({ id: e.id, key: e.key!, dated: e.t });
      } else st.set(e.id, { valid: false, why: 'signer-suspended' });
    }
    const out: Record<string, string> = {};
    for (const e of evs) {
      if (e.kind === 'cp')
        out[e.id] =
          !PERSON[e.key!] || confAt(e.key!, e.t) || pausedAt(e.key!, e.t, false) ? 'invalid signer-suspended' : 'valid';
      else {
        const s = st.get(e.id)!;
        out[e.id] = s.valid ? `valid${s.pending ? ' pending' : ''}` : `invalid ${s.why}`;
      }
    }
    return { out, falls };
  };
  return { build, oracle };
};

const fromReport = (rep: HistoryReport) => {
  const out: Record<string, string> = {};
  for (const k of rep.keyChanges)
    out[k.id] = k.valid
      ? `valid${k.findings.includes('recovery-pending') ? ' pending' : ''}`
      : `invalid ${k.findings[0]}`;
  for (const c of rep.checkpoints.list) out[c.id] = c.valid ? 'valid' : `invalid ${c.findings[0]}`;
  return out;
};

const TRIALS = Number(process.env.ORACLE_TRIALS ?? 1500);
describe(`readHistory against an independent oracle of SPEC 11.13.5, on ${TRIALS} histories in each of two worlds`, () => {
  for (const chain of [false, true])
    it(
      chain
        ? 'the chain world (four admin people, dense in reinstatements)'
        : 'the wait world (dense in recovery waits)',
      () => {
        const { build, oracle } = world(chain);
        let falls = 0;
        for (let seed = 1; seed <= TRIALS; seed++) {
          const { input, evs } = build(seed);
          const got = fromReport(readHistory(input, { verify }));
          const o = oracle(evs);
          falls += o.falls;
          const bad = Object.keys(o.out).filter((id) => o.out[id] !== got[id]);
          if (bad.length)
            expect({ seed, got: bad.map((id) => got[id]) }).toEqual({ seed, got: bad.map((id) => o.out[id]) });
        }
        // The histories reach the rule this oracle was written for: reinstatements that fall (often in
        // the chain world, now and then in the wait world).
        expect(falls).toBeGreaterThan(chain ? TRIALS / 20 : TRIALS / 40);
      },
      600_000,
    );
});
