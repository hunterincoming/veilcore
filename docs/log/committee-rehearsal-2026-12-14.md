# Committee rehearsal with a spare key in two parts: 14 December 2026

**What this is.** The record of one run of the one-command rehearsal,
`node scripts/committee/rehearsal.mjs`, on the day the two-part spare was added to the committee
tool. It passed: 5 of 5 steps. (The log below is from a second run the same day, after the
tool's security review added a check to step 5; it passed 5 of 5 again.)

**What it ran on.** Midnight's own Ledger 9 code (`ledger-v9` 1.0.2, the WebAssembly build of
the code the node runs), holding two practice contracts in memory. Every signature, threshold
and counter in the log was checked by that code. The offline tool (`scripts/committee/cli.mjs`)
was run the way a holder runs it.

**What it did not run on.** A node, an indexer, a proof server or a wallet. Nothing was sent to
any network, local or otherwise. The run on a local Midnight network
([committee-rehearsal.md](../committee-rehearsal.md), "The full rehearsal on a local network")
has **not** been done: it could not run on the machine this was built on. That machine can
start Docker, but it is not allowed to reach Docker Hub, so none of Midnight's images (node,
indexer, proof server) could be downloaded, and it had 2.6 GB of free disk, less than those
images need. That run is still to be done on the maintainer's Mac, before any real key is
installed.

**Where.** A Linux build machine (x64), Node 22.23.5, on the branch that adds the two-part
spare, cut from `main` at `ed3e7155`. Every key was a practice key (`keygen --practice`), made
in a temporary folder and deleted at the end. No key is in the log below: it holds fingerprints
and check codes only, of keys that no longer exist.

**What it shows.**

1. Three keys are made: one for each founder, and a spare whose two parts the founders make
   separately. Both sides work out the same spare from the two public cards. Each part is
   checked alone; the spare is not put together.
2. The handover: the temporary key hands both practice contracts (counters 24 and 5, as
   contract version 2 has on mainnet) to the three keys. The spare is confirmed by its two
   parts. With one part's confirmation missing, the handover is refused. Afterwards the ledger
   refuses the temporary key.
3. A change signed by both founders is accepted.
4. One key alone is refused, by the tool and by the ledger. A founder's part is not a key, and
   the spare is refused for a change that is not a recovery.
5. A recovery: one founder's key is "lost". The spare is put together from its two parts, in
   memory, and signs with the other founder. The same change installs that founder's new key
   and a new spare in two new parts, on both contracts. The other founder signs only after the
   tool has checked that the new spare is built from his own new part, and is refused when it
   is not. Afterwards the lost key and the old spare are refused.

## The log

