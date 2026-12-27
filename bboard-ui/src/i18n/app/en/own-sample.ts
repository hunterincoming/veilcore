// The record app in English: a sample number for a lab's own form (components/OwnFormSample.tsx,
// veilcore/sample-number.ts). Source text; see log.ts.
// SPDX-License-Identifier: Apache-2.0

export const ownSample = {
  // The screen that makes the number
  'app.ownlab.askTitle': 'Get a sample number',
  'app.ownlab.intro':
    'Most labs have their own form. Write this number on it where it asks for the sample’s name or ID, so the lab doesn’t learn which of your records it is.',
  'app.ownlab.onePer':
    'One number per sample. VeilCore keeps it locked with this record and never sends it to the lab.',
  'app.ownlab.labName': 'Lab’s name (only you see it)',
  'app.ownlab.make': 'Make my sample number',
  'app.ownlab.making': 'Making your sample number…',
  'app.ownlab.failed': 'Nothing to write down yet: the number couldn’t be kept ({error}). Try again.',
  'app.ownlab.veilcore': 'Sending to a breeder, or a lab that uses VeilCore? Send a code instead',
  // The number
  'app.ownlab.title': 'Your sample number',
  'app.ownlab.copy': 'Copy number',
  'app.ownlab.copied': 'Copied',
  'app.ownlab.write':
    'Write this number where the lab’s form asks for the sample’s name or ID. Fill in the rest of the form as usual.',
  'app.ownlab.strainBox': 'If the form asks for a strain or variety name, write the number there too.',
  'app.ownlab.animalId':
    'If a parentage lab needs the animal’s registration number, give it. The report still comes back to this record by the number.',
  'app.ownlab.leaveOff': 'Leave its name off the form, and don’t put its QR label on the sample.',
  'app.ownlab.noDash': 'Form won’t take the dash? Write <b>{digits}</b>.',
  'app.ownlab.what':
    'The lab still knows the sample came from you. The number keeps it from learning which of your records it is, though the DNA itself can show what it is.',
  'app.ownlab.another': 'Another sample? Get a new number',
  'app.ownlab.remove': 'Didn’t send this one? Remove it',
  'app.ownlab.done': 'Done',
  // The record's next step and its list
  'app.ownlab.path.text': 'Write a sample number on the lab’s form instead of the name.',
  'app.ownlab.path.action': 'Get a sample number',
  'app.ownlab.next.title': 'Waiting for the DNA report',
  'app.ownlab.next.why': 'Sample {number} is with {lab}. When the lab sends the report, save it here.',
  'app.ownlab.next.whyNoLab': 'Sample {number} is with the lab. When the lab sends the report, save it here.',
  'app.ownlab.next.whyMany': 'Samples {numbers} are with labs. When a report comes, save it here.',
  'app.ownlab.next.action': 'Save the report',
  'app.ownlab.next.see': 'See the number',
  'app.ownlab.fromSend': 'Lab has its own form? Get a sample number instead',
  // Home
  'app.ownlab.pickup.line': '{name}: waiting for the DNA report on sample {number}.',
  'app.ownlab.pickup.lineLab': '{name}: waiting for the DNA report on sample {number} from {lab}.',
  'app.ownlab.pickup.action': 'Save its report',
  // Saving the report
  'app.ownlab.pair.for': 'For sample <b>{number}</b>.',
  'app.ownlab.pair.which': 'Which sample is this report for?',
  'app.ownlab.pair.option': '{number}, made {date}',
  'app.ownlab.pair.optionLab': '{number} for {lab}, made {date}',
  'app.ownlab.pair.none': 'None of these',
  // Technical details
  'app.ownlab.details.label': 'Sample numbers for a lab’s own form',
  'app.ownlab.details.made': 'made {date}',
  'app.ownlab.details.saved': 'report saved {date}',
  'app.ownlab.details.help': 'Only you see these. A lab report that names one of these numbers is for this record.',
  // The line by the button that makes it (components/flow/SealConsent.tsx)
  'app.consent.keep':
    'By making it, you agree that your data is processed in the United States, as the <link>privacy policy</link> explains.',
};
