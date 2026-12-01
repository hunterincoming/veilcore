# Records saved with VeilCore (the account copy)

Status: **live on veilcore.org** (easy mode step 2, November 2026; the fixes from its live test there are
commit d9ed899, 19 November). `bboard-ui/src/config/copy.ts` turns it on with agreements (`AGREEMENTS_LIVE`, then
`PASSKEY_BACKUP`), and the mainnet registry's `/health` lists `account-copy-v1`,
`account-slot-check-v1` and `passkey-vault-v1`. It replaces the passkey copy built on 21 October
2026. Like a backup file, the copy holds each record's keys, its recovery secret included: whoever
opens it can act for those records on chain, so it is not a guard against someone who copies it.
Owner: hunter@veilcore.org.

Code: `bboard-ui/src/veilcore/account-copy.ts` (the copy, saving, the check), `account-key-store.ts`
(the keys kept between visits), `passkey-backup.ts` (passkeys, and reading the older copy),
`components/flow/KeepSafe.tsx`, `SettingsPage.tsx`, `RestorePage.tsx`; registry
`lineage/account-copy.mjs`.

## The problem

Everything a person holds in VeilCore (records, licenses, the keys to each deal's private
channel) lives in their browser. Before this, the only way to keep it safe was a backup file,
saved and opened again to check it. People lose files, and many never save one; growers lose
phones. The founder's word for it was "hassle".

## What a person sees

1. They save their first record. The flow's last step is then the one prompt: **This device's
   lock** (with one line under it: "The passcode, face or finger you unlock your phone with"; a computer's
   words on a computer) beside the backup file. Either one is enough to finish; with neither,
   Finish stays off. The button is a passkey. It never says "Face ID": every passkey prompt also
   takes the phone's passcode, and the button shouldn't push biometrics (the simplify-unlock
   plan, phase 1, 21 Nov 2026). Outside a flow (a person who left it early), **Keep your records
   safe** opens once by itself, with the same button and "Other ways" for a file. On a computer
   that can't unlock a passkey itself, the sheet doesn't open by itself, and says to choose
   "Use a phone" in the browser's window.
2. The device asks twice: once to make the passkey, once to check it opens the records (below,
   "When it counts"). Then **Saved with VeilCore.** New records save by themselves from then on,
   and a flow that seals records skips the file step once the copy counts and holds them
   (`components/flow/way-back.ts`: saved and read back first; if that fails, the file step comes
   back).
3. Home says nothing about backups while all is well. When something is wrong it says so in one
   line ("Not saved to your account yet. Fix it"), never on each record.
4. **Settings** shows where the records are saved, the ways in, the devices and when each last
   saved, "Stop saving with VeilCore", and **Download a copy**: the backup file, which works as
   before and without VeilCore.
5. On another device, **Get my records back** → this device's lock (or "Use a phone" on a computer) → the
   copy's date, then "Bring them here" → **Welcome back. N records are here.** Documents kept on
   the other device only are named there ("2 documents are kept only on your iPhone").

## How

- **One account key, several ways in** (the Bitwarden pattern). The browser makes an account key
  (AK, 32 random bytes) once. The copy (the backup file's keys, never `recordData`) is sealed with
  a key derived from AK: AES-256-GCM, the copy's id in the AAD, padded to the next power of two
  from 16 KiB. Each way in is a *slot* at the registry holding AK sealed for it; the AAD names
  the copy, the slot and its kind, so a sealed AK can't be moved between slots (review N4).
- **A passkey slot**: the passkey's PRF output (WebAuthn Level 3 `prf`, asked with the same input
  as the older copy, so the same passkey still works), HKDF-SHA256 with the slot's own label,
  gives the key that seals AK, the slot's id and its read token.
- **Two kinds of token** (S3). A slot's token reads that slot only. Saving, reading, checking or
  deleting the copy, and adding or removing a slot, need the copy's write token, made from AK.
  The registry stores SHA-256 of each token, never the token.
- **AK is never kept.** Between visits the browser keeps two keys derived from it, in IndexedDB,
  as WebCrypto keys the page can use and never read back (`extractable: false`; AES-GCM for
  encrypt/decrypt, HMAC for the write token and the key-check value) (S5). Adding a way in needs
  AK itself, so a fresh unlock through an existing way in. "Start over" on a device forgets them.
- **Sealed inside the copy** (S4): the list of slots (kind, when added, whether the passkey syncs,
  when it was last opened again through the registry), a key-check value, each device's last save
  (S17), and the records deleted on purpose (S13). The registry can't change any of it.
