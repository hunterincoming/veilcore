# Two-party genetic comparison: design

Research design, 16-17 Dec 2026. Status: **RESEARCH DEMO: not for real breeders' markers,
not audited, not built for the site.** The prototype is in this folder. Nothing here
touches `contract/`, the site's default screens, the registry or the sponsor.

## 0. Where this stands (17 Dec 2026)

Each side can now run a command-line helper (`bin/veilcore-compare`, section 16) that reaches
the other side through a relay that only forwards bytes, over TLS 1.3 with both sides' keys
pinned from the request. The comparison runs behind one engine interface (`src/engine.ts`)
with three engines:
**emp-ag** (`src/engine-emp.ts`, `engine-emp/`), which is the direction; **Polytune**
(`src/engine-polytune.ts`, `engine/`), kept as a comparison only; and this folder's own
semi-honest engine, kept only to show the forgery a malicious-secure engine is for.

**Still open, first:**

1. **Nothing here is audited.** emp-ag's author says of it "AI-assisted rewrite, not yet
   audited ... do not deploy it without your own audit"; its libraries say "reviewed by its
   maintainer and by automated tooling, not by an independent security audit" and "no
   systematic constant-time guarantee". Our wrapper (`engine-emp/main.cpp`) is unreviewed.
   The helper, tunnel and relay had one independent attacker review on 17 Dec: no wrong
   answer and no leak found, five should-fix findings, all fixed with tests (section 16). A
   second pass found the fixes hold and raised five smaller items, fixed with tests and not
   yet re-checked. Nothing has been reviewed outside the team's own agents. Every statement below is "the engine states X; our tests
   show A, B, C", never more.
2. **The tests are about the answer not being forged. They say nothing about what a cheating
   side can learn about the other side's markers.** No test here measures that.
3. **Polytune is not to be relied on for privacy against a cheating side.** A question about
   its preprocessing was confirmed by an independent read and reported privately to its
   maintainers on 17 Dec. The details are deliberately not in this repository. Polytune stays
   only as a second implementation to compare numbers and behaviour against.
4. **No browser, and no run across two machines yet.** emp-ag is native C++ with no WASM
   build. The helper is built to work across machines but has only run with both helpers and
   the relay on one Linux machine; macOS is untested.
5. **Lab-binding is the working mode and is the weaker guarantee** (section 14): it ties a
   side's input to a second commitment its laboratory signed, not to the record's own
   leaves. Leaves stay as the fallback.
6. Unchanged limits: one answer is one bit; the side with the first look can walk away (and a
   relay that cuts the last bytes can do the same: one tamper case ended with one side holding
   the true answer and the other none); two holders who want the same answer can sign it
   without computing (collusion); nothing is signed or read from Midnight; the request's date
   and author are not checked. The relay operator still sees who talks to whom, when, and how
   many bytes (section 16). Nothing ties a helper's key to a person; the request names keys.
7. emp-ag's statistical security parameter is 40 bits by default (as is Polytune's).

**What a test shows for emp-ag** (two engine processes per session):

- **All 14 protocol tests pass on it** (`npm run test:emp`): request, session log,
  lab-signature and lab-binding checks, both first-look choices, refusals before computing,
  malformed messages, and two separate processes each loading only its own files. Both sides
  seal the same result, which names the engine and its commit.
- **The C2 forgery fails** (`attack/engine-emp.test.ts`). A side that puts in other values
  gets "no result" on both sides, in lab-binding and leaf mode, from either role. A side
  that merely lies about what its engine said gets nothing sealed. A wrong circuit, a wrong
  session, or a stranger without the values gets nothing, in either role, and no message
  names a side. With the semi-honest engine the same forgery still succeeds; that test is
  kept as the contrast.
- **One bit flipped in transit, about 100 places across all four directions:** neither side
  ever accepted a wrong answer. Who noticed (three runs; counts vary with the randomness):
  the receiving side by one of its checks in 51, 53 and 48; the receiving side because the
  message no longer parsed in 26, 26 and 28; and in 24, 22 and 25 only the SENDING side's own
  unchanged check ended the run before the receiving side had noticed anything.
- **Those sender-only cases, run again with a sender that does not stop.** A test-only build
  of the engine (`attack/emp-test-ignore-check.patch`) ignores the named check and carries
  on; where the sender then stopped at another of its own checks, that one was ignored too,
  up to three deep. In all 25 cases the receiving side then refused by one of its own checks
  (23 after the sender ignored its checks; in 2 the sender's check did not fire on the rerun
  and the receiver refused anyway). **None ended with a wrong answer.** This tests our
  harness and the engine's second line of checks; it is not a proof, and it covers only
  single flipped bits.

**How emp-ag fixes the key for authenticated bits (a claim to be checked by an independent
reader, read-only, emp-ot `5215f259`, emp-ag `2f7c1e90`).** In the engine we no longer use,
the side holding the key sends a per-bit correction the other side cannot check. Reading
emp-ot, that message does not exist here:

