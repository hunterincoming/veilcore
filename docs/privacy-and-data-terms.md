# VeilCore privacy and data terms (lawyer-review copy)

> **For the founders and a lawyer to review. Not legal advice.** This is the source of the
> privacy policy veilcore.org publishes at `/privacy` (`bboard-ui/src/i18n/privacy-policy/en.ts`,
> shown by `components/site/PrivacyPolicy.tsx` in a mainnet build; German, Spanish, French and
> Japanese beside it). The published text is below, section by section, with where each claim
> comes from in the code. Change the two together. Where the code and this text disagree, the
> code is right and both texts change. Nothing here has been checked against the law of any
> country: the questions for the lawyer are at the end.
>
> Last updated on the day `POLICY_UPDATED` in `PrivacyPolicy.tsx` says (Blockfrost or Demeter, while we
> move). Before that, 26 December 2026 (sample numbers: where one waits for its record,
> `veilcore.outbox-sample-numbers.v1`, and that it goes inside the record's locked copy; the storage table
> lists `veilcore.link-not-made.v1` and ten names the page already had and the table didn't). Before that, 18 December 2026 (a line on what a restore of our backups does again: what you deleted
> or stopped sharing after the backup was made; the IDs of deleted things are kept 30 days). Before that, 11 December 2026 (deleting: a document's page now has "Delete this record" too; a
> document's check link carries the record's fields itself, so one already sent goes on showing
> them after the record is deleted; a record kept on the device only has "Delete from this
> device", and the registry keeps the ID, proof code and key binding it sent. Also, in the app
> and not on the page: what a firma digital says about its signer goes into a record's notes only
> if the holder ticks it). Before that, 10 December 2026 (Start over and Remove: another open VeilCore tab, which stops and
> reloads, first removes its own session storage entries). Before that, 9 December 2026 (backups: each copy is removed 181 days after it is made, so a
> deleted record leaves the backups within 181 days; the region, Object Lock and lifecycle rule
> were read off the Railway and Backblaze dashboards that day). Before that, 4 December 2026 (changing the locks: which tables a change copies and which only
> move with the key, deleted agreements kept like deleted records, and the ids a reversal sets
> aside). Before that, 26 November 2026 (site #233: `veilcore.stamps.v1`, the proofs and the Bitcoin and
> timestamp-authority files kept for the holder's backups; 27 November, the same change: only what
> the registry gave is kept, and a bundle can be made from a backup file without storing it; and,
> separately, the short version says the locking promise holds for the published website code,
> with a link to the check page). Before that, 25 November 2026, to
> describe veilcore.org once the open pull requests are deployed: site #142, #143, #145, #146,
> #147, #148, #149, #208, #211, #215 and registry #10, #11, #12
> (live sync and the recovery sheet; offline sealing and a timestamp per record; two Bitcoin
> explorers and alerts; scanning and QR labels; parentage results; the Bitcoin header check and
> the passkey check page; what a spreadsheet import keeps in the browser; every key
> the browser keeps, in five groups). Before that, 15 October to 8 November 2026 (sealed records, locked
> names, private lab signatures). The test site keeps its own short note (`m.privacy.*`).

## What the page leaves out, and why

- **Paid plans** (Paddle; `VITE_PAID_PLANS`, the registry's `BILLING`), **royalties paid in
  NIGHT on Midnight** (`ONCHAIN_PAYMENTS = !IS_MAINNET`) and **stablecoin payments on Cardano**
  (`STABLECOIN_PAY_ON_MAINNET = false`, with its sanctions-list check and Cardano relay) are
  built and switched off on veilcore.org. The page says the site takes no payments and that it
  will be updated before any payment feature is turned on. A payment partner's receipt (a
  company the two parties choose) is not a VeilCore payment feature and is listed.
- **Ask's optional on-device model** (downloaded from Hugging Face) is only in a build with
  `VITE_ASK_MODEL`, which the mainnet deploy doesn't set, and the model isn't pinned
  (`model-manifest.json` `"pinned": false`). The page says Ask works on the device.
- **Viability results** are off on mainnet (`VIABILITY_RESULTS_OFF`).
- **Incorporation.** The page says VeilCore's founders run the site, the registry and the fee
  sponsor, and gives hunter@veilcore.org. It says nothing about incorporation (question 1).
- **"We don't use your records to breed, test or train anything."** True of the code today,
  but not yet a founders' commitment, so it is not on the page (question 15).

## The published text, with its sources

### The short version

- Your DNA files, lab report files and photos never leave your device; the browser makes a
  SHA-256 of each. (`veilcore/` file pickers hash locally; the CSP's `connect-src` allows no
  upload host.)
- What you type is locked in the browser before it is sent; the server stores it locked and we
  don't have the key. (Sealed records, registry README "Sealed records".) That holds for the
  website code we publish: every release is public, so a holder can check that their browser got
  that code (link to `/check-this-site`). (The locking runs in the code veilcore.org serves, so
  the promise is only as good as that code: `docs/SECURITY-REVIEW.md`, "The website build is
  trusted". The check page compares the files a browser received with the release list; it can't
  prove every visitor got the same files, and the page says so.)
- The server can read what it needs: a record's ID, proof code, dates and what you choose to
  show.
- Only codes, and what the holder chooses to prove, go on public networks (Midnight; Bitcoin
  through OpenTimestamps). Typed content goes there only as a number proved exactly. Nobody can
  delete it.
- No sale of data, no ads, no analytics or tracking, no cookies. (Checked: no `document.cookie`,
  no analytics or error-reporting library in the site, sponsor or registry; the CSP allows no
  third-party script; `privacy-policy.test.ts` keeps it so for the site.)
- You can download and delete; for anything else, hunter@veilcore.org.

### Who we are

VeilCore's founders run the website, the registry and the fee sponsor. Contact:
hunter@veilcore.org.

### What stays on your device

