// node --test scripts/proof-files.test.mjs
// The proof file host (scripts/proof-files.mjs, publish-proof-files.mjs): a site deploy refuses
// unless every pinned file is on the host byte for byte; a publish checks every local file, never
// drops a file the host already holds, and never deploys to the site's own Vercel project.
// Nothing here deploys or reaches the network.
// SPDX-License-Identifier: Apache-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  PROOF_FILES_HOST,
  PUBLISH_COMMAND,
  bigFilesInBuild,
  checkPublished,
  gatherLocal,
  hostConfig,
  hostListText,
  mergedList,
  parseHostList,
  parseProofFiles,
  proofFilesReady,
  readProofFiles,
  stageHost,
} from './proof-files.mjs';
import { collect, hostHolds, projectProblem, proofFilesProject } from './publish-proof-files.mjs';
import { vercelClient } from './vercel-api-deploy.mjs';

const sha = (b) => createHash('sha256').update(b).digest('hex');
const A = Buffer.from('anchor prover');
const B = Buffer.from('k=13 parameters');
const FILES = { 'keys/anchor.prover': sha(A), 'params/bls_midnight_2p13': sha(B) };
const HOST = 'https://keys.example';

/** A host serving `serve` (URL → bytes), with CORS unless told otherwise. */
const hostFetch = (serve, { cors = true, status } = {}) => {
  const asked = [];
  const f = async (url) => {
    asked.push(url);
    if (status) return new Response('no', { status });
    const b = serve[url];
    if (b === undefined) return new Response('not found', { status: 404 });
    return new Response(b, { headers: cors ? { 'access-control-allow-origin': '*' } : {} });
  };
  f.asked = asked;
  return f;
};
const good = () => hostFetch({ [`${HOST}/sha256/${sha(A)}`]: A, [`${HOST}/sha256/${sha(B)}`]: B });

test('the site’s pin table is well formed: 58 keys and the k=13 to k=17 parameters', () => {
  const t = readProofFiles();
  assert.equal(t.ok, true, t.problem);
  assert.equal(Object.keys(t.files).filter((p) => p.startsWith('keys/')).length, 58);
  assert.deepEqual(
    Object.keys(t.files).filter((p) => p.startsWith('params/')),
    [13, 14, 15, 16, 17].map((k) => `params/bls_midnight_2p${k}`),
  );
});

test('a pin table with a path that could climb out of its folder, or no SHA-256, is refused', () => {
  const t = (files) => JSON.stringify({ format: 'veilcore-proof-files/v1', files });
  assert.equal(parseProofFiles(t({ '../x.prover': sha(A) })).ok, false);
  assert.equal(parseProofFiles(t({ 'keys/a.prover': 'abc' })).ok, false);
  assert.equal(parseProofFiles(t({ 'zkir/a.bzkir': sha(A) })).ok, false);
  assert.equal(parseProofFiles(t({})).ok, false);
  assert.equal(parseProofFiles('{').ok, false);
  assert.equal(parseProofFiles(t(FILES)).ok, true);
});

test('published and matching: the deploy goes ahead', async () => {
  const r = await checkPublished({ host: HOST, files: FILES, fetchImpl: good() });
  assert.deepEqual([r.ok, r.checked, r.problems], [true, 2, []]);
});

test('a missing file: the deploy refuses, and says to publish first', async () => {
  const f = hostFetch({ [`${HOST}/sha256/${sha(A)}`]: A });
  const r = await checkPublished({ host: HOST, files: FILES, fetchImpl: f });
  assert.equal(r.ok, false);
  assert.match(r.problems.join(' '), /params\/bls_midnight_2p13: .* answered 404/);
});

test('a swapped file: the deploy refuses', async () => {
  const f = hostFetch({ [`${HOST}/sha256/${sha(A)}`]: A, [`${HOST}/sha256/${sha(B)}`]: Buffer.from('not the parameters') });
  const r = await checkPublished({ host: HOST, files: FILES, fetchImpl: f });
  assert.equal(r.ok, false);
  assert.match(r.problems.join(' '), /bls_midnight_2p13: .* is not the pinned file/);
});

