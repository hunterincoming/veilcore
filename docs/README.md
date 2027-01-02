# VeilCore documentation

Start with [design.md](design.md). What has run where, with dates, transactions and blocks:
[where-it-stands.md](where-it-stands.md). The record format itself is specified in
[veilcore-sdk](https://github.com/hunterincoming/veilcore-sdk) (SPEC.md). Who builds and reviews
VeilCore, and how: [agent-team.md](agent-team.md).

## How it works

| Document | What it covers |
|---|---|
| [design.md](design.md) | The main contract, the verifier rules and the trust model |
| [claims-design.md](claims-design.md) | The claims contract: proving one fact about a sealed record |
| [claims-on-site.md](claims-on-site.md) | Claims on the website: the plan of 29 October 2026 |
| [claims-screen.md](claims-screen.md) | The claims screen: proving a fact from a lab certificate without showing the rest |
| [document-profile.md](document-profile.md) | Document records: sealing a permit, certificate or contract so it can be shown to have existed by a date |
| [device-only-records.md](device-only-records.md) | Documents kept on the device only: nothing typed is sent, locked or not |
| [document-chain.md](document-chain.md) | A production chain as linked document records |
| [identity-in-record.md](identity-in-record.md) | A record that names its own key |
| [animal-profile.md](animal-profile.md) | Animal records |
| [strain-profile.md](strain-profile.md) | Strain and line records: microbes, cell lines, insect lines (live on veilcore.org: a yeast strain record sealed on 26 Nov 2026, block 3626914) |
| [without-veilcore.md](without-veilcore.md) | If VeilCore disappears: what a holder can still do, and the gaps still open |
| [spec-handover.md](spec-handover.md) | Moving the spec, profiles and code to homes that aren't VeilCore |
| [simple-flow.md](simple-flow.md) | The order of steps in the web app, and why |
| [corrections.md](corrections.md) | Correcting a record without losing the original |
| [check-on-chain.md](check-on-chain.md) | How the check page looks a date up on Midnight |
| [offline.md](offline.md) | Working with no signal, and each record's own RFC 3161 timestamp |
| [bitcoin-header-check.md](bitcoin-header-check.md) | The Bitcoin stamp, checked in the browser |
| [restamp.md](restamp.md) | The evidence re-stamp: one fingerprint over signatures, withdrawals, key enrolments and timestamps, put on Bitcoin |
| [proof-files.md](proof-files.md) | The proving keys and parameters on keys.veilcore.org, and how the page checks them |
| [scan-and-labels.md](scan-and-labels.md) | Scanning instead of typing, and QR labels |
| [ask-veilcore.md](ask-veilcore.md) | Ask VeilCore, the helper on the app's pages |
| [complexity-budget.md](complexity-budget.md) | The complexity budget: per-screen limits that CI checks |
| [treaties.md](treaties.md) | Where VeilCore stands on the Nagoya Protocol, the Plant Treaty and digital sequence information (not legal advice) |
| [royalty-pay.md](royalty-pay.md) | Overdue royalties on the public check page, revoke for non-payment, and paying in a stablecoin on Cardano (off on mainnet) |
| [evidence-bundle.md](evidence-bundle.md) | The offline evidence bundle |
| [evidence-in-practice.md](evidence-in-practice.md) | Using the evidence bundle with a lawyer, examiner or buyer |
| [lab-name-checks.md](lab-name-checks.md) | Checking a lab's name before marking its key |
| [lab-signing.md](lab-signing.md) | Numbers and results a laboratory signs with its own key |
| [parentage.md](parentage.md) | A laboratory's parentage result (ICAR 2023) and what the site proves from it |
| [lab-domain-keys.md](lab-domain-keys.md) | A lab listing its key on its own website |
| [lab-key-on-website.md](lab-key-on-website.md) | Design note: why the lab's key on its website is built the way it is |
| [lab-identity-levels.md](lab-identity-levels.md) | A lab key's identity level, and the words a page uses for each |
| [lab-plan.md](lab-plan.md) | Design, not built: a paid lab plan that doesn't learn whose records are whose |
| [upgrades.md](upgrades.md) | How VeilCore changes without touching existing evidence |
| [design/hash-based-signatures.md](design/hash-based-signatures.md) | Design, not built: moving lab signatures to hash-based signatures (SLH-DSA) if today's are broken, and re-stamping old evidence on Bitcoin |
| [design/hybrid-encryption.md](design/hybrid-encryption.md) | Design, not built: adding ML-KEM beside X25519 for lab reports, deal messages, registry backups and exit bundles, so copies taken today can't be opened later |
| [design/sign-offs-and-approvals.md](design/sign-offs-and-approvals.md) | Design, not built: named sign-offs, review and approval, an auditor's history and a validation write-up, so an organisation can use its records under GACP and EU GMP documentation rules |
| [privacy-and-data-terms.md](privacy-and-data-terms.md) | Privacy and data terms (draft) |
| [who-could-make-you-show-a-record.md](who-could-make-you-show-a-record.md) | Plain help: who could make you show a record, what deleting does, keeping sensitive records apart |
| [passkey-backup.md](passkey-backup.md) | The passkey copy of a backup, for a lost phone |
| [passkey-support.md](passkey-support.md) | Which devices and browsers have passkeys that can lock data |

## Licenses and royalties

| Document | What it covers |
|---|---|
| [agreements-live.md](agreements-live.md) | Licenses on chain: royalties, payments, offspring royalties, handing a license on, lenders |
| [agreements-test-run.md](agreements-test-run.md) | The full run on the test network before licenses went live on veilcore.org |

## The deployed contracts

| Document | What it covers |
|---|---|
| [deployment-record-revision-4.md](deployment-record-revision-4.md) | The deployment record filed with Midnight, with the mainnet addresses and transactions |
| [deployment-record-revision-5.md](deployment-record-revision-5.md) | Revision 5: contract version 2 on mainnet (team testing; not yet independently reviewed; not for your records) |
| [fingerprints.md](fingerprints.md) | SHA-256 of every compiled artefact, to compare with your own build |
| [fingerprints-v2.md](fingerprints-v2.md) | The same for contract version 2 |
| [reproduce-build.md](reproduce-build.md) | Check the deployed contracts against the source: read the keys from the chain, or rebuild and compare |
| [contract-v2.md](contract-v2.md) | Contract version 2: the design, what changed from version 1 and why, and the conditions before anyone's records go on it |
| [maintenance-policy.md](maintenance-policy.md) | Who holds the main contract's maintenance key, and when it may be used |
| [maintenance-committee.md](maintenance-committee.md) | The plan to move that key to three keys with two needed: one with each founder and a spare in two parts |
| [committee-wording.md](committee-wording.md) | Who can change the contract: the words to use after the handover, and what must not be claimed |
| [notices/contract-v2-handover.md](notices/contract-v2-handover.md) | The 14-day notice of version 2's handover, published 1 January 2027 (the change is not made yet) |
| [notices/template-key-replacement.md](notices/template-key-replacement.md) | Template for the notice if a key or the spare ever has to be replaced |
| [key-checks.md](key-checks.md) | The yearly check of the keys, each January: the dated record |
| [runbooks/deploy-v2.md](runbooks/deploy-v2.md) | Runbook: how contract version 2 was deployed (team only) |
| [runbooks/two-of-three.md](runbooks/two-of-three.md) | Runbook, not yet run on mainnet: handing version 2 to two of three keys, and retiring version 1's key |
| [committee-rehearsal.md](committee-rehearsal.md) | Rehearsing the three keys with throwaway keys: one command on Midnight's ledger code, and the full run on a local network |
| [mainnet-completeness.md](mainnet-completeness.md) | Historical: what was required before mainnet (kept as written; README has current status) |

## Reviews and test runs

These are our own adversarial reviews (most of them by AI reviewers we directed) and run records.
None is an audit, and no outside audit has taken place.

| Document | What it covers |
|---|---|
| [audit/README.md](audit/README.md) | Not an audit report: the pack we prepared for a future outside reviewer of contract version 1 (scope, build steps, our own attack rounds). Predates contract version 2 |
| [SECURITY-REVIEW.md](SECURITY-REVIEW.md) | Scope for an outside security review of licenses and royalties |
| [security-pass-30sep.md](security-pass-30sep.md) | Attack rounds 1 to 12 on both contracts |
| [log/](log/) | Dated run records: preprod smoke tests, the no-wallet preprod run, the paper-key practice run, partner kit check, round D, the 3 October self-review (not an audit), two lockfile change logs |
| [no-wallet-run-12oct.md](no-wallet-run-12oct.md) | No-wallet run on preprod, 12 October 2026 |
| [bitcoin-stamp-check-11oct.md](bitcoin-stamp-check-11oct.md) | Check of the first mainnet batch's Bitcoin timestamp |
| [lab-mainnet-test.md](lab-mainnet-test.md) | Lab signing on mainnet: the 18 November 2026 runs, and the 21 November 2026 runs (CSV signing, a second breeder adding a lab's result, parentage) |

## For partners

| Document | What it covers |
|---|---|
| [PARTNERS.md](PARTNERS.md) | Calling VeilCore's contracts from your own systems (`@veilcore/contracts`) |
| [partners/require-a-record.md](partners/require-a-record.md) | Asking suppliers for a VeilCore record |
| [INTAKE.md](INTAKE.md) | Labs and nurseries: a sender records a sample from your own intake page |
| [PAYMENT-PARTNERS.md](PAYMENT-PARTNERS.md) | Wallets and payment companies: paying royalties for VeilCore users |
| [partners/lenders.md](partners/lenders.md) | Lenders: checking a breeder's royalty history, recording a claim on a record, who can change the contract today |
| [partners/licensors.md](partners/licensors.md) | Licensors: the licensor kit's spec (design, not built), the evidence clause for local counsel |
| [MANAGED.md](MANAGED.md) | VeilCore-run: VeilCore operates on chain for a partner |
| [legal/](legal/) | Drafts for a lawyer to review, with two sample statement templates for courts (the registry operator's certification, and a Japanese 陳述書); not legal advice |
| [legal/lawful-requests.md](legal/lawful-requests.md) | Lawful requests, takedowns and litigation holds: what VeilCore holds and can hand over (draft) |
| [legal/token-and-custody-facts.md](legal/token-and-custody-facts.md) | No token, no user funds, how royalties flow, the fee sponsor and the maintenance key (draft) |

## Running VeilCore

| Document | What it covers |
|---|---|
| [ops/runbook.md](ops/runbook.md) | Running the CLI: rehearsal, smoke test, mainnet deploy |
| [ops/deploying.md](ops/deploying.md) | Deploying the web app: the three deploy commands and release manifests |
| [ops/release-checklist.md](ops/release-checklist.md) | Before every release |
| [ops/incident-response.md](ops/incident-response.md) | What happens after a security report, and past exposures |
| [ops/outages.md](ops/outages.md) | When something is down (outages, not attacks) |
| [ops/reliability.md](ops/reliability.md) | Staying up: the setup checklist and rules |
| [ops/own-midnight-endpoints.md](ops/own-midnight-endpoints.md) | Plan, nothing deployed: getting off Blockfrost before it closes, the routes in order, the dates, and what still works if Midnight access stops |
| [runbooks/backup-restore-drill.md](runbooks/backup-restore-drill.md) | The backup restore drill |
| [ops/mainnet-day-site.md](ops/mainnet-day-site.md) | Publishing the website in mainnet mode |
| [mainnet-sponsor.md](mainnet-sponsor.md) | The fee service that pays network fees for the browser |
| [ops/filing-revision-4.md](ops/filing-revision-4.md) | How deployment record revision 4 was filed |
| [test-site.md](test-site.md) | The public test site, test.veilcore.org |
| [SELF-HOSTING.md](SELF-HOSTING.md) | Running your own copy: registry, fee sponsor, relay and site, every setting, test network first |
| [translations/README.md](translations/README.md) | How translations are made and signed off |
| [i18n-glossary.md](i18n-glossary.md) | One word per idea in each language, with the source for each |

## Working notes

Kept for the team; a visitor does not need them.

| Document | What it covers |
|---|---|
| [screenshots.md](screenshots.md) | Taking page screenshots to compare a change by eye |
| [home-redesign-parity.md](home-redesign-parity.md) | The 18 November 2026 home page redesign: what moved where |
| [demo-script.md](demo-script.md) | A 60-second script for showing Ask VeilCore on the test site |
