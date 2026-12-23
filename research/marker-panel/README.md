# marker-panel/v1: reference implementation (research)

**A draft. Test keys only. Not audited. Not part of the site, the contracts, the sponsor or the registry.** The text it implements is [`docs/marker-panel-v1.md`](../../docs/marker-panel-v1.md); the sources are in [`docs/marker-panel-research.md`](../../docs/marker-panel-research.md).

It does four things, with Node 22.18 or later (the tests need no install; it imports the repository's own `contract/src/field-schema.ts` for the canonical form and the field-set commitment):

1. **Makes a record** the way a lab would: a panel definition (signed by its owner in its own DSSE envelope), a statement with no allele in it, bins that carry an allele name and a separate expected size (in thousandths of a base), a DSSE envelope signed with Ed25519, the holder's private copy, and the SPEC 4.5 commitment (`src/panel.ts`, `src/statement.ts`, `src/envelope.ts`, `src/record.ts`).
2. **Verifies one** against a key list the verifier owns, a clock, an optional anchor date (used only when it is tied to the record by the commitment, checked against the holder's private copy), per-key revocation lists, an optional private copy (or, for the date tie only, the record's nonce alone), an optional pinned panel owner and an optional number of labs required (`src/verify.ts`, `src/trust.ts`). It answers with a code for every input and never throws, and reports every listed signer and a structured `dateEvidence`.
3. **Calls and compares**: puts raw peak sizes into the panel's bins, relative to the (required, bounded) ladder of the same run, and computes in the clear the answer a two-party engine would have to give without either side showing its alleles (`src/panel.ts` `callLocus`, `src/rules.ts`). **The two-party engine itself is not here and not on `main`**; it is a research prototype on the unmerged branches `research/two-party-compare` and `research/two-party-engine`.
4. **Gives the numbers** behind the error table in the spec (`src/rates.ts`).

```
cd research/marker-panel
npm test            # 312 tests, a few seconds
npm run vectors     # rewrites vectors/marker-panel-v1.json (the tests check it is unchanged)
npm run mutate     # the mutation list in tools/ (293 mutants, about 25 minutes; see below)
npm run typecheck   # tsc --strict, from ./tsconfig.json (needs the repository's own `npm ci` at the root, for typescript and @types/node)
```

## Test keys

Every key here is the SHA-256 of a public label (`src/testkeys.ts`, `src/util.ts`). Anyone can recompute them, so a signature made with one proves nothing. The laboratory names are made up ("TEST LAB ALPHA (not a real laboratory)") and so is the panel (`example-ssr16`, 16 invented SSR loci). No real laboratory signs marker records yet. Never put a real key, seed or token in this folder.

## What is not covered

- The statement is signed with Ed25519 (SPEC 7 attester key). The ledger-side signature on the record commitment (Jubjub Schnorr, SPEC 4.5 `attested`) is described in the spec and **not exercised** here: it needs the claims contract compiled.
- The committed JSON is a **reduced** object (type, schema, root, the record's nonce (drawn by whoever seals the record: the holder, or the lab if the lab seals it), the statement's hash as one file entry), not the full document record of SPEC 11.11; its commitments are not the full record's. The draft (section 1.7) says what the full record needs and what is still unspecified.
- The raw run file named by `rawDataDigest` is not checked against anything. Revocation lists are an input (a map from a lab's key to its `rid`s), not fetched or verified.
- Replacement and retraction (`replaces`) are checked for form only: a retraction is reported as `RETRACTION` (never `VALID`) and a replacement is named in the result with a note that it was not followed. Signed revocation lists are specified, not parsed: the verifier is handed a set of `rid`s.
- **No CI job runs these tests or `tsc`.** Adding one is a CI change and is outside this draft.
- The two-party engine is not changed and not on `main`. The spec says how it would read the binding from the statement; that is not built or tested.
- **Test coverage is checked by a committed mutation script, over a hand-written list.** `tools/mutants.ts` lists 293 single-line changes (a bound moved by one, a check removed, a comparison turned round), each aimed at one rule. `tools/mutate.ts` copies this folder and `contract/src` to a temporary folder, runs the whole suite once unchanged, then applies each change in turn, runs the suite and puts the file back. A change the suite does not notice is a hole. Run it with `npm run mutate` (add `-- --jobs 2` to run two at a time, `-- --only id1,id2` to run some, `-- --list` to print the ids). It exits 1 on a hole, and also on a change marked equivalent that the tests now kill. Its last line is the count. **Last run on this code: `mutants: 293; killed: 279; survived: 14 (equivalent: 14, holes: 0)`.**
- **What that number does and does not say.** The list is curated, not generated: it is the mutants of the earlier reviews plus one or more for every limit and every check in the source, so it can miss a rule nobody listed. 14 of the changes are marked equivalent, each with its reason in `tools/mutants.ts`: the tests cannot tell them from the real code, because another check refuses the same input first (a second guard), not because a test is missing. Four of them (month `00`, minute `60`, second `60`, an offset hour of 24 or more or offset minutes of 60 or more) are equivalent only because V8's `Date.parse` refuses the value; a second implementation must check them explicitly (spec section 7). A reviewer should read those reasons, because "equivalent" is the author's word. The first full run of the list (before `test/limits.test.ts`) had 64 holes; every one now has a test or a reason. A mutation score is not a proof the tests are enough.
- **The earlier hand counts are withdrawn.** Earlier hand counts (25, 38, 104) came from a script that was not committed and cannot be reproduced. The history of the drafts is in `docs/marker-panel-changelog.md`.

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
| `test/` | Runs the vectors, checks every refused form, and the hostile-input and boundary checks (`hardening.test.ts`), the second review's findings (`second-review.test.ts`) the third review's (`third-review.test.ts`, which includes the reviewer's attack scripts as tests), the fourth review's (`fourth-review.test.ts`), the fifth's (`fifth-review.test.ts`) and the edges of every limit (`limits.test.ts`) |
| `tools/mutate.ts`, `tools/mutants.ts` | The mutation script and its list (see above) |
| `tsconfig.json` | `tsc --strict` settings, so the type check can be reproduced |
