// The record app in English: labs, signers, the sample's chain of custody and a saved lab
// report (veilcore/attesters.ts signerLabel, veilcore/custody.ts, veilcore/saved-report.ts,
// and the lab screens). Source text; see log.ts.
// SPDX-License-Identifier: Apache-2.0

export const lab = {
  // attesters.ts signerLabel
  'app.signer.lead.receipt': 'Receipt signed by {who}',
  'app.signer.lead.signed': 'Signed by {who}',
  'app.signer.lead.signedLower': 'signed by {who}',
  'app.signer.lead.by': 'by {who}',
  'app.signer.certificateNo': ' (certificate {no})',
  'app.signer.licenseNo': ' (license {no})',
  'app.signer.matchBefore': 'VeilCore’s operator matched this name to ',
  'app.signer.matchAfter': '{number} on {date}.',
  'app.signer.disclaimer': 'VeilCore doesn’t vouch for the lab’s work.',
  'app.signer.rest': ' {before}{host}{after} {disclaimer}',
  'app.signer.text': '{lead}.{rest}',
  'app.signer.keyNamed': 'a key calling itself “{name}” (not verified)',
  'app.signer.keyUnnamed': 'a key nobody has named (not verified)',
  'app.signer.keyWebsite': 'a key calling itself “{name}”, listed by {domain}',
  'app.signer.keyWebsiteUnnamed': 'a key listed by {domain}',
  'app.signer.keyWithdrawn': 'a key calling itself “{name}” (withdrawn by {domain})',
  'app.signer.keyWithdrawnUnnamed': 'a key nobody has named (withdrawn by {domain})',
  'app.signer.domainBefore': 'The key names the website ',
  'app.signer.domainAfter': ', and VeilCore found it listed there on {date}.',
  'app.signer.domainWithdrawn': ', but VeilCore found it no longer listed there on {date}.',
  // How far a signer's key is verified (attesters.ts labIdentity, LabIdentityBadge.tsx).
  'app.labid.aria': 'Who holds the signing key',
  'app.labid.dash': ' — ',
  'app.labid.calls': 'this key calls itself “{name}”.',
  'app.labid.callsNone': 'this key has no name.',
  'app.labid.none.title': 'Not verified',
  'app.labid.none.body': 'Anyone can make a key with any name. Check with the lab before relying on it.',
  'app.labid.expired.body':
    'Its earlier check against a public listing has expired. Anyone can make a key with any name. Check with the lab before relying on it.',
  'app.labid.website.title': 'Listed on {domain}',
  'app.labid.website.body':
    'that website lists this key, and the key names that website. VeilCore last saw it there on {date}. VeilCore doesn’t check who runs the website: make sure it is the lab’s own, not a lookalike.',
  'app.labid.website.unmarked': 'VeilCore’s operator has taken off an earlier match of this key to a public listing.',
  'app.labid.listing.title': 'Verified against {listing}',
  'app.labid.listing.body':
    'VeilCore’s operator matched the name “{name}” to this public listing{number} on {date}, and the lab confirmed the key from an email address at the lab’s domain. The match counts until {until}.',
  'app.labid.listing.website': '{domain} also lists this key (VeilCore last saw it there on {date}).',
  'app.labid.websiteWithdrawn.title': 'Withdrawn by website',
  'app.labid.websiteWithdrawn.body':
    '{domain} no longer lists this key: VeilCore saw that on {date}. The lab may have retired or disowned it. Don’t rely on it without asking the lab.',
  'app.labid.listingWithdrawn.title': 'Not verified: listing match withdrawn',
  'app.labid.listingWithdrawn.body':
    'VeilCore’s operator took off its match to a public listing. Check with the lab before relying on it.',
  'app.labid.more': 'What does this mean?',
  'app.labid.more.what':
    'VeilCore checks which key signed and what is known about whose key it is. It never checks the quality of the result, or whether the lab is licensed.',
  'app.labid.more.none':
    '<b>Not verified</b>: anyone can make a key and give it any name, even the name of a lab that exists. A listing match that expired or was withdrawn counts as not verified.',
  'app.labid.more.website':
    '<b>Listed on a website</b>: the key names a website, and that website lists the key. Whoever runs that website stands behind the key; VeilCore doesn’t check who that is, so make sure the address is the lab’s own. Only a match to a public listing is called verified.',
  'app.labid.more.listing':
    '<b>Verified against a public listing</b>: VeilCore’s operator found the lab’s name in a public license or accreditation listing, and the lab confirmed the key from an email address at the lab’s domain, for up to a year.',
  'app.labid.more.withdrawn':
    '<b>Withdrawn</b>: the lab’s website stopped listing the key, or VeilCore’s operator took the listing match off. Ask the lab before relying on it.',
  'app.labid.more.how':
    'How a lab gets verified: it lists its key on its own website, or asks VeilCore to match its name to a public listing. To check with a lab, use contact details you find yourself.',
  // AttesterSetup.tsx: the lab's own level, and the one step to the next.
  'app.labid.own.title': 'How check pages show your signing key now',
  'app.labid.own.looking': 'Looking up how check pages show your signing key…',
  'app.labid.own.couldNot': 'Couldn’t look up how check pages show your signing key just now.',
  'app.labid.own.next.none':
    'Next step: list your signing key on your lab’s website. Check pages then say “Listed on” your website’s address.',
  'app.labid.own.next.listingWithdrawn':
    'Next step: list your signing key on your lab’s website. Check pages then say “Listed on” your website’s address.',
  'app.labid.own.next.website':
    'Next step: ask VeilCore to match your lab’s name to a public license or accreditation listing. Check pages then say “Verified against” that listing.',
  'app.labid.own.next.expired':
    'Next step: your listing check has expired. Ask VeilCore to check your lab’s name again.',
  'app.labid.own.next.listing':
    'This is the highest level. It counts until {date}; to renew it, ask VeilCore to check again before then.',
  'app.labid.own.next.websiteWithdrawn':
    '{domain} no longer lists this key, so check pages show its signatures as withdrawn. If that was a mistake, put the key back on {domain}. If the key leaked, make a new key.',
  'app.labid.own.do.website': 'List it on my website',
  'app.labid.own.do.listing': 'Email VeilCore',
  'app.labid.own.mailSubject': 'Name check for my lab key',
  // saved-report.ts
  'app.lab.saved.lab': 'saved · matches the lab’s signed report',
  'app.lab.saved.self': 'saved · no lab signature matches it',
  'app.lab.saved.replacedNewer': 'replaced by the lab — save the corrected one',
  'app.lab.saved.replacedNone': 'replaced by the lab · no current report from {lab}',
  'app.lab.saved.withdrawn': 'withdrawn by the lab',
  'app.lab.theLab': 'the lab',
  'app.lab.onDay': ' on {date}',
  'app.lab.replacedTail': 'The holder hasn’t saved the corrected one yet.',
  'app.lab.withdrawnTail': 'It is still the file saved here; the lab no longer stands behind it.',
  'app.lab.sentence.none': 'No DNA report is saved to this plant.',
  'app.lab.sentence.lab':
    'The saved DNA report matches a lab report {lead}, by its SHA-256 (signature checked in this browser).{rest}',
  'app.lab.sentence.self':
    'A DNA report file is saved to this plant. No lab signature matches it, so it is the holder’s own statement.',
  'app.lab.sentence.replaced':
    'The DNA report saved to this plant was replaced by the lab{on} with a corrected one. {tail}',
  'app.lab.sentence.withdrawn': 'The DNA report saved to this plant was withdrawn by the lab{on}. {tail}',
  // custody.ts
  'app.lab.custody.sealIntact': 'seal intact',
  'app.lab.custody.sealNotIntact': 'seal not intact',
  'app.lab.custody.noSeal': 'no seal',
  'app.lab.custody.sample': 'Sample {v}',
  'app.lab.custody.seal': 'seal {v}',
  'app.lab.custody.takenFromOn': 'taken from {from} on {on}',
  'app.lab.custody.takenFrom': 'taken from {from}',
  'app.lab.custody.takenOn': 'taken on {on}',
  'app.lab.custody.witness': 'witness {v} (VeilCore doesn’t check this)',
  'app.lab.custody.comma': ', ',
  'app.lab.custody.arrived': 'arrived {v}',
  'app.lab.custody.condition': 'condition: {v}',
  'app.lab.custody.labNo': 'lab no. {v}',
  'app.lab.custody.idDiffers': 'Sample ID differs: sent {sent}, received {got}',
  'app.lab.custody.sealDiffers': 'Seal number differs: sent {sent}, received {got}',
  'app.lab.custody.idNotConfirmed': 'Sample ID not confirmed on arrival (sent {sent})',
  'app.lab.custody.sealNotConfirmed': 'Seal number not confirmed on arrival (sent {sent})',
  'app.lab.custody.noSealOnArrival': 'No seal on arrival (sent with seal {sent})',
  'app.lab.custody.sealNotIntactOnArrival': 'Seal not intact on arrival',
  'app.lab.custody.line': '{v}.',
  'app.lab.custody.sent': 'Sent: {v}',
  'app.lab.custody.received': 'Received: {v}',
  'app.lab.custody.notCovered': 'The lab’s receipt doesn’t cover the sample details.',
  'app.lab.custody.changed': 'The lab changed its arrival details after signing, so its receipt doesn’t cover them.',
  'app.lab.custody.bothMatch': 'Sample ID and seal number match what was sent.',
  'app.lab.custody.idMatches': 'Sample ID match what was sent.',
  'app.lab.custody.sealMatches': 'Seal number match what was sent.',
  'app.lab.custody.noDifference': 'No difference between the sample details sent and those the lab wrote on arrival.',
  'app.lab.custody.joinSentences': ' ',
  'app.lab.custody.locked':
    'The sample details are locked, and this browser doesn’t have their key. Restore your backup file here to see them.',
  'app.lab.custody.lockedPasskey':
    'The sample details are locked, and this browser doesn’t have their key. Get your records back here, with {how} or the backup file you saved, to see them.',
  'app.lab.custody.sealedSigned':
    'The lab’s receipt names sample details. They are stored locked, and VeilCore doesn’t have the key, so this page can’t check them; the holder’s app can.',
  'app.lab.custody.holderMatch':
    'The sender’s app compared them: what arrived matches what was sent. That is the sender’s word.',
  'app.lab.custody.holderDiffers':
    'The sender’s app compared them and found differences in: {fields}. That is the sender’s word.',
  'app.lab.custody.holderChanged':
    'The sender’s app compared them: the lab changed its arrival details after signing, so its receipt doesn’t cover them. That is the sender’s word.',
  'app.lab.custody.removed':
    'The sample details on this delivery were written before sealing and have since been removed, so this receipt can’t be compared with them.',
  'app.lab.send.secretNotSaved':
    'This plant’s key isn’t saved on VeilCore yet, so no lab code was made: {error}. Lab reports are locked to that key, and it has to be saved with the plant first. Try again.',
  'app.lab.send.sampleNotSaved': 'The lab code works, but the sample details weren’t saved: {error}',
  'app.signer.sep': ' ',
  // attesters.ts strengthLabel: a signature in a plant's History.
  'app.lab.strength.unsigned': 'Unsigned',
  'app.lab.strength.withheld': 'Lab report, signature not shown',
  'app.lab.strength.withheldWhy':
    'The registry shows this lab report signature only to the delivery’s sender and lab, because it names the report file (signed before 17 October 2026). It can’t be checked here.',
  'app.lab.strength.unsignedWhy':
    'Recorded but not signed. This is a claim about a second party rather than a statement by one.',
  'app.lab.strength.invalid': 'Signature does not verify',
  'app.lab.strength.invalidWhy':
    'This attestation cannot be shown to have come from the key it names. Treat it as unattested.',
  'app.lab.strength.retracted': 'Retracted',
  'app.lab.strength.retractedWhy':
    'The attester withdrew this on {date}, with a retraction signed by their key. It remains on record — retraction is not deletion.',
  'app.lab.strength.unverifiedRetraction':
    ' The registry also reports a retraction that is not signed by the attester, so it is ignored here.',
  'app.lab.strength.matched': 'Signed · verified against a public listing',
  'app.lab.strength.matchedWhy': '{text} The signature was checked in this browser.{acc}{unverified}',
  'app.lab.strength.accreditation': ' They list {scheme} accreditation from {by}; confirm that with {by}.',
  'app.lab.strength.expired': ' An earlier check of this name has expired.',
  'app.lab.strength.notChecked': 'Signed · not verified',
  'app.lab.strength.listingWithdrawn': 'Signed · listing check withdrawn',
  'app.lab.strength.website': 'Signed · listed on {domain}',
  'app.lab.strength.websiteWhy': '{text} Make sure that website is the lab’s own.',
  'app.lab.strength.websiteWithdrawn': 'Signed · withdrawn by website ({domain})',
  'app.lab.strength.websiteWithdrawnWhy': '{text} Don’t rely on it without asking the lab.',
  'app.lab.strength.anyName': '{text}. Anyone can make a key with any name, so this doesn’t show who signed.{expired}',
  'app.lab.strength.unregistered':
    'Signed by a key nobody has registered. The signature is valid; who holds the key is not known.',
  // veilcore/transfers.ts: a sample's details, and the registry's refusals in plain words.
  'app.lab.field.sampleId': 'Sample ID',
  'app.lab.field.sealNumber': 'Seal number',
  'app.lab.field.takenFrom': 'Taken from',
  'app.lab.field.takenOn': 'Taken on',
  'app.lab.field.witness': 'Witness',
  'app.lab.field.arrivedOn': 'Arrived on',
  'app.lab.field.condition': 'Condition',
  'app.lab.field.labRef': 'Accession no.',
  'app.lab.field.sealIntact': 'Seal intact',
  'app.lab.field.noHiddenCondition': '{label} can’t contain tabs or hidden characters (such as direction marks).',
  'app.lab.field.noHidden': '{label} can’t contain line breaks, tabs or hidden characters (such as direction marks).',
  'app.lab.field.realDate': '{label} must be a real date.',
  'app.lab.field.tooLong': '{label} can be at most {limit} characters.',
  'app.lab.err.noSuch': 'No delivery has that lab code. Check you copied the whole code.',
  'app.lab.err.used': 'This lab code has already been used.',
  'app.lab.err.noMatch': 'That lab code doesn’t match. Ask the breeder for the code they were given.',
  'app.lab.err.tooOld': 'This lab code is too old to use. Ask the breeder to make a new one.',
  'app.lab.err.gone': 'The breeder’s record for this lab code is gone. Ask them to make a new code.',
  'app.lab.err.changed': 'The breeder changed this plant’s record after making the lab code. Ask them for a new code.',
  'app.lab.err.notReceived': 'Nobody has used this lab code yet.',
  'app.lab.err.onlyLab': 'Only the lab that used this lab code can do that.',
  'app.lab.err.tooMany':
    'You have too many lab codes nobody has used yet. Wait for some to be used, or for older ones to run out.',
  // SendToLab.tsx: a lab code for a delivery.
  'app.lab.send.ready': 'Ready to send',
  'app.lab.send.title': 'Send {name}',
  'app.lab.send.give': 'Give this lab code to {handle}. When they enter it, they can sign that the sample arrived.',
  'app.lab.send.giveWithResults':
    'Give this lab code to {handle}. When they enter it, they can sign that the sample arrived, and send a lab report back that only you can open.',
  'app.lab.send.copied': 'Copied',
  'app.lab.send.copy': 'Copy code',
  'app.lab.send.dontWrite':
    "<b>Text or email it to them. Don't write it on the package:</b> whoever has this lab code can confirm the delivery.",
  'app.lab.send.shortRef':
    "Short reference: <b>{ref}</b>. Fine to read over the phone: on its own it can't receive the delivery. They see the same reference.",
  'app.lab.send.labWillCheck': '<b>They will check:</b> {line}.',
  'app.lab.send.nothingYet':
    "Nothing has changed yet. Your plant's page shows “waiting” until they enter the code, and can show this code again. They paste it into the box on VeilCore's Home.",
  'app.lab.send.intro': 'They get their own record, linked to yours, and can sign with their own key that it arrived.',
  'app.lab.send.forWhom': 'Who is it for?',
  'app.lab.send.forLab': 'A lab',
  'app.lab.send.forOther': 'A breeder or buyer',
  'app.lab.send.writeNumber': 'Write only the sample number <b>{number}</b> on the tube or bag.',
  'app.lab.send.writeNumberNamed': 'Write the sample number <b>{number}</b> on the tube or bag, so they can match it.',
  'app.lab.send.number': 'Sample number <b>{number}</b>',
  'app.lab.send.numberHelp':
    'They get a sample number. VeilCore doesn’t tell them your name or the record’s name. They can still tell when two samples are of one record, and postage or payment can show who you are.',
  'app.lab.send.speciesGoes': 'Also sent: {species}.',
  'app.lab.send.addNames': 'Add names and details',
  'app.lab.send.dropNames': 'Leave names out',
  'app.lab.send.namesGo': 'They get these: {details}.',
  'app.lab.send.alreadyPublic': 'Already public for this record: {list}. Anyone who looks it up can see that.',
  'app.lab.send.wentNumber': 'They get the sample number. VeilCore doesn’t tell them your name or the record’s name.',
  'app.lab.send.failedClosed': 'No code for {handle} yet. What you typed is still in the form.',
  'app.lab.send.openAgain': 'Open the form again',
  'app.lab.send.numbersSent': 'Sample numbers it was sent under',
  'app.lab.send.numbersSentHelp':
    'Each number went with the delivery beside it. The numbers are kept locked with this record, so restoring your backup brings them back.',
  'app.lab.send.who': 'Their name or business',
  'app.lab.send.whoHelp': 'Only you see this name.',
  'app.lab.send.from': "Your name or business (they'll see it)",
  'app.lab.send.fromHelp': "Shown to them as who it's from. Stored locked, and we don't have the key.",
  'app.lab.send.quantity': 'Quantity (optional)',
  'app.lab.send.quantityPlaceholder': 'e.g. 10 cuttings',
  'app.lab.send.note': 'Note for them (optional)',
  'app.lab.send.noteHelp': 'Only they see it. A name or place here can show who you are.',
  'app.lab.send.count': '{n} of {max} characters.',
  'app.lab.send.sample': 'The sample (optional)',
  'app.lab.send.sampleHelp':
    'They check these when it arrives and confirm or correct each one. Their signed receipt covers what you wrote and what they found. A name or place here can show who you are.',
  'app.lab.send.sampleIdHelp': 'Leave it empty to use the number you get with the code.',
  'app.lab.send.sampleId': 'Sample ID / label on the tube or bag',
  'app.lab.send.sealNumber': 'Seal or bag number',
  'app.lab.send.takenFromHelp': 'The mother plant or its location tag.',
  'app.lab.send.witness': 'Witness (optional)',
  'app.lab.send.witnessHelp': 'Who saw it taken and sealed. VeilCore doesn’t check this.',
  'app.lab.send.addSample': "Add the sample's label and seal (optional)",
  'app.lab.send.make': 'Make a code',
  'app.lab.send.shareTitle': 'VeilCore lab code',
  'app.lab.send.share': 'Share',
  'app.lab.send.hide': 'Hide',
  'app.lab.send.showAgain': 'Show code again',
  'app.lab.send.waiting': '<b>Sent to {handle}, waiting</b> since {date}.',
  'app.lab.send.waitingSample': ' {line}.',
  'app.lab.send.otherBrowser':
    ' This code was made in another browser and isn’t in this one; make a new one if it’s lost.',
  // ClaimTransfer.tsx: receiving with a lab code, and the lab's signed receipt.
  'app.lab.recv.statement': 'A sample labelled “{label}”{qty} arrived{code}.',
  'app.lab.recv.statementNumber': 'A sample sent as “{label}”{qty} arrived{code}.',
  'app.lab.recv.unlabelled': 'unlabelled',
  'app.lab.recv.statementQty': ' ({qty}, as the breeder wrote it)',
  'app.lab.recv.statementCode': ' under lab code {code}',
  'app.lab.recv.quoted': '“{v}”',
  'app.lab.recv.breederWrote': '<b>The breeder wrote:</b> {line}',
  'app.lab.recv.onArrival': '<b>On arrival:</b> {line}',
  'app.lab.recv.aboutRecord': "About the breeder's record {id}, proof code",
  'app.lab.recv.pointing': 'Pointing at your received record',
  'app.lab.recv.signedByKey': 'Signed by your key ({name})',
  'app.lab.recv.unnamed': 'unnamed',
  'app.lab.recv.howArrived': 'How it arrived',
  'app.lab.recv.checkTube': "Check the tube or bag. Change anything that isn't what the breeder wrote. All optional.",
  'app.lab.recv.sampleIdOnArrival': 'Sample ID on arrival',
  'app.lab.recv.sampleIdSent': 'Type what is on the tube or bag. The sender’s record says {id}.',
  'app.lab.recv.sealOnArrival': 'Seal number on arrival',
  'app.lab.recv.sealIntactQ': 'Seal intact?',
  'app.lab.recv.yes': 'Yes',
  'app.lab.recv.no': 'No',
  'app.lab.recv.noSeal': 'No seal',
  'app.lab.recv.arrivedHelp': 'The day it reached you.',
  'app.lab.recv.conditionPlaceholder': 'e.g. cold, bag dry, roots intact',
  'app.lab.recv.accession': 'Your accession no.',
  'app.lab.recv.accessionHelp': 'Goes on your receipt, so the breeder sees it.',
  'app.lab.recv.differs': 'Different from what the breeder wrote. The breeder sees this on your receipt:',
  'app.lab.recv.notFilledIn': 'Not filled in. If you sign like this, the breeder sees on your receipt:',
  'app.lab.recv.exactly': 'Your key can sign a receipt for this delivery. This is exactly what the receipt says:',
  'app.lab.recv.fingerprintFrom':
    'The proof code came from the registry and matches what its public page reports for {id}. If the breeder gave you a proof code, compare it before signing.',
  'app.lab.recv.physically': 'I physically received this material.',
  'app.lab.recv.dontSign': "Don't sign",
  'app.lab.recv.signWithKey': 'Sign with my key',
  'app.lab.recv.turnAway':
    "Turn it away? Nothing is signed and the breeder isn't told by VeilCore: let them know yourself.",
  'app.lab.recv.damaged': 'It arrived damaged',
  'app.lab.recv.wrongSample': "It's the wrong sample",
  'app.lab.recv.rejected': 'Received but rejected (damaged or wrong sample)',
  'app.lab.recv.nothingSigned': '{problems} Nothing was signed',
  'app.lab.recv.askNewCode':
    'Your arrival details can’t be locked for this delivery: the code is missing its last part, or the sender’s sample details never reached VeilCore. Nothing was sent and nothing was signed. Ask the sender for a new code.',
  'app.lab.recv.notSaved': 'your arrival details weren’t saved ({error}), so nothing was signed',
  'app.lab.recv.savedDifferent':
    'the sample details came back from the registry different from the ones on this screen, so nothing was signed. Reload the page and check them again',
  'app.lab.recv.unlinked':
    'Your receipt is signed, but it couldn’t be linked to this delivery ({error}), so the breeder can’t see it yet. Try again, or link it later from the plant’s page.',
  'app.lab.recv.linkIntro':
    "Your receipt is signed. Link it to this delivery so the breeder sees it: until then their page doesn't count it, because anyone can sign a statement about a plant, but only whoever used the lab code can link one to the delivery.",
  'app.lab.recv.linking': 'Linking…',
  'app.lab.recv.setUpFirst': "Set up your lab's signing key first; then you can sign that this sample arrived.",
  'app.lab.recv.checking': "Checking the breeder's record…",
  'app.lab.recv.notRecorded': 'Your receipt was not recorded: {error}.',
  'app.lab.recv.noCodeHere': 'this plant has no lab code on this device',
  'app.lab.recv.receivedNotRecorded':
    'Delivery received, but your signed receipt was not recorded: {error}. You can sign it later from the plant’s page.',
  'app.lab.recv.title': 'Receive material',
  'app.lab.recv.signTitle': 'Sign what you received?',
  'app.lab.recv.intro':
    'Enter the lab code the breeder gave you. You get your own record of what you received, linked to theirs, and the registry records that someone holding this code took delivery. If you have a signing key, you see exactly what you would sign before anything is signed.',
  'app.lab.recv.codeLabel': 'Lab code',
  'app.lab.recv.missingLock':
    'This code is missing its last part; you can receive the sample but can’t send a report back until you have the full code.',
  'app.lab.recv.refused': 'The delivery is received and your record created. {reason}',
  'app.lab.recv.onlyConfirm': 'Only confirm what you actually received. This is a statement other people will rely on.',
  'app.lab.recv.receiveIt': 'Receive it',
  'app.lab.recv.saveBackup': 'Save my backup',
  'app.lab.recv.backToCode': 'Back to the code',
  'app.lab.recv.goToRecord': 'Go to the record',
  // AttesterSetup.tsx: the lab's signing key.
  'app.lab.key.role.laboratory': 'Laboratory',
  'app.lab.key.role.inspector': 'Inspector',
  'app.lab.key.role.registry': 'Registry',
  'app.lab.key.role.breeder': 'Breeder',
  'app.lab.key.role.other': 'Other',
  'app.lab.key.couldNotCreate': 'Could not create a key.',
  'app.lab.key.notPublished': 'Your key is saved in this browser but was not published: {error}. Try again.',
  'app.lab.key.yours': 'Your signing key',
  'app.lab.key.setUp': 'Set up your signing key',
  'app.lab.key.notPublishedYet': ' · not published yet: until it is, nobody can match your signatures to this name.',
  'app.lab.key.publishAgain': 'Publish again',
  'app.lab.key.publicKey': 'Public key',
  'app.lab.key.ready': 'Your key is ready. You can now sign that a sample arrived, and sign your lab reports.',
  'app.lab.key.continue': 'Continue',
  'app.lab.key.optional.title': "Show people this key is your lab's (optional, do it once)",
  'app.lab.key.optional.intro':
    "You don't need this to receive samples or sign. It lets anyone checking your signature see the name is your lab's. We match the name; we don't vouch for your work.",
  'app.lab.key.optional.step1':
    'Email us your public license or accreditation listing at <mail>hunter@veilcore.org</mail>.',
  'app.lab.key.optional.step2':
    "Or, if you run your lab's website: put this file on it at /.well-known/veilcore-lab.json, then type your domain and press Look now. Anyone can then see the key and the website go together without asking VeilCore. If you stop using the key, leave it listed. Take it off only to disown it: once VeilCore's daily looks have found it gone twice, about a day apart, pages say your website stopped listing it and the key can't name another website. If the key leaked, also email hunter@veilcore.org to have any name-check mark taken off.",
  'app.lab.key.optional.otherWays': 'Other ways',
  'app.lab.key.showKey': 'Show key',
  'app.lab.key.hideKey': 'Hide key',
  'app.lab.key.copyKey': 'Copy key',
  'app.lab.key.copied': 'Copied',
  'app.lab.key.domain.saveFile': 'Save veilcore-lab.json',
  'app.lab.key.domain.orTxt':
    'Or, if you can only change your DNS, add this TXT record at _veilcore-lab.<your domain>:',
  'app.lab.key.domain.field': 'Your website’s domain',
  'app.lab.key.domain.look': 'Look now',
  'app.lab.key.domain.found': 'Found: {domain} lists this key. VeilCore looks again every day.',
  'app.lab.key.domain.notFound': 'Not found yet ({why}). Check the file’s address, then look again in ten minutes.',
  'app.lab.key.domain.couldNot': 'Couldn’t look: {error}',
  'app.lab.key.domain.orDid':
    'Or, if your website has a W3C did:web document (/.well-known/did.json), list the key there: add this entry to verificationMethod and its id to assertionMethod. No did.json yet? Save one below. Type your domain above first.',
  'app.lab.key.domain.saveDid': 'Save did.json',
  'app.lab.key.domain.withdrawn':
    '{domain} stopped listing this key, so it can’t name another website. List it again where that website listed it, or make a new key.',
  'app.lab.key.privateWarning':
    "Your private key is stored in this browser's storage, unencrypted, and nowhere else. That's fine for trying it out. Anything that can run in this site, or a browser extension with access to it, could read it. If you lose it you can't sign anything new; what you signed before stays valid, so back it up somewhere safe. A lab using it for real would sign inside its own systems: see the <link>integration guide</link>.",
  'app.lab.key.downloadBackup': 'Download key backup',
  'app.lab.key.backupNow':
    "Your lab's key is only in this browser, and no backup you saved before holds it. Save a new backup now, so a lost phone or computer doesn't lose your key.",
  'app.lab.key.backedUp': 'Backup saved and checked.',
  'app.lab.key.matchHow':
    "To show as matched, send us your public license or accreditation listing at <mail>hunter@veilcore.org</mail>. We match the name; we don't vouch for your work.",
  'app.lab.key.intro':
    'When you confirm you received material, or sign a report, it is signed with a key only you hold. It becomes your statement, not something we recorded on your behalf. The key is made in this browser; only its public half, your name and any accreditation you enter are published.',
  'app.lab.key.name': 'Name',
  'app.lab.key.nameHelp':
    'How you appear where your signatures are shown: to the breeder, and to anyone they show them to.',
  'app.lab.key.role': 'Role',
  'app.lab.key.accreditation': 'Accreditation (optional)',
  'app.lab.key.accreditationHelp':
    "We record this and never verify it. Whoever checks your signature can confirm it with the accreditor directly; that's why you name them.",
  'app.lab.key.scheme': 'Scheme',
  'app.lab.key.stateLicense': 'State license',
  'app.lab.key.accNumber': 'Accreditation number',
  'app.lab.key.accreditor': 'Accreditor',
  'app.lab.key.accreditorPlaceholder': 'e.g. A2LA, PJLA, state agency',
  'app.lab.key.create': 'Create my key',
  // flow/LabResults.tsx: lab reports back on a plant (the breeder's side).
  'app.lab.results.replacedNewer':
    '<b>The DNA report saved to this plant was replaced by the lab.</b> Save the corrected one: open it, then tap “Save it to this plant”.',
  'app.lab.results.replacedNone':
    '<b>The DNA report saved to this plant was replaced by the lab.</b> No current report from {lab}: the original was replaced and the correction withdrawn.',
  'app.lab.results.withdrawn':
    '<b>The lab report saved to this plant was withdrawn by the lab.</b> It stays saved until you save another, and your certificate and links say it was withdrawn.',
  'app.lab.results.withdrawnNewer':
    '<b>The lab report saved to this plant was withdrawn by the lab.</b> It stays saved until you save another, and your certificate and links say it was withdrawn. A newer lab report is here: open it, then save it to this plant.',
  'app.lab.results.unsigned':
    "No lab signature matches this exact file. It opened with your key, but don't treat it as the lab's lab report until they sign it.",
  'app.lab.results.noReceipt':
    "<b>Signed by {who}, but the lab hasn’t signed a receipt for this delivery.</b> The file matches that key's signature, but nothing shows the key ever had your sample. Ask the lab before relying on it.",
  'app.lab.results.otherKey':
    "<b>Signed by {who}, but not by the key that signed the receipt for this delivery.</b> The file matches that key's signature, but nothing shows the key ever had your sample. Ask the lab before relying on it.",
  'app.lab.results.signed':
    '<b>{lead}</b> (key {key}), signature checked in this browser. The same key signed the receipt for this delivery.',
  'app.lab.results.locked':
    'Locked so only you can open them, with this plant’s key from your backup. VeilCore stores them locked and doesn’t have the key.',
  'app.lab.results.noKey':
    "This plant's key isn't on this device, so its lab reports can't be opened here. <link>Get your plants back from your backup</link> first.",
  'app.lab.results.gotIt': 'Got it',
  'app.lab.results.whatOthersSee':
    '<b>What others can see.</b> The lab’s signature on this report is private, like the report: only you and the lab see it. To show it, choose Show someone and turn it on under “Lab signatures”. Anyone with that link then sees that the lab signed a report about this plant, and the name the lab’s key is registered under: marked “Not verified” unless VeilCore’s operator has matched it to a public license or accreditation listing. If it is a DNA report and you save it to this plant, the page can also say the lab signed that file.',
  'app.lab.results.noCurrent': 'No current report from {lab}: the original was replaced and the correction withdrawn.',
  'app.lab.results.looking': 'Looking for lab reports…',
  'app.lab.results.nothingYet': 'Nothing yet. When a lab you sent this plant to sends a lab report, it shows up here.',
  'app.lab.results.from': 'From {lab} · {id}',
  'app.lab.results.kindLine': '{kind}, as the lab marked it',
  'app.lab.results.kindUnknown': 'Lab report (sent before labs said what kind)',
  'app.lab.results.notTie':
    "Only a DNA report ties a record to the plant or animal itself, so this one isn't saved as the record's DNA report. Download it to keep it.",
  'app.lab.results.sent': 'Sent {when}',
  'app.lab.results.corrects': ' · corrects {id}',
  'app.lab.results.savedHere': ' · saved to this plant',
  'app.lab.results.withdrawnOn': 'Withdrawn by the lab on {date}',
  'app.lab.results.stillSaved': '. It is still saved to this plant.',
  'app.lab.results.replacedByNewer': 'Replaced by a newer lab report',
  'app.lab.results.opening': 'Opening…',
  'app.lab.results.fileLine': '{type} · file SHA-256 {sha} · downloads as “{name}”',
  'app.lab.results.download': 'Download the file',
  'app.lab.results.replacesSaved':
    'A lab report is already saved to this plant. Saving this one replaces it; you confirm on the next screen.',
  // flow/LabResults.tsx ReceivedFacts: what came with a delivery (the lab's side).
  'app.lab.facts.title': 'What came with it',
  'app.lab.facts.labelled': 'Labelled “{name}”, bred by {by}',
  'app.lab.facts.numberOnly': 'Sent as “{name}”: the sender gave no name or breeder',
  'app.lab.facts.notGivenBy': 'Not given by the sender',
  'app.lab.facts.unknown': 'unknown',
  'app.lab.facts.code': ' · {code}, your reference for your intake log',
  'app.lab.facts.arrived': ' · arrived {date}',
  'app.lab.facts.quantity': '<b>Quantity, as the breeder wrote it:</b> {qty}',
  'app.lab.facts.notGiven': 'not given',
  'app.lab.facts.note': "<b>Breeder's note:</b> {note}",
  'app.lab.facts.none': 'none',
  'app.lab.facts.onArrival': '<b>On arrival (your receipt):</b> {line}',
  'app.lab.facts.ref': 'Your reference / accession no.',
  'app.lab.facts.refHelp': 'Only you see this. Search on Home finds it.',
  'app.lab.facts.save': 'Save',
  // flow/LabResults.tsx SendResultsPanel and veilcore/lab-results.ts: sending a lab report back.
  'app.lab.out.couldntLoad': 'Couldn’t load what you sent: {error}.',
  'app.lab.out.offHere':
    "Lab reports can't be sent back through VeilCore on this network yet. Send it to the breeder the way you usually do.",
  'app.lab.out.noDelivery': "This plant didn't come in a delivery, so there's nobody to send a lab report back to.",
  'app.lab.out.otherDelivery': 'That lab code is for a different delivery.',
  'app.lab.out.noLock': 'That lab code has no lock in it. Ask the breeder to send it again from the app.',
  'app.lab.out.tooBig': 'That file is over 14 MB.',
  'app.lab.out.withdrawFailed': 'Nothing was withdrawn: your signature couldn’t be withdrawn ({error}).',
  'app.lab.out.fileStillThere':
    'Your signature on it is withdrawn, but the file is still with the registry ({error}). Tap Withdraw again.',
  'app.lab.out.withdrawnNote': 'Withdrawn. The breeder sees that you withdrew it, and can no longer open it.{extra}',
  'app.lab.out.spaced': ' {v}',
  'app.lab.out.correctionWarning':
    'The original stays replaced. The breeder will have no live report from you until you send one.',
  'app.lab.out.couldntCheck': 'Nothing was signed: couldn’t check what you already sent ({error}).',
  'app.lab.out.notConfirmed':
    'The breeder’s record could not be confirmed from the public registry, so nothing was signed.',
  'app.lab.out.notRecorded': 'Nothing was sent: your signature was not recorded ({error}).',
  'app.lab.out.noAnswer': 'no answer',
  'app.lab.out.didntSendUndoFailed':
    'The file didn’t send ({error}), and withdrawing your signature on it failed too ({undo}). Try sending again; if it keeps failing, withdraw it from your signing key’s page.',
  'app.lab.out.didntSend':
    'The file didn’t send ({error}). Your signature on it was withdrawn, so nothing points at a file the breeder never got. Try again.',
  'app.lab.out.oldSigLeft': 'your signature on it couldn’t be withdrawn ({error})',
  'app.lab.out.oldFileLeft': 'its file is still with the registry ({error})',
  'app.lab.out.oldLeft':
    'The corrected file was sent, but the old one isn’t fully withdrawn: {left}. Withdraw the old one from this page.',
  'app.lab.out.andJoin': ', and ',
  'app.lab.out.sent': 'Sent',
  'app.lab.out.sentText':
    'Only the breeder can open it. Your signature on it is private too: only the breeder and you can see it, unless the breeder chooses to show it on their check link. If you signed a receipt for the sample and the breeder shows whether a DNA report is saved, their check page says that a lab received a sample and whether what arrived matches what was sent, without your lab’s name.',
  'app.lab.out.sentName':
    "If they do, anyone with that link also sees the name your key is registered under. Until VeilCore's operator matches it to a public license or accreditation listing, it shows as “a key calling itself “{name}” (not verified)”.",
  'app.lab.out.yourLab': 'your lab',
  'app.lab.out.youSent': 'Lab reports you sent',
  'app.lab.out.rowHead': '{id} · sent {when}',
  'app.lab.out.withdrawing': 'Withdrawing…',
  'app.lab.out.yesWithdraw': 'Yes, withdraw it',
  'app.lab.out.keepIt': 'Keep it',
  'app.lab.out.withdraw': 'Withdraw',
  'app.lab.out.sendCorrected': 'Send a corrected file',
  'app.lab.out.confirmText':
    'Your signature on it is withdrawn (it stays on record as withdrawn) and the file is deleted. The breeder sees “Withdrawn by the lab”.',
  'app.lab.out.replacesIntro':
    'It replaces {id}, the lab report you sent {when}. The old one is withdrawn: its file is removed and your signature on it is marked replaced.',
  'app.lab.out.intro':
    'Your browser signs the lab report’s code with your lab’s key and locks the file so only the breeder can open it. The locked file waits on VeilCore’s server for the breeder to open, and VeilCore doesn’t have its key.',
  'app.lab.out.cancelCorrection': 'Cancel the correction',
  'app.lab.out.turnedAway': "You turned this sample away, so there's no lab report to send.",
  'app.lab.out.setUpFirst': "Set up your lab's signing key first, so the breeder can tell the lab report is yours.",
  'app.lab.out.noLockHere':
    "This browser doesn't have the breeder's lock for this delivery. Paste the lab code they sent you.",
  'app.lab.out.useCode': 'Use this lab code',
  'app.lab.out.notSignedReceipt':
    "You haven't signed that this sample arrived. Until you do, the breeder sees your lab report as signed by a key that didn't confirm receiving the sample.",
  'app.lab.out.notLinked': "Your receipt is signed but not linked to this delivery yet, so the breeder can't see it.",
  'app.lab.out.fileFp': '{size} · code {fp}',
  'app.lab.out.differentFile': 'Choose a different file',
  'app.lab.out.chooseCorrected': 'Choose the corrected file',
  'app.lab.out.chooseReport': 'Choose the report',
  'app.lab.out.kindTitle': 'What kind of report is it?',
  'app.lab.out.kindHelp':
    'The breeder sees what you choose. Only a DNA report ties their record to the plant or animal itself.',
  'app.lab.kind.dna': 'DNA report',
  'app.lab.kind.pathogen': 'Pathogen or virus test',
  'app.lab.kind.other': 'Other lab report',
  'app.lab.out.signing': 'Signing and locking…',
  'app.lab.out.signLockSend': 'Sign, lock and send',
  'app.lab.out.alreadyGone': 'The lab report you are correcting has already been withdrawn or replaced.',
  'app.lab.out.sameFile': 'You already sent this exact file on this delivery. Nothing was signed.',
  'app.lab.out.cap':
    'This delivery already has {cap} lab reports, the most it can take. Withdraw one first. Nothing was signed.',
  'app.lab.out.rowsCap':
    'This delivery has had as many lab reports as it can take, withdrawn ones included. Ask the breeder for a new lab code. Nothing was signed.',
  'app.lab.out.rowReplaced': 'Replaced by your corrected file.',
  'app.lab.out.rowWithdrawn': 'Withdrawn on {date}.',
  'app.lab.out.rowSigned': 'Signed by your key · code {fp}',
  'app.lab.out.rowRetracted':
    'Your signature on it is withdrawn, but the file is still with the registry. Withdraw it to finish.',
  'app.lab.out.rowNotSigned': 'Not signed by the key in this browser.',
  // labCardLine: a received plant's line on a lab's Home.
  'app.lab.card.unknownBreeder': 'Unknown breeder',
  'app.lab.card.numberOnly': 'Breeder not given',
  'app.lab.card.received': 'received {date}',
  'app.lab.card.turnedAway': 'turned away',
  'app.lab.card.signed': 'receipt signed ✓',
  'app.lab.card.notSigned': 'receipt not signed yet',
  'app.lab.card.ref': 'ref {ref}',
  'app.lab.send.theLab': 'the lab',
  // LabResults.tsx: a lock this browser can’t vouch for (round 3, P1)
  'app.lab.out.pasteAgain':
    'The lock for lab reports on this record can’t be checked against the lab code, so nothing is sent with it. Paste the lab code again.',
  // VeilCore’s own demo lab key (veilcore/demo-lab.ts): said wherever its name shows.
  'app.signer.demo': '{who} (DEMO: VeilCore’s demo key, used only with invented data; not a laboratory)',
  'app.labid.demo': 'DEMO: this is VeilCore’s demo key, used only with invented data. It is not a laboratory.',
};
