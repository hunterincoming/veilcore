// The record app in English: the public check page (pages/VerifyPage.tsx, components/verify/*,
// and saved-report.ts publicReportLine). Source text; see log.ts.
// SPDX-License-Identifier: Apache-2.0

export const verify = {
  // saved-report.ts publicReportLine and withdrawnSignaturesLine
  'app.verify.report.notSaved': 'The holder has not saved a DNA report to this record.',
  'app.verify.report.pending':
    'Which DNA report is saved isn’t shown right now: the record changed after the holder chose to share it, and their app hasn’t sent the update yet.',
  'app.verify.report.asOf': ' (as of when this link was made)',
  'app.verify.report.staleNote':
    ' This link was made when a different file was saved; this line is about the one saved now.',
  'app.verify.report.matches':
    'The holder saved a DNA report to this record{asOf}. Its file (SHA-256 {sha}) matches the lab report {lead}: signature checked in this browser.{rest}{staleNote}',
  'app.verify.report.which': 'The DNA report saved to this record{asOf} (SHA-256 {sha})',
  'app.verify.report.replaced': '{which} was replaced by its lab on {on} with a corrected one. {tail}{staleNote}',
  'app.verify.report.withdrawn': '{which} was withdrawn by its lab on {on}. {tail}{staleNote}',
  'app.verify.report.ownSha':
    'The holder saved a DNA report file to this record{asOf} (SHA-256 {sha}). No lab signature shown here matches it, so as shown it is the holder’s own statement. A lab’s signatures are private unless the holder chooses to show them.{staleNote}',
  'app.verify.report.own':
    'The holder saved a DNA report file to this record. No lab signature shown here matches it, so as shown it is the holder’s own statement. A lab’s signatures are private unless the holder chooses to show them.{staleNote}',
  'app.verify.report.unnamedSigned':
    'The holder saved a DNA report to this record. This link doesn’t name the file, so this page can’t tell whether it is the signed lab report listed above.',
  'app.verify.report.unnamedWithdrawn':
    'The holder saved a DNA report to this record. This link doesn’t name the file, and every lab report signature shown here was withdrawn by its lab, so it is the holder’s own statement.',
  'app.verify.report.unnamedNone':
    'The holder saved a DNA report to this record. No lab report signature is shown here, so as shown it is the holder’s own statement. A lab’s signatures are private unless the holder chooses to show them.',
  'app.verify.kind.receipts.one': 'a lab’s receipt',
  'app.verify.kind.receipts.other': '{count} lab receipts',
  'app.verify.kind.reports.one': 'a lab report',
  'app.verify.kind.reports.other': '{count} lab reports',
  'app.verify.kind.statements.one': 'a signed statement',
  'app.verify.kind.statements.other': '{count} signed statements',
  'app.verify.kind.and': ' and ',
  'app.verify.withdrawnSignatures.one': 'One signature was withdrawn by its signer, so it is not counted: {what}.',
  'app.verify.withdrawnSignatures.other':
    '{count} signatures were withdrawn by their signers, so they are not counted: {what}.',
  // components/verify/anchor-words.ts: the batch's date stamp, looked up on Midnight.
  'app.verify.anchor.registryDate': '{date}, as VeilCore’s registry reports it',
  'app.verify.anchor.noDate': 'not given (VeilCore’s registry gives no date for that transaction)',
  'app.verify.anchor.lookingUp': 'Looking that transaction up on {network}…',
  'app.verify.anchor.twoIndexers': ' Two separate Midnight indexers gave the same answer.',
  'app.verify.anchor.contract': ' VeilCore contract version {version} gave this date.',
  'app.verify.anchor.keys.oneKey': ' Who can change that contract: one key, not yet handed to the committee.',
  'app.verify.anchor.keys.committee':
    ' Who can change that contract: the {threshold}-of-{committee} committee ({threshold} of its {committee} members must agree).',
  'app.verify.anchor.keys.retired': ' Who can change that contract: nobody. It can no longer be changed.',
  'app.verify.anchor.v2Caution':
    'VeilCore contract version 2 is deployed on mainnet for testing by VeilCore. It is not yet independently reviewed and not for your records.',
  'app.verify.anchor.checked':
    'Checked on Midnight: this batch root was written by transaction {tx} in block {block} at {at}.{contract}{two}{test}',
  'app.verify.anchor.failed': 'Not confirmed on Midnight: {reason}. Don’t rely on the date the registry reports.',
  'app.verify.anchor.dateNotChecked': 'The date is {date}; not checked here.',
  'app.verify.anchor.oneIndexer': 'Only one of the two Midnight indexers could confirm it, and both must. {date}',
  'app.verify.anchor.unreadable':
    'Couldn’t read the date from Midnight right now. Don’t rely on this date until it’s confirmed. {date}',
  'app.verify.anchor.notYet':
    'Midnight’s indexer doesn’t show that transaction yet. It may still be catching up: try again in a few minutes, and don’t rely on this date until it’s confirmed. {date}',
  'app.verify.anchor.noIndexer': 'Couldn’t reach a Midnight indexer. {date}',
  'app.verify.anchor.headingTest': 'Date stamp checked on a test network: practice data, not a real date',
  'app.verify.anchor.headingChecked': 'Date stamp checked on Midnight',
  'app.verify.anchor.headingFailed': 'Date stamp not confirmed on Midnight',
  'app.verify.anchor.eventTestTitle': 'Date stamp checked on a test network',
  'app.verify.anchor.eventChecked':
    'Batch {batch}: this page found the batch root in transaction {tx}, block {block}, on {where}.{test}',
  'app.verify.anchor.eventFailed': 'Batch {batch}: {reason}. Don’t rely on the date the registry reports.',
  'app.verify.anchor.whyChecking': 'This page is looking it up on Midnight.',
  'app.verify.anchor.whyUnreachable': 'This page couldn’t reach Midnight to check it.',
  'app.verify.anchor.whyUnread': 'This page couldn’t read it from Midnight just now.',
  'app.verify.anchor.whyNotLooked': 'This page has not looked it up on Midnight.',
  'app.verify.anchor.eventReportedTitle': 'Date stamp reported by the registry',
  'app.verify.anchor.inTx': ' in transaction {tx}',
  'app.verify.anchor.eventReported':
    'Batch {batch}: the registry reports the batch root was recorded on {where}{tx}. The date is {date}. {why} Don’t rely on the date until it is checked.{test}',
  'app.verify.anchor.summaryAdd': '{summary} Checked on Midnight: the batch root’s date stamp.',
  // veilcore/disclosure.ts: the facts a holder can share (Show someone and the check page).
  'app.verify.field.existence': 'Prior possession (shown once its batch is dated)',
  'app.verify.field.attestation-status': 'Whether a DNA report is saved',
  'app.verify.field.descent-clean': 'Lineage status, as the registry reports it',
  'app.verify.field.sealed-at': 'When it was sealed (the holder’s device clock)',
  'app.verify.field.parent-names': 'Parent cultivar names',
  'app.verify.field.breeding-method': 'Breeding method',
  'app.verify.field.individual-id': 'Individual ID and its scheme',
  'app.verify.field.genetics': 'The genetics themselves — never disclosed, by design',
  // veilcore/verify-link.ts: the check page's heading and footer.
  'app.verify.sum.reports.one': 'a lab report',
  'app.verify.sum.reports.other': '{count} × lab report',
  'app.verify.sum.receipts.one': 'a lab’s receipt',
  'app.verify.sum.receipts.other': '{count} × lab’s receipt',
  'app.verify.sum.statements.one': 'a signed statement',
  'app.verify.sum.statements.other': '{count} × signed statement',
  'app.verify.sum.what': ' ({list})',
  'app.verify.sum.comma': ', ',
  'app.verify.sum.bound': 'the link’s proof code matches the one the registry reports',
  'app.verify.sum.inBatch': 'the record is in its batch',
  'app.verify.sum.signatures.one': 'one signature about it{what}',
  'app.verify.sum.signatures.other': '{count} signatures about it{what}',
  'app.verify.sum.nothing':
    'Nothing on this page could be checked in this browser: it is all the VeilCore registry’s report.',
  'app.verify.sum.list': '{rest} and {last}',
  'app.verify.sum.checked':
    'Checked in this browser: {list}. Everything else is the VeilCore registry’s report.{unbound}',
  'app.verify.sum.unbound':
    ' This link names no proof code, so those checks used the registry’s own and nothing is ticked.',
  'app.verify.heading.nothingSealed': 'Record found, nothing sealed',
  'app.verify.heading.unbound': 'The registry’s report: this link has no proof code to check against',
  'app.verify.heading.checking': 'Checking…',
  'app.verify.heading.reported': 'Date stamp reported by the registry, not checked here',
  'app.verify.heading.pending': 'In a batch, no date stamp here yet',
  'app.verify.heading.unchecked': 'Couldn’t check the date stamp right now',
  'app.verify.heading.none': 'No date stamp yet',
  'app.verify.heading.waiting': 'Date on its way',
  'app.verify.heading.waitingStamped': 'Timestamped, Midnight date to follow',
  // pages/VerifyPage.tsx: the public check page.
  'app.verify.thisId': 'this ID',
  'app.verify.kindReceipt': 'Lab’s receipt for a sample',
  'app.verify.kindReport': 'Lab report (file SHA-256 {sha})',
  'app.verify.kindStatement': 'Signed statement',
  'app.verify.forWhom': 'For the proof code the registry reports: ',
  'app.verify.intro': 'Checking is free and needs no account. <link>What is VeilCore?</link>',
  'app.verify.checkingRecord': 'Checking the record',
  'app.verify.notFound': 'No record found for {id}',
  'app.verify.notFoundText':
    'No record has this ID. If you typed it, check it for typos. If it came in a link, check the link is complete.',
  'app.verify.goHome': 'Home',
  // The one plain line at the top of a check page (components/verify/verdict.ts) and the parts
  // around it (CheckParts.tsx; easy-mode review, 19 Nov).
  'app.verify.verdict.checking': 'Checking this record in your browser…',
  'app.verify.verdict.dated': 'Dated {date}. All checks passed in your browser.',
  'app.verify.verdict.datedTest':
    'Practice date {date}, on a test network: not a real date. All checks passed in your browser.',
  'app.verify.verdict.datedButFailed': 'Dated {date}, but some checks failed. See the checks below.',
  'app.verify.verdict.reported':
    'VeilCore’s server reports it was dated {date}. Your browser hasn’t confirmed that date itself.',
  'app.verify.verdict.reportedNoDate':
    'VeilCore’s server reports it was dated, but gives no date. Your browser hasn’t confirmed it itself.',
  'app.verify.verdict.dateFailed': 'The date didn’t check out in your browser. Don’t rely on this date.',
  'app.verify.verdict.notYet': 'Recorded. Its public date is added with the next group of records. Check back later.',
  'app.verify.verdict.notYetStamped':
    'Recorded, and timestamped {date}. The date on Midnight follows with the next group of records.',
  'app.verify.verdict.reportedNoDateButFailed':
    'VeilCore’s server reports it was dated, but gives no date, and not every check passed. See the checks below.',
  'app.verify.verdict.reportedButFailed':
    'VeilCore’s server reports it was dated {date}, but not every check passed. See the checks below.',
  'app.verify.verdict.datedWithdrawn': 'Dated {date}, but a lab withdrew its signature. See the checks below.',
  'app.verify.verdict.dateUnchecked':
    'Couldn’t check the date right now. VeilCore’s server says this record is dated, but this page couldn’t confirm it. Try again in a minute.',
  'app.verify.verdict.notYetFailed': 'Not dated yet, and not every check passed. See the checks below.',
  'app.verify.verdict.inBatch': 'In a batch, with no Midnight date here yet.',
  'app.verify.verdict.inBatchFailed':
    'In a batch, with no Midnight date here yet, and not every check passed. See the checks below.',
  'app.verify.verdict.unchecked': 'Couldn’t check the date right now. Try again in a minute.',
  'app.verify.verdict.uncheckedFailed':
    'Couldn’t check the date right now, and not every check passed. See the checks below.',
  'app.verify.verdict.unbound':
    'This link doesn’t carry the record’s proof code, so your browser can’t tell whether VeilCore’s server answered about this record. Ask the sender for a new link.',
  'app.verify.verdict.nothing': 'Nothing about this record can be checked: it has no proof code.',
  'app.verify.checks.see': 'See the checks',
  'app.verify.checks.hide': 'Hide the checks',
  'app.verify.cta': 'Want a date like this for your own records?',
  'app.verify.ctaButton': 'Make a record, free',
  'app.verify.notFoundAsk': 'Or ask whoever gave it to you to send it again.',
  'app.verify.paste.label': 'Record ID or check link',
  'app.verify.noLink': 'There is no link here to check. Open the link you were sent, or paste it below.',
  'app.verify.another.label': 'Another record ID or check link',
  'app.verify.another.go': 'Check',
  'app.verify.another.bad': 'That isn’t a record ID or a check link.',
  'app.verify.unreachable.title': 'Couldn’t check this record right now',
  'app.verify.unreachable.text':
    'VeilCore’s server didn’t answer, or sent an answer this page can’t read. Try again in a minute.',
  'app.verify.unreachable.retry': 'Try again',
  'app.verify.deleted.title': '{id} was deleted by its holder',
  'app.verify.deleted.when': 'Deleted on {date}. Its details are no longer shown.',
  'app.verify.deleted.datedChecked':
    'Before that, it was dated on Midnight: block {block}, {date}. This page checked the date on Midnight itself.',
  'app.verify.deleted.datedReported':
    'VeilCore’s registry reports it was dated on Midnight before it was deleted. A link that carries its proof code lets this page check that itself.',
  'app.verify.deleted.notDated': 'VeilCore’s registry has no date on Midnight for it.',
  'app.verify.deleted.datedReportedPlain':
    'VeilCore’s registry reports it was dated on Midnight. A link that carries its proof code lets this page check that itself.',
  'app.verify.deleted.datedReportedAfter':
    'VeilCore’s registry reports it was dated on Midnight after the deletion. A link that carries its proof code lets this page check that itself.',
  'app.verify.deleted.datedCheckedPlain':
    'It was dated on Midnight: block {block}, {date}. This page checked the date on Midnight itself; whether that was before or after the deletion can’t be told, because the deletion is only given to the day.',
  'app.verify.deleted.datedCheckedAfter':
    'It was dated on Midnight after the deletion: block {block}, {date}. This page checked the date on Midnight itself.',
  'app.verify.mismatch.title': "This link's proof code doesn't match the record: nothing checked",
  'app.verify.mismatch.dontRely': 'Do not rely on this page.',
  'app.verify.mismatch.text':
    '{start}but the registry reports {reported} for {id}. Its answer is not about the record the link names, so this page has checked nothing and shows none of it. Ask whoever gave you the link for the record itself.',
  'app.verify.mismatch.linked': 'This link was made for the record with proof code {fp}, ',
  'app.verify.mismatch.invalid':
    'This link carries a proof code that is not valid (it should be 64 hexadecimal characters); it may have been cut short or changed, ',
  'app.verify.mismatch.reportedFp': 'proof code {fp}',
  'app.verify.mismatch.noFp': 'no proof code',
  'app.verify.mismatch.inLink': 'Proof code in the link: {fp}',
  'app.verify.mismatch.chip': "The registry's answer does not match this link — nothing on this page was checked",
  'app.verify.namePublished': 'Name the holder chose to show: ',
  'app.verify.nameMatches': 'Name matches the record: ',
  'app.verify.nameUnchecked': 'Name given in this link (not checked): ',
  'app.verify.nameDiffers': 'This name does not match the record: {name}',
  'app.verify.nameConflict': 'This link carries a different name ({name}). The name the holder chose to show is above.',
  'app.verify.kindReportBound': 'Lab report',
  'app.verify.withheldReports.one':
    'The registry reports that a lab signed a report about this record on {dates}. That signature names the report’s file, so the registry shows it only to the breeder and the lab, and this page can’t check it.',
  'app.verify.withheldReports.other':
    'The registry reports that a lab signed {count} reports about this record ({dates}). Those signatures name the reports’ files, so the registry shows them only to the breeder and the lab, and this page can’t check them.',
  'app.verify.report.labUnknown':
    'The holder saved a DNA report file to this record{asOf} (SHA-256 {sha}). A lab signed a report about this record, but this page can’t tell whether it is this file: {why}{staleNote}',
  'app.verify.report.whyNoLabSalt':
    'this link doesn’t carry the lab report’s key. Ask the holder for a check link made with the DNA report shown.',
  'app.verify.report.whyWithheld':
    'that lab signature was made before 17 October 2026, and the registry shows it only to the breeder and the lab.',
  'app.verify.recordId': 'Record ID: {id}',
  'app.verify.noCommitment':
    'This record carries no commitment, so nothing about it can be checked. It exists in the registry and that is all.',
  'app.verify.boundFact':
    'This link was made for proof code {fp}, and the registry reports the same proof code for this record{firstSeen}. The fields it covers are not shared, so this page cannot recompute it.',
  'app.verify.firstStored': ', first stored on {date}',
  'app.verify.unboundFact':
    'The registry reports a record with proof code {fp}{firstSeen}. The fields it covers are not shared, so this page cannot recompute it.',
  'app.verify.noFpInLink':
    "This link does not name the record's proof code, so this page cannot tell whether the registry answered with this record's proof code or another's. Nothing below is ticked. A link made now from the record ends in ?fp=…; ask the holder for one.",
  'app.verify.stampUnchecked':
    'Couldn’t check the date stamp right now: this page got no answer it could use about the record’s batch, so it can’t say whether the record is dated.',
  'app.verify.noStampYet':
    'No date stamp yet, as far as this page can tell: there is no proof here that the record is in a batch with a date stamp, so there is nothing to check.',
  'app.verify.batchBound':
    'Checked in this browser: this proof code is in batch {batch}, and its path folds to the batch root {root}….',
  'app.verify.batchUnbound':
    "{forWhom}it is in batch {batch}, and its path folds to the batch root {root}…. Checked here, but against the registry's own proof code.",
  'app.verify.rootReported':
    'The registry reports that root was recorded on {network}{tx}. Its date: {date}.{notLooked}{test}',
  'app.verify.notLooked': ' This page has not looked it up; do that before relying on the date.',
  'app.verify.batchNoStamp': 'The batch has no date stamp on Midnight yet.',
  'app.verify.sigLine': '{forWhom}{kind}, signature checked in this browser. {lead}.',
  'app.verify.sampleDetails': 'Sample details, as the registry reports them:',
  'app.verify.moreSigs': '{forWhom}And {n} more signatures, each checked in this browser.',
  'app.verify.noneVerified': 'The registry reports a signed attestation, but none could be checked in this browser.',
  'app.verify.noneSigned':
    'The holder hasn’t shown any lab signatures here. A lab’s receipts and reports are private unless the holder chooses to show them.',
  'app.verify.badSigs.one': 'One signature the registry reports doesn’t verify in this browser, so it is not counted.',
  'app.verify.badSigs.other':
    '{count} signatures the registry reports don’t verify in this browser, so they are not counted.',
  'app.verify.ownReceipt': '{lead}, linked to your delivery {tx}.',
  'app.verify.ownReceiptTail':
    ' You see this because the plant is in this browser; someone you send the link to sees only the signature line above.',
  'app.verify.sharedTitle': 'Shared by the holder · reported by the registry',
  'app.verify.notGranted': 'This link asked for {list}, which the holder has not chosen to share.',
  'app.verify.unavailable':
    'This link asked for facts about the holder rather than this record ({list}). The registry never answers those.',
  'app.verify.footer': 'Proof code {fp} · only the facts above were sent · no genetics disclosed',
  // components/verify/DisclosedFacts.tsx: the marks, and the facts the holder shared.
  'app.verify.mark.checked': 'Checked in this browser',
  'app.verify.mark.reported': 'Not checked here',
  'app.verify.mark.failed': 'Failed or withdrawn',
  'app.verify.mark.key': 'What the marks mean',
  'app.verify.own.preview':
    "Prior possession: shown only once the registry reports this record's batch anchored, and then as the registry's report.",
  'app.verify.own.anchored':
    "Prior possession: the registry reports this record's batch anchored on {network}.{found}{test}",
  'app.verify.own.found':
    ' This page found that date stamp on Midnight itself (above). It dates the record, not who held it.',
  'app.verify.own.notConfirmed': ' This page has not confirmed it on the chain.',
  'app.verify.own.notAnchored': "Prior possession: not anchored yet, so its date rests on this registry's records.",
  'app.verify.dna.saved': 'The holder saved a DNA report to this record.',
  'app.verify.lineage.intact':
    'The registry reports the lineage intact — an unbroken chain back to the sealed record. This page has not checked it.',
  'app.verify.lineage.notChecked':
    'Lineage: not checked on this page. The registry does not walk descent for a shared link.',
  'app.verify.sealedAt': "Sealed, by the holder's device clock: {date}. This is the holder's own statement.{first}",
  'app.verify.firstStoredBy': ' First stored by this registry: {date}.',
  'app.verify.parents': 'Parents, as the holder states them: {list}',
  'app.verify.noParents': 'No parents recorded.',
  'app.verify.method': 'Breeding method, as the holder states it: {method}',
  'app.verify.noMethod': 'No breeding method recorded.',
  'app.verify.sharedNothing': 'The holder has shared nothing beyond the basics above.',
  'app.verify.notShared': 'Not shared by the holder: {list}.',
  'app.verify.alwaysShown':
    "Always shown: the record ID, its proof code ({fp}), when the registry first stored it, and what this page could check about its batch and any signed attestations shown (a lab's receipt or report only when you choose to show it). The name only when the link carries it (yours do only when you switch that on) or you choose to show it.",
  // components/verify/VerifyExample.tsx: a made-up record, line by line.
  'app.verify.ex.title': 'Example: a made-up record.',
  'app.verify.ex.intro':
    'This is what a check page shows when every check passes. Nothing here was looked up or checked: the grey ticks are examples.',
  'app.verify.ex.status': 'Example',
  'app.verify.ex.name': 'Harbour Pippin (example)',
  'app.verify.ex.verdict': 'Example: “{verdict}”',
  'app.verify.ex.plain1': 'It’s the record this link was made for.',
  'app.verify.ex.plain2':
    'Its date is on Midnight, a public blockchain. On a real record, your browser looks it up there itself.',
  'app.verify.ex.plain3':
    'A key calling itself “Example Lab” signed a DNA report for it. On a real record, your browser checks that signature; whether that key is a lab you trust is your call.',
  'app.verify.ex.plain4': 'The holder saved that DNA report to this record.',
  'app.verify.ex.fact1':
    'This link was made for proof code 3f9a0c41e2b7…, and the registry reports the same proof code for this record.',
  'app.verify.ex.note1':
    "The proof code is in the link itself, so the page can't be fooled into showing another record's checks.",
  'app.verify.ex.fact2':
    'This proof code is in batch 41. On a real record, your browser checks that its path folds to the batch root.',
  'app.verify.ex.note2': 'Your own browser checks that the record is in the batch.',
  'app.verify.ex.fact3':
    'This batch root was written by transaction 9c41e0…b27d in block 2973563 at 2026-10-11 14:03 UTC. On a real record, your browser checks that on Midnight.{test}',
  'app.verify.ex.note3':
    "That transaction, on {network}, is what dates the record. On a real record your browser asks a Midnight indexer for it and checks it wrote this batch root to VeilCore's contract. If no indexer answers, the line says so and the date is only the registry's report: look the transaction up on a Midnight explorer, such as midnightexplorer.com, before relying on it.",
  'app.verify.ex.fact4':
    'Lab report (file SHA-256 7c1e04d2…9b3a51), signed by a key calling itself “Example Lab” (not verified). On a real record, your browser checks the signature.',
  'app.verify.ex.note4':
    'A lab can sign its receipt for a sample, and its lab report, with its own key. Each line says which it is. The page checks the signature; whether the key is a lab you trust is your call.',
  'app.verify.ex.fact5':
    'The holder saved a DNA report to this record. Its file (SHA-256 7c1e04d2…9b3a51) matches the lab report signed by a key calling itself “Example Lab” (not verified). On a real record, your browser checks that signature.',
  'app.verify.ex.note5': 'The holder chooses which facts appear here. Anything not shared is listed as not shared.',
  'app.verify.ex.marks': 'Grey ticks are examples. On a real record, a green tick means your browser checked the line.',
  'app.verify.ex.checkReal': 'Check a real record',
  'app.verify.ex.what': 'What is VeilCore?',
  'app.verify.noNameInLink': "This link doesn't carry the name.",
  'app.verify.field.name': 'Its name',
  'app.verify.nameShared': 'Its name, shown by the holder to anyone with the ID: {name}',
  'app.verify.noNameShared': 'No name recorded.',
  'app.verify.field.bred-by': 'Bred by',
  'app.verify.bredByShared': 'Bred by, as the holder wrote it: {name}',
  'app.verify.noBredBy': 'No breeder recorded.',
  'app.verify.mark.anyName':
    'Anyone can make a key with any name. Each signature below says what is known about its key: not verified, listed on a website, or verified against a public listing.',
  'app.verify.summary.checked': 'Record existed by {date}: this page checked it on Midnight.{test}',
  'app.verify.summary.reported':
    "Record existed by {date}. VeilCore's registry says so; this page hasn't checked it on Midnight yet.{test}",
  'app.verify.summary.yourself': 'Check it yourself',
  'app.verify.self.explorer': 'Open a Midnight explorer for {network}, such as {url} (type the address in yourself).',
  'app.verify.self.anyExplorer': 'Open a Midnight explorer for {network}.',
  'app.verify.self.tx': 'Search for transaction {tx}. Its block time is the date.',
  'app.verify.self.contract': "Check that it succeeded and called VeilCore's contract {contract}.",
  'app.verify.self.noContract': "(the registry didn't name it)",
  'app.verify.self.root':
    "Check that it wrote batch root {root}. An explorer may not show it: the record's evidence bundle, from its holder, says how to read it another way.",
  'app.verify.dnaCheck.help':
    'Have the DNA report file the holder sent you? Choose it to check it is the one saved with this record. The file is read in this browser and never sent anywhere.',
  'app.verify.dnaCheck.button': 'Check a DNA report file',
  'app.verify.dnaCheck.reading': 'Reading the file…',
  'app.verify.dnaCheck.tooBig': 'That file is too large to check here.',
  'app.verify.dnaCheck.matches': '{file} is the DNA report the holder saved with this record.',
  'app.verify.dnaCheck.differs': '{file} is not the DNA report saved with this record.',
  'app.verify.dnaCheck.noSalt':
    'This link doesn’t carry what is needed to check the DNA report file. Ask the holder for their check link and the file.',
  'app.verify.report.fileMatches': 'The file you chose is the one saved.',
  'app.verify.report.fileDiffers': 'The file you chose is not the one saved.',
  'app.verify.report.chooseFile':
    'The holder saved a DNA report to this record. To see which, choose the file the holder sent you: this page checks it against the record, using what is in this link.',
  'app.verify.report.noSaltInLink':
    'The holder saved a DNA report to this record. Which file it is can be checked only with the holder’s own check link and the file.',
  'app.verify.unnamedReceipt':
    'A lab’s receipt for a sample from this record, as the registry reports it. The holder hasn’t shown which lab signed it.',
  // who-vouches.ts: who stands behind each fact on a check page
  'app.verify.who.viaRelay': 'Read through VeilCore’s relay.',
  'app.verify.layers.standard':
    'Checkable with tools VeilCore didn’t write: {list}. The holder’s evidence bundle has the files.',
  'app.verify.layers.btc': 'the Bitcoin stamp (the OpenTimestamps client)',
  'app.verify.layers.tsa': 'a timestamp authority’s token (OpenSSL)',
  'app.verify.layers.tx': 'that the Midnight transaction exists, succeeded and when (any Midnight explorer)',
  'app.verify.layers.path': 'the path from the proof code to the batch root (any SHA-256 tool)',
  'app.verify.layers.sigs': 'lab signatures (any Ed25519 tool)',
  'app.verify.layers.veilcore': 'VeilCore-specific, not yet audited: {list}.',
  'app.verify.layers.page': 'the checks this page runs',
  'app.verify.layers.root': 'reading the batch root from Midnight, which needs VeilCore’s compiled contract',
  'app.verify.layers.key': 'how the record’s key is bound to it',
  'app.verify.layers.title': 'How someone who disagrees can check this',
  'app.verify.signerClock': 'Dated only by the signer’s clock.',
  'app.verify.who.title': 'What each fact rests on',
  'app.verify.who.date': 'The Midnight date',
  'app.verify.who.date.chain': 'Midnight. This page checked it there itself.',
  'app.verify.who.date.chainTest':
    'A Midnight test network. This page checked it there itself: practice, not a date to rely on.',
  'app.verify.who.date.registry': 'VeilCore’s registry says so. This page hasn’t checked it on Midnight.',
  'app.verify.who.date.batchOnly':
    'Midnight dated the batch, and this page checked that there. Only VeilCore’s registry says this record is in it: the link carries no proof code to check.',
  'app.verify.who.date.pending': 'Nothing yet. This page has no Midnight date for its batch.',
  'app.verify.who.date.unchecked':
    'Nothing checked: this page couldn’t check the date right now. Try again in a minute.',
  'app.verify.who.code': 'The proof code',
  'app.verify.who.code.page': 'This page: it matches the one in the link you were sent.',
  'app.verify.who.code.registry': 'VeilCore’s registry. The link you were sent carries no proof code to match it with.',
  'app.verify.who.words': 'The name and details',
  'app.verify.who.words.holder':
    'The holder, in their own words. This page checks only that the name matches the proof code, not that anything is true.',
  'app.verify.who.date.failed': 'Nothing: this page’s check on Midnight failed (see below).',
  'app.verify.who.words.differs': 'The holder’s words, but the name shown doesn’t match the proof code (see below).',
  'app.verify.who.words.unchecked': 'The holder, in their own words. Nothing checks them.',
  'app.verify.who.lab': 'A laboratory',
  'app.verify.who.lab.none': 'This page hasn’t checked any laboratory’s signature.',
  'app.verify.who.signed': '{who}. This page checked the signature.',
  'app.verify.who.withdrawn': 'Its website has since stopped listing this key (below).',
  'app.verify.who.signedUnbound':
    '{who}, as VeilCore’s registry reports it. The link carries no proof code to check it with.',
  'app.verify.who.more': 'More signatures',
  'app.verify.who.moreText': '{n} more, listed below.',
  'app.verify.who.date.none': 'Nothing yet. As far as this page can tell, it isn’t in a dated batch.',
  'app.verify.who.code.recomputed': 'This page: worked out here from what the link carries.',
  'app.verify.who.file': 'The file',
  'app.verify.who.file.noMatch': 'Your own device: the file you picked is not the one sealed. Nothing was sent.',
  'app.verify.who.file.match': 'Your own device: the file you picked is the one sealed. Nothing was sent.',
  'app.verify.who.file.none': 'No file was sealed with this document.',
  'app.verify.who.file.waiting': 'Your own device, once you pick the file above. Nothing is sent.',
  'app.verify.who.signedUnboundMatched':
    'A key registered as {who}, as VeilCore’s registry reports it. VeilCore’s operator matched the name to a public listing (below). The link carries no proof code to check the signature with.',
  'app.verify.who.signedMatched':
    'A key registered as {who}. This page checked the signature. VeilCore’s operator matched the name to a public listing (below); that isn’t VeilCore vouching for the lab.',
  'app.verify.who.typed': 'What’s typed (title, holder, issuer, notes)',
  'app.verify.who.typed.holder':
    'The holder, in their own words. This page checks only that they match the proof code, not that they’re true.',
  'app.verify.who.btc': 'The Bitcoin stamp',
  'app.verify.who.btc.pending':
    'Nothing on Bitcoin yet: only a promise from the stamping servers, not yet in a Bitcoin block.',
  'app.verify.who.btc.reported':
    'VeilCore’s registry says it is in Bitcoin block {height}. This page hasn’t checked it on Bitcoin.',
  'app.verify.who.btc.reportedAny':
    'VeilCore’s registry says it is in a Bitcoin block. This page hasn’t checked it on Bitcoin.',
  'app.verify.who.btc.checking': 'Checking on Bitcoin…',
  'app.verify.who.btc.linked':
    'Checked in this browser: block {height}’s proof of work and its link to checkpoint {checkpoint}, a block this website pins. The block holds this batch’s stamp. Block time: {time}.',
  'app.verify.who.btc.explorers':
    'The block explorers’ word ({explorers}): block {height} holds this batch’s stamp. This browser checked the block’s own proof of work, but it is too far from every checkpoint this website pins to link it.',
  'app.verify.who.btc.failed.stamp': 'Nothing: the stamp file isn’t about this batch, or this browser can’t read it.',
  'app.verify.who.btc.failed.mismatch': 'Nothing: the block the stamp names doesn’t hold this batch’s stamp.',
  'app.verify.who.btc.failed.headers':
    'Nothing: the block headers the explorers gave don’t check out, or the two explorers don’t agree.',
  'app.verify.who.btc.unreachable':
    'VeilCore’s registry says it is in a Bitcoin block. This browser couldn’t reach the block explorers to check it.',
  'app.verify.who.btc.check': 'Check on Bitcoin',
  'app.verify.who.btc.again': 'Try again',
  'app.verify.who.btc.note':
    'Asks mempool.space and blockstream.info for block headers. They see this browser’s internet address, that it is checking a VeilCore batch, and which block; not the record.',
  'app.verify.who.btc.linkedUp':
    'Checked in this browser: block {height}’s proof of work and its link up from checkpoint {checkpoint}, a block this website pins, through blocks mined at Bitcoin’s real difficulty. The block holds this batch’s stamp. Block time, as its miner set it: {time}. A later checkpoint would check it more strongly.',
  'app.verify.who.btc.batchOnly':
    'This browser checked that the batch’s stamp is in Bitcoin block {height}, linked to checkpoint {checkpoint}. Only VeilCore’s registry says this record is in that batch: the link you were sent carries no proof code to check it.',
  // Summit 5b item 15: wherever a record is shown to someone else.
  'app.verify.checkYourself':
    'Check it yourself: open {site}/verify and enter the record identifier, or use a checker you installed. Don’t rely only on a page someone sent you.',
  'app.verify.addressBar': 'Make sure the address bar says {site}.',
  'app.verify.doc.title': 'This record is a document',
  'app.verify.doc.what':
    'A grow batch, a harvest lot, a lab report or another document. What it says is not published here: this page checks only its date.',
  'app.verify.doc.how':
    'To see what it says and check its file, open the document link that whoever sealed it gave you, or ask them for it.',
  'app.verify.doc.open': 'Check a document',
};
