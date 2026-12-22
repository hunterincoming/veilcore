// npm run deploy:mainnet — veilcore.org.
//
// The same steps the one-line script ran before (preflight, build --mode mainnet, Vercel
// config, release manifest, prebuilt production deploy, both aliases), plus two optional
// addresses:
//
//   VITE_INDEXER_RELAY_URL=https://<relay>/indexer   the read-only relay (docs/check-on-chain.md):
//                                                    the check page reads Midnight itself.
//   VEILCORE_MAINNET_SPONSOR=https://<sponsor>       the mainnet sponsor: the site sends real
//                                                    transactions (record keys, prove it by
//                                                    link, the DNA pairing date), with VeilCore
//                                                    paying the fee. Needs the relay too.
//
//   VEILCORE_MAINNET_REGISTRY=https://<registry>     the registry API the site talks to. Unset, it is
//                                                    the production registry (MAINNET_REGISTRY
//                                                    below). Anything but a plain https address
//                                                    is refused before anything is built.
//
// Before anything else it runs scripts/deploy-gate.mjs: this computer must be on origin/main,
// with nothing uncommitted, on CI's Node and npm, and GitHub must say CI passed for the commit.
//
// Without the sponsor the site is exactly what it was: nothing sent from the browser.
// With it, the deploy first checks the sponsor says mainnet, VeilCore's pinned contract and
// synced, and that the relay answers this site. Nothing is built if any of that is not so.
//
// Claims ("prove a fact", docs/claims-screen.md) are on when the sponsor pays for them:
// its /sponsor/status names a claims contract, which must be VeilCore's pinned one, and the
// claims proving keys (proveRange, proveValue, proveAttested) and the k=15 and k=16 parameters
// must be among the site's pinned proof files (proveAttested's k=13 is the main contract's too).
//
// The proving keys and parameters are not in the build (docs/proof-files.md): before building, it
// downloads every file the site pins from https://keys.veilcore.org and checks its SHA-256
// (scripts/proof-files.mjs), and refuses if any is missing or different. The build then reads
// them from there (VITE_PROOF_FILES_URL), and a build folder that still has keys/ or params/ is
// refused before upload.
//
// The upload: scripts/vercel-api-deploy.mjs sends the files straight to Vercel's REST API (no
// Vercel CLI, docs/design/deploy-without-vercel-cli.md), as a production deployment, and points
// both veilcore.org and www.veilcore.org at it.
//
// The release list (releases/mainnet/<commit>.json) is written into this checkout only once the
// upload has succeeded and both addresses point at it (releaseAfterDeploy in release-manifest.mjs).
// Before that, the manifest exists only in the site folder, which is uploaded with the site. So a
// deploy that fails (NOT DEPLOYED, or MAY HAVE CHANGED) leaves nothing in the tree to commit.
//
// The changelog (scripts/changelog-release.mjs): before building, it checks CHANGELOG.md can name
// this release, and refuses if it can't. Once veilcore.org serves the release, it names it there
// (a heading over the [Unreleased] entries, or one "carried no change" line), with the release
// list's date and commit, and prints the one command that commits both (COMMIT_COMMAND). It
// commits and pushes nothing itself.
// SPDX-License-Identifier: Apache-2.0

import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { normaliseAddress, readMainnetPins } from './mainnet-pins.mjs';
import { vercelToken } from './vercel-token.mjs';
import { deployPrebuilt, mayHaveChanged } from './vercel-api-deploy.mjs';
import { agreementsLive } from './registry-features.mjs';
import { deployGate } from './deploy-gate.mjs';
import { contractsPackageProblem } from './contracts-package.mjs';
import { PROOF_FILES_HOST, PROOF_FILES_TABLE, bigFilesInBuild, proofFilesReady } from './proof-files.mjs';
import { twoRecordClaimsOn, twoRecordProblem } from './two-record-claims.mjs';
import { CHANGELOG, COMMIT_COMMAND, changelogWithRelease, updateChangelog } from './changelog-release.mjs';
import { manifestPath } from './release-check.mjs';
import { releaseAfterDeploy } from './release-manifest.mjs';

/** The production registry: what the site talks to when VEILCORE_MAINNET_REGISTRY is unset. */
export const MAINNET_REGISTRY = 'https://veilcore-api-production.up.railway.app';

