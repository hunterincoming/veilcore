# Claims contract v3 and record format `sha256/fields/v2`: claims a phone can prove

**Design, not built. 1 December 2026.** Nothing here changes a contract, a record, the SDK or a
page. The circuit sizes below were measured on throwaway test circuits compiled in a scratch
folder (Appendix A), never deployed. The contracts that exist today: the v1 main and claims
contracts are live on veilcore.org (mainnet); the v2 main and claims contracts are deployed on
mainnet for team testing only ([contract-v2.md](../contract-v2.md)). Claims v3 and
`sha256/fields/v2` are not built.

It follows the claims design ([claims-design.md](../claims-design.md)), the upgrade rules
([upgrades.md](../upgrades.md)) and the record format (SPEC.md in
[veilcore-sdk](https://github.com/hunterincoming/veilcore-sdk), section 4.5).

## In plain words

**The problem.** Sealing a record works on phones. Proving a fact about a sealed number ("at
least 90%", "these two plants differ") mostly doesn't: the proof redoes the record's SHA-256
hashing inside itself, and SHA-256 is very expensive inside a proof. The two-record claims need
about 1.6 GB of memory in a browser, and an iPhone closes the page well before that.

**The fix, in two parts.**

1. **A second fingerprint for new records.** Each new record keeps its SHA-256 fingerprint
   exactly as today (that is what gets dated, stamped on Bitcoin and checked by anyone), and
   also gets a fingerprint made with Poseidon, the hash Midnight's own proofs are built around.
   Poseidon costs about 30 times less inside a proof.
2. **Don't prove what anyone can check.** Some of the hashing in today's claims only joins
   values that are already public and already scrambled. That part now moves out of the proof:
   whoever reads the claim does it with ordinary SHA-256, in a millisecond. The proof only
   covers what has to stay secret.

**Result (measured, with the compiler v3 would be built with).** Every claim on a new record
needs about 13 to 100 MB, the same as sealing or less. Today the four claims about numbers need
410 MB to 1.6 GB.

| Claim | Today (claims v1/v2) | v3, new records |
|---|---|---|
| It is exactly this | about 410 MB | about 13 MB |
| It is at least / at most | about 410 to 820 MB | about 100 MB |
| Two records differ | about 1.6 GB | about 100 MB |
| A correction changed only these | about 1.6 GB | about 25 MB |
| A lab signed it | about 100 MB | about 100 MB (unchanged) |

**Older records** (sealed before v3) get a phone-sized "exactly this" and "at least / at most"
with no conversion. Their two-record claims stay on a computer, as today, unless someone with a
real older record needs them on a phone; then a one-time "bridge" proof on a computer does it.

**What doesn't change.** New records are dated by today's main contract, unchanged, the same
way as now. SHA-256 stays the anchor for dates, Bitcoin stamps and shared numbers. Checking a
claim still needs only SHA-256. No number leaves the holder's device, and no one else proves
for them.

**The risk, and the guard.** Midnight says its Poseidon "is not guaranteed to persist between
upgrades". So: each record says which Poseidon it used; claims already made stay valid forever;
if Midnight changes it, records fall back to SHA-256 claims (on a computer for the two-record
ones) and lose nothing else; and the exact maths is written down. As a test, an independent
40-line Python version written only from the published constants matches Midnight's own output
exactly (Appendix B). Poseidon has no published break of its recommended settings. Ethereum's
2026 move away from it was about speed, not a break (section 4.2).

**Privacy.** Every number gets its own secret 248-bit random salt, so a guessable number
(germination 90, a THC result) can't be guessed back from its fingerprint (section 4.3).

**Effort.** About 4 to 6 weeks of agent work (most of it the spec and three SDKs, not the
circuits), then tests on Hunter's own phones and an outside review, best booked together with
v2's audit. Nothing is deployed until Hunter decides.

## Decisions for Hunter

1. **Go or no-go on the direction:** a new record format (`sha256/fields/v2`) and a new
   claims contract (v3). It is a new contract, so it is yours to decide.
2. **Who holds the key once v3 is on chain.** Recommended: retire it as soon as the keys are
   in and checked, as claims v1 was (an empty committee, readable on chain). The claims
   contract holds no rights, licences or money, and a key could swap a verifier key for one
   that accepts false claims. The alternative is the 2-of-3 committee, as for v2.
3. **The bridge for older records:** build it only when a real outside holder of an older
   number record wants two-record claims on a phone (recommended), or build it now.
4. **Audit timing:** put claims v3 into the same professional audit as v2 (recommended), so one
   audit covers both and v2's audit isn't held up.
5. **Optional, costs nothing to skip:** a short public comment on Midnight's proposal MPS-0045
   asking that today's Poseidon be kept under a stable name. It is a comment on a public
   proposal, not a message to anyone.

---

## 1. Where the size comes from

Memory for a proof doubles with each step of k (rows ≤ 2^k). In the browser prover the site
uses it is about 12.5 KB per row of 2^k: measured on 1 December 2026 in headless Chromium,
410 MB of WebAssembly memory at k=15 and 1,641 MB at k=17 (the k=17 figure matches
[claims-screen.md](../claims-screen.md)). So k=10 ≈ 13 MB, k=13 ≈ 100 MB, k=14 ≈ 205 MB,
k=15 ≈ 410 MB, k=16 ≈ 820 MB, k=17 ≈ 1.6 GB. Sealing is k=13–14 and works on phones, iPhone Safari
included.

Inside a proof, one SHA-256 block costs about 1,900 rows; one Poseidon permutation, which
hashes two field elements, costs a few dozen. Today's two-record claim hashes about 56 SHA-256
blocks: 16 leaves, a 9-block set root and a 2-block record hash per record, plus the schema id.
That is the whole of k=17.

Two observations shape the design:

- **The leaves and the set root are the cost.** Recomputing them with Poseidon instead of
  SHA-256 removes most of it. That needs the record to commit to a Poseidon fingerprint, so it
  needs a new record format.
- **The record hash doesn't need to be in the proof at all.** It joins the set root to the
  JSON digest, and both of those are hiding commitments (salted, or containing a 256-bit nonce).
  They can be published, and the reader can recompute the record commitment with SHA-256. The
  first sketch of this idea (the scratch note of 1 December) kept the record hash inside the
  proof. That put the two-record claim at k=15 once the schema check went back in (section 3.5).
  Moving it out gives k=13.

## 2. The record format `sha256/fields/v2`

Everything not stated here is as in SPEC 4.5 (`sha256/fields/v1`): schemas, schema ids and
terms, `format` rules, the present-marker, the rule that a value in the field set is not also in
the committed JSON, the nonce.

### 2.1 Slot values

Each of the 16 slots holds 32 bytes, as in v1, with one change: **byte 31 is always zero.**

- `uint`: the number little-endian in bytes 0–7, byte 8 set to 1 (present), the rest zero.
  Unchanged from v1.
- `text`: SHA-256 of the NFC-normalised UTF-8, **with byte 31 set to zero** (248 bits kept).
- absent: 32 zero bytes.

The slot's **field value** is those 32 bytes read as a little-endian integer. It is below
2^248, so it is a valid element of Midnight's field (below p ≈ 2^254.9) with no reduction, and
the map between the 32 bytes and the field value is one-to-one. This is exactly what
`degradeToTransient` computes in Compact (it keeps bytes 0–30;
`transient-crypto/src/hash.rs`, checked here). A `uint` is n + 2^64. Absent is 0.

Why byte 31 is zero: the SHA-256 side and the Poseidon side then commit to the very same 32
bytes, so an opening checks both sides against one value. Keeping the whole 32-byte digest on
the SHA side would let the two sides differ in byte 31. Measured alternative: committing the
full 32 bytes on the Poseidon side (Midnight's `transientCommit<Bytes<32>>`) quadruples the
two-record claim (12,018 rows against 2,882, compiler 0.31.1), because in-circuit byte handling
is costly. Collision resistance of a 248-bit text digest is 2^124, the same class as the
Poseidon assumption itself. A value with byte 31 not zero shall be refused.

### 2.2 Salts

From the record's `fieldSecret` (32 random bytes, kept with the holder's private copy, never in
the committed JSON or any disclosure, never reused across records; unchanged from v1):

- SHA salt, as v1: `salt_i` = first 23 bytes of `H("veilcore:v1:fsalt", fieldSecret, count(i))`.
- **Fingerprint salt, new:** `psalt_i` = first 31 bytes of
  `H("veilcore:v2:fpsalt", fieldSecret, count(i))`, read little-endian. That is 248 uniform bits,
  below p, so no reduction and no bias.

`H` is SHA-256 over 32-byte elements with a zero-padded tag, as in SPEC 4.5. The two salts of a
slot are independent (different tags), and one slot's salts say nothing about another's.

### 2.3 The two sides

**SHA side, exactly v1's layout:** `leaf_i = SHA-256(value_i ‖ salt_i)` (55 bytes),
`S = SHA-256("veilcore:v1:fset" ‖ schemaId ‖ leaf_0 ‖ … ‖ leaf_15)` (560 bytes). The tags stay
v1's on purpose: the SHA side of a v2 record is byte-for-byte a v1 set root, so v1's SDK code,
vectors and claim circuits apply to it.

**Fingerprint side, new:**

- `pleaf_i = Poseidon(psalt_i, fieldValue_i)`. This is Midnight's own `transientCommit` of a
  `Field` (`transient_commit` puts the opening first; checked in Appendix B).
- `P = Poseidon(TAG_P, pleaf_0, …, pleaf_15)`, 17 elements, with
  `TAG_P` = the little-endian integer of the ASCII bytes `veilcore:v2:fproot`
  (10142944649321515938405668033603577404024182).
- `Poseidon(x_1..x_n)` is Midnight's `transientHash` over n field elements, defined exactly in
  section 4.2. In the record it is named by its **hash id**, `midnight-poseidon-1`.

### 2.4 The commitment

    R = H("veilcore:v2:frest", S, J)                                  (96 bytes)
    C = H("veilcore:v2:frecord", pad32("midnight-poseidon-1"), schemaId, P32, R)   (160 bytes)

`J` is the SHA-256 of the canonical JSON of the committed fields (SPEC 4.1–4.4). `P32` is P as
32 bytes, little-endian (the whole field element, not `upgradeFromTransient`, which drops a
byte). `C`, as 64 lowercase hex characters, is the record's commitment: the value batched,
anchored, stamped and signed.

### 2.5 The JSON

`commitmentAlgorithm` is `sha256/fields/v2`. The envelope carries, all committed:
`fieldSchema` (the schema id), `fieldSetRoot` (S) and a new **`fieldFingerprint`**:
`{"hash": "midnight-poseidon-1", "root": "<P32 as 64 lowercase hex>"}`. Add `fieldFingerprint`
to the committed-field list (SPEC 4.2). A v2 record missing any of the three, or with a hash id
the implementation doesn't know, shall be refused. A v1 or canonical-JSON record carrying
`fieldFingerprint` shall be refused.

Why the name keeps "sha256": the commitment, the thing dated, is SHA-256. Poseidon is one input
to it, named by the hash id.

### 2.6 Openings

An opening of slot i is: the value, `salt_i`, the 16 SHA leaves, `psalt_i`, the 16 fingerprint
leaves, the schema id and J. Checking it:

1. Recompute `leaf_i` and find it at position i; recompute S.
2. Recompute `pleaf_i` and find it at position i; recompute P.
3. R, then C. Match C to the record's commitment.

A checker without Poseidon can do 1 and 3, taking P from the opening (or from the JSON). That
shows the value is bound to C by SHA-256 alone, which is the long-term guarantee, and it shall
be reported as exactly that (2.7).

### 2.7 Why neither side can be swapped, and the one thing that needs a rule

- **Swapping a side changes C.** C binds the hash id, the schema id, P and R; R binds S and J;
  J binds `fieldSchema`, `fieldSetRoot`, `fieldFingerprint` and `commitmentAlgorithm`. Changing
  any of them needs a SHA-256 second preimage.
- **A v1 commitment can't be passed off as v2 or the other way round.** Their preimages have
  different tags and lengths (v1: 96 bytes under `veilcore:v1:frecord`; v2: 160 bytes under
  `veilcore:v2:frecord`), and the JSON names the algorithm.
- **What C does not force: that both sides hold the same values.** Nothing checks at sealing
  that S and P were built from one list. Checking it in a proof would cost the very SHA-256
  work the design removes. So a dishonest holder could seal one list on the SHA side and
  another on the Poseidon side, then prove a claim from one and show an opening from the other.
  The rules that close this:
  1. An opening of a v2 record is valid only if **both** sides match for that slot (2.6). A
     slot sealed inconsistently can then never be opened at all, so the mismatch shows the
     first time anyone asks to see it.
  2. A check that used SHA-256 only shall say so, and shall never be shown next to a
     fingerprint claim on the same slot as if they agreed.
  3. A laboratory that signs a record shall build both sides itself from the values. A lab
     signs C; that is its statement that it sealed C.
  4. The SDK builds both sides from one list in one function, and refuses a list with any
     value it can't encode.

  With these, inconsistency gains a holder nothing they couldn't get by sealing a false value
  consistently, which no format can stop. It is the same position as v1: claims are about
  what was sealed, and a lab signature is what makes the sealed values a lab's.

### 2.8 Dating: today's main contract, unchanged

The main contract never looks inside a commitment. `anchorBatch(root)` takes a batch root over
commitments as 64-hex strings (SPEC 5), and a v2 C is a 32-byte SHA-256 output like any other.
So **v2 records are dated by the v1 main contract (live) or the v2 main contract exactly as
today**, with the same inclusion proofs, check page (`anchor-check.ts`), Bitcoin stamps and
evidence bundles. The registry doesn't read `commitmentAlgorithm` (no use of it in
`veilcore-api`); a test should confirm a v2 commitment batches. The main contracts' own hashes
(`commit`, `licenseKey` and the rest) are untouched. The new format doesn't wait for main v2.

## 3. Claims contract v3

### 3.1 The idea

Each claim proves a fact about **the values behind a published fingerprint**, and publishes the
fingerprint P and R (both hiding). The reader computes C from them with SHA-256 and looks C up
as an anchored record. **The circuit never takes C as an input**, so there is no published C a
careless reader could trust without computing it. The only commitment a claim can be about is
the one its own published values hash to.

What the reader gets: the claim is about the record C = H(…, s, P, R), and C is either anchored
on a pinned main contract (a v2 record) or named by a bridge claim (an older record, 5.2), or it
is refused.

### 3.2 The circuits

"Fingerprint path" is for v2 records. "SHA path" works on the SHA side of any field record, v1
or v2. It is how older records get phone-sized claims, and it is the fallback if Midnight's
Poseidon is ever lost (4.5).

| Circuit | Path | Proves | Publishes | k (rows), compiler 0.36.1 |
|---|---|---|---|---|
| `proveValue2` | fingerprint | slot i holds field value v | s, i, v, P, R | **10** (634) |
| `proveRange2` | fingerprint | the number in slot i is ≥ t (or ≤ t); the slot is `uint` in the schema's terms, checked in the circuit | s, i, op, t, P, R | **13** (4,842) |
| `proveDistinct2` | fingerprint | two records under s differ in ≥ k comparable slots present in both; terms checked in the circuit | s, P_a, R_a, P_b, R_b | **13** (5,872) |
| `proveUnchanged2` | fingerprint | outside the mask, the two records' values are equal; the records differ | s, mask, P_a, R_a, P_b, R_b | **11** (1,778) |
| `proveValueByLeaves` | SHA | slot i holds value v, against 16 published SHA leaves | s, i, v, leaves, J, format, P (v2 only) | **13** (3,901) |
| `proveRangeByLeaves` | SHA | as `proveRange2`, against published SHA leaves | s, i, op, t, leaves, J, format, P (v2 only) | **14** (8,198) |
| `proveAttested` | either | a lab signed C | C, the lab's key | **13** (6,291) |

`proveAttested` is claims v2's circuit unchanged (with its response range check, A4). It takes
C directly, because a lab signs C. The message is unchanged, so a lab's signature works on
every claims contract.

On the SHA path the reader rebuilds S = H(fset, s, leaves), then X = H(`veilcore:v1:frecord`, S,
J) for a v1 record, or C as in 2.4 (with P as published) for a v2 one. The `format` value says
which; a wrong one gives a commitment that isn't anchored. The 16 published leaves are salted
(184-bit salts) and say nothing about the values, as SPEC 4.5 already says of an opening. One
trade-off is stated in 4.3.

Specified and measured but **not in the first deployment**:

| Circuit | What for | k (rows), 0.36.1 |
|---|---|---|
| `proveBridge` | an older record's values → a fingerprint (5.2) | 16 (49,869) |
| `proveDistinctByLeaves` | SHA-path fallback for v2 records | 17 (69,317) |
| `proveUnchangedByLeaves` | SHA-path fallback for v2 records | 16 (65,069) |

The SHA-path two-record claims are no smaller than today's (k=16–17), so they aren't worth
shipping unless the fingerprint path is lost. A new claims contract can always be deployed then.

### 3.3 State

As v1: no state that grows. A `claimSeq` counter and last-value event cells read per call from
the indexer: kind, schema, slot, op, param (value, bound or mask), the fingerprint and R of each
record, the leaves and J (SHA path), the v1 record (bridge), and the lab key (attested). Plus
the version fields claims v2 has: `contractVersion = 3`, and `predecessor` = claims v2's address,
for provenance only (SPEC 9.4, rule 2). Ledger 9 contract events were considered and left out,
as for v2: the checkers already read cells per call.

### 3.4 Measured sizes, side by side

Compiler 0.36.1 is what claims v3 would be built with (v2's pinned toolchain). 0.31.1 is v1's,
given because the 1 December scratch numbers used it. Rows in brackets.

| Claim | v1 claims (0.31.1) | v2 claims (0.36.1) | **v3 (0.36.1)** | v3 (0.31.1) |
|---|---|---|---|---|
| exactly this | 15 (29,339) | 15 (24,442) | **10 (634)** | 10 (1,015) |
| at least / at most | 16 (34,828) | 15 (28,884) | **13 (4,842)** | 13 (6,015) |
| two records differ | 17 (128,015) | 17 (110,797) | **13 (5,872)** | 13 (7,359) |
| only these changed | 17 (123,547) | 17 (106,775) | **11 (1,778)** | 12 (2,419) |
| lab signed | 13 (6,371) | 13 (6,291) | **13 (6,291)** | 13 (6,371) |
| exactly this, older record (SHA path) | – | – | **13 (3,901)** | 13 (7,768) |
| at least / at most, older record (SHA path) | – | – | **14 (8,198)** | 14 (12,872) |
| bridge (not first deployment) | – | – | 16 (49,869) | 16 (57,888) |

Notes:
- `proveRangeByLeaves` is 6 rows over 2^13. `proveBridge`'s leaves-published variant is 33,000
  rows, 182 over 2^15. Each is one optimisation pass from a step lower, which would put the
  bridge in reach of a good phone. Worth trying during the build; not counted on here.
- The browser prover for the new toolchain has not been measured. The MB figures use the
  12.5 KB/row measured with v1's browser prover, so they are estimates until phones are tested.
- The size guard (`contract/scripts/circuit-sizes.sh` today fails over k=17) becomes, for v3:
  fail if any fingerprint-path circuit passes k=13, or the SHA path passes k=14. Phone-sized
  is then enforced by CI, not hoped for.

### 3.5 Alternatives measured and not chosen

| Alternative | Measured (0.36.1) | Why not |
|---|---|---|
| The scratch sketch's shape: record hash recomputed in the circuit, schema terms checked | distinct k=15 (17,507) | 4× the rows; the record hash only joins public, hiding values |
| Schema terms published and checked by the reader instead of in the circuit | range k=10 (681), distinct k=11 (2,013) | Smaller, but a reader who forgets to compare the published terms with the schema document would silently report the wrong k. v1 fixed k and the comparable slots in the circuit so this can't happen; keeping that costs k=10→13, still sealing-sized. |
| Committing the full 32-byte values with `transientCommit<Bytes<32>>` | distinct k=14 (12,018, on 0.31.1) | 4× the rows; byte 31 is dropped by definition instead (2.1) |
| Poseidon written by hand in plain field arithmetic (so no dependency on Midnight's built-in) | ≈27 rows per full round, ≈21 per partial round: ≈1,500 rows per permutation, ≈25× the built-in (0.31.1, measured on 4–9 round pieces; a full 68-round circuit took the compiler over 4 minutes and was stopped) | A fallback only: as dear as SHA-256 inside a proof |
| Dropping the SHA side from v2 records (fingerprint only) | – | Removes the equivocation rule (2.7), but then binding rests on Poseidon forever, a shared number needs Poseidon to check, and there's no SHA fallback for claims |

## 4. Soundness and threat model

### 4.1 What each claim rests on

| Statement a reader relies on | Rests on |
|---|---|
| Record C existed by date d | SHA-256 (C, batch tree), Midnight's chain; unchanged |
| A shared number is the sealed one (SHA-only check) | SHA-256 |
| A fingerprint-path claim is about C's values | Poseidon collision resistance (leaves and root), SHA-256 (C), soundness of Midnight's proof system |
| A SHA-path claim is about C's values | SHA-256, proof-system soundness |
| A lab signed C | Schnorr over Jubjub with a Poseidon challenge (already so in claims v1 and v2), proof-system soundness |
| Nothing about hidden numbers leaks | Hiding of the salted leaves (4.3), and what the holder chose to publish |

**New assumption, stated plainly:** a fingerprint-path claim is sound only if Midnight's
Poseidon is collision-resistant. Dates and SHA-256 checks don't depend on it. A Poseidon
collision would let a holder who planned it at sealing time prove claims about values other
than the ones they'd later open. It wouldn't let anyone make claims about someone else's
record: that still needs the values and salts.

### 4.2 Midnight's Poseidon: what it is, checked here

From `midnight-circuits` 7.3.0 (`src/hash/poseidon/`), the version Midnight's ledger 9 uses
(`midnight-ledger`, `transient-crypto/Cargo.toml`, `^7.3.0`):

- Field: the BLS12-381 scalar field, p = `0x73eda753…00000001` (255 bits).
- Width t = 3, rate 2, capacity 1. S-box x^5. **8 full rounds and 60 partial rounds**; in a
  partial round only the last state element goes through the S-box.
- Round constants and the 3×3 MDS matrix from the Grain LFSR script of the Poseidon authors
  (`generate_parameters_grain.sage 1 0 255 3 8 60 <p>`, per the file's own header).
- Sponge (`transientHash`): the capacity element starts as **the input length**, so hashes of
  different lengths are separated by construction. Absorb two elements at a time by addition,
  permute, and output the first rate element. No padding for fixed lengths.
- `transientCommit(v, r)` = `transientHash(r, v…)`.
- `degradeToTransient(b)` keeps bytes 0–30 of a 32-byte value as one field element.

**Checked in this session, not assumed.** A 40-line Python reference written only from the
published constants and the description above (Appendix B) reproduces Midnight's runtime
(`@midnight-ntwrk/compact-runtime` 0.21.0) exactly on four vectors: 1, 2 and 17 inputs, and a
`transientCommit`. That shows the SPEC can pin the hash completely, and that other languages
can implement it.

**Cryptanalysis status (December 2026).**
- No published practical attack on a recommended full-round Poseidon instance. The algebraic
  attacks analysed by Grassi, Koschatko and Rechberger (ePrint 2025/954, TOSC 2025) leave
  Poseidon and Poseidon2 secure, but they found that the original round-count model was off in
  either direction depending on the instance. Midnight's instance has 60 partial rounds where
  the original paper's script gives 57 for this width and field. **Whether 60 still meets 128
  bits under the revised model is a question for the outside reviewer.**
- The Ethereum Foundation's Poseidon Cryptanalysis Initiative (from November 2024) produced
  round-reduced results and partial collisions on its challenge instances, and one full-round
  collision on a KoalaBear Poseidon (t = 16, x^3) whose MDS matrix the attacker chose after
  seeing the constants (ePrint 2026/1760). That model doesn't apply to a fixed published
  instance, but it is a reason to have the reviewer check Midnight's MDS matrix for the
  weak-matrix properties the literature describes.
- In August 2026 Ethereum's roadmap moved layer 1 away from Poseidon to SHA-2 or BLAKE. The
  reason given was proof-system speed (binary-field provers), not a break; a secondary report,
  linked in Sources.
- **Midnight itself depends on this exact instance.** Its Merkle trees hash every inner node
  with `transientHash` (`transient-crypto/src/merkle_tree.rs`); that includes Zswap's and
  VeilCore's own licence tree in the main contract. Lab signatures in claims v1 and v2 already
  use a Poseidon challenge. A break would be an emergency for Midnight as a whole, not for
  VeilCore alone.

### 4.3 Hiding: a guessable number stays hidden

The worry: germination is a number from 0 to 100, so could someone take a published fingerprint
and try all 101 values?

- `pleaf_i = Poseidon(psalt_i, v_i)`, where `psalt_i` is 248 uniform secret bits, different for
  every slot and record. To test one guess of v, an attacker has to guess `psalt_i` as well:
  2^248 tries per value. The sponge's generic security, with a 255-bit capacity, caps this at
  about 2^127. Either way it is out of reach.
- P is a hash of 16 hiding leaves, so it is hiding. R hashes S (salted SHA leaves, 184-bit
  salts) and J (canonical JSON with a 256-bit nonce), so it is hiding. A published claim reveals
  only what its statement reveals (the value for "exactly this", the bound for a range claim).
- An absent slot (value 0) is salted like any other, so whether a slot is filled isn't visible.
- Opening slot i reveals `salt_i` and `psalt_i` only. They are derived from `fieldSecret` through
  SHA-256 with the slot number, so they say nothing about other slots.
- With quantum search (Grover), 248-bit salts still need about 2^124 steps.
- **Trade-off on the SHA path.** `proveValueByLeaves` and `proveRangeByLeaves` publish all 16
  SHA leaves for good, where v1 shows them only to whoever is given an opening. They are still
  hiding (184-bit salts; about 2^92 against quantum search, per slot). What is lost is defence
  in depth: if a holder's `fieldSecret` alone leaked, each published leaf could be brute-forced
  slot by slot. Unpublished, an attacker would have to guess all 16 values and the JSON together.
  The `fieldSecret` is kept with the values themselves, so a leak of one is very likely a leak
  of both. Say this on the SHA-path screen's technical details.
- Unchanged from v1 and still to be shown on the claims screen (SPEC 4.5, disclosure
  accounting): each value or bound published narrows the number, and refusing to prove leaks as
  well.

### 4.4 Domain separation

- SHA-256: every hash has its own tag. The new ones are `veilcore:v2:fpsalt`,
  `veilcore:v2:frest` and `veilcore:v2:frecord`, and the hash id is a separate element of C.
  The v1 tags are untouched. Lengths: R and the v1 record hash are both 96 bytes but have
  different tags; C (160 bytes) has a length no other VeilCore hash uses.
- Poseidon: Midnight's sponge puts the input length in the capacity, so a leaf (2 inputs), a
  root (17), the Schnorr challenge (7) and Midnight's Merkle nodes (2) can't be confused across
  lengths. A leaf has the same length as a Merkle node and a `transientCommit` of a field, and
  is kept apart by its secret salt and its fixed position (it is only ever hashed into P). A
  leading tag element in each leaf was considered: it costs one more permutation per leaf, and
  the reviewer should say whether it is worth it. The root carries `TAG_P`.
- Across hash functions: C and every other SHA-256 value is bytes, P is a field element. They
  only meet in C, at a fixed position, as P32.

### 4.5 "transientHash is not guaranteed to persist between upgrades"

Midnight's documentation says `transientHash` "is not guaranteed to persist between upgrades"
and "should not be used to derive state data, but can be used for consistency checks". How this
design stays within that, and what happens if it changes:

- **Nothing long-lived rests on it alone.** C, the date, Bitcoin stamps and shared numbers are
  SHA-256. P is one input to C, named by its hash id. The v3 contract keeps no state derived
  from it (event cells are overwritten on every call). A claim uses it as a consistency check
  between the hidden values and P, which is the use Midnight's documentation allows.
- **Claims already on chain stay valid.** They were checked when their transaction was
  accepted, and a reader of one needs only SHA-256 (to compute C) and the chain.
- **The record names its hash.** `midnight-poseidon-1` is in the JSON and inside C. A future
  claims contract built on a changed Poseidon carries a new hash id. Its claims can't match a
  `midnight-poseidon-1` record: the reader would compute a different C, which isn't anchored.
  The failure is safe (no claim), never silent (a wrong claim).
- **The SDK pins the maths.** P is computed by VeilCore's own pinned implementation, checked
  against vectors, not by whatever `transientHash` a future runtime ships. Openings stay
  checkable forever (Appendix B is the proof that this is small).
- **If Midnight does change it,** by order of what still works:
  1. The v3 contract keeps working for as long as Midnight accepts its proof format, like every
     deployed contract (upgrades.md, *Known* 3 and 6).
  2. If a new toolchain is required and its Poseidon differs: "exactly this" and "at least /
     at most" move to the SHA path, still phone-sized (k=13–14). The two-record claims move to
     the SHA fallback circuits, on a computer (k=16–17, as today).
  3. To get phone-sized two-record claims back, a re-fingerprint bridge (old P → new P', with
     the old Poseidon written by hand, about 25 permutations at ≈1,500 rows each, estimated
     k=16) or the SHA-side bridge (5.2) moves records to the new hash without losing their date.
- **Ask Midnight for persistence (optional, decision 5).** MPS-0045 ("Persistent Full-Range
  Hashing into the Native Field", Proposed, 14 October 2026) asks for "a stable, named,
  circuit-cheap hash into `Field` that may derive state", and its open questions include
  whether the ledger's Poseidon can be that option. Compact issue #183 asks for `poseidon` and
  `sha256` as named circuits with stated guarantees. VeilCore's case (records sealed today and
  claimed about for decades) is a clear use case for both.

### 4.6 Threats

| Threat | Outcome |
|---|---|
| Claim with record A's P and record B's R | C is a mix and isn't anchored: refused |
| Claim about someone else's record | Needs their values and salts: impossible without an opening, as v1 |
| Anyone holding an opening of slot i | Can prove value and range claims about slot i, as v1 (SPEC 4.5 already says so) |
| Holder seals the two sides inconsistently | Every opening of an affected slot fails the both-sides check (2.7) |
| Range claim on a text slot | The numeric mask is checked in the circuit against the schema id |
| "At most 0.3%" on a record with no test | Absent is 0, a number is n + 2^64: impossible, as v1 |
| Distinct counted on absent slots | Both values must be non-zero, as v1 |
| Holder picks a lower k or other comparable slots | Terms are bound to the schema id in the circuit (3.5) |
| A reader trusts a published commitment | There is none: the reader has to compute C (3.1) |
| A future contract with a different Poseidon | Different hash id, so a different C: no false match (4.5) |
| v1 value with byte 31 set, then bridged | Only possible for a value v1's own rules call malformed; the holder could have sealed any value anyway. The bridge records it as the v2 encoding would |
| Replayed public inputs | Need a new proof, which needs the witness |
| A claims key swapped to accept false claims | No key after the deploy (decision 2); readers pin the key fingerprints |
| Repeated range claims narrowing a number | As v1: shown to the holder before proving (disclosure accounting) |

## 5. Older records, coexistence and rollout

### 5.1 Older (v1) records: the SHA path, no conversion

A `sha256/fields/v1` record gets `proveValueByLeaves` (k=13) and `proveRangeByLeaves` (k=14) on
v3, with nothing re-sealed and nothing bridged. Its date is its own anchor's. Its two-record
claims stay on claims v1 (live, k=17) or v2, on a computer, as today.

On the chain, every record so far is the team's own testing (contract-v2.md, 0.1). But
veilcore.org still seals v1 number records until it switches to v2 records, so the SHA path
matters for anything sealed before the switch.

### 5.2 The bridge (specified; build on demand, decision 3)

`proveBridge(schema, J1)` proves, on a computer (k=16, about 820 MB in a browser, seconds
natively): "the values of the v1 record whose set root is S1 are the values behind fingerprint
P". In the circuit: the 16 v1 leaves and S1 (SHA-256), and P from the same values (each mapped
by `degradeToTransient`) with fresh fingerprint salts. It publishes s, S1, J1 and P. The reader
computes the v1 record X = H(`veilcore:v1:frecord`, S1, J1) and checks its anchor. The reader
also computes R = H(`veilcore:v2:frest`, S1, J1), so later fingerprint-path claims publishing
(s, P, R) give a C that this bridge ties to X. Every later claim on that C is then a phone
claim about X's values, **dated by X's anchor**.

Nothing is re-sealed or re-anchored. Bridging the same X twice gives two fingerprints of the
same values, which is harmless. A bridge can't change values: they are fixed by S1 in the
circuit.

### 5.3 v1, v2 and v3 claims side by side

- Claims made on v1 and v2 stay valid for good. Readers keep reading them as they do now.
- v3 is a new address on the pinned list (kind: claims, version 3). SPEC 9.4 applies as is:
  each claim is read by the contract it calls, with nothing joined across contracts.
- A lab signature on C counts on every claims contract (same message).
- Two-record claims need both records in one format on one path: two v2 records (fingerprint
  path), or two v1 records on claims v1 or v2. A v1 record bridged (5.2) counts as v2 for this.

### 5.4 Reader and check page

`claim-check.ts` (site), `verify-claims.ts` (contract packages), `partner-kit` and the CLI each
gain a v3 reader:
1. decode the call on the pinned v3 address;
2. compute C (or X) with SHA-256 from the published values (3.1, 3.2);
3. look up the anchor with the existing anchor check;
4. apply the SPEC checks (schema document, slot type, lab key, reference record, mask and
   `supersedes`, disclosure accounting).

**No Poseidon on the check page.** Poseidon is needed only to make claims and to check a v2
opening both ways. Proving files (`proof-files.json`, keys.veilcore.org) get v3's keys and the
k=10–14 parameter files, which are far smaller downloads than today's k=17 ones.

### 5.5 SDK and SPEC changes

SPEC.md (veilcore-sdk), sections to edit:
- **4.1:** list `sha256/fields/v2`. Amend "requires no specialised runtime": dating and binding
  need SHA-256 only; the fingerprint needs the hash defined in the new section, fully specified
  there.
- **4.2:** add `fieldFingerprint` to the committed fields.
- **4.5:** unchanged for v1, except the sentence allowing "exactly one of the two identifiers"
  becomes three.
- **New 4.6 `sha256/fields/v2`:** sections 2 and 3.1 of this document; the hash
  `midnight-poseidon-1` with its parameters and constants (an annex); openings checked both
  ways; the claims and what a reader shall check (C computed, never taken; the SHA-only report
  rule); the new assumption stated as in 4.1.
- **9.2.1 and 9.4:** the v3 claims contract on the pinned list once it is deployed.
- **10:** new vectors. Poseidon (lengths 1, 2, 16, 17), fingerprint salts, v2 values (including
  text with byte 31 zeroed, and refusals of byte 31 set), P, S, R and C, both-sides openings,
  and refusals: one side mismatched, unknown hash id, missing `fieldFingerprint`, a v1 record
  carrying one.
- **12:** update what isn't yet specified.
- The copy in `bboard-ui/src/docs/SPEC.md` follows.

SDKs:
- **TypeScript** (`veilcore-sdk/src`): a new `poseidon.ts` (pinned constants, plain BigInt;
  tested against `compact-runtime` but not calling it); `fields.ts` (v2 build and openings);
  `commit.ts` (C); `types.ts`; `key-binding.ts` (accepts the new id); `verify.ts`; the generated
  evidence verifier.
- **Python** (`conformance/impl.py`, standard library only): Appendix B is most of the hash
  already.
- **Rust** (`veilcore-rs`, `fields.rs`, `lib.rs`): its own small implementation, cross-checked,
  rather than pulling in `midnight-circuits`.
- **Application repo:** a new `contract-v3/` holding the claims contract only (contract-v2/
  stays exactly as deployed), with its `fields.ts`, `field-schema.ts`, `verify-claims.ts`, tests
  and the size guard; `api/src/claims-api.ts`; `bboard-cli/src/claims-menu.ts`; the site's
  `prove-number.ts`, `claims-call.ts`, `claim-check.ts`, `zk-material.ts`, `config.ts` and
  `ProveNumber.tsx` (every string in all five languages, nothing new on a default screen; claims
  already live under "Prove a fact"); `partner-kit`; and the docs (claims-design.md,
  fingerprints, a new deployment record revision).

### 5.6 Deploying claims v3 (upgrades.md, contract-v2.md section 5)

A new version is a new contract at a new address. Nothing is moved and v1 and v2 are not
touched:

1. Build with the pinned toolchain (0.36.1, or the release then pinned). The keys are built on
   Hunter's Mac and rebuilt on a second machine to match, as for v2. Publish the key
   fingerprints in the fingerprints file and the proving files on keys.veilcore.org.
2. Preprod: deploy, smoke run (one claim of each kind), `verify:deployment`.
3. Mainnet, from Hunter's Mac only: deploy with a temporary key, insert the 7 keys (`V4` slot)
   in one wallet session, then `verify:deployment`, then one mainnet claim of each kind
   (team-only records).
4. Then, per decision 2: `retire` through `scripts/committee` (an empty committee, as claims v1
   has had since 8 October). The committee tool's mainnet gate needs one more named exception
   ("claims v3: the inserts listed in its fingerprints, then one `retire`"), with tests that
   anything else is refused. That is a change to `scripts/committee`, so Hunter merges it.
   Announce the retire in the deployment record before the deploy, so it is part of the
   published plan.
5. New deployment record revision; pin in `deployments/mainnet.json`, SPEC 9.2.1 and every
   checker; then switch the site's claims and its new number records to v2 and v3.

Until the professional audit: team-only records, as for v2.

## 6. Should anything else use a field hash?

Every in-circuit SHA-256 use in both contracts, and the verdict:

| Where | What | Verdict | Why |
|---|---|---|---|
| Main: `commit`, `recoveryCommit` | identity and recovery commitments | **Stay SHA-256** | Long-lived public commitments, stored as state keys and reused across versions ("same secret, same commitment"); Midnight says the field hash shouldn't derive state. Circuits are already k ≤ 14. |
| Main: `licenseCommit`, `licenseKey` | licence entries, tree leaves | **Stay** | State keys. The tree's inner nodes are already Poseidon by Midnight's design; that is Midnight's to carry through upgrades. |
| Main: `presentationTag` | what a licence presentation publishes | **Stay** | Recomputed off-chain by the verifier with its challenge, and must stay checkable for years |
| Main: `obligationKey` | obligation entries | **Stay** | State keys |
| Main: batch tree (SPEC 5, off-chain) | dates | **Stay** | Interop: OpenTimestamps, Bitcoin, any language |
| Claims v1/v2: `fieldLeaf`, `fieldSetRoot`, `fieldRecord`, `schemaId` | v1 records | **Stay (frozen)** | They define v1 records; v3 reuses them on the SHA path |
| Claims: `schemaId` in v3 | binding the terms | **Stay** | Schema ids are public, long-lived identifiers that readers recompute from the document |
| Claims: `attestationMessage` (`veilcore:v1:fattest2`) | covers the byte a field drops | **Stay** | A field-only message (`transientHash` of the commitment's two-element form) would save about one SHA-256 block, but every lab's signing code and every signature would change. `proveAttested` is already k=13. Its Poseidon challenge is an existing dependency, covered by 4.5. |
| Record format: leaves and set root | in-circuit claims | **Add the fingerprint** (this design) | The only place where in-circuit cost is what keeps phones out |

So the shoe fits one place only. Everywhere else SHA-256 is either cheap enough already, or it
is a long-lived public value that has to outlive any one hash's guarantees.

## 7. Effort and order of work

| Step | What | Who | Time |
|---|---|---|---|
| 0 | This design reviewed by a separate reviewer agent; Hunter's decisions 1–5 | agents, Hunter | 1–2 days |
| 1 | SPEC 4.6 draft, the Poseidon annex, the vectors; the TS, Python and Rust implementations; cross-checks (section 8) | agents | 1.5–2 weeks |
| 2 | `contract-v3/`: 7 circuits, simulator tests that the SDK's P equals the circuit's, the size guard, mutation tests, an attack round by an agent that didn't build it | agents | 1–1.5 weeks |
| 3 | Site, CLI, partner kit: v2 records, phone claims, the v3 reader, five languages, complexity budget, end-to-end tests | agents | 1–1.5 weeks |
| 4 | Preprod deploy and smoke run; **Hunter's own phones** (iPhone and Android, each claim) | agents, Hunter | 3–5 days |
| 5 | Mainnet deploy from the Mac, key retire (decision 2), team-only use | Hunter | 1 day |
| 6 | Professional audit, together with v2 (decision 4); then the public switch | outside reviewer | 4–8 weeks from booking |

About 4–6 weeks of agent work before the audit. Most of it is steps 1 and 3 (spec, three SDKs,
site), not the circuits. Merges of steps 1–3 follow the agent merge rule in CLAUDE.md where it
applies. The `contract-v3/`, `scripts/committee` and deploy changes wait for Hunter.

## 8. Attack-test plan

**Independent review.** A reviewer agent that built none of it reviews the design and then the
code against: each circuit's statement in this document; the binding argument (2.7); hiding
(4.3); domain separation (4.4); "C is computed, never taken" (3.1); and the public-wording and
five-language rules. Then the professional audit (decision 4), with these questions written
out: the 60 partial rounds under the 2025 Gröbner model; Midnight's MDS matrix; whether leaves
need a tag element; the SHA-path leaf publication.

**Test vectors checked against a second implementation.**
1. Poseidon: VeilCore's TS implementation, the Python reference (Appendix B; it already matches
   Midnight's runtime on four vectors) and the Rust one, all against `compact-runtime`'s
   `transientHash`. More lengths (0 to 20), edge inputs (0, p−1) and a few thousand random
   inputs.
2. **Constants regenerated independently**: run the Grain LFSR generator from the published
   arguments (`1 0 255 3 8 60 p`) and compare every round constant and the MDS matrix with
   `midnight-circuits`. That catches a wrong or changed constant table.
3. Full v2 records (values, both salts, both leaf sets, S, P, R, C, openings) generated by TS
   and checked by Python and Rust, and by the conformance runner over standard input as for
   every other vector.
4. **SDK against circuit:** compile v3, run every circuit in the Compact simulator with
   witnesses built by the SDK, and check the circuit's published P equals the SDK's P. This is
   the test that the off-chain and in-circuit hashes agree, the most likely real bug.

**Attack tests (each a test that must fail to prove, or must be refused by the reader):** a P
and R from two records; a wrong schema or terms; a range claim on a text slot; "at most" on an
absent slot; distinct counted on absent slots; unchanged with the same record twice; a value
with byte 31 set; a v2 opening with one side altered; an SHA-only check shown next to a
fingerprint claim; a claim read with the wrong hash id; a SHA-path claim with the wrong `format`
or leaves from another record; a slot index of 16 or more; the bridge with v1 values not matching
P. Plus mutation testing of every `assert` and of the reader's C computation (as v1's 71
mutants), and the compiler-issue tests v2 already runs (the `sealed` write check, the signature
round trip).

**Phones.** Before the site switches: every claim proved on Hunter's iPhone and an Android
phone (the 10-minute test, repeated per claim), with the time and whether the page held.

---

## Appendix A. The measurement circuits

Compiled with `compactc --skip-zk` and sized with `zkir mock-compile` (0.31.1) and
`zkir-v3 mock-compile` (0.36.1, the release whose checksum is pinned in
`contract-v2/compiler-checksums.txt`; it matched). Measured on 1 December 2026. The claims v2
source compiled with 0.36.1 gave the baseline in 3.4. The heart of the fingerprint path, as
measured:

```
circuit pleaf(v: Field, s: Field): Field { return transientHash<Vector<2, Field>>([s, v]); }
circuit proot(l: Vector<16, Field>): Field {
  return transientHash<[Field, Vector<16, Field>]>([10142944649321515938405668033603577404024182 as Field, l]);
}
circuit fp(v: Vector<16, Field>, s: Vector<16, Field>): Field { return proot(map(pleaf, v, s)); }

export circuit distinctP(schema: Bytes<32>, restA: Bytes<32>, restB: Bytes<32>): [] {
  const s = disclose(schema);
  const tm = terms();
  assert(tm.k >= 1, "k");
  assert(schemaOf(tm) == s, "terms");                 // 2 SHA-256 blocks: the only SHA left
  const a = fA(); const b = fB();
  const d = fold((acc: Uint<8>, c: Boolean, x: Field, y: Field) =>
    (c && x != y && x != (0 as Field) && y != (0 as Field) ? acc + 1 : acc) as Uint<8>,
    0 as Uint<8>, tm.comparable, a, b);
  assert(d >= tm.k, "differ");
  oFpA = disclose(fp(a, psA())); oFpB = disclose(fp(b, psB()));
  oRestA = disclose(restA); oRestB = disclose(restB); oSchema = s;
}

export circuit rangeP(schema: Bytes<32>, slot: Uint<8>, bound: Uint<64>, rest: Bytes<32>): [] {
  const s = disclose(schema); const i = disclose(slot); const t = disclose(bound);
  assert(i < 16, "slot");
  const tm = terms();
  assert(schemaOf(tm) == s, "terms");
  assert(maskHas(tm.numeric, i), "numeric");
  const n = num(); const l = pLeaves();
  assert(inPlaceF(l, i, pleaf((n as Field) + 18446744073709551616, pSalt())), "opening");
  assert(n >= t, "bound");
  oFpA = disclose(proot(l)); oRestA = disclose(rest); oSchema = s; oSlot = i; oParam = t as Field;
}
```

`schemaOf`, `maskHas`, `fieldLeaf` and `fieldSetRoot` are v1's. The SHA-path circuits take the
16 leaves as a disclosed argument and recompute one leaf. The bridge recomputes the 16 v1 leaves
and S1, and P from `map(degradeToTransient, values)`. These are test circuits, not the contract:
the contract adds the event cells, version fields, error messages and `proveAttested`.

## Appendix B. Midnight's Poseidon in 40 lines, and the first vectors

Written only from the parameters in 4.2 and the constants file
(`midnight-circuits-7.3.0/src/hash/poseidon/constants/blstrs.rs`, values given as canonical
little-endian limbs). It matched `@midnight-ntwrk/compact-runtime` 0.21.0 on every vector below;
a Montgomery-form reading of the constants matched none, which settles how the table is stored.

```python
import re
P = 0x73eda753299d7d483339d80809a1d80553bda402fffe5bfeffffffff00000001

def load(path):
    vals = []
    for m in re.finditer(r"from_raw\(\[\s*([^\]]+)\]\)", open(path).read()):
        limbs = [int(x.strip().rstrip(','), 0) for x in m.group(1).split(',') if x.strip()]
        vals.append(sum(l << (64 * i) for i, l in enumerate(limbs)) % P)
    rc = [vals[i * 3:(i + 1) * 3] for i in range(68)]          # 8 + 60 rounds, width 3
    mds = [vals[204 + i * 3:204 + (i + 1) * 3] for i in range(3)]
    return rc, mds

def perm(s, rc, mds):
    s = [(x + k) % P for x, k in zip(s, rc[0])]
    for r in range(68):
        full = r < 4 or r >= 64                                # 4 full, 60 partial, 4 full
        s = [pow(x, 5, P) for x in s] if full else [s[0], s[1], pow(s[2], 5, P)]
        nxt = rc[r + 1] if r < 67 else [0, 0, 0]
        s = [(nxt[i] + sum(mds[i][j] * s[j] for j in range(3))) % P for i in range(3)]
    return s

def transient_hash(elems, rc, mds):
    st = [0, 0, len(elems) % P]                                # input length in the capacity
    for i in range(0, len(elems), 2):
        for j, c in enumerate(elems[i:i + 2]):
            st[j] = (st[j] + c) % P
        st = perm(st, rc, mds)
    return st[0]

def transient_commit(value, opening, rc, mds):
    return transient_hash([opening, value], rc, mds)
```

| Input | `transientHash` (decimal) |
|---|---|
| [1, 2] | 33852961970927025159829408976690548924952885524395353086236132427166834970999 |
| [0] | 9620025776880078320084866401708960911381310259544672466178048295274965038202 |
| [TAG_P, 1000003·1, …, 1000003·16] | 50619762366545648726601825630558895000532305538514304978177533372323569840758 |
| `transientCommit(5, opening 7)` = [7, 5] | 6841749894547257638378898306330121071539562772614471012998053919874149419689 |

And `degradeToTransient(bytes 0x01, 0x02, …, 0x20)` = `0x1f1e…0201`: bytes 0–30 little-endian,
byte 31 dropped.

## Sources

Read or run for this document:

- VeilCore: `contract/src/veilcore-claims.compact`, `contract/src/veilcore.compact`,
  `contract-v2/src/veilcore-claims.compact`, `contract-v2/compiler-checksums.txt`,
  [claims-design.md](../claims-design.md), [upgrades.md](../upgrades.md),
  [contract-v2.md](../contract-v2.md), [deployment-record-revision-5.md](../deployment-record-revision-5.md);
  veilcore-sdk `SPEC.md` sections 4, 5, 9.4 and 10.
- midnight-ledger (local clone, `fc055a9`): `transient-crypto/src/hash.rs` (`transient_hash`,
  `transient_commit`, `degrade_to_transient`, `upgrade_from_transient`),
  `transient-crypto/src/repr.rs` (byte arrays as field elements),
  `transient-crypto/src/merkle_tree.rs` (Merkle nodes with `transient_hash`),
  `onchain-runtime-wasm/src/primitives.rs`.
- midnight-circuits 7.3.0 (crates.io): `src/hash/poseidon/constants/mod.rs` (width, rate,
  rounds), `constants/blstrs.rs` (constants, generator arguments), `poseidon_cpu.rs` (S-box,
  partial rounds, sponge with the length in the capacity).
- Compact toolchain 0.36.1, `compactc_v0.36.1_x86_64-unknown-linux-musl.zip`, SHA-256
  `9d5fedfe…ca27f9` (matches the pin), https://github.com/midnightntwrk/compact/releases/tag/compactc-v0.36.1
- Midnight, `transientHash`: https://docs.midnight.network/api-reference/compact-runtime/functions/transientHash
- MPS-0045, Persistent Full-Range Hashing into the Native Field (Proposed, 14 Oct 2026):
  https://github.com/midnightntwrk/midnight-improvement-proposals/blob/main/mps/mps-0045-persistent-hash-to-field.md
- Compact issue #183, named hashes: https://github.com/LFDT-Minokawa/compact/issues/183
- Grassi, Koschatko, Rechberger, *Poseidon and Neptune: Gröbner Basis Cryptanalysis Exploiting
  Subspace Trails*, ePrint 2025/954: https://eprint.iacr.org/2025/954
- Jo, *Midpoint Reset: A Full-Round Poseidon Collision from an Adaptively Chosen MDS Matrix*,
  ePrint 2026/1760: https://eprint.iacr.org/2026/1760
- Ethereum's move away from Poseidon, and the Initiative's results (secondary report):
  https://postquantum.com/security-pqc/ethereum-roadmap-drops-poseidon/
- Poseidon paper (parameter script and round numbers): https://eips.ethereum.org/assets/eip-5988/papers/poseidon_paper.pdf