test('a host the site may not read (no CORS), behind a login, or unreachable: refused, and each says why', async () => {
  assert.match((await checkPublished({ host: HOST, files: FILES, fetchImpl: hostFetch({ [`${HOST}/sha256/${sha(A)}`]: A, [`${HOST}/sha256/${sha(B)}`]: B }, { cors: false }) })).problems[0], /Access-Control-Allow-Origin/);
  assert.match((await checkPublished({ host: HOST, files: FILES, fetchImpl: hostFetch({}, { status: 401 }) })).problems[0], /Deployment Protection/);
  const down = async () => {
    throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ENOTFOUND' } });
  };
  assert.match((await checkPublished({ host: HOST, files: FILES, fetchImpl: down })).problems[0], /could not be reached \(ENOTFOUND\)/);
});

test('the deploys’ refusal names the publish command', async () => {
  const r = await proofFilesReady({ host: HOST, fetchImpl: hostFetch({}) });
  assert.equal(r.ok, false);
  assert.ok(r.problem.includes(PUBLISH_COMMAND), r.problem);
  assert.match(r.problem, /not all on https:\/\/keys\.example/);
});

test('the deploys refuse a build folder that still has keys/ or params/ in it', () => {
  assert.deepEqual(bigFilesInBuild('/x', (p) => p.endsWith('params')), ['params']);
  assert.deepEqual(bigFilesInBuild('/x', () => false), []);
});

test('publishing takes each file from this computer only when it is the pinned one', () => {
  const disk = { [join('/r', 'contract/src/managed/veilcore-claims/keys/anchor.prover')]: A, [join('/r', 'bboard-ui/public/params/bls_midnight_2p13')]: B };
  const ok = gatherLocal(FILES, { repo: '/r', read: (f) => disk[f] });
  assert.equal(ok.ok, true);
  assert.equal(ok.bytes.get(sha(A)), A);
  const wrong = gatherLocal(FILES, { repo: '/r', read: (f) => (f.endsWith('2p13') ? Buffer.from('other') : disk[f]) });
  assert.deepEqual(wrong.problems, ['params/bls_midnight_2p13: the copy on this computer is not the pinned one.']);
  const none = gatherLocal(FILES, { repo: '/r', read: () => undefined });
  assert.equal(none.problems.length, 2);
});

test('a publish never drops what the host already holds, and stages it all by fingerprint', async () => {
  const OLD = Buffer.from('a v1 key an older release still uses');
  const held = { [sha(OLD)]: ['keys/anchor.prover'] };
  const merged = mergedList(held, FILES);
  assert.deepEqual(Object.keys(merged).sort(), [sha(A), sha(B), sha(OLD)].sort());
  assert.deepEqual(merged[sha(OLD)], ['keys/anchor.prover']);

  const local = new Map([
    [sha(A), A],
    [sha(B), B],
  ]);
  const got = await collect({ host: HOST, files: FILES, held, local, fetchImpl: hostFetch({ [`${HOST}/sha256/${sha(OLD)}`]: OLD }) });
  assert.equal(got.ok, true);
  const bad = await collect({ host: HOST, files: FILES, held, local, fetchImpl: hostFetch({ [`${HOST}/sha256/${sha(OLD)}`]: Buffer.from('changed') }) });
  assert.equal(bad.ok, false);
  assert.match(bad.problem, /did not serve it intact/);

  const dir = mkdtempSync(join(tmpdir(), 'proof-files-'));
  const staged = stageHost(dir, merged, got.bytes);
  assert.equal(staged.count, 3);
  for (const b of [A, B, OLD]) assert.deepEqual(readFileSync(join(dir, '.vercel/output/static/sha256', sha(b))), b);
  const list = parseHostList(readFileSync(join(dir, '.vercel/output/static/proof-files.json'), 'utf8'));
  assert.deepEqual(list, { ok: true, fingerprints: parseHostList(hostListText(merged)).fingerprints });
  assert.ok(existsSync(join(dir, '.vercel/output/config.json')));
  assert.throws(() => stageHost(dir, { [sha(Buffer.from('nothing'))]: ['keys/x.prover'] }, got.bytes), /No checked copy/);
});

