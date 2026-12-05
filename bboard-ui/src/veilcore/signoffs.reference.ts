// A deliberately simple, slow reading of SPEC 11.13.3 to 11.13.8, for tests only. It is written
// from the specification's text, not from signoffs.ts: no caches, no windows, no indexes. Every
// question ("is this key suspended at t?", "which charter is in force?") is answered by scanning
// every decision made so far, each time it is asked. It is compared with readHistory by a
// differential fuzz test (signoffs.reference.test.ts); a difference is a bug in one of them or a
// gap in the text.
//
// It covers what the governance rules decide: charters, enrolments, key changes (pauses,
// confirmed suspensions, recovery acts, reinstatements, cancels), checkpoints, and the findings
// of the first sign-off table that come from them. Form checks, ids and dating are taken from
// signoffs.ts, and the fuzz gives it only objects of correct form.
// SPDX-License-Identifier: Apache-2.0

import { checkSignoffObject, datedTime, genesisOrg, RECOVERY_WAIT, signoffObjectId, timeSeconds } from './signoffs';
import type { HistoryInput, HistoryReport } from './signoffs';

type Obj = Record<string, unknown>;
type Thing = { id: string; kind: string; cs: Obj; signers: string[]; dated?: number };
type Susp = { id: string; key: string; dated: number; from: number; effective: number; marks?: number };
type Reinst = { id: string; t: number; lifts: string; charter: Thing; signers: string[]; fallen: boolean };

export type RefReport = {
  charters: Record<string, { valid: boolean; why?: string; pending?: boolean }>;
  enrolments: Record<string, { valid: boolean; why?: string }>;
  keyChanges: Record<string, { valid: boolean; why?: string; flags: string[] }>;
  checkpoints: Record<string, { valid: boolean; why?: string }>;
  signoffs: Record<string, string[]>;
};

const W = RECOVERY_WAIT;
const s_ = (v: unknown) => v as string;

