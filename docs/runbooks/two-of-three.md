# Two of three keys: on contract version 2, and retiring version 1

**Status: RUNBOOK, 23 November 2026; rewritten on 14 December 2026 for a spare key in two
parts. Nothing here has been run on mainnet.** It follows the fresh-start design in
[contract-v2.md](../contract-v2.md):

- **Version 2 (v2)** is deployed with a temporary single key, then handed to three keys, any
  two of which must sign: one with each founder, and a **spare that exists only as two parts,
  one with each founder** (contract-v2.md, section 5 and decision 2; pending both founders'
  written approval). So after the handover any change needs both founders, and one lost key can
  be replaced. It is a two-person rule with a spare. There is no independent holder yet.
- **Version 1 (v1)** gets no committee. After v2 is public and audited, v1's existing single
  key is used once, to **retire** v1's authority. After that, nobody can change v1 again.

**Source of truth:** [contract-v2.md](../contract-v2.md) (sections 5 to 7),
[maintenance-committee.md](../maintenance-committee.md) (the procedure),
[committee-rehearsal.md](../committee-rehearsal.md) (the practice run, which must pass
first), [maintenance-policy.md](../maintenance-policy.md) (the approved rules), and
`docs/ops/release-checklist.md`. Where this page and those differ, those win, with one
exception: **for contract version 2's three keys (Parts C, D and F), this runbook and
[deploy-v2.md](deploy-v2.md), step 18, win**, because maintenance-committee.md's own mainnet
steps were written for three one-key holders and are marked superseded.

---

## Where things stand (23 November 2026; update of 14 December 2026 first)

**Update, 14 December 2026:**

- **v2 is deployed on mainnet** (25 November 2026, for testing by VeilCore; not yet
  independently reviewed; not for your records) and pinned. It is still held by its one
  temporary key. The handover has not happened.
- **The third key is to be a spare in two parts** (decision 2, pending both founders' written
  approval). The committee tool supports it, and until that change the offline tool could not
  confirm or sign for v2 on mainnet at all.
- **The quick rehearsal ran and passed on 14 December 2026**, on Midnight's ledger code
  ([log](../log/committee-rehearsal-2026-12-14.md)). The full rehearsal on a local network and
  the practice handover on preprod have still not been run.

The list below is as it stood on 23 November.

- **v1's single key is live on mainnet.** It is on paper; each founder holds a sheet. Either
  sheet alone can change v1's rules today. The counter was 16 on 13 November 2026.
- **v2 is deployed on preprod only (25 November 2026), not on mainnet.** The contract is in
  `contract-v2/`. The deploy command (`npm run deploy-v2`), `verify:deployment --v2-record` and
  the smoke run passed on preprod ([deploy-v2.md](deploy-v2.md), section F). The committee
  launcher's v2 changes have not run on a network yet: the practice handover on preprod
  (deploy-v2.md, steps 13 and 14) is the first.
- **The committee tools are built and tested on a computer** against Midnight's own Ledger 9
  code. They have **never run on a real node**, not even a local one. The local rehearsal
  (Part B) has not been run.
- **The tool changes v2 needs are built** (contract-v2.md, section 7, Stage A item 7):
  - the key slot comes from the contract's address (`V3` for v1's pinned address, `V4` for v2);
    `--key-slot` only names it for a test contract, and must agree;
  - the two named exceptions to the gate: "v2 before handover" (the listed `V4` key inserts,
    the one handover, or one retire alone), and the v1 retire with the single key;
  - v2's address on mainnet before it is pinned, from the deploy-session record
    (`--v2-record`), which is refused if it names a pinned v1 address;
  - the temporary key, kept only as an age-encrypted file (`--temp-key-file`).

  **Not built, and not needed for this plan:** a sequence request and a counter-range
  go/no-go. The deploy command inserts the keys with the temporary key itself, and the handover
  is one update, so the launcher never sends a sequence.

  Parts D and E give the commands where they exist today, and say where they will change.

---

## Why v2 from deploy, and v1 retired (not a committee on v1)

1. **v1 holds only the team's own test records** (contract-v2.md, 0.1), and v2 is a fresh
   start. A committee on v1 would protect a contract that is about to be retired.
2. **Retiring v1 removes its key's power for good,** with one signer and no call across time
   zones. A committee on v1 would keep that power alive, just split three ways.
3. **v2's single key is temporary.** It is handed to the three keys once both founders have
   approved the spare in two parts and the 14-day notice has run, before any outside record
   and before the professional audit. The handover is the
   same replace-authority the tool already builds. Part B rehearses it on a practice contract.
4. **Until v1 is retired, its key stays live,** and either sheet can change v1. v1 is retired
   only once v2 is public and audited, so the public site always has a working contract
   (contract-v2.md, section 7, condition 9). Keep both sheets as safe as today until then.

---

## Decisions needed from both founders (before Part C)

