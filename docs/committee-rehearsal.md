# Rehearsing the three keys on your own Mac

There are two rehearsals. Do the quick one first; it takes a minute.

| | What it runs on | How long | State |
|---|---|---|---|
| **The quick rehearsal: one command** | Midnight's own Ledger 9 code, in memory. No Docker, no network. | Under a minute | Run and recorded on 14 December 2026 ([log/committee-rehearsal-2026-12-14.md](log/committee-rehearsal-2026-12-14.md)). Run it again on the Mac. |
| **The full rehearsal on a local network** | A Midnight node, indexer, proof server and wallet inside Docker | 2 to 4 hours | Written, **not yet run** |

Both use practice keys only, and both cover the same story: three keys with the third as a
**spare in two parts**, the handover, a change signed by both founders, a refusal with one key
alone, and a recovery after a lost key.

## The quick rehearsal: one command

```
cd ~/Desktop/veilcore && git checkout main && git pull && npm ci
node scripts/committee/rehearsal.mjs
```

It makes practice keys in a temporary folder, runs the real offline tool
(`scripts/committee/cli.mjs`) the way each founder will, checks every signature with Midnight's
ledger code, and deletes the keys at the end. It asks you nothing, sends nothing anywhere, and
needs no Docker, wallet, Blockfrost id or key of yours. Never give it one.

**What you should see.** Five steps, each ending `PASS  step N`, with every line under them
starting `ok`:

1. `STEP 1. Make the three keys: one for each founder, and a spare in two parts`: four practice
   keys are made, the spare's card is built on "both computers" with the same fingerprint, and
   each part is checked alone.
2. `STEP 2. The handover: ...`: for the `main` contract the counter goes from 24 to 25 and for
   the `claims` contract from 5 to 6 (the same numbers as contract version 2 on mainnet). It
   says the handover is refused with one part's confirmation missing, accepted with all four,
   and that the temporary key alone is then refused by the ledger.
3. `STEP 3. A change signed by both founders is accepted`: counter 26.
4. `STEP 4. One key alone is refused`: by the tool and by the ledger. The counter stays 26.
5. `STEP 5. A recovery: ...`: Hunter's practice key is "lost". The spare is put together from
   its two parts and signs with Mako's key. `main` ends at counter 27 and `claims` at 7, with
   Hunter's new key, Mako's key and a new spare.

Then two last lines:

```
The practice keys and every file of this run were deleted.
REHEARSAL PASSED: 5 of 5 steps.
```

**If it says `FAIL` anywhere, or ends `REHEARSAL FAILED`:** stop. Copy everything it printed
(it holds no key) and send it to the team. Do not go on to the full rehearsal or to mainnet.

To keep what it printed as a file (it is never written over an existing file):

```
node scripts/committee/rehearsal.mjs --log ~/veilcore-v2/committee-rehearsal-$(date +%F).txt
```

**What it does not show.** A real node, indexer, proof server and wallet accepting any of this.
Only the full rehearsal below shows that. The quick one shows the tool and Midnight's rules: the
keys add up, the confirmations and refusals are right, and the ledger takes the handover, the
two-founder change and the recovery.

**Why the full rehearsal was not run where this was written (14 December 2026).** The build
machine can start Docker, but it is not allowed to reach Docker Hub, so Midnight's node, indexer
and proof server images could not be downloaded, and it had 2.6 GB of free disk, less than
those images need. So the full rehearsal has still never been run anywhere.

## The full rehearsal on a local network

**Throwaway keys and a local network only.** Everything here runs on a Midnight network that
exists only inside Docker on your Mac and is deleted at the end. No step touches mainnet or
preprod. Never type the real maintenance key, a real wallet phrase, or a Blockfrost id into
any of it. The keys made here go in `/tmp` and are thrown away.

**Every key here is a practice key**, made with `--practice` and a name that starts
`practice-`. A practice card is refused by every mainnet command, so a card from this rehearsal
can never be installed on the real contract by mistake (its key is deleted in step 11). If any
step prints `WARNING: ... is NOT a practice card`, a card was made without `--practice`: stop,
delete it, and make it again.

**Status, 14 November 2026: written, not yet run.** These steps come from a local test
against Midnight's Ledger 9 code and from Midnight's own fork-test files (midnight-js
`testkit-js/compose-fork.yml`). The machine they were written on has no Docker, so no step
below has been run end to end. If a step does not do what "Pass" says, **stop there**, copy
the last lines it printed (they hold no secret), and send them to the maintainer. Do not
improvise, and do not go on to mainnet. The mainnet install waits until every step here passes.

**Checked again on 30 November 2026, still without Docker:** every command, flag, prompt and
"Pass" message below was compared with the code on `main`, the committee tests pass with the
mainnet key files, and three things were fixed: no compile is needed any more (the mainnet
files are fetched and checked against their fingerprints, see "Before you start"), step 4
now switches to the Ledger 8 proof server for the deploys, and step 9's `show` names the new
key.

**Changed on 14 December 2026, still without Docker:** the third key is now a **spare in two
parts** (steps 2, 6 and 7), step 8 has both founders replace the spare (what they do when one
part is lost), and step 9 is a recovery: a founder's key is lost, the spare is put together
from its parts, and the same change installs a new spare. Every command, prompt and "Pass"
message in those steps was compared with the code and with the quick rehearsal's run; none has
run on a node.

**How long:** plan on 2 to 4 hours in one sitting. "Before you start" is about 15 minutes (it
can be done the day before). The first image downloads take 5 to 15 minutes. Step 4 is the
long one: two deploys of 24 circuit keys each, 30 to 60 minutes. Steps 5 to 10 are about an
hour, most of it the wallet syncing before each send.

## If you stop partway

Whenever you stop (a step did not do what "Pass" says, or it is late), paste this whole block.
Every path in it is written out in full, so it does the same thing from any folder. It is
safe at any point, even before step 1 or twice in a row: each part only acts if there is
something to put back, and never moves a folder onto one that is already there.

