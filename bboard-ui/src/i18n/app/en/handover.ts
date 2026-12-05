// The record app in English: changing the locks (veilcore/hand-over.ts, HandOverPage.tsx, and its
// entry in Settings). For when someone leaves who had the backup file, the recovery sheet or a
// passkey. Plain words: "locks", never "holder key", "vault key" or "registry" (the UX review,
// 19 Nov). Source text; see log.ts. The backup step reuses app.backup.pw.*.
// SPDX-License-Identifier: Apache-2.0

export const handover = {
  'app.handover.settings.title': 'Change the locks',
  'app.handover.settings.text':
    'If someone leaves who had your backup file, recovery sheet or passkey, change the locks. Their copies stop opening your records.',
  'app.handover.settings.button': 'Change the locks',

  'app.handover.title': 'Change the locks',
  'app.handover.lead':
    'For when someone leaves who had your backup file, your recovery sheet or a passkey: a coordinator, a staff member, a lost phone.',
  'app.handover.what':
    'This makes new locks for your records and moves every record to them at once. After that, old backup files, recovery sheets and passkeys no longer open your records (below: what they still open).',
  'app.handover.cant':
    'It can’t take back what someone already copied while they had access. And an old backup file still opens a few things that aren’t records: licence deal channels (it can still read and send royalty statements on them), a lab’s signing key (it can still sign as your lab), and a lender’s claim keys. For records already date stamped on Midnight, it can still answer “prove it” requests. An old copy saved with VeilCore that couldn’t be deleted, or an older passkey copy, holds the same.',
  'app.handover.others': 'Your other phones and computers will need the new backup file to open your records again.',

  'app.handover.step.backup': '1. Save the new backup file',
  'app.handover.step.backupText':
    'It holds the new locks. It’s always locked with a password, because it opens everything.',
  'app.handover.save': 'Save the new backup file',
  'app.handover.saving': 'Making the file…',
  'app.handover.checkText': 'Now open the file you saved, so we know it works.',
  'app.handover.checked': 'Checked. The new file opens your records.',

  'app.handover.step.change': '2. Change the locks',
  'app.handover.start': 'Change the locks now',
  'app.handover.confirm':
    'Change the locks? Old backup files, recovery sheets and passkeys will stop working. This can’t be undone.',
  'app.handover.progress.reading': 'Reading your records…',
  'app.handover.progress.sealing': 'Locking {done} of {of}…',
  'app.handover.progress.sending': 'Sending {done} of {of}…',
  'app.handover.progress.moving': 'Moving everything over…',
  'app.handover.progress.finishing': 'Finishing…',
  'app.handover.progress.keepOpen': 'Keep this page open. If it stops, nothing is lost: open it again to carry on.',
  'app.handover.resume': 'A change of locks was started here and not finished. Nothing is lost.',
  'app.handover.resumeButton': 'Carry on',
  'app.handover.stop': 'Stop, and keep the old locks',

  'app.handover.done.title': 'Done. The locks are changed.',
  'app.handover.done.text':
    'Old backup files, recovery sheets and passkeys no longer open your records. Keep the new file and its password somewhere safe.',
  'app.handover.done.copy':
    'Your copy saved with VeilCore went with the old locks. Set it up again in Settings to get your records back on a new phone.',
  'app.handover.done.copyFailed':
    'Your old copy saved with VeilCore couldn’t be deleted. It holds what the old backup file holds: it no longer opens your records, but it still opens your licence deal channels, a lab’s signing key and a lender’s claim keys. Delete it from Settings on a device that still has it, or contact VeilCore, and set up a new one.',
  'app.handover.done.records': 'Back to my records',
  'app.handover.done.settings': 'Go to Settings',

  'app.handover.problem.offline': 'You’re offline. Nothing changed. Try again when you’re back online.',
  'app.handover.problem.locked':
    'Some records can’t be opened on this device. Get them back from your backup first, then change the locks.',
  'app.handover.problem.refused': 'VeilCore didn’t take the change, so nothing moved. Try again.',
  'app.handover.problem.elsewhere':
    'The locks were already changed, on another of your devices or by someone else holding the old backup file. If it wasn’t you, contact VeilCore now and give them the two codes below. If it was you, open your records with the newest backup file.',
  'app.handover.problem.noKeys': 'This device has no records to change the locks on.',
  'app.handover.problem.storage':
    'This browser won’t keep anything right now (its storage is full, or blocked in a private window), so nothing was changed.',
  'app.handover.problem.notBackedUp': 'Save the new backup file and open it again first.',
  'app.handover.problem.busy': 'Your records kept changing while this ran. Close other VeilCore tabs and try again.',
  'app.handover.first':
    'Someone who still has the old backup file could change the locks before you do. Do it as soon as someone leaves. If they get there first, contact VeilCore: a change like that can be reversed.',
  'app.handover.codes': 'Codes for VeilCore (they aren’t keys and open nothing): old {old}, new {new}',
  'app.handover.problem.waiting':
    'Some records made or changed on this device haven’t reached VeilCore yet. Let them send first (stay online with the app open), then change the locks.',
  'app.handover.keyChanged':
    'The locks on these records were changed on another device, so this one can’t open them any more. Open the newest backup file here to carry on. If nobody you trust changed them, contact VeilCore.',
  'app.handover.keyChangedRestore': 'Open the new backup file',
  'app.handover.problem.tooSoon':
    'These locks were changed less than a day ago, so they can’t be changed again yet. Try again after {time}.',
  'app.handover.problem.keptCopies':
    'VeilCore is first putting back or sorting out some of your records that it couldn’t return at once after the reversal or undo. Your change of locks can finish once that is done: open this page and press Carry on again later. If you think someone else has your key, contact VeilCore now.',
  'app.handover.problem.onHold':
    'VeilCore is holding these records while it reverses a change of locks someone else made. Contact VeilCore before trying again.',
  'app.handover.problem.onHoldUntil':
    'VeilCore is holding these records after reversing a change of locks someone else made. Until {time}, only the change VeilCore was told about can go ahead: if it’s yours, press Carry on, on the device that started it. Otherwise contact VeilCore.',
  'app.handover.problem.unsupported':
    'VeilCore can’t change the locks yet: its server hasn’t been updated for it. Nothing was saved or sent. Try again in a few days.',
  'app.handover.restoreElsewhere':
    'The locks on this device’s records were changed to different ones than this file’s, so this device keeps its old locks. Nothing was changed. If nobody you trust changed them, someone holding your old backup file may have: contact VeilCore, and keep this file.',
  'app.handover.problem.heldNewKey':
    'VeilCore is holding these records after reversing a change of locks someone else made. Your new locks are made. Give VeilCore the two codes below so it can let them through, then check the new backup file and press Carry on.',
  'app.handover.keyChangedCodes':
    'If nobody you trust changed them, open Change the locks here: it makes new locks and shows two codes to give VeilCore, so it can reverse the change.',
  'app.handover.heldHome':
    'VeilCore is holding these records after reversing a change of locks someone else made, so nothing new can be saved yet. To finish your change, open Change the locks on the device that started it and press Carry on. If you never started one, open Change the locks here and give VeilCore the two codes it shows.',
  'app.handover.stopConfirm':
    'Stop changing the locks? Nothing has been sent to VeilCore. Your old locks keep working, and the new backup file you saved won’t open anything: you can delete it.',
};
