# A sample number for a lab's own form

**In one sentence:** when you send a sample to a lab that doesn't use VeilCore, VeilCore gives you a
fresh number to write on the lab's usual form instead of your plant's name, and when the report comes
back it reminds you and saves it to the right record.

Status: built, not deployed, so not live on veilcore.org.

## Why

Almost every DNA lab today has its own submission form and doesn't use VeilCore. Growers distrust
labs that keep a named database of everyone's cultivars. The lab needs a sample name, not the strain
name: labs already take any name. So the cheapest privacy there is: the lab gets a number, and only
the grower's app knows which record it belongs to. This is how workplace drug tests and biobanks
already work (the specimen goes with a number; the name stays on a copy the lab never gets), and how
consumer DNA kits work (a kit code, the name kept by the company, never by the lab).

## What the grower does

1. On the plant's page, the next step "Get a DNA report" has **Get a sample number**. Type the lab's
   name if you like (only you see it) and tap **Make my sample number**.
2. Write the number (for example `48271-95306`) where the lab's form asks for the sample's name or ID,
   and in any strain or variety box. Fill in the rest as usual. A form that won't take the dash can
   take `4827195306`. For an animal, a parentage lab may still need the registration number.
3. Send the sample as usual.
4. The plant's next step now reads "Waiting for the DNA report", and Home lists the sample with a
   **Save its report** button. When the lab's email comes, tap it and pick the file. The screen says
   which sample it is for; with more than one out, you pick.

Nothing else changes. A lab that does use VeilCore still gets a code ("Lab uses VeilCore? Send it a
code instead", and the list's **Send it to a lab or breeder** row).

## Why it is built this way

- **Random, fresh every time, never worked out from the record.** Ten random digits from the
  browser's secure random source, never one this holder has used. Two numbers say nothing about each
  other, so a lab, or two labs comparing notes, can't tell from the numbers that two samples are one
  plant. Ten digits is the same format a VeilCore lab already gets, so labs and growers see one kind
  of number, and the same spacing rules apply (`asSentNumber`).
- **No check digit.** A grower has only a handful of numbers out of ten billion, so a mistyped
  number almost never matches another of theirs; it just doesn't match. Keeping one format beat
  adding a digit.
- **Kept where nothing else can read it.** The number and the lab's name go into the record's locked
  copy, which VeilCore's server stores but can't open (the same two fields a VeilCore delivery's
  number uses: `sampleNumbers` and `sentTo`). Nothing is sent to the lab, and no delivery is made.
  The number comes back with a backup, is found by search, and is left out of every file you hand on.
- **Shown only once it is kept.** A number shown and then lost may already be on a lab's form, and
  nobody could match the report. So the number appears only after VeilCore has the locked copy with it
  (or it waits for the backup, or, for a record saved before locking, in this browser beside it).
- **An answer is added, never a change.** When a report is saved for a sample, a second entry is
  added that says so. Nothing is renamed, so a merge with an older copy can't make an answered sample
  wait again.
- **Home stops reminding after 120 days.** A lab takes weeks; a sample never sent would remind
  forever. The number stays on the record, so a late report still finds it.

## What the lab still learns, said on the screen

The lab still knows the sample came from you (your account, payment and return address), and the DNA
itself can show what it is or match it to other samples of the same plant. The number keeps the lab
from learning which of your records it is. If you later show someone the report, the report shows its
number.

## Keys

`OWN-<time made, base 36>-<8 random hex>`, and `<that key>-D<time the report was saved>` for the
answer. Both are only in the record's locked copy (`api-store.ts SEALED_ONLY`) and never sent as a
transfer id. Helpers: `veilcore/sample-number.ts` (`ownFormKey`, `ownFormSamplesOf`,
`openOwnFormSamples`); store: `veilcore/records.ts` (`makeOwnFormSample`, `nameOwnFormSample`,
`markOwnFormAnswered`, `removeOwnFormSample`); screen: `components/OwnFormSample.tsx`.

## Not solved here

- **Reading the report.** The app doesn't read the report file yet to check it names the sample (or
  another plant's). That is the next piece: it needs a PDF reader that runs on the device.
- **A lab that uses VeilCore** still gets the record's ID and proof code with a delivery, so it can
  tell two samples of one record apart. Fixing that needs a fresh proof code per delivery, which
  changes the registry and the spec.
- **Device-only plants** don't offer it yet: their page has no lab sending.
- **No native speaker** has read the new sentences in German, Spanish, French or Japanese.