```
cd ~/Desktop/veilcore
docker compose -f /tmp/vc-rehearsal/compose.yml down -v && rm -rf /tmp/vc-rehearsal
git -C ~/Desktop/veilcore checkout -- bboard-cli/proof-server.yml
if [ -e ~/.veilcore/kept/undeployed ]; then
  rm -rf ~/.veilcore/undeployed && mv ~/.veilcore/kept/undeployed ~/.veilcore/undeployed &&
  echo "Put back: ~/.veilcore/undeployed"
fi
if [ -e ~/.veilcore/kept/midnight-level-db ]; then
  if [ -e ~/Desktop/veilcore/bboard-cli/midnight-level-db ]; then
    echo "STOP: the old store is in both places. Leave both folders as they are and send this line to the maintainer."
  else
    mv ~/.veilcore/kept/midnight-level-db ~/Desktop/veilcore/bboard-cli/midnight-level-db &&
    echo "Put back: bboard-cli/midnight-level-db"
  fi
fi
git -C ~/Desktop/veilcore diff --stat -- bboard-cli/proof-server.yml
```

**Pass:** no line says `STOP`, no line says it cannot connect to Docker, and the last line
prints nothing. If step 1 never ran, the
`docker compose` line says it cannot find the file: that is fine. If it says it cannot connect
to Docker: open Docker Desktop, wait until it says it is running, and paste the block again
(the local network's data is only deleted once Docker has removed it, so a retry never starts
on an old chain). What these do: put
`bboard-cli/proof-server.yml` back on the Ledger 9 proof server (step 4 changes it), delete
the local network and its throwaway keys, and put back the two folders "Before you start",
step 5, moved aside. A new attempt starts again from "Before you start", step 5.

## Before you start

Do these on the Mac, in Terminal, in order. Each says what you should see.

1. **The newest code and packages.**

   ```
   cd ~/Desktop/veilcore && git checkout main && git pull && npm ci
   ```

   **Pass:** `npm ci` ends with no `ERR!`.

2. **Docker is running, with 8 GB.** Open Docker Desktop first (Settings, Resources, Memory: 8
   GB; 8 of your 16 is fine, close other big apps).

   ```
   docker info --format '{{.MemTotal}} {{.Architecture}}'
   ```

   **Pass:** a number of about 8000000000 or more, then `aarch64`.

3. **The contract files, exactly the ones on mainnet. Nothing is compiled.** The rehearsal
   needs the compiled contract (its code, circuits and keys) in `contract/src/managed`. You
   don't need the Compact compiler, and you must not run `npm run compact` (CLAUDE.md: no
   contract compiles). Your site deploys already put most of these files there. Check them
   against the fingerprints of the deployed contracts:

   ```
   npm run verify:build -- --network mainnet
   ```

   - It ends `PASS: all 118 artefacts match deployments/mainnet.json.`: done.
   - It ends `FAIL: ... artefacts were not built`: the keys are missing. Fetch them (each file is
     checked against its fingerprint as it comes in), then run the check again:

     ```
     mkdir -p /tmp/vc-keys && (cd /tmp/vc-keys && npm init -y >/dev/null && npm install --no-audit --no-fund @veilcore/contracts@0.5.0)
     /tmp/vc-keys/node_modules/.bin/veilcore-keys fetch --to contract/src/managed
     npm run verify:build -- --network mainnet
     ```

     (`npm exec` does not find the `veilcore-keys` command in this package, so the package is
     installed into a scratch folder and its command is run from there. The version is the one
     veilcore.org's evidence bundles name, `CONTRACTS_PACKAGE`.)

     **Pass:** `All 87 files match the deployment record`, then `PASS: all 118 artefacts ...`.
   - It says `No build at contract/src/managed/veilcore`: the folder is not there at all. Run
     the block below (it takes the contract code from the published `@veilcore/contracts`
     package and the circuits from veilcore.org, then fetches the keys; about a minute), then
     the check again. The check compares every file the deployment record names (the contract
     code, circuits and keys) with its fingerprint, so a wrong copy of any of those is found.
     Three small files are not fingerprinted: `contract-info.json` (it only names the compiler
     and runtime versions), and the code's `index.d.ts` and `index.js.map` (type and debugging
     notes; the code itself is checked).

     ```
     mkdir -p /tmp/vc-keys && (cd /tmp/vc-keys && npm init -y >/dev/null && npm install --no-audit --no-fund @veilcore/contracts@0.5.0)
     for c in veilcore veilcore-claims; do mkdir -p contract/src/managed/$c/contract contract/src/managed/$c/zkir && cp /tmp/vc-keys/node_modules/@veilcore/contracts/dist/managed/$c/contract/* contract/src/managed/$c/contract/; done
     mkdir -p contract/src/managed/veilcore/compiler && curl -fsS -o contract/src/managed/veilcore/compiler/contract-info.json https://veilcore.org/compiler/contract-info.json
     for c in veilcore veilcore-claims; do for n in $(node -p "Object.keys(require('./deployments/mainnet.json').contracts.find(x => x.name === '$c' && (x.contractVersion ?? 1) === 1).circuits).join(' ')"); do curl -fsS -o contract/src/managed/$c/zkir/$n.zkir https://veilcore.org/zkir/$n.zkir; done; done
     /tmp/vc-keys/node_modules/.bin/veilcore-keys fetch --to contract/src/managed
     rm -rf /tmp/vc-keys
     npm run verify:build -- --network mainnet
     ```

   - Stop, and send the last lines, if instead it says any of: a line with `DIFFERS` (those are
     not the mainnet files); `No build at contract/src/managed/veilcore-claims`;
     `CANNOT CHECK: nothing to compare`; or still `FAIL` after the fetch.

   A line `NOTE: No Compact compiler found` is expected and fine: nothing here compiles. These
   tools sometimes suggest running `npm run compact`: ignore that, the way CLAUDE.md says to
   ignore Vercel's own deploy suggestions. If npm asks `Ok to proceed?`, type `y`.

4. **Nothing else on the local chain's ports.**

   ```
   lsof -nP -iTCP:9944 -iTCP:8088 -sTCP:LISTEN
   ```

   **Pass:** it prints nothing. If it prints something and the partner kit's local chain is up,
   stop it with `npm run local:down -w partner-kit` and run the line again.

