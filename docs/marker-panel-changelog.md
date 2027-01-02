# marker-panel/v1: what changed between drafts

Plain and factual, oldest first, from the commit messages on this branch. The spec (`docs/marker-panel-v1.md`) states only what is true now; this file keeps the history. Each review was by a reviewer who did not write the draft.

**First draft** (`c264b261`). A lab-signed statement, the rule for "same" and "different", a verifier and a reference implementation. The allele code was the bin's nominal size in whole bases and the ladder was measured from it. An absent locus cost nothing. The spec said the commitment could be computed from a statement alone.

**First review** (`feee9a6d`). Overlapping key windows refused; a compromised key needs an anchor from before the compromise; a retraction is `RETRACTION`, never `VALID`; the verifier never throws; strict base64 and RFC 3339 inputs; the panel definition is signed in its own envelope.

**Second review** (`6ee3a8ca`). A compromise applies to every entry of a key; the ladder is required, bounded by the panel, and its shift is signed; an `issuedAt` in the future is refused; a late anchor on a retired key is reported.

**Third review** (`d3d14671`). An anchor is used only when tied to the record by the commitment; the nonce; the steering rule; Ed25519 subgroup checks; strict key lists. The earlier counts of mutants (25, 38, 104) came from a script that was not committed and are withdrawn.

**Fourth review** (`d32080e1`). The allele code became the bin's name, kept apart from its expected size in thousandths of a base, with a minimum bin spacing per locus. The first draft's claim that a lab calling against its own ladder gets the right bins at 1 to 2 bases of offset was wrong. A locus absent from both records now costs half a difference, as one absent from one record does; before, a party holding both records could hide the same loci in both for free. The date tie can use the record's nonce alone. Two earlier claims are withdrawn: that the commitment can be computed from a statement alone, and that nobody but the holder could have anchored a record. A committed mutation script and list replaced the hand counts (291 mutants).

**Fifth review** (this change).
- `trust-status-value` was marked equivalent; it is not. The code already refused a status other than `compromised` (a typo such as `compromized`), but no test showed it. A test does now, and the mutant is killed.
- With more than one counting lab, "late" is now judged against the earliest key end among them. Before, it used the first counting signer, so the flag and its note depended on the order of the signers. The mutant `v-chosen-first` was marked equivalent and was not; three mutants replace it.
- Five mutants (`u-rfc-month`, `u-rfc-minute`, `u-rfc-second`, `u-rfc-offset-hour`, `u-date-pattern`) stay marked equivalent, with the reason stated as it is: V8's `Date.parse`, or the text round trip, refuses the input. A second implementation must check explicitly (spec section 7).
- The spec no longer narrates its own history. It also said "no install" for the whole folder: the tests need none, `typecheck` needs the repository's `npm ci`. Both say so now.
