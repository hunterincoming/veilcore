// Proof codes and record IDs go to the registry in the body (POST /call), not the address the
// host logs with the visitor's IP (registry-via-body.ts).
// SPDX-License-Identifier: Apache-2.0
import fs from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { guardHolderRequests, HOLDER_KEY_REFUSED } from './holder-guard';
import { sendIdsInBody, viaBodyRequest, VIA_BODY_HEADER } from './registry-via-body';

const BASE = 'https://registry.example';
const CODE = 'ab'.repeat(32);
const HOLDER = 'cd'.repeat(32);

const answer = (status: number, body: unknown, via = true) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', ...(via ? { [VIA_BODY_HEADER]: '1' } : {}) },
  });

type Call = [string, RequestInit | undefined];
const fakeFetch = (impl: (url: string) => Response) =>
  vi.fn((url: string, init?: RequestInit) => {
    void init; // the type the wrapped fetch is called with
    return Promise.resolve(impl(url));
  });
/** A planned request's body, which viaBodyRequest always makes a string. */
const bodyOf = (init?: RequestInit): unknown => JSON.parse(init?.body as string);
const sent = (f: ReturnType<typeof fakeFetch>, i = 0) => {
  const [url, init] = f.mock.calls[i] as Call;
  return { url, init, body: typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined };
};

describe('viaBodyRequest: what goes through /call', () => {
  it('a proof lookup: the code goes in the body, as text/plain so no pre-flight is needed', () => {
    const p = viaBodyRequest(BASE, `${BASE}/proof/${CODE}`);
    expect(p?.url).toBe(`${BASE}/call`);
    expect(p?.url).not.toContain(CODE);
    expect(p?.init.method).toBe('POST');
    expect(bodyOf(p?.init)).toEqual({ method: 'GET', path: `/proof/${CODE}` });
    expect(new Headers(p?.init.headers).get('content-type')).toBe('text/plain');
  });

  it('the holder key header and the body travel as they were; the query string goes in the path', () => {
    const p = viaBodyRequest(BASE, `${BASE}/api/records/VEIL-1/disclosure`, {
      method: 'PUT',
      headers: { 'x-holder-key': HOLDER, 'content-type': 'application/json' },
      body: JSON.stringify({ show: ['existence'] }),
    });
    expect(new Headers(p?.init.headers).get('x-holder-key')).toBe(HOLDER);
    expect(new Headers(p?.init.headers).get('content-type')).toBe('application/json');
    expect(bodyOf(p?.init)).toEqual({
      method: 'PUT',
      path: '/api/records/VEIL-1/disclosure',
      body: { show: ['existence'] },
    });
    const q = viaBodyRequest(BASE, new URL(`${BASE}/verify/VEIL-1?show=existence`));
    expect(bodyOf(q?.init)).toEqual({ method: 'GET', path: '/verify/VEIL-1?show=existence' });
  });

  it('leaves everything else alone', () => {
    const cases: [string, RequestInit | undefined][] = [
      [`${BASE}/api/records`, undefined],
      [`${BASE}/api/records`, { method: 'PUT', body: '{}' }],
      [`${BASE}/health`, undefined],
      [`${BASE}/embed/VEIL-1`, undefined],
      [`${BASE}/vault/abc`, { method: 'PUT', body: '{}' }],
      [`https://other.example/proof/${CODE}`, undefined],
      [`${BASE}.evil.example/proof/${CODE}`, undefined],
      [`${BASE}/proof/${CODE}/extra`, undefined],
      [`${BASE}/proof/${CODE}`, { method: 'DELETE' }],
      [`${BASE}/transfers/T-1/claim`, { method: 'POST', body: 'not json' }],
      [`${BASE}/transfers/T-1/claim`, { method: 'POST', body: new Blob(['{}']) }],
    ];
    for (const [url, init] of cases) expect(viaBodyRequest(BASE, url, init), url).toBeNull();
    expect(viaBodyRequest(BASE, new Request(`${BASE}/proof/${CODE}`))).toBeNull();
  });
});

