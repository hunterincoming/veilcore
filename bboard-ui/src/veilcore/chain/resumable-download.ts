// A big file downloaded so that a dropped connection doesn't start it over (mobile-data review,
// 3 Dec 2026: the first date stamp downloads 13 to 15 MB, each file in one request, and a drop at
// 90% used to cost the whole file again on prepaid data).
//
// The file is read as it arrives. If the connection drops part way, the bytes already here are
// kept and the rest is asked for with a Range request (`bytes=<had>-`); VeilCore's proof file host
// answers 206 with only the rest. The rest is taken only when it fits exactly: a 206 whose
// Content-Range (where the page may read it) starts at the byte asked for, and whose length makes
// up the size the first answer gave. Anything else (a 200, a different size, another start) and
// the file is taken again from the start. The files are addressed by their SHA-256 and never
// change, and the caller checks the whole file's SHA-256 afterwards (proof-files.ts), so a joined
// file that is wrong in any way is never used. If-Range isn't sent: the host's CORS doesn't allow
// that header, and the browser would refuse the request. Each try waits a little longer than the
// last, and for signal to come back. The file is written into one buffer of its size once that is
// known (and not above MAX_PREALLOCATE), so a big file isn't held twice.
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

/** The first byte and whole size a 206 says it carries (Content-Range), where the page may read it. */
const rangeOf = (res: Response): { start: number; total: number } | undefined => {
  const m = /^bytes (\d+)-\d+\/(\d+)\s*$/.exec(res.headers.get('content-range') ?? '');
  return m ? { start: Number(m[1]), total: Number(m[2]) } : undefined;
};
const lengthOf = (res: Response): number | undefined => {
  const len = Number(res.headers.get('content-length') ?? NaN);
  return Number.isFinite(len) && len >= 0 ? len : undefined;
};

/**
 * The most this page sets aside in one piece ahead of the bytes: a little above the largest
 * pinned proving file (proveDistinct's key, 38.6 MB). A Content-Length above it, wrong or not,
 * is collected in pieces instead, so a bad header can't ask a phone tab for a huge buffer.
 */
export const MAX_PREALLOCATE = 40 * 1024 * 1024;

/**
 * Bytes as they come: into one buffer of the file's size when the size is known and not above
 * MAX_PREALLOCATE, else into pieces. If more arrives than the size said (a compressed answer
 * whose Content-Length is the compressed size, as a self-hosted /keys may send), what is here
 * moves to pieces and the size is taken as unknown: nothing fails because of the header.
 */
class Sink {
  private buf: Uint8Array | undefined;
  private parts: Uint8Array[] = [];
  have = 0;
  total: number | undefined;
  constructor(total: number | undefined) {
    this.total = total;
    if (total !== undefined && total > 0 && total <= MAX_PREALLOCATE) this.buf = new Uint8Array(total);
  }
  add(chunk: Uint8Array): void {
    if (this.buf && this.have + chunk.length > this.buf.length) {
      this.parts = [this.buf.slice(0, this.have)];
      this.buf = undefined;
      this.total = undefined;
    }
    if (this.buf) this.buf.set(chunk, this.have);
    else this.parts.push(chunk);
    this.have += chunk.length;
    if (this.total !== undefined && this.have > this.total) this.total = undefined;
  }
  done(): Uint8Array {
    if (this.buf) return this.have === this.buf.length ? this.buf : this.buf.slice(0, this.have);
    const out = new Uint8Array(this.have);
    let at = 0;
    for (const p of this.parts) {
      out.set(p, at);
      at += p.length;
    }
    return out;
  }
}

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
  let sink: Sink | undefined;
  // Set when a Range request got no answer at all, or an answer that didn't fit: the next try
  // asks for the whole file, as before.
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
    const from = sink && sink.have > 0 && !noRanges ? sink.have : 0;
    let res: Response;
    try {
      res = await fetchFn(url, from > 0 ? { headers: { Range: `bytes=${String(from)}-` } } : undefined);
    } catch (e) {
      lastError = e;
      if (from > 0) noRanges = true;
      continue;
    }
    if (from > 0 && res.status === 206) {
      // The rest, only if it fits after what is here. keys.veilcore.org sends the whole file
      // compressed with no Content-Length, so the size may not be known yet; its 206 has a
      // Content-Length, and that gives the size. Content-Range isn't exposed to the page there,
      // so its start is checked only where it can be read.
      const range = rangeOf(res);
      const len = lengthOf(res);
      const into = sink!;
      const total = into.total ?? (len !== undefined ? from + len : range?.total);
      const fits =
        total !== undefined &&
        (len === undefined || from + len === total) &&
        (range === undefined || (range.start === from && range.total === total));
      if (!fits) {
        void res.body?.cancel().catch(() => undefined);
        sink = undefined;
        noRanges = true;
        attempt--; // not a failed try: asked again, whole, straight away
        continue;
      }
      into.total = total;
    } else if (res.ok && res.status !== 206 && usable(res)) {
      sink = new Sink(lengthOf(res));
    } else if (from > 0 && res.status === 416) {
      // The host says there is nothing after what is here: start over, whole.
      sink = undefined;
      noRanges = true;
      continue;
    } else {
      return undefined;
    }
    const into = sink!;
    opts.onBytes?.(into.have, into.total);
    try {
      if (!res.body) {
        const all = new Uint8Array(await res.arrayBuffer());
        into.add(all);
        gotAny ||= all.length > 0;
        opts.onBytes?.(into.have, into.total);
      } else {
        const reader = res.body.getReader();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          into.add(value);
          gotAny = true;
          opts.onBytes?.(into.have, into.total);
        }
      }
    } catch (e) {
      // Dropped part way: what came is kept for the next try.
      lastError = e;
      continue;
    }
    if (into.total !== undefined && into.have < into.total) {
      lastError = new Error('the download ended early');
      continue;
    }
    return into.done();
  }
  throw lastError instanceof Error ? lastError : new Error('the download failed');
};
