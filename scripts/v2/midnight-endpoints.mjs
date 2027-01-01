// Where VeilCore's own command-line tools reach Midnight mainnet and preprod: any provider's
// addresses, from settings. Blockfrost stays the default until those settings are given.
//
// Why. Mainnet (since 30 Sep 2026) and preprod (since 9 Oct 2026) have no keyless public
// indexer or RPC, and every tool here had Blockfrost's host names written in. Blockfrost is
// closing, and takes no new accounts since 1 Dec 2026. Whoever serves Midnight next, the
// tools must be able to move by settings alone.
//
// The settings, per network (NET is MAINNET or PREPROD; the network is in the name so a
// preprod address left in a terminal can never be used on mainnet):
//   VEILCORE_MIDNIGHT_<NET>_INDEXER_URL      the indexer's GraphQL address        https://
//   VEILCORE_MIDNIGHT_<NET>_INDEXER_WS_URL   the indexer's websocket address      wss://
//   VEILCORE_MIDNIGHT_<NET>_NODE_URL         the node's RPC address               https://
//   VEILCORE_MIDNIGHT_<NET>_NODE_WS_URL      the node's RPC websocket address     wss://
//   VEILCORE_MIDNIGHT_<NET>_AUTH_QUERY       optional key, as name=value, added to each address
//   VEILCORE_MIDNIGHT_<NET>_AUTH_HEADER      optional key, as "Name: value", sent as a header
//   VEILCORE_MIDNIGHT_<NET>_SECOND_INDEXER_URL   optional, verify:deployment only: a second indexer
// All four addresses, or none: with none set, the Blockfrost project id is used as before
// (VEILCORE_BLOCKFROST_PROJECT_ID, VEILCORE_BLOCKFROST_PREPROD_PROJECT_ID).
//
// Anything that can hold a key is put in the environment with `read -s`, never typed on a
// command line, and is returned in `secrets` so the caller keeps it out of the log and the
// terminal. No message from this file contains an address or a key: names only.
//
// A header key works only for requests a tool makes itself (verify:deployment). The wallet
// SDK and midnight-js cannot send a header, so the tools that use them refuse a header key
// and say so (requireNoHeader): for those the key goes in the address.
//
// Plain JavaScript with no imports, so the scripts and the TypeScript tools both load it.
// SPDX-License-Identifier: Apache-2.0

/** The networks that need a provider: neither has a keyless public endpoint. */
export const PROVIDER_NETWORKS = ['mainnet', 'preprod'];

/** Where each network's Blockfrost project id comes from. One project per network. */
export const BLOCKFROST_VARS = {
  mainnet: 'VEILCORE_BLOCKFROST_PROJECT_ID',
  preprod: 'VEILCORE_BLOCKFROST_PREPROD_PROJECT_ID',
};

/** The names of a network's endpoint settings. */
export const endpointVars = (network) => {
  const p = `VEILCORE_MIDNIGHT_${String(network).toUpperCase()}`;
  return {
    indexer: `${p}_INDEXER_URL`,
    indexerWS: `${p}_INDEXER_WS_URL`,
    node: `${p}_NODE_URL`,
    nodeWS: `${p}_NODE_WS_URL`,
    authQuery: `${p}_AUTH_QUERY`,
    authHeader: `${p}_AUTH_HEADER`,
  };
};

/** The setting for a second indexer, for verify:deployment alone: its address can hold a key too. */
export const secondIndexerVar = (network) => `VEILCORE_MIDNIGHT_${String(network).toUpperCase()}_SECOND_INDEXER_URL`;

const ADDRESSES = ['indexer', 'indexerWS', 'node', 'nodeWS'];
const SCHEME = { indexer: 'https:', indexerWS: 'wss:', node: 'https:', nodeWS: 'wss:' };
const NETWORK_NAME = { mainnet: 'Mainnet', preprod: 'Preprod' };
const set = (env, name) => (env[name] ?? '').trim();

/** A host name or path that says which network it serves (as scripts/verify-deployment.mjs reads a host). */
const NAMES_NETWORK = {
  mainnet: /(^|[^a-z])mainnet([^a-z]|$)/i,
  preprod: /(^|[^a-z])preprod([^a-z]|$)/i,
  preview: /(^|[^a-z])preview([^a-z]|$)/i,
  testnet: /(^|[^a-z])testnet([^a-z]|$)/i,
};

/** A path part that looks like a key: 8 or more characters with a digit or mixed case, or 20 or more. */
const looksLikeKey = (p) =>
  p.length >= 8 && /^[A-Za-z0-9_.~%+=-]+$/.test(p) && (p.length >= 20 || /\d/.test(p) || (/[a-z]/.test(p) && /[A-Z]/.test(p)));

