// Credentials carried in an address: one rule, shared by the `partner-kit check` command
// (record-check/src/cli.ts, which refuses such an address) and the kit's terminal scrubbing
// (partner-kit/src/terminal.ts, which hides their values). No imports: it goes into both
// packages as it is.
//
// What counts as a credential in an address:
//   - anything before an "@" in the host part: "https://KEY@host", "https://user:pass@host",
//     with or without a scheme ("KEY@host/graphql"), however many "/" or "\\" follow the
//     scheme ("https:/KEY@host" and "https:\\KEY@host" parse the same in Node), and with any
//     tab or line break removed first, as the URL parser removes them;
//   - a query or fragment parameter whose name says it is one, in any case, with "-" or "_"
//     or neither between the words, and an optional "x-" in front: project_id, project-id,
//     projectid, api_key, api-key, apikey, x-api-key, key, token, api_token, access_token,
//     auth_token, access_key, auth, secret, client_secret, password, passwd, pwd, sig,
//     signature;
//   - those parameters in text that is not an address at all ("apikey=…").
// SPDX-License-Identifier: Apache-2.0

/** Parameter names that carry a credential (Blockfrost: project_id). */
export const SECRET_PARAM =
  /^(?:x[-_]?)?(?:project[-_]?id|api[-_]?(?:key|token)|key|token|(?:access|auth)[-_]?(?:token|key)|auth|(?:client[-_]?)?secret|password|passwd|pwd|sig|signature)$/i;

/** Every name=value pair in a query, a fragment or loose text. */
const PAIRS = /(?:^|[?&#;\s])([A-Za-z0-9_%-]+)=([^&#;\s]*)/g;

/**
 * The part before "@" in the host part of an address. After a scheme, any run of "/" and "\\"
 * (the URL parser accepts "https:KEY@h", "https:/KEY@h", "https:///KEY@h" and "https:\\KEY@h"
 * alike); with no scheme, an optional "//".
 */
const USERINFO = /^(?:[A-Za-z][A-Za-z0-9+.-]*:[/\\]*|(?:\/\/)?)([^/\\?#@\s]*)@/;

/** What the URL parser ignores: tabs and line breaks anywhere, control characters and spaces at the ends. */
const clean = (address: string): string =>
  String(address)
    .replace(/[\t\n\r]/g, '')
    // eslint-disable-next-line no-control-regex -- the URL parser trims exactly these.
    .replace(/^[\u0000-\u0020]+|[\u0000-\u0020]+$/g, '');

const decode = (s: string): string => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

/**
 * The credential values an address carries: the user and password before "@" (each as
 * written and decoded), and the values of the parameters SECRET_PARAM names. Empty values are
 * left out. Works on text that does not parse as a URL.
 */
export const addressSecrets = (address: string): string[] => {
  const found = new Set<string>();
  const add = (v: string): void => {
    if (v === '') return;
    found.add(v);
    found.add(decode(v));
  };
  const text = clean(address);
  const userinfo = USERINFO.exec(text);
  if (userinfo) {
    const [user, ...pass] = userinfo[1].split(':');
    add(user);
    add(pass.join(':'));
  }
  // Whatever the URL parser itself reads as the user and password, in case the pattern above
  // ever misses a form it accepts.
  try {
    const u = new URL(text);
    add(u.username);
    add(u.password);
  } catch {
    // Not a URL: the pattern above is all there is.
  }
  for (const m of text.matchAll(PAIRS)) if (SECRET_PARAM.test(decode(m[1]))) add(m[2]);
  return [...found];
};

/**
 * True when an address carries a credential, or has anything at all before "@" in its host
 * part (even an empty user, which is never needed to reach a public indexer).
 */
export const carriesCredential = (address: string): boolean =>
  addressSecrets(address).length > 0 || USERINFO.test(clean(address));
