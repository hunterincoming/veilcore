# Two-party comparison (research)

**Research only. Not part of the site, not on any network, not audited. Never use this to
protect real data.**

The comparison now runs under Polytune, an engine that implements authenticated garbling and
states security against malicious parties. In our tests the forgery that broke the first
prototype (a reference side feeding junk and falsifying the decoding) fails against it. That
is a test result about unaudited alpha software, not a guarantee, and the run is heavy:
1.38 GB between the two sides for 16 loci when each side's input is tied to its record's own
16 leaves. A lighter mode ("lab-binding", `src/binding.ts`) ties it to a compact commitment
the record's laboratory also signs: 88 MB and about 3 s for the same comparison, at the cost
of relying on the laboratory for that second commitment. `DESIGN.md` section 0 lists what is
open, section 14 the options.

Two things to know before relying on any of it. The tests are about the answer not being
forged; they say nothing about what a cheating side can learn, and a question about that in
Polytune's preprocessing is open. And a second engine, emp-ag, runs the same circuits with
about 16 times less traffic (5.6 MB for the lab-binding comparison); it is measured in
`engine-emp/` but not wired in, and its author calls it an unaudited AI-assisted rewrite.

This folder's first, semi-honest engine is kept (`--engine prototype-semi-honest`) only to
show that attack succeeding (`attack/poc.test.ts`); against it, a reference side that
changes the program can make the other side read and seal any answer.

## What it is for

Two people each hold one sealed marker record (SPEC 4.5, `sha256/fields/v1`): one the
reference variety, one the candidate. Each runs one side on their own machine. Together they
get one yes/no answer to a question someone else asked in a request file, such as "at least
3 of the 16 loci differ, with at least 12 present on both sides", without either side
showing its markers to the other.

## What holds, and when

The "holds against" column is for the **semi-honest engine** unless it says Polytune. With the
Polytune engine the rows marked *engine* rest on what Polytune and the papers state
(`DESIGN.md` section 0) and on the tests in `attack/engine.test.ts`.

| Property | Holds against |
|---|---|
| Neither side's values or salts leave its machine except inside the joint computation | A side that follows the program. A side that changes it can attack the oblivious transfer, which has no checks. |
| The values put in are the ones in the sealed record (each must hash to that record's leaves, which are fixed constants of the circuit) | A candidate side that cheats in any way tested here. **Not** a reference side that changes the program. |
| The candidate cannot report an answer other than the one computed (it returns output labels, and can only hold the ones its evaluation produced) | A candidate that does not break the oblivious transfer. The transfer has no checks, so this is not shown against a candidate that attacks it. |
| A stranger with a record's leaves, JSON digest and lab signature, but not its values, cannot stand in for its holder | In the candidate role, unless it breaks the oblivious transfer. **Not** in the reference role. |
| An honest side cannot be made to look like the cheat | Either side. No message names a side. |
| Each side's record is signed by a laboratory key on the OTHER side's own list | Either side. Checked with the claims contract's own signature code. Whether the signature is on Midnight, and its date, is not checked. |
| The question (comparison, threshold, minimum present) comes from the request file, not from what a side types | Either side. That the request is dated on Midnight, and who the requester is, is not checked. |
| A second, different question about the same two records (in either role order) is refused without fresh consent | Protects the side that keeps its log. The same plant sealed again as a new record gets past it. |
| A record with too few markers present gets no answer. A "same" (identity) question needs every marker present on both sides | Either side (it is part of the circuit). For a "distinct" question the floor is three quarters of the panel, so up to a quarter can go uncompared. |
| Someone watching the connection does not see the answer or the result commitment | A watcher. **Not** a relay that alters messages: the key exchange is not authenticated. |

## What does not hold

- **With the semi-honest engine, the reference side can forge the answer** by garbling a
  different circuit or sending false decode bits. With the Polytune engine the forgery we
  tried fails; Polytune is not audited, so this is not a guarantee.
- **The Polytune run is heavy**: 1.38 GB of traffic, 24-36 s, up to 0.9 GB of memory for 16
  loci on one machine. Not usable in a browser or on a phone as it stands.
- **"No result" names nobody.** It means the values did not match the two records, or too few
  markers were present on both sides. It cannot say which, or whose.
- **One answer is one bit about the other record.** A holder who agrees to several different
  questions gives away the exact distance in about four answers; someone who already knows
  most of a profile can test a guess at one more marker. The minimum-present rule and the
  log limit this; they do not remove it.
- **Two signatures show agreement, not truth.** The result record is meant to be signed by
  both holders (not wired here). Two holders who both want the same answer can sign it
  without computing anything.
- **The side with the first look can walk away.** The request says which side that is. The
  other side's log still records the session.
- **Smaller known limits.** A relay that alters messages can hand a side its own encrypted
  message back (one key for both directions). Someone watching can tell "no result" from
  "some result", though not the answer. Anyone holding the request file can cause a harmless
  entry in a side's log by starting a session. With exactly the minimum present, `valid` also
  tells a side whether the other has those same markers present.
- **Nothing is signed or dated.** No claims-key signature, no `proveAttested`, no Midnight
  read.

## How a session runs

1. Each side checks the request, that it names this side's record, that this record has
   enough markers present, and its own log.
2. Hello: protocol version, role, request hash, record, a nonce and a key-exchange key. Both
   compute the session id and compare it before anything else.
3. Each side shows its record's 16 leaves (`SHA-256(value || salt)`, salted, so they reveal no
   value), the JSON digest and the lab signature. The other side checks the leaves rebuild
   the record the request names and that a lab on its list signed it.
