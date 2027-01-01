// Do VeilCore's deployed contracts carry the published build? One command, no secrets:
//
//   npm run verify:deployment -- --network mainnet
//
// For each contract in deployments/<network>.json it asks a public Midnight indexer for the
// contract's current state, and compares the SHA-256 of every circuit's verifier key in that
// state with the published one (the same hashes as docs/fingerprints.md and the zk-r4 release).
// A proof is checked on chain against the verifier key stored in the contract, so matching keys
// mean every call the chain accepts was proved against the published circuits. It also checks
// the maintenance authority (who could change the keys) against the file.
//
// The comparison is api/src/state-check.ts's `checkContractState`, the check the registry and
// the partner kit run before trusting a state; the state is decoded by
// contract/src/contract-state.ts, which reads both Ledger 8 and Ledger 9 states. Neither needs
// the compiled contract, so this runs on a fresh clone after `npm ci`, with no compiler.
//
// Options:
//   --network mainnet|preprod   default mainnet
//   --contract <name>           only veilcore or veilcore-claims
//   --indexer <url>             an indexer GraphQL URL of your choice
//                               (an address with a key in it does not belong on a command line, where
//                               the shell keeps it: put it in the environment, below)
//   --second-indexer <url>      a second indexer; both must report the same verifier key for
//                               every circuit and the same maintenance authority (if they don't,
//                               the run cannot check that contract: exit 2). The rest of the
//                               state (the ledger data, which changes with every anchored batch)
//                               is not compared: the verdict does not rest on it.
//
// With no --indexer: a provider's indexer of your own from the environment is used if set
// (VEILCORE_MIDNIGHT_MAINNET_INDEXER_URL, with an optional key in ..._AUTH_QUERY or
// ..._AUTH_HEADER; scripts/v2/midnight-endpoints.mjs), then a Blockfrost project id in the
// variable the file names (VEILCORE_BLOCKFROST_PROJECT_ID on mainnet); otherwise VeilCore's public
// read-only relay. The relay is run by VeilCore: for an independent check, use an indexer you
// choose. The project id is never printed; only host names are, and a part of a host name that
// could be a key (https://<key>.provider.example) shows as [hidden]. A second indexer whose address
// has a key goes in VEILCORE_MIDNIGHT_MAINNET_SECOND_INDEXER_URL (or ..._PREPROD_...).
//
// CONTRACT v2 (docs/contract-v2.md 3.3 and 5), before it is pinned:
//
//   npm run verify:deployment -- --network mainnet --v2-record FILE [--receipt FILE ...]
//
// FILE is the deploy-session record `npm run deploy-v2 -w bboard-cli` wrote; --receipt is the
// launcher's receipt of the committee handover, once it has happened (one per contract). Checked
// against docs/fingerprints-v2.md (--fingerprints FILE for another copy): every key, V4 only; the
// authority (the temporary key before the handover, the 2-of-3 committee after it); and every
// maintenance update since the deploy, read from the chain (scripts/v2/history.mjs). Calls are
// never refused: anyone can make one. deployments/<network>.json is read only for its indexers.
//
// Exit 0: every circuit and authority matches. Exit 1: something differs (the output names it).
// Exit 2: the check could not be made (bad arguments, an indexer unreachable or refusing, two
// indexers disagreeing about the keys or the authority), or the script itself failed with an
// internal error (printed as is): no verdict either way.
// SPDX-License-Identifier: Apache-2.0
import { createHash } from 'node:crypto';
import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { inspect } from 'node:util';
import { loadDeployments, verifierPins } from './deployments.mjs';
import { ContractStateMismatchError, authorityReport, checkContractState } from '../api/src/state-check.js';
import { readContractStateHex, stateEraOf } from '../contract/src/contract-state.js';
import { loadFingerprintsV2, FINGERPRINTS_V2 } from './v2/fingerprints.mjs';
import { readSession } from './v2/session.mjs';
import { fromHex, stateFacts, txFacts } from './v2/ledger.mjs';
import { checkV2Contract } from './v2/history.mjs';
import { constructorDataHex } from './v2/constructor.mjs';
import { isBlockfrostUrl, refused403 } from './v2/blockfrost.mjs';
import { addressSecrets, carriesKey, endpointVars, ownIndexerFromEnv, secondIndexerVar, shownHost, unusedAuthWarning, valueForms } from './v2/midnight-endpoints.mjs';

const USAGE =
  'Usage: npm run verify:deployment -- [--network mainnet|preprod] [--contract veilcore|veilcore-claims] [--indexer <url>] [--second-indexer <url>]\n' +
  '       contract v2: add --v2-record FILE [--receipt FILE ...] [--fingerprints FILE]';

