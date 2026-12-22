# Integrating VeilCore's contracts

For laboratories, breeders, registries, seed certifiers and the software vendors who serve
them. The first part is for the person deciding whether to do it. The rest is for the
developer doing it.

The record format (how a record is written and sealed, signed reports, batches, evidence
packages) is the SDK's: see `INTEGRATING.md` in
[veilcore-sdk](https://github.com/hunterincoming/veilcore-sdk) (`veilcore-records` on npm).
This guide is the other half: putting those records on Midnight and proving things about
them, with the package `@veilcore/contracts`.

---

## Part 1, in plain English (for a lab owner)

**What you get.** Your own system keeps working as it does. For each sample or lot you
already record, your software adds one proof code (a 32-byte hash) and can put it on
Midnight, a public network built for privacy. From then on, anyone you choose can check:

- that the record existed on that date and has not been changed since;
- that whoever shows it to them controls the record now (they send a one-time challenge,
  you answer). That is control today: prior possession of the record, not ownership, and
  not who held it before;
- that your lab signed the report on it;
- that whoever controlled a record's identity at a date had a given report, or its SHA-256,
  by then (a bound pairing: the report stays private until you show it, and nobody can
  copy the pairing to their own record);
- that a grower holds a live licence from a breeder, without the chain naming either of them;
- one fact about a record, such as "germination at least 95%", without seeing the rest.

**What leaves your building.** Proof codes, and only when you choose to publish them.
Nobody can work back from one to what it was made from. Sample descriptions, results,
client names and genetic data stay with you, except what you choose to prove in a claim:
proving a value publishes that value; proving a bound publishes the bound (not the number);
a laboratory's signature claim publishes the laboratory's public key next to the record.

**What it does not prove.** That the genetics are what the record says. The chain proves
_when_ something was recorded and _who_ could act on it, not that it is true. A parent link
means both holders said so, not that a DNA test agreed. A licence on chain has no terms or
expiry; those stay in your contract with the licensee.

**What you need.**

1. A computer or server running Node 24, and Docker (for the "proof server", a program that
   makes the privacy-preserving proofs on your own machine).
2. A Midnight wallet holding **DUST**, which pays the network's fees. See _Fees_ below.
3. A safe place for a few secrets (a password manager or secret store, and paper for one of
   them). See _Where your secrets live_.

**What it costs to run.** Network fees, paid in DUST, for each action that writes to the
chain. Checking what others show you costs nothing and needs no wallet.

**No developers?** VeilCore can run all of this for you (VeilCore-run): day to day you need none
of the three things above, only a safe place for one sheet of paper. Leaving needs one recovery
run, with a DUST wallet, by you or someone you choose. See _Three ways to use VeilCore_
below, and [MANAGED.md](MANAGED.md), written for a lab owner.

**If VeilCore disappears.** Your records still verify. Proof codes are plain SHA-256, the
contracts live on Midnight, and this package and the SDK (both Apache-2.0) work without any
VeilCore server.

**Running the whole website yourself?** The registry, the fee sponsor and the site can all be
run by you, with your own address on every check link and QR code:
[SELF-HOSTING.md](SELF-HOSTING.md). Nobody
outside VeilCore has done it yet.

---

## Part 2, for the developer

Here a record's proof code goes by its technical name, its **fingerprint** (a commitment,
`recordFingerprint`); VeilCore's site and check pages call it the proof code.

### Install

```sh
npm install --save-exact @veilcore/contracts@0.5.0 veilcore-records
npx --no-install veilcore-keys fetch --to ./veilcore-keys   # proving keys, checked (below)
# mainnet (Midnight Ledger 9 since 6 November 2026):
docker run -d -p 127.0.0.1:6300:6300 midnightntwrk/proof-server:9.0.2@sha256:787ef99db4b4706eb14d94ad389ca45f1c09bcdf740afecb01899bfbda63dc64 midnight-proof-server -v
# preprod (Ledger 9 since 9 November 2026) and preview (relaunched on Ledger 9, 7 November): the same image.
# only the local Ledger 8 chain (partner-kit/local) takes 8.1.3:
docker run -d -p 127.0.0.1:6300:6300 midnightntwrk/proof-server:8.1.3@sha256:0f4ab0716985eaebbe55a970348f52ff05ffd8a96631ed7232bd0c4ba02c115c midnight-proof-server -v
```

