// A key in an endpoint address, wherever the provider puts it (host name, user name, path,
// query, after "#"), never reaches a log line, an error, /sponsor/status or a relay answer.
// Every address and key here is made up.
import { afterEach, describe, expect, it } from "vitest";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { endpointLogSecrets, endpointSecrets, hostSecrets, loadConfig, MAINNET_CONTRACT } from "./config.js";
import { scrubOutput, scrubber } from "./log.js";
import { describeError, messageOf } from "./error-chain.js";
import { diagnosingWebSocket, safeUrl } from "./ws-diagnostics.js";
import { inspect } from "node:util";
import { startServer } from "./server.js";
import { createIndexerRelay, loadReadRelayConfig, safeErrors, SAFE_ERROR_MESSAGE, upstreamLeaks } from "./indexer-relay.js";
import { endpointsStatus } from "./endpoint-check.js";

/** Each case: the four addresses (node RPC over http and ws, indexer over http and ws), and the keys in them. */
const CASES: { name: string; urls: string[]; keys: string[] }[] = [
  {
    name: "a key as the first host label",
    urls: [
      "https://fakekey0first1.provider.example/",
      "wss://fakekey0first1.provider.example/",
      "https://fakekey0first1.provider.example/api/v4/graphql",
      "wss://fakekey0first1.provider.example/api/v4/graphql/ws",
    ],
    keys: ["fakekey0first1"],
  },
  {
    name: "a key in a middle host label",
    urls: [
      "https://rpc.fakekey0middle2.provider.example/",
      "wss://rpc.fakekey0middle2.provider.example/",
      "https://indexer.fakekey0middle2.provider.example/api/v4/graphql",
      "wss://indexer.fakekey0middle2.provider.example/api/v4/graphql/ws",
    ],
    keys: ["fakekey0middle2"],
  },
  {
    name: "a short key (6 characters) as a host label",
    urls: [
      "https://fk6abc.provider.example/",
      "wss://fk6abc.provider.example:9944/",
      "https://indexer.fk6abc.provider.example/api/v4/graphql",
      "wss://indexer.fk6abc.provider.example/api/v4/graphql/ws",
    ],
    keys: ["fk6abc"],
  },
  {
    name: "an IP host, with the key in the query",
    urls: [
      "https://203.0.113.7:9933/?apikey=FAKEipKEY0001",
      "wss://203.0.113.7:9944/?apikey=FAKEipKEY0001",
      "https://[2001:db8::7]:8088/api/v4/graphql?apikey=FAKEipKEY0001",
      "wss://[2001:db8::7]:8088/api/v4/graphql/ws?apikey=FAKEipKEY0001",
    ],
    keys: ["FAKEipKEY0001"],
  },
  {
    name: "a user name and password",
    urls: [
      "https://fakeusr:fakepw@rpc.provider.example/",
      "wss://fakeusr:fakepw@rpc.provider.example/",
      "https://fakeuser0long:fakepass0long@indexer.provider.example/api/v4/graphql",
      "wss://fakeuser0long:fakepass0long@indexer.provider.example/api/v4/graphql/ws",
    ],
    keys: ["fakeusr", "fakepw", "fakeuser0long", "fakepass0long"],
  },
  {
    name: "a key after #",
    urls: [
      "https://rpc.provider.example/#fakefrag0key9",
      "wss://rpc.provider.example/#fakefrag0key9",
      "https://indexer.provider.example/api/v4/graphql#fk6frg",
      "wss://indexer.provider.example/api/v4/graphql/ws#fk6frg",
    ],
    keys: ["fakefrag0key9", "fk6frg"],
  },
  {
    name: "a Blockfrost-style ?project_id=",
    urls: [
      "https://rpc.midnight-mainnet.blockfrost.io/?project_id=mainnetFAKEFAKEFAKE00",
      "wss://rpc.midnight-mainnet.blockfrost.io/?project_id=mainnetFAKEFAKEFAKE00",
      "https://midnight-mainnet.blockfrost.io/api/v0?project_id=mainnetFAKEFAKEFAKE00",
      "wss://midnight-mainnet.blockfrost.io/api/v0/ws?project_id=mainnetFAKEFAKEFAKE00",
    ],
    keys: ["mainnetFAKEFAKEFAKE00"],
  },
];