| What | What happens to it | Source |
|---|---|---|
| DNA reports, lab report files, photos | Hashed in the browser, never uploaded | CSP `connect-src` |
| The vault key | Browser and backup file; never sent unlocked. With "Saved with VeilCore" on, inside the locked account copy (the backup file's keys, `backup.ts accountContents`) | `veilcore/account-copy.ts` |
| Each record's secret keys | Browser and backup file; a locked copy goes with the record | `record-keys.ts` |
| A lab's private signing key | The lab's browser and backup; only the public key is sent unlocked; with "Saved with VeilCore" on, the private key is inside the locked copy (`backup.ts`) | `attester-keys.ts` |
| A document kept on this device only | Nothing typed is sent, locked or not; the registry gets its ID, proof code and key binding; with "Saved with VeilCore" on, its ID and keys go inside the locked copy | `docs/device-only-records.md` |
| The camera, when scanning | Frames read in the tab and dropped; only the decoded text goes into the box | `docs/scan-and-labels.md`, PR #147 |
| QR labels | Drawn on the device and printed by the browser; ID and proof code, the name only if ticked | `docs/scan-and-labels.md` |
| Proof code QR (record page) | Drawn on the device; the proof code and a check, nothing else; a lab's scan is read on its device and goes only into its form | `docs/scan-and-labels.md` |
| The recovery sheet's code | Made on the device; never sent (slot id, token and key come from it by HKDF) and never stored | `docs/passkey-backup.md`, PR #143 |
| The passkey check page | Tests in the browser; nothing sent | `docs/passkey-support.md`, PR #148 |
| Ask | Shortcuts only, on the device; typing sends nothing; an approved "Do it for me" job saves, sends reports or dates what was approved; jobs are local, deleted 7 days after they end | `docs/ask-veilcore.md`, `ask-job/store.ts` |
| A spreadsheet you import | Read in the browser, never uploaded; only the picked details of each row are saved, locked, as records. The last import's rows (every column, the file name, each row's outcome) stay in local storage `veilcore.bulk-import.job.v1` until the next file is chosen, "Import another file" or "Remove it" is pressed. Remembered columns (`veilcore.import-layouts.v1`: column names, which is which, the header row, the defaults set there: breeder, species, ID system and date order), for up to 20 sheets (`MAX_LAYOUTS`; the one used longest ago is dropped), stay until "Forget". Neither is sent | `veilcore/bulk-import.ts`, `veilcore/import-layouts.ts` |

### What your browser keeps

Local storage, session storage, IndexedDB and Cache Storage on this device, no cookies. The page
opens by saying some of these are secrets and some are what the person typed, kept unlocked;
anyone who can read the browser's storage could read or use them, and clearing it loses them
unless they are in the backup file. Then five plain groups, and the full key names under
"Technical details", by the same groups. Local storage unless the table says otherwise.

**Unlocked at rest.** Unfinished records (`veilcore.log-draft.v1` and its `.next.<record>` keys),
records waiting to be saved (`veilcore.outbox.v1`), records whose correction got no clear answer
(`veilcore.unsure.v1`: the whole record before and after), device-only documents
(`veilcore.device-only.v1`), the last import's rows (`veilcore.bulk-import.job.v1`), recipient
names (`veilcore.outbox-names.v1`), sample numbers (`veilcore.outbox-sample-numbers.v1`), the sender's note and quantity kept with a code being received
(`veilcore.receiving-claims.v1`) and a lender's claim words (`veilcore.lender.v1`) are plain JSON in
local storage. Only the deal outbox is stored encrypted. The page says so in the groups, and the
technical locking line reads "locked by your browser … before they are sent; the ones it keeps
here … are stored unlocked". Encrypting them with the vault key, which sits in the same storage,
would add nothing against someone who can read it.

**Not browser storage.** `veilcore.records.v1` and `veilcore.licenses.v1` are the registry's
collection names (`api-store.ts kindFor`); `store.ts` uses `apiStore`, and `localStore` is unused.
The records live in page memory and come from the registry. The page says only that an older
version may have left those two keys, that nothing reads them, and that clearing site data
removes them.

**Kept complete by a test.** `privacy-policy.test.ts` scans the site's code (and `offline/sw.js`)
and fails on any storage name that is neither listed in every language nor in its `NOT_STORAGE`
exemptions (Web Lock names, message types, file and format names, hashing labels, storage
probes, the two collection names above, and the two payment keys that are off on veilcore.org).
It finds `veilcore.` strings anywhere, `veilcore:`/`veilcore-` strings in files that touch
storage, names built on a storage name (`${KEY}.next.${id}`, KEY + '.x'), and the first argument
of every Web Storage, IndexedDB and Cache Storage call when it is a string or a constant, whatever
it starts with.

