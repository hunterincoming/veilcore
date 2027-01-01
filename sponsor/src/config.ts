// Configuration, from environment variables only (Railway sets them). Anything missing
// or unsafe stops the service before it touches a wallet, with every problem listed.
// sponsor/README.md documents each variable.
// SPDX-License-Identifier: Apache-2.0

import { MAINNET_CLAIMS, allowList, defaultCircuits } from "./policy.js";
import { DEFAULT_LIMITS, type LimitConfig } from "./limits.js";

/** One DUST is 10^15 SPECKs. */
export const SPECKS_PER_DUST = 1_000_000_000_000_000n;

export type Network = "mainnet" | "preprod" | "preview" | "undeployed";

/**
 * The only contract a mainnet sponsor pays for: VeilCore's, as pinned in
 * api/src/deploy-guard.ts (MAINNET_VEILCORE_ADDRESS; config.test.ts checks they agree).
 */
export const MAINNET_CONTRACT =
  "a04de0a2684f3713276325649540c7278ffd07cba8b014e7489844f319a02347";
/** VeilCore's claims contract on mainnet (api/src/deploy-guard.ts MAINNET_CLAIMS_ADDRESS). */
export const MAINNET_CLAIMS_CONTRACT =
  "ef763eb4ad1846b716dbfa90c00560a9a943ffb4d1fc638b0707df5adefd070d";

type Endpoints = { indexer: string; indexerWS: string; nodeWS: string };

/**
 * Midnight's own public endpoints, where it still runs them. Preprod has none since
 * 22:00 UTC on 9 October 2026: it is reached through Blockfrost (blockfrostPreprod).
 */
export const ENDPOINTS: Record<
  Exclude<Network, "preprod" | "mainnet">,
  Endpoints
> = {
  preview: {
    indexer: "https://indexer.preview.midnight.network/api/v4/graphql",
    indexerWS: "wss://indexer.preview.midnight.network/api/v4/graphql/ws",
    nodeWS: "wss://rpc.preview.midnight.network",
  },
  undeployed: {
    indexer: "http://127.0.0.1:8088/api/v4/graphql",
    indexerWS: "ws://127.0.0.1:8088/api/v4/graphql/ws",
    nodeWS: "ws://127.0.0.1:9944",
  },
};

/**
 * Preprod or mainnet through Blockfrost (the same hosts the operator tool uses,
 * bboard-cli/src/config.ts). The project id rides in the URLs: they are secrets (main.ts
 * scrubs the logs).
 */
export const blockfrostEndpoints = (
  network: "preprod" | "mainnet",
  projectId: string,
): Endpoints => {
  const q = `?project_id=${encodeURIComponent(projectId)}`;
  const host = `midnight-${network}.blockfrost.io`;
  return {
    indexer: `https://${host}/api/v0${q}`,
    indexerWS: `wss://${host}/api/v0/ws${q}`,
    nodeWS: `wss://rpc.${host}/${q}`,
  };
};
export const blockfrostPreprod = (projectId: string): Endpoints =>
  blockfrostEndpoints("preprod", projectId);

/** The three settings that name endpoints of the operator's own choosing. */
const OWN_ENDPOINT_SETTINGS = [
  "INDEXER_URL",
  "INDEXER_WS_URL",
  "NODE_WS_URL",
] as const;

/**
 * A host or path with any of these in it is a test network's or this machine's, never
 * mainnet's. The path too: many providers name the network there (…/preprod/graphql).
 */
const TEST_NETWORK = /preprod|preview|testnet|devnet|qanet|localhost/i;

/** A path part that looks like a key: 8 or more characters with a digit or mixed case, or 20 or more. */
const looksLikeKey = (p: string): boolean =>
  p.length >= 8 &&
  /^[A-Za-z0-9_.~%+=-]+$/.test(p) &&
  (p.length >= 20 || /\d/.test(p) || (/[a-z]/.test(p) && /[A-Z]/.test(p)));

/** Every form a value can take when an address carrying it is printed: as written, decoded both ways, encoded both ways, and without base64 padding. */
const valueForms = (raw: string): string[] => {
  const forms = new Set<string>([raw]);
  const add = (v: string | undefined) => {
    if (v !== undefined) forms.add(v);
  };
  const decode = (v: string, plusIsSpace: boolean): string | undefined => {
    try {
      return decodeURIComponent(plusIsSpace ? v.replace(/\+/g, " ") : v);
    } catch {
      return undefined;
    }
  };
  for (const d of [raw, decode(raw, false), decode(raw, true)]) {
    if (d === undefined) continue;
    add(d);
    add(encodeURIComponent(d));
    add(new URLSearchParams([["k", d]]).toString().slice(2));
  }
  for (const f of [...forms]) {
    const unpadded = f.replace(/(=|%3D)+$/i, "");
    if (unpadded !== f) add(unpadded);
  }
  return [...forms];
};

/**
 * Host-name labels that are plainly not a key: the words providers use for these services,
 * their regions and their parts. A label made only of these, joined by "-"
 * (midnight-mainnet, us-east-1), is one; so is a version (v4, m1) or a small number (node-1).
 */
const PLAIN_HOST_WORDS = new Set(
  (
    // the services
    "rpc node nodes indexer indexers api apis ws wss http https graphql www " +
    "mainnet preprod preview midnight network networks chain blockchain archive full " +
    // the infrastructure around them
    "endpoint endpoints provider providers gateway gateways proxy relay edge cdn lb " +
    "public private service services prod production staging cluster pool dedicated shared " +
    // regions
    "us eu ap sa ca me af uk jp in au asia europe america east west north south central " +
    "northeast northwest southeast southwest"
  ).split(" "),
);
const plainWord = (w: string): boolean =>
  PLAIN_HOST_WORDS.has(w) || /^[vm]\d{1,2}$/.test(w) || /^\d{1,2}$/.test(w);
const plainLabel = (label: string): boolean => label.split("-").every(plainWord);

/**
 * Names the sponsor's answers use, which the site, the deploy checks and outside monitors
 * read (/sponsor/status, /sponsor/alerts, /sponsor): never scrubbed on their own, whatever
 * a host is called. A host label equal to one is still hidden as part of its host.
 */
