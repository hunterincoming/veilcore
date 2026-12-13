# Getting VeilCore off Blockfrost

The current plan, as of Sunday 13 December 2026. It replaces the plan written on 2 December,
which was never merged.

**What is live and what is not.** Today veilcore.org and test.veilcore.org reach Midnight
through Blockfrost, as they have since Midnight closed its own endpoints (mainnet on
30 September 2026, preprod on 9 October 2026). Nothing in this plan is deployed. No server has
been ordered. The only parts that exist are code changes that let each service take another
provider's addresses from settings; they are merged and listed in part 4. Sources are numbered
in square brackets and listed at the end.

## 1. The bottom line

1. **Confirmed: Blockfrost is closing.** Its notice of 1 December 2026 gives these dates:
   Cardano preview 15 December 2026, Cardano preprod 30 December 2026, Cardano mainnet
   31 January 2027, accounts and data deleted by 31 March 2027. It has taken no new accounts
   since 1 December 2026 [1].
2. **Not known: when Blockfrost's Midnight endpoints close.** The notice does not mention
   Midnight [1]. A news report of 2 December says the same [2]. Midnight's own pages, updated
   on 11 and 12 December, still name Blockfrost as the only provider for mainnet and preprod
   and say nothing about it closing [3][4][5]. **We plan as if Midnight preprod ends on
   30 December 2026 and Midnight mainnet ends on 31 January 2027.**
3. **We found nobody else who hosts what VeilCore needs.** VeilCore needs a Midnight *indexer*
   as well as a node. As of 13 December 2026 we found no hosted Midnight mainnet indexer other
   than Blockfrost's. One provider sells Midnight mainnet node access but no indexer [6][7].
   Another's page still describes a test network only [8]. We found nothing for Midnight from
   the other providers we looked at (Demeter, Dwellir, NOWNodes, OnFinality, Maestro, Koios).
   Midnight has announced no replacement.
4. **Recommended route: rent one dedicated server and run our own Midnight mainnet node and
   indexer** (part 3, option C). The cost is one mid-range dedicated server's monthly rent and
   a one-off set-up fee. Keep watching for a replacement from Midnight, and use it as the
   second source, or instead of our own, if one appears before the switch.
