// Record IDs and proof codes out of the registry's addresses.
//
// A host logs every request's address next to the caller's IP address; VeilCore's registry
// host keeps that log 90 days and it can't be turned off. A check by address
// (/verify/<record id>, /proof/<proof code>) therefore tied the record to whoever checked it,
// whether from this kit's command, the form field on a partner's site, or the MCP server. The
// registry takes the same lookup at POST /call with { method, path } in the body (veilcore-api
// via-body.js), and its log then shows only "/call".
//
// This is a copy of the SDK's registry-call.ts (veilcore-sdk src/registry-call.ts, the
// `veilcore-records` package), with the same rules. The kit depends on a published SDK that
// doesn't have it yet, and the SDK keeps it internal, so it is copied, not imported. Keep the
// two the same:
//   - Only lookups on the registry's /call list are sent there (VIA_BODY_ROUTES and
//     viaBodyTarget in veilcore-api via-body.js are the source of that list and that test).
//   - Every answer /call gives carries X-VeilCore-Via-Body. Only a 404, 405 or 501 without it
//     means a registry with no /call: the lookup goes to its old address, and lookups to that
//     registry go by address for ten minutes. (A server with no /call route answers 404, 405
//     or 501; VeilCore's /call marks every answer, its refusals too.)
//   - Every other answer is the answer: a 429, a 413, a proxy's 502. A request that fails on
//     the network fails (in a browser, that includes a 404 sent without CORS headers). None
//     of them is re-sent by address.
// SPDX-License-Identifier: Apache-2.0

const SEG = '[^/?#]+';
const r = (s: string): RegExp => new RegExp(`^${s.replaceAll(':x', SEG)}$`);

/** The lookups the registry takes at /call (veilcore-api via-body.js VIA_BODY_ROUTES, GET). */
export const VIA_BODY_GET_ROUTES: readonly RegExp[] = [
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
];

/** The answer header that says the registry took the request at /call. */
export const VIA_BODY_HEADER = 'x-veilcore-via-body';

/** Statuses that, without VIA_BODY_HEADER, mean the registry has no /call. */
export const NO_CALL_STATUSES: readonly number[] = [404, 405, 501];

const PATH_MAX = 2048;

/**
 * Would /call take this lookup? The registry's own test (via-body.js viaBodyTarget): a listed
 * route, at most 2048 characters, and no "..", "//", "\", "#", space or encoded "/", "\" or
 * "." in the path. A lookup it would refuse is not sent to it.
 */
export const callAccepts = (path: string): boolean => {
  if (path.length === 0 || path.length > PATH_MAX) return false;
  const pathname = path.split('?')[0];
  if (!path.startsWith('/') || /[\\#\s]|\/\/|(^|\/)\.\.?(\/|$|\?)|%2f|%5c|%2e/i.test(pathname)) return false;
  return VIA_BODY_GET_ROUTES.some((re) => re.test(pathname));
};

/** How long a registry found to have no /call is asked by address before /call is tried again. */
export const NO_CALL_MEMORY_MS = 10 * 60 * 1000;
const NO_CALL_MAX = 256;
const noCall = new Map<string, number>();

/** Forget which registries have no /call. For tests. */
export const forgetRegistries = (): void => noCall.clear();

/** What a lookup sends besides its address: the kit's anonymous-request settings. */
export type LookupInit = {
  readonly accept?: string;
  readonly signal?: AbortSignal;
  readonly credentials?: RequestCredentials;
  readonly referrerPolicy?: ReferrerPolicy;
};

/**
 * GET `path` (which starts with "/") from the registry at `root` (no trailing "/"), through
 * /call when the registry takes it there. The answer is the route's own.
 */
export const registryGet = async (
  doFetch: typeof fetch,
  root: string,
  path: string,
  o: LookupInit = {},
): Promise<Response> => {
  const { accept, ...rest } = o;
  const byAddress = (): Promise<Response> =>
    doFetch(`${root}${path}`, { ...rest, ...(accept ? { headers: { accept } } : {}) });
  if (!callAccepts(path)) return byAddress();
  const until = noCall.get(root);
  if (until !== undefined) {
    if (Date.now() < until) return byAddress();
    noCall.delete(root);
  }
  const res = await doFetch(`${root}/call`, {
    ...rest,
    method: 'POST',
    // accept and text/plain are both "simple" in a browser: no pre-flight request.
    headers: { ...(accept ? { accept } : {}), 'content-type': 'text/plain' },
    body: JSON.stringify({ method: 'GET', path }),
  });
  if (NO_CALL_STATUSES.includes(res.status) && !res.headers.has(VIA_BODY_HEADER)) {
    if (noCall.size >= NO_CALL_MAX) noCall.clear();
    noCall.set(root, Date.now() + NO_CALL_MEMORY_MS);
    await res.body?.cancel().catch(() => undefined);
    return byAddress();
  }
  return res;
};
