// Proof codes and record IDs out of the registry's addresses (security audit, 4 Dec 2026).
//
// Railway, which hosts the registry, logs every request's path with the visitor's IP address
// and browser for 90 days, and that log can't be turned off or deleted. A request to
// /proof/<proof code> or /api/records/<record id>/disclosure therefore tied that record to the
// visitor's IP address for 90 days. The registry now takes the same requests at POST /call,
// with the address in the body (veilcore-api via-body.js), so its log shows only "/call".
//
// sendIdsInBody wraps this window's fetch, as guardHolderRequests does, so every registry
// request that names an identifier goes that way, whichever module makes it. Headers (the
// holder key among them) and the answer are exactly as before. Only a 404 without the
// X-VeilCore-Via-Body header (an older registry, which has no /call) sends the request to its
// old address, and this page then stops trying /call. Every other answer, a refusal or a
// proxy's error included, is handed back as it is: it never puts the identifier in an address. No imports: it loads
// with the first page.
// SPDX-License-Identifier: Apache-2.0

const SEG = '[^/?#]+';
const r = (s: string): RegExp => new RegExp(`^${s.replaceAll(':x', SEG)}$`);

/** The routes the registry takes at /call (veilcore-api via-body.js VIA_BODY_ROUTES). */
export const VIA_BODY_ROUTES: Readonly<Record<string, readonly RegExp[]>> = {
  GET: [
    r('/proof/:x'),
    r('/proof/:x/instant'),
    r('/proof/:x/instant\\.tst'),
    r('/verify/:x'),
    r('/records/:x'),
    r('/records/:x/evidence'),
    r('/api/records/:x/disclosure'),
    r('/api/records/:x/license-notices'),
    r('/attestations/subject/:x'),
    r('/lineage/ancestors/:x'),
    r('/license-answers/:x'),
    r('/payment-receipts/:x'),
    r('/batches/:x/root\\.bin'),
    r('/batches/:x/root\\.bin\\.ots'),
    r('/batches/:x/root\\.tst'),
    r('/restamps/:x/proof/:x'),
    r('/transfers/:x/custody'),
    r('/transfers/:x/offer'),
    r('/transfers/:x/results'),
    r('/transfers/:x/results/:x'),
    r('/prove-requests/:x'),
    r('/license-invites/:x'),
  ],
  PUT: [r('/api/records/:x/disclosure'), r('/api/records/:x/license-notices/:x'), r('/account-copy/:x/slots/:x')],
  DELETE: [
    r('/api/records/:x/license-notices/:x'),
    r('/lineage/obligations/:x'),
    r('/lineage/descent/:x'),
    r('/transfers/:x/results/:x'),
  ],
  POST: [
    r('/transfers/:x/(claim|receipt|custody)'),
    r('/prove-requests/:x/answers'),
    r('/license-invites/:x/(accept|nonce|reveal|issued|activated)'),
    r('/deals/:x/(messages|read)'),
    r('/vault/:x/(read|delete)'),
    r('/account-copy/:x/(read|head|delete)'),
    r('/account-copy/:x/slots/:x/delete'),
    r('/account-slot/:x/read'),
    r('/attestations/:x/retract'),
  ],
};

/** The answer header that says the registry took the request at /call. */
export const VIA_BODY_HEADER = 'x-veilcore-via-body';

type Planned = { url: string; init: RequestInit; method: string };

/**
 * The /call request for a registry request, or null to send it as it is: not to the registry,
 * not a listed route, a Request object, or a body that isn't JSON text.
 */
export const viaBodyRequest = (base: string, input: RequestInfo | URL, init?: RequestInit): Planned | null => {
  if (typeof input !== 'string' && !(input instanceof URL)) return null;
  const href = String(input);
  const root = base.replace(/\/+$/, '');
  let rest: string;
  if (root && href.startsWith(`${root}/`)) rest = href.slice(root.length);
  else if (!root && href.startsWith('/') && !href.startsWith('//')) rest = href;
  else return null;
  if (rest.includes('#')) return null;
  const method = (init?.method ?? 'GET').toUpperCase();
  const pathname = rest.split('?')[0];
  if (!(VIA_BODY_ROUTES[method] ?? []).some((re) => re.test(pathname))) return null;
  let body: unknown;
  if (init?.body !== undefined && init.body !== null) {
    if (method === 'GET' || typeof init.body !== 'string') return null;
    try {
      body = JSON.parse(init.body);
    } catch {
      return null;
    }
    if (body === null || typeof body !== 'object' || Array.isArray(body)) return null;
  }
  const headers = new Headers(init?.headers);
  const named = [...headers.keys()].some((k) => k !== 'content-type');
  // With no other header, text/plain keeps a public lookup a "simple" request: no pre-flight.
  headers.set('content-type', named ? 'application/json' : 'text/plain');
  return {
    url: `${root}/call`,
    method,
    init: {
      ...init,
      method: 'POST',
      headers,
      body: JSON.stringify({ method, path: rest, ...(body === undefined ? {} : { body }) }),
    },
  };
};

/** Install the wrapper on this window's fetch. `base` is the registry's address (VITE_API_BASE). */
export const sendIdsInBody = (base: string, win: { fetch: typeof fetch } = globalThis): void => {
  const inner = win.fetch.bind(win);
  if ((inner as unknown as { viaBody?: true }).viaBody) return;
  let unsupported = false;
  const wrapped = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const plan = unsupported ? null : viaBodyRequest(base, input, init);
    if (!plan) return inner(input, init);
    const res = await inner(plan.url, plan.init);
    // Only an older registry's plain 404 (unmarked: it has no /call) sends this one the old
    // way, and every later one on this page. Anything else is the answer, marked or not: a
    // 429, a 413, or a proxy's 502 is a failed request the caller already handles, never a
    // reason to put the identifier in the address.
    if (res.status === 404 && !res.headers.has(VIA_BODY_HEADER)) {
      unsupported = true;
      return inner(input, init);
    }
    return res;
  }) as typeof fetch;
  (wrapped as unknown as { viaBody?: true }).viaBody = true;
  win.fetch = wrapped;
};
