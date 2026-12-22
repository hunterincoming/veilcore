# Deploying the web app

(Moved from the README on 23 October 2026: it is for whoever runs the site, not for a first-time reader.)

The deploy builds the site on the Mac, then uploads the finished files straight to Vercel's REST
API (`scripts/vercel-api-deploy.mjs`): nothing is built on Vercel, and the Vercel CLI is not used
or installed (it was removed on 3 December 2026, after the API upload had deployed
test.veilcore.org and veilcore.org; why and how:
[`docs/design/deploy-without-vercel-cli.md`](../design/deploy-without-vercel-cli.md)). Never run
`vercel --prod`, `npx vercel` or `vercel git connect` by hand: a bare `vercel --prod` builds from
source and has broken production before.

The upload needs a Vercel token, saved once in the Mac's keychain as `veilcore-vercel-token`
(`scripts/vercel-token.mjs`). To check it is there:
`security find-generic-password -s veilcore-vercel-token >/dev/null && echo saved || echo missing`.
If it says `missing`, or the deploy says Vercel refused the token (it expired): Vercel → Account
Settings → Tokens → Create (scope: the VeilCore team), copy it, then run
`security add-generic-password -U -a veilcore -s veilcore-vercel-token -w`, paste it and press
Enter. Nothing goes into a file or the shell history.

veilcore.org is published from the maintainer's Mac with `deploy:mainnet`, with the relay and
sponsor addresses written out in full (no `<…>` placeholders: the shell refuses them):

```bash
VITE_INDEXER_RELAY_URL=https://veilcore-indexer-relay-production.up.railway.app/indexer \
VEILCORE_MAINNET_SPONSOR=https://veilcore-sponsor-mainnet-production.up.railway.app \
npm run deploy:mainnet
```

The proving keys and parameters are not in the site's build: they are published once on
`https://keys.veilcore.org` (`npm run publish:proof-files`, [`docs/proof-files.md`](../proof-files.md)),
and `deploy:mainnet` and `deploy:test` download and check every one of them before building, and
refuse if any is missing or different. A site deploy no longer stores them on Vercel (they were
over 135 MB of every deploy, and filled the Hobby team's 10 GB).

The site talks to the production registry (`https://veilcore-api-production.up.railway.app`).
To build against another one, add `VEILCORE_MAINNET_REGISTRY=https://<registry>`; the script
refuses anything that is not a plain https address, before building anything.

The deploy points both veilcore.org and www.veilcore.org at the new deployment (a test checks it).

Once the site is live, the deploy names the release in `CHANGELOG.md` (a heading over the
`[Unreleased]` entries, or one "carried no change listed here" line when there are none;
`scripts/changelog-release.mjs`), so the pull requests after it pass the changelog check. It
checks the changelog can be updated before building, and refuses if not. The release list
(`releases/mainnet/<commit>.json`) is written into the checkout only after the upload has
succeeded, so a failed deploy leaves none. Commit the release list and the changelog together
only after the output says `veilcore.org is live`, and prefer the one-line form it prints, which
only commits if the deploy succeeded:
`<the deploy command> && git add releases CHANGELOG.md && git commit -m "Release list: mainnet" && git push`.
If it exits 1 after saying the site is live (the changelog or the list could not be written),
fix what it says before committing; if it says `NOT DEPLOYED`, stop.
More in [`docs/ops/mainnet-day-site.md`](mainnet-day-site.md) and `CLAUDE.md`,
"Deploying veilcore.org". test.veilcore.org is published with `npm run deploy:test`
([`docs/test-site.md`](../test-site.md)).

### www.veilcore.org stays as it is

www.veilcore.org must keep serving the same deployment as veilcore.org. Don't set a redirect for
it, in Vercel's Domains or in the routes the deploy writes. The app keeps records, keys and drafts in the browser's
storage, which is kept separately per address, so anyone who used www would see an empty app
after a redirect, and passkeys made on www from 25 Oct to 19 Nov 2026 (releases `8864000` to `340b7a5`) only work
there.
Search engines are handled by the canonical link on every page.

(For reference: a domain set to "Redirect to" in the project's Domains
([Vercel](https://vercel.com/docs/domains/working-with-domains/deploying-and-redirecting)) or a
host-conditioned route in `.vercel/output/config.json`
([Build Output Configuration](https://vercel.com/docs/build-output-api/configuration)) would both
be such a redirect.)

After a mainnet deploy, the next pull request adds that release's dated section to
`CHANGELOG.md`, headed like the others (the release list's date in UTC, and the first 7
characters of its commit):

```
## 30 Nov 2026: veilcore.org release `70f7bec`
```

That pull request also checks the README's status table and "Where it stands" still say what is live. A test
holds the changelog to this
(`bboard-ui/src/changelog-releases.test.ts`): once the release list is on `main`, every pull
request fails until the changelog names that release, and the failure prints the heading to add.
The deploy and the release-list push are not held up: on a push to `main` the test only warns.
A release that carried none of the changes the changelog lists gets one line there instead of a
section, with the word "release" and then its commit in backticks.

**Never run `npm run deploy:prod`.** It is the old deploy from before mainnet. It builds
veilcore.org without the sponsor and with the test-network wording. It now reads the
registry's `/.well-known/veilcore-registry` and refuses because the registry anchors on
mainnet, but don't rely on that.

Order when more than one part changed: registry, then sponsor, then site (`CLAUDE.md`).
`deploy:mainnet` and `deploy:test` refuse unless the registry's `/health` lists every feature in
`scripts/registry-features.mjs` (and, for a build that makes agreements, its `AGREEMENT_FEATURES`): a site build against a registry without one of them fails the people
who use it.

Each deploy builds a release manifest before uploading (`scripts/release-manifest.mjs`; the copy
in `releases/` is written only after a successful upload):
the SHA-256 of every file served, the security headers, the build mode, every `VITE_*` setting
and the Node and npm versions, at `releases/<network>/<commit>.json` (`prod` for
`deploy:prod`). Commit and push it with the release. Anyone can then check a live copy
(`npm run check:site -- <address>`, which also fetches every page address the app serves and a
random one, the way a browser opens a page) and rebuild the release from the code to compare
(`npm run check:rebuild -- releases/<network>/<commit>.json`; use the Node version it names).
Neither can prove a host sent everyone the same files.

