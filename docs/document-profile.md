# Document records (29 Oct 2026; version 1 final 31 Oct)

**In one line:** anyone can seal a document (a permit, a certificate of analysis, a contract, a
protocol, a transport document) so they can later show that exactly this file existed by a
date, without the file ever leaving their device.

**Version 1 is final (31 Oct 2026).** The profile `veilcore/profile/document/v1` (SPEC section
11.11) will not change: a change to its fields is `veilcore/profile/document/v2`, and v1 records
keep checking exactly as they do. "A document" is offered on every site, veilcore.org included
(`DOCUMENT_RECORDS_ENABLED` in `bboard-ui/src/config/network.ts`). Every site deploy refuses a
registry whose `/health` doesn't list `document-profile-v1` (`scripts/registry-features.mjs`).

Before it was marked final, a review found SPEC 11.11 didn't list the two optional field-set
fields the code accepts (`fieldSchema`, `fieldSetRoot`), and still said documents weren't
offered claims. Both are fixed in the spec; the code and vectors were already right.

## The problem it answers

Genetics work runs on paperwork, and the paperwork is where disputes start:

- A cultivation association has to show a regulator its protocols, plant counts and transport
  documents as they were on a date, not as they were tidied up later.
- A breeder and a seed shipper pass COAs, viroid tests and genetic descriptions across a border;
  each side wants to know the file it holds is the one the other sent.
- A license or transfer agreement signed on paper or by e-signature should be pinned to the
  genetics it is about.

What they need is the same: a date nobody can backdate on the exact bytes of a file, kept
private until they choose to show it, checkable by anyone without trusting VeilCore.

## Borrowed, on purpose

- **OpenTimestamps** (Bitcoin): hash the file locally, timestamp only the hash; anyone holding
  the file and the proof can check it with no server. VeilCore already stamps every batch root
  with OpenTimestamps as a second, independent date (registry `lineage/ots.mjs`), so a sealed
  document gets a Midnight date and a Bitcoin date.
- **Document-timestamping services** (Woleet, OriginStamp and similar): the file is never
  uploaded; the page that checks it hashes the dropped file in the browser.
