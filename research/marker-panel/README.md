# marker-panel/v1: reference implementation (research)

**A draft. Test keys only. Not audited. Not part of the site, the contracts, the sponsor or the registry.** The text it implements is [`docs/marker-panel-v1.md`](../../docs/marker-panel-v1.md); the sources are in [`docs/marker-panel-research.md`](../../docs/marker-panel-research.md).

It does four things, with Node 22.18 or later and no install (it imports the repository's own `contract/src/field-schema.ts` for the canonical form and the field-set commitment):

1. **Makes a record** the way a lab would: a panel definition (signed by its owner in its own DSSE envelope), a statement with no allele in it, a DSSE envelope signed with Ed25519, the holder's private copy, and the SPEC 4.5 commitment (`src/panel.ts`, `src/statement.ts`, `src/envelope.ts`, `src/record.ts`).
2. **Verifies one** against a key list the verifier owns, a clock, an optional anchor date (used only when it is tied to the record by the commitment, checked against the holder's private copy), per-key revocation lists, an optional private copy, an optional pinned panel owner and an optional number of labs required (`src/verify.ts`, `src/trust.ts`). It answers with a code for every input and never throws, and reports every listed signer and a structured `dateEvidence`.
3. **Calls and compares**: puts raw peak sizes into the panel's bins, relative to the (required, bounded) ladder of the same run, and computes in the clear the answer a two-party engine would have to give without either side showing its alleles (`src/panel.ts` `callLocus`, `src/rules.ts`). **The two-party engine itself is not here and not on `main`**; it is a research prototype on the unmerged branches `research/two-party-compare` and `research/two-party-engine`.
4. **Gives the numbers** behind the error table in the spec (`src/rates.ts`).

```
cd research/marker-panel
npm test            # 243 tests, a few seconds
npm run vectors     # rewrites vectors/marker-panel-v1.json (the tests check it is unchanged)
npm run typecheck   # tsc --strict, from ./tsconfig.json (needs the repository's own `npm ci` at the root, for typescript and @types/node)
```

## Test keys

Every key here is the SHA-256 of a public label (`src/testkeys.ts`, `src/util.ts`). Anyone can recompute them, so a signature made with one proves nothing. The laboratory names are made up ("TEST LAB ALPHA (not a real laboratory)") and so is the panel (`example-ssr16`, 16 invented SSR loci). No real laboratory signs marker records yet. Never put a real key, seed or token in this folder.

## What is not covered

- The statement is signed with Ed25519 (SPEC 7 attester key). The ledger-side signature on the record commitment (Jubjub Schnorr, SPEC 4.5 `attested`) is described in the spec and **not exercised** here: it needs the claims contract compiled.
- The committed JSON is a **reduced** object (type, schema, root, the holder's nonce, the statement's hash as one file entry), not the full document record of SPEC 11.11; its commitments are not the full record's. The draft (section 1.7) says what the full record needs and what is still unspecified.
- The raw run file named by `rawDataDigest` is not checked against anything. Revocation lists are an input (a map from a lab's key to its `rid`s), not fetched or verified.
- Replacement and retraction (`replaces`) are checked for form only: a retraction is reported as `RETRACTION` (never `VALID`) and a replacement is named in the result with a note that it was not followed. Signed revocation lists are specified, not parsed: the verifier is handed a set of `rid`s.
- **No CI job runs these tests or `tsc`.** Adding one is a CI change and is outside this draft.
- The two-party engine is not changed and not on `main`. The spec says how it would read the binding from the statement; that is not built or tested.
- **Test coverage was checked by hand mutation, not by a mutation tool.** A throwaway script (not committed) breaks one line at a time and runs the whole suite. **The number below is the number actually run on the final code in this pass: 104 single-line mutants, 103 of which fail the tests.** (Earlier versions of this README gave 25 and then 38; those were the sizes of the author's lists then. The third independent review ran 46 mutants of its own and found 9 that survived: an anchor equal to `issuedAt`, the 1 ms edge of the late-anchor grace, a key entry whose `validUntil` equals its `validFrom`, the 1000-entry cap on a key list, bin spacing of exactly two windows, ladder spacing at the same edge, `maxDiffering` equal to `minPresent`, the NFC refusal, and the leap second. This pass has a test for each, except the leap second.) The 104 cover, among others: each rule of the anchor tie (used only when the commitment matched, the commitment compared, the panel match, the skew and its units and edges, the late-anchor edge to the millisecond), the exact-key checks of the key list (entry, list, absent-versus-undefined), the owner pin with no signed panel, `minLabs` (both bounds, the edge, counting names not keys), per-key revocation (the map, its keys, the filter), the half-difference rule (the first draft's rule, a whole weight, the boundary, one-sided counted for "different", both-absent counted, one-sided counted toward `minPresent`), the bin-spacing-against-repeat check and its edge, the `reference-dna` refusal, the subgroup checks on the key and on R, the canonical encoding in `decodePoint`, the identity, the addition formula, the nonce in the committed record, the retraction order, and each date in `dateEvidence`. Everything checked by hand in the first and second passes is in the list too. **The one that survives, allowing a leap second in `rfc3339Ms`, is an equivalent mutant:** `Date.parse` already returns NaN for `:60`, so the explicit refusal is belt and braces and the test for it passes either way.
- **A second kind of survivor was removed instead of tested.** The first run of this pass had mutants that survived because the code they changed was redundant: the separate small-order and canonical-y checks of the Ed25519 inputs (the subgroup check refuses all of them), and two array checks in the key list (the exact-key check refuses arrays). The redundant code was deleted and the tests that list the small-order points still pass against the one rule.

## Files

| Path | What |
|---|---|
| `src/panel.ts` | Panel definition, its digest, the derived field schema, binning, the example panel |
| `src/statement.ts` | The signed statement: strict form, canonical bytes, sample commitment |
| `src/envelope.ts` | DSSE-style envelope, Ed25519 signing and checking, for statements and for signed panel definitions |
| `src/trust.ts` | The verifier's key list |
| `src/record.ts` | Issuing a record; the private copy; the commitment |
| `src/verify.ts` | The verifier |
| `src/rules.ts` | "Same" and "different", and when a comparison is refused |
| `src/binding.ts` | The allele binding the comparison engine checks |
| `src/rates.ts` | The error model |
| `src/make-vectors.ts` | Builds the vectors; expected results are written by hand and checked |
| `vectors/marker-panel-v1.json` | The vectors |
| `test/` | Runs the vectors, checks every refused form, and the hostile-input and boundary checks (`hardening.test.ts`), the second review's findings (`second-review.test.ts`) and the third review's (`third-review.test.ts`, which includes the reviewer's attack scripts as tests) |
| `tsconfig.json` | `tsc --strict` settings, so the type check can be reproduced |
