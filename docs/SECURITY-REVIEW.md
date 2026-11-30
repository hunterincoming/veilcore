# Security review: scope for an outside reviewer

For a security firm reviewing VeilCore's licenses and royalties. Written before they went live
on veilcore.org (8 November 2026, [agreements-live.md](agreements-live.md)). Contact: hunter@veilcore.org.

## What VeilCore is, in two lines

A breeder dates a plant record on Midnight and licenses its genetics to growers. The license,
its terms, royalty statements and payments are private between the two parties; VeilCore
records that they exist and in what state, and never holds money or reads the terms.

## In scope

The off-chain layer built in October 2026, which has had internal review only:

| Area | Code | What to attack |
|---|---|---|
| Deal channel | site `bboard-ui/src/veilcore/deal.ts`, `deal-client.ts`; registry `lineage/deals.mjs` | Ed25519 → X25519 ECDH, HKDF, AES-GCM, signatures, ordering by signed time. Can the registry or a third party read, forge, reorder, replay or splice messages between deals? |
| License invites and the 6-digit code | site `veilcore/license-invites.ts`, `components/licensing/RealLicensePanel.tsx`, `LicenseInvitePage.tsx`; registry `lineage/license-invites.mjs` | Can a registry or link-holder substitute a key without the two people's codes differing? Commit-reveal ordering. |
| Money arithmetic | site `veilcore/money.ts` | Rounding, precision, malformed decimals, percent handling. |
| Payment requests and receipts | site `veilcore/payments.ts`, `payment-partners.ts` (keys the checker names; no VeilCore list); registry `lineage/payment-receipts.mjs`; `docs/PAYMENT-PARTNERS.md` | Can a receipt be forged, replayed onto another statement, or shown as trusted when it isn't? |
| Passkey backup copy | site `veilcore/passkey-backup.ts`, `components/flow/PasskeyCopy.tsx`; registry `lineage/passkey-vault.mjs`; `docs/passkey-backup.md` | PRF → HKDF derivation, AES-GCM binding, registry rollback, overwriting someone else's copy, restore merging into an existing browser. |
| W3C credentials | site `veilcore/vc.ts`, `credentials.ts` | eddsa-jcs-2022 conformance, JCS edge cases, did:key parsing, accepting a credential not about this license or holder. |
| Sales report evidence | site `veilcore/evidence.ts` | Anything that lets a statement's report be swapped after signing. |
| Backups | site `veilcore/backup.ts` | A restored file changing keys it shouldn't; a backup marked complete when it isn't. |

## Out of scope

- The Compact contract on mainnet (`a04de0a2…2347`), because none of the above changes it and
  its source is frozen. (Its maintenance key is still live: `docs/maintenance-policy.md`.) It has
  had no audit. Its review history, so you can judge the scope for yourself: one Midnight
  developer outside the team attacked the licensing circuits of an earlier build on preprod in
  August 2026 (four findings, fixed) and made a second attacker pass on a later build in
  September 2026 (eleven findings, one a blocker; most fixed from 15 September, and the fix commits record
  what was left open). Neither pass was of
  the build that is on mainnet. Before it was deployed the contract had twelve rounds of
  adversarial review, on 30 September and 1 October 2026: round 1 was our own and rounds 2 to 12 were AI reviewers we
  directed (`docs/deployment-record-revision-4.md`, "What was found and fixed";
  `docs/security-pass-30sep.md`). If you think it belongs in scope, say so.
- Midnight itself, the proof server, wallets.
- Denial of service by volume beyond the per-client limits documented in each registry module.

## Threat model

- **The registry operator is not trusted** for secrecy or integrity of deal content, backups or
  credentials. It is trusted only to store and serve; withholding is a known, accepted limit
  (`docs/agreements-live.md`, "Known limits").
- **Each party trusts its own device** and the 6-digit code read aloud between the two of them.
- **A payment partner is trusted** only once its key is in the website's own list.
- **The website build is trusted** (served from VeilCore's Vercel deploy, pinned contract).

## Already found and fixed internally

Review rounds 1 to 3 on this layer and an attack pass on 21 October 2026 by an AI reviewer agent
that did not build it (one
High: a credential signed for terms other than the agreed ones; four Medium: passkey copies
overwriting each other, a passkey copy counting as the backup file, a malformed signed message
breaking the license page, and a delete using the wrong passkey; all fixed with tests) are in
the git history of the site's `main` and the registry's `license-invites`. A further review on
24 October 2026, also by an AI reviewer agent that did not build it, of handing a license on,
lenders' claims and the lender pack, found
one High (the breeder could approve a hand-on before the new holder had agreed to the terms)
and four smaller issues; all fixed with tests (commit `13d6afc`). The accepted limits are in
`docs/agreements-live.md`.

## How to run it

```
git clone <site repo>   # main
cd bboard-ui && npm ci && npx vitest run
git clone <registry repo>; git checkout license-invites
npm ci && npm test
```

A test-network deployment (test.veilcore.org with the preprod registry) can be provided for
live testing.
