// Keeping the relay inside a small upstream allowance, shared fairly.
//
// A provider that allows a few hundred requests a minute counts every message sent to it and
// every event it pushes back. When the number is passed it refuses everyone who reads through
// this relay, whoever used it up. So the relay counts the same way, stops a little short of the
// number, and gives any one visitor (limits.ts clientBucket) at most a quarter of it.
//
// Counted over the last 60 seconds, second by second, so it holds however the provider places
// its minute. Used only when RELAY_UPSTREAM_PER_MINUTE is set (config.ts relayAllowance).
// SPDX-License-Identifier: Apache-2.0

/** One visitor's part of the allowance. */
export const VISITOR_SHARE = 4;

export type Spend =
  | { readonly ok: true }
  /** `visitor`: this visitor's own share is used up; `all`: the whole allowance is. */
  | { readonly ok: false; readonly who: 'visitor' | 'all'; readonly retryAfterSeconds: number };

/** Counts per second for the last minute. */
class LastMinute {
  private seconds: { at: number; n: number }[] = [];
  total(sec: number): number {
    this.seconds = this.seconds.filter((s) => s.at > sec - 61);
    return this.seconds.reduce((a, s) => a + s.n, 0);
  }
  add(sec: number): void {
    const last = this.seconds[this.seconds.length - 1];
    if (last?.at === sec) last.n++;
    else this.seconds.push({ at: sec, n: 1 });
  }
  /** Seconds until fewer than `limit` are left in the window. */
  freeIn(sec: number, limit: number): number {
    let left = this.total(sec);
    for (const s of this.seconds) {
      left -= s.n;
      if (left < limit) return Math.max(1, s.at + 61 - sec);
    }
    return 61;
  }
}

export class UpstreamBudget {
  /** What visitors may use: the provider's number less a small margin (5%, at least 2) for the relay's own health check. */
  readonly forVisitors: number;
  readonly perVisitor: number;
  private readonly all = new LastMinute();
  private readonly visitors = new Map<string, LastMinute>();

  constructor(
    perMinute: number,
    private readonly now: () => number = Date.now,
  ) {
    this.forVisitors = Math.max(1, perMinute - Math.max(2, Math.ceil(perMinute / 20)));
    this.perVisitor = Math.max(1, Math.floor(this.forVisitors / VISITOR_SHARE));
  }

  private sec(): number {
    return Math.floor(this.now() / 1000);
  }

  /** Counts one if there is room for it, and says how long to wait if there isn't. */
  take(visitor: string): Spend {
    const sec = this.sec();
    const mine = this.visitors.get(visitor);
    if (mine && mine.total(sec) >= this.perVisitor)
      return { ok: false, who: 'visitor', retryAfterSeconds: mine.freeIn(sec, this.perVisitor) };
    if (this.all.total(sec) >= this.forVisitors)
      return { ok: false, who: 'all', retryAfterSeconds: this.all.freeIn(sec, this.forVisitors) };
    this.count(visitor);
    return { ok: true };
  }

  /** Counts one that has already happened (an event the provider pushed, or the health check). */
  count(visitor?: string): void {
    const sec = this.sec();
    this.all.add(sec);
    if (visitor === undefined) return;
    let mine = this.visitors.get(visitor);
    if (!mine) {
      if (this.visitors.size > 10_000) for (const [k, v] of this.visitors) if (v.total(sec) === 0) this.visitors.delete(k);
      mine = new LastMinute();
      this.visitors.set(visitor, mine);
    }
    mine.add(sec);
  }

  /** Whether the visitor, or everyone together, has reached the number. */
  spent(visitor: string): boolean {
    const sec = this.sec();
    return (this.visitors.get(visitor)?.total(sec) ?? 0) >= this.perVisitor || this.all.total(sec) >= this.forVisitors;
  }
}

/** The longest wait passed on from a provider's Retry-After, in seconds. */
export const MAX_RETRY_AFTER = 300;

/** A Retry-After header as whole seconds, 1 to 300; `fallback` when it is absent or unreadable. */
export const retryAfterSeconds = (header: string | null | undefined, fallback: number, now: number = Date.now()): number => {
  const h = (header ?? '').trim();
  const s = /^\d+$/.test(h) ? Number(h) : h === '' ? NaN : (Date.parse(h) - now) / 1000;
  return Number.isFinite(s) ? Math.min(MAX_RETRY_AFTER, Math.max(1, Math.ceil(s))) : fallback;
};
