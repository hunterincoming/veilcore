// How a verifier checks a marker-panel record. Everything here needs only SHA-256, Ed25519 and the
// canonical serialisation: no VeilCore server, no network. Revocation is the one optional lookup,
// and a verifier that does not make it says so.
//
// The verifier brings its own key list (trust.ts). Nothing here says which laboratories are real.
// A record is tied to a dated ledger record only through the record commitment, which needs the record's
// nonce (alone, `recordNonce`, or inside the whole private copy, `copy`): an anchor date is used only when that tie was checked.
// SPDX-License-Identifier: Apache-2.0

import { bindingOf, packAlleles } from "./binding.ts";
import { openEnvelope, openPanelEnvelope, signatureHolds } from "./envelope.ts";
import { type PanelDef, PANEL_PAYLOAD_TYPE, panelDigest, refusePanel } from "./panel.ts";
import { type PrivateCopy, commitmentFromNonce, commitmentOf, refuseCopyShape, refuseValues, rootOf } from "./record.ts";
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
  | "RECORD_MISMATCH"
  | "TOO_FEW_LABS";

export type Context = {
  /** The verifier's own list of laboratory keys. */
  trust: TrustList;
  /** The panel definition, obtained from its publisher (or kept by the holder). Its digest is recomputed here. Optional when `panelEnvelope` is given. */
  panel?: PanelDef;
  /** The panel definition as its owner signed it (a DSSE envelope, `signPanel`). When given, the definition is read from it and its signature is checked. */
  panelEnvelope?: unknown;
  /** The panel owner's public key (64 hex). Only with `panelEnvelope`: the envelope must then be signed by this key. Given without a signed definition it is refused (a pin that could be ignored silently is worse than none). */
  panelOwner?: string;
  /** When the verifier requires one exact panel, id, version and digest. Optional. This digest, obtained out of band, is the pin; a signature on the definition shows who published it, not that the verifier should accept it. */
  expectPanel?: { id: string; version: string; digest: string };
  /** The proof code of the record the verifier is looking at (64 hex). When given, the statement's `subject` must be it. Optional. */
  expectSubject?: string;
  /**
   * The record commitment (SPEC 4.5) the verifier found on the ledger for this marker-panel record (64 hex).
   * The commitment cannot be made from the statement and the panel (it holds the record's nonce, which no statement
   * carries). It is checked when the verifier is given the nonce (`recordNonce`: the statement, the panel and the nonce
   * make it, no genotype needed) or the whole private copy (`copy`, which holds the nonce): it must equal
   * this commitment, else RECORD_MISMATCH. Given with neither it is reported as not checked.
   * It is also what `anchoredAt` hangs on: an anchor is used only when this check was made and passed.
   */
  expectCommitment?: string;
  /**
   * The record's nonce (64 lowercase hex), given INSTEAD of the private copy to check `expectCommitment`: the commitment
   * is computed from the statement, the panel and this nonce, so the genotype and the salts stay with the holder.
   * The cost: the check then shows that the presenter holds the nonce (which SPEC 11.11 and 8.1 share with every
   * recipient of the record's committed fields, and which a laboratory that sealed the record drew itself) and this
   * statement, not that they hold the genotype. Refused with `copy` (the copy has the nonce already) and without `expectCommitment`.
   */
  recordNonce?: string;
  /** The verifier's clock: an RFC 3339 date-time with an offset. Required. */
  asOf: string;
  /**
   * When the record named by `expectCommitment` was dated on the ledger (an anchor the verifier checked itself):
   * an RFC 3339 date-time. It is the anchor OF THAT COMMITMENT. Without `expectCommitment` checked against the
   * private copy it is ignored (an anchor of some other record says nothing about this statement) and the
   * report says so. When used it decides the compromise check and bounds `issuedAt`; it never picks the key's window.
   */
  anchoredAt?: string;
  /**
   * The `rid`s each lab lists as revoked, if the verifier fetched them: a map from the lab's public key (64 lowercase hex)
   * to the `rid`s that key's own list holds (case is ignored). A list counts only for records signed by its own key,
   * so one lab's list cannot revoke another lab's record. A key with no entry was not checked. Undefined means nothing was checked.
   */
  revoked?: ReadonlyMap<string, ReadonlySet<string>>;
  /** The holder's private copy, when the verifier is shown it. */
  copy?: PrivateCopy;
  /** How many distinct labs (as the verifier's own list names them, one name per lab) must each have a standing signature. Default 1, at most 4. */
  minLabs?: number;
};

