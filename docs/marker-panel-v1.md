# marker-panel/v1: a lab-signed record of a genotype panel (DRAFT)

**Status: a research draft, 22 December 2026. Not adopted by anyone. Nothing in it is live on veilcore.org, on the test network, or anywhere else.** No laboratory signs marker records yet. The reference code in `research/marker-panel/` uses test keys that anyone can recompute, and an invented example panel.

**One sentence a grower would understand.** It lets a lab give you a signed record of a DNA fingerprint test on your plant, which anyone can check was signed by that lab, years from now, without asking VeilCore; and, once a comparing step exists, would let two people find out whether two plants look the same without showing each other their results.

**What is built and what is not.** The record, its signature, the verifier and the rule for "same" and "different" are in the reference code in this repository (research only, test keys, not on main as a product). **The step that compares two records without either side showing its results is not built here and is not on `main`.** It exists only as an unmerged research prototype on the branches `research/two-party-compare` and `research/two-party-engine` (section 4). Everything in section 4 is what that step would have to do, not something that runs.

The rule this follows (from `docs/claims-design.md` and the strategy): VeilCore never vouches for anyone. A record says *who* signed *what*; the verifier decides whether to trust that signer, from a list the verifier keeps. Records have to outlive the company and verify without VeilCore. Privacy and control are never traded for simplicity.

## 0. What is decided and what is still open

