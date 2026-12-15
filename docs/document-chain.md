# A production chain as document records (16 Nov 2026)

Status: live on veilcore.org. Built with unit tests and a browser test against the stand-in
registry. First run on the main network on 16 November 2026: a grow batch sealed about a source
record and a harvest lot about the batch, each dated on Midnight, and the lot's "Copy link with
its chain" followed from a private window to the top with a date on every page (`config/copy.ts`
`DOCUMENT_CHAIN_RUN_ON_MAINNET`, and the "what's live where" row). A lab report on top uses the
same link one level further and was not part of that run. Not run on the test network.

## What it is

A holder records the steps of a production run as separate records, each naming the one before:

    source record  <-  grow batch  <-  harvest lot  <-  lab report
    (a plant or        (a document)    (a document)     (a document)
     strain record)

Each is dated on its own, like any record. A third party handed the link can open each record's
page from the one after it and see each one's date.

Nothing was added to the record format, the registry, the contracts or the sponsor:

- The link is the document profile's own `about` field (`{ name, recordId? }`, up to 20, sealed
  with the record: SPEC 11.11). It already took any record id. Only the picker on "Seal a
  document" left documents out; it no longer does.
- A grow batch and a harvest lot are document records of type `other` with a field set (SPEC
  4.5) under one of two new published forms. Which kind a record is, is read back from its
  sealed schema id (`bboard-ui/src/veilcore/document-kind.ts`). No type was added: the list of
  eight is fixed.
- The lab report is an ordinary document record (type `lab-report` or `certificate-of-analysis`),
  exactly as before, with "About" set to the lot.

## The two forms

New files, new ids. Existing forms are untouched. A form is permanent once a record is sealed
under it; a change is a new file with a new version.

| Form | File | Slots | Schema id |
|---|---|---|---|
| `veilcore/schema/grow-batch/v1` | `bboard-ui/public/schemas/grow-batch-v1.json` | 0 `growBatch.plants`: plants in this batch on the record's date (whole number). 1 `growBatch.plantsInFlower`: of those, plants in the flowering stage on the record's date (whole number). 2 `growBatch.areaSquareMetres`: floor area under cultivation for this batch (m², two decimals: scale 100) | `b7457db62d31e23249459250ea7e1f1f956867abfa02e8337f46f3316cf2293f` |
| `veilcore/schema/harvest-lot/v1` | `bboard-ui/public/schemas/harvest-lot-v1.json` | 0 `harvestLot.plantsHarvested`: plants harvested into this lot (whole number). 1 `harvestLot.wetWeightGrams`: fresh weight at harvest, whole plants as cut (whole grams). 2 `harvestLot.dryWeightGrams`: dry weight of the lot as stored (whole grams) | `c2bf134ea1761c529f304b390bdc40d1ae25906c990ad0456f93b26bb7b47d62` |

Each form's title says in words what each slot is, and "the record's date" is the date written
on the record or, when none is written, the day it was sealed. The title is hashed into the
schema id, so the meaning can't be reread later. (The ids changed once, on 16 Nov, when the
titles were tightened before any record was sealed under them.)

The numbers are what the holder typed. Nobody measured them for the holder, and each form's
title says so. They are sealed so that one can be proved later ("at most 100 plants") without
showing the others (`docs/claims-screen.md`). Each range proof makes a limit public, and several
proofs about one number narrow it.

Counts and weights go in the field set and nowhere else: not in the title, not in the notes
(SPEC 4.5: a value in a field set shall not also be in the committed fields). The screen says
so; it cannot check free text.

### Units on the device

The forms don't change: area is sealed in m² with two decimals, weights in whole grams. The
screen takes other units and converts them on the device, before sealing
(`bboard-ui/src/veilcore/units.ts`):

- A unit picker beside each area or weight box: sq ft or m² for area; g, kg, lb or oz for a
  weight (a harvest lot's two weights and a discard's). It starts at sq ft and lb in US English
  and metric elsewhere, and the last choice is remembered in this browser only
  (`veilcore.units.v1`), never in a record.
- A unit typed after the number wins over the picker ("12.5 lb", "1234.5 g", "2 kg"), as a scale
  typing into the box or a copy from a tracking system gives it.
- Conversions are exact (1 ft² = 0.09290304 m², 1 lb = 453.59237 g, 1 oz = 28.349523125 g) and
  rounded once to the nearest sealed step. What will be sealed is said under the box ("Sealed as
  929.03 m²").
- A bare number in the sealed unit with more decimals than it holds ("3,4" in a grams box) is
  refused, not rounded: it is most likely another unit. Typed with its unit ("3,4 g"), it is
  rounded and shown.
- A number that could be read two ways ("1,234 kg": 1234 or 1.234) is refused, and both readings
  are said. In grams typed as grams, a single group of three is thousands, as before ("51.200").
- A limit to prove in the holder's unit rounds so the claim is never stronger than the truth:
  "at most" rounds up, "at least" rounds down (`limitInSealed`). "Prove a fact" takes its limit
  in the sealed unit today, so nothing rounds there yet.

### Fill from a file

Beside a grow batch's or a harvest lot's numbers, a small "Fill from a file" link takes the
grower's own export from their tracking system (Metrc, another seed-to-sale tool, or their own
spreadsheet), as CSV or .xlsx (`bboard-ui/src/veilcore/fill-from-file.ts`,
`components/document/FillFromFile.tsx`):

