import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  clientBucket,
  DailyBudget,
  DAY,
  DEFAULT_LIMITS,
  HOUR,
  Limits,
  MINUTE,
  PublicBudget,
  QueueFullError,
  BUSY,
  REFUSAL,
  SingleFlight,
} from "./limits.js";

const clock = (start = Date.parse("2026-10-03T10:00:00Z")) => {
  let t = start;
  return { now: () => t, advance: (ms: number) => (t += ms) };
};
const T1 = "a".repeat(32);
/** The tight limits the older tests here were written against (the defaults until 3 Dec 2026). */
const TIGHT = {
  ...DEFAULT_LIMITS,
  perIpHour: 3,
  perIpDay: 10,
  perTicketDay: { ...DEFAULT_LIMITS.perTicketDay, anchor: 3 },
};
const T2 = "b".repeat(32);

describe("address buckets", () => {
  it("groups IPv4 by /24 and IPv6 by /48", () => {
    expect(clientBucket("203.0.113.7")).toBe("203.0.113.0/24");
    expect(clientBucket("::ffff:203.0.113.200")).toBe("203.0.113.0/24");
    expect(clientBucket("2001:db8:1:2:3:4:5:6")).toBe("2001:db8:1::/48");
    expect(clientBucket("2001:db8::1")).toBe("2001:db8:0::/48");
    expect(clientBucket("2001:db8:0:0:ffff::9")).toBe(
      clientBucket("2001:db8::1"),
    );
    // A server given a /48 can't pose as 65,536 networks by moving between its /64s.
    expect(clientBucket("2001:db8:1:ffff::1")).toBe(
      clientBucket("2001:db8:1:2::1"),
    );
  });
});

describe("the share kept for anchoring", () => {
  it("the public endpoint can’t spend it; anchoring can", () => {
    const c = clock();
    const budget = new DailyBudget(100n, c.now);
    const pub = new PublicBudget(budget, 20n);
    // The public side gets 80 at most, however it asks.
    const a = pub.reserveUpTo(70n)!;
    expect(a.amount).toBe(70n);
    pub.settle(a.id);
    const b = pub.reserveUpTo(50n)!;
    expect(b.amount).toBe(10n);
    pub.settle(b.id);
    expect(pub.reserveUpTo(1n)).toBeUndefined();
    expect(pub.remaining()).toBe(0n);
    expect(pub.unspent()).toBe(0n);
    // Anchoring still has its 20.
    const anchor = budget.reserveUpTo(20n)!;
    expect(anchor.amount).toBe(20n);
  });

  it("a public hold can’t grow into the kept share", () => {
    const c = clock();
    const budget = new DailyBudget(100n, c.now);
    const pub = new PublicBudget(budget, 20n);
    const h = pub.reserveUpTo(70n)!;
    expect(pub.grow(h.id, 80n)).toBe(true);
    expect(pub.grow(h.id, 81n)).toBe(false);
    expect(budget.held(h.id)).toBe(80n);
  });
});