/** Everything the sponsor, the wallet SDK and Node print about an address, as each prints it. */
const printings = (u: string): string[] => {
  const url = new URL(u);
  return [
    `RPC-CORE: reconnecting to ${u}`,
    `connecting to ${url.href}`,
    `connect ECONNREFUSED ${url.host}`,
    `getaddrinfo ENOTFOUND ${url.hostname}`,
    JSON.stringify({ t: "x", level: "warn", msg: "indexer websocket closed", url: safeUrl(u) }),
    describeError(new Error(`Could not connect to ${u}`, { cause: new Error(`getaddrinfo ENOTFOUND ${url.hostname}`) })),
    `anchoring: failed: ${messageOf(new Error(`fetch failed: ${u}`))}`,
  ];
};

const scrubbedLines = (secrets: readonly string[], lines: readonly string[]): string => {
  const out: string[] = [];
  const stream = { write: (chunk: unknown) => (out.push(String(chunk)), true) };
  scrubOutput(secrets, [stream]);
  for (const l of lines) stream.write(`${l}\n` as never);
  return out.join("");
};

const expectNoKey = (text: string, keys: readonly string[]) => {
  for (const k of keys) {
    expect(text).not.toContain(k);
    expect(text.toLowerCase()).not.toContain(k.toLowerCase());
  }
};

describe("which host-name labels can be a key", () => {
  it("every label but the registrable domain and plain words", () => {
    expect(hostSecrets("fakekey0first1.provider.example")).toEqual([
      "fakekey0first1.provider.example",
      "fakekey0first1",
    ]);
    expect(hostSecrets("indexer.FakeKey0Mid.provider.example")).toEqual([
      "FakeKey0Mid.provider.example",
      "fakekey0mid.provider.example",
      "FakeKey0Mid",
      "fakekey0mid",
    ]);
    // Short: the host from the label on is long enough to scrub; the label alone is not listed.
    expect(hostSecrets("fk6abc.provider.example")).toEqual(["fk6abc.provider.example"]);
    // A two-label public suffix keeps its registrable name.
    expect(hostSecrets("rpc.provider.co.uk")).toEqual([]);
    expect(hostSecrets("fk6abc.provider.co.uk")).toEqual(["fk6abc.provider.co.uk"]);
  });

  it("none for plain words, Blockfrost's and Midnight's hosts, an IP, or a bare domain", () => {
    for (const host of [
      "rpc.midnight-mainnet.blockfrost.io",
      "midnight-mainnet.blockfrost.io",
      "indexer.preview.midnight.network",
      "rpc.provider.example",
      "api.v4.indexer.provider.example",
      "provider.example",
      "localhost",
      "203.0.113.7",
      "[2001:db8::7]",
      "2001:db8::7",
    ])
      expect(hostSecrets(host)).toEqual([]);
  });

  it("a label that is not only plain words is a possible key, hidden with its host", () => {
    expect(hostSecrets("xyzzy-west.rpc.provider.example")).toEqual(["xyzzy-west.rpc.provider.example"]);
    // Regions, infrastructure words and small numbers are plain.
    for (const host of ["us-east-1.rpc.provider.example", "eu-west.endpoints.provider.example", "node-1.gateway.provider.example"])
      expect(hostSecrets(host)).toEqual([]);
  });

  it("each part of a hyphen-joined label that looks like a key is listed on its own", () => {
    expect(hostSecrets("indexer-abc123xyz.provider.example")).toEqual([
      "indexer-abc123xyz.provider.example",
      "indexer-abc123xyz",
      "abc123xyz",
    ]);
    expect(hostSecrets("rpc-0a1b2c3d4e5f.provider.example")).toContain("0a1b2c3d4e5f");
    expect(hostSecrets("Rpc-FakeKey0Hy.provider.example")).toEqual(
      expect.arrayContaining(["Rpc-FakeKey0Hy.provider.example", "rpc-fakekey0hy.provider.example", "FakeKey0Hy", "fakekey0hy"]),
    );
  });

  it("a name the sponsor's answers use is never listed on its own, whatever a host is called", () => {
    const s = endpointSecrets([
      "https://contractAddress.endpoints.provider.example/api/v4/graphql",
      "wss://settings-claimsCircuits.provider.example/",
    ]);
    for (const name of ["contractAddress", "contractaddress", "endpoints", "settings", "claimsCircuits", "claimscircuits"])
      expect(s).not.toContain(name);
    // Still hidden as part of the host.
    expect(s).toContain("contractAddress.endpoints.provider.example");
  });
});

