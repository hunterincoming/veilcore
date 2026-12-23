// The statement a laboratory signs: what it did (panel, method, dates), about which record, and
// commitments to the result. It holds no allele, no sample name and no accession number.
// SPDX-License-Identifier: Apache-2.0

import { canonicalise } from "../../../contract/src/field-schema.ts";
import { HEX32, cat, hex, isDate, isInstant, isOneLine, sha256, utf8 } from "./util.ts";

export const STATEMENT_FORMAT = "veilcore/marker-panel/v1";
export const PAYLOAD_TYPE = "application/vnd.veilcore.marker-panel.v1+json";
export const BINDING_MODE = "lab-binding/v1";

export type Statement = {
  format: typeof STATEMENT_FORMAT;
  panel: { id: string; version: string; digest: string };
  /** What the laboratory calls itself. Inside the signature, as SPEC 7 says; who it is comes from the verifier's key list. */
  lab: { name: string; accreditation?: string };
  /** The proof code of the VeilCore record the sender named for the sample. The sender's word, not the lab's finding. */
  subject: string;
  /** Salted commitment to the sample id and the lab's accession number. See `sampleCommit`. */
  sample: { commit: string };
  method: { id: string; version: string };
  tested: string;
  issuedAt: string;
  validUntil?: string;
  /** How many of the panel's loci were called. */
  present: number;
  /**
   * The largest distance, in thousandths of a base, between a ladder peak and its bin's expected size,
   * over the loci called in this run (`ladderShiftMilli` in panel.ts). The lab's own measurement: a
   * verifier cannot recompute it, but can see it and refuse a record whose number is above the panel's
   * `maxShiftMilli`.
   */
  ladderShiftMilli: number;
  /** The SPEC 4.5 field-set root of the record that holds the allele pairs. */
  fieldSetRoot: string;
  /** For the two-party comparison engine: a salted hash of the packed alleles. Optional. */
  alleleBinding?: { mode: typeof BINDING_MODE; alleleBits: 10; loci: number; binding: string };
  /** A random identifier the lab lists if it revokes this record. 16 bytes, 32 hex characters. */
  rid: string;
  /**
   * Optional. SHA-256 of the raw run file as the lab's instrument wrote it (for example the `.fsa` file of the sample, or the
   * run's export), 64 hex characters. It fixes WHICH file the lab says its calls came from, at signing time. It does not
   * show that the calls follow from that file (re-analysis by a person with the file and the method is the only check), nor
   * that the file came from this sample. Two statements that name one digest were made from one file.
   */
  rawDataDigest?: string;
  qc?: { name: string; value: string }[];
  replaces?: { result: string; reason: "re-test" | "correction" | "retraction" };
};

const KEYS = ["format", "panel", "lab", "subject", "sample", "method", "tested", "issuedAt", "validUntil", "present", "ladderShiftMilli", "fieldSetRoot", "alleleBinding", "rid", "rawDataDigest", "qc", "replaces"];
const REQUIRED = ["format", "panel", "lab", "subject", "sample", "method", "tested", "issuedAt", "present", "ladderShiftMilli", "fieldSetRoot", "rid"];

const exact = (o: unknown, required: string[], optional: string[] = []): o is Record<string, unknown> => {
  if (!o || typeof o !== "object" || Array.isArray(o)) return false;
  const k = Object.keys(o);
  return required.every((r) => k.includes(r)) && k.every((x) => required.includes(x) || optional.includes(x));
};

