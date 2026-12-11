// The record app in English: an Argentine firma digital found in a sealed PDF (Ley 25.506;
// veilcore/firma-digital/, components/document/FirmaParts.tsx). The legal terms "firma digital"
// and "firma electrónica" stay in Spanish in every language: they are the law's names.
// Source text; see log.ts.
// SPDX-License-Identifier: Apache-2.0

export const firma = {
  'app.doc.firma.checking': 'Looking for a signature in {name}…',
  'app.doc.firma.digital': 'Digitally signed (firma digital, Argentina) by: {who}, certificate issued by {issuer}',
  'app.doc.firma.electronic':
    'Firma electrónica, not firma digital: a certificate nobody has checked says it was signed by {who}.',
  'app.doc.firma.why.no-chain': 'The certificate doesn’t lead to AC Raíz, Argentina’s root for firma digital.',
  'app.doc.firma.why.not-valid-then': 'The certificate wasn’t valid on the signing date.',
  'app.doc.firma.why.revoked': 'The certifier’s list in the file has the certificate revoked.',
  'app.doc.firma.why.key-usage': 'The certificate isn’t one for signing documents.',
  'app.doc.firma.broken':
    '{name} has a signature that doesn’t match it: the file was changed after it was signed, or the signature is damaged.',
  'app.doc.firma.unsupported': '{name} has a signature of a kind this site can’t check.',
  'app.doc.firma.unreadable': '{name} has a signature in a form this site doesn’t recognize.',
  'app.doc.firma.write': 'Write the signer’s name and number into this record',
  'app.doc.firma.writeHelp':
    'Adds the signer’s name, CUIL or CUIT and organization, and the certificate’s details, to this record’s notes. Anyone given a check link that includes this record can read them; VeilCore can’t. Left unticked, nothing about the signature is written.',
  'app.doc.firma.noRoom':
    'Not every signature’s details fit in this record’s notes. Shorten your notes or untick “{box}”, then seal again.',
  'app.doc.firma.tooMany':
    'These files carry more than {max} signatures, and a record’s notes hold the details of {max} at most. Untick “{box}” or pick fewer files, then seal again.',
  'app.doc.firma.tooManyOne':
    'This file carries more than {max} signatures, and a record’s notes hold the details of {max} at most. Untick “{box}”, then seal again.',
  'app.doc.firma.tooManyEach':
    'Each of these files carries more than {max} signatures, and a record’s notes hold the details of {max} at most. Untick “{box}”, then seal again.',
  'app.doc.firma.recordedPick': 'Pick the file above to check it here yourself.',
  'app.doc.firma.again': 'Checked again here, from the file:',
  'app.doc.firma.againSame': 'The same as what was found when it was sealed.',
  'app.doc.firma.againDiffers': 'This is not what was found when it was sealed.',
  'app.doc.firma.againNone': 'Checked again here: no signature this site can check is in this file.',
  'app.doc.firma.d.checked': 'Checked in this browser, with no VeilCore key:',
  'app.doc.firma.d.unchanged': 'The signed document hasn’t changed since it was signed.',
  'app.doc.firma.d.notWhole':
    'Something was added to the file after this signature. The part that was signed hasn’t changed.',
  'app.doc.firma.d.chain': 'The certificate leads to {root} through {issuer}.',
  'app.doc.firma.d.unlisted': '{issuer} is not on the list of licensed certifiers of {date}.',
  'app.doc.firma.d.id': 'Signer’s number in the certificate: {id}.',
  'app.doc.firma.d.time': 'Signing time: {time}, as the signer’s own computer gave it. Nobody checked that clock.',
  'app.doc.firma.d.noTime':
    'The signature gives no signing time: the certificate was checked as of the day of the check.',
  'app.doc.firma.d.ts':
    'Time stamp: {time}, from {tsa}, which leads to AC Raíz. The certificate was checked as of that time.',
  'app.doc.firma.d.tsUntraced': 'Time stamp: {time}, from {tsa}. It doesn’t lead to AC Raíz, so it wasn’t used.',
  'app.doc.firma.d.revGood': 'Not on the certifier’s list of revoked certificates of {date}, which the file carries.',
  'app.doc.firma.d.revoked': 'Revoked on {date}, says the certifier’s list of {crl}, which the file carries.',
  'app.doc.firma.d.notChecked': 'Not checked:',
  'app.doc.firma.d.revNot':
    'Whether the certificate had been revoked: the file carries no list of revoked certificates, and today’s list says nothing about the signing date.',
  'app.doc.firma.d.ocsp': 'The file carries an online status answer (OCSP) that this site doesn’t read yet.',
  'app.doc.firma.d.person':
    'Whether this person may sign for the lab or company: a certificate names a person, even when it also names an organization.',
  'app.doc.firma.d.content': 'Whether what the document says is true.',
  'app.doc.firma.d.electronic':
    'Firma electrónica still counts as a signature, but without the presumptions of firma digital (Ley 25.506, art. 5): whoever relies on it has to prove it if it is denied.',
  'app.doc.firma.electronicChained':
    'Firma electrónica, not firma digital: signed by {who}, certificate issued by {issuer}.',
  'app.doc.firma.digitalNotWhole':
    'Signed (firma digital) by {who}, certificate issued by {issuer}, but something was added to this file after it was signed: what you see may not be what was signed.',
  'app.doc.firma.digitalFormer':
    'Signed (firma digital) by {who} with a certificate from {issuer}, which is not on today’s list of licensed certifiers.',
  'app.doc.firma.why.restricted': 'The certificate carries a restriction this site can’t read.',
  'app.doc.firma.why.expired-untimed':
    'The certificate has expired, and only the signer’s own clock says it was signed before then.',
  'app.doc.firma.d.org': 'The certificate also names {org}. That doesn’t show this person speaks for it.',
  'app.doc.firma.d.revStale':
    'Whether the certificate was revoked at the signing time: the file’s list of revoked certificates is from {date}, before then.',
  'app.doc.firma.sealedSays':
    'The sealer says their browser found a signature by {who} ({kind}, certificate from {issuer}). Nothing here has checked it.',
  'app.doc.firma.recordedPickOwn': 'To check it, pick the file under “Is this the same file?” below.',
  'app.doc.firma.d.laterOnly':
    'After this signature, the file only gained other signatures, time stamps or lists of revoked certificates.',
  'app.doc.firma.d.tsRevoked':
    'Time stamp: {time}, from {tsa}. The certifier’s list in the file has its certificate revoked, so it wasn’t used.',
  'app.doc.firma.digitalSigned':
    'Signed (firma digital) by {who}, certificate issued by {issuer}. This check is of the version that was signed.',
  'app.doc.firma.addedKnown':
    'Added after signing: {what}. A PDF viewer shows the whole file, which can look different from the version that was signed.',
  'app.doc.firma.addedUnknown':
    'Something was added after signing that this site can’t identify. A PDF viewer shows the whole file, which can look different from the version that was signed.',
  'app.doc.firma.added.signature': 'another signature',
  'app.doc.firma.added.timestamp': 'a time stamp',
  'app.doc.firma.added.validation': 'data for checking the certificates later',
  'app.doc.firma.saveSigned': 'Save the signed version',
  'app.doc.firma.saveSignedHint':
    'The file exactly as it was when signed, without what was added after. Open it to read what was signed.',
  'app.doc.firma.signedFile': '{name} (signed version)',
};
