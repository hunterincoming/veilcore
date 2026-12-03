# Not depending on one Midnight provider

A plan, written 2 December 2026. Nothing in it is built or deployed. It says what is known,
what is not, what it would cost, and what to do by which date. Sources are numbered in square
brackets and listed at the end; each was read on 2 December 2026 unless it says otherwise.

## The short version

- **Blockfrost is shutting down.** Its own notice of 1 December 2026 gives dates for Cardano
  only: Preview 15 December 2026, Preprod and IPFS 30 December 2026, Mainnet 31 January 2027
  [1]. **The notice does not mention Midnight at all**, and Blockfrost's status page lists no
  Midnight service [2]. So there is no published date for the Midnight endpoints VeilCore
  uses. "Not before the end of January" is word of mouth from the Midnight community; we have
  nothing in writing.
- **Midnight has published no replacement.** Its endpoints page still names Blockfrost as the
  provider for mainnet and preprod and lists nobody else [3][4]. "Midnight is working on a
  replacement" is also word of mouth.
- **No other provider is confirmed.** Ankr lists Midnight, but its pages name only the old
  testnet, give node RPC only and no indexer, and VeilCore needs the indexer [5][6]. We found
  nothing saying Demeter (the service Blockfrost recommends for Cardano) serves Midnight.
- **Everything on veilcore.org that touches Midnight goes through Blockfrost today**: the
  relay (check pages and the app's reads), the sponsor (dating batches, proving a key,
  claims, licences) and the maintainer's command-line tools. Records people already hold are
  not affected: they stay checkable offline, and new records are still saved and still get
  their Bitcoin and timestamp-service dates (`docs/ops/reliability.md`).
- **Running our own is possible but heavy.** A Midnight node cannot run alone: Midnight's
  documents require a full Cardano node plus cardano-db-sync and PostgreSQL beside it, and the
  indexer needs the Midnight node in archive mode [7][8][9][10]. For mainnet that is one large
  rented server, roughly €260 a month plus a one-off €129 [11], several days to set up, and
  work at every Midnight or Cardano upgrade. Railway is the wrong place for it (below).
- **Recommended:** ask Blockfrost and Midnight for dates in writing this week; make the code
  take any provider's addresses (small changes, listed below, most in protected folders so
  they wait for Hunter); rehearse on preprod before 30 December; decide on a mainnet server by
  5 January if nobody has published a replacement with a date by then.

One thing changed already, on 1 December: **Blockfrost takes no new accounts** [1]. Our
existing project ids keep working until each network closes. Do not delete a Blockfrost
project or its id: it cannot be made again. Anywhere we tell someone else to "get a free
Blockfrost project id" (list in part 2) is advice they can no longer follow.

## 1. What is known, and what is not

| Question | Answer | Source |
|---|---|---|
| Is Blockfrost closing? | Yes. In maintenance mode since 1 Dec 2026: no new accounts, no new features. | [1] |
| Cardano dates | Preview 15 Dec 2026. Preprod and IPFS 30 Dec 2026. Mainnet 31 Jan 2027. Keys work on each network until it closes. Accounts and data deleted after 31 Jan 2027, by 31 Mar 2027 at the latest. | [1] |
| Are the Midnight endpoints named? | **No.** The notice's schedule lists only Cardano Preview, Preprod, IPFS and Mainnet. Its only mention of Midnight is a link to the April 2026 post "Blockfrost Now Supports Midnight". | [1][12] |
| Midnight dates | **Unknown.** Nothing published. Plan as if Midnight preprod could go on 30 Dec and Midnight mainnet on 31 Jan. | |
| What Blockfrost recommends | Demeter (TxPipe) for the Cardano API, Filebase for IPFS. "Your code will not work unchanged": the address changes and each feature has to be checked. No webhooks on Demeter. | [1] |
| Midnight's own endpoints | Retired 9 Oct 2026 (mainnet and preprod); the old RPC hosts were switched off 18 Nov 2026. Preview is still run by Midnight and needs no key. | [3] |
| A Midnight replacement | **Nothing published.** The endpoints page and the networks guide (matrix last updated 30 Nov) still say Blockfrost. The guide does say running your own node and indexer "is still supported". | [3][4][13] |
| Ankr | Lists "Midnight" with a free key. Its pages say Midnight "is at a Testnet stage" and describe node RPC only. No mainnet, no preprod, no indexer named. Not usable until Ankr confirms otherwise. | [5][6] |
| Demeter / TxPipe | No Midnight product found. Unverified either way: ask. | |
| Others | Midnight's endpoints page lists explorers (Midnight Explorer, Subscan, 1AM) and Nethermind's faucet and DUST page, none of which is an indexer or RPC we can point at. | [3] |
| A community member's own node and indexer | Word of mouth. It shows it can be done. Using it would swap one single provider for another, so it counts as a second source, not the only one. | |

