import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  assertNotForbidden,
  assertNotMaintenanceKey,
  ConfigError,
  loadConfig,
  MAINNET_CONTRACT,
  SPECKS_PER_DUST,
} from "./config.js";
import { scrubOutput } from "./log.js";
import {
  AGREEMENT_CIRCUITS,
  MAINNET_AGREEMENTS,
  PHASE1_PUBLIC_CIRCUITS,
} from "./policy.js";

const base = {
  SPONSOR_SEED: "11".repeat(32),
  SPONSOR_FORBIDDEN_ADDRESSES: "mn_addr_preprod1deployer",
  VEILCORE_CONTRACT_ADDRESS:
    "9c7b69275e53acc38fcbebff93c53febe46a3898580c11fd2c4b923fc5efb7a3",
  PROOF_SERVER_URL: "http://proof-server.railway.internal:6300",
  BLOCKFROST_PROJECT_ID: "preprodTestProjectId123",
};

const problems = (env: Record<string, string>): string[] => {
  try {
    loadConfig(env);
    return [];
  } catch (e) {
    if (e instanceof ConfigError) return [...e.problems];
    throw e;
  }
};

describe("configuration", () => {
  it("the operator status token is optional, and refused when short or spaced", () => {
    expect(loadConfig(base).statusToken).toBe("");
    expect(
      loadConfig({ ...base, SPONSOR_STATUS_TOKEN: "f".repeat(64) }).statusToken,
    ).toBe("f".repeat(64));
    expect(problems({ ...base, SPONSOR_STATUS_TOKEN: "short" })).toEqual([
      expect.stringMatching(/SPONSOR_STATUS_TOKEN/),
    ]);
    expect(
      problems({
        ...base,
        SPONSOR_STATUS_TOKEN: `${"a".repeat(20)} ${"b".repeat(20)}`,
      }),
    ).toHaveLength(1);
  });

  it("preprod goes through Blockfrost: a project id is required, kept as a log secret", () => {
    const c = loadConfig(base);
    expect(c.indexer).toBe(
      "https://midnight-preprod.blockfrost.io/api/v0?project_id=preprodTestProjectId123",
    );
    expect(c.indexerWS).toBe(
      "wss://midnight-preprod.blockfrost.io/api/v0/ws?project_id=preprodTestProjectId123",
    );
    expect(c.nodeWS).toBe(
      "wss://rpc.midnight-preprod.blockfrost.io/?project_id=preprodTestProjectId123",
    );
    expect(c.logSecrets).toEqual(["preprodTestProjectId123"]);
    const { BLOCKFROST_PROJECT_ID: _drop, ...without } = base;
    void _drop;
    expect(problems(without)).toEqual([
      expect.stringMatching(
        /BLOCKFROST_PROJECT_ID is required on preprod.*9 October 2026/,
      ),
    ]);
    expect(problems({ ...without, BLOCKFROST_PROJECT_ID: "x" })).toEqual([
      expect.stringMatching(/not a Blockfrost project id/),
    ]);
    const own = {
      INDEXER_URL: "https://i/graphql",
      INDEXER_WS_URL: "wss://i/ws",
      NODE_WS_URL: "wss://n",
    };
    expect(loadConfig({ ...without, ...own })).toMatchObject({
      indexer: "https://i/graphql",
      logSecrets: [],
    });
    expect(
      loadConfig({ ...without, SPONSOR_NETWORK: "preview" }).indexer,
    ).toMatch(/indexer\.preview\.midnight\.network/);
  });

  it("loads with the minimum, with preprod defaults", () => {
    const c = loadConfig(base);
    expect(c.network).toBe("preprod");
    expect(c.indexer).toMatch(/preprod/);
    // A test network pays for the agreement calls too, so they can be tried before mainnet.
    expect([...c.allowedCircuits].sort()).toEqual(
      [...PHASE1_PUBLIC_CIRCUITS, ...AGREEMENT_CIRCUITS].sort(),
    );
    expect(c.maxFeeSpecks).toBe(5n * SPECKS_PER_DUST);
    expect(c.anchorer.enabled).toBe(false);
  });

  it("refuses to start next to anything that holds or unlocks the maintenance key", () => {
    expect(
      problems({ ...base, VEILCORE_PRIVATE_STATE_PASSWORD: "x" })[0],
    ).toMatch(/maintenance key/);
    expect(problems({ ...base, MAINTENANCE_SIGNING_KEY: "x" })[0]).toMatch(
      /maintenance key/,
    );
    expect(problems({ ...base, CONTRACT_AUTHORITY_KEY: "x" })[0]).toMatch(
      /maintenance key/,
    );
  });

  it("off mainnet, any http or https proof server is taken, as before", () => {
    for (const url of [
      "http://proof-server.railway.internal:6300",
      "http://proof-server-production.up.railway.app:6300",
      "http://proof-server:6300",
      "https://prover.example.org",
    ])
      expect(problems({ ...base, PROOF_SERVER_URL: url }), url).toEqual([]);
    expect(problems({ ...base, PROOF_SERVER_URL: "proof-server:6300" })).toEqual([
      expect.stringMatching(/^PROOF_SERVER_URL must be/),
    ]);
  });

  it("requires the deployer wallet’s addresses, a seed, a contract and a proof server", () => {
    const p = problems({});
    expect(p.join("\n")).toMatch(/SPONSOR_SEED/);
    expect(p.join("\n")).toMatch(/SPONSOR_FORBIDDEN_ADDRESSES/);
    expect(p.join("\n")).toMatch(/VEILCORE_CONTRACT_ADDRESS/);
    expect(p.join("\n")).toMatch(/PROOF_SERVER_URL/);
  });

  describe("mainnet", () => {
    const main = {
      SPONSOR_SEED: "11".repeat(32),
      SPONSOR_FORBIDDEN_ADDRESSES: "mn_addr1deployer,mn_dust1deployer",
      SPONSOR_NETWORK: "mainnet",
      VEILCORE_CONTRACT_ADDRESS: MAINNET_CONTRACT,
      PROOF_SERVER_URL: "http://proof-server.railway.internal:6300",
      BLOCKFROST_PROJECT_ID: "mainnetTestProjectId123",
      DAILY_BUDGET_DUST: "20",
      MAX_FEE_DUST: "1",
      LIMIT_PER_NETWORK_DAY: "30",
      SPONSOR_STATUS_TOKEN: "f".repeat(64),
    };

    it("starts with every limit given, on the mainnet Blockfrost hosts", () => {
      const c = loadConfig(main);
      expect(c.network).toBe("mainnet");
      expect(c.indexer).toBe(
        "https://midnight-mainnet.blockfrost.io/api/v0?project_id=mainnetTestProjectId123",
      );
      expect(c.nodeWS).toBe(
        "wss://rpc.midnight-mainnet.blockfrost.io/?project_id=mainnetTestProjectId123",
      );
      expect(c.logSecrets).toEqual(["mainnetTestProjectId123"]);
      expect(c.dailyBudgetSpecks).toBe(20n * SPECKS_PER_DUST);
      expect(c.maxFeeSpecks).toBe(1n * SPECKS_PER_DUST);
      expect(c.limits.perIpDay).toBe(30);
      // The record calls; the agreement calls too once MAINNET_AGREEMENTS is switched on.
      expect([...c.allowedCircuits].sort()).toEqual(
        [
          ...PHASE1_PUBLIC_CIRCUITS,
          ...(MAINNET_AGREEMENTS ? AGREEMENT_CIRCUITS : []),
        ].sort(),
      );
    });

    it("takes a proof server only on Railway's private network, localhost or https (it sees the DUST secret key)", () => {
      for (const url of [
        "http://proof-server-ledger9.railway.internal:6300", // what docs/mainnet-sponsor.md sets
        "http://proof-server.railway.internal:6300",
        "http://PROOF-SERVER-LEDGER9.RAILWAY.INTERNAL:6300",
        "https://prover.example.org",
        "https://prover.example.org:6300/",
        "http://localhost:6300",
        "http://127.0.0.1:6300",
        "http://[::1]:6300",
        "http://proof-server-ledger9.railway.internal.:6300", // one trailing dot: the same host
      ])
        expect(problems({ ...main, PROOF_SERVER_URL: url }), url).toEqual([]);
      for (const url of [
        "http://proof-server-ledger9-production.up.railway.app:6300", // the old README fallback
        "http://203.0.113.7:6300",
        "http://proof-server:6300",
        "http://railway.internal:6300",
        "http://proof-server.railway.internal.example.com:6300",
        "http://proof-server.railway.internal@evil.example.com:6300",
        "http://evil.example.com/proof-server.railway.internal",
        "http://proof-server.railway.internal..:6300",
      ]) {
        const p = problems({ ...main, PROOF_SERVER_URL: url });
        expect(p, url).toHaveLength(1);
        expect(p[0]).toMatch(/^On mainnet PROOF_SERVER_URL must be a private \*\.railway\.internal address \(or https\): the proof server sees the sponsor wallet's DUST secret key/);
        expect(p[0]).not.toContain(url); // never repeats the address
        expect(p[0]).not.toContain("\n");
      }
      for (const url of ["", "proof-server.railway.internal:6300", "ftp://x:6300", "http://"])
        expect(problems({ ...main, PROOF_SERVER_URL: url }), url).toEqual([
          expect.stringMatching(/^PROOF_SERVER_URL must be the address of a Midnight proof server/),
        ]);
    });

    it("pays only for VeilCore’s pinned contract, the one api/src/deploy-guard.ts pins", () => {
      expect(
        readFileSync(
          new URL("../../api/src/deploy-guard.ts", import.meta.url),
          "utf8",
        ),
      ).toContain(`MAINNET_VEILCORE_ADDRESS: string = '${MAINNET_CONTRACT}'`);
      expect(
        problems({ ...main, VEILCORE_CONTRACT_ADDRESS: "ab".repeat(32) }),
      ).toEqual([expect.stringMatching(/must be VeilCore's contract/)]);
    });

    it("the live settings start the new code with no new variable (deploy code first)", () => {
      // docs/mainnet-sponsor.md: what is on Railway today, nothing added.
      const c = loadConfig({
        ...main,
        DAILY_BUDGET_DUST: "25",
        MAX_FEE_DUST: "5",
        LIMIT_PER_NETWORK_DAY: "30",
        LIMIT_PER_NETWORK_HOUR: "10",
      });
      expect(c.limits.perIpHour).toBe(10);
      expect(c.limits.perIpDay).toBe(30);
      expect(c.limits.perTicketDay.anchor).toBe(20);
      expect(c.limits.powEasyPerNetworkHour).toBe(10);
      expect(c.powDifficulty).toBe(18);
      expect(c.powMaxDifficulty).toBe(22);
    });

    it("takes the recommended settings for groups", () => {
      const c = loadConfig({
        ...main,
        DAILY_BUDGET_DUST: "60",
        MAX_FEE_DUST: "5",
        LIMIT_PER_NETWORK_HOUR: "30",
        LIMIT_PER_NETWORK_DAY: "60",
      });
      expect(c.dailyBudgetSpecks).toBe(60n * SPECKS_PER_DUST);
      // A fifth kept for batch dating.
      expect(c.anchorReserveSpecks).toBe(12n * SPECKS_PER_DUST);
      expect(c.limits.perIpHour).toBe(30);
      expect(c.limits.perIpDay).toBe(60);
    });

    it("takes no test default for money or limits", () => {
      for (const k of [
        "DAILY_BUDGET_DUST",
        "MAX_FEE_DUST",
        "LIMIT_PER_NETWORK_DAY",
        "SPONSOR_STATUS_TOKEN",
      ] as const) {
        const { [k]: _drop, ...without } = main;
        void _drop;
        expect(problems(without)).toEqual([expect.stringContaining(k)]);
      }
    });

    it("refuses a preprod Blockfrost id and a changed circuit list", () => {
      expect(
        problems({ ...main, BLOCKFROST_PROJECT_ID: "preprodTestProjectId123" }),
      ).toEqual([expect.stringMatching(/Mainnet" project id/)]);
      expect(problems({ ...main, SPONSOR_CIRCUITS: "anchor" })[0]).toMatch(
        /cannot be changed/,
      );
    });

    describe("endpoints from settings, in place of Blockfrost", () => {
      const KEY = "k3yK3yk3yK3yk3yK3yk3yK3y";
      const own = {
        INDEXER_URL: `https://indexer.example.org/api/v4/graphql?key=${KEY}`,
        INDEXER_WS_URL: `wss://indexer.example.org/api/v4/graphql/ws?key=${KEY}`,
        NODE_WS_URL: `wss://rpc.example.org/${KEY}`,
        MAINNET_ENDPOINT_HOSTS: "indexer.example.org, RPC.example.org",
      };

      it("with none of them set nothing changes: Blockfrost, no check asked for", () => {
        const c = loadConfig(main);
        expect(c.mainnetEndpointsFromSettings).toBe(false);
        expect(c.indexerWsCompression).toBeUndefined();
        // The host list alone moves nothing, so it can be set first.
        const hostsOnly = loadConfig({
          ...main,
          MAINNET_ENDPOINT_HOSTS: own.MAINNET_ENDPOINT_HOSTS,
        });
        expect(hostsOnly).toEqual(c);
      });

      it("takes all three with their hosts listed, asks for the start-up check, and keeps the key out of the logs", () => {
        const c = loadConfig({ ...main, ...own });
        expect(c.indexer).toBe(own.INDEXER_URL);
        expect(c.indexerWS).toBe(own.INDEXER_WS_URL);
        expect(c.nodeWS).toBe(own.NODE_WS_URL);
        expect(c.mainnetEndpointsFromSettings).toBe(true);
        expect(c.logSecrets).toEqual(["mainnetTestProjectId123", KEY]);
        // Blockfrost's id is no longer needed once the three are set.
        const { BLOCKFROST_PROJECT_ID: _drop, ...without } = main;
        void _drop;
        expect(loadConfig({ ...without, ...own }).logSecrets).toEqual([KEY]);
      });

      it("refuses one or two of the three: never half Blockfrost, half not", () => {
        expect(
          problems({ ...main, INDEXER_URL: own.INDEXER_URL }),
        ).toEqual([
          expect.stringMatching(
            /together or not at all: INDEXER_WS_URL and NODE_WS_URL are missing/,
          ),
        ]);
        const { NODE_WS_URL: _drop, ...two } = own;
        void _drop;
        expect(problems({ ...main, ...two })).toEqual([
          expect.stringMatching(/NODE_WS_URL is missing/),
        ]);
      });

      it("refuses them without the host list, or with a host that is not on it", () => {
        const { MAINNET_ENDPOINT_HOSTS: _drop, ...noHosts } = own;
        void _drop;
        expect(problems({ ...main, ...noHosts })).toEqual([
          expect.stringMatching(/also need MAINNET_ENDPOINT_HOSTS/),
        ]);
        expect(
          problems({
            ...main,
            ...own,
            NODE_WS_URL: "wss://rpc.example.com/",
          }),
        ).toEqual([
          "The host of NODE_WS_URL is not in MAINNET_ENDPOINT_HOSTS. Add it there only if that is the host you mean.",
        ]);
      });

      it("refuses anything but https and wss, and never repeats an address", () => {
        const p = problems({
          ...main,
          ...own,
          INDEXER_URL: `http://indexer.example.org/graphql?key=${KEY}`,
          INDEXER_WS_URL: `https://indexer.example.org/ws?key=${KEY}`,
          NODE_WS_URL: "not an address",
        });
        expect(p).toEqual([
          "On mainnet INDEXER_URL must start with https://.",
          "On mainnet INDEXER_WS_URL must start with wss://.",
          "On mainnet NODE_WS_URL must start with wss://.",
        ]);
        expect(p.join(" ")).not.toContain(KEY);
      });

      it("refuses a path that names a test network, on any of the three", () => {
        for (const k of ["INDEXER_URL", "INDEXER_WS_URL", "NODE_WS_URL"] as const) {
          const u = new URL(own[k]);
          u.pathname = `/preprod${u.pathname}`;
          expect(problems({ ...main, ...own, [k]: u.href })).toEqual([
            `On mainnet ${k} cannot point at a test network or this machine: its host or path names one.`,
          ]);
        }
        expect(
          problems({ ...main, ...own, NODE_WS_URL: "wss://rpc.example.org/%70review/" }),
        ).toEqual([expect.stringMatching(/NODE_WS_URL cannot point at a test network/)]);
      });

      it("refuses an indexer websocket on another host than the indexer: they are one indexer", () => {
        expect(
          problems({
            ...main,
            ...own,
            INDEXER_WS_URL: `wss://rpc.example.org/api/v4/graphql/ws?key=${KEY}`,
          }),
        ).toEqual([
          "On mainnet INDEXER_WS_URL must be on the same host as INDEXER_URL: they are one indexer.",
        ]);
      });

      it("no message names a host or an address", () => {
        const said = [
          ...problems({ ...main, ...own, NODE_WS_URL: "wss://rpc.preprod.example.org/" }),
          ...problems({ ...main, ...own, NODE_WS_URL: "wss://elsewhere.example.net/" }),
          ...problems({ ...main, ...own, INDEXER_WS_URL: "wss://rpc.example.org/ws" }),
        ].join(" ");
        expect(said).not.toMatch(/example\.(org|net)|wss:\/\/|https:\/\//);
        expect(said).not.toContain(KEY);
      });

      it("refuses a host that names a test network or this machine, even when listed", () => {
        for (const host of [
          "midnight-preprod.blockfrost.io",
          "indexer.preview.midnight.network",
          "rpc.testnet-02.midnight.network",
          "localhost",
        ])
          expect(
            problems({
              ...main,
              ...own,
              NODE_WS_URL: `wss://${host}/`,
              MAINNET_ENDPOINT_HOSTS: `${own.MAINNET_ENDPOINT_HOSTS},${host}`,
            }),
          ).toEqual([
            expect.stringMatching(/cannot point at a test network/),
          ]);
      });
    });
  });

  it("VEILCORE_MIDNIGHT_WS_COMPRESSION is on, off or not set", () => {
    expect(loadConfig(base).indexerWsCompression).toBeUndefined();
    expect(
      loadConfig({ ...base, VEILCORE_MIDNIGHT_WS_COMPRESSION: "OFF" })
        .indexerWsCompression,
    ).toBe("off");
    expect(
      loadConfig({ ...base, VEILCORE_MIDNIGHT_WS_COMPRESSION: "on" }).indexerWsCompression,
    ).toBe("on");
    expect(problems({ ...base, VEILCORE_MIDNIGHT_WS_COMPRESSION: "maybe" })).toEqual([
      expect.stringMatching(/VEILCORE_MIDNIGHT_WS_COMPRESSION must be on or off/),
    ]);
  });

  it("a key is kept out of the logs in every form an address can print it", () => {
    const { BLOCKFROST_PROJECT_ID: _drop, ...without } = base;
    void _drop;
    const c = loadConfig({
      ...without,
      INDEXER_URL: "https://i.example/graphql?apikey=Ab+cD/eF==gh12",
      INDEXER_WS_URL: "wss://i.example/ws?apikey=Ab%2BcD%2FeF%3D%3Dgh12",
      NODE_WS_URL: "wss://n.example/abcdEFGH",
    });
    // As written, "+" decoded as a space and as a plus, each encoded both ways, and without padding.
    for (const form of [
      "Ab+cD/eF==gh12",
      "Ab%2BcD%2FeF%3D%3Dgh12",
      "Ab cD/eF==gh12",
      "Ab%20cD%2FeF%3D%3Dgh12",
      "Ab+cD%2FeF%3D%3Dgh12",
      "abcdEFGH",
    ])
      expect(c.logSecrets).toContain(form);
    // Scrubbed as the wallet SDK would print each address.
    const out: string[] = [];
    const stream = { write: (chunk: string) => (out.push(chunk), true) };
    scrubOutput(c.logSecrets, [stream as never]);
    stream.write(`${c.indexer} ${c.indexerWS} ${c.nodeWS} ${new URL(c.indexer).href}`);
    expect(out.join("")).not.toMatch(/Ab.cD|cD%2F|eF==|abcdEFGH/);
    // A short path key (8 or more, a digit or mixed case) counts; plain words do not.
    const plain = loadConfig({
      ...without,
      INDEXER_URL: "https://i.example/api/v4/graphql",
      INDEXER_WS_URL: "wss://i.example/api/v4/graphql/ws",
      NODE_WS_URL: "wss://n.example/rpc/ab12cd34",
    });
    expect(plain.logSecrets).toEqual(["ab12cd34"]);
  });

  it("preprod endpoints of your own: a key in an address is kept out of the logs", () => {
    const { BLOCKFROST_PROJECT_ID: _drop, ...without } = base;
    void _drop;
    const c = loadConfig({
      ...without,
      INDEXER_URL: "https://i.example/graphql?id=abcdefgh12345678",
      INDEXER_WS_URL: "wss://user:passw0rdpassw0rd@i.example/ws",
      NODE_WS_URL: "wss://n.example/0123456789abcdef0123456789abcdef",
    });
    expect(c.mainnetEndpointsFromSettings).toBe(false);
    // The user name ("user") is too short to scrub alone, so it goes with what surrounds it.
    expect(c.logSecrets).toEqual([
      "abcdefgh12345678",
      "passw0rdpassw0rd",
      "user:passw0rdpassw0rd@i.example",
      "wss://user:passw0rdpassw0rd@i.example/ws",
      "0123456789abcdef0123456789abcdef",
    ]);
  });

  it("never allows the job-only circuits to be public", () => {
    expect(
      problems({ ...base, SPONSOR_CIRCUITS: "anchor,anchorBatch" })[0],
    ).toMatch(/anchoring job/);
  });

  it("reads DUST amounts with decimals", () => {
    const c = loadConfig({
      ...base,
      MAX_FEE_DUST: "0.25",
      DAILY_BUDGET_DUST: "12",
    });
    expect(c.maxFeeSpecks).toBe(SPECKS_PER_DUST / 4n);
    expect(c.dailyBudgetSpecks).toBe(12n * SPECKS_PER_DUST);
    expect(problems({ ...base, MAX_FEE_DUST: "lots" })[0]).toMatch(
      /MAX_FEE_DUST/,
    );
  });

  it("turns the anchoring job on only with a registry and its operator token", () => {
    const c = loadConfig({
      ...base,
      REGISTRY_URL: "https://reg.example",
      REGISTRY_OPERATOR_TOKEN: "t",
    });
    expect(c.anchorer).toMatchObject({
      enabled: true,
      everyMs: 3_600_000,
      sealAtPending: 25,
    });
  });
});

describe("wallet safety checks", () => {
  it("refuses the deployer’s wallet", () => {
    expect(() =>
      assertNotForbidden(
        ["mn_addr_preprod1sponsor", "mn_dust_preprod1x"],
        ["MN_ADDR_PREPROD1SPONSOR"],
      ),
    ).toThrow(ConfigError);
    expect(() =>
      assertNotForbidden(
        ["mn_addr_preprod1sponsor"],
        ["mn_addr_preprod1deployer"],
      ),
    ).not.toThrow();
  });

  it("refuses a seed that is the maintenance committee’s key", () => {
    const vk = (sk: string) => `vk-of-${sk}`;
    expect(() => assertNotMaintenanceKey("aa", ["vk-of-aa"], vk)).toThrow(
      /maintenance key/,
    );
    expect(() => assertNotMaintenanceKey("aa", ["vk-of-bb"], vk)).not.toThrow();
    expect(() =>
      assertNotMaintenanceKey("zz", ["x"], () => {
        throw new Error("not a key");
      }),
    ).not.toThrow();
  });
});

describe("MAX_TTL_MINUTES (first live preprod run, 12 Oct 2026)", () => {
  it("defaults to 65 minutes, above midnight-js's one-hour expiry", () => {
    expect(loadConfig(base).maxTtlMs).toBe(65 * 60_000);
  });
  it("refuses a limit under an hour, which would refuse every transaction from the site", () => {
    expect(problems({ ...base, MAX_TTL_MINUTES: "30" }).join(" ")).toMatch(
      /at least 61/,
    );
    expect(problems({ ...base, MAX_TTL_MINUTES: "61" })).toEqual([]);
  });
});

describe("the share of the budget kept for anchoring", () => {
  it("is a fifth of the daily budget unless set, and must leave the public endpoint something", () => {
    const c = loadConfig(base);
    expect(c.anchorReserveSpecks).toBe(c.dailyBudgetSpecks / 5n);
    expect(
      loadConfig({ ...base, DAILY_BUDGET_DUST: "10", ANCHOR_RESERVE_DUST: "3" })
        .anchorReserveSpecks,
    ).toBe(3n * SPECKS_PER_DUST);
    expect(
      problems({ ...base, DAILY_BUDGET_DUST: "10", ANCHOR_RESERVE_DUST: "10" }),
    ).toEqual([
      expect.stringMatching(
        /ANCHOR_RESERVE_DUST must be less than DAILY_BUDGET_DUST/,
      ),
    ]);
  });
});

describe("per-browser allowances and the rising proof of work", () => {
  it("unset: the defaults (anchor 20)", () => {
    const c = loadConfig(base);
    expect(c.limits.perTicketDay.anchor).toBe(20);
    expect(c.limits.perTicketDay.pairDna).toBe(5);
    expect(c.limits.powEasyPerNetworkHour).toBe(10);
    expect(c.powMaxDifficulty).toBe(c.powDifficulty + 4);
  });

  it("LIMIT_PER_BROWSER_DAY replaces the named allowances and keeps the rest", () => {
    const c = loadConfig({ ...base, LIMIT_PER_BROWSER_DAY: " anchor=40, pairDna = 8 " });
    expect(c.limits.perTicketDay.anchor).toBe(40);
    expect(c.limits.perTicketDay.pairDna).toBe(8);
    expect(c.limits.perTicketDay.proveOwnership).toBe(20);
  });

  it("refuses a name that is not a paid call, 0, and a bad shape", () => {
    expect(problems({ ...base, LIMIT_PER_BROWSER_DAY: "ancor=40" })).toEqual([
      expect.stringMatching(/ancor, which is not a call the sponsor pays for/),
    ]);
    expect(problems({ ...base, LIMIT_PER_BROWSER_DAY: "anchor=0" })).toEqual([
      expect.stringMatching(/anchor must be a whole number from 1/),
    ]);
    expect(problems({ ...base, LIMIT_PER_BROWSER_DAY: "anchor:40" })).toEqual([
      expect.stringMatching(/circuit=number pairs/),
    ]);
    expect(problems({ ...base, LIMIT_PER_BROWSER_DAY: "anchorBatch=5" })).toHaveLength(1);
    // Names every object has are not paid calls either.
    for (const name of ["constructor", "toString", "hasOwnProperty", "valueOf"])
      expect(problems({ ...base, LIMIT_PER_BROWSER_DAY: `${name}=5` }), name).toEqual([
        expect.stringMatching(new RegExp(`${name}, which is not a call the sponsor pays for`)),
      ]);
  });

  it("POW_EASY_PER_NETWORK_HOUR and POW_MAX_DIFFICULTY", () => {
    const c = loadConfig({ ...base, POW_EASY_PER_NETWORK_HOUR: "0", POW_DIFFICULTY: "16", POW_MAX_DIFFICULTY: "20" });
    expect(c.limits.powEasyPerNetworkHour).toBe(0);
    expect(c.powDifficulty).toBe(16);
    expect(c.powMaxDifficulty).toBe(20);
    expect(loadConfig({ ...base, POW_DIFFICULTY: "26" }).powMaxDifficulty).toBe(28);
    expect(problems({ ...base, POW_DIFFICULTY: "18", POW_MAX_DIFFICULTY: "17" })).toEqual([
      expect.stringMatching(/POW_MAX_DIFFICULTY must be at least POW_DIFFICULTY/),
    ]);
    expect(problems({ ...base, POW_EASY_PER_NETWORK_HOUR: "-1" })).toHaveLength(1);
  });
});
