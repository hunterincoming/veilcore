# Turning on the mainnet sponsor (for the operator)

What it gives veilcore.org: batches dated automatically, and from the browser the record-key
stamp, "prove it by link" and the DNA pairing date, with VeilCore paying the network fee.
Licences, royalties and lab hand-overs too, once `MAINNET_AGREEMENTS` is on in the deployed
sponsor and the site is built with licences on (docs/agreements-live.md, "Going live").

What is safe about it: the sponsor wallet is a NEW wallet made only for this, holding a small
amount of NIGHT. Its key sits on Railway, so never put more NIGHT in it than you'd accept losing.
It pays only for VeilCore's pinned contract and only the three browser calls plus the anchoring
job. Each fee is capped, each day is capped, and so is each visitor. It refuses to start with
your deployer or 1AM addresses, with the maintenance key, or without every limit set. Worst
case: one day's budget is used up and it waits until the next day.

Do the steps in order. Each one says how you know it worked.

## 1. The relay (if not done yet)

`docs/check-on-chain.md`, steps 1 to 4. You need its address for steps 5 and 6.

## 2. The sponsor wallet: a new wallet in the 1AM app (done 18 Oct)

A separate wallet made in the 1AM app only for the sponsor, NOT the 1AM wallet that deployed
the contract. Put a small amount of NIGHT in it (about 100). In the app, its NIGHT makes DUST
for its own DUST address, so nothing needs pointing anywhere. Wait until the app shows DUST.

## 3. Its seed for Railway (your Mac, 2 minutes)

```
cd ~/Desktop/veilcore
git pull
npm run seed-from-phrase -w sponsor
```

Paste the NEW wallet's 24 words when asked (nothing shows). It prints the wallet's address
and DUST address: check both against the new wallet in the 1AM app. They must match. The seed
is put on your clipboard for step 4's `SPONSOR_SEED`; clear it after with `pbcopy < /dev/null`.

Also copy the MAIN 1AM wallet's two Midnight addresses (its address, `mn_addr1…`, and its DUST
address, `mn_dust1…`). They go in `SPONSOR_FORBIDDEN_ADDRESSES`, so the sponsor refuses to run
as that wallet.

## 4. Railway: the service (15 minutes)

In the VeilCore project: **+ Create → Empty Service**, name it `veilcore-sponsor-mainnet`.

**Variables → Raw Editor**, paste and fill the four marked lines:

```
SPONSOR_NETWORK=mainnet
SPONSOR_SEED=<paste from step 3>
SPONSOR_FORBIDDEN_ADDRESSES=<1AM mn_addr1…>,<1AM mn_dust1…>
VEILCORE_CONTRACT_ADDRESS=a04de0a2684f3713276325649540c7278ffd07cba8b014e7489844f319a02347
BLOCKFROST_PROJECT_ID=<your Midnight Mainnet Blockfrost id>
PROOF_SERVER_URL=http://proof-server-ledger9.railway.internal:6300
STATE_DIR=/data
ALLOWED_ORIGINS=https://veilcore.org,https://www.veilcore.org
TRUST_PROXY_HOPS=1
MAX_FEE_DUST=5
DAILY_BUDGET_DUST=60
LIMIT_PER_NETWORK_DAY=60
LIMIT_PER_NETWORK_HOUR=30
SPONSOR_STATUS_TOKEN=<64 random characters: run `openssl rand -hex 32` on your Mac>
REGISTRY_URL=https://veilcore-api-production.up.railway.app
REGISTRY_OPERATOR_TOKEN=${{veilcore-api.VEILCORE_OPERATOR_TOKEN}}
ANCHOR_EVERY_MINUTES=60
```

The last token line is a Railway reference: it copies the registry's token without you
pasting it. Never add a maintenance key or the 1AM phrase.

