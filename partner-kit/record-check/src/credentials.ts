// Credentials carried in an address: one rule, shared by the `partner-kit check` command
// (record-check/src/cli.ts, which refuses such an address) and the kit's terminal scrubbing
// (partner-kit/src/terminal.ts, which hides their values). No imports: it goes into both
// packages as it is.
//
// What counts as a credential in an address:
//   - anything before an "@" in the host part: "https://KEY@host", "https://user:pass@host",
//     with or without a scheme ("KEY@host/graphql");
//   - a query or fragment parameter whose name says it is one, in any case, with "-" or "_"
//     or neither between the words, and an optional "x-" in front: project_id, project-id,
//     projectid, api_key, api-key, apikey, x-api-key, key, token, access_token, auth, secret;
//   - those parameters in text that is not an address at all ("apikey=…").
// SPDX-License-Identifier: Apache-2.0

/** Parameter names that carry a credential (Blockfrost: project_id). */
export const SECRET_PARAM = /^(?:x[-_]?)?(?:project[-_]?id|api[-_]?key|key|token|access[-_]?token|auth|secret)$/i;

/** Every name=value pair in a query, a fragment or loose text. */
const PAIRS = /(?:^|[?&#;\s])([A-Za-z0-9_%-]+)=([^&#;\s]*)/g;

/** The part before "@" in the host part of an address, with or without a scheme. */
const USERINFO = /^(?:[A-Za-z][A-Za-z0-9+.-]*:)?(?:\/\/)?([^/?#@\s]*)@/;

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
  const text = String(address).trim();
  const userinfo = USERINFO.exec(text);
  if (userinfo) {
    const [user, ...pass] = userinfo[1].split(':');
    add(user);
    add(pass.join(':'));
  }
  for (const m of text.matchAll(PAIRS)) if (SECRET_PARAM.test(decode(m[1]))) add(m[2]);
  return [...found];
};

/**
 * True when an address carries a credential, or has anything at all before "@" in its host
 * part (even an empty user, which is never needed to reach a public indexer).
 */
export const carriesCredential = (address: string): boolean =>
  addressSecrets(address).length > 0 || USERINFO.test(String(address).trim());
