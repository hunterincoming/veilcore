# VeilCore

[![CI](https://github.com/hunterincoming/veilcore/actions/workflows/ci.yaml/badge.svg?branch=main)](https://github.com/hunterincoming/veilcore/actions/workflows/ci.yaml)

Dated, private records for plant, animal and microbial genetics, on Midnight.

This project is built on the Midnight Network.

**For** breeders, growers, labs and nurseries who need to show they held a cultivar, an animal
line, a strain or a document by a date, and for the buyers, examiners, lenders and courts who
check it.

## What it does

A breeder seals a record in the browser. The details are encrypted there, and DNA files and
photos never leave the device. Only a 32-byte proof code goes to Midnight, in a batch with
others, and the block it lands in dates the record. Later a buyer, examiner or court can check
what the record said and when it existed: free, no account. With Midnight's zero-knowledge
proofs a holder can also prove one fact from a record, such as a lab result, without showing
the rest.

A record shows **prior possession** by a date. It isn't ownership, it doesn't test DNA, and
VeilCore doesn't vouch for any record, holder or lab
([what VeilCore does not claim](docs/where-it-stands.md#what-veilcore-does-not-claim)).

## Try it

- **[veilcore.org](https://veilcore.org)** runs on Midnight mainnet. No wallet needed:
  VeilCore's fee service pays the network fee.
- **[test.veilcore.org](https://test.veilcore.org)** is for practice, on a Midnight test
  network, with no wallet or account.
- **[A sample check page](https://veilcore.org/verify/example)** shows what a stranger sees when
  they check a record.
- **Check a record offline** with the free checker:

  ```bash
  curl -sO https://raw.githubusercontent.com/hunterincoming/veilcore-sdk/main/examples/record.json
  npx veilcore-records verify record.json
  ```

## Where it stands

| Status | |
|---|---|
| **Live on veilcore.org** | Each of these has worked on veilcore.org, on Midnight mainnet: sealing records, dated in batches · check pages · proving a record by link · dating a DNA report pairing · lab codes and signed receipts · licenses and royalty reports · handing a license on to another grower, with the breeder's approval · proving you hold a live license from a record · proving that two of your records differ, without showing their numbers · proving that a correction changed only some values · documents kept on the device only · proving a fact from a sealed document · production chains of linked document records · numbers and results a lab signs, one at a time or as a spreadsheet · adding a lab's result file to another breeder's records · five of ICAR 2023's parentage checks proved from a lab's result · microbe and cell-line records. |
| **Test network only** | A lab's viability result for a sample before or after a kill step. |
| **Built, switched off** | Paid plans for labs: built in the registry, not on veilcore.org. |
| **Not built** | Designs only: a lab plan that hides which records are a lab's ([lab-plan.md](docs/lab-plan.md)); hash-based lab signatures and post-quantum encryption ([docs/design/](docs/design/)). |

- **Open to first users** since 20 October 2026. Every record so far is our own test data,
  and the lab runs of 21 November 2026 used a DEMO lab key and invented data.
- **Five languages:** English, Spanish, Japanese, German and French, picked from the browser's
  language. The translations are machine-assisted and checked against official sources, not by
  a fluent speaker ([how](docs/translations/README.md)). The English terms of use govern, except
  in Argentina, where the Spanish terms govern.
- **No token.** VeilCore has never sold a token or coin, and has never held a presale.

**Reaching Midnight (as of 13 December 2026).** veilcore.org reads Midnight through VeilCore's
relay, which asks one provider's indexer (Blockfrost), and the fee service uses the same
provider. That provider is closing; as of that date it had given no date for Midnight, and we
plan as if mainnet access through it ends on 31 January 2027. If access stops before a
replacement is ready, records are still saved and still get their Bitcoin and
timestamp-service dates, and the Midnight date catches up later; until then, among other
things, batches are not dated on Midnight, proving a key, claims and licenses stop, and check
pages show the registry's report and say so (the plan has the full list). Nothing is deployed
to replace it yet (plan of 13 December 2026: [docs/ops/own-midnight-endpoints.md](docs/ops/own-midnight-endpoints.md)).

Dates, transactions and blocks for each run: [docs/where-it-stands.md](docs/where-it-stands.md).
Release notes: [CHANGELOG.md](CHANGELOG.md).

## How it works

```mermaid
flowchart LR
  A["Breeder's browser<br/>seals the record"] -->|"details locked,<br/>key stays with the breeder"| R[("VeilCore registry<br/>stores the locked box")]
  A -->|"32-byte proof code"| B["Batch"]
  B -->|"anchored"| M["Midnight mainnet"]
  M -->|"date"| V["Check page / CLI"]
  A -. "breeder shares what they choose" .-> V
```

The record format is an open spec,
[SPEC.md](https://github.com/hunterincoming/veilcore-sdk/blob/main/SPEC.md). A record's
fingerprint is plain SHA-256, so anyone can recompute it without us. The registry, a server we
run, stores each record locked; the key stays in the holder's browser and backup file. The
check page reads the date from Midnight, through VeilCore's relay, and says which facts only the
registry reports.
What the registry can still see is listed in
[What leaves your browser](docs/where-it-stands.md#what-leaves-your-browser). The contracts, the
verifier rules and the trust model are in [docs/design.md](docs/design.md).

Every site release publishes a manifest of its files, so anyone can check the live site against
the source (`npm run check:site -- <url>`, or [/check-this-site](https://veilcore.org/check-this-site)) and
rebuild it to compare. That shows what was released; it can't prove a host sent everyone the
same files.

## On mainnet since 8 October 2026

| Contract | Address | Can it be changed? |
|---|---|---|
| `veilcore.compact`: records, licenses, lineage (24 circuits) | `a04de0a2684f3713276325649540c7278ffd07cba8b014e7489844f319a02347` | By a maintenance key ([policy](docs/maintenance-policy.md)) |
| `veilcore-claims.compact`: prove one fact about sealed values (5 circuits) | `ef763eb4ad1846b716dbfa90c00560a9a943ffb4d1fc638b0707df5adefd070d` | No. It has no maintenance key |
| Version 2, `contract-v2/src/veilcore.compact` (24 circuits) | `2f3392b65bec383d7b33e9883233e8f7e9c9fd696ba4e135e9cb86cf5abf7406` | By one temporary key, not yet handed to a committee |
| Version 2, `contract-v2/src/veilcore-claims.compact` (5 circuits) | `f5bc670dcd8a759a4c0476bc1b7e4183a3f7e3727ee3af7fb54e955fa607f1dc` | By one temporary key, not yet handed to a committee |

Version 2 has been on mainnet since 25 November 2026 for our own testing only: not yet
independently reviewed, not for your records. The site and the SDK use version 1
([why version 2](docs/contract-v2.md)). Deploy transactions:
[version 1](docs/deployment-record-revision-4.md#mainnet-deployment),
[version 2](docs/deployment-record-revision-5.md#mainnet-deployment).

Check that every deployed contract carries the circuits built from its source, with no account,
wallet or compiler:

```bash
npm ci
npm run verify:deployment -- --network mainnet
```

To rebuild the contracts yourself and compare every file: [docs/reproduce-build.md](docs/reproduce-build.md).

## Repositories and packages

| Repository | What it holds |
|---|---|
| [veilcore](https://github.com/hunterincoming/veilcore) (this one) | The website and app, the contracts, the fee service, the operator tools and the partner kit |
| [veilcore-api](https://github.com/hunterincoming/veilcore-api) | The registry: the server that stores locked records |
| [veilcore-sdk](https://github.com/hunterincoming/veilcore-sdk) | The record format spec, the TypeScript library and a Python conformance implementation |
| [veilcore-rs](https://github.com/hunterincoming/veilcore-rs) | A Rust implementation (it computes animal and strain records' fingerprints but does not check those two profiles' own rules) |

On npm: `veilcore-records` (the SDK and its free checker) and `@veilcore/contracts` (call and
check the contracts from your own systems; `partner-kit/`). All implementations so far are by
the same team. What each folder here holds:
[What this repository is](docs/where-it-stands.md#what-this-repository-is).

## Run it locally

Requires **Node 24** (`.nvmrc` pins `24.11.1`). No wallet, faucet or Docker needed for the app.
The compiled contract is not in git, so build it first with the Compact toolchain, at the
compiler version the deployed contract was built with:

```bash
curl --proto '=https' --tlsv1.2 -LsSf \
  https://github.com/midnightntwrk/compact/releases/download/compact-v0.5.3/compact-installer.sh | sh
# open a new terminal, then:
compact update 0.31.1
npm ci                                       # from the repo root
cd contract && npm run compact && npm test   # compile the contracts and run their tests
npm run build && cd ../api && npm run build
cd ../bboard-ui && npm run dev               # http://localhost:5173
```

With no registry set, the app keeps records for that browser session only. To save them, run
[veilcore-api](https://github.com/hunterincoming/veilcore-api) and set
`VITE_API_BASE=<registry address>`. To run your own full copy:
[docs/SELF-HOSTING.md](docs/SELF-HOSTING.md).

## Security

- **No audit yet.** No security firm or other third party has audited VeilCore. One Midnight
  developer outside the team reviewed earlier builds, and twelve rounds of our own adversarial
  review, eleven of them by AI reviewers we directed, are public, with the attacks kept as tests
  ([docs/security-pass-30sep.md](docs/security-pass-30sep.md)). They are not an audit.
- **Report a vulnerability privately**, through GitHub's private vulnerability reporting
  (Security tab) or by email: [SECURITY.md](SECURITY.md). Please don't open a public issue.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). VeilCore has one maintainer; AI agents write and review
much of the code under the public rules in [CLAUDE.md](CLAUDE.md)
([how that works](docs/where-it-stands.md#who-writes-and-reviews-the-code)).

## License

Apache-2.0 ([LICENSE](LICENSE)). VeilCore started as a fork of Midnight's
[example-bboard](https://github.com/midnightntwrk/example-bboard); credits for the Midnight
example code are in [NOTICE](NOTICE).

## Documentation

- [docs/README.md](docs/README.md): the index of every design note, deployment record and review
- [docs/where-it-stands.md](docs/where-it-stands.md): the full status, with dates and transactions
- [docs/design.md](docs/design.md): the contracts, verifier rules and trust model
- [SPEC.md](https://github.com/hunterincoming/veilcore-sdk/blob/main/SPEC.md): the record format
- [docs/ops/deploying.md](docs/ops/deploying.md): deploying the site, for whoever runs it
