# Getting VeilCore off Blockfrost

The plan of Sunday 13 December 2026, **updated on Friday 1 January 2027** (the next section;
where it and a later part differ, it is the one to follow). It replaces the plan written on
2 December, which was never merged.

## Update, 1 January 2027

**We have not moved.** veilcore.org and test.veilcore.org still reach Midnight through Blockfrost.
We have opened no account with another provider and run nothing against one. We still plan as if
Blockfrost's Midnight mainnet ends on 31 January 2027; no date for it has been published.

**What is new: a hosted Midnight indexer and node with public documentation**, for mainnet and
preprod: Demeter [18]. This is from a copy of its page taken on 31 December 2026, 22:06 UTC, read
several times on 1 January 2027. **An earlier copy, read the day before, said something else about
paid plans (every pushed event counted as a request) and about message sizes (64 KiB).** Pages like
this change: read it again on the day. None of it is tested.

| | Free | Flexible | Pro I | Pro II |
|---|---|---|---|---|
| Requests a minute | 300 | 1,200 | 3,000 | 6,000 |
| Requests a day | 432,000 | 1,728,000 | 4,320,000 | 8,640,000 |
| Pushed events a second (indexer) | among the requests | 500 | 1,500 | 3,000 |
| Pushed events a day (indexer) | among the requests | 7,500,000 | 18,000,000 | 37,000,000 |
| Open connections | 5 | 10 | 25 | 50 |
| Least a month, for each key | $0 | $0 | $50 | $150 |
| For 100,000 units | $0 | $0.30 | $0.26 | $0.23 |

In its own words (each a short piece of a sentence on the page, as a page-reading tool gave it to us;
we could not open the page itself from where this was written):

- The key: "Each port has its own API key, valid only on its own endpoint for that port's network".
  It goes in a `dmtr-api-key` header or as the first part of the host name. The wallet can't send a
  header; the host name works, and our tools now hide a key there.
- Paid plans, indexer: "pushed subscription events have their own per-second event speed and daily
  event cap"; "Events faster than the per-second speed slow the stream and the WebSocket stays open";
  "passing the daily event cap delivers that event and closes the WebSocket with code 1008".
- Free: "pushed subscription results share the request limits"; "If a pushed result passes the
  limit, it is delivered and the WebSocket is then closed with close code 1008". The node's address
  works this way on every plan.
- Cost: "each delivered event still counts as 1 request unit toward usage and billing"; "each port
  pays the greater of its usage and its minimum fee for the month".
- The node: "at most 512 KiB per HTTP request or WebSocket message"; batches are refused. VeilCore's
  largest mainnet transactions so far are 9,452 bytes for a call and 20,577 for a deploy. Sent as
  text they are twice that, so they fit, under the 64 KiB of the earlier copy too.
- Free has a condition (its free-tier page): "enroll the project in the free-tier program within 30
  days of creating it", or its addresses are suspended.
- Midnight there is "in beta, with no SLA yet".
- Switched off: `connect`, `disconnect`, `shieldedTransactions`. Nothing of ours uses them (part 3).

**Does the wallet's saved place carry over?** The place is a number in the indexer's own list, and
each indexer numbers its own. If two number alike, the sponsor carries on; if not, its wallet reads
the chain again. On 1 January 2027 that was **about 4.24 million events** (our own count through the public
relay, block 4,116,487; DUST and shielded events share one numbering, and nearly all are DUST). It grows by
45,000 to 57,000 a day, so about **5.6 to 5.95 million by 31 January**. `npm run check-endpoints -w sponsor -- --saved-progress` answers it, reading
only.

**How long a sync from the start takes, and what it costs.** Measured with the sponsor's real wallet
and real Ledger 9 events, against a stand-in that keeps the limits above, on one two-core computer
with no network in between:

| Plan | Measured | On 1 January (4.24 million) | By 31 January (5.6 to 5.95 million) |
|---|---|---|---|
| Free | 1,411 events in 8 minutes at 300 a minute: about 140 a minute, cut off and resumed five times | about 4 weeks, because the chain grows meanwhile. $0 | not in time |
| Flexible | 135 to 163 events a second in our runs (the longest: 30,000 events), never cut off | **7 to 9 hours**, about $13 | **9.5 to 12 hours**, about $17 to $18 |
| Pro I, Pro II | not run: the wallet, not the plan, sets the pace | no faster; about $11 or $10, within the month's $50 or $150 | the same, about $15 or $14 |

On a paid plan the wallet's own pace decides, so a dearer plan does not help: **Flexible is the one to
take.** On Free it is cut off again and again and waits up to two minutes each time (wallet SDK
2.0.1, its own rule). These are short runs, not a full sync, and had no real network in between.
Railway's machine may be slower or faster than ours. Each week of waiting adds about an hour.

**After the sync: what it costs each month.** Estimates, not measured:

| | Flexible | Free |
|---|---|---|
| The sponsor's events, about 1.6 million a month | about $5 | $0 |
| New blocks (one every six seconds or so), for each connection told of them | about $1.30 | $0 |
| Check pages through the relay | small: a few requests each | $0 |
| **Together** | **about $5 to $10 a month** | **$0** |

The page names no spending cap: look at the console's usage page after the first day and the first
week.

**Can it sync on Flexible and then go back to Free?** Probably, and it would fit: kept up to date, the
sponsor needs about 40 of Free's 300 requests a minute and about 54,000 of its 432,000 a day. The provider's
pages say "Changing a port's plan never changes its endpoint" and that a change "takes effect at once". They
do not say that going down to Free is allowed, whether the key stays the same, or how that month is billed.
What is worse on Free: catching up after a day's outage takes about nine hours instead of minutes,
there are five connections at most, and the project must be enrolled within 30 days of being made. So:
**stay on Flexible for the first week**, look at the real bill, then decide. Before
changing the plan, set the variables of step 4 and step 6 to their Free numbers.

**What was built for the move** (one pull request; none of it is deployed). With no setting changed
everything works as before, but for the first two, which are on for every sponsor on purpose:

- the sponsor keeps its saved progress in one file for each indexer, so going back to the old
  provider is real, and no longer throws good progress away when a provider goes quiet for 30
  minutes: only when the provider shows that the saved place is no use (later events keep coming and none
  can be applied, or the place is past the end of its list);
- a guard against two paying sponsors on one wallet: on mainnet a sponsor on an empty volume stops and
  asks first. A copy of the running one made with Railway's Duplicate looks exactly like that;
- `SPONSOR_SYNC_ONLY`, a second sponsor that only syncs. Built, and not needed for the plan below
  (part 7, "Why not a second sponsor");