const ANSWER_FIELD_NAMES = new Set(
  (
    "ok synced accepting queueDepth network contractAddress endpoints settings agreements " +
    "claims claimsCircuits claimsAddress syncStalled fuelRunwayDays fork protocolVersion ledger " +
    "agree sealer anchorer enabled note everyMinutes lastRunAt lastOutcome lastOutcomeCode " +
    "lastAnchoredBatch consecutiveFailures alert inFlight batchId txId stage nextTryAt " +
    "budgetRemainingSpecks budgetDailySpecks budgetSpentTodaySpecks dustBalanceSpecks counters " +
    "lastFeeSpecks maxFeeSpecks problems fuel-low readsOnly identifiers circuit code reason " +
    "challenge difficulty expiresAt syncOnly syncProgress shielded unshielded applied"
  )
    .split(" ")
    .map((w) => w.toLowerCase()),
);

/** A label, or a "-" part of one, that may be scrubbed on its own: 8 or more characters with a digit or mixed case, or 20 or more. */
const keyOnItsOwn = (p: string): boolean =>
  p.length >= 8 &&
  !plainWord(p.toLowerCase()) &&
  !ANSWER_FIELD_NAMES.has(p.toLowerCase()) &&
  (p.length >= 20 || /\d/.test(p) || (/[a-z]/.test(p) && /[A-Z]/.test(p)));

/**
 * Two-label public suffixes (example.co.uk): with one of these, the registrable domain is the
 * last three labels, not two. A suffix missing from this list only means one more label is
 * treated as a possible key, which hides more of the host in the logs, never less.
 */
const TWO_LABEL_SUFFIXES = new Set([
  "co.uk", "org.uk", "ac.uk", "gov.uk", "me.uk",
  "com.au", "net.au", "org.au",
  "co.jp", "ne.jp", "or.jp",
  "co.nz", "co.za", "co.in", "co.kr",
  "com.br", "com.ar", "com.mx", "com.cn", "com.tw", "com.sg",
]);

/**
 * The parts of a host name that could be a key. The rule:
 *  - an IP address has none;
 *  - the registrable domain (provider.example, or provider.co.uk) is not a key, nor is the
 *    public suffix inside it;
 *  - every other label is a possible key, unless it is made only of plain words
 *    (PLAIN_HOST_WORDS).
 * A possible key is listed as the host from its label on (`<key>.provider.example`, as written
 * and lower-cased), which hides it wherever the host is printed, at any length. It is also
 * listed on its own, with each "-" part of it that is not a plain word, when that looks like a
 * key (keyOnItsOwn: 8 or more characters with a digit or mixed case, or 20 or more, and not a
 * name the sponsor's answers use). So a key under 8 characters, or one of letters only under
 * 20, is hidden only where it is printed with its host. Exported for tests.
 */
export const hostSecrets = (hostname: string): string[] => {
  const host = hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (host === "" || host.includes(":") || /^[\d.]+$/.test(host)) return [];
  const labels = host.split(".");
  const lower = labels.map((l) => l.toLowerCase());
  const registrable = TWO_LABEL_SUFFIXES.has(lower.slice(-2).join(".")) ? 3 : 2;
  const out = new Set<string>();
  for (let i = 0; i < labels.length - registrable; i++) {
    if (plainLabel(lower[i])) continue;
    out.add(labels.slice(i).join("."));
    out.add(lower.slice(i).join("."));
    const alone = [labels[i], ...labels[i].split("-")];
    for (const p of alone) for (const f of [p, p.toLowerCase()]) if (keyOnItsOwn(f)) out.add(f);
  }
  return [...out];
};

/**
 * Which indexer an address is, without its key: the host and port, less any part of the host that
 * looks like a key by itself. So a new key is the same indexer, and another provider is not.
 */
export const indexerName = (address: string): string => {
  let url: URL;
  try {
    url = new URL(address);
  } catch {
    return "";
  }
  const labels = url.hostname.split(".");
  const kept = labels.filter((l, i) => i >= labels.length - 2 || plainLabel(l) || !keyOnItsOwn(l));
  return kept.join(".") + (url.port ? `:${url.port}` : "");
};

/** Blockfrost's hosts, Midnight's own, and this machine: the indexers the sponsor knew before it took others. */
export const isBuiltInIndexer = (address: string): boolean => {
  const name = indexerName(address).replace(/:\d+$/, "");
  return /(^|\.)(blockfrost\.io|midnight\.network)$/.test(name) || name === "localhost" || /^127(\.\d+){3}$/.test(name);
};

/**
 * A setting as it was pasted, and the address in it: with quotes around it, or with "NAME=" or
 * "export NAME=" in front, it is refused as an address and still holds the key.
 */
