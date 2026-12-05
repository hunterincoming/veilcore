# Change the locks (hand over to new keys)

> Plain help for holders, then how it works. Settings → **Change the locks**
> (`/settings/hand-over`). Built 3 December 2026 for finding B1 of a security review.

## When to use it

Someone leaves who had a way into your records: a coordinator who leaves an association, a staff
member, someone who kept a copy of the backup file, a printed recovery sheet, or a passkey on a
phone you no longer control. Until now there was no way to shut them out. Their copy opened
everything, for good.

## What it does

1. **Save the new backup file.** The page makes new locks (a new holder key and a new vault key)
   and puts them in a new backup file, always locked with a password. You open the saved file
   again so the page knows it works. Nothing has been sent yet: you can still stop.
2. **Change the locks.** Every record and agreement is opened with the old lock and locked again
   with the new one, on your device, and sent to VeilCore. Then everything moves to the new key in
   one step. Before that step everything is under the old key; after it, everything is under the
   new one. There is no moment in between.

After that:

- **VeilCore refuses the old key everywhere.** Old backup files no longer open your records or
  agreements. They still open a few things that aren't records; see below.
- **Your copy saved with VeilCore is deleted.** It held the old keys and opened with the old
  recovery sheet and passkeys, so those no longer open your records either. Set it up again in
  Settings, and print a new recovery sheet.
- **Your other phones and computers stop working** until you open your records there with the new
  backup file.

Documents kept on this device only, records waiting to be sent and corrections still being
checked are kept per holder key in this browser. They move to the new key with everything else.

Other devices still on the old key say that the locks were changed on another device, and offer
to open the new backup file. Opening it there takes the new keys. It moves that device's own
documents kept on this device only, unsent records and corrections being checked to the new key.
The switch happens only once the registry has said the old key was handed over **to that file's
key**: the device first reads once under the old key (it must answer `410 key-changed`), then asks
the move again for the file's key, which for a handed-over key only says whether it went there
(`{ moved: true, already: true }`) and never moves anything. If the old key went to a different
key (someone else holding the old backup changed the locks first), the device keeps its old key
and says so plainly. Switching would put it on a key that holds nothing, send its unsent records
there, and leave VeilCore unable to finish reversing the other person's change.

If the page closes, the phone loses signal or the battery dies part way, nothing is lost. Open
the page again on the same device and choose **Carry on**. If everything was already sent, the
app finishes by itself the next time it opens (only once you have confirmed step 2).

Before step 1 saves anything, the page checks that VeilCore's server can change locks (an older
one can't). If it can't, the page says so and nothing is made, saved or sent.

If that check finds the locks were already changed by someone else, or that VeilCore holds them
after a reversal, step 1 still makes the new locks and saves their backup file, and the page
shows the two codes for VeilCore. That is the only way VeilCore gets your new key's code to name in
the reversal, and the change you finish after it. The page shows the codes again whenever you
open it, until the change is done. Records waiting to be sent here can't go under the old key
then; they move to the new key at the end and are sent from there.

The same happens if the other person changes the locks after you started: the first time Carry on
is refused (changed elsewhere, or held by VeilCore), the change remembers it. From then on the
page shows both codes on every visit, and records waiting here no longer stop it.

While VeilCore holds the records after a reversal, Home says so, with a button to Change the
locks. Nothing new can be saved under the old key until the change finishes.

Before step 2 is confirmed, and while VeilCore hasn't refused the old key, **Stop** gives up the
change: one plain question first, then the change and its new keys are removed from this browser.
Nothing was sent to VeilCore then. Once step 2 is confirmed, or once the page has shown the codes,
there is no Stop: VeilCore may name the new key in a reversal, and dropping it would strand that.
Stop and Carry on act only on the change the page shows. If another tab has stopped it and started
a different one since, they do nothing and the page reloads to show that one.

When this device opens the newest backup file instead (the change finished on another device),
any change it had under way from the old key is dropped, so no stale keys or codes are left.

## What it can't do

Say this plainly to anyone who asks.

