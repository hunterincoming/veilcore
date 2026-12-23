// A verifier's list of laboratory keys. The verifier writes it, keeps it, and decides who is on
// it. VeilCore publishes no list and ships no default one: a record verifies against YOUR list or
// not at all. (A list a body such as a seed-testing or standards organisation publishes is just
// another list a verifier may choose to copy.)
// SPDX-License-Identifier: Apache-2.0

import { isDate, isInstant, isOneLine } from "./util.ts";

export const TRUST_FORMAT = "veilcore/lab-key-list/v1";

export type KeyEntry = {
  /** The Ed25519 public key, 64 lowercase hex characters. */
  signer: string;
  scheme: "ed25519";
  /** The name the list's owner gives this laboratory. Not the lab's own word. */
  name: string;
  validFrom: string;
  validUntil?: string;
  /** Set only for a key believed compromised. */
  status?: "compromised";
  compromisedFrom?: string;
  /** Where the lab publishes its revoked record ids (a list of `rid`s). Optional. */
  statusUrl?: string;
};

export type TrustList = { format: typeof TRUST_FORMAT; owner: string; entries: KeyEntry[] };

const ENTRY_KEYS = ["signer", "scheme", "name", "validFrom", "validUntil", "status", "compromisedFrom", "statusUrl"];
/** The keys an object really has: a key whose value is `undefined` is absent (it would not survive JSON). */
const keysOf = (o: object): string[] => Object.entries(o).filter(([, v]) => v !== undefined).map(([k]) => k);

/** The most entries a key list may hold. */
export const MAX_TRUST_ENTRIES = 1000;

export const refuseTrustList = (t: unknown): string | undefined => {
  const l = t as TrustList | null;
  if (!l || typeof l !== "object" || l.format !== TRUST_FORMAT || !isOneLine(l.owner) || !Array.isArray(l.entries) || l.entries.length > MAX_TRUST_ENTRIES) return "a lab key list is { format, owner, entries }";
  // Exact keys, as for a statement and a panel. A mistyped field (`compromisedfrom`, `validuntil`) is refused, never ignored: ignoring one would make a compromised or retired key look clean.
  if (keysOf(l).sort().join(",") !== "entries,format,owner") return "a lab key list has exactly format, owner and entries";
  for (const e of l.entries) {
    if (!e || typeof e !== "object") return "an entry is an object";
    const unknown = keysOf(e).filter((k) => !ENTRY_KEYS.includes(k));
    if (unknown.length > 0) return `an entry has a field the format does not have (${unknown.map((k) => JSON.stringify(k.slice(0, 40))).join(", ")}): a mistyped field is refused, not ignored`;
    if (typeof e.signer !== "string" || !/^[0-9a-f]{64}$/.test(e.signer) || e.scheme !== "ed25519") return "an entry names an ed25519 public key as 64 lowercase hex characters";
    if (!isOneLine(e.name) || !isDate(e.validFrom)) return "an entry has a name and a validFrom date";
    if (e.validUntil !== undefined && (!isDate(e.validUntil) || e.validUntil < e.validFrom)) return "validUntil is a date not before validFrom";
    if ((e.status === "compromised") !== (e.compromisedFrom !== undefined)) return "status compromised and compromisedFrom go together";
    if (e.status !== undefined && e.status !== "compromised") return "status is compromised or left out";
    if (e.compromisedFrom !== undefined && !isInstant(e.compromisedFrom)) return "compromisedFrom is a UTC instant";
    if (e.compromisedFrom !== undefined && Date.parse(e.compromisedFrom) < Date.parse(`${e.validFrom}T00:00:00Z`)) return "compromisedFrom is not before the entry's validFrom";
    if (e.statusUrl !== undefined && !/^https:\/\/[^\s]+$/.test(e.statusUrl)) return "statusUrl is an https address";
  }
  // One key, one window at a time. Two entries for a key whose days overlap would let the order of
  // the list decide whether a compromise is seen, so such a list is refused, not merged.
  const bySigner = new Map<string, KeyEntry[]>();
  for (const e of l.entries) bySigner.set(e.signer, [...(bySigner.get(e.signer) ?? []), e]);
  for (const mine of bySigner.values()) {
    for (let i = 0; i < mine.length; i++)
      for (let j = i + 1; j < mine.length; j++) {
        const [a, b] = [mine[i], mine[j]];
        if (a.validFrom <= (b.validUntil ?? "9999-12-31") && b.validFrom <= (a.validUntil ?? "9999-12-31")) return "two entries for one key cover the same day: one key has one window at a time";
      }
  }
  return undefined;
};

/**
 * When a key is believed compromised: the earliest `compromisedFrom` of ANY entry for that signer, or
 * undefined. A compromise is a fact about the key, not about one window of the list: a list that
 * keeps a clean entry (January to June) and a compromised one (from 2 July) for one key still has a
 * key that was compromised from 2 July, so a record claiming May needs an anchor from before 2 July.
 */
export const compromisedFromOf = (entries: readonly KeyEntry[], signer: string): string | undefined =>
  entries
    .filter((e) => e.signer === signer && e.compromisedFrom !== undefined)
    .map((e) => e.compromisedFrom as string)
    .sort((a, b) => Date.parse(a) - Date.parse(b))[0];
