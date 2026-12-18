// The record app in English: records saved with VeilCore (veilcore/account-copy.ts): the "Keep
// your records safe" sheet, the one account line on Home, Settings, and getting records back on
// another device (components/flow/KeepSafe.tsx, SettingsPage.tsx, RestorePage.tsx). Plain words:
// "saved with VeilCore", never "vault", "slot" or "key" (the UX review, 19 Nov). Source text; see log.ts.
// SPDX-License-Identifier: Apache-2.0

export const account = {
  // How this device opens a passkey, on its button.
  'app.account.use.deviceLock': 'This device’s lock',
  'app.account.use.passkey': 'Use a passkey',
  'app.account.deviceLock.hint': 'The passcode, face or finger you unlock your phone with.',
  'app.account.deviceLock.hintComputer': 'The password, PIN, face or finger you unlock your computer with.',

  // The sheet after the first record is saved.
  'app.account.sheet.title': 'Save your backup',
  'app.account.sheet.lead': 'So you can get your records back if you lose this device.',
  'app.account.sheet.how':
    'Your records are saved with VeilCore, locked so only you can open them: VeilCore doesn’t have the key. Your other phones and computers on the same Apple or Google account open them too. Records you keep on this device only aren’t included.',
  'app.account.sheet.usePhone':
    'This device can’t unlock a passkey by itself. Your browser will offer “Use a phone”: scan the code with your phone.',
  'app.account.sheet.twice': 'Your device asks twice: once to make the passkey, once to check it opens your records.',
  'app.account.sheet.otherWays': 'Other ways',
  'app.account.sheet.file': 'Keep a file myself',
  'app.account.sheet.fileHint': 'A file you keep yourself, on a USB stick or in a password manager. Also in Settings.',
  'app.account.sheet.notNow': 'Not now',
  'app.account.sheet.failed': 'That didn’t work: {why}',
  'app.account.saved.title': 'Saved.',
  'app.account.saved.text': 'Your records are saved with VeilCore. New ones save by themselves.',
  'app.account.saved.bound':
    'Only this device can open your saved records: if it is lost, replaced or reset, you’ll need your recovery sheet.',
  'app.account.saved.download': 'Download a copy',
  'app.account.saved.done': 'Done',

  // The one line on Home, shown only when something is wrong.
  'app.account.line.none': '<b>Backup not saved yet.</b>',
  'app.account.line.fix': 'Save my backup',
  'app.account.line.older': '<b>Unlock your saved records once to keep saving.</b>',
  'app.account.line.locked': '<b>Saving is paused on this device.</b> Open your records once to carry on.',
  'app.account.line.continue': 'Continue',
  'app.account.line.missing': '<b>Your records saved with VeilCore are gone from its server.</b> Save them again.',
  'app.account.line.saveAgain': 'Save again',
  'app.account.line.slotMissing':
    '<b>A way to open your saved records is missing or changed on VeilCore’s server.</b> Set it up again.',
  'app.account.line.serverOlder':
    '<b>Something looks wrong on VeilCore’s server.</b> Your records on this device are fine, and nothing was changed. Download a copy to be safe.',
  'app.account.line.failing': '<b>Couldn’t save your backup.</b> {why} It tries again by itself.',
  'app.account.line.tryNow': 'Try now',
  'app.account.line.bound':
    '<b>Only this device can open your saved records.</b> Make a recovery sheet so you can get them back if you lose it.',
  'app.account.line.download': 'Download a copy',
  'app.account.line.deviceOnly.one': '<b>{count} record is only on this device.</b> Download a copy to keep it safe.',
  'app.account.line.deviceOnly.other':
    '<b>{count} records are only on this device.</b> Download a copy to keep them safe.',
  'app.account.line.stale': 'Your {device} hasn’t saved since {date}. If you still use it, open VeilCore on it.',
  'app.account.line.gone': 'Remove this device',
  'app.account.line.unknownSlot': '<b>Something you didn’t add can open your saved records.</b>',
  'app.account.line.seeSettings': 'See Settings',

  // Kinds of device, in "your iPhone".
  'app.account.device.iphone': 'iPhone',
  'app.account.device.ipad': 'iPad',
  'app.account.device.android': 'Android phone',
  'app.account.device.mac': 'Mac',
  'app.account.device.windows': 'Windows computer',
  'app.account.device.linux': 'computer',
  'app.account.device.other': 'other device',

  // Getting records back on another device.
  'app.account.restore.lead': 'Open your records on this device.',
  'app.account.restore.usePhone':
    'On a computer that can’t unlock a passkey by itself? Choose “Use a phone” in the window that opens, then scan the code with your phone.',
  'app.account.restore.oldName': 'Made your passkey on {host} before? Try it here',
  'app.account.restore.otherWays': 'Other ways',
  'app.account.restore.found': 'Found your records saved with VeilCore on {date}. Bring them to this device?',
  'app.account.restore.bring': 'Bring them here',
  'app.account.restore.notThis': 'Not this one',
  'app.account.restore.welcome.one': 'Welcome back. {count} record is here.',
  'app.account.restore.welcome.other': 'Welcome back. {count} records are here.',
  'app.account.restore.elsewhere.one':
    '{count} record is kept only on your {device}, so it isn’t shown here. Open it there.',
  'app.account.restore.elsewhere.other':
    '{count} records are kept only on your {device}, so they aren’t shown here. Open them there.',
  'app.account.restore.savedOn': 'From your records saved with VeilCore on {date}.',

  // Settings.
  'app.settings.title': 'Settings',
  'app.settings.link': 'Settings',
  'app.settings.account.title': 'Saved with VeilCore',
  'app.settings.account.on': 'Saved {date}. New records save by themselves.',
  'app.settings.account.bound': 'Saved {date}, but only this device can open it.',
  'app.settings.account.off': 'Not set up. Save your records with VeilCore so you can get them back on a new phone.',
  'app.settings.account.why':
    'Your records are kept locked on VeilCore’s server, and only you can open them. They come back from there, so this works while VeilCore is running. A copy you download works without VeilCore.',
  'app.settings.ways.title': 'Ways to open them',
  'app.settings.ways.synced': 'Passkey on your devices with the same Apple or Google account · added {date}',
  'app.settings.ways.bound': 'Passkey on one device only · added {date}',
  'app.settings.ways.unknown.one':
    '{count} way in that you didn’t add can open your saved records. If you didn’t add it, stop saving with VeilCore and set it up again.',
  'app.settings.ways.unknown.other':
    '{count} ways in that you didn’t add can open your saved records. If you didn’t add them, stop saving with VeilCore and set it up again.',
  'app.settings.devices.title': 'Your devices',
  'app.settings.devices.line': '{device} · last saved {date}',
  'app.settings.devices.here': '{device} (this one) · last saved {date}',
  'app.settings.stop': 'Stop saving with VeilCore',
  'app.settings.stopConfirm':
    'Delete your records saved with VeilCore? This device keeps them. Your other devices stop saving, and the first of them to save again sets up a new copy. Your recovery sheets stop working. The passkey stays in your phone’s settings.',
  'app.settings.stopped': 'Deleted. Your records stay on this device.',
  'app.settings.file.title': 'Download a copy',
  'app.settings.file.text':
    'A file you keep yourself. It works without VeilCore, and it is the only other place records you keep on this device only are saved.',
  'app.settings.file.button': 'Download a copy',
  'app.wipe.remove.title': 'Remove VeilCore from this device',
  'app.wipe.remove.text':
    'Deletes everything VeilCore keeps in this browser: the keys that open your records, your records and drafts, documents kept only here, changes not sent yet, and the offline copy of the site. Do this before you give this device to someone else.',
  'app.wipe.remove.stays':
    'Your locked records stay on VeilCore. You can get them back only with your backup file or your saved copy.',
  'app.wipe.remove.button': 'Remove from this device',
  'app.wipe.startOver.title': 'Start over with a new, empty set?',
  'app.wipe.startOver.text':
    'This browser forgets your current keys and everything kept with them. The new set gets new keys, so nothing links it to this one.',
  'app.wipe.startOver.stays':
    'Your current records stay on VeilCore, locked. You can get them back only with your backup file or your saved copy. To clear this device completely, use “Remove VeilCore from this device” in Settings.',
  'app.wipe.startOver.button': 'Start over',
  'app.wipe.startOver.partial':
    'Started over, but some of the old set couldn’t be deleted while VeilCore is open in another tab. Close every VeilCore tab and open it again.',
  'app.wipe.backedUp': 'A checked backup holds your keys and everything else a backup carries.',
  'app.wipe.notBackedUp': 'Not everything here is in a checked backup yet. What isn’t can’t be brought back.',
  'app.wipe.saveBackup': 'Save a backup first',
  'app.wipe.goOn': 'Go on without a backup. I understand these records can’t be opened again.',
  'app.wipe.unsent.one': '{count} change hasn’t been sent to VeilCore yet. It will be lost.',
  'app.wipe.unsent.other': '{count} changes haven’t been sent to VeilCore yet. They will be lost.',
  'app.wipe.deviceOnly.one':
    '{count} document is kept only on this device and isn’t in a checked backup. It will be lost.',
  'app.wipe.deviceOnly.other':
    '{count} documents are kept only on this device and aren’t in a checked backup. They will be lost.',
  'app.wipe.lost.recordKeys.one':
    'A record has keys no checked backup holds. They will be deleted, and that record can’t be opened again.',
  'app.wipe.lost.recordKeys.other':
    '{count} records have keys no checked backup holds. They will be deleted, and those records can’t be opened again.',
  'app.wipe.lost.labKey':
    'Your lab’s signing key isn’t in a checked backup. It will be deleted, and nobody can sign as your lab with it again.',
  'app.wipe.lost.deliveries.one':
    'A delivery you received as a lab isn’t in a checked backup. Without it you can’t send its lab report back.',
  'app.wipe.lost.deliveries.other':
    '{count} deliveries you received as a lab aren’t in a checked backup. Without them you can’t send their lab reports back.',
  'app.wipe.lost.heldLicenses.one':
    'A license you hold isn’t in a checked backup. Without it you can’t show or use that license again.',
  'app.wipe.lost.heldLicenses.other':
    '{count} licenses you hold aren’t in a checked backup. Without them you can’t show or use those licenses again.',
  'app.wipe.lost.issuerDeals.one':
    'The keys of a license you gave aren’t in a checked backup. Without them you can’t act on that agreement again.',
  'app.wipe.lost.issuerDeals.other':
    'The keys of {count} licenses you gave aren’t in a checked backup. Without them you can’t act on those agreements again.',
  'app.wipe.lost.lender':
    'Your lender key and claims aren’t in a checked backup. Without them nobody can release those claims.',
  'app.wipe.lost.receiving.one':
    'You’re still receiving a delivery, and no checked backup holds its code. The code will be deleted, and without it the delivery can’t be finished.',
  'app.wipe.lost.receiving.other':
    'You’re still receiving {count} deliveries, and no checked backup holds their codes. The codes will be deleted, and without them those deliveries can’t be finished.',
  'app.wipe.lost.unsure.one':
    'A change to a record isn’t saved yet: its correction got no clear answer. It will be deleted from this browser.',
  'app.wipe.lost.unsure.other':
    'Changes to {count} records aren’t saved yet: their corrections got no clear answer. They will be deleted from this browser.',
  'app.wipe.working': 'Deleting…',
  'app.wipe.done.title': 'VeilCore was removed from this device',
  'app.wipe.done.text': 'This browser no longer holds your keys, records, drafts or the offline copy of the site.',
  'app.wipe.done.stays':
    'Still kept elsewhere: your locked records on VeilCore, your saved copy if you set one up, and any backup file you saved. If a backup file is in this device’s Downloads, delete it too, or move it somewhere safe.',
  'app.wipe.done.browser':
    'Your browser may still keep copies of the site’s pages, your browsing history, and a passkey you saved for VeilCore. To remove those too, clear this site’s data and your browsing history in your browser’s settings, and delete the passkey in your device’s password settings.',
  'app.wipe.done.partial':
    'Some parts couldn’t be deleted while VeilCore is open in another tab. Close every VeilCore tab, then clear this site’s data in your browser’s settings.',
  'app.wipe.done.close': 'You can close this tab now.',
  'app.wipe.done.home': 'Go to the home page',
  'app.settings.devices.removeConfirm': 'Remove your {device} from this list? If it saves again, it comes back.',
  'app.account.line.healed':
    'Something looked wrong on VeilCore’s server. Your newest copy was saved again, and nothing was lost.',
  'app.account.line.ok': 'OK',
  'app.account.line.deletedHere.one': '<b>{count} record here was deleted on your other device.</b> Keep it here?',
  'app.account.line.deletedHere.other':
    '<b>{count} records here were deleted on your other device.</b> Keep them here?',
  'app.account.line.keepThem': 'Keep',
  'app.account.restore.deleted.one': '{count} record was deleted on your other devices and won’t be brought here.',
  'app.account.restore.deleted.other': '{count} records were deleted on your other devices and won’t be brought here.',
  'app.account.restore.bringAnyway': 'Bring them anyway',
  'app.account.restore.adoptFailed':
    'Your records are here, but this device couldn’t start saving with VeilCore: {why}',
  'app.account.restore.tryAgain': 'Try again',
  'app.account.restore.tryWww': 'First used www.veilcore.org? Open this page there.',
  'app.settings.ways.tag': 'Named “VeilCore: unlocks your records · {tag}” in your passwords',
  'app.settings.passkeyCheck': 'Passkey not working on a device? <link>Test this browser’s passkey support</link>.',
  'app.account.sheet.passkeyCheck':
    'If this keeps happening, <link>test this browser’s passkey support</link>. It shows what this browser and device can do, and sends nothing.',
  // The way in, as a fragment after “with” (Home's first card, the live test on Windows).
  'app.account.how.deviceLock': 'this device’s lock',
  'app.account.how.passkey': 'a passkey',
  'app.account.line.off':
    '<b>Saving with VeilCore is off.</b> Your saved copy was deleted, perhaps with “Stop saving with VeilCore” on another device.',
};
