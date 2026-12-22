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

/** A one-line text as the lab-result format means it: 1 to `max` characters, NFC, no control or format character, no white space at either end. */
export const isOneLine = (s: unknown, max = 200): s is string =>
  typeof s === "string" &&
  s.length >= 1 &&
  s.length <= max &&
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
