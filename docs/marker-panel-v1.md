# marker-panel/v1: a lab-signed record of a genotype panel (DRAFT)

**Status: a research draft, 22 December 2026. Not adopted by anyone. Nothing in it is live on veilcore.org, on the test network, or anywhere else.** No laboratory signs marker records yet. The reference code in `research/marker-panel/` uses test keys that anyone can recompute, and an invented example panel.

**One sentence for a lab technician.** It lets a lab hand a customer a signed result of a marker test (which allele it called at each marker) in a form the customer can later use to compare against someone else's result without either of them showing the numbers, and that anyone can check was signed by that lab, years from now, without asking VeilCore.

The rule this follows (from `docs/claims-design.md` and the strategy): VeilCore never vouches for anyone. A record says *who* signed *what*; the verifier decides whether to trust that signer, from a list the verifier keeps. Records have to outlive the company and verify without VeilCore. Privacy and control are never traded for simplicity.

## 0. What is decided and what is still open

| Decided in this draft | Why |
|---|---|
| Alleles are **bin codes** from the panel's published ladder, not raw base-pair sizes. A peak that is off the ladder, missing, or more than two per locus is **absent**, never guessed. | Raw sizes drift between labs by whole bases (section 2). A bin rule turns drift into "absent" instead of a wrong call. |
| "Same" and "different" are **rules the panel's owner publishes** (at most *n* differ, at least *m* present), never numbers typed per comparison. Between the two rules the answer is neither. | One locus wrong would make an exact-equality rule fail about three true-same pairs in ten (section 2.3). |
| No slack inside the comparison in v1 (`binTolerance` is 0). The bins are the slack. | Keeps the circuit the research prototype already has. A slack rule is a new circuit and a new attack review. |
| A record is a **field set** (SPEC 4.5) in a **document record** (SPEC 11.11), bound the way lab results v2 are (SPEC 11.12). The statement is signed in a **DSSE envelope** with Ed25519. | Borrow, don't invent. Every piece but the panel definition and the statement already exists. |
| The verifier brings the **key list**. VeilCore ships none and preselects none. | The settled strategy. |
| The lab can also sign the record commitment on the ledger side (SPEC 4.5 `attested`), with the key already derived from its attester key. | So the same record works with on-chain claims. Not exercised by the reference code. |

| Still open (needs data or a person) | Who can close it |
|---|---|
| The real numbers for *n* and *m* (the example uses 2 and 14). | Replicate pairs from a real lab (section 2.5) |
| Who owns a real panel and its bin table, and the ring test before adoption. | A neutral body; not VeilCore |
| More than 16 loci (any SNP panel). SPEC 4.5 has 16 slots. | An SDK change (packed slot type) |
| Whether the lab's ledger signature (Jubjub) and this Ed25519 signature should be one scheme. | Cryptography review |
| Where a lab hosts its revocation list, and who monitors it. | A lab |
| Whether a panel version change can ever be compared across versions. | Panel owner |
| The questions in section 9 for a real lab. | Hunter, with a lab |

## 1. The record a lab issues

### 1.1 The pieces

1. **Panel definition** (public, versioned): the loci, their bins, the comparison rules (section 1.2).
2. **Private copy** (the holder keeps it; never signed in the clear): one allele pair per locus plus salts.
3. **Statement** (signed, safe to show): who, what panel, when, how many loci, and commitments to the private copy. **No allele, no sample name, no accession number** is in it.
4. **Envelope** (DSSE): the statement's exact bytes and the lab's signature.
5. **Record commitment** (SPEC 4.5): what on-chain claims name and what the lab signs on the ledger side.

```
private copy (alleles + salts) ──► fieldSetRoot ──┐
                                                   ├─► record commitment ──► dated on Midnight / Bitcoin by the holder
statement ──(its SHA-256 is a file entry)──────────┘            ▲
   │  names fieldSetRoot, panel digest, binding                 │ lab signs (ledger side, SPEC 4.5 "attested")
   └──► envelope: DSSE + lab's Ed25519 signature ───────────────┘ (portable, verifies offline)
```

