// A proving file whose download drops part way is picked up where it stopped, not started over
// (resumable-download.ts; mobile-data review, 3 Dec 2026), and the result is still checked against
// its pinned SHA-256 before use (proof-files.ts).
// SPDX-License-Identifier: Apache-2.0
import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MAX_PREALLOCATE, downloadResumable } from './resumable-download';
import { loadProofFile } from './proof-files';

const FILE = Uint8Array.from({ length: 1_000_000 }, (_, i) => (i * 31 + 7) % 251);
const sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');
const usable = (r: Response) => r.ok;
const noWait = { sleep: () => Promise.resolve() };

/** A body that sends `bytes` in 64 KB pieces and, if `dropAt` is set, fails after that many bytes. */
const body = (bytes: Uint8Array, dropAt?: number) => {
  let at = 0;
  return new ReadableStream<Uint8Array>({
    pull(c) {
      if (dropAt !== undefined && at >= dropAt) return c.error(new TypeError('network connection lost'));
      if (at >= bytes.length) return c.close();
      const end = Math.min(at + 65_536, bytes.length, dropAt ?? Infinity);
      c.enqueue(bytes.slice(at, end));
      at = end;
    },
  });
};

/** A host like keys.veilcore.org: Range answered with 206 and the rest; the first answer drops at `dropAt`. */
const host = (opts: { dropAt?: number; ranges?: 'yes' | 'ignored' | 'refused' } = {}) => {
  const asked: { range?: string }[] = [];
  let sent = 0;
  let first = true;
  const f = vi.fn((_url: string, init?: RequestInit) => {
    const range = (init?.headers as Record<string, string> | undefined)?.Range;
    asked.push({ range });
    if (range && opts.ranges === 'refused') return Promise.reject(new TypeError('Failed to fetch'));
    const drop = first ? opts.dropAt : undefined;
    first = false;
    const m = /^bytes=(\d+)-$/.exec(range ?? '');
    if (m && opts.ranges !== 'ignored') {
      const from = Number(m[1]);
      sent += FILE.length - from;
      return Promise.resolve(
        new Response(body(FILE.slice(from)), {
          status: 206,
          headers: {
            'content-length': String(FILE.length - from),
            'content-range': `bytes ${String(from)}-${String(FILE.length - 1)}/${String(FILE.length)}`,
          },
        }),
      );
    }
    sent += drop ?? FILE.length;
    return Promise.resolve(new Response(body(FILE, drop), { headers: { 'content-length': String(FILE.length) } }));
  });
  return { f, asked, sent: () => sent };
};

afterEach(() => vi.unstubAllGlobals());

