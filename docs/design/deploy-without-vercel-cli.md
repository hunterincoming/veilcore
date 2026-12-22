# Deploying without the Vercel CLI

## Status (3 December 2026): done

The API upload deployed test.veilcore.org (release `0825e32`) and then veilcore.org (release
`79951a6`) on 3 December 2026. The clean-up that followed made it the only way to upload:
the `VEILCORE_DEPLOY_VIA` switch and the CLI path are gone, `tools/vercel` (the pinned CLI, its
lockfile and its scan exceptions) is deleted, and `npm run publish:proof-files`, the one other
script that ran the CLI, uses the same upload. The commands are the ones in
[`docs/ops/deploying.md`](../ops/deploying.md) and [`docs/test-site.md`](../test-site.md), with
no switch in front. The rest of this page is the design as it was written before the switch
was tried; where it says "today" or "the CLI", it means before 3 December 2026.

## In short

`npm run deploy:mainnet` and `npm run deploy:test` upload the built site with Vercel's own
command-line tool, pinned in `tools/vercel`. That tool brings eight packages with known
vulnerabilities (about 30 open Dependabot alerts, most of them node-tar). No release of the
tool fixes them, so they are excepted in `tools/vercel/osv-scanner.toml` until 15 February 2027.

The fix at the source is to stop using the tool. The upload is four plain web requests to
Vercel: send the files, create the deployment, wait until it is ready, point the addresses at
it. `scripts/vercel-api-deploy.mjs` makes those requests itself, with nothing installed
(Node's own `fetch` and `crypto`).

For now it sits behind a switch, `VEILCORE_DEPLOY_VIA=api`. Without the switch nothing
changes. Once it has deployed test.veilcore.org and then veilcore.org successfully, the next
pull request makes it the default and deletes `tools/vercel` and its scan exceptions. The command stays the
same: `npm run deploy:mainnet`.

What the maintainer has to do once: save a Vercel token in the Mac's keychain (one command,
below). Today the CLI can also fall back to its own login; the API path can't.

## What the CLI does today, exactly

Read from the deploy scripts and from the source of the pinned CLI (vercel 62.2.0,
`dist/chunks/chunk-AKPQWZIP.js`, the bundled `@vercel/client`):

1. `vercel deploy --prebuilt [--prod]` lists every file under `.vercel/output`, and nothing
   else. With `--prebuilt` its ignore list is `*` except `/.vercel/output/**`. Each file is
   named relative to the repo root (`.vercel/output/static/index.html`) and carries its SHA-1,
   size and file mode.
2. It sends `POST /v13/deployments?teamId=…&prebuilt=1` with `name`, `project`, `target`
   (`production` with `--prod`, left out for a preview) and the file list (`{file, sha, size, mode}`).
3. Vercel answers `400` with `error.code = "missing_files"` and `error.missing`: the SHA-1s it
   has not seen before. The CLI uploads each one with `POST /v2/files` (body = the bytes,
   headers `x-now-digest: <sha1>` and `x-now-size`), then sends step 2 again.
4. It polls `GET /v13/deployments/{id}` until `readyState` is `READY`.
5. `vercel alias set <url> veilcore.org` (and `www.veilcore.org`) is `POST
   /now/deployments/{id}/aliases` with `{alias}`. That is the older path of the documented
   `POST /v2/deployments/{id}/aliases`.

The site is static only. `.vercel/output` holds `config.json` (written by
`scripts/vercel-config.mjs`: headers, routes, Build Output API version 3) and `static/` (the
build). There is no `functions/` folder (`.vercelignore` keeps the API code out), so nothing
else needs mapping.

## The design

`scripts/vercel-api-deploy.mjs`, one file with no dependencies:

