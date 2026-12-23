// How a laboratory makes a marker-panel record: the private copy the holder keeps (allele pairs and
// salts), the statement the lab signs, and the SPEC 4.5 record commitment the on-chain claims
// and the lab's claims signature name.
//
// REDUCED COMMITTED JSON. A real record is a document record (SPEC 11.11) with the statement's
// hash as its one file entry, the way 11.12 binds a lab result. This code commits a reduced
// object holding only what the binding needs (type, schema, root, the record's nonce, the file
// entry), so the construction can be tested without the whole document profile. A conforming
// record uses the full document record (docs/marker-panel-v1.md section 1.7 says what that needs).
//
// THE NONCE. It is drawn by whoever seals the record (SPEC 11.11 says the `holder` "holds and seals it"). If the holder
// seals, the holder draws it; if a laboratory seals the record, as SPEC 11.12 has the laboratory sign the commitment,
// the laboratory draws it and also knows the values and salts. The commitment needs only the statement, the panel and the nonce
// (`commitmentFromNonce`): not the values, not the salts. So the nonce is not a secret from anyone it was shared with:
// SPEC 11.11 and 8.1 give the committed fields, nonce included, to a recipient of an evidence bundle, a `#d=` link or an
// `integrity` grant.
// SPDX-License-Identifier: Apache-2.0

import { canonicalise, fieldSchemaId, sealFieldSetFile, type FieldSetFile, type TypedSlotValue } from "../../../contract/src/field-schema.ts";
import { recordOf } from "../../../contract/src/fields.ts";
import { bindingOf, packAlleles } from "./binding.ts";
import { signStatement, type Envelope } from "./envelope.ts";
import { type PanelDef, panelDigest, schemaOf } from "./panel.ts";
import { type Statement, STATEMENT_FORMAT, BINDING_MODE, sampleCommit, statementBytes, statementDigest } from "./statement.ts";
import { fromHex, hex, sha256, utf8 } from "./util.ts";

/** What the holder keeps, and shows no one but the comparison engine on their own computer (the nonce alone may be shown to tie a record to its anchor, see `commitmentFromNonce`). */
export type PrivateCopy = {
  /** One allele pair per locus of the panel, in slot order; null where the locus was not called. */
  values: (string | null)[];
  /** The SPEC 4.5 field secret (64 hex characters). Never in a statement, never shared. */
  privateSalt: string;
  /** The 15-byte binding salt (30 hex characters). */
  bindingSalt: string;
  /** 32 bytes (64 hex) that open `sample.commit` together with the sample id and accession. */
  sampleSalt: string;
  /**
   * 32 random bytes (64 hex): the `nonce` every document record carries (SPEC 11.11, section 4.3), here in the committed
   * JSON. Drawn by whoever seals the record: the holder, or the laboratory if it seals (then the laboratory also knows the
   * values and salts, and could anchor the record first). It makes the commitment impossible to compute from the public
   * statement and the panel alone. It is NOT a secret from whoever it was shared with: SPEC 11.11 shares the committed
   * fields, nonce included, with a recipient of an evidence bundle, a `#d=` link or an `integrity` grant. Never in a statement.
   */
  recordNonce: string;
};

/** Why these allele pairs are not a valid result on this panel, or undefined. */
export const refuseValues = (panel: PanelDef, values: readonly (string | null)[]): string | undefined => {
  if (values.length !== panel.loci.length) return "one value per locus of the panel";
  for (const [i, v] of values.entries()) {
    if (v === null) continue;
    const m = /^([1-9][0-9]{0,3})\/([1-9][0-9]{0,3})$/.exec(v);
    if (!m) return `locus ${panel.loci[i].name}: not an allele pair in canonical form`;
    const [a, b] = [Number(m[1]), Number(m[2])];
    if (a > b) return `locus ${panel.loci[i].name}: smaller allele first`;
    const names = panel.loci[i].bins.map((x) => x.name);
    if (!names.includes(a) || !names.includes(b)) return `locus ${panel.loci[i].name}: an allele is not a bin of the panel's ladder`;
  }
  return undefined;
};