- **Settings → Volumes:** add one, mount path `/data`. (The first start on an empty volume stops once and
  gives a code for `SPONSOR_TAKE_OVER`: sponsor/README.md, "One paying sponsor per wallet". Never make a
  sponsor with Railway's Duplicate.)
- **Settings → Networking → Generate Domain.** Copy the address.

Upload it from your Mac:

```
cd ~/Desktop/veilcore
npm run stage -w sponsor
railway up ../veilcore-sponsor-deploy --path-as-root --service veilcore-sponsor-mainnet
```

It worked when the deploy log shows `sponsor wallet` with the DUST address from step 2, then
`listening`. Open `https://<its address>/sponsor/status`. Wait until it says
`"synced": true` (the first sync can take a while), with `"network":"mainnet"` and
`"anchorer":{"enabled":true…`.

If the log says the sponsor will not start, it lists every problem in plain words.

## 5. Deploy veilcore.org with it

```
cd ~/Desktop/veilcore
VITE_INDEXER_RELAY_URL=https://<relay address>/indexer VEILCORE_MAINNET_SPONSOR=https://<sponsor address> npm run deploy:mainnet
```

It checks the sponsor (mainnet, VeilCore's contract, synced, anchoring on) and the relay
before building, and stops with the reason if anything is off. The release list is written into
the checkout only after the upload has succeeded. Commit it and the changelog only after the
output says `veilcore.org is live` (if it says `NOT DEPLOYED`, stop), preferably in the one-line
form it prints, chained after the deploy with `&&`:
`<the deploy command> && git add releases CHANGELOG.md && git commit -m "Release list: mainnet" && git push`.

## 6. Test it together (20 minutes)

On veilcore.org, with made-up details you are fine having on mainnet:

1. Make a record. Within the hour its page shows the batch dated on Midnight.
2. Its record-key stamp goes through (the page says so).
3. Make a prove link and open it on your phone: it checks.
4. Add a DNA file and date the pairing.

Send me `/sponsor/status` with the token. From your Mac, without the token showing on screen
or in the shell's history: copy `SPONSOR_STATUS_TOKEN` from Railway, run `read -s TOKEN`,
paste, Enter, then
`curl -s -H "x-operator-token: $TOKEN" https://<sponsor>/sponsor/status; unset TOKEN; pbcopy < /dev/null`.
The fees it shows set the real caps.

## 7. The alarm (10 minutes, once)

On 31 Oct 2026 the stamping job failed for hours, "could not balance dust": the service was
still running a wallet with no DUST. The public status said `"alert":true`, but nothing was
watching it, and it was found only because a record stayed undated. So the sponsor has an
address for an outside monitor: `GET /sponsor/alerts` answers **200** when nothing needs you
and **503** with codes when something does:

- `anchoring-failing`: three stamping runs in a row failed.
- `sync-stalled`: the wallet sync has made no progress for 30 minutes.
- `not-synced`: still not synced three hours after starting.
- `fuel-low`: under `ALERT_DUST_LOW_DUST` DUST left (default 50, ten stamps at the default cap),
  or under `ALERT_FUEL_RUNWAY_DAYS` days left (default 7) at the rate the balance has been
  falling. With `fuel-low`, the answer also says `fuelRunwayDays` (whole days) once the sponsor
  has six hours of readings since it started. No figure means DUST isn't falling, or there
  aren't enough readings yet. The operator's `/sponsor/status` always shows `fuelRunwayDays`
  (`null` in those two cases).
- `fork-mismatch`: the wallet, midnight-js and the chain don't agree which side of Midnight's
  Ledger 9 fork the network is on (step 8.6). Fees would be built for the wrong ledger.
- `authority-changed`: a maintenance key was used. A VeilCore contract's authority counter or
  one of its verifier keys is not what `deployments/mainnet.json` says. Checked every ten
  minutes, raised when two reads in a row show it; it stays up until a sponsor build with the chain's values as its pins is deployed
  (sponsor/README.md, "When a verifier key changes"). What to do: docs/ops/outages.md.

Codes only: no balances, no error text, no token.

**Where the sponsor's DUST comes from (corrected 19 Nov 2026).** This step used to say the
wallet "holds no NIGHT of its own, so its DUST doesn't refill". That was wrong, and it
contradicted step 2. What is true:

- The sponsor wallet holds NIGHT. It got about 100 NIGHT when it was set up (step 2). When the
  sponsor moved to a new wallet on 24 Oct, its NIGHT went to the new wallet and DUST
  generation was started there.
- In the 1AM app, a wallet's NIGHT makes DUST for its own DUST address all the time, up to a
  cap set by how much NIGHT it holds. So the sponsor's DUST refills by itself while the NIGHT
  stays in that wallet.
- The sponsor's code never moves NIGHT and never changes DUST settings. It only reads the DUST
  balance (`sponsor/src/wallet.ts`, `dustBalance`) and spends DUST on fees.
- Not checked from here: how much NIGHT the wallet holds today, and how fast it makes DUST.
  Only the 1AM app shows those.

So `fuel-low` means either fees are using DUST faster than the NIGHT makes it, or the DUST
isn't being made. The second happened on 31 Oct: the service ran an old wallet that had no
DUST. What to do:

1. With the operator token, open `/sponsor/status` (the command in step 6). Check
   `dustBalanceSpecks` and `fuelRunwayDays`. Check the DUST address in the deploy log
   (`sponsor wallet`) is the sponsor wallet's DUST address in the 1AM app.
2. In the 1AM app, check the sponsor wallet still holds its NIGHT and shows DUST.
3. If the addresses match and DUST is being made but the runway is short, the sponsor is
   spending faster than its NIGHT refills. There are two fixes. One: lower `DAILY_BUDGET_DUST`.
   Two: send the wallet more NIGHT from the 1AM app, keeping to what you'd accept losing (the
   top of this page). More NIGHT should make more DUST a day. Not checked from here: whether
   the app starts generating on the added NIGHT by itself. Look in the app, and watch
   `fuelRunwayDays` over the next day.
4. Never re-register NIGHT or change DUST settings on the main 1AM wallet, and never put a
   retired sponsor seed back.

1. Make a free account at uptimerobot.com (free plan: checks every 5 minutes, any use).
2. **Add New Monitor → HTTP(s)**. URL: `https://veilcore-sponsor-mainnet-production.up.railway.app/sponsor/alerts`.
   Name: `VeilCore stamping (mainnet)`. Interval: 5 minutes.
3. Alert contacts: your email, and the UptimeRobot app on your phone for a push.
4. Save. It shows **Up**. If it shows **Down**, open the address in a browser: the codes say why.

Optional: a second monitor on the test sponsor's `/sponsor/alerts`, so test-site problems
show up too.

## 8. After Midnight's Ledger 9 fork (6 November 2026)

Mainnet moved to Ledger 9. The `ledger-9` branch moves the site, sponsor and tools to
midnight-js 5, which calls VeilCore's unchanged Ledger 8 contract on either ledger. A proof
server serves one ledger, so the mainnet sponsor needs a 9.0.1 one.

**What went wrong on 8 November, and the fix.** After the fork the sponsor still pointed at the
8.1.3 proof server, so anchoring failed. Two things got in the way of the new one: the tag
`9.0.0` is not published on Docker Hub (use `9.0.1`), and a service made with Railway's
**New project** lands outside the sponsor's project and environment, where the private address
`proof-server-ledger9.railway.internal` doesn't reach it. Create it inside the existing project
and environment (**veilcore-api / production**). With that done, the scheduled job dated
batch `B-20261108-0AF6` at block 3370721 on its own, for about 0.21 DUST.

**What the chain side needs.** Midnight's support matrix for Ledger 9 mainnet names indexer
**4.4.101, re-indexed from genesis** (not 4.4.0-rc.6). VeilCore runs no indexer: the sponsor
and the relay read Blockfrost's. Before step 8, make sure Blockfrost serves 4.4.101 (their
status page or support); step 7 shows it answers on Ledger 9.

