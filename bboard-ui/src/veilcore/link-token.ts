// A link's token, kept out of the address once read (licence invites, prove requests).
//
// Three kinds of link carry a usable token after the # (license-invites.ts invitePath and
// handOnPath, prove-relay.ts proveLink). The part after the # never reaches a server, but it
// stays in the address bar and in this tab's back/forward list, where anyone with the device
// can read it. So once a page has read it:
//   - the part after the # is kept in this tab's sessionStorage, under the page's address. A
//     reload and Back still find it there. The wipe clears it with the rest (device-wipe.ts:
//     every sessionStorage entry, and a stopped tab's own `veilcore` entries).
//   - the address is replaced by the same one without it (history.replaceState, through the
//     router), so the entry in this tab's history no longer holds it.
// The address left is the page's own: copied and opened elsewhere it has no token, and the page
// says the link is missing its last part (app.lic.proof.partial, app.prove.missingPart).
// Where sessionStorage can't be written (blocked site data), the address is left as it was, so
// the page still works on a reload.
// What this can't reach: the browser's own record of addresses visited may already hold the
// link as it was opened. The wipe's done screen says so (app.wipe.done.browser).
// SPDX-License-Identifier: Apache-2.0

import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { tokenFromHash } from './prove-relay';

/** sessionStorage: the part after the # of a token link, by the page's address (lower case). */
export const LINK_FRAGMENT_PREFIX = 'veilcore:link-fragment:';

const keyOf = (pathname: string): string => LINK_FRAGMENT_PREFIX + pathname.toLowerCase();

const session = (): Storage | undefined => {
  try {
    return typeof sessionStorage === 'undefined' ? undefined : sessionStorage;
  } catch {
    return undefined;
  }
};

/**
 * Keep a token link's fragment for this tab. True only when it was kept and reads back the same:
 * then, and only then, may it leave the address.
 */
export const keepLinkFragment = (pathname: string, hash: string): boolean => {
  const fragment = hash.replace(/^#/, '');
  if (!tokenFromHash(fragment)) return false;
  const s = session();
  if (!s) return false;
  try {
    s.setItem(keyOf(pathname), fragment);
    return s.getItem(keyOf(pathname)) === fragment;
  } catch {
    return false;
  }
};

/** The fragment kept for this page's address in this tab, as "#…", or "" when none is. */
export const keptLinkFragment = (pathname: string): string => {
  try {
    const v = session()?.getItem(keyOf(pathname));
    return v && tokenFromHash(v) ? `#${v}` : '';
  } catch {
    return '';
  }
};

/**
 * The page's fragment, for a page opened by a token link: the address's own while it still has a
 * token, else the one kept for this address in this tab. A token in the address is kept and then
 * taken out of it, replacing this history entry.
 */
export const useLinkFragment = (): string => {
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();
  const inAddress = tokenFromHash(hash) !== undefined;
  useEffect(() => {
    if (inAddress && keepLinkFragment(pathname, hash))
      void navigate(
        { pathname, search },
        { replace: true, state: (window.history.state as { usr?: unknown } | null)?.usr ?? null },
      );
  }, [inAddress, pathname, search, hash, navigate]);
  return inAddress ? hash : keptLinkFragment(pathname);
};