/** One listed key that signed the statement, and what became of it. */
export type SignerReport = {
  signer: string;
  /** The name from the verifier's own list. */
  listedAs: string;
  /** `counts`: its signature holds, its key was valid on the day, not suspect, not revoked by its own list. */
  status: "counts" | "key-not-valid-at-time" | "suspect-key" | "revoked";
};

/** Which dates the checks used and which were trusted. Present on every result once a statement was read. */
export type DateEvidence = {
  /** The lab's own claim of when it wrote the statement. It chose the key's window (SPEC 7.3) and is never evidence by itself. */
  labClaimedIssuedAt: string;
  /** The day of `issuedAt` that chose the key's window. */
  keyWindowDay: string;
  anchor: {
    /** `none`: no anchor was given. `ignored`: given, not used (see `ignoredBecause`). `used`: given, tied to the record by the commitment, and used. */
    status: "none" | "ignored" | "used";
    given?: string;
    ignoredBecause?: string;
    /** Used, and more than 30 days after the key's last day: it shows the record existed by then and no more. */
    late?: boolean;
  };
  /** Set only when an anchor was used: the record is shown to have existed by this instant. The only date in this report that is not the lab's word. */
  existedBy?: string;
  /** The earliest `compromisedFrom` of any entry for the signing key, if the list has one. */
  keyCompromisedFrom?: string;
};

