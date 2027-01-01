# When something is down

For outages, not attacks (those are `incident-response.md`). Written so either founder can
follow it from a phone or the Mac without a developer. Secrets rules from `CLAUDE.md` apply
throughout: tokens go in with `read -s`, never into a chat or a note.

## What watches what

| Monitor (UptimeRobot) | Address                                                                     | Alarm when           |
| --------------------- | --------------------------------------------------------------------------- | -------------------- |
| Site                  | `https://veilcore.org`                                                      | not 200              |
| Registry up           | `https://veilcore-api-production.up.railway.app/health`                     | not 200              |
| Registry problems     | `https://veilcore-api-production.up.railway.app/alerts`                     | not 200              |
| Sponsor problems      | `https://veilcore-sponsor-mainnet-production.up.railway.app/sponsor/alerts` | not 200              |
| Relay                 | `https://veilcore-indexer-relay-production.up.railway.app/health`           | not 200              |
| Relay upstream        | `https://veilcore-indexer-relay-production.up.railway.app/alerts`           | not 200              |
| Backups               | the healthchecks.io check behind `BACKUP_PING_URL`                          | a day with no backup |

`/alerts` (registry and relay) and `/sponsor/alerts` answer 503 with short codes when something
needs you; each one is below. The relay's `/health` only says the relay itself is running. Its
`/alerts` asks Blockfrost for the latest Midnight block, so it is the one that catches Blockfrost
being down. The relay upstream monitor is new (our reliability review, 19 Nov 2026): add it once the
relay with `/alerts` is deployed. The setup checklist is `docs/ops/reliability.md`.

## What each outage does to people

