// Uploads a prebuilt site in .vercel/output to Vercel with Vercel's REST API
// (docs/design/deploy-without-vercel-cli.md). The only way npm run deploy:mainnet,
// npm run deploy:test and npm run publish:proof-files upload: the Vercel CLI is no longer used
// (it first deployed veilcore.org on 3 December 2026, release 79951a6).
//
// It does what `vercel deploy --prebuilt [--prod]` and `vercel alias set` did, and no more:
//
//   1. Lists every file under .vercel/output (the Build Output API folder: config.json and
//      static/), with its SHA-1, size and mode, named the way the CLI names them
//      (".vercel/output/static/index.html").
//   2. POST /v13/deployments?prebuilt=1 with that list. Vercel answers "missing_files" with
//      the SHA-1s it does not have yet; those are uploaded with POST /v2/files, then the same
//      request is sent again.
//   3. Polls GET /v13/deployments/{id} until it is READY and Vercel has finished pointing its
//      own addresses at it (or it fails; after 10 minutes it is cancelled).
//   4. Points each address at it with POST /v2/deployments/{id}/aliases, then reads each
//      back with GET /v4/aliases/{address} and checks it is this deployment and not a
//      redirect. If any address fails, the ones already moved are put back where they were.
//
// No dependencies: Node's fetch and crypto. The Vercel token comes from scripts/vercel-token.mjs
// (VERCEL_TOKEN, or the Mac's keychain) and is only ever put in the Authorization header of a
// request to https://api.vercel.com. It is never printed, never in an error, never in a file.
// SPDX-License-Identifier: Apache-2.0

import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/** The only place the token is sent. Fixed: no setting can send it anywhere else. */
export const VERCEL_API = 'https://api.vercel.com';

/**
 * True when a failed API deploy may have left an address moved or a deployment that can still
 * go live: then the first line must not say the site is unchanged.
 */
export const mayHaveChanged = (message) => /COULD NOT|left on the new one/.test(String(message ?? ''));

/**
 * The project this folder is linked to, from .vercel/project.json (written once, by the Vercel CLI,
 * on the maintainer's Mac). Throws a plain problem.
 * @returns {{ projectId: string, teamId: string | undefined, name: string }}
 */
export const readProjectLink = (path = '.vercel/project.json', read = readFileSync) => {
  let link;
  try {
    link = JSON.parse(read(path, 'utf8'));
  } catch {
    throw new Error(
      `Could not read ${path}. This folder is not linked to the Vercel project. The maintainer's Mac has it; elsewhere, write it by hand as {"projectId": "prj_…", "orgId": "team_…"} (Vercel → the project → Settings shows the Project ID; the team's Settings show its ID). Don't install the Vercel CLI for this.`,
    );
  }
  const projectId = typeof link?.projectId === 'string' ? link.projectId.trim() : '';
  const orgId = typeof link?.orgId === 'string' ? link.orgId.trim() : '';
  if (!/^prj_[A-Za-z0-9]+$/.test(projectId)) throw new Error(`${path} has no projectId.`);
  if (!/^(team_|)[A-Za-z0-9]+$/.test(orgId)) throw new Error(`${path} has no orgId.`);
  const name = typeof link.projectName === 'string' && link.projectName.trim() ? link.projectName.trim() : projectId;
  // A team's id starts with team_; a personal account's is the user id, and takes no teamId.
  return { projectId, teamId: orgId.startsWith('team_') ? orgId : undefined, name };
};

/** S_IFREG | 0644 when a file's own mode can't be read: what the CLI sends for a plain file. */
const REGULAR = 0o100644;

/**
 * Every file under the Build Output folder, named as the CLI names them, sorted. Refuses
 * anything that is not a plain static site: no config.json with version 3, a functions/
 * folder, or a link or anything else that is not a regular file. A site needs its
 * static/index.html; the proof files host has no page of its own (`requireIndex: false`).
 * @returns {{ file: string, path: string, sha: string, size: number, mode: number }[]}
 */
export const outputFiles = (root = '.vercel/output', cwd = '.', { requireIndex = true } = {}) => {
  const config = join(root, 'config.json');
  if (!existsSync(config)) throw new Error(`${config} is missing: scripts/vercel-config.mjs writes it.`);
  let version;
  try {
    version = JSON.parse(readFileSync(config, 'utf8')).version;
  } catch {
    throw new Error(`${config} is not JSON.`);
  }
  if (version !== 3) throw new Error(`${config} says version ${version}; the Build Output API this uploads is version 3.`);
  if (existsSync(join(root, 'functions')))
    throw new Error(`${root}/functions exists. veilcore.org is static files only; this upload does not send functions.`);
  const out = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir).sort()) {
      const path = join(dir, name);
      const st = lstatSync(path);
      if (st.isDirectory()) walk(path);
      else if (st.isFile()) {
        const data = readFileSync(path);
        out.push({
          file: relative(cwd, path).split(sep).join('/'),
          path,
          sha: createHash('sha1').update(data).digest('hex'),
          size: data.byteLength,
          mode: st.mode || REGULAR,
        });
      } else throw new Error(`${path} is not a plain file (a link?). Nothing was uploaded.`);
    }
  };
  walk(root);
  if (requireIndex && !out.some((f) => f.file.endsWith('/static/index.html'))) throw new Error(`${root}/static/index.html is missing.`);
  return out;
};

