# VeilCore sponsor

A small service that pays the Midnight network fee (DUST) for a fixed list of VeilCore calls
made from the website, so a visitor needs no wallet and no crypto. It also anchors the
registry's batch roots on chain on a schedule, replacing the manual operator step.

**Status:** running on test.veilcore.org (preprod, first run end to end 12 and 13 October
2026, `docs/no-wallet-run-12oct.md`) and on veilcore.org (mainnet, live since 19 October,
checked by hand on 20 October, `docs/mainnet-sponsor.md`). On mainnet it pays only for
VeilCore's pinned contracts. Agreements (licences, hand-ons, parentage, obligations such as
an offspring royalty) are paid for on mainnet too (`MAINNET_AGREEMENTS` in `src/policy.ts`),
and so are claims on VeilCore's pinned claims contract (`MAINNET_CLAIMS`, on since
2 November 2026).

## What it does, and what it can see

- The visitor's browser builds the transaction, makes the zero-knowledge proof itself and
  seals it (binds it). Sealed means nobody can change it afterwards, this service
  included. The record secret never leaves the browser.
- The browser sends the sealed transaction here. The service checks it is one of the
  allowed VeilCore calls and nothing else, adds its own fee payment in a separate part,
  and submits it. It sees only what the network will publish anyway.