A proof server serves one Midnight ledger, so run the one for your network
(`proofServerImageFor(network)` names it). Both are pinned by digest: 9.0.2's is in
Midnight's GitHub release (midnight-ledger, tag `proof-server-9.0.2`). 9.0.0 and 9.0.1 can
crash on some Jubjub circuits; there is no 9.0.0 image.

Node 24, ES modules. On npm as `@veilcore/contracts`. **Pin an exact version** (`0.2.0`, not
`^0.2.0`): the package carries the mainnet contract addresses and the key fingerprints it
checks against, so an upgrade should be a choice you make and review, not something a
reinstall does for you.

**Do not run a bare `npx veilcore-keys`.** VeilCore does not own the npm name
`veilcore-keys`. From a folder where the package is not installed, `npx` would download
whatever package has that name, from anyone. Run it after the install above, from the same
folder, as `npx --no-install veilcore-keys …` (`--no-install` makes it stop instead of
downloading anything), or run the installed file directly:
`node node_modules/@veilcore/contracts/dist/veilcore-keys.js …`. Do not use
`npm exec --package=@veilcore/contracts@… -- veilcore-keys …`: it says `command not found`.

The proof server line binds port 6300 to `127.0.0.1` only, so nothing else on your network
can reach it (see *Keys and the proof server*).

**Or build it from this repository.** The build needs the compiled contracts, which are not
in git:

1. Install the Compact compiler **0.31.1** exactly (`compact compile --version` prints
   `0.31.1`; another version gives other contract code, and the build refuses it).
