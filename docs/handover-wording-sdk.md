# The key-state sentence the SDK needs at the handover

**For the next `veilcore-records` release after contract version 2's handover. Nothing in the SDK
repository is changed by this note, and nothing here is true until the handover has happened on
mainnet.**

The evidence bundle's checker (`verify.py`, built from `conformance/evidence_main.py` in
`veilcore-sdk`) prints one sentence about who can change contract version 2. It reads no chain
state, so the sentence is fixed at each release. Today (0.19.1) it says:

```
Who can change that contract, as of this release: one key, not yet handed to the committee. This file does not read the contract's state, so check it on chain.
```

After the handover that is false. The release that follows the handover must say, exactly:

```
Who can change that contract, as of this release: two of three keys: one with each founder and a spare split between them. Changing it takes both founders, and one lost key can be replaced. No independent holder yet. This file does not read the contract's state, so check it on chain.
```

It is the site's line beside a version 2 date (`app.verify.anchor.keys.foundersSpare`, English),
with the bundle's own "as of this release" and its last sentence kept.

## What changes in `veilcore-sdk`

1. `conformance/evidence_main.py`, in `_ledger_anchor_lines`, the `v2_keys` line:

   ```python
   v2_keys = ("", "Who can change that contract, as of this release: two of three keys: one with each founder "
                  "and a spare split between them. Changing it takes both founders, and one lost key can be "
                  "replaced. No independent holder yet. This file does not read the contract's state, so check "
                  "it on chain.")
   ```

2. `test/evidence.test.mjs`, the `V2_KEYS` pattern, to match that line, and the assertion that
   a version 1 anchor prints none of it (today it looks for `handed to the committee`; it should
   look for `spare split between them`).
3. The generated `verify.py` in the bundle, rebuilt from `evidence_main.py`.
4. `CHANGELOG.md`: the sentence changed because the key state changed on mainnet, with the
   handover's date and the deployment record revision.

## The words, for anything else the SDK says

- **The label** (what `deployments/mainnet.json` publishes for the state, and every checker
  shows): `two of three keys: one with each founder and a spare split between them`
- **The one sentence**, where there is no "Who can change that contract" in front of it:
  `Changing VeilCore's contract takes both founders: each holds one key, and the third key is a
  spare split between them. One lost key can be replaced. No independent holder yet.`

## What the SDK must not say

"The 2-of-3 committee", "2 of its 3 members", "three holders", "escrow", "trustless", that any
holder or key is independent, that neither founder can act alone, or that no single person can
ever act alone. There are two people and no independent holder. The accurate claim is that any
change needs both founders.

## Order

The SDK release comes after the handover is confirmed on mainnet and the deployment record
revision is published, never before: until then "one key, not yet handed to the committee" is
the true sentence. A bundle made with an older release keeps the older sentence, which says "as
of this release" for that reason.