export type Result = {
  code: Code;
  /** True only for VALID. */
  ok: boolean;
  /** A signature on the payload verified (with any key), whatever else is wrong. */
  signatureValid: boolean;
  /** The name from the verifier's own list, never the lab's. The first signer that counts. */
  listedAs?: string;
  /** Every listed key whose signature holds, and what became of each. `ok` needs `minLabs` distinct labs among those that count. */
  signers?: SignerReport[];
  /** The lab's own description of itself, from the signed statement. Not verified. */
  labSays?: string;
  /** The largest ladder shift the lab says this run had, in thousandths of a base (the lab's word, bounded by the panel's `maxShiftMilli`). */
  ladderShiftMilli?: number;
  /** The raw-run-file digest the lab named, if any. Not checked against any file. */
  rawDataDigest?: string;
  /** Which instants the checks used, which were trusted, and what became of the anchor. */
  dateEvidence?: DateEvidence;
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
  let revoked: Map<string, Set<string>> | undefined;
  if (ctx.revoked !== undefined) {
    if (!(ctx.revoked instanceof Map)) return fail("MALFORMED", { notes }, "context: revoked is a map from a lab's public key to the set of rids that key's list holds");
    revoked = new Map();
    for (const [key, rids] of ctx.revoked) {
      if (typeof key !== "string" || !HEX32.test(key)) return fail("MALFORMED", { notes }, "context: a revocation list is named by its lab's public key, 64 lowercase hex characters");
      if (!(rids instanceof Set)) return fail("MALFORMED", { notes }, "context: a revocation list is a set of rids");
      const mine = new Set<string>();
      for (const r of rids) {
        if (typeof r !== "string" || !/^[0-9a-fA-F]{32}$/.test(r)) return fail("MALFORMED", { notes }, "context: a revoked rid is 32 hex characters");
        mine.add(r.toLowerCase());
      }
      revoked.set(key, mine);
    }
  }
  for (const k of ["expectSubject", "expectCommitment", "recordNonce"] as const)
    if (ctx[k] !== undefined && (typeof ctx[k] !== "string" || !HEX32.test(ctx[k] as string))) return fail("MALFORMED", { notes }, `context: ${k} is 64 lowercase hex characters`);
  if (ctx.recordNonce !== undefined) {
    if (ctx.expectCommitment === undefined) return fail("MALFORMED", { notes }, "context: recordNonce is given without expectCommitment, so it would be ignored: refused");
    if (ctx.copy !== undefined) return fail("MALFORMED", { notes }, "context: give the nonce or the private copy, not both (the copy holds the nonce)");
  }
  if (ctx.panelOwner !== undefined) {
    if (typeof ctx.panelOwner !== "string" || !HEX32.test(ctx.panelOwner)) return fail("MALFORMED", { notes }, "context: panelOwner is 64 lowercase hex characters");
    if (ctx.panelEnvelope === undefined) return fail("MALFORMED", { notes }, "context: panelOwner is given but the panel definition is not signed (no panelEnvelope): the owner pin cannot be checked, so it is refused rather than ignored");
  }
  const minLabs = ctx.minLabs ?? 1;
  if (!Number.isInteger(minLabs) || minLabs < 1 || minLabs > 4) return fail("MALFORMED", { notes }, "context: minLabs is a whole number from 1 to 4");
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
  const report: SignerReport[] = [];
  const base: Partial<Result> = { signatureValid: true, labSays: st.lab.name, ladderShiftMilli: st.ladderShiftMilli, ...(st.rawDataDigest === undefined ? {} : { rawDataDigest: st.rawDataDigest }), signers: report, notes };

  // One entry per listed key, whatever the number of its signatures.
  const listed: Sig[] = [];
  for (const s of good) if (ctx.trust.entries.some((e) => e.signer === s.signer) && !listed.some((x) => x.signer === s.signer)) listed.push(s);
  if (listed.length === 0) return fail("UNKNOWN_KEY", base, "signed, but by no key on this verifier's list: the lab's identity is not established");

  // Is the record the one the verifier names? The commitment can be made only with the record's nonce, so it is
  // checked only when the nonce or the private copy is shown. This comes first because an
  // anchor date is used only when the record it dates is shown to be this statement's.
  const dgst = panelDigest(panel);
  const onPanel = st.panel.id === panel.id && st.panel.version === panel.version && st.panel.digest === dgst;
  let commitmentTie: "not-asked" | "unopened" | "matches" | "differs" = "not-asked";
  let tiedByNonceAlone = false;
  if (ctx.expectCommitment !== undefined) {
    commitmentTie = "unopened";
    if (ctx.copy !== undefined && onPanel && refuseCopyShape(ctx.copy) === undefined && refuseValues(panel, ctx.copy.values) === undefined)
      commitmentTie = commitmentOf(panel, ctx.copy, st) === ctx.expectCommitment ? "matches" : "differs";
    else if (ctx.recordNonce !== undefined && onPanel) {
      commitmentTie = commitmentFromNonce(panel, st, ctx.recordNonce) === ctx.expectCommitment ? "matches" : "differs";
      tiedByNonceAlone = true;
    }
  }

  // Two times, two jobs. `issuedAt` (the lab's own word) picks which window of the key applies, as
  // SPEC 7.3 says: the key valid at the attestation's issuedAt. A record anchored late, after the
  // lab retired the key, is therefore still checked against the key it was signed under. The anchor
  // (a date the verifier checked itself, of THIS record) decides only the compromise question, and bounds
  // issuedAt: a statement cannot have been written after the anchor that already holds it.
  const issuedMs = Date.parse(st.issuedAt);
  const day = st.issuedAt.slice(0, 10);
  const evidence: DateEvidence = { labClaimedIssuedAt: st.issuedAt, keyWindowDay: day, anchor: { status: "none" } };
  base.dateEvidence = evidence;
  let usedAnchorMs: number | undefined;
  if (ctx.anchoredAt !== undefined && anchorMs !== undefined) {
    if (commitmentTie === "matches") {
      usedAnchorMs = anchorMs;
      evidence.anchor = { status: "used", given: ctx.anchoredAt };
      evidence.existedBy = ctx.anchoredAt;
    } else {
      const because =
        commitmentTie === "not-asked"
          ? "no expectCommitment was given: an anchor is of a record, and the verifier did not say which"
          : commitmentTie === "unopened"
            ? "expectCommitment was given but neither the record's nonce nor a private copy usable on this panel was, and the commitment can be made only from the nonce"
            : "the commitment the nonce or private copy makes is not expectCommitment";
      evidence.anchor = { status: "ignored", given: ctx.anchoredAt, ignoredBecause: because };
    }
  }
  // The anchor and the lab's clock are two clocks: the same skew is allowed here as for a statement dated after the verifier's.
  if (usedAnchorMs !== undefined && usedAnchorMs + CLOCK_SKEW_SECONDS * 1000 < issuedMs) {
    notes.push(`anchored: the record existed by ${ctx.anchoredAt}`);
    return fail("TIME_CONFLICT", base, `the record was anchored (${ctx.anchoredAt}) more than ${CLOCK_SKEW_SECONDS} seconds before the lab says it issued it (${st.issuedAt})`);
  }
  // A statement dated after the verifier's own clock (beyond a small skew) was not written yet.
  if (issuedMs > asOfMs + CLOCK_SKEW_SECONDS * 1000) return fail("TIME_CONFLICT", base, `the lab says it issued this at ${st.issuedAt}, after the verifier's clock (${ctx.asOf}) by more than ${CLOCK_SKEW_SECONDS} seconds`);

  // Which listed keys count: window on the day of issuedAt, then the compromise check.
  let why = "";
  const counting: { s: Sig; e: KeyEntry }[] = [];
  let anyInWindow = false;
  let compromiseNote = "";
  for (const s of listed) {
    const e = keyAt(ctx.trust.entries, s.signer, day) as KeyEntry;
    if (!inWindow(e, day)) {
      report.push({ signer: s.signer, listedAs: e.name, status: "key-not-valid-at-time" });
      continue;
    }
    anyInWindow = true;
    // Compromise is a fact about the key: the earliest compromisedFrom of ANY entry for it counts, not only the entry that covers this day.
    const cf = compromisedFromOf(ctx.trust.entries, s.signer);
    if (cf !== undefined) evidence.keyCompromisedFrom = evidence.keyCompromisedFrom === undefined || Date.parse(cf) < Date.parse(evidence.keyCompromisedFrom) ? cf : evidence.keyCompromisedFrom;
    if (cf === undefined) counting.push({ s, e });
    else if (usedAnchorMs === undefined) {
      why ||= `the key is listed as compromised from ${cf}; with no usable anchor this record's date is only the lab's own word`;
      report.push({ signer: s.signer, listedAs: e.name, status: "suspect-key" });
      continue;
    } else if (usedAnchorMs >= Date.parse(cf)) {
      why ||= `the key is listed as compromised from ${cf}; this record is not shown to be older`;
      report.push({ signer: s.signer, listedAs: e.name, status: "suspect-key" });
      continue;
    } else {
      counting.push({ s, e });
      compromiseNote ||= `the key was listed as compromised from ${cf}; this record is shown to have existed before that (the compromise date is the list owner's claim)`;
    }
    report.push({ signer: s.signer, listedAs: e.name, status: "counts" });
  }
  if (counting.length === 0) {
    if (!anyInWindow) {
      const e = keyAt(ctx.trust.entries, listed[0].signer, day) as KeyEntry;
      base.listedAs = e.name;
      return fail("KEY_NOT_VALID_AT_TIME", base, `the key's listed validity (${e.validFrom} to ${e.validUntil ?? "no end"}) does not cover ${day}, the day the lab says it issued this`);
    }
    base.listedAs = report[0].listedAs;
    return fail("SUSPECT_KEY", base, why);
  }
  base.listedAs = counting[0].e.name;
  // With more than one counting lab, "late" is judged against the EARLIEST key end among them: the anchor is
  // late if it is late for any one of them (it says nothing about when that lab's own date was written), so
  // the warning does not depend on the order of the list or of the signers.
  const ends = counting.map((c) => c.e.validUntil).filter((u): u is string => u !== undefined).sort();
  const lastDay = ends[0];

  // The anchor, in one place, so the notes and `dateEvidence` agree. An anchor long after the key's last day
  // shows the record existed by then and nothing about when it was written: a retired key that leaked unmarked
  // could have signed a backdated statement in the gap. It is still a fact that the record existed by then, so a
  // compromise listed LATER than the anchor is still cleared by it (the list owner's date is the claim being relied on).
  if (evidence.anchor.status === "used" && lastDay !== undefined && (usedAnchorMs as number) > Date.parse(`${lastDay}T00:00:00Z`) + (1 + ANCHOR_GRACE_DAYS) * 86400000) evidence.anchor.late = true;
  if (evidence.anchor.status === "none") notes.push("not anchored: the date is the lab's own issuedAt");
  else if (evidence.anchor.status === "ignored") notes.push(`anchoredAt ignored: ${evidence.anchor.ignoredBecause}; the date is the lab's own issuedAt`);
  else {
    notes.push(`anchored: the record existed by ${ctx.anchoredAt}`);
    if (evidence.anchor.late) notes.push(`the anchor (${ctx.anchoredAt}) is more than ${ANCHOR_GRACE_DAYS} days after the key's last day (${lastDay}): it shows only that the record existed by then, not that it was written when the lab says; that date is still only the lab's own issuedAt`);
  }
  if (compromiseNote) notes.push(compromiseNote);

  // A retraction is a withdrawal, not a result. It is reported before anything about the panel, which it does not use.
  if (st.replaces?.reason === "retraction") return fail("RETRACTION", base, `this statement is the lab's withdrawal of result ${st.replaces.result}, not a result`);

  if (panel.status !== "adopted") notes.push(`panel status is "${panel.status}", not adopted: the panel's numbers are provisional and VALID says nothing about them`);
  const want = ctx.expectPanel ?? { id: panel.id, version: panel.version, digest: dgst };
  if (st.panel.id !== want.id || st.panel.version !== want.version || st.panel.digest !== want.digest || st.panel.digest !== dgst)
    return fail("WRONG_PANEL", base, "the record is not on the panel (id, version, digest) the verifier needs, or the definition does not match its digest");

  // Checks that need no private copy: the statement must make sense on this panel.
  if (st.present > panel.loci.length) return fail("COUNT_MISMATCH", base, `the statement says ${st.present} loci were called; the panel has ${panel.loci.length}`);
  if (st.alleleBinding && st.alleleBinding.loci !== panel.loci.length) return fail("BINDING_MISMATCH", base, "the binding covers a different number of loci than the panel");

  if (st.ladderShiftMilli > panel.maxShiftMilli) return fail("LADDER_SHIFT", base, `the lab says the ladder ran ${st.ladderShiftMilli} thousandths of a base from the expected sizes; the panel allows ${panel.maxShiftMilli}`);

  // Tie the statement to a record. Without this a statement is a bearer item.
  if (ctx.expectSubject !== undefined && st.subject !== ctx.expectSubject) return fail("RECORD_MISMATCH", base, "the statement's subject is not the record the verifier is looking at");
  if (commitmentTie === "differs") return fail("RECORD_MISMATCH", base, "the commitment the nonce (or private copy) and this statement make is not the one found on the ledger");
  if (commitmentTie === "unopened") notes.push("expectCommitment not checked: the commitment can be made only with the record's nonce (alone, or in the private copy), and none usable was shown");
  if (commitmentTie === "matches" && tiedByNonceAlone) notes.push("tied by the record's nonce alone: this shows the presenter holds the nonce and this statement, not the genotype (SPEC 11.11 and 8.1 share the nonce with every recipient of the committed fields)");
  if (ctx.expectSubject === undefined && commitmentTie !== "matches") notes.push("statement not tied to a record: neither expectSubject nor a checked expectCommitment was given, so anyone holding this file can present it");

  if (st.validUntil !== undefined && asOfMs > Date.parse(st.validUntil)) return fail("EXPIRED", base, `the lab's statement ended ${st.validUntil}`);

  // Revocation: a lab's list revokes only records its own key signed.
  let standing = counting;
  if (revoked === undefined) notes.push("revocation not checked");
  else {
    const lists = counting.filter((c) => revoked.has(c.s.signer));
    if (lists.length === 0) notes.push("revocation not checked for the key that signed: the lists given belong to other keys");
    else {
      const gone = new Set(lists.filter((c) => (revoked.get(c.s.signer) as Set<string>).has(st.rid)).map((c) => c.s.signer));
      for (const r of report) if (gone.has(r.signer)) r.status = "revoked";
      standing = counting.filter((c) => !gone.has(c.s.signer));
      if (standing.length === 0) return fail("REVOKED", base, "the lab lists this record as revoked");
      if (lists.length < counting.length) notes.push("revocation not checked for every key that signed");
    }
  }
  base.listedAs = standing[0].e.name;
  const labs = new Set(standing.map((c) => c.e.name));
  if (labs.size < minLabs) return fail("TOO_FEW_LABS", base, `${labs.size} lab(s) as this list names them have a signature that stands; the verifier requires ${minLabs}`);

  // Replacement is named in the statement but not followed: that needs the lab's later statements.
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