/**
 * Every form a value can take when an address carrying it is printed: as written, decoded
 * ("+" as a plus and as a space), percent-encoded and form-encoded, and without base64 padding.
 * A key such as Ab+cD/eF==gh12 is put in an address as Ab%2BcD%2FeF%3D%3Dgh12.
 */
export const valueForms = (raw) => {
  const forms = new Set([raw]);
  const decode = (v, plusIsSpace) => {
    try {
      return decodeURIComponent(plusIsSpace ? v.replace(/\+/g, ' ') : v);
    } catch {
      return undefined;
    }
  };
  for (const d of [raw, decode(raw, false), decode(raw, true)]) {
    if (d === undefined) continue;
    forms.add(d);
    forms.add(encodeURIComponent(d));
    forms.add(new URLSearchParams([['k', d]]).toString().slice(2));
  }
  for (const f of [...forms]) {
    const unpadded = f.replace(/(=|%3D)+$/i, '');
    if (unpadded !== f) forms.add(unpadded);
  }
  return [...forms];
};

/** Host-name labels made only of these (joined by "-"), a version (v4, m1) or a small number are not a key. */
const PLAIN_HOST_WORDS = new Set(
  (
    // the services
    'rpc node nodes indexer indexers api apis ws wss http https graphql www ' +
    'mainnet preprod preview midnight network networks chain blockchain archive full ' +
    // the infrastructure around them
    'endpoint endpoints provider providers gateway gateways proxy relay edge cdn lb ' +
    'public private service services prod production staging cluster pool dedicated shared ' +
    // regions
    'us eu ap sa ca me af uk jp in au asia europe america east west north south central ' +
    'northeast northwest southeast southwest'
  ).split(' '),
);
const plainWord = (w) => PLAIN_HOST_WORDS.has(w) || /^[vm]\d{1,2}$/.test(w) || /^\d{1,2}$/.test(w);
const plainLabel = (label) => label.toLowerCase().split('-').every(plainWord);
/** A label, or a "-" part of one, long and mixed enough to be a key wherever it is printed. */
const keyOnItsOwn = (p) =>
  p.length >= 8 && !plainWord(p.toLowerCase()) && (p.length >= 20 || /\d/.test(p) || (/[a-z]/.test(p) && /[A-Z]/.test(p)));
/** Two-label public suffixes: the registrable domain is then three labels. A missing one only hides more. */
const TWO_LABEL_SUFFIXES = new Set(
  'co.uk org.uk ac.uk gov.uk me.uk com.au net.au org.au co.jp ne.jp or.jp co.nz co.za co.in co.kr com.br com.ar com.mx com.cn com.tw com.sg'.split(' '),
);
/** Which labels of a host name could be a key: `[label, isPossibleKey]` in order. An IP address has none. */
const hostLabels = (hostname) => {
  const host = hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (host === '' || host.includes(':') || /^[\d.]+$/.test(host)) return [[host, false]];
  const labels = host.split('.');
  const registrable = TWO_LABEL_SUFFIXES.has(labels.slice(-2).join('.').toLowerCase()) ? 3 : 2;
  return labels.map((l, i) => [l, i < labels.length - registrable && !plainLabel(l)]);
};

/**
 * What of a host name must stay out of a log: some providers take the key as the first part of
 * it (https://<key>.provider.example). The same rule as the sponsor's (sponsor/src/config.ts
 * hostSecrets; sponsor/src/host-key-rule.test.ts checks they agree): each label that could be a
 * key, as the host from there on, and by itself when it looks like one.
 */
export const hostSecrets = (hostname) => {
  const labels = hostLabels(hostname);
  const out = new Set();
  labels.forEach(([label, possible], i) => {
    if (!possible) return;
    const rest = labels.slice(i).map(([l]) => l).join('.');
    out.add(rest);
    out.add(rest.toLowerCase());
    for (const p of [label, ...label.split('-')]) for (const f of [p, p.toLowerCase()]) if (keyOnItsOwn(f)) out.add(f);
  });
  return [...out];
};

/** A host (with its port) as it may be shown: any label that could be a key is "[hidden]". */
export const shownHost = (host) => {
  const port = /:\d+$/.exec(host)?.[0] ?? '';
  const name = port === '' ? host : host.slice(0, -port.length);
  return name.startsWith('[') ? host : hostLabels(name).map(([l, possible]) => (possible ? '[hidden]' : l)).join('.') + port;
};