export const STATE_QUERY = 'query VEILCORE_STATE($address: HexEncoded!) { contractAction(address: $address) { state } }';

class CannotCheck extends Error {}

/** The indexers named in deployments/*.json: public addresses. */
const PUBLISHED_INDEXERS = () =>
  ['mainnet', 'preprod'].flatMap((n) => {
    try {
      return loadDeployments(n).indexers.map((i) => i.url);
    } catch {
      return [];
    }
  });

const sha256Hex = (b) => createHash('sha256').update(b).digest('hex');
const hostOf = (url) => {
  try {
    return new URL(url).host.toLowerCase();
  } catch {
    return '';
  }
};
const namesNetwork = (url, n) => new RegExp(`(^|[.-])${n}([.-]|$)`).test(hostOf(url).replace(/:\d+$/, ''));

export const parseArgs = (argv) => {
  const o = {
    network: 'mainnet',
    contract: undefined,
    indexer: undefined,
    secondIndexer: undefined,
    help: false,
    v2Record: undefined,
    receipts: [],
    fingerprints: undefined,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const val = () => {
      const v = argv[++i];
      if (v === undefined || v.startsWith('--')) throw new CannotCheck(`${a} needs a value.\n${USAGE}`);
      return v;
    };
    if (a === '--network') o.network = val();
    else if (a === '--contract') o.contract = val();
    else if (a === '--indexer') o.indexer = val();
    else if (a === '--second-indexer') o.secondIndexer = val();
    else if (a === '--v2-record') o.v2Record = val();
    else if (a === '--receipt') o.receipts.push(val());
    else if (a === '--fingerprints') o.fingerprints = val();
    else if (a === '--help' || a === '-h') o.help = true;
    else throw new CannotCheck(`Unknown argument ${a}.\n${USAGE}`);
  }
  if (o.v2Record === undefined && (o.receipts.length > 0 || o.fingerprints !== undefined))
    throw new CannotCheck(`--receipt and --fingerprints are for contract v2: give --v2-record too.\n${USAGE}`);
  return o;
};