const asPasted = (raw: string): string[] => {
  const bare = raw
    .trim()
    .replace(/^(?:export\s+)?[A-Z][A-Z0-9_]{3,}\s*=\s*/, "")
    .replace(/^["'`\u2018-\u201d<]+|["'`\u2018-\u201d>;,]+$/g, "")
    .trim();
  return bare === raw ? [raw] : [raw, bare];
};

/**
 * What must stay out of the logs when an endpoint address carries its own key: every query
 * value, the user name and password, the part after "#", any path part that looks like a key,
 * and any host-name label that could be one (hostSecrets), each in every form it can be
 * printed in (valueForms). The wallet SDK prints its node address on every reconnect
 * (log.ts scrubOutput, which drops anything under 8 characters). A part shorter than that
 * is still kept out wherever it is printed with what surrounds it: as name=value, as
 * user:password@host, and as the whole address.
 */
export const endpointSecrets = (urls: readonly string[]): string[] => {
  const out = new Set<string>();
  for (const u of urls.flatMap(asPasted)) {
    // A key pasted on its own, where the address belongs.
    if (/^[A-Za-z0-9_-]+$/.test(u) && keyOnItsOwn(u)) for (const v of valueForms(u)) out.add(v);
    let url: URL;
    try {
      url = new URL(u);
    } catch {
      // Typed without its scheme, it is refused, and it still holds the key.
      try {
        url = new URL(`https://${u}`);
      } catch {
        continue;
      }
    }
    // The address as written: URL lower-cases the host and re-encodes some characters.
    // Slashes optional and either way round, as URL reads them (wss:host/, https:\\host).
    const authority = (/^[a-z][a-z0-9+.-]*:[\\/]*([^\\/?#]*)/i.exec(u) ?? /^([^\\/?#]*)/.exec(u))?.[1] ?? "";
    const at = authority.lastIndexOf("@");
    const rawUserinfo = at >= 0 ? authority.slice(0, at) : "";
    const rawHostPort = at >= 0 ? authority.slice(at + 1) : authority;
    const rawHost = rawHostPort.replace(/:\d*$/, "");
    const hashAt = u.indexOf("#");
    const rawFragment = hashAt >= 0 ? u.slice(hashAt + 1) : "";
    // The query as written, not as URLSearchParams decodes it ("+" would become a space).
    // A bare entry with no "=" is all value.
    const rawQuery = url.search
      .replace(/^\?/, "")
      .split("&")
      .filter((kv) => kv.slice(kv.indexOf("=") + 1) !== "");
    const userinfoParts = rawUserinfo === "" ? [] : rawUserinfo.split(":");
    const parts = [
      ...rawQuery.map((kv) => kv.slice(kv.indexOf("=") + 1)),
      ...userinfoParts,
      url.username,
      url.password,
      rawFragment,
      url.hash.replace(/^#/, ""),
      ...url.pathname.split("/").filter(looksLikeKey),
    ].filter((p) => p !== "");
    for (const p of parts) for (const v of valueForms(p)) if (v.length >= 8) out.add(v);
    const hosts = [...hostSecrets(rawHost), ...hostSecrets(url.hostname)];
    for (const h of hosts) if (h.length >= 8) out.add(h);
    // A part too short to scrub alone, in the text around it.
    const short = parts.filter((p) => p.length < 8);
    if (short.length > 0) {
      for (const kv of rawQuery) if (kv.slice(kv.indexOf("=") + 1).length < 8) out.add(kv);
      if (rawUserinfo !== "") {
        out.add(`${rawUserinfo}@${rawHostPort}`);
        out.add(`${rawUserinfo}@${url.host}`);
      }
      if (rawFragment !== "") out.add(`#${rawFragment}`);
      out.add(u);
      out.add(url.href);
    }
  }
  return [...out].filter((v) => v.length >= 8);
};

/**
 * Mainnet endpoints from settings, in place of Blockfrost's (docs: sponsor/README.md,
 * "Mainnet endpoints of your own").
 *
 * Until December 2026 mainnet took its endpoints from BLOCKFROST_PROJECT_ID only and refused
 * these settings, so that a test network's address, a mistyped one, or one copied from a
 * local set-up could never be what the mainnet wallet syncs from and sends through.
 * Blockfrost is closing, so mainnet has to be able to move; the same protection is kept
 * another way:
 *  - all three addresses are given together, or none (never half Blockfrost, half not);
 *  - https:// and wss:// only;
 *  - every host is also listed in MAINNET_ENDPOINT_HOSTS, typed on its own, so one pasted
 *    address is not enough to move a mainnet sponsor ("*." in front stands for one label, the
 *    provider's key; at least three labels must follow it);
 *  - no host or path that names a test network, and the indexer's two addresses on one host;
 *  - and before the wallet is built, main.ts asks all three endpoints themselves whether they
 *    are mainnet with VeilCore's contracts on it (endpoint-check.ts).
 * `given` is false when none of the three is set: Blockfrost, exactly as before.
 */
const mainnetOwnEndpoints = (
  env: Record<string, string | undefined>,
  problems: string[],
): { given: boolean; endpoints?: Endpoints } => {
  const set = OWN_ENDPOINT_SETTINGS.filter((k) => env[k]?.trim());
  if (set.length === 0) return { given: false };
  if (set.length < OWN_ENDPOINT_SETTINGS.length) {
    const missing = OWN_ENDPOINT_SETTINGS.filter((k) => !set.includes(k));
    problems.push(
      `On mainnet INDEXER_URL, INDEXER_WS_URL and NODE_WS_URL are set together or not at all: ${missing.join(" and ")} ${missing.length === 1 ? "is" : "are"} missing. With none of the three set, the endpoints come from BLOCKFROST_PROJECT_ID.`,
    );
    return { given: true };
  }
  const hosts = (env.MAINNET_ENDPOINT_HOSTS ?? "")
    .split(",")
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  if (hosts.length === 0)
    problems.push(
      "On mainnet, endpoints of your own also need MAINNET_ENDPOINT_HOSTS: the host names you mean them to have (comma-separated, for example indexer.example.org,rpc.example.org), typed separately from the addresses.",
    );
  let ok = hosts.length > 0;
  // "*.rest.of.the.host": a host with one more label in front, for a provider that puts the key
  // there. The key then has to be typed in one place only, and this setting is not a secret.
  const listed = (host: string): boolean =>
    hosts.some((h) =>
      h.startsWith("*.")
        ? /^[^.]+(\.[^.]+){2,}$/.test(h.slice(2)) && host.slice(host.indexOf(".") + 1) === h.slice(2)
        : h === host,
    );
  for (const k of OWN_ENDPOINT_SETTINGS) {
    const scheme = k === "INDEXER_URL" ? "https:" : "wss:";
    let url: URL | undefined;
    try {
      url = new URL((env[k] ?? "").trim());
    } catch {
      url = undefined;
    }
    // Never the address itself in a message: it can carry a key.
    if (!url || url.protocol !== scheme) {
      problems.push(`On mainnet ${k} must start with ${scheme}//.`);
      ok = false;
      continue;
    }
    const host = url.hostname.toLowerCase();
    let path = url.pathname;
    try {
      path = decodeURIComponent(path);
    } catch {
      // the path as written
    }
    if (TEST_NETWORK.test(host) || TEST_NETWORK.test(path)) {
      problems.push(
        `On mainnet ${k} cannot point at a test network or this machine: its host or path names one.`,
      );
      ok = false;
    } else if (hosts.length > 0 && !listed(host)) {
      problems.push(
        `The host of ${k} is not in MAINNET_ENDPOINT_HOSTS. Add it there only if that is the host you mean.`,
      );
      ok = false;
    }
  }
  // The websocket the wallet syncs from is the same indexer as the one the start-up check asks.
  const hostOf = (k: string): string | undefined => {
    try {
      return new URL((env[k] ?? "").trim()).host.toLowerCase();
    } catch {
      return undefined;
    }
  };
  if (ok && hostOf("INDEXER_URL") !== hostOf("INDEXER_WS_URL")) {
    problems.push(
      "On mainnet INDEXER_WS_URL must be on the same host as INDEXER_URL: they are one indexer.",
    );
    ok = false;
  }
  return ok
    ? {
        given: true,
        endpoints: {
          indexer: (env.INDEXER_URL ?? "").trim(),
          indexerWS: (env.INDEXER_WS_URL ?? "").trim(),
          nodeWS: (env.NODE_WS_URL ?? "").trim(),
        },
      }
    : { given: true };
};

/**
 * Where a mainnet sponsor reads the chain: the three settings when they are given
 * (mainnetOwnEndpoints), otherwise Blockfrost's mainnet hosts with BLOCKFROST_PROJECT_ID.
 * Problems are added to `problems`; `endpoints` is absent when there are any.
 */
export const resolveMainnetEndpoints = (
  env: Record<string, string | undefined>,
  problems: string[],
): { fromSettings: boolean; endpoints?: Endpoints } => {
  const own = mainnetOwnEndpoints(env, problems);
  // Endpoints from settings: Blockfrost's id is not needed, and not used.
  if (own.given)
    return {
      fromSettings: true,
      ...(own.endpoints ? { endpoints: own.endpoints } : {}),
    };
  const blockfrostId = env.BLOCKFROST_PROJECT_ID?.trim() || "";
  // Blockfrost ids carry their network ("mainnet…", "preprod…"): a preprod id here is a mistake.
  if (
    !/^[A-Za-z0-9_-]{8,}$/.test(blockfrostId) ||
    /^preprod|^preview/i.test(blockfrostId)
  ) {
    problems.push(
      'BLOCKFROST_PROJECT_ID must be a Blockfrost "Midnight Mainnet" project id (not a preprod one).',
    );
    return { fromSettings: false };
  }
  return {
    fromSettings: false,
    endpoints: blockfrostEndpoints("mainnet", blockfrostId),
  };
};

/** Every value in the endpoint settings that must stay out of the logs. */
export const endpointLogSecrets = (
  env: Record<string, string | undefined>,
): string[] => {
  const blockfrostId = env.BLOCKFROST_PROJECT_ID?.trim() || "";
  return [
    ...(blockfrostId ? [blockfrostId] : []),
    ...endpointSecrets(
      OWN_ENDPOINT_SETTINGS.map((k) => env[k]?.trim() ?? ""),
    ).filter((v) => v !== blockfrostId),
    // Host names typed on their own, for a provider that puts the key there.
    ...(env.MAINNET_ENDPOINT_HOSTS ?? "").split(",").flatMap((h) => hostSecrets(h.trim())),
  ];
};

export type Config = {
  readonly network: Network;
  readonly port: number;
  readonly seed: string;
  readonly forbiddenAddresses: readonly string[];
  readonly contractAddress: string;
  /** The claims contract the sponsor pays claims on (VEILCORE_CLAIMS_ADDRESS); absent: none. */
  readonly claimsAddress?: string;
  readonly indexer: string;
  readonly indexerWS: string;
  readonly nodeWS: string;
  readonly proofServer: string;
  readonly stateDir: string;
  readonly artifactsDir: string;
  readonly allowedOrigins: readonly string[];
  readonly allowedCircuits: ReadonlySet<string>;
  readonly maxTxBytes: number;
  readonly maxTtlMs: number;
  readonly maxFeeSpecks: bigint;
  readonly dailyBudgetSpecks: bigint;
  /**
   * The part of the daily budget only the anchoring and sealing jobs may spend
   * (ANCHOR_RESERVE_DUST, default a fifth of the daily budget): the public endpoint can't use
   * it up, so a busy or abusive day can't stop batch dating (limits.ts PublicBudget).
   */
  readonly anchorReserveSpecks: bigint;
  /** Below this much DUST, GET /sponsor/alerts reports fuel-low (ALERT_DUST_LOW_DUST, default 50). */
  readonly alertDustLowSpecks: bigint;
  /**
   * Below this many days of DUST at the rate it has been falling, GET /sponsor/alerts also
   * reports fuel-low (fuel.ts; ALERT_FUEL_RUNWAY_DAYS, default 7; 0 turns the runway check off).
   */
  readonly alertFuelRunwayDays: number;
  readonly powDifficulty: number;
  /** The most work a challenge can ask of a busy network (POW_MAX_DIFFICULTY, default POW_DIFFICULTY + 4). */
  readonly powMaxDifficulty: number;
  readonly queueDepth: number;
  readonly limits: LimitConfig;
  readonly trustProxyHops: number;
  /** Shows the detailed /sponsor/status (exact budget, counters, error text). Empty: public view only. */
  readonly statusToken: string;
  /** Values that must never reach the logs: the Blockfrost project id or another key carried in the endpoint URLs. */
  readonly logSecrets: readonly string[];
  /**
   * True on mainnet when the endpoints come from INDEXER_URL, INDEXER_WS_URL and NODE_WS_URL
   * and not from Blockfrost: main.ts then checks them before the wallet is built
   * (endpoint-check.ts).
   */
  readonly mainnetEndpointsFromSettings: boolean;
  /**
   * VEILCORE_MIDNIGHT_WS_COMPRESSION: "off" offers the indexer the plain websocket protocol only, "on"
   * the library's own offer; unset, plain to Blockfrost's hosts only (ws-diagnostics.ts).
   */
  readonly indexerWsCompression?: "on" | "off";
  /**
   * SPONSOR_SYNC_ONLY=1: only follow the chain with the wallet and save progress (sync-only.ts).
   * Absent otherwise.
   */
  readonly syncOnly?: true;
  /** SPONSOR_TAKE_OVER: the code from this STATE_DIR that lets it start paying (instance-role.ts). */
  readonly takeOver?: string;
  /** SPONSOR_CARRY_PROGRESS=1: start a new indexer from the progress made on the old one (wallet.ts ProgressFile). */
  readonly carryProgress?: true;
  /** What the relay may use of a small upstream allowance (relayAllowance); absent: as before. */
  readonly relayUpstream?: UpstreamAllowance;
  readonly anchorer:
    | { readonly enabled: false; readonly why: string }
    | {
        readonly enabled: true;
        readonly registryUrl: string;
        readonly operatorToken: string;
        readonly everyMs: number;
        readonly sealAtPending: number;
      };
};

/**
 * Variables that mean this process could hold, or unlock, the contract's maintenance
 * key. The sponsor's seed lives on Railway; the maintenance key must never be anywhere
 * near it (design: "Keep the maintenance key off Railway entirely").
 */
const MAINTENANCE_HINTS = [
  /MAINTENANCE/i,
  /SIGNING_KEY/i,
  /AUTHORITY/i,
  /^VEILCORE_PRIVATE_STATE_PASSWORD$/,
];

export class ConfigError extends Error {
  constructor(readonly problems: readonly string[]) {
    super(`The sponsor will not start:\n - ${problems.join("\n - ")}`);
    this.name = "ConfigError";
  }
}

const hex = (s: string | undefined, bytes: number): string | undefined => {
  const v = (s ?? "").trim().toLowerCase().replace(/^0x/, "");
  return new RegExp(`^[0-9a-f]{${bytes * 2}}$`).test(v) ? v : undefined;
};

const int = (
  s: string | undefined,
  dflt: number,
  min: number,
  max: number,
  name: string,
  problems: string[],
): number => {
  if (s === undefined || s.trim() === "") return dflt;
  const n = Number(s);
  if (!Number.isInteger(n) || n < min || n > max) {
    problems.push(`${name} must be a whole number from ${min} to ${max}.`);
    return dflt;
  }
  return n;
};

/** ANCHOR_RESERVE_DUST, or a fifth of the daily budget; it must leave the public endpoint something. */
const anchorReserve = (
  env: NodeJS.ProcessEnv,
  daily: bigint,
  problems: string[],
): bigint => {
  if (!env.ANCHOR_RESERVE_DUST?.trim()) return daily / 5n;
  const v = dust(env.ANCHOR_RESERVE_DUST, 0n, "ANCHOR_RESERVE_DUST", problems);
  if (v >= daily)
    problems.push(
      "ANCHOR_RESERVE_DUST must be less than DAILY_BUDGET_DUST, or the public endpoint can pay for nothing",
    );
  return v;
};

/**
 * LIMIT_PER_BROWSER_DAY: per-browser allowances in 24 hours, as "circuit=number" pairs
 * separated by commas ("anchor=20,pairDna=5"). Each named circuit replaces its default; the
 * rest keep theirs. A name that is not a paid circuit is refused (a typo would otherwise
 * change nothing), and so is 0 (a paid circuit with no allowance refuses its first call).
 */
export const perBrowserDay = (
  raw: string | undefined,
  problems: string[],
): Readonly<Record<string, number>> => {
  const out: Record<string, number> = { ...DEFAULT_LIMITS.perTicketDay };
  if (raw === undefined || raw.trim() === "") return out;
  for (const part of raw.split(",")) {
    const m = /^\s*([A-Za-z]+)\s*=\s*(\d+)\s*$/.exec(part);
    if (!m) {
      problems.push(
        `LIMIT_PER_BROWSER_DAY must be circuit=number pairs separated by commas, like anchor=20,pairDna=5 (got "${part.trim()}").`,
      );
      continue;
    }
    const [, circuit, n] = m;
    if (!Object.hasOwn(DEFAULT_LIMITS.perTicketDay, circuit)) {
      problems.push(
        `LIMIT_PER_BROWSER_DAY names ${circuit}, which is not a call the sponsor pays for. Known: ${Object.keys(DEFAULT_LIMITS.perTicketDay).join(", ")}.`,
      );
      continue;
    }
    const v = Number(n);
    if (v < 1 || v > 10_000) {
      problems.push(`LIMIT_PER_BROWSER_DAY: ${circuit} must be a whole number from 1 to 10000.`);
      continue;
    }
    out[circuit] = v;
  }
  return out;
};

const dust = (
  s: string | undefined,
  dflt: bigint,
  name: string,
  problems: string[],
): bigint => {
  if (s === undefined || s.trim() === "") return dflt;
  // Accept DUST with up to 15 decimals ("2.5") so nobody has to count SPECK zeros.
  const m = /^(\d{1,9})(?:\.(\d{1,15}))?$/.exec(s.trim());
  if (!m) {
    problems.push(`${name} must be an amount of DUST, like 2 or 0.5.`);
    return dflt;
  }
  return (
    BigInt(m[1]) * SPECKS_PER_DUST + BigInt((m[2] ?? "").padEnd(15, "0") || "0")
  );
};

/** The shortest MAX_TTL_MINUTES that still accepts a transaction built with midnight-js's one-hour expiry. */
export const MIN_TTL_MINUTES = 61;
const minTtl = (minutes: number, problems: string[]): number => {
  if (minutes < MIN_TTL_MINUTES) {
    problems.push(
      `MAX_TTL_MINUTES must be at least ${MIN_TTL_MINUTES}: midnight-js gives every transaction a one-hour expiry, so anything shorter refuses every transaction the site sends.`,
    );
  }
  return minutes;
};

/**
 * Why PROOF_SERVER_URL is refused, or undefined when it is accepted.
 *
 * The proof server receives each proof's inputs in the clear, and for the sponsor's own fee
 * payments those include the wallet's DUST secret key (our own check, 1 Dec 2026). So on
 * mainnet it must not be reached over the open internet in plain http: only an https address,
 * Railway's private network (`*.railway.internal`, how VeilCore runs it: docs/mainnet-sponsor.md)
 * or this machine itself (localhost). Test networks take any http or https address, as before.
 * The message never repeats the address.
 */
export const proofServerRefusal = (url: string, mainnet: boolean): string | undefined => {
  let parsed: URL | undefined;
  try {
    parsed = /^https?:\/\//i.test(url) ? new URL(url) : undefined;
  } catch {
    parsed = undefined;
  }
  if (!parsed || !parsed.hostname)
    return "PROOF_SERVER_URL must be the address of a Midnight proof server this service can reach (http://…).";
  if (!mainnet || parsed.protocol === "https:") return undefined;
  // One trailing dot (a fully qualified name) is the same host.
  const host = parsed.hostname.toLowerCase().replace(/\.$/, "");
  const railwayPrivate = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.railway\.internal$/.test(host);
  const loopback = host === "localhost" || host === "[::1]" || /^127(\.\d{1,3}){3}$/.test(host);
  if (railwayPrivate || loopback) return undefined;
  return "On mainnet PROOF_SERVER_URL must be a private *.railway.internal address (or https): the proof server sees the sponsor wallet's DUST secret key, so plain http over the open internet is refused.";
};

/**
 * SPONSOR_SYNC_ONLY: "1" is on; not set, empty or "0" is off. Anything else is refused, and so is
 * a name that looks like it but isn't: a second sponsor that was meant only to sync must never
 * start paying because of a typing mistake. The registry's operator token is refused beside it,
 * so a sync-only sponsor does not even hold what anchoring needs.
 */
const syncOnlySetting = (
  env: Record<string, string | undefined>,
  problems: string[],
): boolean => {
  const near = Object.keys(env).filter(
    (k) => k !== "SPONSOR_SYNC_ONLY" && env[k]?.trim() && /SYNC[\W_]*ONLY|ONLY[\W_]*SYNC/i.test(k),
  );
  if (near.length > 0)
    problems.push(
      `${near.join(", ")} is not a setting. The sync-only setting is SPONSOR_SYNC_ONLY=1.`,
    );
  const v = (env.SPONSOR_SYNC_ONLY ?? "").trim();
  if (v === "" || v === "0") return false;
  if (v !== "1")
    problems.push(
      "SPONSOR_SYNC_ONLY must be 1 (only sync), or 0 or not set (a full sponsor).",
    );
  if (env.REGISTRY_OPERATOR_TOKEN?.trim())
    problems.push(
      "Remove REGISTRY_OPERATOR_TOKEN: a sync-only sponsor never dates batches, so it must not hold the registry's token.",
    );
  return true;
};

/** True when the indexer's two addresses are the operator's own settings, not Blockfrost's. */
export const endpointsFromSettings = (env: Record<string, string | undefined>): boolean =>
  Boolean(env.INDEXER_URL?.trim() && env.INDEXER_WS_URL?.trim());

/** What the indexer relay may use of its provider's allowance (indexer-relay.ts). */
export type UpstreamAllowance = {
  /** Requests a minute, counted as the provider counts them: every message sent, and events as below. */
  readonly perMinute: number;
  /** Whether an event pushed on a subscription counts as a request (RELAY_UPSTREAM_EVENTS). */
  readonly countEvents: boolean;
  /** Open sockets to the provider. */
  readonly sockets: number;
};

/**
 * RELAY_UPSTREAM_PER_MINUTE and RELAY_UPSTREAM_SOCKETS, for a provider with a small allowance:
 * both, or neither (then the relay limits each visitor only, as before). RELAY_UPSTREAM_EVENTS says
 * whether the plan counts pushed events among those requests ("counted") or apart ("separate").
 */
export const relayAllowance = (
  env: Record<string, string | undefined>,
  problems: string[],
): UpstreamAllowance | undefined => {
  const names = ["RELAY_UPSTREAM_PER_MINUTE", "RELAY_UPSTREAM_SOCKETS"] as const;
  const given = names.filter((n) => env[n]?.trim());
  const events = (env.RELAY_UPSTREAM_EVENTS ?? "").trim().toLowerCase();
  if (!["", "counted", "separate"].includes(events) || (events !== "" && given.length === 0))
    problems.push("RELAY_UPSTREAM_EVENTS is counted or separate, and goes with RELAY_UPSTREAM_PER_MINUTE and RELAY_UPSTREAM_SOCKETS.");
  if (given.length === 0) return undefined;
  if (given.length < names.length) {
    problems.push("RELAY_UPSTREAM_PER_MINUTE and RELAY_UPSTREAM_SOCKETS are set together or not at all.");
    return undefined;
  }
  return {
    perMinute: int(env.RELAY_UPSTREAM_PER_MINUTE, 0, 20, 1_000_000, "RELAY_UPSTREAM_PER_MINUTE", problems),
    // Not said: counted, the careful way round.
    countEvents: events !== "separate",
    sockets: int(env.RELAY_UPSTREAM_SOCKETS, 0, 1, 10_000, "RELAY_UPSTREAM_SOCKETS", problems),
  };
};

export const loadConfig = (env: Record<string, string | undefined>): Config => {
  const problems: string[] = [];

  const holdsMaintenance = Object.keys(env).filter(
    (k) => env[k] && MAINTENANCE_HINTS.some((r) => r.test(k)),
  );
  if (holdsMaintenance.length > 0) {
    problems.push(
      `Remove ${holdsMaintenance.join(", ")}: the sponsor must never hold the contract's maintenance key or what unlocks it.`,
    );
  }

  const networkRaw = (env.SPONSOR_NETWORK ?? "preprod").trim().toLowerCase();
  const network: Network = (
    ["mainnet", "preprod", "preview", "undeployed"] as const
  ).includes(networkRaw as Network)
    ? (networkRaw as Network)
    : (problems.push(
        `SPONSOR_NETWORK must be mainnet, preprod, preview or undeployed (got "${networkRaw}").`,
      ),
      "preprod");
  const mainnet = network === "mainnet";
  const syncOnly = syncOnlySetting(env, problems);
  // Mainnet spends real DUST: every limit is the operator's own number, never a test default.
  if (mainnet) {
    const unset = [
      // A sync-only sponsor spends nothing, so it has no spending limits to set.
      ...(syncOnly ? [] : ["DAILY_BUDGET_DUST", "MAX_FEE_DUST", "LIMIT_PER_NETWORK_DAY"]),
      "SPONSOR_STATUS_TOKEN",
    ].filter((k) => !env[k]?.trim());
    if (unset.length > 0)
      problems.push(
        `On mainnet these must be set explicitly: ${unset.join(", ")}.`,
      );
    if (env.SPONSOR_CIRCUITS?.trim())
      problems.push(
        "On mainnet SPONSOR_CIRCUITS cannot be changed: remove it.",
      );
  }

  // 32 bytes (npm run new-wallet) or 64 bytes (a wallet app's 24-word phrase turned into its
  // seed by npm run seed-from-phrase: the same BIP-39 seed the operator tool restores from).
  const seed = hex(env.SPONSOR_SEED, 32) ?? hex(env.SPONSOR_SEED, 64);
  if (!seed)
    problems.push(
      "SPONSOR_SEED must be the sponsor wallet’s hex seed (64 or 128 characters).",
    );

  const forbiddenAddresses = (env.SPONSOR_FORBIDDEN_ADDRESSES ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (forbiddenAddresses.length === 0) {
    problems.push(
      "SPONSOR_FORBIDDEN_ADDRESSES must list the deployer wallet’s addresses (comma-separated), so the sponsor can refuse to run as that wallet.",
    );
  }

  const contractAddress = hex(env.VEILCORE_CONTRACT_ADDRESS, 32);
  if (!contractAddress)
    problems.push(
      "VEILCORE_CONTRACT_ADDRESS must be the 64-character contract address.",
    );
  else if (mainnet && contractAddress !== MAINNET_CONTRACT)
    problems.push(
      `On mainnet VEILCORE_CONTRACT_ADDRESS must be VeilCore's contract, ${MAINNET_CONTRACT}.`,
    );

  // Claims (policy.ts CLAIMS_CIRCUITS): paid only on the claims contract named here. On mainnet
  // only once MAINNET_CLAIMS says so, and only on VeilCore's own claims contract.
  let claimsAddress: string | undefined;
  if (env.VEILCORE_CLAIMS_ADDRESS?.trim()) {
    claimsAddress = hex(env.VEILCORE_CLAIMS_ADDRESS, 32);
    if (!claimsAddress)
      problems.push(
        "VEILCORE_CLAIMS_ADDRESS must be the 64-character claims contract address.",
      );
    else if (mainnet && !MAINNET_CLAIMS)
      problems.push(
        "Claims are not paid for on mainnet yet (policy.ts MAINNET_CLAIMS): remove VEILCORE_CLAIMS_ADDRESS.",
      );
    else if (mainnet && claimsAddress !== MAINNET_CLAIMS_CONTRACT)
      problems.push(
        `On mainnet VEILCORE_CLAIMS_ADDRESS must be VeilCore's claims contract, ${MAINNET_CLAIMS_CONTRACT}.`,
      );
    else if (claimsAddress === contractAddress)
      problems.push(
        "VEILCORE_CLAIMS_ADDRESS is the main contract’s address: it must be the claims contract’s.",
      );
  }

  const proofServer = (env.PROOF_SERVER_URL ?? "").trim();
  // A sync-only sponsor proves nothing and is never given the proof server.
  const proofServerProblem = syncOnly ? undefined : proofServerRefusal(proofServer, mainnet);
  if (proofServerProblem) problems.push(proofServerProblem);

  let allowedCircuits: ReadonlySet<string> = new Set(defaultCircuits(mainnet));
  if (env.SPONSOR_CIRCUITS?.trim()) {
    try {
      allowedCircuits = allowList(
        env.SPONSOR_CIRCUITS.split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      );
    } catch (e) {
      problems.push(`SPONSOR_CIRCUITS: ${(e as Error).message}`);
    }
  }

  const origins = (
    env.ALLOWED_ORIGINS ?? "https://veilcore.org,https://www.veilcore.org"
  )
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  for (const o of origins)
    if (!/^https?:\/\/[^/]+$/.test(o))
      problems.push(`ALLOWED_ORIGINS: "${o}" is not an origin.`);

  const registryUrl = (env.REGISTRY_URL ?? "").trim();
  const operatorToken = (env.REGISTRY_OPERATOR_TOKEN ?? "").trim();
  const anchorerOff = env.ANCHORER_ENABLED === "0";
  if (!anchorerOff && registryUrl && !/^https?:\/\//.test(registryUrl))
    problems.push("REGISTRY_URL must start with http:// or https://.");

  const statusToken = (env.SPONSOR_STATUS_TOKEN ?? "").trim();
  if (statusToken && !/^[\x21-\x7e]{32,256}$/.test(statusToken)) {
    problems.push(
      "SPONSOR_STATUS_TOKEN must be at least 32 characters with no spaces (for example 64 random hex characters).",
    );
  }

  // Preprod: a Blockfrost "Midnight Preprod" project id, or all three endpoints given.
  const blockfrostId = env.BLOCKFROST_PROJECT_ID?.trim() || "";
  const allGiven = Boolean(
    env.INDEXER_URL?.trim() &&
    env.INDEXER_WS_URL?.trim() &&
    env.NODE_WS_URL?.trim(),
  );
  let ep: Endpoints = { indexer: "", indexerWS: "", nodeWS: "" };
  let fromSettings = false;
  if (mainnet) {
    const m = resolveMainnetEndpoints(env, problems);
    fromSettings = m.fromSettings;
    if (m.endpoints) ep = m.endpoints;
  } else if (network === "preprod") {
    if (blockfrostId) {
      if (!/^[A-Za-z0-9_-]{8,}$/.test(blockfrostId))
        problems.push(
          "BLOCKFROST_PROJECT_ID is not a Blockfrost project id (a Midnight Preprod project at blockfrost.io).",
        );
      else ep = blockfrostPreprod(blockfrostId);
    } else if (!allGiven)
      problems.push(
        "BLOCKFROST_PROJECT_ID is required on preprod: Midnight shut its own preprod indexer and RPC on 9 October 2026. " +
          "Create a Midnight Preprod project at blockfrost.io (or set INDEXER_URL, INDEXER_WS_URL and NODE_WS_URL).",
      );
  } else ep = ENDPOINTS[network];
  const wsCompression = (env.VEILCORE_MIDNIGHT_WS_COMPRESSION ?? "").trim().toLowerCase();
  if (wsCompression && wsCompression !== "on" && wsCompression !== "off")
    problems.push("VEILCORE_MIDNIGHT_WS_COMPRESSION must be on or off (or not set).");
  const relayUpstream = relayAllowance(env, problems);
  const carry = (env.SPONSOR_CARRY_PROGRESS ?? "").trim();
  if (carry !== "" && carry !== "0" && carry !== "1")
    problems.push("SPONSOR_CARRY_PROGRESS must be 1, or not set.");
  const powDifficulty = int(env.POW_DIFFICULTY, 18, 0, 28, "POW_DIFFICULTY", problems);
  // Four more bits is 16 times the work: a few seconds on a phone becomes under half a minute.
  const powMaxDifficulty = int(
    env.POW_MAX_DIFFICULTY,
    Math.min(powDifficulty + 4, 28),
    0,
    28,
    "POW_MAX_DIFFICULTY",
    problems,
  );
  if (powMaxDifficulty < powDifficulty)
    problems.push("POW_MAX_DIFFICULTY must be at least POW_DIFFICULTY.");
  const cfg: Config = {
    network,
    port: int(env.PORT, 8080, 1, 65535, "PORT", problems),
    seed: seed ?? "",
    forbiddenAddresses,
    contractAddress: contractAddress ?? "",
    ...(claimsAddress ? { claimsAddress } : {}),
    indexer: env.INDEXER_URL?.trim() || ep.indexer,
    indexerWS: env.INDEXER_WS_URL?.trim() || ep.indexerWS,
    nodeWS: env.NODE_WS_URL?.trim() || ep.nodeWS,
    proofServer,
    stateDir: env.STATE_DIR?.trim() || "./state",
    artifactsDir: env.VEILCORE_ARTIFACTS_DIR?.trim() || "",
    allowedOrigins: origins,
    allowedCircuits,
    maxTxBytes: int(
      env.MAX_TX_BYTES,
      64_000,
      1_000,
      1_000_000,
      "MAX_TX_BYTES",
      problems,
    ),
    // midnight-js gives every call it builds a one-hour expiry (ttlOneHour), and the site
    // cannot choose another. Below an hour, every transaction from the site was refused
    // ("expires too far in the future": first live preprod run, 12 Oct 2026). 65 minutes
    // leaves room for the browser's proving time; MIN_TTL_MINUTES enforces the floor.
    maxTtlMs:
      minTtl(
        int(env.MAX_TTL_MINUTES, 65, 1, 120, "MAX_TTL_MINUTES", problems),
        problems,
      ) * 60_000,
    maxFeeSpecks: dust(
      env.MAX_FEE_DUST,
      5n * SPECKS_PER_DUST,
      "MAX_FEE_DUST",
      problems,
    ),
    dailyBudgetSpecks: dust(
      env.DAILY_BUDGET_DUST,
      50n * SPECKS_PER_DUST,
      "DAILY_BUDGET_DUST",
      problems,
    ),
    anchorReserveSpecks: anchorReserve(
      env,
      dust(
        env.DAILY_BUDGET_DUST,
        50n * SPECKS_PER_DUST,
        "DAILY_BUDGET_DUST",
        [],
      ),
      problems,
    ),
    // Ten stamps at the default fee cap: room to refill before the stamping job stops.
    alertDustLowSpecks: dust(
      env.ALERT_DUST_LOW_DUST,
      50n * SPECKS_PER_DUST,
      "ALERT_DUST_LOW_DUST",
      problems,
    ),
    alertFuelRunwayDays: int(
      env.ALERT_FUEL_RUNWAY_DAYS,
      7,
      0,
      365,
      "ALERT_FUEL_RUNWAY_DAYS",
      problems,
    ),
    powDifficulty,
    powMaxDifficulty,
    queueDepth: int(env.QUEUE_DEPTH, 20, 1, 500, "QUEUE_DEPTH", problems),
    limits: {
      requestsPerMinute: int(
        env.LIMIT_REQUESTS_PER_MINUTE,
        DEFAULT_LIMITS.requestsPerMinute,
        1,
        10_000,
        "LIMIT_REQUESTS_PER_MINUTE",
        problems,
      ),
      perIpHour: int(
        env.LIMIT_PER_NETWORK_HOUR,
        DEFAULT_LIMITS.perIpHour,
        1,
        10_000,
        "LIMIT_PER_NETWORK_HOUR",
        problems,
      ),
      perIpDay: int(
        env.LIMIT_PER_NETWORK_DAY,
        DEFAULT_LIMITS.perIpDay,
        1,
        100_000,
        "LIMIT_PER_NETWORK_DAY",
        problems,
      ),
      perTicketDay: perBrowserDay(env.LIMIT_PER_BROWSER_DAY, problems),
      powEasyPerNetworkHour: int(
        env.POW_EASY_PER_NETWORK_HOUR,
        DEFAULT_LIMITS.powEasyPerNetworkHour,
        0,
        10_000,
        "POW_EASY_PER_NETWORK_HOUR",
        problems,
      ),
    },
    trustProxyHops: int(
      env.TRUST_PROXY_HOPS,
      1,
      0,
      5,
      "TRUST_PROXY_HOPS",
      problems,
    ),
    statusToken,
    logSecrets: endpointLogSecrets(env),
    mainnetEndpointsFromSettings: fromSettings,
    ...(wsCompression === "on" || wsCompression === "off"
      ? { indexerWsCompression: wsCompression }
      : {}),
    ...(syncOnly ? { syncOnly: true as const } : {}),
    ...(env.SPONSOR_TAKE_OVER?.trim() ? { takeOver: env.SPONSOR_TAKE_OVER.trim() } : {}),
    ...(carry === "1" ? { carryProgress: true as const } : {}),
    ...(relayUpstream ? { relayUpstream } : {}),
    anchorer: syncOnly
      ? { enabled: false, why: "SPONSOR_SYNC_ONLY=1" }
      : anchorerOff
        ? { enabled: false, why: "ANCHORER_ENABLED=0" }
        : !registryUrl || !operatorToken
          ? {
              enabled: false,
              why: "REGISTRY_URL or REGISTRY_OPERATOR_TOKEN is not set",
            }
          : {
              enabled: true,
              registryUrl,
              operatorToken,
              everyMs:
                int(
                  env.ANCHOR_EVERY_MINUTES,
                  60,
                  5,
                  24 * 60,
                  "ANCHOR_EVERY_MINUTES",
                  problems,
                ) * 60_000,
              sealAtPending: int(
                env.ANCHOR_AT_PENDING,
                25,
                1,
                100_000,
                "ANCHOR_AT_PENDING",
                problems,
              ),
            },
  };
  if (problems.length > 0) throw new ConfigError(problems);
  return cfg;
};

/**
 * Refuse a wallet that is the deployer's. Compared against every address the operator
 * listed; any match stops the service.
 */
export const assertNotForbidden = (
  own: readonly string[],
  forbidden: readonly string[],
): void => {
  const f = new Set(forbidden.map((a) => a.trim().toLowerCase()));
  const hit = own.find((a) => f.has(a.trim().toLowerCase()));
  if (hit !== undefined) {
    throw new ConfigError([
      `SPONSOR_SEED is the wallet at ${hit}, which is listed in SPONSOR_FORBIDDEN_ADDRESSES. Use a separate wallet made only for the sponsor.`,
    ]);
  }
};

/**
 * Refuse a seed that, read as a signing key, is a member of the contract's maintenance
 * committee: the maintenance key pasted where the sponsor seed goes.
 */
export const assertNotMaintenanceKey = (
  seed: string,
  committee: readonly string[],
  verifyingKeyOf: (signingKey: string) => string,
): void => {
  let vk: string | undefined;
  try {
    vk = verifyingKeyOf(seed);
  } catch {
    return; // not a valid signing key at all, so it cannot be one
  }
  if (committee.some((c) => c.toLowerCase() === vk.toLowerCase())) {
    throw new ConfigError([
      "SPONSOR_SEED is the contract’s maintenance key. Never put that key on Railway.",
    ]);
  }
};
