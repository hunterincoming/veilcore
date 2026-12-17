// The record app in English: document records (docs/document-profile.md): sealing one
// (components/document/DocumentNew.tsx), its page (DocumentDetail.tsx) and the check page a
// document check link opens (DocumentCheck.tsx). Source text; see log.ts.
// SPDX-License-Identifier: Apache-2.0

export const document = {
  // ---- where it starts (LogFlow.tsx, under the kind choice) ----
  'app.doc.orDocument': 'Sealing a document instead? A permit, a COA, a contract, a transport document.',
  'app.doc.orDocumentAction': 'Seal a document',
  // ---- sealing one (DocumentNew.tsx) ----
  'app.doc.new.title': 'Seal a document',
  'app.doc.new.intro':
    'Pick the file. It stays on this device. Only a code worked out from its contents, its name and its size are sealed, with a date nobody can move earlier. Change one character of the file and the code no longer matches.',
  'app.doc.new.proves':
    'What it shows: this exact file was in your hands by the day it is sealed. Not that it’s genuine, that the issuer issued it, or that what it says is true.',
  'app.doc.f.files': 'Start with the file',
  'app.doc.f.filesHelp': 'Up to {max}, like a COA and its chromatograms.',
  'app.doc.f.add': 'Add a file',
  'app.doc.f.addMore': 'Add another file',
  'app.doc.f.reading': 'Reading {name}…',
  'app.doc.f.tooLarge': '{name} is larger than {mb} MB, so it can’t be read here.',
  'app.doc.f.duplicate': '{name} is the same file as one already added.',
  'app.doc.f.full': 'That’s {max} files, the most one document can have.',
  'app.doc.f.remove': 'Remove {name}',
  'app.doc.f.title': 'Title',
  'app.doc.f.titleHelp': 'What you’d call it: “Transport document 0042”, “COA batch 7”.',
  'app.doc.f.type': 'Type',
  'app.doc.f.issuer': 'Issued by (optional)',
  'app.doc.f.issuerHelp': 'As written on it. Your own statement: nothing checks it.',
  'app.doc.f.reference': 'Reference number (optional)',
  'app.doc.f.referenceHelp': 'A permit, invoice or lot number.',
  'app.doc.f.issued': 'Date on the document (optional)',
  'app.doc.f.about': 'What it’s about (optional)',
  'app.doc.f.aboutHelp':
    'Your records it concerns, like the plant a COA tested. Your own statement: nothing checks this link.',
  'app.doc.f.aboutNone': 'None',
  'app.doc.f.holder': 'Held by',
  'app.doc.f.holderHelp': 'You, or your organisation.',
  'app.doc.f.notes': 'Notes (optional)',
  'app.doc.need.file': 'Add the file: “{field}”, at the top.',
  'app.doc.need.title': 'Give it a title under “{field}”.',
  'app.doc.need.holder': 'Say who holds it under “{field}”.',
  'app.doc.need.heading': 'Still needed (tap one to go to it):',
  'app.doc.seal': 'Seal it',
  'app.doc.sealing': 'Sealing…',
  'app.doc.type.permit': 'Permit or licence',
  'app.doc.type.certificate-of-analysis': 'Certificate of analysis (COA)',
  'app.doc.type.lab-report': 'Lab report',
  'app.doc.type.contract': 'Contract or agreement',
  'app.doc.type.protocol': 'Protocol or SOP',
  'app.doc.type.transport': 'Transport or shipping document',
  'app.doc.type.invoice': 'Invoice or receipt',
  'app.doc.type.other': 'Minutes, resolution or other',
  // ---- its page (DocumentDetail.tsx) ----
  'app.doc.kind': 'Document',
  'app.doc.homeLine': 'Document · {type}',
  'app.doc.k.type': 'Type',
  'app.doc.k.issuer': 'Issued by (your statement)',
  'app.doc.k.issuerHolder': 'Issued by (the holder’s statement)',
  'app.doc.k.reference': 'Reference',
  'app.doc.k.issued': 'Date on the document',
  'app.doc.k.files': 'Files',
  'app.doc.k.about': 'About',
  'app.doc.k.holder': 'Held by',
  'app.doc.k.notes': 'Notes',
  'app.doc.k.sealed': 'Sealed (this device’s clock)',
  'app.doc.k.dated': 'Date on Midnight',
  'app.doc.k.proofCode': 'Proof code',
  'app.doc.k.harvested': 'Harvest date',
  'app.doc.k.harvestedNote': 'Your own statement. The record’s own date is the day it was sealed, not this one.',
  'app.doc.k.harvestedNoteHolder':
    'The holder’s own statement. The record’s own date is the day it was sealed, not this one.',
  'app.doc.k.productForm': 'Product form',
  'app.doc.k.planVersion': 'Cultivation plan version',
  'app.doc.k.planted': 'Planting date',
  'app.doc.k.material': 'Planted from',
  'app.doc.k.materialFrom': 'Planting material from',
  'app.doc.k.materialLot': 'Planting material lot or label',
  'app.doc.k.license': 'License number',
  'app.doc.fileSize': '{size} bytes',
  'app.doc.share.title': 'Prove you had this file',
  'app.doc.share.text':
    'Send them the file and this link. Their own browser checks that the file is exactly one sealed here, and its date. Nothing is uploaded, and they don’t have to take VeilCore’s word for it.',
  'app.doc.share.warn':
    'Anyone with the link sees this record’s title, type, issuer, reference, date, who holds it, file names, sizes and codes, the names of linked records, the form its numbers use, and your notes. Never the file itself, and never the numbers.',
  'app.doc.share.copy': 'Copy link: proves you had this file',
  'app.doc.share.notDatedYet':
    'Not dated yet. Whoever opens the link now will be told not to rely on it. Send it once this page shows a date.',
  'app.doc.share.copied': 'Copied.',
  'app.doc.compare.title': 'Is this the same file?',
  'app.doc.compare.text': 'Pick a file to check it’s exactly one sealed here. It isn’t uploaded.',
  'app.doc.compare.pick': 'Pick a file',
  'app.doc.compare.match': '<b>{name}</b> is byte for byte {sealed}, sealed here.',
  'app.doc.compare.matchSame': '<b>{name}</b> is byte for byte the file sealed here.',
  'app.doc.compare.noMatch':
    '<b>No match.</b> {name} isn’t the sealed file. Saving it again, printing it to PDF or sending it through some apps changes the file: ask for the original file.',
  'app.doc.new.introTech': 'For the technically minded: the code is the file’s SHA-256.',
  'app.doc.backupFirst':
    'Sealed. Now save a backup and check it. Until you do, this browser holds the only copy of this record’s keys, and VeilCore keeps no copy of the record for you yet. You’re asked this until a backup holding this browser’s key has been checked.',
  'app.doc.notBacked':
    'Not in a checked backup yet. Until it is, this browser holds the only copy of this record’s keys.',
  'app.doc.tech.title': 'Technical details',
  'app.doc.tech.text':
    'Not needed for this document’s date. Date-stamping this record’s key on Midnight lets you prove later, if someone asks, that you still hold this record.',
  'app.doc.home.sealedOn': 'Sealed {date}',
  'app.doc.home.dated': 'Dated {date}',
  'app.doc.home.waiting': 'waiting for its date',
  'app.doc.home.datedReported': 'Dated {date} (VeilCore’s report)',
  'app.doc.home.checkingDate': 'date reported, being checked',
  'app.doc.home.notConfirmed': 'date not confirmed on Midnight',
  'app.doc.compare.tooLarge': 'That file is larger than {mb} MB, so it can’t be read here.',
  // ---- the check page (DocumentCheck.tsx) ----
  'app.doc.check.title': 'Check a document',
  'app.doc.check.intro':
    'Someone sent you a document and this link. Pick the file they sent: your browser checks it is the same file, byte for byte (nothing is uploaded), and shows its date on Midnight, a public blockchain, checking it there itself when it can.',
  'app.doc.check.missing': 'This link has no document record in it. Ask whoever sent it for the whole link.',
  'app.doc.check.unreadable': 'This link is damaged. Ask for it again.',
  'app.doc.check.notDoc': 'What’s in this link isn’t a document record that can be checked here.',
  'app.doc.check.recomputed': 'Proof code, recomputed here from the link',
  'app.doc.check.registryOnly':
    'VeilCore’s registry gives this date. This page can’t check it on Midnight, so for now it rests on VeilCore’s word.',
  'app.doc.check.notConfirmed':
    'VeilCore’s registry gives this date, but this page couldn’t confirm it on Midnight just now. Try again in a few minutes before relying on it.',
  'app.doc.check.notDated':
    'Nothing dates this record yet, or the link was changed. Don’t rely on it until it shows a date.',
  'app.doc.check.what':
    'What this shows: a file with exactly these bytes was in the holder’s hands by that date. What it doesn’t: that the document is genuine, that the issuer issued it, or that what it says is true. “Issued by” is the holder’s statement.',
  'app.doc.check.whatUndated':
    'What this will show, once it is dated: a file with exactly these bytes was in the holder’s hands by its date. What it doesn’t: that the document is genuine, that the issuer issued it, or that what it says is true. “Issued by” is the holder’s statement.',
  'app.doc.check.inLink': 'In the link (the holder’s own words)',
  'app.doc.nums.title': 'The numbers on it (optional)',
  'app.doc.nums.help':
    'Type them as printed. Later you can prove one, like “germination is at least 85 %”, without showing the rest or the file.',
  'app.doc.nums.which': 'What they measure',
  'app.doc.nums.whichHelp': 'Pick one, and a box for each number opens below.',
  'app.doc.nums.none': 'No numbers',
  'app.doc.nums.bad': 'A number with at most {places} decimals, like 0.21.',
  'app.doc.need.numbers': 'One of the numbers isn’t one this form can hold ({fields}). Fix it, or clear it.',
  'app.doc.nums.ambiguous': '“{v}” could be {a} or {b}. Write {a} without the dot, or {b} with a decimal comma.',
  'app.doc.nums.badFormat': 'Type just the number, like 51200 or 12.5.',
  'app.doc.need.aNumber': 'Type at least one number, or set “{field}” to “{none}”.',
  'app.doc.schema.potency': 'Cannabinoid potency',
  'app.doc.schema.seed-quality': 'Seed quality',
  'app.doc.slot.totalThc': 'Total THC',
  'app.doc.slot.delta9Thc': 'Delta-9 THC',
  'app.doc.slot.thca': 'THCA',
  'app.doc.slot.totalCbd': 'Total CBD',
  'app.doc.slot.cbda': 'CBDA',
  'app.doc.slot.cbg': 'CBG',
  'app.doc.slot.totalCannabinoids': 'Total cannabinoids',
  'app.doc.slot.moisture': 'Moisture',
  'app.doc.slot.germination': 'Germination',
  'app.doc.slot.pureSeed': 'Pure seed',
  'app.doc.slot.otherCropSeed': 'Other crop seed',
  'app.doc.slot.weedSeed': 'Weed seed',
  'app.doc.slot.inertMatter': 'Inert matter',
  'app.doc.nums.heldTitle': 'Your numbers',
  'app.doc.nums.heldText': 'Sealed with this record as {schema}. Only you can see them.',
  'app.claim.title': 'Prove a fact',
  'app.claim.text':
    'Prove one thing about a number, like “Total THC is at most 0.3 %”, or that a result was “not detected”. The number, the other numbers and the document stay hidden. Anyone can check the proof on Midnight.',
  'app.claim.example':
    'For example: show a buyer that a seed lot’s germination is at least 85%, or that a pathogen test came back “not detected”, without giving them the figure or the rest of the record. You pick the number and the limit. They get a link that checks it.',
  'app.claim.notReady': 'Proving isn’t switched on for this site yet.',
  'app.claim.number': 'Which number',
  'app.claim.how': 'What to prove',
  'app.claim.atMost': 'It is at most…',
  'app.claim.atLeast': 'It is at least…',
  'app.claim.exactly': 'It is exactly this (shows the number)',
  'app.claim.bound': 'The limit',
  'app.claim.boundBad': 'A number with at most {places} decimals.',
  'app.claim.wontMeet': 'Your sealed number doesn’t meet that, so it can’t be proved. Nothing was sent.',
  'app.claim.exactWarn': 'This publishes {label}: {value} {unit}, for anyone to see, for good.',
  'app.claim.already': 'Already public about {label}: {list}.',
  'app.claim.leak': 'Every limit you prove stays public, and together they narrow down your number.',
  'app.claim.computer':
    'Proving needs a computer: it takes a minute or two and a lot of memory. Phones aren’t tested yet.',
  // One line on what goes public, above the button; the full receipt is under Details and limits.
  'app.claim.public.range':
    'Made public on Midnight, for good: a code for this record, the form and line, “at most” or “at least”, your limit, a step number and the date. Never your number.',
  'app.claim.public.value':
    'Made public on Midnight, for good: a code for this record, the form and line, the number on that line, a step number and the date.',
  'app.claim.go': 'Prove it on Midnight',
  'app.claim.going': 'Proving…',
  'app.claim.done': 'Proved on Midnight:',
  'app.claim.copy': 'Copy the link that proves this',
  'app.claim.linkLater':
    'This link can’t be made right now: part of it couldn’t be checked on Midnight. Try again in a few minutes.',
  'app.claim.linkReady': 'The link is ready. Tap here to copy it.',
  'app.claim.copied': 'Copied.',
  'app.claim.made': 'What you’ve proved',
  'app.claim.line.atMost': '{label} is at most {bound} {unit}',
  'app.claim.line.atLeast': '{label} is at least {bound} {unit}',
  'app.claim.line.value': '{label} is {value} {unit}',
  'app.claim.holderTyped': 'The numbers are yours as typed: no laboratory signed them.',
  'app.claim.check.title': 'Check a claim',
  // The one plain line at the top of the claim and document check pages (verify/CheckParts.tsx).
  'app.claim.verdict.bad': 'This link can’t be read, so nothing was checked.',
  'app.claim.verdict.checking': 'Checking this claim in your browser…',
  'app.claim.verdict.failed': 'This claim didn’t check out. Don’t rely on it.',
  'app.claim.verdict.unreadable':
    'Couldn’t read this claim from Midnight right now. Don’t rely on it until it’s confirmed: try again in a few minutes.',
  'app.claim.verdict.labFailed': 'This claim checked out, but the lab’s signature on it didn’t. See below.',
  'app.claim.verdict.someFailed': 'This claim checked out, but another one in this link didn’t. See below.',
  'app.claim.verdict.okWhen': 'Proved on {date}. Checked in your browser.',
  'app.claim.verdict.notDated':
    'This claim checked out, but no date on Midnight was confirmed for a record it names. Don’t rely on it until that record shows a date.',
  'app.claim.verdict.dateFailed':
    'This claim checked out, but the date of a record it names didn’t. Don’t rely on that record’s date.',
  'app.claim.verdict.ok': 'This claim checked out in your browser.',
  'app.claim.verdict.labConflict':
    'This claim checked out, but more than one lab claims the key that signed it, so read the numbers as the holder’s own. See below.',
  'app.claim.verdict.labWithdrawn':
    'This claim checked out, but the lab withdrew its signature, so read the numbers as the holder’s own. See below.',
  'app.doc.verdict.noDate':
    'VeilCore has no date for this exact document yet. A just-sealed one gets its date with the next batch; a link that was changed won’t match.',
  'app.doc.verdict.bad': 'This link can’t be read, so nothing was checked.',
  'app.doc.verdict.dated': 'Dated {date}. Checked in your browser.',
  'app.doc.verdict.datedChooseFile':
    'Dated {date}. Checked in your browser. Choose the file below to check it’s the same one.',
  'app.doc.verdict.datedSameFile': 'Dated {date}, and the file you chose is the one sealed. Checked in your browser.',
  'app.doc.verdict.datedOtherFile': 'Dated {date}, but the file you chose isn’t the one sealed.',
  'app.claim.check.intro':
    'Someone sent you this link to show one fact from a sealed document, without showing its numbers or the document. This page reads the claim from Midnight and checks it.',
  'app.claim.check.oldLink':
    'This claim link names its transaction the way an older version of the site did, so it can’t be checked. Ask the sender for a new link.',
  'app.claim.check.bad': 'This link can’t be read. Ask for it again.',
  'app.claim.check.checking': 'Reading the claim from Midnight…',
  'app.claim.check.okWhen': 'Proved on Midnight in block {block}{date}.',
  'app.claim.dayUtc': '{date} UTC',
  'app.claim.check.failed': 'Not confirmed: {reason} Don’t rely on it.',
  'app.claim.check.record': 'The record it’s about',
  'app.claim.check.what':
    'What this shows: the number sealed in that record meets the bound (or is that value). What it doesn’t: that a laboratory measured it, or that the document is genuine; the holder typed the numbers. Every bound proved about a number is public, and together they narrow it.',
  'app.claim.check.schema': 'Under the published form “{schema}”.',
  // EvidenceBundle.tsx: what differs for a document record.
  'app.doc.bundle.keyIs':
    '(The record’s key is the public ID of the key made for this document when you sealed it. Its secret part stays in your backup and never goes in the bundle.)',
  'app.doc.bundle.includeFiles':
    'Include a copy of the document. Without it, the bundle has only each file’s code, so whoever checks it needs the file from you separately.',
  'app.doc.bundle.chooseFiles': 'Choose the document’s file(s)',
  'app.doc.bundle.checkedAgainst': 'Each one is checked against the files sealed in this record before it goes in.',
  'app.doc.bundle.filesAria': 'The document’s files',
  'app.doc.bundle.chooseOrUntick': 'Choose the document’s file, or untick it.',
  // ---- kept on this device only (docs/device-only-records.md; DocumentNew.tsx, DocumentDetail.tsx) ----
  'app.doc.local.choice': 'Keep this record on this device and in my backup only',
  'app.doc.local.before': 'Before you choose:',
  'app.doc.local.p1':
    'Nothing you type here is sent to VeilCore, locked or not. What is sent, so the record gets its date: its ID, its proof code and its key binding (a code made from the record’s own key).',
  'app.doc.local.p2': 'VeilCore’s server can’t give this record back: it never has it.',
  'app.doc.local.p3':
    'The only copies are this browser’s and a backup file saved after sealing. A backup saved earlier doesn’t hold this record, and a passkey copy never does. You’ll be asked to save and check a backup as soon as it is sealed.',
  'app.doc.local.p4': 'Anyone with its check link and the file can still check it.',
  'app.doc.local.p5': 'This is chosen once, when sealing. It can’t be changed after.',
  'app.doc.local.title': 'Kept on this device only',
  'app.doc.local.text':
    'Nothing typed into this record was sent to VeilCore, locked or not. The only copies are in this browser and in the backup file you checked. Lose both and the record is gone: VeilCore can’t give it back. A backup saved before this record was sealed doesn’t hold it, and a passkey copy never does.',
  'app.doc.local.notBacked':
    'Not in a backup yet. This browser holds the only copy of this record: if its data is cleared now, the record is gone, and VeilCore can’t give it back. Save your backup file and check it now.',
  'app.doc.local.sent':
    'What has left this device: the record’s ID, its proof code and its key binding, sent to VeilCore to date it. Every request shows VeilCore your network address and the time. If you keep a passkey copy, it holds this record’s ID and its keys, locked, on VeilCore’s server; never what you typed.',
  'app.doc.local.stamp':
    'Date-stamping this record’s key is your choice, and nothing starts it but the button below. If you do it, a code made from the key goes to Midnight through VeilCore’s fee service. Nothing you typed goes with it.',
  'app.doc.stamp.title': 'Key date stamp for this record on {network}',
  'app.doc.stamp.button': 'Add the key date stamp',
  // A document's key missing (record-keys.ts keysNotThisRecords): says "record", not "plant".
  'app.doc.keysNotHere':
    'This record’s key isn’t in this browser. Get it back from your backup file: a new key wouldn’t match the sealed record.',
  'app.doc.keysNotHerePasskey':
    'This record’s key isn’t in this browser. Get it back with {how}, or from the backup file you saved: a new key wouldn’t match the sealed record.',
  'app.doc.local.conflict':
    'VeilCore’s server answered with something other than this record’s proof code alone. What you see is this device’s own copy. Nothing more is sent, and the server’s answer changes nothing here.',
  'app.doc.local.homeNotBacked': 'On this device only · not in a backup yet',
  'app.doc.local.backup': 'Save a backup',
  'app.doc.local.homeLine': 'On this device only',
  'app.doc.local.staysHere': 'This record is kept on this device only, so this isn’t offered for it.',
  'app.doc.local.delete': 'Delete from this device',
  'app.doc.local.deleteConfirm':
    'Delete this record from this device? This can’t be undone here. A backup file that holds it still does. VeilCore keeps what it was already sent: the record’s ID, proof code and key binding. A passkey copy, if you keep one, still holds its ID and keys until you update that copy. If you date-stamped its key, that stays on Midnight. Its date still stands for anyone with the check link.',
  // "Delete this record" on a document's page (components/DeleteRecord.tsx): a document's check
  // link carries the sealed fields itself, so what a link already given out shows is said exactly.
  'app.doc.delete.text':
    'Takes it off your list, and its locked copy off VeilCore’s registry for good. VeilCore keeps its record ID, its proof code, when it was deleted and a one-way digest of your key. Anything already on Midnight stays: its date, a date stamp of its key, a number you proved. A signature a lab already made on it stays valid. Looking it up by its record ID will say it was deleted by its holder. Backup files saved before still contain it, but restoring one won’t bring it back.',
  'app.doc.delete.linkStays':
    'A check link you already gave someone keeps working. The link itself carries the title, the notes and the other fields, so whoever has it still sees them, and still sees the date if the record was dated before you deleted it. VeilCore can’t take a link back.',
  'app.doc.delete.confirm': 'Delete “{name}”? This can’t be undone.{named}',
  'app.doc.local.toRecord': 'Go to the record',
  'app.doc.local.backupNow':
    'Sealed. Now save a backup and check it: until you do, this browser holds the only copy of this record.',
  'app.doc.local.backupMissing':
    'That backup doesn’t hold your records kept on this device only. Save a new one and check that.',
  'app.doc.local.backupFailed':
    'The backup couldn’t be made: a record kept on this device only couldn’t be put in it. Nothing was saved.',
  'app.doc.local.noCorrect':
    'A record kept on this device only can’t be corrected. Seal the document again as a new record.',
  'app.doc.local.unreadable.title': 'A record on this device couldn’t be read',
  'app.doc.local.unreadable.text':
    'Record {id} is kept on this device only, and its entry in this browser is damaged, so it can’t be shown. It is never sent anywhere. A backup saved now carries the entry exactly as it is. You can save the entry to a file, or delete it from this device.',
  'app.doc.local.unreadable.export': 'Save the entry to a file',
  'app.doc.local.unreadable.delete': 'Delete it from this device',
  'app.doc.local.unreadable.deleteConfirm':
    'Delete this damaged entry from this device? This can’t be undone here. A backup file that carries it still does.',
  'app.doc.local.unreadable.backupNote':
    'One record kept on this device only couldn’t be read. This backup carries its entry exactly as it is, so nothing is lost with the file. Everything else is in it as usual.',
  // ---- a production chain, and proving a number from a device-only record (docs/document-chain.md) ----
  'app.doc.chain.kind.grow-batch': 'Grow batch',
  'app.doc.chain.kind.harvest-lot': 'Harvest lot',
  'app.doc.schema.grow-batch': 'Grow batch',
  'app.doc.schema.harvest-lot': 'Harvest lot',
  'app.doc.slot.plants': 'Plants in the batch',
  'app.doc.slot.plantsInFlower': 'Of those, plants in flower',
  'app.doc.slot.areaSquareMetres': 'Grow area',
  'app.doc.slot.plantsHarvested': 'Plants harvested',
  'app.doc.slot.wetWeightGrams': 'Wet weight at harvest',
  'app.doc.slot.dryWeightGrams': 'Dry weight, as packaged or stored',
  'app.doc.chain.start.title': 'Recording a production chain?',
  'app.doc.chain.start.text':
    'Seal each step as its own record, each about the one before it: the source plant or strain, a grow batch, a harvest lot, the lab report. Each gets its own date.',
  'app.doc.chain.start.plain': 'Any other document',
  'app.doc.chain.f.titleHelp': 'Optional. Left empty, it is the kind and the ID. Don’t put counts or weights in it.',
  'app.doc.chain.f.reference.grow-batch': 'Batch ID',
  'app.doc.chain.f.reference.harvest-lot': 'Lot ID',
  'app.doc.chain.f.referenceHelp': 'The same ID as in your tracking system.',
  'app.doc.chain.f.site': 'Room or site (optional)',
  'app.doc.chain.f.siteHelp': 'Like “Flower room 2”.',
  'app.doc.chain.f.variety': 'Variety (optional)',
  'app.doc.chain.f.varietyHelp': 'The strain or variety name.',
  'app.doc.chain.f.numbers': 'Your numbers',
  'app.doc.chain.f.numbersHelp':
    'Only you can see these. They’re your own figures, as of the record’s date: nobody weighs or checks them. Later you can prove one, like “at most 100 plants”, without showing the rest. Everything else on this form is shown to anyone you share the record with.',
  'app.doc.chain.note.site': 'Site',
  'app.doc.chain.note.variety': 'Variety',
  'app.doc.chain.more.harvest-lot': 'Harvest date, product form, license number, combined or split (optional)',
  'app.doc.chain.more.grow-batch': 'What was planted, when, plan version and license number (optional)',
  'app.doc.chain.f.harvested': 'Harvest date',
  'app.doc.chain.f.harvestedHelp': 'Your own date. It can’t be after today.',
  'app.doc.chain.f.form': 'Product form',
  'app.doc.chain.f.formHelp': 'What the lot is now.',
  'app.doc.chain.f.formOther': 'Which form',
  'app.doc.chain.f.plan': 'Cultivation plan version',
  'app.doc.chain.f.planHelp': 'As your cultivation plan names it, like “v3” or “2026-A”.',
  'app.doc.chain.form.none': 'Not given',
  'app.doc.chain.form.driedFlower': 'Dried flower',
  'app.doc.chain.form.trim': 'Trim',
  'app.doc.chain.form.freshFrozen': 'Fresh frozen',
  'app.doc.chain.form.extract': 'Extract',
  'app.doc.chain.form.seed': 'Seed',
  'app.doc.chain.form.other': 'Other',
  'app.doc.chain.f.planted': 'Planting date',
  'app.doc.chain.f.plantedHelp': 'The day they went in.',
  'app.doc.chain.f.material': 'Planted from',
  'app.doc.chain.f.materialOther': 'What it was',
  'app.doc.chain.f.materialFrom': 'Where it came from',
  'app.doc.chain.f.materialFromHelp': 'Your own mothers, or the supplier and their license number.',
  'app.doc.chain.f.materialLot': 'Lot number or label',
  'app.doc.chain.f.materialLotHelp': 'As on the packet, tag or delivery note.',
  'app.doc.chain.prop.seeds': 'Seeds',
  'app.doc.chain.prop.cuttings': 'Cuttings',
  'app.doc.chain.prop.seedlings': 'Seedlings',
  'app.doc.chain.prop.other': 'Other',
  'app.doc.chain.need.planted': 'The planting date can’t be after today, the day this record is sealed.',
  'app.doc.chain.f.license': 'License number',
  'app.doc.chain.f.licenseHelp': 'The license this is grown under.',
  'app.doc.chain.f.lotIdHint':
    'For hemp licensees, Res. ARICCAME 69/2026 (Anexo V, art. 5) suggests the license, the date the lot was formed and a running number, as in its example LCH-000123-2026-0008. The REPROCANN rules set no ID format, so for an association this is just a practical choice.',
  'app.doc.chain.f.lotIdHelp': 'The same ID as in your tracking system. Use each lot ID only once.',
  'app.doc.chain.f.lotIdRules': 'Lot ID rules (Argentina)',
  'app.doc.chain.idReused.harvest-lot':
    'This lot ID is already on {name} on this device. A lot ID is meant for one lot only (for hemp licensees: Res. ARICCAME 69/2026, Anexo V, art. 5). Check it before you seal; you can still seal it.',
  'app.doc.chain.idReused.grow-batch':
    'This batch ID is already on {name} on this device. Check it isn’t a different batch before you seal; you can still seal it.',
  'app.doc.chain.next.transfer': 'Seal a transfer document for this lot',
  'app.doc.transfer.title': 'A transfer document for lot {id}',
  'app.doc.transfer.text':
    'Add the delivery note, invoice or transport guide that moved or sold this lot. It gets its own date and is linked to the lot under “What it’s about”. Check the document itself shows the lot ID {id}. For hemp licensees, transfer and sale documents must identify the lot (Res. ARICCAME 69/2026, Anexo I, art. 53). An association under REPROCANN files a Carta de Porte through TAD to move plant material or products for its linked patients (Res. MS 1780/2025, Anexo IV).',
  'app.doc.transfer.not':
    'This puts a date on your copy of the file. It doesn’t replace a transport guide or any document the authorities issue, and it doesn’t report anything to them.',
  'app.doc.chain.need.harvested': 'The harvest date can’t be after today, the day this record is sealed.',
  'app.doc.chain.titleFor.grow-batch': 'Grow batch {id}',
  'app.doc.chain.titleFor.harvest-lot': 'Harvest lot {id}',
  'app.doc.chain.need.reference': 'Give its batch or lot ID.',
  'app.doc.chain.need.aNumber': 'Type at least one number.',
  'app.doc.chain.sheet.title': 'No file for it?',
  'app.doc.chain.sheet.text':
    'A record needs a file. Your own batch sheet is the better choice: it dates a working document you already keep. If you have none, this makes a plain-text sheet from the ID, date, site, variety, holder and “About” above, with no counts or weights, and saves it to this device. Fill those in first.',
  'app.doc.chain.sheet.make': 'Make a sheet from what I typed',
  'app.doc.chain.sheet.made':
    'Made and saved as {name}. Keep that file: it is needed to check the record, and it must stay byte for byte the same. If you change what you typed above, the sheet is not changed with it.',
  'app.doc.chain.aboutHelp':
    'Your records it concerns, like the plant a COA tested. Your own statement: nothing checks this link.',
  'app.doc.chain.about.grow-batch': 'Grown from (optional)',
  'app.doc.chain.about.harvest-lot': 'From grow batch (optional)',
  'app.doc.chain.about.lots': 'Lots it came from (optional)',
  'app.doc.chain.aboutHelpKind': 'Your record this came from. Nobody checks this link.',
  'app.doc.units.label': 'Unit',
  'app.doc.units.sqft': 'sq ft',
  'app.doc.units.m2': 'm²',
  'app.doc.units.g': 'g',
  'app.doc.units.kg': 'kg',
  'app.doc.units.lb': 'lb',
  'app.doc.units.oz': 'oz',
  'app.doc.units.sealedAs': 'Sealed as {value}',
  'app.doc.units.ambiguous': '“{v}” could be {a} or {b}. Type {a} or {b} instead.',
  'app.doc.units.unknown': '“{u}” isn’t a unit this box takes. Use {list}.',
  'app.doc.units.badFormat': 'Type a number, like {a} or {b}.',
  'app.doc.units.tooSmall': 'Too small to seal: under {min}.',
  'app.doc.units.tooBig': 'Too large for this box.',
  'app.doc.chain.aboutNote':
    '“About” is the holder’s own statement, sealed with this record. Neither VeilCore nor Midnight checks it against the record it names. A chain of records is only as strong as each record’s own date and proof code.',
  'app.doc.chain.carried':
    'The records linked here came in this link, from whoever sent it. The sealed record names each one by its ID only, so nothing here shows that a linked record is the one named.',
  'app.doc.chain.idOnly':
    'Where this link carries only a record’s ID, its page shows what VeilCore’s registry reports for that ID, with nothing ticked. For a checked date, ask the holder for that record’s own check link.',
  'app.doc.chain.namedAs':
    'You opened this from another record, which names it as record {id}. Nothing in the link ties that ID to this record’s proof code.',
  'app.doc.chain.askRegistry': 'See what VeilCore’s registry reports for record {id}',
  'app.doc.chain.askRegistrySends':
    'That page sends the record’s ID to VeilCore’s registry and, in its address, this proof code to the website’s host. Nothing else from this link.',
  'app.doc.chain.next.title': 'Next in its chain',
  'app.doc.chain.next.text': 'Seal the next step as its own record, about this one. It gets its own date.',
  'app.doc.chain.next.grow-batch': 'Record a grow batch from this',
  'app.doc.chain.next.harvest-lot': 'Record its harvest lot',
  'app.doc.chain.next.report': 'Seal its lab report',
  'app.doc.chain.title': 'Its chain, on this device',
  'app.doc.chain.text':
    'Worked out here from the records this browser holds, the ones kept on this device only among them. Nothing is asked of VeilCore for it, and a record held elsewhere isn’t listed.',
  'app.doc.chain.up': 'What this is about',
  'app.doc.chain.down': 'Records about this one',
  'app.doc.chain.none': 'None on this device.',
  'app.doc.chain.notHeld': '{name} (not on this device)',
  'app.doc.chain.share.title': 'Send it with its chain',
  'app.doc.chain.share.text':
    'This link also carries the records this one is about, and the ones those are about, so whoever checks it can open each one and see its date.',
  'app.doc.chain.share.warn':
    'Whoever has this link sees everything in each of those document records too, as the link above shows this one: {list}. Of a record that isn’t a document, it carries only the ID and the proof code.',
  'app.doc.chain.share.copy': 'Copy link with its chain',
  'app.doc.chain.share.copied': 'Copied.',
  'app.doc.local.p6':
    'If it has numbers, you can later choose to prove a fact from them. That publishes the fact on Midnight, through VeilCore’s fee service, and only if you turn it on for that record.',
  'app.doc.local.prove.off': 'Proving a fact isn’t switched on for a record kept on this device only.',
  'app.doc.local.prove.title': 'Prove a fact: your choice',
  'app.doc.local.prove.text':
    'Off unless you turn it on here. Proving publishes one fact from this record on Midnight, for good, through VeilCore’s fee service. Nothing is sent to VeilCore’s registry. You are shown exactly what would be published before anything is proved.',
  'app.doc.local.prove.choice': 'Show “Prove a fact” for this record',
  'app.doc.local.prove.publish.title': 'What will be published if you go ahead',
  'app.doc.local.prove.publish.range':
    'On Midnight, public and permanent: the form “{schema}”, the field “{label}”, the limit {bound} and the direction ({direction}), with a code that stands for this record. The number itself is not published. Every limit you prove narrows it.',
  'app.doc.local.prove.publish.exact':
    'On Midnight, public and permanent: the form “{schema}”, the field “{label}” and the number itself, {value}, with a code that stands for this record.',
  'app.doc.local.prove.publish.noBound': 'Type a limit to see exactly what would be published.',
  'app.doc.local.prove.publish.route':
    'It goes from this browser to Midnight through VeilCore’s fee service, which sees what is published, and your network address. Nothing is sent to VeilCore’s registry. The number is what you typed, not what a lab measured.',
  'app.doc.local.prove.direction.atMost': 'at most',
  'app.doc.local.prove.direction.atLeast': 'at least',
  'app.doc.local.prove.confirmExact': 'Yes, publish the number itself: {value}, on Midnight, for good.',
  'app.doc.local.textProved':
    'Nothing typed into this record was sent to VeilCore’s registry, locked or not. What you chose to prove about its numbers is public on Midnight. The only copies of the record are in this browser and in the backup file you checked. Lose both and the record is gone: VeilCore can’t give it back. A backup saved before this record was sealed doesn’t hold it, and a passkey copy never does.',
  'app.doc.local.proved':
    'You chose to prove facts about this record’s numbers. They went to Midnight through VeilCore’s fee service and are public for good; they are listed below. Nothing typed into this record was sent to VeilCore’s registry.',
  'app.claim.tie':
    'What you prove is public on Midnight in a way that VeilCore, and anyone who has this record’s check link, can tie to this record. VeilCore can also tie it to the holder key that dated the record.',
  'app.doc.local.aboutStaysHere':
    'This record names a record kept on this device only, so it must be kept on this device only too. Otherwise that record’s name and ID would go to VeilCore inside this one’s locked copy. Nothing was saved or sent.',
  'app.doc.chain.aboutLocalOnly':
    'To link a record kept on this device only, keep this one on this device only too (the box below).',
  'app.doc.chain.aboutLocalOnlyWhy':
    'What a record links to is sealed into its locked copy, and an ordinary record’s locked copy goes to VeilCore. So the linked record’s name and ID would leave this device.',
  'app.doc.check.tooLarge': 'This link carries more than a check link can. Ask the sender for each record’s own link.',
  'app.doc.chain.share.warnLocal':
    'Nothing typed into a record kept on this device only was ever sent to VeilCore’s registry. Copying this link hands what was typed into each one it carries (marked above, and this record if it is one) to whoever receives it.',
  'app.doc.chain.aboutHolderNote':
    'Opening one of these links asks VeilCore’s registry about that record’s ID, from your network address. For a record kept on this device only, that is one more thing the registry learns: that this browser looked it up.',
  'app.doc.copy.title': 'Your copy of a lab’s result',
  'app.doc.copy.text':
    'A copy of a result {lab} keeps. The date is the lab’s, not yours. VeilCore keeps this copy but can’t date it for you.',
  'app.doc.copy.aLab': 'a lab',
  'app.doc.copy.homeLine': 'Copy of a result {lab} keeps: the date is the lab’s',
  'app.doc.copy.noExport': 'This is a copy of a result a lab keeps, so it can’t be exported as your record.',
  'app.doc.copy.delete':
    'This is your copy of a result the lab keeps: deleting it removes your copy only. The lab’s record and its date stay.',
  'app.doc.copy.made': '“{name}” is kept as a copy of {lab}’s result: it can’t be dated for you.',
  // A harvest lot combined from other lots or split from one: for hemp licensees, Res. ARICCAME 69/2026 Anexo I, arts. 82 (split) and 83 (combined); Anexo V, arts. 8 and 9. No REPROCANN rule sets a procedure (docs/argentina-rules.md).
  'app.doc.chain.f.formed': 'Combined or split',
  'app.doc.chain.formed.none': 'Neither: straight from a harvest',
  'app.doc.chain.formed.combined': 'Combined from other lots',
  'app.doc.chain.formed.split': 'A part of a split lot',
  'app.doc.chain.formed.help.none': 'Only for a lot made by combining lots, or a part of a lot that was split.',
  'app.doc.chain.formed.help.combined':
    'Pick every lot it was combined from under “Lots it came from” below, and give this lot an ID of its own. Hemp licensees may combine lots only if each lot of origin stays traceable and the new lot has its own ID (Res. ARICCAME 69/2026, Anexo I, art. 83; Anexo V, art. 9). The REPROCANN rules set no procedure for this: for an association it is a practical aid.',
  'app.doc.chain.formed.help.split':
    'Pick the lot it was split from under “Lots it came from” below. A part usually keeps that lot’s ID with a suffix, like -A or -B (for hemp licensees: Res. ARICCAME 69/2026, Anexo I, art. 82; Anexo V, art. 8). The REPROCANN rules set no procedure for this: for an association it is a practical aid.',
  'app.doc.chain.formed.sealedCombined': 'Sealed in the notes as: Combined from lots {lots}.',
  'app.doc.chain.formed.sealedSplit': 'Sealed in the notes as: Split from lot {lot}.',
  'app.doc.chain.formed.useId': 'Use {id} as this lot’s ID',
  'app.doc.chain.need.combined':
    'A combined lot needs at least two lots it was combined from, picked under “Lots it came from”.',
  'app.doc.chain.need.split':
    'A part of a split lot needs the one lot it was split from, picked under “Lots it came from”.',
  'app.doc.k.combinedFrom': 'Combined from lots',
  'app.doc.k.splitFrom': 'Split from lot',
  // ---- fill the numbers from a file (FillFromFile.tsx, veilcore/fill-from-file.ts) ----
  'app.doc.fill.link': 'Fill from a file',
  'app.doc.fill.reading': 'Reading {name} on this device…',
  'app.doc.fill.tooLarge': 'That file is larger than {mb} MB. Export only the rows you need and try again.',
  'app.doc.fill.notSheet': 'That file isn’t a spreadsheet. Pick a CSV or Excel (.xlsx) export.',
  'app.doc.fill.empty': 'That file has no rows to fill from.',
  'app.doc.fill.onDevice': '{name}, read on this device only. Nothing is sent.',
  'app.doc.fill.title.columns': 'Which column is which?',
  'app.doc.fill.title.rows.grow-batch': 'Which batch is it?',
  'app.doc.fill.title.rows.harvest-lot': 'Which lot is it?',
  'app.doc.fill.title.check': 'Check before filling',
  'app.doc.fill.columnsHelp':
    'Pick the column for each box. If the file has none for a box, pick “None of these” and type it yourself.',
  'app.doc.fill.q.batch.grow-batch': 'Which column names the batch?',
  'app.doc.fill.q.batch.harvest-lot': 'Which column names the lot?',
  'app.doc.fill.q.plants': 'Which column is the number of plants in the batch?',
  'app.doc.fill.q.plantsInFlower': 'Which column is the number of plants in flower?',
  'app.doc.fill.q.plantsHarvested': 'Which column is the number of plants harvested?',
  'app.doc.fill.q.wet': 'Which column is the wet weight at harvest?',
  'app.doc.fill.q.dry': 'Which column is the dry weight?',
  'app.doc.fill.q.unit': 'The weights in this file have no unit. Which unit are they in?',
  'app.doc.fill.opt.none': 'None of these',
  'app.doc.fill.opt.eachRow': 'None of these: each row is one',
  'app.doc.fill.opt.count': 'Count the rows for that batch',
  'app.doc.fill.opt.unitNone': 'I don’t know: I’ll type the weights',
  'app.doc.fill.q.style': 'How does this file write numbers?',
  'app.doc.fill.opt.style.en': '1,234.5: a point before the decimals',
  'app.doc.fill.opt.style.de': '1.234,5: a comma before the decimals',
  'app.doc.fill.styleWhy': '“{v}” in this file can be read two ways, so the weights depend on this.',
  'app.doc.fill.styleUsed.en': 'Numbers read as 1,234.5 (a point before the decimals).',
  'app.doc.fill.styleUsed.de': 'Numbers read as 1.234,5 (a comma before the decimals).',
  'app.doc.fill.styleChange': 'Change how numbers are read',
  'app.doc.fill.like': 'like “{v}”',
  'app.doc.fill.weightLeftNow':
    '“{col}” is not always the dry weight. In a Metrc harvest export it is the weight left now: the wet weight minus waste and what was packaged. Pick it only if it is this lot’s dry weight.',
  'app.doc.fill.kept':
    'Your answers are kept on this device for files with the same columns. Nothing from the rows is kept.',
  'app.doc.fill.remembered': 'Columns as you set them last time.',
  'app.doc.fill.cut':
    'This file has more rows than are read here, so only the first {n} are. Rows can’t be counted or added up, but a number from one row can still be used.',
  'app.doc.fill.search.grow-batch': 'Find your batch',
  'app.doc.fill.search.harvest-lot': 'Find your lot',
  'app.doc.fill.noMatch': 'Nothing in the file matches “{q}”.',
  'app.doc.fill.row': 'Row {line}',
  'app.doc.fill.rows.one': '{count} row',
  'app.doc.fill.rows.other': '{count} rows',
  'app.doc.fill.more': 'Showing {shown} of {total}. Type to find yours.',
  'app.doc.fill.change': 'Change which column is which',
  'app.doc.fill.notInFile': 'No column for it: type it yourself.',
  'app.doc.fill.counted.one': '{count} row counted',
  'app.doc.fill.counted.other': '{count} rows counted',
  'app.doc.fill.added.one': 'from {count} row',
  'app.doc.fill.added.other': 'added up from {count} rows',
  'app.doc.fill.inFile': '“{v}” in the file',
  'app.doc.fill.p.empty': 'Empty in the file: type it yourself.',
  'app.doc.fill.p.noUnit': '“{v}” has no unit: type it yourself.',
  'app.doc.fill.p.cut': 'Not counted or added up: the file has more rows than are read here. Type it yourself.',
  'app.doc.fill.p.notWhole': '“{v}” isn’t a whole number: type it yourself.',
  'app.doc.fill.p.notNumber': '“{v}” isn’t a number: type it yourself.',
  'app.doc.fill.p.left': 'Type it yourself.',
  'app.doc.fill.addFile': 'Also add this file to the record’s files',
  'app.doc.fill.addFileWarn':
    'Off unless you tick it. Anyone you later send the file to, to check the record, sees every row in it, not only this one.',
  'app.doc.fill.go': 'Fill the boxes',
  'app.doc.fill.back': 'Back',
  'app.doc.fill.cancel': 'Cancel',
  'app.doc.fill.next': 'Next',
  'app.doc.fill.filled': 'Filled from {name}. Check each number before you seal.',
};
