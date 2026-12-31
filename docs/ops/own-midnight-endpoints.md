# Getting VeilCore off Blockfrost

The plan of Sunday 13 December 2026, **updated on Thursday 31 December 2026** (the next section;
where it and a later part differ, it is the one to follow). It replaces the plan written on
2 December, which was never merged.

## Update, 31 December 2026

**We have not moved.** veilcore.org and test.veilcore.org still reach Midnight through Blockfrost.
We have opened no account with another provider and run nothing against one. We still plan as if
Blockfrost's Midnight mainnet ends on 31 January 2027; no date for it has been published.

**What is new: a hosted Midnight indexer and node with public documentation**, for mainnet and
preprod: Demeter [18]. This is what its page says, read on 30 December 2026. None of it is tested.

| | What the page says | What it means here |
|---|---|---|
| The key | In a `dmtr-api-key` header, or as the first part of the host name: `<key>.midnight-mainnet.midnight-graphql-m1.dmtr.host`. One key for the indexer and another for the node, each for one network | It fits: the wallet can't send a header, but it can be given an address. The key then sits in a host name, which our tools now hide |
| Limits | Per key. Free: 300 requests a minute, 432,000 a day, 5 open connections. Flexible: 1,200, 1,728,000 and 10. Pro I: 3,000, 4,320,000 and 25. Pro II: 6,000, 8,640,000 and 50 | Small beside a first wallet sync (below) |
| What counts | Every message sent, and **every event pushed on a subscription** | A wallet sync is one event after another |
| Over the limit | HTTP: 429 with `Retry-After`. A message on a socket: an error for that message. A pushed event: it is delivered, then the socket closes with 1008 | The wallet is cut off about once a minute while it catches up, and carries on by itself |
| Switched off | `connect`, `disconnect`, `shieldedTransactions` | Nothing of ours uses them (part 3) |
| The node | An archive node. No batched requests. 64 KiB at most for one message | A transaction is sent as text, two characters a byte, so one over about 32 KB can't be sent. The sponsor accepts up to `MAX_TX_BYTES`, 64,000 by default. The size of our own largest is **not measured** |
| Indexer version | The v4 interface; no exact version given | To be seen from the check below |

**The question that decides how the move goes: does the wallet's saved place carry over?** The
place is a number in the indexer's own list, and each indexer numbers its own. If two number alike,
the sponsor moves by its settings and carries on. If not, its wallet has to read the chain again:
about 2.5 million DUST events (our count, December 2026). `npm run check-endpoints -w sponsor --
--saved-progress` now answers it, reading only.

**How long a sync from the start would take on such a limit.** Measured on 31 December 2026 with the
sponsor's real wallet and real Ledger 9 events, against a stand-in that keeps the limits above, on
one computer with no network in between: it applied 11,860 events
in the 21 minutes after the first few, at 1,200 requests a minute: about **550 a minute**. Each
time it is cut off it waits, and the wait settles at two minutes. With no limit the same computer
applied about 135 events a second. From those two figures:

| Allowance a minute | 2.5 million DUST events |
|---|---|
| 300 | about 12 days |
| 1,200 | about 3 days |
| 3,000 | about 33 hours |
| 6,000 | about 19 hours |

Only the 1,200 row was run; the others are worked out from it. The wallet gets less than half of what
the limit allows because it waits longer after each time it is cut off, up to two minutes, and does
not shorten the wait again (wallet SDK 2.0.1, its own rule; we have not changed it). This was a
short run, not a full sync, and it leaves out shielded events, the network, and anything else on
the same key. Take the figures as the least it takes.

**What was built for the move** (one pull request; none of it is deployed, and with no setting
changed everything works as before):

- the saved-progress check above;
- `SPONSOR_SYNC_ONLY`: a second sponsor that only syncs, so the first one keeps paying and dating
  while the second catches up, and a guard against two paying sponsors on one wallet
  ([sponsor/README.md](../../sponsor/README.md), "A second sponsor that only syncs");
- the relay stays inside a small allowance, no visitor can use it all up, and "try again later"
  reaches the page as that (same file, "The read-only indexer relay");
- a key in a host name is hidden in everything the sponsor, the relay and the command-line tools
  print, crash reports included, and `MAINNET_ENDPOINT_HOSTS` takes `*` in its place, so the key is
  never typed on a command line.

**What the maintainer decides:** whether to use this provider, on which plan, or to wait for the
successor Midnight may name. A paid plan is a new monthly cost. Part 7 has the steps for either.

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
  or days on a small allowance.