describe("a key in any part of an endpoint address stays out of every log line", () => {
  for (const c of CASES)
    it(c.name, () => {
      const secrets = endpointSecrets(c.urls);
      expectNoKey(scrubbedLines(secrets, c.urls.flatMap(printings)), c.keys);
    });

  it("an IP host is not itself treated as a key", () => {
    const secrets = endpointSecrets(["wss://203.0.113.7:9944/?apikey=FAKEipKEY0001"]);
    expect(secrets).toContain("FAKEipKEY0001");
    expect(secrets.some((s) => s.startsWith("203.0.113.7"))).toBe(false);
  });

  it("plain addresses add nothing, so Blockfrost and Midnight's own hosts still show in the logs", () => {
    expect(
      endpointSecrets([
        "https://rpc.provider.example/",
        "wss://rpc.provider.example/",
        "https://indexer.provider.example/api/v4/graphql",
        "wss://indexer.provider.example/api/v4/graphql/ws",
      ]),
    ).toEqual([]);
    expect(endpointLogSecrets({ BLOCKFROST_PROJECT_ID: "mainnetFAKEFAKEFAKE00" })).toEqual(["mainnetFAKEFAKEFAKE00"]);
  });
});

describe("a mainnet sponsor on addresses with the key in the host name", () => {
  const env = {
    SPONSOR_SEED: "11".repeat(32),
    SPONSOR_FORBIDDEN_ADDRESSES: "mn_addr1deployer,mn_dust1deployer",
    SPONSOR_NETWORK: "mainnet",
    VEILCORE_CONTRACT_ADDRESS: MAINNET_CONTRACT,
    PROOF_SERVER_URL: "http://proof-server.railway.internal:6300",
    DAILY_BUDGET_DUST: "20",
    MAX_FEE_DUST: "1",
    LIMIT_PER_NETWORK_DAY: "30",
    SPONSOR_STATUS_TOKEN: "f".repeat(64),
    INDEXER_URL: "https://fakekey0first1.provider.example/api/v4/graphql",
    INDEXER_WS_URL: "wss://fakekey0first1.provider.example/api/v4/graphql/ws",
    NODE_WS_URL: "wss://rpc.fk6abc.provider.example/",
    MAINNET_ENDPOINT_HOSTS: "fakekey0first1.provider.example,rpc.fk6abc.provider.example",
  };
  const KEYS = ["fakekey0first1", "fk6abc"];

  it("loads, and its log secrets cover both keys in every printing", () => {
    const c = loadConfig(env);
    expect(c.mainnetEndpointsFromSettings).toBe(true);
    const lines = [c.indexer, c.indexerWS, c.nodeWS].flatMap(printings);
    // What main.ts logs at start-up and the status says about endpoints.
    lines.push(JSON.stringify({ msg: "endpoint check", ok: true, nodeChain: "mainnet" }));
    lines.push(JSON.stringify(endpointsStatus(c)));
    expectNoKey(scrubbedLines(c.logSecrets, lines), KEYS);
    // The status names no host: only the word "settings".
    expect(endpointsStatus(c)).toEqual({ endpoints: "settings" });
  });

  let server: Server | undefined;
  afterEach(() => server?.close());

  it("/sponsor/status and refusals are scrubbed too: they carry error text", async () => {
    const c = loadConfig(env);
    server = startServer(
      {
        sponsor: {
          handle: () =>
            Promise.resolve({ status: 503, body: { ok: false, code: "busy", reason: `could not reach ${c.nodeWS}` } }),
          status: () => ({ synced: false }),
        },
        pow: { issue: () => ({ challenge: "c", difficulty: 1, expiresAt: 0 }) },
        limits: { request: () => ({ ok: true }), challenge: () => 0 },
        extraStatus: (detail) => ({
          ...endpointsStatus(c),
          anchorer: detail
            ? { enabled: true, lastOutcome: `error: ${messageOf(new Error(`connect ECONNREFUSED ${new URL(c.indexer).host} ${c.indexerWS}`))}` }
            : { enabled: true },
          note: `wss://rpc.fk6abc.provider.example/ is slow`,
        }),
        statusToken: "o".repeat(40),
        scrub: scrubber(c.logSecrets),
        allowedOrigins: ["https://veilcore.org"],
        trustProxyHops: 0,
        maxBodyBytes: 2_000,
      },
      0,
    );
    await new Promise((r) => (server?.listening ? r(undefined) : server?.once("listening", r)));
    const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const pub = await (await fetch(`${url}/sponsor/status`)).text();
    const detail = await (await fetch(`${url}/sponsor/status`, { headers: { "x-operator-token": "o".repeat(40) } })).text();
    const refused = await (
      await fetch(`${url}/sponsor`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })
    ).text();
    expect(JSON.parse(pub)).toMatchObject({ endpoints: "settings" });
    expect(detail).toContain("[redacted]");
    expectNoKey(pub + detail + refused, KEYS);
  });
});

