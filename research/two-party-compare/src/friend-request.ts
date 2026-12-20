// How the two sides of `veilcore-demo compare` build the same request from the two offers
// and the question, and the CHECK CODE two people read to each other to notice a swapped offer.
// RESEARCH DEMO. Not audited.
// SPDX-License-Identifier: Apache-2.0

import { createHash } from "node:crypto";
import { canonicalise } from "../../../contract/src/field-schema.ts";
import type { Comparison } from "./compare-circuit.ts";
import { type CompareRequest, REQUEST_TYPE, requestHash } from "./request.ts";

export type OfferParts = { record: string; key: string; schemaId: string };

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

/** The request both sides build from the two offers and the question. Same on both sides. */
export const buildRequest = (own: OfferParts, theirs: OfferParts, comparison: Comparison, minPresent: number): CompareRequest => {
  const [ref, cand] = own.key < theirs.key ? [own, theirs] : [theirs, own];
  return {
    type: REQUEST_TYPE,
    reference: ref.record,
    candidate: cand.record,
    schemaId: own.schemaId,
    comparison,
    minPresent,
    binding: "lab-binding/v1",
    firstLook: "candidate",
    referenceKey: ref.key,
    candidateKey: cand.key,
    requester: "veilcore-demo (two parties; self-stated, not checked)",
    nonce: sha(canonicalise({ ref: ref.record, cand: cand.record, rk: ref.key, ck: cand.key, comparison, minPresent })),
  };
};

/** The old check code, kept only so a test can show the swap that beat it: 32 bits. */
export const oldCheckCode = (r: CompareRequest): string => requestHash(r).slice(0, 8);

/** Bits in the check code people read out. */
export const CHECK_CODE_BITS = 128;

/**
 * The check code: a hash over the whole request (both offers' record commitments and keys,
 * the question and the panel), 128 bits, in eight groups of four hex characters. Someone who
 * swaps the two offer codes and wants both people to read out the same code has to search
 * for fake offers whose codes collide: about 2^64 tries at 128 bits (2^48 at the 96 bits of
 * the version before; a funded attacker could do 2^48 in days on one graphics card, 2^64 is
 * months on a thousand of them; the first 32-bit code took about 55,000 tries, ten seconds).
 * The first six groups are the old 96-bit code, so a side still on the 96-bit version sees
 * the same first six groups. It protects against that attacker, not against one who also
 * controls the voice or video call where the code is read out, and it checks the two
 * requests are alike, not who is on the other end.
 */
export const checkCodeOf = (r: CompareRequest): string => {
  const h = sha(`veilcore two-party check code v1\n${requestHash(r)}`).slice(0, CHECK_CODE_BITS / 4);
  return h.match(/.{4}/g)!.join("-");
};
