// npm run verify:deployment against a stand-in indexer on this computer, run as a user would
// run it (a child process, its output and exit code). The states come from
// fixtures/verify-deployment/states.json: built from the published zk-r4 verifier keys in
// Ledger 9 format, not recorded from mainnet (make-states.mjs says how). Every failing case is
// derived from them here: a swapped key, a missing circuit, an extra circuit, a live claims
// authority, two indexers that disagree (and two whose states differ only in ledger data), a
// Ledger 8 state, an indexer that is down.
// Run: npm run test:deployments
// SPDX-License-Identifier: Apache-2.0
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { after, before, test } from 'node:test';
import * as v8 from '@midnight-ntwrk/compact-runtime';
import * as v9 from '@midnight-ntwrk/midnight-js-protocol/v9/compact-runtime';
import { ROOT, loadDeployments } from './deployments.mjs';
import { chooseIndexers, fetchStateHex, fetchTx, hide, parseArgs, runSecrets } from './verify-deployment.mjs';
import { BLOCKFROST_403, isBlockfrostUrl, refused403 } from './v2/blockfrost.mjs';
import {
  BLOCKFROST_VARS,
  blockfrostEndpoints,
  endpointVars,
  midnightEndpoints,
  noEndpointsMessage,
  ownEndpointsFromEnv,
  ownIndexerFromEnv,
  requireNoHeader,
  secondIndexerVar,
  shownHost,
  unusedAuthWarning,
} from './v2/midnight-endpoints.mjs';

const d = loadDeployments('mainnet');
const v1 = (c) => (c.contractVersion ?? 1) === 1;
const MAIN = d.contracts.find((c) => c.name === 'veilcore' && v1(c)).address;
const CLAIMS = d.contracts.find((c) => c.name === 'veilcore-claims' && v1(c)).address;
// Contract version 2, pinned on 25 November 2026; its states in the fixture were recorded from mainnet.
const MAIN2 = d.contracts.find((c) => c.name === 'veilcore' && c.contractVersion === 2);
const CLAIMS2 = d.contracts.find((c) => c.name === 'veilcore-claims' && c.contractVersion === 2);
const GENUINE = JSON.parse(readFileSync(path.join(ROOT, 'scripts/fixtures/verify-deployment/states.json'), 'utf8')).states;

const hex = (s) => Buffer.from(s.serialize()).toString('hex');
const load9 = (address) => v9.ContractState.deserialize(Buffer.from(GENUINE[address], 'hex'));
/** A copy of a genuine Ledger 9 state with `edit` applied. */
const edited = (address, edit) => {
  const s = load9(address);
  edit(s);
  return hex(s);
};
const opWith = (vk) => {
  const op = new v9.ContractOperation();
  op.verifierKey = vk;
  return op;
};

// One stand-in indexer per "host" path: /one and /two, each answering from its own table.
const tables = { one: {}, two: {} };
const seen = [];
let server;
let base;
before(async () => {
  server = createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      const which = req.url.slice(1);
      seen.push({ which, origin: req.headers.origin, body });
      if (which === 'down') {
        res.writeHead(503).end();
        return;
      }
      const { variables } = JSON.parse(body);
      const state = tables[which]?.[variables.address];
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ data: { contractAction: state === undefined ? null : { state } } }));
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const verify = (args, env = {}) =>
  new Promise((resolve) => {
    const child = spawn(
      process.execPath,
      ['--experimental-strip-types', '--no-warnings', '--import', './api/test-ts-resolve.mjs', 'scripts/verify-deployment.mjs', ...args],
      { cwd: ROOT, env: { PATH: process.env.PATH, ...env } },
    );
    let out = '';
    child.stdout.on('data', (c) => (out += c));
    child.stderr.on('data', (c) => (out += c));
    child.on('close', (code) => resolve({ code, out }));
  });

const serve = (which, states) => (tables[which] = states);