| Step | Request | Notes |
|---|---|---|
| Read the project | `.vercel/project.json` | `projectId`, and `orgId` as `teamId` when it starts with `team_`. The CLI wrote this file on the Mac the first time it deployed. |
| List the files | none | Everything under `.vercel/output`, named and hashed as the CLI does. Refuses a missing `config.json`, a version other than 3, a `functions/` folder, a symbolic link, or no `static/index.html`. |
| Note where each address points now | `GET /v4/aliases/{address}` | What a failed step puts back. |
| Create | `POST /v13/deployments?prebuilt=1&skipAutoDetectionConfirmation=1&teamId=…` | `target: "production"` for mainnet, left out for the test site (a preview, as today). `meta` records the commit. |
| Upload what is missing | `POST /v2/files` | Only the SHA-1s Vercel names in `missing_files`, 8 at a time. Each file is hashed again just before it is sent. Asking for a SHA-1 that is not in the build stops everything. |
| Create again | same as above | |
| Wait | `GET /v13/deployments/{id}` every 2 s | Until `READY`, then until Vercel has finished pointing its own addresses (`aliasAssigned` or `aliasError`, as the CLI waits; for the test site's preview also `readySubstate: STAGED`; at most 2 more minutes). `READY` alone does not mean production serves it: a production deployment moves the project's domains by itself a moment later, and that must not land after a put-back. Stops on `ERROR`, `CANCELED` or `BLOCKED`. Not ready after 10 minutes: it is cancelled (`PATCH /v12/deployments/{id}/cancel`), so it can't go live later. No address is touched. |
| Point the addresses | `POST /v2/deployments/{id}/aliases` `{alias}` | veilcore.org, then www.veilcore.org (mainnet), or test.veilcore.org (test). |
| Check each address | `GET /v4/aliases/{address}` | It must name the new deployment and must not be a redirect. www has to serve the app itself: [`docs/ops/deploying.md`](../ops/deploying.md), "www.veilcore.org stays as it is". |

All requests go to `https://api.vercel.com`. The address is fixed in the code, so no setting
can send the token anywhere else. A network error, `429` or `5xx` is tried up to three times;
any other `4xx` stops the run with Vercel's error code and message.

### Everything before the upload is unchanged

The switch only replaces the CLI lines at the end of each script. These all still run first,
in the same order:

- **CI gate** (`scripts/deploy-gate.mjs`): on `origin/main` for mainnet, nothing uncommitted
  or untracked, CI's Node and npm, GitHub says CI passed for the commit.
- **Contracts package** check, **mainnet pins**, the **registry** address check.
- **Licenses** need the sponsor. The **two-record** claims check against the sponsor.
- **Proof files** on keys.veilcore.org, every pinned one byte for byte. The build must not
  contain `keys/` or `params/`.
- **Sponsor** `/sponsor/status`: mainnet, the pinned contract, synced, anchoring on,
  agreements when licenses are on, the claims contract. The **relay** answers for
  veilcore.org.
- `site-mainnet-preflight`, the build, `vercel-config.mjs`, then the **release list**
  (`scripts/release-manifest.mjs`), built before upload as today; its copy in `releases/` is
  written only after the upload has succeeded (22 Dec 2026).
- After it: `bboard-ui/dist` removed. Committing `releases/` is still the maintainer's
  next step, only after the output says `veilcore.org is live`, best chained with `&&`.

The switch is read right after the CI gate, so a typo (`VEILCORE_DEPLOY_VIA=apl`) stops the
run in seconds, not after a ten-minute build. With the switch on, the script never runs `npm
ci` in `tools/vercel`, so the CLI and its dependencies are not even installed.

### The token

Same source as today, `scripts/vercel-token.mjs`: `VERCEL_TOKEN` if set, otherwise the
keychain item `veilcore-vercel-token`. It is read once, after the build, and kept in one
variable. It goes only into the `Authorization` header to api.vercel.com. It is never printed,
never in an error message (the tests check this), and never in a file. On mainnet it is never in
the build's environment. On the test site, a `VERCEL_TOKEN` exported in the shell is in the
build's environment, as it is with the CLI today; the keychain avoids that.

One difference: today, if neither is there, the CLI falls back to its own login
(`~/Library/Application Support/com.vercel.cli/auth.json`). The API path does not read that
file on purpose. It holds the CLI's short-lived OAuth login and refresh token, and refreshing
it means rebuilding the CLI's login. That is the kind of thing that breaks quietly; it is also
why "Not authorized" kept coming back. A token you make yourself, with an expiry date you
choose, is simpler and is what Vercel's REST API docs use.

A second, smaller difference: on mainnet today the script removes `VERCEL_TOKEN` from the
environment before it reads the token, so only the keychain item works there. The API path
reads it from the shell's environment, so `read -s VERCEL_TOKEN; export VERCEL_TOKEN` works
for a single run on both. The keychain is still the recommended way.

### Why not Vercel's SDK (`@vercel/sdk`) or `@vercel/client`

Either one would be a new dependency tree to scan and pin, which is the problem this removes.
The upload uses six endpoints; the script is about 320 lines, comments included.

## What changes for the maintainer

Once, before the first API deploy:

1. Vercel → Account Settings → Tokens → Create. Scope: the VeilCore team. Expiry: 90 days or
   a year, your choice. Copy it.
2. In Terminal: `security add-generic-password -a veilcore -s veilcore-vercel-token -w`. It
   asks for the token. Paste and press Enter. Nothing goes into a file or the shell history.
   (If an item is already there, add `-U` to replace it.)

Then the deploy is the same command with the switch in front:

```bash
VEILCORE_DEPLOY_VIA=api \
VITE_INDEXER_RELAY_URL=https://veilcore-indexer-relay-production.up.railway.app/indexer \
VEILCORE_MAINNET_SPONSOR=https://veilcore-sponsor-mainnet-production.up.railway.app \
npm run deploy:mainnet
```

Once it is the default, the switch line goes away and the command is exactly what it is today.

## Risks

| Risk | What happens | What covers it |
|---|---|---|
| Vercel changes the API | A request fails with a `4xx` | The run stops with Vercel's error code before any address moves. The endpoints are versioned (`v13`, `v2`, `v4`), and the CLI depends on the same ones. Since the clean-up there is no CLI to fall back to: the fix is in `scripts/vercel-api-deploy.mjs`, and veilcore.org keeps serving the previous deployment meanwhile. |
| `prebuilt=1` is not in the public docs | Vercel builds the files instead of serving them | The CLI sends exactly this, and it is how `--prebuilt` works today. The test plan compares every served file with the release list; a build from source would fail that at once. |
| An upload stops halfway | Some files are uploaded and nothing is deployed | Uploaded files are stored by SHA-1 and reused. Run it again and only the rest is sent. |
| A file changes during the upload | Wrong bytes | Each file is hashed again just before it is sent. Vercel also checks the digest header. |
| The deployment fails or hangs | No address moves | `ERROR`, `CANCELED`, `BLOCKED` or 10 minutes stops the run; after 10 minutes it is also cancelled, so a production deployment can't go live by itself later (if cancelling fails, the message says so and names it). veilcore.org keeps serving the previous deployment. If the status check itself fails on a production deploy, the run can't know, so the first line says veilcore.org MAY HAVE CHANGED and names the deployment to cancel or roll back. |
| veilcore.org moves but www does not | The two addresses would serve different releases | Both addresses' deployments are noted before anything is created. If any address step or check fails, every address now on the new deployment is put back on its old one. The message says what is where, and if putting one back fails it names the deployment to point it at in Vercel. A production deployment can also move the project's own domains by itself (`vercel deploy --prod` did that too); the put-back covers those as well. |
| www turns into a redirect | People's records on www vanish from view | The read-back refuses a redirect and puts both back. |
| The token leaks | Someone can deploy | It only goes into one header, never into text. Use an expiring token scoped to the one team. |
| Missing `.vercel/project.json` | Doesn't know the project | It refuses with a plain message. The Mac clone has it (the CLI wrote it). Don't run `vercel link` again just for this. |

**Rollback** is unchanged from today: Vercel → Deployments → the previous production
deployment → Instant Rollback, or assign the two domains to it. For the test site, assign
test.veilcore.org to the previous preview deployment the same way.

## Test plan

Nothing here runs from anywhere but the Mac, and every step is a normal deploy the maintainer
runs. All commands are run in Terminal, in the veilcore folder, on an up-to-date `main`.

1. **Unit tests** (CI, no network): `node --test scripts/vercel-api-deploy.test.mjs`, against a
   stand-in for Vercel. They cover file naming and hashing, uploading only what is missing,
   production vs preview, `teamId`, wait-until-ready and wait-until-Vercel-has-pointed, both
   addresses moved and read back, the put-back when www fails or turns out to be a redirect, a
   failed deployment never pointed at, a stuck one cancelled, 5xx tried again, 4xx not, and the
   token in no message or URL.
2. **The token, once.** Check whether it is already saved:
   `security find-generic-password -s veilcore-vercel-token >/dev/null && echo saved || echo missing`.
   If it says `missing`, make one (Vercel → Account Settings → Tokens → Create, scope: the
   VeilCore team) and save it with
   `security add-generic-password -a veilcore -s veilcore-vercel-token -w` (it asks for the
   token; paste it and press Enter).
3. **test.veilcore.org, API.**
   `git checkout main && git pull`, then
   `VEILCORE_DEPLOY_VIA=api VEILCORE_TEST_REGISTRY=https://veilcore-api-preprod-production.up.railway.app VEILCORE_TEST_SPONSOR=https://veilcore-sponsor-production.up.railway.app npm run deploy:test`.
   Then:
   - `npm run check:site -- https://test.veilcore.org` passes: every file served matches the
     release list for this commit byte for byte, every page address works, and the headers
     match. This is the same check the CLI's deployments pass, so it is the comparison.
   - In Vercel → Deployments, the new one took seconds with no build step, like the CLI's
     prebuilt deployments. A long one with a build log means Vercel built from source; stop
     and use the CLI.
   - Open test.veilcore.org in a browser, seal a test record, check it.
   - Then, only after the output says `The test site is live`, commit the test site's release
     list and push, as after every test deploy (the next deploy refuses while it is untracked;
     the list is written only after a successful upload), best chained onto the deploy with `&&`:
     `git add releases && git commit -m "Release list: test" && git push`
4. **veilcore.org, API.** Only after step 3 passed, the mainnet command with the switch
   (above). Then:
   - `npm run check:site -- https://veilcore.org` and
     `npm run check:site -- https://www.veilcore.org`: both pass against the same release list.
   - Vercel → Domains: both addresses on the new deployment, neither a redirect.
   - Only after the output says `veilcore.org is live`, commit the release list and the
     changelog the deploy updated, and push (best chained onto the deploy with `&&`):
     `git add releases CHANGELOG.md && git commit -m "Release list: mainnet" && git push`
5. **If step 3 or 4 fails** (the deploy prints `NOT DEPLOYED`): read the lines under it. If any
   says `COULD NOT`, do what that line says in Vercel first. (Since 22 Dec 2026 a failed deploy
   writes no release list; only an older leftover needs removing, or the next run is refused for
   an untracked file.) To remove one:
   `rm releases/preprod/$(git rev-parse HEAD).json` (test site) or
   `rm releases/mainnet/$(git rev-parse HEAD).json` (veilcore.org), and run the same command
   without `VEILCORE_DEPLOY_VIA=api` at the front. The CLI deploys as before.
6. **Then the clean-up PR**: make `api` the default, remove the CLI path, delete
   `tools/vercel/` (lockfile, pin and `osv-scanner.toml`), update `docs/ops/deploying.md` and
   the Scan exceptions in `docs/mainnet-completeness.md`. The Dependabot alerts close when
   the lockfile is gone. (Done, with two additions: `publish:proof-files` moved to the same
   upload, finding its project by name instead of linking a folder with the CLI; and the test
   site's build, like mainnet's, no longer sees a `VERCEL_TOKEN` exported in the shell.)

## Sources

- Vercel REST API, Upload deployment files, `POST /v2/files`:
  https://vercel.com/docs/rest-api/reference/endpoints/deployments/upload-deployment-files
- Create a new deployment, `POST /v13/deployments` (files by `sha`/`size`, `project`,
  `target`, `skipAutoDetectionConfirmation`):
  https://vercel.com/docs/rest-api/reference/endpoints/deployments/create-a-new-deployment
- Get a deployment, `GET /v13/deployments/{idOrUrl}` (`readyState` values; `READY` is not
  yet serving production; `aliasAssigned`, `aliasError`, `readySubstate`):
  https://vercel.com/docs/rest-api/deployments/get-a-deployment-by-id-or-url
- Cancel a deployment, `PATCH /v12/deployments/{id}/cancel`:
  https://vercel.com/docs/rest-api/deployments/cancel-a-deployment
- Assign an alias, `POST /v2/deployments/{id}/aliases`:
  https://vercel.com/docs/rest-api/aliases/assign-an-alias
- Get an alias, `GET /v4/aliases/{idOrAlias}` (`deploymentId`, `redirect`):
  https://vercel.com/docs/rest-api/aliases/get-an-alias
- How to make the SHA for an upload:
  https://vercel.com/kb/guide/how-do-i-generate-an-sha-for-uploading-a-file-to-the-vercel-api
- Build Output API (the `.vercel/output` folder) and its configuration:
  https://vercel.com/docs/build-output-api and
  https://vercel.com/docs/build-output-api/configuration
- What the CLI actually sends (`prebuilt=1`, the `missing_files` round trip, file naming,
  the ignore list for `--prebuilt`, the alias call): the pinned CLI's own code,
  `vercel@62.2.0` from `tools/vercel/package-lock.json`, read on 3 December 2026.