2. `npm ci`
3. `cd contract && npm run compact` (the full build, not `--skip-zk`: it also makes the
   proving keys, so you can use `keys: { dir: '<repo>/contract/src/managed' }`. It needs to
   download Midnight's proving parameters and takes a while.)
4. `cd .. && npm run build -w @veilcore/contracts`, then depend on the folder `partner-kit/`.
5. From `partner-kit/`: `node dist/veilcore-keys.js check --dir ../contract/src/managed`
   confirms every key matches the deployment record.

### Quick start

```js
import {
  connect,
  seedWallet,
  encryptedPrivateState,
  endpointsFor,
  VeilCore,
  VeilCoreClaims,
  commit,
  newSecret,
  newChallenge,
  checkOwnership,
} from '@veilcore/contracts';

const network = 'preprod'; // or 'mainnet': 0.2.0 has VeilCore's mainnet addresses pinned
const endpoints = endpointsFor(network); // mainnet: endpointsFor('mainnet', {}, { blockfrostProjectId })

// The wallet that pays fees. YOUR secret manager supplies the seed.
const wallet = await seedWallet({
  network,
  endpoints,
  seed: walletSeedHex,
  saveProgress: { password },
});
await wallet.start();
await wallet.synced(); // the first sync on preprod takes a while; later starts resume

const conn = connect({
  network,
  wallet,
  privateState: await encryptedPrivateState({
    network,
    password,
    accountId: 'my-lab',
  }),
  keys: { dir: './veilcore-keys' },
});
const vc = await VeilCore.join(conn); // preprod and mainnet: VeilCore's address by default
const claims = await VeilCoreClaims.join(conn);

// Act as a record: store the secret FIRST, then use it.
const recordSecret = newSecret();
await vc.useRecordSecret(recordSecret);
await vc.anchor(recoveryCommitment); // commit.recovery(recoverySecret), computed offline
```

Three complete, runnable examples are in [`partner-kit/examples/`](../partner-kit/examples/):

| Example               | What it does                                                                                                                                                                                                                                                     |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `lab.mjs`             | A lab receives material: seals the intake record (SDK), anchors it, puts the day's records on chain as one batch root, signs its report (SDK), pairs it with the record (bound, so it cannot be copied) and has a verifier check that from the evidence file, and proves control of the record to a verifier who checks it with no wallet. |
| `breeder-licence.mjs` | A breeder issues a licence, the grower countersigns, proves it to a buyer's one-time challenge, the buyer checks it with no wallet, the breeder revokes it.                                                                                                      |
| `claims.mjs`          | A lab seals a record's fields (the SDK computes the same commitment), signs it; the holder proves "germination at least 95.00%" and the lab's signature; a verifier reads both by transaction id and judges them.                                                |

Run one with `node examples/lab.mjs` from `partner-kit/` (settings at the top of
`examples/setup.mjs`: `VEILCORE_NETWORK`, keys, proof server; the wallet seed and the
private-state password are asked for, hidden, unless your secret manager sets them in the
environment). **On preprod you also need a Blockfrost "Midnight Preprod" project id:**
Midnight shut its own preprod indexer and RPC on 9 October 2026. Blockfrost has taken no new
accounts since 1 December 2026, and is closing, so this needs an id you already hold
([ops/own-midnight-endpoints.md](ops/own-midnight-endpoints.md); "Without Blockfrost" below).
Set it without it showing:
`read -s VEILCORE_BLOCKFROST_PREPROD_PROJECT_ID`, paste, Enter, then
`export VEILCORE_BLOCKFROST_PREPROD_PROJECT_ID`. `node examples/check.mjs` runs all three and prints a PASS line per check;
from the repository root that is `npm run partner-check`.

**On a local chain.** `partner-kit/local/compose.yml` runs a node, an indexer and a proof
server on this machine. From `partner-kit/`: `npm run local:up`, then `npm run local:deploy`
(deploys test copies of both contracts and writes `local/addresses.json`), then
`VEILCORE_NETWORK=undeployed node examples/check.mjs`. The chain's built-in funded wallet
pays. `npm run local:down` throws it away.

### What the package offers

Items marked _(0.3.0)_ or later below need that version of the package or newer. The current
one on npm is 0.5.0.

**Connecting** (`connect`, `seedWallet`, `encryptedPrivateState`, `endpointsFor`). Bring your
own `WalletProvider` + `MidnightProvider` and private-state providers instead if you have
them; `connect` takes any.

**The main contract** (`VeilCore`):

| You are                   | Operations                                                                                                          |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| a record holder           | `useRecordSecret`, `whoAmI`, `anchor`, `pairReport` _(0.3.0)_, `pairings` _(0.3.0)_, `pairDna`, `proveOwnership`, `anchorBatch` |
| keeping your own identity | `rotateRecordSecret`, `recoverRecordSecret`, `replaceRecoveryCommitment`, `recoverySecretIsCurrent`                 |
| a licence issuer          | `issueLicense`, `approveTransfer`, `revokeLicense`, `sealRevocations`                                               |
| a licensee                | `licenseRequest` _(0.3.0)_, `countersignLicense`, `proveLicense`, `proposeTransfer`, `withdrawTransfer`             |
| in a pedigree             | `proposeParent`, `confirmParent`, `withdrawParent`, `checkLineage`                                                  |
| party to an obligation    | `proposeObligation`, `encumberOwnRecord`, `acceptObligation`, `rejectObligation`, `withdrawObligation`, `discharge` |
| a verifier                | `checkOwnership`, `checkPresentation`, `checkPairing` _(0.3.0)_, `ledger`                                           |

`proveOwnership` and `checkOwnership` keep the contract's names, but they prove control of
the record now (prior possession of the record), not ownership. The identity's anchor date
says nothing about who holds it today: a sale looks like a key rotation on chain.

**Pairing a report.** Use `pairReport(reportHashOf(reportFile))` _(0.3.0)_. `pairDna` puts
the 32 bytes you give it on chain as they are: anyone who sees a raw report hash there, even
in a transaction still waiting to land, can pair it to their own record first, so which raw
pairing came first does not show who had the report first. `pairReport` pairs
`commit.reportPairing(reportHash, identity, salt)` instead: a hash of the report's SHA-256,
your record's identity and 32 random bytes (the salt). It reveals nothing about the report,
it verifies for no other record, and nobody can make one for their own record without the
report's hash. That hash must never have been on chain raw: once it is (a `pairDna` of the
hash itself, as the 0.2.0 lab example did), anyone can make a bound pairing of it, and a
verifier is told so. To show it, give the verifier the report file and the evidence:
`pairingEvidence({ network, contractAddress, txId, identity, reportHash, salt })` (the
record, the report's SHA-256, the salt, the transaction). They hash the report themselves
and run `checkPairing` (design.md, rule 9); without the report file there is nothing to
accept. An acceptance says: whoever controlled this record's identity at that date had this
report, or its SHA-256, by then. The verdict also says when the report's hash was paired
raw earlier (`publishedRawEarlier`; the contract's history is read over the indexer's
subscription, `indexerWS`) and when the identity changed keys since (`identityMoved`: a
sale, a new key and a recovery from a thief look the same). It is not who controls the
record now (a control proof answers that), and the lab that wrote the report had it too.
Keep the salt with the report: without it the pairing can never be shown, and it is not
derived from your record secret, so a paper copy of that does not bring it back.
`pairReport` saves it in your private state before sending (`pairings()`); if a pairing's
confirmation fails, `findPairingTransactions()` finds its transaction from the binding.

Every method that sends a transaction returns its `txId` (give it to whoever checks),
`txHash` and `blockHeight`. `revokeLicense` and `approveTransfer` also say whether they
sealed; `sealRevocations` returns only that (`sealed`, `waiting`, `sealableAt`), and the
readers (`whoAmI`, `ledger`, `checkLineage`, the checks) send nothing. A call the contract
refuses is refused before anything is proved or sent; tell it from other failures with
`isContractRefusal(e)` (midnight-js wraps the refusal a few causes deep; `errorChain(e)`
lists them all). Commitments are computed offline with `commit.record`, `commit.recovery`,
`commit.license`, `commit.presentationTag`, `commit.reportPairing` _(0.3.0)_ and
`commit.obligation`.

**Asking for a licence.** Build the licence commitment with
`vc.licenseRequest(licenseSecret, issuerRecord)` _(0.3.0)_, not with `commit.license` and
the issuer's origin (what a record's `ledgerIdentity` names). An issuer's licence is keyed
on its current head, so a commitment built against an older commitment of the issuer can
never be countersigned once the issuer has rotated. `licenseRequest` reads the current
head from the chain (any commitment of the issuer's identity may be given) and returns it
as `issuerRecord`: use that one for `countersignLicense`, `proveLicense` and
`proposeTransfer`. `currentHead(ledger, record)` does the same lookup on a ledger you
already read. Nothing is sent.

**The claims contract** (`VeilCoreClaims`): `proveValue`, `proveRange`, `proveDistinct`,
`proveUnchanged`, `proveAttested`, `readClaim`, `authority`. Seal a record's fields with
`sealFields` (identical to the SDK's `sealFieldSet`, checked on the same 100 vectors); a
laboratory signs with `newLabKey` / `signRecord`.

**Checking, with no wallet** (`checkPresentation`, `checkOwnership` (control of the record
now, not ownership), `checkPairing` _(0.3.0)_, `checkBatchAnchor`,
`readClaim`, `readClaimsAuthority`, `readAuthority` _(0.3.0)_, `readLedger`, `verifyClaim`,
`ChallengeBook`): only the
network (and an indexer URL on mainnet). Each looks up the transaction the other party
names, requires it to have succeeded with exactly one call of the expected kind on
VeilCore's contract, and judges the state recorded for that call (design.md, verifier rules
5, 7, 8, 9). Keep a `ChallengeBook` (save its `entries()` between runs) so each challenge is
used once.

**Evidence bundles already given out** name `@veilcore/contracts@0.2.0` in
`proof/check-on-midnight.mjs`, and answer "No such transaction." for every batch. Holders run the
check again with 0.4.0 or later: `npm install --save-exact @veilcore/contracts@0.5.0`, then
run the script unchanged otherwise. Those older scripts take the project id after the
command; so that it stays out of your shell history, give it from a hidden variable:
`read -s BLOCKFROST_PROJECT_ID` (paste, Enter), `node check-on-midnight.mjs "$BLOCKFROST_PROJECT_ID"`,
then `unset BLOCKFROST_PROJECT_ID`. Bundles made since the 5 December 2026 release (`72778f2`) ask
for the id with a hidden question, or read `BLOCKFROST_PROJECT_ID`, and refuse it after the command.

**Without Blockfrost.** Blockfrost takes no new accounts since 1 December 2026 and is closing
(no date is published for its Midnight endpoints). A bundle made by a build of the site that
carries this change has a script that asks any Midnight indexer you choose: it asks for the
indexer's address with a hidden question, or reads `MIDNIGHT_INDEXER_URL`
(`read -s MIDNIGHT_INDEXER_URL`, paste, Enter, `export MIDNIGHT_INDEXER_URL`), and still takes
a Blockfrost project id while Blockfrost serves the network. It installs the same
`@veilcore/contracts@0.5.0`. **Not yet on veilcore.org:** until this change has a release
section in `CHANGELOG.md`, bundles from veilcore.org still carry the script that knows only
Blockfrost.

That script never prints the address you give it or any part of it that can be a key: the host
name (and port), anything before an "@", every query value and every value after a "#", and
every part of the path except `api`, `graphql`, `ws` and a version; nor a Blockfrost project
id. A part of 8 or more characters is hidden wherever it appears, a shorter one where it stands
by itself. When nothing could be checked it prints a sentence of its own, never the indexer's
words. It ends with exit 0 when the transaction wrote the root; 1 when the indexer was asked
and the answer is no (a different root, no such transaction, a transaction that failed, or one
that is not a single `anchorBatch` call on a VeilCore contract); and 2 when nothing could be
checked. So "the transaction is not there" is never confused with "the indexer could not be
reached".

A script from an earlier bundle knows only Blockfrost, and the bundle cannot be changed after
it is downloaded. Once Blockfrost stops serving Midnight that one script cannot ask anything.
Everything else in the bundle is unaffected: `verify.html`, the proof, the Bitcoin stamp and
the timestamp tokens are checked offline. To read the batch root from Midnight with such a
bundle, either:

- ask the holder to download the bundle again from a build that carries the new script; or
- ask an indexer yourself, with the question in the bundle's `README.txt` ("Reading the batch
  root from Midnight yourself"), which works against any Midnight indexer; or
- in a **copy** of the script, change the one line `  blockfrostProjectId,` inside
  `checkBatchAnchor({ … })` to `  indexer: process.env.MIDNIGHT_INDEXER_URL,`, set
  `MIDNIGHT_INDEXER_URL` hidden as above, and run it with any stand-in id (it is no longer
  used): `BLOCKFROST_PROJECT_ID=unused node check-on-midnight.mjs` for a script that asks for
  the id, `node check-on-midnight.mjs unused` for an older one that takes it after the command.
  **An edited old script hides nothing:** it prints errors in full, and an error can repeat the
  whole address. Use it only with an address that carries no key (your own indexer on your own
  computer, for example), and never paste its output anywhere if the address was private.

Options the checks take _(0.3.0)_:

| Option | What it does |
| --- | --- |
| `secondIndexer` | Another indexer's URL (your own, or another provider's). Every check asks both and refuses unless they report the same call, in the same block, with the same contract state. `checkOwnership` and `checkPairing` also read the current state from both. |
| `verifierKeys` | `'pinned'`: refuse a state whose circuits' verifier keys are not the deployment record's build (the verdict says which circuits differ). `'report'`: only report. Default `'pinned'` on mainnet, where it cannot be turned off, and on preprod; `'report'` elsewhere (a local chain, preview), where the contract is usually your own build. |
| `contractVersion` | `'v1'` or `'v2'` _(0.5.0)_: which VeilCore contract version the address is. On mainnet the pinned list says, and a different value is refused. **Off mainnet a check must give it**, unless the address is one of VeilCore's preprod contracts (`deployments/preprod.json`): a defaulted version is refused, so a version 2 rehearsal is never read with version 1's layout. |
| `authorityCounter` | Refuse unless the maintenance authority's counter is exactly this. Every maintenance update raises it, so pinning the value you last saw turns any change since into a refusal. |
| `history`, `rule` | `checkPresentation` only. `history` is the contract's state after every call, from the last seal before the presentation up to and including it, from your indexer; with it the issuer-scoped rule 5 decides, so another party's revocations cannot make an honest presentation fail. The package does not fetch it for you. `rule: 'strict'` keeps the original rule even with a history; without one, the original rule applies. |

