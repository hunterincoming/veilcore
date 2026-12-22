// How a verifier checks a marker-panel record. Everything here needs only SHA-256, Ed25519 and the
// canonical serialisation: no VeilCore server, no network. Revocation is the one optional lookup,
// and a verifier that does not make it says so.
//
// The verifier brings its own key list (trust.ts). Nothing here says which laboratories are real.
// SPDX-License-Identifier: Apache-2.0

import { bindingOf, packAlleles } from "./binding.ts";
import { openEnvelope, signatureHolds } from "./envelope.ts";
import { type PanelDef, panelDigest, refusePanel } from "./panel.ts";
import { type PrivateCopy, refuseValues, rootOf } from "./record.ts";
import type { KeyEntry, TrustList } from "./trust.ts";
import { refuseTrustList } from "./trust.ts";
import { hex } from "./util.ts";

export type Code =
  | "VALID"
  | "MALFORMED"
  | "BAD_SIGNATURE"
  | "UNKNOWN_KEY"
  | "KEY_NOT_VALID_AT_TIME"
  | "SUSPECT_KEY"
  | "WRONG_PANEL"
  | "EXPIRED"
  | "REVOKED"
  | "ROOT_MISMATCH"
  | "COUNT_MISMATCH"
  | "BINDING_MISMATCH";

export type Context = {
  /** The verifier's own list of laboratory keys. */
  trust: TrustList;
  /** The panel definition, obtained from its publisher (or kept by the holder). Its digest is recomputed here. */
  panel: PanelDef;
  /** When the verifier requires one exact panel, id, version and digest. Optional. */
  expectPanel?: { id: string; version: string; digest: string };
  /** The verifier's clock: a UTC instant. */
  asOf: string;
  /** When the record was dated (an anchor the verifier checked itself). Optional. Without it the lab's own `issuedAt` is all there is. */
  anchoredAt?: string;
  /** The `rid`s the lab lists as revoked, if the verifier fetched them. Undefined means not checked. */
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
  /** The time the key and compromise checks used, and where it came from. */
  effective?: { instant: string; from: "anchor" | "issuedAt" };
  notes: string[];
  detail?: string;
};

const fail = (code: Code, base: Partial<Result>, detail?: string): Result => ({ ...base, code, ok: false, signatureValid: base.signatureValid ?? false, notes: base.notes ?? [], ...(detail ? { detail } : {}) });

const keyAt = (entries: KeyEntry[], signer: string, day: string): KeyEntry | undefined => {
  const mine = entries.filter((e) => e.signer === signer);
  return mine.find((e) => e.validFrom <= day && (e.validUntil === undefined || day <= e.validUntil)) ?? mine[0];
};

export const verifyRecord = (envelope: unknown, ctx: Context): Result => {
  const notes: string[] = [];
  const listBad = refuseTrustList(ctx.trust);
  if (listBad) return fail("MALFORMED", { notes }, `key list: ${listBad}`);
  const panelBad = refusePanel(ctx.panel);
  if (panelBad) return fail("MALFORMED", { notes }, `panel definition: ${panelBad}`);

  const opened = openEnvelope(envelope);
  if ("refused" in opened) return fail("MALFORMED", { notes }, opened.refused);
  const { body, statement: st } = opened;
  const sigs = (envelope as { signatures: { scheme: "ed25519"; signer: string; sig: string }[] }).signatures;
  const payloadType = (envelope as { payloadType: string }).payloadType;

  const good = sigs.filter((s) => signatureHolds(payloadType, body, s));
  if (good.length === 0) return fail("BAD_SIGNATURE", { notes }, "no signature verifies over the payload");
  const base: Partial<Result> = { signatureValid: true, labSays: st.lab.name, notes };

  const listed = good.filter((s) => ctx.trust.entries.some((e) => e.signer === s.signer));
  if (listed.length === 0) return fail("UNKNOWN_KEY", base, "signed, but by no key on this verifier's list: the lab's identity is not established");

  // Which time do the key checks use? The anchor if the verifier has one: a statement cannot have
  // been made later than it was dated. Otherwise the lab's own claim of when it issued.
  const effective = ctx.anchoredAt !== undefined ? { instant: ctx.anchoredAt, from: "anchor" as const } : { instant: st.issuedAt, from: "issuedAt" as const };
  base.effective = effective;
  if (effective.from === "issuedAt") notes.push("not anchored: the time used for key checks is the lab's own issuedAt");
  const day = effective.instant.slice(0, 10);

  // A signer on the list whose key is valid at that time; failing that, report the first listed one.
  const usable = listed.find((s) => {
    const e = keyAt(ctx.trust.entries, s.signer, day);
    return e && e.validFrom <= day && (e.validUntil === undefined || day <= e.validUntil);
  });
  const chosen = usable ?? listed[0];
  const entry = keyAt(ctx.trust.entries, chosen.signer, day) as KeyEntry;
  base.listedAs = entry.name;
  if (!usable) return fail("KEY_NOT_VALID_AT_TIME", base, `the key's listed validity (${entry.validFrom} to ${entry.validUntil ?? "no end"}) does not cover ${day}`);
  if (entry.status === "compromised" && entry.compromisedFrom !== undefined) {
    if (effective.instant >= entry.compromisedFrom) return fail("SUSPECT_KEY", base, `the key is listed as compromised from ${entry.compromisedFrom}; this record is not shown to be older`);
    notes.push(`the key was listed as compromised from ${entry.compromisedFrom}; this record is dated before that`);
  }

  const dgst = panelDigest(ctx.panel);
  const want = ctx.expectPanel ?? { id: ctx.panel.id, version: ctx.panel.version, digest: dgst };
  if (st.panel.id !== want.id || st.panel.version !== want.version || st.panel.digest !== want.digest || st.panel.digest !== dgst)
    return fail("WRONG_PANEL", base, "the record is not on the panel (id, version, digest) the verifier needs, or the definition does not match its digest");

  if (st.validUntil !== undefined && ctx.asOf > st.validUntil) return fail("EXPIRED", base, `the lab's statement ended ${st.validUntil}`);

  if (ctx.revoked === undefined) notes.push("revocation not checked");
  else if (ctx.revoked.has(st.rid)) return fail("REVOKED", base, "the lab lists this record as revoked");

  if (ctx.copy) {
    const c = ctx.copy;
    const bad = refuseValues(ctx.panel, c.values);
    if (bad) return fail("ROOT_MISMATCH", base, `private copy: ${bad}`);
    if (rootOf(ctx.panel, c.values, c.privateSalt).root !== st.fieldSetRoot) return fail("ROOT_MISMATCH", base, "the private copy does not make the signed field-set root");
    if (c.values.filter((v) => v !== null).length !== st.present) return fail("COUNT_MISMATCH", base, "the number of loci called is not the signed number");
    if (st.alleleBinding) {
      if (st.alleleBinding.loci !== ctx.panel.loci.length) return fail("BINDING_MISMATCH", base, "the binding covers a different number of loci than the panel");
      const b = hex(bindingOf(packAlleles(c.values, st.alleleBinding.alleleBits), Uint8Array.from(Buffer.from(c.bindingSalt, "hex"))));
      if (b !== st.alleleBinding.binding) return fail("BINDING_MISMATCH", base, "the private copy does not make the signed allele binding");
    }
  }
  return { ...base, code: "VALID", ok: true, signatureValid: true, notes } as Result;
};
