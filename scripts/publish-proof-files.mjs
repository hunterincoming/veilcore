// npm run publish:proof-files — put the proving keys and public parameters the site pins on
// https://keys.veilcore.org, once per contract version (docs/proof-files.md).
//
// Run on the maintainer's Mac, from origin/main, like the site deploys (scripts/deploy-gate.mjs).
// It:
//   1. reads the pins (bboard-ui/src/veilcore/chain/proof-files.json) and, if the host is already
//      up, what it holds now (its /proof-files.json);
//   2. stops with "nothing to do" when every pinned file is already there, byte for byte;
//   3. takes each pinned file from this computer (the contracts' build or `veilcore-keys fetch`,
//      and bboard-ui/public/params from fetch-params.mjs) and checks it against its pin; and
//      every file the host already holds that this checkout doesn't pin is downloaded from the
//      host and checked against its own fingerprint, so a publish never removes anything an older
//      release of the site still uses;
//   4. stages them outside the repository (~/.veilcore/proof-files-stage), so this can never
//      be confused with the site's own build;
//   5. finds the Vercel project `veilcore-proof-files` in the site's team, or creates it the
//      first time (with keys.veilcore.org on it), and refuses if it is the site's project;
//   6. makes one production deployment of the files (prebuilt: nothing is built on Vercel) and
//      points keys.veilcore.org at it, through Vercel's REST API (scripts/vercel-api-deploy.mjs,
//      the same upload as the site deploys; no Vercel CLI);
//   7. downloads every pinned file back from keys.veilcore.org and checks it.
//
// The host keeps one production deployment, replaced only when a new contract version adds
// files: so the files take their space on Vercel once, not once per site deploy.
// SPDX-License-Identifier: Apache-2.0

import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { deployGate } from './deploy-gate.mjs';
import { vercelToken } from './vercel-token.mjs';
import { fetchKeysCommand } from './contracts-package.mjs';
import { deployPrebuilt, mayHaveChanged, readProjectLink, vercelClient } from './vercel-api-deploy.mjs';
import {
  PROOF_FILES_HOST,
  PROOF_FILES_PROJECT,
  checkPublished,
  gatherLocal,
  mergedList,
  parseHostList,
  readProofFiles,
  stageHost,
} from './proof-files.mjs';

export const STAGE_DIR = join(homedir(), '.veilcore', 'proof-files-stage');
const FETCH_KEYS = fetchKeysCommand('contract/src/managed');
const FETCH_PARAMS = 'cd bboard-ui && node scripts/fetch-params.mjs && cd ..';

const fail = (msg) => {
  console.error(`\nNOT PUBLISHED. keys.veilcore.org is unchanged. ${msg}\n`);
  process.exit(1);
};

const sha256 = (b) => createHash('sha256').update(b).digest('hex');

/**
 * What the host holds now, from its /proof-files.json. A host that doesn't exist yet (no
 * answer, or 404) holds nothing; one that answers something else is refused.
 * @returns {Promise<{ ok: true, fingerprints: Record<string, string[]>, first: boolean } | { ok: false, problem: string }>}
 */
export const hostHolds = async (host, fetchImpl = fetch) => {
  let res;
  try {
    res = await fetchImpl(`${host}/proof-files.json`, { signal: AbortSignal.timeout(20_000), cache: 'no-store' });
  } catch {
    return { ok: true, fingerprints: {}, first: true };
  }
  if (res.status === 404) return { ok: true, fingerprints: {}, first: true };
  if (!res.ok) return { ok: false, problem: `${host}/proof-files.json answered ${res.status}. Look at it before publishing over it.` };
  const list = parseHostList(await res.text());
  if (!list.ok) return { ok: false, problem: `${host} answers, but ${list.problem}` };
  return { ok: true, fingerprints: list.fingerprints, first: false };
};

/**
 * The files to stage, by fingerprint: the pins from `local`, and every other fingerprint the
 * host lists, downloaded from it and checked.
 * @returns {Promise<{ ok: true, bytes: Map<string, Uint8Array> } | { ok: false, problem: string }>}
 */