- **Saving by itself** (S9): 30 to 60 seconds after the last change (the random part, S10), at once
  when the page is hidden, a check for a newer copy when the app opens and every ten minutes, and
  a save at least every three days so the other devices don't think this one gone. The registry
  counts saves per copy (500 a day), not per address, once a copy exists.
- **Reused unchanged** from the passkey copy (attack pass 21 Oct and its re-check): each save names
  the copy it replaces and the registry refuses a save over a newer one; the newer one is merged
  in and saved again; a merge takes only a copy whose sealed counter is higher than any seen here,
  marks nothing, skips records removed on purpose and never swaps the vault key; four tries at
  most; the restore screen shows the copy's date and asks before anything changes.

## When it counts as backed up (the founder's decision, 19 Nov 2026)

The two reviews disagreed. Decided:

- A passkey that **syncs** (its authenticator data says BS=1: iCloud Keychain, Google Password
  Manager) and that was **opened again through the registry's own copy of its slot, with a fresh
  Face ID, giving the same AK** (the key-check value inside the sealed copy matches: review B2)
  counts as backed up at once. Both facts are read from the sealed list, never from the registry.
  Then the copy's check marks what it holds as backed up, with the copy as the source.
- Right after, a strong prompt for the **recovery sheet** on the "Saved." screen (step 3, below).
  B1's point stands: a synced passkey protects against losing the phone, not against deleting the
  passkey or losing the Apple or Google account. The recovery sheet is for that.
- A passkey that **stays on one device** (BS=0: Windows Hello, a security key) saves the copy but
  counts only once a **recovery sheet has been checked** too (step 3): its whole code typed back
  and opened through the registry's own copy of its slot, giving the same AK. Until then Home says
  "Only this device can open your saved records. Make a recovery sheet".
- **Documents kept on this device only** never sync: what they say is never in the copy. Their ID
  and keys are, locked, as before (the privacy page says so). The copy never marks them backed up,
  and the key date stamp of such a document waits for a checked file that holds it
  (`components/chain/stamp-gate.ts`; review B3).
- **Marks know where they came from** (S1). A mark from the copy goes when the copy is deleted,
  when the registry no longer has it (the check gets 404), or when a way in it counts on is gone
  (S4). A checked file's marks stay.

## What the registry can see, and can do

- Which slots open which copy; the copy's size bucket; when it is saved and checked. A save soon
  after a holder's record write, from the same address, lets it guess which holder a copy belongs
  to. The random wait makes that harder, not impossible. (Before this, the docs said the registry
  couldn't tie a copy to a holder. That was never quite true and isn't said any more.)
- It can't open the copy or a slot, and can't add a way in that works (that needs AK).
- It can withhold or delete the copy or a slot: the site says so and clears the copy's marks.
- It can serve an older copy it kept: the site refuses one older than any it has seen, and shows
  the date before a restore. A brand-new device can't tell, so the date stays on screen.
- **It can keep two devices on separate copies forever** (a fork, S17). Compare-and-swap stops
  accidents, not a dishonest registry: each device would see its own counter rise. The partial
  check: each device's last save is sealed inside the copy, and a device that sees another's entry
  stuck for two weeks says "Your iPhone hasn't saved since …". Records only on the other fork
  would be lost with that device. The downloaded copy is the answer to a registry you don't trust.
- "Saved with VeilCore" depends on VeilCore's server (S14): the copy holds keys, and the records
  come back from the registry's sealed rows. The downloaded copy holds the records themselves and
  works without VeilCore, so it stays, in Settings.

## Found in the attack pass on this step (19 Nov 2026), and what was done

- **The list of deleted records only grew** (high). A record restored from a file after being
  deleted is now listed as restored, with its date, and the later of the two wins; a record the
  copy lists as deleted is never counted as in the copy (its copy mark goes). Still open: a script
  running in the page (XSS) could, for that visit, save a copy listing every record as deleted. A
  new device would then leave them out (the records stay on every device that holds them). A cap
  on how many deletions one save may add, and asking before a restore skips more than a few, is
  the follow-up.
- **"Save again" deleted the copy when this passkey's slot was missing** (medium). It now
  deletes the old copy only when that passkey was its one way in.
- **Two tabs could lower the counter this browser remembers** (medium). Saves now take a browser
  lock (Web Locks) where there is one, and the remembered counter never goes down.
- **A copy shown back older than the one just saved** was reported as "damaged". It is now
  refused as older, and Home says so.
