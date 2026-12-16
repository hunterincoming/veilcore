# Two-party comparison (research)

**Research only. Not part of the site, not on any network, not reviewed.** The garbling and
oblivious-transfer code here is semi-honest and unaudited; it exists to test the circuit and
the protocol, and must never be used to protect real data.

## What it does

Two people each hold one lab-sealed marker record (SPEC 4.5, `sha256/fields/v1`): one the
reference variety, one the candidate. Each runs one side on their own machine. Together they
learn one answer, such as "at least 3 of the 16 loci differ", and nothing else about each
other's markers. If either side puts in values that are not the ones in its sealed record, the
answer is withheld and the session says which side it was.

How the cheat is caught: each side shows the other its record's 16 leaves
(`SHA-256(value || salt)`, salted, so they reveal nothing). The other side checks those leaves
rebuild the record commitment a lab signed. Inside the joint computation, each side's values
must hash to exactly those leaves.

The answer becomes a small sealed record (no markers in it) that both sides build identically,
so both can sign the same commitment and publish it with the claims contract's existing
`proveAttested`. That last step is not wired here.

## What crosses between the two sides

| Sent | Private? |
|---|---|
| Form id, comparison, both record commitments, request hash, a random nonce | Public |
| The record's 16 leaves and its JSON digest | Salted hashes; reveal no value |
| Circuit id | Public; anyone can rebuild the circuit and check it |
| Garbled tables and labels; OT messages | Reveal nothing without the other side's secrets |
| The three output bits and the result commitment | The answer |

Values and salts never leave the side that holds them.

## Run it

Node 22.18 or later, no dependencies.

```sh
npm test          # 15 tests: circuits in the clear, garbled, whole sessions, two processes
npm run demo      # two processes, made-up data, prints both sides' results
npm run measure   # sizes and timings for 16 SSR loci and for 1,000 SNPs
```

## Files

- `src/circuit.ts`: boolean circuit builder, plain evaluator, Bristol Fashion export, circuit id.
- `src/sha256-circuit.ts`: SHA-256 of one block; a leaf is one block.
- `src/compare-circuit.ts`: the 16-slot comparison with input binding (same rule as
  `checkDistinct` in the claims contract: a slot counts when both are present and differ).
- `src/snp-circuit.ts`: for measuring only: 1,000 SNPs packed 2 bits each, similarity from
  Rogers' distance against a fractional threshold.
- `src/garble.ts`, `src/ot.ts`: semi-honest half-gates garbling and IKNP OT extension.
- `src/protocol.ts`: one session: agree, show leaves, same circuit, compute, seal the result.
- `src/result-record.ts`: the result as a sealed field set.
- `src/channel.ts`, `src/cli.ts`, `src/demo.ts`: in-memory and TCP transport, one side per process.
- `src/fixtures.ts`: an example 16-locus panel form and made-up plants.

The contract's own field code (`contract/src/fields.ts`, `field-schema.ts`) is imported, not
copied, so the commitments here are the real ones. `register.mjs` lets Node load those `.ts`
files, which import `./fields.js`.

## Measured (one 2.1 GHz vCPU, Node 22, semi-honest)

| | 16 SSR loci | 1,000 SNPs |
|---|---|---|
| AND gates (binding is most of it) | 727,498 | 419,163 |
| Garble / evaluate | 1.5 s / 1.0 s | 0.8 s / 0.5 s |
| OT | 1.0 s | 1.0 s |
| On the wire | 24 MB | 14 MB |

A real build needs a maliciously secure engine (the garbler must not be able to garble a
different circuit) and streaming garbling for phones. The circuit is exported in Bristol format
so it can run on such an engine unchanged.