Every verdict also carries `authority`: the maintenance authority in the state it rests on
(committee size, threshold, counter, and whether it is retired). A state that is not the
pinned build comes back as a refusal; `readClaim` throws `ContractStateMismatchError`
instead. `readAuthority` returns the main contract's authority now; compare its counter
with the one in the latest deployment record revision. The checks also refuse a network
name that does not match: a mainnet indexer or VeilCore's mainnet address under any other
network, or a preprod or preview indexer under `mainnet`. `readLedger` and
`readClaimsAuthority` read the current state as it is; they compare no keys.

**Not exposed, on purpose:** deploying VeilCore's contracts, adding circuit keys and the
maintenance authority. That code is bundled inside `dist/index.js` (the clients are built on
it), but none of it is reachable from the package's exports: the clients hold the operator
API in private fields (`partner-kit/test/surface.test.ts` checks the sources and the built
bundle). Without VeilCore's maintenance key it could do nothing privileged anyway.

### Which contract

**Several contracts (0.5.0; 0.4.0 checks version 1 only).** The package holds a pinned list of VeilCore's contracts per
network, read from `deployments/mainnet.json`, each with its version. Today that is version 1
only. Version 2 goes on the list by its address, never by anything in its state. A batch check
given no address tries every pinned contract; a transaction must make exactly one call across
all of them, and its state is read by that contract's own decoder, with its own verifier keys
and its published authority states. The verdict names the contract (`contract`, and
`keyState`). The same record on two contracts is two records with two dates: nothing is joined
across versions. In 0.5.0 only `checkBatchAnchor` and the authority readers read version 2; the
other checks refuse it, and transactions are sent to version 1 only.