- **Limits.** The sponsor's wallet holds three long-lived subscriptions, and a few more sockets for
  moments. The relay opens one upstream socket for each browser socket, up to
  `RELAY_UPSTREAM_SOCKETS` when that is set. Ask a provider for its limits per key, and whether
  events pushed on a subscription count.
- **A host or path that names another network is refused** by the sponsor and the tools, so a
  mainnet address must not contain `preprod`, `preview` or `testnet`.
- **Check before switching.** `npm run check-endpoints -w sponsor` asks all three endpoints
  whether they are mainnet and carry VeilCore's contracts, with no wallet (part 7, step 1).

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
bridge; and the day of the switch, once the new source passes the check in part 7, step 1.

## 7. Steps

### Prepared by pull request (nothing deployed)

| # | What | Where | State on 13 Dec 2026 |
|---|---|---|---|
| 1 | This plan | `docs/ops/` | This file |
| 2 | `veilcore-run`: take the four addresses instead of always asking for a Blockfrost id | `veilcore-run/` | In review: #375 |
| 3 | Evidence bundle: the check script and notes take any indexer address | `bboard-ui/` | In review: #375 |
| 4 | Privacy wording for the switch, five languages | `bboard-ui/src/i18n/` | A draft pull request opened 13 Dec 2026, written for the bridge (our own machine). If the switch is to a hosted provider it must name that provider instead. **Must not be merged or released before the switch**: the site must not say it until it is true. |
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

**The switch, whichever source it is** (a hosted provider, or the bridge once it is synced)

1. Check the new source from the Mac, with no wallet and no deploy. In the repository folder:

   ```
   read -s INDEXER_URL; export INDEXER_URL
   read -s INDEXER_WS_URL; export INDEXER_WS_URL
   read -s NODE_WS_URL; export NODE_WS_URL
   read -s MAINNET_ENDPOINT_HOSTS; export MAINNET_ENDPOINT_HOSTS
   read -s BLOCKFROST_PROJECT_ID; export BLOCKFROST_PROJECT_ID
   npm run check-endpoints -w sponsor -- --saved-progress
   unset INDEXER_URL INDEXER_WS_URL NODE_WS_URL MAINNET_ENDPOINT_HOSTS BLOCKFROST_PROJECT_ID; pbcopy < /dev/null
   ```

   At each `read -s`, paste the value and press Enter (nothing shows). The first three are whole
   addresses, the key in them; the fourth is the host names of those three, comma-separated; the
   fifth is today's mainnet Blockfrost id. **Never type an address with a key in it after
   `export NAME=`, or after a command: the shell keeps it.** For the provider in the update at the
   top, `<key>` being the indexer's key in the first two and the node's in the third:

   | At | Paste |
   |---|---|
   | `INDEXER_URL` | `https://<key>.midnight-mainnet.midnight-graphql-m1.dmtr.host/api/v4/graphql` |
   | `INDEXER_WS_URL` | `wss://<key>.midnight-mainnet.midnight-graphql-m1.dmtr.host/api/v4/graphql/ws` |
   | `NODE_WS_URL` | `wss://<key>.midnight-mainnet.midnight-rpc-m1.dmtr.host/` |
   | `MAINNET_ENDPOINT_HOSTS` | `*.midnight-mainnet.midnight-graphql-m1.dmtr.host,*.midnight-mainnet.midnight-rpc-m1.dmtr.host` (exactly this, with the `*`: no key) |

   It must say `RESULT: PASS`, and then `SAVED PROGRESS: PASS`, `FAIL` or `NOT CHECKED`, which
   decides step 3. On a small allowance it stops for a minute now and then. The first half alone, on
   today's endpoints: `npm run check-endpoints -w sponsor` with only `BLOCKFROST_PROJECT_ID` set.
2. **Relay first, code before variables**: from current `main`, `npm run stage -w sponsor`, then
   `railway up "<stage folder>" --path-as-root --service veilcore-indexer-relay`. Then in Railway, on
   the service `veilcore-indexer-relay`, add the variables `INDEXER_URL` and `INDEXER_WS_URL`, with a
   key of its own, not the sponsor's, and `RELAY_UPSTREAM_PER_MINUTE` and `RELAY_UPSTREAM_SOCKETS`
   with the plan's two numbers. Then open
   `https://veilcore-indexer-relay-production.up.railway.app/health` and `/alerts` (it must say
   `{"ok":true,"problems":[]}`), and one check page on veilcore.org. To go back: remove the
   variables.