/** An indexer to ask: its URL (possibly carrying a key), what to print for it, and any headers. */
const indexerFor = (url, d, label) => {
  let u;
  try {
    u = new URL(url);
  } catch {
    throw new CannotCheck(`${label} is not a URL.`);
  }
  if (u.protocol !== 'https:' && !['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname))
    throw new CannotCheck(`${label} must be https (plain http only on this computer).`);
  const known = d.indexers.find((i) => i.url === url);
  const other = d.network === 'mainnet' ? ['preprod', 'preview'] : ['mainnet'];
  for (const n of other)
    if (namesNetwork(url, n)) throw new CannotCheck(`${label} (${known ? u.host : shownHost(u.host)}) is a ${n} indexer, but the network is ${d.network}. Nothing was read.`);
  return {
    url,
    // VeilCore's own published addresses as they are; anyone else's without what could be a key.
    shown: known ? u.host : shownHost(u.host),
    operator: known?.operator,
    headers: known?.origin !== undefined ? { origin: known.origin } : {},
  };
};

/** Which indexer(s) to ask, from the options, the environment and the deployments file. */
export const chooseIndexers = (opts, d, env = process.env, warn = (line) => process.stderr.write(`${line}\n`)) => {
  let first;
  // A provider's indexer from the environment (scripts/v2/midnight-endpoints.mjs): its address
  // and key are never on the command line and never shown, only its host.
  let own;
  try {
    own = opts.indexer === undefined && (d.network === 'mainnet' || d.network === 'preprod') ? ownIndexerFromEnv(d.network, env) : undefined;
  } catch (e) {
    throw new CannotCheck(e instanceof Error ? e.message : String(e));
  }
  if (opts.indexer === undefined && own === undefined && (d.network === 'mainnet' || d.network === 'preprod')) {
    const unused = unusedAuthWarning(d.network, env, `${d.network === 'mainnet' ? 'VEILCORE_MIDNIGHT_MAINNET' : 'VEILCORE_MIDNIGHT_PREPROD'}_INDEXER_URL`);
    if (unused !== undefined) warn(unused);
  }
  if (opts.indexer !== undefined) first = indexerFor(opts.indexer, d, '--indexer');
  else if (own !== undefined)
    first = { url: own.indexer, shown: shownHost(own.host), operator: 'the provider in your settings', headers: { ...own.headers }, keyed: true };
  else {
    const bf = d.indexers.find((i) => i.projectIdEnv !== undefined && (env[i.projectIdEnv] ?? '').trim() !== '');
    if (bf !== undefined) {
      const id = env[bf.projectIdEnv].trim();
      if (!/^[A-Za-z0-9_-]{8,}$/.test(id)) throw new CannotCheck(`${bf.projectIdEnv} is set but is not a Blockfrost project id.`);
      first = { ...indexerFor(bf.url, d, bf.projectIdEnv), url: `${bf.url}?project_id=${encodeURIComponent(id)}`, operator: `${bf.operator}, your project` };
    } else {
      const relay = d.indexers.find((i) => i.projectIdEnv === undefined);
      if (relay === undefined) throw new CannotCheck(`deployments/${d.network}.json names no indexer that works without a key; give --indexer.`);
      first = indexerFor(relay.url, d, 'the relay');
    }
  }
  for (const [name, url] of [['--indexer', opts.indexer], ['--second-indexer', opts.secondIndexer]])
    if (url !== undefined && carriesKey(url) && !d.indexers.some((i) => i.url === url))
      warn(
        `Warning: the ${name} address looks like it carries a key, and your shell keeps commands in its history. ` +
          `Clear that line, and next time put the address in ${name === '--indexer' ? endpointVars(d.network).indexer : secondIndexerVar(d.network)} with \`read -s\` and \`export\`.`,
      );
  const secondFromEnv = opts.secondIndexer === undefined ? (env[secondIndexerVar(d.network)] ?? '').trim() : '';
  const second =
    opts.secondIndexer !== undefined
      ? indexerFor(opts.secondIndexer, d, '--second-indexer')
      : secondFromEnv !== ''
        ? indexerFor(secondFromEnv, d, secondIndexerVar(d.network))
        : undefined;
  if (second !== undefined && second.url === first.url) throw new CannotCheck('--second-indexer is the same indexer as the first; a second check needs a different one.');
  return { first, second };
};

/** The contract's current state, as the hex one indexer reports. */
export const fetchStateHex = async (ix, address, timeoutMs = 30_000) => {
  let res;
  try {
    res = await fetch(ix.url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...ix.headers },
      body: JSON.stringify({ query: STATE_QUERY, variables: { address } }),
      signal: AbortSignal.timeout(timeoutMs),
      redirect: 'error',
    });
  } catch (e) {
    throw new CannotCheck(`Could not reach the indexer at ${ix.shown} (${e?.cause?.code ?? e?.name ?? 'network error'}).`);
  }
  if (!res.ok) throw new CannotCheck(res.status === 403 && (isBlockfrostUrl(ix.url) || ix.keyed === true) ? refused403(ix.url) : `The indexer at ${ix.shown} answered HTTP ${res.status}.`);
  let body;
  try {
    body = await res.json();
  } catch {
    throw new CannotCheck(`The indexer at ${ix.shown} did not answer with JSON.`);
  }
  if (Array.isArray(body?.errors) && body.errors.length > 0)
    throw new CannotCheck(`The indexer at ${ix.shown} refused the query: ${String(body.errors[0]?.message ?? 'no message').slice(0, 200)}`);
  const hex = body?.data?.contractAction?.state;
  if (typeof hex !== 'string' || !/^(0x)?(?:[0-9a-fA-F]{2})+$/.test(hex))
    throw new CannotCheck(`The indexer at ${ix.shown} has no contract at ${address}.`);
  return hex.replace(/^0x/i, '').toLowerCase();
};

/** A contract version 2 state's keys and authority, read with Ledger 9's own types (scripts/v2/ledger.mjs). */
const v2Facts = (stateHex) => {
  const f = stateFacts(fromHex(stateHex));
  const a = f.authority;
  return {
    ops: f.ops,
    authority: { committee: a.committee.length, threshold: a.threshold, counter: a.counter, retired: a.threshold > a.committee.length },
  };
};