describe("per-network and per-ticket quotas (fake clock)", () => {
  it("caps requests per minute and frees them after the minute", () => {
    const c = clock();
    const l = new Limits({ ...DEFAULT_LIMITS, requestsPerMinute: 3 }, c.now);
    for (let i = 0; i < 3; i++) expect(l.request("n").ok).toBe(true);
    expect(l.request("n").ok).toBe(false);
    expect(l.request("other").ok).toBe(true);
    c.advance(MINUTE + 1);
    expect(l.request("n").ok).toBe(true);
  });

  it("caps sponsored calls per network per hour and per day", () => {
    const c = clock();
    const l = new Limits(TIGHT, c.now); // 3/hour, 10/day
    for (let i = 0; i < 3; i++) {
      expect(
        l.canSponsor("n", `${i}`.padStart(32, "0"), "proveOwnership").ok,
      ).toBe(true);
      l.commit("n", `${i}`.padStart(32, "0"), "proveOwnership");
    }
    expect(l.canSponsor("n", T1, "proveOwnership")).toMatchObject({
      ok: false,
      retryAfterSeconds: 3600,
    });
    let used = 3;
    while (used < 10) {
      c.advance(HOUR + 1);
      for (let i = 0; i < 3 && used < 10; i++, used++) {
        expect(
          l.canSponsor("n", `${used}`.padStart(32, "0"), "proveOwnership").ok,
        ).toBe(true);
        l.commit("n", `${used}`.padStart(32, "0"), "proveOwnership");
      }
    }
    c.advance(HOUR + 1);
    // Four hours (and 4 ms) after the first call: it leaves the 24 hours in 20 hours.
    expect(l.canSponsor("n", T1, "proveOwnership")).toMatchObject({
      ok: false,
      reason: REFUSAL.networkDay,
      retryAfterSeconds: 20 * 3600,
    });
    c.advance(DAY);
    expect(l.canSponsor("n", T1, "proveOwnership").ok).toBe(true);
  });

  it("caps each ticket per circuit per day (anchor 3)", () => {
    const c = clock();
    const l = new Limits({ ...TIGHT, perIpHour: 100, perIpDay: 100 }, c.now);
    for (let i = 0; i < 3; i++) {
      expect(l.canSponsor("n", T1, "anchor").ok).toBe(true);
      l.commit("n", T1, "anchor");
    }
    expect(l.canSponsor("n", T1, "anchor").ok).toBe(false);
    expect(l.canSponsor("n", T1, "pairDna").ok).toBe(true);
    expect(l.canSponsor("n", T2, "anchor").ok).toBe(true);
    c.advance(DAY + 1);
    expect(l.canSponsor("n", T1, "anchor").ok).toBe(true);
  });

  it("a circuit with no quota gets none", () => {
    const l = new Limits(DEFAULT_LIMITS, clock().now);
    expect(l.canSponsor("n", T1, "anchorBatch").ok).toBe(false);
  });

  it("forgets addresses once their window has passed", () => {
    const c = clock();
    const l = new Limits(DEFAULT_LIMITS, c.now);
    l.request("n");
    l.commit("n", T1, "anchor");
    expect(l.trackedBuckets).toBeGreaterThan(0);
    c.advance(DAY + 1);
    l.sweep();
    expect(l.trackedBuckets).toBe(0);
  });
});

describe("daily budget (fake clock)", () => {
  it("reserves, settles, releases, and never overshoots", () => {
    const c = clock();
    const saved: unknown[] = [];
    const b = new DailyBudget(100n, c.now, undefined, (s) => saved.push(s));
    const h1 = b.reserve(60n)!;
    expect(b.reserve(50n)).toBeUndefined(); // 60 reserved, 40 left
    const h2 = b.reserve(40n)!;
    b.release(h2);
    expect(b.remaining()).toBe(40n);
    b.settle(h1, 55n);
    expect(b.spentToday).toBe(55n);
    expect(b.remaining()).toBe(45n);
    expect(saved).toEqual([{ day: "2026-10-03", spent: "55" }]);
  });

  it("starts again at midnight UTC and survives a restart the same day", () => {
    const c = clock(Date.parse("2026-10-03T23:59:00Z"));
    const b = new DailyBudget(100n, c.now, { day: "2026-10-03", spent: "90" });
    expect(b.remaining()).toBe(10n);
    c.advance(2 * MINUTE);
    expect(b.remaining()).toBe(100n);
    const old = new DailyBudget(100n, c.now, {
      day: "2026-10-03",
      spent: "90",
    });
    expect(old.remaining()).toBe(100n);
  });
});