/** Both addresses serve the same deployment; www is never a redirect (docs/ops/deploying.md). */
export const MAINNET_DOMAINS = ['veilcore.org', 'www.veilcore.org'];

const fail = (msg) => {
  console.error(`\nNOT DEPLOYED. veilcore.org is unchanged. ${msg}\n`);
  process.exit(1);
};

/** An https origin from an env var, or undefined when unset. Refuses anything else. */
export const httpsOrigin = (name, value) => {
  const v = (value ?? '').trim().replace(/\/+$/, '');
  if (!v) return undefined;
  let u;
  try {
    u = new URL(v);
  } catch {
    throw new Error(`${name} is not an address.`);
  }
  if (u.protocol !== 'https:' || u.search || u.hash || u.username || u.password)
    throw new Error(`${name} must be a plain https address, like https://something.up.railway.app`);
  return v;
};

/**
 * What the sponsor's public status must say before veilcore.org sends anything through it.
 * @returns {string | undefined} the problem, or undefined when it is fine
 */
export const sponsorProblem = (status, pinned, agreements = false) => {
  if (!status || typeof status !== 'object') return 'The sponsor did not answer /sponsor/status.';
  if (String(status.network).toLowerCase() !== 'mainnet')
    return `The sponsor says it is on "${status.network}", not mainnet.`;
  if (normaliseAddress(status.contractAddress ?? '') !== pinned)
    return `The sponsor pays for contract ${status.contractAddress}, not VeilCore's ${pinned}.`;
  if (status.synced !== true)
    return 'The sponsor wallet is still syncing. Wait until /sponsor/status says "synced": true, then run this again.';
  // The site then says batches are anchored automatically: only true with the job on.
  if (status.anchorer?.enabled !== true)
    return 'The sponsor\'s anchoring job is off. Set REGISTRY_URL and REGISTRY_OPERATOR_TOKEN on it (Railway), wait for the redeploy, then run this again.';
  // Licenses on (AGREEMENTS_LIVE): the sponsor must pay for the agreement calls, or every
  // license a visitor starts would be refused at the first step. It says so only when its own
  // MAINNET_AGREEMENTS is on (sponsor/src/policy.ts), so this also catches a sponsor still
  // running the code from before the switch.
  if (agreements && status.agreements !== true)
    return 'Licenses are switched on in the site, but the sponsor does not pay for license transactions yet. Deploy the sponsor from this same commit first (Railway), wait until its /sponsor/status says "agreements": true, then run this again.';
  return undefined;
};

const CLAIMS_KEYS = ['proveRange', 'proveValue', 'proveAttested'].map((c) => `keys/${c}.prover`);
const CLAIMS_PARAMS = ['params/bls_midnight_2p15', 'params/bls_midnight_2p16'];

/**
 * Whether veilcore.org offers claims, from the sponsor's /sponsor/status: only when the sponsor
 * pays for a claims contract, only when that is VeilCore's pinned one, and only with the
 * claims proving keys and parameters among the site's pinned proof files (`pinned(path)`; the
 * deploy checks separately that every pinned file is published).
 * @returns {{ ok: true, address: string, line: string } | { ok: false, problem: string }}
 */
export const mainnetClaims = (status, pinnedClaims, pinned) => {
  const raw = status?.claimsAddress;
  if (raw === undefined || raw === null || raw === '')
    return { ok: true, address: '', line: 'Claims: off (the sponsor names no claims contract).' };
  const address = normaliseAddress(String(raw));
  if (!pinnedClaims) return { ok: false, problem: 'The sponsor pays for claims, but no claims contract is pinned (api/src/deploy-guard.ts).' };
  if (address !== pinnedClaims)
    return { ok: false, problem: `The sponsor pays for claims on ${raw}, not VeilCore's claims contract ${pinnedClaims}.` };
  const keys = CLAIMS_KEYS.filter((f) => !pinned(f));
  if (keys.length)
    return {
      ok: false,
      problem: `The sponsor pays for claims but the claims proving keys are not among the site's proof files (${keys.join(', ')} in ${PROOF_FILES_TABLE}).`,
    };
  const params = CLAIMS_PARAMS.filter((f) => !pinned(f));
  if (params.length)
    return {
      ok: false,
      problem: `Claims need the k=15 and k=16 parameters among the site's proof files (${params.join(', ')} in ${PROOF_FILES_TABLE}).`,
    };
  return { ok: true, address, line: `Claims: on, claims contract ${address}.` };
};