On **mainnet** the package accepts only the addresses in VeilCore's filed deployment record
(`MAINNET_ADDRESSES`); any other address is refused before anything is read or sent. Anyone
can deploy a contract with identical circuits and different starting state, so the address
is what says which one is VeilCore's. They were pinned on 8 October 2026, and 0.2.0 joins
them by default (an earlier version, with empty pins, refuses every mainnet join).

The accepted addresses are a pinned list per contract (`MAINNET_CONTRACTS`), each entry with
the contract version that says how its state is read. Today it holds version 1 only, so the
list and `MAINNET_ADDRESSES` name the same two contracts. If a later contract takes over, it
is added as a new entry and the old one stays (veilcore-sdk `SPEC.md` 9.2.1). Until a
release teaches the default to try every entry, a check made without an address uses the
newest one, so pass the v1 address explicitly to check a batch dated on version 1 once a
successor exists. No successor exists today.

On **preprod** the default is the pair from the 5 October 2026 test run
(`PREPROD_ADDRESSES`). Test network: nothing there is real.

Joining also checks that every circuit key on chain is the published one, that there is no
unknown circuit, and (main contract) that the contract started from VeilCore's constructor.

### Keys and the proof server

A proof is made by a proof server, but the proof server holds no contract's keys: for every
proof, the client sends it the circuit and its proving key. So your client needs, for every
circuit it calls, the circuit and its two keys: 72 files for the main contract, 15 for the
claims contract. They are large, so they are not in
the npm package.

