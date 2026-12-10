// Test helper: give an address-only stand-in registry VeilCore's POST /call, as veilcore-api
// via-body.js does: { method, path } in the body is answered as if it had come to `path`, and
// every answer is marked X-VeilCore-Via-Body. Which paths /call takes is the registry's list
// (VIA_BODY_ROUTES and viaBodyTarget in veilcore-api via-body.js), copied in
// src/registry-call.ts as callAccepts; a path it refuses gets the registry's marked 400.
// SPDX-License-Identifier: Apache-2.0
import { callAccepts, VIA_BODY_HEADER } from '../src/registry-call';

type Fetch = (url: string | URL, init?: RequestInit) => Promise<unknown>;

/** `answer`, with the /call mark added. Works for a Response and for a plain stand-in object. */
const marked = (answer: unknown): unknown => {
  if (answer instanceof Response) {
    const headers = new Headers(answer.headers);
    headers.set(VIA_BODY_HEADER, '1');
    return new Response(answer.body, { status: answer.status, headers });
  }
  const a = answer as Record<string, unknown>;
  const headers = new Headers(a.headers instanceof Headers ? a.headers : undefined);
  headers.set(VIA_BODY_HEADER, '1');
  return { ...a, headers };
};

/**
 * `inner` (a fetch stand-in that answers by address), with POST /call in front of it. `calls`
 * gets every address actually requested, so a test can see no ID was in one.
 */
export const viaCall = <F extends Fetch>(inner: F, calls: string[] = []): F =>
  (async (url: string | URL, init?: RequestInit) => {
    const u = new URL(String(url));
    calls.push(`${init?.method ?? 'GET'} ${u.pathname}${u.search}`);
    if (init?.method === 'POST' && u.pathname.endsWith('/call')) {
      const { method, path } = JSON.parse(init.body as string) as { method: string; path: string };
      if (method !== 'GET' || !callAccepts(path))
        return marked(new Response(JSON.stringify({ error: 'path not allowed here' }), { status: 400 }));
      const root = `${u.origin}${u.pathname.slice(0, -'/call'.length)}`;
      return marked(await inner(`${root}${path}`, { ...init, method: 'GET', body: undefined }));
    }
    return inner(url, init);
  }) as F;
