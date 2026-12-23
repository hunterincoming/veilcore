// The compact commitment the two-party comparison engine checks a side's private input against:
// SHA-256(packed alleles || 15-byte salt), one SHA-256 block. Same construction as the research
// prototype's lab-binding/v1 (file src/binding.ts on the unmerged branch research/two-party-compare, not on main), written again here and
// cross-checked against it by hand (see the README). Here the lab puts it in the signed statement
// instead of in a second signed record.
// SPDX-License-Identifier: Apache-2.0

import { sha256, cat } from "./util.ts";

export const SALT_BYTES = 15;

/** Pack allele pairs ("a/b", smaller first; null for a locus not called) into bytes, `bits` per allele, least significant bit first. An absent locus is all zero. */
export const packAlleles = (pairs: readonly (string | null)[], bits = 10): Uint8Array => {
  const out = new Uint8Array(Math.ceil((pairs.length * 2 * bits) / 8));
  let bit = 0;
  const put = (v: number) => {
    for (let k = 0; k < bits; k++, bit++) if ((v >> k) & 1) out[bit >> 3] |= 1 << (bit & 7);
  };
  for (const p of pairs) {
    if (p === null) {
      put(0);
      put(0);
      continue;
    }
    const m = /^([1-9][0-9]{0,8})\/([1-9][0-9]{0,8})$/.exec(p);
    if (!m) throw new Error(`not an allele pair of two sizes above zero: ${JSON.stringify(p)}`);
    const [a, b] = [Number(m[1]), Number(m[2])];
    if (a > b) throw new Error("an allele pair is written smaller first");
    if (b >= 2 ** bits) throw new Error(`allele code ${b} does not fit in ${bits} bits`);
    put(a);
    put(b);
  }
  return out;
};

export const bindingOf = (packed: Uint8Array, salt: Uint8Array): Uint8Array => {
  if (salt.length !== SALT_BYTES) throw new Error("a binding salt is 15 bytes");
  return sha256(cat(packed, salt));
};