1. **Who holds the third key on v2: a spare in two parts (option D).** The options
   ([maintenance-committee.md](../maintenance-committee.md)):

   | Option | Who makes and holds the third key | Stops one founder acting alone |
   |---|---|---|
   | **A. Independent holder** | A trusted person who is neither founder (a lawyer or an advisor), on their own computer | Yes |
   | **B. Sealed together** | Both founders, in person, sealed in a tamper-evident envelope signed across the flap by both, kept where neither can open it alone (a bank box both must attend, or a lawyer's safe) | Yes, if neither keeps a copy |
   | **C. Sealed by one founder** | One founder makes and seals it | **No** |
   | **D. A spare in two parts** | Each founder makes one part on his own computer. The spare's public key is worked out from the two parts' public cards. Nobody holds the spare whole when it is made | Yes in normal running. In a recovery, the founder who lost his key puts it together (Part F) |

   **D is the proposal**, until both founders have signed it. A stays the aim once a suitable person exists: the spare is then
   replaced by that person's key, with two signatures and the 14-day notice. B needs both
   founders in one room and a box both must attend, and they live in different countries. C is
   rejected: that founder could act alone.

   What D is, said plainly: both founders are needed for any change, and the spare covers one
   lost key. The third key adds no independent check. If a founder cannot be reached, nothing
   can be changed until he can.
2. **Change the approved policy.** The policy said the third key goes to "an independent party
   named publicly when chosen". D changes that, so both founders approve the change **in
   writing**: the dated lines at the top of [maintenance-policy.md](../maintenance-policy.md)
   and in contract-v2.md, section 9, decision 2.
3. **Approve in writing**: the v2 maintenance policy (rules never change, 14-day notice, every
   use published; already approved, decision 12), and **the v1 retire** (sealing isn't a use
   the approved policy lists; decision 9).
4. **Where to announce, and the dates.** The policy requires an announcement **at least
   14 days before** any use of a key, with the reason. That covers v1's retire **and v2's
   handover**: the earliest handover is 14 days after its notice is published. The notice is
   written: [notices/contract-v2-handover.md](../notices/contract-v2-handover.md), which also
   says where it is posted. Follow the public wording rules in `CLAUDE.md` and
   [committee-wording.md](../committee-wording.md).
5. **Where each founder keeps his sheets** (below). Each decides his own places, without
   telling the other the exact spots.
6. **Book one call for the two founders across time zones** for the fingerprints (C4) and the
   confirmations (Part D). In winter, 19:00 to 21:00 EST is 09:00 to 11:00 JST the next day.

---

## Who holds which key, and how it's stored

| Key | Holder | Made where | Stored |
|---|---|---|---|
| Hunter's v2 key | Hunter | Hunter's Mac, Wi-Fi off is fine | Two paper sheets labelled "my key", two different safe places (e.g. a home safe and a bank box) |
| Mako's v2 key | Mako | Mako's own computer | Two paper sheets labelled "my key", two different safe places |
| The spare, Hunter's part | Hunter | Hunter's Mac | Two paper sheets labelled "spare, my part", in two places, **neither of them a place that holds a sheet of his own key** |
| The spare, Mako's part | Mako | Mako's own computer | The same, on his side |
| The spare itself | Nobody | Nowhere. Its public key is worked out from the two parts' public cards | It is not written down or stored anywhere. It is put together only in a recovery (Part F), in memory, for one change |
| v2's temporary deploy key | Hunter, from the deploy until the handover | Hunter's Mac | Age-encrypted on disk (never on paper or in a password manager) until the handover is confirmed on chain, then destroyed (contract-v2.md, section 5) |
| v1's single key (today's) | Hunter and Mako, one sheet each | Already exists | Kept until the v1 retire (Part E), then **shredded by both** |

So each founder has four sheets: two of his key, two of his part. A key and a part look alike
(64 characters each), which is why they are labelled, and why they are kept apart: one fire or
one theft must not take a founder's key and his part together, or the spare could not replace
that key.

Rules for every committee key ([maintenance-committee.md](../maintenance-committee.md),
"Storing each key"):

- On paper only. **Never** photographed, scanned, typed into Notes, **Apple Passwords** or any
  password manager, email, chat or cloud document. Never sent to anyone, including other
  VeilCore people. Nobody will ever ask for it.
- No one place holds two keys (not the same safe, not the same bank box), and no place holds a
  founder's key together with his part of the spare.
- **A part of the spare is never handed over, read out or sent**, not even to the other
  founder, except on the announced day of a recovery (Part F).
- Once a year, each founder checks every sheet still reads right: his key and his part (`check`,
  step C5). Nothing is put together for the check.
- What *is* shared: the public **cards** (`committee-key-NAME.json`, and the spare's
  `committee-key-spare.json`). They hold no secret.

---

## How long it takes

| Part | Time |
|---|---|
| A. Get the Mac ready | 15 minutes |
| B. Rehearse | The quick rehearsal: a minute. The full one on a local network: 2 to 4 hours (mostly waiting on Docker and the wallet), one sitting |
| C. Make the keys and the two parts, and confirm the cards | Each founder's own 30 minutes, plus a 15-minute call |
| D. v2 deploy, then the handover | Deploy: done (25 November 2026). Handover: one booked call and about 2 hours, after the 14-day notice |
| E. v1 retire | 14-day notice, then about 2 hours |
| F. A recovery with the spare, if a key is ever lost | 14-day notice, then one booked call and about 2 hours |

---

## Part A. Get the Mac ready (Hunter)

```
cd ~/Desktop/veilcore
git checkout main
git pull
npm ci
node --version
```

**Success:** `node --version` prints `v24.11.1`. `npm ci` ends with no `ERR!`.

Check Docker Desktop is open and running, with **8 GB of memory** (Docker Desktop → Settings
→ Resources).

