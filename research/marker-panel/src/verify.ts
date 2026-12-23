// How a verifier checks a marker-panel record. Everything here needs only SHA-256, Ed25519 and the
// canonical serialisation: no VeilCore server, no network. Revocation is the one optional lookup,
// and a verifier that does not make it says so.
//
// The verifier brings its own key list (trust.ts). Nothing here says which laboratories are real.
// SPDX-License-Identifier: Apache-2.0

import { bindingOf, packAlleles } from "./binding.ts";
import { openEnvelope, openPanelEnvelope, signatureHolds } from "./envelope.ts";
import { type PanelDef, PANEL_PAYLOAD_TYPE, panelDigest, refusePanel } from "./panel.ts";
import { type PrivateCopy, commitmentFromStatement, refuseCopyShape, refuseValues, rootOf } from "./record.ts";
import type { KeyEntry, TrustList } from "./trust.ts";
import { compromisedFromOf, refuseTrustList } from "./trust.ts";
import { HEX32, hex, rfc3339Ms } from "./util.ts";

/** How far in the future a statement's `issuedAt` may be of the verifier's clock (clocks differ): 5 minutes. */
export const CLOCK_SKEW_SECONDS = 300;
/** How long after the end of a key's last day an anchor still counts as "dated while the key was in use": 30 days. */
export const ANCHOR_GRACE_DAYS = 30;

export type Code =
  | "VALID"
  | "MALFORMED"
  | "BAD_SIGNATURE"
  | "UNKNOWN_KEY"
  | "KEY_NOT_VALID_AT_TIME"
  | "SUSPECT_KEY"
  | "TIME_CONFLICT"
  | "WRONG_PANEL"
  | "EXPIRED"
  | "REVOKED"
  | "RETRACTION"
  | "ROOT_MISMATCH"
  | "COUNT_MISMATCH"
  | "BINDING_MISMATCH"
  | "LADDER_SHIFT"
  | "RECORD_MISMATCH";

export type Context = {
  /** The verifier's own list of laboratory keys. */
  trust: TrustList;
  /** The panel definition, obtained from its publisher (or kept by the holder). Its digest is recomputed here. Optional when `panelEnvelope` is given. */
  panel?: PanelDef;
  /** The panel definition as its owner signed it (a DSSE envelope, `signPanel`). When given, the definition is read from it and its signature is checked. */
  panelEnvelope?: unknown;
  /** The panel owner's public key (64 hex), if the verifier knows it. With `panelEnvelope` the envelope must be signed by this key. */
  panelOwner?: string;
  /** When the verifier requires one exact panel, id, version and digest. Optional. This digest, obtained out of band, is the pin; a signature on the definition shows who published it, not that the verifier should accept it. */
  expectPanel?: { id: string; version: string; digest: string };
  /** The proof code of the record the verifier is looking at (64 hex). When given, the statement's `subject` must be it. Optional. */
  expectSubject?: string;
  /**
   * The record commitment (SPEC 4.5) the verifier found on the ledger for this marker-panel record
   * (64 hex). When given, the commitment computed from the statement and the panel must be it: this
   * is what ties a statement to a dated record. Optional, but without it (or `expectSubject`) a VALID
   * statement is a bearer item: anyone holding the file can present it.
   */
  expectCommitment?: string;
  /** The verifier's clock: an RFC 3339 date-time with an offset. Required. */
  asOf: string;
  /** When the record was dated (an anchor the verifier checked itself): an RFC 3339 date-time. Optional. It is used for the compromise check and as an upper bound on `issuedAt`, never to choose the key's window. */
  anchoredAt?: string;
  /** The `rid`s the lab lists as revoked, if the verifier fetched them (case is ignored). Undefined means not checked. */
  revoked?: ReadonlySet<string>;
  /** The holder's private copy, when the verifier is shown it. */
  copy?: PrivateCopy;
};

export type Result = {
  code: Code;
  /** True only for VALID. */
  ok: boolean;
  /** A signature on the payload verified (with any key), whatever else is wrong. */
  signatureValid: boolean;
  /** The name from the verifier's own list, never the lab's. */
  listedAs?: string;
  /** The lab's own description of itself, from the signed statement. Not verified. */
  labSays?: string;
  /** The largest ladder shift the lab says this run had, in thousandths of a base (the lab's word, bounded by the panel's `maxShiftMilli`). */
  ladderShiftMilli?: number;
  /** The two times the checks used: the lab's own `issuedAt` (it picks the key's window) and the anchor, if any (it decides the compromise check). */
  times?: { issuedAt: string; anchoredAt?: string };
  /** For VALID on a statement that replaces an earlier result (re-test or correction): what it says it replaces. Not checked against anything. */
  replaces?: { result: string; reason: string };
  notes: string[];
  detail?: string;
};