3. **Sponsor second. Code before variables.**

   **If step 1 said `SAVED PROGRESS: PASS`**, do 3a. **If `FAIL`** (or still `NOT CHECKED`), do 3b.
   Moving the running sponsor by its settings after a `FAIL` would stop it for as long as the sync
   takes.

   **3a. The same sponsor, new settings.** A sponsor running code older than 3 December
   2026 refuses these variables and stops. So first deploy it from current `main`:

   ```
   npm run stage -w sponsor
   railway up "<stage folder>" --path-as-root --service veilcore-sponsor-mainnet
   ```

   (The stage step prints the test service's name; do not use the line it prints.) Then add
   `INDEXER_URL`, `INDEXER_WS_URL`, `NODE_WS_URL` and `MAINNET_ENDPOINT_HOSTS` in Railway, and, on a
   small allowance, `RELAY_UPSTREAM_PER_MINUTE=60` and `RELAY_UPSTREAM_SOCKETS=2` (the sponsor has the
   relay's code in it too, and this keeps the rest for its wallet). A
   Restart does not apply new variables. Wait until
   `https://veilcore-sponsor-mainnet-production.up.railway.app/sponsor/status` says
   `"synced": true` and `"endpoints": "settings"`. Meanwhile records are still saved and still get
   their Bitcoin and timestamp-service dates, and the waiting batches are dated on Midnight
   afterwards. To go back: remove the variables added here.

   **3b. A second sponsor syncs first, the running one keeps working.**
   1. In Railway, make a new empty service, `veilcore-sponsor-sync`, with a volume at `/data`. Add
      **`SPONSOR_SYNC_ONLY=1` first**, then `SPONSOR_NETWORK`, `SPONSOR_SEED`,
      `SPONSOR_FORBIDDEN_ADDRESSES`, `VEILCORE_CONTRACT_ADDRESS`, `STATE_DIR=/data`, a
      `SPONSOR_STATUS_TOKEN` of its own, and the four variables of step 1. **Not**
      `REGISTRY_OPERATOR_TOKEN`: it refuses it. Generate a domain.
   2. Upload the same staged folder to it: `railway up "<stage folder>" --path-as-root --service veilcore-sponsor-sync`.
   3. Its `/sponsor/status` says `"syncOnly": true` and how far it is. Wait for `"synced": true`. Its
      log gives the `SPONSOR_TAKE_OVER` code.
   4. The change-over, when `/sponsor/status` of the running sponsor, asked with the operator token,
      shows nothing `inFlight`: deploy current code to `veilcore-sponsor-mainnet`, **stop it**, and stop
      `veilcore-sponsor-sync`. Detach the running sponsor's volume and keep it. Attach the synced
      volume to `veilcore-sponsor-mainnet`, add the variables of 3a and `SPONSOR_TAKE_OVER`
      there, and start it. Its address stays the same, so the site needs no change for this. Moving a
      volume between Railway services is in Railway's documentation (`railway volume detach`,
      `attach`); **we have not tried it**: practise on the test services first.
   5. Then delete `veilcore-sponsor-sync`. To go back: put the old volume back and remove those
      variables. The day's spending count starts again at zero with the new volume.
4. **Site last**, with the privacy wording for the route taken merged (row 4 above):

   ```
   VITE_INDEXER_RELAY_URL=https://veilcore-indexer-relay-production.up.railway.app/indexer VEILCORE_MAINNET_SPONSOR=https://veilcore-sponsor-mainnet-production.up.railway.app npm run deploy:mainnet
   ```

   then, only after the output says `veilcore.org is live` (the list is written only after a
   successful upload), commit `releases/` and `CHANGELOG.md` ("Release list: mainnet") and push,
   best chained onto the deploy command with `&&`.
5. Command-line tools (each syncs a wallet of its own, so on a small allowance the first run can take
   as long as the sponsor's): set the four `VEILCORE_MIDNIGHT_MAINNET_*` addresses with `read -s`
   ([runbook.md](runbook.md), step 4), then `npm run verify:deployment -- --network mainnet`.
6. After a week with no trouble: remove `BLOCKFROST_PROJECT_ID` from the relay and the sponsor.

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
(`partner-kit/`) does not cover a key in a host name yet.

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
- On the provider in the update at the top (31 December): whether its indexer numbers events as
  Blockfrost's does; its exact version; whether its minute is a fixed or a moving one; whether pings
  count; whether our transactions fit its 64 KiB; whether its limit on how deep and how large a
  question may be (15 and 200) lets all of ours through. The check in part 7, step 1, answers the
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
18. Demeter, Midnight (a copy of 30 Dec 2026). https://demeter.run/docs/midnight
