// Made-up example data: a 16-locus SSR panel form and three plants. Not real genotypes,
// not any real variety, not adopted by any body.
// SPDX-License-Identifier: Apache-2.0

import { createHash } from "node:crypto";
import { type FieldSchema, type FieldSetFile, sealFieldSetFile } from "../../../contract/src/field-schema.ts";
import type { Comparison } from "./compare-circuit.ts";
import { type BindingStatement, bindingOf, bindingRecordFile, lociOf, packAlleles } from "./binding.ts";
import { newIdentity } from "./identity.ts";
import { type LabProof, type Point, type Signature, keyId, proofOf } from "./lab-check.ts";
import { type CompareRequest, REQUEST_TYPE } from "./request.ts";

export const PANEL_SCHEMA: FieldSchema = {
  id: "veilcore/research/example-ssr-panel-16/v0",
  title:
    "EXAMPLE ONLY, research: 16 SSR loci for a plant, each an allele pair written smaller first. " +
    "Not adopted by any body; a real form names the crop and panel and takes its threshold from published guidance.",
  slots: Array.from({ length: 16 }, (_, i) => ({
    slot: i,
    path: `fields.loci[${i}]`,
    type: "text" as const,
    format: "allele-pair" as const,
    comparable: true,
  })),
  k: 2,
};

const REFERENCE_LOCI = [
  "233/233", "180/184", "201/201", "155/159", "312/318", "140/140", "222/226", "199/199",
  "260/264", "175/175", "290/290", "133/137", "148/152", "301/301", "210/214", "187/191",
];

const secret = (label: string): string => createHash("sha256").update(`example:${label}`).digest("hex");

export const file = (label: string, loci: (string | null)[]): FieldSetFile => ({
  schema: PANEL_SCHEMA,
  values: loci.map((l) => (l === null ? null : { text: l })),
  fieldSecret: secret(`${label}:fields`),
  jsonDigest: secret(`${label}:json`),
});

/** The registered (reference) variety, sealed by a lab. */
export const reference = (): FieldSetFile => file("reference", REFERENCE_LOCI);
export const referenceLoci = (): string[] => REFERENCE_LOCI.slice();

/** A different plant: 4 loci differ from the reference. */
export const distinctCandidate = (): FieldSetFile => {
  const l = REFERENCE_LOCI.slice();
  l[1] = "180/188";
  l[4] = "314/318";
  l[9] = "171/175";
  l[13] = "297/301";
  return file("distinct-candidate", l);
};

/** The same genotype as the reference, sealed separately (a clone tested again). */
export const sameCandidate = (): FieldSetFile => file("same-candidate", REFERENCE_LOCI);

/** One locus differs and one failed to amplify (absent: never counted as a difference). */
export const nearCandidate = (): FieldSetFile => {
  const l: (string | null)[] = REFERENCE_LOCI.slice();
  l[6] = "222/230";
  l[11] = null;
  return file("near-candidate", l);
};

export const commitmentHex = (f: FieldSetFile): string =>
  Buffer.from(sealFieldSetFile(f).commitment).toString("hex");

/** Two made-up identities for the examples, fresh each run. */
export const EXAMPLE_KEYS = { reference: newIdentity(), candidate: newIdentity() };

/** A request naming these two records (made-up requester). */
export const requestFor = (
  ref: FieldSetFile,
  cand: FieldSetFile,
  comparison: Comparison,
  extra: Partial<CompareRequest> = {},
): CompareRequest => ({
  type: REQUEST_TYPE,
  reference: commitmentHex(ref),
  candidate: commitmentHex(cand),
  schemaId: Buffer.from(sealFieldSetFile(ref).schemaId).toString("hex"),
  comparison,
  minPresent: 12,
  binding: "leaves",
  firstLook: "candidate",
  referenceKey: EXAMPLE_KEYS.reference.publicKey,
  candidateKey: EXAMPLE_KEYS.candidate.publicKey,
  requester: "EXAMPLE examining office (made up)",
  nonce: secret(`request:${commitmentHex(ref)}:${commitmentHex(cand)}:${JSON.stringify(comparison)}`),
  ...extra,
});

type Attest = { sign: (secret: bigint, record: Uint8Array) => Signature; keyOf: (secret: bigint) => Point };

/** A made-up laboratory key for the examples. Not a real key; derived from a public label. */
export const exampleLab = (attest: Attest, label = "example laboratory") => {
  const secretScalar = (BigInt(`0x${secret(`lab:${label}`)}`) % (2n ** 250n)) + 1n;
  const key = attest.keyOf(secretScalar);
  const sign = (f: FieldSetFile): LabProof => proofOf(key, attest.sign(secretScalar, sealFieldSetFile(f).commitment));
  return {
    id: keyId(key),
    sign,
    /** What the lab hands the holder besides the marker record: a binding record, signed, and its salt. */
    bind: (f: FieldSetFile, alleleBits = 10) => {
      const sealed = sealFieldSetFile(f);
      const loci = lociOf(f);
      const salt = Buffer.from(secret(`binding-salt:${commitmentHex(f)}`), "hex").subarray(0, 15);
      const statement: BindingStatement = {
        loci: loci.length,
        alleleBits,
        record: commitmentHex(f),
        binding: Buffer.from(bindingOf(packAlleles(loci, { loci: loci.length, alleleBits }), salt)).toString("hex"),
        schemaId: Buffer.from(sealed.schemaId).toString("hex"),
      };
      const fieldSecret = secret(`binding-record:${commitmentHex(f)}`);
      return { statement, fieldSecret, salt: salt.toString("hex"), labProof: sign(bindingRecordFile(statement, fieldSecret)) };
    },
  };
};