const fail = (code: Code, base: Partial<Result>, detail?: string): Result => ({ ...base, code, ok: false, signatureValid: base.signatureValid ?? false, notes: base.notes ?? [], ...(detail ? { detail } : {}) });

const inWindow = (e: KeyEntry, day: string): boolean => e.validFrom <= day && (e.validUntil === undefined || day <= e.validUntil);

/**
 * The entry for a key on a day. If more than one entry covers the day (a list that
 * `refuseTrustList` would refuse, but this function does not rely on that), the most restrictive
 * one wins: a compromised entry beats a plain one, whatever order the list is in.
 */
export const keyAt = (entries: readonly KeyEntry[], signer: string, day: string): KeyEntry | undefined => {
  const mine = entries.filter((e) => e.signer === signer);
  const covering = mine.filter((e) => inWindow(e, day));
  return covering.find((e) => e.compromisedFrom !== undefined) ?? covering[0] ?? mine[0];
};

type Sig = { scheme: "ed25519"; signer: string; sig: string };

export const verifyRecord = (envelope: unknown, ctx: Context): Result => {
  try {
    return verifyInner(envelope, ctx);
  } catch {
    // Last resort. Every input has its own check above; this only keeps a case nobody thought of from becoming a crash.
    return fail("MALFORMED", { notes: [] }, "the input could not be processed");
  }
};