/** What the verdict rests on, from one state: each circuit's verifier key hash and the authority. */
export const verdictFacts = (stateHex) => {
  let state;
  try {
    state = readContractStateHex(stateHex);
  } catch (e) {
    // A contract version 2 state (V4 keys) is read with Ledger 9's own types.
    try {
      const f = v2Facts(stateHex);
      const keys = Object.fromEntries(Object.entries(f.ops).map(([n, o]) => [n, o.sha256]));
      return { keys, authority: { ...f.authority, counter: String(f.authority.counter) } };
    } catch {
      throw new CannotCheck(`A state the indexers gave could not be read: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  const keys = {};
  for (const n of state.operations()) {
    const name = typeof n === 'string' ? n : Buffer.from(n).toString('utf8');
    let vk;
    try {
      vk = state.operation(name)?.verifierKey;
    } catch {
      vk = undefined;
    }
    keys[name] = vk instanceof Uint8Array && vk.length > 0 ? sha256Hex(vk) : null;
  }
  const a = authorityReport(state);
  return { keys, authority: { committee: a.committee, threshold: a.threshold, counter: String(a.counter), retired: a.retired } };
};

/** Where two indexers' facts differ: the circuits, and "maintenance authority". Empty: they agree. */
export const factsDiffer = (x, y) => {
  const out = [...new Set([...Object.keys(x.keys), ...Object.keys(y.keys)])].sort().filter((n) => x.keys[n] !== y.keys[n]);
  if (JSON.stringify(x.authority) !== JSON.stringify(y.authority)) out.push('maintenance authority');
  return out;
};

const short = (h) => (h === undefined ? 'none' : `${h.slice(0, 16)}…`);

/**
 * One pinned contract version 2 entry against its current state: every verifier key published,
 * in slot V4, nothing else on chain, and the authority in one of the entry's key states. Its full
 * history (every maintenance update since the deploy) is checked with --v2-record.
 */
export const checkOneV2 = (c, stateHex) => {
  const lines = [];
  let f;
  try {
    f = v2Facts(stateHex);
  } catch (e) {
    throw new CannotCheck(`The state the indexer gave for ${c.name} (version 2) could not be read: ${e instanceof Error ? e.message : String(e)}`);
  }
  lines.push(`  contract version 2, read in Ledger 9 format (compactc ${c.compiler}); keys from docs/fingerprints-v2.md, slot V4`);
  const pins = verifierPins(c);
  const width = Math.max(...[...Object.keys(pins), ...Object.keys(f.ops)].map((n) => n.length));
  let failed = 0;
  for (const name of Object.keys(pins).sort()) {
    const o = f.ops[name];
    if (o?.sha256 === pins[name] && o.slot === 'v4') lines.push(`  PASS  ${name.padEnd(width)}  ${short(o.sha256)}`);
    else {
      failed++;
      const why =
        o === undefined
          ? 'not on chain'
          : o.sha256 === null
            ? 'on chain with no verifier key'
            : o.sha256 !== pins[name]
              ? `on chain ${short(o.sha256)}, published ${short(pins[name])}`
              : `the published key, but in slot ${String(o.slot)}, not V4`;
      lines.push(`  FAIL  ${name.padEnd(width)}  ${why}`);
    }
  }
  for (const name of Object.keys(f.ops).filter((n) => !(n in pins)).sort()) {
    failed++;
    lines.push(`  FAIL  ${name.padEnd(width)}  on chain, but not a circuit of the published build`);
  }
  const a = f.authority;
  const seen = a.retired ? `retired (empty committee), counter ${a.counter}` : `${a.committee} key(s), threshold ${a.threshold}, counter ${a.counter}`;
  const states = Array.isArray(c.keyStates) ? c.keyStates : [];
  const match = states.find(
    (s) =>
      s.retired === a.retired &&
      (s.retired || (s.committee === a.committee && s.threshold === a.threshold)) &&
      (s.counter === null || BigInt(s.counter) === a.counter),
  );
  lines.push(
    match !== undefined
      ? `  PASS  maintenance authority: ${seen} (published: ${match.label})`
      : `  FAIL  maintenance authority: ${seen}, in none of the published key states (${states.map((s) => s.label).join('; ') || 'none listed'})`,
  );
  const circuits = Object.keys(pins).length;
  lines.push(`  ${circuits - Math.min(failed, circuits)} of ${circuits} circuits match the published build.`);
  return { lines, ok: failed === 0 && match !== undefined, circuits, failed, authOk: match !== undefined, era: 'v9', authority: a };
};

/** Every line of one contract's check, and whether it passed. */
export const checkOne = (c, stateHex, network) => {
  if ((c.contractVersion ?? 1) === 2) return checkOneV2(c, stateHex);
  const lines = [];
  const bytes = Buffer.from(stateHex, 'hex');
  let era;
  let state;
  try {
    era = stateEraOf(new Uint8Array(bytes));
    state = readContractStateHex(stateHex);
  } catch (e) {
    throw new CannotCheck(`The state the indexer gave for ${c.name} could not be read: ${e instanceof Error ? e.message : String(e)}`);
  }
  lines.push(`  state read in Ledger ${era.slice(1)} format; the contract was compiled for Ledger ${c.ledgerVersion} (compactc ${c.compiler})`);

  const pins = verifierPins(c);
  const onChain = state.operations().map((n) => (typeof n === 'string' ? n : Buffer.from(n).toString('utf8')));
  const width = Math.max(...[...Object.keys(pins), ...onChain].map((n) => n.length));
  let failed = 0;
  for (const name of Object.keys(pins).sort()) {
    let vk;
    try {
      vk = onChain.includes(name) ? state.operation(name)?.verifierKey : undefined;
    } catch {
      vk = undefined;
    }
    const have = vk instanceof Uint8Array && vk.length > 0 ? sha256Hex(vk) : undefined;
    if (have === pins[name]) lines.push(`  PASS  ${name.padEnd(width)}  ${short(have)}`);
    else {
      failed++;
      const why = !onChain.includes(name) ? 'not on chain' : have === undefined ? 'on chain with no verifier key' : `on chain ${short(have)}, published ${short(pins[name])}`;
      lines.push(`  FAIL  ${name.padEnd(width)}  ${why}`);
    }
  }
  for (const name of onChain.filter((n) => !(n in pins)).sort()) {
    failed++;
    lines.push(`  FAIL  ${name.padEnd(width)}  on chain, but not a circuit of the published build`);
  }

  // The same verdict through the check the registry and the partner kit use, so this script
  // and they can never disagree about a state.
  let shared = 'pinned';
  try {
    shared = checkContractState(state, { verifierKeys: pins }, `${network} now`).keys;
  } catch (e) {
    if (!(e instanceof ContractStateMismatchError)) throw e;
    shared = 'refused';
  }
  if ((shared === 'pinned') !== (failed === 0)) throw new Error(`Internal error: the per-circuit comparison and checkContractState disagree for ${c.name}.`);

  const a = authorityReport(state);
  const want = c.maintenanceAuthority;
  const seen = a.retired ? `retired (empty committee), counter ${a.counter}` : `${a.committee} key(s), threshold ${a.threshold}, counter ${a.counter}`;
  const expected = want.retired ? 'retired (empty committee)' : `${want.committee} key(s), threshold ${want.threshold}`;
  const authOk =
    a.retired === want.retired &&
    (want.retired || (a.committee === want.committee && a.threshold === want.threshold)) &&
    (want.counter === null || a.counter === BigInt(want.counter));
  const counterNote = want.counter === null ? '; the counter is not recorded in the file, so it is reported only' : `, counter ${want.counter}`;
  lines.push(`  ${authOk ? 'PASS' : 'FAIL'}  maintenance authority: ${seen} (published: ${expected}${counterNote})`);
  const circuits = Object.keys(pins).length;
  lines.push(`  ${circuits - Math.min(failed, circuits)} of ${circuits} circuits match the published build.`);
  return { lines, ok: failed === 0 && authOk, circuits, failed, authOk, era, authority: a };
};

/**
 * Every key this run was given, in every form it can be printed in: in the addresses on the
 * command line and in the settings, and the key settings themselves. VeilCore's published relay
 * is not one, whatever its name looks like. Never throws.
 */
export const runSecrets = (argv, env = process.env) => {
  const out = new Set();
  const names = ['MAINNET', 'PREPROD'].flatMap((n) => [endpointVars(n), { second: secondIndexerVar(n) }].flatMap(Object.values));
  const published = PUBLISHED_INDEXERS();
  const texts = [...argv.filter((a) => !published.includes(a)), ...names.map((n) => (env[n] ?? '').trim())];
  for (const n of names.filter((x) => /_AUTH_(QUERY|HEADER)$/.test(x))) {
    const v = (env[n] ?? '').trim().replace(/^[^=:]*[=:]\s*/, '');
    for (const p of [v, ...v.split(/\s+/)]) for (const f of valueForms(p)) out.add(f);
  }
  for (const [n, v] of Object.entries(env)) if (/^VEILCORE_BLOCKFROST(_PREPROD)?_PROJECT_ID$/.test(n) && v) out.add(v.trim());
  for (const raw of texts) {
    // As it was pasted: with quotes around it, or NAME= in front, it still holds its key.
    const t = raw.trim().replace(/^(?:export\s+)?[A-Z][A-Z0-9_]{3,}\s*=\s*/, '').replace(/^["'`\u2018-\u201d<]+|["'`\u2018-\u201d>;,]+$/g, '');
    if (/^[A-Za-z0-9_-]{20,}$/.test(t) && /\d/.test(t)) out.add(t);
    // An address typed without its scheme is refused, and still holds its key.
    for (const a of [t, `https://${t}`]) {
      try {
        const url = new URL(a);
        if (!/^(https?|wss?):$/.test(url.protocol) || !url.hostname.includes('.')) continue;
        for (const s of addressSecrets(url)) out.add(s);
        break;
      } catch {
        // not an address
      }
    }
  }
  return [...out].filter((s) => s.length >= 8).sort((a, b) => b.length - a.length);
};

/** `text` with every one of `secrets` (runSecrets) replaced. */
export const hide = (text, secrets) => secrets.reduce((t, s) => t.split(s).join('[hidden]'), String(text));

export const run = async (argv, { env = process.env, log: print = console.log } = {}) => {
  // Everything this run prints passes here: an indexer's own error text can repeat its address.
  const secrets = runSecrets(argv, env);
  const log = (line) => print(hide(line, secrets));
  const opts = parseArgs(argv);
  if (opts.help) {
    log(USAGE);
    return 0;
  }
  if (opts.v2Record !== undefined) return runV2(opts, { env, log });
  let d;
  try {
    d = loadDeployments(opts.network);
  } catch (e) {
    throw new CannotCheck(e.message);
  }
  const contracts = d.contracts.filter((c) => opts.contract === undefined || c.name === opts.contract);
  if (contracts.length === 0) throw new CannotCheck(`No contract named ${opts.contract} in deployments/${d.network}.json.`);
  const { first, second } = chooseIndexers(opts, d, env);

  log(`VeilCore deployment check: ${d.network} (deployments/${d.network}.json)`);
  log(`Indexer: ${first.shown}${first.operator ? ` (${first.operator})` : ''}${second ? `; second indexer: ${second.shown}` : ''}`);
  if (first.operator === 'VeilCore' && second === undefined)
    log('Note: this relay is run by VeilCore. For a check that does not trust us, add --indexer or --second-indexer with one you choose.');

  let allOk = true;
  let circuits = 0;
  let matching = 0;
  // Contracts the two indexers report differently: not a finding about the chain, so the run
  // cannot say PASS or FAIL for them (exit 2), unless another contract already FAILs (exit 1).
  const disagree = [];
  for (const c of contracts) {
    log(`\n${c.name}  ${c.address}`);
    // A state that cannot be read, or a second indexer that fails, leaves this contract not
    // checked, so a FAIL found on another contract still ends the run with RESULT: FAIL, exit 1.
    // The first indexer being down or missing the contract still stops the run (exit 2).
    const hex = await fetchStateHex(first, c.address);
    let differ = [];
    let other;
    try {
      if (second !== undefined) {
        // Only what the verdict rests on is compared: the rest of the state changes with every
        // anchored batch, so two healthy indexers a block apart would rarely be byte-identical.
        other = await fetchStateHex(second, c.address);
        differ = other === hex ? [] : factsDiffer(verdictFacts(hex), verdictFacts(other));
      }
    } catch (e) {
      if (!(e instanceof CannotCheck)) throw e;
      disagree.push(c.name);
      log(`  CANNOT CHECK  ${e.message}`);
      continue;
    }
    if (second !== undefined) {
      if (differ.length > 0) {
        disagree.push(c.name);
        log(
          `  CANNOT CHECK  the two indexers report different verifier keys or maintenance authority for this contract (${differ.join(', ')}; one may be behind; try again shortly)`,
        );
        continue;
      }
      const rest = other === hex ? 'the same state, byte for byte' : 'the rest of the state differs, as it does between batches; it is not what is checked';
      log(`  both indexers report the same verifier key for every circuit and the same maintenance authority (${rest})`);
    }
    let r;
    try {
      r = checkOne(c, hex, d.network);
    } catch (e) {
      if (!(e instanceof CannotCheck)) throw e;
      disagree.push(c.name);
      log(`  CANNOT CHECK  ${e.message}`);
      continue;
    }
    for (const l of r.lines) log(l);
    circuits += r.circuits;
    matching += r.circuits - Math.min(r.failed, r.circuits);
    allOk &&= r.ok;
  }
  log('');
  const unchecked =
    disagree.length > 0 ? ` Not checked (indexers disagree or could not be read): ${disagree.join(', ')}.` : '';
  if (!allOk) {
    log(`RESULT: FAIL. The chain does not match deployments/${d.network}.json (see FAIL above): ${matching} of ${circuits} circuits match.${unchecked}`);
    return 1;
  }
  if (disagree.length > 0) {
    log(
      `RESULT: CANNOT CHECK: ${disagree.join(', ')} (the indexers disagree or a state could not be read; one may be behind; try again shortly).${circuits > 0 ? ` The rest matches: ${matching} of ${circuits} circuits.` : ''}`,
    );
    return 2;
  }
  log(
    `RESULT: PASS. On ${d.network}, every circuit's verifier key matches the published build (${matching} of ${circuits}), and each maintenance authority is as published.`,
  );
  return 0;
};

/* **********************************************************************
 * Contract v2, before it is pinned (--v2-record).
 */

export const TX_QUERY = `query VEILCORE_V2_TX($offset: TransactionOffset!) {
  transactions(offset: $offset) {
    hash
    raw
    block { height hash }
    ... on RegularTransaction { transactionResult { status } }
  }
}`;

/** One transaction, as one indexer reports it: its status, block and raw bytes. */
export const fetchTx = async (ix, ref, timeoutMs = 30_000) => {
  const offset = ref.txHash !== undefined ? { hash: ref.txHash } : { identifier: ref.txId };
  const label = ref.txHash ?? ref.txId;
  let res;
  try {
    res = await fetch(ix.url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...ix.headers },
      body: JSON.stringify({ query: TX_QUERY, variables: { offset } }),
      signal: AbortSignal.timeout(timeoutMs),
      redirect: 'error',
    });
  } catch (e) {
    throw new CannotCheck(`Could not reach the indexer at ${ix.shown} (${e?.cause?.code ?? e?.name ?? 'network error'}).`);
  }
  if (!res.ok) throw new CannotCheck(res.status === 403 && (isBlockfrostUrl(ix.url) || ix.keyed === true) ? refused403(ix.url) : `The indexer at ${ix.shown} answered HTTP ${res.status}.`);
  let body;
  try {
    body = await res.json();
  } catch {
    throw new CannotCheck(`The indexer at ${ix.shown} did not answer with JSON.`);
  }
  if (Array.isArray(body?.errors) && body.errors.length > 0)
    throw new CannotCheck(`The indexer at ${ix.shown} refused the query: ${String(body.errors[0]?.message ?? 'no message').slice(0, 200)}`);
  const list = body?.data?.transactions;
  const tx = Array.isArray(list) ? list[0] : list;
  if (tx === undefined || tx === null || typeof tx.raw !== 'string' || !/^(0x)?(?:[0-9a-fA-F]{2})+$/.test(tx.raw))
    throw new CannotCheck(`The indexer at ${ix.shown} has no transaction ${label}.`);
  return { status: tx.transactionResult?.status, blockHeight: tx.block?.height, raw: tx.raw.replace(/^0x/i, '') };
};