5. **The code is mostly ready.** The sponsor, the relay and the command-line tools can each be
   pointed at any provider by settings (pull requests #298 and #299, merged 3 December 2026).
   What is missing is somewhere to point them. That is the server, and it takes about two
   weeks to fill.

One thing changed already: anywhere we tell someone else to "get a free Blockfrost project id"
is advice they can no longer follow. Our existing project ids keep working until each network
closes. **Do not delete a Blockfrost project or its id: it cannot be made again.**

## 2. Dates

| Date | What |
|---|---|
| Tue 15 Dec 2026 | Blockfrost closes Cardano preview [1]. Nothing of ours uses it. |
| **Sun 20 Dec 2026** | **Recommended day to decide and order the mainnet server.** Ordering then leaves time for a rehearsal with no pressure and covers the holidays. |
| Wed 30 Dec 2026 | Blockfrost closes Cardano preprod [1]. Treat it as the last day of Midnight preprod on Blockfrost. If it stops, test.veilcore.org loses its Midnight date; veilcore.org is not affected. A second server just for the test site is not recommended. |
| **Sun 3 Jan 2027** | **Latest day to order.** On another operator's server the Midnight node took 60 hours to sync and the indexer just under a week, after the Cardano side was loaded (part 5). Allow 14 days. |
| 26 Dec 2026 to 15 Jan 2027 | The window for handing contract version 2 to two of three keys ([runbooks/two-of-three.md](../runbooks/two-of-three.md)), and not before 26 December. Do it while Blockfrost still works, and not on the day of the switch. |
| Sun 17 Jan 2027 | Server full and checked. Switch the relay, then the sponsor, then the site. |
| Sun 24 Jan 2027 | A week running on our own server. Command-line tools tried on it. |
| Sun 31 Jan 2027 | Blockfrost closes Cardano mainnet [1]. By this day nothing of ours reads Blockfrost. |
| 31 Mar 2027 | Blockfrost accounts and data deleted, at the latest [1]. |

Ordering on 3 January leaves 11 spare days before 31 January. Ordering on 20 December leaves
about 25.

**The two decisions, and who makes them.** Both are the maintainer's:

- **By Sunday 20 December 2026 (latest Sunday 3 January 2027):** order the mainnet server, or
  name the replacement we will use instead.
- **On Sunday 17 January 2027:** switch, if the server passes the check in part 6, step 4.

## 3. Options

Costs are described in words: prices change, and the ones we read are in the sources.

| Option | Cost | Effort | Risk | Who sees what |
|---|---|---|---|---|
| **A. Wait for Midnight to name a replacement** | None | None | High. Nothing was announced in the 12 days after the notice. If nothing comes, veilcore.org loses its Midnight side on the day. | Whoever it turns out to be. |
| **B. A hosted provider only** | A low monthly plan [11] | Low | Does not work today: we found nobody selling a Midnight mainnet indexer. | The provider. |
| **C. Our own server (recommended)** | One mid-range dedicated server's monthly rent, and a one-off set-up fee [9] | Several days to set up, about two weeks to fill, work at every Midnight or Cardano upgrade | One server is one source. If it breaks, the Midnight date pauses until it is back. | Nobody outside VeilCore. One fewer outside party in the privacy policy. |
| **D. Share a server with another Midnight team** | A share of C | Less for us | We depend on them. Counts as a second source, not the only one. | That team. |
| **E. Our own indexer only, reading a rented node** | A low to mid monthly plan, and a small server | Unknown | **Untested.** The indexer needs an archive node. Whether a rented node is one, and whether its limits allow a full read, is not published [7][12]. Worth one test, not a plan. | The node provider sees the indexer's questions. |

**What a provider can and cannot see.** A record never leaves the holder's device, so no
provider can read one, whoever it is. What an indexer or node provider does see:

- which contracts and transactions are asked about, and when;
- the address of whoever asks. That is our relay and sponsor, not the visitor: the browser
  talks to our relay, never to the provider;
- the sponsor wallet's own activity (the wallet gives the indexer a viewing key to sync);
- the transactions the sponsor sends, which are public on Midnight anyway and hold only proof
  codes.

A provider can also give wrong or late answers. The sponsor checks its endpoints against
VeilCore's contracts before it starts (`sponsor/src/endpoint-check.ts`), and the check page
says when a date is only the registry's report.

## 4. What VeilCore uses Blockfrost for today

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
| `veilcore-run/src/chain.ts` | Always asks for a Blockfrost id | **Code** | Cannot start on mainnet or preprod. |
| Evidence bundle script, `proof/check-on-midnight.mjs` (`bboard-ui/src/veilcore/evidence/bundle.ts`) | Asks for "a free Blockfrost project id" | **Code** | That one script stops, in bundles already downloaded too. The offline checks in a bundle still work. New readers cannot get an id since 1 December. |
| Privacy wording that names Blockfrost: nine files in `bboard-ui/src/i18n/` and five in `bboard-ui/src/i18n/privacy-policy/` | Says the service reads the network through Blockfrost | **Code**, five languages, released with the switch and not before | The wording would be wrong. |
| `deployments/mainnet.json` and `deployments/preprod.json` | The second indexer listed is Blockfrost | **Code** (a file edit) | Only our own relay is left, which is not an independent check. |
| Cardano lookup, `sponsor/src/cardano-relay.ts` | Blockfrost's Cardano host is written in | **Code** | Nothing live: stablecoin payment is off everywhere ([royalty-pay.md](../royalty-pay.md)). |
| Websocket rule for Blockfrost, `api/src/indexer-websocket.ts` | The default for Blockfrost's hosts | **Settings:** `VEILCORE_MIDNIGHT_WS_COMPRESSION` | Nothing. |
| DUST and NIGHT | No VeilCore code calls Cardano for them | Nothing | Nothing on our side. Nothing here is a reason to touch DUST settings. |

Nothing in the code assumes Blockfrost's address shape once the settings are given. Records
people already hold are not affected: they stay checkable offline.

## 5. Running our own

Midnight's operator pages are the instructions; follow them, not this summary [12][13].

### What has to run

| Part | Version on 2 Dec 2026 | Why it is needed |
|---|---|---|
| Cardano node | cardano-node 11.0.1 | Midnight follows Cardano. |
| cardano-db-sync and PostgreSQL | db-sync 13.7.1.0, PostgreSQL 17 | **Required, including for a node that makes no blocks.** The Midnight node checks each Midnight block against the Cardano data in that database, and connects to it over TLS only [13][15]. |
| Midnight node | 2.1.101 | Must run in **archive mode** for the indexer; a pruned node makes the indexer fail. The mode is fixed when the database is first made [12][13]. |
| Midnight indexer | `midnightntwrk/indexer-standalone` 4.4.101 | One container. Serves `/api/v4/graphql` and `/api/v4/graphql/ws` on port 8088, with `/ready` for a monitor [12]. |

Check each version against Midnight's compatibility matrix on the day of the set-up [16].

**The Cardano side is the big cost**, and we found no supported way round it. An experimental
project replaces the Cardano node and db-sync with a small database, but it reads Cardano
through Blockfrost, is tested on preprod only, and its own page says not to use it where money
is involved [17]. Not an option.

**The indexer itself wants a Blockfrost id.** The setting
`APP__INFRA__SPO_NODE__BLOCKFROST_ID` is required and must not be empty. It is for stake-pool
data, which VeilCore does not use, and the indexer's page says to use any non-empty placeholder
when those features are not used [12][18]. What the indexer does once Blockfrost stops
answering is **not known** until tried: give it a placeholder from the start.

### Size

Measured on another operator's running mainnet server on 3 December 2026 (24 cores, mostly
idle; 94 GB memory). These are one machine's numbers, not a figure Midnight publishes.

