// The record app in English: logging a plant (components/flow/LogFlow.tsx). This is the
// source text: every word here is shown exactly as the app showed it before it was
// translated. A value that starts with a space joins the sentence before it; a translation
// puts its own spacing there (Japanese: none).
//
// The stage questions are stage-notes.ts's own words (STAGE_PROMPT, SELECTED_PROMPT,
// SEAL_EACH_STAGE), copied rather than imported so the word files can use the translator
// without a loop of imports; translations.test.ts checks they still match.
// SPDX-License-Identifier: Apache-2.0

export const log = {
  'app.log.stepOf': 'Step {n} of {total}',
  'app.log.optional': 'Optional',
  'app.log.method.f1': 'Seed — F1',
  'app.log.method.f2': 'Seed — F2',
  'app.log.method.s1': 'Seed — selfed (S1)',
  'app.log.method.backcross': 'Seed — backcross',
  'app.log.method.clone': 'Clone / cutting',
  'app.log.method.tissue': 'Tissue culture',
  'app.log.method.selection': 'Selection',
  'app.log.method.landrace': 'Landrace / heirloom',
  'app.log.method.other': 'Other',
  'app.log.nextSaveBackup': 'Next: save your backup',
  'app.log.reportIntro': "No report yet? Skip: the plant's page shows how to get one.",
  'app.log.finish': 'Finish',
  'app.log.nextStageTitle': 'Log the next generation or selection',
  'app.log.opening': 'Opening {id}…',
  'app.log.notInBrowser': "If it doesn't open, that plant isn't in this browser. <link>Log a new plant instead</link>",
  'app.log.keptEitherWay': 'It stays kept in this browser either way.',
  'app.log.keepAndStart': 'Keep it and start the next stage',
  'app.log.continueThat': 'Continue that plant',
  'app.log.unsavedPlant': 'You have an unsaved plant: {name}.',
  'app.log.noNameYet': '(no name yet)',
  'app.log.title': 'Log your plant',
  'app.log.fillIn': "Fill in what you know. You'll check it next.",
  'app.log.sealEachStage': 'A record dates nothing earlier than the day it’s sealed. Seal each stage when it happens.',
  'app.log.parentLinked': ' Its parent is {name}, already linked below.',
  'app.log.keptLastTime': 'We kept what you typed last time.',
  'app.log.startOver': 'Start over',
  'app.log.nameLabel': 'Plant or line name',
  'app.log.namePlaceholder': 'e.g. Harbour Pippin',
  // LogFlow.tsx, AnimalForm.tsx, CorrectRecord.tsx: under the name field. The name is the
  // record's name: locked like the rest since round 5 (CONTRACT.md #28).
  'app.log.nameHelp': 'Kept private. Later you choose whether to show it, for example in a link you send.',
  'app.log.eg': 'e.g. {v}',
  'app.log.egNextSelection': 'e.g. {name}, next selection',
  'app.log.bredBy': 'Bred by',
  'app.log.whenMade': 'When you made it (your own note)',
  'app.log.whenMadeHelp': 'The public date comes from the network. This is your note.',
  'app.log.stagePrompt': 'What stage is this? (e.g. F3, second clone run)',
  'app.log.stageHelp': 'Sealed in the notes as “Stage: …”.',
  'app.log.selectedPrompt': 'What did you select for?',
  'app.log.selectedHelp': 'Sealed in the notes as “Selected for: …”.',
  'app.log.fewer': '− Fewer details',
  'app.log.more': '+ Add parents, species, photos or notes',
  'app.log.parents': 'Parents',
  'app.log.parentsHelp': "Pick a plant you've logged, or type a name and press Enter.",
  'app.log.species': 'Species',
  'app.log.speciesPlaceholder': 'e.g. Solanum lycopersicum',
  'app.log.howMade': 'How it was made',
  'app.log.howMadeStageHelp': 'How was this stage made? It isn’t carried over from the parent.',
  'app.log.notSaying': 'Not saying',
  'app.log.readingPhotos': 'Reading photos…',
  'app.log.addPhotos': 'Add photos',
  'app.log.photos.one': '{count} photo',
  'app.log.photos.other': '{count} photos',
  'app.log.photosStay': 'Photos stay on your device. Only a code made from each is kept.',
  'app.log.refId': 'Your own lot or reference number',
  'app.log.registration': 'Variety registration number, if the variety is registered',
  'app.log.registrationHelp':
    'As the register’s certificate writes it, for example “INASE RNC no. …”. Sealed in the record’s notes. It is your statement: nobody checks it. A number on its own should be the INASE registration number, not the application’s number.',
  'app.log.registrationPendingTick': 'Applied for, not registered yet',
  'app.log.registrationPendingLabel': 'File number of the pending application',
  'app.log.registrationPendingHelp':
    'As the filing receipt writes it, for example “EX-2026-…-APN-…”. Sealed as a pending application, never as a registration number. It is your statement: nobody checks it.',
  'app.log.registrationLooksPending':
    'This says the registration is pending or names an application’s file number: it will be sealed as pending, never as a registration number.',
  'app.log.registrationNotNumber':
    'This isn’t written like a registration number (for example “INASE RNC no. …”): it will be shown as you wrote it, never as a registration number. If the registration is still pending, tick the box below.',
  'app.pii.warn':
    'This looks like a person’s details ({what}). What you seal can’t be deleted, and it can travel in a check link. Leave out names, ID numbers, phone numbers and anything about patients.',
  'app.pii.kind.id': 'an ID number such as a DNI or CUIT',
  'app.pii.kind.phone': 'a phone number',
  'app.pii.kind.email': 'an email address',
  'app.pii.kind.patient': 'the word “patient”',
  'app.pii.kind.title': 'a title before a name, like Mr. or Mrs.',
  'app.pii.sep': ', ',
  'app.argentina.cannabisTitle': 'Cannabis in Argentina: read before sealing',
  'app.argentina.cannabisText':
    'In Argentina, growing cannabis or keeping its seeds without authorisation is a crime (Ley 23.737), except within REPROCANN or with a licence. A dated record is evidence that you made this record by that date. In a criminal case it could be used to show when you had the plant or seeds. Seal only what you are authorised to have.',
  'app.log.notes': 'Notes',
  'app.log.nextCheck': 'Next: check it',
  'app.log.readingYourPhotos': 'Reading your photos…',
  'app.log.reviewTitle': 'Is this right?',
  'app.log.fixNow': 'Check it: once sealed, it can’t change.',
  'app.log.k.plant': 'Plant or line',
  'app.log.k.made': 'Made (your note)',
  'app.log.k.more': 'More details',
  'app.log.noneAdded': 'None added',
  'app.log.x.stage': 'Stage: {v}',
  'app.log.x.selectedFor': 'Selected for: {v}',
  'app.log.x.parents': 'Parents: {v}',
  'app.log.x.species': 'Species: {v}',
  'app.log.x.madeBy': 'How it was made: {v}',
  'app.log.x.ref': 'Your reference: {v}',
  'app.log.x.registration': 'Variety registration: {v}',
  'app.log.x.registrationPending': 'Variety registration pending: {v}',
  'app.log.x.registrationStated': 'Variety registration, as the holder wrote it: {v}',
  'app.log.x.notes': 'Notes added',
  'app.log.sealedWarn':
    "<b>Once sealed, this part can't change.</b> You can add reports and corrections later; a correction is a new record that points back to this one. That's what makes the date stamp worth something.",
  'app.log.savedOn':
    'The details are stored locked on {server}, so you can come back to them, and we don’t have the key. The name is locked too; a check link carries it after the # only if you switch that on. Only a proof code is dated on {datedOn}.',
  'app.log.sealing': 'Sealing…',
  'app.log.sealPlain': 'Only codes made from it go on Midnight, permanently. Never your words or photos.',
  'app.log.sealDetails': 'What gets published?',
  'app.log.seal': 'Seal it',
  'app.log.sealConsent':
    'By sealing, you agree that your data is processed in the United States, as the <link>privacy policy</link> explains.',
  'app.consent.import':
    'By importing, you agree that these records are processed in the United States, as the <link>privacy policy</link> explains.',
  'app.consent.receive':
    'By receiving it, you agree that this record is processed in the United States, as the <link>privacy policy</link> explains.',
  'app.consent.accept':
    'By accepting, you agree that your data is processed in the United States, as the <link>privacy policy</link> explains.',
  'app.consent.terms':
    'By saving these terms, you agree that your data is processed in the United States, as the <link>privacy policy</link> explains.',
  'app.consent.prove':
    'By proving it, you agree that your data is processed in the United States, as the <link>privacy policy</link> explains.',
  'app.consent.send':
    'By sending it, you agree that your data is processed in the United States, as the <link>privacy policy</link> explains.',
  'app.consent.copy':
    'By saving your copy, you agree that your data is processed in the United States, as the <link>privacy policy</link> explains.',
  'app.consent.copyHere':
    'By saving, you agree your copy is kept in the US, per our privacy policy, veilcore.org/privacy.',
  'app.log.sealingPlant': 'Sealing your plant…',
  'app.log.sealStampsKey':
    "Sealing also date stamps your plant's key, so you can prove you hold it later. Only a code made from the key goes out.",
  'app.log.sealed': 'Sealed',
  'app.log.publicStampLater':
    "Its public date stamp comes when its batch is dated on {datedOn}. Your plant's page shows when that has happened. Nothing for you to do.",
  'app.log.privateWindow':
    "This browser won't keep anything after you close it (a private window, or site data is blocked). Save your backup first, then we'll add the key date stamp.",
  'app.log.backupFirstTitle': 'Save your backup first',
  'app.log.nowStamp': 'Now add the key date stamp',
  'app.log.recordDatedWaiting': 'Record dated: waiting for a batch',
  'app.log.publicDateLater':
    "Its public date comes when its batch is dated on {datedOn}. Your plant's page shows it then.",
  'app.log.keyStampedAt':
    "Key date stamped: {when}. Your plant's key is dated too, so you can prove you hold it later.{bound} Nothing about the plant went out.",
  'app.log.keyStamped':
    "Key date stamped. Your plant's key is dated too, so you can prove you hold it later.{bound} Nothing about the plant went out.",
  'app.log.keyBound': ' The sealed record names this key, so nobody can swap in another.',
  'app.log.sealedTitle': 'Sealed.',
  'app.log.onlyFingerprint':
    'We’re also adding the key date stamp. It dates your plant’s key, so you can prove later that you hold this record. Only a code made from the key goes out. The record’s date doesn’t need it.',
  'app.log.stampingAria': 'Adding the key date stamp',
  'app.log.stampLater': 'Go on without waiting',
  'app.log.stampNotYet': 'The key date stamp didn’t go through yet.',
  'app.log.stampCannot': 'The key date stamp stopped and won’t try again by itself. {reason}',
  // The stamp stopped because this page's contract or proving files don't match (LogFlow.tsx).
  'app.log.stampReload':
    'A newer version of VeilCore may be out: this opens the record’s page on it and tries the key date stamp once more. If the stamp stops again, copy the details below and contact VeilCore.',
  'app.log.stampReloadButton': 'Reload and try again',
  'app.log.keepOpen':
    "You don't need to wait here. It takes about a minute and keeps trying by itself while VeilCore is open. If it stops, nothing is lost: your plant's page offers the key date stamp again.",
};