test('the host: public files any page may read, no page of its own, nothing that runs', () => {
  const cfg = hostConfig();
  const all = cfg.routes[0].headers;
  assert.equal(all['Access-Control-Allow-Origin'], '*');
  assert.equal(all['Cross-Origin-Resource-Policy'], 'cross-origin');
  assert.match(all['Content-Security-Policy'], /default-src 'none'/);
  assert.equal(cfg.routes.at(-1).status, 404);
  assert.match(JSON.stringify(cfg), /immutable/);
});

test('what the host holds: nothing yet when it does not answer, refused when it answers something else', async () => {
  assert.deepEqual(await hostHolds(HOST, hostFetch({})), { ok: true, fingerprints: {}, first: true });
  const down = async () => {
    throw new TypeError('fetch failed');
  };
  assert.equal((await hostHolds(HOST, down)).first, true);
  const odd = await hostHolds(HOST, hostFetch({ [`${HOST}/proof-files.json`]: Buffer.from('{"hello":1}') }));
  assert.equal(odd.ok, false);
  const listed = await hostHolds(HOST, hostFetch({ [`${HOST}/proof-files.json`]: Buffer.from(hostListText({ [sha(A)]: ['keys/anchor.prover'] })) }));
  assert.deepEqual(listed.fingerprints, { [sha(A)]: ['keys/anchor.prover'] });
});

