# Numbers a laboratory signs

Status: built, and switched on in the site's code for veilcore.org as well as the test network
(`LAB_SIGNING_ENABLED` in `bboard-ui/src/config/network.ts`; to turn it off on a network, list the
network in `LAB_SIGNING_OFF`). It is on veilcore.org from the first site deploy that carries the
switch. A viability result (below) is the exception: test network only
(`VIABILITY_RESULTS_ENABLED`). It ships after lab signatures went private (registry
`private-lab-signatures-v1`, which every site deploy requires). Live on veilcore.org since
18 November 2026: a lab key was made there, one result signed and checked, its signature
confirmed hidden until the holder shared it, a number proved from it, and the result withdrawn
(`LAB_SIGNING_RUN_ON_MAINNET` in `bboard-ui/src/config/copy.ts`; the steps:
[lab-mainnet-test.md](lab-mainnet-test.md)). In that run the lab and the holder were the same
window, so adding a lab's result file to another breeder's records ("Add it as a record you hold"
on `/check-lab-result`) was not covered; the third run covers it.
Spreadsheet signing (CSV) live on veilcore.org since 21 Nov 2026. A second breeder adding a lab's
result file, proving a number on it and reloading: live since 21 Nov 2026. Both ran with a DEMO
lab key and invented data.

## What it is for

A breeder wants to show a fact about a lab result, like "this variety is at most 95 % similar to
variety X" or "this calf's sire has 0 conflicts", without handing over the genotype or the other
numbers, and with the lab's name behind the number rather than the breeder's typing.

The problem is documented: the US seed trade (ASTA) says genetic data can reveal confidential
business information and proposes stating whether a threshold is met instead; UPOV's seed industry
paper (BMT/20/5) says breeders fear molecular data leaking; offices still need a trusted party to
vouch for the statement. What makes a lab's signature count in the end is a body saying which lab
keys are real (as ISTA does for seed certificates and ICAR for parentage labs). Until one does,
VeilCore says exactly what it can check and nothing more.

## How it works

1. **One lab identity.** A lab already has an attester key on VeilCore (`attester-keys.ts`),
   registered with its name and its own accreditation claim, and, when VeilCore's operator has done
   one, a dated name check against a public licence or accreditation listing
   (`docs/lab-name-checks.md`). The key the claims contract checks (Jubjub, `proveAttested`) is
   derived from it (`claims-key.ts`), so there is no second key or backup.