const verifyInner = (envelope: unknown, ctx: Context): Result => {
  const notes: string[] = [];
  if (!ctx || typeof ctx !== "object") return fail("MALFORMED", { notes }, "context: not an object");
  const asOfMs = rfc3339Ms(ctx.asOf);
  if (asOfMs === null) return fail("MALFORMED", { notes }, "context: asOf is not an RFC 3339 date-time with an offset");
  let anchorMs: number | undefined;
  if (ctx.anchoredAt !== undefined) {
    const a = rfc3339Ms(ctx.anchoredAt);
    if (a === null) return fail("MALFORMED", { notes }, "context: anchoredAt is not an RFC 3339 date-time with an offset");
    if (a > asOfMs) return fail("MALFORMED", { notes }, "context: anchoredAt is after asOf");
    anchorMs = a;
  }
  let revoked: Set<string> | undefined;
  if (ctx.revoked !== undefined) {
    if (!(ctx.revoked instanceof Set)) return fail("MALFORMED", { notes }, "context: revoked is a set of rids");
    revoked = new Set();
    for (const r of ctx.revoked) {
      if (typeof r !== "string" || !/^[0-9a-fA-F]{32}$/.test(r)) return fail("MALFORMED", { notes }, "context: a revoked rid is 32 hex characters");
      revoked.add(r.toLowerCase());
    }
  }
  for (const k of ["expectSubject", "expectCommitment"] as const)
    if (ctx[k] !== undefined && (typeof ctx[k] !== "string" || !HEX32.test(ctx[k] as string))) return fail("MALFORMED", { notes }, `context: ${k} is 64 lowercase hex characters`);
  const listBad = refuseTrustList(ctx.trust);
  if (listBad) return fail("MALFORMED", { notes }, `key list: ${listBad}`);

  // The panel definition: from its signed envelope when there is one, otherwise as handed over.
  let panel: PanelDef;
  if (ctx.panelEnvelope !== undefined) {
    const op = openPanelEnvelope(ctx.panelEnvelope);
    if ("refused" in op) return fail("MALFORMED", { notes }, `panel envelope: ${op.refused}`);
    const psigs = (ctx.panelEnvelope as { signatures: Sig[] }).signatures;
    const pgood = psigs.filter((s) => signatureHolds(PANEL_PAYLOAD_TYPE, op.body, s));
    if (pgood.length === 0) return fail("BAD_SIGNATURE", { notes }, "no signature verifies over the panel definition");
    if (ctx.panelOwner !== undefined) {
      if (typeof ctx.panelOwner !== "string" || !/^[0-9a-f]{64}$/.test(ctx.panelOwner)) return fail("MALFORMED", { notes }, "context: panelOwner is 64 lowercase hex characters");
      if (!pgood.some((s) => s.signer === ctx.panelOwner)) return fail("WRONG_PANEL", { notes }, "the panel definition is not signed by the pinned panel owner key");
    } else notes.push("panel owner key not pinned: the signature shows only that one key signed this definition");
    panel = op.panel;
    if (ctx.panel !== undefined) {
      const pb = refusePanel(ctx.panel);
      if (pb) return fail("MALFORMED", { notes }, `panel definition: ${pb}`);
      if (panelDigest(ctx.panel) !== panelDigest(panel)) return fail("WRONG_PANEL", { notes }, "the panel definition handed over is not the one in the signed envelope");
    }
  } else {
    const pb = refusePanel(ctx.panel);
    if (pb) return fail("MALFORMED", { notes }, `panel definition: ${pb}`);
    panel = ctx.panel as PanelDef;
    notes.push("panel definition not signed: its digest is the only pin");
  }

  const opened = openEnvelope(envelope);
  if ("refused" in opened) return fail("MALFORMED", { notes }, opened.refused);
  const { body, statement: st } = opened;
  const sigs = (envelope as { signatures: Sig[] }).signatures;
  const payloadType = (envelope as { payloadType: string }).payloadType;

  const good = sigs.filter((s) => signatureHolds(payloadType, body, s));
  if (good.length === 0) return fail("BAD_SIGNATURE", { notes }, "no signature verifies over the payload");
  const base: Partial<Result> = { signatureValid: true, labSays: st.lab.name, ladderShiftMilli: st.ladderShiftMilli, notes };

  const listed = good.filter((s) => ctx.trust.entries.some((e) => e.signer === s.signer));
  if (listed.length === 0) return fail("UNKNOWN_KEY", base, "signed, but by no key on this verifier's list: the lab's identity is not established");

  // Two times, two jobs. `issuedAt` (the lab's own word) picks which window of the key applies, as
  // SPEC 7.3 says: the key valid at the attestation's issuedAt. A record anchored late, after the
  // lab retired the key, is therefore still checked against the key it was signed under. The anchor
  // (a date the verifier checked itself) decides only the compromise question, and bounds issuedAt:
  // a statement cannot have been written after the anchor that already holds it.
  const issuedMs = Date.parse(st.issuedAt);
  base.times = { issuedAt: st.issuedAt, ...(ctx.anchoredAt === undefined ? {} : { anchoredAt: ctx.anchoredAt }) };
  if (anchorMs !== undefined && anchorMs < issuedMs) return fail("TIME_CONFLICT", base, `the record was anchored (${ctx.anchoredAt}) before the lab says it issued it (${st.issuedAt})`);
  // A statement dated after the verifier's own clock (beyond a small skew) was not written yet.
  if (issuedMs > asOfMs + CLOCK_SKEW_SECONDS * 1000) return fail("TIME_CONFLICT", base, `the lab says it issued this at ${st.issuedAt}, after the verifier's clock (${ctx.asOf}) by more than ${CLOCK_SKEW_SECONDS} seconds`);
  if (anchorMs === undefined) notes.push("not anchored: the date is the lab's own issuedAt");
  const day = st.issuedAt.slice(0, 10);

  const usable = listed.filter((s) => {
    const e = keyAt(ctx.trust.entries, s.signer, day);
    return e !== undefined && inWindow(e, day);
  });
  if (usable.length === 0) {
    const e = keyAt(ctx.trust.entries, listed[0].signer, day) as KeyEntry;
    base.listedAs = e.name;
    return fail("KEY_NOT_VALID_AT_TIME", base, `the key's listed validity (${e.validFrom} to ${e.validUntil ?? "no end"}) does not cover ${day}, the day the lab says it issued this`);
  }
  // A key marked compromised needs an anchor from before the compromise: without one the date is
  // only the lab's word, which is exactly what a holder of a stolen key can write. Any one listed
  // key that passes is enough.
  let chosen: { s: Sig; e: KeyEntry } | undefined;
  let why = "";
  for (const s of usable) {
    const e = keyAt(ctx.trust.entries, s.signer, day) as KeyEntry;
    // Compromise is a fact about the key: the earliest compromisedFrom of ANY entry for it counts, not only the entry that covers this day.
    const cf = compromisedFromOf(ctx.trust.entries, s.signer);
    if (cf === undefined) {
      chosen = { s, e };
      break;
    }
    if (anchorMs === undefined) why ||= `the key is listed as compromised from ${cf}; with no anchor this record's date is only the lab's own word`;
    else if (anchorMs >= Date.parse(cf)) why ||= `the key is listed as compromised from ${cf}; this record is not shown to be older`;
    else {
      chosen = { s, e };
      notes.push(`the key was listed as compromised from ${cf}; this record is anchored before that`);
      break;
    }
  }
  if (!chosen) {
    base.listedAs = (keyAt(ctx.trust.entries, usable[0].signer, day) as KeyEntry).name;
    return fail("SUSPECT_KEY", base, why);
  }
  base.listedAs = chosen.e.name;
  // An anchor long after the key's window ended says nothing about when the statement was written:
  // a retired key that leaked (and was never marked compromised) could sign a backdated statement
  // and have it dated late. Such an anchor counts as no anchor, and the report says so.
  if (anchorMs !== undefined && chosen.e.validUntil !== undefined && anchorMs > Date.parse(`${chosen.e.validUntil}T00:00:00Z`) + (1 + ANCHOR_GRACE_DAYS) * 86400000)
    notes.push(`the anchor (${ctx.anchoredAt}) is more than ${ANCHOR_GRACE_DAYS} days after the key's last day (${chosen.e.validUntil}): it does not show when the statement was written, so the date is only the lab's own issuedAt`);

  if (panel.status !== "adopted") notes.push(`panel status is "${panel.status}", not adopted: the panel's numbers are provisional and VALID says nothing about them`);
  const dgst = panelDigest(panel);
  const want = ctx.expectPanel ?? { id: panel.id, version: panel.version, digest: dgst };
  if (st.panel.id !== want.id || st.panel.version !== want.version || st.panel.digest !== want.digest || st.panel.digest !== dgst)
    return fail("WRONG_PANEL", base, "the record is not on the panel (id, version, digest) the verifier needs, or the definition does not match its digest");

  // Checks that need no private copy: the statement must make sense on this panel.
  if (st.present > panel.loci.length) return fail("COUNT_MISMATCH", base, `the statement says ${st.present} loci were called; the panel has ${panel.loci.length}`);
  if (st.alleleBinding && st.alleleBinding.loci !== panel.loci.length) return fail("BINDING_MISMATCH", base, "the binding covers a different number of loci than the panel");

  if (st.ladderShiftMilli > panel.maxShiftMilli) return fail("LADDER_SHIFT", base, `the lab says the ladder ran ${st.ladderShiftMilli} thousandths of a base from nominal; the panel allows ${panel.maxShiftMilli}`);

  // Tie the statement to a record. Without this a statement is a bearer item.
  if (ctx.expectSubject !== undefined && st.subject !== ctx.expectSubject) return fail("RECORD_MISMATCH", base, "the statement's subject is not the record the verifier is looking at");
  if (ctx.expectCommitment !== undefined && commitmentFromStatement(panel, st) !== ctx.expectCommitment) return fail("RECORD_MISMATCH", base, "the record commitment this statement makes is not the one found on the ledger");
  if (ctx.expectSubject === undefined && ctx.expectCommitment === undefined) notes.push("statement not tied to a record: neither expectSubject nor expectCommitment was given, so anyone holding this file can present it");

  if (st.validUntil !== undefined && asOfMs > Date.parse(st.validUntil)) return fail("EXPIRED", base, `the lab's statement ended ${st.validUntil}`);

  if (revoked === undefined) notes.push("revocation not checked");
  else if (revoked.has(st.rid)) return fail("REVOKED", base, "the lab lists this record as revoked");

  // Replacement is named in the statement but not followed: that needs the lab's later statements.
  if (st.replaces?.reason === "retraction") return fail("RETRACTION", base, `this statement is the lab's withdrawal of result ${st.replaces.result}, not a result`);
  if (st.replaces) {
    base.replaces = { result: st.replaces.result, reason: st.replaces.reason };
    notes.push(`this statement says it replaces result ${st.replaces.result} (${st.replaces.reason}); not checked against that record`);
  }
  notes.push("replacement not checked: a later statement from the lab may replace this one");

  if (ctx.copy !== undefined) {
    const shape = refuseCopyShape(ctx.copy);
    if (shape) return fail("MALFORMED", base, `private copy: ${shape}`);
    const c = ctx.copy;
    const bad = refuseValues(panel, c.values);
    if (bad) return fail("ROOT_MISMATCH", base, `private copy: ${bad}`);
    if (rootOf(panel, c.values, c.privateSalt).root !== st.fieldSetRoot) return fail("ROOT_MISMATCH", base, "the private copy does not make the signed field-set root");
    if (c.values.filter((v) => v !== null).length !== st.present) return fail("COUNT_MISMATCH", base, "the number of loci called is not the signed number");
    if (st.alleleBinding) {
      const b = hex(bindingOf(packAlleles(c.values, st.alleleBinding.alleleBits), Uint8Array.from(Buffer.from(c.bindingSalt, "hex"))));
      if (b !== st.alleleBinding.binding) return fail("BINDING_MISMATCH", base, "the private copy does not make the signed allele binding");
    }
  }
  return { ...base, code: "VALID", ok: true, signatureValid: true, notes } as Result;
};