describe('sendIdsInBody: the window’s fetch', () => {
  it('sends a registry lookup to /call and hands back the answer unchanged', async () => {
    const f = fakeFetch(() => answer(200, { batchId: 'b1' }));
    const win = { fetch: f as unknown as typeof fetch };
    sendIdsInBody(BASE, win);
    const res = await win.fetch(`${BASE}/proof/${CODE}`);
    expect(await res.json()).toEqual({ batchId: 'b1' });
    expect(f).toHaveBeenCalledTimes(1);
    expect(sent(f).url).toBe(`${BASE}/call`);
    expect(sent(f).body).toEqual({ method: 'GET', path: `/proof/${CODE}` });
  });

  it("passes a route's own answer through, a 404 included, when the registry took it at /call", async () => {
    const f = fakeFetch(() => answer(404, { error: 'not in a batch' }));
    const win = { fetch: f as unknown as typeof fetch };
    sendIdsInBody(BASE, win);
    const res = await win.fetch(`${BASE}/proof/${CODE}`);
    expect(res.status).toBe(404);
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('a refusal or a proxy error is the answer: never re-sent by address, and /call stays on', async () => {
    for (const [status, marked] of [
      [429, true],
      [413, true],
      [429, false],
      [413, false],
      [502, false],
      [503, false],
      [200, false],
    ] as const) {
      const f = fakeFetch(() => answer(status, { error: 'x' }, marked));
      const win = { fetch: f as unknown as typeof fetch };
      sendIdsInBody(BASE, win);
      expect((await win.fetch(`${BASE}/proof/${CODE}`)).status, `${status}`).toBe(status);
      // Still /call for the next one: a refusal doesn't turn it off.
      await win.fetch(`${BASE}/verify/VEIL-1`);
      const urls = f.mock.calls.map((c) => c[0]);
      expect(urls, `${status} ${marked}`).toEqual([`${BASE}/call`, `${BASE}/call`]);
      expect(urls.join(' ')).not.toContain(CODE);
    }
  });

  it('a network failure on /call is a failure: nothing is re-sent by address', async () => {
    const f = fakeFetch(() => {
      throw new TypeError('Failed to fetch');
    });
    const win = { fetch: f as unknown as typeof fetch };
    sendIdsInBody(BASE, win);
    await expect(win.fetch(`${BASE}/proof/${CODE}`)).rejects.toThrow('Failed to fetch');
    expect(f.mock.calls.map((c) => c[0])).toEqual([`${BASE}/call`]);
  });

  it('an older registry with no /call: sends it the old way, and later ones go the old way at once', async () => {
    const f = fakeFetch((url) =>
      url.endsWith('/call') ? answer(404, { error: 'not found' }, false) : answer(200, { ok: true }, false),
    );
    const win = { fetch: f as unknown as typeof fetch };
    sendIdsInBody(BASE, win);
    expect(await (await win.fetch(`${BASE}/proof/${CODE}`)).json()).toEqual({ ok: true });
    expect(f.mock.calls.map((c) => c[0])).toEqual([`${BASE}/call`, `${BASE}/proof/${CODE}`]);
    await win.fetch(`${BASE}/verify/VEIL-1`);
    expect(f.mock.calls.map((c) => c[0])).toEqual([`${BASE}/call`, `${BASE}/proof/${CODE}`, `${BASE}/verify/VEIL-1`]);
  });

  it('everything else goes as it was, and installing twice wraps once', async () => {
    const f = fakeFetch(() => answer(200, []));
    const win = { fetch: f as unknown as typeof fetch };
    sendIdsInBody(BASE, win);
    sendIdsInBody(BASE, win);
    await win.fetch(`${BASE}/api/records`, { headers: { 'x-holder-key': HOLDER } });
    expect(f).toHaveBeenCalledTimes(1);
    expect(sent(f).url).toBe(`${BASE}/api/records`);
  });

  it('on a check page, the holder-key guard still refuses a request with the key, through /call too', async () => {
    const f = fakeFetch(() => answer(200, {}));
    const win = { fetch: f as unknown as typeof fetch };
    guardHolderRequests(win);
    sendIdsInBody(BASE, win);
    const loc = Object.getOwnPropertyDescriptor(globalThis, 'location');
    Object.defineProperty(globalThis, 'location', { value: { pathname: '/verify/VEIL-1' }, configurable: true });
    try {
      await expect(
        win.fetch(`${BASE}/api/records/VEIL-1/disclosure`, { headers: { 'x-holder-key': HOLDER } }),
      ).rejects.toThrow(HOLDER_KEY_REFUSED);
      expect(f).not.toHaveBeenCalled();
    } finally {
      if (loc) Object.defineProperty(globalThis, 'location', loc);
      else delete (globalThis as { location?: unknown }).location;
    }
  });

  it('main.tsx installs it first thing, after the holder-key guard; the module imports nothing', () => {
    const main = fs.readFileSync(new URL('../main.tsx', import.meta.url), 'utf8');
    const at = main.indexOf("sendIdsInBody(import.meta.env.VITE_API_BASE ?? '', window);");
    expect(at).toBeGreaterThan(main.indexOf('guardHolderRequests(window);'));
    expect(at).toBeLessThan(main.indexOf('ReactDOM.createRoot'));
    const self = fs.readFileSync(new URL('./registry-via-body.ts', import.meta.url), 'utf8');
    expect(self).not.toMatch(/^import /m);
  });
});
