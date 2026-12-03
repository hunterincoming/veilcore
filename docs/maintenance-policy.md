# Maintenance policy

**Status: APPROVED by both founders: proposed 3 October 2026, approved by Hunter Roberts on
6 October and by Mako Steiner on 7 October 2026. In force from its publication with
deployment record revision 4.**

**Contract v2 (status, 25 November 2026: deployed on preprod and, the same day, on mainnet for
VeilCore's own testing; not for records, not yet independently reviewed, and not the contract the
site uses; [deployment record revision 5](deployment-record-revision-5.md)).** This policy
applies to contract v2 from day one: the same reasons for use, the 14-day notice and publishing
every use. v2 starts with a temporary single key, kept age-encrypted on the maintainer's Mac,
until it is handed to the 2-of-3 committee ([contract-v2.md](contract-v2.md), section 5).
**Approved by both founders:** Hunter Roberts, maintainer decision of 23 November 2026; Mako's
yes, by message to Hunter, confirmed as v2 on 25 November 2026 (his first message said 'v3')
(contract-v2.md, section 9, decision 12). Who holds the third key (decision 2) and
sealing v1 (decision 9) still wait for the second founder's written approval.

The VeilCore contract on Midnight mainnet keeps a maintenance authority. This page says
what that authority can do, why it is kept, who holds it, how it is used, and how
control is meant to move away from the founders over time. It replaces the "retire on a
published date" plan in `docs/design.md`.

## What the authority can do

