// A big file downloaded so that a dropped connection doesn't start it over (Argentina review,
// 3 Dec 2026: the first date stamp downloads 13 to 15 MB, each file in one request, and a drop at
// 90% used to cost the whole file again on prepaid data).
//
// The file is read as it arrives. If the connection drops part way, the bytes already here are
// kept and the rest is asked for with a Range request (`bytes=<had>-`); VeilCore's proof file host
// answers 206 with only the rest. A host that answers 200 instead sends the whole file again, and
// it is taken from the start. Each try waits a little longer than the last, and for signal to come
// back. The caller checks the whole file's SHA-256 afterwards (proof-files.ts), so a resumed file
// that doesn't join up exactly is never used.
// SPDX-License-Identifier: Apache-2.0

export type DownloadFetch = (url: string, init?: RequestInit) => Promise<Response>;

export type DownloadOptions = {
  /** How many tries in all, the first included. */
  readonly tries?: number;
  /** The wait before each try after the first, in ms (the last is repeated). */
  readonly waits?: readonly number[];
  /** Told how many bytes are here so far, and the file's size once known. */
  readonly onBytes?: (have: number, total: number | undefined) => void;
  /** Tests: how to wait. */
  readonly sleep?: (ms: number) => Promise<void>;
};

const DEFAULT_WAITS = [1_000, 3_000, 8_000];

const sleepFor = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/** Wait up to `ms`, ending early when signal comes back after being gone. */
const waitForSignal = async (ms: number, sleep: (ms: number) => Promise<void>): Promise<void> => {
  const nav = (globalThis as { navigator?: { onLine?: boolean } }).navigator;
  const target = globalThis as unknown as Partial<EventTarget>;
  if (nav?.onLine !== false || typeof target.addEventListener !== 'function') return sleep(ms);
  await Promise.race([
    sleep(60_000),
    new Promise<void>((r) => target.addEventListener!('online', () => r(), { once: true })),
  ]);
};

/** The size a response says the whole file is: Content-Range's total for a 206, else Content-Length. */
const totalOf = (res: Response, from: number): number | undefined => {
  const range = /\/(\d+)\s*$/.exec(res.headers.get('content-range') ?? '');
  if (range) return Number(range[1]);
  const len = Number(res.headers.get('content-length') ?? NaN);
  return Number.isFinite(len) && len >= 0 ? from + len : undefined;
};

/**
 * The whole file at `url`, or undefined when the server answered but not with the file (an error
 * status, or a page in its place: `usable` says which). Throws only when no try reached it at all.
 */
export const downloadResumable = async (
  url: string,
  fetchFn: DownloadFetch,
  usable: (res: Response) => boolean,
  opts: DownloadOptions = {},
): Promise<Uint8Array | undefined> => {
  const tries = Math.max(1, opts.tries ?? 4);
  const waits = opts.waits ?? DEFAULT_WAITS;
  const sleep = opts.sleep ?? sleepFor;
  let parts: Uint8Array[] = [];
  let have = 0;
  let total: number | undefined;
  // Set when a Range request got no answer at all (a host or browser that refuses it): the next
  // try asks for the whole file, as before.
  let noRanges = false;
  let lastError: unknown;
  // Tried again only when that can help: some of the file came (so the rest is picked up), or the
  // device lost signal (so it waits for it). A host that can't be reached at all with signal up is
  // left at once, as before, for the next place the file may be (proof-files.ts).
  let gotAny = false;
  const offline = () => (globalThis as { navigator?: { onLine?: boolean } }).navigator?.onLine === false;
  for (let attempt = 0; attempt < tries; attempt++) {
    if (attempt > 0) {
      if (!gotAny && !offline()) break;
      await waitForSignal(waits[Math.min(attempt - 1, waits.length - 1)] ?? 0, sleep);
    }
    const from = have > 0 && !noRanges ? have : 0;
    let res: Response;
    try {
      res = await fetchFn(url, from > 0 ? { headers: { Range: `bytes=${String(from)}-` } } : undefined);
    } catch (e) {
      lastError = e;
      if (from > 0) noRanges = true;
      continue;
    }
    if (from > 0 && res.status === 206) {
      // The rest, after what is here.
    } else if (res.ok && res.status !== 206 && usable(res)) {
      parts = [];
      have = 0;
    } else if (from > 0 && res.status === 416) {
      // The host says there is nothing after what is here: start over, whole.
      parts = [];
      have = 0;
      noRanges = true;
      continue;
    } else {
      return undefined;
    }
    total = totalOf(res, have) ?? total;
    opts.onBytes?.(have, total);
    try {
      if (!res.body) {
        const all = new Uint8Array(await res.arrayBuffer());
        parts.push(all);
        have += all.length;
        gotAny ||= all.length > 0;
        opts.onBytes?.(have, total);
      } else {
        const reader = res.body.getReader();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          parts.push(value);
          have += value.length;
          gotAny = true;
          opts.onBytes?.(have, total);
        }
      }
    } catch (e) {
      // Dropped part way: what came is kept for the next try.
      lastError = e;
      continue;
    }
    if (total !== undefined && have < total) {
      lastError = new Error('the download ended early');
      continue;
    }
    const out = new Uint8Array(have);
    let at = 0;
    for (const p of parts) {
      out.set(p, at);
      at += p.length;
    }
    return out;
  }
  throw lastError instanceof Error ? lastError : new Error('the download failed');
};