- The key holder's Delta is its base-OT choices. `emp-ot/ot_extension/softspoken/softspoken.cpp`
  lines 196-210 build the choice bits from `delta_bool` ("if (delta_bool[o + m]) alpha |= 1 << m;
  choices[o + (j-1)] = !((alpha >> (j - 1)) & 1);") and call
  `base_ot->recv(received.data(), ..., choices.data(), total)`.
- The corrections on the wire go the other way. The file's design note (lines 43-45): "OT-receiver
  side batches the n-1 d_buf_i = u_canonical ^ u_i vectors into one io->send_block; OT-sender
  side reads them with io->recv_block and applies the per-bit XOR to w_planes_i."
- For a chosen bit, `emp-ot/ot.h` lines 230-248 (`RandomCOT::send_cot`): the key holder calls
  `rcot`, then `io->recv_bool(...)` one bit per COT from the other side, and adjusts its own
  key locally ("data[i] ^= flip & tab[bo[i]]" with "flip = Delta ^ makeBlock(0, 1)"). It
  sends nothing.
- emp-ag takes Delta from that stream (`backend/ashare/ashare_gen.h` line 218,
  "Delta = mint_->delta();") and refuses a supplied stream that runs under another one
  (`backend/ashare/softspoken_mint.h` lines 320-321, "COT streams: a sender stream does not
  run under the Delta it was given").

So, as read: one Delta per session, fixed by the key holder's base-OT choices, with no
key-holder message in which a different key per bit could be carried. What a cheating
receiver of the COTs can do (inconsistent corrections, a malformed tree) is what the PPRF
and subspace-VOLE checks described at lines 56-86 of the same file are for; their comments
bound it to guesses about bits of Delta, each caught with some probability. Whether the code
does what its comments say has not been checked by us.

**Measured, 16 loci, two processes on this machine** (2 vCPUs; total bytes both ways):

| | emp-ag | Polytune | semi-honest prototype |
|---|---|---|---|
| lab-binding, 45,757 AND gates | 5.6 MB, 0.38 s, 55 MB memory (whole session about 1 s) | 88 MB, 1.9 s, 64 MB | about 1.5 MB, under 1 s (estimated) |
| leaves, 727,555 AND gates | 72 MB, 2.6 s, 0.6 GB (whole session about 10 s, most of it writing and reading the 115 MB circuit file) | 1.38 GB, 24-36 s, 0.9 GB | 24 MB, about 3 s |

**What a test shows for Polytune** (comparison only; `attack/engine.test.ts`): the same
circuits give the true answer; the C2 forgery fails (junk values give no result; a flipped
output share is refused by its MAC); a changed output message from the candidate is refused;
and in the bit-flip sweep no side accepted a wrong answer, though some changes went unnoticed
with the true answer (9 and 15 of 86 in two runs) and in a few only the changing side's own
check stopped the run. See item 3 before reading anything into these.

**Which stated protocol property covers which attack.** These are the papers' claims and the
engines', not ours. Both engines implement the same family of protocol; the error names in
the table are Polytune's, and emp-ag's counterparts are in the sweep log (`c_gamma MACCheck`,
`share-MAC hash mismatch`, `leaky-AND check failed`, the SoftSpoken checks):

| Attack (section 4 row) | Covered by |
|---|---|
| Reference garbles a different circuit, or sends a false decoding (rows 2, 3; C2) | Authenticated garbling (Wang, Ranellucci, Katz, CCS 2017; the multi-party version Polytune implements is "Global-Scale Secure Multiparty Computation", same authors, CCS 2017): every garbled row carries the garbler's share of the wire mask with an information-theoretic MAC from the preprocessing, which the evaluator checks; output mask shares are MAC-checked by the receiver (`InvalidOutputMac` in Polytune), and the label the evaluator returns must be one of the garbler's two (`InvalidOutputLabel`). The papers prove security with abort against a malicious party controlling all but one of the parties |
| Selective failure (row 13): corrupt something so that whether the other side aborts leaks an input bit | Same papers: the evaluator only ever sees wire values masked by random bits the garbler does not know, so whether a corrupted row is hit does not depend on the real inputs. Inputs enter as masked bits, not through per-input oblivious transfers the garbler chooses messages for |
| Oblivious transfer consistency (row 13, L-d) | The only OTs are in preprocessing. emp-ag: CSW base OTs, SoftSpoken extension (Roy 2022) with its PPRF and subspace-VOLE checks, then the KRRW18 leaky-AND check and bucketing, at 40-bit statistical security. Polytune: Chou-Orlandi, KOS15, the 2017 papers' leaky AND |
| Candidate reports another answer (row 4; C1) | As row 2: MAC-checked shares and label check, both ways |

**Output handling.**
- *Who learns first:* with emp-ag the outputs are opened to the request's `firstLook` side
  first and to the other side second, each opening checked by the side receiving it. (With
  Polytune the first-look side is made the evaluator, which receives the other side's output
  shares before sending its own.) Tested both ways on both engines.
- *Can they stop there:* yes. The other side then has no answer and its engine reports an
  error; its log already has the session. No two-party protocol prevents this.
- *What ties the answer to the two records:* the result record carries both record
  commitments, the circuit id (a hash of the circuit, whose constants are both records'
  leaves or bindings), the request hash, the session id and the engine's name and commit.
  Before computing, the two engine processes are also bound to a hash of the session id, the
  circuit id and who looks first (emp-ag: as its session id, so a mismatch fails its setup).
  The result record (the claims-key signature) is still not signed; the receipt is, by both
  parties' keys (see below). Each record's lab signature is still checked
  off-chain only.

**Engines compared** (read 16-17 Dec 2026; commits in `engine/README.md` and `engine-emp/README.md`):

| Engine | What it states | Activity | Verdict |
|---|---|---|---|
| **Polytune** (SINE Foundation, Rust) | Implements the multi-party WRK17 protocol; "secure against malicious adversaries that can control up to all-but-one of the parties". "Being actively developed, so expect breaking changes." No audit claimed | Commits within the week; a WASM example in the repo | **Comparison only.** Took our circuit unchanged and has a browser path, but 16 to 19 times the traffic of emp-ag, and see item 3 above |
| **emp-ag2pc** (the protocol authors' C++) | Malicious two-party authenticated garbling with the KRRW18 improvements | **Archived 24 Nov 2026**: "no longer maintained and receives no fixes, including security fixes" | **Out.** Replaced by emp-ag |
| **emp-ag** (Xiao Wang, co-author of the protocol; C++) | Authenticated garbling for n >= 2 parties (WRK17b with the KRRW18 leaky AND, half-gates, SoftSpoken OT, CSW base OT). "AI-assisted rewrite, not yet audited ... do not deploy it without your own audit". It does not say which parts the AI assistance covers | One author, commits within two weeks, its own adversarial tests | **The direction.** Wired in natively behind the engine interface; all protocol tests pass on it. No WASM build exists; the older emp-wasm port (of emp-ag2pc) is unmaintained |
| **mpz** (TLSNotary, Rust) | "Limited to being used to implement TLSNotary. It is not intended for general public use"; "should not be used in production". Its garbling crate ships only a `semihonest` protocol; malicious security in TLSNotary comes from its own surrounding design, in which one side's inputs are opened at the end | Very active (commits daily) | **Out.** Does not offer malicious two-party computation with both inputs kept private, which is exactly our setting |

If none of these survives review, the fallback is dual execution (each side garbles once, the
outputs are compared), which leaks at most one bit of a side's input per run to a cheat who
accepts being caught half the time. That one bit would have to be stated wherever the result
is shown.

Labels like A2, A4, B and C0-C3 are sections of the team's plan for examiner-grade two-record
proofs: A2 the examiner request, A4 a lab-only marker-panel form, C0 the neutral lab, C1 a public
reference, C2 two-party computation, C3 collaborative proofs.

Read with: `docs/claims-design.md`,
`docs/lab-signing.md`, SPEC 4.5 / 11.12, and the examiner request being built in
`feat/examiner-request` (plan section A2).

---

## 1. The problem in one paragraph

One party holds a reference variety's marker profile. Another holds a candidate's. Someone (an
examining office, a licensee, a court) wants a yes/no answer: "do these differ in at least k
markers" (distinctness) or "are they at least t % similar" (identity, essential derivation).
Neither holder will show its markers to the other or to the asker. Neither holder should be
able to steer the answer by typing in made-up markers.

What a third party can check later, and what it cannot: it can check that two laboratories
signed the two records and that both holders signed the answer. It **cannot check that the
answer is true** without both profiles. Two holders who both want the same answer (a licensor
and a licensee in front of an office, say) can sign it without computing anything. The
co-signed result is evidence only as far as the two signers' interests are opposed.

## 2. Recommendation

**Do two things, in this order.**

1. **Now, on what is already on mainnet: the neutral-lab route (plan C0) plus the examiner
   request (A2).** A lab that sees both samples signs only the comparison; the holder proves
   the bound the examiner asked for with `proveRange` + `proveValue` + `proveAttested`. This is
   how EDV arbitration and DUS reference work is done today. It is the examiner-grade answer
   for 2027. Nothing in this document replaces it.

2. **In research: lab-bound garbled-circuit comparison (plan C2 with binding (i)).** Each
   holder keeps its own lab-signed record on its own device. The two devices run a two-party
   computation (2PC) over a circuit that:
   - recomputes, from each side's private values and salts, the **leaves of that side's
     lab-signed record** and compares them with the record's real leaves, which are public
     constants of the circuit (both sides saw them and checked them against the lab-signed
     commitment). Under an engine that forces both sides to run this circuit, a side that feeds
     in anything but its sealed values gets no answer. **The prototype's engine does not force
     the reference side to** (section 4);
   - requires a public minimum number of markers present on both sides;
   - counts comparable slots that differ with both present (for "at least n" this is what
     `proveDistinct` does on chain), or a similarity score for SNP panels;
   - outputs two bits only: `valid` (inputs matched and enough markers were present) and
     `result`. `valid = 0` does not say why, or whose input it was.

   The result becomes an ordinary sealed record (a research schema, no genotype in it) that
   both sides seal identically, both sign with their claims keys, and both publish with the
   existing `proveAttested` on Midnight. v1 is unchanged.

**Why this and not the alternatives** (detail in section 9):

| Option | Why not first |
|---|---|
| PSI / cardinality-PSI | Allele values are low-entropy (a locus has a handful of alleles), so without binding a side can probe the other's profile with chosen inputs; and plain PSI-CA reveals the exact count, not one bit. Binding PSI inputs to a SHA-256 commitment needs the same in-circuit hashing we do here, so it saves nothing. |
| Homomorphic encryption | Works (iDASH), but the threshold step is slow, and it has the identical binding problem. No gain at 16 to 1,000 markers. |
| Collaborative zk-SNARK (co-SNARK) | The best end state (one proof, checked on Midnight), but the tooling targets Groth16 / Plonk / UltraHonk, is unaudited by its makers' own description, and nothing targets Midnight's prover. Would also need a new contract. Watch it. |
| Trusted hardware | Trusts a chip vendor with the genotypes. Against VeilCore's privacy stance. |
| 2PC with no binding | The flaw the plan names: the candidate can always get "distinct" by typing junk, and repeated runs leak the other profile one bit at a time. Binding is the whole point. |

Garbled circuits fit because the inputs are small (16 x 32-byte values, or 1,000 SNPs packed
into 8 slots), the comparison is a few thousand gates, and the expensive part, SHA-256 for the
binding, is a well-studied boolean circuit that every garbled-circuit engine already handles.

## 3. How it works, step by step

Two roles: **reference holder** and **candidate holder**. Either one may also be the examiner's
own office, if the office holds the reference.

0. **Before.** A lab sealed each profile under the same published marker-panel form (plan A4)
   and signed its commitment. A **request** names the two record commitments, the form, the
   comparison, the minimum number of markers that must be present on both sides, and which
   side sees the answer first. In the prototype the request is a JSON file; in the full design
   it is the examiner request (A2, `feat/examiner-request`), dated on Midnight. *Prototype:
   the request's date and the requester's identity are not checked.*
1. **Own checks.** Each side loads the request and refuses unless: it is well formed and not
   trivial (no "at least 0", no "at most n" that can hold with nothing compared, no
   self-comparison); it names this side's record in this side's role; this record has at least
   the minimum markers present; and this side's own log holds no *different* question about the
   same pair (unless the holder consents again). The comparison is read from the request,
   never typed.
2. **Agree.** Each side sends its protocol version, role, the request's hash, its record's
   commitment, a nonce and a key-exchange key. Each refuses unless the other side's request hash
   and record match the request. Both compute the session id (hash of both messages in
   canonical form) and **compare it before anything is opened or computed**. The session is
   then written to this side's log, so a session the other side abandons still counts.
3. **Show leaves and the lab signature.** Each side sends its 16 leaves (`SHA-256(value ||
   salt)`), the record's JSON digest and the lab's signature on the record (the data
   `proveAttested` publishes). The other side recomputes the commitment and checks that it is
   the one the request names, and that the signature verifies under a lab key **on its own
   allow-list**, using the claims contract's own off-chain check. Leaves are salted with 184
   random bits per slot and disclose nothing about the values. *Prototype: whether the
   `proveAttested` call is on Midnight, and its date, are not checked.*
4. **Same circuit.** Both build the circuit from the form's comparable slots, the comparison,
   the minimum and **both records' leaves as constants**, hash its Bristol-format text, and
   check the two ids agree. Anyone with the request and the two sets of leaves can rebuild it.
5. **Compute.** Each side's private input is only its own values and salts. The candidate
   side returns its output **labels**; the reference side accepts only labels it made itself,
   so the candidate cannot report an answer it did not compute. The decode bits, the labels
   and the result commitment travel encrypted between the two sides.
6. **Seal.** If `valid` is 0 the session ends with "no result" and names nobody. Otherwise
   both sides build the same result field set (schema
   `veilcore/research/two-party-compare-result/v1`) and compare commitments. *Not wired in the
   prototype:* each side signing that commitment with its claims key, and `proveAttested`
   once per signature.

## 4. Threat model

**Parties.** Reference holder R, candidate holder C, examiner/asker E, the relay that carries
messages, the labs that signed the records, VeilCore's site and registry, and anyone who
reads Midnight.

**What each must not learn.** R and C must not learn each other's markers beyond the one answer
bit. E learns the bit and that the comparison happened. Nothing reaches VeilCore's servers.

**Two kinds of cheat.** A side can cheat by *choosing inputs* (which record, which request,
what it types) while running the program as written. Or it can *change the program*. The
prototype's engine (semi-honest garbling and oblivious transfer) is only safe against the
first kind from the reference side. The table says which is which. "Shown" means there is a
test.

| # | Attack | In the prototype | Needs |
|---|---|---|---|
| 1 | **C feeds other values** (junk, the reference's own, a one-repeat nudge) | **Stopped for a C that does not break the oblivious transfer (row 13).** C's values must hash to its record's leaves, which are constants in R's garbling; C can only return labels R made, so it cannot claim the check passed. Shown. | — |
| 2 | **R feeds other values** | Stopped only if R runs the program unchanged. **An R that changes it feeds junk, flips two decode bits, and C reads and seals any answer.** Shown (attack test, KNOWN LIMIT C2). | **With emp-ag: the forgeries tried fail** (other values give no result on both sides, in both modes; section 0). emp-ag states malicious security; not audited. |
| 3 | **R garbles a different circuit**, so the answer bit is any yes/no question about C's markers | Not stopped. Same class as 2. | With emp-ag: covered by the authenticated-garbling papers' claim (section 0); in our sweep a changed bit in transit never produced a wrong answer. Not audited. |
| 4 | **C reports a different answer** | Stopped for a C that does not break the oblivious transfer (row 13): output labels, not bits. Shown, three ways of forging. Not shown against a C that attacks the transfer, which has no checks. | A maliciously secure engine. |
| 5 | **A stranger poses as a holder** using leaves, JSON digest and lab signature seen elsewhere | Stopped in the candidate role unless it breaks the oblivious transfer (shown for the label forgeries). **Not in the reference role** (class 2). | Both sides sign the session id with the key that will co-sign the result. Not built. |
| 6 | **Framing**: make the honest side look like the cheat | Stopped. Leaves are circuit constants, not the other side's input, and no message names a side. Shown for both roles. | — |
| 7 | **Sparse record**: one marker present turns the answer into a test of that marker; an all-absent record is "at most 0 differ" from anything | **Narrowed, not stopped.** Below the request's minimum present on both sides there is no answer. An identity ("at most") request must require every comparable marker; a distinctness request may go as low as three quarters of them, so up to a quarter can go uncompared (which can only hurt a side that wants "distinct"). With exactly the minimum present, `valid` also tells a side whether the other has those same markers present. Shown. | A minimum set per crop by whoever sets thresholds; ours is our own number. |
| 8 | **Guess one more marker**: someone who already knows 12 of 16 markers tests a guess at a 13th | **Not stopped.** One answer is one bit about the other record. Shown (KNOWN LIMIT H2). Each try needs its own record signed by a lab on the other side's list, and shows in the other side's log. | Inherent to any yes/no comparison, including a neutral lab's. |
| 9 | **Threshold search**: ask at several thresholds and get the exact distance in about four answers | Stopped for a side that keeps its log and does not consent: a second, different question about the same pair is refused before anything is sent. Shown. The pair is unordered, so swapping roles does not help (shown). **Not stopped** if the holder consents each time, deletes the log, or runs two devices, or if **the same plant is sealed again as a new record**: the log is per pair of records, not per plant or counterparty. | A log that travels with the holder's records. |
| 10 | **No lab signed the record**, or a self-made "lab" did | Stopped: each side checks the other record's signature against its own allow-list, with the contract's own verification code. Shown. | Reading the `proveAttested` call and its date from Midnight; lab identity levels. |
| 11 | **Wrong record or wrong request** | Stopped before anything is computed. Shown. | Which record is "the variety" is the request's job and, in the end, sample custody. |
| 12 | **Walk away after seeing the answer** | Not preventable in any two-party computation. The request says which side looks first; the other side's log has the session. An unanswered request is visible to the asker. | A rule for who looks first (the side with less to gain). |
| 13 | **Selective failure on the oblivious transfer; attacks on the unchecked OT extension** to recover the other side's inputs | Not stopped. Not built as an attack either. | With emp-ag: covered by the papers' claims and emp-ot's SoftSpoken checks (section 0). Our tests do not measure what a cheat can learn. Not audited. |
| 14 | **Someone watching the connection** | Sees the hello fields, leaves, lab signatures, circuit id, garbled tables, labels and oblivious-transfer messages, and **whether there was a result at all** (no result message is sent when `valid` is 0). Does not see the decode bits, output labels or result commitment (encrypted), and cannot work out the result commitment (its secret comes from the key exchange). Shown. | — |
| 15 | **A relay that alters messages** | Not stopped: the key exchange is not authenticated. Such a relay can also hand a side its own encrypted message back, since one key serves both directions; no way to turn that into a forged answer was found. | Session signed with claims keys; an end-to-end encrypted channel. |
| 16 | **Malformed messages** | Every field is validated; anything else ends the session with a plain reason. Shown. | — |
| 17 | **Replay** of an old result for a new request | The request hash and session id are inside the result. | — |
| 18 | **Collusion**: both holders want the same answer and sign it without computing | **Not stopped, and cannot be by cryptography between two parties.** | Say it wherever a result is shown. A neutral lab, or an office that holds the reference itself. |
| 19 | **The lab values were never the plant's** (sample swap) | Out of scope: same as every lab-signed claim. | Custody records. |

**What "no result" means.** `valid = 0`: the values put in did not match the two records, or
fewer than the minimum markers were present on both sides. It does not say which, and with
this engine it cannot be trusted to mean either, since a cheating reference side sets it at
will.

**What is leaked by design.** The answer bit; that R and C compared these two records under
this request; the leaves, JSON digest and lab signature of each record to the other side
(what an existing single-slot opening already shows); the number of comparable slots.

## 5. The output

- A **yes/no at a threshold**, with a stated minimum of markers present on both sides.
  "At least n differ" is the rule `proveDistinct` uses on chain (`checkDistinct`): a slot
  counts when both values are present and they differ, and there a missing marker can only
  hurt the prover. **"At most n differ" (identity) has no on-chain twin.** In that direction a
  missing marker helps whoever wants "same", which is why the minimum is in the circuit and in
  the result. For SNP panels: similarity from Rogers' distance at least p/q, with a minimum
  number of SNPs called on both sides.
- **The threshold comes from the request**, not from the schema and not from either holder.
  Every different question answered is one more bit given away; the log refuses a second one
  without fresh consent.
- **Sealed as a record** (schema `veilcore/research/two-party-compare-result/v1`): answer,
  comparison kind, n, the number of comparable slots in the form, the minimum present that was
  enforced, reference commitment, candidate commitment, schema id, circuit id, request hash,
  session id. It does not say how many markers were actually present; only that the minimum
  was met. Both sides produce identical bytes (tested across two processes). Its field secret
  comes from the two sides' key exchange, so an onlooker cannot compute the commitment; anyone
  given the result file can.
- **Signing and dating are not wired.** The design is one `proveAttested` per holder's
  signature over the result commitment (the claims contract takes any Jubjub key, so no
  contract change), and optionally `proveValue(slot 0)`.
- **What a checker can recompute alone:** the result commitment from the result file
  (SHA-256); both signatures (Schnorr/Jubjub); the circuit id, given the request and the two
  records' leaves; dates from the indexer. **What it cannot:** the comparison. That needs both
  profiles. In a dispute both holders can open their field-set files to a court, which reruns
  the plain function; for "at least n" with n equal to the form's k that is `proveDistinct`
  itself. The two signatures show the holders agreed, not that the answer is true (section 4,
  row 18).

## 6. Performance

Measured on this machine: Node 22, one 2.1 GHz Xeon vCPU, both sides in one process, the
prototype's own semi-honest engine (JavaScript, fixed-key AES half-gates, IKNP OT extension).

| | 16 SSR loci, "at least 3 differ", 12 present | 1,000 SNPs, Rogers similarity >= 91 %, 900 called |
|---|---|---|
| Slots bound per side (SHA-256 blocks) | 16 | 8 (2 bits per SNP, 128 per slot) |
| AND gates | 727,555 | 419,161 |
| of which input binding | ~715,000 (98 %) | ~357,000 (85 %) |
| Inputs per side (bits; the candidate's go by OT) | 7,040 | 3,520 |
| Build circuit | 0.7 s | 0.2 s |
| Garble (reference side) | 1.6 s | 0.8 s |
| OT (mostly 128 base OTs) | 1.1 s | 1.1 s |
| Evaluate (candidate side) | 1.0 s | 0.6 s |
| Bytes on the wire, semi-honest | 24 MB (candidate sends ~0.2 MB) | 14 MB |
| Full session, two processes on one machine | ~7 s wall, both sides sharing CPU | — |

The 1,000-SNP comparison costs **less** than 16 SSR loci: binding is per 32-byte slot, and
1,000 SNPs pack into 8 slots. That packing needs a new slot type in the SDK (raw 32 bytes); it
is not a contract change, but no form uses it yet.

**Malicious security** (the real build needs it):
- Authenticated garbling as in Wang-Ranellucci-Katz 2017 (emp-ag2pc): their SHA-256 runs in
  0.16 s native on a LAN and 2.4 s on a WAN, and their AES numbers work out to roughly 500 bytes
  per AND gate in all. Scaled to our circuits: **about 5 s native, roughly 350 MB** (16 loci) and
  about 210 MB (1,000 SNPs). Too much for a phone on mobile data.
- Cui-Wang-Yang-Yu 2023 brings malicious communication to about 1.17x semi-honest half-gates:
  **about 28 MB / 16 MB**, plus silent VOLE preprocessing. Whether a maintained browser build
  exists is unknown (section 8).
- **Measured once, for scale: the 1,000-SNP circuit (its first version, 419,163 AND gates) under emp-wasm** (a WASM build of emp's
  authenticated garbling, malicious security, its default multi-party mode), both sides in one
  Node process on this machine: **45 s, 237 MB on the wire, about 4.4 GB of memory** for the two
  sides together. The output matched the plain evaluation. The 16-locus circuit was not run (it
  is 1.7x bigger; by scale about 80 s and 400 MB, and more memory than this machine has).
  emp-wasm was installed in a scratch folder for this one measurement only; it is not a
  dependency of anything (its README says its port "needs some checking").
  So the older malicious protocol in a browser is **feasible on a laptop but heavy, and not
  feasible on a phone**. The newer protocol, or a lighter binding (below), is what makes it
  practical.

**Laptop vs phone.** Laptop: the semi-honest prototype takes about 7 s for 16 loci; emp-wasm
(malicious) took 45 s for 1,000 SNPs and would take about 80 s for 16 loci. A newer protocol in
WASM should bring that to seconds, but that is not measured. Phone: nothing was run on a phone.
Phones usually run this kind of code 2-4x slower than a laptop, and memory is the hard limit:
emp-wasm needed about 2 GB per side and the prototype holds the whole circuit (600-860 MB). A
phone build has to stream the circuit (generate, garble and send gate by gate), which brings
memory down to a few MB, and has to use the lighter protocol or the lighter binding below.

**The obvious lever.** 98 % of the work is SHA-256 for binding. Two ways to cut it, both later:
(a) bind only the slots that are compared (done); (b) have the lab also sign a second commitment
built from a hash designed for garbled circuits, carried in the record's committed JSON (a form
and SDK change, not a contract change). That would take binding from about 22,000 AND gates per
slot to around a thousand, so 16 loci would be under a second and a couple of MB. It depends on
a less-studied hash and is research on top of research.

## 7. How it composes with what exists

- **Lab-signed records (built, on mainnet).** The 2PC binds to exactly the commitment a lab
  signs and `proveAttested` publishes, and the prototype verifies that signature with the
  contract's own code (off-chain; it does not read Midnight). Labs do nothing new, except sealing marker panels under a
  lab-only panel form (plan A4), which this needs as much as A1 does.
- **Examiner request (`feat/examiner-request`, being built).** The request names the two
  records, the form, the comparison, the minimum present and who looks first. Both sides read
  the comparison from it; its hash must match on both sides and is sealed inside the result.
  The prototype uses a stand-in JSON file and does not check that the request is dated on
  Midnight or who made it. Once the result is co-signed (not wired), the request would be bound
  inside the signed statement without the v3 `context` field, which plan B lists as the only
  way to do it for on-chain claims.
- **Two-record claims (`proveDistinct` / `proveUnchanged`).** "At least n differ" is the same
  rule as `proveDistinct`; "at most n differ" is new here and has no on-chain twin. When one
  party holds both records `proveDistinct` stays the right tool. It is also a court's recompute
  path for "at least" if both holders open their records.
- **Evidence bundle / examiner summary.** The result file, both `proveAttested` transactions,
  the request record and the circuit id fit the existing bundle; the summary needs a two-party
  section (wording in all five languages before anything ships).
- **Claims keys.** Holders need a Jubjub claims key to co-sign. Labs have one (derived from the
  attester key). Breeders who are not labs would need the same derivation offered to any
  registered signer; that is site work, not contract work.
- **Contract v3 (design, not built).** Nothing here needs it. If v3 adds `context`, a later
  version could put the session id there too.

## 8. Research versus what could ship

| Piece | Status | Could it ship? |
|---|---|---|
| Neutral-lab comparison + examiner request (C0 + A2) | Built / being built, mainnet circuits | **Yes**, it is the 2027 answer |
| Lab-only marker-panel form (A4) | Not built, a published schema | Yes, needed by both routes |
| Result record schema, co-signing with `proveAttested` | Prototype seals it; signing not wired | Yes once the 2PC is real; no contract change |
| Comparison circuit: binding to public leaves, minimum present, two output bits | **Prototype, tested** (clear and garbled), revised after the attack review | The circuit is the shippable artifact: deterministic, Bristol format, runs on any engine |
| Request file, lab-signature and allow-list check, session log, output labels, encrypted answer | Prototype, tested, including the review's attacks | The checks carry over to any engine |
| Semi-honest garbling + OT engine (prototype's own) | Research code, unaudited | **Never.** Exists to test the circuit and protocol |
| Malicious-secure engine | **Polytune wired in and tested between two processes** (section 0). Not in a browser yet. 1.38 GB of traffic for 16 loci | Not as it stands: unaudited, alpha, and too heavy. emp-ag still to be measured |
| Phone support | Not started | Needs streaming garbling; estimate only |
| Packed SNP slot type | Not built | SDK + spec change, no contract change |
| co-SNARK on Midnight | Not possible today | Watch |

Nothing is called live until it has run once on mainnet, and nothing from this goes on a
default screen. If it graduates it starts under Technical details on the examiner request
page, per the complexity budget.

## 9. Alternatives looked at, briefly

- **PSI and cardinality-PSI** over (locus, genotype) pairs: the match count is exactly
  `|intersection|`, and DH-based PSI-CA costs a few exponentiations per element, so it is cheap.
  But it reveals the count (not one bit) unless a threshold variant is used, and without binding
  a side can enter guessed genotypes and read how many were right; the allele space is small
  enough to enumerate. Binding PSI inputs to SHA-256 leaves needs a zero-knowledge proof or the
  same in-circuit hashing, so no saving.
- **Threshold Hamming distance protocols** (genomic privacy literature since Baldi et al. 2011):
  efficient, but the published ones assume honest inputs; none binds to a third-party-signed
  commitment.
- **MP-SPDZ**: excellent for research and reads Bristol circuits, but not built for browsers.
- **Commit-and-prove 2PC** (proper input-consistency proofs outside the circuit): would remove
  the in-circuit SHA-256, but needs a commitment scheme compatible with the 2PC, which v1's
  SHA-256 commitments are not. Research.
- **co-SNARKs** (Ozdemir-Boneh 2022; TACEO's co-snarks, experimental and unaudited by its own
  description): one proof, verified on chain; would need a new Midnight contract and a
  collaborative prover for Midnight's proof system, which does not exist.
- **Trusted execution**: rejected on principle.

## 10. What examiners and labs actually compare (so the circuit fits real practice)

- **UPOV TGP/15** maize example: 60 SSR markers, Rogers' distance; a pair is "distinct plus"
  (no field trial) if the phenotypic GAIA distance is >= 6, or GAIA is 2-6 and Rogers' distance
  >= 0.2. No pair above 0.15 was judged similar in calibration. Molecular distance supports a
  decision; the office decides.
- **ISF maize EDV guideline**: 3,072-SNP panel, homology from Rogers' distance; >= 91 % suggests
  a putative EDV and shifts the burden of proof; 95 % is a strong indication.
- **Cannabis**: published panels range from 23 SNPs (multilocus genotypes; clones identified as
  identical genotypes) to 1,504 targets (pairwise mismatch counts, missing calls ignored). There
  is no published clone threshold; any n VeilCore uses must be called VeilCore's own or cite a
  source.
- **Rice / SSR practice**: many national schemes use fixed SSR or KASP panels with a small
  number of differing loci as the distinctness signal. The 16-slot limit fits SSR panels; SNP
  arrays need the packed slot type.

So the circuit supports: count-of-differing-loci at a threshold (SSR, matches `proveDistinct`),
and Rogers-similarity at a fractional threshold (SNP arrays). Missing calls are never counted as a
difference. That is safe for distinctness and unsafe for identity unless a minimum number present
on both sides is enforced, which the circuit now does.

## 11. Build plan for the research branch

All on `research/two-party-compare`; testnet / client-side only; no contract change; nothing on
default screens.

| Step | What | Exit check |
|---|---|---|
| 1 (done) | Circuit builder, SHA-256 leaf circuit checked against the conformance vectors, comparison circuit, Bristol export, circuit id | Tests pass in the clear and garbled |
| 2 (done) | Prototype protocol, two-process run, result record | Two honest sides seal the same commitment |
| 3 (done) | 1,000-SNP Rogers-similarity circuit, measured | Agrees with the plain computation |
| 4 (done) | Independent attack review, and its "before a public demo" list plus what could be done without a new engine (section 13) | The review's attacks are tests: each fails, or is named a known limit |
| 5 (part done) | **A maliciously secure engine.** emp-ag runs the same Bristol circuit between two processes behind the engine interface; every protocol test passes on it and the C2 attack test fails against it (section 0). Still to do: a review of emp-ag and of our wrapper | The C2 attack test fails (done). An engine with a maintainer and an audit path (open) |
| 5b | The same run in a browser (WASM), through a relay | Two tabs, or a tab and Node, complete a session |
| 6 | Both sides sign the session id with their claims keys before computing; end-to-end encrypted channel | A stranger cannot take either role; a relay that alters messages is caught |
| 7 | Streaming garbling so memory stays flat (needed for phones) | Under 200 MB peak on a phone browser |
| 8 | Browser transport: WebRTC with a relay; two tabs on two machines | Session completes across networks |
| 9 | Sign and date on preprod: both holders sign the result commitment, `proveAttested` twice; read each record's `proveAttested` and its date from Midnight instead of taking the signature from the peer | A verifier with only the result file and Midnight confirms everything but the comparison |
| 10 | Wire to the examiner request (after `feat/examiner-request` merges): the real request record, checked as dated before the session; "answer this request with the other holder" under Technical details | The examiner sees one answer, dated after the request |
| 11 | A second attack review of steps 5-10, then an external review of the engine | Written review, findings fixed |
| 12 | Decide: ship behind a flag on the test network, or keep as research | The maintainer's call |

Exit criteria from the plan: under a minute on a laptop (met only by the semi-honest
prototype; a malicious-secure run was 45 s for 1,000 SNPs under emp-wasm and is estimated at
about 80 s for 16 loci, so not met); binding measured (done); attack review of input
substitution (done once, and it found the reference side can substitute at will with this
engine). Until step 5 is done it says "research, not built", and it is not a demonstration of
a trustworthy two-party result.

## 12. Honest unknowns

- Malicious-secure timings in a real browser and on a real phone. Only one Node measurement
  exists (emp-wasm, 1,000 SNPs, 45 s, 237 MB, 4.4 GB memory), and nothing has run on a phone.
- Which engine has a maintainer and an audit path. None of the three candidates is audited for
  this use.
- Whether examining offices would accept "both holders signed, function recomputable on court
  order" as evidence, given the collusion limit. A policy question; the neutral-lab route
  stays the default.
- What the minimum number of markers present should be for a given crop and panel. Three
  quarters of the form's slots is the prototype's own number.
- Breeders' claims keys: who vouches for a breeder's key the way lab identity levels vouch for
  a lab's.
- The packed-SNP slot type and the lab-only panel form both need agreed schemas.
- Leaf privacy rests on records sealed by software that follows the spec (fresh field secret,
  random nonce in the committed JSON). The other side cannot tell if a third-party sealer did
  not.

## 13. What the attack review found, what is fixed, what is left

An agent that did not build the prototype reviewed commits `c4d892d3` and `d8d49368` and wrote
seven passing attack tests. Its findings, by its own labels:

| Finding | Was | Now |
|---|---|---|
| C1 Candidate reports any answer | Output sent as plain bits | **Closed for a candidate that does not break the oblivious transfer** (which has no checks; see L-d). Output labels; the reference accepts only labels it made |
| C2 Reference forges any answer (junk values, two decode bits) | Possible | **Fails against emp-ag (and Polytune) in our tests; still succeeds against the semi-honest engine, kept as a test.** Neither engine is audited |
| C3 A stranger with a record's leaves poses as its holder | Possible in both roles | **Closed for the candidate role, with the same oblivious-transfer qualifier as C1. Open for the reference role** (same as C2). Signing the session with claims keys is not built |
| H1 The "which side cheated" bits frame the honest side | Leaves were the other side's private input | **Closed.** Leaves are circuit constants; one `valid` bit; no side is ever named |
| H2 A record with one marker present tests that marker | Possible | **Narrowed** by a public minimum present on both sides, in the request, circuit and result; identity requests need the whole panel. **Left:** one answer is still one bit; someone who knows most of a profile can test a guess |
| H3 An all-absent record is "at most 0 differ"; result said 16 compared | Possible | **Closed.** Same minimum; the result now states the form's slot count and the enforced minimum, not a count compared |
| H4 Thresholds search the exact distance; threshold not tied to the request | Possible | **Closed for a side that keeps its log:** comparison read from the request file; a second, different question refused without fresh consent; logged before computing. **Left:** consent each time, a deleted log, a second device, or the same plant sealed again as a new record defeats it; the request's date and author are not checked |
| H5 Two holders can co-sign without computing | Not stated | **Stated** (sections 1, 4, 5, README). Cannot be closed between two parties |
| M1 The candidate always looks first | Fixed role | **Partly:** the request now says which side looks first. Someone still does |
| M2 Session id checked last, not canonical, not bound to the engine | — | **Closed.** Canonical, compared before anything is opened, and used as the garbling key and OT tag |
| M3 Relay sees the answer and can compute the result commitment | — | **Closed against a watcher** (answer, labels and commitment encrypted; result secret from the key exchange). **Open against a relay that alters messages** (unauthenticated key exchange) |
| M4 No lab signature checked | — | **Closed off-chain:** signature verified with the contract's code against this side's allow-list. **Left:** the `proveAttested` call and date on Midnight are not read |
| M5 Malformed messages throw | — | **Closed.** Fields validated; clean refusal |
| L-a, L-b, L-c Empty request, trivial comparisons, self-comparison | Allowed | **Closed.** Refused |
| L-d OT has no element or consistency checks | — | **Semi-honest engine: open. emp-ag:** its own OT (CSW base OT, SoftSpoken extension with its PPRF and subspace-VOLE checks) replaces ours; not audited |

A second pass by the same reviewer (head `259661aa`) found no new way to forge an answer and
four things to correct, all done: the candidate-side claims now carry the oblivious-transfer
qualifier; the log is keyed by the unordered pair (N2); identity requests need the whole panel
and "stopped" became "narrowed" for sparse records (N3); and three low limits are listed: an
altering relay can echo encrypted messages back (N4), a watcher can tell "no result" from "some
result" (N5), and anyone holding the request file can cause a harmless log entry by starting a
session (N6).

Of the review's "before real data" list: done without a new engine are leaves as public
constants (2), the public minimum (3), the request-derived comparison with one question per
pair and a local log (4), the lab allow-list check (5), the canonical session id agreed first
and used as the engine tag (part of 6), an onlooker-proof result commitment (part of 7), and
the first-look choice (8), with the collusion limit stated (9). Not done: the engine (1),
claims-key authentication of both sides (rest of 6), and an authenticated end-to-end channel
(rest of 7).

**Bottom line (17 Dec).** With emp-ag, the forgery that broke the first prototype fails in
our tests, single-bit changes in transit never produced a wrong answer, and where only the
sender's check had fired the receiver's own checks caught the change once the sender was
made to carry on. That is a set of test results about an unaudited engine, not a guarantee,
and it is about forging the answer, not about privacy. It runs natively only. See section 0
for what is open.

## 14. Getting the binding out of the circuit (17 Dec)

**Where the 727,555 AND gates go** (16 loci, bound to leaves):

| Part | AND gates | Share |
|---|---|---|
| 32 SHA-256 blocks: each side's 16 values hashed with their salts | 706,976 (22,093 each) | 97.2 % |
| Comparing the 32 hashes with the public leaves | 8,190 | 1.1 % |
| The comparison itself: 16 x (equal, both present), two counts, two thresholds | 12,389 | 1.7 % |

So the comparison is 12 thousand gates and the binding is 715 thousand. The slot value of an
allele pair is itself a SHA-256 digest (32 bytes), so even the comparison works on 256-bit
values where the markers are about 20 bits.

**What others do.** TLSNotary (mpz) authenticates every wire value with a MAC and then proves
statements about those same values in a separate zero-knowledge protocol (QuickSilver) that
shares the MACs, so nothing has to be hashed inside the garbled circuit to link the two.
zkLogin-style designs prove once, in a SNARK, that a circuit-friendly commitment and a
standard-hash-signed value hold the same data, then use only the friendly commitment
afterwards. The certified-input line of garbled-circuit work (Katz, Malozemoff and Wang 2016;
Zhang, Blanton and Bayatbabolghani 2017, who came to it from private genomic computation)
has an authority sign the inputs and checks the signature once, outside the repeated part of
the computation. The genomic two-party papers otherwise assume honest inputs.

**Options.** Traffic is estimated at Polytune's measured 1.9 KB per AND gate unless marked
measured.

| | Option | AND gates | Traffic (Polytune) | What it costs |
|---|---|---|---|---|
| 0 | Today: 16 leaf hashes a side | 727,555 | 1.38 GB (measured) | Nothing new. Binds to the record's own leaves |
| 1 | Hash only the compared slots; cheaper equality | same | same | Already done; the hashes are the cost |
| 2 | One SHA-256 over all 16 slot values (9 blocks a side) | about 410,000 | about 0.8 GB | Needs a new commitment no record has, so the same new step as option 4 for half the gain |
| 3 | A different hash in the circuit (AES-based, about 5,000 gates a block; or LowMC, a few hundred) | 60,000-110,000 with AES | 110-210 MB | Same new step as option 4; LowMC-type hashes are much less studied as collision-resistant hashes |
| **4** | **Lab-binding (built):** the record's laboratory also signs SHA-256(packed alleles, salt). 10-bit alleles: one block a side. 16-bit: two | **45,757** (89,329 at 16 bits) | **88 MB (measured)** | The check is against the laboratory's second commitment, not the record's leaves: the laboratory must compute it from the same markers. No new party (the laboratory is already trusted for the markers), no contract change, no new cryptographic assumption (SHA-256 only). Works only for records whose laboratory issued a binding record |
| 5 | Zero-knowledge bridge: the holder proves, outside the computation, that a compact commitment and the record's leaves hold the same markers; the circuit checks only the compact one | about 46,000, as option 4 | about 88 MB, plus one proof a record | No laboratory step, works for existing records. **Needs a new circuit.** None of the deployed claims circuits can state it, so it means a new Compact contract (not a change to the live one) or another proof system in the browser. A decision for the maintainer, not taken here |
| 6 | Prove the leaf hashes in a zero-knowledge protocol that shares the engine's own input MACs (the TLSNotary way) | about 12,000 in the garbled circuit | about 25 MB, plus well under 1 MB for the proof | The right end state: binds to the leaves, no laboratory step, no contract change. Needs an engine that exposes its input MACs to such a prover. Polytune does not; emp (emp-ag with emp-zk) and mpz have the pieces but not this combination. Engine work, not attempted |

**Built: option 4.** `src/binding.ts`, `buildPackedCompareCircuit`, request field
`binding: "lab-binding/v1"`. The laboratory hands the holder a small binding record (it names
the marker record, the form and the commitment; it holds no marker) signed with the key that
signed the marker record, and a 15-byte salt. Each side checks the other's binding record:
right record, right form, same laboratory key as the marker record's signature, key on its
allow-list. The circuit then hashes each side's packed alleles and salt once.

Measured under Polytune, two engine processes, this machine: **45,757 AND gates; 51 MB one
way and 36 MB the other; 1.9 s of engine time, about 3 s for the whole session; 43 MB and
64 MB of memory.** Tests: the packed circuit gives the same answers as the leaf circuit on
every fixture and threshold tried; other alleles than the bound ones give no result from
either side; the C2 cheat fails against it; a binding record signed by another key, for
another record, edited after signing, or missing is refused.

**What lab-binding asks of a laboratory, in plain words.**
- When it seals a marker record, the laboratory makes **one more small signed record** for
  it, the binding record, and signs it with **the same key** it signs the marker record with.
  It hands the holder the binding record and a short salt along with the marker record.
- The binding record names the marker record, the form and one hash. It holds no marker and
  can be shown to anyone. The salt stays with the holder.
- **A record sealed before this has no binding record.** It cannot use this mode until its
  laboratory issues one, which the laboratory can do at any time from the markers it still
  holds (it needs the same key, or the other side will refuse it). Until then that record
  uses the leaves, which is the heavy mode.
- Allele sizes must fit the packing: up to 1,023 with one hash a side, up to 65,535 with two.
- Nothing about this is agreed with any laboratory or written into a published form yet.

**What the reader should not take from this:** "lab-binding" does not give the same guarantee
as binding to the leaves. It gives "the values the laboratory bound to this record", which is
as good as the laboratory. Options 5 and 6 would give the stronger statement.

## 15. Getting it to two people's own machines: options (scoping only, 17 Dec)

Nothing in this section is built. emp-ag today runs as two native processes on one machine.

**How emp-wasm ported the older emp-ag2pc** (read at commit `4910d03e`, last release June
2025). It did not compile the original: it is a hand-stripped copy, about 6,200 lines, with
these replacements:

| Needed by emp | What emp-wasm did |
|---|---|
| 128-bit blocks through SSE intrinsics | A plain two-word struct; no SIMD |
| AES through AES-NI | Software AES, rewritten (its README: "rewrite of simd code to not use simd and updated aes usage written by chatgpt o1 preview") |
| OpenSSL (curve arithmetic, hashing) | mbedTLS, compiled to WASM (README: "used chatgpt o1 preview to migrate from openssl to mbedtls") |
| Threads | Removed; one channel (README: "after removing threading, I also moved everything to a single io channel") |
| TCP sockets, blocking reads | JavaScript callbacks; blocking reads through Emscripten's ASYNCIFY |
| Circuit files | Passed in from JavaScript as binary |

Its README ends: "this version of emp-toolkit needs some checking." It publishes no time,
byte or memory figures. Our one run of it (section 6, the older protocol in its multi-party
mode, 419,163 AND gates, both sides in one Node process): 45 s, 237 MB, about 2.2 GB of
memory a side. Scaled by gate count to the lab-binding circuit that would be roughly 5 s,
26 MB and 250 MB a side, for the OLDER protocol.

**What the current emp-ag stack needs that a browser lacks** (emp-tool `a86af26c`, emp-ot
`5215f259`, emp-ag `2f7c1e90`; about 40,000 lines of C++20):

| Need | In a browser |
|---|---|
| AES-NI and carry-less multiply. emp-tool's own "portable" build still requires "AES-NI + PCLMUL + SSE4.2 on x86_64, armv8-a+crypto+crc on arm64"; there is no scalar path | WebAssembly has neither instruction. Emscripten translates SSE through AVX2 but its list does not include AES or PCLMUL. Both would have to be replaced with software versions in the innermost loops of the garbling and the OT |
| OpenSSL 3 (the base OT's curve arithmetic, hashing, big numbers) | Compile OpenSSL to WASM, or swap in another library as emp-wasm did |
| Threads: a thread pool and reader threads, used in 25 files of emp-ag and emp-ot | WASM threads need SharedArrayBuffer, which needs the site to send cross-origin-isolation headers (and so restricts what else the page can load), and the engine must run in a worker. Or strip the threading, as emp-wasm did, which touches the protocol code |
| TCP: each party listens on one port and dials the other; blocking reads | A page cannot listen. The channel has to become a relay or WebRTC connection driven from JavaScript, and emp-ag's mesh class takes its own TCP class, not the abstract channel, so that class has to be patched. Blocking reads need a worker that can wait (SharedArrayBuffer again) or ASYNCIFY |
| Randomness (`getentropy`) | Fine: Emscripten maps it to the browser's generator |
| Files | Not needed; the circuit can be passed in |

**Options.**

| | A. WASM build of emp-ag | B. A small native helper each side runs | C. A relay that evaluates |
|---|---|---|---|
| What it is | A fork of the three emp libraries compiled with Emscripten, with the replacements above | The native program we already have, packaged; the two helpers connect through a relay that only forwards bytes | — |
| User installs something | **No** | **Yes**, on a computer. No phone | — |
| Size of the job | **Large: 4 to 8 weeks** for someone fluent in C++ and Emscripten to reach a build that passes emp-ag's own tests and ours, then a review of every replaced primitive. A one-week trial would settle the three unknowns (software AES and multiply, threads, the channel) before committing | **Small for a demo: about 1 to 2 weeks** for a command-line helper on macOS and Linux plus a forwarding relay and an encrypted, authenticated channel between the two helpers (emp-tool ships a TLS channel that "authenticates the peer by its public key"). **Several more weeks** for signed installers on three systems, a link from the web page to the local helper, and updates; emp does not state Windows support | **Not acceptable: it would see a side's inputs** |
| What could go wrong | A subtle mistake in the software AES, the multiply or the curve code breaks the security silently: exactly what emp-wasm's README warns about for its own port. Upstream is "under active refactoring", so the fork drifts. Cross-origin isolation may conflict with other things the site loads. Speed is unknown until measured | People will not install it; support on three systems; trust in a downloaded program; a local helper reachable from a web page is its own attack surface; the relay's operator sees who talks to whom and when |
| Expected, lab-binding (45,757 AND gates) | Bytes are fixed by the protocol: **5.6 MB**. Time: native is 0.38 s; without hardware AES expect several times slower, so **a few seconds on a laptop, perhaps 10 to 30 s on a phone** (estimates; nothing measured). Memory: native peak is 55 MB; expect about 100 MB | As measured natively: 5.6 MB, under a second of engine time, 55 MB, plus the network |
| Expected, leaves (727,555 AND gates) | 72 MB; tens of seconds; native peak 0.6 GB, which a phone tab will not allow | 72 MB, about 3 s, 0.6 GB |

Other routes looked at: emp-tool's roadmap lists runtime instruction-set dispatch and an
embedder hook, and says nothing about WebAssembly, so upstream is not about to do this.
Polytune has a WASM path but is set aside (section 0). Writing our own malicious-secure
engine is not on the table.

**Recommendation.** Do B first, at demo size: two people on two computers, each running the
helper, through a forwarding relay, with the channel encrypted and authenticated between the
helpers. It uses the engine exactly as its author ships it, so nothing security-critical is
rewritten, and it closes two limits that are open today (the two sides on one machine; a relay
that alters messages). Say plainly that it is a desktop research demo that needs an install.
In parallel, spend one week on a trial of A that answers only: do software AES and multiply
give the right outputs against emp's own test vectors, does it run in a worker with or
without threads, and how long does the lab-binding circuit take in a real browser. Decide on
the 4-to-8-week build from those numbers. Do not promise a phone until that trial has run on
one.

## 16. The helper and the relay (17 Dec): research demo

Built: the native-helper option from section 15. Not for real breeders' markers, not audited.

**Pieces.**
- `src/veilcore-compare.ts` (`bin/veilcore-compare`): `key`, `run`, `relay`. English only, as
  a command-line research tool; nothing is shown on veilcore.org, so the five-language rule
  does not apply. A side runs it with its own request, record and binding files and a home
  folder holding its key (`key.pem`, Ed25519, mode 0600), its list of laboratory keys and its
  session log. Its role comes from which of the request's two keys is its own.
- `src/relay.ts`: pairs two connections that name the same room (a hash of the request's
  hash) and opposite roles, writes one byte to each when paired, then copies bytes, reading
  from one side only as fast as the other takes them. It limits connections per address, in
  all and waiting, and a session's time and bytes, and says when a room is taken or it is
  full. About 170 lines including comments. The command-line relay has no tamper options; the test-only `tap`
  hook is set only by tests.
- `src/tunnel.ts`: out to the relay, then TLS 1.3 (Node's built-in TLS, which is OpenSSL),
  the reference side as TLS server, both sides presenting a certificate, then several streams
  over that one connection: our protocol's messages, and the two connections emp-ag opens to
  the other party.
- `src/identity.ts`: the Ed25519 key, and a minimal self-signed certificate around it,
  written by hand in DER (TLS needs a certificate; nothing trusts it as one).
- `engine-emp/main.cpp`, new `--connect-local` mode: the emp-ag process listens on nothing; it
  dials its own helper on 127.0.0.1 twice, each time presenting a one-time token the helper
  gave it on standard input. (In emp-ag's own networking each party listens on all
  interfaces; that mode is now only used by tests.)

**Why TLS in the helper rather than emp-tool's own TLS channel.** Everything that crosses has
to be protected, our protocol's messages as well as the engine's bytes, and emp-ag's network
mesh takes its own TCP class. Using emp-tool's TLS would mean changing emp-ag and would still
leave our messages outside. Node's TLS is OpenSSL's, which emp already depends on.

**How the keys are checked.** Each side's Ed25519 public key is in the request. TLS 1.3 runs
with certificate checking switched off (`rejectUnauthorized: false`, since the certificates
are self-signed) and, before anything else is sent, each side compares the other side's
certificate public key with the one the request names and stops if it differs. TLS 1.3's
CertificateVerify is a signature by that key over the handshake, so the other side must hold
the private key. The TLS exporter value (RFC 5705) is bound into the session id, so a session
cannot be carried onto another connection.

**What a test shows** (`test/relay.test.ts`, and the suites run with
`VC2PC_TEST_TRANSPORT=relay`):
- Two helpers and the relay as three processes: both modes give the true answer and the same
  sealed result on both sides; a "no" answer too.
- A stranger with another key, in either role, gets no message from the honest side, and the
  honest side stops with "the other side's key is not the one the request names". A helper
  whose own key the request does not name refuses before connecting.
- A relay that flips a bit, drops a chunk, sends a chunk twice or swaps two chunks, in either
  direction, at five places from the TLS handshake to the last bytes (40 cases): no helper
  ever reported a wrong answer. Of the 34 cases where the change was applied, 32 gave no
  result on either side (TLS refused the record, or a side waited and timed out); 1, a flipped
  bit in the last 60 bytes, left the reference with the true answer and the candidate with
  none; 1, dropping the last bytes after both sides had sealed, changed nothing. In a later
  run (after the second attacker pass) 5 cases ended one-sided, all in the last 60 bytes and
  in either direction; still no wrong answer.
- The protocol and forging suites on emp-ag with every session carried through the relay
  over TLS (`npm run test:relay`): 18 pass, 0 fail, 1 skipped (the ignore-the-check test, which needs the separately patched emp build, not rebuilt this time). Two tests in that run do not go through the relay: the bit-flip sweep (it uses its own tampering proxy on emp-ag's own connections) and the old two-process demo.

**Measured** (one Linux machine, 2 vCPUs, three processes, 17 Dec): see `STATUS.md`.
Lab-binding: 5.6 MB through the relay, 1.3-1.4 s from start to result, relay 0.11 GB, helper
0.2 GB and engine 53 MB of memory per side. Leaves: 72.5 MB, 7.5-8.4 s, relay 0.13 GB, helper
1.0-1.2 GB and engine 0.6 GB per side.

**What the relay operator still sees**: both IP addresses; the room id, a hash of the request,
so it can link sessions that answer the same request; which side is which; when each
connected and left; and how many bytes went each way, which shows which mode ran and whether
the computation reached the end. By playing the other side it can learn either side's public
key. The reference side is the TLS server, and its certificate goes to whoever answers its
handshake. The candidate side's key is protected only by timing, not by design: as the TLS
client it sends its certificate with its Finished message, and the helper checks the server's
key only after the handshake, so a relay playing the server can capture the candidate's
certificate before the candidate hangs up. Neither lets the relay connect (both keys are
pinned). With one key per home folder that links one holder across requests, so per-request
keys matter for both sides: since 17 Dec `key` makes a new key for one request by default
(`key --for NAME` names it), and the helper warns if that key has been taken to a relay
before: `run` marks it (`keys/NAME.pem.used`) when it first connects, since a run that fails
at the key check logs nothing. The long-term key needs `key --long-term` and `run --long-term-key`. It can stop any run, including after one side has its answer.
Anyone who knows the request can take a side's place in the room first: they get nothing, but
that run fails. Enough addresses can fill the relay for everyone: 1,024 IPv4 addresses or
128 IPv6 /48s at 8,192 connections (usual on Linux and macOS, since Node raises its soft
open-file limit to the hard limit), 512 or 64 at the 4,096 used where the limit cannot be
read, 120 IPv4 addresses with a hard limit of 1,024 (before 17 Dec: 32). People behind one
shared IPv4 address share its places and can lock each other out. These are denials of service, not leaks.

**The second attacker pass (17 Dec, at `c81adcb2`).** All five fixes held. Five smaller items,
fixed with tests: 4 addresses could fill the 64 waiting places (now 2 waiting per address,
IPv6 counted by /64); the candidate's key exposure above was undocumented; one broken key file
in `keys/` stopped every run (now skipped, with the file named); a refused `key --for` name
printed a stack trace (now the JSON error the other commands use); and reusing a `--for` name
silently reused its key (now a warning when that key is in the session log, which records
this side's key for each session).

**The first attacker review (17 Dec, at `1f64aad9`) and the fixes.** No wrong answer and no
leak found. Five should-fix findings, each fixed with a test in `test/hardening.test.ts`:
1. A request with no key for the other side compared "no key" with "no certificate" and
   connected. Now the helper checks the whole request before connecting, and the tunnel
   refuses a missing or invalid key and a peer with no certificate.
2. Small-order Ed25519 keys were accepted; with the identity point as the key, a fixed
   signature verifies for any message. Now small-order points (libsodium's list, checked by
   multiplying by 8) and non-canonical encodings are refused wherever a key is pinned.
3. The first side's waiting timer could cut a paired session. Now pairing clears both timers;
   the relay waits 300 s, the same as the helper.
4. No backpressure (one client that did not read took the relay to 1.2 GB), and 64 idle
   connections locked everyone out. Now the relay pauses a side until the other has taken
   its bytes (a test holds its memory flat), with a cap per address, a greeting deadline, and
   caps on session time and bytes.
5. The relay could learn the reference side's long-term key (above). Per-request keys added
   and the risk documented.
Smaller: the engine no longer reads a missing output as 0; the local bridge has a deadline and
compares its token in constant time; a key file others can read gets a warning. And a bug of
ours found while testing: about one certificate in 128 was invalid DER and refused.

**Four changes after the fourth pass (17 Dec).** Tests for each in
`test/keys-flow-limits.test.ts`; none has had an attacker pass yet.
1. *Per-request keys by default.* `key` makes a new key, named by date and a random suffix,
   every time. The long-term `key.pem` needs `key --long-term`, and `run` refuses a request
   that names it unless given `--long-term-key`, and then warns. The used marker and its
   warning are kept for every one-request key.
2. *Key files encrypted at rest.* Standard encrypted PKCS#8 (RFC 5958, PBES2 of RFC 8018):
   scrypt (RFC 7914, N=2^14, r=8, p=8 since the fifth pass, p=4 before; 2^14 is the most
   OpenSSL's reader accepts by default, and p adds work without memory; OWASP's floor at this
   N and r is p=5) and AES-256-CBC. Node cannot write this form itself, so the
   outer DER is written by hand with Node's scrypt and AES, and each new file is read back by
   Node (OpenSSL) before it is kept; `openssl pkey` reads it too. A public `NAME.pem.pub` next
   to each key lets the helper find which key a request names without the passphrase, and
   is checked against the key once decrypted. The passphrase comes from a terminal prompt
   with no echo, or from `VC2PC_KEY_PASSPHRASE`, which the helper removes from its
   environment once read so the engine does not inherit it. Never from the command line.
   Old unencrypted files load with a warning.
3. *Flow control.* The relay already read one side only as fast as the other took bytes (now
   with one drain listener at a time). Inside the TLS connection each engine stream has a
   4 MB window with CREDIT frames: a side sends at most 4 MB its peer's engine has not taken,
   and stops reading from its own engine when out of window or when TLS is not taking bytes.
   A window per stream, not a pause of the whole connection, so one stream the engine is not
   reading cannot block the other (a pause could deadlock the engine). A peer that sends
   past its window, gives back more than it was sent, or leaves more than 64 MB of protocol
   messages unread is cut off. Frames are now reassembled with one copy each, and a local
   bridge still listening closes when the connection ends.
4. *Relay limits.* Waiting is cheap, so the caps rose: as many connections as the
   open-file limit allows (up to 8,192), half may wait; 8 connections and 2 waiting per IPv4
   address or IPv6 /64; new caps of 64 and 16 per IPv6 /48, since one customer usually
   holds a whole /48. The relay prints its limits. A per-room join token was rejected: the
   relay cannot check it, since it never sees the request. Fair eviction was not added; with
   2 waiting per address it would at most double the attacker's cost.

**The fifth attacker pass (17 Dec, at `9415047a`).** One must-fix: the other side could
crash a helper by flooding empty or tiny protocol messages, which counted as 0 or 1 byte
but cost about 150 bytes each (34 MB sent grew it 1 GB; out of memory at about 75 MB). Fixed:
every frame is charged 128 bytes beyond its length, in the protocol inbox and in the engine
windows; empty frames, bytes after a stream's CLOSE and a second CLOSE are refused; at most
1,024 protocol messages wait. Should-fixes, all done with tests: `--passphrase-file`
(refused if others can read it) and `--passphrase-fd`, and the README now says the
environment variable stays readable in /proc while the helper runs; scrypt p from 4 to 8
(old files still load); the relay reads the open-file limit with `ulimit -n` where there is
no /proc, falls back to 4,096, and takes `--max-connections`; the long-term key is known by
its key, not its file name; `key --for` creates its file exclusively; when several files
claim the named key, `run` tries each and uses the one that holds it; a zero credit gets its
own message.

**The sixth attacker pass (18 Dec, at `8f2ff66f`).** The flood fixes held (every flood cut,
at most +69 MB with 16 MB messages). One must-fix: protocol messages were parsed as JSON
whole, up to 16 MB each, and the hello and opening were kept for the session; a hello padded
with `[{},{},...]` grew a helper by 523 MB and a chain of four padded messages to 1.83 GB.
Fixed: a protocol message is at most 64 KB (the real ones total about 2 KB), refused on its
frame header; every message is checked against the protocol's own fields, nested, and one
with any other field is refused; at most 1 MB or 64 messages wait unread; this side will not
send a larger one. Should-fixes, done with tests: every frame's size, window and order is
checked on its header (an oversized engine frame or a CLOSE with a body is never held);
`run` refuses a home folder holding keys for both sides; whether the loaded key is the
long-term one is decided by decrypting `key.pem`, not from `key.pem.pub` or file bytes; a
passphrase file is opened once and checked as opened (fstat), regular files only. Notes,
done: `.pub` and `.used` are written with O_NOFOLLOW and exclusive create; a warning when the
home folder is not private; a leading BOM dropped, both passphrase options refused, the fd
read capped at 4 KB, fds 0-2 refused; a process that loses the `key --for` race says so;
`--port` and `--max-connections` take plain numbers only, with JSON errors; under 128 open
files the relay refuses to start. Measured worst case afterwards: 15-17 MB per helper.

**The seventh attacker pass (18 Dec, at `9ec6938f`).** The helper held under every flood
(6-23 MB), the schema and the key handling held. One must-fix, in the relay: a waiting
connection kept every byte sent with its greeting (4,000 x 1 MB: +518 MB), and paired
connections that did not read let the relay buffer far more than a socket's worth (2,000
pairs x 4 MB each way: +541 MB, kept). Fixed: honest helpers send nothing until "P", so the
relay cuts any connection that sends a byte before it is paired (with its greeting or while
waiting); every socket has a 16 KB high-water mark. Measured: waiting floods +34-62 MB for
4,000 connections; 4,000 paired connections sending 4 MB each and reading nothing +316 MB,
about 80 KB each (one 64 KB read, which Node always reads whole, plus the buffers), against
+622 MB before in the same test; later rounds reuse it (+38 MB, +11 MB). Should-fixes, done
with tests: an empty `--host` refused; the session log appended with O_NOFOLLOW; a home
holding an encrypted key without its `.pub` refused (`key --for NAME` rebuilds it); the
long-term copy check takes a passphrase only from a file, descriptor or the environment and
otherwise warns; passphrases capped at 1,024 bytes; the demo engine listens on 127.0.0.1
only. Note done: the frames of one TLS read go to the engine in one write.

**Open in this part:** no run across two machines or on macOS; no installer; nothing ties a
key to a person; the relay can still be filled by enough addresses, and people sharing one
address can lock each other out (numbers above); the relay can be made to hold about 60-80 KB
of its own memory per connection (about 650 MB at 8,192), plus kernel socket buffers
(budget 2 MB a connection; see the README) that a stopped reader holds for 60 s at most; a helper can be made to hold about 20 MB;
the candidate's key is protected by timing only; a key file is as strong as its passphrase,
and the environment variable exposes it to the same user during a run; the seventh-pass fixes
have not had an attacker pass, and nothing here has had an outside review.
The hand-written certificate and encrypted-key code, the small-order check, the window
accounting in `src/tunnel.ts` and the pinning after a handshake with checking off are what a
reviewer should read first.

## Sources

Code read (`origin/main` 81393c61): `contract/src/veilcore-claims.compact`, `contract/src/fields.ts`,
`contract/src/field-schema.ts`, `contract/vectors/fields-v1.json`, `bboard-ui/src/veilcore/claims-key.ts`,
`docs/lab-signing.md`, `bboard-ui/public/schemas/genetic-match-v1.json`.

External:
- [UPOV TGP/15, molecular markers in DUS](https://www.upov.int/edocs/tgpdocs/en/tgp_15.pdf)
- [ISF guidelines, EDV disputes in maize (2014)](https://betterseed.org/wp-content/uploads/ISF_Guidelines_Disputes_EDV_Maize_2014-1.pdf)
- [Henry et al. 2020, 23-SNP cannabis assay](https://pmc.ncbi.nlm.nih.gov/articles/PMC7819309)
- [HASCH 1,504-target cannabis/hemp panel (BMC Genomics 2024)](https://bmcgenomics.biomedcentral.com/counter/pdf/10.1186/s12864-024-10734-z.pdf)
- [48 KASP markers for rice variety identification](https://pmc.ncbi.nlm.nih.gov/articles/PMC9509510)
- [Wang, Ranellucci, Katz, Authenticated garbling (CCS 2017)](https://acmccs.github.io/papers/p21-wangA.pdf)
- [Cui, Wang, Yang, Yu, Actively secure half-gates with minimum overhead](https://eprint.iacr.org/2023/278.pdf)
- [TLSNotary DEAP (dual execution with asymmetric privacy)](https://docs.tlsnotary.org/mpc/deap.html)
- [mpz (Rust MPC library used by TLSNotary)](https://ethereum.org/developers/tools/mpz/)
- [Polytune repository](https://github.com/sine-fdn/polytune), [emp-ag](https://github.com/emp-toolkit/emp-ag), [emp-ag2pc (archived)](https://github.com/emp-toolkit/emp-ag2pc), [mpz](https://github.com/privacy-ethereum/mpz)
- [Wang, Ranellucci, Katz, Global-Scale Secure Multiparty Computation (CCS 2017)](https://eprint.iacr.org/2017/189.pdf)
- [Keller, Orsini, Scholl, Actively secure OT extension with optimal overhead (KOS15)](https://eprint.iacr.org/2015/546)
- [Roy, SoftSpokenOT (2022)](https://eprint.iacr.org/2022/192) (its abstract reports a flaw in Patra et al. 2017, not in KOS15)
- [polytune docs (SINE, authenticated garbling, WASM)](https://docs.rs/crate/polytune/0.1.0/source/docs/src/examples/wasm.md)
- [emp-wasm package page](https://www.pkgstats.com/pkg:emp-wasm)
- [TACEO co-snarks](https://github.com/TaceoLabs/co-snarks)
- [Ozdemir and Boneh, Collaborative zk-SNARKs (USENIX Security 2022)](https://www.usenix.org/conference/usenixsecurity22/presentation/ozdemir)
- [Baldi et al., Countering GATTACA (2011)](https://www.arxiv.org/pdf/1110.2478)
- [emp-wasm](https://github.com/voltrevo/emp-wasm), [its performance post](https://mpc.pse.dev/blog/performance-improvements), [Emscripten SIMD support](https://emscripten.org/docs/porting/simd.html)
- [Katz, Malozemoff, Wang, Efficiently enforcing input validity in secure two-party computation (2016)](https://eprint.iacr.org/2016/184)
- [Zhang, Blanton, Bayatbabolghani, Enforcing input correctness via certification in garbled circuit evaluation (2017)](https://eprint.iacr.org/2017/369)
- [QuickSilver (the zero-knowledge protocol mpz implements)](https://eprint.iacr.org/2021/076)
- Zahur, Rosulek, Evans, "Two halves make a whole" (Eurocrypt 2015), half-gates.
- Ishai, Kilian, Nissim, Petrank, "Extending oblivious transfers efficiently" (Crypto 2003).
- Chou and Orlandi, "The simplest protocol for oblivious transfer" (Latincrypt 2015).