describe("queue", () => {
  it("runs one job at a time, in order, and refuses past its depth", async () => {
    const q = new SingleFlight(2);
    const order: string[] = [];
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const a = q.run(async () => {
      order.push("a-start");
      await gate;
      order.push("a-end");
      return "a";
    });
    const b = q.run(async () => {
      order.push("b");
      return "b";
    });
    await expect(q.run(async () => "c")).rejects.toBeInstanceOf(QueueFullError);
    expect(q.waiting).toBe(2);
    const job = q.run(async () => "job", { bypassLimit: true });
    release();
    expect(await Promise.all([a, b, job])).toEqual(["a", "b", "job"]);
    expect(order).toEqual(["a-start", "a-end", "b"]);
    expect(q.waiting).toBe(0);
  });

  it("keeps going after a job fails", async () => {
    const q = new SingleFlight(5);
    await expect(
      q.run(async () => Promise.reject(new Error("x"))),
    ).rejects.toThrow("x");
    expect(await q.run(async () => 1)).toBe(1);
  });
});

describe("every circuit the sponsor pays for has a per-browser allowance", () => {
  it("none is missing (a missing one refuses its first call)", async () => {
    const { AGREEMENT_CIRCUITS, CLAIMS_CIRCUITS, PHASE1_PUBLIC_CIRCUITS } =
      await import("./policy.js");
    for (const c of [
      ...PHASE1_PUBLIC_CIRCUITS,
      ...AGREEMENT_CIRCUITS,
      ...CLAIMS_CIRCUITS,
    ])
      expect(DEFAULT_LIMITS.perTicketDay[c] ?? 0, c).toBeGreaterThan(0);
  });
  it("the two-record claims get the same allowance as the other claims, and then stop", () => {
    const c = clock();
    const l = new Limits(
      { ...DEFAULT_LIMITS, perIpHour: 1000, perIpDay: 1000 },
      c.now,
    );
    for (const circuit of ["proveDistinct", "proveUnchanged"]) {
      expect(DEFAULT_LIMITS.perTicketDay[circuit]).toBe(
        DEFAULT_LIMITS.perTicketDay.proveRange,
      );
      for (let i = 0; i < DEFAULT_LIMITS.perTicketDay[circuit]; i++) {
        expect(l.canSponsor("203.0.113.0/24", T1, circuit), circuit).toEqual({
          ok: true,
        });
        l.commit("203.0.113.0/24", T1, circuit);
      }
      expect(l.canSponsor("203.0.113.0/24", T1, circuit).ok, circuit).toBe(
        false,
      );
    }
  });
  it("a first license call from a fresh browser goes through", () => {
    const c = clock();
    const l = new Limits(DEFAULT_LIMITS, c.now);
    expect(l.canSponsor("203.0.113.0/24", T1, "issueLicense")).toEqual({
      ok: true,
    });
  });
});

