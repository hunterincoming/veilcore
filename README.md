# VeilCore

[![CI](https://github.com/hunterincoming/veilcore/actions/workflows/ci.yaml/badge.svg?branch=main)](https://github.com/hunterincoming/veilcore/actions/workflows/ci.yaml)

Dated, private records for plant, animal and microbial genetics, on Midnight.

This project is built on the Midnight Network.

**For** breeders, growers, labs and nurseries who need to show they held a cultivar, an animal
line, a strain or a document by a date, and for the buyers, examiners, lenders and courts who
check it.

A breeder seals a record of a cultivar or an animal line in the browser. The details are
encrypted there, and DNA files are never uploaded. Only a 32-byte proof code is anchored on
Midnight, in a batch with others. Later a buyer, examiner or court can check what the record
said and when it existed: free, no account. The check page reads the date from Midnight itself
and says which facts only our server reports. Midnight's zero-knowledge proofs also let a holder
prove one fact from a record, such as a lab result, without showing the rest.
(What our server can still see: [the list](#what-leaves-your-browser).)

**Try it:** **[veilcore.org](https://veilcore.org)** runs on Midnight mainnet ·
[test.veilcore.org](https://test.veilcore.org) is for practice, no wallet or account ·
[a sample check page](https://veilcore.org/verify/example)

**Record format:** an open spec, [SPEC.md](https://github.com/hunterincoming/veilcore-sdk/blob/main/SPEC.md),
with the TypeScript library and a Python conformance implementation in [veilcore-sdk](https://github.com/hunterincoming/veilcore-sdk),
and a Rust implementation in [veilcore-rs](https://github.com/hunterincoming/veilcore-rs) (it computes animal and strain
records' fingerprints but does not check those two profiles' own rules)

| Status | |
|---|---|
| **Live on veilcore.org** | Sealing records, dated in batches on Midnight mainnet · check pages · proving a record by link · dating a DNA report pairing · lab codes and signed receipts · licenses and royalty reports · handing a license on to another grower, with the breeder's approval · proving you hold a live license from a record · proving that two of your records differ, without showing their numbers · documents kept on the device only · proving a fact from a sealed document · production chains of linked document records · numbers and results a lab signs, one at a time or as a spreadsheet · adding a lab's result file to another breeder's records · five of ICAR 2023's parentage checks proved from a lab's result · microbe and cell-line records. No wallet needed: VeilCore's fee service pays the network fee. Every record so far is our own test data, and the lab runs of 21 November 2026 used a DEMO lab key and invented data. Dates and transactions: [Where it stands](#where-it-stands) and [What leaves your browser](#what-leaves-your-browser). |
| **Built, not yet run on mainnet** | Proving that a correction changed only some values: switched on for veilcore.org, and on test.veilcore.org from its next deploy (`TWO_RECORD_CLAIMS_SPONSORED` in `bboard-ui/src/config/copy.ts`); not yet run on mainnet. |
| **Test network only** | A lab's viability result for a sample before or after a kill step. |
| **Built, switched off** | Paid plans for labs: built in the registry, switched off; not on veilcore.org (`veilcore-api` README, "Paid plans"). A plan that hides which records are a lab's is a design only ([docs/lab-plan.md](docs/lab-plan.md)). |

Details and dates: [Where it stands](#where-it-stands). No formal security audit yet: [the reviews so far](#current-status).

```mermaid
flowchart LR
  A["Breeder's browser<br/>seals the record"] -->|"details locked,<br/>key stays with the breeder"| R[("VeilCore registry<br/>stores the locked box")]
  A -->|"32-byte proof code"| B["Batch"]
  B -->|"anchored"| M["Midnight mainnet"]
  M -->|"date"| V["Check page / CLI"]
  A -. "breeder shares what they choose" .-> V
```

## Try it

1. **See a check page, nothing to install:** [veilcore.org/verify/example](https://veilcore.org/verify/example)
   walks through what a stranger sees when they check a record, line by line.
2. **Check a record yourself, offline:**

   ```bash
   curl -sO https://raw.githubusercontent.com/hunterincoming/veilcore-sdk/main/examples/record.json
   npx veilcore-records verify record.json
   ```

   It prints `commitment holds` and `Verified.` (exit 0). Edit the record's name in the file and it
   prints `DOES NOT HOLD` with both fingerprints (exit 1). Full output in the
   [veilcore-sdk README](https://github.com/hunterincoming/veilcore-sdk#try-it-in-30-seconds).
3. **Make a practice record:** [test.veilcore.org](https://test.veilcore.org): no wallet, no
   account, on a Midnight test network.

## On mainnet since 8 October 2026

| Contract | Address | Can it be changed? |
|---|---|---|
| `veilcore.compact`: records, licenses, lineage (24 circuits) | `a04de0a2684f3713276325649540c7278ffd07cba8b014e7489844f319a02347` | By a maintenance key ([policy](docs/maintenance-policy.md)) |
| `veilcore-claims.compact`: prove one fact about sealed values (5 circuits) | `ef763eb4ad1846b716dbfa90c00560a9a943ffb4d1fc638b0707df5adefd070d` | No. It has no maintenance key |

Deploy transactions and blocks: [the deployment record](docs/deployment-record-revision-4.md#mainnet-deployment).
Build fingerprints: [docs/fingerprints.md](docs/fingerprints.md).

**Contract version 2, since 25 November 2026: deployed on mainnet for testing by VeilCore; not
yet independently reviewed; not for your records.** The site and the SDK still use the contracts
above. Version 2 is pinned so that checkers recognise it, and is held by one temporary key until
its handover to a 2-of-3 committee ([design](docs/contract-v2.md)).

| Contract version 2 | Address | Can it be changed? |
|---|---|---|
| `contract-v2/src/veilcore.compact` (24 circuits) | `2f3392b65bec383d7b33e9883233e8f7e9c9fd696ba4e135e9cb86cf5abf7406` | By one temporary key, not yet handed to the committee |
| `contract-v2/src/veilcore-claims.compact` (5 circuits) | `f5bc670dcd8a759a4c0476bc1b7e4183a3f7e3727ee3af7fb54e955fa607f1dc` | By one temporary key, not yet handed to the committee |

Deploy transactions and blocks: [deployment record revision 5](docs/deployment-record-revision-5.md#mainnet-deployment).
Build fingerprints: [docs/fingerprints-v2.md](docs/fingerprints-v2.md).

### Verify the deployed contracts

Check that every contract on mainnet carries the circuits built from its source. No account,
wallet or compiler needed:

```bash
npm ci
npm run verify:deployment -- --network mainnet
```

It reads each contract's verifier keys from a Midnight indexer and prints PASS or FAIL per
circuit, against the hashes in [`deployments/mainnet.json`](deployments/mainnet.json). To
rebuild the contracts yourself with compiler 0.31.1 and compare every file, and to use an
indexer of your own choosing instead of ours, see [docs/reproduce-build.md](docs/reproduce-build.md).

## Where it stands

- **Works on veilcore.org:** sealing records; batches anchored on Midnight's main network automatically (the
  first batches were anchored by hand; the fee service's scheduled job was switched on for
  mainnet on 19 October 2026 ([sponsor/README.md](sponsor/README.md)), and
  the registry's public batch list shows the next mainnet batches on 20 October,
  each anchored within ten seconds of being sealed. The site said "automatically" from its release of
  18 October until 8 November 2026, when the wording was taken off because no unattended run had
  been recorded; it went back on with the release of 9 November 2026 (`291765e`), after the job
  dated batch `B-20261108-0AF6` at block 3370721 on its own schedule on 8 November, after
  Midnight's Ledger 9 fork: `SCHEDULED_ANCHORING_RUN_ON_MAINNET` in
  `bboard-ui/src/config/copy.ts`, [docs/mainnet-sponsor.md](docs/mainnet-sponsor.md), section 8); each
  batch also stamped on Bitcoin with OpenTimestamps (the first batch, `B-20261011-FE71`, in blocks
  971004 and 971005); each new record given its own RFC 3161 timestamp by DigiCert and FreeTSA
  within seconds of its proof code reaching the registry, since 21 November 2026
  ([docs/offline.md](docs/offline.md); batches are stamped too, and a record whose own timestamp
  is missing falls back to its batch's); dating a DNA report pairing from the browser; lab receipts
  and reports signed with the lab's own key; choosing what a record's check page shows; check
  pages that read the date from Midnight themselves, with a "What each fact rests on" box
  saying which facts the page checked and which only the registry reports; deleting a record,
  after which its old check link says its holder deleted it (both since 17 November 2026).
  No wallet needed: VeilCore's fee service
  pays the network fee for what the browser sends.
- **Proving a record by link: live on veilcore.org.** On 27 November 2026 a checker's link was
  answered from the holder's browser and checked on Midnight's main network, and the checker's
  page said "Confirmed" (transaction
  `531b3126668d736b7c5ac30ad04be7d26e5d29712c30f9cd32a675bbfe248d05`, block 3638190,
  `proveOwnership` on contract version 1; `PROVE_BY_LINK_RUN_ON_MAINNET` in
  `bboard-ui/src/config/copy.ts`). `proveOwnership` is the circuit's name in the deployed
  contract and can't be changed there: it proves control of the record now, not ownership.
- **Proving you hold a live license: live on veilcore.org.** On 28 November 2026 a lab's link,
  made on a record's check page, was answered from the licensee's browser and checked on
  Midnight's main network, and the lab's page said "Checked on Midnight: a live license from this
  record" (transaction `7f5ce785f2d61572799b232adb0c91b3b4cb72cd91d0ee4f0c5f474c39d9e2cf`, block
  3652875, `proveLicense` on contract version 1; `LICENSE_PROOF_RUN_ON_MAINNET` in
  `bboard-ui/src/config/copy.ts`).
- **Proving that two of your records differ: live on veilcore.org.** On 1 December 2026 two of
  our own test records were proved different there without showing their numbers, and the page
  said "Proved on Midnight" (transaction
  `575a2b4914cf1c37a722997ac793bcb3847481243f6a928c9144c2b160de917f`, block 3693294,
  `proveDistinct` on the claims contract, version 1; `TWO_RECORD_CLAIMS_RUN_ON_MAINNET` in
  `bboard-ui/src/config/copy.ts`). Proving that a correction changed only some values
  (`proveUnchanged`) is switched on there too but has not run on mainnet yet. Neither has run on
  test.veilcore.org: its current release is from before they were switched on.
- **Licenses and royalties: live on veilcore.org.** On 8 November 2026 a license was accepted
  and a royalty report sent, answered, marked paid and confirmed received, end to end on
  mainnet. On 28 November 2026 the rest of a license's life ran there too, with invented test
  records: activated (`countersignLicense`, block 3652823), an obligation proposed and accepted on
  the licensee's record (`proposeObligation` block 3652916, `acceptObligation` block 3652944), a
  royalty report settled, a lender pack made from the live license and checked with the free
  checker (veilcore-records 0.18.1: 7 of 7 signed), the license handed on to a new grower with the
  breeder's approval (`proposeTransfer`, transaction
  `7876d0ea27d807c2f3c08dfafa6a6dfd3cf79337482834dc2c7fe821e96288cb`, block 3653162;
  `approveTransfer`, transaction
  `048056f1a4cb2767ddaf51ca3748b0f00d9d48c986fb770507ef11fd9e5c4e98`, block 3653190;
  `HAND_ON_RUN_ON_MAINNET` in `bboard-ui/src/config/copy.ts`), and then revoked (`revokeLicense`,
  block 3653238), all on contract version 1. A breeder licenses a record to a grower
  with real transactions: two devices, a 6-digit code read
  aloud, a private signed channel per deal for terms and royalty statements, payment straight
  from payer to payee or through a payment partner (VeilCore never holds money; paying in NIGHT
  on Midnight itself is on the test network only), royalties on declared offspring, handing a
  license on with the breeder's approval, and a pack a lender can check with a free tool.
  Lab hand-overs and breeder shares are built the same way.
  [docs/agreements-live.md](docs/agreements-live.md)
- **Numbers and results a lab signs: live on veilcore.org.** On 18 November 2026 a lab key was
  made there, a result signed on a record, checked as a stranger, its signature kept hidden until
  the holder shared it, a number proved from it, and then withdrawn, end to end on mainnet
  ([docs/lab-mainnet-test.md](docs/lab-mainnet-test.md); `LAB_SIGNING_RUN_ON_MAINNET` in
  `bboard-ui/src/config/copy.ts`). On 21 November 2026, with a DEMO lab key and invented data:
  spreadsheet (CSV) signing; a second browser adding a lab's result file to its records, proving
  a number on it and reloading; and five of ICAR 2023's parentage checks proved from a lab's
  result ([docs/parentage.md](docs/parentage.md)). A
  viability result (a sample before or after a kill step) is on the test network only
  (`VIABILITY_RESULTS_ENABLED`).
  [docs/lab-signing.md](docs/lab-signing.md)
- **Microbe and cell-line records: live on veilcore.org.** A yeast strain record was sealed there
  on 26 November 2026 (its key stamp in block 3626914; [docs/strain-profile.md](docs/strain-profile.md)).
- **Five languages:** English, plus Spanish, Japanese, German and French. The four translations
  are machine-assisted and were reviewed against native official sources, not by a fluent
  speaker ([how](docs/translations/README.md)). A visitor's browser or phone language picks one;
  the picker is on every page. For users in Argentina, the Spanish version of the terms of use
  governs; for everyone else, the English version governs, and the other languages are
  translations.
- **No audit.** No security firm or other third party has audited VeilCore. Twelve rounds of
  our own adversarial review, eleven of them by AI reviewers we directed, are public, with the
  attacks kept as tests ([docs/security-pass-30sep.md](docs/security-pass-30sep.md)). They are
  not an audit. The folder `docs/audit/` is the pack we prepared for a future outside
  reviewer; it is not an audit report.
- **Open to first users** since 20 October 2026. Every record so far is our own test data.
- **No token.** VeilCore has never sold a token or coin, and has never held a presale. Anyone
  offering one in VeilCore's name is not us.

A record is evidence you held a description by a date. It isn't ownership, it doesn't test
DNA, and we don't vouch for any lab. [What VeilCore does not claim](#what-veilcore-does-not-claim).

## What it does

A breeder who holds genetic material may later need to establish three things: that they held it, from a date preceding someone else's acquisition of it, and that material in another party's possession descends from theirs. These are historical claims, ordinarily supported by the holder's own records, which are the weakest evidence available, because they are produced by the party relying on them and can be created after the fact.

Written agreements have a related problem. A contract binds the parties who signed it. It cannot bind a plant that did not exist when it was signed, which is why a cutting that becomes a mother that becomes ten thousand clones carries no obligation anyone can point at.

VeilCore records what was held and when, lets licenses be granted against a record, and lets an obligation recorded on a record be shown on every descendant both holders confirm. A holder who never accepted an obligation isn't bound by it; the record shows that it exists upstream.

- **Prove prior possession:** an anchored record is dated by the block its batch lands in.
- **Pair a DNA report:** record a DNA report against your record. The contract binds whatever 32-byte value the holder submits: it is the holder's own statement that this report belongs to this record, not a check of the genetics. The client submits a salted binding of the report's hash to the record's identity, not the raw hash, so the pairing cannot be copied to another record. It shows that whoever controlled the record's identity at that date had the report, or its SHA-256, by then (verifier rule 9 in [`docs/design.md`](docs/design.md), which also flags a report hash paired raw earlier and key changes since). The web app keeps the pairing in the registry, locked; the holder can also date the bound pairing on chain from the browser, which publishes only the binding, never the report's hash (`pairDna` has run on mainnet: [docs/contract-v2.md](docs/contract-v2.md), section 0.1).
- **License against the record:** on chain a license is only PENDING (issued) or ACTIVE (countersigned), and revoking removes it. The contract stores no terms and has no expiry. The terms, statements and payment records travel between the two sides over a private channel: each message is signed by its sender and locked so the registry, which relays it, can't read or change it. A presentation proves "a live license from this issuer", not which license or on what terms.
- **Prove a claim without showing the secret:** prove you hold a record, or a license, without revealing the secret behind it. A control proof publishes the record's commitment. A license presentation hides the license and the licensee, and the issuer only among issuers with live licenses; while only one issuer has live licenses, as at launch, it names that issuer.

Plant genetics is the first use, not the limit. The record format is domain-blind: the same envelope serves ornamental propagation, a livestock herd book, or a microbial culture collection.

## What leaves your browser

- **Sealed in the browser.** Everything a holder types into a record or license (name,
  breeder, species, dates, notes, reference numbers, parents, method, the record's own secret
  keys; a license's counterparty, terms, dates and royalty log) and a delivery's sample
  details are encrypted in the browser (AES-256-GCM) before they are sent.
- **Stored locked; we don't have the key.** The registry (a server we run) stores the locked
  box. The key stays in the holder's browser and backup file. A delivery's sample-details key
  also travels in the lab code, so the lab can open them.
- **DNA files and photos never leave the device.** They are hashed in the browser; the files never leave it. Their fingerprints and the report's file name go to the registry locked, unless the holder chooses to show the DNA pairing
  on a record's check page; then the registry gets only a salted code whose salt travels in the
  holder's check link.
- **Lab reports travel locked**, and are deleted from the registry after 180 days.
- **A document can be kept on the device only.** On "Seal a document" the holder can choose to
  keep the record on this device and in the backup file only. Then nothing typed is sent,
  locked or not: the registry gets the record's id, proof code and key binding, to date it, and
  never its locked box. The registry can't give such a record back; the only copies are in the
  browser and in a backup file saved after sealing (the app asks for one straight away, and
  says so until it is checked). Whatever the registry later answers for that record, the
  browser keeps its own copy and sends nothing more. Live on veilcore.org: first sealed, dated
  and checked there on 16 November 2026
  ([`docs/device-only-records.md`](docs/device-only-records.md)).
- **Proving a number from such a document is the holder's choice.** Off each time its page is
  opened; turned on, the page says exactly what would be published (the form, the field, the
  limit and the direction, or the number itself for "exactly") before anything is proved. The
  claim goes to Midnight through the fee service; the registry is sent nothing. Live on
  veilcore.org: first proved and checked there by 17 November 2026.
- **A production chain as linked records.** A source record, a grow batch, a harvest lot and a
  lab report, each a record with its own date, each naming the one before in its sealed "About".
  The links are the holder's statement, not checked by VeilCore or Midnight: a chain is only as
  strong as each record's own date and proof code. Live on veilcore.org: first run there on
  16 November 2026, a source record, a grow batch and a harvest lot followed from the lot's
  chain link ([`docs/document-chain.md`](docs/document-chain.md)).
- **What the registry can read:** each record's id, profile, proof code and key binding; a
  code made from its name (useless without the salt in the holder's check link); correction
  links; when it first saw the record; save counts and times; a size bucket; what the holder
  chooses to show on its check page; parent links; batch and date stamp; for a license with a
  royalty on offspring, which record carries it and since when (not its terms or parties); for
  a delivery, which record it came from, which holder account received it, and a tag in place
  of the recipient's name; a
  lab's public key and signatures; requests to prove a record's key, kept 7 days.
- **Check links** can carry a record's name and its salt after the `#`. A browser doesn't send
  that part, but the link itself goes whole to whoever receives it.
- **Older data:** text saved before sealing was removed from the registry on 18 October 2026,
  and the off-site backups made before then can no longer be opened: their key was destroyed
  the same day.
- **On chain:** only commitments, plus the public values listed under Known limits in
  [`docs/design.md`](docs/design.md).

VeilCore also serves the app's code, so this is "stored locked, and we don't have the key",
not a promise the code can't change. Every deploy writes a manifest of its files, headers and
build settings (`releases/<network>/<commit>.json`). Anyone can check a live site against it
(`npm run check:site -- <url>`, or `/check-this-site`) and rebuild the release from source to
compare (`npm run check:rebuild -- <manifest>`). That shows what was released; it can't prove
a host sent everyone the same files.

## What this repository is

This is the application: the contracts, the client API, the operator CLI, the web app, the fee
service and the partner kit.

The record format itself is a separate, open specification, **[veilcore-sdk](https://github.com/hunterincoming/veilcore-sdk)**, which holds the TypeScript library and a Python conformance implementation; a Rust implementation is in **[veilcore-rs](https://github.com/hunterincoming/veilcore-rs)** (all three written by the same team; an implementation by someone else is still to come). Checking a record's fingerprint needs SHA-256 and nothing from this repository or from us. Checking what the contract says (anchors, licenses, lineage) needs Midnight's tooling to read chain state; see Current status.

The registry (the server that stores locked records) is a separate repository too:
[veilcore-api](https://github.com/hunterincoming/veilcore-api).

```
contract/     # Contract version 1, on mainnet: veilcore.compact, veilcore-claims.compact, schnorr.compact; verifier rules (verify.ts), tests, hash vectors
contract-v2/  # Contract version 2, on mainnet for our own testing only (docs/contract-v2.md): the same three files, tests, build and fingerprint scripts
api/          # VeilcoreAPI: records, licenses and lineage from a client; the pinned contract list and state checks
bboard-cli/   # Operator CLI: wallet sync, deploy, maintenance, smoke test
sponsor/      # The fee service: pays the network fee for the site's calls and anchors batches on a schedule; also the indexer relay
partner-kit/  # @veilcore/contracts on npm: call and check the contracts from your own systems; record-check and an MCP server
veilcore-run/ # The operator's tool for running the on-chain side for a partner (docs/MANAGED.md)
scripts/      # Deploy, release-manifest and check scripts (check:site, check:rebuild, verify:deployment), the committee tool
deployments/  # The pinned contract addresses and verifier-key hashes per network (mainnet.json, preprod.json)
releases/     # One manifest per site deploy: files, headers and build settings (releases/<network>/<commit>.json)
docs/         # Design, deployment records, review rounds, runbooks (docs/README.md is the index)
bboard-ui/    # The web app (React + Vite)
```

> VeilCore started as a fork of Midnight's bulletin board example, [midnightntwrk/example-bboard](https://github.com/midnightntwrk/example-bboard) (Apache-2.0, Midnight Foundation). The `bboard-` directory names come from it; renaming them touches every relative import for no benefit. The example's bulletin board itself has been removed. A few build and test configuration files come from Midnight's counter example, [midnightntwrk/example-counter](https://github.com/midnightntwrk/example-counter). Files that still contain code from either example keep its copyright and licence header.

## Running it locally

Requires **Node 24** (`.nvmrc` pins `24.11.1`). No wallet, faucet or Docker needed for the app.
Making or opening a record needs the compiled contract, which is not in git: do steps 1
and 2 of [Building from a fresh clone](#building-from-a-fresh-clone) first.

```bash
npm ci                           # from the repo root: installs exactly what package-lock.json pins
cd bboard-ui
npm run dev                      # http://localhost:5173
```

Without the compiled contract the public pages open (home, How it works, the status page,
`/check-this-site`), but the pages that make or show a record, the sample check page included,
say "This page couldn't be shown"; a few entry forms, such as Check a record, still open
(checked on a fresh clone on 30 November 2026).
With it, the record app opens too; with no registry set it keeps records for that browser
session only. The registry is a separate repository
([hunterincoming/veilcore-api](https://github.com/hunterincoming/veilcore-api), Apache-2.0): to
save records, run one (its README says how) and point the app at it with
`VITE_API_BASE=<registry address>`. For a full practice run with a
registry and the test network, use [test.veilcore.org](https://test.veilcore.org).

## Building from a fresh clone

`contract/src/managed/` is gitignored, so a fresh clone has no compiled contract. You need the Compact toolchain, and the packages build in order.

```bash
# 1. Install the Compact toolchain: a fixed installer release, then the compiler version
#    the deployed contract was built with (docs/fingerprints.md). Not "latest" for either.
curl --proto '=https' --tlsv1.2 -LsSf \
  https://github.com/midnightntwrk/compact/releases/download/compact-v0.5.3/compact-installer.sh | sh
# open a new terminal, then:
compact update 0.31.1
compact compile --version        # must print 0.31.1

# 2. From the repo root: install, then compile the contracts (generates contract/src/managed/)
#    and run their tests
npm ci
cd contract && npm run compact && npm test

# 3. Build in order (you are in contract/ after step 2)
npm run build
cd ../api && npm run build
cd ../bboard-ui && npm run build
```

## Current status

**Two contracts, both on Midnight mainnet since 8 October 2026** (addresses above). `contract/src/veilcore.compact`
(protocol version 1, source frozen) covers records, licenses and lineage. `contract/src/veilcore-claims.compact`
proves one fact about a sealed record without showing the rest (a value, a bound on a number,
that two records differ, that a correction changed only some values), optionally on values a
laboratory signed (from the website, a number was proved from a lab-signed result on mainnet on 18 November 2026); see [`docs/claims-design.md`](docs/claims-design.md) and SPEC 4.5 in veilcore-sdk.
The claims contract has no maintenance authority (an empty committee), so it can never be changed.
One known limit of it: its signature check also accepts a lab signature whose response has a
multiple of the group order added to it. No circuit publishes or consumes the signature, so this changes no
outcome today; contract version 2 closes it
([docs/contract-v2.md, section 1.3](docs/contract-v2.md#13-claims-contract-v2-the-schnorr-response-range-check)).

The main contract covers records, licenses and lineage in 24 circuits. The design, the normative
verifier rules and the trust model are in [`docs/design.md`](docs/design.md).

One person outside the team has reviewed VeilCore's code: a Midnight developer, on earlier builds.
In August 2026 they reviewed the record format's spec and implementations clean-room
([veilcore-sdk issue #1](https://github.com/hunterincoming/veilcore-sdk/issues/1)) and attacked
the contract's licensing circuits on preprod, finding four authorisation gaps, since fixed
([issue #22](https://github.com/hunterincoming/veilcore/issues/22)). In September 2026 they made
a second attacker pass on a later build: eleven findings, one a blocker. Most were fixed from
15 September (commits `1639e60`, `353214f` and `109327e`, which also record the two left open
then); one of them is the defect in the deployment record's correction of 16 September. Neither pass was of the build that is on mainnet
([deployment record](docs/deployment-record-revision-4.md#what-was-found-and-fixed)). Since
then it has had twelve rounds of attack, recorded in [`docs/security-pass-30sep.md`](docs/security-pass-30sep.md): round 1,
our own pass over both contracts, and rounds 2 to 7 by AI reviewers in fresh
sessions, all on 30 September 2026; then rounds 8 to 12 on 1 October, three of them (8, 11
and 12) followed by a fresh re-attack of their fixes. Round 12 attacked the per-identity state
bounds added that evening (caps on rotations, recoveries, parents, obligations and
licenses; see State bounds in `docs/design.md`). Contract findings were demonstrated against
the build before being fixed or documented. Contract attacks are kept as
tests in `contract/src/test/` (`cd contract && npm test`). Many fixes were in the CLI, the
API, the registry or the website, and are tested there instead: `bboard-cli/src/*.test.ts`
(`cd bboard-cli && npx vitest run`), `api/` (`npm test`), and the registry's
`test/*.test.mjs`. Not every attack has a test. These were adversarial reviews, not a
formal security audit, and we do not call them one.

The six commitment hashes (record, recovery, license, license key, presentation tag,
obligation), and the client's DNA pairing binding, are plain SHA-256 over a tag and their inputs, with published test vectors
(`contract/vectors/v1.json`), so they can be recomputed in any language. The license
tree is not: its inner nodes use Midnight's own field hash, and verifier rule 5 compares
tree roots, so checking a license presentation, like reading any contract state, needs
Midnight's tooling.

**What the web app sends to the chain.** On both sites the browser proves and sends its own
transactions (a record key's date stamp, proving a record by link, dating a DNA pairing) and
a fee service pays the network fee, so nobody needs a wallet. The same service anchors batches
on a schedule, on both sites. On
test.veilcore.org (preprod) the fee service was first run end to
end on 12 and 13 October 2026 ([`docs/no-wallet-run-12oct.md`](docs/no-wallet-run-12oct.md));
on veilcore.org (mainnet) the fee service, with its scheduled anchoring, was switched on on
19 October 2026 ([`sponsor/README.md`](sponsor/README.md)); the registry's public batch list
shows the next mainnet batches on 20 October, each anchored within ten seconds of being
sealed. Anchoring stopped at Midnight's
Ledger 9 fork (6 November) until the service was moved to the new proof server
([`docs/mainnet-sponsor.md`](docs/mainnet-sponsor.md), section 8); on
8 November 2026 the job dated batch `B-20261108-0AF6` on its own schedule, and the site,
which had taken its "automatically" wording off that day, has said it again since the next
release (`SCHEDULED_ANCHORING_RUN_ON_MAINNET`). Licenses run with real transactions on
the test network; on veilcore.org, a license and a royalty report went through end to end on 8 November 2026
([`docs/agreements-live.md`](docs/agreements-live.md)).

**The CLI** in `bboard-cli/` is the operator's tool for a deployed contract. From the move to
Midnight's Ledger 9 client libraries (midnight-js 5) until 30 November 2026 it could not prove
anything: the key loader refused keys that come without the compiler's integrity manifest, and
the pinned compiler (0.31.1) writes none. Since
[pull request #273](https://github.com/hunterincoming/veilcore/pull/273) (merged 30 November) it
opens them again (`bboard-cli/src/key-loader.ts`), and a CI test checks every circuit of both
contracts opens. Since that fix, a proof made offline with its key loader (a local script, not the CLI itself) passed Ledger 9's own checks; the CLI has not been run against a proof server or a real network. The numbers below are from
October, on preprod, before the Ledger 9 change. Its smoke test
(`bboard-cli/src/smoke.ts`) deploys a fresh contract and calls 16 of the 24 circuits with
real proofs, checking 26 results, including 8 attempts that must be refused (7 by the contract,
1 by the verifier's transaction lookup). The claims phase adds 11 checks (37 in all). It does
not call `anchorBatch`, `replaceRecoveryCommitment`, `withdrawTransfer`, `withdrawParent`,
`proposeObligation`, `acceptObligation`, `rejectObligation` or `withdrawObligation`. It
passed 26 of 26 on Midnight's preprod test network on 2 October 2026
(contract `9c7b6927…`; [`docs/log/preprod-run-2oct.md`](docs/log/preprod-run-2oct.md)), and 37 of 37,
both contracts with real proofs, on 4 and 5 October
([`docs/log/preprod-run-4oct.md`](docs/log/preprod-run-4oct.md),
[`docs/log/preprod-run-5oct.md`](docs/log/preprod-run-5oct.md)).

**MPS-0037**, our proposal for obligations that inherit through descent, is in Midnight's
improvement-proposals repository with the status "Proposed":
[mps-0037-heritable-rights.md](https://github.com/midnightntwrk/midnight-improvement-proposals/blob/main/mps/mps-0037-heritable-rights.md).

## What VeilCore does not claim

- On chain, a record is dated by the block its batch's anchor lands in. Until then, the logging time comes from the browser's clock and the creation date is typed by the holder: both are the holder's own claims. The registry adds the time it first saw the record, which is the registry's word, not the chain's. None of this proves a backdated date wrong.
- A record establishes **prior possession, not ownership**. It is evidence a lawyer can assess, not a verdict; what weight it gets is for a court.
- A date shows this record existed. It doesn't show the holder didn't also seal other versions. Weight comes from what someone else saw at the time.
- VeilCore's servers only ever hold locked copies of a record's details (the proof code and the other things the registry can read are listed under [What leaves your browser](#what-leaves-your-browser)). The code that runs in your browser is ours, every release is published and can be checked ([release manifests and `npm run check:rebuild`](docs/ops/deploying.md)). That shows what we released; it can't prove a host sent everyone the same files.
- A parent link on chain means both holders **agreed** the child descends from the parent. It is not a genetic test.
- It **pairs** the DNA report a laboratory returns, as the holder's own statement. It does not sequence anything, check the report, or confirm it came from a laboratory.
- A license is activated on chain with the licensee's own license secret, and every message in a deal is signed with the sender's Ed25519 key. Neither is a qualified eIDAS signature. The older practice licenses only record a time in the registry.
- The royalty record shows what each side declared and signed. It does not show that anything is owed, and it does not move money.
- It lets a holder prove, when they choose, what they held and when. It does not stop anyone else from copying genetics.
- A license on VeilCore records what two parties agreed and signed. VeilCore is not a party to it, doesn't enforce it and doesn't decide disputes.
- VeilCore does not vouch for any record, holder or lab. A lab's signature shows which key signed; a lab's name is shown as checked only after the operator has matched it to a public license, and even then only that match is claimed ([`docs/lab-name-checks.md`](docs/lab-name-checks.md)).

## Deploying

For whoever runs the site: [docs/ops/deploying.md](docs/ops/deploying.md).

To run your own copy (registry, fee sponsor, relay and site, with your own address on every
check link and QR code, and your own name on its privacy and terms pages):
[docs/SELF-HOSTING.md](docs/SELF-HOSTING.md). Nobody outside VeilCore has run it yet.

## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md). Report vulnerabilities privately: [SECURITY.md](SECURITY.md).

**Who writes and reviews the code.** VeilCore has one maintainer. AI agents write much of the
code and review it, under the rules in [CLAUDE.md](CLAUDE.md) (the public working agreement
for anyone, person or agent, working here) and the roles in
[docs/agent-team.md](docs/agent-team.md):

- Changes go through pull requests, and every check in CI must be green before one merges. The
  exception is the maintainer's own direct commits, such as the release list after each deploy.
- The agent that builds a change never reviews it. A separate reviewer agent checks it against
  the rules (privacy, five languages, the complexity budget, plain and accurate wording).
- An agent may merge a pull request that passed both, unless it touches the contracts, the fee
  service, the registry, wallets or keys, deploy scripts, CI, the complexity budget or
  CLAUDE.md. Those wait for the maintainer to merge.
- Only the maintainer deploys, touches a wallet or sends anything to a person. A merge never
  deploys: nothing reaches veilcore.org until he deploys it from his own machine.
- This split is a written rule, not something GitHub enforces: the branch rules require a pull
  request and two CI checks (`install-and-test` and `scan`), not a human approval.

No person outside the team has reviewed the code on mainnet, and there has been no audit
([Current status](#current-status)). The attack rounds in [`docs/`](docs/README.md) cover the
builds they name, not every change since.

## License

Apache-2.0 ([LICENSE](LICENSE)). Credits for the Midnight example code this repository started
from are in [NOTICE](NOTICE).