| Part | Memory | Disk |
|---|---|---|
| cardano-node | 18 GB | 225 GB |
| cardano-db-sync | 14 GB | |
| its PostgreSQL | 8 to 10 GB | 590 GB |
| Midnight archive node | 6 to 7 GB | 435 GB |
| Indexer | 9 to 14 GB | 45 GB |
| **Total** | **about 60 GB** | **about 1.3 TB** |

Two thirds of the memory is the Cardano side. Sync from nothing on that machine: the Midnight
archive node took **60 hours** for 3.7 million blocks, and the indexer **just under a week**.
The machine has to stay up, or the sync starts again.

So: **mainnet needs a machine with about 128 GB of memory and 1.5 to 2 TB of fast NVMe disk**,
and it will need more disk over time. Nothing is cleaned up in this release of the node [15],
and no growth rate is published.

**Snapshots.** Cardano's chain can be loaded from a Mithril snapshot [13]. We found none for
db-sync's database, the Midnight archive node or the indexer. That is the third question in
part 7.

### Where to run it

| | Railway (where the relay, sponsor and registry run) | A rented dedicated server |
|---|---|---|
| Fits? | **No.** Its volumes give 3,000 IOPS on every plan, and one volume per service of 1 TB at most [19]. Midnight's page asks for 60,000 IOPS for a Cardano mainnet node [13]. | Yes. The server read for this plan has 128 GB of memory and two 1.92 TB NVMe disks [9]. |
| Cost | Priced by memory and cores: many times the dedicated server for the same size [20]. | One mid-range server's monthly rent, and a one-off set-up fee [9]. |
| What stays on Railway | The relay, the sponsor and the registry, exactly as now. | |

### How the relay fronts it

Nothing new faces the public. The browser keeps talking to our relay; the relay already has the
rate limits ([check-on-chain.md](../check-on-chain.md)), the allowed origins and the fixed
error answers.

- On the server, the indexer and the node's RPC listen on the machine itself only
  (`127.0.0.1`), as Midnight's pages set them up [12].
- A reverse proxy on the server gives them a TLS address and lets in only requests that carry a
  long random key in the address, the same pattern as Blockfrost's project id. The relay and
  sponsor already treat such addresses as secrets and keep them out of logs. Plain `http://`
  is refused by both, so TLS in front is required.
- The firewall allows the proxy's port and the node's peer port and nothing else.
- The relay gets `INDEXER_URL` and `INDEXER_WS_URL`. The sponsor gets those, `NODE_WS_URL` and
  `MAINNET_ENDPOINT_HOSTS`.
- **No wallet seed, operator token or maintenance key ever goes on this server.** It holds
  public chain data, the indexer's own storage secret (made on the server, backed up with it)
  and the proxy's key. If it is broken into, the worst case is wrong or missing answers, which
  the sponsor's start-up check and the check page's second source exist to catch.

### What it costs in work

