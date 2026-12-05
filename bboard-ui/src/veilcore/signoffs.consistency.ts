// Does a report contradict itself? For tests only (thirteenth review). The rule at the top of
// SPEC 11.13.5 Order says each decision is made once, when read, on the history as it stands then,
// which is what the report of the history up to that point shows; everything else is judged with
// every decision, as the final report shows it. So, from reports alone:
//
// - every status in the report (a reinstatement, an enrolment, a pause, a checkpoint, a sign-off's
//   enrolment) is re-derived from the report's own statuses and owners, and must match;
// - every decision (a suspension confirmed or not, a cancel, a charter change, a recovery act's
//   outcome) must read the same in the report of the history cut where it was read, and its votes,
//   or the work that voids a recovery act, are re-derived from that report and must match.
//
// It never looks inside readHistory: only at reports, the objects and their dates.
// SPDX-License-Identifier: Apache-2.0

import {
  checkSignoffObject,
  datedTime,
  proofSigners,
  readHistory,
  RECOVERY_WAIT,
  signoffObjectId,
  timeSeconds,
} from './signoffs';
import type { HistoryInput, HistoryReport, Validity } from './signoffs';

type Obj = Record<string, unknown>;
type Thing = { id: string; kind: string; cs: Obj; signers: string[]; dated?: number };
const W = RECOVERY_WAIT;
const s_ = (v: unknown) => v as string;
/** Within a second: suspensions, then reinstatements and cancels, charters, enrolments, wait-ends. */
const RANK = { suspend: 0, change: 1, charter: 2, enrolment: 3, waitEnd: 4 } as const;

/**
 * What a report says, as the questions the rules ask. With `upto`, only what is dated up to it: a
 * report of a reading stopped there has not read anything later.
 */
const stateOf = (things: Map<string, Thing>, rep: HistoryReport, upto = Infinity) => {
  const read = (x: { id: string }) => {
    const d = things.get(x.id)?.dated;
    return d === undefined || d <= upto;
  };
  const kc = new Map(rep.keyChanges.filter(read).map((k) => [k.id, k]));
  const en = new Map(rep.enrolments.filter(read).map((e) => [e.id, e]));
  const ch = new Map(rep.charters.map((c) => [c.id, c]));
  const startOf = (k: Thing) =>
    Math.min(k.dated!, ...[k.cs.validUntil, k.cs.compromisedFrom].map((v) => timeSeconds(v) ?? Infinity));
  // Stops a key from `from`, known at (`known`, `rank`): confirmed suspensions and recovery acts in effect.
  const stops: { id: string; key: string; dated: number; from: number; known: number; rank: number }[] = [];
  const pauses: { id: string; key: string; dated: number }[] = [];
  const lifts: { lifts: string; dated: number }[] = [];
  for (const [id, v] of kc) {
    const k = things.get(id);
    if (!k || !v.valid || k.dated === undefined) continue;
    if (k.cs.change === 'reinstate') lifts.push({ lifts: s_(k.cs.lifts), dated: k.dated });
    if (k.cs.change !== 'suspend') continue;
    const key = s_(k.cs.staffKey);
    if (v.findings.includes('pause')) pauses.push({ id, key, dated: k.dated });
    else if (v.findings.includes('recovery')) {
      if (!v.findings.includes('recovery-pending'))
        stops.push({ id, key, dated: k.dated, from: k.dated, known: k.dated + W, rank: RANK.waitEnd });
    } else stops.push({ id, key, dated: k.dated, from: startOf(k), known: k.dated, rank: RANK.suspend });
  }
  const lifted = (id: string, dated: number, t: number) =>
    lifts.some((l) => l.lifts === id && l.dated > dated && l.dated < t);
  /** Confirmed-stopped at t, counting only stops known before a reading at (at, rank). */
  const confirmedAt = (key: string, t: number, at = Infinity, rank = 9) =>
    stops.some(
      (s) =>
        s.key === key &&
        (s.known < at || (s.known === at && s.rank < rank)) &&
        s.from <= t &&
        !lifted(s.id, s.dated, t),
    );
  const pausedAt = (key: string, t: number, earlier: boolean) =>
    pauses.some((p) => p.key === key && (earlier ? p.dated < t : p.dated <= t) && !lifted(p.id, p.dated, t));
  const stoppedAt = (key: string, t: number) => confirmedAt(key, t) || pausedAt(key, t, false);
  // Whose staff key each key is: the first valid enrolment of it, in time order.
  const owners = new Map<string, { person: string; t: number }>();
  const valid = [...en.entries()]
    .filter(([id, v]) => v.valid && things.get(id)?.dated !== undefined)
    .map(([id]) => things.get(id)!)
    .sort((a, b) => a.dated! - b.dated! || (a.id < b.id ? -1 : 1));
  for (const e of valid)
    if (!owners.has(s_(e.cs.staffKey))) owners.set(s_(e.cs.staffKey), { person: s_(e.cs.personId), t: e.dated! });
  const otherStaff = (key: string, person: string, t: number) => {
    const o = owners.get(key);
    return o !== undefined && o.person !== person && o.t < t;
  };
  const enrolledTo = (key: string, person: string, t: number) =>
    valid.some((e) => e.cs.staffKey === key && e.cs.personId === person && e.dated! <= t);
  const adminsOf = (c: Thing) => new Map((c.cs.admins as Obj[]).map((a) => [s_(a.key), s_(a.personId)]));
  const voteKeys = (adm: Map<string, string>, signers: string[], t: number, at = Infinity, rank = 9) =>
    signers.filter((s) => adm.has(s) && !confirmedAt(s, t, at, rank) && !otherStaff(s, adm.get(s)!, t));
  const votes = (adm: Map<string, string>, signers: string[], t: number, at = Infinity, rank = 9) =>
    new Set(voteKeys(adm, signers, t, at, rank).map((s) => adm.get(s)!)).size;
  return {
    kc,
    en,
    ch,
    stops,
    confirmedAt,
    pausedAt,
    stoppedAt,
    otherStaff,
    enrolledTo,
    adminsOf,
    votes,
    voteKeys,
    startOf,
  };
};

