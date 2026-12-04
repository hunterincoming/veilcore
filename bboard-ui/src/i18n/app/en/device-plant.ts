// The record app in English: a plant kept on this device only (docs/device-only-records.md,
// "Plants kept on this device only"): the box's own lines on the plant form, the review line, and
// the plant's own page (components/DeviceOnlyPlant.tsx): what works, and what isn't offered and why.
// The words a document and a plant share stay under app.doc.local.*.
// SPDX-License-Identifier: Apache-2.0

export const devicePlant = {
  // Under the box on the plant form (LogFlow.tsx), beside app.doc.local.p1, p2, p3 and p5.
  'app.dplant.p4':
    'Its check link shows when it was dated, not its name or details. To show those, hand over its evidence bundle: it is checked without VeilCore.',
  'app.dplant.p6':
    'Not offered for it: sending it to a lab, licences, corrections, and showing chosen details on its check page. Each of these works through VeilCore’s copy of the record.',
  'app.dplant.forced':
    'A parent you picked is kept on this device only, so this plant is too. Otherwise that parent’s name and ID would go to VeilCore inside this record’s locked copy.',
  'app.dplant.untickConfirm':
    'This plant comes from a record kept on this device only. Untick this and it is saved with VeilCore like any record: what you typed (its name, Bred by, species, notes and where it came from) goes to VeilCore in a locked copy that only you can open. Untick it?',
  // The review screen, above the Seal button.
  'app.dplant.review':
    'Kept on this device only. Sealing sends VeilCore its ID, proof code and key binding, to date it, and nothing you typed. It doesn’t date-stamp the key: you can do that later from its page.',
  // The plant's page.
  'app.dplant.facts.title': 'What was sealed',
  'app.dplant.check.title': 'Check link',
  'app.dplant.check.text':
    'Anyone you send it to sees that this record’s proof code is dated, and when. Not its name or details: VeilCore doesn’t have them, and the link doesn’t carry them.',
  'app.dplant.check.copy': 'Copy check link',
  'app.dplant.bundle.text':
    'To show what was sealed, hand over its evidence bundle. It carries the record’s details, and its check page works the proof code out from them with no network and without VeilCore.',
  'app.dplant.own.title': 'Show you hold it',
  'app.dplant.own.text':
    'This record is known by its key, not by a name. Date-stamp its key, then answer a checker’s challenge with it. Neither sends anything you typed.',
  'app.dplant.tech.text':
    'Not needed for this record’s date. Date-stamping its key on Midnight lets you prove later, if someone asks, that you still hold this record.',
  'app.dplant.next': 'Log the next generation',
  'app.dplant.nextHint': 'It is kept on this device only too.',
  'app.dplant.off.title': 'Not offered for a record kept on this device only',
  'app.dplant.off.share': 'Showing chosen details on its check page: VeilCore would publish them from its copy.',
  'app.dplant.off.lab': 'Sending it to a lab, and lab reports coming back: the hand-over goes through VeilCore.',
  'app.dplant.off.license': 'Licences and agreements: VeilCore keeps them with its copy.',
  'app.dplant.off.correct': 'Correcting it: a correction is saved with VeilCore. Log a new record instead.',
  'app.dplant.off.clones': 'Clones, several at once: they are saved through VeilCore. Log each plant on its own.',
  'app.dplant.off.notYet': 'Saving a lab report with it, its family tree on Midnight, and QR labels: not offered yet.',
} as const;