- `npx --no-install veilcore-keys fetch --to <dir>` (or
  `node node_modules/@veilcore/contracts/dist/veilcore-keys.js fetch --to <dir>`; never a bare
  `npx veilcore-keys`, see *Install*) downloads them from VeilCore's release
  (`DEFAULT_KEYS_URL`) and **checks every file's SHA-256 against the fingerprints in the
  deployment record**, built into the package. A file that differs is refused and never
  kept, so the download location does not have to be trusted. Then `keys: { dir }`.
- Or build them yourself from this repository at the recorded commit with compiler 0.31.1
  (`cd contract && npm run compact`) and point `keys.dir` at `contract/src/managed`; the same
  check applies.
- Or leave `keys` out: the package fetches and caches them under `~/.veilcore/zk/`.

**Run the proof server yourself, on the same machine.** Every proof sends it its private
inputs: record secrets, licence secrets, hidden field values. A proof server run by
someone else sees all of them. In 0.2.0, `connect` only warns when the proof server is not
local. From 0.3.0, `connect` and `seedWallet` refuse a proof server that is not on this
machine (`ProofServerRefusedError`, before anything is sent). To use one you run yourself
elsewhere, pass `allowRemoteProofServer: true`; it must then be an `https` URL.

### Fees

Every action that writes to the chain pays a fee in **DUST**. Checking costs nothing.

**Today (v1) there are two ways to pay:**