On Midnight a contract's maintenance authority can do three things, and only three
([Midnight docs, deploy and operate](https://docs.midnight.network/guides/deploy-and-operate)):

1. Insert a circuit's verifier key. This can replace how a circuit behaves, or add a
   circuit.
2. Remove a circuit's verifier key. That circuit then can no longer be called.
3. Replace the authority itself, including handing it to a group of keys with a
   signature threshold.

It cannot change the kinds of data the contract stores (the ledger layout). A change of
that size means deploying a new contract version.

Whoever holds the authority controls the contract's rules. Holders of VeilCore records
should know that, and this policy is how we limit it.

In plain terms, a new or replaced circuit can write any of the contract's data. So the key
holder could:

- add or replace circuits, which could rewrite any identity's head or recovery commitment
  (take over any identity);
- insert licences for any issuer;
- add or remove obligations and parent edges;
- remove circuit keys, so those circuits stop working.

The key holder cannot backdate block time, and every change is visible on chain.

## Why it is kept, and not retired on a date

- **Midnight upgrades its network.** A ledger upgrade can change the verifier keys a
  contract needs. Midnight's own maintainers say that where circuits compile
  differently after an upgrade, "a maintenance verifier-key update would be needed"
  ([midnight-node #1969](https://github.com/midnightntwrk/midnight-node/issues/1969)).
  The upgrade from ledger v8 to v9 happened on mainnet on 6 November 2026
  ([midnight-js v5 migration guide](https://github.com/midnightntwrk/midnight-js/blob/main/docs/releases/v5.0.0/migration-guide.md)).
  A contract nobody can maintain may stop working at such an upgrade and could then
  only be replaced.
- **Fixes.** If a circuit is found to be wrong, the authority is how it is repaired or
  switched off without abandoning every record anchored on the contract.
- **Midnight's guidance** is that a contract with long-term state that cannot
  practically migrate needs a maintained authority, with custody spread across
  independent parties (deploy-and-operate guide above).

The 13 September record named relinquishment as the intended end state. This policy
changes that: the end state is an authority held by independent parties under published
rules (see *Where control goes*), because a registry meant to last decades has to survive
network upgrades.

## Who holds it

**At launch:** one signing key, as midnight-js 4.x supports only one
(`deployContract` and `replaceAuthority` take a single key). It exists only on paper:
two copies, one held by each founder (Hunter Roberts, Makoto Steiner), stored
separately and securely. Either copy alone is enough to use the authority. It is never typed into a chat, email, notes app, photo,
password manager or cloud document. The deploy tool never writes it to the deploying
computer: it holds it in memory for the deploy and drops it at the end, and finishing an
interrupted deploy or retiring asks for it from paper again (round D, 4 October 2026;
before that, a "removed" key could stay readable in the local store's files).

**Next (pending, not done yet):** a committee of three keys with a threshold of two, one held by each founder
and one by an independent party named publicly when chosen. The Midnight ledger supports
this (`ContractMaintenanceAuthority(committee, threshold)`). midnight-js does not yet, so
it needs our own maintenance code. That is built and tested as part of the move to
midnight-js 5, which has to happen before the v8 to v9 upgrade in any case, and then the
authority is replaced by the committee in one published maintenance transaction.

**Status, 14 November 2026: the committee has not been installed, and the single key is
live.** Mainnet moved to Ledger 9 on 6 November 2026 before the committee was installed.
The network still accepts the key: either paper copy alone can still change the contract, so
treat it as live. Of VeilCore's own tools, the committee tool, which exists to replace the
key, can use it on mainnet, and only with an explicit option after a dry run (and, to install
the committee, each new holder's signed confirmation). The other maintenance tools stop on a
Ledger 9 network, which is a limit of midnight-js 5 and not a protection.
Replacing the authority needs no recompile of the contract. The committee tools now build
and sign with Ledger 9 types; they have been run against Midnight's ledger code on a
computer, not yet on a node, and the local rehearsal comes first
(`docs/maintenance-committee.md`, `docs/committee-rehearsal.md`).

## How it is used

Every use of the authority:

1. Is for one of these reasons only: a network upgrade, a security fix, a correctness
   fix, or a change both founders approved in writing.
2. Is announced at least 14 days before, with the reason and the source change, except
   for an urgent security fix, which is announced as soon as it is safe and no later
   than 72 hours after.
3. Follows `docs/ops/release-checklist.md` in full: tests, adversarial review, preprod run,
   regenerated fingerprints.
4. Is published afterwards in a new revision of the deployment record: the transaction,
   the circuits changed, the fingerprints of the new build, and the authority's counter
   after it, so anyone can check the chain against the source as `join` does.

The authority's counter is public on chain. Any change shows up there and through the
indexer, whether or not we announce it. Every maintenance update raises it (adding the
remaining circuit keys after the deploy did too). Since 8 October VeilCore's verifier
checks report it with every verdict, the partner kit's `readAuthority` reads it, and a
verifier can require the value it expects (`authorityCounter`), so any later change
becomes a refusal.

**The main contract's counter on mainnet was 16 on 13 November 2026** (the 16 maintenance
transactions that added circuit keys after the deploy; nothing since). It is recorded in
`deployments/mainnet.json`, and `npm run verify:deployment` fails if the chain shows another
value. Anyone can read it with `readAuthority({ network: 'mainnet', ... })`; any maintenance
update raises it.
*Earlier note, 15 Oct 2026, kept for the record: still not read: it can't be read without a key (mainnet's indexer is reachable only through Blockfrost or GetBlock, both keyed, since Midnight's own was retired 30 Sep; the community Midnight Explorer documents no maintenance-authority view, and a third party's page would not be the chain's own word anyway). Hunter reads it, sending nothing and needing no wallet, from `bboard-cli` with his Blockfrost id in his terminal: `npm run committee -- mainnet show` (`docs/maintenance-committee.md` expects 16, from the 16 maintenance transactions after the deploy; not yet confirmed on chain).*

**Before any update that changes a verifier key on mainnet**: if the mainnet sponsor reads the
chain from endpoints of its own (not Blockfrost), it must be told about the new key first, or
it will refuse to restart once the key changes. The order is in `sponsor/README.md`, "When a
verifier key changes": a changeover entry (a window of at most 14 days, ending at most 14 days
ahead, enforced in code) and a sponsor deploy, then the update inside that window, then the
new pins before the window ends.

## If a key is lost or exposed

- **One paper copy lost or destroyed:** make a new key, replace the authority with it
  (one maintenance transaction), destroy the old copies, publish it.
- **Key exposed** (seen by someone else, photographed, typed somewhere it should not be):
  replace the authority at once, then publish what happened.
- **Both copies lost:** the contract can no longer be maintained. Records stay readable,
  and a successor contract version is deployed with a migration path. This is the
  failure the second copy and, later, the committee exist to prevent.

## Where control goes

1. Launch: one key, two founder-held paper copies.
2. With midnight-js 5 and before the ledger v9 upgrade: two-of-three committee including
   an independent holder. *Not done: the upgrade came first (6 November 2026). The committee
   is still the next step, and until it is installed the single key is live.*
3. As adoption grows: hand the committee to independent parties (for example a
   standards body, an accredited lab, or a foundation) under these same published rules.

Retirement remains possible if Midnight's network stops requiring contract maintenance
across upgrades. It is no longer planned on a date.
