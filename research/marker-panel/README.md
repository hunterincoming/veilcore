# marker-panel/v1: reference implementation (research)

**A draft. Test keys only. Not audited. Not part of the site, the contracts, the sponsor or the registry.** The text it implements is [`docs/marker-panel-v1.md`](../../docs/marker-panel-v1.md); the sources are in [`docs/marker-panel-research.md`](../../docs/marker-panel-research.md).

It does four things, with Node 22.18 or later and no install (it imports the repository's own `contract/src/field-schema.ts` for the canonical form and the field-set commitment):

1. **Makes a record** the way a lab would: a panel definition, a statement with no allele in it, a DSSE envelope signed with Ed25519, the holder's private copy, and the SPEC 4.5 commitment (`src/panel.ts`, `src/statement.ts`, `src/envelope.ts`, `src/record.ts`).
2. **Verifies one** against a key list the verifier owns, a clock, an optional anchor date, an optional revocation list and an optional private copy (`src/verify.ts`, `src/trust.ts`).
3. **Calls and compares**: puts raw peak sizes into the panel's bins, and computes in the clear the answer the two-party engine must give without either side showing its alleles (`src/panel.ts` `callLocus`, `src/rules.ts`).
4. **Gives the numbers** behind the error table in the spec (`src/rates.ts`).

```
cd research/marker-panel
npm test            # 67 tests, a second or two
npm run vectors     # rewrites vectors/marker-panel-v1.json (the tests check it is unchanged)
```

## Test keys

Every key here is the SHA-256 of a public label (`src/testkeys.ts`, `src/util.ts`). Anyone can recompute them, so a signature made with one proves nothing. The laboratory names are made up ("TEST LAB ALPHA (not a real laboratory)") and so is the panel (`example-ssr16`, 16 invented SSR loci). No real laboratory signs marker records yet. Never put a real key, seed or token in this folder.

## What is not covered

- The statement is signed with Ed25519 (SPEC 7 attester key). The ledger-side signature on the record commitment (Jubjub Schnorr, SPEC 4.5 `attested`) is described in the spec and **not exercised** here: it needs the claims contract compiled.
- The committed JSON is a **reduced** object (schema, root, the statement's hash as one file entry), not the full document record of SPEC 11.11.
- Replacement and retraction (`replaces`) are checked for form only. Signed revocation lists are specified, not parsed: the verifier is handed a set of `rid`s.
- The two-party engine is not changed. The spec says how it would read the binding from the statement; that is not built or tested.
- Test coverage of the verifier was checked by hand mutation (break one check, see a vector fail), not by a mutation tool.

## Files

| Path | What |
|---|---|
| `src/panel.ts` | Panel definition, its digest, the derived field schema, binning, the example panel |
| `src/statement.ts` | The signed statement: strict form, canonical bytes, sample commitment |
| `src/envelope.ts` | DSSE-style envelope, Ed25519 signing and checking |
| `src/trust.ts` | The verifier's key list |
| `src/record.ts` | Issuing a record; the private copy; the commitment |
| `src/verify.ts` | The verifier |
| `src/rules.ts` | "Same" and "different", and when a comparison is refused |
| `src/binding.ts` | The allele binding the comparison engine checks |
| `src/rates.ts` | The error model |
| `src/make-vectors.ts` | Builds the vectors; expected results are written by hand and checked |
| `vectors/marker-panel-v1.json` | The vectors |
| `test/` | Runs the vectors and checks every refused form |