test('the publish refuses to deploy through anything but the proof files project', () => {
  const site = { projectId: 'prj_site', teamId: 'team_a' };
  assert.match(projectProblem(undefined, site), /did not give the id/);
  assert.match(projectProblem({ id: 'prj_p1', name: 'veilcore' }, site), /not veilcore-proof-files/);
  assert.match(projectProblem({ id: 'prj_site', name: 'veilcore-proof-files' }, site), /site's own Vercel project/);
  assert.match(projectProblem({ id: 'prj_p2', name: 'veilcore-proof-files', accountId: 'team_b' }, site), /another Vercel team/);
  assert.equal(projectProblem({ id: 'prj_p2', name: 'veilcore-proof-files', accountId: 'team_a' }, site), undefined);
});

// The Vercel part of a publish (finding or making the project), against a stand-in for Vercel's
// API: `answers` maps "METHOD /path" to [status, body]. Every request is recorded.
const TOKEN = 'proof-token-never-printed-9d2e';
const SITE_LINK = { projectId: 'prj_site', teamId: 'team_veil', name: 'veilcore' };
const KEYS_PROJECT = { id: 'prj_keys', name: 'veilcore-proof-files', accountId: 'team_veil' };
const fakeApi = (answers = {}) => {
  const calls = [];
  const fetchFn = async (href, init) => {
    const u = new URL(href);
    const key = `${init.method} ${u.pathname}`;
    calls.push({ key, url: u, body: init.body ? JSON.parse(init.body) : undefined, auth: init.headers.authorization });
    const a = answers[key];
    if (a instanceof Error) throw a;
    const [status, body] = a ?? [404, { error: { code: 'unknown_route' } }];
    return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  };
  return { calls, client: vercelClient({ token: TOKEN, teamId: SITE_LINK.teamId, fetchFn, sleep: async () => {} }) };
};
const find = (r) => ({ 'GET /v9/projects/veilcore-proof-files': r });
const project = (api, siteLink = SITE_LINK) => proofFilesProject(api.client, { siteLink, log: () => {} });

test('publish: an existing project is found by name in the site’s team and not created again', async () => {
  const api = fakeApi(find([200, KEYS_PROJECT]));
  assert.deepEqual(await project(api), {
    ok: true,
    link: { projectId: 'prj_keys', teamId: 'team_veil', name: 'veilcore-proof-files' },
    created: false,
  });
  assert.deepEqual(api.calls.map((c) => c.key), ['GET /v9/projects/veilcore-proof-files']);
  assert.equal(api.calls[0].url.searchParams.get('teamId'), 'team_veil');
  assert.equal(api.calls[0].url.origin, 'https://api.vercel.com');
});

test('publish: no project yet (Vercel says 404): it is made, in the site’s team, with keys.veilcore.org on it', async () => {
  const api = fakeApi({
    ...find([404, { error: { code: 'not_found' } }]),
    'POST /v11/projects': [200, KEYS_PROJECT],
    'POST /v10/projects/prj_keys/domains': [200, { name: 'keys.veilcore.org', verified: true }],
  });
  const r = await project(api);
  assert.equal(r.ok, true);
  assert.equal(r.created, true);
  assert.deepEqual(api.calls.map((c) => c.key), ['GET /v9/projects/veilcore-proof-files', 'POST /v11/projects', 'POST /v10/projects/prj_keys/domains']);
  assert.deepEqual(api.calls[1].body, { name: 'veilcore-proof-files' });
  assert.deepEqual(api.calls[2].body, { name: 'keys.veilcore.org' });
  for (const c of api.calls) assert.equal(c.url.searchParams.get('teamId'), 'team_veil', c.key);
});

test('publish: a lookup that fails for any reason but 404 stops, and creates nothing', async () => {
  for (const answer of [[403, { error: { code: 'forbidden', message: 'Not authorized' } }], [401, {}], [500, {}], new TypeError('fetch failed')]) {
    const api = fakeApi(find(answer));
    const r = await project(api);
    assert.equal(r.ok, false);
    assert.match(r.problem, /could not say whether the project veilcore-proof-files exists/);
    assert.match(r.problem, /keychain/);
    assert.ok(!r.problem.includes(TOKEN));
    assert.ok(api.calls.every((c) => c.key.startsWith('GET ')));
  }
});

test('publish: a failed Vercel step is a plain problem, never a thrown error, and stops there', async () => {
  const missing = find([404, { error: { code: 'not_found' } }]);
  // Creating fails: no domain is added. Sent once, never tried again.
  const c1 = fakeApi({ ...missing, 'POST /v11/projects': [500, { error: { code: 'internal' } }] });
  const r1 = await project(c1);
  assert.equal(r1.ok, false);
  assert.match(r1.problem, /Creating the Vercel project veilcore-proof-files: Vercel answered 500/);
  assert.equal(c1.calls.filter((c) => c.key === 'POST /v11/projects').length, 1);
  assert.ok(!c1.calls.some((c) => c.key.includes('/domains')));
  // The domain can't be added: says how to add it by hand.
  const c2 = fakeApi({ ...missing, 'POST /v11/projects': [200, KEYS_PROJECT], 'POST /v10/projects/prj_keys/domains': [409, { error: { code: 'domain_taken' } }] });
  const r2 = await project(c2);
  assert.equal(r2.ok, false);
  assert.match(r2.problem, /Adding keys\.veilcore\.org to veilcore-proof-files: Vercel answered 409.*Settings → Domains/);
  // The site's own project, or one in another team, is refused before anything else.
  for (const wrong of [{ ...KEYS_PROJECT, id: 'prj_site' }, { ...KEYS_PROJECT, accountId: 'team_other' }, { ...KEYS_PROJECT, name: 'veilcore' }]) {
    const c3 = fakeApi(find([200, wrong]));
    const r3 = await project(c3);
    assert.equal(r3.ok, false, JSON.stringify(wrong));
    assert.equal(c3.calls.length, 1);
  }
});

test('publish: only a 404 that says not_found means "missing"; any other 404 creates nothing', async () => {
  for (const body of [{ error: { code: 'unknown_route' } }, {}, { error: { message: 'Not Found' } }]) {
    const api = fakeApi(find([404, body]));
    const r = await project(api);
    assert.equal(r.ok, false, JSON.stringify(body));
    assert.match(r.problem, /not "not found"\. Nothing was created/);
    assert.deepEqual(api.calls.map((c) => c.key), ['GET /v9/projects/veilcore-proof-files']);
  }
});

test('publish: the domain is added once; a failure says it may already be there and where to look', async () => {
  for (const answer of [[500, { error: { code: 'internal' } }], [429, {}], new TypeError('fetch failed')]) {
    const api = fakeApi({
      ...find([404, { error: { code: 'not_found' } }]),
      'POST /v11/projects': [200, KEYS_PROJECT],
      'POST /v10/projects/prj_keys/domains': answer,
    });
    const r = await project(api);
    assert.equal(r.ok, false);
    assert.equal(api.calls.filter((c) => c.key === 'POST /v10/projects/prj_keys/domains').length, 1, String(answer));
    assert.match(r.problem, /keys\.veilcore\.org may already have been added/);
    assert.match(r.problem, /veilcore-proof-files → Settings → Domains/);
    assert.ok(!r.problem.includes(TOKEN));
  }
});

test('publish script: one upload, through the API, to the looked-up project, after the files are staged', () => {
  const src = readFileSync(new URL('./publish-proof-files.mjs', import.meta.url), 'utf8');
  const main = src.slice(src.indexOf('const main = async'));
  assert.equal((main.match(/deployPrebuilt\(/g) ?? []).length, 1);
  assert.ok(main.indexOf('stageHost(') < main.indexOf('proofFilesProject('));
  assert.ok(main.indexOf('if (!project.ok) fail(') < main.indexOf('deployPrebuilt('));
  assert.match(main, /link: project\.link,\n\s+cwd: STAGE_DIR,\n\s+requireIndex: false,/);
  // The team comes from the site's own link, read with the same reader as the deploys.
  assert.match(main, /readProjectLink\('\.vercel\/project\.json'\)/);
  assert.match(main, /vercelClient\(\{ token, teamId: siteLink\.teamId \}\)/);
  assert.doesNotMatch(src, /execFileSync\(VERCEL|tools\/vercel/);
});

test('the host is VeilCore’s own domain', () => {
  assert.equal(PROOF_FILES_HOST, 'https://keys.veilcore.org');
});

test('both site deploys check the host before building, and refuse a build that still carries the files', () => {
  for (const [file, build] of [
    ['deploy-mainnet.mjs', "run('npm', ['run', 'build:mainnet']"],
    ['deploy-test-site.mjs', "run('npm', ['run', 'build']"],
  ]) {
    const src = readFileSync(new URL(`./${file}`, import.meta.url), 'utf8');
    const check = src.indexOf('await proofFilesReady()');
    assert.ok(check > 0, `${file} checks the proof files`);
    assert.match(src, /if \(!proof\.ok\) fail\(proof\.problem\);/, file);
    assert.ok(check < src.indexOf(build), `${file}: checked before the build`);
    assert.match(src, /VITE_PROOF_FILES_URL: PROOF_FILES_HOST,/, file);
    const big = src.indexOf("bigFilesInBuild('.vercel/output/static')");
    assert.ok(big > src.indexOf(build) && big < src.indexOf('await deployPrebuilt('), `${file}: refused before upload`);
  }
  // And the site build itself leaves them out.
  const ui = JSON.parse(readFileSync(new URL('../bboard-ui/package.json', import.meta.url), 'utf8')).scripts;
  for (const s of ['build', 'build:preview', 'build:mainnet']) {
    assert.doesNotMatch(ui[s], /managed\/veilcore\/keys/, s);
    assert.match(ui[s], /rm -rf \.\/dist\/params \.\/dist\/keys"?$/, s);
  }
});