/** Why a private copy is not the shape of one (before any of it is used), or undefined. Never throws. */
export const refuseCopyShape = (c: unknown): string | undefined => {
  if (!c || typeof c !== "object" || Array.isArray(c)) return "a private copy is an object";
  const x = c as Record<string, unknown>;
  if (Object.keys(x).sort().join(",") !== "bindingSalt,privateSalt,recordNonce,sampleSalt,values") return "a private copy has values, privateSalt, bindingSalt, sampleSalt and recordNonce";
  if (!Array.isArray(x.values) || x.values.some((v) => v !== null && typeof v !== "string")) return "values is a list of allele-pair text or null";
  if (typeof x.privateSalt !== "string" || !/^[0-9a-f]{64}$/.test(x.privateSalt)) return "privateSalt is 64 lowercase hex characters";
  if (typeof x.bindingSalt !== "string" || !/^[0-9a-f]{30}$/.test(x.bindingSalt)) return "bindingSalt is 30 lowercase hex characters (15 bytes)";
  if (typeof x.sampleSalt !== "string" || !/^[0-9a-f]{64}$/.test(x.sampleSalt)) return "sampleSalt is 64 lowercase hex characters";
  if (typeof x.recordNonce !== "string" || !/^[0-9a-f]{64}$/.test(x.recordNonce)) return "recordNonce is 64 lowercase hex characters";
  return undefined;
};

/** A field set always has 16 slots (SPEC 4.5): a panel of fewer loci leaves the rest absent. */
const typed = (values: readonly (string | null)[]): TypedSlotValue[] => Array.from({ length: 16 }, (_, i) => (values[i] === undefined || values[i] === null ? null : { text: values[i] as string }));

/** The record JSON this reference commits (reduced; see the file header). */
export const committedRecord = (schemaIdHex: string, fieldSetRoot: string, statement: Statement, recordNonce: string) => {
  const bytes = statementBytes(statement);
  return {
    type: "marker-panel-record",
    fieldSchema: schemaIdHex,
    fieldSetRoot,
    nonce: recordNonce,
    files: [{ name: "marker-panel.json", sha256: hex(sha256(bytes)), size: bytes.length }],
  };
};

/** The field-set root of these values on this panel, and the schema id. The root does not depend on the record JSON. */
export const rootOf = (panel: PanelDef, values: readonly (string | null)[], privateSalt: string) => {
  const sealed = sealFieldSetFile({ schema: schemaOf(panel), values: typed(values), fieldSecret: privateSalt, jsonDigest: "00".repeat(32) });
  return { root: hex(sealed.setRoot), schemaId: hex(sealed.schemaId) };
};

/**
 * The record commitment from the statement, the panel and the record's nonce ALONE: no values, no salts. The statement
 * already holds `fieldSetRoot`, and the committed record holds only that root, the schema id (from the panel), the statement's
 * hash and size, and the nonce. So whoever holds the statement, the panel and the nonce can compute it without learning a
 * genotype, and whoever lacks the nonce cannot. It is the same number `commitmentOf` makes from a whole private copy
 * (a test checks that), computed here without the sealing code so the two are independent derivations.
 */
export const commitmentFromNonce = (panel: PanelDef, statement: Statement, recordNonce: string): string => {
  const schemaId = hex(fieldSchemaId(schemaOf(panel)));
  const jsonDigest = sha256(utf8(canonicalise(committedRecord(schemaId, statement.fieldSetRoot, statement, recordNonce))));
  return hex(recordOf(fromHex(statement.fieldSetRoot), jsonDigest));
};

/** The record commitment: what a claim names and what the lab signs on the ledger side (SPEC 4.5). */
export const commitmentOf = (panel: PanelDef, copy: PrivateCopy, statement: Statement): string => {
  const { root, schemaId } = rootOf(panel, copy.values, copy.privateSalt);
  const jsonDigest = hex(sha256(utf8(canonicalise(committedRecord(schemaId, root, statement, copy.recordNonce)))));
  const file: FieldSetFile = { schema: schemaOf(panel), values: typed(copy.values), fieldSecret: copy.privateSalt, jsonDigest };
  return hex(sealFieldSetFile(file).commitment);
};