Do these in order. Each says how you know it worked.

1. **Merge.** Merge the `ledger-9` pull request once CI is green.
2. **Your Mac.** In the repository folder: `git checkout main`, `git pull`, then `npm ci`
   (Node 24 and npm 11.6.2: `node -v` and `npm -v` say so).
3. **Proof server.** Railway → the **veilcore-api** project, **production** environment (not
   "New project") → New → Docker Image →
   `midnightntwrk/proof-server@sha256:90e36a14f92c2004127f0ed1cfd6ee89d770cf1f6e9cd7f02026ffd4ecb42f37`
   (9.0.1, the digest from Midnight's release notes, tag `proof-server-9.0.1`). Railway refuses a
   tag and a digest together; if it refuses the digest form, use `midnightntwrk/proof-server:9.0.1`
   and check the digest Railway shows for the deploy is the one above. There is no 9.0.0 image.
   Start command `midnight-proof-server -v`, name it `proof-server-ledger9`, no public domain.
   Leave `proof-server` (8.1.3) alone: preprod uses it. Done 8 November.
4. **Point the sponsor at it, BEFORE the new code.** `veilcore-sponsor-mainnet` → Variables:
   `PROOF_SERVER_URL=http://proof-server-ledger9.railway.internal:6300`. The running code
   accepts any http address, so this is safe to do first.
5. **Deploy the sponsor.** `npm run stage -w sponsor`, then
   `railway up "<stage folder>" --path-as-root --service veilcore-sponsor-mainnet` (the stage
   step prints a line for the TEST service: don't use it). The first start sets aside the
   wallet sync progress saved before the fork and syncs from the start; that can take an hour.
6. **Wait until synced.** `https://<sponsor>/sponsor/status` shows `"synced": true` and
   `"fork": {"protocolVersion": …, "ledger": "v9", "agree": true}`. `/sponsor/alerts` must not
   show `fork-mismatch` (the wallet would pay for the wrong ledger; send the log line
   "fork check").
7. **Relay liveness.** `curl -s https://<relay>/health` says `"ok":true`, and

   ```
   curl -s -X POST https://<relay>/indexer -H 'content-type: application/json' \
     -H 'origin: https://veilcore.org' -d '{"query":"{ block { height protocolVersion } }"}'
   ```

   answers with a recent block and a `protocolVersion` of 2000000 or more.
8. **Site, paused first.**
   `VITE_DATING_PAUSED=true VITE_INDEXER_RELAY_URL=<relay>/indexer VEILCORE_MAINNET_SPONSOR=<sponsor> npm run deploy:mainnet`.
   Visitors see "Dating on Midnight is paused…" in their language, and the dating, stamp and
   proof buttons are off while you check the next step.
9. **One real call.** Let the sponsor's anchoring job date a batch: its log line
   `anchoring: recorded` with a block height means the call finished `SucceedEntirely`. With
   the operator token, `/sponsor/status` shows `lastFeeSpecks` (per circuit, for visitors'
   calls) next to `maxFeeSpecks`, and the anchoring log shows `paidFeesSpecks`: each must be at
   or under the cap (10^15 SPECKs = 1 DUST).
   Once the job has dated a batch on mainnet on its own schedule (not a call made by hand),
   flip `SCHEDULED_ANCHORING_RUN_ON_MAINNET` to `true` in `bboard-ui/src/config/copy.ts` in a
   reviewed commit: until then every page says records are batched and dated on Midnight, and
   claims no cadence. Done 8 November (batch `B-20261108-0AF6`): the pages now say batches are
   anchored automatically, and still name no interval.
10. **Site, live.** The step 8 command without `VITE_DATING_PAUSED=true`.
11. **Commit the release list and the changelog**, only after step 10's output says
    `veilcore.org is live` (the list is written only after a successful upload). Best chained
    onto the step 10 command with `&&`:
    `git add releases CHANGELOG.md && git commit -m "Release list: mainnet" && git push`.

**Fees after the fork.** Ledger 9 sets a minimum block price of 10. Midnight's starting
parameters for both ledgers already price a full block at 10, and wallet SDK 2 charges the
chain's current prices (the latest synced block's parameters), so the sponsor's fees follow
the chain. Worked out offline at those prices for the real contract's calls (proof bytes left
out; they add a little block usage): `anchor` about 0.43 DUST (0.54 with the 5-block margin
the wallet adds), `proveOwnership` about 0.20 DUST (0.25 with the margin), the same on either
ledger. That is about a tenth of `MAX_FEE_DUST=5`, so no new cap is proposed. If step 9 shows
a fee over 2.5 DUST, the chain's price has climbed well above the floor: raise `MAX_FEE_DUST`
to twice the fee seen, and `DAILY_BUDGET_DUST` to match, rather than refusing visitors.