5. **Old local state out of the way, and out of the code folder.** A local chain is new each
   time, so anything saved from an earlier one only gets in the way. Two folders are moved to
   `~/.veilcore/kept`, a folder only your account can open, outside the code folder (so git can
   never publish them) and outside Desktop (so iCloud does not copy them):

   - `~/.veilcore/undeployed`: an earlier local chain's state. It holds nothing real.
   - `bboard-cli/midnight-level-db`, if you have it: the private-state store of an older
     version of the CLI, for **every** network, mainnet included. **It may hold real mainnet
     record secrets and keys, even a maintenance key. Never delete it.** It is moved only so
     step 4 does not offer to copy or use it, and "If you stop partway" puts it back.

   Paste this whole block. Every path is written out in full, so it does the same thing from
   any folder:

   ```
   cd ~/Desktop/veilcore
   mkdir -p ~/.veilcore/kept && chmod 700 ~/.veilcore/kept
   if [ -e ~/.veilcore/kept/undeployed ]; then
     echo "STOP: ~/.veilcore/kept/undeployed is already there (an earlier attempt)."
   elif [ -e ~/.veilcore/undeployed ]; then
     mv ~/.veilcore/undeployed ~/.veilcore/kept/undeployed && echo "Moved: ~/.veilcore/undeployed"
   else
     echo "Nothing to move: ~/.veilcore/undeployed"
   fi
   if [ -e ~/.veilcore/kept/midnight-level-db ]; then
     echo "STOP: ~/.veilcore/kept/midnight-level-db is already there (an earlier attempt)."
   elif [ -e ~/Desktop/veilcore/bboard-cli/midnight-level-db ]; then
     mv ~/Desktop/veilcore/bboard-cli/midnight-level-db ~/.veilcore/kept/midnight-level-db &&
     echo "Moved: bboard-cli/midnight-level-db"
   else
     echo "Nothing to move: bboard-cli/midnight-level-db"
   fi
   ls -d ~/.veilcore/undeployed ~/Desktop/veilcore/bboard-cli/midnight-level-db 2>/dev/null
   ```

   **Pass:** two lines, each starting `Moved:` or `Nothing to move:`, no line saying `STOP`,
   and the `ls` at the end prints nothing. If a line says `STOP`: an earlier attempt was not
   put back. Run "If you stop partway", then this step again from its first line.

6. **The Docker images, downloaded now** (5 to 15 minutes), so a problem shows up before the
   evening starts:

   ```
   for i in midnightntwrk/midnight-node:1.0.400 midnightntwrk/midnight-node:2.1.101 midnightntwrk/indexer-standalone:4.4.101 midnightntwrk/midnight-node-toolkit:2.1.101 midnightntwrk/proof-server:8.1.3@sha256:0f4ab0716985eaebbe55a970348f52ff05ffd8a96631ed7232bd0c4ba02c115c midnightntwrk/proof-server:9.0.2@sha256:787ef99db4b4706eb14d94ad389ca45f1c09bcdf740afecb01899bfbda63dc64; do docker pull -q $i && docker image inspect --format "{{.Architecture}} $i" $i; done
   ```

   **Pass:** six lines, each starting `arm64`. A line starting `amd64` still works, but slowly,
   through emulation: turn on Docker Desktop, Settings, General, "Use Rosetta for x86_64/amd64
   emulation on Apple Silicon". For the node, indexer or toolkit, also use the `platform` line
   in step 1 for that image; a proof server needs nothing more. A pull that fails: stop.

What it shows: our contract, from the very files mainnet's was deployed from (compactc 0.31.1,
checked against their fingerprints; one maintenance key, counter 16), is deployed on a local
Ledger 8 chain, the chain is moved to Ledger 9 the way mainnet was, and then the committee
tool replaces the one key with three keys, two of which must sign.

What is already shown without it (`node --test scripts/committee/committee.test.mjs`):
Midnight's Ledger 9 rules accept that change, refuse the old key afterwards, refuse one
signature, refuse a wrong counter and refuse a Ledger 8 signature. What only this rehearsal
can show: a real node, indexer, proof server and wallet doing it.

## What you need

- Everything in "Before you start" done and passed: Docker Desktop running with 8 GB, Node
  24.11.1, this repository on `main` with `npm ci` done, the mainnet contract files checked
  (no compiler needed), nothing on ports 9944 and 8088, and the images downloaded.

The image versions are the ones mainnet runs: Midnight's support matrix (30 November 2026)
lists node 2.1.101 and indexer 4.4.101 for mainnet, on Ledger 9. Node 1.0.400 is only used to
write the starting Ledger 8 chain.

Three things are known to be uncertain. Each is checked by a step, and any one failing means
stop:

- whether every image runs on an Apple Silicon Mac. Docker Hub lists arm64 builds of node
  1.0.400, the toolkit 2.1.101 and proof server 9.0.1; for proof server 9.0.2 (the one the CLI
  now starts), node 2.1.101 and indexer 4.4.101 it could not be checked from here. "Before you start", step 6, shows it on your Mac.
- whether today's wallet (Midnight's November 2026 tools) still pays for a deploy on a Ledger 8
  chain (step 4). Midnight's own fork test (testkit-js 5.0.1) deploys before the fork with
  these tools and a Ledger 8 proof server, so it should, but it has not been tried here.
- whether the wallet keeps syncing across the fork (step 7). Midnight's own test harness
  reported in September that it did not.

## Steps

All commands are run from the repository folder unless a step says otherwise.

### 1. Start the local network

