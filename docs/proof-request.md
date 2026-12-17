# Ask for a proof (examiner request)

Built, not yet run on Midnight's main network (`EXAMINER_REQUEST_RUN_ON_MAINNET` in
`bboard-ui/src/config/copy.ts`). Claims contract version 1, unchanged. Everything runs in the browser.

## What it does

Someone other than the holder (an examining office, a buyer, a licensee) chooses what is proved.
The holder proves exactly that, or declines.

1. **The request** (`/request-proof`). The requester fills in:
   - the route: a lab-signed similarity or identity result, or two records the holder typed in;
   - on a lab route: at most or at least, the percent, the variety's registration number, the panel;
   - on the typed route: the form, the proof code of the record to compare with, and optionally the
     holder's record;
   - their name and organisation (their own statement, not checked).

   The page seals it as a document record **kept on this device only**. The terms are the record's
   notes and its one sealed file `proof-request.json`, byte for byte. Only the proof code goes to the
   registry, so the request gets a Midnight date like any record. The page gives a link and a QR code.
   The link carries the sealed fields after the `#`, which a browser never sends to a server.
2. **The holder** (`/answer-request#q=…`) sees exactly what is asked, who asked (their words), the
   request's date, and what would go public. There is nothing to type. The holder can prove it or
   decline. Nothing is proved until the request's date has checked on Midnight, so the proof always
   comes after it. The holder first ticks the same confirmations "Prove a fact" asks for:
   publishing the registration number and panel themselves and, for a record kept on the device
   only, proving from it at all.
   - Lab route: three claims on the one lab-signed record: `proveRange` on the percentage with the
     requester's bound, `proveValue` on the registration number, `proveValue` on the panel. The lab's
     signature (`proveAttested`) is already on Midnight. A result that doesn't meet the bound is
     never proved, and the requester isn't told.
   - Typed route: `proveDistinct` over the holder's record and the requester's record.
3. **The check** (`/check-claim#a=…`): the request's fields and the claims. The page checks:
   - the request's fields recompute to its proof code, its terms are its sealed file byte for byte,
     and its date is read from Midnight;
   - each claim, read for its one call on the claims contract;
   - on the lab route, the lab's signature is on exactly the record the claims name;
   - every published value equals the request's (`matchesRequest`);
   - the request's block is before every claim's block (`requestOrder`). The same block is not before.

   The headline says what is shown: proved, matches this request's terms, the request dated first.
   Under it, every time: the proof would match any request with the same terms dated before it.
   The requester's name is said as "a request naming {who} was dated on …", never as a fact.

   A one-page summary (`REQUEST-ANSWER-SUMMARY.html`) can be saved for a lawyer or examiner once the
   checks have finished. It lists as proved only what was proved; when a check failed it says what
   was checked and what failed. It also has the transactions and how to check it without VeilCore. No script, no requests,
   every value escaped (the pattern of `EXAMINER-SUMMARY.html`).

## The binding, and what it doesn't cover

- `proveAttested(r)` signs the record commitment `r`. `proveRange` and `proveValue` recompute the
  same commitment from the sealed values and publish it. Equal commitments tie the signature to the
  numbers proved. The tests run this through the compiled circuits (`proof-request.test.ts`).
- The published slot, bound, direction and values tie the proof to the request's terms.
- **The request is not inside the proof.** Version 1 has no context input. It is tied by matching
  values and by date order. The same proof also matches any other request with the same terms dated
  before it. What it proves stays true; it just isn't pinned to one request. Closing this needs a
  `context` input in the version 3 design (plan item 5).
- Who asked is their own statement. A requester key on their own domain (as `lab-domain-keys.md`) is
  not built.
- The requester can only choose among references the holder has: a lab result for that variety, or
  a record the holder also holds.
- Proving the registration number makes it public that this record was compared with that variety.
  The holder's page says so before proving.
- Whose the lab key is, that the sample came from the plant, and that the lab could prove things on
  its own: as for every lab-signed claim.
- On the typed route the holder typed both records, so two records can always be made to differ.
  The form fixes k; the requester can't set it.
- **Cherry-picking and silence.** The holder may hold several results and answers with one that
  passes. No answer can mean a failed result, a decline, or no result at all; the requester isn't
  told which. The holder's page still sends nothing when a result doesn't meet the request.
- **A lab is named only for a key verified against a public listing** (`docs/lab-identity-levels.md`,
  the one green level). Anyone can register a key under any name and post a binding, so at every
  lower level the headline is amber and the page says "a result signed by a key calling itself
  "…" (not verified)", or "…, listed by <website>" with what was checked. With no binding at all it
  says "signed by key …, which no lab is tied to". "A lab signed" never appears beside those, on
  the page or in the summary.
- Each answered request publishes one more bound on the same record, so repeated requests with
  different thresholds can close in on the number. The holder's page says so before proving.
- It is a measurement, not a decision. The examining office decides.

## Turning it on

Hunter sets `EXAMINER_REQUEST_RUN_ON_MAINNET` to `true` in a reviewed commit after one full run on
veilcore.org: a request sealed and dated there, answered from another browser, and the answer's check
link opened in a third browser showing the request dated before the proof.