export type IssueArgs = {
  panel: PanelDef;
  values: (string | null)[];
  lab: { name: string; accreditation?: string; seed: Uint8Array };
  subject: string;
  sampleId: string;
  accession: string;
  method: { id: string; version: string };
  tested: string;
  issuedAt: string;
  validUntil?: string;
  rid: string;
  /** Optional: SHA-256 of the raw run file, 64 hex (see `Statement.rawDataDigest`). */
  rawDataDigest?: string;
  /** The largest ladder shift of the run, from `ladderShiftMilli` in panel.ts. */
  ladderShiftMilli: number;
  qc?: { name: string; value: string }[];
  replaces?: Statement["replaces"];
  withBinding?: boolean;
  /** Test only: a laboratory that signs a binding over a different number of loci than the panel has. */
  bindingLoci?: number;
  /** Test only: a laboratory that signs a wrong `present` count, to show the verifier catches it. */
  presentOverride?: number;
  /** Test only: allele pairs the binding is computed from, when they are not the pairs in the field set. */
  bindingValues?: (string | null)[];
  /** Salts, 64 / 30 / 64 hex characters. A real lab draws them from a secure generator; the vectors derive them from labels. */
  privateSalt: string;
  bindingSalt: string;
  sampleSalt: string;
  /** 32 bytes, 64 hex: the record's nonce, drawn by whoever seals the record (see `PrivateCopy.recordNonce`). */
  recordNonce: string;
};

export type Issued = { envelope: Envelope; statement: Statement; copy: PrivateCopy; commitment: string; statementDigest: string };

export const issueRecord = (a: IssueArgs): Issued => {
  const bad = refuseValues(a.panel, a.values);
  if (bad) throw new Error(`result refused: ${bad}`);
  const { root } = rootOf(a.panel, a.values, a.privateSalt);
  const statement: Statement = {
    format: STATEMENT_FORMAT,
    panel: { id: a.panel.id, version: a.panel.version, digest: panelDigest(a.panel) },
    lab: a.lab.accreditation === undefined ? { name: a.lab.name } : { name: a.lab.name, accreditation: a.lab.accreditation },
    subject: a.subject,
    sample: { commit: sampleCommit(Uint8Array.from(Buffer.from(a.sampleSalt, "hex")), a.sampleId, a.accession) },
    method: a.method,
    tested: a.tested,
    issuedAt: a.issuedAt,
    ...(a.validUntil === undefined ? {} : { validUntil: a.validUntil }),
    present: a.presentOverride ?? a.values.filter((v) => v !== null).length,
    ladderShiftMilli: a.ladderShiftMilli,
    fieldSetRoot: root,
    ...(a.withBinding === false
      ? {}
      : {
          alleleBinding: {
            mode: BINDING_MODE,
            alleleBits: 10 as const,
            loci: a.bindingLoci ?? a.panel.loci.length,
            binding: hex(bindingOf(packAlleles(a.bindingValues ?? a.values), Uint8Array.from(Buffer.from(a.bindingSalt, "hex")))),
          },
        }),
    rid: a.rid,
    ...(a.rawDataDigest === undefined ? {} : { rawDataDigest: a.rawDataDigest }),
    ...(a.qc === undefined ? {} : { qc: a.qc }),
    ...(a.replaces === undefined ? {} : { replaces: a.replaces }),
  };
  const copy: PrivateCopy = { values: a.values, privateSalt: a.privateSalt, bindingSalt: a.bindingSalt, sampleSalt: a.sampleSalt, recordNonce: a.recordNonce };
  return {
    envelope: signStatement(statement, a.lab.seed),
    statement,
    copy,
    commitment: commitmentOf(a.panel, copy, statement),
    statementDigest: statementDigest(statement),
  };
};