Not read: Blockfrost's post on X (the site refuses automated readers) and blockfrost.io's
front page. The dates above are from Blockfrost's own blog post [1] and match the press
reports [14].

**To ask this week** (Hunter sends; both are messages to people outside the team):

1. Blockfrost, support@blockfrost.io [1]: "Do the Midnight Mainnet and Midnight Preprod
   endpoints (midnight-mainnet.blockfrost.io, midnight-preprod.blockfrost.io and the rpc.
   hosts) close on the same dates as Cardano, or on others? Which dates?"
2. Midnight (the forum or the support desk): "Blockfrost's shutdown notice does not mention
   Midnight. Who serves the mainnet and preprod indexer and RPC after Blockfrost, from what
   date, and will the addresses and the key change?"

## 2. Every place VeilCore depends on Blockfrost

"Config" means it can be switched by changing a setting. "Code" means it cannot be switched
without a code change. Protected folders (`sponsor/`, `scripts/`, `bboard-cli/src`) wait for
Hunter's merge whatever the size of the change.

### Midnight

| Where | What it does today | To switch it |
|---|---|---|
| **Relay**, `sponsor/src/indexer-relay.ts` (Railway `veilcore-indexer-relay`) | Builds `https://midnight-<network>.blockfrost.io/api/v0?project_id=…` from `BLOCKFROST_PROJECT_ID`. | **Config.** Set `INDEXER_URL` (must start `https://`) and `INDEXER_WS_URL` (must start `wss://`), both together; they win over the project id. A plain `http://` address on Railway's private network is refused, so our own indexer needs TLS in front (part 3). |
| Relay `/alerts`, `sponsor/src/upstream-check.ts` | Asks the upstream indexer for its latest block. | Nothing: it asks whatever indexer the relay is set to. |
| **Sponsor on mainnet**, `sponsor/src/config.ts` | Mainnet takes its addresses from `BLOCKFROST_PROJECT_ID` only, and **refuses to start** if `INDEXER_URL`, `INDEXER_WS_URL` or `NODE_WS_URL` is set ("remove INDEXER_URL…"). The host `midnight-${network}.blockfrost.io` is written in the code. | **Code** (protected). Let mainnet take all three addresses, https and wss only. Until this is merged and deployed the mainnet sponsor cannot leave Blockfrost. This is the change that matters most. |
| **Sponsor on preprod**, same file | `BLOCKFROST_PROJECT_ID`, or all three of `INDEXER_URL`, `INDEXER_WS_URL`, `NODE_WS_URL`. | **Config.** Set all three. |
| The "plain websocket for Blockfrost" special case, `sponsor/src/ws-diagnostics.ts` and `api/src/indexer-websocket.ts` | For hosts ending `blockfrost.io` only, the compressed websocket protocol is not offered, because Blockfrost's proxy closes the socket otherwise. Any other host gets the library's normal behaviour. | Probably nothing for our own indexer (it is the real indexer, not a proxy). **Unknown until tried.** If another provider's proxy behaves like Blockfrost's, the rule must become a setting instead of a host name: **code**. |
| **Operator tool**, `bboard-cli/src/config.ts` and `bboard-cli/src/launcher/` (`mainnet.ts`, `preprod.ts`, `committee.ts`, `deploy-v2.ts`, `smoke-v2.ts`) | `BlockfrostEnvironment` writes the Blockfrost hosts in code and stops without `VEILCORE_BLOCKFROST_PROJECT_ID` (mainnet) or `VEILCORE_BLOCKFROST_PREPROD_PROJECT_ID` (preprod). | **Code** (protected). Take four addresses (indexer, indexer websocket, node, node websocket) from settings. Without this the committee and maintenance tools cannot reach mainnet once Blockfrost is gone. |
| `veilcore-run/src/chain.ts` | Always asks for a Blockfrost id on mainnet and preprod. | **Code.** Let it take addresses instead. |
| `partner-kit/src/network.ts` (`endpointsFor`) | Blockfrost id, **or** all four addresses given. | **Config** for callers that pass addresses. `partner-kit/record-check` and `partner-kit/mcp` already take an indexer address (`--indexer`, `VEILCORE_INDEXER`). Their help text and README name Blockfrost: wording. |
| `scripts/verify-deployment.mjs`, `deployments/mainnet.json`, `deployments/preprod.json` | Each deployments file lists two indexers: our relay, and Blockfrost with the reader's own project id. `--indexer` takes any address. `scripts/v2/blockfrost.mjs` holds the 403 message. | The files need the second indexer replaced once one exists (protected: `scripts/`). Until then the only keyless one listed is our own relay, which is not an independent check. |
| **Evidence bundle**, `bboard-ui/src/veilcore/evidence/bundle.ts` | Each bundle carries `check-on-midnight.mjs`, which asks for "a free Blockfrost project id", and the bundle's notes say the same. | **Code**, and a five-language wording check. Bundles already downloaded keep the old script; their offline checks are unaffected, and the notes also give the raw indexer question, which works against any indexer. New readers cannot get a Blockfrost id since 1 December. |
| **The site** (`bboard-ui`) | Never calls Blockfrost. It reads through the relay (`VITE_INDEXER_RELAY_URL` at deploy, which becomes `VITE_INDEXER_URL` and `VITE_INDEXER_WS_URL`). | Nothing, as long as the relay's address stays the same. |
| **Privacy wording**, five languages | "That service reads the network through Blockfrost" in `bboard-ui/src/i18n/` (`en-mainnet.ts`, `en-testchain.ts`, `de.ts`, `de-mainnet.ts`, `es.ts`, `es-mainnet.ts`, `fr.ts`, `fr-mainnet.ts`, `ja.ts`), and the Blockfrost row `m.pp.others.blockfrost.*` in `bboard-ui/src/i18n/privacy-policy/{en,de,es,fr,ja}.ts`. | **Code**, all five languages, in the same site release as the switch: the policy must name whoever really receives the sponsor's transactions and the relay's questions. With our own node the row goes away, which is one fewer outside party. |
| Registry repo (`veilcore-api`) | The registry server does not call Blockfrost. `scripts/mirror/witness.mjs` builds the Blockfrost address from `BLOCKFROST_PROJECT_ID` but also takes `MIDNIGHT_INDEXER_URL`; `scripts/mirror/archive-workflow.yml` has the id as an optional secret; `docs/run-a-witness.md` tells witnesses to get a free Blockfrost project. | **Config** for us (`MIDNIGHT_INDEXER_URL`); wording in the witness guide. |
| Docs | `docs/ops/outages.md`, `docs/ops/runbook.md`, `docs/ops/reliability.md`, `docs/ops/incident-response.md`, `docs/SELF-HOSTING.md`, `docs/check-on-chain.md`, `docs/mainnet-sponsor.md`, `docs/test-site.md`, `sponsor/README.md`, `partner-kit/README.md` and others name Blockfrost. | Wording, after the switch is real. Self-hosters reading `docs/SELF-HOSTING.md` today are told to create a Blockfrost project, which they no longer can: that page needs a note now. |
| Monitors (`docs/ops/outages.md`) | "Relay upstream" watches Blockfrost through the relay. | Nothing; it follows the relay's setting. |