describe("limits sized for groups (3 Dec 2026)", () => {
  it("ten people on one Wi-Fi, three calls each in one hour, all go through by default", () => {
    const c = clock();
    const l = new Limits(DEFAULT_LIMITS, c.now);
    for (let person = 0; person < 10; person++) {
      const ticket = `${person}`.padStart(32, "0");
      for (const circuit of ["anchor", "anchor", "proveOwnership"]) {
        expect(
          l.canSponsor("203.0.113.0/24", ticket, circuit),
          `${person} ${circuit}`,
        ).toEqual({ ok: true });
        l.commit("203.0.113.0/24", ticket, circuit);
        c.advance(MINUTE);
      }
    }
    // The 31st in the hour is refused, with the exact wait: the first call leaves the hour
    // 30 minutes from now.
    expect(l.canSponsor("203.0.113.0/24", T1, "anchor")).toEqual({
      ok: false,
      reason: REFUSAL.networkHour,
      retryAfterSeconds: 30 * 60,
    });
  });

  it("a breeder gets 20 key stamps in 24 hours by default, then the exact wait", () => {
    const c = clock();
    const l = new Limits(
      { ...DEFAULT_LIMITS, perIpHour: 1000, perIpDay: 1000 },
      c.now,
    );
    expect(DEFAULT_LIMITS.perTicketDay.anchor).toBe(20);
    for (let i = 0; i < 20; i++) {
      expect(l.canSponsor("n", T1, "anchor").ok).toBe(true);
      l.commit("n", T1, "anchor");
      c.advance(HOUR / 2);
    }
    // The first stamp was 10 hours ago: room again in 14 hours.
    const r = l.canSponsor("n", T1, "anchor");
    expect(r).toEqual({
      ok: false,
      reason: REFUSAL.browserDay,
      retryAfterSeconds: 14 * 3600,
    });
    // The words name no circuit (they are translated on the site, word for word).
    expect(REFUSAL.browserDay).not.toMatch(/anchor/);
    c.advance(14 * HOUR + 1);
    expect(l.canSponsor("n", T1, "anchor").ok).toBe(true);
  });

  it("the default per-network day still caps a whole network", () => {
    const c = clock();
    const l = new Limits(DEFAULT_LIMITS, c.now);
    for (let i = 0; i < DEFAULT_LIMITS.perIpDay; i++) {
      const ticket = `${i}`.padStart(32, "0");
      expect(l.canSponsor("n", ticket, "proveOwnership").ok).toBe(true);
      l.commit("n", ticket, "proveOwnership");
      c.advance(10 * MINUTE);
    }
    expect(l.canSponsor("n", T1, "proveOwnership")).toMatchObject({
      ok: false,
      reason: REFUSAL.networkDay,
    });
    expect(l.canSponsor("other", T1, "proveOwnership").ok).toBe(true);
  });

  it("the per-minute refusal says the exact wait", () => {
    const c = clock();
    const l = new Limits({ ...DEFAULT_LIMITS, requestsPerMinute: 2 }, c.now);
    l.request("n");
    c.advance(20_000);
    l.request("n");
    expect(l.request("n")).toEqual({
      ok: false,
      reason: REFUSAL.rate,
      retryAfterSeconds: 40,
    });
  });

  it("every refusal a visitor sees is an app key word for word, so the site translates it", () => {
    const en = readFileSync(
      new URL("../../bboard-ui/src/i18n/app/en/errors.ts", import.meta.url),
      "utf8",
    );
    for (const r of [...Object.values(REFUSAL), ...Object.values(BUSY)])
      expect(en, r).toContain(`'${r}'`);
  });

  it("no refusal says today, tomorrow or this hour (the site would wait hours on those words)", () => {
    for (const r of [...Object.values(REFUSAL), ...Object.values(BUSY)])
      expect(r).not.toMatch(/today|tomorrow|this hour|try later/i);
  });
});

describe("proof of work rises for a busy network", () => {
  it("normal work for the easy share, then one more bit per further share", () => {
    const c = clock();
    const l = new Limits(
      { ...DEFAULT_LIMITS, powEasyPerNetworkHour: 10 },
      c.now,
    );
    const extra = Array.from({ length: 35 }, () => l.challenge("n"));
    expect(extra.slice(0, 10)).toEqual(Array(10).fill(0));
    expect(extra.slice(10, 20)).toEqual(Array(10).fill(1));
    expect(extra.slice(20, 30)).toEqual(Array(10).fill(2));
    expect(extra.slice(30)).toEqual(Array(5).fill(3));
    // Another network is not affected.
    expect(l.challenge("other")).toBe(0);
    // An hour later it is back to normal.
    c.advance(HOUR + 1);
    expect(l.challenge("n")).toBe(0);
  });

  it("0 turns it off", () => {
    const l = new Limits(
      { ...DEFAULT_LIMITS, powEasyPerNetworkHour: 0 },
      clock().now,
    );
    for (let i = 0; i < 100; i++) expect(l.challenge("n")).toBe(0);
  });

  it("challenges are forgotten after the hour", () => {
    const c = clock();
    const l = new Limits(DEFAULT_LIMITS, c.now);
    l.challenge("n");
    expect(l.trackedBuckets).toBe(1);
    c.advance(HOUR + 1);
    l.sweep();
    expect(l.trackedBuckets).toBe(0);
  });
});