/** Why this statement is refused, or undefined. Never normalises: a statement is in its form or it is refused. */
export const refuseStatement = (s: unknown): string | undefined => {
  if (!exact(s, REQUIRED, KEYS.filter((k) => !REQUIRED.includes(k)))) return "a statement has its published fields, no others";
  if (s.format !== STATEMENT_FORMAT) return "not a marker-panel/v1 statement";
  const panel = s.panel;
  if (!exact(panel, ["id", "version", "digest"]) || !isOneLine(panel.id, 120) || !isOneLine(panel.version, 120) || typeof panel.digest !== "string" || !HEX32.test(panel.digest)) return "panel is { id, version, digest }";
  const lab = s.lab;
  if (!exact(lab, ["name"], ["accreditation"]) || !isOneLine(lab.name) || (lab.accreditation !== undefined && !isOneLine(lab.accreditation))) return "lab is { name, accreditation? }, one line each";
  if (typeof s.subject !== "string" || !HEX32.test(s.subject)) return "subject is a proof code: 64 lowercase hex characters";
  if (!exact(s.sample, ["commit"]) || typeof (s.sample as { commit: unknown }).commit !== "string" || !HEX32.test((s.sample as { commit: string }).commit)) return "sample is { commit } with 64 lowercase hex characters";
  const m = s.method;
  if (!exact(m, ["id", "version"]) || !isOneLine(m.id) || !isOneLine(m.version)) return "method is { id, version }, one line each";
  if (!isDate(s.tested)) return "tested is a real date, YYYY-MM-DD";
  if (!isInstant(s.issuedAt)) return "issuedAt is a UTC instant, YYYY-MM-DDTHH:MM:SSZ";
  if (s.validUntil !== undefined && (!isInstant(s.validUntil) || s.validUntil <= (s.issuedAt as string))) return "validUntil is a UTC instant after issuedAt";
  if ((s.tested as string) > (s.issuedAt as string).slice(0, 10)) return "tested is not after issuedAt";
  if (!Number.isInteger(s.present) || (s.present as number) < 0 || (s.present as number) > 16) return "present is a whole number from 0 to 16";
  if (!Number.isInteger(s.ladderShiftMilli) || (s.ladderShiftMilli as number) < 0 || (s.ladderShiftMilli as number) > 100000) return "ladderShiftMilli is a whole number of thousandths of a base, 0 to 100000";
  if (typeof s.fieldSetRoot !== "string" || !HEX32.test(s.fieldSetRoot)) return "fieldSetRoot is 64 lowercase hex characters";
  if (typeof s.rid !== "string" || !/^[0-9a-f]{32}$/.test(s.rid)) return "rid is 32 lowercase hex characters";
  if (s.rawDataDigest !== undefined && (typeof s.rawDataDigest !== "string" || !HEX32.test(s.rawDataDigest))) return "rawDataDigest is 64 lowercase hex characters, or left out";
  const b = s.alleleBinding;
  if (b !== undefined) {
    if (!exact(b, ["mode", "alleleBits", "loci", "binding"]) || b.mode !== BINDING_MODE || b.alleleBits !== 10 || !Number.isInteger(b.loci) || (b.loci as number) < 1 || (b.loci as number) > 16 || typeof b.binding !== "string" || !HEX32.test(b.binding))
      return "alleleBinding is { mode: lab-binding/v1, alleleBits: 10, loci, binding }";
  }
  const q = s.qc;
  if (q !== undefined) {
    if (!Array.isArray(q) || q.length < 1 || q.length > 12) return "qc is 1 to 12 entries, or left out";
    const names = new Set<string>();
    for (const e of q) {
      if (!exact(e, ["name", "value"]) || !isOneLine(e.name, 60) || !isOneLine(e.value, 60) || names.has(e.name as string)) return "each qc entry is { name, value }, one line of at most 60 characters, names not repeated";
      names.add(e.name as string);
    }
  }
  const r = s.replaces;
  if (r !== undefined && (!exact(r, ["result", "reason"]) || typeof r.result !== "string" || !HEX32.test(r.result) || !["re-test", "correction", "retraction"].includes(r.reason as string)))
    return "replaces is { result: a record code, reason: re-test, correction or retraction }";
  return undefined;
};

/** The statement's canonical bytes (SPEC 4.4). These are what is signed and what the record's file entry hashes. */
export const statementBytes = (s: Statement): Uint8Array => {
  const why = refuseStatement(s);
  if (why) throw new Error(`statement refused: ${why}`);
  return utf8(canonicalise(s));
};

export const statementDigest = (s: Statement): string => hex(sha256(statementBytes(s)));

/**
 * The salted commitment to a sample: SHA-256("veilcore:marker-panel:v1:sample" 0x00 salt 0x00
 * sampleId 0x00 accession). The salt is 32 bytes the lab and the holder keep. A holder who must show
 * the laboratory's own records which sample this was opens it by giving the salt, the id and the
 * accession; nobody else can test a guess.
 */
export const sampleCommit = (salt: Uint8Array, sampleId: string, accession: string): string => {
  if (salt.length !== 32) throw new Error("a sample salt is 32 bytes");
  if (!isOneLine(sampleId) || !isOneLine(accession)) throw new Error("sampleId and accession are one line each");
  return hex(sha256(cat(utf8("veilcore:marker-panel:v1:sample"), new Uint8Array([0]), salt, new Uint8Array([0]), utf8(sampleId), new Uint8Array([0]), utf8(accession))));
};
