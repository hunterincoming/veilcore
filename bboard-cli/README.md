# bboard-cli

VeilCore's operator CLI. How to run it, step by step, is in
[docs/ops/runbook.md](../docs/ops/runbook.md).

## Two things to know, as of 30 November 2026

**It opens its keys again on `main`; not yet tried with a proof server or a network.** After the move to midnight-js 5 the
key loader refused keys that come without the compiler's integrity manifest, and the pinned
compiler (0.31.1) writes none, so deploying and every on-chain menu action stopped with "no ZK
artifact manifest ... was found". [Pull request #273](https://github.com/hunterincoming/veilcore/pull/273)
(merged 30 November) fixed that: every proving call opens its keys through `src/key-loader.ts`,
which checks a manifest only when one is there, and on mainnet the keys are checked against
`docs/fingerprints.md` before anything is sent. A CI test opens every circuit of both contracts.
Since that fix, a proof made offline with its key loader (a local script, not the CLI itself) passed Ledger 9's own checks; the CLI has not been run against a proof server or a real network.

**It runs on Midnight's test kit.** The wallet and network set-up comes from Midnight's
bulletin board example and imports `@midnight-ntwrk/testkit-js` at run time (`src/index.ts`,
`src/config.ts`, `src/midnight-wallet-provider.ts`, `src/wallet-utils.ts`). The test kit is a
development dependency of the workspace, so the CLI runs only from a full install of this
repository, on the operator's own machine. It is not part of the site or the fee service.
Replacing it with the wallet SDK directly is a design change that has not been made.

## Private state

The CLI keeps its private state (the record secret it acts as) per network in
`~/.veilcore/<network>/private-state`, readable only by your user account.

**One CLI per store.** Two CLIs on the same store each write back the private state they
read when a call started, so one can silently overwrite the other's. While a CLI runs it
holds a lock file next to the store, `~/.veilcore/<network>/private-state.lock`, with its
process id and computer name. A second CLI on that store is refused before it asks for
anything, with a message naming the process that holds it. The lock is removed when the
CLI exits.

**A stale lock.** If the process named in the lock has gone (killed, crashed, the
computer restarted), the next run takes the lock over by itself. A lock written on
another computer, or one that cannot be read, is refused rather than guessed at. If you
are sure no CLI is using the store, delete the file
(`rm ~/.veilcore/<network>/private-state.lock`) and start again. Do not delete it while a
CLI is running.