- Allowed calls, exactly the lists in `src/policy.ts`:
  - on VeilCore's contract, `PHASE1_PUBLIC_CIRCUITS`: `anchor`, `proveOwnership`, `pairDna`;
  - on the same contract, `AGREEMENT_CIRCUITS`: `issueLicense`, `countersignLicense`,
    `proveLicense`, `revokeLicense`, `proposeTransfer`, `approveTransfer`,
    `withdrawTransfer`, `proposeParent`, `confirmParent`, `withdrawParent`,
    `proposeObligation`, `withdrawObligation`, `acceptObligation`, `rejectObligation`,
    `discharge`;
  - on VeilCore's claims contract, only when `VEILCORE_CLAIMS_ADDRESS` names it,
    `CLAIMS_CIRCUITS`: `proveRange`, `proveValue`, `proveAttested`, `proveDistinct`,
    `proveUnchanged`.

  Never `anchorBatch` or `sealRevocations` from the public endpoint (`NEVER_PUBLIC`: only
  this service's own job calls those), never a deploy, a maintenance update, or anything
  that moves tokens. On mainnet the list can't be changed by configuration
  (`SPONSOR_CIRCUITS` is refused there).
- Limits: a little proof of work per request, a cap per network address (by default 30 an
  hour and 60 in 24 hours), a daily DUST budget, and a queue of at most 20. When any of them is
  hit, the site says so, with how many minutes to wait (each refusal's wait is exact).
- The proof of work rises for a busy network: the first `POW_EASY_PER_NETWORK_HOUR` (10)
  challenges a network gets in an hour are at `POW_DIFFICULTY`; each further 10 need one more
  bit (twice the hashing), up to `POW_MAX_DIFFICULTY`. The difficulty is inside the signed
  challenge, so the browser can't lower it, and it is counted when the challenge is given, so
  asking for many ahead only makes the later ones harder. A training session on one Wi-Fi, or
  many phones behind one carrier address, is slowed a little before it is refused; one script
  asking over and over pays more and more. It is a speed bump against bulk use from one place,
  not the main guard (a server hashes far faster than a phone): the per-network caps and the
  daily budget are. The quota, the duplicate check and the budget are claimed together, before any
  slow work, so a burst of requests sent at once gets no more than requests sent one by one.
  What is counted against the budget is the fee the balanced transaction actually pays,
  checked before it is sent: above `MAX_FEE_DUST`, or more than is left today, and it is
  not sent.
- There is also a per-browser cap per call type in 24 hours (`src/limits.ts` `DEFAULT_LIMITS`,
  changed with `LIMIT_PER_BROWSER_DAY`: anchor 20, pairDna 5, proveOwnership 20, proveLicense
  20, every other agreement and claims call 10), but the browser makes its own ticket, so a
  script can make a new one per request. It is not the holder key on purpose: that would let
  one log join a holder's records to an on-chain identity.
  It only gives an honest visitor a friendly message; the network cap and the budget are
  what actually limit abuse.
- Logs hold counters and outcomes only. Never request bodies, tickets or secrets.

## The anchoring job

Every 5 minutes it checks the registry. When records are waiting and either 25 or more are
pending or an hour has passed, it:

1. seals them into a batch on the registry,
2. calls `anchorBatch(root)` on the contract, paid by this service's wallet,
3. reads the contract state right after that transaction and checks `lastBatchRoot` is
   the batch root and `batchSeq` went up,
4. only then tells the registry where the batch was anchored.

It saves each attempt before sending, so after a restart it looks the transaction up
instead of sending a second one (which would pay twice and write two roots). Three
failures in a row raise an alert on `/sponsor/status` and in the log.

Its fees come out of the same `DAILY_BUDGET_DUST` as the public endpoint (one wallet pays
both), each one capped at `MAX_FEE_DUST`. A share of it, `ANCHOR_RESERVE_DUST` (a fifth of
the daily budget by default), is kept for anchoring and sealing: the public endpoint can't
spend it, so a busy or abusive day can't stop batch dating. If the day's budget is used up
anyway, anchoring waits for the next day. If it is only held by visitors' requests still in flight, the run reports
`busy` and tries again next time; that is not counted as a failure. It refuses a registry answer it did not expect: a batch id with odd
characters, a root that is not 32 bytes of hex or is all zero, a root another batch already
has, and a batch (or root) it has already anchored, even if the registry still lists it as
waiting.

## Routes

| Route | What |
|---|---|
| `GET /sponsor/status` | Synced or not, accepting or not, queue depth, the anchoring job's last outcome as a short code, and `agreements`: whether it pays for license and other agreement calls (`policy.ts`). No budget figures and no error text. With the header `x-operator-token: <SPONSOR_STATUS_TOKEN>`: also the exact budget, counters and the anchoring job's own messages |
| `GET /sponsor/alerts` | For an outside monitor (`docs/mainnet-sponsor.md`, step 7): **200** `{ ok: true, problems: [] }` when nothing needs the operator, **503** with codes when something does: `authority-changed` (a maintenance key was used: a VeilCore contract's authority counter or a verifier key differs from `deployments/mainnet.json`; mainnet only; it stays until a build with the chain's values as its pins is deployed: `authority-watch.ts`), `fork-mismatch`, `anchoring-failing`, `sync-stalled`, `not-synced` (three hours after start), `fuel-low` (under `ALERT_DUST_LOW_DUST`, or under `ALERT_FUEL_RUNWAY_DAYS` days left at the rate DUST has been falling; then also `fuelRunwayDays`, whole days, when known). Codes only otherwise (`alerts.ts`, `fuel.ts`) |
| `GET /sponsor/challenge` | A proof-of-work challenge |
| `POST /sponsor` | `{ tx, ticket, challenge, nonce }` → `{ txId }` or a refusal with a plain reason |
| `GET /health` | `{ ok: true }` |

## The read-only indexer relay (for veilcore.org's check page)

The same relay code also runs on its own, read-only: `node dist/relay-main.js`
(`src/relay-main.ts`). No wallet, no seed, no fees, no anchoring: it only passes the check
page's reads of Midnight (`POST /indexer`, `/indexer/ws`, `GET /health`) to Blockfrost with
the project id kept on the server. `GET /alerts` is for an outside monitor: **200**
`{ ok: true, problems: [] }` when Blockfrost answers with a Midnight block under 10 minutes
old, **503** with `upstream-unreachable` or `upstream-stale` when not (`src/upstream-check.ts`;
one upstream lookup a minute at most, codes only). `/health` only says the relay is running. It is what lets veilcore.org's check page look a
record's date up on Midnight itself; the sponsor can't do that there, because it refuses
mainnet. Its settings are `RELAY_NETWORK`, `BLOCKFROST_PROJECT_ID`, `ALLOWED_ORIGINS` and
`TRUST_PROXY_HOPS` (or, for another provider, `INDEXER_URL` and `INDEXER_WS_URL` in place of the
project id, and the two allowance settings below), and it refuses to start if it sees a seed, a private key, a
maintenance setting or an operator token. How to deploy it and point the site at it
(`VITE_INDEXER_RELAY_URL`): **`docs/check-on-chain.md`**.

**On a provider with a small allowance**, set the first two of these, on the relay and, if the sponsor
reads through the same provider, on the sponsor (whose own `/indexer` route is the same code).
Not set: each visitor is limited as always and nothing else is counted.

| Variable | What to put |
|---|---|
| `RELAY_UPSTREAM_PER_MINUTE` | How many requests a minute the relay may use. The relay stops 5% short of it. |
| `RELAY_UPSTREAM_SOCKETS` | How many sockets it may hold open to the provider. It keeps one of them free when there are four or more. |
| `RELAY_UPSTREAM_EVENTS` | `counted` (also when not set): the plan counts every event it pushes as a request. `separate`: pushed events have a limit of their own, so the relay doesn't count them. |

- One visitor (one network address block) gets at most a quarter of the requests and a third of
  the sockets, so one busy visitor can't leave the others with nothing.
- A visitor over their share gets 429; when the whole allowance is used up, 503. Both carry
  `Retry-After` and say how many seconds. A socket ends with 1013, "Try again later.", after which
  the libraries on the page dial again.
- With these set, a socket on which nothing was asked or pushed for two minutes is closed, and when
  all are taken a visitor with fewer gets one from the visitor who holds the most.
- With addresses from settings, the provider's own "try again later" (429, 503, a socket closed
  with 1008) is passed on the same way, and after a 429 the relay leaves the provider alone for as
  long as it asked. On Blockfrost those answers are handled as before.
- Give the relay a key of its own, not the sponsor's: on one key, busy check pages would slow the
  sponsor's wallet.

Optional, and off unless set: `CARDANO_BLOCKFROST_PROJECT_ID`, a Blockfrost **Cardano**
project (mainnet beside Midnight mainnet, preprod otherwise; never the Midnight project's
id). It adds one read, `GET /cardano/tx/<hash>` (`src/cardano-relay.ts`), which the site uses
to check a royalty paid in a stablecoin on Cardano (`VITE_CARDANO_RELAY_URL=<relay>/cardano`,
**`docs/royalty-pay.md`**). The answer is rebuilt in one fixed shape; 30 lookups a minute per
client.

## Settings (environment variables)

Required:

| Variable | What to put |
|---|---|
| `SPONSOR_SEED` | The sponsor wallet's 64-character hex seed. A wallet made only for this. |
| `SPONSOR_FORBIDDEN_ADDRESSES` | The deployer wallet's addresses (`mn_addr_preprod1…` and `mn_dust_preprod1…`), comma-separated. The service refuses to start if its own wallet is one of them. |
| `VEILCORE_CONTRACT_ADDRESS` | The demo contract's address on preprod (64 hex characters). |
| `VEILCORE_CLAIMS_ADDRESS` | Optional. The claims contract's address (64 hex characters). When set, the sponsor also pays for `proveRange`, `proveValue`, `proveAttested`, `proveDistinct` and `proveUnchanged` on that contract, and nothing else there (`policy.ts` `CLAIMS_CIRCUITS`). On mainnet only VeilCore's pinned claims contract (`MAINNET_CLAIMS`, on since 2 Nov 2026; docs/claims-screen.md). `/sponsor/status` says `claims`, and lists the claims circuits it pays for in `claimsCircuits` (the site deploys refuse a build with the two-record claims switched on unless both are listed: `scripts/two-record-claims.mjs`). |
| `PROOF_SERVER_URL` | The proof server this service uses for its own fee payments and for `anchorBatch` (see step 4 below). Nothing secret of a visitor's is ever sent to it, but it does see the sponsor wallet's DUST secret key: on mainnet only a `*.railway.internal` address, `localhost` or https is accepted (`config.ts` `proofServerRefusal`). |
| `STATE_DIR` | Where the Railway volume is mounted, e.g. `/data`. Holds sync progress, the day's budget and the anchoring attempt. |
| `ALLOWED_ORIGINS` | `https://veilcore.org,https://www.veilcore.org` (the default) |
| `BLOCKFROST_PROJECT_ID` | On preprod: your Blockfrost **Midnight Preprod** project id (Midnight runs no public preprod indexer or node since 9 October 2026). Kept out of the service's logs. Not needed if you set all three of `INDEXER_URL`, `INDEXER_WS_URL`, `NODE_WS_URL`. |

For the anchoring job (it stays off without these two):

| Variable | What to put |
|---|---|
| `REGISTRY_URL` | A registry whose `VEILCORE_ANCHOR_NETWORK` and `VEILCORE_ANCHOR_CONTRACT` are this service's network and contract. On preprod: a preprod registry, never the production one (refused). |
| `REGISTRY_OPERATOR_TOKEN` | The same value as `VEILCORE_OPERATOR_TOKEN` on the registry service |

Optional, with defaults: `SPONSOR_NETWORK` (preprod), `MAX_FEE_DUST` (5),
`DAILY_BUDGET_DUST` (50), `ANCHOR_RESERVE_DUST` (a fifth of the daily budget), `POW_DIFFICULTY` (18), `QUEUE_DEPTH` (20),
`LIMIT_PER_NETWORK_HOUR` (30), `LIMIT_PER_NETWORK_DAY` (60), `LIMIT_REQUESTS_PER_MINUTE` (30),
`LIMIT_PER_BROWSER_DAY` (each call's allowance per browser in 24 hours, as `circuit=number`
pairs that replace the defaults, e.g. `anchor=20,pairDna=5`; an unknown name or 0 is refused),
`POW_EASY_PER_NETWORK_HOUR` (10; 0 turns the rising work off), `POW_MAX_DIFFICULTY`
(`POW_DIFFICULTY` + 4),
`ANCHOR_EVERY_MINUTES` (60), `ANCHOR_AT_PENDING` (25), `ANCHORER_ENABLED` (set `0` to
turn the job off), `TRUST_PROXY_HOPS` (1 on Railway), `INDEXER_URL`, `INDEXER_WS_URL`,
`NODE_WS_URL` (on mainnet: "Mainnet endpoints of your own", below), `POW_SECRET`, `VEILCORE_ARTIFACTS_DIR`, `SPONSOR_STATUS_TOKEN` (at least 32
characters, e.g. 64 random hex; without it `/sponsor/status` only has the public view).
`ALERT_DUST_LOW_DUST` (50): below this much DUST, `/sponsor/alerts` reports `fuel-low`.
`ALERT_FUEL_RUNWAY_DAYS` (7; 0 turns it off): fewer days of DUST than this left, at the rate the
balance fell over the readings kept (up to a week, at least six hours, `src/fuel.ts`), is
`fuel-low` too.

`TRUST_PROXY_HOPS` must be the real number of proxies in front. A request to
`/sponsor` or `/sponsor/challenge` with fewer `X-Forwarded-For` entries than that is
refused (and logged once), rather than counted against the proxy's own address.

**Never** set anything holding the maintenance key or its password here
(`VEILCORE_PRIVATE_STATE_PASSWORD` or any variable named like `*MAINTENANCE*`,
`*SIGNING_KEY*`, `*AUTHORITY*`). The service refuses to start if one is present, and it
also refuses if the seed you gave it is the contract's maintenance key.

### Mainnet endpoints of your own

On mainnet the sponsor reads the chain through Blockfrost (`BLOCKFROST_PROJECT_ID`) unless
all three of `INDEXER_URL`, `INDEXER_WS_URL` and `NODE_WS_URL` are set. Until December 2026
it refused those three on mainnet, so that a test network's address or a mistyped one could
never be what the mainnet wallet syncs from. Blockfrost is closing, so they are accepted now,
with the same protection kept another way (`src/config.ts`, `src/endpoint-check.ts`):

| Variable | What to put |
|---|---|
| `INDEXER_URL` | The indexer's GraphQL address. `https://` only. |
| `INDEXER_WS_URL` | The indexer's websocket address. `wss://` only, on the same host as `INDEXER_URL`. |
| `NODE_WS_URL` | The node's RPC websocket address. `wss://` only. |
| `MAINNET_ENDPOINT_HOSTS` | The host names of those three, comma-separated, typed separately (`indexer.example.org,rpc.example.org`). An address whose host is not listed is refused. Set alone it changes nothing. If the provider takes its key as the first part of the host name (`<key>.mainnet.indexer.example.org`), write `*` for that part (`*.mainnet.indexer.example.org`): it stands for exactly one part, at least three must follow it, and the key is then not in this setting. |
| `VEILCORE_MIDNIGHT_WS_COMPRESSION` | Optional, any network. `off`: offer the indexer the plain websocket protocol only, as is always done for Blockfrost (`src/ws-diagnostics.ts`); for a provider whose socket closes with 1011 right after opening. `on`: the library's own offer, even to Blockfrost. Not set: plain to Blockfrost only. The command-line tools read the same name. |

- All three addresses, or none: one or two is refused.
- A host **or path** that names a test network (`preprod`, `preview`, `testnet`) or
  `localhost` is refused.
- A key in an address (a query value, a password, a path part that looks like a key, a part of
  the host name) is kept out of the logs, crash reports included, in every form it can be printed in (as written, decoded, percent-encoded,
  without base64 padding).
- Messages name the setting, never the host or the address.
- **Before the wallet is built all three endpoints are asked whether they are mainnet**:
  - `INDEXER_URL`: its latest block is past VeilCore's newest mainnet deployment and under 30
    minutes old; it has the transaction that deployed each VeilCore contract, in the block on
    record; each contract carries every verifier key on record (`src/mainnet-pins.ts`, a copy
    of `deployments/mainnet.json`);
  - `INDEXER_WS_URL` (the socket the wallet syncs from): the same block as `INDEXER_URL` at a
    recent height, and each contract's first action is its deployment, in the same block;
  - `NODE_WS_URL`: the same block as the indexer at a recent height, and the same first block.
  
  Any wrong answer, or no answer within 20 seconds, and the sponsor stops, saying which.
  Only a provider's limit for the minute being used up is waited out (a minute, three times at most).
- `/sponsor/status` then says `"endpoints": "settings"`. On Blockfrost that line is absent.
- To go back to Blockfrost, remove the three addresses.

**The sponsor will not start while the endpoints fail the check.** That includes an indexer
more than 30 minutes behind: a crash or restart during a provider's outage keeps it down,
restarting, until the provider catches up or the three addresses are removed. That is on
purpose: it does not sync its wallet from a chain it cannot vouch for. Records are still
saved, and dated by Bitcoin and the timestamp services, meanwhile (`docs/ops/reliability.md`).

To ask the same questions from your own machine first, with no wallet and no deploy: from
the repo root on the Mac (where `npm run stage -w sponsor` works),
`npm run check-endpoints -w sponsor`. It reads the same variables from the environment (put
them there with `read -s`, never on the command line). With `BLOCKFROST_PROJECT_ID` alone it
checks today's endpoints.

The check is against the wrong network and the wrong address. An endpoint that copies mainnet
faithfully and lies later would pass it: it is not a second source.

**Will the saved sync progress still fit?** The wallet's saved place is a number in the
indexer's own list of events, and each indexer numbers its own list. With the new addresses set as
above, and `BLOCKFROST_PROJECT_ID` (or `OLD_INDEXER_URL` and `OLD_INDEXER_WS_URL`) for the one
used until now,

`npm run check-endpoints -w sponsor -- --saved-progress`

also compares the two: the numbers and contents of DUST events and shielded events at five places
from the start right up to the newest, and the numbers of transactions in three blocks, the newest one
that has any among them. It only reads, and
waits a minute whenever a provider's limit is used up. It ends with one of:
- `SAVED PROGRESS: PASS`: the sponsor can be moved by its settings and carries on from its saved
  place, with `SPONSOR_CARRY_PROGRESS=1`. Not a guarantee: places are samples, and a provider may run
  several indexers behind one address that number differently. The newest stretch is read five times,
  each on a new connection, to make that unlikely.
- `SAVED PROGRESS: FAIL`: it has to sync from the start, which it does by itself.
- `SAVED PROGRESS: NOT CHECKED`: something could not be compared. Not a pass.

It refuses to compare a provider with itself.

**Saved progress belongs to one indexer.** In `STATE_DIR` each indexer has a file of its own (named by
a hash of its host, without the key). Blockfrost's and Midnight's own keep the name there always was,
so an older build put back finds it, and no other provider's sponsor writes to it: going back carries
on from where that provider's progress was left. Progress saved before this was noted keeps working.

| Variable | What to put |
|---|---|
| `SPONSOR_CARRY_PROGRESS` | `1`, only after `SAVED PROGRESS: PASS`: a new indexer with no progress of its own yet starts from a copy of the old one's. Not set, it syncs from the start. |

**When a sync stands still for 30 minutes** the sponsor asks the indexer, for each part that is not
finished (DUST, shielded, unshielded), whether the saved place is to blame: the indexer delivers something
later, or the place is past the end of its list while it follows the chain. Only if so three times in a
row over ten minutes, and the wallet still applies nothing, is the saved progress set aside (renamed,
kept) and the sync started again. If the provider has gone quiet, has fallen behind or is at its
limit, the progress is kept and `/sponsor/alerts` says `sync-stalled`. Setting it aside by hand:
[outages.md](../docs/ops/outages.md), "Sponsor".

### A second sponsor that only syncs

**Not part of the plan for the switch** (own-midnight-endpoints.md, part 7, "Why not a second
sponsor"): one sponsor with a planned pause is simpler and safer. This is for when a sync would take
days.

A sync from the start takes hours, or days on a small allowance
([docs/ops/own-midnight-endpoints.md](../docs/ops/own-midnight-endpoints.md)). A second sponsor can
do it while the first one keeps working:

| Variable | What to put |
|---|---|
| `SPONSOR_SYNC_ONLY` | `1`: only follow the chain with the wallet and save progress. Off unless it is exactly `1`; any other value, or a name like it, is refused. |
| `SPONSOR_TAKE_OVER` | Only to make a synced sync-only sponsor's `STATE_DIR` a paying one: the 12-character code from its log. |

- **It cannot pay, prove, sign, send, seal or date anything, or touch NIGHT or a DUST registration.**
  Its wallet is built with a sender and a prover that refuse everything, and the jobs, the budget and
  the paying routes are never made (`src/sync-only.ts`). It refuses to start with
  `REGISTRY_OPERATOR_TOKEN` set, and needs no proof server.
- Its own service, made as a new empty one (**never with Railway's Duplicate**), with its own volume.
  **Add `SPONSOR_SYNC_ONLY=1` before the seed**, and give the seed as a Railway reference, never by
  copying it: `SPONSOR_SEED=${{veilcore-sponsor-mainnet.SPONSOR_SEED}}`.
- `/sponsor/status` says `"syncOnly": true` and, under `syncProgress`, how far each part is. A site
  deploy refuses a sponsor in this mode. `/sponsor/alerts` only reports `sync-stalled`, and its saved
  progress is never set aside.

**One paying sponsor per wallet.** Two would spend the same coins, each with its own daily budget.
`STATE_DIR` remembers what it is for (`instance.json`, `src/instance-role.ts`):
- a folder a sync-only sponsor filled does not start paying when `SPONSOR_SYNC_ONLY` is removed. It
  stops, says to stop the other sponsor first, and gives a code for `SPONSOR_TAKE_OVER`. The code
  is for that folder alone, so the setting copied to another service does nothing there;
- on mainnet an empty folder is refused the same way, whatever the provider: that is what a copy of
  the running service looks like (Railway's Duplicate), or a second one with the setting forgotten.
  A first sponsor for a new wallet needs the code once too. If a sponsor that has run before says
  this, its volume is not attached: attach it, and don't use the code;
- a folder synced on one provider is not taken over by a sponsor set to another;
- a sync-only sponsor refuses a folder a paying one has used.

It cannot see a sponsor running somewhere else: stopping the other one is up to the operator.

**The change-over, if you do use one** (the volume swap has not been tried by us on Railway):
1. Both deployed from the same code, the second `"synced": true`, both on the same provider's addresses.
2. **Seconds before stopping the first, not minutes**, look at its detailed status:
   `printf 'Status token? '; read -rs T; echo; curl -s -H "x-operator-token: $T" https://<sponsor>/sponsor/status; unset T`.
   There must be no `inFlight` in it. If there is, wait and look again: a dating attempt is noted only in that
   sponsor's own volume (`anchor-attempt.json`), and the other one would date the same batch again.
3. Stop the first (Railway: the deployment's three dots, Remove), look at its log once more for an
   `anchoring:` line after your look, and only then
   `railway volume detach --volume <its volume>` and
   `railway volume attach --volume <the synced volume> --service <the first service>`, and set
   `SPONSOR_TAKE_OVER` there.
4. Keep the old volume and the second service, stopped, for a week. Undo: swap the volumes back.

### When a verifier key changes

A sponsor on endpoints of its own checks VeilCore's verifier keys at every start. A
maintenance update that replaces a key would otherwise keep it from restarting until a build
with the new pins is out. So, in this order:

1. Add an entry to `MAINNET_KEY_CHANGEOVERS` in `src/mainnet-pins.ts`: the contract, the
   circuit, the new key's SHA-256 (or `null` to let a pinned circuit's key be removed), `from`
   (today) and `until` (at most 14 days after `from`). Deploy the sponsor. Inside that window
   it accepts the old key or the new one.
2. Make the maintenance update on chain (`docs/maintenance-policy.md`).
3. In one pull request: the new hash in `deployments/mainnet.json` and in the pins, the
   changeover entry removed. Deploy the sponsor again before `until`.

The limits are enforced in code (`src/endpoint-check.ts`, `changeoverProblems`), not only
here. An entry is refused when its window is longer than 14 days, when it ends more than 14
days from now, when it runs backwards or its dates are not real days, when its contract is not
pinned, when its hash is not 64 hex or is already the pin, or when it is `null` for a circuit
that is not pinned now. A refused entry is never skipped quietly:
- with endpoints of its own, the sponsor does not start, and the log names each entry and why;
- on Blockfrost the list is unused, so the sponsor starts and logs the problems as an error;
- the tests (`src/mainnet-pins.test.ts`) fail on any entry that is not allowed, so it cannot
  be merged.

An entry whose window is over is simply no longer accepted. If the key changed on chain and the
pins were not updated by then, the sponsor on its own endpoints refuses to restart.

Any maintenance update, planned or not, raises `authority-changed` on `/sponsor/alerts`
(`src/authority-watch.ts`): every ten minutes, on Blockfrost too, the sponsor compares each
contract in `MAINNET_AUTHORITY_WATCH` with its record, the authority counter
(`maintenanceAuthority.counter` in `deployments/mainnet.json`) and every verifier key. A planned
update therefore sets off the alarm between step 2 and step 3; that is expected. Step 3 is also
how the alarm is cleared: the pull request puts the chain's new counter (and keys) in
`deployments/mainnet.json` and `src/mainnet-pins.ts`, and the deploy of that build drops the
alert. Nothing else clears it, not a restart and not a key put back: the counter never goes
down, and the alert is kept in `STATE_DIR` (`authority-alert.json`). A difference raises the
alert only once two reads in a row show it (twenty minutes at most), so one bad indexer answer
doesn't. Watched today: v1's main contract and the retired v1 claims contract. Contract
version 2 needs a Ledger 9 reader for its state first (as `scripts/verify-deployment.mjs`
`v2Facts` has), then its entry in `MAINNET_AUTHORITY_WATCH`.

On Blockfrost (none of the three addresses set), the start-up endpoint check does not run, and
`MAINNET_KEY_CHANGEOVERS` is unused. The ten-minute `authority-changed` check above does run there.

## Setting it up on preprod (for the operator)

**Use `docs/log/no-wallet-preprod-run.md`.** It replaces the steps below, which pointed the
anchoring job at the production registry: a preprod sponsor must use a preprod registry
(the job now refuses any registry that does not publish this network and contract at
`/.well-known/veilcore-registry`). The steps are kept for reference.

Do these in order. Each one says how you know it worked.

**1. Build the contract with its keys (on your Mac).**
`cd contract && npm run compact`. This takes a while the first time; it downloads public
parameters. It worked when `contract/src/managed/veilcore/keys/` has files in it.

**2. No longer possible: deploying a demo contract on preprod.** Preprod moved to Midnight's
Ledger 9 on 9 November 2026, and a contract built with Compact 0.31.1 can't be deployed there
(docs/test-site.md). Use VeilCore's practice contract instead, `deployments/preprod.json`: main
`72fe33436d424fcf247919c8e2f0de224175cc55061739be0ebffb2d650f2f73`, claims
`29d3ea80e121518f8fd8bd72533d856cf29cdbddbda1b6f322a661aa4f2484b6`. (This step used to deploy
one with `cd bboard-cli && npm run preprod-remote`, then Deploy.)

**3. Make the sponsor wallet** (a new wallet, only for this):
run `npm run preprod-remote` in `bboard-cli`, and choose **1 (create a new wallet)**. (The
operator tool starts the Ledger 9 proof server for preprod since 23 November 2026; before that it
started 8.1.3, which cannot prove for preprod after its fork. Making a wallet and receiving tNIGHT
don't prove anything. A wallet made in a
Midnight wallet app works too: `npm run seed-from-phrase -w sponsor -- preprod`.)
- It shows the new seed once. Save it in your password manager as "VeilCore sponsor seed".
- It prints "Using unshielded address: mn_addr_preprod1…". Copy that address.
- Go to the preprod faucet (https://midnight-tmnight-preprod.nethermind.dev/), paste the
  address, request tNIGHT.
- Wait in the tool. When the tNIGHT arrives it registers it for DUST by itself and prints
  a DUST balance. When it shows the main menu, choose exit.

Also note your deployer wallet's two addresses: run the tool with the deployer wallet
(option 2 or 3) and copy "Using unshielded address: …" and "This wallet's DUST address: …".
Those go in `SPONSOR_FORBIDDEN_ADDRESSES`.

**Midnight's Ledger 9 fork (mainnet, 6 November 2026).** A proof server serves one ledger. The
mainnet sponsor needs proof server 9.0.1 (there is no 9.0.0 image): its own Railway service,
`proof-server-ledger9`, set up as below with
`midnightntwrk/proof-server@sha256:90e36a14f92c2004127f0ed1cfd6ee89d770cf1f6e9cd7f02026ffd4ecb42f37` (from Midnight's release notes, tag
`proof-server-9.0.1`; Railway refuses a tag and a digest together; if it refuses the digest form,
use `midnightntwrk/proof-server:9.0.1`). Create it inside the existing project and environment
(veilcore-api / production), not with Railway's "New project", or the sponsor can't reach it.
Preprod moved to Ledger 9 on 9 November 2026, so a preprod sponsor needs a 9.0.1 proof server
too, set up the same way. Set the mainnet sponsor's
`PROOF_SERVER_URL` to `http://proof-server-ledger9.railway.internal:6300`. The sponsor itself
reads and pays for transactions of either ledger (`src/policy.ts`).

**4. On Railway, add a proof server** in the same project: New → Docker Image →
`midnightntwrk/proof-server@sha256:0f4ab0716985eaebbe55a970348f52ff05ffd8a96631ed7232bd0c4ba02c115c` (8.1.3, Midnight's 2 October security patch; the digest is
from Midnight's signed build manifest). Railway refuses a tag and a digest together; if it
refuses the digest form too, use `midnightntwrk/proof-server:8.1.3` and never click its
"upgrade" offers without checking Midnight's support matrix first. Start command
`midnight-proof-server -v`, name it `proof-server`. Don't give it a public domain. Its
private address is `http://proof-server.railway.internal:6300`.

**5. Stage the sponsor** (on your Mac, from the repo root):
`npm run stage -w sponsor`. It builds the service and makes a folder next to the repo,
`veilcore-sponsor-deploy`, with the service, the compiled contract and a lockfile made
from the repo's own `package-lock.json`, so the deploy installs exactly the versions the
tests ran against. (The compiled contract is not in git, which is why this step exists.)
It worked when it prints "Staged …" and the next command. If it says "Staging FAILED", it
removed the folder; read the reason (for example a package version that is not in the
repo lockfile) and fix that first. Never deploy an older staged folder instead.

**6. Create the sponsor service on Railway:** New → Empty Service, name it
`veilcore-sponsor`. Then:
- Variables: add every required one from the table above, plus the two for the anchoring
  job. `PROOF_SERVER_URL=http://proof-server.railway.internal:6300`, `STATE_DIR=/data`.
- Volume: add one, mounted at `/data`.
- Networking: generate a public domain. Copy it (e.g.
  `https://veilcore-sponsor-production.up.railway.app`).
- Deploy from your Mac: `railway link` (choose the project and `veilcore-sponsor`), then
  the command step 5 printed:
  `railway up ../veilcore-sponsor-deploy --path-as-root --service veilcore-sponsor`.

It worked when the deploy log shows `sponsor wallet` with your sponsor addresses, then
`listening`, and opening `<domain>/sponsor/status` shows `"synced": true` (the first sync
can take a long time; it resumes from the volume after that).

The first line, `sponsor build`, names the wallet SDK, ledger and midnight-js versions it is
running and the Railway deployment id, so the log alone says which build is live. Before it
sends a visitor's call, the sponsor runs the ledger's own check on it (`src/preflight.ts`).
A call that pays less than its fee (error 138) is not sent and logs
`sponsor: the network would refuse this; not sent`. Any other refusal by the check logs
`sponsor: the ledger check would refuse this; sent anyway` and the call is sent: the network
decides. A refusal after sending logs `sponsor: the network refused this`. Each line gives the
call, the fee, the DUST spends and the ledger's or node's reason (for error 138, the exact
shortfall).

If the log says it cannot reach the proof server: Railway's private network may need the
proof server to listen on IPv6. **On a test network only**, you can give the proof server a
public domain instead and set `PROOF_SERVER_URL` to it (the proof server then also takes
requests from strangers; on a test network that only costs CPU). **Never on mainnet**: the
proof server sees the sponsor wallet's DUST secret key, so a mainnet sponsor refuses to start
unless `PROOF_SERVER_URL` is a `*.railway.internal` address, `localhost`, or https. On mainnet,
fix the private network instead: check the proof server is in the same Railway project and
environment as the sponsor (docs/mainnet-sponsor.md, "What went wrong on 8 November").

**7. First anchoring run.** Seal a record on the site (any record), then wait. Within an
hour (or set `ANCHOR_EVERY_MINUTES=5` for the first test) the log shows
`anchoring: anchored B-… in …`. Open that record's page: Settlement shows "Anchored on
Midnight preprod (test network)". This is the first `anchorBatch` ever run on preprod.
The log line `anchoring: recorded` shows `paidFeesSpecks`, the fee it cost (10^15 SPECKs
is one DUST).

**8. Turn the site on** (only after 7 works): build and deploy the site with
`VITE_REAL_CHAIN=1`, `VITE_REAL_CHAIN_CONTRACT_ADDRESS=<contract from step 2>` and
`VITE_SPONSOR_URL=<sponsor domain from step 6>` exported in the same terminal, after
running `node bboard-ui/scripts/fetch-params.mjs` once. The security policy picks the
sponsor and the indexer up from the same variables. Then on a laptop: log a cultivar,
make the record keys, download the backup, anchor. Then on a phone. Note how long
"Proving on your device" takes on each; that decides whether phones are supported.

**9. Set the real limits** from what you saw: the fee of each call (explorer) times 2 is
`MAX_FEE_DUST`; keep `DAILY_BUDGET_DUST` well under what the wallet's tNIGHT generates in
a day. The budget covers the anchoring job's fees too.

## Running the tests

`npm test -w sponsor` (no network needed). `npm run typecheck -w sponsor`.

`src/test-provider.ts` stands in for a hosted provider with a small allowance: its key in the host
name, requests counted per minute (pushed events too), sockets closed with 1008. It serves real
Ledger 9 DUST events, so the real wallet syncs from it. How long a sync takes at a given allowance:
`MEASURE_SYNC=1200:20000 npx vitest run src/provider-sync.test.ts -t measure` (requests a minute, then
events, and on a paid plan pushed events a second: `1200:20000:500`; run it in `sponsor/`).

## Why the code looks the way it does

It uses Midnight's own wallet and ledger APIs: `balanceFinalizedTransaction` with
`tokenKindsToBalance: ['dust']` adds a separate fee transaction and merges it with the
visitor's sealed one, and a merge refuses a second contract call, so the visitor's call
cannot be altered. See `docs/` and the design notes for the reasoning.