describe('a proving file on a connection that drops', () => {
  it('a drop at 90% asks only for the rest, and the file comes out whole', async () => {
    const h = host({ dropAt: 900_000 });
    const out = await downloadResumable('https://keys.example/f', h.f, usable, noWait);
    expect(sha(out!)).toBe(sha(FILE));
    expect(h.asked).toEqual([{ range: undefined }, { range: 'bytes=900000-' }]);
    // About one file's worth downloaded in all, not one and nine tenths.
    expect(h.sent()).toBe(FILE.length);
  });

  it('says how much has come, against the file’s size, all the way to the end', async () => {
    const seen: [number, number | undefined][] = [];
    const h = host({ dropAt: 500_000 });
    await downloadResumable('https://keys.example/f', h.f, usable, { ...noWait, onBytes: (a, b) => seen.push([a, b]) });
    expect(seen.every(([, total]) => total === FILE.length)).toBe(true);
    expect(seen.at(-1)![0]).toBe(FILE.length);
    expect(seen.map(([a]) => a)).toEqual([...seen.map(([a]) => a)].sort((x, y) => x - y));
  });

  it('a 206 that doesn’t start at the byte asked for is not joined on: the file is taken whole', async () => {
    const asked: (string | undefined)[] = [];
    let first = true;
    const f = vi.fn((_url: string, init?: RequestInit) => {
      const range = (init?.headers as Record<string, string> | undefined)?.Range;
      asked.push(range);
      if (range) {
        // Says it starts 10 bytes early: joining it would shift the rest of the file.
        const from = Number(/\d+/.exec(range)![0]) - 10;
        return Promise.resolve(
          new Response(body(FILE.slice(from)), {
            status: 206,
            headers: {
              'content-length': String(FILE.length - from),
              'content-range': `bytes ${String(from)}-${String(FILE.length - 1)}/${String(FILE.length)}`,
            },
          }),
        );
      }
      const drop = first ? 400_000 : undefined;
      first = false;
      return Promise.resolve(new Response(body(FILE, drop), { headers: { 'content-length': String(FILE.length) } }));
    });
    const out = await downloadResumable('https://keys.example/f', f, usable, noWait);
    expect(sha(out!)).toBe(sha(FILE));
    expect(asked).toEqual([undefined, 'bytes=400000-', undefined]);
  });

  it('a 206 whose length doesn’t make up the file’s size (no Content-Range to read) is not joined on', async () => {
    const asked: (string | undefined)[] = [];
    let first = true;
    const f = vi.fn((_url: string, init?: RequestInit) => {
      const range = (init?.headers as Record<string, string> | undefined)?.Range;
      asked.push(range);
      if (range)
        return Promise.resolve(
          new Response(body(FILE.slice(0, 1000)), { status: 206, headers: { 'content-length': '1000' } }),
        );
      const drop = first ? 400_000 : undefined;
      first = false;
      return Promise.resolve(new Response(body(FILE, drop), { headers: { 'content-length': String(FILE.length) } }));
    });
    const out = await downloadResumable('https://keys.example/f', f, usable, noWait);
    expect(sha(out!)).toBe(sha(FILE));
    expect(asked).toEqual([undefined, 'bytes=400000-', undefined]);
  });

  it('keys.veilcore.org as it answers: a compressed 200 with no length, then a 206 with only Content-Length', async () => {
    // Measured 4 Dec 2026: the whole-file GET is `content-encoding: br` with no Content-Length, and
    // the 206's Content-Range isn't exposed to the page (no Access-Control-Expose-Headers).
    const asked: (string | undefined)[] = [];
    const seen: (number | undefined)[] = [];
    let first = true;
    const f = vi.fn((_url: string, init?: RequestInit) => {
      const range = (init?.headers as Record<string, string> | undefined)?.Range;
      asked.push(range);
      if (range) {
        const from = Number(/\d+/.exec(range)![0]);
        return Promise.resolve(
          new Response(body(FILE.slice(from)), {
            status: 206,
            headers: { 'content-length': String(FILE.length - from) },
          }),
        );
      }
      const drop = first ? 600_000 : undefined;
      first = false;
      return Promise.resolve(new Response(body(FILE, drop), { headers: { 'content-encoding': 'br' } }));
    });
    const out = await downloadResumable('https://keys.example/f', f, usable, {
      ...noWait,
      onBytes: (_h, total) => seen.push(total),
    });
    expect(sha(out!)).toBe(sha(FILE));
    // Resumed, not started over.
    expect(asked).toEqual([undefined, 'bytes=600000-']);
    // No size until the 206 gives one.
    expect(seen[0]).toBeUndefined();
    expect(seen.at(-1)).toBe(FILE.length);
  });

  it('a compressed 200 whose Content-Length is the compressed size: collected in pieces, not failed', async () => {
    const f = vi.fn(() =>
      Promise.resolve(new Response(body(FILE), { headers: { 'content-length': String(FILE.length / 4) } })),
    );
    const out = await downloadResumable('https://veilcore.example/keys/x', f, usable, noWait);
    expect(sha(out!)).toBe(sha(FILE));
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('a Content-Length above the largest proving file sets nothing aside ahead of the bytes', async () => {
    const big = new Uint8Array(MAX_PREALLOCATE * 2);
    const realU8 = globalThis.Uint8Array;
    const sizes: number[] = [];
    // Watch for any single allocation of the claimed size.
    const Spy = new Proxy(realU8, {
      construct(t, args: unknown[]) {
        if (typeof args[0] === 'number') sizes.push(args[0]);
        return Reflect.construct(t, args) as Uint8Array;
      },
    });
    vi.stubGlobal('Uint8Array', Spy);
    const f = vi.fn(() =>
      Promise.resolve(new Response(body(FILE), { headers: { 'content-length': String(big.length) } })),
    );
    await downloadResumable('https://keys.example/f', f, usable, { ...noWait, tries: 1 }).catch(() => undefined);
    vi.unstubAllGlobals();
    expect(sizes.some((n) => n >= MAX_PREALLOCATE)).toBe(false);
  });

  it('a host that ignores Range sends the whole file again, which is taken from the start', async () => {
    const h = host({ dropAt: 300_000, ranges: 'ignored' });
    const out = await downloadResumable('https://keys.example/f', h.f, usable, noWait);
    expect(sha(out!)).toBe(sha(FILE));
  });

  it('a browser or host that refuses the Range request: the next try asks for the whole file', async () => {
    const h = host({ dropAt: 300_000, ranges: 'refused' });
    const out = await downloadResumable('https://keys.example/f', h.f, usable, noWait);
    expect(sha(out!)).toBe(sha(FILE));
    expect(h.asked.map((a) => a.range)).toEqual([undefined, 'bytes=300000-', undefined]);
  });

  it('a host that can’t be reached at all, with signal up, is left at once for the next place', async () => {
    const f = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')));
    await expect(downloadResumable('https://keys.example/f', f, usable, noWait)).rejects.toThrow();
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('no signal: waits for it to come back and tries again', async () => {
    let online = false;
    vi.stubGlobal('navigator', {
      get onLine() {
        return online;
      },
    });
    let n = 0;
    const f = vi.fn(() => {
      n++;
      if (n === 1) return Promise.reject(new TypeError('Failed to fetch'));
      return Promise.resolve(new Response(body(FILE), { headers: { 'content-length': String(FILE.length) } }));
    });
    const out = downloadResumable('https://keys.example/f', f, usable, {
      sleep: () => {
        online = true;
        return Promise.resolve();
      },
    });
    expect(sha((await out)!)).toBe(sha(FILE));
    expect(f).toHaveBeenCalledTimes(2);
  });

  it('gives up after its tries, so the step can say the files could not be downloaded', async () => {
    const f = vi.fn(() =>
      Promise.resolve(new Response(body(FILE, 1000), { headers: { 'content-length': String(FILE.length) } })),
    );
    await expect(downloadResumable('https://keys.example/f', f, usable, { ...noWait, tries: 3 })).rejects.toThrow();
    expect(f).toHaveBeenCalledTimes(3);
  });

  it('through loadProofFile: resumed, then checked against the pinned SHA-256', async () => {
    const h = host({ dropAt: 700_000 });
    const files = { 'keys/anchor.prover': sha(FILE) };
    const told = new Set<string>();
    const bytes = await loadProofFile('keys/anchor.prover', {
      host: 'https://keys.example',
      siteOrigin: 'https://veilcore.example',
      fetch: h.f,
      files,
      download: noWait,
      onBytes: (path) => told.add(path),
    });
    expect(sha(bytes)).toBe(sha(FILE));
    // Progress is told by the file, not the address, so a file tried twice is counted once.
    expect([...told]).toEqual(['keys/anchor.prover']);
    expect(h.asked.map((a) => a.range)).toEqual([undefined, 'bytes=700000-']);
  });
});