- **Two open devices re-saved each other's copy** (New-1), **a registry restore stranded every
  device** (New-2), **identical passkey names** (New-4), **a restore skipping deleted records
  silently** (New-5: it now says how many, with "Bring them anyway"), **a record deleted elsewhere
  stuck here** (New-6: "Keep it here?"), **delete, restore, delete again** (New-7: latest date
  wins), **"Save again" deciding from an old list** (New-8: it reads the registry's copy first),
  **a failed adoption swallowed** (New-9: said, with Try again), **www-only passkeys** (New-10: the
  apex restore page points to www after a not-found): all fixed in the second review round.
- **Re-verify (done with step 3).** Each way in's sealed AK is fingerprinted (SHA-256 of
  "iv.ct") inside the copy when it is opened; the registry lists each slot's fingerprint
  (`account-slot-check-v1`), and every check compares them. A slot the registry changed or
  damaged counts as gone at once (Home: "missing or changed"), not first at a restore. This
  device's passkey is asked again after 90 days without being opened ("It's been a while. Check
  that your passkey still opens your saved records."): one Face ID, which also reads its sync
  flag again, so a passkey whose sync was turned off stops counting then. It keeps counting until
  then; the reminder never blocks anything. Making a recovery sheet is also such a Face ID.
- **Still not done:** the save when the page is hidden goes at once, without the random wait.

## Restoring the registry from a backup (operators)

No action needed from anyone. After the registry's database is restored from a backup
(`backup.mjs`), the registry holds copies older than the ones people's devices have seen. The
next time a device saves, it merges the registry's older copy the add-only way (it can only bring
in what the device lacks) and saves its own newer copy over it with the next counter. Home then
says once: "Something looked wrong on VeilCore's server. Your newest copy was saved again, and
nothing was lost." A brand-new device restoring from the older copy can't tell, which is why the
restore screen shows the copy's date; a read-back right after a save that shows an older copy
is still refused. A registry that rolls back on purpose gains nothing it couldn't do before
(withhold or serve an old copy).

## Two open devices

A device merges another device's newer copy without saving one of its own unless it holds
something that copy lacks (the contents are compared in a fixed order), so two devices left open
don't keep re-saving each other's copy and use up the 500-a-day limit (review New-1).

## A script running in the page: what lasts, and re-keying (review New-3)

The account key is kept only as keys the page can use and not read (S5), and a way in can't be
added without a fresh unlock. But the copy's write token is an HMAC output: a script running in
the page for one visit (an XSS bug) can read it, and can seal copies with the seal key while it
runs. Later, with the bug fixed, it could upload one of those with the stolen token, and every
device would merge it if its counter is higher. Merges refuse a counter that jumps more than
10,000 past what the device has seen, and record versions that jump more than 10,000.

After any such bug is fixed, re-key everyone:
1. In `bboard-ui/src/veilcore/account-copy.ts`, change `LABEL.copyId` and `LABEL.writeToken` to
   `…/v2` (and `ACCOUNT_COPY_VERSION` if the sealed format changes).
2. Every device then derives a different copy id and token from the same account key, finds no
   copy there, and shows "Save again". Saving again uses the same passkey (no second passkey),
   makes a new account key and copy, and the old copy and its stolen token open nothing.
3. Delete the old copies at the registry once the new release has been live for a few weeks
   (operator job: rows in `account_copies` and `account_slots` not saved since the release).

## The passkey trust boundary (review New-11)

WebAuthn lets any page on a `*.veilcore.org` host ask for a passkey made for `veilcore.org`. That
includes `test.veilcore.org`, which serves builds of branches. A bad branch deploy, or a script bug
on the test site, could ask for a person's mainnet passkey; one Face ID (the prompt says
"veilcore.org") would then give the passkey's output, and so the account key. So:
- every veilcore.org subdomain is inside the passkey trust boundary;
- never put user-supplied or third-party content on a veilcore.org subdomain;
- plan to move the test site to a separate domain (not done in this change).

## Passkey names

Each new passkey is named "VeilCore: unlocks your records · 7F3K": the same short random tag is
shown in Settings under "Ways to open them", so a person tidying their passwords can tell which one
is in use (review New-4). Setting up again, after "Save again" or "Stop saving", asks for the passkey
this browser last used before it ever makes a new one.

## Moving the older passkey copy over