### Cardano

| Where | What it does today | To switch it |
|---|---|---|
| `sponsor/src/cardano-relay.ts` (the relay's `GET /cardano/tx/<hash>`) | Calls `https://cardano-<network>.blockfrost.io/api/v0` with `CARDANO_BLOCKFROST_PROJECT_ID`. The host is written in the code. Used only by stablecoin royalty payments, which are **off everywhere** and not live (`docs/royalty-pay.md`). | **Code** (protected): a base-address setting, then a check that the replacement answers `/txs/<hash>`, `/txs/<hash>/utxos` and `/txs/<hash>/metadata` in the same shape. Demeter is offered as Blockfrost-compatible [1]. Nothing live breaks. Cardano preprod closes 30 Dec, so tests of this feature against real preprod stop then. Whether the id is set on any running relay: check in Railway. |
| The sponsor wallet's DUST | Comes from the wallet's NIGHT, which sits on Cardano, and is made by the network itself. No VeilCore code calls Cardano for it. | Nothing on our side, and nothing here is a reason to touch DUST settings or re-register NIGHT (`CLAUDE.md`). Whether the 1AM app or Midnight's DUST page lean on Blockfrost is theirs to say: **unknown**. |
| IPFS | Not used. | Nothing. |

### Code changes, in one list

1. Sponsor: mainnet accepts `INDEXER_URL`, `INDEXER_WS_URL`, `NODE_WS_URL` (`sponsor/`, protected).
2. Operator tool: four address settings instead of a Blockfrost id (`bboard-cli/src`, protected).
3. `veilcore-run`: the same.
4. Websocket rule: keep for Blockfrost; add a setting only if another provider needs it.
5. Cardano relay: a base-address setting (`sponsor/`, protected).
6. Evidence bundle script and notes: any indexer address, no Blockfrost id; five languages.
7. Privacy wording in five languages, released with the switch.
8. `deployments/*.json`: a second, independent indexer once one exists (`scripts/` reads it, protected).
9. Later, not needed for the deadline: the relay and sponsor try a second address when the
   first fails. Without it, two sources still means a person changing a setting by hand.

Items 1 to 3 are small and can be ready before any provider is chosen: they only add a way in,
and Blockfrost keeps working through them until it closes.

## 3. Running our own

### What has to run

Midnight's operator pages are the instructions; follow them, not this summary [7][8][9][10][15].

| Part | Version today | Why it is needed |
|---|---|---|
| Cardano node | cardano-node 11.0.1 [9] | Midnight follows Cardano. |
| cardano-db-sync + PostgreSQL | db-sync 13.7.1.0, PostgreSQL 17 [8] | **Required, including for a node that makes no blocks.** The full-node and RPC-node pages list a db-sync database as a prerequisite, and the node "verifies each Midnight block against the Cardano data in that database" [7][15]. Node 2.1.101 connects to it over TLS only [16]. |
| Midnight node | 2.1.101 on mainnet, preprod and preview [13][16] | Must run in **archive mode** (`--state-pruning archive --blocks-pruning archive`) for the indexer; a pruned node makes the indexer fail. The mode is fixed when the database is first made [7][10]. |
| Midnight indexer | `midnightntwrk/indexer-standalone` 4.4.101 [10][13] | One container, two SQLite files. Serves `/api/v4/graphql` and `/api/v4/graphql/ws` on port 8088, with `/ready` for a monitor [10]. |

**The Cardano side is the big cost.** We found no supported way round it:

- An experimental project, `midnight-experiments/db-sync-alt`, replaces the Cardano node and
  db-sync with a small database. It reads Cardano **through Blockfrost**, is tested on preprod
  only, and its own page says not to use it where money is involved [17]. Not an option.
- Renting only the db-sync database from a Cardano provider might remove most of the cost.
  Whether any provider offers one that the Midnight node accepts (TLS, its query load, the
  right db-sync version) is **unknown**. Worth one question to Demeter.

**The indexer itself wants a Blockfrost id.** `APP__INFRA__SPO_NODE__BLOCKFROST_ID` is
required and must not be empty; it is for stake-pool data, which VeilCore does not use, and
the indexer's own page says to "use any non-empty placeholder if you are not exercising SPO
features" [10][18]. A change to point it at another Cardano API has been open since 18 October
and is not merged [19]. What the indexer does when Blockfrost stops answering is **unknown**
until tried: test it on preprod by giving it a placeholder from the start.

### Size

| | Cardano mainnet side | Cardano preprod side |
|---|---|---|
| Cardano node | 4 cores, 32 GB memory, 320 GB NVMe, 60,000 IOPS [9] | 4 cores, 16 GB, 40 GB, 30,000 IOPS [9] |
| db-sync + PostgreSQL | 32 GB or more; the required mainnet tuning assumes about 64 GB (16 GB buffers, 48 GB cache). 320 GB disk in a 2025 guide [8][20] | about 32 GB memory, 20 GB disk in the same guide [20]; 59 GB measured on preprod in 2026 [17] |
| Midnight node | 8 cores, 32 GB (2025 guide; disk "TBD") [20] | 4 cores, 16 GB [20] |
| Midnight node disk | **Unknown for an archive node.** Mainnet ledger storage alone had reached 180 GB by November 2026 and is never cleaned up in this release [16]. | 339 GB measured for a preprod archive node [17] |
| Indexer | **Unknown** (no figures published) | **Unknown** |

**Measured on a running mainnet box (3 Dec 2026).** A community operator who runs his own
Midnight mainnet node and indexer gave us his numbers (24 cores, mostly idle; 94 GB memory):

| Part | Memory | Disk |
|---|---|---|
| cardano-node | 18 GB | 225 GB |
| cardano-db-sync | 14 GB | |
| its PostgreSQL | 8–10 GB | 590 GB |
| Midnight archive node | 6–7 GB | 435 GB |
| Indexer | 9–14 GB | 45 GB |
| **Total** | **about 60 GB** | **about 1.3 TB** |

Two thirds of the memory is the Cardano side the Midnight node needs. Sync from scratch: the
Midnight archive node took **60 hours** for 3.7 million blocks; the indexer took **just under
a week**. He does not think a laptop can do it, and the box has to stay up, or the sync starts
again.

Read together: **mainnet needs a machine with about 128 GB of memory and 1.5 to 2 TB of fast
NVMe disk**, and it will need more disk over time, with no published growth rate. **Preprod
needs about 64 GB and 500 GB or more.** These are our sums from the sources, not a figure
Midnight publishes.

**Time to first sync: about a week for mainnet**, going by the measured figures above (the
indexer is the slow part). Before that figure:  Cardano's chain can be loaded from a Mithril
snapshot in about 20 minutes for the test networks, longer for mainnet [9]. db-sync then has
to fill its database and reach 99% before the Midnight node may start; no time is given, and
without the tuning it "will take an extremely long time" [8]. An older guide says "several
hours" each for Cardano and for Midnight [20]. The indexer then reads every block from the
first one; "takes a while" [10]. Allow a week from order to a synced preprod, and learn the
real numbers there before promising anything for mainnet.

**Snapshots.** Mithril for Cardano [9]. None found for db-sync's database, the Midnight node
or the indexer. The node can warp-sync, with a warning about when [16]; whether an archive
node can is **unknown**.

### Where to run it

| | Railway | A rented dedicated server (Hetzner as the example) |
|---|---|---|
| Fits? | **No.** Volumes give 3,000 IOPS on every plan [21]; Midnight's page asks 60,000 for a Cardano mainnet node and 30,000 for a test network [9]. One volume per service, 1 TB at most without an enterprise plan [21]. | Yes. |
| Cost, mainnet | About 10 US dollars per GB of memory per month and 20 per core [22]: 128 GB alone is over 1,200 dollars a month before disk. | AX102: 128 GB, two 1.92 TB NVMe disks, **€259 a month plus €129 once**, before VAT [11]. |
| Cost, preprod | Same problem, smaller. | A second, smaller server. **Price not checked**; Hetzner's auction list starts at €84.70 a month [23]. Or keep preprod on whatever replaces Blockfrost and run only mainnet ourselves. |
| What we keep on Railway | The relay, the sponsor and the registry, exactly as now. | |

So: **about €260 to €350 a month** for mainnet alone or mainnet plus preprod, plus set-up.
These are list prices read on 2 December 2026, before VAT.

### How the relay fronts it

Nothing new faces the public. The browser keeps talking to our relay on Railway; the relay
already has the rate limits (240 questions a minute per address, `docs/check-on-chain.md`),
the allowed origins and the fixed error answers.

- On the server, the indexer and the node's RPC listen on the machine itself only
  (`127.0.0.1`), as Midnight's pages set them up [10][15].
- A reverse proxy on the server (Caddy or nginx) gives them a TLS address and lets in only
  requests carrying a long random key in the address, the same pattern as Blockfrost's
  project id. The relay and sponsor already treat such addresses as secrets and keep them out
  of logs.
- The firewall allows the proxy's port and the node's peer port (30333) and nothing else [15].
- The node runs with `--rpc-methods Safe` [15].
- The relay gets `INDEXER_URL` and `INDEXER_WS_URL`; the sponsor gets those and `NODE_WS_URL`.
- **No wallet seed, operator token or maintenance key ever goes on this server.** It holds
  public chain data, the indexer's own storage secret (made on the server, backed up with it)
  and the proxy's key. If it is broken into, the worst case is wrong or missing answers, which
  the check page's second source and the sponsor's fork check exist to catch.

### What it costs in work

Honestly, for two people:

- **Setting up:** several days for someone at home on a Linux server (four programs, a tuned
  database, TLS between them, a proxy, backups, monitors). Not a job for the maintainer's Mac,
  and not something to learn during the last week of January.
- **Every Midnight upgrade:** every node must be on the new version before the network
  switches; the last one (Ledger 9, November) also needed TLS turned on for the database, and
  a new indexer that had to **read the whole chain again from the start** [7][10][16]. During
  that re-read our endpoint is down unless there is a second source.
- **Every Cardano upgrade:** a db-sync upgrade "is not just a binary swap"; the database is
  replayed [8].
- **Day to day:** disk filling (nothing is cleaned up yet), db-sync or the node falling
  behind, the server itself. Monitors: the indexer's `/ready`, the relay's existing `/alerts`
  (it already fails when the upstream block is over 10 minutes old), disk space, and a
  heartbeat like the backups have.
- **One server is still one source.** Our own node replaces "depends on Blockfrost" with
  "depends on our server and on us". The goal is two independent sources, of which our own
  can be one.

## 4. Recommendation, with dates

**Order of preference**, as asked: Midnight's replacement, then another provider, then our
own. But the lead times run the other way: a provider is a setting change once the code
allows it, while our own takes weeks. So prepare the slow one on preprod now, and decide about
mainnet on a fixed day.

### By Tuesday 15 December

Hunter:

1. Send the two questions in part 1. Put the answers in this file.
2. In the Blockfrost dashboard: confirm there is a **Midnight Mainnet** and a **Midnight
   Preprod** project, note each plan and its renewal date, and delete nothing. If a paid plan
   renews before the end of January, let it.
3. In Railway, look at the relay services' variables: is `CARDANO_BLOCKFROST_PROJECT_ID` set
   anywhere? (Names only; never copy a value into chat.)
4. Decide whether to rent a preprod-sized server now for the rehearsal below. Without it the
   only rehearsal possible is against someone else's endpoint, if one appears.

Agents (pull requests, nothing deployed):

5. Code changes 1 to 3 in part 2, each with tests, for Hunter to merge (protected folders).
6. A note at the top of `docs/SELF-HOSTING.md` and the witness guide that Blockfrost takes no
   new accounts.

### By Wednesday 30 December

Plan as if Midnight preprod on Blockfrost ends this day.

7. **Rehearse on preprod**, whichever source exists first (our own preprod server, Midnight's
   replacement, or another provider). The rehearsal is done when all of these are true:
   - the test relay answers `/health` and `/alerts` with `{"ok":true,"problems":[]}` on the
     new source;
   - a check page on test.veilcore.org finds a batch's date on Midnight;
   - the preprod sponsor reaches `"synced": true` on `/sponsor/status` and anchors a batch;
   - one record is sealed end to end on the test site;
   - written down: how long each sync took, how much disk each part used, whether the
     websocket needed the plain-protocol rule, whether the sponsor had to start its wallet
     sync from the beginning (Midnight says sync state does not carry from one indexer
     service to another [24]), and what the indexer did with a placeholder Blockfrost id.
8. The switch itself is settings only on preprod. In Railway, on the preprod sponsor: set
   `INDEXER_URL`, `INDEXER_WS_URL` and `NODE_WS_URL` (all three). On a preprod relay run on
   its own: `INDEXER_URL` and `INDEXER_WS_URL`. A variable change redeploys; a Restart does
   not apply it. The exact addresses depend on the source and are **unknown** today.
9. If no source exists by 30 December and Blockfrost's Midnight preprod stops: the test site
   loses its Midnight date until one does. veilcore.org is not affected.

### Tuesday 5 January: the mainnet decision

10. If by this day neither Midnight nor a provider has **published** mainnet indexer and RPC
    addresses with a start date before 31 January: order the mainnet server and start its
    sync. A from-scratch sync measured about a week (indexer) on a running mainnet box, plus
    the Cardano side first, so allow two weeks: 5 January is the latest safe day, not a
    comfortable one.
    Also worth asking first: a shared box with other Midnight teams who face the same
    problem, splitting the cost. One operator already offered to talk about it. A shared
    source is still one source, so the sponsor's start-up check (change 1) and a second
    source in `deployments/mainnet.json` matter more, not less.
11. If one has: switch preprod to it first (step 7 again), then mainnet, and keep our own
    preprod server as the second source or let it go.

### By Sunday 17 January (two weeks before 31 January)

12. Mainnet off Blockfrost, in this order (the usual order: registry, sponsor, site):
    - **Relay first.** Railway → `veilcore-indexer-relay` → Variables → set `INDEXER_URL` and
      `INDEXER_WS_URL`. Check `/health`, then `/alerts`, then one check page on veilcore.org.
      To go back: remove the two variables.
    - **Sponsor second**, only after change 1 is merged and deployed the usual way
      (`npm run stage -w sponsor`, then
      `railway up "<stage folder>" --path-as-root --service veilcore-sponsor-mainnet`). Deploy
      the code first, then add `INDEXER_URL`, `INDEXER_WS_URL` and `NODE_WS_URL`: today's code
      refuses those variables on mainnet and would stop. Wait for `"synced": true` on
      `/sponsor/status`; a fresh sync can take hours. Meanwhile records are still saved and
      still get their Bitcoin and timestamp-service dates, and the sponsor anchors the waiting
      batches afterwards, oldest first (`docs/ops/reliability.md`).
    - **Site last**, with the privacy wording for the new source in all five languages:
      the usual `npm run deploy:mainnet` with the relay and sponsor addresses, then commit
      `releases/` and push.
13. Operator tool (change 2) tried once against the new source with a read-only command,
    before it is needed for anything that matters.

### By Sunday 31 January

14. Nothing of ours reads Blockfrost. `docs/ops/outages.md`, the runbook and the other pages
    in part 2 say the new source. `deployments/mainnet.json` lists a second indexer that is
    not ours, if one exists.
15. Then, not before: cancel any paid Blockfrost plan (Blockfrost cancels what is left on
    31 January anyway [1]).

## The biggest unknowns

1. **When Blockfrost's Midnight endpoints close.** Not in any notice.
2. **Whether Midnight or anyone else will serve mainnet indexer and RPC, and from when.**
3. **Sync time and disk:** now measured on one mainnet box (about 1.3 TB, about 60 GB memory,
   about a week from scratch). Still unknown: how fast the disk grows.
4. **Whether the indexer runs cleanly with no Blockfrost behind its stake-pool part.**
5. Whether a rented db-sync database can stand in for our own Cardano side.

## Sources

1. Blockfrost, "Blockfrost is Shutting Down", 1 Dec 2026. https://blog.blockfrost.io/blockfrost-is-shutting-down/
2. Blockfrost status page. https://status.blockfrost.io
3. Midnight, "Environments and endpoints". https://docs.midnight.network/relnotes/network
4. Midnight, "Networks and environments". https://docs.midnight.network/guides/networks-and-environments
5. Ankr, Midnight chain page (last updated 30 Nov 2026). https://www.ankr.com/docs/rpc-service/chains/chains-api/midnight/
6. Ankr, "Midnight RPC Now Live On Ankr!", 17 Jul 2025. https://www.ankr.com/blog/midnight-rpc-now-live-on-ankr/
7. Midnight, "Set up full node". https://docs.midnight.network/nodes/full-node
8. Midnight, "Set up Cardano-db-sync". https://docs.midnight.network/nodes/cardano-db-sync
9. Midnight, "Set up Cardano Node". https://docs.midnight.network/nodes/cardano-node
10. Midnight, "Run an indexer". https://docs.midnight.network/nodes/run-an-indexer
11. Hetzner, AX102. https://hetzner.com/dedicated-rootserver/ax102?country=de
12. Blockfrost, "Blockfrost Now Supports Midnight", 16 Apr 2026. https://blog.blockfrost.io/blockfrost-supports-midnight/
13. Midnight, compatibility matrix (last updated 30 Nov 2026). https://docs.midnight.network/relnotes/support-matrix
14. crypto.news, "Blockfrost to shut down Cardano mainnet API on Jan. 31". https://crypto.news/blockfrost-cardano-mainnet-api-shutdown/ ; 24/7 Wall St., 2 Dec 2026. https://247wallst.com/investing/cryptocurrency/2026/12/02/what-cardano-could-lose-as-blockfrost-shuts-down-its-mainnet-api/
15. Midnight, "RPC node". https://docs.midnight.network/nodes/rpc-node ; overview, https://docs.midnight.network/nodes
16. midnight-node release 2.1.101, 8 Nov 2026. https://github.com/midnightntwrk/midnight-node/releases/tag/node-2.1.101
17. db-sync-alt (experimental). https://github.com/midnight-experiments/db-sync-alt
18. midnight-indexer README. https://github.com/midnightntwrk/midnight-indexer
19. midnight-indexer pull request 1688, "make Blockfrost base URL configurable" (open). https://github.com/midnightntwrk/midnight-indexer/pull/1688
20. Midnight forum, "How to Become a Midnight Block Producer", 12 Aug 2025 (hardware table). https://forum.midnight.network/t/guide-how-to-become-a-midnight-block-producer/258
21. Railway, volumes reference. https://docs.railway.com/volumes/reference
22. Railway, pricing (monthly figures worked out from the per-second rates). https://railway.com/pricing
23. Hetzner, AX52 page (auction price line only). https://hetzner.com/dedicated-rootserver/ax52
24. Midnight, "State of the Network - October 2026". https://midnight.network/blog/state-of-the-network-october-2026