- **It can't take back what was already copied.** Someone who had access could have downloaded
  the locked records and opened them with the old key, or kept the record keys from the backup.
  They keep what they took. From now on the old keys open none of your records at VeilCore.
- **Records already date stamped on Midnight keep their old on-chain secrets.** Those secrets are
  in the old backup file, so the person leaving could still answer a "prove it" request for those
  records on Midnight. The contract can move a record to a new secret (`recoverRecordSecret`,
  which also replaces the recovery secret, is the call that shuts out someone holding both), but
  the fee service doesn't pay for that call yet, so the site doesn't offer it. Until it does,
  tell whoever asks for proof that a live proof should come from the association's current
  device, and check it against the date the locks were changed.
- **VeilCore's own backups** keep older locked copies, sealed under the old vault key, until they
  expire.
- **An old backup file still opens a few things that aren't records.** The change moves records
  and agreements and retires the old holder key; these live elsewhere and are not changed:
  - **licence deal channels**: each deal's token is in the backup file, and with it someone can
    still read and send messages on that deal, royalty statements included;
  - **a lab's signing key**: whoever has it can still sign results as that lab
    (`POST /attestations`). A lab that changes the locks should also register a new signing key
    and retract the old one;
  - **a lender's claim keys**: claims made from them can still be released.
  An old copy saved with VeilCore that couldn't be deleted, and an older passkey copy, hold the
  same as the old file: the deal tokens, the lab key, the lender keys and the record keys. If the
  page says the old copy couldn't be deleted, delete it from Settings on a device that still has
  it, or ask VeilCore.
  Changing these too was considered and left out for now. A new lab key is a new identity that
  checkers have to learn, and a deal token is shared with the other side of the deal, so changing
  one needs that party. Both are worth doing as separate steps.
- **Someone who still has the old key could get there first.** Whoever holds the key can change
  the locks. Do it as soon as someone leaves. If they get there first, the page says so and shows
  two codes (the stored forms of the old key and of your new key; neither is a key). Contact
  VeilCore with them. This works even if you had never opened Change the locks: open it then (Home
  has a button for it once VeilCore refuses your old key), save the new backup file, and it shows
  both codes. The operator can reverse the change and hold the old key for your new key
  while you finish (registry `docs/reverse-a-key-change.md`). The hold has no end time: it lasts
  until your change goes through, or VeilCore releases it. Then choose **Carry on** on the
  device that started the change: it reads your records again, locks them with the new key, sends
  them and moves them. Anything you had already sent before the other person's change is kept for
  7 days (staging for one new key never touches another's), but you don't need it: often nothing
  was sent yet, and Carry on sends it all.
  If VeilCore couldn't put some records back at once (something else had taken their place),
  your change waits until the operator has put them back or closed them (registry `423
  kept-copies`). The page says so in plain words, on every visit, next to the two codes if they
  show, and Carry on tries again. If you think someone else has your key, contact VeilCore at once:
  the operator can then close what it can't put back, so your change can go ahead. A record it
  closes is made again as a new record with a new ID.
- **Records still waiting to be sent** (made or changed here before VeilCore had them) stop the
  change until they have gone. Otherwise they'd be left behind under the old key.
- **An older passkey copy** (from before November 2026) can only be deleted with that passkey. It
  holds what the old backup file holds: no longer your records, but still the deal tokens, the lab
  key, the lender keys and the record keys.

## How it works

- `bboard-ui/src/veilcore/hand-over.ts`: the steps. The new keys are kept in this browser
  (`veilcore.handover.v1`) before anything is sent, so a second try uses the same ones.
- `bboard-ui/src/veilcore/vault.ts` `resealWith`: the same padded bytes, sealed again under the
  new key and its own row binding.
- Registry `holder-move.js`: `PUT /api/holder/move` stages each row's new box under the old key
  (nothing held changes), `POST /api/holder/move` swaps them in and moves every table's rows to
  the new key in one transaction, then answers `410 key-changed` to the old key everywhere. A row
  changed after it was staged is staged again first. Asking again after it went through only
  confirms it.