Check the contract files are exactly the mainnet ones (the rehearsal needs them; nothing is
compiled, and the Compact compiler isn't needed):

```
npm run verify:build -- --network mainnet
```

**Success:** it ends `PASS: all 118 artefacts match deployments/mainnet.json.` **Otherwise:**
follow [committee-rehearsal.md](../committee-rehearsal.md), "Before you start", step 3 (it
fetches what is missing, each file checked against its fingerprint). Don't run
`npm run compact`, even where a tool's message suggests it.

**Always, whatever that check said,** do steps 4, 5 and 6 of the same "Before you start" list:
the port check, moving old local state out of the code folder (to `~/.veilcore/kept`), and the
image downloads. Step 5 matters most: an old `bboard-cli/midnight-level-db` may hold real
mainnet record secrets and keys, so it is moved out of the way, never deleted. If you stop at
any point in Part B, run "If you stop partway" at the top of that page.

Run the committee tests against Midnight's Ledger 9 code:

```
node --test scripts/committee/committee.test.mjs
cd bboard-cli && npx vitest run src/launcher/committee.test.ts && cd ..
```

**Success:** the first ends with `# fail 0`; the second with every test passed. If anything
fails, stop and send Claude the last lines.

---

## Part B. Rehearse (Hunter, must pass before Part C)

Both rehearsals are in [committee-rehearsal.md](../committee-rehearsal.md). The commands are
kept there only, so the two pages can't drift apart. **Throwaway practice keys only.** Never
type a real key, the real wallet phrase or the Blockfrost id anywhere in Part B.

### B1. The quick rehearsal: one command (a minute)

```
cd ~/Desktop/veilcore
node scripts/committee/rehearsal.mjs
```

It runs on Midnight's own ledger code, in memory: no Docker, no network, nothing sent. It
covers the three keys with the spare in two parts, the handover, a change signed by both
founders, a refusal with one key alone, and a recovery.

**Success:** five steps each ending `PASS  step N`, every line under them starting `ok`, then:

```
The practice keys and every file of this run were deleted.
REHEARSAL PASSED: 5 of 5 steps.
```

**If it says `FAIL` anywhere:** stop, copy what it printed (no key is in it) and send it to
Claude. Don't go on.

### B2. The full rehearsal on a local network (2 to 4 hours)

Follow [committee-rehearsal.md](../committee-rehearsal.md), "The full rehearsal on a local
network", from "Before you start" to step 11, in one Terminal window. It runs a Midnight node,
indexer, proof server and wallet inside Docker on the Mac, and does the same story on them:
the keys and the two-part spare (step 2), the handover with four confirmations (steps 6 and 7),
both founders replacing the spare (step 8), a recovery with the spare (step 9), and a retire
(step 10).

**It has never been run.** If any step does not do what its "Pass" says: stop there, copy the
last lines it printed (they hold no secret) and send them to Claude. Don't improvise, and
don't go on to Part C. Then run "If you stop partway" at the top of that page: it puts
`bboard-cli/proof-server.yml` and the moved folders back, and is safe at any point.

When it is done, write down for Claude (no keys, even practice ones): which steps passed, the
counters, the Mac's chip, whether any image needed `platform: linux/amd64`, and anything that
surprised you. Claude turns it into a dated log in a pull request.

**Part C waits until B1 and B2 both passed.**

What Part B rehearses, on a practice contract shaped like v1:

- **Steps 6 and 7:** a single key hands the contract to the three keys, which is the v2 handover.
- **Step 9:** a lost key replaced with the spare, which is Part F.
- **Step 10:** a single key retires a contract, which is the v1 retire.

The v2 handover on a real v2 build, with `V4` keys, is practised on preprod
([deploy-v2.md](deploy-v2.md), steps 13 and 14).

---

## Part C. Make the keys and the two parts of the spare (before the handover)

### C1. Hunter: read v1's counter (5 minutes; sends nothing, no wallet)

In a new Terminal window:

```
cd ~/Desktop/veilcore/bboard-cli
read -s VEILCORE_BLOCKFROST_PROJECT_ID
```

Paste the Midnight mainnet Blockfrost project id from Apple Passwords, press Enter (nothing
shows). Then:

```
export VEILCORE_BLOCKFROST_PROJECT_ID
pbcopy < /dev/null
npm run committee -- mainnet show
unset VEILCORE_BLOCKFROST_PROJECT_ID
```

**The other way in: four addresses instead of the Blockfrost id.** Blockfrost is closing
([ops/own-midnight-endpoints.md](../ops/own-midnight-endpoints.md)). The tools also reach
mainnet through any other provider's indexer and node, or our own, given as four addresses.
When all four are set the tools do not use Blockfrost, whether or not the id is set too. We
found no such source for mainnet as of 13 December 2026, so this way has not been run on
mainnet; until there is one, use the Blockfrost id above. An address can carry a key, so each is
typed hidden, like the id:

```
cd ~/Desktop/veilcore/bboard-cli
read -s VEILCORE_MIDNIGHT_MAINNET_INDEXER_URL
read -s VEILCORE_MIDNIGHT_MAINNET_INDEXER_WS_URL
read -s VEILCORE_MIDNIGHT_MAINNET_NODE_URL
read -s VEILCORE_MIDNIGHT_MAINNET_NODE_WS_URL
```

After each line, paste that address and press Enter (nothing shows): the indexer's address
(`https://`), the indexer's websocket address (`wss://`), the node's address (`https://`) and
the node's websocket address (`wss://`), in that order. Then:

```
export VEILCORE_MIDNIGHT_MAINNET_INDEXER_URL VEILCORE_MIDNIGHT_MAINNET_INDEXER_WS_URL VEILCORE_MIDNIGHT_MAINNET_NODE_URL VEILCORE_MIDNIGHT_MAINNET_NODE_WS_URL
pbcopy < /dev/null
npm run committee -- mainnet show
unset VEILCORE_MIDNIGHT_MAINNET_INDEXER_URL VEILCORE_MIDNIGHT_MAINNET_INDEXER_WS_URL VEILCORE_MIDNIGHT_MAINNET_NODE_URL VEILCORE_MIDNIGHT_MAINNET_NODE_WS_URL
```

All four, or none: one, two or three set is refused, and so is an address that names another
network. Every setting, and how a provider's key is given, is listed at the top of
`scripts/v2/midnight-endpoints.mjs`.

**Success:** 1 key, 1 signature needed, **counter 16**. **Any other number means something
changed v1: stop and find out what** before anything else.

### C2. Founders: decide and approve in writing

Settle decisions 1 to 3 above, in writing: the two dated lines in
[maintenance-policy.md](../maintenance-policy.md) and in contract-v2.md, section 9, are filled
in. Nothing below is done before that.

### C3. Each founder makes his key and his part, on his own computer (30 minutes each)

Wi-Fi off is fine for this step. The two founders do not need to be online at the same time,
and nothing secret passes between them.

The public cards are kept in one folder outside the code, `~/veilcore-v2/keys`, on each
founder's computer. Every command below gives full paths, so it works from any folder.

**Hunter**, on the Mac:

```
cd ~/Desktop/veilcore && git checkout main && git pull --ff-only && npm ci
mkdir -p ~/veilcore-v2/keys && cd ~/veilcore-v2/keys
node ~/Desktop/veilcore/scripts/committee/cli.mjs keygen --holder hunter --paper
node ~/Desktop/veilcore/scripts/committee/cli.mjs keygen --holder spare-part-hunter --paper
```

**Mako**, on his computer (needs Node 24 and git; the first line once):

```
cd ~ && git clone https://github.com/hunterincoming/veilcore && cd ~/veilcore && npm ci
mkdir -p ~/veilcore-v2/keys && cd ~/veilcore-v2/keys
node ~/veilcore/scripts/committee/cli.mjs keygen --holder mako --paper
node ~/veilcore/scripts/committee/cli.mjs keygen --holder spare-part-mako --paper
```

Each `keygen` shows 64 characters **once**:

1. Write them on **two sheets** of paper.
2. Type `WRITTEN`.
3. Type them back from the **second** sheet, to prove the copy is right.
4. It writes a public card in `~/veilcore-v2/keys`. The card has no secret.

The first command makes **your own key**: label both sheets "my key". Its card is
`committee-key-hunter.json` (Mako: `-mako`). The second makes **your part of the spare** and
says so in capitals (`YOUR PART OF THE SPARE KEY`): label both sheets "spare, my part", and
keep them in different places from the sheets of your key. Its card is
`committee-key-spare-part-hunter.json` (Mako: `-mako`). Close the Terminal window (Cmd+W) when
both are done. Neither is stored anywhere on the computer.

Each founder sends the other his **two public cards**, any way (email is fine; they are
public). Each saves the other's two cards in his own `~/veilcore-v2/keys`.

**Then each builds the spare's card**, from the two part cards. It asks for no key. Hunter:

```
node ~/Desktop/veilcore/scripts/committee/cli.mjs spare-card --mine ~/veilcore-v2/keys/committee-key-spare-part-hunter.json --theirs ~/veilcore-v2/keys/committee-key-spare-part-mako.json --out ~/veilcore-v2/keys/committee-key-spare.json
```

Mako:

```
node ~/veilcore/scripts/committee/cli.mjs spare-card --mine ~/veilcore-v2/keys/committee-key-spare-part-mako.json --theirs ~/veilcore-v2/keys/committee-key-spare-part-hunter.json --out ~/veilcore-v2/keys/committee-key-spare.json
```

It writes `committee-key-spare.json` and prints the
spare's public key and its fingerprint. The spare is the sum of the two parts. It has not been
put together, and nobody holds it.

### C4. Confirm the cards on the booked call (15 minutes, both founders)

Three **fingerprints** (the first and last 8 characters of a public key) are read out loud:

1. Hunter reads his key's, from the line `Fingerprint to read out loud when you confirm it:`.
   Mako checks it against `committee-key-hunter.json` as he received it.
2. Mako reads his key's. Hunter checks it against `committee-key-mako.json`.
3. Both read the spare's, from the line `Fingerprint to read out loud to the other founder:`
   that `spare-card` printed. **Both must have the same.** That shows each has the other's real
   part card.

This stops someone swapping a card in transit. If one doesn't match, that founder makes that
key or part again (C3) and you repeat C4.

### C5. Each founder checks his paper (10 minutes, any time, offline; and once a year)

For **every sheet**: both sheets of his key, and both sheets of his part. Hunter:

```
node ~/Desktop/veilcore/scripts/committee/cli.mjs check --card ~/veilcore-v2/keys/committee-key-hunter.json
node ~/Desktop/veilcore/scripts/committee/cli.mjs check --card ~/veilcore-v2/keys/committee-key-spare-part-hunter.json
```

Mako:

```
node ~/veilcore/scripts/committee/cli.mjs check --card ~/veilcore-v2/keys/committee-key-mako.json
node ~/veilcore/scripts/committee/cli.mjs check --card ~/veilcore-v2/keys/committee-key-spare-part-mako.json
```

Type the 64 characters from paper. **Success:** the first says `OK: this copy
is hunter's committee key`. The second says `OK: this copy is spare-part-hunter (...), your part
of the spare key` and `Only your part was checked. The spare was not put together.` Then put
each sheet in its safe place.

**The yearly check: the first week of January, every year.** It is exactly this step, done by
each founder alone, for all four of his sheets (each command twice, once from each sheet).
Nothing is sent, read out or put together. When all four say `OK`, the founder tells the other
"checked, all four OK" (no key, no part, nothing else), and Hunter adds one dated line for each
founder to [key-checks.md](../key-checks.md) in a pull request. A January with no line for a
founder means his sheets were not checked: do it that week. If a sheet no longer reads: tell the other
founder the same day. A founder's unreadable **key** is a lost key (Part F). An unreadable
**part** means the spare is dead until both founders replace it ("If something goes wrong").

---

## Part D. Deploy v2 with the temporary key, then hand it to the three keys

**The tools exist** (`npm run deploy-v2`, `verify:deployment --v2-record`, and the committee
launcher's `--v2-record` and `--temp-key-file`). The exact commands are in
[deploy-v2.md](deploy-v2.md): steps 10 to 14 on preprod first, then steps 15 to 19 on mainnet.
The order (contract-v2.md, section 5):

1. **Deploy v2 with the temporary key** on the maintainer's Mac, kept age-encrypted on disk.
   Insert all 29 verifier keys (`V4` slot) in one wallet session, or in the fewest updates
   the devnet showed fit under the 1,024-node limit. Run `verify:deployment`, then pin v2 and
   publish the deployment record. The team may use v2 from here (contract-v2.md, section 7,
   condition 4). **Nothing else is ever done with the temporary key** but the listed inserts
   and the handover.
   *Steps 2 to 7 wait until both founders have approved decision 2 in writing, Part C is done,
   and the 14-day notice of the handover has run.*
2. **Dry run of the handover**, for each of v2's two contracts: the tool's install, run as the
   "v2 before handover" exception against v2's address, with three cards: Hunter's, Mako's and
   the spare's (`committee-key-spare.json`). It shows the one temporary key now, the three keys
   afterwards (the third "in two parts"), the counter before and after, and a check code.
3. **The founders confirm** each dry run's check code on the booked call, each offline from
   paper: once with his own key and once with his part of the spare. That is four
   confirmations for each contract. The spare itself confirms nothing and is not put together.
4. **The handover:** a replace-authority from the temporary key to the three keys, sent with
   all four confirmations, for each contract.
5. **Check:** `show` lists hunter, mako and spare, threshold 2. Then `npm run verify:deployment`
   for v2 must pass. It refuses any maintenance update before the handover's block other than
   the listed key inserts and this handover.
6. **Destroy the temporary key** (delete the encrypted file and its age key), only after step 5
   passes.
7. **Publish** a deployment record revision with the handover, and the checkers' v2 state (b)
   with its label ([committee-wording.md](../committee-wording.md)).

The exact commands, in order, are in [deploy-v2.md](deploy-v2.md), step 18.

**If the session stops partway:** the temporary key is still on disk, so the remaining inserts
or the handover can be finished: run the deploy again with `--resume` (deploy-v2.md, step 10 on preprod, step 15 on mainnet). It
never deploys a second contract while the first could still land, and it keeps every address it
built. v2 is pinned only after `verify:deployment` passes at step 1. A v2 that can't be finished
is never pinned: it is closed with one `retire` signed by the temporary key (the "v2 before
handover" exception allows that, alone; no key removal is needed after it), and a fresh v2 is
deployed (deploy-v2.md, step 15).

---

## Part E. Retire v1 with its single key

**When:** only after v2 is public and audited (contract-v2.md, section 7, condition 9), both
founders have approved the retire in writing, and the 14-day notice has run. **Before:** the
devnet test in contract-v2.md, section 8, question 1 has passed (a `retire` on a pre-fork
contract, sent from a wallet on ledger-v9 1.0.0, is accepted, and every checker accepts the
retired state). Step 10 of the full rehearsal ([committee-rehearsal.md](../committee-rehearsal.md)) has passed. The committee tool's "v1 retire with the single key"
exception is merged.

`retire` replaces v1's authority with an empty committee, which no signature set can satisfy.
**No circuit key is removed:** v1's records keep verifying, and anyone can still call its
circuits, but nobody can ever change its rules again.

### E1. Dry run (20 minutes; sends nothing, no wallet)

```
cd ~/Desktop/veilcore/bboard-cli
read -s VEILCORE_BLOCKFROST_PROJECT_ID
```

Paste the Blockfrost id, Enter, then:

```
export VEILCORE_BLOCKFROST_PROJECT_ID
```

(Without Blockfrost: instead of those two commands, set and export the four
`VEILCORE_MIDNIGHT_MAINNET_*` addresses as in C1, "The other way in". Leave them set through
E2, and after E2 `unset` those four instead of the Blockfrost id.)

```
pbcopy < /dev/null
npm run committee -- mainnet show
npm run committee -- mainnet request --retire --reason "Retire version 1: version 2 is public" --out retire-v1.json
node ../scripts/committee/cli.mjs sign --request retire-v1.json --out sig-retire-v1.json
npm run committee -- mainnet submit --request retire-v1.json --sig sig-retire-v1.json --dry-run --out dry-run-retire-v1.json
```

`show` must say 1 key, counter 16 (or the counter published since). `sign` asks you to type
`SIGN`, then v1's key from your sheet (hidden).

**Success:** the dry run shows the one key now, *Retired: an empty committee* afterwards, and
the counter before and after, and it ends with `DRY RUN, nothing sent`.

### E2. Send (1 to 3 hours, mostly the wallet sync)

```
npm run committee -- mainnet submit --request retire-v1.json --sig sig-retire-v1.json --send-on-mainnet --dry-run-record dry-run-retire-v1.json
```

It asks for the private-state password, the 24-word phrase of the main wallet that holds the
DUST (hidden), the DUST address, and finally a typed confirmation. Nothing is registered and
no DUST setting changes.

**Success:** `Sent: transaction ...`, and then `show` says *Retired: an empty committee;
nobody can change this contract*. Then:

```
unset VEILCORE_BLOCKFROST_PROJECT_ID
pbcopy < /dev/null
```

### E3. Shred, publish, and bring the repo in line

- **Both founders shred both sheets of v1's key.** They control nothing now.
- Send Claude the transaction and the new counter. Claude makes one pull request with:
  - `deployments/mainnet.json` (authority retired, the counter, the block);
  - the state check's accepted v1 state (b) (contract-v2.md, 3.3);
  - a new deployment record revision;
  - the site's key sentence in all five languages.
- Merge only with every check green, then deploy as usual (`CLAUDE.md`).

---

## Part F. A recovery: replacing one founder's lost key with the spare

**This is the only thing the spare is for.** It is the one time the spare is put together, and
the one time a founder's part leaves his hands. Read all of it before the day.

**When:** one founder's own key is lost or destroyed (both of his sheets). **Not when** a key
is exposed but still in hand: both founders replace it with their own keys ("Changing a key
later"). **Not when** a key is merely hard to get to: go and get it.

**The rules, and why:**

1. **Announce it first.** The policy's notice, **at least 14 days before** the day, with the
   reason, in the same places as the handover's notice. The text to fill in is
   [notices/template-key-replacement.md](../notices/template-key-replacement.md).
2. **Nothing is done with the parts until the announced day.** No part is read out, sent or
   typed anywhere before the booked call. A founder asked for his part on any other day, or by
   message, refuses, whoever seems to be asking.
3. **The founder who lost his key puts the spare together. Never the other one.** The founder
   who still has his key signs with it. If it were the other way round, one founder would hold
   his own key and the whole spare: two keys.
4. **The same change installs a new spare.** Once the spare has been put together, one person
   has held it whole, so it is spent. The change that replaces the lost key also replaces the
   spare, with two new parts. The tool refuses to use the spare for anything else, and refuses
   a new spare that reuses an old part or the old spare itself.
5. **Each founder checks the new spare holds his own new part.** Each `sign` below takes
   `--my-part-card`, the card of that founder's **new** part. The tool refuses, before he is
   asked to sign, if the new spare in the request is not built from it. Without this, the
   founder who lost his key could propose a "new spare" made of two parts that are both his.
6. **Both of v2's contracts in the same sitting.** The same three keys hold the main contract
   and the claims contract, so both are changed on the day, and the spare is put together once.
7. **A part is read out on a live voice call only.** End-to-end encrypted, not recorded, nobody
   else on it or in the room. It is never typed into any chat, message, email or document, and
   never sent as text or as a picture, by either founder.
8. **It rests on trust between the founders, and the policy says so.** The tool cannot know
   that a key is really lost. A founder who said so falsely, and was believed, would end the
   day holding two keys until the change landed. The other founder's protection is that it
   needs his part, his signature and a public notice, and that the change shows on chain.

These are checks in VeilCore's tool, not rules of the chain. Someone holding both parts could add them without it. The protection is that nobody holds both parts until a recovery.

The steps below are written for **Hunter's key lost**. **If Mako's key is the lost one:** Mako
does Hunter's part of F1 and step 3 (he puts the spare together, and Hunter reads his old part
to him). Hunter signs with his own key in step 2 and still does steps 1, 4 and 6, because he
holds the wallet. In every command, the founder who lost his key is the one who gives
`--spare-card`.

Folders: the cards from the handover are in `~/veilcore-v2/keys` on each computer (Part C). The
new cards go in a new folder, `~/veilcore-v2/keys-2`, so nothing is written over. On Hunter's
Mac the code is `~/Desktop/veilcore`; on Mako's computer it is `~/veilcore`.

### F1. Before the day (each founder, on his own computer)

After the notice is published. **Hunter** makes a new key and a new part:

```
mkdir -p ~/veilcore-v2/keys-2 && cd ~/veilcore-v2/keys-2
node ~/Desktop/veilcore/scripts/committee/cli.mjs keygen --holder hunter --paper
node ~/Desktop/veilcore/scripts/committee/cli.mjs keygen --holder spare-part-hunter --paper
```

**Mako** makes a new part only (his own key stays):

```
mkdir -p ~/veilcore-v2/keys-2 && cd ~/veilcore-v2/keys-2
node ~/veilcore/scripts/committee/cli.mjs keygen --holder spare-part-mako --paper
```

Each writes two sheets as in C3 and labels them with the date, so new and old sheets are never
mixed up. They send each other the new public cards (Hunter's two, Mako's one) and save them
in `~/veilcore-v2/keys-2`. Each builds the **new** spare's card. Hunter:

```
node ~/Desktop/veilcore/scripts/committee/cli.mjs spare-card --mine ~/veilcore-v2/keys-2/committee-key-spare-part-hunter.json --theirs ~/veilcore-v2/keys-2/committee-key-spare-part-mako.json --out ~/veilcore-v2/keys-2/committee-key-spare.json
```

Mako:

```
node ~/veilcore/scripts/committee/cli.mjs spare-card --mine ~/veilcore-v2/keys-2/committee-key-spare-part-mako.json --theirs ~/veilcore-v2/keys-2/committee-key-spare-part-hunter.json --out ~/veilcore-v2/keys-2/committee-key-spare.json
```

On a call they read three fingerprints (C4): Hunter's new key, Mako's same key, and the new
spare, which both must show the same. Each checks his new sheets from paper. Hunter:

```
node ~/Desktop/veilcore/scripts/committee/cli.mjs check --card ~/veilcore-v2/keys-2/committee-key-hunter.json
node ~/Desktop/veilcore/scripts/committee/cli.mjs check --card ~/veilcore-v2/keys-2/committee-key-spare-part-hunter.json
```

Mako:

```
node ~/veilcore/scripts/committee/cli.mjs check --card ~/veilcore-v2/keys-2/committee-key-spare-part-mako.json
```

The old part sheets are kept, unread, until the day.

### F2. On the day, with both founders on one live voice call

1. **Hunter makes the two requests** (they send nothing), with the Blockfrost id exported as in
   C1:

   ```
   cd ~/Desktop/veilcore/bboard-cli
   npm run committee -- mainnet request --v2-record ~/veilcore-v2/mainnet-record.json --replace --card ~/veilcore-v2/keys-2/committee-key-hunter.json --card ~/veilcore-v2/keys/committee-key-mako.json --card ~/veilcore-v2/keys-2/committee-key-spare.json --reason "Replace a lost key" --out ~/veilcore-v2/recovery-main.json
   npm run committee -- mainnet request --v2-record ~/veilcore-v2/mainnet-record.json --contract veilcore-claims --replace --card ~/veilcore-v2/keys-2/committee-key-hunter.json --card ~/veilcore-v2/keys/committee-key-mako.json --card ~/veilcore-v2/keys-2/committee-key-spare.json --reason "Replace a lost key" --out ~/veilcore-v2/recovery-claims.json
   ```

   He sends both request files to Mako (public: no key in them), who saves them in his
   `~/veilcore-v2`.
2. **Mako signs both with his own key**, on his computer, giving the card of his **new** part:

   ```
   node ~/veilcore/scripts/committee/cli.mjs sign --request ~/veilcore-v2/recovery-main.json --my-part-card ~/veilcore-v2/keys-2/committee-key-spare-part-mako.json --out ~/veilcore-v2/recovery-sig-main-mako.json
   node ~/veilcore/scripts/committee/cli.mjs sign --request ~/veilcore-v2/recovery-claims.json --my-part-card ~/veilcore-v2/keys-2/committee-key-spare-part-mako.json --out ~/veilcore-v2/recovery-sig-claims-mako.json
   ```

   Each shows the change and a check code, and must say `Checked: the new spare in this change
   is built from your part, spare-part-mako`. If it says `is NOT built from your part`, **stop:
   do not sign**; the new spare in the request is not the one agreed. Both founders compare the
   check codes out loud. Mako types `SIGN` and his key from paper, and sends Hunter the two
   signature files, which Hunter saves in `~/veilcore-v2`.
3. **Hunter puts the spare together and signs both**, with the **old** spare's card and the
   card of his **new** part:

   ```
   node ~/Desktop/veilcore/scripts/committee/cli.mjs sign --request ~/veilcore-v2/recovery-main.json --second-request ~/veilcore-v2/recovery-claims.json --spare-card ~/veilcore-v2/keys/committee-key-spare.json --my-part-card ~/veilcore-v2/keys-2/committee-key-spare-part-hunter.json --out ~/veilcore-v2/recovery-sig-main-spare.json --second-out ~/veilcore-v2/recovery-sig-claims-spare.json
   ```

   It shows both changes, checks the new spare is built from his new part, then says
   `RECOVERY. You are about to put the spare key together from its two parts`. It refuses, and
   asks for nothing, if the change is anything but this one (a lost key replaced, a new spare
   installed, no old part used again). Hunter types `REBUILD SPARE`. It then asks for each
   **old** part by name, hidden:
   - `Part spare-part-hunter (...)`: Hunter types his old part from his sheet.
   - `Part spare-part-mako (...)`: **Mako reads his old part out loud**, eight characters at a
     time, and Hunter types it. Mako never types Hunter's part, and nothing is typed into a
     chat or sent as text.

   A mistyped part is caught (`That is NOT spare-part-...`) and nothing is signed: run it
   again. It writes the two signature files and says `The old spare is spent.` The whole spare
   was never shown, written or kept.
4. **Hunter does the two dry runs**, with Mako's signature and the spare's for each:

   ```
   cd ~/Desktop/veilcore/bboard-cli
   npm run committee -- mainnet submit --v2-record ~/veilcore-v2/mainnet-record.json --request ~/veilcore-v2/recovery-main.json --sig ~/veilcore-v2/recovery-sig-main-mako.json --sig ~/veilcore-v2/recovery-sig-main-spare.json --dry-run --out ~/veilcore-v2/recovery-dry-main.json
   npm run committee -- mainnet submit --v2-record ~/veilcore-v2/mainnet-record.json --contract veilcore-claims --request ~/veilcore-v2/recovery-claims.json --sig ~/veilcore-v2/recovery-sig-claims-mako.json --sig ~/veilcore-v2/recovery-sig-claims-spare.json --dry-run --out ~/veilcore-v2/recovery-dry-claims.json
   ```

   He sends both dry-run files to Mako.
5. **The new keys confirm.** Each founder confirms each dry run twice: with his own key's card
   (Hunter: the **new** key) and with his **new** part's card. Hunter:

   ```
   node ~/Desktop/veilcore/scripts/committee/cli.mjs confirm --record ~/veilcore-v2/recovery-dry-main.json --card ~/veilcore-v2/keys-2/committee-key-hunter.json --out ~/veilcore-v2/recovery-confirm-main-hunter.json
   node ~/Desktop/veilcore/scripts/committee/cli.mjs confirm --record ~/veilcore-v2/recovery-dry-main.json --card ~/veilcore-v2/keys-2/committee-key-spare-part-hunter.json --out ~/veilcore-v2/recovery-confirm-main-part-hunter.json
   node ~/Desktop/veilcore/scripts/committee/cli.mjs confirm --record ~/veilcore-v2/recovery-dry-claims.json --card ~/veilcore-v2/keys-2/committee-key-hunter.json --out ~/veilcore-v2/recovery-confirm-claims-hunter.json
   node ~/Desktop/veilcore/scripts/committee/cli.mjs confirm --record ~/veilcore-v2/recovery-dry-claims.json --card ~/veilcore-v2/keys-2/committee-key-spare-part-hunter.json --out ~/veilcore-v2/recovery-confirm-claims-part-hunter.json
   ```

   Mako:

   ```
   node ~/veilcore/scripts/committee/cli.mjs confirm --record ~/veilcore-v2/recovery-dry-main.json --card ~/veilcore-v2/keys/committee-key-mako.json --out ~/veilcore-v2/recovery-confirm-main-mako.json
   node ~/veilcore/scripts/committee/cli.mjs confirm --record ~/veilcore-v2/recovery-dry-main.json --card ~/veilcore-v2/keys-2/committee-key-spare-part-mako.json --out ~/veilcore-v2/recovery-confirm-main-part-mako.json
   node ~/veilcore/scripts/committee/cli.mjs confirm --record ~/veilcore-v2/recovery-dry-claims.json --card ~/veilcore-v2/keys/committee-key-mako.json --out ~/veilcore-v2/recovery-confirm-claims-mako.json
   node ~/veilcore/scripts/committee/cli.mjs confirm --record ~/veilcore-v2/recovery-dry-claims.json --card ~/veilcore-v2/keys-2/committee-key-spare-part-mako.json --out ~/veilcore-v2/recovery-confirm-claims-part-mako.json
   ```

   Each time: compare the check code out loud, type `CONFIRM`, then the key or the part from
   paper. Mako sends his four files to Hunter, who saves them in `~/veilcore-v2`.
6. **Hunter sends both**, within 24 hours of the dry runs:

   ```
   cd ~/Desktop/veilcore/bboard-cli
   npm run committee -- mainnet submit --v2-record ~/veilcore-v2/mainnet-record.json --request ~/veilcore-v2/recovery-main.json --sig ~/veilcore-v2/recovery-sig-main-mako.json --sig ~/veilcore-v2/recovery-sig-main-spare.json --send-on-mainnet --dry-run-record ~/veilcore-v2/recovery-dry-main.json --confirm ~/veilcore-v2/recovery-confirm-main-hunter.json --confirm ~/veilcore-v2/recovery-confirm-main-mako.json --confirm ~/veilcore-v2/recovery-confirm-main-part-hunter.json --confirm ~/veilcore-v2/recovery-confirm-main-part-mako.json --out ~/veilcore-v2/recovery-done-main.json
   npm run committee -- mainnet submit --v2-record ~/veilcore-v2/mainnet-record.json --contract veilcore-claims --request ~/veilcore-v2/recovery-claims.json --sig ~/veilcore-v2/recovery-sig-claims-mako.json --sig ~/veilcore-v2/recovery-sig-claims-spare.json --send-on-mainnet --dry-run-record ~/veilcore-v2/recovery-dry-claims.json --confirm ~/veilcore-v2/recovery-confirm-claims-hunter.json --confirm ~/veilcore-v2/recovery-confirm-claims-mako.json --confirm ~/veilcore-v2/recovery-confirm-claims-part-hunter.json --confirm ~/veilcore-v2/recovery-confirm-claims-part-mako.json --out ~/veilcore-v2/recovery-done-claims.json
   ```

   Type `SEND ON MAINNET` each time.
7. **Check:** both must list Hunter's new key, Mako's key and the new spare, with each counter
   one higher:

   ```
   npm run committee -- mainnet show --v2-record ~/veilcore-v2/mainnet-record.json --card ~/veilcore-v2/keys-2/committee-key-hunter.json --card ~/veilcore-v2/keys/committee-key-mako.json --card ~/veilcore-v2/keys-2/committee-key-spare.json
   npm run committee -- mainnet show --v2-record ~/veilcore-v2/mainnet-record.json --contract veilcore-claims --card ~/veilcore-v2/keys-2/committee-key-hunter.json --card ~/veilcore-v2/keys/committee-key-mako.json --card ~/veilcore-v2/keys-2/committee-key-spare.json
   ```

8. **Only then, both founders shred all four sheets of the two old parts**, and Hunter any
   sheet of his old key he still finds.
9. **Publish** a deployment record revision the same week: the two transactions, the new public
   keys, and the plain sentence that the spare was put together once, by the founder whose key
   was lost, and replaced in the same change.

**If the day stops partway, after step 3:** the old spare has been held whole by Hunter and is
still one of the three keys. Finish steps 4 to 7 the same day if at all possible. If one
contract landed and the other did not, finish the other first thing; until it has landed, treat
the old spare as an exposed key. A request only works against the counter it was made for, so
if anything else changed the contract, start again from step 1 with the same new cards.

---

## If something goes wrong

| What happens | What to do |
|---|---|
| C1 or E1 shows a counter you didn't expect | Stop. Something changed v1. Find out what before anything else |
| A fingerprint doesn't match on the C4 call | That founder makes that key or part again (C3); redo C4 |
| `check` (C5) or a confirmation (Part D) says the key doesn't match the card | **Don't hand over.** That founder makes that key or part again (C3); start again from C4. If it was a part, both run `spare-card` again |
| A dry-run record is over 24 hours old | Run the dry run again with a new `--out` name |
| The v2 deploy or the handover stops partway | Part D, "If the session stops partway" |
| The retire stopped partway (Ctrl+C, connection dropped) | Run `show`. If it says retired, it landed. If it says 1 key, run E2 again. It never sends twice |
| The wallet won't sync | Nothing was sent. Try again later; if it keeps failing, send Claude the last lines |
| After the handover, one founder's key lost or destroyed | Part F: announced, then replaced with the other founder's key and the spare, in a change that installs a new spare. Do it soon: until then a second loss locks the contract |
| One founder's key exposed (seen, photographed, typed somewhere) but still in his hands | "Changing a key later": both founders sign its replacement with their own keys, announced as soon as it is safe (policy: an urgent security fix). **Not Part F: the spare is not put together**, because that founder still holds his key and would then hold two. One key alone can't change anything. Publish what happened |
| One part of the spare lost, unreadable or exposed | Nothing stops working: the two founders' keys still sign. But the spare is dead (or not safe), so a lost key could not be replaced. Both founders sign a new spare in, with the 14-day notice ("Changing a key later"). Tell the other founder the same day |
| A founder's key and his part both lost | Nobody can change v2 again: the other founder has one key and one part, and one part is not a key. Records stay readable; a new contract version is deployed. This is why a key and a part are never kept in the same place |
| A founder cannot be reached | Nothing can be changed until he can. If a Midnight upgrade needs a key change in that time, v2's calls could stop working until he is back |
| A founder is gone for good | The contract can no longer be maintained, unless his sheets reach the other founder. Each founder should leave a sealed letter with a family member saying where his sheets are and to give them to the other founder. The surviving founder would then hold every key, and says so publicly at once |
| Both founders' keys stolen, or one founder's key and both parts | Whoever has them controls v2; the verifier shows the counter jump. This is why no person or place holds two keys |

## Changing a key later (both founders sign, 14-day notice)

For example: replacing the spare because one part was lost, or moving the third key to an
independent holder when a suitable person exists. Full steps:
[maintenance-committee.md](../maintenance-committee.md), "Changing anything later". In short:

1. Announce it **14 days ahead** (the policy).
2. Make the new third key. A new spare: each founder makes a new part, and both run
   `spare-card` (C3, C4). An independent holder: that person makes an ordinary key and card
   (`keygen --holder <name> --paper`) on their own computer, and reads its fingerprint on a
   call.
3. Hunter, from `bboard-cli`, with the Blockfrost id exported (or the four addresses, as in
   C1), makes a `request --replace` for each of v2's two contracts with the three cards and the
   reason.
4. **Both founders** each sign each request file, offline, with their **own keys**:
   `node scripts/committee/cli.mjs sign --request <the request file>`. When the change installs
   a new spare, each adds `--my-part-card <the card of his new part>`, and the tool checks the
   new spare is built from it before he signs. Compare the check code on a call, type `SIGN`,
   then the key from paper. The spare is not put together. This is also the route for **an
   exposed key that its founder still holds**: he makes a new key, and both founders sign its
   replacement with their own keys (his exposed key still signs, for this one last change), as
   an urgent security fix.
5. The new keys confirm the dry run's check code (as in Part D), and Hunter sends with
   `submit` (dry run first, then `--send-on-mainnet`).

When the third key becomes an independent holder's, the public wording changes with it; until
then nothing may say "independent" ([committee-wording.md](../committee-wording.md)).

A request only works against the counter it was made for. Don't post signatures publicly before
they're sent.
