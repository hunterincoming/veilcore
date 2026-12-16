// Made-up example data: a 16-locus SSR panel form and three plants. Not real genotypes,
// not any real variety, not adopted by any body.
// SPDX-License-Identifier: Apache-2.0

import { createHash } from "node:crypto";
import { type FieldSchema, type FieldSetFile, sealFieldSetFile } from "../../../contract/src/field-schema.ts";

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

const file = (label: string, loci: (string | null)[]): FieldSetFile => ({
  schema: PANEL_SCHEMA,
  values: loci.map((l) => (l === null ? null : { text: l })),
  fieldSecret: secret(`${label}:fields`),
  jsonDigest: secret(`${label}:json`),
});

/** The registered (reference) variety, sealed by a lab. */
export const reference = (): FieldSetFile => file("reference", REFERENCE_LOCI);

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
