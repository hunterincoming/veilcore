# Template: notice that one of contract version 2's keys will be replaced

**A TEMPLATE, NOT A NOTICE.** Nothing here has happened. It is filled in only if a key or the
spare has to be replaced after the handover. Copy it to a new file in this folder named for the
day it is published (`key-replacement-YYYY-MM-DD.md`), fill in every blank, delete the lines
that do not apply and this paragraph, and merge it to `main`: that day is the day of
publication. Say nothing that is not yet true, and nothing about where any sheet is kept.

---

# Notice of a maintenance change: a key of contract version 2 is replaced

Published: ____________. The change will be made on or after ____________.

*(A lost key or a replaced spare: at least 14 days after publication. An exposed key is an
urgent security fix: announced as soon as it is safe and no later than 72 hours after the
change, and then this line gives the date it was made.)*

**What.** VeilCore's contract version 2 on Midnight mainnet (main contract `2f3392b6…7406`,
claims contract `f5bc670d…f1dc`) is held by three keys, any two of which must sign: one with
each founder, and a spare split between them. One of them will be replaced, on both contracts.

**Which, and why.** *(Keep one.)*

- **A founder's key was lost or destroyed.** ____________'s own key can no longer be used.
  It will be replaced using the other founder's key and the spare. The founder who lost his key
  puts the spare together from its two parts, once, for this one change. The same change
  installs a new spare in two new parts, made by the two founders separately, because the old
  spare has then been held whole by one person. The old parts are destroyed once the change
  shows on chain.
- **A founder's key was exposed.** ____________'s own key may have been seen by someone else.
  One key alone can change nothing. Both founders sign its replacement with their own keys.
  The spare is not put together. What happened: ____________.
- **A part of the spare was lost or exposed.** The spare can no longer be relied on to replace
  a lost key. Both founders sign its replacement with their own keys: a new spare in two new
  parts, made by the two founders separately and not put together. The old spare was never put
  together.

**Source change.** None. No circuit changes and nothing is recompiled. Only which keys can
change the contract changes.

**What you will see.** Each contract's change counter goes up by one (main ____ to ____,
claims ____ to ____). The transactions and the new public keys are then published in a new
revision of the deployment record.

**What does not change.** Any change to the contract still needs both founders. There is no
independent key holder yet. *(Until the public switch, also:)* Version 2 is deployed on mainnet
for testing by VeilCore. It is not yet independently reviewed and not for your records.

The rules for using these keys are in the [maintenance policy](../maintenance-policy.md).

---

## Where it is posted

The same places as the handover's notice
([contract-v2-handover.md](contract-v2-handover.md), "Where this notice is posted").

## After the change

The deployment record revision that follows gives the transactions and the new public keys.
After a lost key it says plainly that the spare was put together once, by the founder whose key
was lost, and replaced in the same change.