export const referenceRead = (input: {
  org: string;
  objects: readonly unknown[];
  dates: HistoryInput['dates'];
  verify: (o: Obj) => string[];
}): RefReport => {
  // ---- the objects of this organisation, each read once ----
  const all: Thing[] = [];
  const seen = new Set<string>();
  for (const o of input.objects) {
    const form = checkSignoffObject(o);
    if (!form.ok) throw new Error('the reference reads only objects of correct form');
    const id = signoffObjectId(o);
    if (seen.has(id)) continue;
    seen.add(id);
    const obj = o as Obj;
    if (s_(obj.issuer).slice('urn:veilcore:org:'.length) !== input.org) continue;
    all.push({
      id,
      kind: form.kind,
      cs: obj.credentialSubject as Obj,
      signers: input.verify(obj),
      dated: datedTime(input.dates[id]).t,
    });
  }
  const ofKind = (k: string) => all.filter((x) => x.kind === k);
  const horizon = Math.max(-Infinity, ...all.filter((x) => x.dated !== undefined).map((x) => x.dated!));
  const adminsOf = (c: Thing) => new Map((c.cs.admins as Obj[]).map((a) => [s_(a.key), s_(a.personId)]));

  // ---- decisions, filled in as the history is read ----
  const charterWhy = new Map<string, string | null>();
  const inForceFrom = new Map<string, number>(); // accepted charters: when each comes into force
  const pending = new Set<string>();
  const recoveryCharter = new Set<string>();
  const kcWhy = new Map<string, string | null>();
  const kcFlags = new Map<string, string[]>();
  const kcAs = new Map<string, 'pause' | 'confirmed' | 'recovery'>();
  const cancelled = new Set<string>();
  const confirmed: Susp[] = [];
  let pauses: Susp[] = [];
  const reinsts: Reinst[] = [];
  let enrolValid: Thing[] = []; // valid enrolments read so far, in the order read
  const enrolWhy = new Map<string, string | null>();

  // ---- questions, answered by scanning ----
  const lifted = (s: Susp, t: number) => reinsts.some((r) => !r.fallen && r.lifts === s.id && r.t > s.dated && r.t < t);
  const confirmedAt = (k: string, t: number) => confirmed.some((s) => s.key === k && s.from <= t && !lifted(s, t));
  const pausedAt = (k: string, t: number, earlier: boolean) =>
    pauses.some((s) => s.key === k && (earlier ? s.dated < t : s.dated <= t) && !lifted(s, t));
  const stopped = (k: string, t: number) => confirmedAt(k, t) || pausedAt(k, t, false);
  const ownerOf = (key: string) => enrolValid.find((e) => e.cs.staffKey === key);
  const otherStaff = (key: string, person: string, t: number) => {
    const o = ownerOf(key);
    return o !== undefined && o.cs.personId !== person && o.dated! < t;
  };
  const voteKeys = (admins: Map<string, string>, signers: string[], t: number) =>
    signers.filter((k) => admins.has(k) && !confirmedAt(k, t) && !otherStaff(k, admins.get(k)!, t));
  const votes = (admins: Map<string, string>, signers: string[], t: number) =>
    new Set(voteKeys(admins, signers, t).map((k) => admins.get(k)!)).size;
  const accepted = () => all.filter((c) => c.kind === 'charter' && inForceFrom.has(c.id));
  const inForce = (t: number, strict: boolean): Thing | undefined => {
    let best: Thing | undefined;
    for (const c of accepted()) {
      const f = inForceFrom.get(c.id)!;
      if (strict ? f >= t : f > t) continue;
      const bf = best ? inForceFrom.get(best.id)! : 0;
      if (
        !best ||
        (c.cs.version as number) > (best.cs.version as number) ||
        (c.cs.version === best.cs.version && (f < bf || (f === bf && c.id < best.id)))
      )
        best = c;
    }
    return best;
  };
  const charterNamed = (id: unknown) => all.find((c) => c.kind === 'charter' && c.id === id);
  const validCharter = (c: Thing | undefined) => c !== undefined && charterWhy.get(c.id) === null;

  // ---- 11.13.3: a charter, read at t ----
  const evalCharter = (c: Thing, t: number | undefined): string | null => {
    const own = adminsOf(c);
    const count = (m: Map<string, string>) =>
      t === undefined ? new Set(c.signers.filter((k) => m.has(k)).map((k) => m.get(k)!)).size : votes(m, c.signers, t);
    if (c.cs.version === 1 && !('previous' in c.cs) && !('restartOf' in c.cs)) {
      if (genesisOrg(c.cs) !== input.org) return 'org-not-genesis';
      if (c.signers.some((k) => !own.has(k))) return 'unknown-signer';
      return count(own) < (c.cs.threshold as number) ? 'too-few-admins' : null;
    }
    if (t === undefined) return 'undated';
    const restart = 'restartOf' in c.cs;
    const named = charterNamed(restart ? c.cs.restartOf : c.cs.previous);
    if (!named || (charterWhy.has(named.id) && charterWhy.get(named.id) !== null)) return 'unknown-previous';
    if (recoveryCharter.has(named.id) && !inForceFrom.has(named.id)) return 'unknown-previous';
    if (inForce(t, true)?.id !== named.id) return 'charter-not-in-force';
    if (c.cs.version !== (named.cs.version as number) + 1) return 'wrong-version';
    const old = adminsOf(named);
    const allowed = new Set(own.keys());
    if (!restart) for (const k of old.keys()) allowed.add(k);
    if (typeof named.cs.recovery === 'string') allowed.add(named.cs.recovery);
    if (c.signers.some((k) => !allowed.has(k))) return 'unknown-signer';
    if (count(own) < (c.cs.threshold as number)) return 'too-few-admins';
    if (!restart) {
      const o = count(old);
      const r = c.signers.includes(s_(named.cs.recovery)) ? 1 : 0;
      if (o === 0 || o + r < (named.cs.threshold as number)) return 'too-few-admins';
    } else if (!c.signers.includes(s_(named.cs.recovery))) return 'restart-unsigned';
    if (!('recovery' in c.cs)) {
      const effective = new Set(
        [...own].filter(([k, p]) => !otherStaff(k, p, t) && !confirmedAt(k, t)).map(([, p]) => p),
      );
      if ((c.cs.threshold as number) >= effective.size) return 'no-way-back';
    } else {
      const o = ownerOf(s_(c.cs.recovery));
      if (o && o.dated! < t) return 'recovery-key-in-use';
    }
    return null;
  };
  const isRecoveryCharter = (c: Thing): boolean => {
    if (c.dated === undefined || c.cs.version === 1) return false;
    if ('restartOf' in c.cs) return true;
    const named = charterNamed(c.cs.previous);
    if (!named || typeof named.cs.recovery !== 'string' || !c.signers.includes(named.cs.recovery)) return false;
    return votes(adminsOf(named), c.signers, c.dated) < (named.cs.threshold as number);
  };

  // ---- 11.13.4: an enrolment, read at its dated time ----
  const evalEnrolment = (e: Thing, final: boolean): string | null => {
    if (e.dated === undefined) return 'undated';
    const named = charterNamed(e.cs.charter);
    if (!validCharter(named)) return 'unknown-charter';
    if (inForce(e.dated, false)?.id !== named!.id) return 'charter-not-in-force';
    const adm = adminsOf(named!);
    const key = s_(e.cs.staffKey);
    const person = s_(e.cs.personId);
    if (key === named!.cs.recovery) return 'recovery-key';
    if (e.signers.some((k) => k !== key && !adm.has(k))) return 'unknown-signer';
    if (!e.signers.includes(key)) return 'staff-key-did-not-sign';
    const persons = new Set(adm.values());
    const sole = persons.size === 1 && persons.has(person);
    const counting = new Set(
      e.signers
        .filter((k) => adm.has(k) && !stopped(k, e.dated!) && !otherStaff(k, adm.get(k)!, e.dated!))
        .map((k) => adm.get(k)!)
        .filter((p) => sole || p !== person),
    ).size;
    if (counting < (named!.cs.threshold as number)) return 'too-few-admins';
    if (adm.has(key) && adm.get(key) !== person) return 'key-other-person';
    const owner = ownerOf(key);
    if (owner && owner.cs.personId !== person) return 'key-other-person';
    void final;
    return null;
  };
  const enrolledBefore = (key: string, person: string, t: number) =>
    enrolValid.some((e) => e.cs.staffKey === key && e.cs.personId === person && e.dated! <= t);

  // ---- 11.13.5: key changes ----
  const base = (k: Thing): { c?: Thing; why?: string } => {
    if (k.dated === undefined) return { why: 'undated' };
    const named = charterNamed(k.cs.charter);
    if (!named || (charterWhy.has(named.id) && charterWhy.get(named.id) !== null)) return { why: 'unknown-charter' };
    if (inForce(k.dated, true)?.id !== named.id) return { why: 'charter-not-in-force' };
    if (k.cs.change === 'cancel') return { c: named };
    const target = s_(k.cs.staffKey);
    const person = s_(k.cs.personId);
    if (adminsOf(named).get(target) !== person && !enrolledBefore(target, person, k.dated))
      return { why: 'not-enrolled' };
    return { c: named };
  };
  const startOf = (k: Thing) =>
    Math.min(k.dated!, ...[k.cs.validUntil, k.cs.compromisedFrom].map((v) => timeSeconds(v) ?? Infinity));
  type Read = { why: string | null; as?: 'pause' | 'confirmed' | 'recovery'; dropped?: boolean };
  const readSuspend = (k: Thing, finalReading: boolean): Read => {
    const { c, why } = base(k);
    if (!c) return { why: why! };
    const adm = adminsOf(c);
    const t = k.dated!;
    const person = s_(k.cs.personId);
    const own = (s: string) => adm.get(s) === person || enrolledBefore(s, person, t);
    if (k.signers.some((s) => !adm.has(s) && s !== c.cs.recovery && !own(s))) return { why: 'not-allowed' };
    if (!finalReading) {
      if (votes(adm, k.signers, t) >= (c.cs.threshold as number))
        return { why: null, as: 'confirmed', dropped: k.signers.some((s) => adm.has(s) && confirmedAt(s, t)) };
      if (k.signers.includes(s_(c.cs.recovery))) return { why: null, as: 'recovery' };
    }
    const standing = k.signers.filter((s) => !confirmedAt(s, t) && !pausedAt(s, t, true));
    if (standing.length === 0) return { why: 'signer-suspended' };
    return { why: null, as: 'pause', dropped: k.signers.some((s) => adm.has(s) && !standing.includes(s)) };
  };
  const commitSuspend = (k: Thing, r: Read) => {
    kcWhy.set(k.id, r.why);
    if (r.why !== null) return kcFlags.set(k.id, []);
    kcAs.set(k.id, r.as!);
    const start = startOf(k);
    const t = k.dated!;
    const key = s_(k.cs.staffKey);
    if (r.as === 'confirmed') confirmed.push({ id: k.id, key, dated: t, from: start, effective: t });
    if (r.as === 'pause')
      pauses.push({ id: k.id, key, dated: t, from: t, effective: t, ...(start < t ? { marks: start } : {}) });
    kcFlags.set(k.id, [
      ...(r.as === 'pause' ? ['pause'] : r.as === 'recovery' ? ['recovery'] : []),
      ...(start < t ? ['retroactive'] : []),
      ...(r.dropped ? ['admin-key-suspended'] : []),
    ]);
  };
  const readReinstate = (k: Thing) => {
    const { c, why } = base(k);
    let bad = why ?? null;
    if (c) {
      const adm = adminsOf(c);
      const named = all.find((x) => x.id === k.cs.lifts && x.kind === 'keyChange' && x.cs.change === 'suspend');
      bad = k.signers.some((s) => !adm.has(s))
        ? 'unknown-signer'
        : votes(adm, k.signers, k.dated!) < (c.cs.threshold as number)
          ? 'too-few-admins'
          : !named || named.cs.staffKey !== k.cs.staffKey || named.dated === undefined || named.dated >= k.dated!
            ? 'unknown-suspension'
            : null;
    }
    kcWhy.set(k.id, bad);
    kcFlags.set(k.id, []);
    if (bad === null)
      reinsts.push({ id: k.id, t: k.dated!, lifts: s_(k.cs.lifts), charter: c!, signers: k.signers, fallen: false });
  };
  const readCancel = (k: Thing) => {
    const { c, why } = base(k);
    let bad = why ?? null;
    if (c) {
      const adm = adminsOf(c);
      const act = all.find(
        (x) =>
          x.id === k.cs.cancels &&
          ((x.kind === 'keyChange' && kcAs.get(x.id) === 'recovery') || recoveryCharter.has(x.id)),
      );
      bad = k.signers.some((s) => !adm.has(s))
        ? 'unknown-signer'
        : votes(adm, k.signers, k.dated!) < (c.cs.threshold as number)
          ? 'too-few-admins'
          : !act || act.dated! >= k.dated!
            ? 'unknown-recovery-act'
            : k.dated! - act.dated! >= W
              ? 'too-late'
              : null;
    }
    kcWhy.set(k.id, bad);
    kcFlags.set(k.id, bad === null && k.signers.some((s) => confirmedAt(s, k.dated!)) ? ['admin-key-suspended'] : []);
    if (bad === null) cancelled.add(s_(k.cs.cancels));
  };
  const fixedPoint = () => {
    for (let again = true; again; ) {
      again = false;
      for (const r of reinsts)
        if (!r.fallen && votes(adminsOf(r.charter), r.signers, r.t) < (r.charter.cs.threshold as number)) {
          r.fallen = true;
          kcWhy.set(r.id, 'too-few-admins');
          again = true;
        }
    }
  };

  // ---- 11.13.5 point 4: is a recovery act void when its wait ends? ----
  const isWork = (x: Thing, key: string, cx: Thing, eligible: Set<string>): boolean => {
    const t = x.dated!;
    if (x.kind === 'signoff') {
      const e = enrolValid.find((y) => y.cs.staffKey === key && y.dated! <= t && eligible.has(s_(y.cs.personId)));
      const named = charterNamed(x.cs.charter);
      return e !== undefined && !!named && charterWhy.get(named.id) === null && !stopped(key, t);
    }
    const person = adminsOf(cx).get(key);
    if (person === undefined || !eligible.has(person) || otherStaff(key, person, t)) return false;
    if (x.kind === 'charter') return inForceFrom.has(x.id) && !recoveryCharter.has(x.id) && !confirmedAt(key, t);
    if (x.kind === 'enrolment') return enrolWhy.get(x.id) === null && enrolValid.includes(x) && !stopped(key, t);
    if (x.kind === 'checkpoint') {
      const named = charterNamed(x.cs.charter);
      const adm = named ? adminsOf(named) : new Map<string, string>();
      return (
        x.signers.length === 1 &&
        validCharter(named) &&
        inForce(t, false)?.id === named!.id &&
        adm.has(key) &&
        !otherStaff(key, adm.get(key)!, t) &&
        !stopped(key, t)
      );
    }
    if (kcWhy.get(x.id) !== null || kcAs.get(x.id) === 'recovery') return false;
    const pause = x.cs.change === 'suspend' && kcAs.get(x.id) !== 'confirmed';
    return !confirmedAt(key, t) && !(pause && pausedAt(key, t, true));
  };
  const voidOf = (act: Thing, cx: Thing, target?: string): string | null => {
    const end = act.dated! + W;
    if (cancelled.has(act.id) || reinsts.some((r) => !r.fallen && r.lifts === act.id && r.t > act.dated! && r.t < end))
      return 'cancelled';
    const adm = adminsOf(cx);
    const signers = new Set(voteKeys(adm, act.signers, act.dated!).map((k) => adm.get(k)!));
    const eligible = new Set([...adm.values()].filter((p) => !signers.has(p) && p !== target));
    for (const x of all) {
      if (x === act || x.dated === undefined || x.dated <= act.dated! || x.dated > end || recoveryCharter.has(x.id))
        continue;
      for (const key of x.signers) if (isWork(x, key, cx, eligible)) return 'admins-active';
    }
    if (act.kind === 'keyChange' && inForce(end, true)?.cs.recovery !== cx.cs.recovery) return 'recovery-dropped';
    return null;
  };

  // ---- the first reading: second by second ----
  const undated = all.filter((x) => x.dated === undefined);
  for (const x of undated) {
    if (x.kind === 'charter') {
      const why = evalCharter(x, undefined);
      charterWhy.set(x.id, why);
    } else if (x.kind === 'keyChange') {
      kcWhy.set(x.id, 'undated');
      kcFlags.set(x.id, []);
    } else if (x.kind === 'enrolment') enrolWhy.set(x.id, 'undated');
  }
  const govKinds = new Set(['charter', 'keyChange', 'enrolment']);
  const seconds = new Set<number>();
  for (const x of all)
    if (x.dated !== undefined && govKinds.has(x.kind)) {
      seconds.add(x.dated);
      if (x.kind === 'keyChange' || x.kind === 'charter') seconds.add(x.dated + W);
    }
  const byId = (a: Thing, b: Thing) => (a.id < b.id ? -1 : 1);
  for (const T of [...seconds].sort((a, b) => a - b)) {
    const at = (kind: string, f: (x: Thing) => boolean = () => true) =>
      all.filter((x) => x.kind === kind && x.dated === T && f(x)).sort(byId);
    // Suspensions of this second, read together.
    const sus = at('keyChange', (x) => x.cs.change === 'suspend');
    const reads = sus.map((k) => [k, readSuspend(k, false)] as const);
    for (const [k, r] of reads) commitSuspend(k, r);
    // A confirmed suspension may take votes from reinstatements: they are checked again now.
    fixedPoint();
    // Reinstatements and cancels.
    for (const k of at('keyChange', (x) => x.cs.change !== 'suspend'))
      if (k.cs.change === 'cancel') readCancel(k);
      else readReinstate(k);
    // Charter changes; a recovery act waits.
    for (const c of at('charter')) {
      if (isRecoveryCharter(c)) {
        recoveryCharter.add(c.id);
        continue;
      }
      const why = evalCharter(c, T);
      charterWhy.set(c.id, why);
      if (why === null) inForceFrom.set(c.id, T);
    }
    // Enrolments.
    for (const e of at('enrolment')) {
      const why = evalEnrolment(e, false);
      enrolWhy.set(e.id, why);
      if (why === null) enrolValid.push(e);
    }
    // The recovery acts whose waits end in this second, read together.
    const ending = all
      .filter((x) => x.dated !== undefined && x.dated + W === T)
      .filter(
        (x) =>
          (x.kind === 'keyChange' && kcAs.get(x.id) === 'recovery' && kcWhy.get(x.id) === null) ||
          recoveryCharter.has(x.id),
      )
      .sort(byId);
    if (ending.length === 0) continue;
    const decisions = ending.map((x) => {
      if (x.kind === 'keyChange') return [x, voidOf(x, charterNamed(x.cs.charter)!, s_(x.cs.personId))] as const;
      const why = evalCharter(x, T);
      return [x, why ?? voidOf(x, charterNamed(x.cs.restartOf ?? x.cs.previous)!)] as const;
    });
    for (const [x, why] of decisions) {
      if (x.kind === 'keyChange') {
        if (why !== null) {
          kcWhy.set(x.id, why);
          kcFlags.set(x.id, []);
        } else if (T > horizon) kcFlags.set(x.id, [...kcFlags.get(x.id)!, 'recovery-pending']);
        else {
          const start = startOf(x);
          confirmed.push({
            id: x.id,
            key: s_(x.cs.staffKey),
            dated: x.dated!,
            from: x.dated!,
            effective: T,
            ...(start < x.dated! ? { marks: start } : {}),
          });
        }
      } else if (why === null && T > horizon) {
        charterWhy.set(x.id, null);
        pending.add(x.id);
      } else {
        charterWhy.set(x.id, why);
        if (why === null) inForceFrom.set(x.id, T);
      }
    }
    // A recovery suspension that took effect stops its key from its own date: checked again now.
    fixedPoint();
  }
  fixedPoint();

  // ---- the last reading: pauses and enrolments again, in time order ----
  // Then the fixed point again, with whose staff key each key is as this reading finds it; if a
  // reinstatement fell, the whole last reading is done again, until none falls.
  const last = all
    .filter(
      (x) =>
        x.dated !== undefined &&
        (x.kind === 'enrolment' ||
          (x.kind === 'keyChange' && x.cs.change === 'suspend' && !kcAs.has(x.id)) ||
          (x.kind === 'keyChange' && kcAs.get(x.id) === 'pause')),
    )
    .sort(
      (a, b) =>
        a.dated! - b.dated! || (a.kind === 'keyChange' ? 0 : 1) - (b.kind === 'keyChange' ? 0 : 1) || byId(a, b),
    );
  const fallenCount = () => reinsts.filter((r) => r.fallen).length;
  for (let before = -1; before !== fallenCount(); ) {
    before = fallenCount();
    pauses = [];
    enrolValid = [];
    for (const x of last) {
      if (x.kind === 'enrolment') {
        const why = evalEnrolment(x, true);
        enrolWhy.set(x.id, why);
        if (why === null) enrolValid.push(x);
      } else {
        kcAs.delete(x.id);
        commitSuspend(x, readSuspend(x, true));
      }
    }
    fixedPoint();
  }
  // An enrolment that held when made, until a confirmed suspension that took effect later took
  // back an admin signature it needed: taken back.
  for (const e of ofKind('enrolment')) {
    if (enrolWhy.get(e.id) !== 'too-few-admins') continue;
    const named = charterNamed(e.cs.charter)!;
    const adm = adminsOf(named);
    const person = s_(e.cs.personId);
    const persons = new Set(adm.values());
    const sole = persons.size === 1 && persons.has(person);
    const asMade = (k: string, t: number) =>
      confirmed.some((s) => s.key === k && s.effective <= t && s.from <= t && !lifted(s, t)) || pausedAt(k, t, false);
    const n = new Set(
      e.signers
        .filter((k) => adm.has(k) && !asMade(k, e.dated!) && !otherStaff(k, adm.get(k)!, e.dated!))
        .map((k) => adm.get(k)!)
        .filter((p) => sole || p !== person),
    ).size;
    if (n >= (named.cs.threshold as number)) enrolWhy.set(e.id, 'taken-back');
  }

  // ---- checkpoints (11.13.8) and the first sign-off table ----
  const finalInForce = (t: number) => inForce(t, false);
  const checkpoints: RefReport['checkpoints'] = {};
  for (const cp of ofKind('checkpoint')) {
    const named = charterNamed(cp.cs.charter);
    let why: string | null;
    if (cp.dated === undefined) why = 'undated';
    else if (!validCharter(named)) why = 'unknown-charter';
    else if (finalInForce(cp.dated)?.id !== named!.id) why = 'charter-not-in-force';
    else {
      const adm = adminsOf(named!);
      const k = cp.signers[0];
      why =
        cp.signers.length !== 1 || !adm.has(k) || otherStaff(k, adm.get(k)!, cp.dated)
          ? 'not-allowed'
          : stopped(k, cp.dated)
            ? 'signer-suspended'
            : null;
    }
    checkpoints[cp.id] = { valid: why === null, ...(why ? { why } : {}) };
  }
  const signoffs: RefReport['signoffs'] = {};
  for (const so of ofKind('signoff')) {
    const key = so.signers[0];
    const t = so.dated;
    const f: string[] = [];
    const named = charterNamed(so.cs.charter);
    if (t === undefined) f.push('undated');
    else if (!validCharter(named) || !finalInForce(t)) f.push('unknown-charter');
    else {
      const mine = enrolValid.filter((e) => e.cs.staffKey === key && e.cs.personId === so.cs.personId);
      if (mine.length === 0) {
        const back = ofKind('enrolment').some(
          (e) => e.cs.staffKey === key && e.cs.personId === so.cs.personId && enrolWhy.get(e.id) === 'taken-back',
        );
        f.push(back ? 'enrolment-taken-back' : 'not-enrolled');
      } else if (!mine.some((e) => e.dated! <= t)) f.push('before-enrolment');
      else {
        for (const s of confirmed)
          if (s.key === key && s.from <= t && !lifted(s, t))
            f.push(t >= s.dated ? 'after-suspension' : 'marked-suspect');
        for (const s of pauses) {
          if (s.key !== key) continue;
          if (s.dated <= t && !lifted(s, t)) f.push('after-suspension');
          else if (s.marks !== undefined && s.marks <= t && t < s.dated) f.push('marked-suspect-by-pause');
        }
        for (const s of confirmed)
          if (s.key === key && s.marks !== undefined && s.marks <= t && t < s.dated)
            f.push('marked-suspect-by-recovery');
      }
    }
    signoffs[so.id] = [...new Set(f)].sort();
  }

  const charters: RefReport['charters'] = {};
  for (const c of ofKind('charter')) {
    const why = charterWhy.get(c.id) ?? null;
    charters[c.id] = { valid: why === null, ...(why ? { why } : {}), ...(pending.has(c.id) ? { pending: true } : {}) };
  }
  const enrolments: RefReport['enrolments'] = {};
  for (const e of ofKind('enrolment')) {
    const why = enrolWhy.get(e.id) ?? null;
    enrolments[e.id] = { valid: why === null, ...(why ? { why } : {}) };
  }
  const keyChanges: RefReport['keyChanges'] = {};
  for (const k of ofKind('keyChange')) {
    const why = kcWhy.get(k.id) ?? null;
    keyChanges[k.id] = {
      valid: why === null,
      ...(why ? { why } : {}),
      flags: why ? [] : [...(kcFlags.get(k.id) ?? [])].sort(),
    };
  }
  return { charters, enrolments, keyChanges, checkpoints, signoffs };
};

/** Every object given appears in the report once: distinct ids, each one with no id counted on its own. */
export const reportedOnce = (input: HistoryInput, rep: HistoryReport) => {
  const ids = new Set<string>();
  let noId = 0;
  for (const o of input.objects) {
    let id = '';
    try {
      id = signoffObjectId(o);
    } catch {
      id = '';
    }
    if (id === '') noId++;
    else ids.add(id);
  }
  const reported =
    rep.charters.length +
    rep.enrolments.length +
    rep.keyChanges.length +
    rep.signoffs.length +
    rep.checkpoints.list.length +
    rep.setAside.length;
  return { given: ids.size + noId, reported };
};