A browser that kept a passkey copy before this asks for that passkey once ("Your saved records
need one Face ID to keep saving"). The same PRF output opens the older copy and makes the new
slot. If another device already moved it, this one joins that account copy. Otherwise the older
copy is merged in when newer, an account copy is made with the same passkey as its first way in,
opened again through the registry (B2), and the older copy is deleted at the registry and
forgotten here (N3). On a new device, an older copy is found with the passkey, restored after its
date is shown, then moved over the same way.

**Which site a passkey is for** (N2). New passkeys are made for `veilcore.org` on veilcore.org and
its subdomains, `test.veilcore.org` on the test site, and the page's host elsewhere. Passkeys made
before on veilcore.org were made for the same name, so nothing is stranded. One made on
www.veilcore.org (www is its own alias of the site) was made for that host: the move-over asks for
it by the page's own host, and the restore screen on www also offers "Made your passkey on
www.veilcore.org before? Try it here".

That route only works while www.veilcore.org serves the site. Once it redirects to veilcore.org
([`ops/deploying.md`](ops/deploying.md)), a passkey made for www.veilcore.org can't be asked for
from anywhere (a page on veilcore.org can't ask for a www.veilcore.org passkey). The releases that
made passkeys without the pin and also served www were the ones from 24 October to 17 November
2026 (`releases/mainnet/`). Someone who made their passkey on www in that window can still open their
records with a recovery sheet or a backup file, if they made one.

## The recovery sheet (easy mode step 3)

A printed code that opens the same records on a new device, for when the person loses their Apple
or Google account, deletes the passkey, or loses the one device a passkey that doesn't sync is on.

- **The code** (`veilcore/recovery-code.ts`): made on the device. 27 random symbols of Crockford's
  base32 (135 bits) and one check symbol (Luhn mod 32, from the same 32 symbols: Crockford's own
  check needs `* ~ $ = U`, awkward to type on a phone), printed as seven groups of four. Read back
  forgiving lower case, spaces, missing dashes, O for 0 and I or L for 1. Every single wrong
  character is caught on the device before the registry is asked. At 135 bits no slow key
  derivation is needed: guessing is out of reach however fast each guess is.
- **Its slot**: one HKDF of the whole code under `veilcore/account-slot/recovery/v1` gives the
  slot id, its read token and the key that seals AK (AAD: copy id, slot id, kind `recovery`).
  The registry never sees the code. It is never kept on the device either: not in localStorage,
  IndexedDB, a URL or a file name; it lives in the dialog's memory until the dialog closes.
- **Making it** needs AK, so one Face ID through this device's passkey (which also counts as its
  re-verify). The slot is added at the registry and to the sealed list, not checked yet. Sheets
  made and never checked are dropped as a new one is made. An older checked sheet keeps working
  until the new one is checked.
- **Checking it** (the B2 rule, for the sheet): the person types the **whole** code back from the
  printed sheet. It is opened through the registry's own copy of its slot and must give the copy's
  key-check value. Then the sheet counts, every other sheet is removed at the registry and retired
  in the sealed list (a merge from another device never brings one back), and the passkey that
  stays on its device counts too. "Skip for now" only where a synced passkey already counts; where
  it doesn't, the dialog doesn't close by a stray tap before the code is checked.
- **The sheet** says, in the person's language: "VeilCore recovery sheet. Keep this with your herd
  book or other important papers. Don't photograph it or email it.", the code, the date, the tag of
  the passkey that opens the same records, how to get the records back ("go to veilcore.org, tap
  'Get my records back', then 'Other ways', choose 'Use my recovery sheet', type the code"), and one line against
  phishing: VeilCore asks for this code only when restoring on a new device at veilcore.org; never
  type it anywhere else or tell it to anyone, VeilCore included. Printing shows the sheet alone
  (a print-only copy, everything else hidden); "Save as PDF" is the browser's own.
- **Where it is offered**: right after setting up only where it is the way to count at all (a
  passkey that stays on its device); in Settings (make, make a new one, check mine); on Home, one
  quiet line once the person holds three records while no sheet is checked ("Later" dismisses it
  for good), never per record and never right after a seal; and Home's warning line for a passkey
  that stays on its device. Where the passkey syncs it is no longer pushed on the "Saved." screen:
  that stacked a third prompt on the first seal (reviews A and B, 21 Nov 2026).
- **A new device with the sheet**: "Use my recovery sheet" on the restore page, under "Other
  ways" with one line saying what a recovery sheet is (only people who made one can use it). The copy's date is
  shown before anything changes, as with Face ID. This device then saves with the keys the sheet
  opened, and is offered this device's lock at once: a passkey added to the **same** records as another
  way in (the AK the sheet opened is held in memory for ten minutes for this, then wiped; after
  that, the code is asked again). Never a second copy.
- **New-8, finished**: when this device's passkey way in is gone at the registry and the copy the
  registry returns now still lists a sheet, "Save again" doesn't delete it or start a new copy: it
  asks for the sheet's code, which adds the passkey back to the same records.
- **Stop saving** deletes every sheet's slot with the copy; the confirmation says so.

### Found in the passes on step 3 (19 Nov 2026), and what was done

Independent security pass (no blockers):
- **S-1** Making a sheet decided which sheets were "unchecked" from this device's possibly old
  list, so it could remove a sheet another device had checked since. It now decides from this list
  merged with the copy just read, and never removes a checked one that way.
- **S-2** "Check my recovery sheet" accepted a copy older than this device had seen and could
  retire the current sheet. It now refuses an older copy, merges the copy's list first, requires
  the sheet to be in it, and says "works" only once the saved copy lists it checked.
- **S-3** "Save again" treated a failure to read the copy as "gone" and could start a second copy
  beside the one a sheet opens. It now stops with the error. A person with no sheet after all has
  "I don't have my sheet: start again", which deletes the old copy first, on purpose.
- **S-4** The sheet's line against phishing said the code is asked only when restoring; it is also
  asked to check the sheet. It now says: only at the site, to check the sheet or get records back;
  never on a phone call, WhatsApp or email. "Save as PDF" now says where not to keep it.
- **S-5** The code could be pasted back from the screen. The check field refuses paste and drop,
  and the print copy is only in the page while the sheet is shown.
- Nits done: a registry that lists wraps but leaves one out counts that slot as changed (a lying
  registry can still echo a fingerprint: the restore is the final check); the account key a sheet
  opened is held two minutes, not ten, and wiped on leaving the page; a passkey that opens other
  records is forgotten so the next try makes a new one; a sheet whose save failed is taken away
  again rather than left as "something you didn't add".
- Not done: two tabs making a sheet at once can leave one tab showing a code the other replaced
  (it then says the code opens nothing; make it again). The 90-day re-verify is a reminder, not an
  expiry.

First-time-user pass: the Saved screen's close button says "I'll do it later" where the sheet is
required; "No printer? Write the code on paper by hand…"; a code that wraps only between groups; one
error line, not two ("That doesn't match your sheet"); wording that doesn't assume an Apple or
Google account where the passkey is on one Windows PC; "Lost this sheet, or someone saw it? Make a
new one in Settings now."; "There are no letters O, I or L in it". Not done: telling two passkeys
apart in Settings by device name (only their tags differ); who keeps an association's sheet when
its secretary changes (that belongs with shared spaces, step "member").

## Later ways in, without a migration

The slot is generic: `{ slotId, copyId, kind, sealed AK, read token hash }`, and the registry
already accepts the kinds below.

- **`recovery`** (step 3, above): built.
- **`password`** (step 6): needs B4, S2, S3, S7 and S8 first (a generated passphrase or a strength
  floor; client-side minimum Argon2 settings; a guess limit; the pepper's backup). The slot's
  token can't delete anything, by design.
- **`member`**, a second person of a shared space (an association's secretary and its growers, a
  lab's manager and technicians: UX review #9). A shared space gets its own key, and its own
  copy; each member's slot holds that space key sealed with a key derived from the member's own
  account key (`HKDF(AK, "member:" + spaceId)`), so the member's id and token there come from
  their own account, and the space's list of members is sealed inside the space's copy. Adding a
  member is adding a slot to the space's copy; removing one rotates the space key. None of it
  needs a change to the slot format or the registry's tables.

## Limits

- Needs a passkey provider that supports PRF: iCloud Keychain (iOS 18.4+, macOS Safari 18+),
  Google Password Manager (Android, Chrome), 1Password and several others. Windows Hello only on
  recent Windows 11 builds, and it stays on that PC. Others are told plainly and pointed to the file.
- Deleting a record on one device doesn't delete it on another that still holds it; the record
  stays deleted on any new device restored from the copy (S13).
- A passkey is tied to the website it was made on: a copy made on test.veilcore.org opens there,
  not on the mainnet site.
- Deploy order: the registry (`account-copy-v1` and, since step 3, `account-slot-check-v1` on
  /health) before the site. The site's deploy
  checks refuse without it (`scripts/registry-features.mjs`), and a site against an older registry
  says it can't reach the saved records instead of "no copy".
