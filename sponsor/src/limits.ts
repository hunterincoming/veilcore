// Limits on a public endpoint that pays: per-address buckets, per-ticket quotas, a global
// daily budget, and a queue with a maximum depth. Every clock read goes through `now`,
// so the tests run on a fake clock.
//
// The sponsor ticket is a random token the visitor's browser makes for this purpose only.
// It is NOT the holder key: sending the holder key here would let one log join "this
// holder's records" to "this on-chain identity". Logs keep counters, never request
// bodies, and addresses are dropped when their window passes.
//
// SPDX-License-Identifier: Apache-2.0

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

/**
 * The bucket an address falls in: /24 for IPv4, /48 for IPv6. One household or one cloud
 * host gets one bucket, so rotating through neighbouring addresses gains nothing. IPv6 was
 * /64 until 5 Nov 2026: a cheap server is routinely given a /48, which is 65,536 /64s, so an
 * ops review showed one machine could pose as that many networks.
 */
export const clientBucket = (ip: string): string => {
  const v4 = /^(?:::ffff:)?(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.\d{1,3}$/i.exec(
    ip.trim(),
  );
  if (v4) return `${v4[1]}.${v4[2]}.${v4[3]}.0/24`;
  const s = ip.trim().toLowerCase();
  if (s.includes(":")) {
    // Expand :: so the first three groups are the /48.
    const [head, tail = ""] = s.split("::");
    const h = head ? head.split(":") : [];
    const t = tail ? tail.split(":") : [];
    const groups = [
      ...h,
      ...Array<string>(Math.max(0, 8 - h.length - t.length)).fill("0"),
      ...t,
    ];
    return `${groups
      .slice(0, 3)
      .map((g) => g.replace(/^0+(?=.)/, ""))
      .join(":")}::/48`;
  }
  return "unknown";
};

/** Timestamps per key, kept only as long as the longest window that reads them. */
class EventLog {
  private readonly events = new Map<string, number[]>();
  constructor(private readonly keepMs: number) {}

  count(key: string, windowMs: number, now: number): number {
    const list = this.events.get(key);
    if (!list) return 0;
    return list.filter((t) => t > now - windowMs).length;
  }

  add(key: string, now: number): void {
    const list = (this.events.get(key) ?? []).filter(
      (t) => t > now - this.keepMs,
    );
    list.push(now);
    this.events.set(key, list);
  }

  /** Take back one event recorded at `at` (the undo of one add). */
  remove(key: string, at: number): void {
    const list = this.events.get(key);
    if (!list) return;
    const i = list.lastIndexOf(at);
    if (i < 0) return;
    list.splice(i, 1);
    if (list.length === 0) this.events.delete(key);
  }

  sweep(now: number): void {
    for (const [k, list] of this.events) {
      const kept = list.filter((t) => t > now - this.keepMs);
      if (kept.length === 0) this.events.delete(k);
      else this.events.set(k, kept);
    }
  }

  get size(): number {
    return this.events.size;
  }
}

export type LimitConfig = {
  /** Requests of any kind per address bucket per minute (the cheap first line). */
  readonly requestsPerMinute: number;
  /** Sponsored transactions per address bucket. */
  readonly perIpHour: number;
  readonly perIpDay: number;
  /** Sponsored transactions per ticket per day, by circuit. */
  readonly perTicketDay: Readonly<Record<string, number>>;
};

/**
 * Every circuit the sponsor pays for needs its own per-browser allowance here: a circuit
 * missing from perTicketDay gets 0, so its very first call is refused ("used today's free
 * … calls"). That is how the agreement calls were refused on the test site in the 27 October
 * test run; limits.test.ts now checks every paid circuit has one.
 */
export const DEFAULT_LIMITS: LimitConfig = {
  requestsPerMinute: 30,
  perIpHour: 3,
  perIpDay: 10,
  perTicketDay: {
    anchor: 3,
    pairDna: 5,
    proveOwnership: 20,
    // Agreements (policy.ts AGREEMENT_CIRCUITS): a license, its hand-on, parentage and
    // obligations. A browser making a few deals a day stays well inside these.
    issueLicense: 10,
    countersignLicense: 10,
    proveLicense: 20,
    revokeLicense: 10,
    proposeTransfer: 10,
    approveTransfer: 10,
    withdrawTransfer: 10,
    proposeParent: 10,
    confirmParent: 10,
    withdrawParent: 10,
    proposeObligation: 10,
    withdrawObligation: 10,
    acceptObligation: 10,
    rejectObligation: 10,
    discharge: 10,
    // Claims (policy.ts CLAIMS_CIRCUITS): one number from a sealed certificate, a lab's
    // signature, or a claim about two records. Each range proved is public, so a holder rarely
    // needs many in a day.
    proveRange: 10,
    proveValue: 10,
    proveAttested: 10,
    proveDistinct: 10,
    proveUnchanged: 10,
  },
};

export type LimitCheck =
  | { ok: true }
  | { ok: false; reason: string; retryAfterSeconds: number };

/** What `Limits.commit` counted, so exactly that can be taken back. */
export type QuotaClaim = {
  readonly bucket: string;
  readonly ticketKey: string;
  readonly at: number;
};

export const isTicket = (t: unknown): t is string =>
  typeof t === "string" && /^[0-9a-f]{32,64}$/.test(t);

export class Limits {
  private readonly requests = new EventLog(MINUTE);
  private readonly sponsoredByIp = new EventLog(DAY);
  private readonly sponsoredByTicket = new EventLog(DAY);

  constructor(
    private readonly config: LimitConfig,
    private readonly now: () => number,
  ) {}

  /** Every request counts here, before anything is parsed. */
  request(bucket: string): LimitCheck {
    const t = this.now();
    if (
      this.requests.count(bucket, MINUTE, t) >= this.config.requestsPerMinute
    ) {
      return {
        ok: false,
        reason: "Too many requests from your network. Wait a minute.",
        retryAfterSeconds: 60,
      };
    }
    this.requests.add(bucket, t);
    return { ok: true };
  }

  /**
   * Whether this sponsorship would fit every quota. Consumes nothing, so the caller must
   * `commit` in the same synchronous step (no await in between), or a burst of
   * concurrent requests all pass this check before any of them is counted.
   */
  canSponsor(bucket: string, ticket: string, circuit: string): LimitCheck {
    const t = this.now();
    if (this.sponsoredByIp.count(bucket, HOUR, t) >= this.config.perIpHour) {
      return {
        ok: false,
        reason:
          "Your network has used this hour’s free transactions. Try later.",
        retryAfterSeconds: 3600,
      };
    }
    if (this.sponsoredByIp.count(bucket, DAY, t) >= this.config.perIpDay) {
      return {
        ok: false,
        reason:
          "Your network has used today’s free transactions. Try tomorrow.",
        retryAfterSeconds: 86400,
      };
    }
    const cap = this.config.perTicketDay[circuit] ?? 0;
    if (this.sponsoredByTicket.count(`${ticket}:${circuit}`, DAY, t) >= cap) {
      return {
        ok: false,
        reason: `This browser has used today’s free ${circuit} calls. Try tomorrow.`,
        retryAfterSeconds: 86400,
      };
    }
    return { ok: true };
  }

  /** Count a sponsorship that is going ahead. Returns what was counted, for `uncommit`. */
  commit(bucket: string, ticket: string, circuit: string): QuotaClaim {
    const t = this.now();
    const ticketKey = `${ticket}:${circuit}`;
    this.sponsoredByIp.add(bucket, t);
    this.sponsoredByTicket.add(ticketKey, t);
    return { bucket, ticketKey, at: t };
  }

  /** Take back a sponsorship that was counted and then refused before anything was paid. */
  uncommit(claim: QuotaClaim): void {
    this.sponsoredByIp.remove(claim.bucket, claim.at);
    this.sponsoredByTicket.remove(claim.ticketKey, claim.at);
  }

  /** Forget everything older than its window (addresses are not kept past it). */
  sweep(): void {
    const t = this.now();
    this.requests.sweep(t);
    this.sponsoredByIp.sweep(t);
    this.sponsoredByTicket.sweep(t);
  }

  /** For tests: how many address buckets are remembered. */
  get trackedBuckets(): number {
    return this.requests.size + this.sponsoredByIp.size;
  }
}

/**
 * The part of the daily budget a payer needs: hold the most a payment may cost, lower the
 * hold to the real fee, then count it (settle) or give it back (release). Both the public
 * endpoint and the anchoring job pay from the one wallet, so both go through one budget.
 */
export interface FeeBudget {
  reserveUpTo(max: bigint): { id: number; amount: bigint } | undefined;
  /** Left today counting only what was actually spent (holds in flight not subtracted). */
  unspent(): bigint;
  shrink(id: number, amount: bigint): void;
  settle(id: number, actual?: bigint): void;
  release(id: number): void;
}

/** What the public endpoint needs from a budget: a fee budget it can also raise a hold in. */
export interface GrowableBudget extends FeeBudget {
  grow(id: number, amount: bigint): boolean;
  /** Left today for this payer. */
  remaining(): bigint;
  readonly limit: bigint;
  readonly spentToday: bigint;
}

/**
 * The public endpoint's view of the daily budget: everything but `keep`, which only the
 * anchoring and sealing jobs may spend. Without it, someone using up the day's budget
 * through the public endpoint also stopped that day's batch dating for everyone (ops
 * review, 5 Nov 2026). Holds and spending are the shared budget's; this only refuses
 * earlier.
 */
export class PublicBudget implements GrowableBudget {
  constructor(
    private readonly base: DailyBudget,
    readonly keep: bigint,
  ) {
    if (keep < 0n) throw new Error("negative amount");
  }

  private left(): bigint {
    const l = this.base.remaining() - this.keep;
    return l > 0n ? l : 0n;
  }

  /** Left today for the public endpoint: the shared budget's remainder, less the kept share. */
  remaining(): bigint {
    return this.left();
  }

  /** The whole day's budget (the kept share is part of it). */
  get limit(): bigint {
    return this.base.limit;
  }

  get spentToday(): bigint {
    return this.base.spentToday;
  }

  reserveUpTo(max: bigint): { id: number; amount: bigint } | undefined {
    if (max < 0n) throw new Error("negative amount");
    const left = this.left();
    if (left === 0n) return undefined;
    const amount = max < left ? max : left;
    const id = this.base.reserve(amount);
    return id === undefined ? undefined : { id, amount };
  }

  unspent(): bigint {
    const l = this.base.unspent() - this.keep;
    return l > 0n ? l : 0n;
  }

  grow(id: number, amount: bigint): boolean {
    const held = this.base.held(id);
    if (held === undefined) return false;
    if (amount <= held) return true;
    if (amount - held > this.left()) return false;
    return this.base.grow(id, amount);
  }

  shrink(id: number, amount: bigint): void {
    this.base.shrink(id, amount);
  }

  settle(id: number, actual?: bigint): void {
    this.base.settle(id, actual);
  }

  release(id: number): void {
    this.base.release(id);
  }
}

/** Saved budget state, so a restart does not reset the day's spending. */
export type BudgetState = { readonly day: string; readonly spent: string };

/**
 * A hard ceiling on DUST spent per UTC day, in SPECKs. Fees are reserved before paying
 * and settled after, so concurrent requests cannot together overshoot it.
 */
export class DailyBudget implements FeeBudget {
  private day: string;
  private spent: bigint;
  private reserved = 0n;
  private readonly holds = new Map<number, bigint>();
  private nextHold = 1;

  constructor(
    readonly limit: bigint,
    private readonly now: () => number,
    saved?: BudgetState,
    private readonly onChange?: (s: BudgetState) => void,
  ) {
    this.day = DailyBudget.dayOf(now());
    this.spent = saved && saved.day === this.day ? BigInt(saved.spent) : 0n;
  }

  static dayOf(ms: number): string {
    return new Date(ms).toISOString().slice(0, 10);
  }

  private roll(): void {
    const d = DailyBudget.dayOf(this.now());
    if (d !== this.day) {
      this.day = d;
      this.spent = 0n;
    }
  }

  /** Left today, after what is spent and what is reserved. */
  remaining(): bigint {
    this.roll();
    const left = this.limit - this.spent - this.reserved;
    return left > 0n ? left : 0n;
  }

  /**
   * Left today counting only what was actually spent, not holds still in flight. When this
   * is more than `remaining()`, a refusal is "busy, try in a minute", not "used up today".
   */
  unspent(): bigint {
    this.roll();
    const left = this.limit - this.spent;
    return left > 0n ? left : 0n;
  }

  /** Reserve `amount`; returns a hold id, or undefined when it does not fit. */
  reserve(amount: bigint): number | undefined {
    if (amount < 0n) throw new Error("negative amount");
    if (amount > this.remaining()) return undefined;
    const id = this.nextHold++;
    this.holds.set(id, amount);
    this.reserved += amount;
    return id;
  }

  /**
   * Reserve up to `max`: the whole of `max` when it fits, otherwise whatever is left.
   * Returns the hold and its size, or undefined when nothing is left at all. Used to
   * claim budget before the real fee is known; `shrink` it once it is.
   */
  reserveUpTo(max: bigint): { id: number; amount: bigint } | undefined {
    if (max < 0n) throw new Error("negative amount");
    const left = this.remaining();
    if (left === 0n) return undefined;
    const amount = max < left ? max : left;
    const id = this.reserve(amount);
    return id === undefined ? undefined : { id, amount };
  }

  /** What a hold holds now, or undefined. */
  held(id: number): bigint | undefined {
    return this.holds.get(id);
  }

  /** Lower a hold to `amount` (never raises it), giving the rest back. */
  shrink(id: number, amount: bigint): void {
    const held = this.holds.get(id);
    if (held === undefined || amount < 0n || amount >= held) return;
    this.holds.set(id, amount);
    this.reserved -= held - amount;
  }

  /**
   * Raise a hold to `amount` if the extra fits in what is left today. Returns false (and
   * changes nothing) when it does not; true when the hold is now at least `amount`.
   */
  grow(id: number, amount: bigint): boolean {
    const held = this.holds.get(id);
    if (held === undefined || amount < 0n) return false;
    if (amount <= held) return true;
    const extra = amount - held;
    if (extra > this.remaining()) return false;
    this.holds.set(id, amount);
    this.reserved += extra;
    return true;
  }

  /** The payment went out: count `actual` (defaults to what was reserved). */
  settle(id: number, actual?: bigint): void {
    const held = this.holds.get(id);
    if (held === undefined) return;
    this.holds.delete(id);
    this.reserved -= held;
    this.roll();
    this.spent += actual ?? held;
    try {
      this.onChange?.({ day: this.day, spent: this.spent.toString() });
    } catch {
      // Saving is best effort: the spend is counted in memory either way, and a failed
      // save must not make a payment that went out look like one that did not.
    }
  }

  /** Nothing was paid: give the reservation back. */
  release(id: number): void {
    const held = this.holds.get(id);
    if (held === undefined) return;
    this.holds.delete(id);
    this.reserved -= held;
  }

  get spentToday(): bigint {
    this.roll();
    return this.spent;
  }
}

export class QueueFullError extends Error {
  constructor() {
    super("The network is busy. Try again in a few minutes.");
    this.name = "QueueFullError";
  }
}

/**
 * One job at a time, in arrival order, with a maximum number waiting. One wallet pays
 * one fee at a time (its DUST is spent one payment at a time), and the anchoring job
 * shares this queue with visitors.
 */
export class SingleFlight {
  private tail: Promise<unknown> = Promise.resolve();
  private depth = 0;

  constructor(private readonly maxDepth: number) {}

  get waiting(): number {
    return this.depth;
  }

  run<T>(
    job: () => Promise<T>,
    opts: { bypassLimit?: boolean } = {},
  ): Promise<T> {
    if (!opts.bypassLimit && this.depth >= this.maxDepth)
      return Promise.reject(new QueueFullError());
    this.depth++;
    const result = this.tail.then(job, job);
    this.tail = result.then(
      () => undefined,
      () => undefined,
    );
    return result.finally(() => {
      this.depth--;
    });
  }
}
