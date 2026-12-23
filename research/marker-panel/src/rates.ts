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

// --- absence: the steering attack and the cost of the half-difference rule (rules.ts) ---

/** P(X = k) for X ~ Binomial(n, p). */
export const binomPmf = (n: number, p: number, k: number): number => choose(n, k) * p ** k * (1 - p) ** (n - k);

/**
 * Chance a pair of DIFFERENT records is told "same" when the party who controls the records hides every locus
 * where they differ, up to `loci - minPresent` of them (degrading or mixing a sample so a locus is dropped). A locus
 * differs with chance `1 - q`. `absentHalves` is what a locus that is not present in both costs, in halves of a
 * difference: 0 is the first draft's rule (nothing), 1 is the rule of rules.ts (half a difference), 2 would be a whole one.
 *
 * It does not matter whether the hidden locus is hidden in one record or in both: under the rule of rules.ts every locus not
 * present in both costs the same, so a seller who controls both records (the mother's and the clone's) gets the numbers of
 * one who controls one. Under the PREVIOUS draft's rule (only a locus on one side cost anything, a locus absent from both was
 * free) that seller got the `absentHalves = 0` numbers, whatever the cost of a one-sided locus. `loci` is the panel's loci,
 * all otherwise present on both sides.
 */
export const steeredFalseSame = (q: number, loci: number, minPresent: number, maxDiffering: number, absentHalves: 0 | 1 | 2): number => {
  let total = 0;
  for (let d = 0; d <= loci; d++) {
    const hidden = Math.min(d, loci - minPresent);
    const differing = d - hidden;
    const cost = 2 * differing + absentHalves * hidden;
    if (cost <= 2 * maxDiffering) total += binomPmf(loci, 1 - q, d);
  }
  return total;
};

/**
 * Chance a pair of records of the SAME plant is not told "same" (NO or NO_RESULT) when each locus of each
 * run is miscalled with chance `e` (so the two runs differ at a locus with chance 1 - (1 - e)^2) and
 * drops out of each run with chance `dropout`, independently. A locus not present in both costs `absentHalves`
 * halves (one-sided and absent-from-both alike). Exact, by counting over the loci.
 */
export const falseNotSameWithDropout = (e: number, dropout: number, loci: number, minPresent: number, maxDiffering: number, absentHalves: 0 | 1 | 2): number => {
  const both = (1 - dropout) ** 2;
  const differ = sameLocusDiffers(e);
  // state[present][differing] after some loci; a locus that is not present in both is absent, however that came about
  let state = new Map<string, number>([["0,0", 1]]);
  for (let i = 0; i < loci; i++) {
    const next = new Map<string, number>();
    const add = (k: string, pr: number) => next.set(k, (next.get(k) ?? 0) + pr);
    for (const [k, pr] of state) {
      const [p, d] = k.split(",").map(Number);
      add(`${p},${d}`, pr * (1 - both));
      add(`${p + 1},${d}`, pr * both * (1 - differ));
      add(`${p + 1},${d + 1}`, pr * both * differ);
    }
    state = next;
  }
  let yes = 0;
  for (const [k, pr] of state) {
    const [p, d] = k.split(",").map(Number);
    const cost = 2 * d + absentHalves * (loci - p);
    if (p >= minPresent && cost <= 2 * maxDiffering) yes += pr;
  }
  return 1 - yes;
};

/**
 * Chance a pair of records of the SAME plant is not told "same" when `absent` loci are absent from BOTH records for a
 * reason that belongs to the plant or the sample (a null allele at a primer site, a degraded source: the same loci fail in
 * every run), and each of the other `loci - absent` loci is miscalled in a run with chance `e` (independently). The model
 * of `falseNotSameWithDropout` cannot show this: it makes a locus absent from both records a d-squared event, and a same-plant
 * dropout that repeats is not.
 */
export const falseNotSameFixedAbsence = (e: number, loci: number, absent: number, minPresent: number, maxDiffering: number, absentHalves: 0 | 1 | 2): number => {
  const present = loci - absent;
  if (present < minPresent) return 1;
  const p = sameLocusDiffers(e);
  let yes = 0;
  for (let d = 0; d <= present; d++) if (2 * d + absentHalves * absent <= 2 * maxDiffering) yes += binomPmf(present, p, d);
  return 1 - yes;
};