- The file is read in the browser with the lab import's reader (`bulk-import.ts readSheet`). It is
  never uploaded, kept or sealed by this step. Adding it to the record's files is a separate
  choice, off unless ticked; the screen says anyone the file is later sent to sees every row.
- Columns are found by their names in the five languages (Metrc's grid and API names among them).
  A box whose column isn't found is asked about once ("Which column is the wet weight at
  harvest?"), with "None of these". The answers are remembered in this browser for files with the
  same column names (`veilcore.fill-layouts.v1`): which column fills which box, the weight unit
  and how the file writes numbers when asked; column names only, nothing from the rows.
- Metrc's "Weight" column is the weight left now (wet weight minus waste and what was packaged).
  It is never taken as the dry weight by itself: the dry weight is asked, and the screen says
  what that column means.
- A weight carries its unit ("27,951.7 g"), or the column's name does ("Wet weight (lb)"), or a
  unit column does, or the grower says it once for the file. A bare number is never given a unit
  by guessing. The unit picker beside the box is set to it.
- Numbers are read the way the file writes them, never the way the page's language does: the same
  file seals the same grams on any page. The cells show it when a number has a comma and a point,
  or a decimal part that isn't three digits. When none does and a weight reads two ways ("27,952 g"
  is 27952 g or 27.952 g), the grower is asked once how the file writes 1,234.5, with both ways
  shown, and the answer is remembered with the columns. The check screen says which way is in use
  ("Numbers read as 1,234.5") with a way to change it, since the same columns can come the other
  way. Plant counts are read the same way.
- A second fill clears the boxes the first one set, and nobody changed since, when it has nothing
  for them, so another lot's number is never left behind. Boxes typed by hand stay.
- Several rows for one batch (one plant per row) are added up exactly and rounded once, and a
  plant count can be the number of rows for that batch (plants in flower from a Flowering list).
  Up to 20,000 rows are read, CSV or .xlsx (the lab import's caps on file size, unpacked size,
  tags and shared strings still hold); a file read only in part is never counted or added up, and
  the screen says so when picking the row and again before filling.
- Cells are shown as plain text only, cut short, with control and direction characters taken out;
  .xlsx formulas are read as their saved value. Every box stays editable after the fill, and the
  form says "Filled from <file>. Check each number before you seal."

## Sealing one

"Seal a document" (`/documents/new`) starts with three choices: **Grow batch**, **Harvest lot**,
**Any other document**. The first two are the same screen with:

- the form already chosen, and its three numbers;
- the reference field named "Batch ID" or "Lot ID" (required);
- the date;
- a site label and a variety, which go into the notes as two lines ("Site: …", "Variety: …");
- under a fold whose button names what is in it: a harvest lot's **harvest date** and **product
  form**, and a grow batch's **cultivation plan version** (below, "Details that are not counts");
- "What it's about": the source record for a batch, the batch for a lot;
- a title that defaults to the kind and the ID ("Grow batch B-0042").

### Details that are not counts (3 Dec 2026)

Status: on veilcore.org since release `c28c63f` (3 Dec 2026), with unit tests and browser tests
against the stand-in registry. Not yet run on the main network: no harvest lot or grow batch with
these details has been sealed there.

For a cultivator working toward EU GACP, which wants each lot's harvest date and form
and the plan a batch was grown under. All optional, all the holder's own statement.

| Detail | On | How it is typed | Sealed in the notes as |
|---|---|---|---|
| Harvest date | harvest lot | a date picker; refused when later than today, the day the record is sealed | `Harvest date: 2026-11-20` |
| Product form | harvest lot | dried flower, trim, fresh frozen, extract, seed, or other (then typed) | `Product form: Dried flower`, or `Product form: Other: rosin` |
| Cultivation plan version | grow batch | free text, one line, as the plan names it | `Cultivation plan version: v3` |

**Why the notes and not new numbers.** The two forms above are frozen: a form's id is the hash
of its file, and a new slot would be a new form, a new id and a new kind. A date is not a count,
and a product form or a plan version is a label nobody would prove a limit on. The notes are
already sealed, locked and committed, so nothing changes in how any record hashes, in this app,
the registry, the contracts or the SDKs, and SPEC 4.5 is untouched (no value is in both the field
set and the notes). Nothing else in the record format, registry, contracts or sponsor changed.