```
VeilCore committee rehearsal: a spare key in two parts
Started 2026-12-14T13:44:45.623Z. Node v22.23.5, linux x64.
Runs on Midnight's Ledger 9 code in memory (ledger-v9, the code the node runs). No node, indexer,
proof server or wallet; nothing is sent to any network. Every key is a practice key, deleted at the end.

STEP 1. Make the three keys: one for each founder, and a spare in two parts
    ok    keygen --practice --holder practice-hunter
    ok    keygen --practice --holder practice-mako
    ok    keygen --practice --holder practice-spare-part-hunter
    ok    keygen --practice --holder practice-spare-part-mako
    ok    nobody makes a key named "practice-spare": the spare is only ever built from two parts
    ok    spare-card on Hunter's computer
    ok    spare-card on Mako's computer
    ok    both computers get the same spare key
      the spare's fingerprint, read out by both: 2b7b0ac7…963bee85
    ok    the spare card holds no signing key
    ok    check part-hunter: OK, and the spare was not put together
    ok    check part-mako: OK, and the spare was not put together
    ok    a founder's own key typed where his part is wanted is caught
  PASS  step 1

STEP 2. The handover: the temporary key hands both contracts to the three keys
  main contract 3003cd3f…7c2fb38e: 1 key(s), 1 signature(s) needed, counter 24
      dry run, check code 3fb6fbc68560a405
    ok    confirm handover-main: hunter
    ok    confirm handover-main: mako
    ok    confirm handover-main: part-hunter
    ok    confirm handover-main: part-mako
    ok    with one part's confirmation missing, the handover is refused
    ok    the four confirmations (two founders, two parts) are accepted
    ok    the handover is built and signed by the temporary key
    ok    the ledger accepted it: 3 key(s), 2 signature(s) needed, counter 25
    ok    the third key on the ledger is the spare's
    ok    the temporary key alone is now refused by the ledger
  claims contract 2cc19fdf…a3ba2063: 1 key(s), 1 signature(s) needed, counter 5
      dry run, check code bdb5105d02145cab
    ok    confirm handover-claims: hunter
    ok    confirm handover-claims: mako
    ok    confirm handover-claims: part-hunter
    ok    confirm handover-claims: part-mako
    ok    with one part's confirmation missing, the handover is refused
    ok    the four confirmations (two founders, two parts) are accepted
    ok    the handover is built and signed by the temporary key
    ok    the ledger accepted it: 3 key(s), 2 signature(s) needed, counter 6
    ok    the third key on the ledger is the spare's
    ok    the temporary key alone is now refused by the ledger
  PASS  step 2

STEP 3. A change signed by both founders is accepted
    ok    sign change: hunter
    ok    sign change: mako
    ok    two signatures, one from each founder, are accepted by the tool
    ok    the ledger accepted it: 3 key(s), 2 signature(s) needed, counter 26
  PASS  step 3

STEP 4. One key alone is refused
    ok    sign alone: hunter
    ok    the tool refuses one signature
    ok    the ledger itself refuses one signature
    ok    a founder's part is not a committee key: it cannot sign
    ok    the spare is refused for a change that is not a recovery, before any part is asked for
    ok    nothing changed: 3 key(s), 2 signature(s) needed, counter 26
  PASS  step 4

STEP 5. A recovery: Hunter's key is lost; the spare is rebuilt from its two parts, and the same change installs a new spare
    ok    keygen --practice --holder practice-hunter
    ok    keygen --practice --holder practice-spare-part-hunter
    ok    keygen --practice --holder practice-spare-part-mako
    ok    spare-card for the new spare
    ok    the new spare is a different key
  main contract: dry run, check code 1fb4c9c3432b6bdb
  claims contract: dry run, check code 53bfd304b0245bd1
    ok    a recovery that keeps the old spare is refused
    ok    spare-card reusing one old part
    ok    a new spare that reuses a part of the old one is refused
    ok    a wrong part (Hunter typing his new part for the old one) is refused, and nothing is signed
    ok    no signature file was written by any refusal
    ok    Mako is refused if he does not give the card of his part of the new spare
    ok    keygen --practice --holder practice-spare-part-mako
    ok    spare-card with a "Mako" part that Mako did not make
    ok    a new spare that leaves Mako's part out is refused before he is asked to sign
    ok    no signature file was written by either refusal
    ok    sign recovery-main: mako
    ok    sign recovery-claims: mako
    ok    sign --spare-card: the spare signs both requests, put together in memory from its two parts
    ok    no key appears on the screen
    ok    confirm recovery-main: hunter-new
    ok    confirm recovery-main: mako
    ok    confirm recovery-main: part-hunter-new
    ok    confirm recovery-main: part-mako-new
    ok    main: the new committee's four confirmations are accepted
    ok    main: Mako's signature and the spare's are accepted by the tool
    ok    main: the ledger accepted it: 3 key(s), 2 signature(s) needed, counter 27
    ok    main: the three keys are now Hunter's new key, Mako's key and the new spare
    ok    confirm recovery-claims: hunter-new
    ok    confirm recovery-claims: mako
    ok    confirm recovery-claims: part-hunter-new
    ok    confirm recovery-claims: part-mako-new
    ok    claims: the new committee's four confirmations are accepted
    ok    claims: Mako's signature and the spare's are accepted by the tool
    ok    claims: the ledger accepted it: 3 key(s), 2 signature(s) needed, counter 7
    ok    claims: the three keys are now Hunter's new key, Mako's key and the new spare
    ok    Hunter's lost key is no longer on the committee
    ok    the old spare is no longer on the committee
    ok    check part-hunter-new against the new spare's card: OK
    ok    check part-mako-new against the new spare's card: OK
  PASS  step 5

The practice keys and every file of this run were deleted.
REHEARSAL PASSED: 5 of 5 steps.
```
