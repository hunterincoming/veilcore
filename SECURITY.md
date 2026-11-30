# VeilCore security policy

This repository holds the VeilCore contracts for Midnight, the operator tools used to
deploy and maintain them, the fee service, the registry API client and the reference web app. It began as a
fork of Midnight's example-bboard; this policy replaces the Midnight Foundation policy
that came with the fork. Vulnerabilities in VeilCore code are ours to fix, so please
report them to us, not to Midnight.

## Reporting a vulnerability

Please do not open a public issue.

- **Preferred:** GitHub private vulnerability reporting on this repository
  (Security tab → "Report a vulnerability").
- **Or email:** hunter@veilcore.org, subject starting "SECURITY".

Helpful to include: the commit or deployed contract address, what an attacker can do,
and the steps or test that show it. A failing test against `contract/src/test/` or
`bboard-cli/src/` is the fastest route to a fix.

We acknowledge within three business days and send an assessment within a further five.
We credit reporters in the fix and the deployment record unless asked not to.

## What is in scope

- `contract/src/veilcore.compact` and `contract/src/veilcore-claims.compact` as deployed
  (fingerprints: `docs/fingerprints.md`)
- Contract version 2, `contract-v2/src/veilcore.compact` and
  `contract-v2/src/veilcore-claims.compact`, as deployed on mainnet for our own testing
  (fingerprints: `docs/fingerprints-v2.md`; addresses: `deployments/mainnet.json`)
- `contract/src/verify.ts` and `contract-v2/src/verify.ts` (the off-chain checks a verifier
  relies on)
- `api/` and `bboard-cli/` (deploy, maintenance, key handling)
- `scripts/` (the deploy gate, release manifests, the site and deployment checks, the committee
  tool)
- `bboard-ui/` (the reference web app)
- `sponsor/` (the fee service that pays network fees for the browser)
- `partner-kit/` (`@veilcore/contracts`, for partners calling the contracts)

The record format and its other implementations live in
[veilcore-sdk](https://github.com/hunterincoming/veilcore-sdk) and
[veilcore-rs](https://github.com/hunterincoming/veilcore-rs), and the registry (the server
that stores locked records) in [veilcore-api](https://github.com/hunterincoming/veilcore-api);
the same contacts apply.
Bugs in Midnight itself (node, ledger, compiler, wallet, indexer) belong with Midnight:
see https://github.com/midnightntwrk.

## What happens after a report

`docs/ops/incident-response.md` sets out the steps, and `docs/maintenance-policy.md` how a
fix reaches the deployed contract.
