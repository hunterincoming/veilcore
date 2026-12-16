# Two-party genetic comparison: design

Research design, 16 Dec 2026. Status: **research, not built for the site.** The prototype is
in this folder. Nothing here
touches `contract/`, the site's default screens, the registry or the sponsor.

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
Neither holder will show its markers to the other or to the asker. The answer has to be
something a third party can check later without trusting VeilCore, and neither holder can be
able to steer it by typing in made-up markers.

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
     lab-signed record** and checks them against leaves the *other* side has already checked
     against the record's commitment, so **a side that feeds in anything but its sealed values
     is caught and gets no answer**;
   - computes the same comparison `proveDistinct` does on chain (count of comparable slots that
     differ, both present), or a similarity score for SNP panels;
   - outputs three bits only: "reference side's input was bound", "candidate side's input was
     bound", and "the comparison holds".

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

0. **Before.** Both records exist and are lab-signed: a lab sealed each profile under the same
   published marker-panel form (plan A4) and signed its commitment; each holder has published
   `proveAttested(record)` on Midnight, which puts the commitment and the lab's key on chain.
   An examiner request (A2, `feat/examiner-request`) names the two proof codes, the form and the
   comparison, and is itself dated on Midnight. Its hash travels with the session.
1. **Agree.** Each side sends: protocol version, its role, the form's schema id, the comparison
   (`at least n differ` or `at most n differ`), its own record's commitment, the record it
   expects from the other side, the request hash, and a random nonce. Each side refuses unless
   everything matches the request and the other side offers exactly the record named. Nothing
   private is sent. The session id is the hash of both messages.
2. **Show leaves.** Each side sends its 16 leaves (`SHA-256(value || salt)`) and the record's
   JSON digest. The other side recomputes `fieldSetRoot` and the record commitment and checks it
   equals the lab-signed commitment on Midnight. Leaves are salted with 184 random bits per slot
   and disclose nothing about the values (the same reasoning `openSlot` relies on today).
3. **Same circuit.** Both build the circuit from the form's comparable slots and the comparison,
   hash its Bristol-format text, and check the two ids agree. The circuit is a deterministic
   function of public parameters, so anyone can rebuild it and get the same id.
4. **Compute.** The 2PC runs. Each side's private input: its own values and salts for the
   comparable slots, plus the other side's leaves (so the leaves in the check are the ones *the
   checker* verified, not ones the cheater picks). Output: `okRef`, `okCand`,
   `result = okRef AND okCand AND comparison`.
5. **Seal and sign.** If either `ok` bit is 0 the session ends with no result, naming the side
   whose input did not match. Otherwise both sides build the same result field set (schema
   `veilcore/research/two-party-compare-result/v0`): the answer, the comparison, the two record
   commitments, the schema id, the circuit id, the request hash and the session id. Same input,
   same bytes, same commitment. Each side signs that commitment with its claims key (the Jubjub
   key labs already use, derived from an attester key, `claims-key.ts`), and `proveAttested` is
   called once per signature. Optionally `proveValue(slot 0)` publishes the answer bit.

What a checker sees later: request dated D1; two lab signatures on the two records; a result
record dated D2 > D1, signed by both holders; its contents (no genotype, so the file can be
shown in full); and a circuit id it can regenerate itself.

## 4. Threat model

**Parties.** Reference holder R, candidate holder C, examiner/asker E, the relay that carries
messages, the labs L1/L2 that signed the records, VeilCore's site and registry, and anyone who
reads Midnight.