**Known issue in Ledger 9: a fee paid with one DUST spend (checked 14 November 2026).**
Midnight's Ledger 9 release notes list ledger issue 838: "A contract call whose fee is paid
with exactly one DUST spend can be rejected with `OutsideTimeToDismiss`. The same call is
accepted with zero, two, or more DUST spends." Their workaround is to pay with two or more
spends; the fix is in ledger 9.1.0.2, a release candidate on 14 November, and is on the client
side only (docs.midnight.network/relnotes/ledger-9,
github.com/midnightntwrk/midnight-ledger/issues/838).

- **What it is.** Nothing to do with the clock. The node works out how long a transaction
  takes to check and throw away, and allows the larger of 15 ms and 2 µs for each byte of the
  transaction. The client fills a call's guaranteed part up to a budget that leaves no room
  for checking the call's own proof. A call that just fits, with one DUST spend, comes to
  16.2 ms, so the node refuses it unless the transaction is 8,110 bytes or more. With no spend
  the figure is 3.8 ms lower. Each further spend adds 2.7 ms and 3,000 bytes (6 ms more
  allowed). It is the same answer every time for the same call on the same contract state.
- **How the sponsor pays.** `sponsor/src/wallet.ts` (`payAndSubmit`, `balanceUnbound`) asks
  the wallet SDK (2.0.0) to add the fee. The SDK takes the smallest DUST coin first and
  another only when that does not cover the fee, and a wallet has one DUST coin for each
  piece of NIGHT it holds. So a fee is normally exactly one spend, and nothing at the call
  chooses that.