- the relay stays inside a small allowance, no visitor can use it all up, and "try again later"
  reaches the page as that ([sponsor/README.md](../../sponsor/README.md), "The read-only indexer
  relay");
- the saved-progress check above;
- a key in a host name is hidden in everything the sponsor, the relay and the command-line tools
  print, crash reports included, and `MAINNET_ENDPOINT_HOSTS` takes `*` in its place, so the key is
  never typed on a command line.

**What the maintainer decides:** whether to use this provider, on which plan, or to wait for the
successor Midnight may name. Flexible has no monthly minimum, but it is a new bill. Part 7 has the steps.

## The plan of 13 December 2026

**What is live and what is not.** Today veilcore.org and test.veilcore.org reach Midnight
through Blockfrost, as they have since Midnight closed its own endpoints (mainnet on
30 September 2026, preprod on 9 October 2026). Nothing in this plan is deployed. No machine
has been created or rented. The only parts that exist are code changes that let each service
take another provider's addresses from settings; they are merged and listed in part 5. Sources
are numbered in square brackets and listed at the end.

## 1. The bottom line

1. **Confirmed: Blockfrost is closing.** Its notice of 1 December 2026 gives these dates:
   Cardano preview 15 December 2026, Cardano preprod 30 December 2026, Cardano mainnet
   31 January 2027, accounts and data deleted by 31 March 2027. It has taken no new accounts
   since 1 December 2026 [1].
2. **Not known: when Blockfrost's Midnight endpoints close, and who serves Midnight next.** As
   of 13 December 2026 neither Blockfrost nor Midnight has said. The notice does not mention
   Midnight [1], and a news report of 2 December says the same [2]. Midnight's own pages, updated on 11 and 12 December, still name Blockfrost as
   the only provider for mainnet and preprod and say nothing about it closing [3][4][5]. **We
   plan as if Midnight preprod ends on 30 December 2026 and Midnight mainnet ends on
   31 January 2027.**
3. **No hosted replacement exists today** (13 December; one is documented since, see the update
   above). VeilCore needs a Midnight *indexer* as well as a
   node. As of 13 December 2026 we found no hosted Midnight mainnet indexer other than
   Blockfrost's. One provider sells Midnight mainnet node access but no indexer [6][7].
   Another's page still describes a test network only [8]. One Cardano provider has started
   work on a Midnight indexer, in public, but has announced nothing (part 3).
4. **The plan, in this order:**
   1. **Until about Sunday 3 January 2027: wait for a hosted replacement.** If one appears,
      moving to it is a change of settings (part 3).
   2. **If nothing exists by then: run our own node and indexer as a bridge**, on a cloud
      virtual machine on startup-programme credits. About three weeks from creating
      the machine to a working endpoint (part 4).
   3. **If Midnight access stops before either is ready: nothing is lost.** Records still
      save and still get their Bitcoin and timestamp-service dates, and the Midnight date
      catches up later, oldest first. This needs nothing new. What stops meanwhile is in part 2.
5. **We are not renting a dedicated server.** The plan of 2 December recommended one. The
   maintainer decided against it for now, on 13 December 2026.
6. **The code is mostly ready.** The sponsor, the relay and the command-line tools can each be
   pointed at any provider by settings (pull requests #298 and #299, merged 3 December 2026).
   What is missing is somewhere to point them.

One thing changed already: anywhere we tell someone else to "get a free Blockfrost project id"
is advice they can no longer follow. Our existing project ids keep working until each network
closes. **Do not delete a Blockfrost project or its id: it cannot be made again.**

## 2. If Midnight access stops and nothing else is ready

This is the fallback, and it needs nothing new. It is how VeilCore already behaves in a Midnight
or Blockfrost outage ([reliability.md](reliability.md)).

**What keeps working**

- Records are saved as now. Nothing a holder has is affected: records stay checkable offline.
- Every batch still gets its Bitcoin date (OpenTimestamps) and its timestamp-service dates.
  The registry does this without Midnight.
- The Midnight date is not lost, only late. Waiting batches are dated on Midnight once access
  is back, oldest first.
- The registry, the site, and check pages and check links all load.

**What stops until access is back**

- **The fee sponsor.** It stops paying network fees and stops dating batches on Midnight. So
  everything a browser sends to Midnight through it stops: proving a key, claims and licences.
- **Confirming on Midnight.** Check pages and check links cannot confirm a date on Midnight
  themselves. They show the registry's report, and say that is what it is.
- **The committee and maintenance tools.** The handover to two of three keys, any maintenance
  update, deploys and `verify:deployment` cannot reach mainnet.
- **`veilcore-run`** cannot start on mainnet or preprod.
- **Partners' own checks through `@veilcore/contracts` with a Blockfrost project id.** A
  check given another indexer's address keeps working.
- **The evidence bundle's `proof/check-on-midnight.mjs`**, for anyone whose only way in is a
  Blockfrost project id. The offline checks in a bundle still work.

So a gap is survivable. It is a reason to do the handover (part 6) while Blockfrost still
works.

## 3. First: a hosted replacement (until about 3 January 2027)

### What is known

- Midnight has announced no successor to Blockfrost. Blockfrost has given no date for its
  Midnight endpoints.
- One Cardano provider has started work on a Midnight indexer. What is public is a fork of the
  official indexer at version 4.4.101 (the version VeilCore's documents expect, with node
  2.1.101), with three wallet operations turned off: `connect`, `disconnect` and
  `shieldedTransactions`. It has announced no service, no address and no date.
- We have run nothing against it. What follows is from reading code on 13 December 2026 [9].

### Would VeilCore work on an indexer with those three operations off?

**Yes, unchanged, as far as the code shows.** No VeilCore code path, and no dependency at the
pinned versions, sends any of the three.

| Who asks the indexer | What it asks for | The three? |
|---|---|---|
| The wallet (sponsor, command-line tools, partner kit, `veilcore-run`): wallet SDK 2.0.1 | Subscriptions `zswapLedgerEvents`, `dustLedgerEvents`, `dustGenerations`, `dustNullifierTransactions`, `unshieldedTransactions`; queries `block`, `transactions`, `dustCommitmentMerkleTreeUpdate` | No. The SDK's indexer client defines the three, but nothing in the SDK uses them. Shielded state is synced from `zswapLedgerEvents` and decrypted on the device, not through a viewing-key session. |
| midnight-js (contract reads and watching for a transaction), public data provider 5.0.1 | Queries `block`, `transactions`, `contractAction`, `contractEvents`; subscriptions `contractActions`, `contractEvents` | No. It sends no mutation at all. |
| VeilCore's own questions (sponsor, relay health, site, checkers, `verify:deployment`) | `block`, `transactions`, `contractAction`, subscription `contractActions` | No. |
| The relay | Passes on any single query or subscription. It refuses every mutation ("Reads only"), so `connect` and `disconnect` never went upstream through it anyway. | No. |

The sponsor waits for all three parts of its wallet (shielded, unshielded, DUST) to finish
syncing. All three sync from operations the fork leaves on. Every document the wallet SDK and
midnight-js can send was also checked against the fork's published schema: all valid.

### The one real condition: the key must ride in the address

The sponsor, the relay, the wallet SDK and midnight-js can only be given addresses. None of
them can send a header. So:

- **A key in the address** (a query value, or a path part): a change of settings, nothing else.
- **A key sent only as a header:** the wallet cannot use it at all. The relay's own requests
  could be changed to send one, but the sponsor's wallet could not.

This is the first thing to find out about any provider.

### Useful to anyone switching provider or running their own

These hold for VeilCore's own switch and for anyone following
[SELF-HOSTING.md](../SELF-HOSTING.md).

- **Version.** Indexer 4.4.101 and node 2.1.101, on Ledger 9, with the indexer read from the
  first block. Check Midnight's compatibility matrix on the day [15].
- **An indexer for wallets does not need `connect`, `disconnect` or `shieldedTransactions`**
  with wallet SDK 2.0.1. It does need the ledger-event subscriptions in the table above.
- **Addresses.** The official indexer serves `/api/v4/graphql` and `/api/v4/graphql/ws`. A
  provider's proxy may put another path in front.
- **Websocket compression.** For any host that is not Blockfrost's, the libraries offer the
  compressed protocol first. The indexer supports it; a proxy in front may not, and then the
  socket closes right after opening. `VEILCORE_MIDNIGHT_WS_COMPRESSION=off` fixes that with no
  code change ([sponsor/README.md](../../sponsor/README.md)).
- **The wallet syncs from the start again** on a new indexer, unless it numbers events as the old
  one did (`npm run check-endpoints -w sponsor -- --saved-progress`). Allow hours for the sponsor,
  or days where pushed events count as requests.
- **Limits.** The sponsor's wallet holds three long-lived subscriptions, and a few more sockets for
  moments. The relay opens one upstream socket for each browser socket, up to
  `RELAY_UPSTREAM_SOCKETS` when that is set. Ask a provider for its limits per key, and whether
  events pushed on a subscription count.
- **A host or path that names another network is refused** by the sponsor and the tools, so a
  mainnet address must not contain `preprod`, `preview` or `testnet`.
- **Check before switching.** `npm run check-endpoints -w sponsor` asks all three endpoints
  whether they are mainnet and carry VeilCore's contracts, with no wallet (part 7, step 3).

### What to ask a provider

1. The exact indexer addresses (HTTP and websocket) and the node's websocket address.
2. Can the key go in the address, for the indexer and the node, HTTP and websocket?
3. Is the indexer version 4.4.101, read from the first block?
4. Does the websocket proxy pass the compressed protocol?
5. The limits per key on requests and on open sockets, and whether pushed events count as requests.
6. The largest message the node takes.

## 4. If nothing exists by 3 January: our own node and indexer, as a bridge

A cloud virtual machine, on startup-programme credits. Not a dedicated server.

**It is a bridge, not a fix.** Credits run out and they expire, and nothing switches off by
itself when they do: the machine and its disk have to be deleted by hand. So the end date of
the credits goes in the calendar on day one, with a usage alert,
and a month before it we decide: a hosted provider if one exists by then, a move, or back to
the fallback in part 2.

Midnight's operator pages are the instructions; follow them, not this summary [11][12].

### What has to run

| Part | Version | Why it is needed |
|---|---|---|
| Cardano node | cardano-node 11.0.1 | Midnight follows Cardano. |
| cardano-db-sync and PostgreSQL | db-sync 13.7.1.0, PostgreSQL 17 | **Required, including for a node that makes no blocks, and it cannot be turned off after the sync.** The Midnight node checks each Midnight block against the Cardano data in that database, connects to it over TLS only, and exits if it cannot connect [12][14]. |
| Midnight node | 2.1.101 | Must run in **archive mode** (`--state-pruning archive --blocks-pruning archive`) for the indexer; a pruned node makes the indexer fail. The mode is fixed when the database is first made [11][12]. |
| Midnight indexer | `midnightntwrk/indexer-standalone` 4.4.101 | One container. Port 8088, with `/ready` for a monitor [11]. |
| A TLS proxy | Any | The sponsor and the relay refuse an address without TLS: only `https://` and `wss://` are accepted. |

**The indexer itself wants a Blockfrost id.** The setting
`APP__INFRA__SPO_NODE__BLOCKFROST_ID` is required and must not be empty. It is for stake-pool
data, which VeilCore does not use, and the indexer's page says to use any non-empty placeholder
when those features are not used [11][17]. What the indexer does once Blockfrost stops
answering is **not known** until tried: give it a placeholder from the start.

**No shortcut round the Cardano side.** An experimental project replaces the Cardano node and
db-sync with a small database, but it reads Cardano through Blockfrost, is tested on preprod
only, and its own page says not to use it for anything of value [16]. No cloud company we
looked at offers a ready-made Midnight or Cardano node; it is built by hand on a plain machine.

### Size

Measured on another operator's running mainnet server on 3 December 2026 (24 cores, mostly
idle; 94 GB memory) [10]. These are one machine's numbers, not a figure Midnight publishes.

| Part | Memory | Disk |
|---|---|---|
| cardano-node | 18 GB | 225 GB |
| cardano-db-sync | 14 GB | |
| its PostgreSQL | 8 to 10 GB | 590 GB |
| Midnight archive node | 6 to 7 GB | 435 GB |
| Indexer | 9 to 14 GB | 45 GB |
| **Total** | **about 60 GB** | **about 1.3 TB** |

So for the bridge machine:

- **Memory: 64 GB is the floor**, with almost nothing spare. Midnight's required database
  tuning assumes about that much [12]. If it runs short, a cloud machine can be made bigger
  with a stop and a start, without a new sync.
- **Disk: 2 TB.** Nothing is cleaned up in this release of the node [14], and no growth rate
  is published. A cloud disk can be made bigger later without stopping, never smaller.
- **Disk speed is the main technical risk.** Midnight's page asks for 60,000 IOPS for a
  Cardano mainnet node [12], which describes a local NVMe drive. A cloud network disk on a
  machine this size gives far less. We expect that to be enough to keep up once synced, and
  the first sync to be slower than on the measured server. If the sync crawls, the fix is a
  faster disk class for the weeks of the sync.
- **No machines that the cloud can stop at any time** ("spot" or "preemptible"): a stop
  mid-sync can mean starting the sync again.

### How long it takes

| Stage | Time | Basis |
|---|---|---|
| Creating the machine, its firewall and its name | 1 to 2 hours | |
| Server software | Half a day | |
| Cardano node, from a Mithril snapshot | Half a day, mostly the download | [12] |
| db-sync | **3 to 6 days** by full sync (our estimate; no current figure is published). Under a day if a db-sync snapshot restores, which is unproven for a Midnight node | [12] |
| Midnight archive node | **3 to 4 days**. 60 hours on the measured server, which has faster disks | [10] |
| Indexer | **7 to 8 days**. Just under a week on the measured server | [10] |
| Checks and the switch | 1 to 2 days | |
| **Total** | **about three weeks** | |

A machine created on Sunday 3 January 2027 is ready about 24 January: one spare week before
31 January. The machine has to stay up, or a sync starts again. We found no snapshot for the
Midnight archive node or the indexer.

### How the relay fronts it

Nothing new faces the public. The browser keeps talking to our relay; the relay already has the
rate limits ([check-on-chain.md](../check-on-chain.md)), the allowed origins and the fixed
error answers.

- On the machine, the indexer, the node's RPC and the database listen on the machine itself
  only (`127.0.0.1`), as Midnight's pages set them up [11]. The node runs with safe RPC
  methods only.
- A reverse proxy on the machine gives them a TLS address and lets in only requests that carry
  a long random key in the address, the same pattern as Blockfrost's project id. Put the key
  in the path or the query, not in the host name (part 8). The relay and sponsor already treat
  such addresses as secrets and keep them out of logs.
- The firewall allows the proxy's port and nothing else. SSH is open only while someone is
  working on the machine. The node's peer port can stay closed: the node also works making
  outgoing connections only.
- The machine has no cloud account role of its own, and lives in a project that holds nothing
  else of VeilCore's.
- The relay gets `INDEXER_URL` and `INDEXER_WS_URL`. The sponsor gets those, `NODE_WS_URL` and
  `MAINNET_ENDPOINT_HOSTS`.
- **No wallet seed, operator token, maintenance key or Blockfrost id ever goes on this
  machine.** It holds public chain data, its own TLS certificate and the proxy's key. If it is
  broken into, the worst case is wrong or missing answers, which the sponsor's start-up check
  and the check page's second source exist to catch.

### The work it takes

- **Setting up:** several days for someone at home on a Linux server (four programs, a tuned
  database, TLS between them, a proxy, monitors). Not a job for the maintainer's Mac.
- **Every Midnight upgrade:** every node must be on the new version before the network
  switches. The last one (Ledger 9, November 2026) also needed a new indexer that had to read
  the whole chain again from the start [14]. During such a re-read our endpoint is down unless
  there is a second source, and the fallback in part 2 applies.
- **Every Cardano upgrade:** a db-sync upgrade replays its database.
- **Day to day:** the disk filling, db-sync or the node falling behind, the credits. Monitors:
  the indexer's `/ready`, the relay's existing `/alerts` (it fails when the upstream block is
  over 10 minutes old), disk space, and a heartbeat like the backups have.
- **One machine is still one source.** The goal is two independent sources, of which our own
  can be one ([reliability.md](reliability.md), rule 5).

## 5. What VeilCore uses Blockfrost for today

Read from `main` at commit `76f9b63e` on 13 December 2026. "Settings" means it can be switched
by changing a setting, with no code change. "Code" means a code change is needed first.

| Piece | Today | Switch by | If Blockfrost stops and nothing is done |
|---|---|---|---|
| Relay, `sponsor/src/indexer-relay.ts` | Blockfrost id | **Settings:** `INDEXER_URL` and `INDEXER_WS_URL`, both together | Check pages and check links load, but cannot confirm the date on Midnight. They show the registry's report. |
| Mainnet sponsor, `sponsor/src/config.ts` | Blockfrost id | **Settings:** `INDEXER_URL`, `INDEXER_WS_URL`, `NODE_WS_URL` and `MAINNET_ENDPOINT_HOSTS` ([sponsor/README.md](../../sponsor/README.md), "Mainnet endpoints of your own"; #298) | It stops paying fees and dating batches. Proving a key, claims and licences stop. Records are still saved and still get their Bitcoin and timestamp-service dates; waiting batches are dated on Midnight later, oldest first ([reliability.md](reliability.md)). |
| Test sponsor (preprod) | Blockfrost id | **Settings:** the same three addresses | test.veilcore.org loses its Midnight side. |
| Command-line tools: committee and handover, deploy, `verify:deployment` (`scripts/v2/midnight-endpoints.mjs`, `bboard-cli/src/config.ts`) | Blockfrost id | **Settings:** the four `VEILCORE_MIDNIGHT_MAINNET_*` addresses (#299; [runbook.md](runbook.md), step 4) | The handover to two of three keys and any maintenance update cannot reach mainnet. |
| The site (`bboard-ui`) | Reads through our relay only | Nothing, as long as the relay's address stays the same | Same as the relay row. |
| Registry (`veilcore-api`) | Does not use Blockfrost | Nothing | Keeps working. |
| Witness script (`veilcore-api`, `scripts/mirror/witness.mjs`) | Blockfrost id, or `MIDNIGHT_INDEXER_URL` | **Settings** | Its Midnight line says it could not check. |
| `veilcore-run/src/chain.ts` | Always asks for a Blockfrost id | **Code** (in review: #375) | Cannot start on mainnet or preprod. |
| Evidence bundle script, `proof/check-on-midnight.mjs` (`bboard-ui/src/veilcore/evidence/bundle.ts`) | Asks for "a free Blockfrost project id" | **Code** (in review: #375) | That one script stops, in bundles already downloaded too. The offline checks in a bundle still work. New readers cannot get an id since 1 December. |
| Privacy wording that names Blockfrost: nine files in `bboard-ui/src/i18n/` and five in `bboard-ui/src/i18n/privacy-policy/` | Says the service reads the network through Blockfrost | **Code**, five languages, released with the switch and not before. What it says depends on the route: a hosted provider is named; our own machine is described as ours | The wording would be wrong. |
| `deployments/mainnet.json` and `deployments/preprod.json` | The second indexer listed is Blockfrost | **Code** (a file edit) | Only our own relay is left, which is not an independent check. |
| Cardano lookup, `sponsor/src/cardano-relay.ts` | Blockfrost's Cardano host is written in | **Code** | Nothing live: stablecoin payment is off everywhere ([royalty-pay.md](../royalty-pay.md)). |
| Websocket rule for Blockfrost, `api/src/indexer-websocket.ts` | The default for Blockfrost's hosts | **Settings:** `VEILCORE_MIDNIGHT_WS_COMPRESSION` | Nothing. |
| DUST and NIGHT | No VeilCore code calls Cardano for them | Nothing | Nothing on our side. Nothing here is a reason to touch DUST settings. |

Nothing in the code assumes Blockfrost's address shape once the settings are given.

**What a provider can and cannot see.** A record never leaves the holder's device, so no
provider can read one, whoever it is. What an indexer or node provider does see:

- which contracts and transactions are asked about, and when;
- the address of whoever asks. That is our relay and sponsor, not the visitor: the browser
  talks to our relay, never to the provider, and the relay passes on only the checked question;
- the ledger events the sponsor wallet subscribes to. With wallet SDK 2.0.1 the wallet does
  not hand the indexer a viewing key; it decrypts on its own side;
- the transactions the sponsor sends, which are public on Midnight anyway and hold only proof
  codes.

A provider can also give wrong or late answers. The sponsor checks its endpoints against
VeilCore's contracts before it starts (`sponsor/src/endpoint-check.ts`), and the check page
says when a date is only the registry's report.

## 6. Dates

| Date | What |
|---|---|
| Tue 15 Dec 2026 | Blockfrost closes Cardano preview [1]. Nothing of ours uses it. |
| Now to 3 Jan 2027 | Watch for a hosted replacement (part 3). Ask the question in part 9. |
| Wed 30 Dec 2026 | Blockfrost closes Cardano preprod [1]. Treat it as the last day of Midnight preprod on Blockfrost. If it stops, test.veilcore.org loses its Midnight date; veilcore.org is not affected. No machine is planned for the test site. |
| **Sun 3 Jan 2027** | **The decision date.** If no hosted Midnight mainnet indexer can be used by this day, create the bridge machine (part 4). Three weeks from this day is 24 January. |
| Before the switch | **Do the two-of-three handover while the current provider still serves Midnight, after its notice period ([maintenance policy](../maintenance-policy.md)).** The committee tools are among the things that stop if Midnight access stops (part 2), and it should not share a day with a switch. |
| About Sun 24 Jan 2027 | If the bridge was started on 3 January: synced and checked. Switch the relay, then the sponsor, then the site (part 7). |
| Sun 31 Jan 2027 | Blockfrost closes Cardano mainnet [1]. Treat it as the last day of Midnight mainnet on Blockfrost. From here, whatever is not switched is on the fallback in part 2. |
| 31 Mar 2027 | Blockfrost accounts and data deleted, at the latest [1]. |

**The decisions are the maintainer's:** on Sunday 3 January 2027, hosted replacement or
bridge; and the day of the switch, once the new source passes the check in part 7, step 3.

## 7. Steps

### Prepared by pull request (nothing deployed)

| # | What | Where | State on 13 Dec 2026 |
|---|---|---|---|
| 1 | This plan | `docs/ops/` | This file |
| 2 | `veilcore-run`: take the four addresses instead of always asking for a Blockfrost id | `veilcore-run/` | In review: #375 |
| 3 | Evidence bundle: the check script and notes take any indexer address | `bboard-ui/` | In review: #375 |
| 4 | Privacy wording for the switch, five languages | `bboard-ui/src/i18n/` | Three draft pull requests. **#442** names both companies and says we are moving from the first to the second: published before step 4, and not before the maintainer has decided to move. **#439** names only the new one: step 9, a week after the move. #376 is for a machine of our own (the bridge): not for this switch. The site must not say any of it until it is true. |
| 5 | The handover runbook: the four-address way beside the Blockfrost id | [runbooks/two-of-three.md](../runbooks/two-of-three.md) | Done with this file |
| 6 | A note that Blockfrost takes no new accounts | [SELF-HOSTING.md](../SELF-HOSTING.md) | Done with this file. The witness guide in `veilcore-api` still needs the same note. |
| 7 | Only if the bridge is chosen: a machine kit with the set-up files for the Cardano node, db-sync, the Midnight archive node, the indexer, the TLS proxy and the monitors, versions pinned | New folder | Not started. Waits for the maintainer's merge. |
| 8 | A local test that runs the sponsor and relay against a real standalone indexer on a local chain, to prove the settings path end to end | `sponsor/` | Not started. Waits for the maintainer's merge. |
| 9 | The known gap in part 8: scrub a key carried in a host name | `sponsor/` | Fixed on main; takes effect when the sponsor is redeployed. Crash reports and the command-line tools: row 12. |
| 10 | Cardano lookup: a base-address setting. Low priority: nothing live uses it. | `sponsor/` | Not started. Waits for the maintainer's merge. |
| 11 | After the switch: the second indexer in `deployments/*.json`, and the ops pages that name Blockfrost | `deployments/`, `docs/ops/` | After the switch |
| 12 | What a provider with a small allowance and its key in the host name needs (the update at the top) | `sponsor/`, `scripts/` | A draft pull request opened 31 Dec 2026. Waits for the maintainer. |

A dry run against another preprod endpoint is **not possible** today: we found no preprod
indexer anywhere that works without a key.

### Only the maintainer

**Now**

- In the Blockfrost dashboard: delete nothing.
- Post the question in part 9, if it has not been asked already.
- Do the two-of-three handover while the current provider still serves Midnight, after its
  notice period (part 6).

### The move on the Free plan, in one list

**Where it stands (1 January 2027).** The check in step 3 was run against the provider's mainnet on the
Free plan and said `RESULT: PASS` and `SAVED PROGRESS: PASS`. So the sponsor's progress can be carried
over: the pause is minutes, and the cost is $0. Nothing has moved yet. This list is the whole move; the
steps further down say more about each.

1. **Merge #441** (sponsor; press **Ready for review** first), https://github.com/hunterincoming/veilcore/pull/441
2. **Merge #442** (wording), https://github.com/hunterincoming/veilcore/pull/442. First change its date line to
   today ("Before step 4", point 1). Then wait for the checks on `main` to go green (about half an hour):
   https://github.com/hunterincoming/veilcore/commits/main
3. **Deploy the site, once.** In Terminal:

   ```
   cd ~/Desktop/veilcore && git checkout main && git pull && npm ci
   ```

   ```
   VITE_INDEXER_RELAY_URL=https://veilcore-indexer-relay-production.up.railway.app/indexer VEILCORE_MAINNET_SPONSOR=https://veilcore-sponsor-mainnet-production.up.railway.app npm run deploy:mainnet && git add releases CHANGELOG.md && git commit -m "Release list: mainnet" && git push
   ```

   It must say `veilcore.org is live`. The site goes first because the privacy page promises to post a change
   before it applies.
4. **Make the third key** at https://console.demeter.run: one more **Midnight GraphQL** port on
   `midnight-mainnet`, plan **Free**, saved in Apple Passwords as "Demeter relay indexer".
5. **Enrol the project in the free program** (below). Do it the same day.
6. **The relay's new code:**

   ```
   cd ~/Desktop/veilcore && npm run stage -w sponsor
   ```

   ```
   railway up ../veilcore-sponsor-deploy --path-as-root --service veilcore-indexer-relay
   ```

   When Railway shows it **Active**, https://veilcore-indexer-relay-production.up.railway.app/alerts must say
   `{"ok":true,"problems":[]}`.
7. **The relay's addresses.** Railway, `veilcore-indexer-relay`, **Variables**: the five of step 4, with
   the relay's key for `KEY`, and `300`, `5`, `counted`. **Deploy**. When it is Active, the same page says
   ok again, and a check page on veilcore.org says "Checked on Midnight".
8. **The sponsor's volume.** Railway, `veilcore-sponsor-mainnet`, **Settings**, **Volumes**: there is one at
   `/data`. If not, stop and read step 5.
9. **The sponsor's new code, still on Blockfrost:**

   ```
   cd ~/Desktop/veilcore && railway up ../veilcore-sponsor-deploy --path-as-root --service veilcore-sponsor-mainnet
   ```

   When Railway shows it **Active**, wait until
   https://veilcore-sponsor-mainnet-production.up.railway.app/sponsor/status says `"synced":true`. **Then wait 10
   minutes more.**
10. **The move.** Railway, `veilcore-sponsor-mainnet`, **Variables**: all eight of step 6, with `20`, `1`,
    `counted`, and `SPONSOR_CARRY_PROGRESS` = `1`. **Deploy**.
11. **Look.** When it is Active, the log says `wallet: starting this indexer from the progress made before`. The
    status says `"endpoints":"settings"`, `applied` under `dust` starts **above 4 million**, and within minutes
    `"synced":true`. **If `applied` starts near 0, undo at once** (delete the eight variables, Deploy): on Free
    a sync from the start takes weeks. Done when the log says `anchoring: anchored B-…`.
12. **A week later:** step 9.

**Undo** up to there: delete the variables added in 7 or 10 and press Deploy.

#### Is Free enough?

**For normal running, yes. For getting back on its feet after trouble, no.** Each Free port has its own 300
requests a minute and 5 connections, and every event counts as a request. (432,000 a day is the same
300 a minute all day long, so the day's number is never reached first.)

| On the sponsor's indexer key | A minute |
|---|---|
| Events, the usual minute (five days to 1 January, our sample) | about 34 |
| Events, the busiest ten minutes of those five days | about 58 |
| Events, the busiest single minute we found | about 77 |
| Everything else the sponsor asks (estimate) | up to about 45 |
| **Busiest minute, all together, of 300** | **about 120** |

Its wallet holds 3 connections open and dating a batch opens a fourth, so 4 of 5. That is why the relay needs a
**key of its own**: sharing fits only with the relay held to 100 requests and one connection, and
then one busy visitor makes check pages wait, and a sponsor catching up stops them.

**What happens at the limit**

- **The relay** stops itself at 285 a minute, and gives one visitor at most 71. A check page then says it
  can't reach Midnight just now; the registry's report still shows. It works again within a minute.
- **The sponsor** is cut off, waits up to two minutes and carries on from its place. Nothing is lost. But while it
  is behind it pays for nothing and dates nothing.

**The risk, in numbers.** Behind, it catches up at about 140 events a minute while 34 new ones arrive:

| The sponsor was away for | Free | Flexible |
|---|---|---|
| 1 hour | about 20 minutes | under a minute |
| 1 day | about 8 hours | about 6 minutes |
| It must start from the beginning | **more than 4 weeks** | 7 to 12 hours, $13 to $18 |

Also: Free has "no availability commitment", its ports can be suspended if the enrolment is refused, and
one page of the provider's states its limit as "5 requests a second". If it is counted by the second, a block with many
events would cut the sponsor off even on a quiet day. We could not tell beforehand; it shows in the first hour
(next list).

**Go to Flexible** (about $5 to $10 a month) when any of these happens:

- the sponsor was away for more than about three hours, or `applied` starts again from 0: at once;
- the sponsor's log shows its indexer connection closed with code `1008` more than twice in a day;
- the provider refuses or ends the enrolment, or writes that it will suspend the ports;
- people will be relying on dates that day, for example a demonstration;
- check pages often can't reach Midnight.

How: in the console, each port's **Pricing** tab, **Flexible** (their addresses stay the same). Check whether the keys are still the
same. Then in Railway set the relay to `1200`, `10`, `separate` and the sponsor to `60`, `2`, `separate`, and
Deploy each.

#### Enrolling the project in the free program

Needed within 30 days of making the project, or it gets a notice and its ports are suspended 14 days
later. Anyone may do it earlier: do it now. (The provider's free-tier page, 1 January 2027.)

1. Open https://demeter.run/contact?type=free-tier
2. Project name: the name the console shows. Repository: `https://github.com/hunterincoming/veilcore` (they check that the
   work is public). Network: Midnight mainnet.
3. Expected requests a month: `about 4 million`. (About 1.6 million events, the rest estimated.)
4. Description: `Open-source app that dates records of plants, animals, microbes and documents on Midnight
   without the data leaving the holder's device.`
5. Send it. A person reviews it, weekly; the ports work meanwhile. It lasts six months and is then reviewed again:
   put a reminder in the calendar for five months from now.

### The switch, step by step

For the provider in the update at the top. (For a machine of our own the order is the same; only
the addresses differ.) **The simple route: one sponsor, one planned pause.** The running sponsor
gets the new provider's addresses, reads the chain again by itself, and carries on. Nothing is
copied, no second sponsor is made, and the wallet's seed is never touched or shown.

- **The pause**, if the check in step 3 says the old progress can't be used: **7 to 9 hours** on Flexible
  in early January, **9.5 to 12** by the 31st. Minutes if it can. Start in the morning and expect it to
  end in the evening or overnight; it needs nobody watching.
- **During the pause** records still save, and still get their Bitcoin and timestamp-service
  dates. Their Midnight dates come afterwards, oldest first. What stops: proving a key, claims and
  licences (the sponsor is not paying).
- **Going back is always two minutes' work** up to step 8: the old provider's progress is kept in a
  file of its own, and its id stays set. That holds only while the old provider still answers, so
  **do this well before 31 January**.
- "Undo" says whether it was tried. "Tested here" means with the real code against a stand-in
  provider on a computer, never on Railway.

**Never:** use Railway's **Duplicate** on a sponsor; delete a volume; remove
`BLOCKFROST_PROJECT_ID` before step 9; merge #439 before step 9; paste a key after `export NAME=` or into a chat.

**How to paste:** one grey box at a time, then Enter. Where a line ends with a question and waits,
paste the key it names and press Enter: nothing shows, that is right.

#### Step 1. Get the code (10 minutes)

After the pull request is merged. In a new Terminal window:

```
cd ~/Desktop/veilcore && git checkout main && git pull && npm ci
```

**It worked when** it ends with `added … packages` and no line starting `npm error`.
**Undo:** nothing to undo.

#### Step 2. Make three keys (10 minutes)

**To try it before choosing a plan:** make only the first two ports below (the sponsor's indexer and the
sponsor's node), on the plan **Free**, which costs nothing and asks for no card ("No credit card.", the
provider's home page, 1 January 2027). Then do step 3, which only reads, and stop there. On Free that check can take longer:
when the minute's limit is used up it says so, waits and goes on. Nothing of ours has moved. Free ports
may be suspended after 30 days unless the project is enrolled. To go on, change both ports to
Flexible (their addresses stay the same; if the key changes, save the new one) and make the third.

1. Open https://console.demeter.run and sign up or sign in. It makes a first project by itself.
2. Make three *ports* (their word for one address with one key), all on **`midnight-mainnet`**, all
   on the plan **Flexible**:
   - **Midnight GraphQL**, for the sponsor. Its key starts `midnightgraphql1`.
   - **Midnight RPC**, for the sponsor. Its key starts `midnightrpc1`.
   - **Midnight GraphQL** again, for the relay, so busy check pages can't slow the sponsor.
3. Open each port's page, copy its key, and save it in Apple Passwords as "Demeter sponsor indexer",
   "Demeter sponsor node" and "Demeter relay indexer".

We have not seen this console: its page gives the steps but not the button names, and does not say
whether Flexible asks for a card, or whether one project may have two ports of the same kind. If it
may not, use the sponsor's indexer key for the relay too, with the numbers marked "shared" in step 4.

**It worked when** there are three different keys. **Undo:** delete the ports. An unused Flexible
port costs nothing.

#### Step 3. Check the new provider from the Mac (10 minutes; reads only)

It needs two keys, the sponsor's indexer and the sponsor's node, and works on Free or Flexible. If you
tried it on Free some days ago, run it again now: the answer about the saved progress can change.

```
printf 'Demeter sponsor indexer key? '; read -rs GQL; echo
```

```
printf 'Demeter sponsor node key? '; read -rs RPC; echo
```

```
printf 'Blockfrost Midnight mainnet project id? '; read -rs BLOCKFROST_PROJECT_ID; echo
```

Then this box as it is (it holds no key, only the names):

```
export BLOCKFROST_PROJECT_ID
export INDEXER_URL="https://$GQL.midnight-mainnet.midnight-graphql-m1.dmtr.host/api/v4/graphql"
export INDEXER_WS_URL="wss://$GQL.midnight-mainnet.midnight-graphql-m1.dmtr.host/api/v4/graphql/ws"
export NODE_WS_URL="wss://$RPC.midnight-mainnet.midnight-rpc-m1.dmtr.host/"
export MAINNET_ENDPOINT_HOSTS='*.midnight-mainnet.midnight-graphql-m1.dmtr.host,*.midnight-mainnet.midnight-rpc-m1.dmtr.host'
npm run check-endpoints -w sponsor -- --saved-progress
```

And when it has finished:

```
unset GQL RPC BLOCKFROST_PROJECT_ID INDEXER_URL INDEXER_WS_URL NODE_WS_URL MAINNET_ENDPOINT_HOSTS; pbcopy < /dev/null
```

**It worked when** it says `RESULT: PASS`. If it says `RESULT: FAIL`, or `HTTP 401` (a wrong key),
stop here: nothing has changed. Then write down the last line:

| It says | In step 6 |
|---|---|
| `SAVED PROGRESS: PASS` | add the variable `SPONSOR_CARRY_PROGRESS`. The pause is minutes |
| `SAVED PROGRESS: FAIL` or `NOT CHECKED` | leave that variable out. The pause is hours |

A PASS is not a guarantee: the provider may run several indexers behind one address that number
things differently. The check reads the newest part five times to make that unlikely. If it goes
wrong all the same, the sponsor notices within about 40 minutes and reads from the start by itself.
**Undo:** nothing to undo.

#### Before step 4. Say it on the site first (1 to 2 hours, mostly waiting)

Only once you have decided to move. From here on the privacy page names "Blockfrost or Demeter (TxPipe)"
and says "We are moving from the first to the second", which is true before, during and after the steps
below.

1. Open pull request **#442**, https://github.com/hunterincoming/veilcore/pull/442, **Files changed**, the
   file `PrivacyPolicy.tsx`, the three dots, **Edit file**. Change the one line marked `SET ON THE DAY THIS
   IS PUBLISHED` to today's date, and commit to the same branch.
2. Wait for its checks, press **Ready for review**, and merge.
3. **Wait again, for the checks on `main`** (about half an hour; the green tick beside the newest commit at
   https://github.com/hunterincoming/veilcore/commits/main). Until they finish, the deploy below
   refuses with "CI (install-and-test) is still running". Nothing is wrong: wait, and run it again.

```
cd ~/Desktop/veilcore && git checkout main && git pull && npm ci
```

```
VITE_INDEXER_RELAY_URL=https://veilcore-indexer-relay-production.up.railway.app/indexer VEILCORE_MAINNET_SPONSOR=https://veilcore-sponsor-mainnet-production.up.railway.app npm run deploy:mainnet && git add releases CHANGELOG.md && git commit -m "Release list: mainnet" && git push
```

**It worked when** it says `veilcore.org is live`, and https://veilcore.org/privacy names both.
**Undo:** if you decide not to move after all, revert #442 and deploy the site again.

#### Step 4. The relay (15 minutes)

The relay is what check pages read Midnight through. New code first, then the addresses.

```
cd ~/Desktop/veilcore && npm run stage -w sponsor
```

It must say `Staged`, and makes the folder `veilcore-sponsor-deploy` next to `veilcore`. (It also
prints a `railway up` line with the test service's name. **Do not use that line.** If it says the
compiled contract is missing: `cd contract && npm run compact && cd ..`, then again.)

```
railway up ../veilcore-sponsor-deploy --path-as-root --service veilcore-indexer-relay
```

Wait for the deploy to end, then open
https://veilcore-indexer-relay-production.up.railway.app/alerts. It must say
`{"ok":true,"problems":[]}`: new code, still on Blockfrost.

Now in Railway: the service `veilcore-indexer-relay`, **Variables**, add these five, putting the
"Demeter relay indexer" key where it says `KEY`, then **Deploy**:

| Name | Value |
|---|---|
| `INDEXER_URL` | `https://KEY.midnight-mainnet.midnight-graphql-m1.dmtr.host/api/v4/graphql` |
| `INDEXER_WS_URL` | `wss://KEY.midnight-mainnet.midnight-graphql-m1.dmtr.host/api/v4/graphql/ws` |
| `RELAY_UPSTREAM_PER_MINUTE` | from the next table |
| `RELAY_UPSTREAM_SOCKETS` | from the next table |
| `RELAY_UPSTREAM_EVENTS` | from the next table |

| The relay's key is on | `…_PER_MINUTE` | `…_SOCKETS` | `…_EVENTS` |
|---|---|---|---|
| **Flexible** | `1200` | `10` | `separate` |
| Flexible, shared with the sponsor | `600` | `4` | `separate` |
| Free | `300` | `5` | `counted` |
| Free, shared with the sponsor (only if a third port is refused) | `100` | `1` | `counted` |
| Pro I | `3000` | `25` | `separate` |
| Pro II | `6000` | `50` | `separate` |

**It worked when**, two minutes later, the same `/alerts` page says `{"ok":true,"problems":[]}`
again, and a check page on veilcore.org says "Checked on Midnight".
**Undo:** delete those five variables and press Deploy (tested here). Or, on the deployment before,
the three dots, **Rollback**, which puts its code and its variables back (Railway's documentation;
not tried by us).

#### Step 5. The sponsor's new code, still on Blockfrost (15 minutes)

**First look at its volume.** In Railway, open `veilcore-sponsor-mainnet`, **Settings**, **Volumes**. There
must be a volume with the mount path `/data`. Everything the sponsor remembers is on it.

- **It is there:** go on below.
- **There is none:** do not deploy yet; the new code would refuse to start. Do this first:
  1. Open https://veilcore-sponsor-mainnet-production.up.railway.app/sponsor/status. If it shows an
     `inFlight` batch, wait until that is gone.
  2. Add a volume with the mount path `/data`, and nothing else. Railway restarts the sponsor, still with
     the old code.
  3. It now reads the chain from the start on Blockfrost: hours, and a pause like the one in step 6.
     Wait until the status says `"synced":true`, then 10 minutes more, so that its progress is saved on
     the volume.
  4. Go on below, the same day or another.
- **There is one with another mount path:** change nothing, and ask first.

```
cd ~/Desktop/veilcore && railway up ../veilcore-sponsor-deploy --path-as-root --service veilcore-sponsor-mainnet
```

**Wait for the deploy to finish before you look at the status page.** Until then the old sponsor still
answers there, and it says `"synced":true` too. It has finished when Railway shows the new deployment as
**Active**, and that deployment's own log has the lines `sponsor build` and `wallet: resuming from saved
sync progress`.

Then open https://veilcore-sponsor-mainnet-production.up.railway.app/sponsor/status and wait for
`"synced":true` (minutes: it carries on from its saved place). **Then leave it alone for 10
minutes.** In that time it notes in its saved progress that this is Blockfrost's, which is what makes
going back certain.

**It worked when** the page says `"synced":true` and `"accepting":true`. If the log says "This
STATE_DIR is empty", its volume is not attached: attach the volume again at `/data` and change
nothing else. Do not use the code it offers.
**Undo:** Rollback on the deployment before (not tried by us). An older build finds its progress
where it always was (tested here).

#### Step 6. The pause: give the sponsor the new addresses (5 minutes, then hours)

In Railway: the service `veilcore-sponsor-mainnet`, **Variables**, add these, with the "Demeter
sponsor indexer" key for `KEY` in the first two and the "Demeter sponsor node" key in the third. Add
them all, then **Deploy** once:

| Name | Value |
|---|---|
| `INDEXER_URL` | `https://KEY.midnight-mainnet.midnight-graphql-m1.dmtr.host/api/v4/graphql` |
| `INDEXER_WS_URL` | `wss://KEY.midnight-mainnet.midnight-graphql-m1.dmtr.host/api/v4/graphql/ws` |
| `NODE_WS_URL` | `wss://KEY.midnight-mainnet.midnight-rpc-m1.dmtr.host/` |
| `MAINNET_ENDPOINT_HOSTS` | `*.midnight-mainnet.midnight-graphql-m1.dmtr.host,*.midnight-mainnet.midnight-rpc-m1.dmtr.host` (exactly this, no key) |
| `RELAY_UPSTREAM_PER_MINUTE` | `60` (on Free: `20`) |
| `RELAY_UPSTREAM_SOCKETS` | `2` (on Free: `1`) |
| `RELAY_UPSTREAM_EVENTS` | `separate` (on Free: `counted`) |
| `SPONSOR_CARRY_PROGRESS` | `1`, **only if** step 3 said `SAVED PROGRESS: PASS`. Otherwise leave it out |

Do not remove or change anything else. `BLOCKFROST_PROJECT_ID` stays. It does not matter whether a
batch was being dated at that moment: the same volume stays attached, so the sponsor finds its note
of it (`anchor-attempt.json`) and looks the transaction up before it sends another.

**It worked when**, a few minutes later, the new deployment is **Active**, its log says `endpoint check`
with `"ok":true`, and `/sponsor/status` says `"endpoints":"settings"`. While that word is missing, you
are still reading the old sponsor's answer.

**What normal looks like** (without `SPONSOR_CARRY_PROGRESS`). The status says `"synced":false` and
`"accepting":false` for hours. In `syncProgress`, under `dust`:

| | Normal |
|---|---|
| `of` | about 4.24 million on 1 January, about 50,000 more for each day since. It creeps up while you watch |
| `applied` | starts at 0 and climbs by **80,000 to 100,000 every ten minutes**, about half a million an hour. Slower is fine too, as long as it climbs |
| `/sponsor/alerts` | says `not-synced` after three hours, and the monitor sends its alarm. Expected |

So at half a million an hour it is at about 1 million after two hours, and a little over half way after
four to five. Reload the page every half hour at most; there is nothing to press. **Do not
redeploy to speed it up.** It is stuck only if `applied` has not moved for 30 minutes: then
`/sponsor/alerts` says `sync-stalled`, and [outages.md](outages.md), "Sponsor", says what to do.

It is finished when `/sponsor/status` says `"synced":true`.
Within an hour after that the log says `anchoring: anchored B-…` if anything was waiting. That is
the proof that it pays and sends through the new provider.

**If it stops half way:** nothing to do. It continues from its saved place after a restart, or when
the provider is back (tested here).
**Undo:** delete those variables and press Deploy. It is back on Blockfrost, from where it left off
there (tested here). The new provider's progress is kept too, so a second try continues.

#### Step 7. Look at the site (5 minutes)

Nothing to deploy: the wording published before step 4 names both companies, so it is still true, and
stays true if you go back. Open a check page on veilcore.org: it says "Checked on Midnight". The next
batch gets its Midnight date by itself (the sponsor's log: `anchoring: anchored`).

**The test site is not part of this.** Its sponsor, on the test network, is already known not to work, so
it is not moved first and holds nothing up. Its own hosting note stays as it is.
What that means: this switch has **not been practised** on Railway or on the test network. Tested: the
real code with the real wallet, against a stand-in provider on a computer. Not tested before the day:
the provider itself (step 3 is the first time), Railway's part, and a payment through the new provider
(the first `anchoring: anchored` line in step 6 is that).

#### Step 8. The command-line tools (when next needed)

They take four addresses, each typed hidden: [runbook.md](runbook.md), step 4. `verify:deployment`
only reads. The committee tools sync a wallet of their own: allow hours the first time. Do the
handover before the switch if you can (part 6).
**Undo:** `unset` the four names, and the Blockfrost id is used again.

#### Step 9. A week later

If nothing went wrong for seven days:

1. **First copy the id out of Railway itself:** `veilcore-sponsor-mainnet`, **Variables**,
   `BLOCKFROST_PROJECT_ID`, show it, copy it, and save it in Apple Passwords as "Blockfrost sponsor id from
   Railway". Do the same on `veilcore-indexer-relay`: it may be another one. Do this even if Apple
   Passwords already has an id: only Railway's is sure to be the one that works. Then
   `pbcopy < /dev/null`.
2. Delete `BLOCKFROST_PROJECT_ID` from the relay and Deploy. Check its `/alerts` page.
3. Delete it from the sponsor, and `SPONSOR_CARRY_PROGRESS` if it is there, and Deploy. Wait for the
   deployment to be Active, then for `"synced":true`.

4. Now only the new provider is used, so the site says so: pull request **#439, not #376** (that one is for a
   machine of our own), https://github.com/hunterincoming/veilcore/pull/439. It was written beside #442, so
   have `main` merged into it first (an agent can do that). Then as before step 4: the one line marked
   `SET ON THE DAY` in `PrivacyPolicy.tsx`, its checks, merge, the checks on `main`, and the two boxes
   that deploy the site.

Delete no volume and no service.
**Undo:** put the id back (keep it until Blockfrost is gone). If the sponsor or the relay uses it again after
#439 is live, revert #439 and deploy the site, or the page names the wrong company.

#### Why not a second sponsor

It was built and it works (`SPONSOR_SYNC_ONLY`, [sponsor/README.md](../../sponsor/README.md)): a copy
that only syncs while the first keeps working. On a paid plan it is **not worth it**. It saves some
hours of pause, once, and in exchange the seed sits in two services, two volumes have to be swapped
by hand, and two sponsors on one wallet become possible. It makes sense only if the sync would take
weeks (a Free plan) or if a pause of some hours could not be had.

**Only if the bridge is chosen, on 3 January**

- Look up, in the cloud account's billing page, how many credits are left and the day they
  expire. Everything about the bridge hangs on those two.
- Create the machine in a project of its own, with a usage alert that counts usage before
  credits, and put the credits' end date in the calendar.
- Say whether an agent may set the machine up over SSH. An SSH public key on that one machine
  is enough; no cloud account role is needed. Whether an agent session can open an SSH
  connection at all is not tested.

## 8. A key in the host name (fixed)

Takes effect when the sponsor and the relay are redeployed (rows 9 and 12 above). Until that
redeploy, the running ones do not scrub a key carried in a host name
(`https://<key>.example.org`) everywhere, so do not move them to a key-in-host address before then.
The command-line tools follow the same rule (`scripts/v2/midnight-endpoints.mjs`; a test keeps the
two the same), and `verify:deployment` shows such a part as `[hidden]`. The partner kit
hides a part of a host name that looks like a key from its next published version.

`endpointSecrets` in `sponsor/src/config.ts` keeps a key out of the sponsor's and the relay's
logs, errors and `/sponsor/status` when it is a query value, a user name or password, the
part after "#", a path part that looks like a key, or a label of the host name. The rule for
host names:

- An IP address has no possible key.
- The registrable domain (`example.org`, or `example.co.uk`) is not a key.
- Every other label is a possible key, unless it is made only of plain words: `rpc`,
  `indexer`, `api`, `ws`, `mainnet`, `preprod`, `midnight`, `endpoints`, `gateway`, regions
  such as `us-east-1`, and so on (the list is in the code).
- A possible key is hidden wherever its host or address is printed. It is also hidden printed
  on its own, with each "-" part of it, when it is 8 or more characters with a digit or mixed
  case, or 20 or more, and is not a name the sponsor's answers use.

What it does not do: a part under 8 characters (a short key, a short user name, a short value
after "#") is hidden only when it is printed together with its host or address. Printed on its
own, for example in a provider's error message, it can show. A key that is the registrable
domain itself is not covered. So: **use keys of 20 or more characters, or with a digit in them**, in the query or the
path where the provider allows it.

In `MAINNET_ENDPOINT_HOSTS` write `*` in place of the key. If the whole host is typed there
instead, it is hidden from the logs too, and is as private as the address.

## 9. The question for Midnight

The answer is not published anywhere we could read. One short question, for Midnight's public
documentation issue on the subject [13]:

> Blockfrost's shutdown notice gives dates for Cardano only. Do Blockfrost's Midnight mainnet
> and preprod indexer and RPC close on the same dates (30 December and 31 January)? Is Midnight
> arranging another public indexer for mainnet, and from when? If the answer is to run our
> own, is there a snapshot for the archive node or the indexer, so a new operator does not
> need weeks to sync?

## What we could not find out

- Any date for Blockfrost's Midnight endpoints.
- On the provider in the update at the top: whether its indexer numbers events as
  Blockfrost's does, and whether it runs several that differ; its exact version; whether its minute is
  a fixed or a moving one; whether pings count; what a month really costs us; whether a port may go from Flexible back to Free, and its key with it; whether its limit on how deep and how large a
  question may be (15 and 200) lets all of ours through. The check in part 7, step 3, answers the
  first and part of the last. The rest shows only in use.
- Whether the public issue [13] has an answer. The copy we could read was from 2 December, with
  no replies.
- Whether the provider working on a Midnight indexer will offer a service, when, at what
  addresses, and with the key where. Nothing was run against it.
- Whether the mainnet sponsor and relay running now have the 3 December code. Their public
  status does not say; step 3 assumes they do not.
- Whether a rented Midnight node is an archive node, and its limits.
- Whether the indexer runs cleanly with a placeholder Blockfrost id once Blockfrost is gone.
- How long db-sync takes to fill on mainnet today, and whether a db-sync snapshot gives the
  Midnight node what it needs.
- How fast the disk fills, and whether a cloud network disk is fast enough for the first sync.
- How many startup-programme credits are left and when they expire. Only the account shows it.

## Sources

Read on 13 December 2026 unless a line says otherwise.

1. Blockfrost, "Blockfrost is Shutting Down", 1 Dec 2026. https://blog.blockfrost.io/blockfrost-is-shutting-down/
2. The Crypto Times, 2 Dec 2026. https://www.cryptotimes.io/2026/12/02/blockfrost-shutting-down-cardano-api-goes-offline-january-31-after-failed-treasury-bid/
3. Midnight, "Environments and endpoints". https://docs.midnight.network/relnotes/network
4. Midnight, "Networks and environments" (updated 12 Dec 2026). https://docs.midnight.network/guides/networks-and-environments
5. Midnight, "Node endpoints" (updated 11 Dec 2026). https://docs.midnight.network/nodes/node-endpoints
6. GetBlock, "GetBlock adds Midnight mainnet support", 21 Jul 2026. https://getblock.io/blog/getblock-adds-midnight-mainnet-support/
7. GetBlock, Midnight API reference. https://docs.getblock.io/api-reference/midnight
8. Ankr, Midnight chain page (updated 8 Dec 2026). https://www.ankr.com/docs/rpc-service/chains/chains-api/midnight/
9. The wallet SDK, midnight-js and VeilCore's own code at the versions pinned on `main` (`package-lock.json`), read on 13 Dec 2026 for part 3.
10. Sizes and sync times in part 4: given to us on 3 Dec 2026 by the operator of a running Midnight mainnet node and indexer.
11. Midnight, "Run an indexer" (updated 12 Dec 2026). https://docs.midnight.network/nodes/run-an-indexer
12. Midnight's node set-up pages (updated 7 and 12 Dec 2026). https://docs.midnight.network/nodes/full-node , https://docs.midnight.network/nodes/cardano-db-sync , https://docs.midnight.network/nodes/cardano-node
13. midnight-docs issue 1747 (read as it stood on 2 Dec 2026). https://github.com/midnightntwrk/midnight-docs/issues/1747
14. midnight-node release 2.1.101, 8 Nov 2026 (read 2 Dec 2026). https://github.com/midnightntwrk/midnight-node/releases/tag/node-2.1.101
15. Midnight, compatibility matrix (read 2 Dec 2026). https://docs.midnight.network/relnotes/support-matrix
16. db-sync-alt, experimental (read 2 Dec 2026). https://github.com/midnight-experiments/db-sync-alt
17. midnight-indexer README (read 2 Dec 2026). https://github.com/midnightntwrk/midnight-indexer
18. Demeter, Midnight (a copy of 31 Dec 2026, 22:06 UTC; an earlier one differed). https://demeter.run/docs/midnight , with https://demeter.run/pricing and https://demeter.run/free-tier
