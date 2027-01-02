# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and each section below is one release to veilcore.org: the date and commit in its release list
(`releases/mainnet/<commit>.json`), holding the notable changes that release first carried. The site
has no version numbers. A release that first carried none of the changes listed here has no
section. Release lists start on 18 October 2026; earlier work is in the last section.

A test keeps this file up to date (`bboard-ui/src/changelog-releases.test.ts`): after a release,
every pull request fails until its release list is named here, by a section headed like the ones
below (its date in UTC and the first 7 characters of its commit), or, when it carried no listed
change, by one line in the section of the release before it, written like this:
release `xxxxxxx` (DD Mon YYYY) carried no change listed here. The 26 releases before
30 November 2026 that have no section are listed in the test.

## [Unreleased]

- A sample number for any lab: when you send a sample to a lab that has its own form, VeilCore gives
  you a fresh number to write on it in place of your plant's name. The number is kept locked with the
  record and never sent to the lab. The plant's next step and Home then wait for that sample's DNA
  report, and one tap opens saving it, saying which sample it is for.

## 26 Dec 2026: veilcore.org release `27c577d`

- When VeilCore doesn't take a new record that dates a DNA report, the record keeps its key. The
  record stayed in the browser and was sent again, but its key was deleted, so its holder could not
  prove on Midnight that they hold it. A key made for a record is now undone only when that record
  is kept nowhere. The notice also no longer says a new record was put back, or that a report waits
  for a batch before its proof code has been sent.
- A new record VeilCore refuses more than once stays in this browser. After the first refusal its
  proof code was dated on its own, and the next refusal took that for VeilCore having the record and
  dropped the only copy. One that is too large, or sealed in a browser with another key than your
  records, says so instead of promising to send it again.
- Sending a sample asks first who it is for. A lab gets a random sample number and the species, and no
  name, breeder, date, animal ID, breed, sex, strain reference or deposit number. A breeder or buyer
  gets the names, listed before they go. Either can be switched. When a record has permits or
  material agreements, it asks whether to send them and makes no code until you answer; a country, a
  permanent ID, a status or a variety registration (granted or pending) stays behind unless you tick
  it. What stays behind is listed before you send, and the receiver sees that something was left out,
  not what it was. A lab types the number it finds on the tube when it signs for a sample; it is not
  filled in for it. Your own name is no
  longer filled in, and the Share title doesn't name the record. The number is shown with the code,
  and the record's Technical details keep it. The record's proof code still goes, so a lab can tell
  that two samples are of one record; the DNA itself can show that two samples are the same plant.

## 19 Dec 2026: veilcore.org release `53095d9`

- Make a record, Your records and Get your records back open sooner on a slow phone, and show
  "Loading" in your language while they come, in place of the English page for readers without
  JavaScript. Their files are now asked for with the page, the lab-report signing code and
  Midnight's WebAssembly no longer sit in front of Your records on a first visit, and the lab report
  step is fetched after the first screen. On a throttled phone (1.6 Mbps, 4x slower processor) the
  three open about 0.3 to 2.1 seconds sooner than before. On the home page the words of a section
  are no longer faded out until the scroll reaches them, and with reduced motion or on paper its
  pictures load at once.

The release `4de4819` (22 Dec 2026) carried no change listed here.

The release `7e4e3ca` (22 Dec 2026) carried no change listed here.

## 17 Dec 2026: veilcore.org release `b50cd55`

- How it works and the home page say three things truly, in all five languages. A parent link
  is made on Midnight and both steps, proposing and confirming, are public there for good (it
  said the registry records it, "not the chain"). Proving that two of your records differ, and
  that a correction changed only some numbers, are on veilcore.org and have run on Midnight's
  main network; the
  link that also names a lab's signature on both records is built, not yet run there (it said
  these "aren't on this website yet"). Lab reports locked to you read "Built, not yet tried on
  the main network. On veilcore.org since 16 October." in place of "Yes, since 16 October".
  The app's "Show someone" line no longer says two-record proofs are missing (#410).