```
mkdir -p /tmp/vc-rehearsal && cat > /tmp/vc-rehearsal/compose.yml <<'EOF'
name: vc-rehearsal
services:
  chainspec:
    image: 'midnightntwrk/midnight-node:1.0.400'
    user: '0:0'
    entrypoint: ['/bin/bash', '-c']
    command:
      - 'test -s /chainspec/chainspec.json || /midnight-node build-spec > /chainspec/chainspec.json'
    environment:
      CFG_PRESET: 'dev'
    volumes:
      - chainspec:/chainspec
  runtime-blob:
    image: 'midnightntwrk/midnight-node:2.1.101'
    user: '0:0'
    entrypoint: ['/bin/bash', '-c']
    command:
      - >
        set -eu; wasm=midnight_node_runtime.compact.compressed.wasm; case "$$(uname -m)" in x86_64) arch=amd64 ;;
        aarch64|arm64) arch=arm64 ;; *) echo "unsupported architecture $$(uname -m)" >&2; exit 1 ;; esac; test -s
        "/runtime/$$wasm" || cp "/artifacts-$$arch/$$wasm" "/runtime/$$wasm"; chmod 644 "/runtime/$$wasm"; ls -l
        "/runtime/$$wasm"
    volumes:
      - runtime:/runtime
  node:
    image: 'midnightntwrk/midnight-node:2.1.101'
    depends_on:
      chainspec:
        condition: service_completed_successfully
      runtime-blob:
        condition: service_completed_successfully
    restart: 'no'
    ports:
      - '127.0.0.1:9944:9944'
    volumes:
      - chainspec:/chainspec:ro
      - node-data:/node
    environment:
      CFG_PRESET: 'dev'
      CHAIN: '/chainspec/chainspec.json'
      SHOW_CONFIG: 'false'
      SIDECHAIN_BLOCK_BENEFICIARY: '04bcf7ad3be7a5c790460be82a713af570f22e0f801f6659ab8e84a52be6969e'
    healthcheck:
      test:
        - 'CMD-SHELL'
        - >
          curl -fs -H 'Content-Type: application/json' -d
          '{"id":1,"jsonrpc":"2.0","method":"chain_getBlockHash","params":[1]}' http://localhost:9944 | grep -q
          '"result":"0x'
      interval: 2s
      timeout: 5s
      retries: 200
      start_period: 10s
  indexer:
    image: 'midnightntwrk/indexer-standalone:4.4.101'
    ports:
      - '127.0.0.1:8088:8088'
    environment:
      APP__INFRA__NODE__URL: 'ws://node:9944'
      APP__APPLICATION__NETWORK_ID: 'undeployed'
      APP__INFRA__STORAGE__PASSWORD: 'indexer'
      APP__INFRA__PUB_SUB__PASSWORD: 'indexer'
      APP__INFRA__LEDGER_STATE_STORAGE__PASSWORD: 'indexer'
      APP__INFRA__SECRET: '303132333435363738393031323334353637383930313233343536373839303132'
      APP__INFRA__SPO_NODE__URL: 'ws://node:9944'
      APP__INFRA__SPO_NODE__BLOCKFROST_ID: 'dummy-not-using-spo'
      APP__INFRA__SPO_NODE__RECONNECT_MAX_DELAY: '24h'
    depends_on:
      node:
        condition: service_healthy
  toolkit:
    profiles: ['tools']
    image: 'midnightntwrk/midnight-node-toolkit:2.1.101'
    volumes:
      - runtime:/runtime:ro
volumes:
  chainspec:
  runtime:
  node-data:
EOF
docker compose -f /tmp/vc-rehearsal/compose.yml up -d --wait
```

The values in that file that look like secrets are fixed test constants from Midnight's own
test files; they protect nothing.

**Pass:** it ends with `node` shown as `Healthy` and `indexer` as `Started` or `Running`,
and this prints a line holding `"specVersion"`:

```
curl -s -H 'Content-Type: application/json' -d '{"id":1,"jsonrpc":"2.0","method":"state_getRuntimeVersion","params":[]}' http://127.0.0.1:9944
```

Write the `specVersion` number down: it is the Ledger 8 chain's, and step 5 must change it.

If `up` also complains that `chainspec` or `runtime-blob` "exited (0)", that is fine: they are
one-off jobs that write the starting files and stop. What matters is `node` and `indexer`.

**If an image will not run on your Mac** (an error about `platform` or `exec format`, or
"Before you start", step 6, showed `amd64` for it): open the file with
`open -e /tmp/vc-rehearsal/compose.yml`, add the line `    platform: linux/amd64` under that
service's `image:` line (same indent as `image:`), save, run
`docker compose -f /tmp/vc-rehearsal/compose.yml down -v`, and start step 1 again from the
`docker compose ... up` line. Rosetta must be on in Docker Desktop (Settings, General).

### 2. Make the throwaway keys

One "old" key (it stands in for the temporary key), one key for each founder, and the two parts
of the spare. Then the spare's card, built from the two part cards:

```
export REPO="$(pwd)"
export R=/tmp/vc-rehearsal
node scripts/committee/cli.mjs keygen --practice --holder practice-old --out $R/old.key --card $R/old-card.json
node scripts/committee/cli.mjs keygen --practice --holder practice-hunter --out $R/hunter.key --card $R/hunter.json
node scripts/committee/cli.mjs keygen --practice --holder practice-mako --out $R/mako.key --card $R/mako.json
node scripts/committee/cli.mjs keygen --practice --holder practice-spare-part-hunter --out $R/part-hunter.key --card $R/part-hunter.json
node scripts/committee/cli.mjs keygen --practice --holder practice-spare-part-mako --out $R/part-mako.key --card $R/part-mako.json
node scripts/committee/cli.mjs spare-card --mine $R/part-hunter.json --theirs $R/part-mako.json --out $R/spare.json
node scripts/committee/cli.mjs check --card $R/part-hunter.json --key-file $R/part-hunter.key
node scripts/committee/cli.mjs check --card $R/spare.json --key-file $R/part-mako.key
```

**Pass:** each `keygen` prints `PRACTICE KEY: for a rehearsal only`, and there are five lines
saying `Key written to ...`. `spare-card` prints `PRACTICE SPARE: for a rehearsal only`, says
the spare `has not been put together`, and gives a `Fingerprint to read out loud to the other
founder`. Both `check` lines say `OK` and `The spare was not put together`. `ls $R` shows eleven
files besides `compose.yml`. (`$REPO` and `$R` are used in the steps below; if you open a new Terminal
window, run the two `export` lines again from the repository folder.)

### 3. Point the tools at the local network

