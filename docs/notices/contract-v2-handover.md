# Notice of a maintenance change: contract version 2

**NOT PUBLISHED YET.** This is the text, ready to post, with its two dates left open. It becomes
the notice on the day both dates are filled in and this file is merged to `main`. Delete this
paragraph in that same change. Do not fill the dates before both founders have approved the
policy change in writing ([maintenance-policy.md](../maintenance-policy.md), the dated lines at
the top), and the second date must be at least 14 days after the first.

---

Published: ____________. The change will be made on or after ____________ (at least 14 days
later).

**What.** VeilCore's contract version 2 on Midnight mainnet (main contract `2f3392b6…7406`,
claims contract `f5bc670d…f1dc`) can be changed today by one temporary key, kept on the
maintainer's computer. Control of both contracts will move to three keys, any two of which
must sign.

**Who holds the keys.** Hunter Roberts holds one. Mako Steiner holds one. The third is a
spare. It exists only as two parts, one with each founder, and both parts are needed to use
it. So after this change, any change to the contract needs both founders, and one lost key
can be replaced. There is no independent key holder yet.

The spare key will be made in two parts by the two founders separately, and will not be put
together when it is made.

**Why.** So that changing the contract takes both founders, and one lost or stolen key is not
enough to change it or to lock it. This is a change both founders approved in writing.

**Source change.** None. No circuit changes and nothing is recompiled. Only who can change
the contract changes.

**What you will see.** Each contract's change counter goes up by one (main 24 to 25, claims 5
to 6). The temporary key is destroyed once the change is confirmed on chain. The transaction
and the three public keys are then published in a new revision of the deployment record.

**What does not change.** Version 2 is deployed on mainnet for testing by VeilCore. It is not
yet independently reviewed and not for your records. veilcore.org uses contract version 1,
which this does not touch.

The rules for using these keys are in the [maintenance policy](../maintenance-policy.md).

---

## Where this notice is posted

1. **In the repository, at this path on `main`:**
   `docs/notices/contract-v2-handover.md`. The repository is public. The day the pull request
   that fills in the dates is merged is the day of publication, and the 14 days count from it.
2. **From the maintenance policy.** [maintenance-policy.md](../maintenance-policy.md) links
   here under *Who holds it*, and veilcore.org's Status page links to the policy ("Read the
   maintenance policy").
3. **On veilcore.org's Status page itself: not built.** The Status page has no place for a
   dated notice today. If the founders want the notice on the site as well as in the
   repository, it is one more pull request (a dated line under "Who can change the contract",
   in all five languages) and a site deploy from the maintainer's Mac. If both are used, the
   14 days count from the later of the two.

It is a notice, not a post: no post about version 2 is made until the public switch
([contract-v2.md](../contract-v2.md), section 7, condition 5). Nobody is tagged.

## Before it is posted

- The sentence about the spare says "will be made ... and will not be put together when it is
  made", because the notice is normally posted before the keys are made. If the keys and parts
  have already been made by the two-part procedure
  ([runbooks/two-of-three.md](../runbooks/two-of-three.md), Part C) when it is posted, say "was
  made ... and has not been put together". The deployment record revision says "was" once it
  is done.
- Read the counters again on the day of posting (`npm run committee -- mainnet show
  --v2-record ...`): main 24, claims 5. If either has moved, the "What you will see" line
  changes with it.
- Check the two addresses against `deployments/mainnet.json`.

## After the change

This file stays as the record of the notice. The receipts go in the next deployment record
revision. If a key is ever replaced with the spare, that is a new notice, and the revision
that follows says plainly that the spare was put together once and replaced.