| Group (page words) | Keys | Secret? | How long, what clears it | Sent anywhere? | Source |
|---|---|---|---|---|---|
| **Your records and their secrets**: unfinished records, records waiting to be saved or checked, device-only documents, Ask's jobs, the last import and remembered columns; the holder key, the vault key, record keys and a lab's signing key | `veilcore.holder.v1`, `veilcore.vault.v1`, `veilcore.vault.made.v1`, `veilcore.handover.v1`, `veilcore.record-keys.v1`, `veilcore.attester.v1`, `veilcore.log-draft.v1`, `veilcore.log-draft.v1.next.<record>`, `veilcore.device-only.v1`, `veilcore.outbox.v1`, `veilcore.proof-underway.v1.<claim>`, `veilcore.outbox-unconfirmed.v1`, `veilcore.stamps.v1`, `veilcore.unsure.v1`, `veilcore.link-not-made.v1`, `veilcore.bulk-import.job.v1`, `veilcore.import-layouts.v1`, `veilcore.fill-layouts.v1`, `veilcore.bulk-import.v1`; IndexedDB `veilcore-offline`, `veilcore.account.v1`, `veilcore.ask.job.v1` | Yes: holder key, vault key, record keys, lab private key; `veilcore.handover.v1` holds the old and new holder keys and the new vault key while a change of locks is under way; `veilcore-offline` holds a second copy of the holder key; `veilcore.account.v1` holds two non-extractable WebCrypto keys. Not secret but unlocked: drafts, outbox, unsure, device-only and import rows; the claims being proved and calls not confirmed (the transaction, its lifetime, which records, and what to keep if it arrives); `veilcore.link-not-made.v1` (record IDs only); `veilcore.fill-layouts.v1` (column names and choices, nothing from the rows). `veilcore.stamps.v1` is public data, unlocked and compressed: each record's inclusion proof, the Bitcoin stamp file (OpenTimestamps) and RFC 3161 tokens of each batch the records sit in, and each record's own RFC 3161 tokens, as the registry serves them to anyone with the proof code; only what the registry gave this browser, never anything from a backup file | Until clearing site data; the backup file holds the keys and the records (`backup.ts BackupContents`), not the draft; Start over deletes all of it, every key here, every IndexedDB database and session storage (each other open VeilCore tab stops, removes its own session storage entries, every name starting `veilcore`, and reloads: `device-wipe.ts clearOwnSession`), keeping only `veilcore.lang` and the offline copy of the site, and "Remove VeilCore from this device" (Settings) deletes that too, with the offline worker (`device-wipe.ts`; both say first what no checked backup holds, from `backup.ts backupParts`); `veilcore-offline` also empties when nothing waits. `veilcore.stamps.v1` holds only what the registry answered (refreshed at each backup; the first root it gave a sealed batch is kept, with any later one beside it, and the first main-network transaction it gave for that root, with any other one beside it; at most 4 later answers per record are kept), and it goes into the backup file (`stamps`, with `proofs`); restoring a backup file adds nothing to it, and an evidence bundle made from a backup file reads the file in memory and stores nothing (`stamps.ts evidenceFromFile`); a record's entries go at the next backup after the record is deleted on this browser (`stamps.ts pruneDeleted`), never because a record is missing from one backup. A `veilcore.unsure.v1` entry goes at the first read of the registry for its holder key (`records.ts settleUnsure`, on start and every sync); Start over now deletes them with the rest, and its question says so first; one left by an older Start over (a key no longer in use here) is kept 30 days from when this browser first finds the key gone, then dropped the next time the app is opened (`records.ts UNSURE_KEEP_MS`, `sweepUnsure`, run when the app first reads its records). The key in use is never dropped by age: its records show as not saved yet. `veilcore.handover.v1` goes when the change of locks is done (`hand-over.ts`). A `veilcore.proof-underway.v1` entry goes when the claim ends, or, if the page closed while it was proving, when the notice is closed; a day at most (`proof-underway.ts KEEP_MS`). `veilcore.outbox-unconfirmed.v1` entries go once Midnight shows the call arrived or can’t, or when the note saying so is closed; a week at most. An ID goes from `veilcore.link-not-made.v1` when a link for that record is saved (here, or in another browser: seen when the app next reads the list of shared records), or when the record is deleted here or a full read of the registry no longer lists it (`records.ts dropLinkNotes`); it isn’t in the backup file | Outbox and `unsure` records go to the registry locked, with the holder key, as any save; record keys go locked with the record; the vault key never unlocked; device-only records never (`outbox.ts neverSend`); `veilcore-offline` rows (id, proof code, key binding) and the holder key go to `PUT /api/records/dating` from the service worker; `veilcore.link-not-made.v1` and `veilcore.fill-layouts.v1` never leave the browser; `veilcore.stamps.v1` never leaves the browser except inside the backup file (to fill it, the backup asks the registry for `/proof/<code>/instant` and `/batches/<id>/root.bin.ots`, with the same proof codes it already asks `/proof/<code>` for) | `holder.ts`, `vault.ts`, `records.ts`, `record-keys.ts`, `attester-keys.ts`, `outbox.ts`, `log-flow-state.ts`, `bulk-import*.ts`, `import-layouts.ts`, `offline/dating-mirror.ts`, `account-key-store.ts`, `ask-job/store.ts`, `stamps.ts`, `hand-over.ts`, `chain/proof-underway.ts`, `disclosure.ts`, `fill-from-file.ts` |
| **Licenses and deals**: licenses held (with their secrets), the keys of deals given, deal messages not yet delivered, a lender's claims, payment partner keys named | `veilcore.held-licenses.v1`, `veilcore.issuer-deals.v1`, `veilcore.issuer-revoked.v1`, `veilcore.deal-outbox.v1.<deal>`, `veilcore.lender.v1`, `veilcore.partnerKeys.v1` | Yes: each held license's secret and party secret, the issuer's deal keys, a lender's secrets; a lender's claim words are unlocked | Deal messages until delivered (then 10 minutes) or 30 days (`deal-outbox-store.ts KEEP_MS`); expired ones are removed from storage the next time any page of the site is opened (`sweepDealOutboxes`, `main.tsx`), not only when that deal is next opened; the rest until clearing; the backup file holds held licenses, deal keys, the commitments of licenses this issuer revoked and the lender's secrets | Held license secrets never, except inside the locked saved copy; deal messages go encrypted with the deal's channel key; partner keys never (`payment-partners.ts`) | `licenses.ts`, `held-licenses.ts`, `deal-client.ts`, `lender.ts`, `payment-partners.ts` |
| **Things you're receiving or sending**: lab codes, a code being received (with what the sender sent with it), recipient names, delivery keys and sample numbers waiting for their record, opened reports, prove requests, a partner site's request, key stamps and lab report dating still to finish; recipient names and the sender's words are kept unlocked | `veilcore.lab-deliveries.v1`, `veilcore.sent-codes.v1`, `veilcore.opened-results.v1`, `veilcore.receiving.v1`, `veilcore.receiving-claims.v1`, `veilcore.receiving-refused.v1`, `veilcore.outbox-names.v1`, `veilcore.outbox-offer-keys.v1`, `veilcore.outbox-sample-numbers.v1`, `veilcore.prove-asks.v1`, `veilcore.verifier-challenges.lasting.v1`, `veilcore.key-stamp-retry.v1`, `veilcore.lab-report-dating.v1`; session storage `veilcore.verifier-challenges.v1`, `veilcore:intake`, `veilcore:link-fragment:<page>`, `veilcore.stamp-reload` | Yes: lab codes and codes being received (claim code and offer key), the breeder's lock on a lab's delivery, delivery (offer) keys waiting, a prove request's answer token; the part after the # of a license invite or prove request link (`link-token.ts`) | A code being received until its record is sealed and accepted, or the registry refuses it (`transfers.ts forgetReceivingCode`), or Start over or "Remove VeilCore from this device", which ask first when no checked backup holds it (`forgetAllReceiving`, `receivingOnlyHere`). The backup file holds it (`backup.ts receiving`, an optional version 3 field; older files restore as before); the account copy does not. Prove requests 7 days; session challenges 24 hours; a link's part after the #, this tab only; `veilcore.stamp-reload` read once, counted for 2 minutes; an intake request 1 hour, this tab only (gone sooner if the set changes in any tab, as for the session entries below); lab codes made and a lab's deliveries are in the backup file | Names, offer keys and sample numbers go inside the record's locked copy; prove requests post the challenge and identity, and only the token's SHA-256 (`prove-relay.ts`); an intake answer (record ID, proof code, check link) goes to the partner's address only when the breeder sends it | `transfers.ts`, `lab-results.ts`, `outbox.ts`, `prove-relay.ts`, `chain/challenge-book.ts`, `chain/key-stamp.ts`, `stage/lab-report-date.ts`, `intake.ts`, `link-token.ts` |
| **Settings and "already seen" markers** | `veilcore.lang`, `veilcore.role.v1`, `veilcore.units.v1`, `veilcore.bulk-import.stamps-on.v1`, `veilcore.bulk-import.stamps.v1`, `veilcore.sponsor-ticket.v1`, `veilcore.midnight-reach.v1`, `veilcore.account-copy.v1`, `veilcore.account.device.v1`, `veilcore.account.last-passkey.v1`, `veilcore:passkey-copy`, `veilcore.rev.v1`, `veilcore.records.arrived.v1`, `veilcore.record-keys.forgotten.v1`, `veilcore.record-keys.forgotten-at.v1`, `veilcore.record-keys.restored.v1`, `veilcore.attester.backed-up.v1`, `veilcore.attester.backed-up.copy.v1`, `veilcore.issuer-deals-backed-up.v1`, `veilcore.issuer-deals-backed-up.copy.v1`, `veilcore.lab-deliveries-backed-up.v1`, `veilcore.lab-deliveries-backed-up.copy.v1`, `veilcore.device-only-backup.v1`, `veilcore.receiving-backed-up.v1`, `veilcore.invite-unsure.v1.<license>`, `veilcore.record-watch.seen.v1`, `veilcore.ask.seen.v1`, `veilcore.draft-notice-closed.v1`, `veilcore.install-card.v1`, `veilcore.lab-visibility-seen.v2`, `veilcore.log-kind.v1`, `veilcore.note.old-links.v1`, `veilcore.stamp-pressed.v1`, `veilcore.pack.made.v1`, `veilcore.account.keep-safe-shown.v1`, `veilcore.account.sheet-reminder.v1`, `veilcore.lock.<task>`; session storage `veilcore.record-watch.v1`, `veilcore.homescreen.fresh`, `veilcore.in-app-notice.closed`, `veilcore:backup-return`, `veilcore:wipe`, `veilcore:wipe-done` | No key and nothing typed. IDs (record IDs, a passkey's credential ID, the copy's ID and device list, a public key), times, a random ticket, a SHA-256 of the backup contents (`account-copy.ts sameAsOf`) | Until clearing; leases 30 seconds (`tab-lock.ts`); session ones with the tab, or until Start over or Remove in any tab, or another tab restoring a backup or changing the locks (a tab whose holder key went or changed removes its own before it reloads, `device-wipe.ts clearOwnSession`) | The sponsor ticket to the fee sponsor; the copy's ID to the registry when the copy is saved or checked; this device's ID only inside the sealed copy | `home-screen.ts PREFERENCE_KEYS`, `account-copy.ts`, `api-store.ts`, `record-keys.ts`, `record-watch.ts`, `tab-lock.ts` |
| **Caches of public files** | Cache Storage `veilcore-shell-<release>`, `veilcore-offline-meta`, `veilcore-zk-<contract>`, `veilcore-zk-claims-<contract>` | No: this site's code, and proving keys, circuits and parameters fetched from this site | The service worker replaces the shell per release; the kill switch, or a build with offline off, clears every `veilcore-` cache (`offline/register.ts`, `offline/sw-kill.js`); "Remove VeilCore from this device" deletes every cache and unregisters the worker (`device-wipe.ts`); Start over keeps them (public code) | No | `offline/sw.js`, `chain/zk-material.ts` |