test('the published builds, as mainnet serves them (Ledger 9 format): PASS for all 29 + 29 circuits, exit 0', async () => {
  serve('one', { ...GENUINE });
  const { code, out } = await verify(['--network', 'mainnet', '--indexer', `${base}/one`]);
  assert.equal(code, 0, out);
  assert.equal((out.match(/^ {2}PASS {2}/gm) ?? []).length, 2 * (24 + 5 + 2), out);
  assert.match(out, /PASS {2}proveLicense +b338dda3501ae2de…/);
  assert.match(out, /state read in Ledger 9 format; the contract was compiled for Ledger 8 \(compactc 0\.31\.1\)/);
  assert.match(out, /maintenance authority: 1 key\(s\), threshold 1, counter 16 \(published: 1 key\(s\), threshold 1, counter 16\)/);
  assert.match(out, /maintenance authority: retired \(empty committee\), counter 1/);
  // Version 2: its own key table (docs/fingerprints-v2.md), slot V4, and its published key state.
  assert.match(out, /contract version 2, read in Ledger 9 format \(compactc 0\.36\.1\); keys from docs\/fingerprints-v2\.md, slot V4/);
  assert.match(out, /PASS {2}anchorBatch +48105a46470358f0…/);
  assert.match(out, /PASS {2}maintenance authority: 1 key\(s\), threshold 1, counter 24 \(published: one key, not yet handed to the committee\)/);
  assert.match(out, /PASS {2}maintenance authority: 1 key\(s\), threshold 1, counter 5 \(published: one key, not yet handed to the committee\)/);
  assert.match(out, /RESULT: PASS\. On mainnet, every circuit's verifier key matches the published build \(58 of 58\)/);
  assert.doesNotMatch(out, /FAIL/);
});

test('one swapped verifier key: that circuit FAILs with both hashes, exit 1', async () => {
  serve('one', {
    ...GENUINE,
    [MAIN]: edited(MAIN, (s) => s.setOperation('proveLicense', opWith(s.operation('anchor').verifierKey))),
  });
  const { code, out } = await verify(['--indexer', `${base}/one`]);
  assert.equal(code, 1, out);
  assert.match(out, /FAIL {2}proveLicense +on chain 198c0740486feba6…, published b338dda3501ae2de…/);
  assert.equal((out.match(/^ {2}FAIL/gm) ?? []).length, 1, out);
  assert.match(out, /RESULT: FAIL\..*57 of 58 circuits match/);
});

test('contract version 2: another contract\'s keys at its address FAIL; an authority in none of its key states FAILs', async () => {
  // v2 claims' state served at v2 main's address: 24 keys missing, 5 not in the build.
  serve('one', { ...GENUINE, [MAIN2.address]: GENUINE[CLAIMS2.address] });
  const { code, out } = await verify(['--indexer', `${base}/one`]);
  assert.equal(code, 1, out);
  assert.match(out, /FAIL {2}anchorBatch +not on chain/);
  assert.match(out, /FAIL {2}proveAttested +on chain, but not a circuit of the published build/);
  assert.match(out, /FAIL {2}maintenance authority: 1 key\(s\), threshold 1, counter 5, in none of the published key states \(one key, not yet handed to the committee\)/);
  // The same state against an entry whose only key state is a later counter: the authority FAILs.
  const { checkOneV2 } = await import('./verify-deployment.mjs');
  const later = { ...MAIN2, keyStates: [{ ...MAIN2.keyStates[0], counter: 25 }] };
  const r = checkOneV2(later, GENUINE[MAIN2.address]);
  assert.equal(r.ok, false);
  assert.equal(r.failed, 0);
  assert.match(r.lines.join('\n'), /FAIL {2}maintenance authority: 1 key\(s\), threshold 1, counter 24, in none/);
  assert.equal(checkOneV2(MAIN2, GENUINE[MAIN2.address]).ok, true);
});

test('a circuit missing, and one the build does not have: both named, exit 1', async () => {
  const s = load9(MAIN);
  const rebuilt = new v9.ContractState();
  for (const n of s.operations()) if (n !== 'discharge') rebuilt.setOperation(n, s.operation(n));
  rebuilt.setOperation('rewriteHolder', opWith(s.operation('anchor').verifierKey));
  rebuilt.maintenanceAuthority = s.maintenanceAuthority;
  serve('one', { ...GENUINE, [MAIN]: hex(rebuilt) });
  const { code, out } = await verify(['--indexer', `${base}/one`, '--contract', 'veilcore']);
  assert.equal(code, 1, out);
  assert.match(out, /FAIL {2}discharge +not on chain/);
  assert.match(out, /FAIL {2}rewriteHolder +on chain, but not a circuit of the published build/);
});

test('the claims contract with a live maintenance key: the authority FAILs, exit 1', async () => {
  serve('one', {
    ...GENUINE,
    [CLAIMS]: edited(CLAIMS, (s) => (s.maintenanceAuthority = new v9.ContractMaintenanceAuthority([v9.signatureVerifyingKey(v9.sampleSigningKey())], 1, 2n))),
  });
  const { code, out } = await verify(['--indexer', `${base}/one`, '--contract', 'veilcore-claims']);
  assert.equal(code, 1, out);
  assert.match(out, /FAIL {2}maintenance authority: 1 key\(s\), threshold 1, counter 2 \(published: retired \(empty committee\)/);
  assert.match(out, /5 of 5 circuits match/);
});

test('a Ledger 8 state with the same keys (a network before its fork) also passes', async () => {
  const s9 = load9(MAIN);
  const s8 = new v8.ContractState();
  for (const n of s9.operations()) {
    const op = new v8.ContractOperation();
    op.verifierKey = s9.operation(n).verifierKey;
    s8.setOperation(n, op);
  }
  s8.maintenanceAuthority = new v8.ContractMaintenanceAuthority([v8.signatureVerifyingKey(v8.sampleSigningKey())], 1, 16n);
  serve('one', { ...GENUINE, [MAIN]: hex(s8) });
  const { code, out } = await verify(['--indexer', `${base}/one`, '--contract', 'veilcore']);
  assert.equal(code, 0, out);
  assert.match(out, /state read in Ledger 8 format/);
});

test('two indexers: agreeing passes; disagreeing cannot check that contract (exit 2), not FAIL', async () => {
  serve('one', { ...GENUINE });
  serve('two', { ...GENUINE });
  let r = await verify(['--indexer', `${base}/one`, '--second-indexer', `${base}/two`]);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /both indexers report the same verifier key for every circuit and the same maintenance authority \(the same state, byte for byte\)/);
  serve('two', { ...GENUINE, [CLAIMS]: edited(CLAIMS, (s) => (s.maintenanceAuthority = new v9.ContractMaintenanceAuthority([], 1, 2n))) });
  r = await verify(['--indexer', `${base}/one`, '--second-indexer', `${base}/two`]);
  assert.equal(r.code, 2, r.out);
  assert.match(r.out, /CANNOT CHECK {2}the two indexers report different verifier keys or maintenance authority for this contract \(maintenance authority;/);
  assert.match(r.out, /RESULT: CANNOT CHECK: veilcore-claims \(the indexers disagree.*The rest matches: 53 of 53 circuits\./);
  assert.doesNotMatch(r.out, /FAIL|chain does not match/);
  // A contract that really differs is still a FAIL (exit 1), with the disagreement named.
  serve('one', { ...GENUINE, [MAIN]: edited(MAIN, (s) => s.setOperation('proveLicense', opWith(s.operation('anchor').verifierKey))) });
  serve('two', {
    ...GENUINE,
    [MAIN]: edited(MAIN, (s) => s.setOperation('proveLicense', opWith(s.operation('anchor').verifierKey))),
    [CLAIMS]: edited(CLAIMS, (s) => (s.maintenanceAuthority = new v9.ContractMaintenanceAuthority([], 1, 2n))),
  });
  r = await verify(['--indexer', `${base}/one`, '--second-indexer', `${base}/two`]);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /RESULT: FAIL\..*52 of 53 circuits match\. Not checked \(indexers disagree or could not be read\): veilcore-claims\./);
});

test('two indexers a batch apart: the ledger data differs, the keys and authority agree, so it checks (exit 0)', async () => {
  // The main contract's data changes with every anchored batch; the verdict does not rest on it.
  const later = edited(MAIN, (s) => (s.data = new v9.ChargedState(v9.StateValue.newArray().arrayPush(v9.StateValue.newNull()))));
  assert.notEqual(later, GENUINE[MAIN]);
  serve('one', { ...GENUINE });
  serve('two', { ...GENUINE, [MAIN]: later });
  const r = await verify(['--indexer', `${base}/one`, '--second-indexer', `${base}/two`]);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /the rest of the state differs, as it does between batches; it is not what is checked/);
  assert.match(r.out, /RESULT: PASS\..*\(58 of 58\)/);
});

test('two indexers that disagree about one verifier key: that circuit named, exit 2, not FAIL', async () => {
  serve('one', { ...GENUINE });
  serve('two', { ...GENUINE, [MAIN]: edited(MAIN, (s) => s.setOperation('proveLicense', opWith(s.operation('anchor').verifierKey))) });
  const r = await verify(['--indexer', `${base}/one`, '--second-indexer', `${base}/two`, '--contract', 'veilcore']);
  assert.equal(r.code, 2, r.out);
  assert.match(r.out, /different verifier keys or maintenance authority for this contract \(proveLicense;/);
  assert.match(r.out, /RESULT: CANNOT CHECK: veilcore \(the indexers disagree/);
  assert.doesNotMatch(r.out, /FAIL/);
});

test('a real FAIL still wins when the second indexer gives an unreadable state for another contract (exit 1)', async () => {
  const bad = edited(MAIN, (s) => s.setOperation('proveLicense', opWith(s.operation('anchor').verifierKey)));
  serve('one', { ...GENUINE, [MAIN]: bad });
  serve('two', { ...GENUINE, [MAIN]: bad, [CLAIMS]: '00ff00ff' });
  const r = await verify(['--indexer', `${base}/one`, '--second-indexer', `${base}/two`]);
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /CANNOT CHECK {2}A state the indexers gave could not be read/);
  assert.match(r.out, /RESULT: FAIL\..*Not checked \(indexers disagree or could not be read\): veilcore-claims\./);
});

test('an unreadable state from the first indexer leaves that contract not checked (exit 2)', async () => {
  serve('one', { ...GENUINE, [CLAIMS]: '00ff00ff' });
  const r = await verify(['--indexer', `${base}/one`]);
  assert.equal(r.code, 2, r.out);
  assert.match(r.out, /CANNOT CHECK {2}The state the indexer gave for veilcore-claims could not be read/);
  assert.match(r.out, /RESULT: CANNOT CHECK: veilcore-claims/);
  assert.doesNotMatch(r.out, /RESULT: (PASS|FAIL)/);
});

test('cannot check (exit 2): indexer down, no such contract, wrong network, bad arguments', async () => {
  let r = await verify(['--indexer', `${base}/down`]);
  assert.equal(r.code, 2, r.out);
  assert.match(r.out, /CANNOT CHECK: The indexer at 127\.0\.0\.1:\d+ answered HTTP 503/);
  serve('one', {});
  r = await verify(['--indexer', `${base}/one`]);
  assert.equal(r.code, 2, r.out);
  assert.match(r.out, /has no contract at a04de0a2/);
  r = await verify(['--indexer', 'https://indexer.preprod.midnight.network/api/v4/graphql']);
  assert.equal(r.code, 2);
  assert.match(r.out, /is a preprod indexer, but the network is mainnet/);
  r = await verify(['--indexer', 'http://indexer.example.org/graphql']);
  assert.match(r.out, /must be https/);
  r = await verify(['--network', 'testnet-02']);
  assert.match(r.out, /No deployments file for "testnet-02"/);
  r = await verify(['--frobnicate']);
  assert.equal(r.code, 2);
  assert.match(r.out, /Unknown argument --frobnicate/);
});

test('indexer choice: the relay by default with the site origin; a Blockfrost id from the environment, never shown', () => {
  let ix = chooseIndexers(parseArgs([]), d, {});
  assert.equal(ix.first.url, 'https://veilcore-indexer-relay-production.up.railway.app/indexer');
  assert.deepEqual(ix.first.headers, { origin: 'https://veilcore.org' });
  assert.equal(ix.first.operator, 'VeilCore');
  ix = chooseIndexers(parseArgs([]), d, { VEILCORE_BLOCKFROST_PROJECT_ID: 'mainnetAbCdEf123456' });
  assert.equal(ix.first.url, 'https://midnight-mainnet.blockfrost.io/api/v0?project_id=mainnetAbCdEf123456');
  assert.equal(ix.first.shown, 'midnight-mainnet.blockfrost.io');
  assert.deepEqual(ix.first.headers, {});
  ix = chooseIndexers(parseArgs(['--indexer', 'https://my.indexer.example/graphql']), d, { VEILCORE_BLOCKFROST_PROJECT_ID: 'mainnetAbCdEf123456' });
  assert.equal(ix.first.url, 'https://my.indexer.example/graphql');
  assert.throws(() => chooseIndexers(parseArgs(['--second-indexer', 'https://veilcore-indexer-relay-production.up.railway.app/indexer']), d, {}), /same indexer/);
  const pre = loadDeployments('preprod');
  assert.deepEqual(chooseIndexers(parseArgs(['--network', 'preprod']), pre, {}).first.headers, { origin: 'https://test.veilcore.org' });
});

// ── Any provider's endpoints, from settings (scripts/v2/midnight-endpoints.mjs) ──────────

const KEY = 'k3yK3yk3yK3yk3yK3yk3yK3y';
const OWN = {
  VEILCORE_MIDNIGHT_MAINNET_INDEXER_URL: 'https://indexer.example.org/api/v4/graphql',
  VEILCORE_MIDNIGHT_MAINNET_INDEXER_WS_URL: 'wss://indexer.example.org/api/v4/graphql/ws',
  VEILCORE_MIDNIGHT_MAINNET_NODE_URL: 'https://rpc.example.org',
  VEILCORE_MIDNIGHT_MAINNET_NODE_WS_URL: 'wss://rpc.example.org',
};
const message = (fn) => {
  try {
    fn();
  } catch (e) {
    return e.message;
  }
  return undefined;
};

test('endpoints: with no address setting, Blockfrost exactly as before', () => {
  assert.deepEqual(BLOCKFROST_VARS, { mainnet: 'VEILCORE_BLOCKFROST_PROJECT_ID', preprod: 'VEILCORE_BLOCKFROST_PREPROD_PROJECT_ID' });
  assert.equal(ownEndpointsFromEnv('mainnet', {}), undefined);
  assert.deepEqual(midnightEndpoints('mainnet', { VEILCORE_BLOCKFROST_PROJECT_ID: ' mainnetAbCdEf123456 ' }), {
    provider: 'blockfrost',
    network: 'mainnet',
    indexer: 'https://midnight-mainnet.blockfrost.io/api/v0?project_id=mainnetAbCdEf123456',
    indexerWS: 'wss://midnight-mainnet.blockfrost.io/api/v0/ws?project_id=mainnetAbCdEf123456',
    node: 'https://rpc.midnight-mainnet.blockfrost.io/?project_id=mainnetAbCdEf123456',
    nodeWS: 'wss://rpc.midnight-mainnet.blockfrost.io/?project_id=mainnetAbCdEf123456',
    headers: {},
    secrets: ['mainnetAbCdEf123456'],
  });
  assert.equal(
    midnightEndpoints('preprod', { VEILCORE_BLOCKFROST_PREPROD_PROJECT_ID: 'preprodAbCdEf123456' }).nodeWS,
    blockfrostEndpoints('preprod', 'preprodAbCdEf123456').nodeWS,
  );
  // One network's settings are never another's.
  assert.equal(ownEndpointsFromEnv('preprod', OWN), undefined);
});

test('endpoints: the four addresses of any provider win over Blockfrost; a key rides in the address and is a secret', () => {
  const e = midnightEndpoints('mainnet', { ...OWN, VEILCORE_BLOCKFROST_PROJECT_ID: 'mainnetAbCdEf123456', VEILCORE_MIDNIGHT_MAINNET_AUTH_QUERY: `api_key=${KEY}` });
  assert.equal(e.provider, 'settings');
  assert.equal(e.indexer, `https://indexer.example.org/api/v4/graphql?api_key=${KEY}`);
  assert.equal(e.indexerWS, `wss://indexer.example.org/api/v4/graphql/ws?api_key=${KEY}`);
  assert.equal(e.node, `https://rpc.example.org/?api_key=${KEY}`);
  assert.equal(e.nodeWS, `wss://rpc.example.org/?api_key=${KEY}`);
  assert.deepEqual(e.headers, {});
  assert.deepEqual(e.secrets, [KEY]);
  assert.equal(requireNoHeader(e), e);
  // A key the provider writes into the address itself (query, password or path) is a secret too.
  const inAddress = ownEndpointsFromEnv('mainnet', {
    ...OWN,
    VEILCORE_MIDNIGHT_MAINNET_INDEXER_URL: 'https://indexer.example.org/graphql?token=tokentoken1234',
    VEILCORE_MIDNIGHT_MAINNET_NODE_URL: 'https://user:passw0rdpassw0rd@rpc.example.org',
    VEILCORE_MIDNIGHT_MAINNET_NODE_WS_URL: 'wss://rpc.example.org/0123456789abcdef0123456789abcdef',
  });
  assert.deepEqual(inAddress.secrets, ['tokentoken1234', 'passw0rdpassw0rd', '0123456789abcdef0123456789abcdef']);
});

test('endpoints: all four or none, https and wss only, never another network, and no message repeats an address or key', () => {
  const v = endpointVars('mainnet');
  const { [v.nodeWS]: _drop, ...three } = OWN;
  assert.match(message(() => ownEndpointsFromEnv('mainnet', three)), /but not VEILCORE_MIDNIGHT_MAINNET_NODE_WS_URL\. Set all four addresses of the provider, or none/);
  for (const [name, bad] of [
    [v.indexer, `http://indexer.example.org/graphql?k=${KEY}`],
    [v.indexerWS, `https://indexer.example.org/ws?k=${KEY}`],
    [v.node, `wss://rpc.example.org/${KEY}`],
    [v.nodeWS, 'not an address'],
  ]) {
    const m = message(() => ownEndpointsFromEnv('mainnet', { ...OWN, [name]: bad }));
    assert.match(m, new RegExp(`^${name} must start with (https|wss)://\\.`));
    assert.doesNotMatch(m, new RegExp(KEY));
  }
  assert.match(
    message(() => ownEndpointsFromEnv('mainnet', { ...OWN, [v.node]: 'https://rpc.midnight-preprod.example.org' })),
    /^VEILCORE_MIDNIGHT_MAINNET_NODE_URL names preprod in its host or path, but the network is mainnet\. Nothing was read\.$/,
  );
  const pre = endpointVars('preprod');
  assert.match(
    message(() => ownIndexerFromEnv('preprod', { [pre.indexer]: 'https://midnight-mainnet.example.org/graphql' })),
    /^VEILCORE_MIDNIGHT_PREPROD_INDEXER_URL names mainnet in its host or path, but the network is preprod\. Nothing was read\.$/,
  );
  for (const bad of ['justakey', 'name=', 'na me=value', `k=${KEY} extra`]) {
    const m = message(() => ownEndpointsFromEnv('mainnet', { ...OWN, [v.authQuery]: bad }));
    assert.match(m, /_AUTH_QUERY must be name=value/);
    assert.doesNotMatch(m, new RegExp(KEY));
  }
  assert.match(message(() => ownEndpointsFromEnv('mainnet', { ...OWN, [v.authHeader]: `x-api-key ${KEY}` })), /_AUTH_HEADER must be "Name: value"/);
  assert.match(message(() => ownEndpointsFromEnv('mainnet', { ...OWN, [v.authHeader]: `x-api-key: ${KEY}\nx-other: 1` })), /_AUTH_HEADER must be/);
});

test('endpoints: a key with + / and = in it never reaches a printed address, in any form (apikey=Ab+cD/eF==gh12)', () => {
  const key = 'Ab+cD/eF==gh12';
  const e = ownEndpointsFromEnv('mainnet', { ...OWN, VEILCORE_MIDNIGHT_MAINNET_AUTH_QUERY: `apikey=${key}` });
  // The address carries it percent-encoded.
  assert.equal(e.nodeWS, 'wss://rpc.example.org/?apikey=Ab%2BcD%2FeF%3D%3Dgh12');
  for (const form of [key, 'Ab%2BcD%2FeF%3D%3Dgh12', 'Ab cD/eF==gh12']) assert.ok(e.secrets.includes(form), form);
  // A base64 key printed without its padding.
  const padded = ownEndpointsFromEnv('mainnet', { ...OWN, VEILCORE_MIDNIGHT_MAINNET_AUTH_QUERY: 'k=AbcD+eF/gh12==' });
  for (const form of ['AbcD+eF/gh12', 'AbcD%2BeF%2Fgh12']) assert.ok(padded.secrets.includes(form), form);
  // Replacing every secret in every address, and in the address as URL and as JSON print it, leaves nothing of the key.
  const scrubbed = (text) => [...e.secrets].sort((a, b) => b.length - a.length).reduce((t, x) => t.split(x).join('[redacted]'), text);
  const printed = [e.indexer, e.indexerWS, e.node, e.nodeWS, new URL(e.nodeWS).toString(), JSON.stringify({ url: e.indexer })].join(' ');
  assert.doesNotMatch(scrubbed(printed), /Ab|cD|eF|gh12/);
  // A key written into the address by the provider, in the query or as a short path part, too.
  const inAddress = ownEndpointsFromEnv('mainnet', {
    ...OWN,
    VEILCORE_MIDNIGHT_MAINNET_INDEXER_URL: 'https://indexer.example.org/graphql?token=Ab+cD/eF==gh12',
    VEILCORE_MIDNIGHT_MAINNET_NODE_WS_URL: 'wss://rpc.example.org/abcdEFGH',
  });
  assert.ok(inAddress.secrets.includes('Ab+cD/eF==gh12'));
  assert.ok(inAddress.secrets.includes('abcdEFGH'));
  // Plain words in a path are not secrets.
  assert.deepEqual(ownEndpointsFromEnv('mainnet', OWN).secrets, []);
});

test('endpoints: a path that names the other network is refused, as a host is', () => {
  for (const [name, url] of [
    ['VEILCORE_MIDNIGHT_MAINNET_NODE_WS_URL', 'wss://rpc.example.org/preprod/rpc'],
    ['VEILCORE_MIDNIGHT_MAINNET_INDEXER_URL', 'https://indexer.example.org/testnet/graphql'],
    ['VEILCORE_MIDNIGHT_MAINNET_INDEXER_WS_URL', 'wss://indexer.example.org/%70review/ws'],
  ]) {
    const m = message(() => ownEndpointsFromEnv('mainnet', { ...OWN, [name]: url }));
    assert.match(m, new RegExp(`^${name} names (preprod|testnet|preview) in its host or path`));
    assert.doesNotMatch(m, /example\.org/);
  }
});

test('endpoints: a key set without the addresses is not used silently: a warning, naming settings only', () => {
  const lines = [];
  const e = midnightEndpoints('mainnet', { VEILCORE_BLOCKFROST_PROJECT_ID: 'mainnetAbCdEf123456', VEILCORE_MIDNIGHT_MAINNET_AUTH_QUERY: `k=${KEY}` }, (l) => lines.push(l));
  assert.equal(e.provider, 'blockfrost');
  assert.equal(lines.length, 1);
  assert.match(lines[0], /^Warning: VEILCORE_MIDNIGHT_MAINNET_AUTH_QUERY is set, but not all four addresses of the provider, so the key is not used/);
  assert.doesNotMatch(lines[0], new RegExp(KEY));
  midnightEndpoints('mainnet', { VEILCORE_BLOCKFROST_PROJECT_ID: 'mainnetAbCdEf123456' }, (l) => lines.push(l));
  assert.equal(lines.length, 1, 'no key setting, no warning');
  assert.equal(unusedAuthWarning('preprod', { VEILCORE_MIDNIGHT_MAINNET_AUTH_HEADER: 'x: y' }), undefined, 'only the network asked about');
  // verify:deployment says it too, when the indexer address is missing.
  const said = [];
  const ix = chooseIndexers(parseArgs([]), d, { VEILCORE_MIDNIGHT_MAINNET_AUTH_HEADER: `x-api-key: ${KEY}` }, (l) => said.push(l));
  assert.equal(ix.first.operator, 'VeilCore');
  assert.match(said[0], /AUTH_HEADER is set, but not VEILCORE_MIDNIGHT_MAINNET_INDEXER_URL of the provider/);
});

test('endpoints: a header key is kept for requests a tool makes itself, and refused where the wallet and midnight-js would drop it', () => {
  const v = endpointVars('mainnet');
  const e = ownEndpointsFromEnv('mainnet', { ...OWN, [v.authHeader]: `Authorization: Bearer ${KEY}` });
  assert.deepEqual(e.headers, { authorization: `Bearer ${KEY}` });
  assert.deepEqual(e.secrets, [`Bearer ${KEY}`, KEY]);
  const m = message(() => requireNoHeader(e));
  assert.match(m, /VEILCORE_MIDNIGHT_MAINNET_AUTH_HEADER is set, but this tool reaches the chain through the wallet and midnight-js, which cannot send a header/);
  assert.doesNotMatch(m, new RegExp(KEY));
});

test('endpoints: with nothing set the message offers a provider first and does not send anyone to open a Blockfrost account', () => {
  const m = message(() => midnightEndpoints('mainnet', {}));
  assert.equal(m, noEndpointsMessage('mainnet'));
  assert.match(m, /VEILCORE_MIDNIGHT_MAINNET_INDEXER_URL, VEILCORE_MIDNIGHT_MAINNET_INDEXER_WS_URL, VEILCORE_MIDNIGHT_MAINNET_NODE_URL and VEILCORE_MIDNIGHT_MAINNET_NODE_WS_URL/);
  assert.match(m, /read -s VEILCORE_BLOCKFROST_PROJECT_ID/);
  assert.match(m, /project id you already have/);
  assert.match(m, /takes no new accounts since 1 December 2026/);
  assert.doesNotMatch(m, /create a/i);
  assert.match(message(() => midnightEndpoints('preprod', { VEILCORE_BLOCKFROST_PREPROD_PROJECT_ID: 'short' })), /VEILCORE_MIDNIGHT_PREPROD_INDEXER_URL/);
  assert.match(message(() => midnightEndpoints('preview', {})), /for mainnet and preprod/);
});

test('indexer choice: a provider indexer from the environment comes before the Blockfrost id, with its key, and only its host is shown', () => {
  const env = {
    VEILCORE_MIDNIGHT_MAINNET_INDEXER_URL: 'https://indexer.example.org/api/v4/graphql',
    VEILCORE_MIDNIGHT_MAINNET_AUTH_HEADER: `x-api-key: ${KEY}`,
    VEILCORE_BLOCKFROST_PROJECT_ID: 'mainnetAbCdEf123456',
  };
  let ix = chooseIndexers(parseArgs([]), d, env);
  assert.equal(ix.first.url, 'https://indexer.example.org/api/v4/graphql');
  assert.equal(ix.first.shown, 'indexer.example.org');
  assert.deepEqual(ix.first.headers, { 'x-api-key': KEY });
  assert.equal(ix.first.operator, 'the provider in your settings');
  // --indexer still wins, and gets no key.
  ix = chooseIndexers(parseArgs(['--indexer', 'https://my.indexer.example/graphql']), d, env);
  assert.equal(ix.first.url, 'https://my.indexer.example/graphql');
  assert.deepEqual(ix.first.headers, {});
  // A preprod setting is not used for mainnet, and a wrong one stops the check without its text.
  assert.equal(chooseIndexers(parseArgs([]), d, { VEILCORE_MIDNIGHT_PREPROD_INDEXER_URL: 'https://p.example.org/graphql' }).first.operator, 'VeilCore');
  assert.throws(
    () => chooseIndexers(parseArgs([]), d, { VEILCORE_MIDNIGHT_MAINNET_INDEXER_URL: `http://indexer.example.org/?k=${KEY}` }),
    (e) => /INDEXER_URL must start with https/.test(e.message) && !e.message.includes(KEY),
  );
});

test('a provider answering 403: the message is about the key, never Blockfrost, and never the address', async () => {
  assert.match(refused403('https://indexer.example.org/graphql?k=abc'), /^The provider refused the request \(403\)/);
  assert.equal(refused403('https://midnight-mainnet.blockfrost.io/api/v0?project_id=x'), BLOCKFROST_403);
  const { first } = chooseIndexers(parseArgs([]), d, { VEILCORE_MIDNIGHT_MAINNET_INDEXER_URL: 'https://indexer.example.org/graphql', VEILCORE_MIDNIGHT_MAINNET_AUTH_QUERY: `k=${KEY}` });
  const real = globalThis.fetch;
  let sent;
  try {
    globalThis.fetch = async (url, init) => {
      sent = { url: String(url), headers: init.headers };
      return new Response('Forbidden', { status: 403 });
    };
    const e = await fetchStateHex(first, MAIN).then(() => undefined, (x) => x);
    assert.match(e?.message, /^The provider refused the request \(403\)/);
    assert.doesNotMatch(e.message, /Blockfrost|example\.org/);
    assert.doesNotMatch(e.message, new RegExp(KEY));
    assert.equal(sent.url, `https://indexer.example.org/graphql?k=${KEY}`);
  } finally {
    globalThis.fetch = real;
  }
});

test('the project id never appears in the output', async () => {
  const secret = 'mainnetZZsecretZZ0042';
  // Point the Blockfrost entry at nothing reachable: the run fails to connect, and the error
  // names only the host.
  const r = await verify([], { VEILCORE_BLOCKFROST_PROJECT_ID: secret, HTTPS_PROXY: '', https_proxy: '' });
  assert.equal(r.code, 2);
  assert.doesNotMatch(r.out, new RegExp(secret));
  assert.match(r.out, /midnight-mainnet\.blockfrost\.io/);
});

test('the default relay request carries the site origin and the documented query', async () => {
  seen.length = 0;
  serve('one', { ...GENUINE });
  await verify(['--indexer', `${base}/one`, '--contract', 'veilcore']);
  // --contract veilcore names the main contract of both versions.
  assert.equal(seen.length, 2);
  assert.equal(seen[0].origin, undefined, 'a user-given indexer gets no Origin header');
  assert.match(JSON.parse(seen[0].body).query, /contractAction\(address: \$address\) \{ state \}/);
});

test('Blockfrost answering 403: the message says the project must be a Midnight project, not a Cardano one', async () => {
  assert.equal(
    BLOCKFROST_403,
    "Blockfrost refused this project id (403). It must be a Midnight Mainnet project (or Midnight Preprod for preprod), not a Cardano project. Check the project's network on the Blockfrost dashboard.",
  );
  assert.equal(isBlockfrostUrl('https://midnight-mainnet.blockfrost.io/api/v0?project_id=x'), true);
  assert.equal(isBlockfrostUrl('https://veilcore-indexer-relay-production.up.railway.app/indexer'), false);
  assert.equal(isBlockfrostUrl('https://blockfrost.io.example.org/'), false);
  const real = globalThis.fetch;
  const bf = { url: 'https://midnight-mainnet.blockfrost.io/api/v0?project_id=mainnetZZsecretZZ0042', shown: 'midnight-mainnet.blockfrost.io', headers: {} };
  const other = { url: 'https://indexer.example.org/graphql', shown: 'indexer.example.org', headers: {} };
  try {
    globalThis.fetch = async () => new Response('Forbidden', { status: 403 });
    for (const call of [() => fetchStateHex(bf, MAIN), () => fetchTx(bf, { txHash: 'ab'.repeat(32) })]) {
      const e = await call().then(() => undefined, (x) => x);
      assert.equal(e?.message, BLOCKFROST_403);
      assert.doesNotMatch(e.message, /secret/);
    }
    // Another indexer's 403 is reported as it was.
    const e = await fetchStateHex(other, MAIN).then(() => undefined, (x) => x);
    assert.equal(e?.message, 'The indexer at indexer.example.org answered HTTP 403.');
  } finally {
    globalThis.fetch = real;
  }
});

// A provider that takes the key as the first part of the host name (Demeter's way).
const HOST_KEY = 'midnightgraphql1qqsecret0123';
const HOST_KEYED = `https://${HOST_KEY}.midnight-mainnet.midnight-graphql-m1.dmtr.host/api/v4/graphql`;

test('a key in the host name: kept in the address, and hidden wherever a tool prints', () => {
  const env = {
    ...OWN,
    VEILCORE_MIDNIGHT_MAINNET_INDEXER_URL: HOST_KEYED,
    VEILCORE_MIDNIGHT_MAINNET_INDEXER_WS_URL: HOST_KEYED.replace('https', 'wss') + '/ws',
    VEILCORE_MIDNIGHT_MAINNET_NODE_URL: 'https://midnightrpc1qqsecret4567.midnight-mainnet.midnight-rpc-m1.dmtr.host/',
    VEILCORE_MIDNIGHT_MAINNET_NODE_WS_URL: 'wss://midnightrpc1qqsecret4567.midnight-mainnet.midnight-rpc-m1.dmtr.host/',
  };
  const e = midnightEndpoints('mainnet', env);
  assert.ok(e.indexer.includes(HOST_KEY));
  const scrub = (text) => [...e.secrets].sort((a, b) => b.length - a.length).reduce((t, x) => t.split(x).join('[redacted]'), text);
  for (const text of [e.indexer, e.nodeWS, `getaddrinfo ENOTFOUND ${new URL(e.indexerWS).hostname}`, `key ${HOST_KEY} refused`, 'midnightrpc1qqsecret4567'])
    assert.doesNotMatch(scrub(text), /qqsecret/, text);
  // The ordinary provider's host is still shown, and nothing new is a secret in it.
  assert.deepEqual(midnightEndpoints('mainnet', OWN).secrets, []);

  assert.equal(shownHost(new URL(HOST_KEYED).host), '[hidden].midnight-mainnet.midnight-graphql-m1.dmtr.host');
  for (const h of ['indexer.example.org', 'midnight-mainnet.blockfrost.io', '127.0.0.1:8088', 'localhost:4000', '[::1]:4000']) assert.equal(shownHost(h), h);
  const { first } = chooseIndexers(parseArgs([]), d, env);
  assert.equal(first.url, HOST_KEYED);
  assert.equal(first.shown, '[hidden].midnight-mainnet.midnight-graphql-m1.dmtr.host');
});

test('verify:deployment never prints a key, wherever it was given and whatever the indexer or an error says', async () => {
  // Offline: the names do not resolve, or the arguments are refused.
  const env = { VEILCORE_MIDNIGHT_MAINNET_INDEXER_URL: 'https://midnightgraphql1qqsecret0123.midnight-mainnet.provider.invalid/graphql' };
  const cases = [
    [[], env],
    [['--indexer', HOST_KEYED.replace('midnight-mainnet', 'midnight-preprod')], {}],
    [['--second-indexer', HOST_KEYED.replace('midnight-mainnet', 'midnight-preprod')], env],
    [[HOST_KEYED], {}],
    [[], { [secondIndexerVar('mainnet')]: HOST_KEYED.replace('midnight-mainnet', 'midnight-preprod') }],
  ];
  for (const [args, extra] of cases) {
    const child = spawn(process.execPath, ['--experimental-strip-types', '--no-warnings', '--import', './api/test-ts-resolve.mjs', 'scripts/verify-deployment.mjs', ...args], {
      cwd: ROOT,
      env: { PATH: process.env.PATH, ...extra },
    });
    let out = '';
    child.stdout.on('data', (c) => (out += c));
    child.stderr.on('data', (c) => (out += c));
    const code = await new Promise((r) => child.on('close', r));
    assert.equal(code, 2, out);
    assert.match(out, /CANNOT CHECK/);
    assert.doesNotMatch(out, /qqsecret/, JSON.stringify(args));
  }
  // Pasted with quotes, or with the setting's name in front: refused, and hidden all the same.
  for (const v of [`"${HOST_KEYED}"`, `VEILCORE_MIDNIGHT_MAINNET_INDEXER_URL=${HOST_KEYED}`, `export X_URL='${HOST_KEYED}'`, `INDEXER_URL=${HOST_KEY}`, HOST_KEY])
    assert.doesNotMatch(hide(`bad address ${v}, ${HOST_KEY}`, runSecrets([], { VEILCORE_MIDNIGHT_MAINNET_INDEXER_URL: v })), /qqsecret/, v);
  // An indexer that repeats its own address in an error, and an error of our own with a stack.
  const secrets = runSecrets(['--indexer', HOST_KEYED], { VEILCORE_MIDNIGHT_MAINNET_AUTH_HEADER: `x-api-key: ${KEY}` });
  const e = new Error(`refused ${HOST_KEYED} with ${KEY}`);
  assert.doesNotMatch(hide(e.stack, secrets), /qqsecret/);
  assert.ok(!hide(e.stack, secrets).includes(KEY));
  assert.equal(hide('veilcore-indexer-relay-production.up.railway.app', runSecrets(['--indexer', d.indexers[0].url], {})), 'veilcore-indexer-relay-production.up.railway.app');
});

test('a key on the command line is warned about; a second indexer with a key goes in the environment', () => {
  const lines = [];
  chooseIndexers(parseArgs(['--indexer', HOST_KEYED, '--second-indexer', `https://indexer.example.org/graphql?api_key=${KEY}`]), d, {}, (l) => lines.push(l));
  assert.equal(lines.length, 2);
  assert.match(lines[0], /--indexer address looks like it carries a key.*VEILCORE_MIDNIGHT_MAINNET_INDEXER_URL with `read -s`/);
  assert.match(lines[1], /VEILCORE_MIDNIGHT_MAINNET_SECOND_INDEXER_URL/);
  assert.ok(!lines.join().includes(KEY) && !/qqsecret/.test(lines.join()));
  lines.length = 0;
  const { first, second } = chooseIndexers(parseArgs(['--indexer', 'https://indexer.example.org/graphql']), d, { [secondIndexerVar('mainnet')]: HOST_KEYED }, (l) => lines.push(l));
  assert.deepEqual(lines, []);
  assert.equal(first.shown, 'indexer.example.org');
  assert.equal(second.url, HOST_KEYED);
  assert.doesNotMatch(second.shown, /qqsecret/);
  // With neither, as before: the relay alone, by its name, and no warning.
  const plain = chooseIndexers(parseArgs([]), d, {}, (l) => lines.push(l));
  assert.equal(plain.first.shown, 'veilcore-indexer-relay-production.up.railway.app');
  assert.equal(plain.second, undefined);
  assert.deepEqual(lines, []);
});
