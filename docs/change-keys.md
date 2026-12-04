# Change the locks (hand over to new keys)

> Plain help for holders, then how it works. Settings → **Change the locks**
> (`/settings/hand-over`). Built 3 December 2026 for finding B1 of the Argentina red team.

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

- **VeilCore refuses the old key everywhere.** Old backup files open nothing VeilCore keeps.
- **Your copy saved with VeilCore is deleted.** It held the old keys and opened with the old
  recovery sheet and passkeys, so those open nothing now either. Set it up again in Settings, and
  print a new recovery sheet.
- **Your other phones and computers stop working** until you open your records there with the new
  backup file.

If the page closes, the phone loses signal or the battery dies part way, nothing is lost. Open
the page again on the same device and choose **Carry on**. If everything was already sent, the
app finishes by itself the next time it opens.

## What it can't do

Say this plainly to anyone who asks.

- **It can't take back what was already copied.** Someone who had access could have downloaded
  the locked records and opened them with the old key, or kept the record keys from the backup.
  They keep what they took. From now on the old keys open nothing VeilCore holds.
- **Records already date stamped on Midnight keep their old on-chain secrets.** Those secrets are
  in the old backup file, so the person leaving could still answer a "prove it" request for those
  records on Midnight. The contract can move a record to a new secret (`recoverRecordSecret`,
  which also replaces the recovery secret, is the call that shuts out someone holding both), but
  the fee service doesn't pay for that call yet, so the site doesn't offer it. Until it does,
  tell whoever asks for proof that a live proof should come from the association's current
  device, and check it against the date the locks were changed.
- **VeilCore's own backups** keep older locked copies, sealed under the old vault key, until they
  expire.
- **Someone who still has the old key could get there first.** Whoever holds the key can change
  the locks. Do it as soon as someone leaves.
- **An older passkey copy** (from before November 2026) can only be deleted with that passkey. It
  holds only the old keys, which open nothing now.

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