- **How the sponsor stands: not affected, as far as can be worked out offline.** Every call
  the sponsor pays for (the 18 visitor calls, the 3 claims calls, `anchorBatch`,
  `sealRevocations`) was built from the compiled contracts and priced with Midnight's own
  ledger code (the client's 9.1.0.0 and the node's 9.1.0.1, the starting parameters), with
  one spend, on a new contract, and the heaviest again on one with 400 records. None is
  refused. The calls that hash have a proof of about 4,500 bytes (measured by proving
  `anchor` here), so with one spend they are 8,100 to 9,300 bytes and are allowed 16.2 to
  18.5 ms; they come to 7.8 to 15.9 ms.
  `anchorBatch` and `sealRevocations` have small proofs, so they are allowed only 15 ms; they
  come to 10.8 and 13.7 ms. The smallest room measured is 1.3 ms. The issue bites a call
  whose guaranteed part is nearly full while its transaction is under 8,110 bytes; none of
  these is.
- **What this does not show.** Nothing was sent to mainnet for this. The DUST spend's own
  proof was not made here (its size is the ledger's fixed 2,912 bytes), and mainnet's current
  parameters were not read. The runs of 8 November (the batch at block 3370721, and a licence
  end to end) went through on Ledger 9 and fit this; how many spends they used was not read.
- **What to do: nothing now.** No change to the sponsor, and none to its wallet: do not split
  its NIGHT to get a second DUST coin (the SDK would still pay from one coin whenever one
  covers the fee). Take the fix the usual way when Midnight's packages carry ledger 9.1.0.2.
  If a call is ever refused with `OutsideTimeToDismiss`, sending the same call again gives
  the same answer: note which call it was and work the figures out again. Work them out
  again, too, before a new contract version goes live or when Midnight changes its
  parameters.

## 9. Sizing the limits (3 December 2026)

Until 3 December the live settings were `DAILY_BUDGET_DUST=25`, `LIMIT_PER_NETWORK_HOUR=10`,
`LIMIT_PER_NETWORK_DAY=30`, and the code gave each browser 3 key stamps a day. Ten people at a
training on one Wi-Fi (or many phones behind one carrier address, common on mobile) would
use up the hour in minutes. The settings in step 4 are now sized for groups.

**What the wallet makes.** Midnight's ledger makes 8,267 SPECKs of DUST per STAR of NIGHT per
second, up to 5 DUST per NIGHT (docs.midnight.network/blog/dust-architecture). That is about
0.71 DUST per NIGHT a day, full in about a week. The sponsor wallet got about 100 NIGHT
(step 2), so it makes about **71 DUST a day** and holds at most **500 DUST**. Not checked from
here: the NIGHT it holds today, and that a spent DUST coin keeps refilling (Midnight's docs
imply it, they don't say it).

**The budget.** `DAILY_BUDGET_DUST` is a hard ceiling on everything the wallet pays in a UTC
day, batch dating included. At **60** it is under what the wallet makes, so the balance does
not fall even on a day that uses all of it. If the wallet holds less NIGHT than thought, 60
still leaves at least 30 days from a full wallet as long as it makes 44 DUST a day or more
(about 62 NIGHT): 500 / (60 − 44) ≈ 31. A fifth (12) is kept for batch dating
(`ANCHOR_RESERVE_DUST` unset); 24 batches a day cost about 5 to 13 DUST (s.8). The other 48 pay
for about 90 key stamps (0.54 DUST each) or about 190 prove-by-link calls (0.25) a day.

**Per network.** `LIMIT_PER_NETWORK_HOUR=30`: ten people, three calls each, in one hour.
`LIMIT_PER_NETWORK_DAY=60`: one network (a training, a farm's Wi-Fi, a whole carrier range)
can use at most about two thirds of a day's free calls, so it can't starve everyone else.
Past 10 challenges an hour, a network's proof of work rises (`POW_EASY_PER_NETWORK_HOUR`,
sponsor/README.md), so a busy network is slowed a few seconds before it is refused.

**Per browser.** 20 key stamps in 24 hours by default (`LIMIT_PER_BROWSER_DAY`, e.g.
`anchor=20`). The browser makes its ticket itself, so this only paces an honest browser; the
network caps and the budget are what limit abuse.

**After changing them.** The next day, with the operator token, check `/sponsor/status`:
`dustBalanceSpecks` should not be falling day over day, and `fuelRunwayDays` (shown when DUST is
falling) should be over 30. If it is under 30, lower `DAILY_BUDGET_DUST` (or add NIGHT, s.7).

