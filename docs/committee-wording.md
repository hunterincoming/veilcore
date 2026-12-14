# Who can change the contract: what we say, and what we must not claim

For anything public about contract version 2's keys after the handover: the site, the checkers,
the evidence bundle, the README, deployment records, notices and messages. The handover has
**not** happened yet; until it has, version 2's key state is "one key, not yet handed to the
committee".

## What is true after the handover

Three keys, any two of which must sign. Each founder holds one. The third is a spare that
exists only as two parts, one with each founder, both needed to use it. There are two people,
not three. There is no independent holder.

## The words to use

**The one sentence:**

> Changing VeilCore's contract takes both founders: each holds one key, and the third key is a
> spare split between them. One lost key can be replaced. No independent holder yet.

**Shorter, for a line of small print:**

> Three keys, two needed: one with each founder, and a spare split between the two.

**The key-state label** (`deployments/mainnet.json`, `keyStates`, both version 2 contracts; what
every checker shows):

> two of three keys: one with each founder and a spare split between them

**The site's line beside a version 2 date** (`app.verify.anchor.keys.foundersSpare`, in all five
languages; the English):

> Who can change that contract: two of three keys: one with each founder and a spare split
> between them. Changing it takes both founders, and one lost key can be replaced. No
> independent holder yet.

None of these says "neither can act alone". In normal running that is true, but there is one
exception: the replacement of a lost key, where the founder who lost it puts the spare together
with the other founder's help ([maintenance-policy.md](maintenance-policy.md), *Who holds it*).
So the words stop at "takes both founders", and the policy gives the exception in full.

## What must not be claimed

- **"Independent"** anything: independent third holder, independent party, independent key.
- **"Three key holders", "three members", "three signers", "a committee of three".** There are
  two people. Avoid "the 2-of-3 committee" on its own for the same reason; "two of three keys"
  with the rest of the sentence is accurate. In particular, never "2 of its 3 members must
  agree".
- **"Escrow", "custodian", "third party", "trustee".**
- **"Decentralised", "trustless", "nobody controls it".** The two founders together control it.
- **"No one can change the contract."** Both founders together can.
- **"It keeps working if a founder is lost"**, or any claim of continuity. It does not: if a
  founder cannot be reached, nothing can be changed until he can.
- **"The spare has never existed whole"** unless the two-part procedure was followed. After any
  recovery, say plainly that it was put together once and replaced.
- **"No single person can ever act alone"** as an absolute. The accurate claim is "any change
  needs both founders".
- **"Secure", "audited", "live", "bank-grade".** Version 2 is deployed on mainnet for testing
  by VeilCore, not yet independently reviewed, and not for your records.
- **"Proves ownership"**, customer or adoption claims, or anyone's name but the two founders
  (`CLAUDE.md`, public wording).
- **That the grant milestone is met**, until the change has worked once on mainnet.
- Nothing about the handover is said in the past tense until `show` and `verify:deployment`
  have confirmed it on mainnet.

## Where the words live

| Place | What changes at the handover |
|---|---|
| `deployments/mainnet.json` | A second `keyStates` entry with the label, and the new `maintenanceAuthority`, for both version 2 contracts |
| The site, all five languages | `app.verify.anchor.keys.foundersSpare`: the line beside a version 2 date, shown only for a state published under exactly the label. `app.verify.anchor.keys.committee`, for any other state with several keys, gives the count alone and no longer says "members" |
| `scripts/verify-deployment.mjs`, `scripts/v2/history.mjs` | "held by the 2-of-3 committee" becomes the label |
| `veilcore-sdk` (the evidence bundle and `verify.py`) | The bundle's "Who can change that contract" sentence; needs an SDK release |
| A new deployment record revision | The receipts, the three public keys, and how the spare was made |

These changes are prepared in a pull request that is not merged before the handover: the words
above are not true until then.
