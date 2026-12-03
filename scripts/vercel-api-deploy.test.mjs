// node --test scripts/vercel-api-deploy.test.mjs
// The upload to Vercel's API (scripts/vercel-api-deploy.mjs) against a stand-in for Vercel:
// no network, no token, nothing deployed.
// SPDX-License-Identifier: Apache-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  VERCEL_API,
  deployPrebuilt,
  outputFiles,
  readProjectLink,
  uploadFiles,
  uploadTimeoutMs,
  vercelClient,
  waitUntilReady,
} from './vercel-api-deploy.mjs';

const TOKEN = 'test-token-never-printed-4f1c';
const sha1 = (s) => createHash('sha1').update(s).digest('hex');

/** A linked folder with a small prebuilt site in .vercel/output. */
const site = (t, { orgId = 'team_abc123', extra } = {}) => {
  const dir = mkdtempSync(join(tmpdir(), 'veilcore-vercel-api-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, '.vercel/output/static/assets'), { recursive: true });
  writeFileSync(join(dir, '.vercel/project.json'), JSON.stringify({ projectId: 'prj_veil1', orgId, projectName: 'veilcore' }));
  writeFileSync(join(dir, '.vercel/output/config.json'), JSON.stringify({ version: 3, routes: [] }));
  writeFileSync(join(dir, '.vercel/output/static/index.html'), '<!doctype html><title>VeilCore</title>');
  writeFileSync(join(dir, '.vercel/output/static/assets/app.js'), 'console.log(1)');
  // The same bytes twice: one upload, two names.
  writeFileSync(join(dir, '.vercel/output/static/assets/copy.js'), 'console.log(1)');
  extra?.(dir);
  return dir;
};

/**
 * A stand-in for api.vercel.com: keeps uploaded files, deployments and aliases, and records
 * every request. `rules` change what it answers.
 */
const fakeVercel = (rules = {}) => {
  const state = {
    stored: new Set(rules.stored ?? []),
    aliases: new Map(Object.entries(rules.aliases ?? {})),
    deployments: new Map(),
    requests: [],
    uploads: [],
    polls: 0,
  };
  const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  const fetchFn = async (href, init) => {
    const u = new URL(href);
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : init.body;
    state.requests.push({ method: init.method, url: u, headers: init.headers, body });
    if (init.headers.authorization !== `Bearer ${TOKEN}`) return json(401, { error: { code: 'forbidden', message: 'Not authorized' } });
    const key = `${init.method} ${u.pathname}`;
    if (rules.intercept) {
      const r = rules.intercept(key, u, body, state);
      if (r) return r;
    }
    if (key === 'POST /v2/files') {
      const digest = init.headers['x-vercel-digest'];
      if (sha1(body) !== digest) return json(400, { error: { code: 'invalid_digest' } });
      state.stored.add(digest);
      state.uploads.push(digest);
      return json(200, {});
    }
    if (key === 'POST /v13/deployments') {
      const missing = [...new Set(body.files.map((f) => f.sha))].filter((s) => !state.stored.has(s));
      if (missing.length) return json(400, { error: { code: 'missing_files', message: 'Missing files', missing } });
      const id = `dpl_new${state.deployments.size + 1}`;
      const d = { id, url: `veilcore-${id}.vercel.app`, readyState: 'QUEUED', body };
      state.deployments.set(id, d);
      return json(200, d);
    }
    let m = u.pathname.match(/^\/v13\/deployments\/([^/]+)$/);
    if (init.method === 'GET' && m) {
      const d = state.deployments.get(m[1]);
      state.polls++;
      const after = rules.readyAfter ?? 2;
      d.readyState = rules.finalState && state.polls >= after ? rules.finalState : state.polls >= after ? 'READY' : 'BUILDING';
      // Vercel's own pointing lands one poll after READY (aliasAssigned), as it does for real.
      const assigned = !rules.neverAssigned && d.readyState === 'READY' && state.polls >= after + 1;
      if (assigned && !d.aliasAssigned) {
        d.aliasAssigned = true;
        rules.onAliasAssigned?.(d, state);
      }
      if (rules.failPollAfterReady && d.readyState === 'READY') return json(403, { error: { code: 'forbidden' } });
      return json(200, {
        id: d.id,
        url: d.url,
        readyState: d.readyState,
        aliasAssigned: Boolean(d.aliasAssigned),
        ...(rules.substate && d.readyState === 'READY' ? { readySubstate: d.aliasAssigned ? 'PROMOTED' : rules.substate } : {}),
      });
    }
    m = u.pathname.match(/^\/v12\/deployments\/([^/]+)\/cancel$/);
    if (init.method === 'PATCH' && m) {
      state.cancelled = m[1];
      return json(200, { id: m[1], readyState: 'CANCELED' });
    }
    m = u.pathname.match(/^\/v2\/deployments\/([^/]+)\/aliases$/);
    if (init.method === 'POST' && m) {
      state.aliases.set(body.alias, { deploymentId: m[1], redirect: null });
      return json(200, { alias: body.alias, uid: 'a1', created: '2026-12-03T00:00:00Z' });
    }
    m = u.pathname.match(/^\/v4\/aliases\/([^/]+)$/);
    if (init.method === 'GET' && m) {
      const a = state.aliases.get(decodeURIComponent(m[1]));
      return a ? json(200, { alias: m[1], ...a }) : json(404, { error: { code: 'not_found' } });
    }
    return json(404, { error: { code: 'unknown_route', message: key } });
  };
  return { state, fetchFn };
};

const quiet = () => {};
const noSleep = async () => {};

test('the project link: project id, and the team id only for a team', () => {
  const read = (s) => () => s;
  assert.deepEqual(readProjectLink('p', read('{"projectId":"prj_a1","orgId":"team_b2","projectName":"veilcore"}')), {
    projectId: 'prj_a1',
    teamId: 'team_b2',
    name: 'veilcore',
  });
  assert.deepEqual(readProjectLink('p', read('{"projectId":"prj_a1","orgId":"user1"}')), { projectId: 'prj_a1', teamId: undefined, name: 'prj_a1' });
  assert.throws(() => readProjectLink('p', read('{"orgId":"team_b2"}')), /no projectId/);
  assert.throws(() => readProjectLink('p', read('{"projectId":"prj_a1","orgId":"team_b2/../x"}')), /no orgId/);
  assert.throws(() => readProjectLink('p', () => { throw new Error('ENOENT'); }), /not linked to the Vercel project/);
});

test('the files: everything under .vercel/output, named as the CLI names them, with SHA-1, size and mode', (t) => {
  const dir = site(t);
  const files = outputFiles(join(dir, '.vercel/output'), dir);
  assert.deepEqual(
    files.map((f) => f.file),
    ['.vercel/output/config.json', '.vercel/output/static/assets/app.js', '.vercel/output/static/assets/copy.js', '.vercel/output/static/index.html'],
  );
  const index = files.find((f) => f.file.endsWith('index.html'));
  const bytes = readFileSync(join(dir, '.vercel/output/static/index.html'));
  assert.equal(index.sha, sha1(bytes));
  assert.equal(index.size, bytes.byteLength);
  assert.equal(index.mode & 0o170000, 0o100000);
});

test('the files: refused unless it is a plain static Build Output folder', (t) => {
  const fn = site(t, { extra: (d) => mkdirSync(join(d, '.vercel/output/functions/x.func'), { recursive: true }) });
  assert.throws(() => outputFiles(join(fn, '.vercel/output'), fn), /functions exists/);
  const link = site(t, { extra: (d) => symlinkSync('/etc/hostname', join(d, '.vercel/output/static/leak')) });
  assert.throws(() => outputFiles(join(link, '.vercel/output'), link), /not a plain file/);
  const v2 = site(t, { extra: (d) => writeFileSync(join(d, '.vercel/output/config.json'), '{"version":2}') });
  assert.throws(() => outputFiles(join(v2, '.vercel/output'), v2), /version 3/);
  const none = site(t, { extra: (d) => rmSync(join(d, '.vercel/output/config.json')) });
  assert.throws(() => outputFiles(join(none, '.vercel/output'), none), /config\.json is missing/);
  const noIndex = site(t, { extra: (d) => rmSync(join(d, '.vercel/output/static/index.html')) });
  assert.throws(() => outputFiles(join(noIndex, '.vercel/output'), noIndex), /index\.html is missing/);
  // The proof files host has no page of its own: only it may leave index.html out.
  assert.equal(outputFiles(join(noIndex, '.vercel/output'), noIndex, { requireIndex: false }).length, 3);
  assert.throws(() => outputFiles(join(fn, '.vercel/output'), fn, { requireIndex: false }), /functions exists/);
});

test('the proof files host: a given project, no index.html, production, keys.veilcore.org only', async (t) => {
  // As publish:proof-files stages it: no .vercel/project.json, no page, files by fingerprint.
  const dir = mkdtempSync(join(tmpdir(), 'veilcore-vercel-api-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, '.vercel/output/static/sha256'), { recursive: true });
  writeFileSync(join(dir, '.vercel/output/config.json'), JSON.stringify({ version: 3, routes: [] }));
  writeFileSync(join(dir, '.vercel/output/static/proof-files.json'), '{}');
  writeFileSync(join(dir, '.vercel/output/static/sha256/abc'), 'key bytes');
  const { state, fetchFn } = fakeVercel({ aliases: { 'keys.veilcore.org': { deploymentId: 'dpl_keys_old', redirect: null } } });
  const link = { projectId: 'prj_keys1', teamId: 'team_abc123', name: 'veilcore-proof-files' };
  await deployPrebuilt({
    token: TOKEN,
    production: true,
    domains: ['keys.veilcore.org'],
    link,
    cwd: dir,
    requireIndex: false,
    fetchFn,
    sleep: noSleep,
    log: quiet,
  });
  const create = state.requests.findLast((r) => r.method === 'POST' && r.url.pathname === '/v13/deployments');
  assert.equal(create.body.project, 'prj_keys1');
  assert.equal(create.body.name, 'veilcore-proof-files');
  assert.equal(create.body.target, 'production');
  assert.equal(create.url.searchParams.get('teamId'), 'team_abc123');
  assert.deepEqual(create.body.files.map((f) => f.file).sort(), [
    '.vercel/output/config.json',
    '.vercel/output/static/proof-files.json',
    '.vercel/output/static/sha256/abc',
  ]);
  assert.deepEqual([...state.aliases.keys()], ['keys.veilcore.org']);
  assert.equal(state.aliases.get('keys.veilcore.org').deploymentId, 'dpl_new1');
  // Without requireIndex: false the same folder is refused before anything is sent.
  const again = fakeVercel();
  await assert.rejects(
    deployPrebuilt({ token: TOKEN, production: true, domains: ['keys.veilcore.org'], link, cwd: dir, fetchFn: again.fetchFn, sleep: noSleep, log: quiet }),
    /index\.html is missing/,
  );
  assert.equal(again.state.requests.length, 0);
});

test('a big file gets longer to upload: two minutes plus a second per 100 kB', () => {
  assert.equal(uploadTimeoutMs(0), 120_000);
  assert.equal(uploadTimeoutMs(50_000_000), 620_000);
});

test('the upload timeout reaches the request: each file’s own, every other call two minutes', async (t) => {
  // Record what each request's signal was made with (AbortSignal.timeout), without waiting on it.
  const made = [];
  const real = AbortSignal.timeout;
  AbortSignal.timeout = (ms) => {
    const sig = real.call(AbortSignal, ms);
    made.push({ ms, sig });
    return sig;
  };
  t.after(() => {
    AbortSignal.timeout = real;
  });
  const dir = site(t);
  const seen = [];
  const fetchFn = async (href, init) => {
    seen.push({ path: new URL(href).pathname, signal: init.signal, size: init.headers['x-now-size'] });
    return new Response('{}', { status: 200 });
  };
  const client = vercelClient({ token: TOKEN, fetchFn, sleep: noSleep });
  const files = outputFiles(join(dir, '.vercel/output'), dir);
  await uploadFiles(client, files, 1);
  await client.call('Reading x', 'GET', '/v4/aliases/x');
  assert.equal(seen.length, files.length + 1);
  for (const [i, f] of files.entries()) {
    assert.equal(seen[i].path, '/v2/files');
    // The signal handed to fetch is the one made with this file's own timeout.
    const m = made.find((x) => x.sig === seen[i].signal);
    assert.ok(m, f.file);
    assert.equal(m.ms, uploadTimeoutMs(f.size), f.file);
  }
  assert.equal(made.find((x) => x.sig === seen.at(-1).signal).ms, 120_000);
});

test('mainnet: only the missing files are uploaded, the deployment is production and prebuilt, both addresses move', async (t) => {
  const dir = site(t);
  const { state, fetchFn } = fakeVercel({
    stored: [sha1('console.log(1)')],
    aliases: { 'veilcore.org': { deploymentId: 'dpl_old', redirect: null }, 'www.veilcore.org': { deploymentId: 'dpl_old', redirect: null } },
  });
  const out = await deployPrebuilt({
    token: TOKEN,
    production: true,
    domains: ['veilcore.org', 'www.veilcore.org'],
    meta: { veilcoreCommit: 'abc' },
    cwd: dir,
    fetchFn,
    sleep: noSleep,
    log: quiet,
  });
  assert.deepEqual(out, { url: 'https://veilcore-dpl_new1.vercel.app', id: 'dpl_new1' });
  // Every request: to api.vercel.com, for the team, with the token in the header and nowhere else.
  for (const r of state.requests) {
    assert.equal(r.url.origin, VERCEL_API);
    assert.equal(r.url.searchParams.get('teamId'), 'team_abc123');
    assert.ok(!r.url.href.includes(TOKEN));
    assert.ok(!(typeof r.body === 'object' && JSON.stringify(r.body ?? '').includes(TOKEN)));
  }
  // The shared JS was already there: two new files uploaded (config.json and index.html), with Vercel's digest headers.
  assert.deepEqual(state.uploads.sort(), [sha1(JSON.stringify({ version: 3, routes: [] })), sha1('<!doctype html><title>VeilCore</title>')].sort());
  const upload = state.requests.find((r) => r.url.pathname === '/v2/files');
  assert.equal(upload.headers['content-type'], 'application/octet-stream');
  assert.equal(upload.headers['x-now-digest'], upload.headers['x-vercel-digest']);
  // Sent twice: once to learn what is missing, once after the upload.
  const creates = state.requests.filter((r) => r.method === 'POST' && r.url.pathname === '/v13/deployments');
  assert.equal(creates.length, 2);
  for (const c of creates) {
    assert.equal(c.url.searchParams.get('prebuilt'), '1');
    assert.equal(c.body.target, 'production');
    assert.equal(c.body.project, 'prj_veil1');
    assert.equal(c.body.files.length, 4);
    assert.deepEqual(c.body.meta, { veilcoreCommit: 'abc' });
  }
  // Ready before any address moved, and both moved to it.
  const firstAlias = state.requests.findIndex((r) => r.method === 'POST' && r.url.pathname.endsWith('/aliases'));
  const lastPoll = state.requests.findLastIndex((r) => r.method === 'GET' && r.url.pathname.startsWith('/v13/deployments/'));
  assert.ok(lastPoll < firstAlias);
  assert.equal(state.aliases.get('veilcore.org').deploymentId, 'dpl_new1');
  assert.equal(state.aliases.get('www.veilcore.org').deploymentId, 'dpl_new1');
});

test('the test site: a preview (no target), pointed at test.veilcore.org only, on a personal account without teamId', async (t) => {
  const dir = site(t, { orgId: 'user1' });
  const { state, fetchFn } = fakeVercel();
  await deployPrebuilt({ token: TOKEN, production: false, domains: ['test.veilcore.org'], cwd: dir, fetchFn, sleep: noSleep, log: quiet });
  const create = state.requests.findLast((r) => r.method === 'POST' && r.url.pathname === '/v13/deployments');
  assert.equal(create.body.target, undefined);
  assert.equal(create.url.searchParams.get('teamId'), null);
  assert.deepEqual([...state.aliases.keys()], ['test.veilcore.org']);
});

test('www fails to move: veilcore.org is put back where it was, and the error says so without the token', async (t) => {
  const dir = site(t);
  const { state, fetchFn } = fakeVercel({
    aliases: { 'veilcore.org': { deploymentId: 'dpl_old', redirect: null }, 'www.veilcore.org': { deploymentId: 'dpl_old', redirect: null } },
    intercept: (key, u, body) =>
      key.startsWith('POST /v2/deployments/dpl_new') && body.alias === 'www.veilcore.org'
        ? new Response(JSON.stringify({ error: { code: 'cert_missing', message: 'The cert for the provided alias is not ready' } }), { status: 400 })
        : undefined,
  });
  await assert.rejects(
    deployPrebuilt({ token: TOKEN, production: true, domains: ['veilcore.org', 'www.veilcore.org'], cwd: dir, fetchFn, sleep: noSleep, log: quiet }),
    (e) => {
      assert.match(e.message, /Pointing www\.veilcore\.org .*400 cert_missing/);
      assert.match(e.message, /veilcore\.org: put back on dpl_old/);
      assert.ok(!e.message.includes(TOKEN));
      return true;
    },
  );
  assert.equal(state.aliases.get('veilcore.org').deploymentId, 'dpl_old');
  assert.equal(state.aliases.get('www.veilcore.org').deploymentId, 'dpl_old');
});

test('an address that turns out to be a redirect is refused and put back (www must serve the app)', async (t) => {
  const dir = site(t);
  const { state, fetchFn } = fakeVercel({
    aliases: { 'veilcore.org': { deploymentId: 'dpl_old', redirect: null }, 'www.veilcore.org': { deploymentId: 'dpl_old', redirect: null } },
    intercept: (key, u, body, st) => {
      if (key === 'POST /v2/deployments/dpl_new1/aliases' && body.alias === 'www.veilcore.org') {
        st.aliases.set('www.veilcore.org', { deploymentId: 'dpl_new1', redirect: 'veilcore.org' });
        return new Response('{}', { status: 200 });
      }
      return undefined;
    },
  });
  await assert.rejects(
    deployPrebuilt({ token: TOKEN, production: true, domains: ['veilcore.org', 'www.veilcore.org'], cwd: dir, fetchFn, sleep: noSleep, log: quiet }),
    /www\.veilcore\.org is a redirect/,
  );
  assert.equal(state.aliases.get('veilcore.org').deploymentId, 'dpl_old');
  assert.equal(state.aliases.get('www.veilcore.org').deploymentId, 'dpl_old');
});

test('a deployment that fails is never pointed at', async (t) => {
  const dir = site(t);
  const { state, fetchFn } = fakeVercel({ finalState: 'ERROR', aliases: { 'veilcore.org': { deploymentId: 'dpl_old', redirect: null } } });
  await assert.rejects(
    deployPrebuilt({ token: TOKEN, production: true, domains: ['veilcore.org'], cwd: dir, fetchFn, sleep: noSleep, log: quiet }),
    /ended ERROR\. No address was moved/,
  );
  assert.ok(!state.requests.some((r) => r.method === 'POST' && r.url.pathname.endsWith('/aliases')));
  assert.equal(state.aliases.get('veilcore.org').deploymentId, 'dpl_old');
});

test('production: no address is touched until Vercel has finished pointing its own (READY is not enough)', async (t) => {
  const dir = site(t);
  let assignedAt;
  const { state, fetchFn } = fakeVercel({
    aliases: { 'veilcore.org': { deploymentId: 'dpl_old', redirect: null }, 'www.veilcore.org': { deploymentId: 'dpl_old', redirect: null } },
    // What a production deployment does by itself: both project domains move to it.
    onAliasAssigned: (d, st) => {
      assignedAt = st.requests.length - 1;
      for (const a of ['veilcore.org', 'www.veilcore.org']) st.aliases.set(a, { deploymentId: d.id, redirect: null });
    },
    intercept: (key, u, body) =>
      key === 'POST /v2/deployments/dpl_new1/aliases' && body.alias === 'www.veilcore.org'
        ? new Response(JSON.stringify({ error: { code: 'cert_missing' } }), { status: 400 })
        : undefined,
  });
  await assert.rejects(
    deployPrebuilt({ token: TOKEN, production: true, domains: ['veilcore.org', 'www.veilcore.org'], cwd: dir, fetchFn, sleep: noSleep, log: quiet }),
    /put back on dpl_old/,
  );
  const firstAlias = state.requests.findIndex((r) => r.method === 'POST' && r.url.pathname.endsWith('/aliases'));
  assert.ok(assignedAt !== undefined && assignedAt < firstAlias, 'an address was moved before Vercel finished its own pointing');
  // Put back after Vercel's own move, so nothing undoes it: both on the old deployment.
  assert.equal(state.aliases.get('veilcore.org').deploymentId, 'dpl_old');
  assert.equal(state.aliases.get('www.veilcore.org').deploymentId, 'dpl_old');
});

test('waiting: Vercel never saying its pointing is done only delays it; a deployment never ready is cancelled', async () => {
  let clock = 0;
  const now = () => clock;
  const sleep = async (ms) => {
    clock += ms;
  };
  const ready = fakeVercel({ readyAfter: 1, neverAssigned: true });
  const client = vercelClient({ token: TOKEN, fetchFn: ready.fetchFn, sleep });
  ready.state.deployments.set('dpl_a', { id: 'dpl_a', url: 'a.vercel.app' });
  const notes = [];
  const d = await waitUntilReady(client, 'dpl_a', { now, sleep, log: (l) => notes.push(l) });
  assert.equal(d.readyState, 'READY');
  assert.match(notes.join('\n'), /going on/);

  clock = 0;
  const stuck = fakeVercel({ readyAfter: Infinity });
  const client2 = vercelClient({ token: TOKEN, fetchFn: stuck.fetchFn, sleep });
  stuck.state.deployments.set('dpl_b', { id: 'dpl_b', url: 'b.vercel.app' });
  await assert.rejects(waitUntilReady(client2, 'dpl_b', { now, sleep }), /not ready after 10 minutes\. It was cancelled, and no address was moved/);
  assert.equal(stuck.state.cancelled, 'dpl_b');
});

test('Vercel errors: 5xx is tried again, 4xx is not, and a refused token stops before any upload', async (t) => {
  const dir = site(t);
  let fails = 2;
  const flaky = fakeVercel({
    intercept: (key) => (key === 'POST /v2/files' && fails-- > 0 ? new Response('{}', { status: 502 }) : undefined),
  });
  await deployPrebuilt({ token: TOKEN, production: false, domains: ['test.veilcore.org'], cwd: dir, fetchFn: flaky.fetchFn, sleep: noSleep, log: quiet });
  assert.equal(flaky.state.aliases.get('test.veilcore.org').deploymentId, 'dpl_new1');

  const bad = fakeVercel();
  await assert.rejects(
    deployPrebuilt({ token: 'wrong', production: false, domains: ['test.veilcore.org'], cwd: dir, fetchFn: bad.fetchFn, sleep: noSleep, log: quiet }),
    (e) => /401 forbidden/.test(e.message) && !e.message.includes('wrong'),
  );
  assert.equal(bad.state.requests.length, 1);
  assert.equal(bad.state.uploads.length, 0);

  await assert.rejects(
    deployPrebuilt({ token: '', production: false, domains: ['test.veilcore.org'], cwd: dir, fetchFn: bad.fetchFn, log: quiet }),
    /No Vercel token\. Save one in the keychain/,
  );
});

test('Vercel asking for a file that is not in the build stops it', async (t) => {
  const dir = site(t);
  const { state, fetchFn } = fakeVercel({
    intercept: (key) =>
      key === 'POST /v13/deployments'
        ? new Response(JSON.stringify({ error: { code: 'missing_files', missing: ['f'.repeat(40)] } }), { status: 400 })
        : undefined,
  });
  await assert.rejects(
    deployPrebuilt({ token: TOKEN, production: true, domains: ['veilcore.org'], cwd: dir, fetchFn, sleep: noSleep, log: quiet }),
    /not in this build/,
  );
  assert.equal(state.uploads.length, 0);
});

test('every deploy uploads through the API, pointing the right addresses, and no script runs the Vercel CLI', () => {
  const strip = (p) =>
    readFileSync(new URL(p, import.meta.url), 'utf8')
      .split('\n')
      .filter((l) => !l.trim().startsWith('//'))
      .join('\n');
  const mainnet = strip('./deploy-mainnet.mjs');
  assert.match(mainnet, /export const MAINNET_DOMAINS = \['veilcore\.org', 'www\.veilcore\.org'\];/);
  assert.match(mainnet, /production: true,\n\s+domains: MAINNET_DOMAINS,/);
  // deploy:test is a preview, to test.veilcore.org only.
  const testSite = strip('./deploy-test-site.mjs');
  assert.match(testSite, /production: false,\n\s+domains: \[DOMAIN\],/);
  assert.doesNotMatch(testSite, /production: true/);
  // The proof files: production, keys.veilcore.org only, the looked-up project, no page.
  const publish = strip('./publish-proof-files.mjs');
  assert.match(publish, /production: true,\n\s+domains: \[new URL\(PROOF_FILES_HOST\)\.host\],\n\s+link: project\.link,/);
  for (const [name, src] of [['deploy-mainnet', mainnet], ['deploy-test-site', testSite], ['publish-proof-files', publish]]) {
    assert.equal((src.match(/await deployPrebuilt\(/g) ?? []).length, 1, name);
    // The token is read in the script and passed in; the build never gets it.
    assert.match(src, /vercelToken\(process\.env\)/, name);
  }
  for (const src of [mainnet, testSite]) assert.match(src, /delete env\.VERCEL_TOKEN;/);
  // The CLI is gone: no script installs or runs it, and the switch that chose it is gone too.
  const dir = new URL('./', import.meta.url);
  for (const f of readdirSync(dir).filter((n) => /\.(mjs|js|ts)$/.test(n) && !n.endsWith('.test.mjs'))) {
    const src = strip(`./${f}`);
    assert.doesNotMatch(src, /tools\/vercel|node_modules\/\.bin\/vercel|npx vercel|VEILCORE_DEPLOY_VIA/, f);
    assert.doesNotMatch(src, /execFileSync\(\s*['"]vercel['"]/, f);
  }
  // (A Mac that used the CLI may still have tools/vercel/node_modules, untracked; the pin itself is gone.)
  for (const f of ['package.json', 'package-lock.json']) assert.equal(existsSync(new URL(`../tools/vercel/${f}`, import.meta.url)), false, f);
});

test('mayHaveChanged: only when an address or deployment may have been left moved', async () => {
  const { mayHaveChanged } = await import('./vercel-api-deploy.mjs');
  assert.equal(mayHaveChanged('www.veilcore.org: COULD NOT be put back on dpl_1; do it in Vercel'), true);
  assert.equal(mayHaveChanged('test.veilcore.org: had no deployment before, left on the new one'), true);
  assert.equal(mayHaveChanged('The deployment dpl_2 was not ready after 10 minutes, and it COULD NOT be cancelled.'), true);
  assert.equal(mayHaveChanged('The deployment dpl_2 was not ready after 10 minutes. It was cancelled, and no address was moved.'), false);
  assert.equal(mayHaveChanged('www.veilcore.org: put back on dpl_1'), false);
  assert.equal(mayHaveChanged(undefined), false);
});

test('production: STAGED for a moment does not end the wait; a preview that is STAGED does', async () => {
  const sleep = async () => {};
  const prod = fakeVercel({ readyAfter: 1, substate: 'STAGED' });
  const c1 = vercelClient({ token: TOKEN, fetchFn: prod.fetchFn, sleep });
  prod.state.deployments.set('dpl_p', { id: 'dpl_p', url: 'p.vercel.app' });
  const d1 = await waitUntilReady(c1, 'dpl_p', { production: true, sleep });
  assert.equal(d1.aliasAssigned, true);
  const prev = fakeVercel({ readyAfter: 1, substate: 'STAGED', neverAssigned: true });
  const c2 = vercelClient({ token: TOKEN, fetchFn: prev.fetchFn, sleep });
  prev.state.deployments.set('dpl_v', { id: 'dpl_v', url: 'v.vercel.app' });
  const d2 = await waitUntilReady(c2, 'dpl_v', { production: false, sleep });
  assert.equal(d2.readySubstate, 'STAGED');
  assert.equal(prev.state.polls, 1);
});

test('production: a status check that fails after the deployment was created never reads as unchanged', async (t) => {
  const { mayHaveChanged } = await import('./vercel-api-deploy.mjs');
  const dir = site(t);
  const { fetchFn } = fakeVercel({
    failPollAfterReady: true,
    aliases: { 'veilcore.org': { deploymentId: 'dpl_old', redirect: null }, 'www.veilcore.org': { deploymentId: 'dpl_old', redirect: null } },
  });
  const err = await deployPrebuilt({ token: TOKEN, production: true, domains: ['veilcore.org', 'www.veilcore.org'], cwd: dir, fetchFn, sleep: noSleep, log: quiet }).then(
    () => assert.fail('it deployed'),
    (e) => e,
  );
  assert.ok(mayHaveChanged(err.message), err.message);
  assert.match(err.message, /Instant Rollback/);
  assert.ok(!err.message.includes(TOKEN));
});

test('production: a create call with no clear answer is sent once and never reads as unchanged; a clear 4xx does', async (t) => {
  const { mayHaveChanged } = await import('./vercel-api-deploy.mjs');
  const aliases = { 'veilcore.org': { deploymentId: 'dpl_old', redirect: null }, 'www.veilcore.org': { deploymentId: 'dpl_old', redirect: null } };
  const run = (dir, fetchFn) =>
    deployPrebuilt({ token: TOKEN, production: true, domains: ['veilcore.org', 'www.veilcore.org'], meta: { veilcoreCommit: 'abc1234' }, cwd: dir, fetchFn, sleep: noSleep, log: quiet }).then(
      () => assert.fail('it deployed'),
      (e) => e,
    );
  // The files are already stored, so the first create is the real one; Vercel answers 500.
  const dir = site(t);
  let creates = 0;
  const lost = fakeVercel({
    aliases,
    intercept: (key) => (key === 'POST /v13/deployments' ? (creates++, new Response('{}', { status: 500 })) : undefined),
  });
  const err = await run(dir, lost.fetchFn);
  assert.equal(creates, 1, 'a production create is not sent again');
  assert.ok(mayHaveChanged(err.message), err.message);
  assert.match(err.message, /abc1234/);
  assert.ok(!err.message.includes(TOKEN));
  // A clear no (403) means nothing was made: the plain message.
  const refused = fakeVercel({
    aliases,
    intercept: (key) => (key === 'POST /v13/deployments' ? new Response(JSON.stringify({ error: { code: 'forbidden' } }), { status: 403 }) : undefined),
  });
  assert.ok(!mayHaveChanged((await run(site(t), refused.fetchFn)).message));
  // The test site still retries its create.
  let tries = 0;
  const flaky = fakeVercel({
    intercept: (key) => (key === 'POST /v13/deployments' && tries++ === 0 ? new Response('{}', { status: 502 }) : undefined),
  });
  await deployPrebuilt({ token: TOKEN, production: false, domains: ['test.veilcore.org'], cwd: site(t), fetchFn: flaky.fetchFn, sleep: noSleep, log: quiet });
  assert.equal(flaky.state.aliases.get('test.veilcore.org').deploymentId, 'dpl_new1');
});

test('production: when Vercel never said its pointing was done, a failed move never reads as unchanged', async (t) => {
  const { mayHaveChanged } = await import('./vercel-api-deploy.mjs');
  const { state, fetchFn } = fakeVercel({
    readyAfter: 1,
    neverAssigned: true,
    aliases: { 'veilcore.org': { deploymentId: 'dpl_old', redirect: null } },
    intercept: (key, u) =>
      key === 'POST /v2/deployments/dpl_new1/aliases' ? new Response(JSON.stringify({ error: { code: 'forbidden' } }), { status: 403 }) : undefined,
  });
  // A clock that moves 10 seconds per pause, so the 2-minute wait passes without waiting.
  let clock = 0;
  const err = await deployPrebuilt({
    token: TOKEN,
    production: true,
    domains: ['veilcore.org'],
    cwd: site(t),
    fetchFn,
    sleep: async () => {
      clock += 10_000;
    },
    now: () => clock,
    log: quiet,
  }).then(
    () => assert.fail('it deployed'),
    (e) => e,
  );
  assert.ok(mayHaveChanged(err.message), err.message);
  assert.equal(state.aliases.get('veilcore.org').deploymentId, 'dpl_old');
});
