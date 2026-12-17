// A lighter way to tie a side's input to its record: the laboratory that sealed the record
// also signs a SECOND, compact commitment to the same markers, and the joint computation
// checks the values against that one instead of against the record's 16 leaves.
//
//   binding = SHA-256(packed alleles || 15-byte salt)
//
// "Packed alleles": each locus is its two allele sizes, `alleleBits` bits each, smaller
// first, an absent locus all zero. With 10-bit alleles (sizes 1 to 1023) 16 loci are 40
// bytes, and with the salt the whole message is 55 bytes: ONE SHA-256 block, against the 16
// blocks the leaves need.
//
// The laboratory publishes the binding in a small "binding record" (an ordinary sealed field
// set naming the marker record, the binding and the form) and signs it with the SAME key it
// signed the marker record with. No contract change: it is one more signed record.
//
// WHAT THIS COSTS. The check is no longer against the record's own leaves. It rests on the
// laboratory having computed the binding from the same markers it sealed. The laboratory is
// already trusted for the markers themselves, so this adds no new party, but it is one more
// thing that laboratory must do right, and it only works for records whose laboratory issued
// a binding record. Records without one use the leaves (16 hashes a side).
// SPDX-License-Identifier: Apache-2.0

import { createHash } from "node:crypto";
import { type FieldSchema, type FieldSetFile, type TypedSlotValue, sealFieldSetFile } from "../../../contract/src/field-schema.ts";

export const BINDING_MODE = "lab-binding/v1";
export const SALT_BYTES = 15;

export type BindingParams = { loci: number; alleleBits: number };

export const packedBytes = (p: BindingParams): number => Math.ceil((p.loci * 2 * p.alleleBits) / 8);

/** Pack allele pairs ("a/b", smaller first; null for an absent locus) into bytes, bits least significant first. */
export const packAlleles = (loci: (string | null)[], p: BindingParams): Uint8Array => {
  if (loci.length !== p.loci) throw new Error(`this form has ${p.loci} loci`);
  const out = new Uint8Array(packedBytes(p));
  let bit = 0;
  const put = (v: number) => {
    for (let k = 0; k < p.alleleBits; k++, bit++) if ((v >> k) & 1) out[bit >> 3] |= 1 << (bit & 7);
  };
  for (const l of loci) {
    if (l === null) {
      put(0);
      put(0);
      continue;
    }
    const m = /^([1-9][0-9]{0,8})\/([1-9][0-9]{0,8})$/.exec(l);
    if (!m) throw new Error(`not an allele pair of two sizes above zero: ${JSON.stringify(l)}`);
    const [a, b] = [Number(m[1]), Number(m[2])];
    if (a > b) throw new Error("an allele pair is written smaller first");
    if (b >= 2 ** p.alleleBits) throw new Error(`allele size ${b} does not fit in ${p.alleleBits} bits`);
    put(a);
    put(b);
  }
  return out;
};

/** The allele pairs of a marker record's comparable slots, from its private field-set file. */
export const lociOf = (f: FieldSetFile): (string | null)[] =>
  f.schema.slots
    .filter((s) => s.comparable)
    .sort((a, b) => a.slot - b.slot)
    .map((s) => {
      if (s.format !== "allele-pair") throw new Error("a binding covers allele-pair slots only");
      const v: TypedSlotValue = f.values[s.slot];
      return v === null ? null : (v as { text: string }).text;
    });

export const bindingOf = (packed: Uint8Array, salt: Uint8Array): Uint8Array => {
  if (salt.length !== SALT_BYTES) throw new Error("a binding salt is 15 bytes");
  return new Uint8Array(createHash("sha256").update(packed).update(salt).digest());
};

export const BINDING_SCHEMA: FieldSchema = {
  id: "veilcore/research/two-party-binding/v0",
  title:
    "RESEARCH, not adopted. A laboratory's compact commitment to the markers of one record it sealed, " +
    "for two-party comparison. Slot 0: bits per allele. Slot 1: number of loci. Slot 2: the marker " +
    "record's commitment. Slot 3: SHA-256(packed alleles || 15-byte salt). Slot 4: the marker form's " +
    "schema id. All three as lowercase hex. The laboratory signs this record with the key it signed " +
    "the marker record with. It holds no marker.",
  slots: [
    { slot: 0, path: "binding.alleleBits", type: "uint", scale: 1, comparable: true },
    { slot: 1, path: "binding.loci", type: "uint", scale: 1 },
    { slot: 2, path: "binding.record", type: "text" },
    { slot: 3, path: "binding.commitment", type: "text" },
    { slot: 4, path: "binding.schema", type: "text" },
  ],
  k: 1,
};

/** What a binding record says, in the clear. It can be shown to anyone. */
export type BindingStatement = BindingParams & { record: string; binding: string; schemaId: string };

/** The binding record as a field-set file (no marker in it; the salt is NOT in it). */
export const bindingRecordFile = (s: BindingStatement, fieldSecret: string): FieldSetFile => ({
  schema: BINDING_SCHEMA,
  values: [
    { uint: String(s.alleleBits) },
    { uint: String(s.loci) },
    { text: s.record },
    { text: s.binding },
    { text: s.schemaId },
    ...Array<TypedSlotValue>(11).fill(null),
  ],
  fieldSecret,
  jsonDigest: createHash("sha256").update(`{"type":"${BINDING_SCHEMA.id}","record":"${s.record}"}`).digest("hex"),
});

const HEX32 = /^[0-9a-f]{64}$/;

/** Read a binding record someone sent: its statement and its commitment, or why it is refused. */
export const readBindingRecord = (
  sent: unknown,
): { statement: BindingStatement; commitment: Uint8Array } | { refused: string } => {
  const q = sent as { statement?: Record<string, unknown>; fieldSecret?: unknown } | null;
  const st = q?.statement;
  if (!st || typeof st !== "object" || typeof q?.fieldSecret !== "string" || !HEX32.test(q.fieldSecret))
    return { refused: "the binding record is malformed" };
  for (const k of ["record", "binding", "schemaId"])
    if (typeof st[k] !== "string" || !HEX32.test(st[k] as string)) return { refused: "the binding record is malformed" };
  const { loci, alleleBits } = st as { loci: unknown; alleleBits: unknown };
  if (!Number.isInteger(loci) || (loci as number) < 1 || (loci as number) > 16) return { refused: "the binding record is malformed" };
  if (alleleBits !== 10 && alleleBits !== 16) return { refused: "a binding uses 10 or 16 bits per allele" };
  const statement: BindingStatement = {
    loci: loci as number,
    alleleBits: alleleBits as number,
    record: st.record as string,
    binding: st.binding as string,
    schemaId: st.schemaId as string,
  };
  return { statement, commitment: sealFieldSetFile(bindingRecordFile(statement, q.fieldSecret)).commitment };
};