2. **The lab writes the record.** When it sends a report back through the lab results flow, the lab
   can add numbers from it under a published form. Its browser builds a document record whose every
   sealed field it wrote: its name for the result, its registered name, the date tested, the sample
   ID and accession number, the report file's name and SHA-256, the signed statement (version 2,
   below) and the numbers with a fresh field secret. It carries neither the breeder's name nor the
   plant's unless the lab types one: the record tested is named by its proof code only. The sample
   ID starts as what the lab wrote on arrival, or the label the breeder typed; a number VeilCore
   made for the send is never filled in, so the lab types it from the tube. (Version 1 did carry the breeder's name
   and the plant's, as the lab had them; those results still check as before.) It signs the record's
   commitment with its claims key.
3. **It binds the key, per record, to its report.** It signs the report as always, then publishes an
   ordinary attestation from its attester key (type `other`, id ending `_ck1_` + an owner proof):
   about the numbers record, naming the claims key, the plant's proof code and that report
   signature's id. The owner proof is the claims key's own signature naming the attester, so no
   other registered lab can post a binding to a key it doesn't hold. A checker names the lab only
   while that report signature stands: withdrawing the report, from any device, withdraws the name.
   Only fields the commitment covers ever reach the breeder's record.
4. **Locked into the report.** The record and signature travel inside the report, locked to the
   breeder (a third padding trailer, `lab-results.ts`); the report's bytes and its own signature
   are unchanged. Withdrawing or correcting the report withdraws the binding too.
5. **The breeder adds it.** Opening the report shows the numbers, checked (form, plain numbers,
   root, signature, this plant, this report file), and one press adds them as a record. Its page
   names the lab through the binding and publishes the signature on Midnight.
6. **Claims.** "Prove a fact" works as on any document. Each claim link also names the
   `proveAttested` transaction, the key and the plant's proof code. The check page reads both
   calls on Midnight, finds the binding, checks it in the browser, and prints the lab with the
   same wording every page uses for signers ("a key calling itself … (not verified)", with its level in words, or the operator's
   dated match). A withdrawn binding, two labs claiming one key, or none: the numbers read as the
   holder's own. Since 8 Nov 2026 the registry keeps a lab's report signature private (shown only
   to the holder, the delivery's sender and the lab). A version 1 binding names that signature, so
   the holder's own page still finds it (it asks with the holder key). The public claim check
   page finds it only when the holder shows that report (Show someone, "Lab signatures"): since
   12 Nov 2026 the registry lists a shown signature by the plant's proof code too, which is how
   a claim link names the plant (registry feature `shared-by-proof-code-v1`). Not shown, the page
   finds no report and reads the numbers as the holder's own. A version 2 binding (below) stands
   on its own and still names the lab to whoever has the salt.

## Version 2: a result bound to its sample (7 November 2026)

Status: built, behind the same `LAB_SIGNING_ENABLED` switch (on for veilcore.org too). Specified in the
SDK's SPEC 11.12 (draft), with vectors computed there from the text alone. This app checks its
own copy of them (`bboard-ui/src/veilcore/fixtures/lab-result-v2.json`, in `lab-result.test.ts`
and `lab-viability.test.ts`): 158 vectors (20 statements, 70 statements to refuse, 33 bindings,
8 mark seals and refusals, 7 name bindings and refusals, 20 viability pairs) and the 7 schemas.
That copy is older than the SDK's own file, which on 24 November 2026 (`97b8333`) had 184
(28 statements, 82 to refuse and 39 bindings; the rest the same).

Version 1 names the plant only by a name the lab typed; the link to the record lived in the
registry binding, outside what the lab signed. Version 2 keeps the same record, signature and
claims contract, and adds a **result statement** inside what is signed: the tested record's
proof code, the sample ID, the lab's accession number, the method and its version, the panel and
its version, QC figures, the dates tested and received, the call, and optionally an earlier result
of the lab's it replaces (re-test, correction or retraction). The statement's canonical bytes are
a `lab-result.json` entry in the record's `files`, so the signature covers it; its call is in the
field set too (`/schemas/pathogen-v1.json`, `genetic-match`, `lineage-check`, `dna-mark`,
`lab-retraction`), so a holder can prove "not detected" or "consistent" on Midnight without
showing the rest. Code: `veilcore/lab-result.ts`.

- **Kinds:** numbers under a form; a pathogen or viroid test (HLVd first: target, method, detected
  or not, optional target Ct, sample type, run and QC details such as the Ct cut-off, limit of
  detection, controls and run ID); a genotype comparison "a sample sent under record A gave the same
  calls as a sample sent under record B, at the markers compared, by method M"; a parentage check
  "the sample is consistent with the parents named"; a DNA mark; a withdrawal. Records are named by
  proof code only: no genotype is in the result or anywhere else. The record named is the one the
  sender gave for the sample: the lab didn't see where the sample was taken.
  A pooled sample (several plantlets in one test, routine for TC labs) names the one record the
  sender gave for the pool.
- **What a claim on Midnight shows:** only the call and counts ("not detected", "same genotype").
  What was tested for, or compared, is in the result file. The claim check (`/check-claim`) says so
  for these forms and lets the checker choose the result file, which is checked against the claim's
  record and not sent. Putting the target and the compared records into the field set was weighed
  and not done: each would need its own claim on Midnight (one more transaction per identifier,
  against the 30 a day one internet connection may make on veilcore.org) and text slots the claims path doesn't take.
- **DNA marks:** the sequence is sealed as SHA-256 of a tag, a 32-byte salt and the sequence. The
  lab downloads a sequence file (sequence and salt) and keeps it; VeilCore never has it. Nothing
  else can be signed, and leaving the page asks first, until it is saved. The check page shows the
  seal, and in a dispute checks the sequence file against it. A match shows the lab sealed that
  sequence by the result's date, not that a disputed plant carries it. VeilCore doesn't mark, test
  or watch for DNA.
- **Where a lab signs:** with a report on a delivery (`LabResults.tsx`, which now makes version 2;
  a corrected report's result names the result it corrects), or on `/lab/results`: one result, or a
  CSV of up to 100 rows (pathogen, comparison or parentage), each row its own signed result. A file
  with more rows is refused whole, never cut short. The CSV takes qPCR exports as they come
  ("Undetermined" or "N/A" for no Ct, QuantStudio and CFX column names, a panel of targets per
  sample); a Ct with more than two decimals, an inconclusive result or an ambiguous date is refused,
  not rounded or guessed. The help on the page lists every column a row needs for the kind chosen
  (subject, sample id, accession, method, method version, result, and target and sample type, the
  other record, or a parent), and the template has all of them with one example row. A file missing
  a column no row can do without is refused whole, every missing column named; otherwise every
  problem in every row is listed at once, by its spreadsheet row number and column. A row this
  browser already signed (`alreadySigned`: the same record, sample ID, accession and call, on the
  same target, other record or parents; a row naming a result it replaces is never counted) is
  flagged before signing and skipped unless the lab chooses to sign it again; the summary lists a
  skipped row with the code it was signed under. Each result is kept as a record the lab holds, so it is dated in the next
  hourly batch, and the lab posts a binding naming its key on it (`claims-key.ts resultBindingHash`;
  it stands on its own, without a report signature). The binding is salted with the statement's
  `bindingSalt`, 32 random bytes per result (SPEC 11.12): the key is in every result file and the
  result's code is the binding's subject, so an unsalted binding let anyone with a list of proof
  codes see which records a lab tested. A checker gets the salt in the result file (or on a claim
  link), so it can confirm the name; nobody else can. Results signed before the salt still check,
  without the lab's name, and the old unsalted bindings are not read. After the registry refuses twice for its write
  limit the run stops posting names; "Add your lab's name" posts them later. A result that replaces
  one of the lab's own withdraws that one's binding, whether or not its own name posted, and a
  withdrawal that fails is shown. The lab gets one file per result (per row, or a zip of separate
  files: no file holds two clients' results), an archive for its own records, and a summary CSV for
  its LIMS that also lists the rows not signed.
- **Checking:** `/check-lab-result` (behind the same switch as signing) checks a result file in the
  browser (form, binding, call, signature). It looks up the lab's name only when asked, since that
  sends the result's code to the registry, and shows "replaced by" only for a later result signed by
  the same key, about the same record, not tested earlier. A replaced result reads as replaced, not
  as unsigned. The page reads the holder's own records only when asked (that sends the holder key),
  and then offers to add the result to the record it was sent under.
- **The breeder's copy** (18 November 2026): the lab keeps every result it signs as a record it
  holds, so the result's proof code is the lab's on VeilCore, and VeilCore gives a proof code to
  one holder only (the first to store it). A result added from its file is kept as a copy
  (`StrainRecord.copy`): its proof code goes inside the locked copy, kept out of the clear and away
  from dating, so the first-holder rule is untouched and VeilCore keeps the copy, with any claim
  made on it. The breeder's browser still looks up the lab's proof code (its date, the lab's
  signatures on it) with the breeder's own requests. The copy's page says it is a copy and that
  the date is the lab's, not the breeder's; it offers no check link, evidence bundle or record
  export, which would present it as dated by the breeder. A correction of a copy is the
  breeder's own record and is dated as theirs. Before this, the copy was refused at every save
  and stayed in the breeder's browser only, and a claim made on it was put back at the next read;
  a copy added then is made a copy when the registry refuses it for that reason (never one signed
  by this browser's own lab key), and the app says so once.
- Version 1 results keep checking exactly as before.

### A viability result: a sample before or after a kill step (12 November 2026)

Status: built, on the test network only. It has its own switch, `VIABILITY_RESULTS_ENABLED` in
`bboard-ui/src/config/network.ts`, off on mainnet: it was built after lab signing's mainnet switch
and has not been reviewed for the main network. On veilcore.org the lab's forms don't offer it, a
draft of one is refused, and no page reads one (`viabilityNotRead` in the same file). One signed on
the test site can still arrive on veilcore.org, in a restored backup, with a report or behind a
claim link: `/check-lab-result`, the record's page, the report and `/check-claim` each say they
don't read it, and there is nothing to publish or prove from it there. The record and its result
file are kept as they are and can still be downloaded. SPEC 11.12, "Viability" (draft).

Use case: a producer that grows a production fungus and sells the dried meal heat-treats it (a
kill step) so no live culture leaves its site, and has a lab test samples before and after it.
The same shape fits inactivated vaccines and cell lines, heat-treated seed and sterilised substrate.

- **What the lab signs** is what a microbiology report holds (before the kill step, a plate or
  bioburden count as in ISO 11737-1; after it, a sterility test as in USP <71> and ISO 11737-2, or
  an enrichment culture; PDA plating for fungi): the batch or lot; whether the sample was taken
  before or after the kill step; for an after-sample, the kill step's method and parameters as the
  sender states them; what the test recovers; the portion tested; each medium with its incubation
  time and temperature (up to four: a USP <71> sterility test uses two); the limit of detection;
  whether viable organisms were recovered and, when they were, the count with its unit if the
  method gives one (optional: an enrichment or presence/absence test gives none, and the pages
  then say "no count reported"; above 0 when given); the positive control (what it
  was, and that it grew) and, if run, the negative control (no growth); the date sampled. The
  method and version, sample ID, accession number, the dates received and read, and other run
  details (`qc`) are the statement's own fields.
- **None recovered has no count.** A report gives it as below the limit of detection ("< 1 CFU per
  25 g", "not detected in 25 g"), never as 0, and so does the result: the count is left out and the
  pages show "< {limit}: none recovered above the limit of detection".
- **Numbers are typed plain.** The limit and the count take digits and a point before decimals
  only. "1,000", "1.000", "1 000", "0,5" and the like are refused with a message saying how to type
  them, because they mean different numbers in different countries; nothing is tidied or guessed. A
  whole number other than 0 with exactly three decimals ("4.300", "1234.567", "1000.000") reads
  like a thousands point and is refused too, and a signed result carrying one is refused by its own
  check, here and in the SDK. "1.5", "1000" and "0.125" stand: a thousands group never starts with
  0, and a misreading could only make "0.125" look bigger. A unit typed with no count is refused too, not dropped: the lab may have
  meant to give a count.
- **An invalid run isn't signed.** A positive control that didn't grow, or a negative control that
  did, is refused on the form and by the statement's own check: "none recovered" on a test that
  couldn't recover anything would be worse than no result. (Under USP <71>, growth in the negative
  control makes the test invalid; a positive control that doesn't grow is a separate failure, of
  growth promotion or method suitability, after which the medium or method can't be used. Either
  way there is nothing to sign.)
- **The strain, without showing it.** `strain` is the proof code of the strain record the batch
  was made from (it can be the record the sample was sent under). Only the code is in the result:
  nothing in the strain record. A claim on Midnight shows neither.
- **What several result files show together.** Each result names the same strain record by the
  same code, so anyone given two or more files can tie those batches to one strain record, and date
  them. The batch IDs and the lab's accession numbers, read in order with their dates, show how
  often the holder produces and roughly how much. And every claim made on Midnight on a lab's
  result shows that lab's key and the claim's date, so the number and timing of claims on one lab's
  results are public. A holder who doesn't want that shows a buyer the claim, not the file, or
  hands out one file at a time.
- **The pair.** An after-sample can name its before-sample's result (`before`). The check page
  takes several files at once, and shows the two as a pair only when the same key signed both, the
  named one is a before-sample, the batch, the strain record and what the test recovers (`target`)
  are the same, it wasn't sampled later, and neither result has been withdrawn or replaced by
  another file chosen, the two themselves included (an after-sample that replaces its own
  before-sample breaks the pair). If one was, it says which, and doesn't call them a pair. If the methods
  differ it says so: the before-sample then shows only that the batch carried something the lab
  recovered before the kill step, not that the after-sample's method recovers it from this
  material. (What shows the after-sample's run could recover it is that run's own positive control,
  ideally the strain added to killed product.) If the before-sample had none recovered, it
  says the pair doesn't show the kill step changed anything.
- **The words.** Every page says the lab reported no viable organisms recovered from the portion,
  under the method and with the limit of detection stated, and that a test recovers only what grows
  under its conditions. No page calls a batch dead or sterile, or says a result proves it; the unit
  tests check that in all five languages (in Japanese, a bare 証明, "proof", is caught too). The
  claim check adds that a claim on the call doesn't show the method, the media, the portion or the
  limit, or whether the sample was taken before or after the kill step.
- **On Midnight:** the call and the stage are the field set, under `/schemas/viability-v1.json`
  (slot 0: 1 recovered, 0 none; slot 1: 0 before, 1 after), so a holder can prove "none recovered"
  with the lab's signature. The claims contract is unchanged.
- **Where:** `/lab/results` (one result; not in the CSV) and the delivery flow's result form.

## Two records a lab signed (16 December 2026)

Status: built, not yet run on Midnight's main network. Nothing new is sent to Midnight: it uses
calls that have each run there (`proveAttested` on 18 Nov, `proveDistinct` on 1 Dec,
`proveUnchanged` on 16 Dec), but never together in one link. It is called live only once a link
naming both signatures has been made and checked on veilcore.org.

**What it does.** When a lab signed both records in "Compare two of your records" and the holder
has already published each signature on Midnight (`proveAttested`, done when the result was added),
the two-record link also names both signature calls (`attestedFirst`, `attestedSecond`, the same
shape as a one-number claim's `attested`). The check page reads them on Midnight and says, for
example, "Both records' numbers were signed by {the lab, as its binding names it, or the key}. The
signatures were published on Midnight in block … and block …". The lab does nothing more.
A lab re-test that replaces an earlier result the holder also holds (SPEC 11.12 "Replacing": same
key, same record tested, not tested earlier, a re-test or correction) is offered as "Show only what
the lab changed in its re-test", with the earlier result and the changed numbers filled in
(`reissueOf`). On the lab's own result forms (pathogen, comparison, parentage check, variety
similarity and identity, animal parentage) "only these changed" is offered for that re-test only,
and a check link on those forms is read only when one key signed both. The reason: the circuit
compares the 16 numbers, while what was tested (sample, plant, target, method) is in each
result's signed statement, which it doesn't compare, so two unrelated "not detected" results would
otherwise pass as "unchanged". The page also says so on those forms ("It doesn't show that both
results are about the same sample, plant, target or method"), since a checker can't see the
statement. "These two are different" stays on the holder-typed forms only (marker-claims.ts rule 4).
Until a link naming both signatures has run on veilcore.org (`TWO_RECORD_LAB_RUN_ON_MAINNET` in
`config/copy.ts`), the panel for a lab-signed pair and the check page's lab part say "Built, not
yet run on Midnight's main network". A lab's copy
(`StrainRecord.copy`) can be used only in a pair a lab signed both of. Code:
`two-record-claims.ts`, `two-record-lab.ts`, `chain/claim-check.ts checkTwoClaim`,
`components/document/TwoLabSigned.tsx`.

**How the binding works, from the circuits (`contract/src/veilcore-claims.compact`, v1, unchanged).**

1. `proveAttested(r)` verifies a Schnorr signature over `attestationMessage(r)`: the tag
   `fattest`, `r` as a field element, and `H("fattest2", r)`, which covers the byte the field drops.
   It publishes `r` (all 32 bytes, `lastClaimRecord`) and the key.
2. `proveDistinct(a, b)` and `proveUnchanged(a, b, s, mask)` take both field sets as private input,
   assert `recordOf(s, fa) == a` and `recordOf(s, fb) == b`, count or compare `fa.values` and
   `fb.values`, and publish `a`, `b`, `s` (and the mask).
3. `recordOf(s, fs) = H(frecord, H(fset, s, leaf_0 … leaf_15), jsonDigest)`, with
   `leaf_i = H(value_i, salt_i)`. So `a` binds the schema id, all 16 values and the committed JSON
   (which, for a v2 result, holds the signed statement).
4. So when the signed `r` equals the `a` (or `b`) the two-record call published, the values the
   circuit counted are the values in the record the key signed, under SHA-256 collision resistance.
   The check page makes exactly that comparison, in the viewer's browser: each signature call must
   be an attested claim, on the record commitment in its own place (first on `a`, second on `b`),
   by the key the link names (`compareTwoLab`). A signature on the pair's other record, on a third
   record, by another key, or a call that isn't a signature is refused, and a link naming one
   signature only can't be read. The two-record claim is compared first, so a signature can't
   rescue a wrong claim.
5. The calls are separate transactions. The indexer is read per call (`singleCallState`); equality
   of commitments is what joins them, which is what `claims-design.md` already specifies for a
   distinct claim over two signed records.

The unit tests run all of it through the compiled circuits (`two-record-lab.test.ts`): two results
signed by a test key, `proveAttested` on each, `proveUnchanged` and `proveDistinct` on the pair,
and the page's check against what they recorded, including each refusal.

**What it still doesn't show (said on the page).**
- *Whose key.* The page names the lab only through the lab's own binding, with its level, as the
  one-number check page does. A holder can make a key and sign their own records; until a published
  list of lab keys exists, whose key it is rests on what the key says, plus any website or name check
  shown with it.
- *That the sample came from the record.* SPEC 11.12: the sender's word unless a custody record shows more.
- *Which is the re-test.* The `replaces` link is inside the private result file, so the check page
  doesn't see it. It shows both signatures and their blocks, and the limit "it doesn't show which
  record is the correction" stays. When the lab replaced the earlier result, the earlier record's
  binding reads as replaced ("The lab replaced this result with a later one…").
- *The lab knows the numbers and field secret* and could prove things about them itself.
- The v1 Schnorr check has no response range check (fixed in v2, `contract-v2.md` 1.3). That lets
  a signature be re-encoded, not forged, and no circuit publishes the signature, so it changes
  nothing here.

## The forms (public, at `/schemas/`)

- `variety-similarity/v1`: similarity to ONE named variety (% × 100), markers compared, markers
  differing, missing calls, the compared variety's registration number, the marker panel code.
- `variety-identity/v1`: match to the variety's reference profile (% × 100), units tested,
  off-types, the variety's registration number, the panel code (INASE's 56-SNP soybean set is one).
- `animal-parentage/v1`: ICAR's 2023 SNP parentage terms: species, panel size, SNPs compared and
  conflicts and outcome for sire, dam and trio. A holder proves ICAR's acceptance bounds from it,
  fixed, never rounded: `docs/parentage.md`.

Only a lab is offered these; a holder typing them would prove nothing. Identifiers are numbers so
a claim can disclose which variety was compared (`proveValue`).

## What it does not show

- Whose key it is beyond what the lab's registered key, the operator's name check and the lab's
  own website say. A lab can now list its keys on its own website (`/.well-known/veilcore-lab.json`,
  a did:web `did.json`, or a DNS record, `docs/lab-domain-keys.md`); a body publishing which lab keys count is the next
  step and needs no contract change.
- That the method was sound or the certificate genuine.
- The lab knows the numbers and the field secret, so it could prove things about them itself.

## Reviews

All the reviews named here were by AI reviewer agents that did not build it; none was by a
person outside the team. Built after four such reviews on 4 November 2026, one for each angle
(animal genetics, plant varieties, the lab key trust model, a skeptic's), and an attack on this
design, all of whose nine changes are in. The first version (a separate /lab page with files) was withdrawn the same day. A third
attack, on the finished build, found two real holes (a lab could add uncommitted fields
to the breeder's record; a withdrawal could miss the numbers if the lab's browser had lost its
note), both fixed with tests, plus smaller ones: a self-named lab no longer gets a green box, the
genetic forms require what was compared (and parentage now names the sire and dam), and only an
Ed25519 key is read for the derived key.