/** A Vercel API problem as plain text: status, Vercel's code and message, never a header. */
export class VercelApiError extends Error {
  constructor(what, status, body) {
    const e = body?.error ?? {};
    super(`${what}: Vercel answered ${status}${e.code ? ` ${e.code}` : ''}${e.message ? ` (${e.message})` : ''}.`);
    this.status = status;
    this.code = e.code;
    this.body = body;
  }
}

/**
 * A small client for the calls this needs. `fetchFn` and `sleep` are passed in so the tests
 * run without a network.
 */
export const vercelClient = ({ token, teamId, fetchFn = fetch, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) }) => {
  if (!token) throw new Error('No Vercel token.');
  const url = (path, query = {}) => {
    const u = new URL(path, VERCEL_API);
    for (const [k, v] of Object.entries({ ...query, teamId })) if (v !== undefined) u.searchParams.set(k, String(v));
    return u.href;
  };
  /**
   * One request, retried on a network error, 429 or 5xx (three tries); JSON back. `retry: false`
   * sends it once: for a call that is not safe to repeat (creating a production deployment).
   */
  const call = async (what, method, path, { query, json, body, headers = {}, okStatuses = [], retry = true, timeoutMs = 120_000 } = {}) => {
    let last;
    for (let attempt = 1; attempt <= (retry ? 3 : 1); attempt++) {
      let res;
      try {
        res = await fetchFn(url(path, query), {
          method,
          headers: {
            authorization: `Bearer ${token}`,
            ...(json !== undefined ? { 'content-type': 'application/json' } : {}),
            ...headers,
          },
          body: json !== undefined ? JSON.stringify(json) : body,
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (e) {
        // The error's own text only (a timeout, a reset): fetch never puts headers in it.
        last = new Error(`${what}: no answer from Vercel (${e?.name ?? 'error'}).`);
        await sleep(1000 * attempt);
        continue;
      }
      let data;
      try {
        const text = await res.text();
        data = text ? JSON.parse(text) : {};
      } catch {
        data = {};
      }
      if (res.ok || okStatuses.includes(res.status)) return { status: res.status, data };
      last = new VercelApiError(what, res.status, data);
      if (res.status !== 429 && res.status < 500) throw last;
      await sleep(1000 * attempt);
    }
    throw last;
  };
  return { call, url };
};

/** How long one file's upload may take before it is tried again. */
export const uploadTimeoutMs = (size) => 120_000 + Math.ceil(size / 100_000) * 1000;

/** Uploads the given files (one request each, a few at a time). */
export const uploadFiles = async (client, files, concurrency = 8) => {
  const queue = [...files];
  const one = async () => {
    for (let f = queue.shift(); f; f = queue.shift()) {
      const data = readFileSync(f.path);
      if (createHash('sha1').update(data).digest('hex') !== f.sha)
        throw new Error(`${f.file} changed while it was being uploaded. Nothing was deployed; run the deploy again.`);
      await client.call(`Uploading ${f.file}`, 'POST', '/v2/files', {
        body: data,
        // Two minutes, plus a second per 100 kB: a proof file can be tens of MB on a slow line.
        timeoutMs: uploadTimeoutMs(f.size),
        headers: {
          'content-type': 'application/octet-stream',
          'x-vercel-digest': f.sha,
          'x-now-digest': f.sha,
          'x-now-size': String(f.size),
        },
      });
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, one));
};

/**
 * Creates the deployment, uploading only what Vercel says it is missing.
 * @returns {Promise<object>} the deployment Vercel returned (id, url, readyState…)
 */
export const createDeployment = async (client, { files, projectId, name, production, meta, log = () => {} }) => {
  const body = {
    name,
    project: projectId,
    // Omitted for a preview (deploy:test): never production unless asked for by name.
    ...(production ? { target: 'production' } : {}),
    files: files.map(({ file, sha, size, mode }) => ({ file, sha, size, mode })),
    meta,
  };
  const query = { prebuilt: 1, skipAutoDetectionConfirmation: 1 };
  // Production is sent once: if Vercel made it but the answer was lost, a second try would make
  // a second one. The caller reports such a failure as "may have changed".
  const send = () =>
    client.call('Creating the deployment', 'POST', '/v13/deployments', { query, json: body, okStatuses: [400], retry: !production });
  let { status, data } = await send();
  if (status === 400 && data?.error?.code === 'missing_files') {
    const missing = new Set(data.error.missing ?? []);
    const bySha = new Map(files.map((f) => [f.sha, f]));
    const unknown = [...missing].filter((s) => !bySha.has(s));
    if (unknown.length) throw new Error(`Vercel asked for ${unknown.length} file(s) that are not in this build. Nothing was deployed.`);
    log(`Uploading ${missing.size} new file(s) of ${files.length}…`);
    await uploadFiles(client, [...missing].map((s) => bySha.get(s)));
    ({ status, data } = await send());
  }
  if (status < 200 || status > 299 || !data?.id || !data?.url) throw new VercelApiError('Creating the deployment', status, data);
  return data;
};

/**
 * Waits until the deployment is READY, and then until Vercel has finished pointing its own
 * addresses at it. READY alone "does not show that production serves the deployment" (Vercel's
 * docs): a production deployment then moves the project's domains by itself, a moment later.
 * Moving or putting back an address before that could be undone by it. The CLI waits for the
 * same thing (`aliasAssigned`). That second wait is capped at `aliasWaitMs`; after it, this goes
 * on as before rather than fail a deployment that is ready.
 *
 * Throws if it fails or takes too long. A deployment that is not ready in time is cancelled, so
 * it can't go live by itself later.
 */
export const waitUntilReady = async (
  client,
  id,
  { production = false, timeoutMs = 600_000, aliasWaitMs = 120_000, everyMs = 2_000, now = Date.now, sleep, log = () => {} } = {},
) => {
  const pause = sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  const start = now();
  let readyAt;
  for (;;) {
    const { data } = await client.call('Checking the deployment', 'GET', `/v13/deployments/${encodeURIComponent(id)}`);
    const state = data?.readyState;
    if (state === 'READY') {
      readyAt ??= now();
      // Vercel's own pointing is done (or failed). STAGED ("production does not serve the
      // deployment") ends the wait for a preview only: a production deployment can be STAGED
      // for a moment before Vercel promotes it and moves the domains.
      if (data.aliasAssigned || data.aliasError || (!production && data.readySubstate === 'STAGED')) return data;
      if (now() - readyAt > aliasWaitMs) {
        log(`Vercel had not finished pointing its own addresses after ${Math.round(aliasWaitMs / 1000)} seconds; going on.`);
        return data;
      }
    } else if (state === 'ERROR' || state === 'CANCELED' || state === 'BLOCKED')
      throw new Error(`The deployment ${id} ended ${state}${data?.errorMessage ? ` (${data.errorMessage})` : ''}. No address was moved.`);
    else if (now() - start > timeoutMs) {
      const minutes = Math.round(timeoutMs / 60000);
      try {
        await client.call('Cancelling the deployment', 'PATCH', `/v12/deployments/${encodeURIComponent(id)}/cancel`);
      } catch {
        throw new Error(
          `The deployment ${id} was not ready after ${minutes} minutes, and it COULD NOT be cancelled. It may still go live by itself when it finishes: cancel it in Vercel → Deployments → ${id}.`,
        );
      }
      throw new Error(`The deployment ${id} was not ready after ${minutes} minutes. It was cancelled, and no address was moved.`);
    }
    await pause(everyMs);
  }
};

/** Which deployment an address points at now, or undefined when it points nowhere yet. */
export const currentDeployment = async (client, domain) => {
  const { status, data } = await client.call(`Reading ${domain}`, 'GET', `/v4/aliases/${encodeURIComponent(domain)}`, { okStatuses: [404] });
  return status === 404 ? undefined : data;
};

/**
 * Points every address at the deployment, then reads each back. If any step fails, the
 * addresses already moved are put back on the deployment they were on before (`before`), and
 * it throws, saying what is where.
 */
export const pointAddresses = async (client, deploymentId, domains, before, log = () => {}) => {
  try {
    for (const domain of domains) {
      await client.call(`Pointing ${domain} at the new deployment`, 'POST', `/v2/deployments/${encodeURIComponent(deploymentId)}/aliases`, {
        json: { alias: domain },
      });
      const now = await currentDeployment(client, domain);
      if (now?.deploymentId !== deploymentId) throw new Error(`${domain} still points at ${now?.deploymentId ?? 'nothing'} after it was moved.`);
      // www.veilcore.org must serve the app itself, never redirect (docs/ops/deploying.md).
      if (now.redirect) throw new Error(`${domain} is a redirect to ${now.redirect}. It must serve the same deployment (docs/ops/deploying.md).`);
      log(`${domain} → ${deploymentId}`);
    }
  } catch (e) {
    // Every address, not only the ones this moved: a production deployment can also move the
    // project's own domains by itself when it is ready, as `vercel deploy --prod` did.
    const back = [];
    for (const domain of domains) {
      const prev = before[domain]?.deploymentId;
      let now;
      try {
        now = (await currentDeployment(client, domain))?.deploymentId;
      } catch {
        back.push(`${domain}: COULD NOT be read; check it in Vercel → Domains (it was on ${prev ?? 'nothing'} before)`);
        continue;
      }
      if (now !== deploymentId) continue;
      if (!prev) {
        back.push(`${domain}: had no deployment before, left on the new one`);
        continue;
      }
      try {
        await client.call(`Putting ${domain} back`, 'POST', `/v2/deployments/${encodeURIComponent(prev)}/aliases`, { json: { alias: domain } });
        back.push(`${domain}: put back on ${prev}`);
      } catch {
        back.push(`${domain}: COULD NOT be put back on ${prev}; do it in Vercel → Deployments → ${prev} → Assign domain`);
      }
    }
    throw new Error(`${e.message}${back.length ? `\n${back.join('\n')}` : ''}`);
  }
};

/**
 * The whole upload: the files under .vercel/output, a deployment of them, READY, then the
 * addresses. `production` is false for deploy:test (a preview). `link` is the project when it
 * does not come from <cwd>/.vercel/project.json (publish:proof-files looks its project up).
 * @returns {Promise<{ url: string, id: string }>}
 */
export const deployPrebuilt = async ({
  token,
  production,
  domains,
  meta = {},
  cwd = '.',
  link: givenLink,
  requireIndex = true,
  fetchFn,
  sleep,
  now,
  log = console.log,
}) => {
  if (!Array.isArray(domains) || domains.length === 0) throw new Error('No address to point at the deployment.');
  if (!token)
    throw new Error(
      'No Vercel token. Save one in the keychain once (scripts/vercel-token.mjs says how), or for one run: read -s VERCEL_TOKEN; export VERCEL_TOKEN',
    );
  const link = givenLink ?? readProjectLink(join(cwd, '.vercel', 'project.json'));
  const files = outputFiles(join(cwd, '.vercel', 'output'), cwd, { requireIndex });
  const client = vercelClient({ token, teamId: link.teamId, fetchFn, sleep });
  // Where each address points now, before anything changes: what a failure puts back.
  const before = {};
  for (const d of domains) before[d] = await currentDeployment(client, d);
  log(`Uploading ${files.length} files to Vercel (API, project ${link.name})…`);
  let created;
  try {
    created = await createDeployment(client, { files, projectId: link.projectId, name: link.name, production, meta, log });
  } catch (e) {
    // Only a clear "no" from Vercel to the create call (a 4xx other than 429), or a failure
    // before it (a file, an upload), means nothing was made. No answer, 429, 5xx or a 2xx
    // without an id may mean a production deployment exists and can go live by itself.
    const clearNo = e instanceof VercelApiError && e.status >= 400 && e.status < 500 && e.status !== 429;
    if (!production || clearNo || !String(e.message).startsWith('Creating the deployment')) throw e;
    throw new Error(
      `${e.message}\nA production deployment may have been made and COULD NOT be confirmed: in Vercel → Deployments, look for one from commit ${meta?.veilcoreCommit ?? 'this commit'}; cancel it if it is still building, or use Instant Rollback if ${domains.join(' or ')} now points at it.`,
    );
  }
  log(`Created https://${created.url}; waiting until it is ready…`);
  let ready;
  try {
    ready = await waitUntilReady(client, created.id, { production, sleep, log, ...(now ? { now } : {}) });
  } catch (e) {
    // A production deployment that was not seen to fail or be cancelled (for example, the
    // status check itself failed) can still go live by itself, or already has: never "unchanged".
    if (!production || /ended (ERROR|CANCELED|BLOCKED)|It was cancelled|COULD NOT/.test(e.message)) throw e;
    throw new Error(
      `${e.message}\nThe new deployment ${created.id} COULD NOT be confirmed stopped: it may go live by itself, or already has. In Vercel → Deployments, cancel ${created.id} if it is still building; if ${domains.join(' or ')} now points at it, use Instant Rollback.`,
    );
  }
  try {
    await pointAddresses(client, ready.id ?? created.id, domains, before, log);
  } catch (e) {
    // Production, and Vercel never said its own pointing was done: it may still move the
    // addresses later, whatever was put back.
    if (!production || ready.aliasAssigned || ready.aliasError || mayHaveChanged(e.message)) throw e;
    throw new Error(
      `${e.message}\nVercel had not finished pointing its own addresses at ${created.id}, so it COULD NOT be confirmed that ${domains.join(' and ')} stay where they are: check them in Vercel → Domains, and use Instant Rollback if they moved.`,
    );
  }
  return { url: `https://${created.url}`, id: created.id };
};