1. **Your own wallet holds DUST.** DUST is not bought or sent: a wallet generates it from the
   NIGHT it holds. On mainnet, NIGHT mostly lives on Cardano (as cNIGHT); you register it,
   once, for DUST generation, naming the Midnight wallet that receives the DUST. The
   registration is made on Cardano and can take many hours to reach Midnight (see
   [Midnight's token documentation](https://docs.midnight.network/tokens/overview)); after
   that DUST accrues over time, up to a cap set by how much NIGHT you hold. DUST cannot be transferred and pays only
   fees. Use your wallet app's registration (Midnight's docs describe it), and **register
   the same NIGHT only once**. Then use that wallet's seed or recovery phrase with
   `seedWallet` (or your own wallet provider): `wallet.dustAddress()` shows the DUST
   address, which must be the one you registered.
   On preprod: get test NIGHT from the faucet (`https://midnight-tmnight-preprod.nethermind.dev/`)
   for `await wallet.nightAddress()`, then `await wallet.registerNightForDust()` (test networks
   only; the package refuses it on mainnet).
2. **VeilCore runs it for you (VeilCore-run).** VeilCore's own wallet pays, and VeilCore sends
   the transactions on your behalf. See _Three ways to use VeilCore_ below and
   [MANAGED.md](MANAGED.md).

**Fee sponsorship, for the website only.** VeilCore's fee service pays the network fee for the
transactions a visitor's browser proves and sends on veilcore.org: in service on mainnet since
19 October 2026 (docs/mainnet-sponsor.md) for a record key's date stamp, proving a record by
link and dating a DNA pairing, licences and the other agreement calls, and claims on VeilCore's claims contract: exactly the
calls listed in `sponsor/src/policy.ts` (sponsor/README.md lists them). This package doesn't use it: what you send from the kit, you pay
for with your own DUST.

Proving the two heavy claims (`proveDistinct`, `proveUnchanged`) takes the most memory: on
VeilCore's own 16 GB laptop the proof server peaked at 3.7 GB proving every claim back to
back (docs/log/preprod-run-4oct.md). Everything else needs much less.

### Three ways to use VeilCore

| | **VeilCore-run** (custody, with an exit) | **Partner kit** (self-run) | **Website self-custody** |
| --- | --- | --- | --- |
| Who sends transactions | VeilCore, on your written instruction | you, with this package | you, in your browser |
| Who pays fees | VeilCore's wallet (fees per the agreement) | your wallet (DUST) | VeilCore's fee service, on veilcore.org (no wallet) |
| Record, licence and claim secrets | held by VeilCore, in an encrypted store that is yours alone | you | you |
| Recovery secrets | you, from one master sheet VeilCore never sees (recommended); or VeilCore | you | you |
| What you need | a safe for one sheet of paper (your master secret) | a developer, Node 24, Docker, a DUST wallet | a browser, nothing else |
| Leaving | any time, in two parts. VeilCore hands you a bundle only your master opens, and (assisted) moves every record off the secrets it stored, or (self) stops acting. Then **you** take each record back with your own recovery secret (`partner-recover`, which needs a DUST wallet): only after that does nothing VeilCore's software made or held control your records. Licences you hold stay usable with VeilCore's old copy until their issuer approves the move. VeilCore then deletes its copies, as far as deleting can (MANAGED.md) | nothing to leave | nothing to leave |
| Available | built ([MANAGED.md](MANAGED.md)) | now: `@veilcore/contracts` 0.3.0 on npm (this guide) | **on veilcore.org now** for records, date stamps, proofs by link, DNA pairings, licences and royalty reports, proving a fact, and handing a licence on (since 28 Nov 2026) |

VeilCore-run is built on this package's public surface only: VeilCore does for you exactly
what your own developer would do with it, nothing more. What it means that VeilCore holds
your secrets, what it can and cannot do with them, and what happens if VeilCore's computer is
broken into, are in MANAGED.md, plainly. Managed dating (VeilCore timestamps your records'
fingerprints or a batch root, `anchorBatch`, needing no secret of yours) is part of it.

A VeilCore-run partner who leaves receives every secret in a form this package takes
(`useRecordSecret`), so they can carry on self-run. (The other way, handing records you
already run to VeilCore-run, is not built yet.)

### Where your secrets live

The package never prints a secret and never writes one to a log. Where they are kept is
yours to decide; this is what each one is and what losing it means.

| Secret                                                           | What it controls                                         | Keep it                                                                                                                                                                                                    |
| ---------------------------------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wallet seed / recovery phrase                                    | the wallet that pays fees                                | your secret manager. Never in code, a committed file, or on a command line                                                                                                                                 |
| Private-state password                                           | decrypts the private-state store                         | your secret manager. It cannot be recovered                                                                                                                                                                |
| Record secret (`newSecret()`, then `useRecordSecret`)            | acting as the record: licences, lineage, pairing, proofs | stored for you in the encrypted private-state store (`~/.veilcore/<network>/partner-state`, private to your user), **and** in your secret manager before first use. Lost: recover with the recovery secret |
| Recovery secret                                                  | takes the identity back from anyone, at once             | **offline**: paper or an HSM, in two places, never on the machine that holds the record secret. Only `commit.recovery(...)` of it is needed online, at anchor. Used up by a recovery                       |
| Licence secret (licensee)                                        | the licence itself: whoever holds it can present it      | your secret manager. The issuer only ever sees the licence commitment (`licenseRequest`)                                                                                                                   |
| Field secret and the field-set file                              | the hidden values a claim keeps hidden                   | the holder's private storage. Never disclosed with the record                                                                                                                                              |
| Laboratory claims key (`newLabKey().secret`) and SDK signing key | your lab's signatures                                    | your HSM or secret store; publish only the public keys                                                                                                                                                     |
| Obligation terms and salt                                        | showing later what an obligation commitment means        | with your contract records                                                                                                                                                                                 |
| Pairing salt (`pairReport`)                                      | showing a bound pairing: without it, it can never be shown | with the report and its evidence file, backed up: it is not derived from the record secret. Also kept in the private-state store (`pairings()`). Shown to a verifier, it lets anyone holding the report recognise the pairing |
| Verifier challenges                                              | that each is answered once                               | a `ChallengeBook`; save `entries()`                                                                                                                                                                        |
| Blockfrost project id (mainnet)                                  | your indexer and node access                             | your secret manager; it travels in the endpoint URLs, so never log them. From 0.3.0, `connect` and `seedWallet` redact it from everything the process writes to the terminal, since the wallet SDK prints its node URL past any logger; `scrubTerminal: false` turns that off |

What the store holds, and what it does not: the record secret you act as is stored,
encrypted. Secrets needed for one call (a recovery secret, the secret a rotation moves to,
a licence secret, a challenge) are held in memory for that call and written to disk only as
zeros. Signing keys are never written. The claims contract's inputs (field sets, values,
signatures) are kept in memory only, never on disk. If you supply your own private-state
provider, those guarantees are yours to keep.