In the Terminal window you will use for every step from here on:

```
export MN_TEST_ENVIRONMENT=env-var-remote
export MN_TEST_NETWORK_ID=undeployed
export MN_TEST_WALLET_NETWORK_ID=undeployed
export MN_TEST_INDEXER=http://127.0.0.1:8088/api/v4/graphql
export MN_TEST_INDEXER_WS=ws://127.0.0.1:8088/api/v4/graphql/ws
export MN_TEST_NODE=http://127.0.0.1:9944
export MN_TEST_NODE_WS=ws://127.0.0.1:9944
```

**Pass:** `echo $MN_TEST_NETWORK_ID $MN_TEST_WALLET_NETWORK_ID` prints `undeployed undeployed`.
(Without the second, the wallet's address comes out as `mn_addr_undefined` and it retries
every two minutes, forever.) These are not secrets. They last until you close the window;
step 11 removes them.

### 4. Before the fork: deploy two practice contracts with the old key

**First, the Ledger 8 proof server, for this step only.** The local chain is still on Ledger
8 here, and a proof server proves for one ledger only (Midnight's own fork test runs a Ledger 8
one before the fork). Since 23 November 2026 `npm run standalone` starts the Ledger 9 one,
from `bboard-cli/proof-server.yml`. Point that file at the Ledger 8 image (8.1.3, the same
pinned image as `proof-server-local.yml`); the end of this step puts it back:

```
cd ~/Desktop/veilcore/bboard-cli
sed -i '' 's#proof-server:9\.0\.2@sha256:787ef99db4b4706eb14d94ad389ca45f1c09bcdf740afecb01899bfbda63dc64#proof-server:8.1.3@sha256:0f4ab0716985eaebbe55a970348f52ff05ffd8a96631ed7232bd0c4ba02c115c#' ~/Desktop/veilcore/bboard-cli/proof-server.yml
grep 'image:' ~/Desktop/veilcore/bboard-cli/proof-server.yml
```

**Pass:** it prints `image: midnightntwrk/proof-server:8.1.3@sha256:0f4ab071...`. If it still
says `9.0.2`, the file is not the one this was written for: stop. (Only this file changes. The
committee tool in steps 6 to 10 starts its own Ledger 9 proof server from
`proof-server-mainnet.yml`, which is not touched.)

Copy the old key to the clipboard (a throwaway, so the clipboard is fine here):

```
node -e "process.stdout.write(JSON.parse(require('fs').readFileSync('/tmp/vc-rehearsal/old.key','utf8')).signingKey)" | pbcopy
```

Then, still in `bboard-cli`:

```
npm run standalone
```

- Private-state password: type it by hand (the clipboard holds the key), then the same again
  when it asks: 16 or more characters, at least three of capitals, small letters, numbers and
  symbols, e.g. `Practice-Rehearsal-2026`. No wallet menu comes up: on a local chain it uses
  the chain's built-in funded wallet.
- If it asks you to type `MOVE`: never type `MOVE` and never press Enter there (either one
  copies or uses the old store, which may hold real mainnet secrets). Press Ctrl+C (nothing
  has been sent), do "Before you start", step 5 (it starts with its own `cd`), then start
  this step again from its first line (`cd ~/Desktop/veilcore/bboard-cli`).
- Menu: type `1` (Deploy a new VeilCore contract).
- `Keep a maintenance authority? (Y/n)`: press Enter.
- `Signing key`: paste (Cmd+V), press Enter. Nothing shows. It must be 64 characters: if it
  says another number, the clipboard holds something else (typing the password can replace
  it). In a second tab run the copy command above again and check `pbpaste | wc -c` prints
  64. Never leave it blank: that makes a different key, and steps 6 to 10 sign with this one.
- If it shows a new key and asks you to type WRITTEN, the signing key was left blank: press
  Ctrl+C (nothing has been sent), run the copy command above again, and start this step over.
- Wait while it deploys and adds the circuit keys. Copy the contract address it prints.
- Type `0` to exit.

Run `npm run standalone` a second time the same way for a second contract (it is retired in
step 10). Then put the proof server file back, before anything else:

```
git -C ~/Desktop/veilcore checkout -- bboard-cli/proof-server.yml
grep 'image:' ~/Desktop/veilcore/bboard-cli/proof-server.yml
git -C ~/Desktop/veilcore diff --stat -- bboard-cli/proof-server.yml
```

**Pass:** it prints `image: midnightntwrk/proof-server:9.0.2@sha256:787ef99d...`, and the
last line prints nothing. Then save the two addresses. Run `read A1`, paste the first
address, press Enter, then run `export A1`. Do the same with `read A2` and `export A2` for
the second. Then:

```
npm run committee -- undeployed show --address $A1
npm run committee -- undeployed show --address $A2
```

**Pass:** both say `1 key(s); 1 signature(s) needed for any change; counter 16.` That is
the main contract's shape on mainnet: the deploy carries 8 circuit keys and adds the other 16
one at a time, one counter step each. If a deploy printed `over the block limit` and tried
again with fewer keys in it, the counter is higher by the number of keys it left out (4 keys
in the deploy: counter 20). Note it, and read every counter below as that much higher. Any other counter: stop.

### 5. The fork: move the local network to Ledger 9

```
docker compose -f /tmp/vc-rehearsal/compose.yml --profile tools run --rm toolkit runtime-upgrade --wasm-file /runtime/midnight_node_runtime.compact.compressed.wasm -c //Dave -c //Eve -t //Alice -t //Bob --rpc-url ws://node:9944 --signer-key //Alice
```

(`//Alice` and the others are the built-in test accounts of a local chain, not keys of ours.)
The command returns once the upgrade is submitted; it takes effect a few blocks later. Wait a
minute, then:

```
curl -s -H 'Content-Type: application/json' -d '{"id":1,"jsonrpc":"2.0","method":"state_getRuntimeVersion","params":[]}' http://127.0.0.1:9944
HEAD=$(curl -s -H 'Content-Type: application/json' -d '{"id":1,"jsonrpc":"2.0","method":"chain_getFinalizedHead","params":[]}' http://127.0.0.1:9944 | sed 's/.*"result":"\([^"]*\)".*/\1/')
curl -s -H 'Content-Type: application/json' -d '{"id":1,"jsonrpc":"2.0","method":"midnight_ledgerVersion","params":["'$HEAD'"]}' http://127.0.0.1:9944
```