| Decided in this draft | Why |
|---|---|
| Alleles are **bin codes** from the panel's published ladder, not raw base-pair sizes. A peak that is off the ladder, missing, or more than two per locus is **absent**, never guessed. | Raw sizes drift between labs by whole bases (section 2). A bin rule turns drift into "absent" instead of a wrong call. |
| "Same" and "different" are **rules the panel's owner publishes** (at most *n* differ, at least *m* present), never numbers typed per comparison. Between the two rules the answer is neither. | One locus wrong would make an exact-equality rule fail about three true-same pairs in ten (section 2.3). |
| No slack inside the comparison in v1 (`binTolerance` is 0). The bins are the slack. | Keeps the circuit the research prototype already has. A slack rule is a new circuit and a new attack review. |
| A record is a **field set** (SPEC 4.5) in a **document record** (SPEC 11.11), following the pattern of lab results v2 (SPEC 11.12) with the differences listed in section 1.8. The statement is signed in a **DSSE envelope** with Ed25519. | Borrow, don't invent. Every piece but the panel definition and the statement already exists. |
| The **panel definition is signed** by its owner's key (a DSSE envelope of its own). The verifier still pins the panel by an out-of-band digest. | A definition with `status: adopted` and a `publisher` that anyone can type proves nothing. The signature shows who published it; the digest is what the verifier accepts. |
| Sizes are **ladder-relative** (VeilCore's own design, not copied from a kit): a peak is called against where that locus's allelic ladder ran in the same run. The ladder is **required**, and its shift from the nominal sizes is **bounded by the panel** (`maxShiftMilli`) and **stated in the signed statement** (`ladderShiftMilli`). The panel names its primers and dyes (section 1.3). | Raw sizes mean different things at two labs. An unbounded shift could put a peak in the wrong bin (a ladder mislabelled by one repeat looks like a clean shift). |
| The key's validity window follows the lab's **`issuedAt`**; the anchor decides only whether the key was compromised, and a key marked compromised **needs** an anchor from before the compromise. A compromise is a fact about the **key**, so it applies to every entry for that key (section 3.2). | SPEC 7.3 verifies against the key valid at `issuedAt`, and a stolen key can write any `issuedAt`. |
| A verifier can **tie a statement to a record**: `expectCommitment` (the commitment found on the ledger) and `expectSubject`. Without either, every `VALID` says the statement is not tied to anything (section 3.5). | A statement alone is a bearer item. |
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
| The real `maxShiftMilli` (the example says 800, invented) and the real ladder-shift figures of a lab. | A lab with ladder data (section 9, question 15) |
| Whether SPEC 11.12 counts a one-line text in UTF-16 units or in characters (this draft counts code points; **not checked against the SDK**). | SPEC review |
| The questions in section 9 for a real lab. | A lab willing to answer them |
| Whether this belongs as optional fields on SPEC 11.12 rather than as a new format (section 1.8). | SPEC review |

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
| `primerSet` | One line naming the published primer sequences the loci are amplified with. Two labs on other primers do not produce the same sizes. |
| `status` | `example`, `draft` or `adopted`. Only the owner says `adopted`. |
| `kind` | `ssr` in v1. |
| `windowMilli` | Half-width of a bin in thousandths of a base. 500 = plus or minus 0.5 base. |
| `maxShiftMilli` | The most a ladder peak may sit from its bin's nominal size, in thousandths of a base (0 to 1000). It must be under half the repeat length of every locus, so that a ladder mislabelled by one repeat is always out of bound. The example's 800 is invented. |
| `alleleBits` | 10 in v1 (allele codes 1 to 1023). |
| `calibration` | `{ kind: allelic-ladder or reference-dna, id }`: how a run is tied to the bins. |
| `loci` | 1 to 16 of `{ slot, name, dye, repeat, bins }`. `dye` is the label of the locus's primer (for example 6FAM). `bins` are the nominal sizes of the ladder's alleles, ascending, whole numbers; windows must not overlap. A panel of fewer than 16 loci leaves the other slots of the field set absent. |
| `same` | `{ maxDiffering, minPresent }`. |
| `different` | `{ minDiffering, minPresent }`. `maxDiffering` must be below `minDiffering`: between them the answer is neither. |
| `binTolerance` | 0 in v1. The field is there so a later version can add slack without changing the shape. |

The record is sealed under the **field schema derived from the panel** (`schemaOf` in the reference code): one comparable `allele-pair` slot per locus (SPEC 4.5), and `k` = `different.minDiffering`. The schema's title carries the panel digest, so the schema id commits to the whole definition, including the rules. Because `k` is inside the schema id, a "distinct" claim on the ledger cannot choose its own threshold: the panel's owner chose it.

**What the ledger claim does not enforce.** SPEC 4.5's `distinct` claim counts only the slots present in both records and has **no minimum count** of them. The panel's `different.minPresent` (14 in the example) is therefore **not** enforced by a ledger `distinct` claim: a claim at `k` = 4 would hold with only four slots present in both. Only the comparison step of section 4 applies `minPresent`. A ledger `distinct` claim on a marker-panel record shall not be shown as the panel's "different" answer. If it is shown at all, it says what SPEC 4.5 requires: "differs in at least *k* comparable values", never "distinct".

**The signed panel definition.** The definition is published as a DSSE envelope of its own: payload type `application/vnd.veilcore.marker-panel-def.v1+json`, payload the definition's canonical bytes (SPEC 4.4), signed by the **panel owner's** Ed25519 key (`signPanel` in the reference code). The payload type differs from a statement's, so a panel signature cannot be read as a statement or the other way round. The signature shows **who published** this definition and that nobody altered it. It does not make the definition one the verifier should accept: **the verifier's pin is still the digest it obtained out of band** (`expectPanel`), and, if it knows the owner's key, that key (`panelOwner`). A verifier given an unsigned definition says "panel definition not signed: its digest is the only pin". `status: adopted` is the owner's word and means nothing unless the verifier trusts the owner key.

### 1.3 Allele representation and how a lab calls

- An **allele code** is the nominal size (in bases) of the ladder bin the peak falls in. It is a whole number, 1 to 1023. A genotype at a locus is a pair `a/b`, smaller first, `a/a` for a homozygote (SPEC 4.5 `allele-pair`; anything else is refused, not tidied).
- **Binning, ladder-relative.** A measured size is in thousandths of a base (no floating point). The allelic ladder (the `calibration`) runs with the samples, and each bin is centred on **where that locus's own ladder peak for the bin ran in that run**, not on the nominal size. A peak falls in bin *b* when `ladder_b - windowMilli <= size < ladder_b + windowMilli`, with `ladder_b` the observed ladder size. The window is half-open. A run that sizes everything 0.8 base high, with a ladder that ran 0.8 base high with it, calls correctly.
  - **Where this comes from.** The cited kit (PMC8918947) uses a **fixed bin table**: the bins are the ladder's sizes **averaged over 24 ladder injections**, each with a window of plus or minus 0.5 base around that average. It does **not** centre windows on each run's own ladder. **Centring on the ladder of the same run is VeilCore's own design**, made so that run-to-run drift becomes "still the right bin" instead of "off the ladder". No lab has been asked whether it fits how they work (section 9, question 15).
  - **The ladder is required.** There is no fall-back to nominal sizes: a caller that does not give the locus's ladder gets **absent**, never a call. The ladder is **per locus** (each locus's ladder alleles are their own peaks, in their own dye): a locus whose ladder is missing, incomplete (a bin whose ladder peak was not seen, or fewer peaks than bins), has two peaks closer than two windows (the windows would overlap), or sits further than `maxShiftMilli` from the nominal sizes is **absent**. It does not make the other loci absent; a lab that sees ladder trouble at many loci should treat the run as failed (that is the lab's method, and the `qc` entries may say so). None of these cases raises an error: each is "absent".
  - **The shift is bounded and shown.** Without a bound, a ladder shifted by one repeat (2 bases for a dinucleotide) maps a peak at 233.000 into the 231 bin: a wrong call, which would show as "different" at every locus against another lab. The bound (under half a repeat) makes that case absent. The statement carries `ladderShiftMilli`: the largest distance, over the loci called in the run, between a ladder peak and its bin's nominal size. It is the lab's own measurement, so a verifier cannot recompute it, but it can see it, and a record whose number is above the panel's `maxShiftMilli` is refused (`LADDER_SHIFT`).
- **Different primers, dyes and size standards give different sizes.** The panel names the `primerSet` and each locus's `dye`. A lab on other primers, another dye set or another size standard is not on the same panel until its sizes have been tied to the same ladder.
- **Cross-lab offsets make loci absent, not wrong.** If two labs' ladders differ by one to two bases (the soybean-pathogen study found 3.2 bases on average), a lab that calls against **its own** ladder still gets the right bins. A lab that calls against another lab's nominal sizes gets peaks outside every window: those loci come out **absent**, which is safe but means no result. Absence is what to expect when ladders disagree, not an error flag.
- **A locus is absent** (the slot is left absent, SPEC 4.5) when there is no peak above the lab's threshold, when any peak is outside every window, when there are more than two peaks, or when the locus's ladder cannot be used (above). The lab never reports the nearest bin. A whole locus is dropped rather than half-called.
- The lab's own thresholds (analytical threshold, homozygote rule, stutter filter, balance, pull-up checks) are the lab's method. The statement names the method and version and may list `qc` entries (call rate, size standard, instrument, ladder run). They are the lab's word.
- `present` in the statement is how many loci were called.

Example from the vectors: peaks at 231.000 and 235.000 give `231/235`. A single peak at 232.500 gives `233/233` (the window's first size), at 233.500 gives *absent* (the window's end is not in it). A run whose peaks are one base high against a ladder that did not move puts every peak off the ladder, so every locus is absent. A ladder that ran 2 bases high, or 10, is out of bound: absent. That is the point: a badly calibrated run produces *no result*, not a wrong one.

### 1.4 The statement (`veilcore/marker-panel/v1`)

Exactly these fields, no others. Optional fields are omitted, never `null` (SPEC 4.4). Text is one line (no control or format characters, no padding, NFC), as in SPEC 11.12. **Length limits count Unicode code points**, not UTF-16 units: 200 emoji fit in a 200-character field (and a field is at most 800 bytes of UTF-8). **A statement's payload is at most 16 KiB and a panel definition's at most 32 KiB**, checked from the length of the base64 text before anything is decoded or parsed.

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
| `ladderShiftMilli` | Whole number, 0 to 100000: the largest ladder shift of the run, in thousandths of a base (section 1.3). Required. The lab's word. |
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
- **Ed25519 verification rules (pinned).** Verification is RFC 8032 section 5.1.7, with three conditions that a verifier shall check itself and not leave to its library: the signature is 64 bytes and its scalar *S* is **below the group order L** (a signature with *S* + L is refused, so a signature has one spelling); the public key is 32 bytes whose y-coordinate is **canonical** (below 2^255 - 19); and the public key is **not one of the eight points of small order** (y of 0, 1, p - 1 or either of the two order-8 values, with either sign), for which a signature that verifies for any message can be made. The reference code (`ed25519InputsAcceptable`) does these and then asks the platform's Ed25519. It does not use batch verification or the cofactored equation of ZIP 215.

### 1.6 Time, expiry, revocation, replacement

- `issuedAt` is the lab's claim. It picks which window of the lab's key applies (3.3). The holder dates the record like any record (SPEC 5); that anchor is independent evidence. It is used for the compromise check and as an upper bound on `issuedAt` (3.3), not to choose the key window.
- `validUntil` is optional. A genotype does not go out of date; a lab may still limit how long it stands behind a calibration. After `validUntil` a verifier reports EXPIRED and does not use the record for a **new** comparison. Anchored history stays history.
- **Replacement and retraction.** A statement with `replaces.reason` of `retraction` **is not a result**: the verifier reports it as `RETRACTION` (`ok` false), never `VALID`. A statement that replaces another (`re-test`, `correction`) is reported `VALID` with the replaced result named in `replaces` and the note "not checked against that record". **An older record stays `VALID` for the verifier unless the lab's `rid` list names it:** every `VALID` report carries the note "replacement not checked: a later statement from the lab may replace this one". The reference code does not follow replacement chains.
- **Revocation** has three layers, from strongest to weakest: (a) the lab publishes a later statement with `replaces` (SPEC 11.12 rules: same key, same subject, not earlier, no mutual naming; **the rules are not checked in the reference code**, see the bullet above); (b) the lab lists the record's `rid` in a revocation list the verifier's key list points to (`statusUrl`), served as a DSSE envelope signed with the same key so the list outlives its host (**specified, not in the reference code: `revoked` is an input there**; a `rid` is 32 lowercase hex characters, a list entry in upper case is read as its lower-case form, and an entry that is not a `rid` makes the list refused); (c) the verifier marks the key compromised from a date (3.2). A verifier that cannot reach the list reports "revocation not checked" and does not treat that as valid or invalid (SPEC 7.3).
- `rid` is random per record, so the list tells nobody which sample or holder, and a record is not linkable to another by its `rid`.

### 1.7 The holder's private copy and the commitment

The private copy is `{ values (one allele pair per locus of the panel, or absent), privateSalt, bindingSalt, sampleSalt }`. `privateSalt` is the SPEC 4.5 `fieldSecret`; it never appears in a statement and is not reused. The reference vectors call it `privateSalt`.

1. `fieldSetRoot` = SPEC 4.5 root of the values under the panel's schema, salted by `privateSalt`.
2. The statement names `fieldSetRoot`. (`fieldSetRoot` hides the values; the salts are 184 bits.)
3. The record is a document record whose one file entry `marker-panel.json` is the statement's SHA-256 and size. Its commitment is `H("veilcore:v1:frecord", fieldSetRoot, jsonDigest)` (SPEC 4.5). **The reference code commits a reduced JSON** (only the schema, the root and that file entry) so the binding can be tested without the whole document profile. A conforming record uses the full document record of SPEC 11.11; this is the one place the reference code is not the real thing.
4. The holder dates the record. The lab may also sign the commitment with its claims key, which `docs/lab-signing.md` derives from its attester key.
5. To show a verifier "this private copy is the signed record", the holder gives the values and `privateSalt`: the verifier recomputes `fieldSetRoot`, compares it with the signed statement, and checks `present` and the binding. No VeilCore server is involved.

### 1.8 Where this differs from SPEC 4.4, 4.5, 11.11 and 11.12, and why

Used as written: the canonical form of 4.4; the field-set construction of 4.5 (the 184-bit salts, the slot layout and the `allele-pair` format); the one-line text rules, `qc` and `replaces` of 11.12. The differences:

| Point | SPEC | This draft | Why |
|---|---|---|---|
| Sample name and accession | 11.12 `sampleId` and `accession` in plaintext in the statement | Not in the statement; `sample.commit` is a salted commitment to both | A statement is shown to people who need not learn the lab's sample numbers or the sender's names. The holder can open it to the lab. |
| Name binding | 11.12 `bindingSalt` ties the lab's registry identity to the result | None. Who the lab is comes from the verifier's key list only | The statement is verified offline with no registry. A name binding needs a registry that does not exist. |
| Fields added | 11.12 has `kind`, `result`, `received` | This has `lab`, `rid`, `issuedAt`, `validUntil`, `present`, `ladderShiftMilli`, a panel `digest`, `alleleBinding` | `issuedAt` and `validUntil` are what SPEC 7.3 verifies against; `rid` is the revocation handle; the digest pins the whole panel definition, which 11.12's `panel { id, version }` does not. |
| Fields not used | | `kind` and `result`: the result is in the field set only, and no statement carries an allele | The point of the format is that the statement shows no genotype. |
| What the lab signs | 4.5 and 11.12: the laboratory's signature is over the record commitment (Jubjub, on the ledger side) | The statement is signed with Ed25519 (DSSE). The ledger-side signature is described and **not exercised**; whether to keep two signatures is **open** | The ledger signature needs the claims contract; a plain signature verifies with SHA-256 and Ed25519 alone. |
| Panel | 11.12 `match` kind and `panel { id, version }` name a panel without defining its rules | A signed panel definition with bins, primers, dyes and the "same" and "different" rules, pinned by digest | A rule that is not inside what is signed can be changed under a record. |
| The 4.5 `distinct` claim | counts slots present in both, no minimum | `different.minPresent` is not enforced by the ledger claim (section 1.2) | Only the comparison step applies it. |
| Replacement | 11.12 rules: same key, same subject, not earlier | Form checked only | Following a chain needs the lab's later statements. |
| Compromised key | 7.3: a record with `issuedAt` before `compromisedFrom` is signed and stands | **Stricter.** For a key marked compromised, a record needs an **anchor** from before `compromisedFrom`; without one it is `SUSPECT_KEY`, however early its `issuedAt`. The compromise applies to every entry of the key (3.2) | `issuedAt` is the lab's own word, and whoever holds a stolen key can write any `issuedAt`. SPEC 7.3 as written would accept a thief's backdated record; this draft does not. **A SPEC review should decide whether 7.3 changes or this stays a verifier's choice.** |
| Key not on the verifier's list | 7.3: "signed, identity unestablished" | `UNKNOWN_KEY` (`ok` false, `signatureValid` true) | Same meaning, a code of its own so a caller cannot read it as a pass. |
| Retraction | 11.12: a `retraction` carries no `result` | A retraction here is a **full statement**: it still carries `fieldSetRoot`, `present` and the other required fields (the format has one shape), and the verifier reports it as `RETRACTION`, never `VALID` | One strict shape is easier to refuse and to check. The fields of a retraction describe nothing and should be ignored. |
| `received` | 11.12 has a `received` date | **Dropped** | No reason beyond keeping the statement small: `tested` and `issuedAt` are what the verifier uses. A lab that wants a receipt date can put it in `qc`. Open: whether to add it back. |
| `bindingSalt` | 11.12's `bindingSalt` is 32 bytes and ties the lab's registry identity to the result (row 2) | This draft's `bindingSalt` is a **different thing with the same name**: the 15-byte salt of the allele binding, kept in the holder's private copy | A reader of both texts shall not treat them as one field. A later draft should rename one. |
| `replaces.result` | 11.12: the earlier result, which a verifier can compute from that result | "A record code" (64 hex). **A verifier cannot compute it from the statement alone**; it is the lab's word and is not checked against anything | Following the chain needs the lab's other statements. Reported, never followed. |

**Why not `kind: numbers`?** 11.12's `numbers` kind carries a field set under a published form, and a marker result could be written as one: a `numbers` result with an `allele-pair` form. It would be a smaller change. The reasons this draft is a separate format: (1) `numbers` has no place for a panel digest, `present`, the allele binding the comparison step checks, `rid` or `validUntil`; (2) it keeps the sample name and accession in plaintext; (3) the panel's rules must sit inside what is signed; (4) 11.12 is signed on the ledger side and this must verify offline. **None of these is a reason it could not be proposed as optional fields on 11.12 instead.** That is open (section 0), and a SPEC review should decide it before anything here is adopted.

## 2. What "same" and "different" mean for real calls

### 2.1 What real calls look like (short; sources in `docs/marker-panel-research.md`)

- Capillary fragment sizing is reproducible within a lab to a small fraction of a base (a published cannabis STR kit reports bins at plus or minus 0.5 base and a largest standard deviation of 0.06 base over 24 ladder injections), but **instruments, dyes, size standards and software shift sizes between labs by whole bases**. A study of two labs on one set of SSRs found sizes differing by 3.2 bases on average and by 5 to 13 bases above 400 bases. That study was on a soybean pathogen, not cannabis; no cannabis cross-lab figure was found.
- Software can disagree: four fragment-analysis programmes gave different calls on the same data (a 2018 book chapter). On the two larger sets the wrong-call rate was 0% to 16.7% by programme; in one 6-sample treatment where a size-standard fragment sat on a dye pull-up peak, one programme was wrong in all six samples (100%) while the other three were wrong in none. The cause named is dye bleed-through into the size-standard channel.
- Per-locus error: the only figure used is from **a minke whale DNA register** (Haaland et al., BMC Genetics 2011; not a plant, not cannabis). It re-typed 240 samples at 10 microsatellite loci and found 1.3% of loci wrong over all labs and years (0.8% of alleles), 18 of 31 errors false sizes (the paper's size errors were read as mostly one base off; **not confirmed**), about a 17% chance of at least one error in a 10-locus profile. **By laboratory the per-locus rate was 2.4%, 0.5%, 0% and 0.26%, falling over the years**, so a modern single lab is probably well below 1.3%. Errors cluster within samples.
- No cannabis clone threshold is published. UPOV's guidance on markers in distinctness testing (UPOV/INF/18) assessed calibrated molecular distances positively for managing reference collections and records no consensus on using marker characteristics directly as distinctness characters. Animal parentage (ICAR) counts Mendelian conflicts between an animal and its parent in accept, doubtful and exclude bands, not one line; that is a different count from "loci that differ between two records", so it is only the model for having a band in the middle.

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
| Sizing error that pushes a peak outside every window (e.g. peaks one base off against a ladder that did not move; a ladder shifted past the panel's bound) | The locus is **absent**. Not different. A run that fails like this gives NO_RESULT, never a wrong answer. | The lab's binning |
| A real wrong bin (a peak called into the next bin, a false homozygote) | A **difference** at that locus. | Absorbed by `maxDiffering` |
| A locus missing on one side | Not present. Not a difference. | Absorbed by `minPresent` |

**The engine does nothing more.** It does not treat neighbouring bins as equal. v1's comparison is exact equality of allele pairs on the loci present in both, and the tolerance is the panel's two numbers. A request that carries a `binTolerance` other than 0 shall be refused.

### 2.4 Error rates, stated (and what they are worth)

These come from a model (`research/marker-panel/src/rates.ts`, checked by the tests). Inputs: 1.3% of loci miscalled per run (from the whale register above, all labs and years), calls independent, 14 loci present. **Read the table as an order of magnitude, direction unknown.** A modern single lab is probably below 1.3% per locus (the register's per-lab range was 0% to 2.4%), which would make the "not same" column too high. Errors that repeat between two runs of one sample, and errors that cluster across samples, would make it too low. The match chances are assumptions, not measurements of any panel. The unrelated figure (0.12 per locus) is derived from the combined discrimination power of a published 15-autosomal-locus cannabis STR kit, 0.999999999999988 on 85 samples, 58 of them hemp, mostly from one source per the paper's description (**not confirmed**): 1.2e-14 over 15 loci is about 0.12 per locus **if every locus were equally informative**. Cultivars are bred from shared parents, so the sibling column is the more realistic one for cultivars; its figure (0.45 per locus) is **a guess made up to show the shape**, not a measurement.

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
- **Exact equality is wrong for real calls.** At the whale-register error rate it would call about three true-same pairs in ten "not the same". At the lowest per-lab rate (0.26% per locus per run) it would still fail **about 7 pairs in 100**. The arithmetic: a locus differs between two runs of one plant with chance 1 - (1 - 0.0026)^2 = 0.00519; with 14 loci present, exact equality fails when any one differs: 1 - (1 - 0.00519)^14 = 0.0703. (An earlier version of this draft said "a few in a hundred"; that was wrong. The test `the exact-equality claim at the lowest per-lab rate` checks the figure.)
- With the example rule a genuinely same pair fails about once in 200 **at that error rate**. An unrelated pair is called "same" about **6e-10 under this model** (not "never": the model assumes equally informative loci and unrelated plants). **Full siblings are called "same" about 1 time in 465** (on the guessed 0.45), and "different" misses about 1 in 87 sibling pairs. A 16-locus panel cannot reliably separate close relatives. Say so wherever a result is shown.
- **Seed-grown plants of one named strain are not the same genotype.** This compares two *records of individual plants or clones*, not names.
- The example numbers `2, 14, 4` are provisional and invented for the vectors. Real ones need section 2.5.

### 2.5 What sets the real numbers

From one real lab: about 20 technical replicate pairs (same plant, run twice, ideally on two days and two instruments) and 10 known-different pairs on the actual panel. Count differing loci per replicate pair: that sets `maxDiffering` (cover the replicate tail with margin) and shows `minPresent`. Known-different pairs set `minDiffering`. Until then a panel is `example` or `draft`, and a receipt says "VeilCore's own provisional rule, from the panel's publisher". For two **different labs**, add a cross-lab ring: the same samples at both, as UPOV/INF/17 recommends for shared databases (section 3.3 there: duplicates and sub-samples between labs). The panel must say how labs tie to the ladder (`calibration`, `primerSet`, `dye`); two labs on different ladders cannot be compared and the engine cannot know. Expect absent loci and NO_RESULT, not wrong answers, when ladders disagree.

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

- Rotation: the lab adds a new entry with `validFrom`; the old one gets `validUntil`. A record verifies against the key valid on the day of the statement's **`issuedAt`** (SPEC 7.3), even if the holder dated it later. Windows are whole days, both ends included.
- **One key, one window at a time.** A key list in which two entries for one key cover the same day is **refused** (`MALFORMED`), not merged: otherwise the order of the list would decide whether a compromise is seen. A lookup that still meets two entries takes the most restrictive.
- Compromise: the list's owner marks an entry `compromised` from an instant. **A compromise is a fact about the key, so it applies to every entry for that key**: the earliest `compromisedFrom` of any entry of the key is used, not only the entry that covers the record's day. (A list may keep a clean entry for January to June and a later one compromised from 2 July; a thief who backdates a record into May still needs an anchor from before 2 July.) A `compromisedFrom` earlier than its own entry's `validFrom` is refused. A record anchored **before** that instant is valid with a note. A record anchored at or after it, **or not anchored at all**, is **suspect** (`SUSPECT_KEY`). A forger with a stolen key writes any `issuedAt`, so for a key marked compromised an unanchored record cannot be shown to be older. (This draft uses `SUSPECT_KEY` for the unanchored case rather than a separate code; the detail says "no anchor".) The compromise date is the list owner's claim, not a finding.
- Records outlive keys. Ed25519 and SHA-256 are not post-quantum. A scheme change is a new `scheme` value and a re-signed statement by the lab; the old anchored record stays as evidence of what existed on its date.

### 3.3 Which time

Two times, two jobs.
- **`issuedAt`** (the lab's word) chooses the key window, as SPEC 7.3 says. A holder who dates a record after the lab retired its key is not penalised: the record is checked against the key it was signed under (vector `rotated-key-late-anchor`).
- **The anchor** (the date the verifier itself checked the record was dated, SPEC 5) decides the compromise question, and bounds `issuedAt`: a statement cannot have been written after the anchor that already holds it. An anchor **earlier** than `issuedAt` is `TIME_CONFLICT` (the lab's date is wrong).
- A forger with a stolen key can write any `issuedAt`; they cannot write an earlier anchor. With no anchor the report says "not anchored: the date is the lab's own issuedAt", and a compromised key is refused (3.2).
- **An `issuedAt` after the verifier's clock is `TIME_CONFLICT`**, beyond a skew of 300 seconds (clocks differ). A statement cannot have been written in the future.
- **A late anchor on a key whose window has ended.** An anchor made long after the key's last day shows nothing about when the statement was written: a retired key that leaked, and was never marked compromised, could sign a backdated statement and have it dated late. So when the key entry has a `validUntil` and the anchor is **more than 30 days after the end of that day**, the anchor counts as no anchor: the result stays `VALID` and the report says "the date is only the lab's own issuedAt". **This was chosen over `SUSPECT_KEY` on purpose:** a late anchor is no worse than none, and an unanchored record from a retired key is `VALID` with a note too (vector `retired-key-anchor-one-second-past-the-grace`). A verifier that wants more marks the key compromised from a date, which then needs an anchor from before it.
- The verifier's own times are RFC 3339 date-times with an offset, compared as **instants**, never as text. A date alone, a missing clock or a day that does not exist (30 February) is refused (`MALFORMED`), so a sloppy input cannot switch expiry off. The statement's own instants are the stricter `YYYY-MM-DDTHH:MM:SSZ`. **The verifier's instants are stricter than RFC 3339 on purpose**, so two implementations cannot read one input two ways: `T` and `Z` upper case only (RFC 3339 allows lower case: refused here); an offset of `Z` or `+hh:mm` or `-hh:mm`, but **`-00:00`** (RFC 3339: "offset unknown") is refused; at most three fractional digits (nothing is truncated); and a **leap second (`:60`) is refused**, although RFC 3339 allows it. A clock that shows one is refused (`MALFORMED`), not rounded: the verifier fails closed.

### 3.4 What a verifier sees

A report, in this order, stopping at the first failure: your own inputs well formed; the panel definition (and its signature, when it came signed); record well formed; a signature holds; the key is on **your** list; the anchor not earlier than `issuedAt`, and `issuedAt` not after the clock (beyond the skew); the key valid on the day of `issuedAt`; the key not compromised (an anchor before the compromise, when it is); the record is on the panel **you** need (id, version, digest, recomputed from the definition you hold); `present` and the binding make sense on that panel; the ladder shift is within the panel's bound; the statement is the record the verifier named, when it named one (3.5); not expired; not revoked (or "not checked"); not a retraction; and, if shown a private copy, that it has the right shape and makes the signed root, count and binding. Result codes: `VALID`, `MALFORMED`, `BAD_SIGNATURE`, `UNKNOWN_KEY`, `KEY_NOT_VALID_AT_TIME`, `SUSPECT_KEY`, `TIME_CONFLICT`, `WRONG_PANEL`, `EXPIRED`, `REVOKED`, `RETRACTION`, `ROOT_MISMATCH`, `COUNT_MISMATCH`, `BINDING_MISMATCH`, `LADDER_SHIFT`, `RECORD_MISMATCH`. **The verifier answers with a code for every input, including hostile ones; it never throws.** Strength is reported, never enforced (SPEC 7.2): `VALID` means "this lab key on your list signed this, still stands, and the copy matches". It does not say the lab was right, the sample came from the plant named, or the panel's rule is wise. **When the panel's `status` is `example` or `draft`, every `VALID` carries the note** that the panel is not adopted and its numbers are provisional.

### 3.5 Tying a statement to the record

A signed statement says what a lab signed; it does not say which on-chain record it belongs to. Anyone holding the file can present it. A verifier ties it to a record in two ways, both optional inputs:

- **`expectCommitment`**: the record commitment (SPEC 4.5) the verifier found on the ledger. The verifier computes the commitment from the statement and the panel alone (`commitmentFromStatement`: the commitment is `H("veilcore:v1:frecord", fieldSetRoot, jsonDigest)`, the root is in the statement, and `jsonDigest` is the digest of the committed JSON built from the schema id, that root and the statement's own SHA-256). No private copy is needed. A different commitment is `RECORD_MISMATCH`. **In the reference code the committed JSON is the reduced one (section 1.7); with the full document record of SPEC 11.11 the verifier needs that record's JSON too.**
- **`expectSubject`**: the proof code of the record the verifier is looking at. The statement's `subject` must equal it. That `subject` is the sender's word (SPEC 11.12), so this checks that the statement names this record, not that the sample came from it.

Neither input is required. **A `VALID` with neither carries the note "statement not tied to a record"**: it means a listed lab signed this statement, nothing more. A court or a buyer shall be given the commitment check.

**Without VeilCore:** everything above needs only SHA-256, Ed25519, base64 and the canonical JSON of SPEC 4.4, the envelope, the panel definition and the verifier's own list. If veilcore.org is gone, a record still verifies. Revocation is the one optional look-up, and it is the lab's, not VeilCore's.

## 4. What the comparison engine receives, and what a receipt says

**Status of this section: research only, and not on `main`.** The comparing step is a prototype that lives only on the unmerged branches `research/two-party-compare` (the construction cross-checked below, commit b3846604, with a `GAPS.md` listing what it lacks) and `research/two-party-engine`. It is not audited, not part of the site, and nothing in this section runs from this pull request. What follows is what such a step would have to do to use a marker-panel record, so the format can be reviewed first.

**Each side receives (public, exchanged):** the other's envelope; the panel definition; nothing else.

**Each side keeps (private, enters the joint computation only):** its allele pairs packed 10 bits each, one pair per **locus of the panel** (the panel's *L* loci take ceil(*L* × 20 / 8) bytes: 40 bytes for a 16-locus panel, 30 for a 12-locus one), and its 15-byte `bindingSalt`. The binding covers the panel's loci only, and `alleleBinding.loci` says how many. The computation checks `SHA-256(packed || bindingSalt)` against the `alleleBinding.binding` in that side's **signed** statement, so a side cannot feed the engine alleles the lab did not sign.

> The prototype (on `research/two-party-compare`) reads the binding from a second signed record. In v1 it is a field in the statement, so there is one signature, not two. That change to the prototype is small but **not made or tested here**.

**Before computing, each side shall** verify the other's envelope with section 3 against *its own* key list and the *agreed* panel (revocation fetched at run time where possible), and refuse unless `VALID`. It shall refuse when the two statements name different panel id, version or digest, when either lacks `alleleBinding`, or when the request carries any `binTolerance` other than 0. Both numbers in the question come from the panel (`requestFor` in the reference code), never from the request. The **`minPresent` is applied by this step**, not by the ledger: SPEC 4.5's `distinct` claim counts slots present in both and has no minimum (section 1.2).

**The request** (identical on both sides): panel `{id, version, digest}`; `question` (`same` or `different`); the numbers copied from the panel; both statement digests; both bindings; both sides' one-request public keys; a nonce; the requester's text.

**The receipt shall say** (and both sides get the same hash): the panel and its digest; the question and the panel's numbers; the answer `YES`, `NO` or `NO_RESULT`; both statement digests. Not the alleles, salts, binding salts, or either side's local checks (those differ by side and stay in a local log). Wording:

- YES (same): "Both records are on panel *P*. At most *n* of the at least *m* loci present in both records differ. Neither side showed the other its results. Both holders signed this answer. VeilCore did not run or check the comparison."
- YES (different): "Both records are on panel *P*. At least *m* loci were present in both records, and the two records **differ in at least *k* comparable values**. Neither side showed the other its results. Both holders signed this answer. VeilCore did not run or check the comparison." The word "distinct" is never used for this answer: whether two plants are distinct is the examining body's decision (SPEC 4.5).
- NO: "The two records were not shown to meet the rule. This does not mean they are different (or the same)."
- NO_RESULT: "Too few loci were present in both records to answer."
- Never: "match confirmed", "proves", "my plant differs from yours", "ownership". Say "these two records", not "these two plants". A seller can offer a different plant than the one sold.

**The honest limit, in the receipt:** a third person cannot check the answer. Both holders sign it. It shows agreement, not truth.

## 5. Threat model and honest limits

| Threat | What happens | What this draft does | What stays true |
|---|---|---|---|
| **A dishonest lab** (signs calls it did not make, or for a sample it never ran, or sells signatures) | Everything it signs verifies. | Nothing in the format can stop it. The verifier's key list is the defence: do not list a lab you do not trust; require two independent labs for anything that matters. | The format shows only what a lab *said*. |
| **A stolen lab key** | A forger signs anything, with any `issuedAt`. | A key marked compromised needs an anchor from before the compromise; rotation; the key window follows `issuedAt`. | Records signed in the gap before anyone notices stay valid. A key never marked compromised is trusted as before. |
| **An honest lab's error** (1.3% of loci per run in one whale register; 0% to 2.4% by lab) | A true pair looks different. | The panel's `maxDiffering`; replacement and retraction. | Errors cluster; the table is an order of magnitude, direction unknown. |
| **A forged or swapped panel definition** | An owner name and `status: adopted` are text anyone can type. | The definition is a signed DSSE envelope; the verifier pins the digest out of band and, if it knows it, the owner key. | A signature shows who published a definition, not that it is a good one. |
| **A holder who lies about which record** | The lab signs "the sender named record S". The sender can name any record, or send another plant's tissue. | `subject` is labelled the sender's word; the page says "these two records". | Custody records and a lab that collects the sample itself are the only fix, and are outside this format. |
| **A statement shown on its own** | A signed statement is a bearer item: anyone holding the file can present it as theirs. | `expectCommitment` and `expectSubject` tie it to the record being looked at; a `VALID` without either says it is not tied (3.5). | The check needs the ledger record's commitment from the verifier; the statement cannot supply it. |
| **A copied private copy** | Anyone holding the values and salts can run a comparison as the holder; the statement names no holder. | Prior-possession dating of the record helps show who had it first, not who holds it now. | The private copy is a bearer secret. Treat it like a key. |
| **Probing by repeated questions** | Each answer is one bit about the other side. The research notes say about 80 to 560 answers recover a 16-marker file, and a person who makes up a record needs no prior knowledge. | With a real lab key on your list a probe costs a signed record per guess (the lab's fee). The panel form asks "at most *n* / at least *k*", which gives less than an exact distance. The prototype's per-record counters help and are a plain file that resets. | **Do not run a comparison with anyone you would not trust with the answers to many yes/no questions.** A lab that signs for anyone makes probing free. |
| **Walking away after the answer** | The side that gets the answer first can leave the other with none. | Say it. | No two-party protocol prevents it. |
| **A lax panel owner** | An owner picks `maxDiffering` high enough that everything is "same". | The verifier names the panel digests it accepts (`expectPanel`); the rule is inside the digest. | Choosing whom to believe is the verifier's job. |
| **Ladders that disagree** | Two labs' bins do not line up. | `calibration` in the panel; a ring test before adoption; a ladder shifted past `maxShiftMilli`, missing or incomplete gives absent loci, then NO_RESULT; the measured shift is in the signed statement. | A bin that lines up wrongly (a real shift of exactly one bin) is a difference, not an error flag. |
| **Close relatives, seed lines, mixtures, polyploid or paralogous loci, somatic variation** | 16 loci cannot separate siblings; a mixture or three peaks drops the locus. | The tables say so; more than two peaks is absent. | This is a pre-check and a record, not distinctness evidence. |
| **Leaks in the statement** | `present`, `qc`, the lab, the dates and the `subject` are visible to anyone shown it. | No allele, sample name or accession number; salted commitments (120 to 256 bits of salt); random `rid`. | A holder shows the statement only to someone who needs it. The **lab itself** sees every genotype. |
| **Revocation lookups** | The lab sees who checks which list. | Cache lists; fetch through a proxy (the Bitstring Status List work gives the same advice). | Lists are small enough here that a holder-supplied copy works offline. |

## 6. Test vectors

`research/marker-panel/vectors/marker-panel-v1.json` (generated by `npm run vectors`, checked byte for byte by the tests). **Test keys only: every seed is the SHA-256 of a public label, and the labs and panel are invented.** It holds:

- **79 verification cases**, among them (the second review added: a key with a clean and a compromised entry, anchored before, at and after the compromise and unanchored; an `issuedAt` in the future and at the edge of the skew; a retired key's anchor at the grace limit and one second past it; a pinned digest, id that differ; the ladder shift at and one over the bound; a record commitment that matches and one that differs; a subject that differs): valid with a private copy; valid without a revocation check; tampered statement and signature; wrong payload type; a non-canonical payload that is correctly signed; an unknown field (an allele smuggled in); 1, 4 and 5 signatures; a key on no list; key windows at the exact day, with a late anchor on a rotated key, and an anchor earlier than `issuedAt`; a compromised key (anchored one second before the instant, at the instant, with an offset, with a date-only anchor, unanchored, issued after, and with a second good key); another panel version required; a panel definition changed under the same version and a pinned digest whose definition is another; a signed panel definition (owner pinned, another owner pinned, altered, wrong payload type); expiry at the exact instant, one second after, half a second after and with an offset; clocks that are a date only or not a real day; a retraction and a correction; revoked, revoked with an upper-case list, a list entry that is not a `rid`; `present` above the panel's loci and a binding over the wrong number of loci with no copy shown; base64 without padding and with non-zero trailing bits; an escaped lone surrogate; a private copy with a bad salt, a null salt, a null copy, values that are not a list, one allele changed, a wrong binding salt, a wrong signed count, and a binding not of its own alleles.
- **6 key-list cases** (5 refused: four for overlapping windows and one for a compromise dated before the entry begins; 1 accepted rotation).
- **Derived values** for three records (packed alleles, binding, sample commitment, schema id, field-set root, statement digest, commitment) so another implementation can check each step.
- **22 binning cases**, every one with its ladder given (window edges, two peaks in one bin, one peak off the ladder, peaks one base off against a ladder at nominal, no peak, three peaks, beyond the ladder; a run sized 0.8 base high with its ladder, the same peak against a nominal ladder, both window edges with the shifted ladder; and the ladders that give no call: too close together, **missing**, one peak not seen, one peak short, shifted 0.801 base, 2 bases and 10 bases).
- **14 comparison cases**, including exactly *n* differing and *n + 1*, the same three differing loci asked both ways (NO and NO), absent loci on each side, three absent loci (NO_RESULT), one bin off, and a heterozygote against a homozygote.
- **8 refused values** (not smaller first, off the ladder, zero, too big, leading zero, padding, no slash, text) and **4 refused comparisons** (different panel version or digest, no binding).
- **The error-model table** of section 2.4.

## 7. Reference implementation

`research/marker-panel/` (TypeScript, runs on Node 22.18 or later with no install, imports the repository's `contract/src/field-schema.ts` for the SPEC 4.4 canonical form and SPEC 4.5 field sets). `npm test` there: 171 tests (the vectors through the public functions, refused forms of every document, hostile inputs, and a hand mutation run on the boundary checks, in its README). `npm run typecheck` there runs `tsc --strict` from the repository's own `tsconfig.json`. **The tests do not run in CI**: no workflow runs them (adding one is a CI change and is not part of this draft). Not audited. See its README for what is and is not covered.

## 8. What this draft does not do

- No lab flow, no screen, no site change, no contract change, no change to `veilcore-sdk`. This text belongs in the SDK's SPEC (as a section next to 11.12) if and when it is adopted; it sits here as a docs file so it can be reviewed first.
- No SNP panel, no more than 16 loci, no slack inside the comparison.
- The Ed25519 statement signature is not the ledger's Jubjub signature; how the two relate for one lab is stated (same identity, SPEC 7 and `docs/lab-signing.md`) but not exercised.
- Revocation lists and the full document record are specified, not implemented. Replacement chains are not followed.
- The comparison step is not built or on `main` (section 4).
- No tests run in CI.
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
15. Is your allelic ladder run with every plate or injection, and how far does a ladder peak sit from its nominal size from run to run (the largest shift you see)? Would you accept a published limit on it, and would you sign a statement that carries the largest shift of the run? Do you size against each run's own ladder or against a fixed bin table?

## 10. Sources

See `docs/marker-panel-research.md`. Items not verified there are marked.