/** How many decisions a run of `contradictions` checked, and how many it could not re-derive. */
export const consistencyCounts = { decisions: 0, outcomes: 0 };

export const contradictions = (input: HistoryInput, verify?: (o: Obj) => string[] | undefined): string[] => {
  const read = (h: HistoryInput, until?: { t: number; rank: number }) =>
    readHistory(h, { ...(verify ? { verify } : {}), ...(until ? { until } : {}) });
  const full = read(input);
  const signersOf = (o: Obj) => (verify ?? proofSigners)(o) ?? [];
  const out: string[] = [];
  const things = new Map<string, Thing>();
  const datedOf = new Map<string, number | undefined>();
  // Only what the report reads: not what it set aside.
  const setAside = new Set(full.setAside.map((x) => x.id));
  for (const o of input.objects) {
    let id: string;
    try {
      if (!checkSignoffObject(o).ok) continue;
      id = signoffObjectId(o);
    } catch {
      continue;
    }
    if (setAside.has(id)) continue;
    const obj = o as Obj;
    const kind = checkSignoffObject(o);
    const dated = datedTime(input.dates[id]).t;
    datedOf.set(id, dated);
    things.set(id, {
      id,
      kind: kind.ok ? kind.kind : '',
      cs: obj.credentialSubject as Obj,
      signers: signersOf(obj),
      dated,
    });
  }
  const charterOf = (id: unknown) => {
    const c = things.get(s_(id));
    return c?.kind === 'charter' ? c : undefined;
  };
  const say = (what: string, x: Thing, detail: string) => out.push(`${what} ${x.id.slice(0, 8)}: ${detail}`);

  // ---- statuses, from the final report ----
  const F = stateOf(things, full);
  for (const [id, v] of F.kc) {
    const k = things.get(id)!;
    if (k.dated === undefined) continue;
    const c = charterOf(k.cs.charter);
    if (!c) continue;
    const adm = F.adminsOf(c);
    const thr = c.cs.threshold as number;
    if (k.cs.change === 'reinstate' && (v.valid || v.findings[0] === 'too-few-admins')) {
      const enough = F.votes(adm, k.signers, k.dated) >= thr;
      if (enough !== v.valid)
        say('reinstatement', k, `${v.valid ? 'stands' : 'falls'} but has ${enough ? '' : 'not '}the threshold`);
    }
    if (k.cs.change === 'suspend' && (v.findings.includes('pause') || v.findings[0] === 'signer-suspended')) {
      const standing = k.signers.some((s) => !F.confirmedAt(s, k.dated!) && !F.pausedAt(s, k.dated!, true));
      if (standing !== v.valid)
        say('pause', k, `${v.valid ? 'holds' : 'is refused'} but ${standing ? 'a' : 'no'} signer stands`);
    }
  }
  for (const [id, v] of F.en) {
    const e = things.get(id)!;
    if (e.dated === undefined || !(v.valid || v.findings[0] === 'too-few-admins' || v.findings[0] === 'taken-back'))
      continue;
    const c = charterOf(e.cs.charter)!;
    const adm = F.adminsOf(c);
    const person = s_(e.cs.personId);
    const persons = new Set(adm.values());
    const sole = persons.size === 1 && persons.has(person);
    const n = new Set(
      e.signers
        .filter((s) => adm.has(s) && !F.stoppedAt(s, e.dated!) && !F.otherStaff(s, adm.get(s)!, e.dated!))
        .map((s) => adm.get(s)!)
        .filter((p) => sole || p !== person),
    ).size;
    if (n >= (c.cs.threshold as number) !== v.valid)
      say('enrolment', e, `${v.valid ? 'holds' : 'is refused'} with ${n} counting admins`);
  }
  // One person per staff key among valid enrolments.
  const keyPerson = new Map<string, string>();
  for (const [id, v] of F.en) {
    if (!v.valid) continue;
    const e = things.get(id)!;
    const was = keyPerson.get(s_(e.cs.staffKey));
    if (was !== undefined && was !== e.cs.personId) say('enrolment', e, 'a key valid for two people');
    keyPerson.set(s_(e.cs.staffKey), s_(e.cs.personId));
  }
  for (const cp of full.checkpoints.list) {
    const x = things.get(cp.id)!;
    if (x.dated === undefined || x.signers.length !== 1) continue;
    const c = charterOf(x.cs.charter);
    if (!c) continue;
    const adm = F.adminsOf(c);
    const k = x.signers[0];
    const why = cp.valid ? null : cp.findings[0];
    if (why !== null && why !== 'not-allowed' && why !== 'signer-suspended') continue;
    const allowed = adm.has(k) && !F.otherStaff(k, adm.get(k)!, x.dated);
    const want = !allowed ? 'not-allowed' : F.stoppedAt(k, x.dated) ? 'signer-suspended' : null;
    if (want !== why) say('checkpoint', x, `reported ${String(why)}, its signer's state gives ${String(want)}`);
  }
  for (const so of full.signoffs) {
    const x = things.get(so.id)!;
    if (x.dated === undefined || !x.signers[0]) continue;
    const enrolled = [...F.en].some(([id, v]) => {
      const e = things.get(id)!;
      return v.valid && e.cs.staffKey === x.signers[0] && e.cs.personId === x.cs.personId;
    });
    const says = so.findings.includes('not-enrolled') || so.findings.includes('enrolment-taken-back');
    if (says === enrolled && !so.findings.includes('unknown-charter') && !so.findings.includes('bad-signature'))
      say(
        'sign-off',
        x,
        `${says ? 'says not enrolled' : 'counts an enrolment'} the report ${enrolled ? 'holds' : 'does not hold'}`,
      );
  }

  // ---- decisions, each in the report of the history cut where it was read ----
  const rankOf = (x: Thing) =>
    x.kind === 'keyChange'
      ? x.cs.change === 'suspend'
        ? RANK.suspend
        : RANK.change
      : x.kind === 'charter'
        ? RANK.charter
        : x.kind === 'enrolment'
          ? RANK.enrolment
          : RANK.waitEnd;
  // An object at T that reads as nothing (another organisation's key, so not allowed): it keeps the
  // history's last dated time at T, so a cut ends where the reading was.
  const marker = (T: number) => {
    const did = 'did:key:z6MkhaXgBZDvotDkL5257faiztiGiC2QtKLGpbnnEGta2doK';
    const o = {
      '@context': ['https://www.w3.org/ns/credentials/v2'],
      type: ['VerifiableCredential', 'VeilCoreCheckpoint'],
      issuer: `urn:veilcore:org:${input.org}`,
      credentialSubject: {
        format: 'veilcore/checkpoint/v1',
        charter: '0'.repeat(64),
        keys: [],
        previous: [],
        signedAt: new Date(T * 1000).toISOString().replace('.000Z', 'Z'),
        timeZone: 'UTC',
      },
      proof: [
        {
          type: 'DataIntegrityProof',
          cryptosuite: 'eddsa-jcs-2022',
          verificationMethod: `${did}#${did.slice('did:key:'.length)}`,
          proofPurpose: 'assertionMethod',
          '@context': ['https://www.w3.org/ns/credentials/v2'],
          proofValue: `z${'3'.repeat(86)}`,
        },
      ],
    };
    return { o, id: signoffObjectId(o) };
  };
  const cuts = new Map<string, { rep: HistoryReport; S: ReturnType<typeof stateOf> }>();
  let horizon = -Infinity;
  for (const d of datedOf.values()) if (d !== undefined && d > horizon) horizon = d;
  /**
   * The report of the history read up to (T, rank): everything before, nothing after.
   */
  const cut = (T: number, rank: number) => {
    const key = `${T} ${rank}`;
    let c = cuts.get(key);
    if (!c) {
      const objects = input.objects.filter((o) => {
        let id: string;
        try {
          id = signoffObjectId(o);
        } catch {
          return true;
        }
        const x = things.get(id);
        const d = datedOf.get(id);
        return d === undefined || d < T || (d === T && (x === undefined || rankOf(x) < rank));
      });
      // The history's end stays where the reading was, never later than the real end.
      const m = marker(Math.min(T, horizon));
      const rep = read({
        ...input,
        objects: [...objects, m.o],
        dates: { ...input.dates, [m.id]: { rfc3161: m.o.credentialSubject.signedAt, pinned: true } },
      });
      c = { rep, S: stateOf(things, rep) };
      cuts.set(key, c);
    }
    return c;
  };
  /** The whole second T is in: what is read after the decision in it cannot change the decision. */
  const upTo = (T: number) => cut(T, 9);
  const same = (a: Validity | undefined, b: Validity | undefined, whole: boolean) =>
    a !== undefined &&
    b !== undefined &&
    a.valid === b.valid &&
    (whole ? JSON.stringify(a.findings) === JSON.stringify(b.findings) : a.valid || a.findings[0] === b.findings[0]);
  const find = (rep: HistoryReport, id: string) => rep.keyChanges.find((x) => x.id === id);
  /** A charter change that is a recovery act: a restart, or one that needs the old recovery key's vote. */
  const recoveryCharter = (c: Thing) => {
    if (c.dated === undefined) return false;
    if ('restartOf' in c.cs) return true;
    const named = charterOf(c.cs.previous);
    if (!named || typeof named.cs.recovery !== 'string' || !c.signers.includes(named.cs.recovery)) return false;
    const B = cut(c.dated, RANK.charter).S;
    return B.votes(B.adminsOf(named), c.signers, c.dated, c.dated, RANK.charter) < (named.cs.threshold as number);
  };

  for (const [id, v] of F.kc) {
    const k = things.get(id)!;
    if (k.dated === undefined) continue;
    const c = charterOf(k.cs.charter);
    // A recovery act: its outcome is read when its wait ends.
    const isAct =
      v.findings.includes('recovery') || ['admins-active', 'cancelled', 'recovery-dropped'].includes(v.findings[0]);
    // Whether a suspension is confirmed is decided when read; a pause, or one refused, is a status.
    if (k.cs.change === 'suspend' && !isAct && v.valid && !v.findings.includes('pause')) {
      consistencyCounts.decisions++;
      if (!same(v, find(upTo(k.dated).rep, id), true)) {
        say(
          'suspension',
          k,
          `reads ${JSON.stringify(find(upTo(k.dated).rep, id))} in the history up to it, ${JSON.stringify(v)} in the whole`,
        );
        continue;
      }
      if (v.valid && c) {
        const B = cut(k.dated, RANK.suspend).S;
        const n = B.votes(B.adminsOf(c), k.signers, k.dated, k.dated, RANK.suspend);
        if (n < (c.cs.threshold as number)) say('suspension', k, `confirmed with ${n} votes`);
      }
    }
    if (k.cs.change === 'cancel') {
      consistencyCounts.decisions++;
      if (!same(v, find(upTo(k.dated).rep, id), true)) {
        say(
          'cancel',
          k,
          `reads ${JSON.stringify(find(upTo(k.dated).rep, id))} in the history up to it, ${JSON.stringify(v)} in the whole`,
        );
        continue;
      }
      if (c && (v.valid || v.findings[0] === 'too-few-admins')) {
        const B = cut(k.dated, RANK.change).S;
        const enough = B.votes(B.adminsOf(c), k.signers, k.dated, k.dated, RANK.change) >= (c.cs.threshold as number);
        if (enough !== v.valid)
          say('cancel', k, `${v.valid ? 'holds' : 'is refused'} but has ${enough ? '' : 'not '}the threshold`);
      }
    }
    // A recovery act still waiting when the history ends has no outcome yet.
    if (isAct && c && !v.findings.includes('recovery-pending')) {
      const end = k.dated + W;
      consistencyCounts.decisions++;
      const P = upTo(end);
      if (!same(v, find(P.rep, id), true)) {
        say(
          'recovery act',
          k,
          `reads ${JSON.stringify(find(P.rep, id))} at the end of its wait, ${JSON.stringify(v)} in the whole`,
        );
        continue;
      }
      checkOutcome(k, c, v, end, P);
    }
  }
  for (const [id, v] of F.ch) {
    const c = things.get(id)!;
    if (c.dated === undefined || !('previous' in c.cs || 'restartOf' in c.cs)) continue;
    consistencyCounts.decisions++;
    // Read at its time, or, for a recovery act, when its wait ends.
    const recovery = recoveryCharter(c);
    const readAt = recovery ? c.dated + W : c.dated;
    const p = upTo(readAt).rep.charters.find((x) => x.id === id);
    if (!(recovery && v.findings.includes('recovery-pending')) && !same(v, p, false)) {
      say('charter change', c, `reads ${JSON.stringify(p)} in the history up to it, ${JSON.stringify(v)} in the whole`);
      continue;
    }
    const named = charterOf(c.cs.previous ?? c.cs.restartOf);
    if (!named) continue;
    if (!recovery && (v.valid || v.findings[0] === 'too-few-admins')) {
      const B = cut(c.dated, RANK.charter).S;
      const own = B.votes(B.adminsOf(c), c.signers, c.dated, c.dated, RANK.charter) >= (c.cs.threshold as number);
      const oldN =
        'previous' in c.cs ? B.votes(B.adminsOf(named), c.signers, c.dated, c.dated, RANK.charter) : Infinity;
      const recovered = c.signers.includes(s_(named.cs.recovery)) ? 1 : 0;
      const enough = own && oldN > 0 && oldN + recovered >= (named.cs.threshold as number);
      if (enough !== v.valid)
        say('charter change', c, `${v.valid ? 'holds' : 'is refused'} but has ${enough ? '' : 'not '}its votes`);
    }
    if (recovery && !v.findings.includes('recovery-pending') && (v.valid || v.findings[0] === 'admins-active'))
      checkOutcome(c, named, v, readAt, upTo(readAt));
  }

  /** A recovery act's outcome against the work the report at the end of its wait shows. */
  function checkOutcome(
    act: Thing,
    cx: Thing,
    v: Validity,
    end: number,
    P: { rep: HistoryReport; S: ReturnType<typeof stateOf> },
  ) {
    if (!v.valid && v.findings[0] !== 'admins-active') return;
    consistencyCounts.outcomes++;
    const cancelled =
      P.rep.keyChanges.some((x) => {
        const k = things.get(x.id)!;
        return x.valid && k.cs.change === 'cancel' && k.cs.cancels === act.id;
      }) ||
      P.rep.keyChanges.some((x) => {
        const k = things.get(x.id)!;
        return (
          x.valid && k.cs.change === 'reinstate' && k.cs.lifts === act.id && k.dated! > act.dated! && k.dated! < end
        );
      });
    if (cancelled) {
      say('recovery act', act, `${v.valid ? 'holds' : 'is void for work'} though cancelled or lifted in its wait`);
      return;
    }
    // The work, as the history stood when the wait ended, before the acts whose waits end then
    // took effect (the reading stopped there).
    const Pw = (() => {
      const rep = read(input, { t: end, rank: RANK.waitEnd });
      return { rep, S: stateOf(things, rep, end) };
    })();
    const S = Pw.S;
    const adm = S.adminsOf(cx);
    const exempt = new Set(S.voteKeys(adm, act.signers, act.dated!, end, RANK.waitEnd).map((s) => adm.get(s)!));
    const target = act.kind === 'keyChange' ? s_(act.cs.personId) : undefined;
    const eligible = new Set([...adm.values()].filter((p) => !exempt.has(p) && p !== target));
    const stopped = (key: string, t: number) => S.confirmedAt(key, t, end, RANK.waitEnd) || S.pausedAt(key, t, false);
    const confirmed = (key: string, t: number) => S.confirmedAt(key, t, end, RANK.waitEnd);
    let work: string | undefined;
    for (const x of things.values()) {
      if (work || x === act || x.dated === undefined || x.dated <= act.dated! || x.dated > end) continue;
      const t = x.dated;
      for (const key of x.signers) {
        if (x.kind === 'signoff') {
          const so = Pw.rep.signoffs.find((s) => s.id === x.id);
          const named = charterOf(x.cs.charter);
          const chOk = named && Pw.rep.charters.find((c) => c.id === named.id)?.valid;
          const byEligible = [...eligible].some((p) => S.enrolledTo(key, p, t));
          if (so && chOk && byEligible && !stopped(key, t)) work = `sign-off ${x.id.slice(0, 8)}`;
          continue;
        }
        const person = adm.get(key);
        if (person === undefined || !eligible.has(person) || S.otherStaff(key, person, t)) continue;
        if (x.kind === 'enrolment' && S.en.get(x.id)?.valid && !stopped(key, t)) work = `enrolment ${x.id.slice(0, 8)}`;
        if (x.kind === 'checkpoint') {
          const cp = Pw.rep.checkpoints.list.find((y) => y.id === x.id);
          const named = charterOf(x.cs.charter);
          if (cp?.valid && x.signers.length === 1 && named && S.adminsOf(named).has(key))
            work = `checkpoint ${x.id.slice(0, 8)}`;
        }
        if (x.kind === 'charter') {
          const r = S.ch.get(x.id);
          const recoveryAct = recoveryCharter(x);
          if (r?.valid && !recoveryAct && !confirmed(key, t)) work = `charter change ${x.id.slice(0, 8)}`;
        }
        if (x.kind === 'keyChange') {
          const r = S.kc.get(x.id);
          if (!r?.valid || r.findings.includes('recovery')) continue;
          const pause = r.findings.includes('pause');
          if (!confirmed(key, t) && !(pause && S.pausedAt(key, t, true))) work = `key change ${x.id.slice(0, 8)}`;
        }
      }
    }
    if (v.valid && work)
      say('recovery act', act, `holds though ${work} by an admin it neither names nor was signed by is in its wait`);
    if (!v.valid && !work) say('recovery act', act, 'is void for work the report at the end of its wait does not show');
  }
  return out;
};