- The breeding-history file's two sentences on US variety protection now start "For cannabis,":
  they were printed for every plant and are true only for cannabis (#410).
- llms.txt says what the Rust implementation checks: the record-format vectors, not the animal
  and strain profiles' own rules (#410).
- Maintenance: `vite` 8.1.7 in the lockfile (was 8.1.6), with the `rolldown` 1.1.7 and
  `@napi-rs/wasm-runtime` 1.1.6 it needs (CVE-2026-140097, GHSA-p4f5-76q4-ffq7). The flaw is in
  vite's development server when it is open to the network; veilcore.org never runs it, because
  the site is built once and served as static files (#406).

The release `65f81f5` (17 Dec 2026) carried no change listed here.

The release `df907cf` (18 Dec 2026) carried no change listed here.

The release `c491660` (18 Dec 2026) carried no change listed here.

The release `08af802` (19 Dec 2026) carried no change listed here.

The release `dc74e85` (19 Dec 2026) carried no change listed here.

The release `aa77d67` (19 Dec 2026) carried no change listed here.

## 16 Dec 2026: veilcore.org release `25352c5`

- Two records a lab signed: when a lab signed both records in "Compare two of your records" and
  each signature is already on Midnight, the link also names both signatures, and the check page
  confirms in the viewer's browser that each one is on exactly the record the proof compared. It
  says who signed as far as the lab's own binding names it, and that until a published list of lab
  keys exists, whose key it is rests on what the key says. A lab re-test that replaces an earlier result
  is offered as "Show only what the lab changed in its re-test", filled in. Built, not yet run on
  Midnight's main network; no contract change. All five languages
  ([docs](docs/lab-signing.md#two-records-a-lab-signed-16-december-2026)).

## 16 Dec 2026: veilcore.org release `c4cfb77`

- "Show a correction only changed what it says" (`proveUnchanged`) has run once on Midnight's
  main network: on veilcore.org, block 3897619, 16 December 2026, with made-up test records
  ([log](docs/log/mainnet-two-record-run-16dec.md)). Its status line, How it works and the README
  now say so, in all five languages.
- Seal a document (any kind but grow batch and harvest lot): plainer form. It starts with "Start
  with the file"; who holds it is asked right after the numbers, before the optional extras. The
  numbers list is "What they measure" and says its boxes open below once one is picked. Help lines
  are shorter, and each honesty point is said once: the issuer and links are the holder's own
  statement, nothing checks them, and what the record does and doesn't show. Why a record kept on
  this device only can link only to such records is under "Details and limits". Each line under
  "Still needed" names its box and goes to it when tapped, and Seal goes to the first one. All five
  languages. Not yet run on mainnet.

## 15 Dec 2026: veilcore.org release `174c53a`

- Key date stamp: one name for it across the screens, in all five languages (Home's French status
  line keeps its shorter wording). When the stamp stops
  because this page is an older version of the site (its proving files don't match the contract),
  the box shows a "Reload and try again" button: it opens the record's page on the current version
  and tries the stamp once more, also on a slow phone where the page takes long to load. If it
  stops again, the box says to copy the details and contact VeilCore. A record whose keys aren't
  in this browser now says which kind of record it is. Not yet run on mainnet.
- Licenses: the issuer's browser refuses to issue or approve again a license it revoked before
  (as the command-line tool already did), with a plain message and a way to start a fresh one.
  The revoked list is kept in this browser and in the backup. All five languages. Not yet run
  on mainnet.
- The fee sponsor raises an `authority-changed` alert on `/sponsor/alerts` when a maintenance
  key of the live contract is used (its counter or a circuit's verifier key differs from the
  deployment record on two reads in a row), and on mainnet refuses a proof server address that
  is not https, a Railway internal address or this machine. Contract v2 is not watched yet.
  Deployed with this release.
- A scheduled check compares veilcore.org with its release list four times a day, and fails if
  any file differs, if the site serves anything but the newest mainnet release, or if it can't
  be reached. First run after this release.
- Grow batch and harvest lot: "Fill from a file". A small link beside the numbers takes the
  grower's own export from their tracking system or spreadsheet (CSV or .xlsx), read on the device
  only and never sent. Columns are found by name, or asked once per set of columns and remembered
  in this browser; the grower picks their batch or lot, checks what will be filled, and the boxes
  are filled with their units, all still editable. A column of Metrc's current weight is never
  taken as the dry weight without asking. Adding the file to the record's files is a separate
  choice, off by default. All five languages. Not yet run on mainnet.
- Grow batch and harvest lot: weights and area in the grower's own units. Each area or weight
  box has a unit beside it (sq ft or m²; g, kg, lb or oz), starting at sq ft and lb in US English
  and metric elsewhere, remembered in this browser only. A unit typed after the number is read
  too ("12.5 lb", "1234.5 g"), as a scale or a copy from a tracking system gives it. The number is
  converted on the device and sealed as before (m² with two decimals, whole grams); what will be
  sealed is said under the box. A number that could be read two ways is refused, with both
  readings. Shorter wording on the grow batch and harvest lot forms and on a certificate's prove
  panel: who sees the numbers is said once, and "proof code" and "SHA-256" are no longer in the
  prove panel's or the sharing lines' text. The hemp lot ID rules are under Details. All five
  languages. Not yet run on mainnet.

## 15 Dec 2026: veilcore.org release `a7492fd`

- Lot sheet and pack for the authority, three fixes. A lot received from another holder can now be
  a lot of origin (for hemp licensees, Res. ARICCAME 69/2026, Anexo V, art. 7, asks that a lot's
  origin can be traced); its lot sheet also shows the sender's own record, with its own check link
  and date. A replaced lot's sheet, opened by its old address, now says the lot was replaced and
  links to the latest version's sheet, instead of printing the old one. A linked record whose
  latest correction can't be found in the browser is left out of the sheet and the pack and named
  as replaced, never printed as if it stood, including one reached through a lot of origin. All
  five languages. Not yet run on mainnet.
- First visit, plainer. After sealing, the screen says "Sealed." with one line about the key date
  stamp. Until a backup is saved, a calm line says so while every record is under a day old, and a
  warning after that. The example check page labels itself as an example, with grey ticks and a
  line saying they are examples, so it can't be read as a real check. The record list comes before the card about
  installing the app, "For labs" always goes to the same page, the time to seal and the later
  public date are said plainly, and the links in Help and the "What gets published?" link are at
  least 24 px tall. All five languages.
- Deleting a record: the Delete button no longer moves while the record's date is being checked,
  and shows "Checking…" until it can be pressed. When the registry doesn't answer in time, the
  page says it isn't known yet whether the record was deleted, instead of saying it wasn't. All
  five languages.

## 14 Dec 2026: veilcore.org release `b520fb2`

- The fee sponsor and its indexer relay keep a key out of their logs, errors and
  `/sponsor/status` when a provider puts it in the host name of an endpoint address
  (`https://<key>.provider.example`). Every label of the host counts as a possible key, except
  the registrable domain (`provider.example`, or `provider.co.uk`) and labels made only of plain
  words (`rpc`, `indexer`, `api`, `ws`, `mainnet`, `midnight`, `endpoints`, `gateway`, regions
  such as `us-east-1`, …); an IP address has none. A possible key is hidden wherever its host
  or address is printed. It is also hidden printed on its own, as is each "-" part of it, when
  it is 8 or more characters with a digit or mixed case (or 20 or more), and is not a name the
  sponsor's answers use. The user name (not only the password) and anything after a "#" are
  covered too. A part under 8 characters (a short key, or a short user name) is hidden only
  where it is printed together with its host or address; printed alone, it can show. Use keys
  of 20 or more characters, or with a digit in them. The sponsor's HTTP answers (`/sponsor/status`, refusals) are now
  scrubbed with the same list as its logs, and error text is scrubbed before it is cut short.
  The read-only relay also scrubs a key in addresses of its own (`INDEXER_URL`,
  `INDEXER_WS_URL`) from its logs; before, it scrubbed only Blockfrost project ids. Nothing else
  changes. Takes effect when the sponsor is redeployed.
- The pack for the authority (the supporting material for an Argentine medical-cannabis
  association's six-monthly report) now adds up the period's production: each harvest lot's row
  shows its fresh and dry weight as well as its plants, discards from a grow batch or harvest lot
  dated in the period get their own row and check link, and a "Totals for the period" table
  sums the grow batches, plants, lots, plants harvested, fresh and dry weight, lots combined or
  split, and plants and grams discarded, over the records on paper, saying how many records state
  each number. Only original harvest lots add to the harvest figures: a part of a split lot or a
  lot combined from others (by its sealed line) is counted on its own line, so nothing is
  counted twice; a lot about another lot with neither line is not added and is counted on a
  line of its own. The totals are VeilCore's arithmetic for the production record, not figures the
  association declares, and the signature line says so. Nothing is typed or sent. The
  six-monthly report's fields are mapped in `bboard-ui/src/veilcore/semiannual-fields.ts`: the
  four named by Res. MS 800/2021 art. 4 ter inc. f (as incorporated by Res. MS 1780/2025), and
  the rest marked FIELD-LIST-PENDING until an official field list is published. Not yet run on
  the main network.
- When dating on Midnight is paused, veilcore.org says so calmly instead of failing: "Dating on
  Midnight is paused right now". The record page and the screen after sealing say the record is
  saved, nothing is lost, and its dates are added when dating resumes; the record's page still
  shows whatever dates it actually has. Proving a number, the key date stamp, pairing, claims and
  licences say they are paused too, and send nothing (when only the read relay's upstream is
  down and the fee service is still dating, they say instead "Sending to Midnight from this page
  is paused right now", never that dating is paused); the background date stamp waits without
  using a try; the status page says it is paused, not that batches failed. The site learns this
  only from a definite answer: the fee service's public status (no progress from Midnight for 30
  minutes) or the read relay's `/alerts`; the record page and the status page follow the fee
  service's word only. One answer is shared by the site's tabs and asked at most about once a
  minute (after a failed send, not sooner than 15 seconds), never from a hidden tab. A saved
  answer timed in the future is ignored, and a pause with no definite word for 10 minutes lapses. A relay
  error answer (5xx) is no longer shown in its raw words. All five languages.
- An evidence bundle's `proof/check-on-midnight.mjs` now asks any Midnight indexer you choose,
  by its address: it asks for the address with a hidden question, or reads
  `MIDNIGHT_INDEXER_URL`. It used to ask only Blockfrost, with a Blockfrost project id; that
  still works while Blockfrost serves the network, but Blockfrost takes no new accounts since
  1 December 2026 and is closing. The bundle's `README.txt` says the same. The script names no
  indexer itself. It never prints the address or any part of it that can be a key: the host
  name and port, anything before an "@", every query value and every value after a "#", and
  every part of the path except `api`, `graphql`, `ws` and a version; nor a Blockfrost project
  id (8 or more characters: wherever it appears; shorter: where it stands by itself). It ends
  with exit 0 when the transaction wrote the root; 1 when the indexer was asked and the answer
  is no (a different root, no such transaction, a transaction that failed, or one that is not a
  single anchorBatch call), so "the transaction is not there" is told apart from "the indexer
  could not be reached"; and 2 when nothing could be checked, and then it prints a sentence of
  its own, never the indexer's words. It installs the same `@veilcore/contracts@0.5.0`. Bundles
  already downloaded keep the script they have, which knows only Blockfrost; their offline
  checks are not affected (docs/PARTNERS.md, "Without Blockfrost"). The bundle is in English,
  as before.
- VeilCore-run (`npm run managed`) reaches Midnight mainnet and preprod through any provider's
  indexer and node, or your own, given as four addresses in `VEILCORE_MIDNIGHT_<NET>_*`
  settings, the names the other command-line tools read. With none set it uses the Blockfrost
  project id as before. It always asked for a Blockfrost id. What the tool itself prints has the
  addresses' host names, query and "#" values, user name and password, and path parts of 8 or
  more characters taken out. Not run against a mainnet indexer other than Blockfrost's: we
  found none (docs/MANAGED.md).
- Lender pack: in `summary.txt`, a payment the licensor confirmed but that was short of what was
  due now says just that: confirmed by the licensor, short of what was due, how much is still
  owed, and so not settled, as the free checker counts it (it read "licensee says paid; not
  confirmed"). The pack's `README.txt` says a royalty report counts only once the licensor
  accepts it, and a payment only when it is paid in full. The pack is in English, as before.
- A harvest lot's page offers "Print a lot sheet": one A4 page for the lot, laid out after the
  model lot sheet in Argentina's hemp rules (ARICCAME Res. 69/2026, Anexo V, art. 12, with the
  data art. 6 lists). It lists what the grower recorded (lot ID, license number, site, variety,
  what was planted and when, harvest date, plants harvested and weights, lab reports and transfer
  documents about the lot, and the plants discarded: the lot's own, and its grow batch's as a
  subtotal of their own), then each linked record's ID, proof code, check link, QR code and date
  on Midnight. Each link is read at its latest correction. The licensee's name, tax ID and the
  people responsible are typed when printing, never saved or sent; anything not recorded prints
  as a line to fill in by hand. It says it dates the grower's own statements and replaces no
  document of the authorities. Made in the browser. All five languages. Not yet run on mainnet
  (docs/document-chain.md).
- The pack for the authority follows a corrected batch or lot to its correction: a lot reaches its
  corrected grow batch, and a lab report sealed about a lot's earlier version still counts.
- Argentina's rules are now cited as "Anexo V, art. N", with the comma, in all five languages.
- A harvest lot can say it was combined from other lots, or is a part of a split lot (optional,
  under its "more" fold). The lots are the ones picked under "What it's about": a combined lot
  needs at least two, a part exactly one, and a part is offered its lot's ID with the next free
  suffix (-A, -B). Their lot IDs are sealed in the notes and shown on the record's page, a check
  page, the pack and the lot sheet; the lot sheet walks up through the lots of origin to their
  grow batches. Only the grower's own current lots can be lots of origin, never a replaced or
  received one. For hemp licensees under ARICCAME Res. 69/2026, Anexo I, arts. 82 (splitting) and
  83 (combining), and Anexo V, arts. 8 and 9. All five languages. Not yet run on mainnet
  (docs/document-chain.md).
- Argentine rules now say who they apply to. The lot ID hint, the "lot ID used twice" warning, the
  transfer note, the combined and split lot help, the discard note and the lot sheet cited the
  hemp license rules (Res. ARICCAME 69/2026) as if they bound anyone in Argentina, and the Spanish
  often left out that they are for hemp. Each now opens with "for hemp licensees", and says what
  applies to an association under REPROCANN: its production record (Res. MS 800/2021 art. 4 ter
  inc. h), a Carta de Porte through TAD to move plant material or products for its linked patients
  (Res. MS 1780/2025 Anexo IV), and, where no rule exists (lot ID format, combining or splitting
  lots), that the feature is a practical aid. The lot sheet's top section is now "Licensee or
  association", and its lines for combined and split lots no longer cite an annex on their own.
  The pack's rules line says the chromatography report is per lot, as the rule does (it said per
  batch). All five languages. Which rules apply to whom, with sources: docs/argentina-rules.md.

## 11 Dec 2026: veilcore.org release `3911115`

- The site now uses version 0.19.1 of the free record checker, veilcore-records (it was 0.18.1).
  Two things changed for a holder who checks a backup file with `npx veilcore-records` (no
  version given), and they changed on 10 December 2026, when 0.19.0 was published on npm, not
  with this site release: a document with sealed numbers, such as a certificate, now checks out
  (0.18.1 wrongly said it did not match), and a royalty payment only counts once the licensor has
  accepted the report, as on this site. The backup drill now has the licensor accept the report
  before confirming the money arrived, and expects every record to check out.
  In `verify.py`, the Python checker in the SDK's evidence package (the evidence bundle this site
  makes has no `verify.py`), a date from contract version 2 is now accepted for what it is, with
  a note that version 2 is for VeilCore's testing and not for your records. The specification
  and integration guide on the site are now 0.19.1's text: version 2 on the list of contracts,
  and the correct test counts.
- A long run of characters with no space in a record's notes (a pasted DNA sequence, a key, a
  file dump) no longer freezes the page. The check that warns before sealing when the text looks
  like a person's details is made on this device as you type, and its time grew with the square
  of the longest run: 10,000 letters could take seconds, again on every keystroke in any field. It reads
  200,000 characters in a few hundredths of a second, and reads again only when the text
  changed. It finds what it found before: the same answers on 20,000 made-up strings, checked by
  a test. Nothing is sent, as before.
- Follow-ups to the two changes below. A document's "Delete this record" is not offered while an
  agreement relies on the document (the check a plant's page makes; it was a fixed "no
  agreement"), and the license address typed by hand for a document goes back to the document's
  page, since a document has no licensing. Under the box for a signed PDF: "Anyone given a check
  link that includes this record can read them", because a link with its chain from another record
  carries this record's notes too. An agreement that sits on a document shows no "Renew" or
  "Renew / amend", which only led back to the document's page, also when its page is opened
  straight from its address. If the box is ticked and the signer's details don't fit, sealing stops and says
  which box to untick and what helps (shorter notes; with more than 10 signatures, fewer files
  when some file alone would fit, otherwise only unticking it); before, the details were left out
  without a word. The privacy page: a document's check link still shows the record's date "if it
  had one". All five languages.
- Discarded plants or material: a grow batch's or a harvest lot's page now offers "Record
  discarded plants or material" under "Next in its chain". It opens the document form about that
  batch or lot, with how many plants and the weight in whole grams (sealed under a new published
  form, `veilcore/schema/discard/v1`, so either can be proved later without showing the other;
  all zero is refused), the date discarded (not after today; a warning if it is before the
  harvest, planting or document date written on the batch or lot) and why, and optionally what
  was discarded, whether the weight was weighed or estimated, and how it was destroyed. The file is the holder's own record, such as
  the destruction record (acta) or a photo of the scale. It shows in the batch's or lot's chain
  and on its own page as "Discarded plants or material". After Res. ARICCAME 69/2026 (hemp),
  Anexo V arts. 4 and 12 and Anexo VI arts. 5, 10, 11, 13 and 16, and Res. ARICCAME 41/2026
  (propagation material), Anexo I art. 12.7. It reports nothing to anyone: the notice, the acta
  and any art. 16 reports are still the licensee's to file, and under Res. 41/2026 the actas stay
  on file. Every line is the holder's own statement. Not run on the main network. All five
  languages (docs/document-chain.md).

## 11 Dec 2026: veilcore.org release `6a18995`

- Sealing a signed PDF no longer writes the signer's name and CUIL or CUIT into the record by
  itself. Since the 4 December release, every firma digital or firma electrónica found in a
  sealed PDF was written into the record's notes (the signer's name, number and organisation,
  the certifier, the certificate's SHA-256), with no way to say no; the notes travel in every
  check link. Now it is the holder's choice, one box under what the check found, unticked:
  "Write the signer's name and number into this record", with what it writes and who can read
  it. Unticked, nothing about the signature is written; the check still shows on screen, and
  anyone with the file and the link can check the signature themselves. The same for a record
  kept on this device only. Records already sealed are unchanged. All five languages.
- A document record can be deleted from its page. "Delete this record" was on a plant's or
  animal's page only, while the privacy page said a record's page has it. A document's page now
  has it under its own heading, using the same delete. It says, before the delete and in its
  confirmation, what is true of a document: looked up by its ID the record is "deleted by its
  holder", but a check link already given to someone keeps working, because the link carries the
  title, notes and other fields itself, and still shows the date if the record was dated before.
  The privacy page says so too, and says what a record kept on this device only has instead
  ("Delete from this device"; the ID, proof code and key binding it sent stay with VeilCore).
  All five languages.
- About, "Latest from the build": four new dated posts, so it no longer stops at 16 November.
  Lab-signed results (18 Nov) and a license's life with a live-license check by link (28 Nov)
  and two records proved different (1 Dec) each say they ran on Midnight's main network, as
  docs/where-it-stands.md records. The 10 December release (Argentina's batch and lot fields, the
  firma digital check of the signed version, Start over and Remove from this device waiting for
  other tabs) says on veilcore.org, with the new fields not yet run on mainnet; so does proving
  a correction changed only some values. All five languages.
- Lab reports locked to you, the landing page's earlier paragraph: "On veilcore.org since
  16 October 2026", in place of "Since 16 October" alone, like the table. All five languages.
- Stale public facts found by a weekly review by AI agents we directed (not an audit), brought
  up to date. The published documents are
  now the SDK's text at commit `76f9a60`, byte for byte: main just after release 0.19.0 (on npm
  since 10 December 2026), with editorial fixes only (US spelling in SPEC 9.4, the integration
  sample's network line). The page header says "SDK main after 0.19.0, commit 76f9a60", and
  evidence bundles cite that commit; the header had said 0.18.1 while showing a later SPEC. The implementations page gives one count for the published suite, 746 vectors,
  with what each implementation passes, run on 10 December 2026 from the npm package (519
  TypeScript, 450 Python, 438 Rust, and the 227 sign-off vectors by this site's code). The how it
  works paragraph says 129 record-format vectors and names the package, not a version.
- How it works: "A correction left the rest alone" says it has not run on Midnight's main network
  yet, until `TWO_RECORD_CLAIMS_RUN_ON_MAINNET.proveUnchanged` is on. The Bitcoin stamp says we
  haven't checked it with the official tool and a full node (still true), not that it is "still
  to do". Lab reports locked to you (the table, and the lab report paragraph): since 16 October,
  not yet tried on the main network, in place of "New, and still being tested". All five
  languages.
- Require a record: says the kit isn't on npm, and that veilcore-records is, in place of "Not on
  npm yet". All five languages.
- Spanish: encrypt is "cifrar", as the glossary says, where the site said "cerrar" (your device
  encrypts it, a lab's report, results locked to the breeder). "Feche su registro" stays: it is
  correct Spanish (fechar), and "Ponga fecha a…" would put the home and records screens over
  their word budget; the glossary now says so, for a fluent reviewer to decide.
- Printed published documents: tables fit the page and their cells wrap. The 0.19.0 SPEC's new
  tables (a contract address, the sign-off tables) ran past the paper's edge.
- The README is short enough to read in two screens: what VeilCore is, who it's for, how to try
  it, a table of what is live where, how it works, the contracts on mainnet, the repositories,
  security and license. The dated history, transactions, blocks, internal switch names and the
  longer sections moved, unchanged in substance, to docs/where-it-stands.md.
- Firma digital: a PDF made to slow the signature search down (thousands of signature ranges,
  text never closed, a huge signature block read again and again, long runs of names) no longer
  freezes the page. The search stops after a fixed amount of reading, at most four times the
  file's size plus 1 MB and never more than 32 MB, and then shows no signature; in the tests,
  even a 50 MB file stops in well under two seconds. A signature range inside a list in the
  signature's details no longer counts as the signature's own. Nothing else changes on
  veilcore.org.

## 10 Dec 2026: veilcore.org release `6417fec`

- Start over and "Remove VeilCore from this device": another tab of VeilCore that was open,
  opened during the wipe, or asleep (a background tab on a phone) can no longer write the old
  key back, send the old record under it, or remove the new set's entries afterwards. The tab
  doing the wipe waits for the other tabs to stop (up to 3 seconds for one that hangs), and
  every tab checks the key is still its own before it saves, sends or removes anything. A
  database write or an offline send already under way when the wipe began can still finish.
  A tab that stops also clears its own tab-only entries before it reloads. Nothing new is
  stored or sent (#347, #352).
- A grow batch can say what it was planted from and when: the planting date, seeds, cuttings or
  seedlings, where they came from (your own mother plants, or the supplier and their
  registration number) and their lot number or label. All optional, under the batch's "more"
  fold, sealed in the notes like the plan version, and shown on the record's page, a check page
  and the pack. For Argentina's hemp rules (ARICCAME Res. 69/2026 Anexo I art. 78 and Anexo V), which
  ask for the origin of the propagation material used. All five languages. Not yet run on
  mainnet (docs/document-chain.md).
- A grow batch or harvest lot can carry its license number (optional, under the same "more"
  fold, sealed in the notes, shown on the record's page, a check page and the pack). The lot ID
  box now suggests the shape Argentina recommends (license, date the lot was formed, running
  number, as in its example LCH-000123-2026-0008) and warns when the same ID is already on
  another lot or batch on this device; it is a warning, nothing is sent and sealing still works.
  A harvest lot's page offers "Seal a transfer document for this lot": the usual document form,
  about the lot, typed as transport, with a note to check the document shows the lot ID. For
  ARICCAME Res. 69/2026 Anexo I art. 53 and Anexo V arts. 5, 6 and 12. All five languages. Not yet run
  on mainnet (docs/document-chain.md).
- Spanish: three places still said "ordenador" or "rellenar" (the warning after an unknown
  sign-in, and two lines on a lab's bulk signing screen); they now say "computadora" and
  "completar", as the glossary says. The wording test now refuses "ordenador", "móvil" and
  "rellenar" in Spanish so they can't come back.
- docs/device-only-records.md, "What is sent": the site's reads of a record's evidence and proof
  have gone in the body of `POST /call` since the 5 December release, not in the address; and the
  registry's host does log each request for 90 days, though the registry keeps no log of its
  own. Nothing on veilcore.org changes.
- docs/privacy-and-data-terms.md: the VeilCore SDK sends its lookups through `/call` from
  version 0.19.0 (published 10 December 2026), so only older versions are still listed as putting
  an ID in the address. The line saying the site would switch "from its next deploy" now says it
  has since its 5 December release. Nothing on veilcore.org changes.
- Partner kit: checking a record (the `partner-kit check` command, the record field partners put
  on their forms, and the MCP server) no longer puts the record ID or proof code in the web
  address the registry's host logs beside the asker's IP address. Each lookup goes in the body
  of `POST /call`, with the same rules as the VeilCore SDK: by address only to a registry that
  has no `/call`, and never after a refusal or a failed request. The answer is unchanged.
  docs/privacy-and-data-terms.md and docs/partners/require-a-record.md say so. Nothing on
  veilcore.org changes.
- Partner kit: the `partner-kit check` command no longer takes a Blockfrost project id after the
  command, where your computer's command history would keep it. It asks for the id in a hidden
  question, or reads it from a variable (`BLOCKFROST_PROJECT_ID`), refuses
  `--blockfrost-project-id` and an indexer address with an id in it, and never prints the id
  back, in an answer or an error. docs/partners/require-a-record.md says how. Nothing on
  veilcore.org changes.
- Partner kit: `partner-kit check` also refuses an indexer address with anything before "@"
  (`https://KEY@host`), a parameter spelled with hyphens (`project-id`, `x-api-key`), or a key in
  an address with no `https://`, and checks the link before asking for the project id. The
  kit's terminal hiding (`scrubTerminal`, `urlSecrets`) uses the same rule, so it now hides
  those too. Nothing on veilcore.org changes.
- A firma digital that was signed again by someone else, or given long-term validation data
  (revocation lists, a document time stamp) after signing, no longer reads as "something was
  added after signing": the check proves the later saves added only signatures, time stamps or
  revocation data, and keeps the warning when it can't. A certificate listed as revoked on any
  list its certifier signed counts as revoked, a time stamp's own certificate is checked too,
  and a signature with two message digests is not read. Revocation lists in the file's long-term
  validation data (`/DSS`) are now checked like lists in the signature. A later field that would
  still print keeps the warning, and so does an object the signed file already referred to (by
  any reference the check can read) filled in later; a signed file it can't read in full isn't
  proved at all. A signature followed by anything at all is never green any more: the check is
  of the version that was signed, and a new button, "Save the signed version", saves exactly that
  file to open and read. When only signatures, time stamps or certificate data were added (proved,
  with safety nets against how PDF viewers repair files), the line is blue and says what was
  added; otherwise it stays amber. This also fixes a case on veilcore.org since the firma digital
  check went live: a signed file whose signature had been rearranged (signature wrapping) could
  show as signed over the whole file while part of its content was hidden; it could hide content,
  never add any. Such a file now shows no signature. All five languages (#329).

## 9 Dec 2026: veilcore.org release `72797f8`

- Privacy policy: it now says how long backups keep a record you delete. VeilCore's encrypted
  backups are removed about 181 days after they are made, so a deleted record is gone from them
  within 181 days. Each backup is locked against change for its first 30 days. Where the servers
  and backups are was checked on the hosts' own dashboards on 9 Dec 2026. All five languages
  (docs/privacy-and-data-terms.md) (#341).
- No other change to what you see or do on veilcore.org in this release.

## 5 Dec 2026: veilcore.org release `72778f2`

- Change the locks: when someone who had your backup file, recovery sheet or passkey leaves, a
  new page under Settings makes new keys, saves and checks a new backup file first, then locks
  every record and license again in your browser and moves them to the new keys in one step.
  The old keys stop opening your records at VeilCore. It can be picked up again if the page
  closes or loses signal. Other devices say the locks were changed and switch over when you
  open the new backup file on them. The page says what a change does not shut off: anything
  already copied, license deal channels, a lab's signing key, a lender's claim keys, and proving
  a record already stamped on Midnight. If someone with an old copy changes the locks first,
  VeilCore can reverse that change; it keeps a locked copy of each change for 14 days for this.
  The privacy policy says what a change keeps and for how long. All five languages
  (docs/change-keys.md). On veilcore.org, not yet run on mainnet (#324).
- When the site looks up a record at our registry, the record's ID and proof code now go inside
  the request, not in the web address, so our host's request log (kept 90 days) no longer
  holds them for those lookups. Still in an address: check links opened on veilcore.org, lab
  report uploads, saves of your saved copy, a lab's public-key page, the embed frame, the batch
  files when opened as links, and lookups made with the SDK (the full list is in
  docs/privacy-and-data-terms.md) (#338, #340).
- Privacy wording, all five languages: every page that names Railway, our server host, now says
  it logs IP addresses and requests, not only requests (#339). The legal notes say Railway keeps
  those logs 90 days on every plan, not 7 or 30 (#334).
- Evidence bundle: the script that checks a record's date on Midnight
  (`proof/check-on-midnight.mjs`) now asks for your Blockfrost project id in a hidden question,
  or reads it from a variable, and refuses one typed after the command, so it is not left in
  your computer's command history. Bundles made before this release keep the old script;
  docs/PARTNERS.md says how to run it safely (#337).
- The passkey check (`/tools/passkey-check.html`) also says whether this browser can sign with
  an Ed25519 key it keeps locked in (a WebCrypto key it won't export), with no prompt, and adds
  `ed25519=yes|no` to the line to share. Named sign-offs will need it: a browser without it won't
  be used to sign. All five languages. `docs/passkey-support.md` lists the versions that have it.
  The checker for named sign-offs was merged in this release
  (`bboard-ui/src/veilcore/signoffs.ts`, SDK SPEC 11.13, a draft) and is not on any page yet:
  nobody can make or check a sign-off on veilcore.org (#326).
- The pack for an authority in Argentina can be signed and sent for an association. What is
  missing (a lot with no report, a variety with no number, an unsealed record) shows only on
  screen, never on paper. Each record has two dates, never one word for both: the document date
  and the date on Midnight, with a plain line when the second is more than a week later. Check
  links carry only the record ID and proof code unless the association chooses to add the sealed
  details, and print whole with a QR code. A lab's numbers print only when VeilCore could check
  its key. Once there is a grow batch or harvest lot, Home offers the pack in Spanish on a device
  set to Argentina, or after a pack was made in this browser; anyone else finds it under More.
  The privacy policy lists its new browser storage key. All five languages (#320).
- Tests: the sponsor's raised proof-of-work test uses an easier puzzle so it can't time out on CI.
  Nothing the sponsor does changes (#331).
- Maintenance, nothing on veilcore.org changes: `cross-spawn` 7.1.1 in the lockfile
  (GHSA-w3gc-668g-rf8f) (#333); the command-line tool starts proof server 9.0.2, pinned by tag
  and digest (#335); the scan job's runner is pinned (#336).

## 4 Dec 2026: veilcore.org release `ecd52d3`

- The terms of use are now in all five languages. For users in Argentina the Spanish text
  governs; for everyone else, the English. A new section for Argentina keeps the rights of
  Argentina's consumer protection law. The privacy policy has a new section, "If you are in
  Argentina", in every language: who is responsible for the data, what it is used for, that
  it goes to companies in the United States and on what basis, the rights to see, correct and
  delete it with the times we answer in, and the data protection authority's notice in its
  official Spanish (#321).
- A PDF sealed as a document that carries an Argentine firma digital (Ley 25.506) is checked in
  the browser, against the two pinned AC Raíz certificates and nothing else: the page says who
  signed it and which certifier issued the certificate, or that it is only firma electrónica,
  and under "Details and limits" what was and wasn't checked (revocation only when the file
  carries a revocation list; never whether the person speaks for the lab). What was found is
  sealed with the record, and the check page checks the file again (docs/firma-digital.md). On
  veilcore.org, not yet run on mainnet (#325).
- Argentina record fields: a variety registration that is applied for and not yet granted is
  sealed on its own line as pending, with its file number, and never shows as a registration
  number; only a value shaped like one granted number reads as one. Numbers typed the Argentine
  way (51.200, 12,5) are read as meant, or refused with the reason. A plain warning shows when
  typed text looks like a person's details, and a cannabis caution in Spanish sits under More.
  The licence warnings have a line for Argentina, and a line on Home no longer says registering
  means handing your material over. On veilcore.org, not yet run on mainnet. All five languages
  (#316).
- The field's hints and help read right in every language: example numbers pass the
  registration-number rule, short pending words from a receipt ("Exp. 1234", "en proceso") are
  saved as pending, and the help says a number on its own should be the registration number, not
  the application's (#328).
- A plant of your own can be kept on this device and in your backup only, like a document. Only
  its ID, proof code and key binding are sent to date it. Its page lists what still works without
  VeilCore's copy and what doesn't, and why. A plant grown from one kept here is kept here too,
  even if its parent is taken off the form later; only unticking the box, after a question, turns
  it off. The backup check now counts these plants. On veilcore.org, not yet run on mainnet. All
  five languages (#323, #327).
- Settings has a new last card, "Remove VeilCore from this device", for before a phone is handed
  on: it deletes everything VeilCore keeps in the browser and ends on a screen that says what is
  still kept elsewhere. Start over now makes a clean break: it keeps only the language and the
  offline copy, reuses no old key, and no longer downloads an unlocked file with both keys (the
  normal backup, password on, is offered instead). Both ask one question first, saying what would
  be lost and whether a checked backup holds it. Other open VeilCore tabs stop at once. The
  empty Home shows a link to Settings once the browser holds anything. The privacy policy is
  updated. All five languages (#319).
- Lighter and faster on prepaid mobile data: your records are re-read only while the page is on
  screen and online, less often while nothing changes, and an unchanged set comes back with no
  body. Once the first page is up and the phone is idle, the code behind "Make a record" and
  "Your records" starts loading (never with Data Saver or on 2G). A bar shows while a page
  loads, and a dropped download of the proving files picks up where it stopped, still checked
  against its pinned hash (#317).
- The fee sponsor makes room for a group on one network, such as a training session or a farm:
  a busy network gets a harder puzzle before it is refused. When it turns a request down for
  now, the page says exactly how long to wait, in all five languages, never just "try again
  tomorrow". The mainnet sponsor runs this code (#318).
- The help pages' HTML cleaner, DOMPurify, to 3.5.0 (via 3.4.18), which closes two advisories
  about an option VeilCore does not use. Nothing changes for a visitor (#315, #322).
- veilcore.org, the test site and the proof files are now put on Vercel only through Vercel's
  web API; the command-line tool and the switch for it are gone. Nothing about how the site works
  changed (#311).
- Tests: the browser tests wait for Technical details to open before clicking the evidence bundle
  button, and the Spanish wording test leaves out the firma digital check's own strings, which
  name a lab's signature on purpose (#309, #330).

## 3 Dec 2026: veilcore.org release `79951a6`

- veilcore.org and the test site are now put on Vercel through Vercel's own web API, from the
  files already built and checked, instead of through the Vercel command-line tool. It is on
  only when `VEILCORE_DEPLOY_VIA=api` is set; the command-line tool stays the default for now.
  This was the first veilcore.org release deployed this way (the test site went first, earlier
  the same day). Nothing about how the site works changed (#307).

## 3 Dec 2026: veilcore.org release `c28c63f`

- A harvest lot can carry its harvest date and product form (dried flower, trim, fresh frozen,
  extract, seed or other), and a grow batch its cultivation plan version. Optional, under a fold
  on "Seal a document" that names them. They are sealed at the start of the notes in fixed
  English labels (no form, schema, contract or registry change), shown as their own lines on the
  record page, on the check page when the holder's link carries the fields, and in the pack for
  the authority. A harvest date can't be later than the day the record is sealed, and both pages
  say it is the holder's statement, not the record's date. All five languages (#304).
- The site uses one version of `@noble/hashes` (2.4.0) instead of two (2.2.0 and 2.4.0). Record
  hashes don't change; this is not a security fix (#303).

## 3 Dec 2026: veilcore.org release `7e6a993`

- Proving that two records are different ran on Midnight's main network for the first time on
  1 December 2026, on veilcore.org with two of our own test records (`proveDistinct`, transaction
  `575a2b4914cf1c37a722997ac793bcb3847481243f6a928c9144c2b160de917f`, block 3693294). Whether a
  claim has run on mainnet is now said per claim: "different" says it has; "a correction only
  changed what it says" (`proveUnchanged`) still says it is built and not yet run there. The
  README status table and llms.txt say the same. All five languages (#287).
- The two-record proof panel says less before the button: the records, the claim's status line,
  what it proves, one line on what goes public, and how long it takes. The intro, what it doesn't
  show, who can tie the proof to the records and the full "What this puts on Midnight" list are
  unchanged, one tap away under "Details and limits" right above the button. The check page is
  unchanged. All five languages (#286).
- That one line now also says the proof publicly links the two records, which until now was only
  said under "Details and limits". Each panel's fold has its own id, so two panels on one page
  can't share one. All five languages (#300).
- The same on the panel that proves one number, the lab-signed claim, license issue, activate and
  prove, and the keep-on-this-device choice when sealing a document: one line on what goes public
  above the button, the rest word for word under "Details and limits". Ticking keep on this device
  opens its trade-offs. On the two-record panel, which is already under "More ways to prove", the
  details now open as a sheet over the page, so no screen has a fold inside a fold. Check pages
  are unchanged. All five languages (#293).
- On a phone, the screen stays on while a proof is being made, the claim panels say to keep the
  page open and on screen while proving, and the prover is closed after each claim so the tab gets
  its memory back. If the phone cuts a proof off, the app says plainly that nothing was sent and
  nothing was published; if sending had already begun, it keeps watching Midnight for the call
  instead. The privacy policy names the new browser storage key. All five languages (#289).
- Security fix for the indexer relay and the mainnet fee sponsor: `ws` to 8.23.0, which closes a
  ping flood that could crash either one (CVE-2026-140009). It reaches them only by redeploying
  them, not the site; both were redeployed on 3 December 2026 (#296).
- The mainnet fee sponsor can be moved off Blockfrost by settings, and checks that the new
  addresses really are mainnet before it builds its wallet. Nothing changes until those settings
  are set (#298).
- The maintainer's command-line tools can reach Midnight through any provider's addresses, from
  settings. Nothing changes until those settings are set (#299).
- The fee sponsor's production install leaves out a test-only package it never used, which drops
  two moderate advisories from what it installs. Nothing it does changes (#288).
- The Markdown renderer for the SPEC, EVIDENCE and INTEGRATING pages, marked, to 18.2.1 (#285).
- Tests: the unconfirmed-call tests that read the real clock no longer fail as the date moves
  on, and a guard runs the kept-call tests with the clock moved forward so it can't happen again (#295, #300).
- Documentation: the hybrid encryption design notes NSA's 2 December advice and the recent
  lattice papers, and why the plan stands (#301).

## 1 Dec 2026: veilcore.org release `b814ee1`

- Proving that two records are different, or that a correction only changed what it says, is
  switched on for veilcore.org, and on test.veilcore.org from its next deploy
  (`TWO_RECORD_CLAIMS_SPONSORED`). As released, neither had run on mainnet, and the page said so. One takes a few minutes
  to prove (about 5 minutes measured on a 2-CPU test machine, 1.6 GB of memory), so the panel
  has its own line saying so and to use a computer. All five languages (#276).
- When the fee service turns a claim down, the page now says plainly that it wasn't sent,
  nothing was published and the records are unchanged, in all five languages. "Nothing was
  sent" is said only when the call never left the browser: if it may have gone out, the page
  keeps watching Midnight for it until it can no longer land, names the transaction, and says
  when it is safe to try again (#282).
- Follow-ups to that: only Midnight's own latest block decides that a call can no longer land,
  never the browser's clock; every screen that says "don't try again before" keeps its button
  off until then; a reload goes on watching, so the same claim can't be sent twice; and the
  time is written in the app's language. The privacy policy names the new browser storage key
  (#283).
- Small fixes: a check link whose proof code isn't the record's no longer suggests dating your
  own records under it, the record ID example shows the older correction form correctly, and the
  Japanese "use a computer" lines read naturally (#281).
- www.veilcore.org keeps serving the app, not a redirect, since records and passkeys made there
  live in that address's browser storage; a test holds the deploy to both addresses (#279).
- Security fixes in dependencies: react-router to 7.18.5 and cross-spawn to 7.1.0 (#284).

## 30 Nov 2026: veilcore.org release `2061c9c`

- Every page's browser tab title and description are in the visitor's language, every page
  gives its own address as its canonical address, check pages ask calmly for what they need
  instead of opening on an error, and the site's status lines say the same thing everywhere
  (#268).
- Tidying after that: an ID that can't be a record ID is turned away without asking the
  registry, an address typed in another case moves to the page's own (/Help to /help), the check
  pages opened without a link no longer offer a date, `/intake` opened without a request says
  what the page is for, and "No token" reads "never sold a token or coin, and has never held a
  presale" (#274).
- A lab's line about mark files still waiting to download is read out politely by screen readers,
  with tests that a downloaded copy is dropped when it should be, and the "Records in evidence"
  page shows the record format's current text without sideways scroll on a phone (#267).
- Documentation: the official OpenTimestamps client, run on 30 November, gives the same result
  for the first Bitcoin stamp as our own check did on 15 October
  (`docs/bitcoin-stamp-check-11oct.md`; #272).
- The README's status table is a short list, its build steps no longer change folder twice, it lists every
  top-level folder, and it says who writes, reviews, merges and deploys the code. A `NOTICE` file
  credits the Midnight examples this repository started from. `SECURITY.md` covers contract
  version 2. This changelog has a section for each release from 21 to 30 November that carried a
  listed change.
- Reviews are described by who did them: AI reviewer sessions we ran are called that, and the
  reviews by the one person outside the team (August and September 2026, both of earlier builds)
  are described as exactly that.
- The operator's command-line tool opens its compiled keys again: since Midnight's Ledger 9
  client update it had refused them, so deploying and every on-chain menu action stopped. A
  test in CI checks every circuit of both contracts opens. Not yet run against a proof server
  or a real network since the fix (#273). The README says so.
- A safety test that checks the command-line tool never saves the maintenance key or one-use
  secrets to disk works again (it had stopped seeing compressed files) and now also looks for
  them unencrypted. It runs in CI on every change (#275).
- The home page's first line says "Show you held a record of a plant, animal or strain by a
  date". All five languages (#270).
- A test fails every pull request after a release until this changelog names that release (#271).
- Small fixes: contract version 2's package description says it is on mainnet for testing by
  VeilCore, and the fee service's says it serves veilcore.org and the test site (#265); the site
  build, when the contract's `contract-info.json` is missing, says how to make it without
  removing the fetched keys (#269).

## 30 Nov 2026: veilcore.org release `70f7bec`

### Dates: which one to rely on (30 Nov 2026)

- When a record has a Bitcoin or Midnight date, the check page, the evidence bundle and the pack
  for the authority say to rely on that date, not on an RFC 3161 timestamp token: a token is
  signed with one company's key. Tokens from the registry are checked against the pinned
  signers before they go into a bundle, a backup file or the pack.
- A token dated well before the record's Bitcoin or Midnight date is shown as a disagreement
  between dates, with which date to rely on, not as a fake: a batch is sometimes recorded days
  or weeks late. The check page says only what it checked, and the pack says when it could not
  compare. All five languages.

### Where it came from goes with the material when it is passed on (29 Nov 2026)

- When a holder passes material on, the agreements and permits recorded for it (country of
  origin, SMTA, IRCC, permit, DOI, Multilateral System and MCPD status, variety registration) are
  ticked to go with it. Community, place and pedigree lines are not ticked, each time, and go
  only when the sender ticks them on that send; a holder who received them does not pass them on
  without ticking again. All five languages.

### Lab results: honest wording, and mark files kept until downloaded (29 and 30 Nov 2026)

- If the registry doesn't clearly answer when a lab signs one result, the page says the result
  may or may not have been saved, and checks before signing again so no second copy is stored.
- A DNA mark's sequence file stays offered on the lab results page until the lab downloads it,
  also after Back or a change of view; the page says truthfully when leaving would lose it, and
  each download button names its sample.

### Documentation (30 Nov 2026)

- `docs/restamp.md`: the evidence re-stamp (one fingerprint over lab signatures, withdrawals,
  key enrolments and timestamps, put on Bitcoin) first reached Bitcoin on 30 November 2026
  (`RS-20261130-EFF8`, block 978132).
- "Control of a record", not "ownership", in two design documents.

## 29 Nov 2026: veilcore.org release `54a7425`

### A date that couldn't be checked is not a missing date (29 Nov 2026)

- When the site can't check a record's date right now, every page says that and to try again,
  instead of saying the record isn't dated. The check page no longer calls a record that is in a
  batch "not dated yet": it says "In a batch, with no Midnight date here yet." All five languages.

### Lab spreadsheets over 100 rows (29 Nov 2026)

- A lab can sign a spreadsheet of up to 500 rows: it is signed in runs of 100, one after
  another, each saved on its own. Each result still checks on its own.

### The two claims about a pair of records: paid for, still switched off (29 Nov 2026)

- The fee service pays for `proveDistinct` ("these two records are different") and
  `proveUnchanged` ("a correction only changed what it says") on the claims contract, with the
  same limits as the other claims, and their proving files are pinned. The mainnet service's
  public status listed both on 30 November 2026. The site keeps both switched off
  (`TWO_RECORD_CLAIMS_SPONSORED`), so neither has run on mainnet.

### Overclaiming words banned on default screens (29 Nov 2026)

- The complexity budget's banned-word list gains eleven overclaiming words (such as "first",
  "guarantee", "insured") in all five languages, for default screens. No limit changed.

### Documentation and tests (29 Nov 2026)

- `docs/contract-v2.md` and the papers for lawyers and lenders match the code and the chain: the
  evidence bundle's kit version, contract version 2 on mainnet, and more countries.
- A backup test that could fail by chance (a three-letter marker turning up inside random
  base64) now can't.

## 28 Nov 2026: veilcore.org release `0671e61`

### Handing a license on, and microbe and cell-line records: live on veilcore.org (28 Nov 2026)

- 28 November 2026: a live license on veilcore.org was handed on to a new grower with the
  breeder's approval (`proposeTransfer`, transaction
  `7876d0ea27d807c2f3c08dfafa6a6dfd3cf79337482834dc2c7fe821e96288cb`, block 3653162;
  `approveTransfer`, transaction `048056f1a4cb2767ddaf51ca3748b0f00d9d48c986fb770507ef11fd9e5c4e98`,
  block 3653190; contract version 1), and then revoked (block 3653238). The same day an obligation
  was proposed and accepted on the licensee's record (blocks 3652916 and 3652944) and a lender pack
  was made from the live license. `HAND_ON_RUN_ON_MAINNET` is on: the "What's live where" license
  cell no longer says handing a license on is untried there, in all five languages, and the README
  and llms.txt list it as live.
- 26 November 2026: a yeast strain record was sealed on veilcore.org (key stamp in block 3626914).
  The README and llms.txt list microbe and cell-line records as live.
- Terms of use: "Don't register other people's traditional varieties … as your own breeding" is
  replaced by: don't record a community's traditional varieties, landraces or breeds, or knowledge
  about them, without that community's free, prior and informed consent, given in the way the
  community itself decides; recording them as your own breeding is still not allowed.

### Proving a live license: live on veilcore.org (28 Nov 2026)

- 28 November 2026: a lab's link, made on a record's check page on veilcore.org, was answered from
  the licensee's browser and checked on Midnight's main network; the lab's page said "Checked on
  Midnight: a live license from this record". Transaction
  `7f5ce785f2d61572799b232adb0c91b3b4cb72cd91d0ee4f0c5f474c39d9e2cf`, block 3652875,
  `proveLicense` on contract version 1. `LICENSE_PROOF_RUN_ON_MAINNET` is on, so the license
  proof note and the home page's license sentence no longer say it hasn't been tried on the main
  network, in all five languages.

## 28 Nov 2026: veilcore.org release `9c4b9c2`

### Proving keys served from keys.veilcore.org, not stored with every deploy (27 Nov 2026)

- The proving keys and public parameters (over 135 MB) are no longer in the site's build. They are
  published once on `https://keys.veilcore.org` (`npm run publish:proof-files`), and the page
  checks every one against the SHA-256 pinned in the build before using it
  (`docs/proof-files.md`). Each deploy is about 70 MB instead of about 206 MB plus the parameters.
- `deploy:mainnet` and `deploy:test` refuse unless every pinned file is on that host, byte for byte.

### Proving a record by link: live on veilcore.org (27 Nov 2026)

- 27 November 2026: a checker's link on veilcore.org answered from the holder's browser and
  checked on Midnight's main network; the checker's page said "Confirmed". Transaction
  `531b3126668d736b7c5ac30ad04be7d26e5d29712c30f9cd32a675bbfe248d05`, block 3638190,
  `proveOwnership` on contract version 1. `PROVE_BY_LINK_RUN_ON_MAINNET` is on, so "what's live
  where" says "Yes" for it on veilcore.org, and the home page says it works there, in all five
  languages. Proving a live license is still "built, not yet run on mainnet".
- An animal record's proof answer says "animal", not "plant": the checker's "Confirmed" box, the
  link's share text, and the license check panel ("breed from or sell this animal"). A strain
  record (microbe, cell line or insect line) now says "strain" in the same places, in all five
  languages: before this, its share text said "this plant" and its license check panel said
  "licensed to grow", and now they say "this strain" and "licensed to use or supply this
  strain". A test fails if a sentence has an animal version but no strain version.
- The license check link's share text now asks the person to prove they hold a live license
  from this record, for every kind of record, in all five languages. Before, it said "prove you
  hold this plant", even for an animal or a strain.

## 27 Nov 2026: veilcore.org release `156059b`

### Contract version 2 pinned on mainnet, for team testing (25 Nov 2026)

- Contract version 2 (main `2f3392b6…`, claims `f5bc670d…`) is deployed on mainnet for testing by
  VeilCore; not yet independently reviewed; not for your records. Its entries are in
  `deployments/mainnet.json` (`"contractVersion": 2`), the README and deployment record revision
  5. The site, the anchorer, the sponsor and the SDK defaults stay on version 1.
- `npm run verify:deployment -- --network mainnet` now checks all four contracts: version 2's keys
  against `docs/fingerprints-v2.md` in slot V4, and its authority against its published key
  states.
- The v2 tools say plainly when Blockfrost answers 403: the project must be a Midnight project,
  not a Cardano one.

### Check pages: testing dates, unreadable Midnight, and the order of the evidence (26 and 27 Nov 2026)

- A date that comes from contract version 2 says it is for VeilCore's own testing and not for
  your records, and never shows a green tick, a gold stamp or a "make a record" invite. The same
  when the site can't check the date itself and the registry says it came from version 2.
- A real record no longer shows a cross just because the site couldn't read Midnight right now:
  it shows a warning with the registry's date, and checks again on the next look.
- The examiner summary and the check page show the Bitcoin stamp and the timestamp token first
  and the Midnight date third, with what each one rests on.

### Two records are different, or a correction only changed what it says: the screen (26 Nov 2026)

- "More ways to prove" on a record: a screen to prove that two of a holder's records differ, or
  that a correction changed only some values, without showing the values. Neither has run on
  mainnet (the README's status table).

### Backups, links and downloads (26 and 27 Nov 2026)

- A lab can no longer save its backup file without a password: that file holds the key that
  signs its results.
- The backup restore drill: a test on every change that the backup file alone brings back every
  record, key, lab signature, claim and license (`docs/runbooks/backup-restore-drill.md`).
- Proving a record by link reaches the person who asked, and a reload while they check no longer
  throws a good answer away. Copying a claim link works on the first tap on an iPhone, and a
  link is never made from a wrong answer.
- The offline copy of the site is downloaded only when asked for on check pages, with Save-Data
  on, and on 2G.
- The app's home screen says a new record's public date comes when its batch is dated on
  Midnight, automatically, not "by hand for now".

### Installing, and documentation (25 to 27 Nov 2026)

- Installing the tools no longer runs other packages' install scripts, and the site says what
  "we can't read your records" rests on: the website code we publish, with a link to check it.
- New documents: the design notes on hash-based lab signatures and on hybrid encryption (neither
  built), the evidence re-stamp, and what VeilCore could be made to hand over
  (`docs/legal/lawful-requests.md`, `docs/who-could-make-you-show-a-record.md`,
  `docs/legal/token-and-custody-facts.md`). The site and docs say which features have worked on
  veilcore.org and which are built but not tried there.

## 25 Nov 2026: veilcore.org release `ffc41a9`

### Farmers' rights on seed licenses, and a selection says where it came from (25 Nov 2026)

- A seed license charges only for seed the licensee sells, never for seed farmers save or share
  unless the licensor ticks it.
- A plant picked out of someone else's seed is recorded as a selection, with where it came from,
  not as the holder's own breeding.

## 25 Nov 2026: veilcore.org release `83a2010`

### The other checkers read the pinned list too (24 Nov 2026)

- The evidence bundle's `verify.html` carries VeilCore's contracts from `deployments/*.json`.
  Its steps to date a record, and the README's and examiner summary's, name the contract's
  version and every VeilCore contract, and ask that the transaction called no other one. A
  bundle naming a contract that isn't VeilCore's gets no steps: it dates nothing.
- The CLI reads contract version 1 only: joining or finishing an address pinned as version 2
  is refused by name (`api/src/deploy-guard.ts`). Its licence, ownership, pairing and claim
  checks refuse a transaction that also calls another pinned contract. With version 1 alone,
  every transaction with one call reads as before.

### Checks that read both contracts, version 1 and version 2 (23 Nov 2026)

- Every batch-date check now takes VeilCore's pinned contract list from
  `deployments/mainnet.json`, each contract with its version, found only by its address and
  never by anything in its state (docs/contract-v2.md 3.1, rule 10). Version 2 is not pinned
  yet, so today the list is version 1 alone and every check reads as before. Adding version 2's
  addresses to that file is the only switch.
- The site's check page, the partner kit's `checkBatchAnchor` and an evidence bundle's
  `check-on-midnight.mjs` look for one call across every pinned contract (the claims contract
  counts too) and read its state with
  that contract's own decoder (version 2's reads ledger 9 bytes only). The same record on two
  contracts is two records with two dates.
- Once more than one contract is pinned, the check page says which one gave a date, in all
  five languages. With version 1 alone the line is unchanged.
- Once more than one contract is pinned, the check page also reads who could change the
  contract at the date stamp, from the state the network recorded there, and judges it against
  that contract's published key states, as the partner kit does: a state in none of them is
  refused. A version 2 date says, in all five languages, whether one key held it (not yet
  handed to the committee) or the 2-of-3 committee. With version 1 alone nothing is read and
  the page is unchanged.
- The state check (`api/src/state-check.ts`) can require a contract's published authority
  states: version 1 with one key at counter 16, or retired after the seal; version 2's are
  published with its pin. A state in none of them is refused.
- Off mainnet a check names its contract version: the test site's contracts are on
  `deployments/preprod.json`; any other test build sets `VITE_REAL_CHAIN_CONTRACT_VERSION`, or
  its check page doesn't look a date up.
- Partner kit 0.5.0 (`@veilcore/contracts`, on npm since 24 Nov 2026; the docs install it): the above, `contractVersion`, and the contract named
  in every batch verdict. Breaking: off mainnet, every check needs `contractVersion` unless the
  address is in `deployments/preprod.json`. Evidence bundles now install 0.5.0.

## 23 Nov 2026: veilcore.org release `5b830a8`

### Midnight's current client tools; evidence-bundle checks work again (23 Nov 2026)

- The site, the fee sponsor and the partner kit use Midnight's 17 November patch set:
  midnight-js 5.0.1, Compact JS 3.0.2, wallet SDK 2.0.1, ledger-v9 1.0.2 and on-chain runtime
  4.0.2 (one copy each; the committee tool's copy is the same release), zkir-v3 3.2.1. Records
  and the live contracts are unchanged. ledger-v9 1.0.2 fixes contract states that could fail to
  load after a map write; the site's version 1 decoder moves to it.
- An evidence bundle's `proof/check-on-midnight.mjs` now installs `@veilcore/contracts` 0.4.0.
  The 0.2.0 it named could not read any batch dated since Midnight's Ledger 9 fork (6 Nov), and
  every published kit looked a transaction up only by identifier while bundles give its hash, so
  the check answered "No such transaction." for every batch. 0.4.0 was published to npm
  on 23 November 2026, eleven minutes before this release was built. Holders of bundles already given out run the check
  again after `npm install --save-exact @veilcore/contracts@0.4.0` (docs/PARTNERS.md).
- The operator tool and the partner kit start the Ledger 9 proof server for preprod and preview,
  which moved to Ledger 9 on 9 and 7 November; only the local Ledger 8 chain keeps 8.1.3.
- A test that no midnight-js maintenance helper is used on the version 1 contracts outside the
  places that refuse on Ledger 9.

## 22 Nov 2026: veilcore.org release `09896b2`

### The four steps and jar photo back on How it works, and a common close on the long pages (22 Nov 2026)

- How it works opens with the four steps again (#how, as before #169: the lit step follows the
  middle of the window, nothing pins), then "Share proof, not data", then the jar photo, which
  opens as it comes into view. #169 had dropped both by mistake. All five languages.
- The photos now really open as they come into view, and the dated/asked timeline fills as it
  scrolls: the built CSS had folded the timeline into the animation shorthand, which browsers
  ignore, and the photo section's overflow made it its own scroller. Reduced motion shows them
  finished, as before.
- Home, How it works and About end the same way: "Date your first record.", the footer's links,
  then the big VeilCore wordmark at the very bottom, its letters rising in turn (the design's size and
  timing), and a small "Back to top" button after scrolling, in all five languages.
- "More than a date", "Where things stand" and "For technical readers" are the same size as
  "Where it matters".

### A check for changes this browser didn't make, and room to stop keeping recovery secrets (22 Nov 2026)

- When the app opens, it reads the contract's state once (no transaction, through the same relay)
  and compares each record this browser date stamped with what it expects: the recovery
  commitment, no move to a new key, no rotation or recovery. If anything differs, the record and
  Home say so in one calm line, with what to do under "Here's what to do", in all five languages.
  At most one read per ten minutes, kept for the tab's session. Nothing shows when nothing changed.
- Every reader of a record's or the lender's keys now accepts "no recovery secret kept here"
  (64 zeros) and never puts a dropped one back, so a later release can stop keeping recovery
  secrets in the browser without an older open tab losing anything. Nothing is removed yet.
- `docs/passkey-backup.md` now says the account copy is live on veilcore.org, and that it holds
  recovery secrets like a backup file does. Recovery is not described as theft protection.

### Keep it simple, round 2, and the full review's fixes (22 Nov 2026)

- Home and each record's page ask for less: one filled button on Home ("Go" in the paste box is
  outlined); the iPhone Home Screen steps open from "Show me how"; the spreadsheet import, "New
  phone?" and "My agreements (0)" are under Home's "More" once there are records (the agreements
  card comes back once there is one). On a new device the second "Get your records back" link is
  gone while the card above says it.
- A record's page asks for the backup once: while it is the next step, the "Save it" notice and
  "Save a fresh backup" wait. "Download evidence bundle" and "Check a report matches" are under
  Technical details; "Add the next generation" and "Cut clones from this" are one row, "Next
  generation or clones", which asks which.
- "Next batch" is now "with the next group of records"; the key date stamp after sealing is
  labelled optional, and "Go on without waiting for it" is there from the start.
- The header is by task: How it works · About · Check a record · Use it as a lab · Get my records
  back (or Your records) · Make a record. "Verify" is "Check" everywhere; "Log new" and "Start"
  are "Make a record".
- /for-labs is a page for a lab owner (what the lab gets, what changes, what it costs, how to use
  VeilCore its own way, what happens if VeilCore disappears). Opening it changes nothing; only
  "Set up your lab" gives the lab view and opens the signing key screen. Its tab says "For labs".
- "Use it your way" on the lab page, About and How it works: veilcore.org, the contracts in your
  own software, or your own copy from the open code, with what is untested said plainly.
- Getting records back: the backup file and the passkey are equal choices, the file first; "Only
  open a file or code you saved yourself" is said on the page; a file opened into an empty
  browser says when it was made and how many records it holds before anything changes.
- The backup file's password switch is on by default, and the copy is "saved somewhere else"
  rather than emailed.
- No "verified" rosette where nothing is verified: the check page shows a plain dated mark, and a
  lab's signature gets the rosette only for a real listing match.
- Parentage is findable: a row in "What works, and where", a line on the Animal lines card, and
  /partners says a check shows parentage when the holder sends a parentage claim link.
- A record's stated date starts empty, never today.
- Midnight's part is said: it dates the codes and checks the private (zero-knowledge) proofs; the
  home page no longer says "only proof codes" go on Midnight.
- The language picker is named and shows its focus; every page has a skip link; the example
  check page has a main part; tabs name About, For labs, Settings, labels, the pack and lab results.
- The home page is short (hero, three steps, who it is for, privacy, use it your way, links); what
  it carried is on How it works (each section once) and About, and an old link lands there. Both
  pages have a height in the complexity budget.
- "Use it your way" says plainly that running your own copy is possible from the open code but
  nobody outside VeilCore has done it yet, that a copy still points at veilcore.org until rebuilt
  with your own addresses, and that a self-hosting guide is being written. "Smart contracts" in
  every language, never the word for a legal contract.
- The key date stamp has one name everywhere, says it is needed before licensing, and a failure
  after sealing is calm ("Go on without waiting" first). "Verified" is kept for a listing match;
  a signature checked in this browser says "checked". The flow's band says "Make a record".

## 22 Nov 2026: veilcore.org release `67faf37`

### "Prove a fact", and "this device" on the seal screen (21 Nov 2026)

- "Prove one number" is now "Prove a fact", in all five languages: it proves a number's limit
  and also a yes/no result such as "not detected". The help, the live list, the home page's
  claims line, "Show someone", the check page and llms.txt say the same, and the home page's
  heading ("Prove one fact") and the live list now use the same name.
- The claim check page's closing line fits the claim: a number's bound keeps its line; a lab
  result's yes/no call a lab stands behind says "the result sealed in that record is “Not
  detected”"; in every other state it says the result code meets the line above, never the word.
- A record sealed with no signal says "Sealed on this device" instead of guessing phone or
  computer from the screen, which told a phone "this computer".

### A way in for labs (21 Nov 2026)

- "For labs" in the site's header (under "Menu" on a phone), on the home page's lab slide and on
  How it works. It opens /for-labs, which switches to the lab view and opens the signing key
  screen if this browser has no key yet. A browser that already holds records, or has been used
  before, is asked first: "Add lab tools? You'll see a lab view with your signing key and
  samples you receive. Your records stay as they are."
- Every app page has the view in its header ("Breeder view ▾"): Breeder, Lab or Both, one tap
  away. The footer's "change" link stays.
- On the lab's home, with no key yet, "Set up your lab's signing key" is the solid button and
  comes first. The way in says "signing key" everywhere now, as the key screen does (the site
  link, the lab home, the plant's next step and the two "set it up first" lines), not
  "signature".
- On the key screen, showing the key is your lab's is open, not folded: the email, the website
  file and the DNS TXT record, and the domain to check. Only did:web stays under "Other ways".

## 21 Nov 2026: veilcore.org release `b436aaf`

### One way back after a seal, not three (21 Nov 2026)

- Records already saved with VeilCore (the account copy counts and holds them once saved again
  and read back) skip the backup file step after sealing: in a new record, a batch of clones or
  offspring, and a spreadsheet import. If the copy can't be saved just then, the file step comes
  back. A person with no way back yet still gets one step, and Finish waits for one way back.
- That step is now the only prompt after a seal: it offers this device's lock beside the file,
  and "Keep your records safe" no longer pops up inside the flow. The recovery sheet is no
  longer pushed right after setting up where the passkey syncs: it is in Settings, and Home asks
  once, after the third record.
- The passkey button says "This device's lock", with one line: "The passcode, face or
  finger you unlock your phone with". It never says Face ID.
- The backup step no longer says the file is "the only way to prove you hold your records": it
  is one of the ways back. The same fix in the help page and the file's own warning line.
- "Get my records back": the recovery sheet is under "Other ways", with one line saying what it
  is; the printed sheet says so too.

## 21 Nov 2026: veilcore.org release `59aae05`

### Works with no signal, dated in seconds (19 Nov 2026)

- veilcore.org opens and seals records with no internet. An offline worker (`/sw.js`) keeps a
  copy of the app, checked file by file against the release list; one copy per release, pages
  always from the network first. A record sealed with no signal says "Sealed on this phone at
  05:02 (your phone's clock). Dated when it's sent." and is sent by itself when signal is back
  (Background Sync on Chrome; on iPhone, the next time VeilCore is opened). Proving and the key
  date stamp wait for signal without spending a try.
- A record's own RFC 3161 timestamp in seconds, from each timestamp authority the registry
  uses: "Timestamped 14:03:12 by freetsa.org — Midnight date follows in the next batch", checked
  in the browser, one fact per authority on the check page. Needs the registry's
  `record-timestamp-v1` (deploy the registry first).
- "Use VeilCore with no signal" on Home: add to the Home Screen, with the iPhone's separate
  storage said up front.
- The kill switch: a build with `VITE_OFFLINE=off` replaces the worker with one that removes
  itself and every copy. `/check-this-site` and `npm run check:site` check the worker. See
  `docs/offline.md`.

## 19 Nov 2026: veilcore.org release `71aeebe`

### Japanese, Spanish, German and French switched on (19 Nov 2026)

- The four translations are published: a visitor whose browser or phone asks for one of them
  gets it, with no draft banner. The picker stays on every page. The founder decided this
  after a review against native official sources, without a fluent human reviewer; the sign-off
  lines say so (`docs/translations/README.md`), and the English terms of use govern.
- New `docs/i18n-glossary.md`: one word per idea in each language, with its source.
- Spanish reads naturally in Argentina: computadora (not ordenador), completar (not rellenar),
  presionar (not pulsar), agregar (not añadir), cifrado for encrypted data.
- One term per idea: Japanese 端末, ロイヤリティ, 育成者 and 私たち; German Prüfcode, Handy and
  Inhaber; French sauvegarde (not copie de secours), détenteur (not titulaire) and the
  typographic apostrophe.
- Fixed: the bulk import screen no longer starts a Spanish or French sentence with a lowercase
  "el servidor" or "le serveur"; Spanish "Selected for" no longer reads as "selected by";
  "existed by that date" is exact in German, Spanish and French; the privacy page names the Ask
  helper in each language.
- Two more review passes by AI reviewer agents that did not write the translations (Japanese and
  Spanish; German and French; no fluent human reviewer), applied in full with
  the founder's decisions, each recorded with its source in `docs/i18n-glossary.md`:
  - "Prior possession" in plain words, never a legal term of art: Spanish "Constancia de que ya
    lo tenía a una fecha" (not posesión or tenencia), German "Früheres Vorliegen", French "vous
    déteniez déjà…"; Japanese ある日付までに保有していたこと. The authority pack and the honesty
    lines name who sealed the record instead of a bare "titular".
  - Spanish says "servidor de registros" for the registry, never a bare "registro" (which read
    as "the record" on the confirm screen), "sin crear una cuenta" for no sign-up, "afirmación"
    for a claim and "análisis" for a lab test. The pack is "Documentación de respaldo para
    REPROCANN / SEDRONAR".
  - Japanese: "second party" no longer reads as an independent 第三者, a claim or attestation
    is no longer called 証明, the batch root is no longer called a proof code, and a record is
    never "yours"; ラボ, 鍵をかける and 機種変更 throughout.
  - French: Accords for agreements, smart contract for the on-chain contract, contrat des
    preuves (not revendications), obtenteur. German: Smart Contract, Beleg for a claim,
    angegeben (not angemeldet, the variety-right application), Abfragecode.
  - The Spanish and Japanese review screens say the stage note is sealed as "Stage: …" in
    English, which it is; what is sealed is unchanged.
  - A test (`translations.test.ts`) fails if a word the reviews took out comes back, on the site
    or in the app.

## 19 Nov 2026: veilcore.org release `340b7a5`

### What a walk of the live veilcore.org found (18 Nov 2026)

- A record kept on this device only no longer says a copy of its keys goes to VeilCore in a
  locked box (Technical details, Record keys). The passkey copy says it brings back everything
  except records kept only on this device, and the restore hint says those come back only from a
  backup file.
- The backup screen says where to keep the file once, says "the file you just saved" only after
  it is saved, and shows Safari's 7-day warning only in Safari and on iPhone and iPad.
- "What works, and where": the test site no longer said to have more working. Both license cells
  say paying royalties on Midnight is offered on the test site only and hasn't yet worked end to
  end there. The home card no longer says a live license is proved from this website (that needs
  a wallet).
- The note for counsel's live list adds documents kept on the device only, proving one number
  and production chains, and says lab-signed numbers worked on the main network in a test run
  on 18 November 2026. Taken from SDK commit `b5c63e5` (`EVIDENCE_COMMIT`), since merged
  into the SDK's `main`. The README's status table lists
  lab-signed numbers as live on veilcore.org since that run, and adding a lab's result file to
  another breeder's records as built, not yet run on mainnet.
- A document's key date stamp is a plain button, "Put a date stamp on this record's key", with no
  step number. Plant pages lose the "1." and "2." too: the two never show together.
- The check page names a file once when it has the sealed file's name, says what a match will
  show "once it is dated" before there is a date, and "Nothing yet" for the date, not "Nobody".
- Home says "save and check your backup" once per record. The gallery's photos are sized by
  how wide they are drawn on a phone (they cover a frame about 46svh tall), with a 1200 wide
  copy between the 800 and the 1600. /partners has its own tab title.
- The lab result check page: a lab checking a result it signed is told so at once, from the key
  in its browser; "it is in your records" only once a record here holds it; and it says when it
  is looking in the records by itself.

## 17 Nov 2026: veilcore.org release `7307667`

### Documents kept on the device: restored, and a number proved, on veilcore.org

- 17 November 2026: a device-only grow batch restored from a backup in a second browser, with
  everything typed in it and its date checked on Midnight.
- By 17 November 2026: a number proved from a device-only document and its claim link checked.
  `DEVICE_ONLY_CLAIMS_RUN_ON_MAINNET` is on, so "what's live where" says "Yes" for it.

## 17 Nov 2026: veilcore.org release `83d3a26`

### A production chain: first run on veilcore.org

- 16 November 2026: a grow batch about a source record and a harvest lot about the batch, each
  dated on Midnight, followed from the lot's "Copy link with its chain" in a private window.
  `DOCUMENT_CHAIN_RUN_ON_MAINNET` is on, so "what's live where" says "Yes" for the chain on
  veilcore.org. A number proved from a document kept on the device only is still "built, not
  yet tried on the main network".

## 16 Nov 2026: veilcore.org release `b296bf4`

### A production chain as document records, and proving a number from a device-only document (built, not tried on a network yet)

- "Seal a document" starts with "Grow batch", "Harvest lot" or any other document. A batch or a
  lot is a document record of type `other` with its numbers sealed under one of two new forms
  (`veilcore/schema/grow-batch/v1`, `veilcore/schema/harvest-lot/v1`); its kind is read from the
  sealed schema id. The document profile, the registry and the contracts are unchanged.
- A document can be about another document. "About" entries link to the named record's check
  page, and a record's page lists its chain from the records on this device. A second button,
  "Copy link with its chain", makes a link that also carries the records it is about.
- "Prove one number" on a document kept on the device only: the holder's choice, off each time,
  with what would be published said first and "exactly" asked for twice. Nothing goes to the
  registry.
- "What's live where" has a row for each, saying "built, not yet tried"
  (`DOCUMENT_CHAIN_RUN_ON_MAINNET`, `DEVICE_ONLY_CLAIMS_RUN_ON_MAINNET` in `config/copy.ts`, off).
  In all five languages. `docs/document-chain.md`, `docs/device-only-records.md`.

## 15 Nov 2026: veilcore.org release `846108c`

### Lab signing on veilcore.org (switched on, not tried on the main network yet)

- Numbers and results a lab signs are switched on for the main network too
  (`LAB_SIGNING_ENABLED`, now `labSigningEnabledFor(NETWORK)` with an empty `LAB_SIGNING_OFF`):
  the lab's tools at `/lab/results`, the result check at `/check-lab-result`, numbers and a
  signed result added with a report, the genetic forms, and the lab-signature panel on a record.
  It ships after "Lab signatures: private unless the holder shows them" (below), and every site
  deploy already refuses a registry without `private-lab-signatures-v1`.
- "What's live where" has a row for it. Its veilcore.org cell says "Built, not yet tried on the
  main network." until one result has been signed and checked there (`LAB_SIGNING_RUN_ON_MAINNET`
  in `config/copy.ts`, off). In all five languages.
- A viability result (a sample before or after a kill step) stays on the test network only, behind
  its own switch (`VIABILITY_RESULTS_ENABLED`, off on mainnet): it was built after this switch and
  has not been reviewed for the main network. On veilcore.org the forms don't offer it, a draft of
  one is refused, and no page reads one. One signed on the test site can still arrive (in a
  restored backup, with a report, behind a claim link): the check page, the record's page, the
  report and the claim's check page each say they don't read it, and offer nothing to publish
  or prove from it. The record and its file are kept as they are and can still be downloaded.
  In all five languages.
- The README and `docs/lab-signing.md` say the same: built, switched on, not yet run on mainnet.
  The steps of the first run on veilcore.org are in `docs/lab-mainnet-test.md`.

## 14 Nov 2026: veilcore.org release `4590ba2`

### The maintenance key is live; the committee tools move to Ledger 9 (14 Nov 2026; nothing sent to mainnet)

- The site, the maintenance policy and the committee document now say what is true of the main
  contract's key: the 2-of-3 committee has not been installed, the network still accepts the key
  (the committee tool can use it on mainnet only with an explicit option after a dry run), and
  the counter was 16 on 13 November 2026. Earlier wording said maintenance needed a recompile and could not be sent.
  Replacing the authority needs no recompile.
- The committee tools (`scripts/committee`, `bboard-cli/src/launcher/committee.ts`) build, sign,
  combine and check with Ledger 9 types (`@midnightntwrk/ledger-v9` 1.0.1, installed as
  `ledger-v9-committee`). A signature made with ledger-v8 is not valid on Ledger 9; old request
  and signature files are refused. Tested against the ledger's own code from the contract as it
  stands on mainnet (24 circuits, one key, counter 16); not yet on a node.
- Sending to mainnet is off by default: it needs `--send-on-mainnet` and the record a `--dry-run`
  of the same change wrote. Every run prints each key before and after, the counter before and
  after, and that a wrong committee key is permanent.
- Practice keys are made with `keygen --practice` and a `practice-` name; the mark is covered by
  the card's proof, and every mainnet command refuses a practice card. A test network warns about
  a card that is not one.
- A new committee is sent on mainnet only with each of its three holders' confirmations: a
  signature over the dry run's check code, made offline with the stored key
  (`cli.mjs confirm`, `--confirm`). A mistyped key or a holder who cannot sign is found before
  anything is sent.
- The single key in place is refused as a committee member by `request --replace` and `submit`
  too, not only by `install`.
- A dry-run record holds its creation time and its request, is refused after 24 hours, and has
  every field worked out again and compared. It is a speed bump, not proof of a dry run.
- Before sending, the transaction (built with ledger-v9 1.0.1) must read back byte for byte in
  ledger-v9 1.0.0, the copy the wallet uses.
- `deployments/mainnet.json` records counter 16, so `npm run verify:deployment` fails if it moves.
- `docs/committee-rehearsal.md`: the steps to rehearse the change on a local network.

## 14 Nov 2026: veilcore.org release `7cf5dcf`

### "Records in evidence" claims only what is built (14 Nov 2026)

- The note for counsel (`/docs/evidence`, `bboard-ui/src/docs/EVIDENCE.md`) says what is live on
  veilcore.org, what is on the test network only and what is only in the specification. It no
  longer says a license expires on chain (the contract has no expiry), that the royalty record
  shows what is owed (it shows what each side declared), or that a third party can contest a
  record (SPEC 11.7 only; no screen). Obligations show on descendants both holders confirm, and
  the check page's choice of facts is one per record, not one per recipient.
- The text is the SDK's, from commit `329b25f` (`EVIDENCE_COMMIT` in `veilcore/docs.ts`); the
  page's "Source" link opens that commit. SPEC and INTEGRATING stay at `3196c68`. English only.

### A change undone before it is saved is saved undone (13 Nov 2026)

- A holder who changed a record and changed it back before the first save was answered had the
  change-back skipped: it matched the copy last saved, and the change still on its way wasn't
  counted. The registry kept the change while the page showed the original. A save now skips a
  row only when nothing sent above the copy last saved is still unanswered (on its way, or its
  answer lost); otherwise the row is sent again, one rev above.

### Plant, animal and microbe wording (14 Nov 2026)

- The home page's opening line, the page description, the link previews and the summary shown
  before the script runs say "plant, animal and microbial genetics", in all five languages.
- In the app, wording that applies to every kind of record no longer says plant or cultivar:
  the list heading is always "Your records", the sort is by "Name", the trust panel asks "What
  stops me from logging your material?", and the paste box says "a record". In all five
  languages. A plant's own form still says cultivar.
- The same for the rest of the shared wording: the footer and About lines and the README say
  "plant, animal and microbial genetics"; the button that opens the trust panel says "my
  material"; a first visit says "Let's log your first record"; the import page's button says
  "Go to your records"; a request to prove you hold a record no longer says "plant" when the
  record isn't on the device ("Get my records back from a backup"); and the backup check and the
  backup warning count records, not plants (an animal was counted as a plant). French says
  "matériel génétique" in the trust question; Spanish says "Registrar nuevo".
- The summary shown before the script runs and llms.txt no longer say batches are dated "every
  hour": they say "automatically", as the pages do (the rule is in `config/copy.ts`), and
  `site-mainnet.test.ts` now checks these two texts as well.

## 13 Nov 2026: veilcore.org release `faa468a`

### Two quick saves of a record keep the newer copy (13 Nov 2026)

- A save's rev was taken after its hashing finished, and hashing can finish in any order. A
  record saved as made and saved again a moment later (with its DNA pairing and its sealed
  secrets) could give the older copy the higher rev, and the registry kept that one. A
  correction made next was built on it, so the pairing and the sealed secrets were lost there.
  Saves of one kind are now sealed one at a time, in the order they start; the requests still
  go out without waiting on each other.

### Royalty payments: overdue in the open, and stablecoin pay built (8 Nov 2026)

- An accepted royalty report not paid by its due date shows as Overdue on both sides, with
  in-app reminders when a payment is due within a week. The licensor's record's public check
  page says "A royalty statement is overdue since <date>", nothing more, as the holder's word
  (needs the registry's `license-notices-v1` to `-v3`). Revoking for non-payment takes a signed notice
  of breach first and 30 days to pay (the cure period); only then is "Revoke for non-payment"
  offered. It revokes on Midnight as before, then sends the licensee a signed notice, and the
  public page says a license was revoked for non-payment. The licensee can answer with "I paid"
  or a short dispute, which the public line shows beside it. Every deadline is a UTC date. The
  public lines are worked out from the deal's signed messages and the chain, so any device, a
  cleared browser or a plain "Revoke" leaves the same public page. Every line is signed with the
  licensor's deal key; the licensee's page registers each report at the registry with its due
  date, and a notice of breach is filed only for a registered report after that date. The
  licensee's page shows every public line about their deal.
- Paying a USD royalty in USDCx or USDM on Cardano, straight from the licensee's own wallet to
  the licensor's signed address, with a CIP-20 reference; a payment found on Cardano settles
  the report without "received" (SPEC 11.10 draft, "Settled on chain"). Addresses screened
  against a bundled OFAC list first. Off everywhere unless switched on: on mainnet only by
  `STABLECOIN_PAY_ON_MAINNET` in code, on a test network only with `VITE_STABLECOIN_PAY=on` and a
  test token. A Cardano payout the page can't pay never hides the bank details and "I paid". One
  new package, @emurgo/cardano-serialization-lib-browser 17.0.0.
- The NIGHT payment check (test networks) compares with the report's amount less declared
  tax, not the payer's figure. Details: `docs/royalty-pay.md`.

### Lab results: a viability result for a sample before or after a kill step (test network only)

- A lab can sign a test for viable organisms in a sample taken before or after a kill step (a
  heat treatment, an inactivation): the batch, the stage, the kill step's method and parameters,
  what the test recovers, the portion tested, each medium with its incubation time and
  temperature, the limit of detection, whether anything was recovered and the count, the controls
  and the date sampled (SDK SPEC 11.12, "Viability", draft). A run whose positive control didn't
  grow, or whose negative control did, can't be signed.
- The batch is tied to the strain record it was made from by proof code only. An after-sample can
  name the before-sample's result; the check page takes several files at once and shows the two as
  a pair only when the same key signed both for the same batch and strain record.
- The check page, the record and the claim check say "no viable organisms recovered" with the
  method, the portion and the limit of detection, and what a test can't show. They never call a
  batch dead or sterile. A new call form, `/schemas/viability-v1.json`; the claims contract is
  unchanged. In all five languages.
- Fixes from a check by an AI reviewer agent that did not build it: a withdrawn or replaced result no longer reads as paired (the
  page says which one was withdrawn); a pair needs both tests to look for the same thing, and says
  so when the methods differ; the lab form refuses "1,000", "1.000", "0,5" and other separated
  numbers, with how to type them, instead of reading "1,000" as 1; none recovered has no count and
  reads as "< {limit of detection}", never 0, and some recovered may leave the count out
  (an enrichment test gives none: "no count reported"); the claim note says a claim doesn't show whether the
  sample was taken before or after the kill step; Japanese no longer calls that claim a proof; the
  standards are cited correctly; Spanish, German and French wording fixed.
- Fixes from the final check: a signed result whose limit of detection or count reads like a
  thousands point ("1.000", "12.500") is refused by its own check too, as in the SDK; an
  after-sample that itself replaces its before-sample no longer reads as paired in the SDK either
  (the page already said so); the pair no longer says the before-sample "also" had none recovered
  when the after-sample recovered something; what the test recovers is quoted in the pair line; a
  count unit with no count is refused instead of dropped; the number hint shows under the count
  too; a missing control choice no longer marks the positive control's name.
- Last fixes: a limit or count with any whole part but 0 and exactly three decimals ("1234.567",
  "1000.000") is refused too, as in the SDK ("0.125" stands); the claim note says a claim covers
  the result only, instead of "proves" it, in all five languages; the word check reads every lab
  string in all five languages instead of a list of keys; a result that replaces its own pair
  says so, instead of naming the same result twice.
- Lab signing stays on the test network only.

### Lab signatures: private unless the holder shows them (goes with the registry change)

- The registry is changing to keep a lab's receipts and reports about a record private: only
  the holder, the delivery's parties and the lab can read them. This site update goes with it.
- Show someone has a "Lab signatures" section under "Whether a DNA report is saved": one switch
  per lab receipt or report, "Show that … signed this on your check link", off by default. When
  the saved DNA report matches a lab report and the link carries its lab salt, showing that
  report is suggested. The choice is kept with the record's sealed copy and sent in the grant as
  `values.sharedAttestations`; ids no longer about the record are left out before sending.
- The check page reads `sharedAttestations` from `/verify`, checks each signature and
  withdrawal in the browser, keeps only those about the record, and uses them like the open
  list (the lab report line, receipt lines, the signer footer). A custody line that names no
  receipt is still shown, without the lab.
- It no longer says "No lab's receipt or lab report has been signed about this record". It says
  the holder hasn't shown any lab signatures, and that they are private unless the holder
  shows them. The DNA report lines and the claim check's "lab not identified" line say the same.
- Against a registry from before this change (every lab signature public), the site works as
  before: the grant is sent again without the field when the registry refuses it.
  In all five languages.
- `deploy:mainnet`, `deploy:test` and `deploy:prod` refuse a registry whose `/health` doesn't
  list `private-lab-signatures-v1`, so the site can't go out before the registry.
- Wording that still called a lab's signature public now says it is private unless the holder
  shows it: the note a breeder gets when a lab report arrives (plants, animals, strains; shown
  once more to those who dismissed the old one), the lab's "Sent" screen and its name help, the
  partners page, "We don't vouch for results", and the privacy page (what the server keeps;
  on veilcore.org also "What strangers can see"). Docs: privacy terms, simple flow, lab
  signing, and the partner guide. In all five languages.
- Final review fixes (12 Nov 2026):
  - The share screen says what "Whether a DNA report is saved" already shows without any
    signature shown: for each lab receipt, that a lab received a sample and whether what
    arrived matches what was sent, without the lab's name. Said under that switch, in the
    "Lab signatures" intro (which now says the delivery's sender sees them too), on the lab's
    Sent screen and in the privacy page. In all five languages.
  - The share list and the grant read every page of the holder's signatures, not only the
    first 100.
  - A lab key's genetic-fingerprint and inspection signatures can be shown too, when the
    registry marks them private.
  - A lab's signed report carries its key's proof (`x-lab-key-proof`), which the registry now
    needs for a first report on a delivery with no receipt.
  - The partner field keeps custody lines that name no receipt (`unnamedCustody`), so a seal
    mismatch is not lost when the holder hasn't shown the receipt.
  - Wording: a withdrawn lab report is "every one shown"; French "joint à cet enregistrement".

## 9 Nov 2026: veilcore.org release `ca6bf3c`

### Lab results v2: the lab's name link is salted (8 Nov 2026, test network)

- The binding a lab posts to put its name on a result no longer gives away which record it
  tested. It was a hash of the lab's key and the record's proof code; the key is in every result
  file, so anyone with a list of proof codes could match them. It now also covers a random salt
  made for each result and kept in the signed statement (SDK SPEC 11.12, `bindingSalt`). A checker
  gets the salt in the result file, or on a claim link, and still sees the lab's name.
- Results signed before this still check, without the lab's name; the check page and the
  record page say so and don't look the name up. A lab that wants its name on one signs it again.

## 9 Nov 2026: veilcore.org release `291765e`

### Dating again after the fork; licences and royalties on veilcore.org (8 Nov 2026)

- The mainnet sponsor uses proof server 9.0.1 (`proof-server-ledger9`), pinned by digest
  `sha256:90e36a14…2f37`. There is no 9.0.0 image; every place that named it now says 9.0.1.
- The scheduled anchoring job dated a batch on mainnet on its own (`B-20261108-0AF6`, block
  3370721). `SCHEDULED_ANCHORING_RUN_ON_MAINNET` is on: veilcore.org says batches are anchored
  automatically, and names no interval.
- A licence and a royalty report (sent, answered, paid, received) worked end to end on
  veilcore.org. `ROYALTIES_RUN_ON_MAINNET` is on: the home page's veilcore.org cell says "Yes",
  and that handing a licence on hasn't been tried there yet. In all five languages.

## 8 Nov 2026: veilcore.org release `e95b1ed`

### Where it came from, and real batches (7 Nov 2026)

- A plant logged as a landrace or heirloom, or as material received from a breeder, a seed
  bank or a collection, no longer needs a breeder: "Bred by" becomes "Breeder, if known",
  optional, with no "your name" placeholder. A "Where it came from" step asks for the source in
  the holder's own words, a collection or community name, the country of origin, the date
  received, and permit, SMTA, IRCC and GLIS DOI numbers, all optional. They are sealed in the
  record's notes as labelled lines (`bboard-ui/src/veilcore/origin-notes.ts`): no new sealed
  field, no new profile version, and no record hashes any differently.
- Every check page says: "The date shows the holder had this record by then. It doesn't show
  who bred it or where it came from."
- The bulk import maps a genebank passport sheet's MCPD columns by name (ACCENAME, ACCENUMB,
  GENUS, SPECIES, SAMPSTAT, COLLSRC, ORIGCTY, ACQDATE, PUID); SAMPSTAT 300 is sealed as
  "Landrace / heirloom".
- The terms of use ask nobody to register other people's traditional varieties as their own
  breeding.
- Record offspring: each young animal's sex, ID and date of birth before Save; a sire not on
  VeilCore typed in, with an optional semen code for artificial insemination. An animal's sex
  and individual ID can be corrected afterwards, as a new record that supersedes the sealed one.
- Cut clones: a lot name and size sealed in each clone's notes, and a plant tag for each clone,
  numbered on from the first. Clones of a plant logged with no breeder need none either.
- After two reviews: a repeat litter or clone cut is numbered on by name and by each child's
  own details, never "saved" as the old records; IDs and tags already on the holder's records
  are refused; each young animal can name its own dam; sex is one tap; IDs number on like tags;
  the semen code is asked only for cattle, sheep and goats; a newborn's tag correction no longer
  warns about offspring and agreements it hasn't got; the holder's own notes can't pose as an
  origin block; wild and traditional import rows never take the default breeder; MCPD codes
  show their meaning and the donor columns import; on a phone the Ask bubble stays off forms.
- All new words in English, German, Spanish, French and Japanese.

## 8 Nov 2026: veilcore.org release `978fe84`

### Midnight's Ledger 9 fork: midnight-js 5 (6 Nov 2026)

- Mainnet moved to Midnight Ledger 9 on 6 November 2026. The site, sponsor, client API,
  partner kit, CLI, VeilCore-run and committee tools move to midnight-js 5.0.0 and wallet SDK
  2.0.0, and call the same Ledger 8 contracts on a network before or after the fork. The
  contracts are not changed or recompiled.
- Contract state written by either ledger is read (`contract/src/contract-state.ts`).
- The sponsor reads and checks a transaction with the ledger that wrote it; every policy
  refusal is tested on both.
- The browser proves with zkir-v2, which proves these contracts' circuits in a Ledger 9
  transaction (zkir-v3 refuses them).
- Contract maintenance (circuit keys, authority, retirement, the committee tools) is refused
  on a network past the fork, before anything is built: midnight-js 5 cannot maintain a Ledger
  8 contract there.
- Proof server: 9.0.1 on mainnet (9.0.0 was never published), 8.1.3 on test networks until they fork.
- A switch for a notice that dating is paused (`VITE_DATING_PAUSED`), off by default, in all
  five languages.
- Lockfile review: `docs/log/ledger-9-lockfile.md`.

## 31 Oct 2026: veilcore.org release `5333214`

### Claims: prove one number from a sealed certificate, test networks (29 Oct 2026)

- A certificate's numbers can be sealed with it, under a published form (cannabinoid potency,
  seed quality), each salted under one root (SPEC 4.5). Only the form's id and the root are in
  the record.
- "Prove one number": at most or at least a bound (the number is never published), or exactly
  (it is), proved in the browser on the claims contract and paid for by the sponsor. The page
  shows what earlier claims on that number already made public.
- A claim link and its check page (`/check-claim`): the claim read from Midnight for that one
  call, compared exactly with the link, and the record dated by its own proof code.
- Not yet run on a network: needs the claims keys in the build and the claims contract in the
  site's and sponsor's settings (docs/claims-screen.md).

### Document records, test networks (29 Oct 2026)

- Seal a document (`/documents/new`): a permit, a COA, a contract, a transport document. Each
  file is hashed in the browser; only its SHA-256, name and size are sealed. Draft profile
  `veilcore/profile/document/v1` (SPEC 11.11), test networks only (`DOCUMENT_RECORDS_ENABLED`).
- A document's page: what was sealed, its date on Midnight, "Is this the same file?", and a
  check link that carries the sealed fields after the `#`. The check page (`/check-document`)
  recomputes the proof code from the link, looks up that proof code's date, and compares the
  file byte for byte. Nothing is uploaded and nothing in the link is believed.
- Test-site deploys require a registry that lists `document-profile-v1`.

### Licenses on animal and strain records (29 Oct 2026)

- An animal or a strain record can now be licensed, with terms in its own words. An animal:
  breed only; breed and collect semen or embryos; breed, collect and sell; royalty per dose,
  per offspring born or per unit sold. A strain: use only; use and subculture; use, subculture
  and make derived strains; royalty per production batch or per unit sold. A royalty on
  offspring (animals) or on derived strains (strains) works as it does for plants.
- The terms seal what the record is about (`subject`), so the licensee's page, the license
  page and the certificate use the same words without holding the record. A plant's terms carry
  no `subject`: every plant agreement already made keeps its fingerprint.
- Same transactions as a plant license; no contract change. The record summary now counts
  agreements for animals and strains too.

### Ready to switch licenses on at veilcore.org (25 Oct 2026)

- The switch is two lines: `AGREEMENTS_LIVE` (site) and `MAINNET_AGREEMENTS` (sponsor). The
  public pages in all five languages, the "What's live where" table and the crawler summary
  follow them; nothing else to edit (`docs/agreements-live.md`, "Going live").
- `deploy:mainnet` refuses to put licenses live without the sponsor, or with a sponsor that
  doesn't pay for license transactions (its `/sponsor/status` now says `agreements`).
- A practice agreement made before the switch stays marked "Practice" where agreements are real.
- The test site no longer calls licenses, lab agreements and breeder shares practice only or
  simulated: every type is made with real transactions there. The license screens dropped the
  "Simulated…" line where agreements are real.

## 25 Oct 2026: veilcore.org release `8864000`

### Licenses with royalties, on the test network (21 to 24 Oct 2026)

- Real licenses from the website on test.veilcore.org: the licensee's key is made on their own
  device, both sides read a 6-digit code aloud, the breeder issues and the licensee activates
  on chain. Switched off on veilcore.org until a final test run (`docs/agreements-test-run.md`).
- A private channel per deal: every message signed (Ed25519) and locked (AES-GCM); the registry
  relays what it can't read. Terms, royalty statements with an optional sales report, accept or
  dispute, paid and received, W3C credentials.
- Payment straight from payer to payee, through a payment partner or in NIGHT on Midnight
  (test networks only); VeilCore never holds money.
- Royalties on declared offspring; handing a license on with the breeder's approval (the new
  holder must sign the terms before the breeder can approve); a pack for lenders, checked with
  `npx veilcore-records deal`; lenders' claims on a record (`/claim`).
- A passkey copy of the backup, for a lost phone.
- Every license screen in Spanish, Japanese, German and French (drafts until signed off).

## Up to 17 Oct 2026: before release lists

Mainnet launched on 8 October 2026. Releases to veilcore.org before 18 October 2026 have no
release list in `releases/mainnet/`, so these are by date of work.

### Repository tidy (17 Oct 2026)

- README opens with what is live: both mainnet addresses, what works on veilcore.org, what is
  practice only, no audit, no users yet. Stale lines ("not deployed yet", "does not anchor
  yet", "simulated") corrected; the privacy paragraph is a short list.
- `docs/README.md` indexes the docs; dated run records moved to `docs/log/`, operator
  procedures to `docs/ops/`.
- Operator messages in the CLI, API and scripts point to the maintainer (hunter@veilcore.org).
- CONTRIBUTING rewritten for VeilCore; Code of Conduct reports go to hunter@veilcore.org; the
  empty SUPPORT.md is removed.

### Mainnet (8 Oct 2026)

- `veilcore` deployed at `a04de0a2684f3713276325649540c7278ffd07cba8b014e7489844f319a02347`
  (block 2922687; all 24 circuit keys on chain by 06:50 EDT) and `veilcore-claims` at
  `ef763eb4ad1846b716dbfa90c00560a9a943ffb4d1fc638b0707df5adefd070d` (block 2922871; maintenance
  authority retired to an empty committee in block 2922874). Both pinned in
  `api/src/deploy-guard.ts` (`5722fdb`). Details: `docs/deployment-record-revision-4.md`.
- First mainnet batch `B-20261011-FE71` anchored by hand on 11 October (Midnight block 2973563;
  our own test records) and also stamped on Bitcoin
  (blocks 971004 and 971005; `docs/bitcoin-stamp-check-11oct.md`).

### Proof server 8.1.3 (11 Oct 2026)

- Every pinned proof server image moves from 8.0.3 to `midnightntwrk/proof-server:8.1.3`
  (`sha256:0f4ab0716985eaebbe55a970348f52ff05ffd8a96631ed7232bd0c4ba02c115c`), Midnight's
  2 October security patch for GHSA-wr7g-rr4v-jmj8 and the version Midnight's support matrix
  pairs with midnight-js 4.1.1 and Compact 0.31.1. The digest is from Midnight's signed build
  manifest (key fingerprint 2D55 ACA7 93E9 495E 4288 9A35 4523 91B0 57AD D8C7), checked here.
  To check it independently: `docker pull midnightntwrk/proof-server:8.1.3` prints the same
  digest.
- The advisory concerns contracts that use a `Set` or `Map` keyed by a `Field`,
  `MerkleTreeDigest` or `JubjubPoint` as a one-time guard. VeilCore's contracts key every map
  and set by `Bytes<32>` or `Uint<64>`, and the claims contract keeps no state: not affected.

### Preprod through Blockfrost (9 Oct 2026)

- Midnight shut its own preprod indexer and RPC (`indexer.preprod.midnight.network`,
  `rpc.preprod.midnight.network`) at 22:00 UTC on 9 October 2026, as it did on mainnet on
  30 September. Preprod is now reached through Blockfrost everywhere, with its own project
  id: the CLI (`VEILCORE_BLOCKFROST_PREPROD_PROJECT_ID`, kept out of the log and the
  terminal as on mainnet), VeilCore-run (asked hidden, or the same variable), and the
  partner kit (`endpointsFor('preprod', …, { blockfrostProjectId })`, `blockfrostEndpoints`,
  `BLOCKFROST_ENV`). Breaking for kit users on preprod: a project id, or all four endpoints,
  is now required. Preview is unchanged. The faucet is Nethermind's, as before.
- Docker images pinned by digest (proof-server 8.0.3, midnight-node 0.22.3,
  indexer-standalone 4.0.1).

### Bound DNA pairing (9 Oct 2026)

- **No contract change.** `pairDna` still publishes any non-zero 32 bytes, so a raw
  report hash can be copied, even from a pending transaction, and paired to another record
  first. The clients now pair `H("veilcore:v1:dnapair", reportHash, identity, salt)`
  instead (`contract/src/pairing.ts`): it hides the report, verifies only for the
  identity inside it, and needs the report hash to make. Verifier rule 9
  (`acceptPairing`): whoever controlled this record's identity at the block's date had
  this report, or its SHA-256, by then; it does not show who controls the record now.
- **Hostile review, same day.** The verdict flags a report hash paired raw before the
  bound pairing (from the contract's history, `api/src/pairing-history.ts`) and key
  changes or recoveries of the identity since; checking without the report file is
  refused; one wording everywhere; a pairing whose confirmation failed can be found from
  its binding (CLI option 45); `checkPairing` reads the state now from the second indexer
  too; weak salts are refused; evidence files need their binding and a plain file name.
- **API and partner kit:** `pairReport` (salt saved in private state before sending),
  `pairings()`, `checkPairing` (pinned keys, second indexer, state now for rotated
  records), `commit.reportPairing`, `pairingEvidence` / `readPairingEvidence`,
  `reportHashOf`. Raw `pairDna` stays, documented as copyable. The lab example uses the
  bound pairing. Not in `@veilcore/contracts` 0.2.0.
- **CLI:** option 3 pairs a report file bound to the record and writes an evidence file;
  44 checks one (hashing the report given); 45 shows saved pairings; 43 is the raw pairing.
- **Vectors and docs:** the binding's vector in `contract/vectors/v1.json` and in the
  SDK's conformance set (SDK `1b46728`, SPEC 3.7); design.md (hashes, `pairDna`, rule 9),
  PARTNERS.md, the site's pairing paragraph and vendored docs.

### Fixes from the 8 October review (8 Oct 2026)

- **Site:** copy on what a DNA pairing shows, what the maintenance key can do, anchoring
  and privacy, with the translations; the verify page shows a grey seal unless an anchor
  is checked on chain, times in UTC; a not-found page and robots.txt; a smaller build.
  Docs vendored from veilcore-sdk `33fa929`. The translation worksheets are out of date
  and need regenerating.
- **Client checks:** every verdict's lookup compares the circuits' verifier keys with the
  pinned build (always on mainnet) and reports the maintenance authority (committee,
  threshold, counter; `authorityCounter` can require one). An optional second indexer
  must agree on call, block and state. The partner kit refuses a network name that does
  not match its indexers or address. Rule 5 has an issuer-scoped form
  (`acceptPresentationScoped`) for a caller who supplies the history since the last seal;
  the strict rule stays the default. Licence requests are built against the issuer's
  current head (`licenseRequest`). Claims check 8 refuses a mask over every described
  slot and matches `supersedes` beyond `recordId`. The package's canonical JSON refuses
  what the SDK refuses.
- **CLI:** one CLI per private-state store (`private-state.lock`); every secret it shows
  is redacted from then on. Proof server containers bind 127.0.0.1 only.
- **Partner kit:** a remote proof server is refused unless `allowRemoteProofServer`, then
  https only; credentials in endpoint URLs are kept off the terminal (`scrubTerminal`).
  These need a 0.3.0 release of `@veilcore/contracts`, not yet published; 0.2.0 on npm
  does not have them.
- **Docs:** design, partner guide, maintenance policy and deployment record match the
  above. Still open then: the mainnet authority counter to expect (not yet recorded), and
  Docker image digests (all three images were on tags; pinned by digest on 9 October).
- **Deploy tool:** Vercel CLI stays on 62.2.0 with `tar` overridden past the critical
  advisory.

### VeilCore-run, managed service v1 (6 Oct 2026)

- New folder `veilcore-run/` and `npm run managed`: VeilCore operates on chain for partners
  with no developers, through the partner kit's public exports only. Each partner's secrets
  are in their own encrypted store (scrypt N=2^17, AES-256-GCM, owner-only files, a password
  per partner), never in the operator's own private state; the chain clients run with
  in-memory private state. Every partner operation, a hash-chained audit log per partner
  with no secrets, export bundles encrypted to the partner's passphrase, printable sheets.
- Recovery secrets stay with the partner by default: one master sheet made on their own
  computer (`partner-keys`), VeilCore given only commitments.
- Exit: self, or assisted (the partner's recovery commitment replaces VeilCore's, then each
  record is rotated to a secret made in the run and sealed straight into the partner's
  bundle); resumable; the partner's own recovery (`partner-recover`, `partner-check`) is the
  required last step, and `exit-check` shows it on chain. The store is then retired and every
  operation refused; `purge` deletes the remaining secrets and the bundle files.
- After a fresh-session AI review (same day; not an audit): bundles sealed to an X25519 key derived from the
  partner's master (no passphrase typed on VeilCore's computer, no plaintext sheets there);
  pools and exit answers confirmed by a fingerprint the partner reads out; "can act" status
  from what VeilCore actually holds; audit log anchored on chain with receipts; lock before
  read; `change-password` fixed; obligation terms never on the command line.
- After the re-check: an exit reconciles with the chain before acting (a hand-over that landed
  late is done, from the bundle that holds it; a recovery replacement that landed unrecorded is
  applied, also before a self exit); `exit-cancel` for an exit that sent nothing;
  `partner-check-receipt`, with the log's raw lines in every bundle; `purge` anchors the log
  after the purge line; unusable bundle keys refused.
- `docs/MANAGED.md`; `docs/PARTNERS.md` now lists three options at launch;
  a managed-service agreement draft for counsel (now kept privately, see `docs/legal/README.md`).

### Partner integration kit (6 Oct 2026)

- New workspace `partner-kit/`: the package `@veilcore/contracts` (Apache-2.0, ESM, Node 24)
  for labs, registries, certifiers and vendors to call VeilCore's contracts from their own
  systems. `connect` (network, endpoints, a wallet and private state they supply, or
  `seedWallet` and `encryptedPrivateState`), `VeilCore.join` and `VeilCoreClaims.join`
  (mainnet: the pinned addresses only), every partner operation of both contracts, and
  checks that need no wallet (`checkPresentation`, `checkOwnership`, `checkBatchAnchor`,
  `readClaim`). Deploying, circuit keys and the maintenance authority are not exported.
- Proving keys and circuits are not shipped: they are loaded from a folder or a URL and
  every file is checked against the deployment record's fingerprints (`veilcore-keys`).
  The compiled contract code ships byte for byte as fingerprinted.
- `docs/PARTNERS.md`; three runnable examples (lab, breeder licence, claims); `npm run
  partner-check` runs all three on preprod through the public package only.

### Claims contract ready for mainnet (5 Oct 2026)

- `docs/fingerprints.md` has a second table for the claims contract, written by
  `npm run fingerprints:claims` (refuses unless the same build of the main contract still
  matches its table); `npm run fingerprints:check` checks both and writes nothing. Each
  contract's build is checked against its own table only. The claims table is not yet
  generated (the keys need proving parameters; runbook C0).
- A claims deploy off a test network is allowed only when it ends with an empty-committee
  maintenance authority, the deployment record revision is declared, and the build matches
  the committed claims fingerprints; it was refused everywhere off a test network before.
- Joining (and so reading claims from) the claims contract on mainnet accepts only
  `MAINNET_CLAIMS_ADDRESS` (empty until the deploy). CLI options 35 and 36 check the claims
  build first on mainnet; the mainnet start-up warns if the claims build does not match.
- The claims deploy prints its deploy transaction id.

### Security (round D, 4 Oct 2026: operator tooling before mainnet)

- The maintenance key and one-call secrets (recovery secret, incoming record secret,
  licence secret, presentation challenge) are never written to the local private-state
  store; they are held in memory for the call. "Finish a deploy" always asks for the key
  from paper.
- The private-state store moved from `bboard-cli/midnight-level-db` to
  `~/.veilcore/<network>/private-state` (folders 0700, files 0600). An old folder is
  detected and its live entries can be copied (without maintenance keys); the old folder
  is never changed or deleted by the CLI.
- Replacing the recovery secret checks whether it landed, and says which secrets to keep.
- Join checks the contract started from the constructor's state; on mainnet it accepts
  only the pinned address (`MAINNET_VEILCORE_ADDRESS`, empty until the deploy).
- A secret change is believed landed only on two agreeing chain reads 30 s apart; new
  menu options 41 (use a record secret you hold) and 42 (check a recovery secret).
- State-stream errors no longer crash the CLI; rule 5 refuses presentations older than an
  hour or older than their challenge; circuit names match exactly; the password is kept
  out of the environment and git runs with a minimal environment; the main contract
  retires provably (empty committee).