**How they are written** (`bboard-ui/src/veilcore/chain-details.ts`). As labelled lines at the
start of the notes, then a blank line, then what was there before (the site and variety lines
and the holder's notes), like a plant record's origin block (`origin-notes.ts`). The labels and
the listed product forms are always this English, whatever the screen's language, so every
record reads the same and a page can read them back; the screens show them in the reader's
language. A value is flattened to one line. A harvest date is sealed only as a real calendar
day. When nothing is given the notes are exactly as before, and holder's notes that would start
with one of these labels get a `Notes:` line first, so they can't pose as a sealed detail.

**The record's date and the harvest date are different things.** The record's own date is the day
it was sealed, shown on its page and checked on Midnight. The harvest date is what the holder
says; the form refuses one later than today (this device's calendar), and both pages say, beside
it, that it is the holder's statement and not the record's date.

**Where they show.**

- The record's own page and a document check page (`DocumentFacts`): each as its own line,
  taken out of the notes. A check page shows them only when they are in the fields the holder put
  in the link, the same rule as every other typed detail; the public `/verify/<id>` page never
  shows a document's fields, so it never shows these.
- The pack for the authority (REPROCANN / SEDRONAR): under each batch's and lot's name in the
  production table, in the pack's language ("Plan de cultivo: …", "Fecha de cosecha declarada:
  …", "Forma del producto: …"). The pack still picks lots by the record's date, not the harvest
  date.
- The evidence bundle: in the record's sealed notes, as sealed (its README does not list them
  apart).
- The sheet made in the browser (below) is unchanged: it stays "version 1", the same bytes for the
  same details, and doesn't carry these. The sealed notes do.

### What a batch was planted from (10 Dec 2026)

Status: built with unit tests and a browser test against the stand-in registry. Not on
veilcore.org until the next deploy, and not run on the main network.

Argentina's rules for hemp licensees (ARICCAME Res. 69/2026) ask a licensee to identify "el
origen de los Órganos de Propagación utilizados" (Anexo I art. 78), say traceability runs from the
propagation material used (Anexo I art. 48), and list, among the data kept with each lot, the
propagation material and variety used and the planting date (Anexo V arts. 4, 6 and 12). Res.
41/2026 (Anexo I art. 12.5) asks a propagation-material licensee for records that show origin.
None of this binds an association under REPROCANN: for one, these lines are a practical aid to
its production record (Res. MS 800/2021 art. 4 ter inc. h; see [argentina-rules.md](argentina-rules.md)).
The grow batch's source record already says which genetics; these say which seeds, cuttings
or seedlings, from where.

| Detail | On | How it is typed | Sealed in the notes as |
|---|---|---|---|
| Planting date | grow batch | a date picker; refused when later than today | `Planting date: 2026-08-01` |
| Planted from | grow batch | seeds, cuttings, seedlings, or other (then typed) | `Propagation material: Cuttings`, or `Propagation material: Other: tissue culture` |
| Where it came from | grow batch | free text, one line: own mother plants, or the supplier and their registration number | `Propagation material from: …` |
| Its lot number or label | grow batch | free text, one line, as on the packet, tag or delivery note | `Propagation material lot: …` |

Same rules as the details above: optional, under the same fold (its button now names them),
the holder's own statement, fixed English labels shown in the reader's language, sealed after
"Cultivation plan version" so a batch sealed before reads exactly as it did. An app from before
this change stops at the first new label and shows the block as the holder's notes, so nothing
is misread. They show on the record's page, on a document check page when the holder put the
fields in the link, and under the batch in the pack for the authority. The "Where it came from"
box is checked for what looks like a person's details, like the other typed fields.

This is not the movement record: transport guides (TAD) and plant health documents (DTV-e) stay
in the State's systems. It lets a grower show what they recorded about the material a batch
came from, with a date on Midnight. It is the grower's own statement, not proof that the
material came from there.

### License number, lot IDs used twice, and transfer documents (10 Dec 2026)

Status: built with unit tests and browser tests against the stand-in registry. Not on
veilcore.org until the next deploy, and not run on the main network.

From the same rules for hemp licensees (ARICCAME Res. 69/2026; the numbered articles are in its
Anexo I, the licensing rules, unless an annex is named). An association under REPROCANN works
under other rules ([argentina-rules.md](argentina-rules.md)), and the app says what applies to one
(13 Dec 2026):

- **License number.** Anexo V lists the license number first among the data kept with each lot
  (Anexo V art. 6), and on the lot sheet (art. 12). Both kinds get an optional "License number" box under
  their fold, sealed last in the block as `License number: …`, read back like the others, shown on
  the record's page, a check page and in the pack. A record sealed before reads exactly as it
  did; an app from before this change shows the block as the holder's notes.
- **A lot ID used twice.** Anexo V art. 5 wants each lot's ID unique, permanent and never reused
  for another lot of the same licensee, and recommends an ID made of the license, the date the
  lot was formed and the licensee's running number (its example: `LCH-000123-2026-0008`), "or any
  other equivalent structure". The lot ID box says so as a hint, never as a rule. When the ID
  typed is already on another record of the same kind in this browser (`veilcore/lot-id.ts`:
  spaces collapsed, case ignored; corrected records, records received from someone else and lab
  copies left out), a warning names that record. It is a warning, not a refusal, and nothing is
  sent: VeilCore only knows the records on this device, not every ID a licensee has used. A part
  of a split lot (`…-0008-A`, Anexo V art. 8) is a different ID.
- **A transfer document for a lot.** Anexo I art. 53 says transfer and sale documents must
  identify the lot. A harvest lot's page now offers "Seal a transfer document for this lot" under
  "Next in its chain". It opens the ordinary document form
  (`/documents/new?for=transfer&about=<lot>`) with
  the lot already under "What it's about" and the type set to a transport document (the holder can
  pick invoice instead), and a note: add the delivery note, invoice or transport guide, and check
  the document itself shows the lot ID. Nothing new is sealed: it is a document record about the
  lot, and shows in the lot's chain.
- **For an association.** Res. MS 1780/2025 sets no lot ID format, so the hint says the shape is
  only a practical choice for one. To move plant material or products for its linked patients, an
  association files a Carta de Porte through TAD (Res. 1780/2025 Anexo IV), and the transfer note
  says so; it doesn't claim that form names the lot.

None of this is the movement record or a report to anyone. Transport guides (TAD) and plant
health documents (DTV-e) stay in the State's systems, and what a licensee must keep up to date
for ARICCAME stays theirs to report. VeilCore dates the file the holder has; every line is the
holder's own statement, not proof of the facts in it.

### A lot sheet (10 Dec 2026)

Status: built with unit tests and a browser test against the stand-in registry. Not on
veilcore.org until the next deploy, and not run on the main network.

Argentina's hemp rules give a model lot sheet (ARICCAME Res. 69/2026, Anexo V art. 12, items
12.1 to 12.21; Anexo V art. 6 lists the same data to keep with each lot, and art. 7 asks that a
lot's origin and movements can be rebuilt). That model binds hemp licensees only. The pack for
the authority covers medical associations only, so a hemp licensee had no page per lot. An
association can print the sheet too: Res. 1780/2025 sets no lot sheet, so for one it is supporting
material for its production record (Res. MS 800/2021 art. 4 ter inc. h). Since 13 Dec 2026 the
sheet's intro and its printed rule line say both, and its top section is headed "Licensee or
association". A harvest lot's page now offers
"Print a lot sheet" under "Next in its chain" (`/record/<lot>/lot-sheet`, a role page; code in
`veilcore/lot-sheet.ts` and `components/authority-pack/LotSheetPage.tsx`). It reuses the pack's
paper: A4, the same print rules, and the same proof block for each record.

Item by item, from the records in this browser:

| Item | From |
|---|---|
| 12.1 to 12.5 (company name, CUIT, legal and technical people, contact) | typed when printing; never saved, never sent (people's names stay off records) |
| 12.6 license number | the lot's own line, else its grow batch's, said as the batch's |
| 12.7 lot ID | the lot's ID |
| 12.8 establishment | the lot's "Site" line, else the batch's |
| 12.10 variety | the lot's "Variety" line, else the batch's, else the name of the genetics record the batch is about, each said as such |
| 12.11, 12.12 propagation material, planting date | each grow batch's lines (#351) |
| 12.13 harvest date | the lot's line |
| 12.14, 12.16 plants harvested, fresh and dry weight | the lot's sealed numbers (fresh weight is whole plants as cut, as the form says) |
| 12.15 plants discarded | the discard records sealed about the lot, each by name and VeilCore ID, with the plants they state added up; then each grow batch's own discards (plants are discarded while growing, against the batch), named as the batch's, with a subtotal per batch, never added into the lot's (a batch can feed several lots). Each discard is counted once. When discards give only weights, the number of plants is still a line to fill in by hand |
| 12.18 analytical results | lab reports and certificates of analysis sealed about the lot, by name and VeilCore ID |
| 12.19 movements | transport documents and invoices sealed about the lot |
| 12.21 observations | the product form |
| 12.9, 12.17, 12.20 | not in a record: a line to fill in by hand (12.15 too, when no discard is recorded about the lot) |

Every link is read at its latest correction held in the browser (`veilcore/latest-version.ts`): a
lot that names a batch since corrected reads the corrected batch, and a document sealed about a
record's earlier version still counts as about it. Replaced records are never listed. When the
newest correction of a linked record isn't in the browser, the version held is known to be
replaced, so it is left out and named as replaced ("replaced by a correction, and its latest
version can't be found in this browser"), never printed as if it stood: an authority reading the
sheet sees the gap rather than a version the holder has corrected. The same wording covers a
correction deleted here before the next read, and a chain of corrections past the 20 followed.
This holds for a record reached through a lot of origin, however far up, as for a direct link; a
replaced grow batch's line under 12.12 says its planting date isn't printed. In the pack, a discard
about such a batch or lot is still listed and counted in the period's totals (the discard itself
stands; its kind of subject is read from the version held), and the batch or lot is named among the
gaps as replaced. A lot about another lot in that state stays on the "not marked combined or split
(not added)" line. The pack for the authority reads links the same way, and lists
such a record among its gaps on screen. A replaced lot has no sheet of its own: opened by its old
address, the page says the lot was replaced and links to its latest version's sheet, or, when that
version can't be found in the browser, says so and makes no sheet. A replaced record that isn't a
harvest lot gets the page's usual "not a harvest lot" notice. (12 Dec 2026)

Then each record (the lot, its batches, the genetics, the reports, documents and discards) with its ID,
proof code, check link (the record ID and proof code only), QR code and date on Midnight, worded
as the pack words them. Making the sheet looks up each record's date by its proof code; nothing
typed on the page is in any request. The sheet says, on paper, that it is the holder's own
statements with a date, that nobody checked them, that it is not an official form, and that it
replaces no document the authorities issue or ask for and reports nothing to them. It is not the
movement record (TAD, DTV-e), and it says nothing about keeping ARICCAME's information up to date.

### Combined and split lots (10 Dec 2026)

Status: built with unit tests and a browser test against the stand-in registry. Not on
veilcore.org until the next deploy, and not run on the main network.

Argentina's hemp rules let a licensee combine lots only if each lot of origin stays traceable
and the new lot gets an ID of its own (ARICCAME Res. 69/2026, Anexo I, art. 83; Anexo V, art. 9:
the documents keep the reference to every lot of origin). Splitting a lot must not lose the lot of
origin's identification (Anexo I, art. 82), and a part keeps a clear reference to the lot it came
from, usually its ID with a suffix such as `-A` or `-B` (Anexo V, art. 8). "About" already takes up to 20 records, other lots included, so the link was possible;
nothing said what the link meant. These bind hemp licensees only. Res. MS 1780/2025 sets no
procedure for combining or splitting lots, so for an association the form calls it a practical aid
and cites nothing (13 Dec 2026).

The harvest lot form's fold (now named "Harvest date, product form, license number, combined or
split") has one more choice: neither (straight from a harvest), combined from other lots, or a part
of a split lot. The lots of origin are the harvest lots picked under "What it's about" (the grow
batch can be picked too and is left out of this line). A combined lot needs at least two, a part
exactly one: until then the form says what is missing and doesn't seal. For a part, the form
offers its lot's ID with the first free suffix (`-A`, then `-B`: `veilcore/lot-id.ts splitIdFor`)
as one tap; the holder can type any ID. The lots' IDs are sealed last in the details block, filled
in from the picks, never typed: `Combined from lots: <ID>, <ID>` (up to 2,000 characters, so 20
lots fit) or `Split from lot: <ID>`. So a check page shows them even when a link to a lot can't be
followed (a lot kept on the holder's device only). They show on the record's page, a check page,
the pack and the lot sheet (item 12.7). The lot sheet lists the lots of origin with their own
check links and walks up through them, and through the lots they came from in turn, to their grow
batches for the planting lines (Anexo V, art. 7), so a part split from a combined lot still has
them. It goes at most 10 lots up and reads each lot once, so a loop of links stops. Current lots
are offered and sealed as lots of origin: a lot replaced by a correction, or kept as a copy, is
not. A lot received from another holder is (12 Dec 2026): for hemp licensees, Res. ARICCAME
69/2026, Anexo V, art. 7 expects other licensees to take part in a lot's history, so a licensee
who combines lots bought from another must be able to seal that. A received record has its own ID and proof code, sealed by the holder who received
it and dated when it was received; the registry keeps the sender's own record beside it (its ID
and proof code: `receivedFrom`, `receivedFromCommitment`). The link is sealed to the received
record, the one held here, so the step from the sender to this holder stays in the chain. The lot
sheet then names the sender's own record under item 12.7 and gives it a proof block of its own,
with its check link and date on Midnight, so the check lands on the record the sender sealed
(`veilcore/lot-sheet.ts` `originalOf`). A receipt not yet finished has no proof code of its own and
is not offered. Today a harvest lot can't be sent through VeilCore (a document has no "Send"), and
a received record carries no lot fields, so no received record reads as a harvest lot yet: this
is ready for when one does. A record sealed before reads as
it did. An app from before this change shows the block as the holder's notes.

Like every line here, this is the holder's own statement about how the lot was formed, with a
date. VeilCore doesn't check the weights add up or that the material was the same.

### The file

A document record needs at least one file. That rule is not weakened. Two ways to meet it:

1. **The holder's own batch sheet** (the default, and the better one). It dates a working
   document the holder already keeps, so the record shows more than the typed fields do.
2. **A sheet made in the browser**, for a holder with no file. Plain text, from the ID, date,
   site, variety, holder and the names under "About". It holds no count and no weight. The same
   details give the same bytes on any device and in any language
   (`document-chain.ts` `batchSheetText`: fixed labels, NFC, one line each, line feeds, UTF-8).
   It is saved to the device when made, and the holder is told to keep it: the file is needed
   for "Is this the same file?".

Which is safer: the holder's own file is stronger evidence, since it existed apart from this
app. The made sheet adds nothing the sealed fields don't already say; what it does is let a
holder with no file seal a record at all, and it can be made again from the same details if
it is lost. It is offered second, and worded as the fallback.

### Discarded plants or material (11 Dec 2026)

Status: built with unit tests and a browser test against the stand-in registry. Not on
veilcore.org until the next deploy, and not run on the main network.

What the rules say, and where:

- **Res. ARICCAME 69/2026 (hemp), Anexo V arts. 4 and 12:** the plants discarded are among the
  data a lot can be defined by, and on the lot sheet.
- **Anexo VI** (the procedure for discarded plant material): the notice before destroying goes
  to ARICCAME through TAD (art. 5); the quantity may be weighed or reasonably estimated (art. 10);
  the record made afterwards, the "acta de inutilización", names the lot of origin, the date,
  the kind of material, the quantity in grams or kilograms, the reason and the method, and is
  signed by the licensee's representative and its Responsable Técnico (art. 11); it goes to
  ARICCAME (art. 13). For routine small discards (pruning, cleaning, sorting, conditioning, lab
  samples, crop upkeep) ARICCAME may accept a simpler way: methods declared in advance, a running
  internal log ("registro interno acumulativo") and two reports a year (art. 16). That never
  covers whole lots or discards ARICCAME orders.
- **Res. ARICCAME 41/2026 (medicinal cannabis propagation material: seeds, seedlings and
  cuttings), Anexo I art. 12.7:** the licensee logs the volume, weight and lot of what is
  discarded, and keeps the actas of the INASE Res. 59/2019 procedure on file at the establishment.
- **An association under REPROCANN** (Res. MS 800/2021 art. 4 ter, as incorporated by Res. MS
  1780/2025): nothing specific on discards beyond its cultivation plan and production record
  (inc. h). Anexo VI and Res. 41/2026 don't bind it. The form's note says each of the three, by
  who it applies to (13 Dec 2026; [argentina-rules.md](argentina-rules.md)).
- Seed-to-sale systems ask for the same: a count, a weight, a reason, a method, a date.

A grow batch's and a harvest lot's page offer "Record discarded plants or material" under "Next
in its chain" (`/documents/new?for=discard&about=<batch or lot>`). It opens the ordinary document
form, about that record, with:

| Detail | How it is typed | Sealed as |
|---|---|---|
| Plants discarded, weight discarded | whole numbers; the weight in whole grams (3,4 kg is 3.400 in Spanish, 3400 in English: a decimal is refused, not rounded) | a field set under `veilcore/schema/discard/v1` (`bboard-ui/public/schemas/discard-v1.json`, schema id `4227b8836365b703729fc36d10d0e111ab514ad6a7951f0242457c29cb215add`): slot 0 `discard.plantsDiscarded`, slot 1 `discard.weightDiscardedGrams`. At least one is needed, and not all zero |
| Date discarded (required) | a date picker; refused when later than today; a warning, never a refusal, when it is before a date the holder wrote on the batch or lot (a lot's harvest date or a batch's planting date, else the date written on the record; never the day it was sealed, and no warning when none was written) | `Discard date: 2026-12-01` |
| Why (required) | free text, one line | `Reason: …` |
| What was discarded | whole plants, fresh flower, dried flower, leaves stems and trim, or other (then typed) | `Discarded material: …` |
| The weight was | weighed or estimated (Anexo VI art. 10) | `Weight: Weighed` |
| How it was destroyed | free text, one line | `Method: …` |

On this form the general "Reference number" and "Date on the document" boxes are named for the
destruction record (its number and date), and the type and issuer boxes are hidden. The link to
the batch or lot under "What it's about" can't be removed (other records can be added), and a
discard of a record kept on this device only is kept here too. The reason, method and "other"
material are checked for what looks like a person's details, like every other typed box.

The lines go at the start of the notes, fixed English, shown in the reader's language, guarded
like a batch's block (`bboard-ui/src/veilcore/discard.ts`). The record's sealed type is `other`;
that it is a discard is read from its sealed schema id, never from a typed field. It is not one of
the guided kinds on "Seal a document": its only way in is the batch's or lot's page. The file is
the holder's own record of it, such as the acta or a photo of the scale; there is no made sheet.
It shows in the batch's or lot's chain and on its own page and check page, named "Discarded
plants or material".

Not done here: VeilCore sends and reports nothing. The notice, the acta and the art. 16 reports
stay the licensee's to file with ARICCAME, and under Res. 41/2026 the actas stay on file at the
establishment. The representative's and Responsable Técnico's names stay on the acta, not in a
sealed field. The lot sheet adds up the plants discarded (item 12.15): the lot's own, and each
grow batch's as its own subtotal. The pack for the authority lists the discards dated in its
period and adds them up in its period totals (below). The lot's page adds nothing up.

### The six-monthly report: period totals in the pack (13 Dec 2026)

Status: built with unit tests and a browser test against the stand-in registry. Not on
veilcore.org until the next deploy, and not run on the main network.

What the report is. An association ("persona jurídica permitida") files a six-monthly sworn
report "que detalla la cantidad de plantas en total y en floración, cantidad de pacientes
vinculados y la variedad genética registrada utilizada", and a chromatography report per lot
(Res. MS 800/2021, art. 4 ter, "Personas jurídicas permitidas", inc. f, as incorporated by Res.
MS 1780/2025: https://www.argentina.gob.ar/normativa/nacional/norma-413121/texto). A cultivator
for third parties files the same without the patient count (its own sub-section, inc. d). Production, movements and storage are
the Responsable Técnico's cultivation plan and production record (inc. h); the patients, doses and
treatments are the Director Médico's own report (inc. g) and never VeilCore's (Ley 25.326 arts. 2
and 7; Ley 26.529 art. 2). No form or field list is published; documents go by email as PDFs.
Since Res. MS 376/2026 art. 17 the powers over these entities are delegated to SEDRONAR. ARICCAME
Res. 69/2026 (the lot sheet, discards) is the hemp licence regime, not this report.

The pack already carried the four inc. f figures and the chromatography per lot. It now also
carries, in its production record:

- each harvest lot's sealed numbers in full: plants harvested, fresh weight, dry weight;
- each discard (above) about a grow batch or harvest lot held here, in the period by the date
  discarded the holder stated (else the record's own date), as its own row with its plants and
  grams, the date discarded, what was discarded and whether it was weighed, and its own proof
  code, check link and QR code. The reason and method stay in the record;
- "Totals for the period" (`authority-pack.ts periodTotals`, `PackDocument.tsx
  PeriodTotalsBlock`): grow batches and their plants (a batch before the period that a lot names
  is not counted), original harvest lots, plants harvested, fresh and dry weight, lots combined
  from other lots, parts of split lots, discards, plants and grams discarded. **Nothing is counted
  twice:** the harvest figures add up only original lots, neither a part of a split lot nor a lot
  combined from others, read only from the lot's sealed "Combined from lots" / "Split from lot"
  line (the form refuses to seal either without it). Parts and combined lots are only counted on
  their own lines, whether their lots of origin are in the period, before it or not held here.
  The page says so in one sentence. A lot split into A-1 and A-2 and combined back into C is one
  lot harvested, two parts and one combined lot. A lot that names another harvest lot but has
  neither line (a re-harvest, or a reference to an earlier lot) is never guessed at: it is kept
  out of the weights and counted on its own line, on screen and on paper, "Lots about another
  lot, not marked combined or split (not added)". Only over the records that go
  on paper, each number over the records that state it, with "(2 of 5 VeilCore records state it)"
  when not all do; a number no record on paper states is on screen only. Worded as VeilCore's
  sums: not a figure the association declares, not an inventory, and nothing about what was
  dispensed, moved or is in stock. The signature line says "VeilCore's reference sums".
  The rows and the totals read a number the same way (at most 15 digits): a number in a row
  that is too large to add makes its total say "Too large to add", never a sum without it.
- A discard sealed more than a week after the date discarded it states is flagged as later than
  the date discarded, the way a batch or lot is flagged against its document date.

No new page and no new route: it is the same pack, under More on Home. Nothing new is typed, and
no blank lines were added for dispensations or stock: no published rule asks for them in this
report.

**FIELD-LIST-PENDING.** The official field list is not published.
`bboard-ui/src/veilcore/semiannual-fields.ts` maps each field: the five a rule names (status
`known`, with the rule's words and the part of the pack that shows it) and the ones that may be
asked (status `awaiting-field-list`: batches, lots, plants harvested, weights, combined or split
lots, discards, stock, a dispensed total). When the list arrives, set each field it names to
`known` with its words, add any field missing, and point it at the part of the pack that shows
it. Its test keeps the map honest: every field the pack shows exists in the printed pack, a field
VeilCore never holds is never shown, and anything about patients is a single count, typed,
never read from a record.

## What a link shows, and what it does not

- **`about` is the holder's statement.** It is sealed with the record, so it can't be changed
  after the record's date. Neither VeilCore nor Midnight checks it against the record it names.
- **It names a record by its ID, not by its proof code.** Nothing in the sealed fields ties
  that ID to a proof code. On a check page, which record an ID is comes from one of two places:
  the link's sender (who put the record in the link), or the registry (which reports the proof
  code it holds for an ID). Neither is a check by Midnight.
- **A chain is only as strong as each link's own date and proof code.** Each record shows prior
  possession of its own file and fields by its own date. The chain adds the holder's sealed
  statement of how they relate; it does not show that the lot came from the batch.
- **The numbers are the holder's.** A claim about one proves what was sealed, not what was true.
- **A record can't be about itself**, and a chain view that meets records naming each other
  lists each once and stops.

This limit is in the profile's version 1, which is final. A later version could add the named
record's proof code to an `about` entry; that would be a new profile, not a change to this one.

## Following a chain

### From a check link

The ordinary link ("Copy link: proves you had this file") is byte for byte what it was. On its
check page each "About" entry that names a record is now a link to that record's public check
page, `/verify/<record id>`. Without a proof code in the address that page words everything as
the registry's report and ticks nothing, and the document's page says so and says to ask the
holder for that record's own link.

**"Copy link with its chain"** is a second button, shown when the record is about something
this browser holds. Its link carries, beside the record's sealed fields:

    {"v":1,"fields":{…},"chain":[{"id":"<record id>","fields":{…}},{"id":"<record id>","code":"<proof code>"}]}

- a document in the chain comes with its own sealed fields, so its check page opens from the
  link alone;
- any other record comes with its ID and proof code, so its public check page is checked
  against that code.

Before the button, the page lists which records' details the link shows. It is the holder's
choice each time, as with any link. `chain` is outside the sealed fields. A site build from
before this reads `fields` and ignores it.

What happens when a checker follows a link:

| Target | Opens | Sent to a server |
|---|---|---|
| A document carried in the link | `/check-document#d=…` with that one record's fields after the `#`; the app hands the rest of the chain and the record ID it was named by to the next page itself (the router's state, never the address) | Nothing new. The page then asks the registry for the date by proof code (`GET /proof/<code>`), as any document check does |
| Another record with a proof code in the link | `/verify/<record id>?fp=<proof code>` | The record ID to the registry (`GET /verify/<id>`), the proof code in the page's address to the website's host, then `GET /proof/<code>` |
| A record named by ID only | `/verify/<record id>` | The record ID to the registry |

No sealed field is in any of those requests. A test opens the link's target with every request
refused and reads the record from the fragment alone.

A page opened from another record's page says so: "which names it as record …. Nothing in the
link ties that ID to this record's proof code." It says so only when the app itself navigated
there from a page it had read; nothing typed into an address makes it appear. (A link out
opened in a new tab shows the record alone, without the rest of the chain.) It offers one more link, to
`/verify/<id>?fp=<the proof code recomputed here>`, which asks the registry whether it holds
that proof code for that ID, and says what that sends.

### What the public check page shows for each kind of target

- **A plant, animal or strain record:** what its holder chose to show, its proof code, the
  batch it is in (checked in the browser against the proof code in the link) and the batch's
  date, looked up on Midnight when an indexer answers and otherwise worded as the registry's
  report.
- **A document the registry holds locked:** that a document with that ID exists, its proof
  code, its batch and date. Never its fields: the registry can't read them.
- **A document kept on the holder's device only:** the same. The registry holds its ID, proof
  code and key binding, which is what that page needs. Its date comes from the batch its proof
  code is in, as for any record.

### On the holder's own device

A record's page has "Its chain, on this device": **What this is about** (up) and **Records
about this one** (down), nearest first. It is worked out from the records this browser holds
(`document-chain.ts` `upstreamOf`, `downstreamOf`), including records kept on this device only.
No request is made for it. A record held elsewhere is not listed; a named record this browser
doesn't hold is listed by the name sealed with the link, marked "not on this device".

## Limits

- A document names at most 20 records.
- A chain view follows at most 32 links in one direction; a link's chain carries at most 40
  records, and a link is at most 600,000 characters after `#d=`. A longer one is not made (the
  holder is told to send each record's own link) and is refused whole when opened.
- **A record that names a record kept on this device only must be kept on this device only
  too.** What a record is about is sealed into its locked copy, which an ordinary record sends
  to the registry; the named record's title and ID would go with it. So everything downstream
  of a device-only record is device-only. Enforced where a record is made, queued, sent and
  restored (`device-only-records.md`, "Named by another record"); the picker shows such a
  record as unavailable and says why.
- A link with its chain shows every carried document's sealed fields to whoever has it.
- A link with its chain carries the sealed fields of every document in the chain, the ones
  kept on this device only included, whichever record the link is copied from. The warning
  before the button marks those records and says that copying the link hands what was typed
  into them to whoever receives it. An ordinary link carries a named record's name and ID,
  as sealed in "About".
- No corrections of `about` yet: a wrong link is fixed by sealing the record again.
- On the holder's own page, an "About" link opens `/verify/<id>`, which asks the registry about
  that ID from the holder's address. The page says so beside the links. For a record kept on
  this device only it is one more thing the registry learns: that this browser looked it up.
- The registry's `/verify/<id>` answer for a document says "a document", not which kind.
- The screen can't stop a count being typed into a title or notes.

## How it was tested

- `bboard-ui/src/veilcore/document-chain.test.ts`: the two schema ids, pinned and distinct from
  every other form's; the forms offered for a certificate's numbers unchanged; the kind read
  from the sealed schema id; a document about a document accepted by the profile as it stands,
  and a record about itself refused; the chain view up and down, with a record not held, with
  records that name each other, and with a record kept on this device only (and no request
  made); the ordinary link byte for byte as before; the link with its chain read back, read by
  the old rules, and followed with every request refused; a malformed chain entry dropped; the
  made sheet's exact bytes.
- `bboard-ui/src/veilcore/device-only-about.test.ts`: an ordinary record naming a device-only
  one is refused when sealed, when made, by the last gate before a save, by the send queue and
  on a restore, with nothing of it sent.
- `bboard-ui/src/veilcore/device-only-claims.test.ts`: see `device-only-records.md`.
- `bboard-ui/src/veilcore/chain-details.test.ts`: the details sealed into the notes and read
  back, a harvest date that is not a real day or is after the sealing day refused, holder notes
  that can't pose as a block, the forms' slots unchanged, the product forms in five languages, and
  the lines in the pack.
- `bboard-ui/e2e/document-chain.spec.ts` (a real browser against the stand-in registry): a
  source record, a grow batch about it kept on the device only with a made sheet and a plan
  version, a harvest lot about the batch with a harvest date (a later one refused first) and a
  product form, both read back on the record page and the stranger's check page, a lab report
  about the lot; the chain view; then the lab report's link with
  its chain opened in a browser with nothing in it, followed to the top, with each page's date
  line; and what the registry was sent for the batch.
- `bboard-ui/src/i18n/copy-truth.test.ts`: the "what's live where" rows and the sentences that
  say what a link is worth, in five languages.

Not tested here: a real registry, a real network, and the main network.