export const collect = async ({ host, files, held, local, fetchImpl = fetch }) => {
  const bytes = new Map(local);
  for (const sha of Object.keys(held)) {
    if (bytes.has(sha)) continue;
    let b;
    try {
      const res = await fetchImpl(`${host}/sha256/${sha}`, { signal: AbortSignal.timeout(120_000) });
      if (res.ok) b = new Uint8Array(await res.arrayBuffer());
    } catch {
      /* said below */
    }
    if (!b || sha256(b) !== sha)
      return {
        ok: false,
        problem: `${host} lists ${held[sha].join(', ')} (${sha}) but did not serve it intact, so it can't be kept. Nothing was changed.`,
      };
    bytes.set(sha, b);
  }
  for (const sha of Object.values(files)) if (!bytes.has(sha)) return { ok: false, problem: `No checked copy of ${sha}.` };
  return { ok: true, bytes };
};

/**
 * The proof files project, as Vercel describes it, must be the one named PROOF_FILES_PROJECT, in
 * the site's own team, and never the site's project.
 * @returns {string | undefined} the problem
 */
export const projectProblem = (project, siteLink) => {
  if (!/^prj_[A-Za-z0-9]+$/.test(String(project?.id ?? ''))) return `Vercel did not give the id of ${PROOF_FILES_PROJECT}.`;
  if (project.name !== PROOF_FILES_PROJECT) return `Vercel answered with the project "${project.name}", not ${PROOF_FILES_PROJECT}.`;
  if (project.id === siteLink.projectId) return "That is the site's own Vercel project. Nothing was deployed.";
  if (siteLink.teamId && project.accountId && project.accountId !== siteLink.teamId)
    return `${PROOF_FILES_PROJECT} is in another Vercel team than the site's. Nothing was deployed.`;
  return undefined;
};

/** Vercel's own words from a failed call (status and code, never a header or the token). */
const said = (e) => String(e?.message ?? e).slice(0, 300);

/**
 * The proof files project, found by name in the site's team (`siteLink.teamId`, from the site's
 * .vercel/project.json), and made the first time, with keys.veilcore.org on it. Only Vercel saying
 * 404 means "there is none": any other failure (a refused token, no network) is a problem, never a
 * reason to create it. Stops at the first failure with what to do, never with a stack trace.
 * @param {{ call: Function }} client from vercelClient, already scoped to the site's team
 * @returns {Promise<{ ok: true, link: { projectId: string, teamId: string | undefined, name: string }, created: boolean } | { ok: false, problem: string }>}
 */
export const proofFilesProject = async (client, { siteLink, log = console.log }) => {
  const domain = new URL(PROOF_FILES_HOST).host;
  const path = `/v9/projects/${encodeURIComponent(PROOF_FILES_PROJECT)}`;
  let found;
  try {
    found = await client.call(`Looking up ${PROOF_FILES_PROJECT}`, 'GET', path, { okStatuses: [404] });
  } catch (e) {
    return {
      ok: false,
      problem:
        `Vercel could not say whether the project ${PROOF_FILES_PROJECT} exists (${said(e)}). ` +
        'An expired token is the usual reason: make a new one and save it in the keychain (docs/ops/deploying.md says how).',
    };
  }
  let project = found.data;
  // Only Vercel's own "no such project" means missing; any other 404 (a wrong path, a team the
  // token can't see) stops here rather than create a project.
  if (found.status === 404 && found.data?.error?.code !== 'not_found')
    return {
      ok: false,
      problem: `Vercel answered 404${found.data?.error?.code ? ` ${found.data.error.code}` : ''} when asked for ${PROOF_FILES_PROJECT}, not "not found". Nothing was created. Check the token's team and Vercel → Projects, then run this again.`,
    };
  const created = found.status === 404;
  if (created) {
    log(`Creating the Vercel project ${PROOF_FILES_PROJECT}…`);
    try {
      // Sent once: a second try after a lost answer would fail on the name, not make two.
      const made = await client.call(`Creating the Vercel project ${PROOF_FILES_PROJECT}`, 'POST', '/v11/projects', {
        json: { name: PROOF_FILES_PROJECT },
        retry: false,
      });
      project = made.data;
    } catch (e) {
      return { ok: false, problem: `${said(e)} Check Vercel → Projects before running this again.` };
    }
  }
  const problem = projectProblem(project, siteLink);
  if (problem) return { ok: false, problem };
  if (created) {
    try {
      // Sent once: a lost answer may mean it was added, and a second try would then fail.
      await client.call(`Adding ${domain} to ${PROOF_FILES_PROJECT}`, 'POST', `/v10/projects/${encodeURIComponent(project.id)}/domains`, {
        json: { name: domain },
        retry: false,
      });
    } catch (e) {
      return {
        ok: false,
        problem:
          `${said(e)} The project exists now, and ${domain} may already have been added to it. ` +
          `In Vercel, open ${PROOF_FILES_PROJECT} → Settings → Domains: if ${domain} is not listed, add it. Then run this again.`,
      };
    }
  }
  return { ok: true, link: { projectId: project.id, teamId: siteLink.teamId, name: PROOF_FILES_PROJECT }, created };
};

