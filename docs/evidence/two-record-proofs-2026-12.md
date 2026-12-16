# Two-record proofs on Midnight's main network, December 2026

Two proofs made on veilcore.org about a pair of records, without showing either record's numbers.
Both records are made-up test data, sealed on veilcore.org by a scripted browser run as a new
user would, with no wallet or account. How the run went:
[docs/log/mainnet-two-record-run-16dec.md](../log/mainnet-two-record-run-16dec.md).

## What each proof shows

- **A correction only changed what it says** (`proveUnchanged`): apart from the one number the
  holder listed as changed (Total THC), the second record holds the same numbers as the first.
- **Two records are different** (`proveDistinct`): the two records differ in at least one of the
  numbers their form compares, without saying which.

Neither shows the numbers, who made the records, or that a laboratory measured them. Each record's
date on Midnight shows prior possession of that record by that date, not ownership.

## On Midnight

Claims contract (version 1): `ef763eb4ad1846b716dbfa90c00560a9a943ffb4d1fc638b0707df5adefd070d`

| Proof | Transaction | Block | Time (UTC) |
|---|---|---|---|
| A correction only changed what it says (`proveUnchanged`, first mainnet run) | [`a21a47a51863501a110e2a5d750782ccc799e6634a6a1742ce800541d717c234`](https://midnightexplorer.com/) | 3897619 | 16 Dec 2026, 00:18:42 |
| Two records are different (`proveDistinct`, second mainnet run) | [`c0816150a58b16f45ef70b88d52fe35256b11e4a1b4178c38d94360df05d6a70`](https://midnightexplorer.com/) | 3897758 | 16 Dec 2026, 00:33:30 |
| Two records are different (`proveDistinct`, first mainnet run, an earlier pair) | [`575a2b4914cf1c37a722997ac793bcb3847481243f6a928c9144c2b160de917f`](https://midnightexplorer.com/) | 3693294 | 1 Dec 2026, 11:20:48 |

Each transaction links to [Midnight Explorer](https://midnightexplorer.com/), the explorer
veilcore.org links to for mainnet. Open it, make sure it is showing mainnet (its test networks
are on separate preview and preprod addresses), then search the transaction's hash.

## Check them yourself

Each proof has a share link that opens veilcore.org's check page, which reads the proof from
Midnight in your own browser and checks it. Nothing is uploaded, and no account is needed. The
links are not in this file: each carries its proof's details as one long encoded string, which
the repository's secret scan reads as a key. VeilCore can send them on request.

When opened in a new browser on 16 December 2026, both check pages said "Proved on December 16,
2026. Checked in your browser.", named the block above, and showed each record's date on
Midnight.