| Down     | What stops                                                                     | What keeps working                                             |
| -------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------- |
| Site     | everything in the browser                                                      | records already saved; evidence bundles check offline          |
| Registry | saving, check pages, lab deliveries and reports, dating of new records         | records in people's browsers and backup files; bundles offline |
| Sponsor  | new records get no Midnight date (and, unless the registry's seal timer is on, no Bitcoin or timestamp-service date either); proving a key, claims, licences, DNA pairing on chain | everything else                                                |
| Relay    | check pages say they can't reach Midnight                                      | everything else                                                |

Nothing anyone already holds is lost by any of these. Say so in any message to users.

## Registry

**Down (`/health` not 200).** Railway → registry service → Deployments. If the latest
deploy failed or crashes, open the one before it → ⋯ → Redeploy. If a merge caused it, open
the merged pull request on GitHub → Revert → merge the revert (a new commit; never a
force-push). Railway deploys `main` again.

**`backup-overdue` / `backup-failing`.** Railway logs, search `backup FAILED`: the store's
own code names the problem (`InvalidAccessKeyId`, `AccessDenied`, … = a key or setting).
Fix the variable, then `POST /admin/backup` with the operator token to try at once.

**`backup-off` / `backup-misconfigured`.** The `BACKUP_*` variables are missing or half
set. The log line says which.

**`lab-files-failing`.** Some lab files didn't copy; they are tried again next run. If it
stays, the same as `backup-failing`.

**`database-large`.** Past 1 GB. Not urgent: plan a bigger volume (Railway plan) before 4 GB.

**`disk-low`.** Under a fifth free, or under twice the database. Backups need room for two
copies. Railway → service → Volume → grow it.

**`ots-behind`.** A batch sealed over a day ago is still not in a Bitcoin block. Nothing is
lost: the batch keeps its other dates, and the stamp is tried again every 30 minutes. Railway
logs, search `opentimestamps` or look at the batch in `GET /batches` (`opentimestamps.error`).
`some calendars did not answer` means calendars are down; wait. `gave no usable header`
means one of the Bitcoin explorers is down. If that lasts more than a day, set
`VEILCORE_BTC_EXPLORER` to just the explorer that works and deploy, then put both back once it
recovers. `does not match block` means an explorer or a calendar gave a wrong answer: change
nothing, and keep the log line.

**`timestamps-behind`.** A batch sealed over three hours ago has no token from the
timestamp service. Railway logs, search `RFC 3161`. A pinned service that renewed its
certificate needs the new fingerprint in `VEILCORE_TSA_SIGNER_SHA256`.

**Volume lost.** Restore: `veilcore-api` README, "Putting a backup back into service". Up to
a day of records and newer lab files can be lost; holders' apps save their records again
on next open (their copies are the originals).

## Sponsor

**`not-synced`.** The wallet hasn't caught up since a restart, past the grace period. A
fresh sync can take hours; if it stays, redeploy the sponsor once. Right after a move to another
provider it is expected, for 7 to 12 hours: `own-midnight-endpoints.md`, part 7, step 6, says what normal
progress looks like. Don't redeploy while `applied` still climbs.

**`sync-stalled`.** The sync applied nothing for 30 minutes. First find out which it is: is the
provider down (the relay's `/alerts` says `upstream-unreachable` or `upstream-stale`)? Then it is
"The Midnight provider is down" below, and the saved progress is fine. If the provider is well, give
the sponsor 20 minutes: when its saved place is to blame it sets it aside and starts again by itself
(log: `set it aside`). If it doesn't, redeploy it once. If it stalls again at the same `applied`
number while the relay's `/alerts` is fine, set the progress aside by hand:

**Setting saved progress aside by hand.** The cost is a whole sync from the start (hours), so only
for the case above. (The sponsor's side was tested on a computer; Railway's shell was not tried by us.
It needs the sponsor build that has one progress file for each provider: an older build writes the
file back when it stops.)

1. On the Mac, in the `veilcore` folder: `railway ssh --service veilcore-sponsor-mainnet`. Then
   `ls -lt /data/wallet-mainnet-*`.
2. The file in use is the one with the newest time; it is saved again every two minutes. On
   Blockfrost its name is `wallet-mainnet-`, 16 characters, `.bin`. On any other provider there are
   12 more characters before `.bin`. Touch no other file: the other one is the way back to the other
   provider.
3. Rename it; **never delete it**: `mv /data/NAME.bin /data/NAME.bin.stalled-by-hand` with its real name for
   `NAME`. Then `exit`.
4. Redeploy the sponsor in Railway. It starts from the beginning: `applied` begins near 0 and climbs.

There is nothing to undo: the old file is only kept to look at.

**`fuel-low`.** DUST is under `ALERT_DUST_LOW_DUST`, or will run out within
`ALERT_FUEL_RUNWAY_DAYS` days (default 7) at the rate it has been falling. The answer says
`fuelRunwayDays` when it knows. The sponsor wallet's NIGHT makes its DUST, so check that
first: `docs/mainnet-sponsor.md`, step 7, "Where the sponsor's DUST comes from". Never
re-register NIGHT on the main 1AM wallet and never change its DUST settings.

**`fork-mismatch`.** The sponsor's wallet, midnight-js and the contract state the indexer
serves don't agree which side of Midnight's Ledger 9 fork the network is on, so any fee it
built would be for the wrong ledger. It checks every ten minutes. Railway logs, search
`fork check`: the line names the part that disagrees. Usually the network moved and the
sponsor needs the build and proof server for the new ledger (`docs/mainnet-sponsor.md`,
step 8). If Blockfrost is serving an old indexer, wait for them. Don't redeploy over and over:
a fresh sync can take an hour.

**`authority-changed`.** A maintenance key was used on a VeilCore contract: its authority
counter or a verifier key is not what `deployments/mainnet.json` says (the sponsor checks every
ten minutes). If you made a maintenance update yourself, this is expected: finish it (sponsor
README, "When a verifier key changes", step 3), and the deploy with the new pins clears it. If
you didn't, treat it as a key compromise: Railway logs, search `authority-changed`, which names
the contract and the circuit or counter; run `npm run verify:deployment`; then
`docs/ops/incident-response.md`. A restart does not clear it, and a key put back doesn't either.
It is raised only when two reads in a row, ten minutes apart, show the same difference.
If `npm run verify:deployment` passes and the log's findings turn out to be a bad indexer
answer (a confirmed false positive): Railway → `veilcore-sponsor-mainnet` → the volume at
`/data`, delete `authority-alert.json`, then redeploy the sponsor (the same staged build). A
restart alone keeps the file, and the file keeps the alert.

**Budget used up for the day.** It resets at 00:00 UTC. Dating has its own share
(`ANCHOR_RESERVE_DUST`) that visitors can't use. To raise the day's budget: Railway variable
`DAILY_BUDGET_DUST`; a variable change redeploys (a Restart does not apply it).

**`anchoring-failing`** (three runs in a row). Railway logs, search `anchorBatch`. Usually the
registry or the relay; fix that first. With the registry's seal timer on
(`VEILCORE_SEAL_TIMER=on`), new records are still sealed and get their Bitcoin and timestamp
dates meanwhile. Once the sponsor is back it anchors the waiting batches on Midnight, oldest first,
one every five minutes.

**Bad sponsor deploy.** Railway → Deployments → the previous one → Redeploy. The sponsor
is deployed from the Mac (`CLAUDE.md`), so also check out the commit that was running
before and keep it until fixed.

## The Midnight provider is down

The company the sponsor and the relay reach Midnight through: Blockfrost, or the one that replaces it.
Signs: the relay's `/alerts` says `upstream-unreachable` or `upstream-stale`, and the sponsor's says
`sync-stalled` or `not-synced`, all at about the same time.

- **What people notice:** new records save and get their Bitcoin and timestamp-service dates; their
  Midnight dates wait. Check pages can't reach Midnight. Keys, claims and licences can't be paid for.
- **Do nothing to the sponsor.** Its progress is kept, and it carries on by itself when the provider
  is back. Don't redeploy over and over, don't set progress aside, don't touch the volume.
- **Look at the provider's own side:** its status page, then its console or dashboard, usage first. A
  used-up allowance or a changed key looks the same as an outage from here.
- **After it is back**, the sponsor catches up, well under a minute for each hour missed on a paid plan.
  Waiting batches are then dated, oldest first.
- **If it lasts more than a day:** after a move, and only while the old provider still answers and its
  id is still set, go back to it: delete the variables added in `own-midnight-endpoints.md`, part 7, step
  6 (sponsor) and step 4 (relay), and Deploy. The sponsor carries on from its place on the old
  provider. The privacy page is right as long as it names both companies; if
  it names only the new one (step 9), undo that wording too. With no old
  provider left, the way out is a third one, by the same part 7.

## Relay and Blockfrost

**Relay `/health` not 200.** Railway → relay service → redeploy the previous deployment.

**Relay `/alerts`: `upstream-unreachable`.** Blockfrost didn't answer, answered an error or
answered without a block. Check status.blockfrost.io, then the Blockfrost dashboard → the
Midnight project → usage. A project over its plan answers errors until it resets or is
upgraded. The sponsor reads Midnight through Blockfrost too, so expect `sync-stalled` from
it as well.

**Relay `/alerts`: `upstream-stale`.** Blockfrost answers, but its latest Midnight block is
over 10 minutes old (Midnight makes one about every 6 seconds). Either Blockfrost's indexer
fell behind, or Midnight stopped making blocks. Check status.blockfrost.io and Midnight's
announcements. Nothing to change on our side.

**Quota.** Blockfrost dashboard → the project → usage. Over the plan: upgrade it, or wait
for the reset. Check pages are affected, and the sponsor's sync too if it uses the same
project.

## Site

**Down.** Check vercel-status.com first. A bad deploy: in the Vercel dashboard → the veilcore
project → Deployments, open the previous production deployment → **Instant Rollback** (or
**Assign domain**: veilcore.org, then www.veilcore.org, so both serve it). `releases/mainnet/` here
records each release's commit, to find which one. Never `vercel --prod`, never `vercel git connect`.
After an Instant Rollback, Vercel stops pointing the domains at new deployments by itself, so the
next `npm run deploy:mainnet` waits about 2 minutes before it points them itself. That is expected.

## After any outage

One line in `docs/log/`: what broke, when, how long, what fixed it, and what would have
caught it sooner. If a monitor would have, add it here.