const main = async () => {
  if (process.platform !== 'darwin') fail("Run this on the maintainer's Mac (CLAUDE.md: deploys only from there).");
  const gate = await deployGate({ requireMain: true, argv: process.argv.slice(2), command: 'npm run publish:proof-files' });
  if (gate.problems.length) fail(gate.problems.join('\n'));
  for (const n of gate.notes) console.log(n);

  const table = readProofFiles();
  if (!table.ok) fail(table.problem);
  const pinned = Object.keys(table.files).length;

  const now = await checkPublished({ files: table.files });
  if (now.ok) {
    console.log(`\nAll ${now.checked} pinned files are already on ${PROOF_FILES_HOST}, each matching. Nothing to do.\n`);
    return;
  }

  const held = await hostHolds(PROOF_FILES_HOST);
  if (!held.ok) fail(held.problem);
  const local = gatherLocal(table.files);
  if (!local.ok)
    fail(
      `Not every pinned file is on this computer as pinned:\n  ${local.problems.slice(0, 8).join('\n  ')}\n` +
        `Get the keys with \`${FETCH_KEYS}\` and the parameters with \`${FETCH_PARAMS}\` (both check every file), then run this again.`,
    );
  const fingerprints = mergedList(held.fingerprints, table.files);
  const all = await collect({ host: PROOF_FILES_HOST, files: table.files, held: held.fingerprints, local: local.bytes });
  if (!all.ok) fail(all.problem);

  mkdirSync(STAGE_DIR, { recursive: true });
  const staged = stageHost(STAGE_DIR, fingerprints, all.bytes);
  console.log(
    `Staged ${staged.count} files (${(staged.bytes / 1e6).toFixed(1)} MB) in ${STAGE_DIR}: the ${pinned} this checkout pins` +
      (staged.count > new Set(Object.values(table.files)).size ? ', and the ones the host already held' : '') +
      '.',
  );

  // The site's own link names the team; the proof files project is found in it by name.
  let siteLink;
  try {
    siteLink = readProjectLink('.vercel/project.json');
  } catch (e) {
    fail(`${e.message} Run this from the Mac's veilcore folder, which deploys the site.`);
  }
  const token = vercelToken(process.env);
  if (!token)
    fail('No Vercel token. Save one in the keychain once (scripts/vercel-token.mjs says how), or for one run: read -s VERCEL_TOKEN; export VERCEL_TOKEN');
  const project = await proofFilesProject(vercelClient({ token, teamId: siteLink.teamId }), { siteLink });
  if (!project.ok) fail(project.problem);

  // One production deployment of the stage folder, keys.veilcore.org pointed at it and read back.
  // The host has no page of its own, so no index.html.
  console.log('Uploading the proof files to Vercel (a few minutes the first time)…');
  try {
    const commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
    const { url } = await deployPrebuilt({
      token,
      production: true,
      domains: [new URL(PROOF_FILES_HOST).host],
      link: project.link,
      cwd: STAGE_DIR,
      requireIndex: false,
      meta: { veilcoreCommit: commit, veilcoreUpload: 'api' },
    });
    console.log(`Deployed ${url}`);
  } catch (e) {
    if (mayHaveChanged(e.message)) {
      console.error(`\nNOT PUBLISHED, and keys.veilcore.org MAY HAVE CHANGED. Read every line below and fix what it says in Vercel. ${e.message}\n`);
      process.exit(1);
    }
    fail(e.message);
  }

  console.log(`Checking every pinned file on ${PROOF_FILES_HOST}…`);
  const after = await checkPublished({ files: table.files });
  if (!after.ok)
    fail(
      `Deployed, but ${PROOF_FILES_HOST} does not serve every pinned file yet:\n  ${after.problems.slice(0, 8).join('\n  ')}\n` +
        'If it is only new, wait a minute and run `npm run check:proof-files`.',
    );
  console.log(`\nPublished: all ${after.checked} pinned files are on ${PROOF_FILES_HOST}, each matching (${(after.bytes / 1e6).toFixed(1)} MB).\n`);
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
