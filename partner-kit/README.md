# @veilcore/contracts

Integrate VeilCore's Midnight contracts into your own systems: anchor records and batch
roots, prove control of a record (prior possession, not ownership), pair DNA reports, issue and prove licences, record lineage and
obligations, prove facts about sealed records (claims), and check what other parties show
you.

VeilCore is infrastructure. Your system stays your system: your database, your
identifiers, your workflow. What leaves your machine is 32-byte commitments, plus whatever
you choose to prove in a claim (a proved value is published; a proved bound publishes the
bound, not the number).

**Status:** VeilCore's contracts are live on Midnight's main network (deployed 8 October
2026), and this release joins them there by default:

- VeilCore contract: `a04de0a2684f3713276325649540c7278ffd07cba8b014e7489844f319a02347`
- Claims contract: `ef763eb4ad1846b716dbfa90c00560a9a943ffb4d1fc638b0707df5adefd070d`
  (no maintenance authority: nobody can change it)

On mainnet, any other address is refused. The preprod test contracts remain available for
testing.

Install an exact version, not a range: the package carries the mainnet addresses and the
key fingerprints it checks against.

```sh
npm install --save-exact @veilcore/contracts@0.5.0
```

**Read [docs/PARTNERS.md](https://github.com/hunterincoming/veilcore/blob/main/docs/PARTNERS.md)
first.** It says what this does and does not prove, how fees work, and where your secrets
must be kept.

```js
import {
  connect,
  seedWallet,
  encryptedPrivateState,
  endpointsFor,
  VeilCore,
  commit,
  newSecret,
} from '@veilcore/contracts';

const network = 'preprod';
const endpoints = endpointsFor(network);
const wallet = await seedWallet({ network, endpoints, seed: process.env.WALLET_SEED });
await wallet.start();
await wallet.synced();

const conn = connect({
  network,
  wallet,
  privateState: await encryptedPrivateState({ network, password: process.env.STATE_PASSWORD, accountId: 'my-lab' }),
  keys: { dir: '/path/to/veilcore-keys' }, // a build's contract/src/managed, or a folder from `veilcore-keys fetch` (below)
});
const vc = await VeilCore.join(conn); // preprod and mainnet each have a default address

const recordSecret = newSecret(); // store it in your secret manager FIRST
await vc.useRecordSecret(recordSecret);
await vc.anchor(commit.recovery(recoverySecretKeptOffline));
```

Requiring applicants to bring a VeilCore record (a membership, a library, a registry, a lab's
intake)? The lighter `record-check/` package checks a record from its check link in one call,
with a copy-paste form field: see [docs/partners/require-a-record.md](https://github.com/hunterincoming/veilcore/blob/main/docs/partners/require-a-record.md).

Verifying needs no wallet:

```js
import { checkPresentation } from '@veilcore/contracts';
// Mainnet and preprod are reached through Blockfrost: pass that network's project id.
const verdict = await checkPresentation({ network: 'preprod', blockfrostProjectId, txId, issuer, challenge, issuedAt });
```

Blockfrost has taken no new accounts since 1 December 2026, and is closing, so a project id
works only if you already hold one: see
[own-midnight-endpoints.md](https://github.com/hunterincoming/veilcore/blob/main/docs/ops/own-midnight-endpoints.md) and "Without Blockfrost" in
[PARTNERS.md](https://github.com/hunterincoming/veilcore/blob/main/docs/PARTNERS.md).

- Node 24, ES modules. A proof server on your own machine, the one for your network (mainnet, preprod and preview, all on Midnight Ledger 9: `docker run -d -p 127.0.0.1:6300:6300 midnightntwrk/proof-server:9.0.2@sha256:787ef99db4b4706eb14d94ad389ca45f1c09bcdf740afecb01899bfbda63dc64 midnight-proof-server -v`; the local chain in `partner-kit/local`, still Ledger 8: `docker run -d -p 127.0.0.1:6300:6300 midnightntwrk/proof-server:8.1.3@sha256:0f4ab0716985eaebbe55a970348f52ff05ffd8a96631ed7232bd0c4ba02c115c midnight-proof-server -v`; `proofServerImageFor(network)` names it; bound to
  127.0.0.1 so nothing else on your network can reach it). Every proof sends it record and
  licence secrets. `connect` and `seedWallet` refuse a proof server that is not on this
  machine unless you pass `allowRemoteProofServer: true`, and then only over https.
- Proving keys and circuits are not in this package. `veilcore-keys fetch --to <dir>` downloads
  them from VeilCore's `zk-r4` release and checks every file against the fingerprints in
  VeilCore's deployment record; any file that differs is refused. `veilcore-keys check --dir
  <dir>` checks a folder you already have. Run it from the folder
  where you installed this package, as `npx --no-install veilcore-keys …` or `node
  node_modules/@veilcore/contracts/dist/veilcore-keys.js …`. Never a bare `npx veilcore-keys`:
  VeilCore does not own that npm name, so from a folder without this package installed npx
  would download someone else's.
- `proveOwnership` and `checkOwnership` keep the contract's names, but they prove control of
  the record now (prior possession of the record), not ownership.
- Pair a report with `pairReport(reportHashOf(reportFile))`, not `pairDna`. `pairDna` puts the
  32 bytes you give it on chain as they are, so a raw report hash can be copied, even from a
  transaction still waiting to land, and paired to someone else's record first.
  `pairReport` puts a salted binding of the report to your record's identity there instead:
  it reveals nothing about the report, and it verifies for no other record. Give a verifier
  the report file and `pairingEvidence(...)` (record, report hash, salt, transaction id); they
  check it with `checkPairing`, no wallet needed, hashing the report file themselves. An
  acceptance says: whoever controlled this record's identity at that date had this report,
  or its SHA-256, by then; not who controls the record now. It also says when the report's
  hash was paired raw earlier (then anyone could have made the pairing; 0.2.0's lab example
  paired raw) and when the identity changed keys since. Keep the salt with the report and
  back it up: it is also in your private state (`pairings()`), but not derived from the
  record secret.
- Not exposed, on purpose: deploying VeilCore's contracts, adding circuit keys, the
  maintenance authority. That code is bundled (the clients are built on it) but nothing
  reaches it from the package's exports. It is VeilCore's operator work.

## Changes

**0.5.0** (24 Nov 2026)
- Breaking: off mainnet, every check (`checkBatchAnchor`, `checkPresentation`,
  `checkOwnership`, `checkPairing`, `readClaim`) needs `contractVersion: 'v1'` or `'v2'` unless
  the address is in `deployments/preprod.json`. A local chain, preview or an unlisted preprod
  address without it is refused, so scripts that worked with 0.4.0 there must add it.
- Checks a batch date on every contract VeilCore pins, not only version 1: the pinned list now
  comes from `deployments/mainnet.json`, each contract with its version, found only by its
  address. Pinning contract version 2 there is the only change needed; until then the list is
  version 1 alone and a check reads as it did.
- `checkBatchAnchor` with no address tries every pinned contract. A transaction must make
  exactly one call across all of them (a call on the claims contract counts too), and its state
  is read by the decoder of the contract it called, with that contract's own verifier keys and
  its published authority states. A state whose authority is in none of them is refused. The
  same record on two contracts is two records with two dates; nothing is joined.
- Verdicts name the contract that gave the date: `contract` (`version`, `address`, `name`) and
  `keyState` (for example "one key, not yet handed to the committee"). Once more than one
  contract is pinned, the reason says which too; with version 1 alone it reads as before.
- Defaults never move to the newest contract: with no address the package writes to version 1,
  and refuses to send transactions to version 2 on mainnet. Version 2 is read for batch dates
  and the maintenance authority only; the other checks refuse it rather than read it with
  version 1's layout.

**0.4.0**
- Reads VeilCore's records on both sides of Midnight's Ledger 9 fork (mainnet forked on
  6 November 2026): 0.2.0 and 0.3.0 read only states in Ledger 8's format, so they cannot check
  anything dated since. VeilCore's contracts stay Ledger 8 contracts.
- A transaction can be named by its hash, as the registry and evidence bundles record it, as
  well as by one of its identifiers. Earlier versions looked up identifiers only, so an evidence
  bundle's `check-on-midnight.mjs` answered "No such transaction." for every batch.
- midnight-js 5.0.1, Compact JS 3.0.2, wallet SDK 2.0.1, ledger-v9 1.0.2 (Midnight's 17 November
  patch set). The same calls work on a network before and after the fork.
- Proof server: the Ledger 9 image (9.0.2, pinned by digest) on mainnet, preprod and preview; 8.1.3
  only for the local chain in `partner-kit/local`, which still runs Ledger 8. Midnight's support
  matrix lists 9.0.2 and says 9.0.0 and 9.0.1 "can crash during key generation or proving for
  some circuits that use Jubjub types"; the claims contract's `proveAttested` uses them. 0.3.0 gave preprod
  and preview the Ledger 8 image, which cannot prove for them since they moved to Ledger 9.

**0.3.0**
- Preprod is reached through Blockfrost (pass `blockfrostProjectId`): Midnight's own preprod
  endpoints closed on 9 October 2026, so 0.2.0 can no longer reach preprod. (Later note:
  Blockfrost has taken no new accounts since 1 December 2026, and is closing;
  [own-midnight-endpoints.md](https://github.com/hunterincoming/veilcore/blob/main/docs/ops/own-midnight-endpoints.md).)
- `pairReport`, `pairingEvidence`, `checkPairing` and `findPairingTransactions`: a report paired
  as a salted binding to the record, checked with the pairing's history; weak salts refused.
- `claimLink`: the link a lender sends a holder to record a claim on a record
  ([docs/partners/lenders.md](https://github.com/hunterincoming/veilcore/blob/main/docs/partners/lenders.md)).
- A remote proof server is refused unless asked for, and then only over https. Secrets are
  kept off the terminal.
- Verifier checks: pinned verifier keys, a second indexer, network agreement, and an
  issuer-scoped acceptance for license presentations (rule 5).

Apache-2.0.
