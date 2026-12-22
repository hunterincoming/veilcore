# The public test site (test.veilcore.org)

The whole app on the preprod test network, for anyone to try: log a plant with a date
stamp, back it up, send it to a lab, get locked results back, prove it by link. Free: the
sponsor pays test fees.

Until 14 Oct 2026 the full test version only ran on Hunter's Mac, because reading the
preprod chain needs a Blockfrost key and a key in a web page is a key for everyone. Now the
browser reads the chain through the sponsor (`sponsor/src/indexer-relay.ts`), which holds
the key, relays reads only (mutations refused), only for the site's own origins, with a
per-address allowance and a cap on open sockets. The page carries no key, so it can be
hosted.

## Midnight's Ledger 9 fork

Mainnet moved to Ledger 9 on 6 November 2026 and preprod on 9 November 2026. The site,
sponsor and tools (midnight-js 5) read the network's protocol version and build a Ledger 9
transaction for the same Ledger 8 contract. Since 9 November the preprod sponsor needs a
9.0.1 proof server in place of the 8.1.3 one (`sponsor/README.md`). Nothing else changes for
the test site. Contract maintenance on preprod no longer works, and a contract built with
compactc 0.31.1 can no longer be deployed there (`docs/maintenance-committee.md`).

## Deploying it (Hunter's Mac)

1. Railway, `veilcore-sponsor` → Variables: `ALLOWED_ORIGINS` gets `https://test.veilcore.org`
   added (comma-separated, keep `http://localhost:4173`).
2. Redeploy the sponsor with the relay: `npm run stage -w sponsor`, then the `railway up …`
   command it prints (linked to `veilcore-sponsor`).
3. On an up-to-date checkout (`git pull`), with the Vercel token in the keychain
   (`docs/ops/deploying.md` says how to check):
   `VEILCORE_TEST_REGISTRY=https://veilcore-api-preprod-production.up.railway.app VEILCORE_TEST_SPONSOR=https://veilcore-sponsor-production.up.railway.app npm run deploy:test`
   Commit and push the release list only after the output says `The test site is live` (it is
   written only after a successful upload; if it says `NOT DEPLOYED`, stop). Best chained onto
   the command above with `&&`:
   `git add releases && git commit -m "Release list: test" && git push`

Claims (`docs/claims-screen.md`) follow the sponsor: if its `/sponsor/status` names a
`claimsAddress` (Railway variable `VEILCORE_CLAIMS_ADDRESS`), the site is built to prove on that
contract, and `deploy:test` refuses unless the claims proving keys and the k=15 and k=16
parameters are among the site's pinned proof files. No claims address at the sponsor: the site
offers no claims. There is no site
setting to forget.

Deploy the registry before the site: the site's sample custody fields (the sample details a lab sees, and what it notes on arrival) use the registry's `/transfers/:id/custody` route.

`deploy:test` refuses (`NOT DEPLOYED. …`) unless the registry and the sponsor both say
preprod, the registry's `/health` lists `sealed-records-v1`, `lab-results-v1`,
`animal-profile-v1`, `claimant-offer-v1`, `sealed-custody-v1`, `record-rev-v1`,
`license-rev-v1` and the agreement features `license-invites-v1`, `deals-v1` and
`payment-receipts-v1` (the full list is `scripts/registry-features.mjs`; if not:
deploy the registry first), the sponsor uses the practice contract, the relay answers for test.veilcore.org, and every proving
key and parameter the site pins is on https://keys.veilcore.org, byte for byte (it downloads and
checks them all; publish them once with `npm run publish:proof-files`, `docs/proof-files.md`).
The test site uses the same files as veilcore.org (the practice contract has the same keys). It makes a preview deployment (never `--prod`) and aliases it to
test.veilcore.org only. The domain is deliberately not added to the Vercel project: a
project domain would follow every production deploy of veilcore.org.

## What it is and isn't

- Test network: records can be reset and carry no evidential weight. The site says so.
- Rate limits are the sponsor's (3 transactions an hour per address on the normal settings,
  a daily fee budget). The test settings from the 12 Oct run (10 an hour) should go back to
  normal before the link is shared widely.
- veilcore.org (mainnet) is unchanged by this.
