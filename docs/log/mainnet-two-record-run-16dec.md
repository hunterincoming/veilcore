# Mainnet run, 16 December 2026: a correction proved, and two records proved different again

**What this is.** The record of the first run on Midnight's main network of "Show a correction
only changed what it says" (`proveUnchanged`), and a second run of "Show these two records are
different" (`proveDistinct`), both from veilcore.org.

**How it was run.** A scripted browser (headless Chromium) used veilcore.org as a new user would:
no wallet and no account. It sealed two made-up test certificates of analysis on the
"Cannabinoid potency" form ("Test COA 1": Total THC 0.21 %, Total CBD 11.4 %; "Test COA 2": Total
THC 0.30 %, Total CBD 11.4 %), saved and checked a backup, opened "More ways to prove" on the
second record, and pressed "Prove it on Midnight". Each proof was made in that browser and the
network fee was paid by VeilCore's fee service, as for any visitor. The records are test data
only.

**What did not change.** No server, registry, fee service or contract change was made for this
run. Both proofs went to the claims contract deployed on 8 October 2026.

## The runs

Claims contract (version 1):
`ef763eb4ad1846b716dbfa90c00560a9a943ffb4d1fc638b0707df5adefd070d`

| Claim | Circuit | Transaction | Block | Time (UTC) |
|---|---|---|---|---|
| Test COA 2 has the same numbers as Test COA 1, apart from Total THC | `proveUnchanged` | `a21a47a51863501a110e2a5d750782ccc799e6634a6a1742ce800541d717c234` | 3897619 | 16 Dec 2026, 00:18:42 |
| Test COA 2 and Test COA 1 differ in at least 1 of the numbers their form compares | `proveDistinct` | `c0816150a58b16f45ef70b88d52fe35256b11e4a1b4178c38d94360df05d6a70` | 3897758 | 16 Dec 2026, 00:33:30 |

Both were confirmed through VeilCore's indexer relay. For each, the page said "Proved on
Midnight", and its share link was then opened in a new browser with nothing saved in it. Both
check pages said "Proved on December 16, 2026. Checked in your browser.", gave the block, and
dated both records on Midnight. What each proof shows, for a reader outside the team:
[the evidence page](../evidence/two-record-proofs-2026-12.md).

`proveDistinct` first ran on mainnet on 1 December 2026 (transaction
`575a2b4914cf1c37a722997ac793bcb3847481243f6a928c9144c2b160de917f`, block 3693294, 11:20:48 UTC).
This was its second run.

## What changed in the repository

`TWO_RECORD_CLAIMS_RUN_ON_MAINNET.proveUnchanged` in `bboard-ui/src/config/copy.ts` is now on, so
the correction's status line says "This has run on Midnight's main network." and How it works
drops its "Not yet run" note, from veilcore.org's next release. The README status table,
`docs/where-it-stands.md`, `docs/claims-screen.md` and llms.txt say the same.

## What this does not show

- Both records are made-up test data. No grower or laboratory has used these claims.
- On both check pages the block line reads 12/15/2026 while the top line says "Proved on
  December 16, 2026". The browser ran five hours behind UTC, so the block line appears to use the
  viewer's local date. Not fixed here; the UTC times above are the block times.
- No formal security audit of the claims contract yet.