**What each must not learn.** R and C must not learn each other's markers beyond the one answer
bit. E learns the bit and that the comparison happened. The relay and VeilCore learn nothing
(the relay sees ciphertext and garbled labels; nothing reaches VeilCore's servers at all).
Midnight readers learn: two record commitments, lab keys, the two holders' claims keys, the
result commitment, and the answer bit if published.

### Attacks and what stops them

| # | Attack | Stopped by | Residual |
|---|---|---|---|
| 1 | **C feeds junk** (or the reference's own values, or a tweaked profile) to get "distinct" | In-circuit binding: C's values must hash to the leaves R checked against the lab-signed commitment. Any change to any comparable value changes its leaf (SHA-256 preimage/collision resistance). `okCand = 0`, no result. Tested: junk, and a one-repeat nudge on one locus. | None for the values. C can still choose *which* of its own lab-signed records to offer, which the request pins (E names the proof code). |
| 2 | **R feeds junk** to get "same" (EDV) | Same binding, the other way round. Tested. | Same. |
| 3 | **Probing**: run many sessions with chosen inputs to reconstruct the other profile one bit at a time | Binding fixes each side's input to a lab-signed record, so repeated sessions return the same bit. Without binding, 16 loci x ~4 bits each is roughly 64 adaptive queries; with binding it needs 64 different real, lab-genotyped plants. | A party with many genuinely different lab-signed plants could still learn something across many sessions. Mitigation: R consents per session, sessions are dated and visible, and a request is required. The neutral-lab route has the same exposure. |
| 4 | **Garbler builds a different circuit** (e.g. one that ignores its own binding check) | Semi-honest garbling does NOT stop this, so the prototype is not enough on its own. The real build needs a **maliciously secure** 2PC: authenticated garbling (Wang-Ranellucci-Katz 2017; or the newer Cui-Wang-Yang-Yu 2023 at about 1.17x the communication of semi-honest half-gates), where both sides check the garbling. Dual execution (DEAP, as in TLSNotary) is a fallback that leaks at most one bit. | Engine choice and its audit (section 8). |
| 5 | **Evaluator lies about the output bit** | Malicious-secure 2PC authenticates outputs. And the result only counts once **both** sign the same commitment, so a side that reports a different bit produces a different result commitment and the session ends unsigned. | — |
| 6 | **Selective abort**: the side that learns the bit first walks away if it is unfavourable | Fairness is impossible in general 2PC. A walked-away session produces no signed result; the request stays dated and unanswered, which the asker sees. | A side can refuse an unfavourable answer, exactly as it can refuse to send material to a neutral lab. |
| 7 | **Selective-failure on OT** (garbler corrupts one label to learn an input bit from whether C aborts) | Authenticated garbling / OT with consistency checks. | Prototype is exposed; real engine must not be. |
| 8 | **Wrong record**: offer a different (e.g. older, more favourable) lab-signed record | Step 1 refuses any record other than the one named in the request; step 2 checks the leaves recompute to it. Tested. | Which record is "the variety" is the request's job (A2) and, ultimately, sample custody (SPEC 11.12). |
| 9 | **The lab values were never the plant's** (sample swap before genotyping) | Out of scope for the cryptography: same as every lab-signed claim. Custody records and lab identity levels. | Stated on the check page. |
| 10 | **Forged lab** | `proveAttested` publishes the lab key; who that key belongs to is the checker's decision (lab-identity levels, domain keys). | Same as today. |
| 11 | **Replay** of an old result for a new request | The request hash is inside the signed result, and the session id covers both nonces. | — |
| 12 | **Relay or network observer** | Sees only garbled labels, OT messages, leaves (salted hashes) and public ids. Use TLS/WebRTC DTLS anyway. | Learns that R and C talked, and when. |
| 13 | **VeilCore itself** | Holds nothing: no server sees a value, salt or label. The circuit generator is open source and its id is in the result. | — |

**Why binding is the point.** In the plan's words, "in 2PC with no check on inputs, the
candidate side can feed in junk and always get distinct". Binding turns the two lab signatures
into a guarantee about the 2PC inputs. It also closes attack 3, which is the bigger privacy
risk with low-entropy genotypes.

**What is leaked by design.** The answer bit; that R and C compared these two records; the
leaves (salted, non-informative); the number of comparable slots (public in the form).

## 5. The output

- A **yes/no at a threshold**, nothing else. "At least n differ" for distinctness (the same
  function as `checkDistinct`: a slot counts when both values are present and they differ), "at
  most n differ" for identity. For SNP panels, "similarity from Rogers' distance at least p/q",
  as the ISF maize EDV guideline uses (91 % and 95 % on a 3,072-SNP panel).
- **The threshold is per request**, not fixed in the schema. `proveDistinct` takes k from the
  schema id (the record was sealed under it); the 2PC circuit takes it from the request, so an
  examiner can set its own bound. Every threshold tried is one more bit given away, which the
  holders see before they agree.
- **Sealed as a record**: schema `veilcore/research/two-party-compare-result/v0`, slots: answer
  (uint 0/1), comparison kind, n, number compared, reference commitment, candidate commitment,
  schema id, circuit id, request hash, session id. Field secret and JSON digest derive from the
  session id, so both sides produce identical bytes (tested: both processes print the same
  commitment).
- **Signed by both and dated on Midnight with the existing `proveAttested`**: one call per
  holder's signature over the result commitment. The claims contract takes any Jubjub key, so no
  contract change. Optionally `proveValue(slot 0)` publishes the answer. A third signature from
  the asker (E) acknowledging receipt is possible the same way.
- **Independently recomputable**: everything a checker needs is public or in the result file:
  SHA-256 for the commitments, Schnorr/Jubjub for the signatures, the circuit generator for the
  circuit id, indexer reads for dates. The comparison itself can be recomputed only with both
  profiles; in a dispute both holders open their field-set files to the court, which reruns the
  plain function (the prototype's `evaluate`, or simply `proveDistinct` on chain, which is the
  same function when n equals the form's k). The 2PC transcript is never the evidence; the two
  signatures and the recomputable function are.

## 6. Performance

Measured on this machine: Node 22, one 2.1 GHz Xeon vCPU, both sides in one process, the
prototype's own semi-honest engine (JavaScript, fixed-key AES half-gates, IKNP OT extension).

| | 16 SSR loci, "at least 3 differ" | 1,000 SNPs, Rogers similarity >= 91 % |
|---|---|---|
| Slots bound per side (SHA-256 blocks) | 16 | 8 (2 bits per SNP, 128 per slot) |
| AND gates | 727,498 | 419,163 |
| of which input binding | ~715,000 (98 %) | ~357,000 (85 %) |
| Inputs per side (bits, sent by OT) | 11,136 | 5,568 |
| Build circuit | 0.6 s | 0.2 s |
| Garble (reference side) | 1.5 s | 0.8 s |
| OT (mostly 128 base OTs) | 1.0 s | 1.0 s |
| Evaluate (candidate side) | 1.0 s | 0.5 s |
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
- **Measured once, for scale: the 1,000-SNP circuit under emp-wasm** (a WASM build of emp's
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
  signs and `proveAttested` publishes. Labs do nothing new, except sealing marker panels under a
  lab-only panel form (plan A4), which this needs as much as A1 does.
- **Examiner request (`feat/examiner-request`, being built).** The request record names the two
  proof codes, the form and the comparison; its hash is a session input that both sides must
  match, and it is sealed inside the co-signed result. That **binds the request inside the
  signed statement without the v3 `context` field**, which plan B lists as the only way to do it
  for on-chain claims. The check page can show "Comparison chosen by {requester} on {D1}; both
  holders signed the answer on {D2}" with the same date-order rule as A2.
- **Two-record claims (`proveDistinct` / `proveUnchanged`).** Same comparison function. When one
  party holds both records it stays the right tool. The 2PC is for when they are held apart.
  `proveDistinct` is also the court's recompute path if both holders open their records.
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
| Comparison circuit with in-circuit binding | **Prototype, tested** (clear and garbled) | The circuit is the shippable artifact: deterministic, Bristol format, runs on any engine |
| Semi-honest garbling + OT engine (prototype's own) | Research code, unaudited | **Never.** Exists to test the circuit and protocol |
| Malicious-secure engine in the browser | Not chosen | Only an audited one. Candidates: emp-ag2pc via WASM (emp-wasm's own README says its port "needs some checking", single maintainer, last release mid-2025: not acceptable as is); SINE's polytune (Rust/WASM, authenticated garbling, active, alpha, unaudited); TLSNotary's mpz (Rust/WASM, dual execution, used by TLSNotary). Needs an independent review whichever is picked |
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
and Rogers-similarity at a fractional threshold (SNP arrays). Missing calls never count.

## 11. Build plan for the research branch

All on `research/two-party-compare`; testnet / client-side only; no contract change; nothing on
default screens.

| Step | What | Exit check |
|---|---|---|
| 1 (done) | Circuit builder, SHA-256 leaf circuit checked against the conformance vectors, comparison circuit with binding, Bristol export, circuit id | Tests pass in the clear and garbled |
| 2 (done) | Prototype protocol: agree, show leaves, same circuit, garble/OT/evaluate, seal the result; in-memory and two-process | Junk, nudged values, wrong record, fake leaves and mismatched requests all refused; both processes seal the same commitment |
| 3 (done) | 1,000-SNP Rogers-similarity circuit, measured | Agrees with the plain computation |
| 4 | Pick the malicious-secure engine: run the same Bristol circuit on emp-ag2pc (native and WASM), polytune and mpz; measure time, bytes, memory, on a laptop and a real phone | A table of real numbers; an engine with a maintainer and an audit path |
| 5 | Streaming garbling so memory stays flat (needed for phones) | Under 200 MB peak on a phone browser |
| 6 | Browser transport: WebRTC with a relay that sees only ciphertext; two tabs on two machines | Session completes across networks |
| 7 | Sign and date on preprod: both holders sign the result commitment with claims keys, `proveAttested` twice, optional `proveValue(slot 0)`; check page reads all of it | A verifier with only the result file and Midnight confirms everything but the comparison |
| 8 | Wire to the examiner request (after `feat/examiner-request` merges): request hash as the session input; "answer this request with the other holder" under Technical details | The examiner sees one answer, dated after the request |
| 9 | Attack review by a separate agent and then a human: input substitution, wrong circuit, selective abort, replay, probing; then an external review of the engine choice | Written review, findings fixed |
| 10 | Decide: ship behind a flag on the test network, or keep as research | The maintainer's call |

Exit criteria from the plan stand: under a minute on a laptop (met by the prototype,
semi-honest, about 7 s; malicious-secure measured at 45 s for 1,000 SNPs under emp-wasm and
estimated at about 80 s for 16 loci, so not yet met), binding measured (done), attack review of input
substitution (step 9). Until all three hold for a malicious-secure engine it says "research,
not built".

## 12. Honest unknowns

- Malicious-secure timings in a real browser and on a real phone. Only one Node measurement
  exists (emp-wasm, 1,000 SNPs, 45 s, 237 MB, 4.4 GB memory), and nothing has run on a phone.
- Which engine has a maintainer and an audit path. None of the three candidates is audited for
  this use.
- Whether examining offices would accept "both holders signed, function recomputable on court
  order" as evidence, versus a neutral lab's signature. This is a policy question no code
  answers; the neutral-lab route stays the default.
- Breeders' claims keys: who vouches for a breeder's key the way lab identity levels vouch for a
  lab's.
- The packed-SNP slot type and the lab-only panel form both need agreed schemas.
- Leaves and the JSON digest are shown to the counterparty. They are salted hashes and the
  design already treats them as non-sensitive, but this is a new disclosure to a new party, and
  the attack review should look at it.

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
- [polytune docs (SINE, authenticated garbling, WASM)](https://docs.rs/crate/polytune/0.1.0/source/docs/src/examples/wasm.md)
- [emp-wasm package page](https://www.pkgstats.com/pkg:emp-wasm)
- [TACEO co-snarks](https://github.com/TaceoLabs/co-snarks)
- [Ozdemir and Boneh, Collaborative zk-SNARKs (USENIX Security 2022)](https://www.usenix.org/conference/usenixsecurity22/presentation/ozdemir)
- [Baldi et al., Countering GATTACA (2011)](https://www.arxiv.org/pdf/1110.2478)
- Zahur, Rosulek, Evans, "Two halves make a whole" (Eurocrypt 2015), half-gates.
- Ishai, Kilian, Nissim, Petrank, "Extending oblivious transfers efficiently" (Crypto 2003).
- Chou and Orlandi, "The simplest protocol for oblivious transfer" (Latincrypt 2015).