describe("the indexer relay on addresses with the key in the host name", () => {
  const ENV = {
    RELAY_NETWORK: "mainnet",
    INDEXER_URL: "https://indexer.fakekey0middle2.provider.example/api/v4/graphql#fk6frg",
    INDEXER_WS_URL: "wss://fk6abc.provider.example/api/v4/graphql/ws",
  };
  const KEYS = ["fakekey0middle2", "fk6abc", "fk6frg"];

  it("keeps the keys out of its own logs", () => {
    const loaded = loadReadRelayConfig(ENV);
    if (!loaded.ok) throw new Error(loaded.problems.join(" "));
    const { indexer, indexerWS, secrets } = loaded.config;
    // As relay-main.ts does: the scrub is in place before anything is printed.
    scrubOutput(secrets, []);
    expectNoKey(scrubbedLines(secrets, [indexer, indexerWS].flatMap(printings)), KEYS);
  });

  it("never passes on an upstream error that names a key", () => {
    const leaks = upstreamLeaks([ENV.INDEXER_URL, ENV.INDEXER_WS_URL]);
    for (const message of [
      "host fakekey0middle2.provider.example refused",
      "upstream fk6abc.provider.example timed out",
      "bad fragment fk6frg",
    ])
      expect(safeErrors([{ message }], leaks)).toEqual([{ message: SAFE_ERROR_MESSAGE }]);
  });

  let server: Server | undefined;
  afterEach(() => server?.close());

  it("its error replies carry no key when the upstream fails with the address in the error", async () => {
    const relay = createIndexerRelay({
      indexer: ENV.INDEXER_URL,
      indexerWS: ENV.INDEXER_WS_URL,
      allowedOrigins: ["https://veilcore.org"],
      fetch: () =>
        Promise.reject(new Error(`getaddrinfo ENOTFOUND indexer.fakekey0middle2.provider.example ${ENV.INDEXER_URL}`)),
    });
    const failing = createIndexerRelay({
      indexer: ENV.INDEXER_URL,
      indexerWS: ENV.INDEXER_WS_URL,
      allowedOrigins: ["https://veilcore.org"],
      fetch: () =>
        Promise.resolve(
          new Response(JSON.stringify({ errors: [{ message: "no route to fk6abc.provider.example" }] }), {
            status: 200,
            headers: { "content-type": "application/json" },
          }),
        ),
    });
    const answers: string[] = [];
    for (const r of [relay, failing]) {
      server = startServer(
        {
          sponsor: { handle: () => Promise.resolve({ status: 200, body: {} }), status: () => ({}) },
          pow: { issue: () => ({ challenge: "c", difficulty: 1, expiresAt: 0 }) },
          limits: { request: () => ({ ok: true }), challenge: () => 0 },
          extraStatus: () => ({}),
          allowedOrigins: ["https://veilcore.org"],
          trustProxyHops: 0,
          maxBodyBytes: 2_000,
          indexerRelay: r,
        },
        0,
      );
      await new Promise((ok) => (server?.listening ? ok(undefined) : server?.once("listening", ok)));
      const res = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/indexer`, {
        method: "POST",
        headers: { "content-type": "application/json", origin: "https://veilcore.org" },
        body: JSON.stringify({ query: "query { block { height } }" }),
      });
      answers.push(await res.text());
      server.close();
      server = undefined;
    }
    expect(answers[1]).toContain(SAFE_ERROR_MESSAGE);
    expectNoKey(answers.join(" "), KEYS);
  });
});

describe("a key in part of a hyphen-joined label", () => {
  for (const [u, key] of [
    ["https://indexer-abc123xyz.provider.example/api/v4/graphql", "abc123xyz"],
    ["wss://rpc-0a1b2c3d4e5f.provider.example/", "0a1b2c3d4e5f"],
  ] as const)
    it(`stays out when printed alone, percent-encoded, or down a cause chain (${key})`, () => {
      const host = new URL(u).hostname;
      const e = new Error(`fetch failed ${u}`, {
        cause: new Error(`connect ${host}`, { cause: new Error(`Invalid API key: ${key}`) }),
      });
      const text = scrubbedLines(endpointSecrets([u]), [
        `provider says: key ${key} is rate limited`,
        JSON.stringify({ error: `Invalid API key: ${key}` }),
        `pct ${encodeURIComponent(u)} ${encodeURIComponent(key)}`,
        describeError(e),
        messageOf(e.cause),
        inspect(e),
        ...printings(u),
      ]);
      expectNoKey(text, [key]);
    });
});

describe("addresses written oddly, as URL still reads them", () => {
  for (const [u, key] of [
    ["wss:FakeKEY0NoSl4.provider.example/", "FakeKEY0NoSl4"],
    ["https:\\\\FakeKEY0Bsl5.provider.example\\x", "FakeKEY0Bsl5"],
  ] as const)
    it(`${u}: the label as written and lower-cased`, () => {
      const s = endpointSecrets([u]);
      expect(s).toContain(key);
      expect(s).toContain(key.toLowerCase());
      expectNoKey(scrubbedLines(s, [u, new URL(u).href, `bad key ${key}`]), [key]);
    });
});

describe("text cut short is scrubbed before the cut", () => {
  const KEY = "fakekey0cut12345.provider.example";
  const u = `wss://${KEY}/`;
  it("describeError: a key at character 500 is not left half-written", () => {
    scrubbedLines(endpointSecrets([u]), []);
    for (let pad = 480; pad <= 500; pad++) {
      const line = describeError(new Error(`${"x".repeat(pad)} ${u} and more after it`));
      expect(line.length).toBeLessThanOrEqual(500);
      expect(line).not.toContain("fakekey0c");
    }
  });

  it("a websocket close reason: scrubbed before it is cut to 200", () => {
    scrubbedLines(endpointSecrets([u]), []);
    const lines: string[] = [];
    const listeners: ((e: unknown) => void)[] = [];
    class Fake {
      constructor(
        public url: string | URL,
        public p?: string | string[],
      ) {}
      send(): void {}
      addEventListener(_n: string, f: (e: unknown) => void): void {
        listeners.push(f);
      }
    }
    const W = diagnosingWebSocket(Fake as never, (_level, msg, extra) => lines.push(JSON.stringify({ msg, ...extra })));
    new (W as unknown as new (url: string) => unknown)(u);
    for (const f of listeners) f({ code: 4401, reason: `${"y".repeat(190)} ${KEY} rejected`, wasClean: false });
    const reasons = lines.map((l) => (JSON.parse(l) as { reason?: string }).reason ?? "").join("");
    expect(reasons).toContain("[redact");
    expect(reasons).not.toContain("fakekey0");
  });
});

describe("/sponsor/status keeps every name the site and the deploy checks read", () => {
  let server: Server | undefined;
  afterEach(() => server?.close());

  it("with hosts named after those fields configured", async () => {
    const secrets = endpointSecrets([
      "https://contractAddress.endpoints.provider.example/api/v4/graphql",
      "wss://contractAddress.endpoints.provider.example/api/v4/graphql/ws",
      "wss://synced-anchorer.settings-agreements.provider.example/",
      "https://claimsAddress.claimsCircuits.network.provider.example/",
    ]);
    const status = {
      synced: true,
      accepting: true,
      queueDepth: 0,
      network: "mainnet",
      contractAddress: MAINNET_CONTRACT,
      endpoints: "settings",
      agreements: true,
      claims: true,
      claimsCircuits: ["claim"],
      claimsAddress: "ef".repeat(32),
      syncStalled: false,
      fork: { protocolVersion: 9, ledger: "v9", agree: true },
      sealer: { enabled: true, lastOutcome: "idle", lastRunAt: "2026-12-13T00:00:00.000Z" },
      anchorer: { enabled: true, everyMinutes: 10, lastOutcome: "idle", lastAnchoredBatch: "B-1", alert: false },
    };
    server = startServer(
      {
        sponsor: { handle: () => Promise.resolve({ status: 200, body: {} }), status: () => ({}) },
        pow: { issue: () => ({ challenge: "c", difficulty: 1, expiresAt: 0 }) },
        limits: { request: () => ({ ok: true }), challenge: () => 0 },
        extraStatus: () => status,
        scrub: scrubber(secrets),
        allowedOrigins: ["https://veilcore.org"],
        trustProxyHops: 0,
        maxBodyBytes: 2_000,
      },
      0,
    );
    await new Promise((r) => (server?.listening ? r(undefined) : server?.once("listening", r)));
    const res = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/sponsor/status`);
    expect(await res.json()).toEqual(status);
  });
});
