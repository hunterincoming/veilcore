// The record app in English: the pack for the authority (veilcore/authority-pack.ts,
// components/authority-pack). Spanish is the language most packs are made in; this is the source
// text the translations follow key by key. Source text; see log.ts.
//
// "Record" here always says whose: a "VeilCore record" (or its "VeilCore ID") is one sealed in
// this app; a "registration number" is a national register's. Read by an authority, a bare
// "not in the record" would sound like "the variety isn't registered".
// SPDX-License-Identifier: Apache-2.0

export const pack = {
  // components/flow/AppHome.tsx: the way in.
  'app.pack.home': 'Pack for REPROCANN / SEDRONAR',
  // Under More on Home: the same pack, without naming Argentina's authorities (AppHome.tsx).
  'app.pack.more': 'Pack for an authority',
  // components/authority-pack/AuthorityPackPage.tsx: the form.
  'app.pack.title': 'Pack for REPROCANN / SEDRONAR',
  'app.pack.intro':
    'For a medical-cannabis association in Argentina. It lays out what your VeilCore records show for a period, as supporting material for the six-monthly statement and the production record, says what is missing, and gives each VeilCore record’s check link. You check it, sign it and send it yourself.',
  'app.pack.form.period': 'Period',
  'app.pack.form.periodSix': 'Last six months',
  'app.pack.form.periodPermit': 'Permit year',
  'app.pack.form.periodOther': 'Other dates',
  'app.pack.form.permitStart': 'Permit start date',
  'app.pack.form.from': 'From',
  'app.pack.form.to': 'To',
  'app.pack.form.badPeriod': 'Choose a start date on or before the end date.',
  'app.pack.form.association': 'Association’s name',
  'app.pack.form.preparedBy': 'Prepared by',
  'app.pack.form.countsTitle': 'Plants',
  'app.pack.form.countsHelp':
    'Type the figures you declare. The sums below are a hint only: a sum of sealed grow batches is not an inventory.',
  'app.pack.form.sumsPlants':
    'Your grow batches with a document date in this period add up to {plants} plants (batches with this count: {counted} of {batches}).',
  'app.pack.form.sumsFlower':
    'They add up to {inFlower} plants in flower (batches with this count: {counted} of {batches}).',
  'app.pack.form.sumsNone': 'No grow batch with a document date in this period has sealed plant counts.',
  'app.pack.form.plants': 'Total plants',
  'app.pack.form.inFlower': 'Plants in flower',
  'app.pack.form.patients': 'Number of linked patients',
  'app.pack.form.patientsHelp':
    'A number only, never names. It is used to draw this pack and nothing else: it is not saved, and it is not sent to VeilCore or anyone else.',
  'app.pack.form.badNumber': 'Type a whole number, or leave it empty.',
  'app.pack.form.lang': 'Language of the pack',
  'app.pack.form.make': 'Make the pack',
  'app.pack.form.making': 'Looking up each VeilCore record’s date…',
  'app.pack.form.print': 'Print or save as PDF',
  'app.pack.form.printHelp': 'In the print window, choose “Save as PDF” and A4 paper.',
  'app.pack.form.linksWarn':
    'These links show each record’s sealed details to whoever opens the PDF, including the grow site if you sealed it. If that isn’t needed, choose “Record ID and proof code only”. Records: {list}.',
  'app.pack.form.linksLocal': 'Some are kept on this device only. Sending the pack is how their details leave it.',
  'app.pack.form.none': 'No grow batch or harvest lot in this browser has a document date in this period.',
  'app.pack.form.failed': 'The pack couldn’t be made: {reason}',
  // The pack itself.
  'app.pack.doc.title': 'Supporting material for the six-monthly report and production record',
  'app.pack.doc.sub': 'Made from the association’s own VeilCore records.',
  'app.pack.doc.notFormShort': 'Not an official form.',
  'app.pack.doc.rules':
    'For the six-monthly sworn statement and the chromatography report per lot (Res. MS 800/2021, art. 4 ter, sub-section “Personas jurídicas permitidas”, item f, as incorporated by Res. MS 1780/2025), and for the production record of the cultivation plan (same sub-section, item h). Powers delegated to SEDRONAR by Res. MS 376/2026, art. 17.',
  'app.pack.doc.association': 'Association: {name}',
  'app.pack.doc.preparedBy': 'Prepared by: {name}',
  'app.pack.doc.period': 'Period: {from} to {to}',
  'app.pack.doc.made': 'Made on {at} from {records} in this browser.',
  'app.pack.doc.records.one': 'one VeilCore record',
  'app.pack.doc.records.other': '{count} VeilCore records',
  'app.pack.doc.pageOf': 'page {page} of {pages}',
  'app.pack.doc.gapsTitle': 'Internal list before sending (not printed)',
  'app.pack.doc.gapsNone': 'Nothing missing that these VeilCore records show.',
  'app.pack.doc.variety': '1. Registered variety used',
  'app.pack.doc.varietyHelp':
    'The plants or strains the grow batches name. The registration number is the one the association wrote: sealed in its VeilCore record, or completed by hand on this sheet; nobody checked it against the register.',
  'app.pack.doc.col.variety': 'Variety',
  'app.pack.doc.col.registration': 'Registration number',
  'app.pack.doc.col.record': 'VeilCore ID',
  'app.pack.doc.regNone': 'No number given in VeilCore',
  'app.pack.doc.regPending': 'Applied for, not registered yet ({file})',
  'app.pack.doc.regStated': 'As stated by the association: {text}',
  'app.pack.doc.varietyNone': 'The grow batches in these VeilCore records name no source record.',
  'app.pack.doc.sourceMissing': '{name} (VeilCore ID {id}): named by a grow batch, not in this browser.',
  'app.pack.doc.plants': '2. Plants',
  'app.pack.doc.plantsTotal': 'Total plants',
  'app.pack.doc.plantsFlower': 'Plants in flower',
  'app.pack.doc.notGiven': 'Not given',
  'app.pack.doc.typed': 'As declared by the officer when making this pack. Not taken from a sealed VeilCore record.',
  'app.pack.doc.sums':
    'VeilCore’s own sum, for reference: the grow batches printed in this pack add up to {plants} plants and {inFlower} in flower. It is arithmetic over these records, not a figure the association declares, and a sum of batches is not an inventory.',
  'app.pack.doc.patients': '3. Linked patients',
  'app.pack.doc.patientsNote':
    'A number only, typed by the officer when making this pack. It is not in any VeilCore record, and it was not sent to VeilCore.',
  'app.pack.doc.production': '4. Production record',
  'app.pack.doc.productionHelp':
    'Each step is a VeilCore record sealed by the association, naming the one before it. That link is the holder’s own statement: nobody checks it against the VeilCore record it names.',
  'app.pack.doc.col.step': 'Step',
  'app.pack.doc.col.name': 'Name and VeilCore ID',
  'app.pack.doc.col.date': 'Dates',
  'app.pack.doc.col.figures': 'Figures (as sealed)',
  'app.pack.doc.col.about': 'About',
  'app.pack.doc.outside': 'Document date before this period: a harvest lot in the period is about it.',
  'app.pack.doc.batchFigures': '{plants} plants, {inFlower} in flower',
  'app.pack.doc.batchNoFigures': 'No counts sealed',
  'app.pack.doc.lotFigures': '{plants} plants harvested',
  'app.pack.doc.plan': 'Cultivation plan: {plan}',
  'app.pack.doc.harvested': 'Harvest date, as stated: {date}',
  'app.pack.doc.form': 'Product form: {form}',
  'app.pack.doc.planted': 'Planting date, as stated: {date}',
  'app.pack.doc.material': 'Planted from: {material}',
  'app.pack.doc.materialFrom': 'Planting material from: {from}',
  'app.pack.doc.materialLot': 'Planting material lot or label: {lot}',
  'app.pack.doc.license': 'License number: {license}',
  'app.pack.doc.chromatography': '5. Chromatography report per harvest lot',
  'app.pack.doc.chromatographyHelp':
    'A lab report or certificate of analysis sealed as a VeilCore record about the lot. Its numbers are shown only when a laboratory’s signature on them checks and the lab is identified.',
  'app.pack.doc.lot': 'Lot {lot}',
  'app.pack.doc.labSigned': 'Result signed by a laboratory. {signer}',
  'app.pack.doc.document':
    'Sealed document: “{title}”. The report is the laboratory’s file; what it says is in that file, not in this pack.',
  'app.pack.doc.labUnnamed':
    'A lab signature is kept with it, but no laboratory is identified behind it here, so its numbers are not shown.',
  'app.pack.doc.missing': 'No chromatography report about this lot is sealed in VeilCore.',
  'app.pack.doc.proofs': '6. Proof codes, check links and dates',
  'app.pack.doc.proofsHelp':
    'Anyone can open each check link for free, with no account. A VeilCore record shows prior possession of its file and details by its date. It does not show that what it says is true.',
  'app.pack.doc.recordId': 'VeilCore ID {id}',
  'app.pack.doc.proofCode': 'Proof code',
  'app.pack.doc.checkLink': 'Check link',
  'app.pack.doc.onPaper':
    'On paper: scan the QR code, or open {site}/verify and enter VeilCore ID {id} and the proof code above.',
  'app.pack.doc.noLink': 'No check link: this VeilCore record isn’t sealed yet.',
  'app.pack.doc.local': 'Kept on the association’s device only.',
  'app.pack.doc.dateRests': 'What the date rests on',
  'app.pack.role.source': 'Source',
  'app.pack.role.grow-batch': 'Grow batch',
  'app.pack.role.harvest-lot': 'Harvest lot',
  'app.pack.role.report': 'Lab report',
  'app.pack.doc.notForm':
    'This document is not an official form and does not replace the six-monthly report made as a sworn statement: it is supporting material. VeilCore is not linked to the Ministerio de Salud, REPROCANN or SEDRONAR, and submits nothing on the association’s behalf. The association checks it, signs it and sends it itself.',
  'app.pack.doc.handover':
    'Made from the VeilCore records in this browser only. VeilCore records sealed on another officer’s device are in it only once restored here from that officer’s backup.',
  'app.pack.doc.signSign': 'Signature',
  'app.pack.doc.signName': 'Name in print',
  'app.pack.doc.signRole': 'Capacity (legal representative / Technical Manager)',
  'app.pack.doc.signDate': 'Date',
  // What each date rests on (authority-pack.ts dateLines).
  'app.pack.date.unsealed': 'Not sealed, so nothing dates it.',
  'app.pack.date.none': 'Not dated on any network yet.',
  'app.pack.date.unchecked': 'The date couldn’t be checked when the pack was made. Make the pack again in a minute.',
  'app.pack.date.pending':
    'In a batch. When the pack was made, this browser had no usable Midnight transaction for the batch.',
  'app.pack.date.test': ' A test network: practice data, not a real date.',
  'app.pack.date.checked':
    'On {where}: checked by this browser when the pack was made. The batch root is in transaction {tx}, block {block}, {at}.{test}',
  'app.pack.date.failed':
    'On {where}: not confirmed. This browser looked the transaction up and it did not match what VeilCore’s registry reports. Don’t rely on that date; the check link shows why.',
  'app.pack.date.reported':
    'On {where}: {date}, as VeilCore’s registry reports it. Not checked by this browser; the check link looks it up.{test}',
  'app.pack.date.noTime': 'time not given',
  'app.pack.date.bitcoin':
    'Bitcoin: VeilCore’s registry reports the batch root in Bitcoin block {block}, at {at}. Check it with the batch’s OpenTimestamps file.',
  'app.pack.date.bitcoinPending': 'Bitcoin: stamp pending, not yet in a Bitcoin block.',
  'app.pack.date.tsa':
    'RFC 3161: the batch root carries a timestamp from {tsa}, at {at} as the token states. The token checked against the batch root in this browser; this VeilCore record’s inclusion proof links it to that root.',
  'app.pack.date.tsaUnnamed': 'a timestamp authority',
  'app.pack.date.tsaNotCompared':
    'This timestamp wasn’t compared with the Midnight date, because this browser couldn’t check that date. Once the Midnight or Bitcoin date is checked, rely on it: a timestamp can’t make the record’s date earlier.',
  'app.pack.date.tsaDisagree':
    'The dates disagree: this timestamp is more than 24 hours before the Midnight date this browser checked ({at}). Rely on the Midnight date: a timestamp can’t make the record’s date earlier. A batch is sometimes dated on Midnight or Bitcoin days late, so this alone doesn’t show the timestamp is wrong.',
  'app.pack.date.tsaQualified':
    'VeilCore’s registry states that authority is qualified under {scheme}. Check the trusted list yourself before relying on that.',
  // The gaps, at the top of the pack.
  'app.pack.gap.chromatography': 'Lot {lot}: no chromatography report.',
  'app.pack.gap.registration': '{name}: no variety registration number was given.',
  'app.pack.gap.source': '{name}: a grow batch names it, but it isn’t in this browser.',
  'app.pack.gap.replaced':
    '{name}: replaced by a correction, and its latest version can’t be found in this browser, so the pack leaves it out.',
  'app.pack.gap.noBatches': 'No grow batch has a document date in this period.',
  'app.pack.gap.noLots': 'No harvest lot has a document date in this period.',
  'app.pack.gap.plants': 'Total plants: not given.',
  'app.pack.gap.inFlower': 'Plants in flower: not given.',
  'app.pack.gap.plantsPartial.one': 'One grow batch in the period has no sealed plant count.',
  'app.pack.gap.plantsPartial.other': '{count} grow batches in the period have no sealed plant count.',
  'app.pack.gap.inFlowerPartial.one': 'One grow batch in the period has no sealed count of plants in flower.',
  'app.pack.gap.inFlowerPartial.other': '{count} grow batches in the period have no sealed count of plants in flower.',
  'app.pack.gap.patients': 'Number of linked patients: not given.',
  'app.pack.gap.undated.one': 'One VeilCore record has no Midnight date in this pack.',
  'app.pack.gap.undated.other': '{count} VeilCore records have no Midnight date in this pack.',
  'app.pack.gap.unchecked.one':
    'One date is VeilCore’s registry’s report, not checked on Midnight’s main network by this browser.',
  'app.pack.gap.unchecked.other':
    '{count} dates are VeilCore’s registry’s report, not checked on Midnight’s main network by this browser.',
  'app.pack.gap.testing.one':
    'One VeilCore record was dated with VeilCore contract version 2, which is for VeilCore’s testing only and not for records, so its date can’t be relied on.',
  'app.pack.gap.testing.other':
    '{count} VeilCore records were dated with VeilCore contract version 2, which is for VeilCore’s testing only and not for records, so their dates can’t be relied on.',
  'app.pack.gap.locked.one':
    'One VeilCore record in this browser is locked (sealed with a key it doesn’t have) and is left out.',
  'app.pack.gap.locked.other':
    '{count} VeilCore records in this browser are locked (sealed with a key it doesn’t have) and are left out.',
  'app.pack.form.printedHelp': 'Printed on the pack.',
  'app.pack.form.links': 'Check links',
  'app.pack.form.linksPlain': 'Record ID and proof code only (recommended)',
  'app.pack.form.linksDetails': 'With each record’s sealed details',
  'app.pack.form.linksPlainHelp':
    'Whoever opens a link can check each VeilCore record’s date. The details you sealed are not in the links.',
  'app.pack.form.attach':
    'When you send it, attach these files exactly as you sealed them, unchanged: {list}. An inspector needs them to see what each lot and each report says.',
  'app.pack.doc.notCovered':
    'Not covered: the list of users, the Medical Director’s report, the cultivation plan’s movements and storage, the cultivation sites, and transport documents. Those are submitted separately.',
  'app.pack.doc.dateWritten': 'Document date: {date}',
  'app.pack.doc.dateNet': 'Date on Midnight: {date}',
  'app.pack.doc.dateNetReported': 'Date on Midnight: {date}, as VeilCore’s registry server reports it',
  'app.pack.doc.dateNetNone': 'Date on Midnight: none yet',
  'app.pack.doc.netLater':
    'The date on Midnight is later than the document date: this VeilCore record only shows that it existed by {date}.',
  'app.pack.doc.netAfterPeriod':
    'The date on Midnight is after the period ends: this VeilCore record only shows that it existed by {date}.',
  'app.pack.doc.at': '{date} {time} {zone}',
  'app.pack.doc.labUnvetted':
    '{signer}. VeilCore has not verified who holds that key, so its numbers are not shown here.',
  'app.pack.doc.labSignatureLaw':
    'A laboratory’s signature in VeilCore is an electronic signature (Argentina, Ley 25.506, art. 5), not a digital signature. The report that counts is the laboratory’s own.',
  'app.pack.doc.qrLabel': 'QR code: check link for VeilCore ID {id}',
  'app.pack.doc.linkNoOwner':
    'A check link shows that a VeilCore record existed by a date. It does not show who holds it: anyone who knows its ID and proof code can cite it. If asked, the association shows that it holds it with what only it keeps: each VeilCore record’s sealed file and sealed details, which give the same proof code again. For a plant record it can also answer, from its browser, a request for a proof on Midnight.',
  'app.pack.doc.linksPlain':
    'The links carry only each VeilCore record’s ID and proof code: they show its date, not the sealed details.',
  'app.pack.doc.linksDetails': 'The links carry each VeilCore record’s sealed details: whoever opens them sees them.',
  'app.pack.doc.attachTitle': '7. Attached files',
  'app.pack.doc.attachHelp':
    'The association attaches these files as it sealed them, unchanged. To check that a file is the sealed one, you need the document’s link with its sealed details: ask the association for it. That page compares the file with the sealed one.',
  'app.pack.doc.attachHelpDetails':
    'The association attaches these files as it sealed them, unchanged. To check that a file is the sealed one, open its VeilCore record’s check link and choose the file.',
  'app.pack.doc.col.file': 'File',
  'app.pack.doc.col.fileOf': 'VeilCore record',
  'app.pack.doc.col.sha': 'File code (SHA-256)',
  'app.pack.doc.signScope':
    'With this signature, the association declares, on its own responsibility, that the total plants, plants in flower and number of linked patients in this pack, and the details it wrote in its VeilCore records, are correct. VeilCore’s reference sums, the dates on Midnight, proof codes and check links are made by VeilCore and anyone can check them; they are not a statement by the association.',
  'app.pack.gap.netLater.one':
    'One VeilCore record was dated on Midnight more than a week after the date it is about (its document date, or for a discard the date discarded). The pack marks it.',
  'app.pack.gap.netLater.other':
    '{count} VeilCore records were dated on Midnight more than a week after the date they are about (the document date, or for a discard the date discarded). The pack marks them.',
  'app.pack.doc.netLaterShort': 'later than the document date',
  'app.pack.doc.netAfterPeriodShort': 'after the period',
  'app.pack.doc.dateGiven': 'Date given by the association: {date}',
  'app.pack.doc.dateNetFailed': 'Date on Midnight: not confirmed (see the check link)',
  'app.pack.gap.leftOut.one':
    'One VeilCore record is left off the printed pack: it isn’t sealed, is still waiting for its date on Midnight, or its date couldn’t be checked. Make the pack again in a few minutes; if it stays, fix it before sending.',
  'app.pack.gap.leftOut.other':
    '{count} VeilCore records are left off the printed pack: they aren’t sealed, are still waiting for their date on Midnight, or their date couldn’t be checked. Make the pack again in a few minutes; if they stay, fix them before sending.',
  'app.pack.doc.regByHand': '______________ (complete by hand)',
  'app.pack.form.nothingToPrint':
    'Nothing to print yet: no grow batch or harvest lot in this period has a date on Midnight. If you sealed them a moment ago, make the pack again in a few minutes.',
  // A harvest lot's lot sheet (LotSheetPage.tsx): for hemp licensees, Res. ARICCAME 69/2026, Anexo V, art. 12; for an association, inc. h of Res. MS 800/2021 art. 4 ter (docs/argentina-rules.md).
  'app.lotsheet.open': 'Print a lot sheet',
  'app.lotsheet.title': 'Lot sheet',
  'app.lotsheet.intro':
    'One page for this harvest lot, with what you recorded about it and the records it links to, each with its check link and its date on Midnight. It is made in this browser. For hemp licensees (Res. ARICCAME 69/2026), it follows the model lot sheet in Anexo V, art. 12. For an association under REPROCANN, it is supporting material for its production record (Res. MS 800/2021, art. 4 ter, item h).',
  'app.lotsheet.notLot': 'This page is for a harvest lot kept on this device. This record isn’t one, or it isn’t here.',
  'app.lotsheet.back': 'Back to the lot',
  'app.lotsheet.form.who': 'Printed at the top (optional)',
  'app.lotsheet.form.whoHelp':
    'Typed for this printout only: not saved and not sent. Left empty, each prints as a line to fill in by hand.',
  'app.lotsheet.form.lang': 'Language of the sheet',
  'app.lotsheet.form.make': 'Make the lot sheet',
  'app.lotsheet.form.failed': 'The lot sheet couldn’t be made: {reason}',
  'app.lotsheet.doc.title': 'Lot sheet',
  'app.lotsheet.doc.lot': 'Lot {id}',
  'app.lotsheet.doc.statement':
    'The lot’s details as the holder recorded them in VeilCore. VeilCore puts a date on the holder’s own statements: nobody checked what they say.',
  'app.lotsheet.doc.rule':
    'For hemp licensees (Res. ARICCAME 69/2026): laid out after the model lot sheet in Anexo V, art. 12 (items 12.1 to 12.21); Anexo V, art. 6 lists the same data to keep with each lot. For an association under REPROCANN: supporting material for its production record (Res. MS 800/2021, art. 4 ter, item h, as incorporated by Res. MS 1780/2025); those rules set no lot sheet format. A line with nothing recorded is left to fill in by hand.',
  'app.lotsheet.doc.made':
    'Made {at} in this browser, from the records it holds. Only each record’s proof code was used, to look up its date.',
  'app.lotsheet.doc.who': 'Licensee or association',
  'app.lotsheet.doc.data': 'The lot',
  'app.lotsheet.doc.dataHelp':
    'As the holder recorded it, on the lot or on the grow batch it came from. Counts and weights are as the holder typed them; nobody measured them.',
  'app.lotsheet.doc.byHand': 'Not in your records: left blank to fill in by hand.',
  'app.lotsheet.doc.onBatch': 'as recorded on {batch}',
  'app.lotsheet.doc.fromSource': 'from the grow batch’s genetics record',
  'app.lotsheet.doc.wet': 'Fresh weight at harvest, whole plants as cut: {g} g',
  'app.lotsheet.doc.dry': 'Dry weight, as stored: {g} g',
  'app.lotsheet.doc.discarded': 'From this lot’s discard records: {n}',
  'app.lotsheet.doc.discardedBatch': 'From the discard records of its grow batch {batch}: {n}',
  'app.lotsheet.doc.discardedBatchNote':
    'A grow batch’s discards are counted for the whole batch, which may also have fed other lots.',
  'app.lotsheet.doc.discardCount': 'Number of plants:',
  'app.lotsheet.doc.recordLine': '{name} (VeilCore ID {id})',
  'app.lotsheet.doc.missing': 'Named by this lot or its grow batch, but not on this device: {name} (VeilCore ID {id}).',
  'app.lotsheet.doc.records': 'VeilCore records: check links and dates',
  'app.lotsheet.doc.not':
    'This sheet is not an official form. It doesn’t replace the lot records, transport guides or any other document the authorities issue or ask for, and VeilCore reports nothing to them.',
  'app.lotsheet.doc.dateGiven': 'Date given by the holder: {date}',
  'app.lotsheet.doc.local': 'Kept on the holder’s device only.',
  'app.lotsheet.role.source': 'Source genetics',
  'app.lotsheet.role.grow-batch': 'Grow batch',
  'app.lotsheet.role.harvest-lot': 'This lot',
  'app.lotsheet.role.report': 'Lab report',
  'app.lotsheet.role.document': 'Transfer document',
  'app.lotsheet.role.discard': 'Discarded plants or material',
  'app.lotsheet.i.1': 'Company name',
  'app.lotsheet.i.2': 'Tax ID (CUIT)',
  'app.lotsheet.i.3': 'Legal representative',
  'app.lotsheet.i.4': 'Technical manager',
  'app.lotsheet.i.5': 'Contact details',
  'app.lotsheet.i.6': 'License number',
  'app.lotsheet.i.7': 'Lot ID',
  'app.lotsheet.i.8': 'Establishment',
  'app.lotsheet.i.9': 'Sector or production unit',
  'app.lotsheet.i.10': 'Variety',
  'app.lotsheet.i.11': 'Propagation material',
  'app.lotsheet.i.12': 'Planting date',
  'app.lotsheet.i.13': 'Harvest date',
  'app.lotsheet.i.14': 'Plants harvested',
  'app.lotsheet.i.15': 'Plants discarded',
  'app.lotsheet.i.16': 'Biomass obtained (fresh weight after harvest, dry weight after conditioning)',
  'app.lotsheet.i.17': 'Inflorescences obtained (fresh weight after harvest, dry weight after conditioning)',
  'app.lotsheet.i.18': 'Analytical results (certificates of analysis)',
  'app.lotsheet.i.19': 'Movements recorded',
  'app.lotsheet.i.20': 'Destination',
  'app.lotsheet.i.21': 'Observations',
  // Combined and split lots, in the pack and on the lot sheet.
  'app.pack.doc.combinedFrom': 'Combined from lots: {lots}',
  'app.pack.doc.splitFrom': 'Split from lot: {lot}',
  'app.lotsheet.doc.combinedFrom': 'Combined from lots {lots}',
  'app.lotsheet.doc.splitFrom': 'A part of lot {lot}',
  'app.lotsheet.role.origin-lot': 'Lot of origin',
  'app.pack.role.discard': 'Discard',
  'app.pack.doc.lotWet': '{g} g fresh',
  'app.pack.doc.lotDry': '{g} g dry',
  'app.pack.doc.discardPlants': '{plants} plants discarded',
  'app.pack.doc.discardGrams': '{g} g discarded',
  'app.pack.doc.discarded': 'Date discarded, as stated: {date}',
  'app.pack.doc.discardMaterial': 'Discarded: {material}',
  'app.pack.doc.weightHow.weighed': 'Weight: weighed',
  'app.pack.doc.weightHow.estimated': 'Weight: estimated',
  'app.pack.doc.totals': 'Totals for the period',
  'app.pack.doc.total.batches': 'Grow batches',
  'app.pack.doc.total.plants': 'Plants in those grow batches',
  'app.pack.doc.total.lots': 'Original harvest lots',
  'app.pack.doc.total.harvested': 'Plants harvested',
  'app.pack.doc.total.wet': 'Fresh weight',
  'app.pack.doc.total.dry': 'Dry weight',
  'app.pack.doc.total.combined': 'Lots combined from other lots',
  'app.pack.doc.total.split': 'Parts of split lots',
  'app.pack.doc.total.discards': 'Discards recorded',
  'app.pack.doc.total.plantsDiscarded': 'Plants discarded',
  'app.pack.doc.total.gramsDiscarded': 'Weight discarded',
  'app.pack.doc.totalGrams': '{g} g',
  'app.pack.doc.totalPartial': '({counted} of {of} VeilCore records state it)',
  'app.pack.doc.totalsNote':
    'VeilCore’s own sums, for reference, over the VeilCore records printed in this part. They are arithmetic over what the association sealed, not figures it declares, and not an inventory: nothing here shows what was dispensed, moved or is in stock.',
  'app.pack.doc.netLaterDiscarded':
    'The date on Midnight is later than the date discarded: this VeilCore record only shows that it existed by {date}.',
  'app.pack.doc.netLaterDiscardedShort': 'later than the date discarded',
  'app.pack.doc.totalTooLarge': 'Too large to add',
  'app.pack.doc.totalsRule':
    'Harvest lots, plants harvested and weights count only original harvest lots: a part of a split lot or a lot combined from other lots is counted only on its own line, so no harvest is counted twice.',
  'app.pack.doc.total.unmarked': 'Lots about another lot, not marked combined or split (not added)',
  'app.lotsheet.role.sender-record': 'Lot of origin, as its sender recorded it',
  'app.lotsheet.replaced':
    'This lot was replaced by a correction. A sheet is made only from a lot’s latest version, so this version isn’t printed.',
  'app.lotsheet.replacedOpen': 'Open the latest version’s lot sheet',
  'app.lotsheet.replacedNotHere':
    'This lot was replaced by a correction, and its latest version can’t be found in this browser, so no sheet is made from it. A sheet is made only from a lot’s latest version.',
  'app.lotsheet.doc.replaced':
    '{name} (VeilCore ID {id}) was replaced by a correction, and its latest version can’t be found in this browser, so this sheet leaves it out.',
  'app.lotsheet.doc.replacedPlanted':
    '{name} (VeilCore ID {id}): replaced by a correction whose latest version can’t be found in this browser, so its planting date isn’t printed.',
  'app.lotsheet.doc.receivedLot': '{lot} was received from another holder. Their own record of it: VeilCore ID {id}.',
};