**Pass:** `specVersion` is higher than the number from step 1, and the last line names
ledger `9.1.0.1`. If it still shows the old values, wait another minute and run the three
lines again. Then both contracts must read exactly as before the fork:

```
npm run committee -- undeployed show --address $A1
npm run committee -- undeployed show --address $A2
```

**Pass:** `1 key(s); 1 signature(s) needed for any change; counter 16.`

### 6. Dry run of the install

```
npm run committee -- undeployed install --address $A1 --card $R/hunter.json --card $R/mako.json --card $R/spare.json --dry-run --out $R/dry-install.json
```

When it asks for the current maintenance key, paste the old key (copy it again with the
`pbcopy` line from step 4).

**Pass:** it prints `Now:` with 1 key and counter 16, `After:` with 3 keys, 2 signatures
needed and counter 17, each key in full, the warning that a wrong committee key is
PERMANENT, a `Check code:` of 16 characters, and ends with `DRY RUN, nothing sent`. The third
key under `After:` ends `(practice-spare, in two parts: practice-spare-part-hunter (...) +
practice-spare-part-mako (...))`. It prints no `NOT a practice card` warning. Check the three
keys under `After:` against the `publicKey` in each card file, and that each name starts
`practice-`. `show` still says counter 16.

Then the confirmations, as before the real handover. Each founder signs the dry run's check code
twice: once with his own key, and once with his part of the spare. The spare itself signs
nothing; it is not put together.

```
node $REPO/scripts/committee/cli.mjs confirm --record $R/dry-install.json --card $R/hunter.json --key-file $R/hunter.key --out $R/confirm-hunter.json
node $REPO/scripts/committee/cli.mjs confirm --record $R/dry-install.json --card $R/mako.json --key-file $R/mako.key --out $R/confirm-mako.json
node $REPO/scripts/committee/cli.mjs confirm --record $R/dry-install.json --card $R/part-hunter.json --key-file $R/part-hunter.key --out $R/confirm-part-hunter.json
node $REPO/scripts/committee/cli.mjs confirm --record $R/dry-install.json --card $R/part-mako.json --key-file $R/part-mako.key --out $R/confirm-part-mako.json
node $REPO/scripts/committee/cli.mjs confirm --record $R/dry-install.json --card $R/part-hunter.json --key-file $R/hunter.key --out $R/confirm-wrong.json
node $REPO/scripts/committee/cli.mjs confirm --record $R/dry-install.json --card $R/spare.json --key-file $R/part-hunter.key --out $R/confirm-whole.json
```

Type `CONFIRM` each time it asks.