/** A launcher receipt (maintenance-done-*.json) of a handover, for this network and this contract. */
const readReceipt = (file, network) => {
  let r;
  try {
    r = JSON.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    throw new CannotCheck(`Could not read the receipt ${file}: ${e instanceof Error ? e.message : String(e)}`);
  }
  if (r?.network !== network) throw new CannotCheck(`${file} is a receipt for ${String(r?.network)}, not ${network}.`);
  const a = r?.request?.actions?.[0];
  if (a?.kind !== 'replace-authority' || !Array.isArray(a.committee))
    throw new CannotCheck(`${file} is not the receipt of a handover (a replace-authority to a committee).`);
  const ref = typeof r.transactionHash === 'string' ? { txHash: r.transactionHash } : typeof r.transaction === 'string' && /^[0-9a-f]+$/i.test(r.transaction) ? { txId: r.transaction.toLowerCase() } : undefined;
  if (ref === undefined) throw new CannotCheck(`${file} does not name the handover's transaction.`);
  return { address: String(r.contractAddress).toLowerCase(), ref, committee: a.committee.map((c) => String(c.publicKey).toLowerCase()) };
};

const runV2 = async (opts, { env, log }) => {
  let session;
  let fingerprints;
  let d;
  try {
    session = readSession(opts.v2Record);
    fingerprints = loadFingerprintsV2(opts.fingerprints ?? FINGERPRINTS_V2);
    d = loadDeployments(opts.network);
  } catch (e) {
    throw new CannotCheck(e.message);
  }
  if (session.network !== opts.network)
    throw new CannotCheck(`The record is for ${session.network}; this check is for ${opts.network}. Give --network ${session.network}.`);
  const names = Object.keys(session.contracts).filter((c) => opts.contract === undefined || c === opts.contract);
  if (names.length === 0) throw new CannotCheck(`No contract named ${opts.contract} in the record.`);
  const receipts = opts.receipts.map((f) => readReceipt(f, opts.network));
  const { first, second } = chooseIndexers(opts, d, env);

  log(`VeilCore contract v2 deployment check: ${opts.network} (record ${opts.v2Record}; keys from docs/fingerprints-v2.md)`);
  log(`Indexer: ${first.shown}${first.operator ? ` (${first.operator})` : ''}${second ? `; second indexer: ${second.shown}` : ''}`);
  if (fingerprints.fileSha256 !== session.fingerprintsSha256)
    log('Note: this docs/fingerprints-v2.md is not the copy the deploy used (its SHA-256 differs). The keys are checked against this one.');
  log('v2 is identified by its address in the record (and, after the pin, the pinned address), never by its contractVersion or predecessor fields.');

  let allOk = true;
  let circuits = 0;
  let matching = 0;
  const cannot = [];
  for (const name of names) {
    const c = session.contracts[name];
    log(`\n${name} (v2)  ${c.address ?? '(not deployed)'}`);
    if (c.address === null || c.deploy === null) {
      allOk = false;
      log('  FAIL  the record has no deploy for this contract');
      continue;
    }
    const handovers = receipts.filter((r) => r.address === c.address);
    if (handovers.length > 1) throw new CannotCheck(`Two receipts name ${name}'s address; give the handover's only.`);
    let r;
    try {
      const hex = await fetchStateHex(first, c.address);
      if (second !== undefined) {
        const other = await fetchStateHex(second, c.address);
        const differ = other === hex ? [] : factsDiffer(verdictFacts(hex), verdictFacts(other));
        if (differ.length > 0) throw new CannotCheck(`the two indexers report different verifier keys or authority (${differ.join(', ')})`);
      }
      let current;
      try {
        current = stateFacts(fromHex(hex));
      } catch (e) {
        throw new CannotCheck(`The state the indexer gave could not be read as a Ledger 9 state: ${e instanceof Error ? e.message : String(e)}`);
      }
      const read = async (ref) => {
        const t = await fetchTx(first, ref);
        let actions;
        try {
          actions = txFacts(fromHex(t.raw), c.address);
        } catch (e) {
          throw new CannotCheck(`Transaction ${ref.txHash ?? ref.txId} could not be read: ${e instanceof Error ? e.message : String(e)}`);
        }
        return { ref, status: t.status, actions };
      };
      const deploy = await read(c.deploy);
      const updates = [];
      for (const u of c.updates) updates.push(await read(u));
      const handover = handovers.length === 0 ? undefined : { ...(await read(handovers[0].ref)), committee: handovers[0].committee };
      r = checkV2Contract({
        name,
        pins: fingerprints.pins[name],
        temporaryKey: session.temporaryKey.publicKey,
        current,
        deploy,
        updates,
        handover,
        constructorDataHex: await constructorDataHex(name).catch(() => undefined),
      });
    } catch (e) {
      if (!(e instanceof CannotCheck)) throw e;
      cannot.push(name);
      log(`  CANNOT CHECK  ${e.message}`);
      continue;
    }
    for (const l of r.lines) log(l);
    for (const x of c.abandoned ?? [])
      log(`  NOTE  abandoned deploy at ${x.address} (${x.reason}): it can no longer land; never pin it`);
    if (c.pending !== null && c.pending !== undefined)
      log(`  NOTE  the record shows a step that did not finish (${c.pending.kind}); run the deploy again with --resume`);
    circuits += r.circuits;
    matching += r.matching;
    allOk &&= r.ok;
    log(`  stage: ${r.stage === 'committee' ? 'held by the 2-of-3 committee' : 'one key, not yet handed to the committee'}`);
  }
  log('');
  if (!allOk) {
    log(`RESULT: FAIL. Contract v2 on ${opts.network} does not match the record and docs/fingerprints-v2.md (see FAIL above): ${matching} of ${circuits} circuits match.`);
    return 1;
  }
  if (cannot.length > 0) {
    log(`RESULT: CANNOT CHECK: ${cannot.join(', ')}. Try again shortly.`);
    return 2;
  }
  const only = opts.contract === undefined ? '' : ` (${opts.contract} only; check the other contract too)`;
  log(
    `RESULT: PASS${only}. Contract v2 on ${opts.network}: every key matches docs/fingerprints-v2.md in slot V4 (${matching} of ${circuits}), ` +
      'the authority is as the record and receipts say, and every maintenance update since the deploy is a listed key insert or the handover. ' +
      'This checks v2 up to its handover; a later committee change needs a new deployment record revision.',
  );
  return 0;
};

const invoked = () => {
  try {
    return process.argv[1] !== undefined && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
};
if (invoked()) {
  run(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (e) => {
      const secrets = runSecrets(process.argv.slice(2));
      console.error(hide(e instanceof CannotCheck ? `CANNOT CHECK: ${e.message}` : inspect(e), secrets));
      process.exit(2);
    },
  );
}