4. Both build the same circuit, with both records' leaves as constants, and compare its id.
5. The reference side garbles; the candidate evaluates and returns the output labels.
6. Two bits come out: `valid` and `result`. If `valid` is 0 there is no result.
7. Both build the same result record (no markers in it) and compare its commitment.

## What crosses between the two sides

| Sent | Private? |
|---|---|
| Version, role, request hash, record commitment, nonce, key-exchange key, session id | Public |
| The record's 16 leaves, JSON digest and lab signature | Salted hashes and a signature; reveal no value |
| Circuit id | Anyone with the request and both records' leaves can rebuild it |
| Garbled tables, input labels, oblivious-transfer messages | Reveal nothing to a side that follows the program |
| Decode bits, output labels, result commitment | Encrypted between the two sides |

## Run it

Node 22.18 or later, no npm dependencies. The Polytune engine is a small Rust program in
`engine/` (`npm run build:engine`, Rust 1.89 or later; about 300 MB of build output); it
depends on Polytune pinned to one commit, with every checksum in `engine/Cargo.lock`. Tests
that need it are skipped, and say so, when it is not built. The circuit tests run in a bare
clone. Whole
sessions check lab signatures with the contract's own code, so they need the repo installed
(`npm ci` at the root) and the claims contract compiled locally (`contract/src/managed`, a
`--skip-zk` compile is enough); without that they are skipped and say so.

```sh
npm test          # circuits, whole sessions, and the attack tests
npm run demo      # two processes, made-up data
npm run measure   # sizes and timings
```

The attack tests are named CLOSED (the attack now fails) or KNOWN LIMIT (it still works, and
the test proves it).

## Files

- `src/circuit.ts`: boolean circuit builder, plain evaluator, Bristol Fashion export, circuit id.
- `src/sha256-circuit.ts`: SHA-256 of one block; a leaf is one block.
- `src/compare-circuit.ts`: the comparison, input binding to public leaves, minimum present.
- `src/snp-circuit.ts`: for measuring only: 1,000 SNPs packed 2 bits each, Rogers similarity.
- `src/engine.ts`: what an engine is. `src/engine-polytune.ts` and `engine/`: the Polytune
  engine, one process per side. `src/engine-prototype.ts`: the semi-honest one.
- `src/garble.ts`, `src/ot.ts`: semi-honest half-gates garbling and IKNP OT extension. Never reuse.
- `src/binding.ts`: the lab-binding format and record.
- `src/request.ts`: the request file and its hash.
- `src/lab-check.ts`: the laboratory signature and allow-list check.
- `src/session-log.ts`: this side's log of comparisons started.
- `src/protocol.ts`: one session.
- `src/result-record.ts`: the result as a sealed field set.
- `src/channel.ts`, `src/cli.ts`, `src/demo.ts`: transport, one side per process.
- `src/fixtures.ts`: an example 16-locus panel form, made-up plants, a made-up lab key.
- `engine-emp/`, `attack/engine-emp.test.ts`, `attack/tamper-proxy.ts`: emp-ag, measured only.
- `attack/poc.test.ts`: the reviewer's attacks against the semi-honest engine; `make-evil.mjs`
  builds the attacker's program. `attack/engine.test.ts`: cheats against the Polytune engine.

The contract's own field and signature code (`contract/src/fields.ts`, `field-schema.ts`,
`attest.ts`) is imported, not copied. `register.mjs` lets Node load those `.ts` files.