/** The registry address for the build: VEILCORE_MAINNET_REGISTRY, or the production one. Throws a plain problem. */
export const registryAddress = (value) => httpsOrigin('VEILCORE_MAINNET_REGISTRY', value) ?? MAINNET_REGISTRY;

/**
 * After the upload: name the release in CHANGELOG.md, from its release list in `repoRoot`, and
 * say what to commit. Never throws: veilcore.org is live by then, so a problem is printed with
 * what to do by hand.
 * @returns {string[]} the lines to print
 */
export const changelogAfterDeploy = (o) => changelogResult(o).lines;

/**
 * As changelogAfterDeploy, and whether the changelog was named (`ok`). The deploy exits 1 when it
 * was not (the site is still live, and it says so), so a chained commit
 * never pushes a release list without its changelog entry.
 * @returns {{ lines: string[], ok: boolean }}
 */
export const changelogResult = ({ commit, repoRoot = process.cwd(), update = updateChangelog, deployCommand }) => {
  const out = [];
  let ok = true;
  try {
    const list = JSON.parse(readFileSync(`${repoRoot}/${manifestPath('mainnet', commit)}`, 'utf8'));
    if (list.commit !== commit) throw new Error(`${manifestPath('mainnet', commit)} is for commit ${list.commit}, not ${commit}.`);
    const r = update({ repoRoot, commit, date: list.date });
    if (r.change === 'heading') out.push(`${CHANGELOG}: added the release's heading over the [Unreleased] entries:`, `  ${r.line}`);
    else if (r.change === 'no-change-line') out.push(`${CHANGELOG}: [Unreleased] was empty, so added to the newest release's section:`, `  ${r.line}`);
    else if (r.change === 'date-updated') out.push(`${CHANGELOG}: ${r.line}.`);
    else out.push(`${CHANGELOG}: unchanged, ${r.line}.`);
  } catch (e) {
    ok = false;
    out.push(
      `${CHANGELOG} WAS NOT UPDATED (veilcore.org is live all the same). ${e instanceof Error ? e.message : String(e)}`,
      `Name release \`${commit.slice(0, 7)}\` in ${CHANGELOG} by hand (its header says how) before committing, or every pull request fails the changelog check.`,
    );
  }
  out.push(
    '',
    'Now commit the release list and the changelog together, and push (both files, in one commit):',
    '',
    `  ${COMMIT_COMMAND}`,
    '',
    `Leave ${CHANGELOG} out and every pull request fails the changelog check, and the next deploy is refused for an uncommitted file.`,
  );
  // One line, so the commit can only run when the deploy before it succeeded.
  if (deployCommand)
    out.push('', 'Next time, run the deploy and the commit as one line, so the commit only runs if the deploy succeeded:', '', `  ${deployCommand} && ${COMMIT_COMMAND}`);
  return { lines: out, ok };
};

/** One value for a shell line: single-quoted, so nothing in it is read as a command. */
export const shellQuote = (v) => `'${String(v).replace(/'/g, `'\\''`)}'`;

/**
 * The deploy command of this run, as one line to chain the commit after: the public addresses it
 * used, each checked as a plain https address and single-quoted. Undefined when an address is not
 * one (the line is then left out; the commit command is still printed).
 */
export const deployOneLiner = ({ relay, sponsor }) => {
  try {
    const parts = [];
    const r = httpsOrigin('VITE_INDEXER_RELAY_URL', relay);
    const s = httpsOrigin('VEILCORE_MAINNET_SPONSOR', sponsor);
    if (r) parts.push(`VITE_INDEXER_RELAY_URL=${shellQuote(r)}`);
    if (s) parts.push(`VEILCORE_MAINNET_SPONSOR=${shellQuote(s)}`);
    return [...parts, 'npm run deploy:mainnet'].join(' ');
  } catch {
    return undefined;
  }
};

const getJson = async (url) => {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(20_000) });
    return r.ok ? await r.json() : undefined;
  } catch {
    return undefined;
  }
};

/** The build's chain settings, from the two optional addresses. Throws a plain problem. */
export const chainEnv = (relayUrl, sponsor, pinned) => {
  if (!sponsor)
    return {
      VITE_REAL_CHAIN: '',
      VITE_SPONSOR_URL: '',
      VITE_REAL_CHAIN_CONTRACT_ADDRESS: '',
      VITE_INDEXER_URL: '',
      VITE_INDEXER_WS_URL: '',
    };
  if (!relayUrl)
    throw new Error('VEILCORE_MAINNET_SPONSOR needs VITE_INDEXER_RELAY_URL too: the browser reads Midnight through the relay.');
  const relay = new URL(relayUrl);
  return {
    VITE_REAL_CHAIN: '1',
    VITE_SPONSOR_URL: sponsor,
    VITE_REAL_CHAIN_CONTRACT_ADDRESS: pinned,
    VITE_INDEXER_URL: relay.href.replace(/\/+$/, ''),
    VITE_INDEXER_WS_URL: `wss://${relay.host}${relay.pathname.replace(/\/+$/, '')}/ws`,
  };
};

