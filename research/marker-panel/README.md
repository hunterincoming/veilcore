# marker-panel/v1: reference implementation (research)

**A draft. Test keys only. Not audited. Not part of the site, the contracts, the sponsor or the registry.** The text it implements is [`docs/marker-panel-v1.md`](../../docs/marker-panel-v1.md); the sources are in [`docs/marker-panel-research.md`](../../docs/marker-panel-research.md).

It does four things, with Node 22.18 or later and no install (it imports the repository's own `contract/src/field-schema.ts` for the canonical form and the field-set commitment):

1. **Makes a record** the way a lab would: a panel definition (signed by its owner in its own DSSE envelope), a statement with no allele in it, a DSSE envelope signed with Ed25519, the holder's private copy, and the SPEC 4.5 commitment (`src/panel.ts`, `src/statement.ts`, `src/envelope.ts`, `src/record.ts`).
2. **Verifies one** against a key list the verifier owns, a clock, an optional anchor date, an optional revocation list, an optional private copy and an optional pinned panel owner (`src/verify.ts`, `src/trust.ts`). It answers with a code for every input and never throws.
3. **Calls and compares**: puts raw peak sizes into the panel's bins, relative to the (required, bounded) ladder of the same run, and computes in the clear the answer a two-party engine would have to give without either side showing its alleles (`src/panel.ts` `callLocus`, `src/rules.ts`). **The two-party engine itself is not here and not on `main`**; it is a research prototype on the unmerged branches `research/two-party-compare` and `research/two-party-engine`.
4. **Gives the numbers** behind the error table in the spec (`src/rates.ts`).

```
cd research/marker-panel
npm test            # 171 tests, a few seconds
npm run vectors     # rewrites vectors/marker-panel-v1.json (the tests check it is unchanged)
npm run typecheck   # tsc --strict, from ./tsconfig.json (needs the repository's own `npm ci` at the root, for typescript and @types/node)
```

## Test keys

Every key here is the SHA-256 of a public label (`src/testkeys.ts`, `src/util.ts`). Anyone can recompute them, so a signature made with one proves nothing. The laboratory names are made up ("TEST LAB ALPHA (not a real laboratory)") and so is the panel (`example-ssr16`, 16 invented SSR loci). No real laboratory signs marker records yet. Never put a real key, seed or token in this folder.

## What is not covered

- The statement is signed with Ed25519 (SPEC 7 attester key). The ledger-side signature on the record commitment (Jubjub Schnorr, SPEC 4.5 `attested`) is described in the spec and **not exercised** here: it needs the claims contract compiled.
- The committed JSON is a **reduced** object (schema, root, the statement's hash as one file entry), not the full document record of SPEC 11.11.
- Replacement and retraction (`replaces`) are checked for form only: a retraction is reported as `RETRACTION` (never `VALID`) and a replacement is named in the result with a note that it was not followed. Signed revocation lists are specified, not parsed: the verifier is handed a set of `rid`s.
- **No CI job runs these tests or `tsc`.** Adding one is a CI change and is outside this draft.
- The two-party engine is not changed and not on `main`. The spec says how it would read the binding from the statement; that is not built or tested.
- Test coverage of the verifier was checked by hand mutation (a throwaway script, not committed, that breaks one check at a time and runs the vectors and hardening tests; 25 mutants, all failing the tests, including the boundary cases: exactly `validUntil`, the exact compromise instant, 4 and 5 signatures, a swapped definition under a pinned digest, the key's last day), not by a mutation tool. The second review's fixes were checked the same way: 38 mutants (the key-wide compromise, the future-`issuedAt` check and its edge, the late-anchor note and its edge, the ladder shift bound and its edge, the required ladder, the ladder length, entry and spacing checks, the half-repeat bound on a panel, the ladder shift in the statement, `expectSubject` and `expectCommitment`, each part of the panel pin, the not-adopted note, the payload size cap and its edge, the three Ed25519 input checks, the code-point count, and each strict instant rule). 37 fail the tests. The one that survives, allowing a leap second in `rfc3339Ms`, is an equivalent mutant: `Date.parse` already returns NaN for `:60`, so the explicit refusal is belt and braces and the test for it passes either way.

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
| `test/` | Runs the vectors, checks every refused form, and the hostile-input and boundary checks (`hardening.test.ts`) |
| `tsconfig.json` | `tsc --strict` settings, so the type check can be reproduced |
