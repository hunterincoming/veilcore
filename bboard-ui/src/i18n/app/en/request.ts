// The record app in English: a proof request ("Ask for a proof"; veilcore/proof-request.ts). An
// examining office, buyer or licensee names the comparison and the threshold (/request-proof),
// the holder proves exactly that or declines (/answer-request), and anyone checks the answer
// (/check-claim#a=…), with a one-page summary to print. What it doesn't show is said every time.
// SPDX-License-Identifier: Apache-2.0

export const request = {
  'app.req.status.notYet': 'Built, not yet run on Midnight’s main network.',
  'app.req.status.ran': 'This has run on Midnight’s main network.',
  'app.req.wayIn.claim': 'Want a proof like this on your own threshold and variety? Ask for a proof →',

  // The request page (/request-proof).
  'app.req.title': 'Ask for a proof',
  'app.req.intro':
    'You choose the comparison and the threshold, and send the request to the holder of the plant or seed lot. They can prove exactly what you asked, or decline. They can’t change your terms.',
  'app.req.f.route': 'What to ask for',
  'app.req.route.similarity': 'Similarity to a registered variety, from a lab’s signed result',
  'app.req.route.identity': 'Identity match to a registered variety, from a lab’s signed result',
  'app.req.route.distinct': 'Two records the holder typed in are different (no lab)',
  'app.req.f.op': 'Which way',
  'app.req.op.atMost': 'at most',
  'app.req.op.atLeast': 'at least',
  'app.req.f.percent': 'Percent',
  'app.req.f.percentHelp': 'Up to two decimals, for example 90 or 94.5.',
  'app.req.f.variety': 'Registration or certificate number of the variety',
  'app.req.f.varietyHelp': 'Digits only, as the lab’s form records it.',
  'app.req.f.panel': 'Marker panel',
  'app.req.panel.1': 'BARCSoySNP6K (soybean)',
  'app.req.panel.2': 'the maize SNP set of the ISF guidelines',
  'app.req.panel.3': 'INASE’s 56-SNP soybean identity set',
  'app.req.panel.0': 'another panel, named in the lab’s report',
  'app.req.f.form': 'Form of the two records',
  'app.req.f.k':
    'This form sets how many numbers must differ: at least {k}. You can’t change it, and neither can the holder.',
  'app.req.f.against': 'Proof code of the record to compare with',
  'app.req.f.againstHelp': 'You choose it. The holder must hold that record too.',
  'app.req.f.record': 'Proof code of the holder’s record (optional)',
  'app.req.f.recordHelp': 'Leave it empty to let the holder pick one of their records on this form.',
  'app.req.f.distinctNote':
    'The holder typed these numbers in, so two records can always be made to differ. Use this to see that a record isn’t a re-dated copy of the one you chose. To compare varieties, ask for a lab’s signed result instead.',
  'app.req.f.by': 'Your name',
  'app.req.f.byHelp': 'Shown to the holder and on the proof as your own statement. VeilCore doesn’t check it.',
  'app.req.f.org': 'Your organisation (optional)',
  'app.req.who': '{by}, {org}',
  'app.req.preview': 'You are asking: {terms}',
  'app.req.privacy':
    'The request is kept on this device only. Only its proof code goes to VeilCore’s registry, to be dated on Midnight. Its words travel only in the link you send.',
  'app.req.seal': 'Seal and date this request',
  'app.req.sealing': 'Sealing…',
  'app.req.sealedTitle': 'Proof request',
  'app.req.bad.by': 'Write your name, on one line.',
  'app.req.bad.org': 'Write your organisation on one line.',
  'app.req.bad.bound': 'Write a percent between 0 and 100 that says something: not “at most 100” or “at least 0”.',
  'app.req.bad.variety': 'Write the registration number in digits only.',
  'app.req.bad.against': 'Paste the record’s proof code: 64 characters, 0–9 and a–f.',
  'app.req.bad.record':
    'Paste a proof code of 64 characters, different from the one to compare with, or leave it empty.',
  'app.req.bad.link': 'This request can’t be read.',
  'app.req.made.title': 'Request sealed',
  'app.req.made.linkLabel': 'Request link',
  'app.req.made.copy': 'Copy the link',
  'app.req.made.copied': 'Link copied.',
  'app.req.made.qr': 'The holder can scan this code to open the request.',
  'app.req.made.qrLabel': 'QR code of the request link',
  'app.req.made.another': 'Ask for another proof',
  'app.req.mine.title': 'Your requests on this device',
  'app.req.mine.record': 'Its record',

  // What a request asks, in one sentence to the holder.
  'app.req.terms.similarity':
    'Prove that a lab signed a result showing your plant is {op} {pct} % similar to registered variety {variety}, on marker panel {panel}.',
  'app.req.terms.identity':
    'Prove that a lab signed a result showing a match of {op} {pct} % between your seed lot or plant and registered variety {variety}, on marker panel {panel}.',
  'app.req.terms.distinct':
    'Prove that one of your “{form}” records differs from record {against} in at least {k} of the numbers the form compares.',
  'app.req.terms.distinctRecord':
    'Prove that your “{form}” record {record} differs from record {against} in at least {k} of the numbers the form compares.',

  // The holder's page (/answer-request).
  'app.req.ans.title': 'A request for a proof',
  'app.req.ans.bad': 'This request link can’t be read. Ask the sender for it again.',
  'app.req.ans.asks': 'What is asked',
  'app.req.ans.from': 'From {who}, in their own words. VeilCore doesn’t check who they are.',
  'app.req.ans.fixed': 'You can prove exactly this, or decline. You can’t change it.',
  'app.req.ans.dateTitle': 'The request’s date',
  'app.req.ans.waitDate':
    'This request has no checked date on Midnight yet. You can answer once it has one, so your proof comes after it. Open the link again later.',
  'app.req.ans.noneLab':
    'None of your records is a lab’s signed “{form}” result for variety {variety} on that panel, with its signature on Midnight. Nothing can be proved.',
  'app.req.ans.notMet':
    'Your lab result doesn’t meet this request, so it can’t be proved. Nothing is sent, and the requester isn’t told.',
  'app.req.ans.againstMissing':
    'The record they named to compare with isn’t on this device. Only someone who holds both records can prove this.',
  'app.req.ans.noneMine': 'You have no other “{form}” record to compare.',
  'app.req.ans.pick': 'Which of your records answers it',
  'app.req.ans.record': 'Your record',
  'app.req.ans.publicLab':
    'This publishes on Midnight: that the lab’s result is {op} {pct} %, registration number {variety}, and the panel. It is public on Midnight to anyone that this record was compared with variety {variety}. Your other numbers stay private.',
  'app.req.ans.publicDistinct':
    'This publishes on Midnight: both records’ codes, and that they differ in at least {k} numbers. Not which numbers, or by how much.',
  'app.req.ans.notReady': 'Proofs can’t be sent from this site right now. Nothing is sent.',
  'app.req.ans.prove': 'Prove exactly this',
  'app.req.ans.proving': 'Proving {n} of {total}…',
  'app.req.ans.decline': 'Decline',
  'app.req.ans.declined':
    'Declined. Nothing was proved and nothing was sent. Tell the requester yourself if you want to.',
  'app.req.ans.done': 'Proved on Midnight. Send this link back to the requester.',
  'app.req.ans.linkLabel': 'Answer link',
  'app.req.ans.copy': 'Copy the answer link',
  'app.req.ans.linkNotReady': 'The answer link can’t be made right now. Try again in a minute.',

  // The answer's check page (/check-claim#a=…).
  'app.req.check.title': 'A proof checked against a request',
  'app.req.check.v.ok':
    'Proved, and it matches this request’s terms. The request was dated first. Checked in your browser.',
  'app.req.check.v.mismatch': 'This doesn’t answer the request: what was proved isn’t what was asked.',
  'app.req.check.v.failed': 'Not proved: Midnight doesn’t show what this link says.',
  'app.req.check.v.after': 'This doesn’t answer the request: the request was dated after the proof was made.',
  'app.req.check.v.requestDate': 'The request’s date didn’t check on Midnight.',
  'app.req.check.v.lab': 'This doesn’t answer the request: the lab’s signature on the record didn’t check.',
  'app.req.check.v.labWho':
    'Not shown as a lab’s result: the lab withdrew this signature, or more than one lab claims the key. Read the numbers as the holder’s own.',
  'app.req.check.v.checking': 'Checking on Midnight…',
  'app.req.check.v.unreadable':
    'Couldn’t read every part from Midnight right now. Nothing was found wrong. Try again later.',
  'app.req.check.v.undated':
    'The claims checked, but the request’s date isn’t confirmed on Midnight yet, so their order can’t be checked.',
  'app.req.check.lead.similarity':
    'Record {record}, a result a lab signed, shows the plant tested is {op} {pct} % similar to registered variety {variety}, on marker panel {panel}.',
  'app.req.check.lead.identity':
    'Record {record}, a result a lab signed, shows a match of {op} {pct} % between the seed lot or plant tested and registered variety {variety}, on marker panel {panel}.',
  'app.req.check.lead.distinct':
    'The holder’s “{form}” record {record} differs from record {against}, the one the request names, in at least {k} of the numbers the form compares.',
  'app.req.check.asked': 'A request naming {who} was dated on {d1}. This proof was made on {d2}.',
  'app.req.check.why.lab':
    'An examiner or licensee can rely on a lab’s comparison, on their own threshold, without anyone handing over markers.',
  'app.req.check.why.distinct':
    'The requester chose the record to compare with, so the holder couldn’t pick an easy one.',
  'app.req.check.checks': 'What was checked',
  'app.req.check.c.match': 'Every value the proof published is the one the request asks for.',
  'app.req.check.c.matchNo': 'What the proof published isn’t what the request asks. {why}',
  'app.req.check.c.order':
    'The request was dated on Midnight in block {b1}, before every claim (the first in block {b2}).',
  'app.req.check.c.orderNo':
    'The request was dated in block {b1}, but a claim was made in block {b2}, before it or at the same time.',
  'app.req.check.c.orderWait':
    'The order can’t be checked until the request’s date and every claim have been read from Midnight.',
  'app.req.check.c.claims': 'All {n} claims checked on Midnight.',
  'app.req.check.c.claimsNo': 'A claim didn’t check on Midnight: {reason}',
  'app.req.check.c.claimsWait': 'Reading the claims from Midnight…',
  'app.req.check.c.lab': 'Key {key} signed the numbers of exactly the record these claims are about.',
  'app.req.check.c.labNo': 'The lab’s signature didn’t check: {reason}',
  'app.req.check.c.labWait': 'Reading the lab’s signature from Midnight…',
  'app.req.why.route': 'It is a different kind of proof.',
  'app.req.why.oneRecord': 'Its claims aren’t all on one record.',
  'app.req.why.form': 'It is on a different form.',
  'app.req.why.bound': 'It proved a different threshold.',
  'app.req.why.variety': 'It names a different variety.',
  'app.req.why.panel': 'It names a different panel.',
  'app.req.why.noLab': 'It names no lab signature.',
  'app.req.why.against': 'It compares with a different record.',
  'app.req.why.record': 'It is about a different record of the holder’s.',
  'app.req.check.who.title': 'Who asked',
  'app.req.check.who.text': 'In their own words: {who}. VeilCore doesn’t check who they are.',
  'app.req.check.request': 'The request',
  'app.req.check.txs': 'Transactions on Midnight',
  'app.req.check.tx.at': '{tx} (block {block})',
  'app.req.check.tx.request': 'Request dated (batch anchor)',
  'app.req.check.tx.claim': 'Claim {n}',
  'app.req.check.tx.two': 'Claim about two records',
  'app.req.check.tx.lab': 'Lab signature',
  'app.req.check.tx.record': 'Record the claims are about',
  'app.req.check.summary': 'Save a one-page summary to print',
  'app.req.check.summaryHelp':
    'For a lawyer or an examiner: what is proved, what isn’t, the transactions, and how to check it without VeilCore.',

  // What none of this shows.
  'app.req.gaps.title': 'What this doesn’t show',
  'app.req.gap.notInProof':
    'The request isn’t inside the proof. It is tied by matching values and by date order. The same proof also matches any other request with the same terms dated before it; what it proves stays true.',
  'app.req.gap.who': 'Who made the request is their own statement. VeilCore doesn’t check it.',
  'app.req.gap.public':
    'Proving the registration number makes it public on Midnight to anyone that this record was compared with that variety.',
  'app.req.gap.labKey':
    'Whose the lab key is: until a published list of laboratory keys exists, “a lab” means this key, which says it belongs to that lab.',
  'app.req.gap.sample':
    'That the sample came from this plant: that is the sender’s word, unless a custody record shows more.',
  'app.req.gap.labKnows': 'The lab knows the numbers and could prove things about them on its own.',
  'app.req.gap.holds':
    'The requester can only choose among references the holder has: a lab result for that variety, or a record the holder also holds.',
  'app.req.gap.decision': 'It is a measurement, not a decision. The examining office decides.',
  'app.req.gap.typed':
    'The holder typed both records’ numbers, so two records can always be made to differ. It doesn’t show either set of numbers is true.',
  'app.req.gap.k': 'The form sets how many numbers must differ (at least {k}). The requester can’t set it.',

  // The one-page summary (request-summary.ts).
  'app.req.sum.title': 'Proof checked against a request: summary',
  'app.req.sum.made':
    'Saved from the check page at {site}, on {network}, in this browser at {date}. It is a printout of what that page found; it checks nothing when opened.',
  'app.req.sum.proved': 'What is proved',
  'app.req.sum.verifyTitle': 'How to check this without VeilCore',
  'app.req.sum.v1':
    'Read each transaction above from any Midnight indexer. Each must be one call on VeilCore’s claims contract {contract}: proveRange or proveValue for a claim about one number, proveAttested for the lab signature, proveDistinct for two records.',
  'app.req.sum.v2':
    'Every claim must name the record commitment {record}, the lab signature the same one, and the values published must be the ones the request asks for.',
  'app.req.sum.v3':
    'The request’s proof code {code} is computed from its sealed fields below (VeilCore specification, section 3.6.1). Its batch anchor must be in an earlier block than every claim.',
  'app.req.sum.v4': 'The specification is public at veilcore.org/docs/spec.',
  'app.req.sum.fields': 'The request’s sealed fields',
  'app.req.check.v.labUnnamed':
    'Proved, and it matches this request’s terms, but no lab is tied to the key that signed the numbers. Read them as the holder’s own.',
  'app.req.check.replay':
    'This proof isn’t tied to this one request: it would match any request with the same terms dated before it.',
  'app.req.check.lead.similarityKey':
    'Record {record}, a result signed by {signer}, shows the plant tested is {op} {pct} % similar to registered variety {variety}, on marker panel {panel}.',
  'app.req.check.lead.identityKey':
    'Record {record}, a result signed by {signer}, shows a match of {op} {pct} % between the seed lot or plant tested and registered variety {variety}, on marker panel {panel}.',
  'app.req.check.mine': 'This request was sealed on this device.',
  'app.req.check.notMine':
    'This request wasn’t sealed on this device. If you made the request, compare the proof code below with the one on your request before you rely on this.',
  'app.req.gap.pick':
    'The holder may hold several results and answers with one that passes. No answer can mean a failed result, a decline, or no result at all.',
  'app.req.ans.confirmExact':
    'Yes, publish registration number {variety} and the panel themselves, on Midnight, for good.',
  'app.req.ans.optIn': 'This record is kept on this device only. Yes, prove from it.',
  'app.req.ans.narrow':
    'Each request you answer publishes one more bound on this same record. Several requests with different thresholds can close in on the number.',
  'app.req.made.next':
    'Next: send this link to the holder and keep it; it holds the whole request. They can answer once the request has its date on Midnight, so the proof comes after it.',
  'app.req.made.codeHelp': 'When an answer comes back, its check page shows this proof code. Compare them.',
  'app.req.sum.practice': 'This is a test network: practice data, not real dates.',
  'app.req.sum.notProved': 'Nothing is listed as proved here, because not every check passed.',
  'app.req.signer.unbound': 'key {key}, which no lab is tied to',
  'app.req.check.v.labNotVerified':
    'Proved, and it matches this request’s terms, but the key that signed the numbers is not verified as a lab’s. Anyone can make a key with any name.',
  'app.req.check.v.labWebsite':
    'Proved, and it matches this request’s terms. The key that signed the numbers is listed on a website, not verified against a public listing. Read below.',
  'app.req.ans.route':
    'It goes from this browser to Midnight through VeilCore’s fee service, which sees what is published, and your network address. Afterwards this browser saves your record to VeilCore’s registry again, locked, with these claims noted inside it; VeilCore doesn’t have the key. A record kept on this device only is not sent.',
  'app.req.gap.labKeyListing':
    'Whose the lab key is: VeilCore’s operator matched this key’s name to a public licence or accreditation listing. That ties the key to a listed lab. It doesn’t show which sample the lab tested, or anything about the quality of its work.',
};
