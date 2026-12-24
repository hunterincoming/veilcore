# Strain and line records (22 Oct 2026; version 1 final 3 Nov 2026)

**In one line:** a lab, a culture collection or a breeder can log one microbial strain, cell
line or insect line, with its deposit numbers and parent strains, and tie a DNA report to it,
dated, using everything plant records already use.

**Final, on every network.** The profile `veilcore/profile/strain/v1` (SPEC section 11.9) was
marked final on 3 November 2026 with no field changed, and "Microbes and cell lines" is offered
on veilcore.org too (`STRAIN_RECORDS_ENABLED` in `bboard-ui/src/config/network.ts`). The first
one sealed there, a yeast strain made for testing through a lab's intake link, was dated on
26 November 2026 (its key stamp in block 3626914). Any change
to its fields is a new profile, v2. Every deploy refuses a registry whose `/health` doesn't
list `strain-profile-v1` (`scripts/registry-features.mjs`).

## Why one record type for all of these

A culture collection, a cell bank and an insect-rearing facility all record the same things:
what it is, what it's called, where copies are deposited, how it was made, which generation,
and what it came from. A new record type per organism would never become a standard. So one
profile, with a "kind" field:

bacterium, archaeon, yeast, filamentous fungus (mold, mushroom), microalga, protist, virus or
phage, cell line, insect line, something else.

## What a record holds

| Field | Plain words | Needed? |
|---|---|---|
| Kind | from the list above | yes (defaults to bacterium) |
| Species | e.g. "Saccharomyces cerevisiae" | yes |
| Strain name | | a name or a designation |
| Designation | the holder's own code, as in their lab book | a name or a designation |
| Deposit numbers | culture collection or patent deposit numbers, as the collection writes them, up to 8 | no |
| How it was made | wild isolate, neutron beam, heavy-ion beam, UV, chemical, adaptive evolution, cross, fusion, editing, subculture, or the holder's own words | no |
| Generation or passage | M2, P5, F3, as the holder writes it | no |
| Made or isolated on | as the holder states it | no |
| Parent strains | up to two: a logged strain (linked), or a name and deposit number typed in | no |
| Made or isolated by | | yes |
| Notes, photos | photos are fingerprinted on the device, never uploaded | no |

Ion and neutron beam irradiation are in the list on purpose: quantum-beam breeding is in real
use in Japan, including for brewing yeasts (RIKEN's heavy-ion beam work, for example).

## How it is sealed

Exactly as a plant or an animal: the same date stamp, nonce, key and backup. The fingerprint
rules don't change. The profile only says which fields go in and in what form, and a value in
any other form is refused, never tidied. The site (`bboard-ui/src/veilcore/strain-profile.ts`)
and the registry (`lineage/strain-profile.mjs`) check this against the same vectors,
`contract/vectors/strain-v1.json`, made by `contract/scripts/strain-vectors.mjs` with no
checker's code.

Inside the app a strain keeps the shared record shape: name in `strainName`, maker in
`bredBy`, date in `dateCreated`, species in `taxon`, designation in `refId`, method in
`breedingMethod`, a parent's deposit number in its `individualId`, and `strain` for kind,
deposits and generation.

## What works for a strain

- Logging it (the first screen's third choice), the "Is this right?" screen, sealing, the key's
  date stamp, the backup.
- Saving a DNA report (for a strain usually a genome sequence or a typing result) and dating it.
- Parent strains, linked to their own records when logged here.
- Labs: lab codes, signed receipts, signed reports; the offer a lab receives names the kind and
  species. The reference, deposits and generation go only when the holder
  sends names: on for a breeder or buyer, off for a lab. The parents never go.
- Show someone: the parent strains with their deposit numbers under "Parent strains", the
  method under "How it was made", the maker under "Made or isolated by". The check page says
  "strain" throughout.
- The certificate, corrections, the evidence bundle (its verify.html and examiner summary label
  a strain's fields), the envelope export.

## Licensing (from 29 Oct 2026)

A strain license turns on use, subculture and derived strains, not on cuttings or seed, so it
has its own terms: use only (no subculturing or passing it on); use and subculture for their
own production; use, subculture and make derived strains; or a full transfer. A royalty is
charged per production batch or per unit sold, and a royalty on derived strains rides on
strains later logged with it as a parent, both holders confirming. No distribution to third
parties, credit in publications and what happens to remaining stock go in the additional
terms. These are the questions a culture collection's material transfer agreement answers;
VeilCore records what the parties agreed and when, and is not one. The terms seal
`subject: "strain"`, so both sides' pages use these words.

## What doesn't, yet, and why

- **Next stage.** A derived strain is logged as a new strain with its parent linked.
- **Claims (SPEC 4.5).** Same reason as animals: the questions asked of a strain's DNA are
  identity and relatedness, answered by a lab's report, not a count of differing values.
- **Bulk import.** Rows import as plants or animals only.

## What it does not establish

A strain record shows a description of a strain existed by a date. It is **not a deposit**: it
does not replace depositing the strain with a recognised depositary, which is what patent
procedure relies on for microorganisms. A deposit number in the record is the holder's
statement until the depositary confirms it. It doesn't show a culture is viable, pure, or the
strain described; a DNA report tied to it, and a lab's signed report, are how that gets
checked.

## Translations

The form and every strain sentence are in English, Japanese, Spanish, German and French. The
non-English text is machine-assisted and was reviewed against native official sources
(`docs/i18n-glossary.md`). `src/i18n/strain-words.test.ts` checks that no
strain sentence says plant, cultivar, variety or "bred" in any language.
