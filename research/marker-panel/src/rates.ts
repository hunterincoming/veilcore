// The arithmetic behind the example numbers in docs/marker-panel-v1.md section 2.4. It is a model
// with stated assumptions, not a measurement. Every input is an argument, so a lab's real replicate
// counts can replace the literature figures without changing the code.
// SPDX-License-Identifier: Apache-2.0

const choose = (n: number, k: number): number => {
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r;
};

/** P(X <= k) for X ~ Binomial(n, p). */
export const binomCdf = (n: number, p: number, k: number): number => {
  let s = 0;
  for (let i = 0; i <= Math.min(k, n); i++) s += choose(n, i) * p ** i * (1 - p) ** (n - i);
  return s;
};

/** Chance a locus differs between two runs of the SAME plant when each run calls a locus wrong with chance `e`, independently. */
export const sameLocusDiffers = (e: number): number => 1 - (1 - e) ** 2;

/** Chance a true "same" pair is told "not same": more than `maxDiffering` of `present` loci differ. */
export const falseNotSame = (e: number, present: number, maxDiffering: number): number => 1 - binomCdf(present, sameLocusDiffers(e), maxDiffering);

/** Chance a pair is told "same" when each locus is equal with chance `q` (different plants): at most `maxDiffering` of `present` loci differ. */
export const falseSame = (q: number, present: number, maxDiffering: number): number => binomCdf(present, 1 - q, maxDiffering);

/** Chance a true "same" pair is told "not different"... the mirror: a same plant reaching `minDiffering` differing loci by error alone. */
export const falseDifferent = (e: number, present: number, minDiffering: number): number => 1 - binomCdf(present, sameLocusDiffers(e), minDiffering - 1);

/** Chance a different pair is told "not different" (fewer than `minDiffering` loci differ). */
export const missedDifferent = (q: number, present: number, minDiffering: number): number => binomCdf(present, 1 - q, minDiffering - 1);

/** Chance that at least `minPresent` of `loci` are present on both sides when each side drops a locus with chance `d`. */
export const enoughPresent = (d: number, loci: number, minPresent: number): number => 1 - binomCdf(loci, (1 - d) ** 2, minPresent - 1);