- **What they don't do, and this does:** the record is private by default, and the holder
  chooses what a checker sees (the file's fingerprint, its title, who issued it), the same
  "Show someone" every VeilCore record has. A document can name the genetic records it is
  about, so a COA sits with the plant or animal it describes.

## What a record holds

One record is one document. A document can have up to 20 files (a contract and its annexes;
a COA and its chromatograms); each is sealed by its fingerprint.

| Field | Plain words | Needed? |
|---|---|---|
| Title | e.g. "Transport document 0042", "COA batch 7" | yes |
| Type | permit; certificate of analysis; lab report; contract or agreement; protocol or SOP; transport or shipping document; invoice or receipt; other | yes (defaults to other) |
| Issued by | who issued it, as written on it | no |
| Reference | its number: permit number, invoice number, lot | no |
| Date on the document | as written on it, `YYYY-MM-DD`, or empty | no |
| Files | for each: its name, its SHA-256, its size in bytes | at least one |
| About | genetic records it concerns: a logged record (linked) or a name typed in | no |
| Held by | who seals it | yes |
| Notes | | no |

## How it is sealed

Exactly as every record: the same date stamp, the same random nonce, the same key the record
names (SPEC 3.6.1), the same backup. The profile says which fields go in and in what form:

- every field is present, empty where not given; no other field;
- one-line fields have no line breaks, tabs or spaces at either end, and at most 200 characters;
- type is one of `permit`, `certificate-of-analysis`, `lab-report`, `contract`, `protocol`,
  `transport`, `invoice`, `other`; the document date is `YYYY-MM-DD` or empty;
- files: 1 to 20, each `{ name, sha256, size }`: a one-line name, 64 lowercase hex characters,
  a whole number of bytes from 0 to 2^53 - 1; no two files with the same SHA-256;
- about: at most 20, each `{ name }` plus `recordId` when it is a logged record.

A record in any other form is refused, never tidied: one document written two ways would seal
as two records. The site, the registry and the SDK (TypeScript and Python) all check this
against the same vectors, made without any checker's code.

## Privacy

- **The file never leaves the device.** Only its SHA-256, name and size are sealed.
- **The registry never sees them either:** it holds the record sealed, like any record, and its
  check page says only "a document", its proof code and its date.
- **Or keep the record on the device only.** A choice when sealing: then the registry holds the
  proof code alone, and nothing typed is sent, locked or not
  ([device-only-records.md](device-only-records.md)).

## How someone checks a document

A fingerprint the holder simply *says* is the file's proves nothing: they could say it after
the date. So a document is checked against the sealed record itself, never against a value
typed in later.

The holder sends a **document check link**. Everything needed to check it rides after the `#`,
which a browser never sends to a server: the record's sealed fields. The checker opens the
link, picks the file they were sent, and their browser:

1. hashes the file (nothing is uploaded);
2. recomputes the record's proof code from the sealed fields in the link, with the same rules
   as any record (SPEC 3.6.1, 4.4);
3. asks the registry for the record's date, and Midnight for the anchor, by that proof code;
4. says: this exact file was sealed in that record, dated on that day; or it is not.

The link shows the checker everything in the document record (title, type, issuer, reference,
date, every file's name and fingerprint, what it is about, notes): the holder is told so before
making it. It never carries a genetic record's contents; "About" names them only.

A signed PDF adds nothing to the notes by itself: what its signature says (the signer's name
and CUIL or CUIT among it) is written there only if the holder ticks the box for it when
sealing (`docs/firma-digital.md`, "What is sealed").

**Deleting a document record.** Its page has "Delete this record", the same delete every record
has (`components/DeleteRecord.tsx`, `DELETE /api/records`): the locked copy goes from the
registry for good, and the registry keeps the ID, the proof code, when it was deleted and a
one-way digest of the holder key. Looked up by its ID, the record is "deleted by its holder". A
check link already given to someone is another matter, and the page says so before the delete
and again in its confirmation: the link carries the sealed fields itself, so it goes on showing
them, and the date too if the proof code was in a batch before the delete (the registry keeps
batch entries; a proof code not yet in a batch is never batched). VeilCore can't take a link
back. A record kept on the device only has "Delete from this device" instead
(`docs/device-only-records.md`).

Not yet: the same check offline in an evidence bundle (verify.html). The link is the way to
check a document for now.

## What it shows, and what it does not

- **Shows:** a file with exactly these bytes was in the holder's hands by the record's date.
- **Does not show:** that the document is genuine, that the issuer issued it, or that what it
  says is true. "Issued by" is the holder's statement. A lab's own signature on a report is a
  different thing (lab codes, SPEC section 7) and stays that way.
- **Does not show** that nothing else existed: a holder could seal two versions. What it rules
  out is a version made after the date being passed off as the earlier one.

## What a document record doesn't get, and why

- **No licensing, no DNA report, no lab codes, no family tree:** those are about genetics. A
  document points at the genetics through "About".
- **When corrections come** (not yet), they will change the title, type, issuer, reference,
  date, about and notes, never the files: a different file is a different document.

## Where it shows

- **Log a record:** "A document" on the first screen ("What do you want to prove?"), on a page
  of its own (`/documents/new`).
- **Home:** with the other records, marked "Document" and its type.
- **Its own page:** what was sealed, its date on Midnight, "Copy link: proves you had this
  file", "Is this the same file?", and, for a certificate with numbers, "Prove a fact"
  (`docs/claims-screen.md`; on veilcore.org once claims are switched on there).
- **The check page:** `/check-document#d=…`.
- **A chain of records** ([document-chain.md](document-chain.md)): a document can be about
  another document, "About" entries link to the named record's check page, and a record's page
  lists what it is about and the records about it, from this device's records. Built; not yet
  tried on a network.
- **Not yet:** a certificate, corrections, and a chain view that includes records held on
  another device.