/** True when an address carries what looks like a key: for a warning, not for hiding. */
export const carriesKey = (address) => {
  try {
    // Each host label by itself; a whole host with an unusual name in it is not enough.
    const url = new URL(address);
    const host = url.hostname.split('.');
    return addressSecrets(url).some((v) => v.length >= 8 && (!v.includes('.') || !v.toLowerCase().endsWith(host.slice(-2).join('.'))));
  } catch {
    return false;
  }
};

/**
 * What in an address must stay out of a log, in every form (valueForms): query values as
 * written in the address, a user name or password, the part after "#", any path part that looks
 * like a key, and any part of the host name that could be one (hostSecrets).
 */
export const addressSecrets = (url) =>
  [
    ...url.search
      .replace(/^\?/, '')
      .split('&')
      .map((kv) => kv.slice(kv.indexOf('=') + 1)),
    url.username,
    url.password,
    url.hash.replace(/^#/, ''),
    ...url.pathname.split('/').filter(looksLikeKey),
  ]
    .filter((v) => v !== '')
    .flatMap(valueForms)
    .concat(hostSecrets(url.hostname));

/** The optional key settings: `{ query?: [name, value], headers, secrets }`. */
const authFrom = (network, env) => {
  const v = endpointVars(network);
  const out = { headers: {}, secrets: [] };
  const q = set(env, v.authQuery);
  if (q !== '') {
    const m = /^([A-Za-z0-9_.-]{1,64})=(\S+)$/.exec(q);
    if (!m) throw new Error(`${v.authQuery} must be name=value with no spaces (for example api_key=…). Nothing was read.`);
    out.query = [m[1], m[2]];
    out.secrets.push(...valueForms(m[2]));
  }
  const h = set(env, v.authHeader);
  if (h !== '') {
    const m = /^([A-Za-z0-9!#$%&'*+.^_`|~-]{1,64}):[ \t]*([\x21-\x7e][\x20-\x7e]*)$/.exec(h);
    if (!m) throw new Error(`${v.authHeader} must be "Name: value" on one line (for example "x-api-key: …"). Nothing was read.`);
    out.headers = { [m[1].toLowerCase()]: m[2] };
    out.secrets.push(m[2]);
    // "Bearer <key>": the key by itself too.
    for (const part of m[2].split(/\s+/)) if (part.length >= 8) out.secrets.push(part);
  }
  return out;
};

/** One address setting, checked, with the query key added. Throws naming the setting only. */
const addressFrom = (network, env, part, auth) => {
  const name = endpointVars(network)[part];
  let url;
  try {
    url = new URL(set(env, name));
  } catch {
    url = undefined;
  }
  if (url === undefined || url.protocol !== SCHEME[part])
    throw new Error(`${name} must start with ${SCHEME[part]}//. Nothing was read.`);
  let path = url.pathname;
  try {
    path = decodeURIComponent(path);
  } catch {
    // the path as written
  }
  // The host or the path: many providers name the network in the path (…/preprod/graphql).
  const other = network === 'mainnet' ? ['preprod', 'preview', 'testnet'] : ['mainnet'];
  for (const n of other)
    if (NAMES_NETWORK[n].test(url.hostname) || NAMES_NETWORK[n].test(path))
      throw new Error(`${name} names ${n} in its host or path, but the network is ${network}. Nothing was read.`);
  if (auth.query !== undefined) url.searchParams.set(auth.query[0], auth.query[1]);
  return url;
};

const uniq = (list) => [...new Set(list.filter((s) => typeof s === 'string' && s.length >= 8))];

/**
 * The network's endpoints from the four address settings, or undefined when none of the four
 * is set. One, two or three of them is refused: never half one provider, half another.
 */
export const ownEndpointsFromEnv = (network, env = process.env) => {
  const v = endpointVars(network);
  const given = ADDRESSES.filter((k) => set(env, v[k]) !== '');
  if (given.length === 0) return undefined;
  if (given.length < ADDRESSES.length) {
    const missing = ADDRESSES.filter((k) => !given.includes(k)).map((k) => v[k]);
    throw new Error(
      `${given.map((k) => v[k]).join(', ')} ${given.length === 1 ? 'is' : 'are'} set, but not ${missing.join(', ')}. ` +
        'Set all four addresses of the provider, or none of them. Nothing was read.',
    );
  }
  const auth = authFrom(network, env);
  const urls = Object.fromEntries(ADDRESSES.map((k) => [k, addressFrom(network, env, k, auth)]));
  return {
    provider: 'settings',
    network,
    indexer: urls.indexer.href,
    indexerWS: urls.indexerWS.href,
    node: urls.node.href,
    nodeWS: urls.nodeWS.href,
    headers: auth.headers,
    secrets: uniq([...auth.secrets, ...ADDRESSES.flatMap((k) => addressSecrets(urls[k]))]),
  };
};

/**
 * The indexer alone, for a tool that only reads (verify:deployment): the indexer address
 * setting with its key, or undefined when it is not set. The other three are not needed.
 */
export const ownIndexerFromEnv = (network, env = process.env) => {
  if (set(env, endpointVars(network).indexer) === '') return undefined;
  const auth = authFrom(network, env);
  const url = addressFrom(network, env, 'indexer', auth);
  return {
    provider: 'settings',
    network,
    indexer: url.href,
    host: url.host,
    headers: auth.headers,
    secrets: uniq([...auth.secrets, ...addressSecrets(url)]),
  };
};

/** A network through Blockfrost. The project id rides in the query string, so the addresses are secrets. */
export const blockfrostEndpoints = (network, projectId) => {
  const q = `?project_id=${encodeURIComponent(projectId)}`;
  const host = `midnight-${network}.blockfrost.io`;
  return {
    provider: 'blockfrost',
    network,
    indexer: `https://${host}/api/v0${q}`,
    indexerWS: `wss://${host}/api/v0/ws${q}`,
    node: `https://rpc.${host}/${q}`,
    nodeWS: `wss://rpc.${host}/${q}`,
    headers: {},
    secrets: [projectId],
  };
};

/**
 * A key setting with nothing to use it: what to say, or undefined. `needs` names what is
 * missing ("all four addresses", or the indexer address for verify:deployment). Names only.
 */
export const unusedAuthWarning = (network, env = process.env, needs = 'all four addresses') => {
  const v = endpointVars(network);
  const set_ = [v.authQuery, v.authHeader].filter((n) => set(env, n) !== '');
  if (set_.length === 0) return undefined;
  return (
    `Warning: ${set_.join(' and ')} ${set_.length === 1 ? 'is' : 'are'} set, but not ${needs} of the provider, ` +
    'so the key is not used: this run uses Blockfrost (or the relay). Set the addresses, or unset the key.'
  );
};

/** What to say when a network has neither its four addresses nor a Blockfrost project id. */
export const noEndpointsMessage = (network) => {
  const v = endpointVars(network);
  const bf = BLOCKFROST_VARS[network];
  return (
    `No way to reach Midnight ${network} is set. ${NETWORK_NAME[network]} has no public indexer or RPC that works without a key. Either:\n` +
    `  - a provider's four addresses: for each of ${v.indexer}, ${v.indexerWS}, ${v.node} and ${v.nodeWS}, ` +
    `run \`read -s NAME\`, paste the address (nothing shows), press Enter, then \`export NAME\`; or\n` +
    `  - a Blockfrost Midnight ${NETWORK_NAME[network]} project id you already have: \`read -s ${bf}\`, paste it, press Enter, then \`export ${bf}\`. ` +
    'Blockfrost takes no new accounts since 1 December 2026 and is closing.'
  );
};

/**
 * How to reach `network` (mainnet or preprod): the four address settings when they are set,
 * otherwise Blockfrost with the network's project id. Throws, naming settings only, when
 * neither is there. Never logs.
 */
export const midnightEndpoints = (network, env = process.env, warn = (line) => process.stderr.write(`${line}\n`)) => {
  if (!PROVIDER_NETWORKS.includes(network)) throw new Error(`midnightEndpoints is for mainnet and preprod, not ${String(network)}.`);
  const own = ownEndpointsFromEnv(network, env);
  if (own !== undefined) return own;
  const unused = unusedAuthWarning(network, env, 'all four addresses');
  if (unused !== undefined) warn(unused);
  const id = set(env, BLOCKFROST_VARS[network]);
  if (!/^[A-Za-z0-9_-]{8,}$/.test(id)) throw new Error(noEndpointsMessage(network));
  return blockfrostEndpoints(network, id);
};

/**
 * For a tool that reaches the chain through the wallet SDK or midnight-js: neither can send a
 * header, so a header key would be silently left off and every request refused. Say so first.
 */
export const requireNoHeader = (endpoints) => {
  if (Object.keys(endpoints.headers ?? {}).length === 0) return endpoints;
  const v = endpointVars(endpoints.network);
  throw new Error(
    `${v.authHeader} is set, but this tool reaches the chain through the wallet and midnight-js, which cannot send a header. ` +
      `Put the key in the addresses instead (${v.authQuery}, or as the provider writes it into the address). Nothing was read.`,
  );
};

/** The setting that turns the indexer websocket's compressed protocol off or on (api/src/indexer-websocket.ts). */
export const WS_COMPRESSION_VAR = 'VEILCORE_MIDNIGHT_WS_COMPRESSION';
