// The record app in English: lab results, version 2 (veilcore/lab-result.ts; docs/lab-signing.md, "Version 2").
// The lab's tools (sign one result, or a spreadsheet's worth), the result's facts wherever they
// show, and the page that checks a result file. Source text; see log.ts.
// SPDX-License-Identifier: Apache-2.0

export const labresult = {
  // ---- kinds of result ----
  'app.lr.kind.numbers': 'Numbers under a published form',
  'app.lr.kind.pathogen': 'Pathogen or viroid test',
  'app.lr.kind.match': 'Genotype comparison with another record',
  'app.lr.kind.lineage': 'Parentage check',
  'app.lr.kind.dna-mark': 'DNA mark',
  'app.lr.kind.retraction': 'Withdrawal of an earlier result',

  // ---- the calls' forms (public/schemas/pathogen-v1.json and the others; field-set.ts) ----
  'app.doc.schema.pathogen': 'Pathogen or viroid test (the call)',
  'app.doc.schema.genetic-match': 'Comparison with another record (the call)',
  'app.doc.schema.lineage-check': 'Parentage check (the call)',
  'app.doc.schema.dna-mark': 'DNA mark (the call)',
  'app.doc.schema.lab-retraction': 'Withdrawal of a lab result',
  'app.doc.slot.detected': 'Detected (1 yes, 0 no)',
  'app.doc.slot.ct': 'Ct',
  'app.doc.slot.matches': 'Match (1 yes, 0 no)',
  'app.doc.slot.compared': 'Markers compared',
  'app.doc.slot.differing': 'Markers that differ',
  'app.doc.slot.consistent': 'Consistent (1 yes, 0 excluded)',
  'app.doc.slot.conflictsFirst': 'Conflicts with the first parent',
  'app.doc.slot.conflictsSecond': 'Conflicts with the second parent',
  'app.doc.slot.found': 'Mark found (1 yes, 0 no)',
  'app.doc.slot.withdrawn': 'Withdrawal',

  // ---- the result's facts (ResultFacts.tsx) ----
  'app.lr.f.kind': 'Kind of result',
  'app.lr.f.subject': 'Record the sample was sent under (proof code)',
  'app.lr.f.sampleId': 'Sample ID',
  'app.lr.f.accession': 'Lab accession number',
  'app.lr.f.method': 'Method',
  'app.lr.f.panel': 'Marker panel',
  'app.lr.f.version': '{id}, version {version}',
  'app.lr.f.tested': 'Date tested',
  'app.lr.f.received': 'Date received',
  'app.lr.f.qc': 'Run and QC',
  'app.lr.f.target': 'Tested for',
  'app.lr.f.sampleType': 'Sample type',
  'app.lr.f.call': 'Result',
  'app.lr.f.ct': 'Target Ct',
  'app.lr.f.other': 'Compared with a sample sent under (proof code)',
  'app.lr.f.compared': 'Markers compared',
  'app.lr.f.differing': 'Markers that differ',
  'app.lr.f.parents': 'Parents named (proof codes)',
  'app.lr.f.conflicts': 'Conflicts with each parent named',
  'app.lr.f.seal': 'Mark seal (the sequence isn’t in it)',
  'app.lr.f.label': 'Mark name',
  'app.lr.f.code': 'Result code',
  'app.lr.call.detected': 'Detected',
  'app.lr.call.notDetected': 'Not detected',
  'app.lr.call.match': 'Same genotype at the markers compared',
  'app.lr.call.noMatch': 'Different genotype at the markers compared',
  'app.lr.call.consistent': 'Consistent with the parents named',
  'app.lr.call.excluded': 'Excluded',
  'app.lr.call.found': 'Mark found',
  'app.lr.call.notFound': 'Mark not found',
  'app.lr.call.withdrawn': 'Withdraws the result it names',
  'app.lr.reason.re-test': 're-test',
  'app.lr.reason.correction': 'correction',
  'app.lr.reason.retraction': 'withdrawal',
  'app.lr.replacesLine': 'Replaces result {code} ({reason}).',
  'app.lr.note.lineage':
    'Consistent with descent is not proof of descent: it says no marker the lab compared rules these parents out.',
  'app.lr.note.mark':
    'The mark’s sequence is sealed: only a salted SHA-256 of it is in the result. The lab that recorded it holds the sequence, which can be checked against this seal in a dispute. VeilCore doesn’t mark or test DNA.',
  'app.lr.note.never':
    'VeilCore didn’t take or test this sample and doesn’t vouch for the result. It shows that this lab’s key signed this result, and the batch date shows it existed by then. That the sample came from the named record is the sender’s word unless a custody record shows more.',

  // ---- the lab's tools (LabResultsPage.tsx) ----
  'app.lr.tools.title': 'Sign lab results',
  'app.lr.tools.intro':
    'For a lab: sign each result together with the record the sender named for the sample, the method, the sample ID and your accession number. Each result is kept as a record you hold and dated in the next batch. Give each result, as its own file, to whoever sent that sample.',
  'app.lr.tools.testOnly': 'Lab results are on the test network only. They aren’t on veilcore.org yet.',
  'app.lr.tools.setUp': 'Set up your lab’s signing key first.',
  'app.lr.tools.single': 'One result',
  'app.lr.tools.csv': 'From a spreadsheet (CSV)',
  'app.lr.tools.open': 'Sign lab results',
  'app.lr.tools.check': 'Check a result file',
  'app.lr.tools.signedOne': 'Signed and kept',
  'app.lr.tools.signedMany': 'Signed and kept: {n}',
  'app.lr.tools.signedText':
    'Each is a record you hold, dated in the next batch. Give each file to whoever sent the sample: they can check it and add it to their own records.',
  'app.lr.tools.download': 'Download the result file',
  'app.lr.tools.downloadAll': 'Download each result as its own file (zip)',
  'app.lr.tools.summary': 'Download a summary for your LIMS (CSV)',
  'app.lr.tools.bound': 'Your lab’s name is on it.',
  'app.lr.tools.notBound':
    'Signed and kept, but your lab’s name isn’t on {n} of them yet ({error}). A checker sees only your key until it is: use “Add your lab’s name” below.',
  'app.lr.tools.markOf': 'Sample ID: {id}',
  'app.lr.tools.markTab.one':
    'A mark’s sequence file isn’t downloaded yet. It stays offered on this page until you download it. Switch anyway?',
  'app.lr.tools.markTab.other':
    '{count} marks’ sequence files aren’t downloaded yet. They stay offered on this page until you download them. Switch anyway?',
  'app.lr.tools.markDownloaded': 'Downloaded. Keep this file safe.',
  'app.lr.tools.markDownloadAgain': 'Download again',
  'app.lr.tools.marksWaiting.one': '1 mark sequence file waiting to download',
  'app.lr.tools.marksWaiting.other': '{count} mark sequence files waiting to download',
  'app.lr.tools.markKeep':
    'Download the mark’s sequence file and keep it safe. Without it the sequence can’t be shown in a dispute, and VeilCore doesn’t keep a copy.',
  'app.lr.tools.markDownload': 'Download the mark’s sequence file',
  'app.lr.tools.another': 'Sign another',
  'app.lr.tools.failed': 'Nothing was signed: {error}',
  'app.lr.tools.rowFailed': 'Not signed: {problem}',
  'app.lr.tools.yours': 'Results you signed',
  'app.lr.tools.none': 'None yet.',

  // ---- one result (ResultForm.tsx) ----
  'app.lr.form.kind': 'What kind of result',
  'app.lr.form.subject': 'Proof code the sender gave for this sample',
  'app.lr.form.subjectHelp':
    'Scan the QR code beside the proof code on the sample’s record, or on its label, or paste the code (64 characters). A USB barcode scanner works too: click in this box, then scan.',
  'app.lr.form.subjectBadCheck':
    'That code didn’t read correctly. Scan it again. If a USB scanner keeps doing this, set the scanner to the same keyboard layout as this computer.',
  'app.lr.form.subjectNotCode':
    'That isn’t a proof code. Scan the QR code beside the proof code on the sample’s record, or on its label, or paste the 64-character code.',
  'app.lr.form.sampleId': 'Sample ID (the sender’s)',
  'app.lr.form.accession': 'Your accession number',
  'app.lr.form.method': 'Method or SOP',
  'app.lr.form.methodVersion': 'Method version',
  'app.lr.form.panel': 'Marker panel (optional)',
  'app.lr.form.panelVersion': 'Panel version',
  'app.lr.form.tested': 'Date tested',
  'app.lr.form.received': 'Date received (optional)',
  'app.lr.form.title': 'Name of this result (optional)',
  'app.lr.form.qc': 'Run and QC details (optional)',
  'app.lr.form.qcName': 'QC figure',
  'app.lr.form.qcValue': 'Value',
  'app.lr.form.qcAdd': 'Add a QC figure',
  'app.lr.form.qcRemove': 'Remove',
  'app.lr.form.target': 'Tested for (pick or type, for example HLVd)',
  'app.lr.form.sampleType': 'Sample type (leaf, root, petiole, TC plantlet, pooled…)',
  'app.lr.form.call': 'Result',
  'app.lr.form.ct': 'Target Ct (optional)',
  'app.lr.form.other': 'Proof code the other sample was sent under',
  'app.lr.form.compared': 'Markers compared (optional)',
  'app.lr.form.differing': 'Markers that differ (optional)',
  'app.lr.form.parent1': 'Proof code of the first parent',
  'app.lr.form.parent2': 'Proof code of the second parent (optional)',
  'app.lr.form.conflicts1': 'Conflicts with the first parent (optional)',
  'app.lr.form.conflicts2': 'Conflicts with the second parent (optional)',
  'app.lr.form.sequence': 'The mark’s sequence (A, C, G, T)',
  'app.lr.form.sequenceHelp':
    'Paste the sequence or a FASTA entry: header lines and spaces are ignored. Sealed in this browser and never sent. Only a salted SHA-256 of it goes into the result.',
  'app.lr.form.markLabel': 'Your name for the mark (optional)',
  'app.lr.form.markIntro':
    'The mark is a DNA sequence your lab recorded for this line: one already in its genome, or a tag applied to the material. VeilCore doesn’t mark or test DNA: it dates your lab’s signed record of it.',
  'app.lr.form.compareIntro':
    'Records are named by proof code only. No genotype goes into the result or anywhere else.',
  'app.lr.form.replaces': 'Replaces an earlier result of yours (optional)',
  'app.lr.form.withdraws': 'The result to withdraw',
  'app.lr.form.replacesNone': 'None',
  'app.lr.form.replacesCode': 'Or its result code',
  'app.lr.form.reason': 'Why',
  'app.lr.form.sign': 'Sign this result',
  'app.lr.form.signing': 'Signing…',
  'app.lr.form.numbersIntro': 'Type the numbers exactly as in your report.',

  // ---- the spreadsheet (ResultsCsv.tsx) ----
  'app.lr.csv.kind': 'What the rows are',
  'app.lr.csv.defaults': 'The same for every row (a column in the file overrides it)',
  'app.lr.csv.template': 'Download a template',
  'app.lr.csv.choose': 'Choose the CSV file',
  'app.lr.csv.intro':
    'One row per sample and target. Each row becomes its own signed result. A USB barcode scanner can fill the subject column: click a cell in it and scan each sample’s QR code.',
  'app.lr.csv.ready': '{ok} ready to sign. {bad} won’t be signed: fix them and run them again.',
  'app.lr.csv.empty': 'The file has no rows under its header.',
  'app.lr.csv.columns': 'The file has no column for: {cols}. Every row needs them; the template has every column.',
  'app.lr.csv.row': 'Row {line}: {problem}',
  'app.lr.csv.sign.one': 'Sign {count} result',
  'app.lr.csv.sign.other': 'Sign {count} results',
  'app.lr.csv.progress': 'Signed {done} of {total}…',
  'app.lr.csv.needs': 'Every row needs these columns:',
  'app.lr.csv.col.subject': 'the proof code the sender gave for the sample',
  'app.lr.csv.col.sampleId': 'the sender’s sample ID',
  'app.lr.csv.col.accession': 'your lab’s reference for the sample',
  'app.lr.csv.col.typed': 'or type them once above, for every row',
  'app.lr.csv.col.result.pathogen': '“detected” or “not detected”',
  'app.lr.csv.col.result.match': '“match” or “no match”',
  'app.lr.csv.col.result.lineage': '“consistent” or “excluded”',
  'app.lr.csv.col.other': 'the proof code of the record compared with',
  'app.lr.csv.col.parent': 'a parent’s proof code (parent 2 for the other parent, if both were checked)',
  'app.lr.csv.also.pathogen':
    'Read too, when there: tested (if empty, the date above), received, ct, any “qc: …” column, replaces and reason.',
  'app.lr.csv.also.match':
    'Read too, when there: tested (if empty, the date above), received, other sample id, panel, panel version, compared, differing, any “qc: …” column, replaces and reason.',
  'app.lr.csv.also.lineage':
    'Read too, when there: tested (if empty, the date above), received, panel, panel version, compared, conflicts 1, conflicts 2, any “qc: …” column, replaces and reason.',
  'app.lr.csv.templateHas': 'The template has every column, with one example row.',
  'app.lr.csv.readyAll': '{ok} ready to sign.',
  'app.lr.tools.run': 'Run {run} of {runs}: rows {first} to {last}, {n} signed',
  'app.lr.tools.runOne': 'Run {run} of {runs}: row {first}, {n} signed',
  'app.lr.tools.runDownload': 'Download run {run}',
  'app.lr.tools.runFailed.one':
    'Run {run} of {runs} couldn’t be saved ({error}). That run and any after it weren’t signed: {count} row, listed as not signed in the summary. The runs before it are signed. Choose the same file again: rows already signed are found and skipped.',
  'app.lr.tools.runFailed.other':
    'Run {run} of {runs} couldn’t be saved ({error}). That run and any after it weren’t signed: {count} rows, listed as not signed in the summary. The runs before it are signed. Choose the same file again: rows already signed are found and skipped.',
  'app.lr.tools.unsure.heading': 'No clear answer from the registry',
  'app.lr.tools.unsure.single':
    'The registry didn’t give a clear answer ({error}), so these results may or may not have been saved. Choose the same file again: rows that were saved are found and skipped, and the rest are signed. The summary lists these rows as not confirmed.',
  'app.lr.tools.unsure.run':
    'Run {run} of {runs} didn’t get a clear answer from the registry ({error}), so it may or may not have been saved.',
  'app.lr.tools.unsure.before': 'The runs before it are signed.',
  'app.lr.tools.unsure.after': 'The runs after it weren’t signed.',
  'app.lr.tools.unsure.again':
    'Choose the same file again: rows that were saved are found and skipped, and the rest are signed. The summary lists that run’s rows as not confirmed.',
  'app.lr.tools.unsure.waiting':
    'Couldn’t reach the registry to check what it saved. Nothing more is signed until it answers: try again in a moment.',
  'app.lr.tools.unsure.checked':
    'Checked with the registry: rows it saved are found now. Look at the rows again, then sign.',
  'app.lr.tools.unsure.form':
    'The registry didn’t give a clear answer ({error}), so this result may or may not have been saved. Tap “Sign this result” again: this page checks with the registry first, so a result that was saved isn’t signed again.',
  'app.lr.tools.unsure.formFound':
    'Checked with the registry: this result was saved after all. It is listed under “Results you signed”. Nothing new was signed.',
  'app.lr.tools.unsigned': 'Rows not signed: {n}. The summary lists each one, with why.',
  'app.lr.csv.runs':
    'More than {n} rows: they are signed in {runs} runs of up to {n}, one after another. Each run is saved on its own, and you can download each one.',
  'app.lr.csv.tooMany':
    'This file has {rows} rows, and one file signs at most {n}, in runs of {size}. Nothing was read: split it, and start the next file at line {next}.',
  'app.lr.csv.missing': 'Missing: {cols}.',
  'app.lr.csv.dupes.one':
    '{count} of these rows was already signed in this browser: the same record, sample ID, accession and result (row {rows}). Signing it again makes a second copy.',
  'app.lr.csv.dupes.other':
    '{count} of these rows were already signed in this browser: the same record, sample ID, accession and result (rows {rows}). Signing them again makes a second copy of each.',
  'app.lr.csv.dupesSkip': 'Skip them: sign only the new rows',
  'app.lr.csv.dupesAgain': 'Sign them again',
  'app.lr.csv.nothingNew': 'Nothing new to sign.',
  'app.lr.tools.skipped.one':
    'Skipped {count} row already signed in this browser. The summary lists it with the code it was signed under.',
  'app.lr.tools.skipped.other':
    'Skipped {count} rows already signed in this browser. The summary lists them with the code each was signed under.',
  'app.lr.form.subjectEnd': 'Last 6 characters of this proof code',
  'app.lr.form.subjectEndCheck':
    'Check they match the end of the proof code the sender gave for this sample (on their certificate or record page).',

  // ---- why a result can't be used ----
  'app.lr.problem.unreadable': 'It can’t be read.',
  'app.lr.problem.format': 'It isn’t a version 2 lab result.',
  'app.lr.problem.kind': 'The kind of result isn’t one this format has.',
  'app.lr.problem.subject': 'The proof code of the record tested is 64 hex characters.',
  'app.lr.problem.sampleId': 'Type the sample ID: one line.',
  'app.lr.problem.accession': 'Type your accession number: one line.',
  'app.lr.problem.method': 'Name the method and its version.',
  'app.lr.problem.panel': 'Name the panel and its version, or neither.',
  'app.lr.problem.tested':
    'The date tested is a real date. Write it as YYYY-MM-DD (03/11/2026 could be 3 November or 11 March).',
  'app.lr.problem.received': 'The date received is a real date, not after the date tested.',
  'app.lr.problem.qc': 'Each QC figure needs a name and a value, at most 8, names not repeated.',
  'app.lr.problem.result': 'Choose the result.',
  'app.lr.problem.target': 'Name what was tested for.',
  'app.lr.problem.sampleType': 'Name the kind of sample.',
  'app.lr.problem.ct':
    'Ct is a number under 100 with at most two decimals (24.13, not 24.1287). Round it in the file the way your report shows it.',
  'app.lr.problem.other': 'Name the other record by its proof code, not the sample’s own.',
  'app.lr.problem.parents': 'Name one or two parents by proof code, each once, not the sample’s own record.',
  'app.lr.problem.counts': 'Counts are whole numbers, and no more can differ than were compared.',
  'app.lr.problem.seal': 'A mark is 10 to 100,000 letters, A, C, G or T only.',
  'app.lr.problem.label': 'The mark’s name is one line.',
  'app.lr.problem.replaces': 'Name the result replaced by its 64-character code, with a reason.',
  'app.lr.problem.form': 'Choose the form of the numbers.',
  'app.lr.problem.file': 'The result statement isn’t the one the lab signed.',
  'app.lr.problem.issued': 'The record’s date isn’t the date tested.',
  'app.lr.problem.calls':
    'The signed numbers don’t agree with the result, or one that names what was compared is missing.',
  'app.lr.problem.signature': 'The signature doesn’t check: it wasn’t made for this result by that key.',

  // ---- checking a result file (LabResultCheck.tsx) ----
  'app.lr.check.title': 'Check a lab result',
  'app.lr.check.intro':
    'Choose the result file a lab gave you. It is checked in this browser. Nothing in it is sent unless you ask for the lab’s name: then only the result’s code goes to the registry.',
  'app.lr.check.choose': 'Choose the result file',
  'app.lr.check.viabilityTestOnly':
    'This is a viability result (a test before or after a kill step). Those are on the test network only for now, so this page doesn’t read it.',
  'app.lr.check.bad': 'This result can’t be used: {problem}',
  'app.lr.check.looking': 'Looking up whose key it is…',
  'app.lr.check.noSalt':
    'This result was signed before labs’ names on results were salted, so its lab’s name isn’t looked up: the old kind of name link could show which record a lab tested. The signature still checks. To have the lab’s name shown, ask the lab to sign the result again.',
  'app.lr.check.replacedBy': 'Replaced by result {code}, signed by the same key ({reason}).',
  'app.lr.check.namesOther':
    'It names result {code} as replaced. That result isn’t in this file, or another key signed it, so nothing here changes it.',
  'app.lr.check.disputeTitle': 'In a dispute: check the mark’s sequence file',
  'app.lr.check.disputeText':
    'The lab that recorded the mark keeps a file with the sequence. Choose it to see whether it is the sequence sealed in this result. It is checked here and not sent.',
  'app.lr.check.disputeChoose': 'Choose the sequence file',
  'app.lr.check.disputeYes':
    'It matches: this is the sequence the lab sealed ({n} letters) by this result’s date. Whether a plant in dispute carries it needs a new test of that plant.',
  'app.lr.check.disputeNo': 'It doesn’t match this result’s seal.',
  'app.lr.check.disputeBad': 'That file isn’t a mark’s sequence file.',
  'app.lr.check.add': 'Add it as a record you hold',
  'app.lr.check.addText':
    'This sample was sent under one of your records. Add the result to that record to publish the lab’s signature on Midnight. You can then show the result (for example “not detected”) without showing the rest.',
  'app.lr.check.open': 'Open the record',
  'app.lr.check.find': 'Find the record this sample was sent under',
  'app.lr.check.finding': 'Looking in your records…',
  'app.lr.check.notYours':
    'The sample isn’t from one of the records in this browser, so there is nothing to add it to.',
  'app.lr.check.yours': 'You signed this result: it is in your records.',
  'app.lr.check.signedHere': 'You signed this result.',
  'app.lr.check.autoFinding': 'Looking for it in your records…',

  // ---- on a record and in the lab's delivery flow ----
  'app.lr.panelTitle': 'Lab result',
  'app.lr.inReport': 'The lab’s signed result with this report ({kind}):',
  'app.lr.out.title': 'A signed result with this report (optional)',
  'app.lr.out.text':
    'Bound to this delivery’s record, with the method and the sample. It is sealed into a record you sign and sent locked with the report. The breeder can show the result without showing the rest.',
  'app.lr.f.otherSampleId': 'Other sample ID',
  'app.lr.f.counts': '({compared} markers compared, {differing} differ)',
  'app.lr.note.match':
    'A match says the two samples gave the same calls at the markers the lab compared, within the lab’s own rule. It doesn’t say they are the same plant or the same variety, and it says nothing about markers that weren’t compared.',
  'app.lr.note.current':
    'This is what the lab signed, tested on {tested}. A later result may replace it: ask the lab or the holder for the latest result for this sample.',
  'app.lr.tools.downloadOne': 'Download',
  'app.lr.tools.archive': 'Download all results in one file (for your records, not to send)',
  'app.lr.tools.withdrawFailed':
    'Result {code} still carries your lab’s name: withdrawing it failed ({error}). Sign the withdrawal again from the browser where {code} was signed.',
  'app.lr.tools.markFirst': 'Save the mark’s sequence file before you sign another.',
  'app.lr.tools.nameRetry': 'Add your lab’s name to {n} results',
  'app.lr.tools.nameLeft': 'Added to {named}. {left} still to do ({error}): try again in a minute.',
  'app.lr.tools.nameDone': 'Your lab’s name is now on {named} more results.',
  'app.lr.form.qcUsual': 'Add the usual qPCR run details',
  'app.lr.form.otherSampleId': 'The other sample’s ID (optional)',
  'app.lr.problem.csvResult':
    'The result cell isn’t one this kind of result takes (for a pathogen test: detected or not detected).',
  'app.lr.problem.inconclusive':
    'Only detected or not detected can be signed. An inconclusive or invalid result isn’t signed: re-test it and sign the re-test.',
  'app.lr.problem.future': 'The date tested is after tomorrow. Check it.',
  'app.lr.problem.duplicate': 'The same accession, sample and target are already on another line of this file.',
  'app.lr.check.nameText':
    'To show the lab’s name, the result’s code is sent to the registry, which looks up the lab’s own binding. Nothing else in the file is sent.',
  'app.lr.check.nameFind': 'Find the lab’s name',
  'app.lr.check.replaced':
    'The lab replaced this result with a later one. Its signature still checks: this is what the lab signed, but ask the lab or the holder for the latest result for this sample.',
  'app.lr.check.withdrawn':
    'This lab no longer stands behind this result. The signature still checks. It may have been replaced by a later result: ask the lab or the holder for the latest result for this sample.',
  'app.lr.claim.onlyCall':
    'This claim covers the result only. What was tested for, or which records were compared, is in the lab’s result file, not in this claim. If you have that file, choose it: it is checked here, against this claim, and not sent.',
  'app.lr.claim.choose': 'Choose the lab’s result file',
  'app.lr.claim.same': 'The result file is for the same signed result as this claim:',
  'app.lr.claim.otherResult': 'That file is for a different result, not the one this claim is about.',
  'app.lr.tools.markLeaveKept.one':
    'A mark’s sequence file isn’t downloaded. If you go elsewhere in VeilCore, it is still offered on this page when you come back. If you close or reload this tab, it is lost for good, and its seal can never be opened in a dispute. Leave anyway?',
  'app.lr.tools.markLeaveKept.other':
    '{count} marks’ sequence files aren’t downloaded. If you go elsewhere in VeilCore, they are still offered on this page when you come back. If you close or reload this tab, they are lost for good, and their seals can never be opened in a dispute. Leave anyway?',
  'app.lr.problem.ctMissing':
    'A detected result with no Ct (Undetermined, N/A, >40) contradicts itself. Check that the result and Ct columns aren’t mixed up.',
  'app.lr.problem.bindingSalt': 'The salt of the lab’s name isn’t in its form: 64 hex characters, not all the same.',
  // ---- a viability result: a sample before or after a kill step (ResultForm, ResultFacts, LabResultCheck) ----
  'app.lr.kind.viability': 'Viability test before or after a kill step',
  'app.doc.schema.viability': 'Viability test (the call)',
  'app.doc.slot.recovered': 'Viable organisms recovered (1 yes, 0 none)',
  'app.doc.slot.stage': 'Sample taken (0 before the kill step, 1 after)',
  'app.lr.f.stage': 'Sample taken',
  'app.lr.f.batch': 'Batch or lot',
  'app.lr.f.killStep': 'Kill step (as the sender stated it)',
  'app.lr.f.recovers': 'What the test recovers',
  'app.lr.f.portion': 'Portion tested',
  'app.lr.f.cultures': 'Media and incubation',
  'app.lr.f.culture': '{medium}: {time} at {temperature}',
  'app.lr.f.lod': 'Limit of detection',
  'app.lr.f.count': 'Result, as reported',
  'app.lr.f.controls': 'Controls',
  'app.lr.f.positiveGrew': 'positive control ({control}) grew',
  'app.lr.f.negativeClean': 'negative control, no growth',
  'app.lr.f.sampled': 'Date sampled',
  'app.lr.f.strain': 'Strain record the batch was made from (proof code)',
  'app.lr.f.before': 'Before-sample result it names (code)',
  'app.lr.stage.before': 'Before the kill step',
  'app.lr.stage.after': 'After the kill step',
  'app.lr.call.recovered': 'Viable organisms recovered',
  'app.lr.call.noneRecovered': 'No viable organisms recovered',
  'app.lr.note.noneRecovered':
    'The lab reported no viable organisms recovered from {portion}, under {method} (version {version}), with a limit of detection of {lod}.',
  'app.lr.note.recovered': 'The lab reported viable organisms recovered from {portion}, under {method}.',
  'app.lr.note.viabilityLimits':
    'This is what the lab found in the portion it tested, under these conditions, and no more. A test recovers only what grows on its media, in its time and at its temperature, above its limit of detection: organisms that are injured, dormant (spores) or need other conditions may not grow, and a portion may not stand for the whole batch. That the sample came from this batch, and the batch from this strain, is the sender’s word.',
  'app.lr.note.strain': 'The strain record is named by its proof code only: nothing in that record is in this result.',
  'app.lr.form.viabilityIntro':
    'For a sample taken before or after a kill step, such as a heat treatment or an inactivation. Type what your report says. Sign only a valid run: the positive control grew and, if you ran one, the negative control didn’t.',
  'app.lr.form.read': 'Date read (end of incubation)',
  'app.lr.form.batch': 'Batch or lot ID',
  'app.lr.form.stage': 'When the sample was taken',
  'app.lr.form.killStep': 'Kill step: method and parameters',
  'app.lr.form.killStepHelp': 'As the sender states it, for example “steam, 95 °C core for 30 min”.',
  'app.lr.form.beforePick': 'The before-sample result for this batch (optional)',
  'app.lr.form.beforeCode': 'Or its result code',
  'app.lr.form.before': 'The before-sample result’s code (optional)',
  'app.lr.form.beforeHelp': 'Links this result to the same batch’s before-sample result, signed by your lab.',
  'app.lr.form.strain': 'Proof code of the strain record the batch was made from',
  'app.lr.form.strainHelp':
    'From the sender: 64 characters. Only the code goes into the result, nothing in the record. It can be the same as the sample’s.',
  'app.lr.form.sampled': 'Date sampled',
  'app.lr.form.recovers': 'What the test recovers (the production strain, total yeasts and moulds…)',
  'app.lr.form.portion': 'Portion tested and its amount (25 g of meal in 225 mL broth…)',
  'app.lr.form.cultures': 'Media and incubation',
  'app.lr.form.culture.medium': 'Medium',
  'app.lr.form.culture.time': 'Time',
  'app.lr.form.culture.temperature': 'Temperature',
  'app.lr.form.cultureAdd': 'Add a medium',
  'app.lr.form.lodValue': 'Limit of detection',
  'app.lr.form.unit': 'Unit (CFU/g, CFU per 25 g…)',
  'app.lr.form.countValue': 'Count as reported (optional: leave empty if the method gives none)',
  'app.lr.form.positive': 'Positive control (organism and amount)',
  'app.lr.form.positiveGrew': 'Positive control',
  'app.lr.form.negativeGrew': 'Negative control',
  'app.lr.control.grew': 'Grew',
  'app.lr.control.noGrowth': 'No growth',
  'app.lr.control.notRun': 'Not run',
  'app.lr.form.qcUsualViability': 'Add the usual run details',
  'app.lr.problem.batch': 'Type the batch or lot ID: one line.',
  'app.lr.problem.stage': 'Say whether the sample was taken before or after the kill step.',
  'app.lr.problem.killStep': 'An after-sample names its kill step: method and parameters, one line.',
  'app.lr.problem.before': 'Name the before-sample result by its 64-character code. Only an after-sample names one.',
  'app.lr.problem.strain': 'Give the strain record’s proof code: 64 characters.',
  'app.lr.problem.sampled': 'The date sampled is a real date, not after the date received or the date read.',
  'app.lr.problem.portion': 'Name the portion tested and its amount.',
  'app.lr.problem.cultures': 'Give each medium with its time and temperature: 1 to 4, none repeated.',
  'app.lr.problem.lod': 'The limit of detection is a number above 0, with its unit (no exponent: write 1000, not 1e3).',
  'app.lr.problem.count':
    'When viable organisms were recovered, a count is optional (an enrichment test gives none); when given, it is above 0, with its unit. When none were, there is no count: the limit of detection says it.',
  'app.lr.problem.countUnitAlone':
    'Type the count, or clear its unit: a unit with no count isn’t signed. Leave both empty if the method gives no count.',
  'app.lr.problem.controls':
    'Say how the controls went. A run whose positive control didn’t grow, or whose negative control did, can’t be signed: test again and sign the repeat.',
  'app.lr.check.paired':
    'Paired with the before-sample result {code} for batch {batch}, signed by the same key; both tests looked for “{target}”. Before the kill step: {before}. After it: {after}.',
  'app.lr.check.pairBothNone':
    'The before-sample had none recovered, so this pair doesn’t show that the kill step changed anything.',
  'app.lr.check.pairMissing':
    'It names before-sample result {code}, which isn’t among the files chosen. Choose both files together to see them as a pair.',
  'app.lr.check.pairNot':
    'It names result {code} as its before-sample, but they don’t pair (another key, batch, strain record, target or stage, or a before-sample taken later), so nothing here links them.',
  'app.lr.claim.viability':
    'A claim that no viable organisms were recovered doesn’t show the method, the media and incubation, the portion tested or the limit of detection, and says little without them. Nor does it show whether the sample was taken before or after the kill step, unless the claim shows the stage too. All of these are in the lab’s result file. It is a finding about the portion tested, not the whole batch.',
  'app.lr.f.belowLod': '< {lod}: none recovered above the limit of detection',
  'app.lr.form.belowLod':
    'None recovered: there is no count. The result reads as below the limit of detection (for example “< 1 CFU per 25 g”), never as 0.',
  'app.lr.form.numberHelp': 'A plain number: 1000, 0.5. No commas, spaces or thousands points.',
  'app.lr.problem.lodNumber':
    'Type the limit of detection as a plain number: digits, and a point only before decimals (1000, 0.5). “1,000”, “1.000”, “1 000” and “0,5” aren’t read, because they can mean different numbers. A whole number with exactly three decimals looks like a thousands point: type a thousand as 1000, and 2.125 as 2.1250.',
  'app.lr.problem.countNumber':
    'Type the count as a plain number: digits, and a point only before decimals (4300000, 0.5). “4,300”, “4.300”, “4 300” and “0,5” aren’t read, because they can mean different numbers. A whole number with exactly three decimals looks like a thousands point: type four thousand three hundred as 4300.',
  'app.lr.check.pairMethodSame':
    'Both used the same method, {method}, so the before-sample shows that this method recovered something from this batch before the kill step. Whether the after-sample’s run could recover it from treated material is what that run’s own positive control shows.',
  'app.lr.check.pairMethodsDiffer':
    'The two tests used different methods ({before} before, {after} after). So the before-sample shows only that the batch carried something this lab recovered before the kill step, not that the after-sample’s method recovers it from this material.',
  'app.lr.check.pairWithdrawnBefore':
    'It names before-sample result {code}, but that result was withdrawn by result {by}, signed by the same key. The two are no longer read as a pair.',
  'app.lr.check.pairReplacedBefore':
    'It names before-sample result {code}, but that result was replaced by result {by}, signed by the same key. The two are no longer read as a pair: check the newer result.',
  'app.lr.check.pairWithdrawnAfter':
    'This result was withdrawn by result {by}, signed by the same key, so it is no longer read as a pair with before-sample result {code}.',
  'app.lr.check.pairReplacedAfter':
    'This result was replaced by result {by}, signed by the same key, so it is no longer read as a pair with before-sample result {code}: check the newer result.',
  'app.lr.check.pairSelfBefore':
    'This result names before-sample result {code} as its pair, but it also replaces that result (signed by the same key). A result is not read as a pair with the result it replaces.',
  'app.lr.check.pairSelfAfter':
    'This result was replaced by before-sample result {code} itself, signed by the same key, so the two are no longer read as a pair.',
  'app.lr.f.noCount': 'Viable organisms recovered (no count reported)',

  // ---- claims on a genotype comparison or parentage check (veilcore/marker-claims.ts) ----
  'app.marker.offer.differing': 'Markers differing: at least …',
  'app.marker.offer.compared': 'Markers compared: at least …',
  'app.marker.offer.conflictsFirst': 'Conflicts with parent 1: at most …',
  'app.marker.offer.conflictsSecond': 'Conflicts with parent 2: at most …',
  'app.marker.offer.call': 'The lab’s call: {call}',
  'app.marker.callPublish': 'This publishes the lab’s call as it is: {call}.',
  'app.marker.rounded.down':
    'Filled in rounded down from the lab’s count of {sealed}, so the exact count stays private. You can change it.',
  'app.marker.rounded.up':
    'Filled in rounded up from the lab’s count of {sealed}, so the exact count stays private. You can change it.',
  'app.marker.exactRepeat': 'Exact counts about these samples already public: {n}.',
  'app.marker.panelAlready': 'Already public about the samples this result names: {list}.',
  'app.marker.panelItem': '{claim} ({result})',
  'app.marker.thisResult': 'this result',
  'app.marker.resultNamed': 'result {accession}, {panel}',
  'app.marker.copyAll': 'Copy one link with all {n} claims',
  'app.marker.exactWarn.atLeast':
    'This is the lowest bound that still holds: with any upper bound on the same number, it fixes the count. Exact counts against known references, taken together, can narrow down the genotype. A rounded number shows less.',
  'app.marker.exactWarn.atMost':
    'This is the highest bound that still holds: with any lower bound on the same number, it fixes the count. Exact counts against known references, taken together, can narrow down the genotype. A rounded number shows less.',
  'app.marker.pairWarn':
    'The lab’s call and a count on this result would both be public. Together, through the lab’s own threshold for its call, they bound the count from both sides.',
  'app.marker.pairsPublic': 'Results with both the lab’s call and a count public: {n}.',
  'app.marker.source.checking': 'Checking whether a laboratory signed these numbers…',
  'app.marker.source.unnamed':
    'A key signed these numbers, but no single laboratory is tied to it, so read them as the holder’s own.',
  'app.marker.source.withdrawn':
    'The laboratory that signed these numbers has since withdrawn the result, so read them as the holder’s own.',
  'app.marker.source.labCall':
    'The laboratory’s call, from the result it signed. It is not a decision about the variety.',
  'app.marker.line.differing': 'Markers differing: at least {n}',
  'app.marker.line.compared': 'Markers compared: at least {n}',
  'app.marker.line.conflictsFirst': 'Conflicts with parent 1: at most {n}',
  'app.marker.line.conflictsSecond': 'Conflicts with parent 2: at most {n}',
  'app.marker.joined.differing': 'Markers differing: at least {m} of at least {n} compared',
  'app.marker.joined.conflictsFirst': 'Conflicts with parent 1: at most {m} of at least {n} markers compared',
  'app.marker.joined.conflictsSecond': 'Conflicts with parent 2: at most {m} of at least {n} markers compared',
  'app.marker.source.lab':
    'The laboratory’s count, from the result it signed. It is a count, not a decision about the variety.',
  'app.marker.source.holder': 'No laboratory signature on these numbers checks here, so read them as the holder’s own.',
  'app.marker.more.title': 'Also in this link, on the same record',
  'app.marker.limits.title': 'What these claims don’t show',
  'app.marker.limits.examine':
    'They are counts a laboratory signed. Whether two varieties are distinct is for the examining office to decide, from the marker data itself. This doesn’t replace that examination.',
  'app.marker.limits.oneParty':
    'They need one party that tested both samples: here, the laboratory. They don’t let two parties compare marker data that neither will show.',
  'app.marker.limits.labWord':
    'A laboratory’s signature makes these the laboratory’s numbers. It doesn’t make them correct, or the method sound.',
  'app.marker.limits.meaning':
    'A match says nothing about markers not compared, and doesn’t say the two samples are the same plant, animal or variety. “Consistent with the parents named” isn’t proof of descent.',
  'app.marker.limits.which':
    'Which records were compared, the method and the panel are in the laboratory’s result file, not in the claim.',
  'app.marker.limits.later':
    'They are about the result as signed. The laboratory may have corrected it or tested again since.',
  'app.marker.limits.size':
    'A record holds at most 16 numbers. A large SNP comparison is the laboratory’s own computation: only its counts go into a claim here.',
  'app.marker.limits.opening':
    'Anyone holding the record’s numbers and its field secret can publish them: the holder, and the laboratory too.',
  // Summit 5b item 10: on every lab result (ResultFacts.tsx) and lab-signed claim.
  'app.lr.note.sample':
    'The lab tested the sample it received under this record. This result doesn’t show who took the sample or that it came from this record’s material, and it applies only to the portion tested.',
  'app.lr.note.governs': 'A summary of the lab’s own report; the lab’s own report for accession {accession} governs.',
};