Ask's on-device model would add WebLLM's caches (`webllm/config`, `webllm/model`, `webllm/wasm`);
it is not on veilcore.org (above), and the test fails if the model is pinned and the page does
not name them. The two NIGHT-payment keys (`veilcore:onchain-sent`, `veilcore:onchain-counted`)
hold a payment's transaction ID per statement. They are written only by the NIGHT payment (`ONCHAIN_PAYMENTS = !IS_MAINNET`)
and the Cardano stablecoin payment (`STABLECOIN_PAY_ON_MAINNET = false`), both off on veilcore.org.

### What our server keeps

The registry (`veilcore-api`), hosted on Railway.

| What | Can we read it? | How long | Source |
|---|---|---|---|
| Records and agreements (name, breeder, species, dates, notes, reference numbers, parents, file codes and names, agreement terms and the other party, recipient names, record secret keys) | No: locked | Until deleted | `sealed.js` |
| In a document record's notes, only if the holder ticked it when sealing a signed PDF (default off since 11 December 2026; written with no choice from 4 December until then): what the PDF's firma digital or firma electrónica says, the signer's name, CUIL or CUIT and organisation, the certifier and the certificate's SHA-256 | No: locked with the notes; not held at all for a record kept on the device only. The record's check link carries the notes to whoever the holder gives it to | Until deleted | `firma-notes.ts`, `docs/firma-digital.md` |
| Each record's ID, proof code, key binding, kind, name code, correction links, first seen, save count and last save, size bucket, parent links, batch and timestamps | Yes; `/verify/:id` shows anyone with the ID the proof code, first seen, correction links, anchor and whether signatures exist | As long as the record | `server.js`, `sealed.js` |
| What the holder chooses to show on the check page | Yes (public by ID) | Until turned off or deleted | `disclosure_grants` |
| The holder key | Only `h1:` + SHA-256 | As long as the records; afterwards in each tombstone and in `fingerprint_holders` | `holder-key.js` |
| Every proof code a holder key has held, with that key's digest and when first held | Yes | Never deleted (stops another key taking over an old proof code) | `fingerprint-holders.js` |
| A deleted agreement's tombstone: its ID, the holder key's digest and when it was deleted (since 4 Dec 2026) | Yes (the operator) | Never deleted (stops anyone saving the same ID again, a second key of a leaver included) | `tombstones.js` (`license_tombstones`) |
| Changing the locks: rows sealed again under the new vault key, staged until the move (`holder_move_rows`); a snapshot of every row each move moved, in every table that names a holder (`holder_move_snapshot`): records (sealed body, with ID, proof code, first seen, kind) and licences (sealed), sharing choices (`disclosure_grants`), licence lines (`license_notices`), deliveries (`transfers`), royalty obligations (`obligations_v2`), first holders (`fingerprint_holders`), billing ids, plans and counts (`billing_ids`, `billing_plans`, `billing_counted`, `billing_free_corrections`, copied only to tell what was there before the move from what the key that took over bought or used after it) and tombstones (`record_tombstones`, `license_tombstones`). Moved to the new key but not copied: a holder's grandfathered limit (`billing_grandfathered`), the per-record timestamp queue and its daily count (`record_timestamps`, `record_timestamp_usage`) and a lab's uploads (`lab_results`); what a reversal took from the receiving key (`holder_move_quarantine`); an append-only log of moves, reversal requests, reversals and hold changes, by key digest, with times and the operator's note (`holder_move_log`); for an undo of a mistaken reversal, what the old key held then (quarantined under the undo) and a new snapshot of the change; the records of each reversal, undo and hold, and the rows a reversal kept for others (`holder_move_reversals`, `holder_move_undos`, `holder_move_holds`: key digests, times, operator notes); every row as it was before a reversal, for an undo (`holder_move_before`); a copy a reversal or undo couldn't put back because its key was taken (`holder_move_unrestored`); the ids of records and licences a reversal or undo set aside, reserved so nobody else can save them meanwhile (`holder_move_reserved`: table, id, until) | Sealed rows stay sealed; the log and the unsealed columns of the snapshot (proof codes, first-seen dates, grants, deliveries, tombstones) are readable | Staged 7 days; snapshot 14 days (the reversal window), or until a reversal asked for in that window is confirmed, cancelled or expires (72 hours at most), including a record deleted after the move, both its sealed body and its unsealed fields, so a leaver can't put a deletion beyond reversal; quarantine 30 days after the reversal; all removed hourly (`sweep`). The log is never deleted (triggers refuse it) and is in every backup. An undo's quarantine 30 days, its new snapshot 14 days. The before-copies 30 days, like the quarantine. The reversal, undo and hold records are kept for good, like the log, and are in every backup. An unrestored copy stays, with an `/alerts` entry and its id reserved, until the operator puts it back or closes it (`/close`, logged); a closed copy is kept 30 more days, then the hourly sweep deletes it. While a copy is open its id stays reserved for it; once closed the id is free (to anyone), so the record is re-made as a new record with a new id. A close shows on `/alerts` as a warning for 24 hours and is logged with the record's id. A reserved id 30 days, like the quarantine | `holder-move.js` (veilcore-api), `docs/reverse-a-key-change.md` |
| The account copy (the backup file's contents except the records and codes still being received: keys, lab codes, licence and deal keys) and its slots (passkey, recovery sheet) | No: AES-256-GCM, padded; SHA-256 of tokens only. The registry sees which slots open which copy and their kind, the size bucket, when saved or checked, and each slot's `wrap` fingerprint (API #10); timing and address could let it guess the holder (`account-copy.mjs` header) | Until "Stop saving with VeilCore" | `lineage/account-copy.mjs` |
| Lab codes: source record, receiving account and time, a tag for the recipient; quantity, note and sample details locked with a key in the lab code | Partly | No set period | `lineage/transfer.mjs` |
| Labs: public key, name, role, website, the operator's name-check record and note, signatures; receipts and reports private to holder, lab and sender unless shown | Yes | No set period | `lineage/attesters.mjs` |
| Lab reports sent back | No: `age` to the record's key | 180 days; each backup copy is removed 181 days after it was uploaded | `lineage/lab-results.mjs` `keepMs`, `backup.mjs` |
| Prove requests (asker's typed name, answers; the on-chain key named) | Yes, and anyone with the request's link | 7 days | `lineage/prove-requests.mjs` `ttlMs` |
| License invites (the issuer's label for the licensee, the record's on-chain identity, the licence commitment, both sides' nonces, transaction IDs) | Yes, and anyone with the invite's link | 30 days | `lineage/license-invites.mjs` `ttlMs` |
| Deal messages (terms, reports, answers, "I paid", "received", payout and business details) | No: locked to the two parties; the registry sees the license, count and arrival times | Until a party asks; empty deals 7 days | `lineage/deals.mjs` |
| License lines on a check page and the licensee's answers (type and date) | Yes, public by ID | Until the line is taken off or the record deleted; answers stay | README "License notices" |
| Royalty obligations (record covered, since when; anyone can ask) | Yes | As long as the license | `server.js` obligations |
| Payment partner receipts (amount, currency, account, reference, time) | Yes, to anyone with the statement's fingerprint | No set period | `lineage/payment-receipts.mjs` |
| Batches (proof codes, inclusion proofs, root, anchor, Bitcoin stamp, RFC 3161 tokens) | Yes | Kept | `lineage/batches.mjs` |

**Request logs.** The registry has no request logger (`test/no-request-logging.test.mjs`).
Rate limits count per address bucket (IPv4 address, IPv6 /64; some per /48) in memory only.
Console output is start-up and error messages. The per-record timestamp quota keeps each holder
key digest, TSA and request time for a day (`record_timestamp_usage`, `lineage/record-stamps.mjs`). The fee sponsor logs counters and outcomes only,
never a body, transaction, ticket or address (`sponsor/src/log.ts`); its per-address buckets
(/24, /48) and per-ticket quotas are in memory and dropped when their window passes
(`sponsor/src/limits.ts`). Vercel and Railway keep their own request logs. Railway logs every
request to the registry, sponsor and relay (client IP, path, user agent, time, status) and keeps
it 90 days on every plan; it can't be turned off, redacted or deleted early, and our plan sets
only how much of it we can see (Hobby 7 days, Pro 30)
([Railway docs](https://docs.railway.com/observability/logs),
[Railway staff answer](https://station.railway.com/questions/can-http-request-logging-be-disabled-or-30c1f581)).
Since 5 December 2026 the registry also takes lookups as `POST /call`, with the record ID or
proof code in the request body, so Railway's log shows only `/call` for them (registry
`via-body.js`; site `registry-via-body.ts`). The site has sent its lookups that way since its 5
December 2026 release (`72778f2`); an older copy of the site still open or cached names a
record's ID or proof code in the path, and that sits beside the asker's IP address in Railway's
logs for 90 days. Some requests still carry an ID or code in the address: check links opened on
veilcore.org (`/verify/<id>?fp=<proof code>`, logged by Vercel), lab result uploads
(`POST /transfers/<id>/results`), vault and account-copy saves (`PUT /vault/<id>`,
`PUT /account-copy/<id>`), a lab's public-key page (`/attesters/<key>`), the embed frame
(`/embed/<id>`), the batch files `root.bin` and `root.bin.ots` when opened as links rather than
fetched by the site, and lookups made with VeilCore SDK (`veilcore-records` on npm) versions
before 0.19.0; 0.19.0 (published 10 December 2026) sends them through `/call`. The partner
kit's check (the `partner-kit check` command, the record field partners copy onto their forms,
and the MCP server) sends its lookups through `/call` too; a copy built before that change still
asks by address. Railway still sees the IP address, time and size of each `/call`.

**Before sealing.** Text saved before records were locked was removed on 18 October 2026, and
the key to the backups made before then was destroyed the same day.

**Backups.** Daily, the database is gzipped, encrypted with `age` to the operator's public key
and uploaded to Backblaze B2 under a new name; lab report files (already locked) go too
(`backup.mjs`). The bucket has encryption on and Object Lock with a default of 30 days (README
"Off-site backups"), so no copy can be deleted sooner. Its lifecycle rule hides a file 180 days
after upload and deletes it 1 day after hiding, so each daily backup, and each lab report's
copy in the bucket, is removed about 181 days after it was uploaded. A deleted record therefore
stays in earlier backups for up to 181 days and is then gone from them too. If the registry's
database is ever restored from a backup, what a holder deleted (a record, a licence, a licence
notice, a withdrawn parentage proposal, a released obligation, a removed lab report, the saved copy
and its ways in, a passkey copy) and every sharing choice that shared less after that backup was
made is deleted or removed again before the registry answers (registry PR 22, `deletion-log.js`).
For that the registry keeps each such ID, never the contents, for 30 days, and sends it sealed and
signed to the same bucket, where each batch is removed about 181 days after upload. Only
deletions and narrowed sharing are covered; the registry README lists what a restore does not
undo. A lab report's
bucket copy lasts as long as the registry keeps the file (180 days). Until 9 December 2026 the
bucket was set to keep all versions, so copies were kept without limit; the rule set that day
also removes the older ones as they pass 180 days. The registry, sponsor and relay run on
Railway in US West (California), and Railway keeps no volume backups: the Backblaze bucket (endpoint `s3.us-east-005.backblazeb2.com`) is
the only backup. Only the maintainer has logins to Railway and Backblaze. The region, the
Object Lock default and the lifecycle rule were confirmed by the maintainer on the live
dashboards on 9 December 2026 (questions 5, 7 and 19).

### What is public, for good

On Midnight (and Bitcoin, for batch roots, through OpenTimestamps): each batch root; a record's
key and its date stamp; a DNA report pairing's code when dated; parent and child links once both
holders confirm; that a record has a license, an obligation or a lender's claim, and when that
changed; a lab's public key when it signs a certificate; what a holder proves about a number (a
limit and its direction, or the exact value); for a parentage result (PR #149), only that ICAR
2023's bounds are met, with no genotype or count. The fee sponsor anchors batches on its
schedule; every other step shows a receipt first and goes from the browser through the fee
sponsor. Royalties in NIGHT are not on veilcore.org and not on the page.

### Timestamps, and checking on Bitcoin

- Registry #11 / site #145: on taking a proof code, the registry queues an RFC 3161 request to
  each TSA in `VEILCORE_TSA_URL` (FreeTSA and DigiCert are the ones the site pins,
  `bboard-ui/src/config/tsa-pins.json`; the registry README's example also lists Sectigo). The
  TSA receives SHA-256 of the proof code's 32 bytes, a nonce and the time, from the registry's
  address (`lineage/record-stamps.mjs`, `lineage/tsa.mjs`); batch roots likewise. The check page
  shows the time to the second.
- Site #148: "Check on Bitcoin" on a check page, and "Include Bitcoin block headers" in an
  evidence bundle, are the only times the browser contacts mempool.space and blockstream.info
  (block heights and headers; the explorers see the IP address, that a VeilCore batch is being
  checked, and which block). Registry #12 asks both explorers for every batch's block.

### Who else handles data

| Service | Does | Gets |
|---|---|---|
| Vercel | Hosts the site | IP address, pages and files loaded (a check page's address carries the record ID and proof code); request logs |
| Railway | Runs the registry, fee sponsor and indexer relay (on mainnet every chain read of the app goes through the relay) | IP address and requests (a check names the record ID, in the request body since the site sends lookups to `POST /call`, so the request log's path shows only `/call`: `bboard-ui/src/veilcore/registry-via-body.ts`); the registry's data at rest; request logs |
| Blockfrost or Demeter (TxPipe) | Indexer and node for the fee sponsor and relay, while they move from the first to the second | Transactions the sponsor sends, the relay's queries; from our service, never the visitor's address (`sponsor/src/indexer-relay.ts` forwards no client headers) |
| Midnight | The public network | Public transactions |
| OpenTimestamps calendars | `a.pool.opentimestamps.org`, `b.pool.opentimestamps.org`, `a.pool.eternitywall.com`, `ots.btc.catallaxy.com` | Batch roots, from the registry |
| Timestamp authorities | FreeTSA, DigiCert (and any set in `VEILCORE_TSA_URL`) | A SHA-256 of each proof code and batch root, and when, from the registry |
| Bitcoin explorers | mempool.space, blockstream.info | Block heights; from the browser only on request, with its IP address |
| Backblaze B2 | Backups | Encrypted files |
| A lab's own website | Daily check that it lists the lab's key (`lineage/lab-domain.mjs`) | A request from the registry |
| Passkey providers | Keep the passkey for "Saved with VeilCore" | That a passkey exists for veilcore.org; we never receive the passkey or its PRF output |

The browser can reach only the hosts in the CSP's `connect-src` (`scripts/vercel-config.mjs`):
the site, the registry, the sponsor and relay, mempool.space and blockstream.info. Camera:
`camera=(self)`; microphone and location off.

### Your choices

- **See and download**: "Export all records" (the browser's copy); "Download your records and
  agreements from VeilCore" (`GET /api/export`: records, licences, sharing choices), which leaves
  out deliveries and sample details, lab reports and signatures, royalty obligations, licence
  invites, deal messages, prove requests and per-record timestamp tokens; the backup file ("Download a copy" in
  Settings) holds the keys.
- **Delete**: "Delete this record" (`DELETE /api/records`, registry 17 Nov 2026) removes the
  record's body, locked copy, sharing choices and license lines. It is on every record's page the
  registry holds a copy of: a plant's, animal's or strain's under "Technical details", and a
  document's under its own heading (`components/DeleteRecord.tsx`; a document's page had none
  until 11 December 2026, though the page said a record's page has it). A record kept on the
  device only has "Delete from this device" instead, which sends nothing: the registry keeps the
  ID, proof code and key binding it was sent, until the maintainer removes them by hand on
  request. "Stop saving with VeilCore"
  deletes the account copy and every slot. Anything else by email with the IDs. Exception: within
  14 days of a change of locks, the record stays, sealed, in that change's snapshot until the 14
  days end. Deleting it from the snapshot too was considered and not done: a leaver who changed
  the locks first could then delete records beyond the operator's reversal.
- **What stays**: anything on Midnight or Bitcoin; the record's tombstone (ID, holder key digest,
  proof code, deletion time: `tombstones.js`); a deleted agreement's tombstone (ID, holder key
  digest, deletion time: `license_tombstones`); `fingerprint_holders`; the log of changed locks (`holder_move_log`); parent links and obligations already recorded; lab
  signatures; earlier backups for up to 181 days; copies others hold. A document's check link is
  such a copy: it carries the sealed fields (title, type, issuer, reference, date, file names and
  SHA-256, about, held by, notes) in the link itself (`veilcore/document-link.ts`), so it shows
  them after the record is deleted, and its date too if it had one (its proof code was in a batch
  before the delete), since the registry keeps batch entries
  (`GET /proof/:commitment`). Only a look-up by ID (`/verify/:id`) says "deleted by its holder".
- **Correct**: a sealed record can't change; a correction is a new record pointing to it
  (`docs/corrections.md`).
- **Ask us**: hunter@veilcore.org, with record IDs (the registry finds records by ID or holder
  key, not by name).

### If you are in Argentina

Added 4 December 2026 (Ley 25.326 and Res. AAIP 14/2018), in all five languages, `m.pp.ar.*`;
the terms of use got a matching section (`m.terms.ar.*`) and now say the Spanish text governs
for users in Argentina (`m.terms.governs`, Ley 24.240 and CCyC art. 985: terms a consumer can
read on their own).

- **Who is responsible** (art. 6): "VeilCore's founders", as "Who we are" says, with
  hunter@veilcore.org. Art. 6 also asks for the responsible party's domicile: there is none to
  give until the company exists (question 21).
- **What data, what for, voluntary** (art. 6): points to the tables above; use limited to
  dating, keeping, showing what the holder chooses and limiting abuse (the registry's in-memory
  rate limits: `m.pp.server.logs`).
- **No health data**: a plain line. Nothing in the code reads or asks for health data; the
  authority pack's patient count is never saved or sent (`AuthorityPackPage.tsx`).
- **Abroad** (art. 12): names only what the code uses on veilcore.org. Railway (registry,
  sponsor, relay; the services run in the US, California) and Backblaze B2 (backups, `backup.mjs`;
  bucket region us-east-005) "store it in the United States", as the founders confirmed on
  3 Dec 2026 and the maintainer read off the Railway (US West, California) and Backblaze
  dashboards on 9 Dec 2026. Vercel (site and `keys.veilcore.org`) and DigiCert (a timestamp authority,
  `config/tsa-pins.json`) are named as US companies only: Vercel's region is not confirmed. The page
  says Vercel "serves this site from servers in several regions" (not "hosts it in the United
  States"), and Railway hosts "our registry" in the United States (legal audit M8, 19 Dec 2026).
  **Hunter must confirm the Vercel "several regions" wording against the Vercel dashboard
  before this is deployed.**
  Email to hunter@veilcore.org is held by Google (Google Workspace), also a US company, now a
  row in "Who else handles data". FreeTSA, mempool.space and blockstream.info are in the table
  and "may also be outside Argentina": their country is not stated. Hugging Face is not named:
  Ask's model download is off on veilcore.org (above).
- **Basis for the transfer** (art. 12): the US is not on the AAIP's adequacy list (Disp. 60/2016,
  Res. AAIP 34/2019). The page says the basis is the person's consent ("use VeilCore only if you
  agree"), and that an Argentine organisation responsible for data it keeps in VeilCore can ask
  for a written agreement with the Convention 108 model clauses (Res. AAIP 188/2026, B.O.
  25 Nov 2026). Question 22.
- **Rights and answer times**: access within 10 calendar days (art. 14 inc. 2), correction or
  deletion within 5 working days (art. 16 inc. 2); access free of charge; what is already in the
  encrypted backups from before a request stays for up to 181 days, until those backups are
  removed. "What data"
  also says that wrong data makes a wrong dated record, corrected by sealing a new one (art. 4,
  accuracy).
- **The AAIP notice**: Res. AAIP 14/2018 art. 3, word for word in Spanish
  (`PrivacyPolicy.tsx` `AAIP_LEGEND`), on every language's page, with a line in the reader's
  language saying what it is.

The visit logs (hosts' request logs) no longer cite art. 5(2)(d): the page says the hosts
keep those logs to deliver the page and we don't use those logs for anything else (legal audit M2). It
also says our registry and sponsor only count requests per address in memory, to limit abuse
(true of both: the rate limits are in memory).

### Terms of use: additions of 19 December 2026

Drafted from the legal audit (H1, H2, M5, M6); the terms text is `i18n/terms/<lang>.ts`, shown at
`/terms`, with `TERMS_UPDATED` in `config/copy.ts` set to 2026-12-19. **The liability cap and the
governing law bind users: Hunter's explicit OK before merge.**

- **What VeilCore is** (`m.terms.what.3`): when VeilCore is incorporated, the company takes over
  these terms and the founders' role.
- **Your part** (`m.terms.yours.5`): don't record human genetic or health data, or anything about
  a living person's body.
- **Report a record** (`m.terms.report.*`): write to hunter@veilcore.org with the record link and
  why; we look at it and, if it breaks the terms or the law, we can take down its check page and
  any copy we hold. We don't promise to remove the record itself: it is on Midnight and we can't
  read it. The address is Hunter's own for now; later create a role alias such as report@ in
  Google Workspace and change the text.
- **Liability** (`m.terms.service.4`): total liability limited to US$100, or what the person paid
  in the last 12 months if more, as far as the law allows; consumer rights that can't be limited
  stay; nothing limits liability for deceit or wilful misconduct (not "fraud": positioning.test bans the word); a business or a paid agreement
  can set its own cap. Drafted by the CTO.
- **Governing law** (`m.terms.law.*`): New Jersey law and courts for anyone who is not a
  consumer; consumers keep the rights their local law gives, including their own local law and courts
  (Argentina: Ley 24.240). Drafted by the CTO.
- **When it applies** (`m.terms.changes.2`): "Last updated" is 19 December 2026, and the page
  says these changes apply from 26 December 2026, because the Terms promise notice before a
  change applies. The PR can be deployed any time; the clauses take effect on 26 December.

The Argentina cannabis caution now says a dated record is evidence the record was made by that
date (Spanish: "a más tardar en esa fecha"), and that in a criminal case it could be used to show when the person had the plant or seeds
(legal audit H5).

### Changes to this policy

Posted on the page, with the date, before they apply.

---

## Plant and animal DNA, and what still is personal data

Not on the published page yet; for the lawyer to confirm before it goes there.

- **Plant and animal DNA isn't "genetic data" under the GDPR.** Article 4(13) defines it as
  "personal data relating to the inherited or acquired genetic characteristics of a natural
  person which give unique information about the physiology or the health of that natural person
  and which result, in particular, from an analysis of a biological sample from the natural person
  in question". Article 4(1) defines personal data as information relating to "an identified or
  identifiable natural person", and Recital 34 gives chromosomal, DNA and RNA analysis as
  examples ([GDPR on EUR-Lex](https://eur-lex.europa.eu/eli/reg/2016/679/oj)). A plant's or animal's genotype is about the plant or animal, so the special
  category rules for genetic data (Article 9) don't reach it. VeilCore never receives the DNA
  file anyway: the browser sends only a SHA-256 of it.
- **What still is personal data at VeilCore**, and is treated that way:
  - **Holder keys.** The registry stores a digest of each (`h1:` + SHA-256), with every proof
    code the key has held and when. It is a stable identifier for one person's records.
  - **IP addresses.** Seen by the registry, the fee sponsor and the relay (rate limits in memory
    only), and kept in Vercel's request logs for its period and in Railway's for 90 days.
  - **Names typed into records** (breeder, witness, recipient, the other party to a licence), the
    asker's name on a prove request, lab contact names and a licence invite's label (question 4).
    Most of these are locked; the ones the registry can read are listed above.
  - **Account email.** VeilCore has no sign-up and asks for no email (the
    "Saved with VeilCore" copy opens with a passkey or the recovery sheet, not an email). An email address reaches
    VeilCore only if someone writes to hunter@veilcore.org, or, once paid plans are on, through
    billing.
  - A human's own DNA would be genetic data. VeilCore isn't built for human records, and the
    browser never sends a DNA file. Should the terms say records must not be about people?

## Open questions for the lawyer

1. **Who is responsible.** VeilCore isn't incorporated yet; the founders personally run the
   service. The page names the founders and gives an email address. Which entity should be
   named, and from when? Do we need an EU or UK representative?
2. **Controller or processor.** For records a breeder types, VeilCore looks like a
   controller. For a lab's or partner's records sealed inside their own systems, or under the
   managed service (agreement prepared privately, `docs/legal/README.md`), are we a processor? Do
   labs need a data processing agreement from us?
3. **Is a fingerprint personal data?** Batch roots on public networks can't be deleted. EU
   data protection authorities advise keeping personal data off chain and treating hashes
   with care ([EDPB Guidelines 02/2025 on processing of personal data through blockchain
   technologies, version 2.0, adopted 7 July 2026 after public consultation](https://www.edpb.europa.eu/system/files/2026-07/edpb_guidelines_202502_blockchain_v2_en.pdf)).
   Version 2.0 says a hash of personal data is itself personal data (paragraph 52) and that
   registering personal data on a chain in clear, encrypted or hashed form is not advisable
   (paragraph 104); a commitment from a perfectly hiding scheme, once its data and witness are deleted, can't be
   used to recover or recognise them (paragraph 53). VeilCore's commitments are salted SHA-256
   hashes, which hide only computationally, so paragraph 52 (a salted hash is still personal
   data) is the closer match.
   Our design puts only salted commitments on chain. Is a written data protection impact
   assessment needed, and is this design enough?
4. **Names in records.** Breeder names, witness names, the asker's name on a check request,
   lab contact names, the label on a license invite: personal data of people who may not be our
   users. Lawful basis? Notice to them?
5. **Retention.** Lab reports (180 days), prove requests (7 days), license invites (30 days)
   and empty deals (7 days) have set periods. What periods should we set for records of people
   who stop using VeilCore, lab codes and sample details, and deal messages? Can a backup lock
   period override a deletion request? **Answered in part, 9 December 2026:** backups now have
   a set period. Each copy is removed about 181 days after it was made (30-day lock, then the
   bucket's lifecycle rule), so a deleted record leaves the backups within 181 days. Still open:
   is 181 days acceptable, and the other periods above.
6. **Deletion limits.** Is our answer to a deletion request (server copy deleted; a tombstone
   with ID, proof code and time kept; anchors, proofs, published signatures and locked backups
   kept) acceptable under GDPR Article 17, the CCPA, Japan's APPI and Switzerland's FADP, and how
   must we say it?
7. **Where the servers are.** **Answered for Railway and Backblaze, 9 December 2026:** Railway
   runs the registry, sponsor and relay in US West (California), and the Backblaze B2 bucket's
   endpoint is `s3.us-east-005.backblazeb2.com`; both read off the live dashboards. Still open: Which regions do Vercel, Blockfrost and Demeter use for us? Are transfers out of the EU, UK, Japan or Switzerland covered (standard
   contractual clauses or similar)? Do we have each provider's data processing terms?
8. **Provider logs.** Vercel and Railway log addresses and requests. Railway keeps them 90 days
   and can't turn them off or delete them early; Vercel's period depends on its plan. Must we
   name these periods on the privacy page (it says only that the hosts keep request logs)?
9. **The record's name** is locked and travels in the holder's check links (after the #) and,
   if ticked, on a QR label; showing it on the public check page is opt-in. A forwarded link or
   a label carries the name too. Is that clear enough?
10. **Cannabis.** Some users work with cannabis genetics. Does holding their records raise
    data, licensing or disclosure concerns in the US, Japan or Switzerland, and should the
    terms say anything about lawful use?
11. **Ages.** Should the terms set a minimum age?
12. **Security incidents.** What must we notify, to whom, and how fast?
13. **The evidence bundle and declaration template.** They are marked "not legal advice". Is
    that enough, or do the terms need more?
14. **Test site.** The test site asks for made-up data and may be reset, and keeps its short
    note. Does it need its own, shorter terms?
15. **Training and breeding.** Nothing in the code uses records to breed, test or train
    anything. Should the page promise that, once the founders commit to it?
16. **Timestamp authorities.** Each one receives a SHA-256 of every proof code and the time, and
    some are run by one person. Do they need naming in full (the page says "such as FreeTSA and
    DigiCert"), and do we need terms with them?
17. **Payment partners.** Their receipts (amount, currency, account paid) are readable by anyone
    holding the statement's fingerprint. Is that the right default, and what must the page say
    before a payment feature of VeilCore's own is turned on?
18. **What a deletion keeps.** Each deleted record or agreement leaves a tombstone with the holder key's
    digest, and every proof code a holder key held stays tied to it for good, to stop takeovers.
    Is that a legitimate interest that survives an erasure request?
19. **Backblaze Object Lock.** **Answered, 9 December 2026:** the real bucket has Object Lock on
    with a default of 30 days and encryption enabled, as the page says (read off the Backblaze
    dashboard). The page now also gives the lifecycle rule: each copy removed 181 days after
    upload.
20. **Rights wording.** The page says how to ask for access, deletion and correction by email.
    Must it name a supervisory authority, a response deadline, or the right to object and to
    portability in those words?
21. **Argentina: the responsible party's domicile.** Ley 25.326 art. 6 asks for the identity and
    domicile of whoever is responsible for the database. The page names VeilCore's founders and
    an email address only. Once the company exists, add its legal name and address (and decide
    whether a local representative is needed under any reform then in force).
22. **Argentina: the basis for sending data to the US.** The page relies on consent ("use
    VeilCore only if you agree") and offers organisations the Res. AAIP 188/2026 model clauses.
    Is consent by use "express" enough under Ley 25.326 art. 12 and Decreto 1558/2001, or does
    VeilCore need a tick box before a first save for people in Argentina (a product change,
    under the complexity budget)? Which module of the clauses fits an association that is
    itself responsible for its data?