- **Setting up:** several days for someone at home on a Linux server (four programs, a tuned
  database, TLS between them, a proxy, backups, monitors). Not a job for the maintainer's Mac,
  and not something to learn in the last week of January.
- **Every Midnight upgrade:** every node must be on the new version before the network
  switches. The last one (Ledger 9, November 2026) also needed a new indexer that had to read
  the whole chain again from the start [15]. During such a re-read our endpoint is down unless
  there is a second source.
- **Every Cardano upgrade:** a db-sync upgrade replays its database.
- **Day to day:** the disk filling, db-sync or the node falling behind, the server itself.
  Monitors: the indexer's `/ready`, the relay's existing `/alerts` (it fails when the upstream
  block is over 10 minutes old), disk space, and a heartbeat like the backups have.
- **One server is still one source.** Our own node replaces "depends on Blockfrost" with
  "depends on our server and on us". The goal is two independent sources, of which our own can
  be one ([reliability.md](reliability.md), rule 5).

## 6. Steps

### Prepared by pull request (nothing deployed)

| # | What | Where | State on 13 Dec 2026 |
|---|---|---|---|
| 1 | This plan | `docs/ops/` | This file |
| 2 | A server kit: the set-up files for the Cardano node, db-sync, the Midnight archive node, the indexer, the TLS proxy and the monitors, with versions pinned | New folder | Not started. Waits for the maintainer's merge. |
| 3 | `veilcore-run`: take the four addresses instead of always asking for a Blockfrost id | `veilcore-run/` | In a pull request opened 13 Dec 2026 |
| 4 | Evidence bundle: the check script and notes take any indexer address | `bboard-ui/` | In a pull request opened 13 Dec 2026 |
| 5 | Privacy wording for "our own server", five languages, held until the switch | `bboard-ui/src/i18n/` | A draft pull request opened 13 Dec 2026. **Must not be merged or released before the switch**: the site must not say it until it is true. |
| 6 | The handover runbook: the four-address way beside the Blockfrost id | [runbooks/two-of-three.md](../runbooks/two-of-three.md) | Done with this file |
| 7 | A note that Blockfrost takes no new accounts | [SELF-HOSTING.md](../SELF-HOSTING.md) | Done with this file. The witness guide in `veilcore-api` still needs the same note. |
| 8 | A local test that runs the sponsor and relay against a real standalone indexer on a local chain, to prove the settings path end to end | `sponsor/` | Not started. Waits for the maintainer's merge. |
| 9 | Cardano lookup: a base-address setting. Low priority: nothing live uses it. | `sponsor/` | Not started. Waits for the maintainer's merge. |
| 10 | After the switch: the second indexer in `deployments/*.json`, and the ops pages that name Blockfrost | `deployments/`, `docs/ops/` | After the switch |

A dry run against another preprod endpoint is **not possible** today: we found no preprod
indexer anywhere that works without a key.

### Only the maintainer

**This week**

1. Decide on the server (part 2). The server holds no wallet, token or key of VeilCore's.
2. In the Blockfrost dashboard: delete nothing.
3. Post the question in part 7, if it has not been asked already.

**When the server is full (about two weeks after ordering)**

4. Check it from the Mac, with no wallet and no deploy. In the repository folder:

   ```
   read -s INDEXER_URL; export INDEXER_URL
   read -s INDEXER_WS_URL; export INDEXER_WS_URL
   read -s NODE_WS_URL; export NODE_WS_URL
   export MAINNET_ENDPOINT_HOSTS=<the server's host name>
   npm run check-endpoints -w sponsor
   unset INDEXER_URL INDEXER_WS_URL NODE_WS_URL MAINNET_ENDPOINT_HOSTS; pbcopy < /dev/null
   ```

   After each `read -s`, paste the address and press Enter (nothing shows). It must end
   `RESULT: PASS`. The host name in angle brackets is a placeholder and will not run as typed:
   the real one is written into this step once the server exists. The same command run today
   with only `BLOCKFROST_PROJECT_ID` set shows what a pass looks like.
5. **Relay first.** In Railway, on the service `veilcore-indexer-relay`, add the variables
   `INDEXER_URL` and `INDEXER_WS_URL`. Then open
   `https://veilcore-indexer-relay-production.up.railway.app/health` and `/alerts` (it must say
   `{"ok":true,"problems":[]}`), and one check page on veilcore.org. To go back: remove the two
   variables.