**Pass:** the first four each show the same check code as the dry run and say
`Confirmed by practice-... (...) for check code ...`. The fifth (Hunter's part card with
Hunter's own key, the mix-up of two sheets this step exists to find) says `That key is NOT the
one on practice-spare-part-hunter's card` and writes no `confirm-wrong.json`. The sixth says
`The spare is confirmed by its two parts, never as a whole`, asks nothing, and writes no
`confirm-whole.json`.

### 7. The install

First with one part's confirmation left out, which must refuse:

```
npm run committee -- undeployed install --address $A1 --card $R/hunter.json --card $R/mako.json --card $R/spare.json --confirm $R/confirm-hunter.json --confirm $R/confirm-mako.json --confirm $R/confirm-part-hunter.json --out $R/installed.json
```

**Pass:** it says `No valid confirmation from "practice-spare-part-mako" (...), one part of the
spare key` and `Nothing was sent.`, and does not ask for the old key. Then with all four:

```
npm run committee -- undeployed install --address $A1 --card $R/hunter.json --card $R/mako.json --card $R/spare.json --confirm $R/confirm-hunter.json --confirm $R/confirm-mako.json --confirm $R/confirm-part-hunter.json --confirm $R/confirm-part-mako.json --out $R/installed.json
```

Paste the old key when asked. It starts a Ledger 9 proof server, syncs the local chain's
built-in wallet, and asks you to type `INSTALL`.

**Two copies of Ledger 9 meet here.** The tool builds the transaction with its own copy of
ledger-v9; the proof server client and the wallet read it with theirs. Both are 1.0.2 (they were
1.0.1 and 1.0.0 before 23 November 2026). Only the transaction's bytes pass between them. The
tool checks it again for the real transaction after you type `INSTALL` and before the proof
server or the wallet sees it. If it prints `The wallet's copy of Midnight Ledger 9 does not read this transaction
as it was built`, **stop**: nothing was sent, `show` still says counter 16, and trying again
will not help. Copy the line and send it.

**Pass:** it prints `Sent: transaction ...`, then `On chain now: 3 key(s); 2 signature(s)
needed for any change; counter 17.`, and writes `$R/installed.json`. Then:

```
npm run committee -- undeployed show --address $A1 --card $R/hunter.json --card $R/mako.json --card $R/spare.json
npm run committee -- undeployed install --address $A1 --card $R/hunter.json --card $R/mako.json --card $R/spare.json
```

**Pass:** `show` lists the three keys with the names practice-hunter, practice-mako and
practice-spare, and counter 17. The third key is the `publicKey` in `spare.json`: the sum of
the two parts' public keys, which nobody holds whole. The second `install` says `This committee is already installed. Nothing to do.` and asks
for nothing.

**If the wallet never finishes syncing, or the send fails:** this is the uncertain part named
at the top. Stop, copy the last lines, and send them. Run `show`: if it still says counter
16, nothing changed.

### 8. The old key and one founder alone are refused; both founders are accepted

The change: both founders replace the spare with a new one. It is what they do for real when
one part of the spare is lost, and it needs both of their own keys.

```
node $REPO/scripts/committee/cli.mjs keygen --practice --holder practice-spare-part-hunter --out $R/part-hunter2.key --card $R/part-hunter2.json
node $REPO/scripts/committee/cli.mjs keygen --practice --holder practice-spare-part-mako --out $R/part-mako2.key --card $R/part-mako2.json
node $REPO/scripts/committee/cli.mjs spare-card --mine $R/part-hunter2.json --theirs $R/part-mako2.json --out $R/spare2.json
npm run committee -- undeployed request --address $A1 --replace --card $R/hunter.json --card $R/mako.json --card $R/spare2.json --reason "rehearsal: a new spare" --out $R/request.json
node $REPO/scripts/committee/cli.mjs sign --request $R/request.json --key-file $R/hunter.key --out $R/sig-no-part.json
node $REPO/scripts/committee/cli.mjs sign --request $R/request.json --my-part-card $R/part-hunter2.json --key-file $R/old.key --out $R/sig-old.json
node $REPO/scripts/committee/cli.mjs sign --request $R/request.json --my-part-card $R/part-hunter2.json --key-file $R/part-hunter.key --out $R/sig-part.json
node $REPO/scripts/committee/cli.mjs sign --request $R/request.json --my-part-card $R/part-hunter2.json --key-file $R/hunter.key --out $R/sig-hunter.json
npm run committee -- undeployed submit --request $R/request.json --sig $R/sig-hunter.json --dry-run --out $R/dry-one.json
```

Type `SIGN` each time `sign` asks.

A founder signs a change that installs a new spare only with `--my-part-card`: the card of
**his own part** of that new spare. The tool checks the new spare is built from it, so nobody
can slip in a spare that leaves his part out.

**Pass:** the first `sign` (no `--my-part-card`) says `Refused. This change installs a spare in
two parts. Give the card of YOUR part of that new spare`, asks nothing, and writes no
`sig-no-part.json`. The others first say `Checked: the new spare in this change is built from
your part, practice-spare-part-hunter (...)`. The `sign` with `old.key` then says `This key ... is not on the contract's current
committee` and writes no `sig-old.json`. The `sign` with `part-hunter.key` says the same and
writes no `sig-part.json`: a part of the spare is not a key, so a founder with his own key and
his own part still has one signature. The `sign` with `hunter.key` writes `sig-hunter.json`.
The `submit` with one signature says `1 valid signature(s) from different committee members; 2
are needed. Nothing was sent.`

(That the network itself refuses the old key and a single signature, not only our tool, is
checked against Midnight's ledger code by the tests and by the quick rehearsal. This tool will
not send either, so this rehearsal cannot send them.)

Then the second founder signs, and it is sent:

```
node $REPO/scripts/committee/cli.mjs sign --request $R/request.json --my-part-card $R/part-mako2.json --key-file $R/mako.key --out $R/sig-mako.json
npm run committee -- undeployed submit --request $R/request.json --sig $R/sig-hunter.json --sig $R/sig-mako.json --dry-run --out $R/dry-two.json
npm run committee -- undeployed submit --request $R/request.json --sig $R/sig-hunter.json --sig $R/sig-mako.json --out $R/rotated.json
npm run committee -- undeployed show --address $A1 --card $R/hunter.json --card $R/mako.json --card $R/spare2.json
npm run committee -- undeployed submit --request $R/request.json --sig $R/sig-hunter.json --sig $R/sig-mako.json
```

Type `SIGN` for the first command, and `SEND` when the third asks.

(On mainnet a change of the three keys also needs the new keys' confirmations of this dry run,
as in step 6. On a test network they are checked only when given; step 7 has already shown that
part.)

**Pass:** the dry run ends with `DRY RUN, nothing sent`. The send prints `Sent: transaction
...`. `show` says `3 key(s); 2 signature(s) needed for any change; counter 18.` and names all
three keys, the third `(practice-spare)`: the new spare is on chain and the old one is gone.
The last command says `The chain already shows this change. Nothing to send.`

### 9. A recovery: one founder's key is lost, and the spare is put together

Hunter's practice key is "lost". Before the day he makes a new key, and both founders make new
parts for a new spare:

```
node $REPO/scripts/committee/cli.mjs keygen --practice --holder practice-hunter --out $R/hunter3.key --card $R/hunter3.json
node $REPO/scripts/committee/cli.mjs keygen --practice --holder practice-spare-part-hunter --out $R/part-hunter3.key --card $R/part-hunter3.json
node $REPO/scripts/committee/cli.mjs keygen --practice --holder practice-spare-part-mako --out $R/part-mako3.key --card $R/part-mako3.json
node $REPO/scripts/committee/cli.mjs spare-card --mine $R/part-hunter3.json --theirs $R/part-mako3.json --out $R/spare3.json
npm run committee -- undeployed request --address $A1 --replace --card $R/hunter3.json --card $R/mako.json --card $R/spare3.json --reason "rehearsal: a lost key" --out $R/recovery.json
```

**Pass:** the request shows `After:` with Hunter's new key, Mako's same key, and the new spare
in two parts.

First, what the tool must refuse. The spare may not sign an ordinary change, and it is not asked
for with the usual `sign`:

```
npm run committee -- undeployed request --address $A1 --replace --card $R/hunter3.json --card $R/mako.json --card $R/spare2.json --reason "rehearsal: must be refused" --out $R/keeps-old-spare.json
node $REPO/scripts/committee/cli.mjs sign --request $R/keeps-old-spare.json --spare-card $R/spare2.json --out $R/sig-refused.json
```

**Pass:** it says `Refused. This change keeps the old spare` and `The spare is put together for
one change only`, asks for nothing, and writes no `sig-refused.json`.

Then the recovery. Mako signs with his own key, the usual way:

```
node $REPO/scripts/committee/cli.mjs sign --request $R/recovery.json --my-part-card $R/part-mako3.json --key-file $R/mako.key --out $R/sig-mako-recovery.json
```

(`--my-part-card` is Mako's **new** part: the tool checks the new spare is built from it before he signs.)

Hunter, who has no key, puts the spare together from its two parts. On the real day he types
his part from paper and Mako reads his part to him on the call; here, copy each practice part
to the clipboard just before its prompt (in a second tab):

```
node -e "process.stdout.write(JSON.parse(require('fs').readFileSync('/tmp/vc-rehearsal/part-hunter2.key','utf8')).signingKey)" | pbcopy
node -e "process.stdout.write(JSON.parse(require('fs').readFileSync('/tmp/vc-rehearsal/part-mako2.key','utf8')).signingKey)" | pbcopy
```

```
node $REPO/scripts/committee/cli.mjs sign --request $R/recovery.json --spare-card $R/spare2.json --my-part-card $R/part-hunter3.json --out $R/sig-spare-recovery.json
```

(`--spare-card` is the **old** spare, which signs; `--my-part-card` is Hunter's **new** part.)
It shows the change, says `Checked: the new spare in this change is built from your part`,
then `RECOVERY. You are about to put the spare key together from its two
parts`. Type `REBUILD SPARE`. At `Part practice-spare-part-hunter (...), nothing shows:` paste
the first part; at `Part practice-spare-part-mako (...), nothing shows:` paste the second.

**Pass:** it says `Signed by the spare ... (committee place 3)`, `Neither part and no whole key
was stored`, and `The old spare is spent`, and writes `sig-spare-recovery.json`. (Pasting the
two parts the wrong way round says `That is NOT practice-spare-part-hunter` and signs nothing:
run it again.)

Send it, with Mako's signature and the spare's:

```
npm run committee -- undeployed submit --request $R/recovery.json --sig $R/sig-mako-recovery.json --sig $R/sig-spare-recovery.json --dry-run --out $R/dry-recovery.json
npm run committee -- undeployed submit --request $R/recovery.json --sig $R/sig-mako-recovery.json --sig $R/sig-spare-recovery.json --out $R/recovered.json
npm run committee -- undeployed show --address $A1 --card $R/hunter3.json --card $R/mako.json --card $R/spare3.json
```

Type `SEND` when the second asks.

**Pass:** the dry run ends with `DRY RUN, nothing sent`. The send prints `Sent: transaction
...`. `show` says `3 key(s); 2 signature(s) needed for any change; counter 19.` and names all
three: Hunter's new key, Mako's key, and the new spare. Then the lost key and the old spare
must be worth nothing:

```
npm run committee -- undeployed request --address $A1 --replace --card $R/hunter.json --card $R/mako.json --card $R/spare2.json --reason "rehearsal: must be refused" --out $R/after.json
node $REPO/scripts/committee/cli.mjs sign --request $R/after.json --my-part-card $R/part-hunter2.json --key-file $R/hunter.key --out $R/sig-lost.json
node $REPO/scripts/committee/cli.mjs sign --request $R/after.json --spare-card $R/spare2.json --out $R/sig-old-spare.json
```

**Pass:** the first `sign` (type `SIGN`) says `This key ... is not on the contract's current
committee`. The second says `This spare (...) is not on the contract's current committee` and
asks for nothing. Neither writes a file.

### 10. Retiring, on the second practice contract only

The second contract still has the one old key. Retire it for good:

```
npm run committee -- undeployed request --address $A2 --retire --reason "rehearsal" --out $R/retire.json
node $REPO/scripts/committee/cli.mjs sign --request $R/retire.json --key-file $R/old.key --out $R/sig-retire.json
npm run committee -- undeployed submit --request $R/retire.json --sig $R/sig-retire.json --out $R/retired.json
npm run committee -- undeployed show --address $A2
npm run committee -- undeployed show --address $A1
```

Type `SIGN`, then `SEND`.

**Pass:** `show` for the second contract says `Retired: an empty committee; nobody can change
this contract. Counter 17.` The first contract is untouched: 3 keys, counter 19.

### 11. Write it down, then throw it all away

Write a short log named for the day you ran it, for example
`docs/log/committee-rehearsal-local-network-2026-12-20.md`: which steps passed, the counters, the
image versions, your Mac's chip, and anything that surprised you. No keys go in it (they are
throwaways, but keep the habit).

```
cd ~/Desktop/veilcore
rm -rf ~/.veilcore/undeployed
```

That removes this rehearsal's local-chain state (useless once the chain is gone; anything
earlier was moved to `~/.veilcore/kept` in "Before you start", step 5). Then run every line of
"If you stop partway" (top of this page), and finally:

```
unset MN_TEST_ENVIRONMENT MN_TEST_NETWORK_ID MN_TEST_WALLET_NETWORK_ID MN_TEST_INDEXER MN_TEST_INDEXER_WS MN_TEST_NODE MN_TEST_NODE_WS A1 A2 R REPO HEAD
pbcopy < /dev/null
docker ps
ls -d /tmp/vc-rehearsal
git -C ~/Desktop/veilcore diff --stat -- bboard-cli
```

**Pass:** "If you stop partway" passed, `docker ps` shows no `vc-rehearsal` containers, `ls`
says `/tmp/vc-rehearsal` does not exist (`No such file or directory`), and the last line
prints nothing.

## What this rehearsal does not cover

These are in the test plan and have no commands here yet, because this repository's tools
cannot do them on a local Ledger 9 network today:

- **Using the contract after the fork** (issuing, countersigning and presenting a licence).
  Since 23 November 2026 the CLI starts the Ledger 9 proof server, the right one after the
  fork (step 4 switches it to Ledger 8 for the deploys only), but no step here tries it yet.
- **Removing a circuit key and putting it back.** Until 23 November 2026 the wallet here used
  ledger-v9 1.0.0, which works out too small a fee for a key removal (Midnight's release notes
  say the network rejects it; fixed from 1.0.1). The wallet now uses 1.0.2, so the fee is
  right, but no step here removes or re-inserts a key yet: that is still to be rehearsed.
- **Inserting a key compiled with compactc 0.36** and proving that circuit against existing
  data. The tool inserts only keys in the format our contract already uses.
- **`npm run verify:deployment`**, which checks the addresses in `deployments/`, not a local
  contract. `show` is the check here.
- **A failed change costing a fee but changing nothing.** The tool refuses to send what the
  network would refuse.

None of these is needed for the install itself. They matter for what comes after it
(`docs/upgrades.md`).
