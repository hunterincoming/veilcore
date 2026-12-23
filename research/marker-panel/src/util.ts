// Small helpers shared by the reference implementation. Plain node:crypto only.
// SPDX-License-Identifier: Apache-2.0

import { createHash } from "node:crypto";

export const sha256 = (b: Uint8Array | string): Uint8Array =>
  new Uint8Array(createHash("sha256").update(b).digest());

export const hex = (b: Uint8Array): string => Buffer.from(b).toString("hex");

export const fromHex = (h: string): Uint8Array => {
  if (!/^([0-9a-f]{2})*$/.test(h)) throw new Error("not lowercase hex");
  return new Uint8Array(Buffer.from(h, "hex"));
};

export const HEX32 = /^[0-9a-f]{64}$/;

export const utf8 = (s: string): Uint8Array => new TextEncoder().encode(s);

/** Concatenate byte arrays. */
export const cat = (...parts: Uint8Array[]): Uint8Array => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
};

/** 32 bytes from a label. Test material only: anyone can recompute it. */
export const fromLabel = (label: string): Uint8Array => sha256(`marker-panel research test material:${label}`);

/**
 * A one-line text as the lab-result format means it: 1 to `max` characters, NFC, no control or
 * format character, no white space at either end. Characters are counted as Unicode code points
 * (one emoji is one character), not as UTF-16 units; a text is therefore at most 4 * `max` bytes.
 */
export const isOneLine = (s: unknown, max = 200): s is string =>
  typeof s === "string" &&
  s.length >= 1 &&
  s.length <= 2 * max &&
  s.isWellFormed() &&
  [...s].length <= max &&
  s === s.normalize("NFC") &&
  !/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(s) &&
  s === s.trim();

/** A real calendar date, YYYY-MM-DD. */
export const isDate = (s: unknown): s is string => {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s);
};

/** A real UTC instant, YYYY-MM-DDTHH:MM:SSZ, nothing else. */
export const isInstant = (s: unknown): s is string => {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(s)) return false;
  const d = new Date(s);
  return !Number.isNaN(d.getTime()) && d.toISOString().replace(".000Z", "Z") === s;
};

/**
 * An RFC 3339 date-time with a UTC offset, as milliseconds since the epoch, or null. Used for the
 * verifier's own inputs, which are compared as instants, never as text ("...00:00:00.500Z" is after
 * "...00:00:00Z"). Checked field by field (a Date alone would roll 30 February into March).
 *
 * Stricter than RFC 3339 on purpose, so two implementations cannot read one input two ways:
 * - `T` and `Z` are upper case (RFC 3339 allows lower case: refused here);
 * - the offset is `Z` or `+hh:mm` / `-hh:mm`, and `-00:00` (RFC 3339: "offset unknown") is refused;
 * - at most 3 fractional digits (millisecond), so nothing is silently truncated;
 * - a leap second (`:60`), which RFC 3339 allows, is refused: this verifier fails closed on it.
 */
export const rfc3339Ms = (s: unknown): number | null => {
  if (typeof s !== "string") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/.exec(s);
  if (!m) return null;
  const [y, mo, d, h, mi, se] = [m[1], m[2], m[3], m[4], m[5], m[6]].map(Number);
  if (mo < 1 || mo > 12 || h > 23 || mi > 59 || se > 59) return null;
  if (d < 1 || d > new Date(Date.UTC(y, mo, 0)).getUTCDate()) return null;
  if (m[8] === "-00:00") return null;
  if (m[8] !== "Z") {
    const oh = Number(m[8].slice(1, 3));
    const om = Number(m[8].slice(4, 6));
    if (oh > 23 || om > 59) return null;
  }
  const t = Date.parse(s);
  return Number.isNaN(t) ? null : t;
};

/** Standard base64 exactly as `Buffer.toString("base64")` writes it (padded, zero trailing bits): the only spelling accepted. */
export const isCanonicalBase64 = (s: unknown): s is string => typeof s === "string" && Buffer.from(s, "base64").toString("base64") === s;