const main = async () => {
  const gate = await deployGate({ requireMain: true, argv: process.argv.slice(2), command: 'npm run deploy:mainnet' });
  if (gate.problems.length) fail(gate.problems.join('\n'));
  for (const n of gate.notes) console.log(n);
  const pins = readMainnetPins();
  if (!pins.ok) fail(pins.problem);
  const pkgProblem = contractsPackageProblem();
  if (pkgProblem) fail(pkgProblem);
  let relay;
  let sponsor;
  let chain;
  let registry;
  try {
    registry = registryAddress(process.env.VEILCORE_MAINNET_REGISTRY);
    relay = process.env.VITE_INDEXER_RELAY_URL?.trim() || undefined;
    sponsor = httpsOrigin('VEILCORE_MAINNET_SPONSOR', process.env.VEILCORE_MAINNET_SPONSOR);
    chain = chainEnv(relay, sponsor, pins.veilcore);
  } catch (e) {
    fail(e.message);
  }
  if (registry !== MAINNET_REGISTRY) console.log(`Registry: ${registry} (from VEILCORE_MAINNET_REGISTRY).`);

  // Licenses happen in the visitor's browser, through the sponsor: switched on with no sponsor,
  // the site would offer them and send nothing.
  const live = await agreementsLive();
  if (live && !sponsor)
    fail('Licenses are switched on (AGREEMENTS_LIVE), and they need the sponsor: set VEILCORE_MAINNET_SPONSOR and VITE_INDEXER_RELAY_URL, then run this again.');
  // The two-record claims (TWO_RECORD_CLAIMS_SPONSORED): only against a sponsor that lists both (two-record-claims.mjs).
  let twoRecord = true;
  try {
    twoRecord = twoRecordClaimsOn();
  } catch (e) {
    fail(e.message);
  }
  if (twoRecord && !sponsor) fail(twoRecordProblem(true, undefined, () => true));

  // The proving keys and parameters, from VeilCore's proof file host: every pinned file there,
  // byte for byte, or nothing is built (it downloads them all, over 135 MB).
  console.log(`Checking the proof files on ${PROOF_FILES_HOST}…`);
  const proof = await proofFilesReady();
  if (!proof.ok) fail(proof.problem);
  console.log(proof.line);

  // The changelog must be able to name this release once it is live (scripts/changelog-release.mjs).
  const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  try {
    changelogWithRelease(readFileSync(CHANGELOG, 'utf8'), { commit: head, date: new Date().toISOString() });
  } catch (e) {
    fail(e.message);
  }
  const pinned = (f) => Object.hasOwn(proof.files, f);

  // Always set, so an address left in this shell never reaches the build.
  let claimsAddress = '';
  if (sponsor) {
    const status = await getJson(`${sponsor}/sponsor/status`);
    const problem = sponsorProblem(status, pins.veilcore, live);
    if (problem) fail(problem);
    const claims = mainnetClaims(status, pins.claims, pinned);
    if (!claims.ok) fail(claims.problem);
    claimsAddress = claims.address;
    console.log(claims.line);
    const twoProblem = twoRecordProblem(twoRecord, status, pinned);
    if (twoProblem) fail(twoProblem);
    if (twoRecord) console.log('Two-record claims: on, and the sponsor pays for both.');
    const probe = await fetch(chain.VITE_INDEXER_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', origin: 'https://veilcore.org' },
      // The exact shape Midnight's indexer client (Apollo Client 4) sends, as deploy-test-site.mjs does.
      body: JSON.stringify({
        operationName: 'Probe',
        variables: {},
        query: 'query Probe { block { height } }',
        extensions: { clientLibrary: { name: '@apollo/client', version: '4.2.3' } },
      }),
    }).catch(() => undefined);
    if (!probe?.ok) fail(`The relay at ${chain.VITE_INDEXER_URL} did not answer for veilcore.org. Check its /health first.`);
    console.log(`Sponsor ${sponsor}: mainnet, VeilCore's contract, synced. The site will send real transactions.`);
  } else {
    console.log('No VEILCORE_MAINNET_SPONSOR: the site sends no transactions (as before).');
  }

  const env = {
    ...process.env,
    // Both, so the preflight, the build and the page's connect-src (scripts/vercel-config.mjs)
    // all use this one address, whatever was left in this shell.
    VITE_API_BASE: registry,
    VEILCORE_API_ORIGIN: registry,
    ...chain,
    VITE_NETWORK_ID: 'mainnet',
    VITE_REAL_CHAIN_CLAIMS_ADDRESS: claimsAddress,
    // The checked proof files (above): the page reads them from there, and allows that address.
    VITE_PROOF_FILES_URL: PROOF_FILES_HOST,
  };
  delete env.VERCEL_TOKEN;
  const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: 'inherit', env, ...opts });

  run('node', ['scripts/site-mainnet-preflight.mjs']);
  run('npm', ['run', 'build:mainnet'], { cwd: 'bboard-ui' });
  rmSync('.vercel/output', { recursive: true, force: true });
  mkdirSync('.vercel/output/static', { recursive: true });
  cpSync('bboard-ui/dist', '.vercel/output/static', { recursive: true });
  const big = bigFilesInBuild('.vercel/output/static');
  if (big.length)
    fail(`The build still has ${big.map((d) => `${d}/`).join(' and ')} in it; those files are served from ${PROOF_FILES_HOST}, not stored with every deploy.`);
  run('node', ['scripts/vercel-config.mjs']);
  // Into the site folder only (--no-repo-copy): releases/mainnet/<commit>.json is written below,
  // after the upload has succeeded.
  run('node', ['scripts/release-manifest.mjs', 'mainnet', '.vercel/output/static', '--no-repo-copy']);
  // The token goes to the API calls only, never to the build (read here, after it).
  const commit = head;
  let copyError;
  try {
    const done = await releaseAfterDeploy({
      network: 'mainnet',
      staticDir: '.vercel/output/static',
      commit,
      deploy: async () =>
        await deployPrebuilt({
          token: vercelToken(process.env),
          production: true,
          domains: MAINNET_DOMAINS,
          meta: { veilcoreCommit: commit, veilcoreUpload: 'api' },
        }),
    });
    console.log(`Deployed ${done.result.url}`);
    copyError = done.copyError;
  } catch (e) {
    if (mayHaveChanged(e.message)) {
      console.error(
        `\nNOT DEPLOYED, and veilcore.org MAY HAVE CHANGED. Read every line below and fix what it says in Vercel. ${e.message}\n` +
          `If veilcore.org did go live, save https://veilcore.org/${manifestPath('mainnet', commit)} as ${manifestPath('mainnet', commit)} in this checkout, then commit it with the changelog by hand.\n`,
      );
      process.exit(1);
    }
    fail(e.message);
  }
  rmSync('bboard-ui/dist', { recursive: true, force: true });
  console.log('\nveilcore.org is live.\n');
  if (copyError) {
    console.log(
      `The release list was NOT written into this checkout (${copyError}). The site serves it: save https://veilcore.org/${manifestPath('mainnet', commit)} as ${manifestPath('mainnet', commit)} here.\n`,
    );
    process.exitCode = 1;
  }
  // The exact one-line form of this run, with the public addresses it used (never a token).
  const done = changelogResult({ commit, deployCommand: deployOneLiner({ relay, sponsor }) });
  for (const line of done.lines) console.log(line);
  // Exit 1 though the site is live, so a chained commit stops.
  if (!done.ok) process.exitCode = 1;
  console.log('');
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