### Things that will surprise you

- **One network per process.** midnight-js keeps the network process-wide; `connect` sets it.
- **One record at a time per client.** `useRecordSecret` switches which record the client
  acts as. A licensee needs no record: the licence secret is enough.
- **Revocation takes effect in two steps.** The licence is gone at once; presentations
  proved earlier stop verifying at the next seal, at most once per 600 seconds.
  `revokeLicense` seals when it can and otherwise says when it can (`sealableAt`).
- **A presentation shows the licence was live when presented**, and verifiers refuse one
  older than an hour. Ask for a fresh one.
- **If a rotation or recovery reports an error**, it may have landed: the package checks the
  chain twice and throws `LandedButUnconfirmedError` if it did. Keep both secrets until
  `whoAmI()` shows the new one live.
- **The indexer is trusted for what it reports.** For a decision that matters, pass
  `secondIndexer` to the checking functions _(0.3.0)_: both indexers must agree, or the
  check is refused. In 0.2.0, run the check again with the other indexer as `indexer` and
  compare.
- **Test networks reset and lag.** On preprod, `custom error 171` means its indexer was
  behind; nothing was spent; try again later.

### What it does not do yet

- Fee sponsorship for what you send from this package (the fee service pays only for what
  veilcore.org's own pages send). Browsers (this package is for Node; for self-custody in a
  browser, people use veilcore.org itself, which is not an integration point). Signing keys held in an HSM: secrets are
  passed to the package as bytes.

Questions and corrections: hunter@veilcore.org.