### 1.2 The panel definition (`veilcore/marker-panel-def/v1`)

A JSON document with exactly these fields. Its **digest** is SHA-256 of its canonical serialisation (SPEC 4.4); a record names its panel by `{id, version, digest}`, and a verifier takes the document from its publisher (or from the holder's export) and recomputes the digest, as SPEC 4.5 says for schemas.

| Field | Meaning |
|---|---|
| `id`, `version`, `publisher`, `organism` | Names, one line each. |
| `status` | `example`, `draft` or `adopted`. Only the owner says `adopted`. |
| `kind` | `ssr` in v1. |
| `windowMilli` | Half-width of a bin in thousandths of a base. 500 = plus or minus 0.5 base. |
| `alleleBits` | 10 in v1 (allele codes 1 to 1023). |
| `calibration` | `{ kind: allelic-ladder or reference-dna, id }`: how a run is tied to the bins. |
| `loci` | 1 to 16 of `{ slot, name, repeat, bins }`. `bins` are the nominal sizes of the ladder's alleles, ascending, whole numbers; windows must not overlap. |
| `same` | `{ maxDiffering, minPresent }`. |
| `different` | `{ minDiffering, minPresent }`. `maxDiffering` must be below `minDiffering`: between them the answer is neither. |
| `binTolerance` | 0 in v1. The field is there so a later version can add slack without changing the shape. |

The record is sealed under the **field schema derived from the panel** (`schemaOf` in the reference code): one comparable `allele-pair` slot per locus (SPEC 4.5), and `k` = `different.minDiffering`. The schema's title carries the panel digest, so the schema id commits to the whole definition, including the rules. Because `k` is inside the schema id, a "distinct" claim on the ledger cannot choose its own threshold: the panel's owner chose it.

### 1.3 Allele representation and how a lab calls

- An **allele code** is the nominal size (in bases) of the ladder bin the peak falls in. It is a whole number, 1 to 1023. A genotype at a locus is a pair `a/b`, smaller first, `a/a` for a homozygote (SPEC 4.5 `allele-pair`; anything else is refused, not tidied).
- **Binning.** A measured size (in thousandths of a base, no floating point) falls in bin *b* when `b*1000 - windowMilli <= size < b*1000 + windowMilli`. The window is half-open. With the usual 0.5 base window and bins at least a base apart, no size is in two bins.
- **A locus is absent** (the slot is left absent, SPEC 4.5) when there is no peak above the lab's threshold, when any peak is outside every window, or when there are more than two peaks. The lab never reports the nearest bin. A whole locus is dropped rather than half-called.
- The lab's own thresholds (analytical threshold, homozygote rule, stutter filter, balance, pull-up checks) are the lab's method. The statement names the method and version and may list `qc` entries (call rate, size standard, instrument, ladder run). They are the lab's word.
- `present` in the statement is how many loci were called.

Example from the vectors: peaks at 231.000 and 235.000 give `231/235`. A single peak at 232.500 gives `233/233` (the window's first size), at 233.500 gives *absent* (the window's end is not in it). A run whose sizing is one base high puts every peak off the ladder, so every locus is absent. That is the point: an uncalibrated run produces *no result*, not a wrong one.

### 1.4 The statement (`veilcore/marker-panel/v1`)

Exactly these fields, no others. Optional fields are omitted, never `null` (SPEC 4.4). Text is one line (no control or format characters, no padding, NFC), as in SPEC 11.12.

| Field | What it holds |
|---|---|
| `format` | `veilcore/marker-panel/v1` |
| `panel` | `{ id, version, digest }`. |
| `lab` | `{ name, accreditation? }`. What the lab calls itself. Inside the signature (SPEC 7: identity is signed in full). **Who the lab is** comes from the verifier's key list, never from here. |
| `subject` | Proof code (64 hex) of the VeilCore record the sender named for the sample. The sender's word, not the lab's finding (SPEC 11.12). |
| `sample` | `{ commit }`: a salted commitment to the sample id and the lab's accession number (below). |
| `method` | `{ id, version }`. |
| `tested` | Date, `YYYY-MM-DD`. |
| `issuedAt` | UTC instant, `YYYY-MM-DDTHH:MM:SSZ`. The lab's claim; see 3.3. |
| `validUntil` | Optional UTC instant after `issuedAt`. |
| `present` | Loci called, 0 to 16. |
| `fieldSetRoot` | The SPEC 4.5 root of the record that holds the alleles. |
| `alleleBinding` | Optional `{ mode: lab-binding/v1, alleleBits: 10, loci, binding }`: for the two-party comparison (section 4). |
| `rid` | 16 random bytes, 32 hex: the id the lab lists if it revokes this record (SMART Health Cards `rid`). |
| `qc` | Optional, 1 to 12 `{ name, value }`, one line of at most 60 characters each. |
| `replaces` | Optional `{ result, reason }` as in SPEC 11.12: `re-test`, `correction` or `retraction`. |

**Sample and lot binding without exposing the sample.** `sample.commit = SHA-256("veilcore:marker-panel:v1:sample" 0x00 salt 0x00 sampleId 0x00 accession)` with a 32-byte salt that the lab and the holder keep. Nobody can test a guessed sample name. If the holder must show the lab's own records which sample this was, they hand over the salt, id and number and the other side recomputes. A lot or batch is named the same way: it is whatever the sender called the sample. The statement itself says only that *this lab* tested *a sample it received under a name the sender gave* and the sender tied it to *this record* (`subject`). That the sample came from that plant is the sender's word unless a custody record shows more (SPEC 11.12 says the same).

### 1.5 Canonical bytes and signing

- The statement is serialised with the canonical form of SPEC 4.4 (the reference code uses the repository's own `canonicalise`). A payload that is not byte for byte the canonical form of its own statement is **refused**, not normalised, even when its signature holds (vector `non-canonical-payload`).
- The signature is **DSSE** (the envelope in-toto uses): `Sign(PAE(payloadType, payload))` where `PAE(type, body) = "DSSEv1" SP LEN(type) SP type SP LEN(body) SP body` and `LEN` is the ASCII decimal byte length. The payload type is `application/vnd.veilcore.marker-panel.v1+json`, so a signature on a statement cannot be re-read as another kind of message.
- Envelope: `{ payloadType, payload (base64), signatures: [{ scheme, signer, sig }] }`. One change from DSSE: the signer's public key is in `signer` (DSSE's `keyid` is unauthenticated and must not decide anything; here the key is used only to check the signature, and the verifier then looks it up in its own list). `scheme` is `ed25519` in v1. A new scheme is a new value, not a new format.
- 1 to 4 signatures. One good signature from a key on the verifier's list is enough.

### 1.6 Time, expiry, revocation, replacement

- `issuedAt` is the lab's claim. The holder dates the record like any record (SPEC 5); that anchor is independent evidence and is what the key checks use when the verifier has it (3.3).
- `validUntil` is optional. A genotype does not go out of date; a lab may still limit how long it stands behind a calibration. After `validUntil` a verifier reports EXPIRED and does not use the record for a **new** comparison. Anchored history stays history.
- **Revocation** has three layers, from strongest to weakest: (a) the lab publishes a later statement with `replaces` (SPEC 11.12 rules: same key, same subject, not earlier, no mutual naming; **not in the reference code**); (b) the lab lists the record's `rid` in a revocation list the verifier's key list points to (`statusUrl`), served as a DSSE envelope signed with the same key so the list outlives its host (**specified, not in the reference code: `revoked` is an input there**); (c) the verifier marks the key compromised from a date (3.2). A verifier that cannot reach the list reports "revocation not checked" and does not treat that as valid or invalid (SPEC 7.3).
- `rid` is random per record, so the list tells nobody which sample or holder, and a record is not linkable to another by its `rid`.

### 1.7 The holder's private copy and the commitment

The private copy is `{ values (16 allele pairs or absent), privateSalt, bindingSalt, sampleSalt }`. `privateSalt` is the SPEC 4.5 `fieldSecret`; it never appears in a statement and is not reused. The reference vectors call it `privateSalt`.

1. `fieldSetRoot` = SPEC 4.5 root of the values under the panel's schema, salted by `privateSalt`.
2. The statement names `fieldSetRoot`. (`fieldSetRoot` hides the values; the salts are 184 bits.)
3. The record is a document record whose one file entry `marker-panel.json` is the statement's SHA-256 and size. Its commitment is `H("veilcore:v1:frecord", fieldSetRoot, jsonDigest)` (SPEC 4.5). **The reference code commits a reduced JSON** (only the schema, the root and that file entry) so the binding can be tested without the whole document profile. A conforming record uses the full document record of SPEC 11.11; this is the one place the reference code is not the real thing.
4. The holder dates the record. The lab may also sign the commitment with its claims key, which `docs/lab-signing.md` derives from its attester key.
5. To show a verifier "this private copy is the signed record", the holder gives the values and `privateSalt`: the verifier recomputes `fieldSetRoot`, compares it with the signed statement, and checks `present` and the binding. No VeilCore server is involved.

## 2. What "same" and "different" mean for real calls

### 2.1 What real calls look like (short; sources in `docs/marker-panel-research.md`)

- Capillary fragment sizing is reproducible within a lab to a small fraction of a base (a published cannabis STR kit reports bins at plus or minus 0.5 base and a largest standard deviation of 0.06 base over 24 ladder injections), but **instruments, dyes, size standards and software shift sizes between labs by whole bases**. A study of two labs on one set of SSRs found sizes differing by 3.2 bases on average and by 5 to 13 bases above 400 bases. That study was on a soybean pathogen, not cannabis; no cannabis cross-lab figure was found.
- Software can disagree: four fragment-analysis programmes gave different allele panels on the same data, wrong in 0% to 33% of samples depending on the data set, from dye bleed-through into the size-standard channel.
- Per-locus error: a calibrated DNA register re-typed 240 samples at 10 microsatellite loci and found 1.3% of loci wrong (0.8% of alleles), most size errors one base off, about a 17% chance of at least one error in a 10-locus profile. Errors cluster within samples.
- No cannabis clone threshold is published. UPOV's guidance on markers in distinctness testing endorses calibrated marker distances for managing reference collections and found no consensus on using marker characteristics as distinctness characters. Animal parentage (ICAR) uses accept, doubtful and exclude bands, not one line.

### 2.2 The rule

Let a locus be **present** when both records have it, and **differ** when the two allele pairs are not the same text. An absent locus is never a difference.

- **Same** (the panel's `same`): at least `minPresent` loci present and at most `maxDiffering` of them differ. **YES** if so.
- **Different** (the panel's `different`): at least `minPresent` present and at least `minDiffering` of them differ. **YES** if so.
- Fewer than `minPresent` present: **NO_RESULT**. Not a difference.
- Otherwise **NO**. **A NO on "same" does not mean different, and a NO on "different" does not mean same.** Between `maxDiffering` and `minDiffering` there is a band where neither holds (ICAR's doubtful band is the same idea).
- A heterozygote against a homozygote at one locus is one differing locus. No half counts.

### 2.3 Off by one

What happens to a call that is wrong by one base or one bin:

| Case | What happens | Where |
|---|---|---|
| Sizing error of a fraction of a base | Inside the window: nothing. | The lab's binning |
| Sizing error that pushes a peak outside every window (e.g. a whole run shifted by one base) | The locus is **absent**. Not different. A run that fails like this gives NO_RESULT, never a wrong answer. | The lab's binning |
| A real wrong bin (a peak called into the next bin, a false homozygote) | A **difference** at that locus. | Absorbed by `maxDiffering` |
| A locus missing on one side | Not present. Not a difference. | Absorbed by `minPresent` |

**The engine does nothing more.** It does not treat neighbouring bins as equal. v1's comparison is exact equality of allele pairs on the loci present in both, and the tolerance is the panel's two numbers. A request that carries a `binTolerance` other than 0 shall be refused.

### 2.4 Error rates, stated (and what they are worth)

These come from a model (`research/marker-panel/src/rates.ts`, checked by the tests). Inputs: 1.3% of loci miscalled per run (the register above), calls independent, 14 loci present. **These are floors on the true error because errors cluster, and the match chances are assumptions, not measurements of any panel.** The unrelated figure (0.12 per locus) is derived from the combined discrimination power a published 15-autosomal-locus cannabis STR kit reports on 85 unrelated samples; the full-sibling figure (0.45) is a guess to show the shape.

| Rule: same, at most *n* differ | True same pair told "not same" | Different, unrelated pair told "same" | Full siblings told "same" |
|---|---|---|---|
| n = 0 (exact) | **30.7%** | 1e-13 | 0.0014% |
| n = 1 | 4.9% | 1e-11 | 0.025% |
| **n = 2 (example panel)** | **0.51%** | 6e-10 | **0.22%** |
| n = 3 | 0.036% | 2e-8 | 1.1% |

| Rule: different, at least *k* differ | Same plant told "different" by error alone | Unrelated pair told "not different" | Full siblings told "not different" |
|---|---|---|---|
| k = 3 | 0.51% | 6e-10 | 0.22% |
| **k = 4 (example panel)** | **0.036%** | 2e-8 | **1.1%** |
| k = 5 | 0.0019% | 4e-7 | 4.3% |

And chance of at least 14 of 16 loci present on both sides: 99.95% if 0.5% of loci drop out per run, 97.6% if 2% do (dropout is an assumption; the one published cannabis figure is 6 of 126 mostly old samples losing a locus).

What these numbers say, plainly:
- **Exact equality is wrong for real calls.** At the literature error rate it would call about three true-same pairs in ten "not the same".
- With the example rule a genuinely same pair fails about once in 200, an unrelated pair is never called same, but **full siblings are called "same" about 1 time in 465**, and "different" misses about 1 in 90 sibling pairs. A 16-locus panel cannot reliably separate close relatives. Say so wherever a result is shown.
- **Seed-grown plants of one named strain are not the same genotype.** This compares two *records of individual plants or clones*, not names.
- The example numbers `2, 14, 4` are provisional and invented for the vectors. Real ones need section 2.5.

### 2.5 What sets the real numbers

From one real lab: about 20 technical replicate pairs (same plant, run twice, ideally on two days and two instruments) and 10 known-different pairs on the actual panel. Count differing loci per replicate pair: that sets `maxDiffering` (cover the replicate tail with margin) and shows `minPresent`. Known-different pairs set `minDiffering`. Until then a panel is `example` or `draft`, and a receipt says "VeilCore's own provisional rule, from the panel's publisher". For two **different labs**, add a cross-lab ring: the same samples at both, as UPOV/INF/17 recommends for shared databases (section 3.3 there: duplicates and sub-samples between labs). The panel must say how labs tie to the ladder (`calibration`); two labs on different ladders cannot be compared and the engine cannot know. Expect NO_RESULT, not wrong answers, when ladders disagree.

## 3. Trust model

### 3.1 Who is trusted

Nobody, by default. A verifier decides, and the decision is a **key list** it owns:

```
{ format: "veilcore/lab-key-list/v1", owner, entries: [ { signer, scheme, name, validFrom, validUntil?, status?, compromisedFrom?, statusUrl? } ] }
```

- `name` is the name *the list's owner* gives the lab, not the lab's own word. A verifier shows the list's name and, separately and labelled "not verified", what the lab says about itself (`lab.name`).
- **VeilCore ships no list and preselects none.** The site may let a person import one, build one, or copy one a standards or seed-testing body publishes. It may never fill one in.
- A signature by a key on no list is reported **signed, lab not established** (SPEC 7.2/7.3), and a comparison refuses it by default.

### 3.2 Rotation and compromise (SPEC 7.3 made concrete)

- Rotation: the lab adds a new entry with `validFrom`; the old one gets `validUntil`. A record verifies against the key valid at the **effective time**.
- Compromise: the list's owner marks an entry `compromised` from an instant. A record whose effective time is at or after it is **suspect**; one before it is valid with a note. The compromise date is the list owner's claim, not a finding.
- Records outlive keys. Ed25519 and SHA-256 are not post-quantum. A scheme change is a new `scheme` value and a re-signed statement by the lab; the old anchored record stays as evidence of what existed on its date.

### 3.3 Which time

The effective time is the record's **anchor** (the date the verifier itself checked it was dated, SPEC 5) if there is one, otherwise `issuedAt`. A forger with a stolen key can write any `issuedAt`; they cannot write an earlier anchor. With no anchor the report says "the time is the lab's own word".

### 3.4 What a verifier sees

A report, in this order, stopping at the first failure: record well formed; a signature holds; the key is on **your** list; the key was valid at the effective time and not compromised then; the record is on the panel **you** need (id, version, digest, recomputed from the definition you hold); not expired; not revoked (or "not checked"); and, if shown a private copy, that it makes the signed root, count and binding. Result codes: `VALID`, `MALFORMED`, `BAD_SIGNATURE`, `UNKNOWN_KEY`, `KEY_NOT_VALID_AT_TIME`, `SUSPECT_KEY`, `WRONG_PANEL`, `EXPIRED`, `REVOKED`, `ROOT_MISMATCH`, `COUNT_MISMATCH`, `BINDING_MISMATCH`. Strength is reported, never enforced (SPEC 7.2): `VALID` means "this lab key on your list signed this, still stands, and the copy matches". It does not say the lab was right, the sample came from the plant named, or the panel's rule is wise.

**Without VeilCore:** everything above needs only SHA-256, Ed25519, base64 and the canonical JSON of SPEC 4.4, the envelope, the panel definition and the verifier's own list. If veilcore.org is gone, a record still verifies. Revocation is the one optional look-up, and it is the lab's, not VeilCore's.

## 4. What the comparison engine receives, and what a receipt says

Context: the research two-party engine (`research/two-party-compare`, not audited) answers one yes/no without either side showing its alleles. See its `GAPS.md`. This section says how it uses a marker-panel record.

**Each side receives (public, exchanged):** the other's envelope; the panel definition; nothing else.

**Each side keeps (private, enters the joint computation only):** its 16 allele pairs packed 10 bits each (40 bytes) and its 15-byte `bindingSalt`. The computation checks `SHA-256(packed || bindingSalt)` against the `alleleBinding.binding` in that side's **signed** statement, so a side cannot feed the engine alleles the lab did not sign.

> The prototype today reads the binding from a second signed record. In v1 it is a field in the statement, so there is one signature, not two. That change to the prototype is small but **not made or tested here**.

**Before computing, each side shall** verify the other's envelope with section 3 against *its own* key list and the *agreed* panel (revocation fetched at run time where possible), and refuse unless `VALID`. It shall refuse when the two statements name different panel id, version or digest, when either lacks `alleleBinding`, or when the request carries any `binTolerance` other than 0. Both numbers in the question come from the panel (`requestFor` in the reference code), never from the request.

**The request** (identical on both sides): panel `{id, version, digest}`; `question` (`same` or `different`); the numbers copied from the panel; both statement digests; both bindings; both sides' one-request public keys; a nonce; the requester's text.

**The receipt shall say** (and both sides get the same hash): the panel and its digest; the question and the panel's numbers; the answer `YES`, `NO` or `NO_RESULT`; both statement digests. Not the alleles, salts, binding salts, or either side's local checks (those differ by side and stay in a local log). Wording:

- YES (same): "Both records are on panel *P*. At most *n* of the at least *m* loci present in both records differ. Neither side showed the other its results. Both holders signed this answer. VeilCore did not run or check the comparison."
- NO: "The two records were not shown to meet the rule. This does not mean they are different (or the same)."
- NO_RESULT: "Too few loci were present in both records to answer."
- Never: "match confirmed", "proves", "my plant differs from yours", "ownership". Say "these two records", not "these two plants". A seller can offer a different plant than the one sold.

**The honest limit, in the receipt:** a third person cannot check the answer. Both holders sign it. It shows agreement, not truth.

## 5. Threat model and honest limits

| Threat | What happens | What this draft does | What stays true |
|---|---|---|---|
| **A dishonest lab** (signs calls it did not make, or for a sample it never ran, or sells signatures) | Everything it signs verifies. | Nothing in the format can stop it. The verifier's key list is the defence: do not list a lab you do not trust; require two independent labs for anything that matters. | The format shows only what a lab *said*. |
| **A stolen lab key** | A forger signs anything, with any `issuedAt`. | Anchored time beats `issuedAt`; compromise from a date; rotation. | Records signed in the gap before anyone notices stay valid. |
| **An honest lab's error** (1.3% of loci per run in the literature) | A true pair looks different. | The panel's `maxDiffering`; replacement and retraction. | Errors cluster; the table is a floor. |
| **A holder who lies about which record** | The lab signs "the sender named record S". The sender can name any record, or send another plant's tissue. | `subject` is labelled the sender's word; the page says "these two records". | Custody records and a lab that collects the sample itself are the only fix, and are outside this format. |
| **A copied private copy** | Anyone holding the values and salts can run a comparison as the holder; the statement names no holder. | Prior-possession dating of the record helps show who had it first, not who holds it now. | The private copy is a bearer secret. Treat it like a key. |
| **Probing by repeated questions** | Each answer is one bit about the other side. The research notes say about 80 to 560 answers recover a 16-marker file, and a person who makes up a record needs no prior knowledge. | With a real lab key on your list a probe costs a signed record per guess (the lab's fee). The panel form asks "at most *n* / at least *k*", which gives less than an exact distance. The prototype's per-record counters help and are a plain file that resets. | **Do not run a comparison with anyone you would not trust with the answers to many yes/no questions.** A lab that signs for anyone makes probing free. |
| **Walking away after the answer** | The side that gets the answer first can leave the other with none. | Say it. | No two-party protocol prevents it. |
| **A lax panel owner** | An owner picks `maxDiffering` high enough that everything is "same". | The verifier names the panel digests it accepts (`expectPanel`); the rule is inside the digest. | Choosing whom to believe is the verifier's job. |
| **Ladders that disagree** | Two labs' bins do not line up. | `calibration` in the panel; a ring test before adoption; a shifted run gives absent loci, then NO_RESULT. | A bin that lines up wrongly (a real shift of exactly one bin) is a difference, not an error flag. |
| **Close relatives, seed lines, mixtures, polyploid or paralogous loci, somatic variation** | 16 loci cannot separate siblings; a mixture or three peaks drops the locus. | The tables say so; more than two peaks is absent. | This is a pre-check and a record, not distinctness evidence. |
| **Leaks in the statement** | `present`, `qc`, the lab, the dates and the `subject` are visible to anyone shown it. | No allele, sample name or accession number; salted commitments (120 to 256 bits of salt); random `rid`. | A holder shows the statement only to someone who needs it. The **lab itself** sees every genotype. |
| **Revocation lookups** | The lab sees who checks which list. | Cache lists; fetch through a proxy (the Bitstring Status List work gives the same advice). | Lists are small enough here that a holder-supplied copy works offline. |

## 6. Test vectors

`research/marker-panel/vectors/marker-panel-v1.json` (generated by `npm run vectors`, checked byte for byte by the tests). **Test keys only: every seed is the SHA-256 of a public label, and the labs and panel are invented.** It holds:

- **24 verification cases**: valid with a private copy; valid without a revocation check; tampered statement; tampered signature; wrong payload type; non-canonical payload that is correctly signed; an unknown field (an allele smuggled into the statement); two signatures with one bad; a key on no list; a key outside its listed dates; a compromised key (dated before, dated after, unanchored before, issued after); another panel version required; a panel definition changed under the same version; expired and not yet expired; revoked and not on the list; a private copy with one allele changed; a wrong binding salt; a lab that signed a wrong `present`; a lab whose binding is not of its own alleles.
- **Derived values** for three records (packed alleles, binding, sample commitment, schema id, field-set root, statement digest, commitment) so another implementation can check each step.
- **11 binning cases** (window edges, two peaks in one bin, one peak off the ladder, a run shifted one base, no peak, three peaks, beyond the ladder).
- **14 comparison cases**, including exactly *n* differing and *n + 1*, the same three differing loci asked both ways (NO and NO), absent loci on each side, three absent loci (NO_RESULT), one bin off, and a heterozygote against a homozygote.
- **8 refused values** (not smaller first, off the ladder, zero, too big, leading zero, padding, no slash, text) and **4 refused comparisons** (different panel version or digest, no binding).
- **The error-model table** of section 2.4.

## 7. Reference implementation

`research/marker-panel/` (TypeScript, runs on Node 22.18 or later with no install, imports the repository's `contract/src/field-schema.ts` for the SPEC 4.4 canonical form and SPEC 4.5 field sets). `npm test` there: 67 tests (the vectors through the public functions, refused forms of every document, checks made by hand that breaking one verifier check or the comparison rule makes vectors fail). Not audited. See its README for what is and is not covered.

## 8. What this draft does not do

- No lab flow, no screen, no site change, no contract change, no change to `veilcore-sdk`. This text belongs in the SDK's SPEC (as a section next to 11.12) if and when it is adopted; it sits here as a docs file so it can be reviewed first.
- No SNP panel, no more than 16 loci, no slack inside the comparison.
- The Ed25519 statement signature is not the ledger's Jubjub signature; how the two relate for one lab is stated (same identity, SPEC 7 and `docs/lab-signing.md`) but not exercised.
- Revocation lists and the full document record are specified, not implemented.
- Real numbers, a real panel, a real lab: none exists.

## 9. Questions a real lab must answer

1. Which loci or markers do you use to identify cannabis varieties or clones, and is the panel published or in-house? Could its locus names and bin table be published?
2. Which instrument, dye set and size standard do you use? Do you run an allelic ladder or reference DNA in **every** run?
3. How do you decide a call: analytical threshold, homozygote rule, stutter filter, peak balance, check for dye bleed-through? What do you report when a locus is not clean?
4. Do you report bin or allele names, or raw sizes? Can you give calls as bin codes?
5. How often does a locus fail or come back wrong between two runs of the same sample, per locus? Do you have replicate data (about 20 same-plant pairs, 10 known-different pairs) you could share, anonymised?
6. Have you ever compared results with another lab? How far apart were sizes?
7. What sample material do you take (fresh leaf, dried flower, tissue culture)? Who collects it, you or the customer? How do you catch mix-ups, mixtures, and more than two peaks?
8. Would you sign a result with a key you hold? Who holds the key, how is it stored, how would you rotate it, and could you publish a list of revoked results?
9. How long do you keep raw data, and could you re-issue or re-sign a result later?
10. What would you not put your signature to? What wording does your legal side need (for example "these are the calls for the sample received")?
11. Does your accreditation scope cover this assay?
12. Would you hand the customer the calls as a file, and let them run the private step on their own computer, so you never see who they compare with?
13. How many loci can you run, would you move to SNP panels, and what do a re-run and a turnaround cost?
14. Are you willing to be on other people's lists of labs, and to be named on them?

## 10. Sources

See `docs/marker-panel-research.md`. Items not verified there are marked.