6. **Sponsor second. Code before variables.** A sponsor running code older than 3 December
   2026 refuses these variables and stops. So first deploy it from current `main`:

   ```
   npm run stage -w sponsor
   railway up "<stage folder>" --path-as-root --service veilcore-sponsor-mainnet
   ```

   (The stage step prints the test service's name; do not use the line it prints.) Then add
   `INDEXER_URL`, `INDEXER_WS_URL`, `NODE_WS_URL` and `MAINNET_ENDPOINT_HOSTS` in Railway. A
   Restart does not apply new variables. Wait until
   `https://veilcore-sponsor-mainnet-production.up.railway.app/sponsor/status` says
   `"synced": true` and `"endpoints": "settings"`. The wallet syncs from the start again, so
   this can take hours. Meanwhile records are still saved and still get their Bitcoin and
   timestamp-service dates, and the waiting batches are dated on Midnight afterwards.
7. **Site last**, with the new privacy wording (row 5 above) merged:

   ```
   VITE_INDEXER_RELAY_URL=https://veilcore-indexer-relay-production.up.railway.app/indexer VEILCORE_MAINNET_SPONSOR=https://veilcore-sponsor-mainnet-production.up.railway.app npm run deploy:mainnet
   ```

   then commit `releases/` ("Release list: mainnet") and push.
8. Command-line tools: set the four `VEILCORE_MIDNIGHT_MAINNET_*` addresses with `read -s`
   ([runbook.md](runbook.md), step 4), then `npm run verify:deployment -- --network mainnet`.
9. After a week with no trouble: remove `BLOCKFROST_PROJECT_ID` from the relay and the sponsor.

## 7. The question for Midnight

The answer is not published anywhere we could read. One short question, for Midnight's public
documentation issue on the subject [14]:

> Blockfrost's shutdown notice gives dates for Cardano only. Do Blockfrost's Midnight mainnet
> and preprod indexer and RPC close on the same dates (30 December and 31 January)? Is Midnight
> arranging another public indexer for mainnet, and from when? If the answer is to run our
> own, is there a snapshot for the archive node or the indexer, so a new operator does not
> need two weeks to sync?

## What we could not find out

- Any date for Blockfrost's Midnight endpoints.
- Whether the public issue [14] has an answer. The copy we could read was from 2 December, with
  no replies.
- Whether the mainnet sponsor running now has the 3 December code. Its public status does not
  say; step 6 assumes it does not.
- Whether a rented Midnight node is an archive node, and its limits (option E).
- Whether the indexer runs cleanly with a placeholder Blockfrost id once Blockfrost is gone.
- How fast the server's disk fills.
- The server's price and size were read on 2 December 2026, and not again since.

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
9. Hetzner, AX102 (read 2 Dec 2026). https://hetzner.com/dedicated-rootserver/ax102?country=de
10. Sizes and sync times in part 5: given to us on 3 Dec 2026 by the operator of a running Midnight mainnet node and indexer.
11. GetBlock, pricing. https://getblock.io/pricing.md
12. Midnight, "Run an indexer" (updated 12 Dec 2026). https://docs.midnight.network/nodes/run-an-indexer
13. Midnight's node set-up pages (read 2 Dec 2026). https://docs.midnight.network/nodes/full-node , https://docs.midnight.network/nodes/cardano-db-sync , https://docs.midnight.network/nodes/cardano-node
14. midnight-docs issue 1747 (read as it stood on 2 Dec 2026). https://github.com/midnightntwrk/midnight-docs/issues/1747
15. midnight-node release 2.1.101, 8 Nov 2026 (read 2 Dec 2026). https://github.com/midnightntwrk/midnight-node/releases/tag/node-2.1.101
16. Midnight, compatibility matrix (read 2 Dec 2026). https://docs.midnight.network/relnotes/support-matrix
17. db-sync-alt, experimental (read 2 Dec 2026). https://github.com/midnight-experiments/db-sync-alt
18. midnight-indexer README (read 2 Dec 2026). https://github.com/midnightntwrk/midnight-indexer
19. Railway, volumes reference (read 2 Dec 2026). https://docs.railway.com/volumes/reference
20. Railway, pricing (read 2 Dec 2026). https://railway.com/pricing
