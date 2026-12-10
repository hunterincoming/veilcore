// Checking an Argentine firma digital in a PDF, in the browser, with no VeilCore key and no
// network (Ley 25.506 arts. 2, 7-9; Decreto 182/2019; docs/firma-digital.md).
//
// What a check establishes, when it passes:
//   1. The signature matches the signed bytes: the document's signed part is unchanged since it
//      was signed (and `whole` says whether that part is the whole file).
//   2. The signer's certificate chains, signature by signature, to one of the two pinned AC Raíz
//      certificates (ac-raiz.ts), through certificates marked as certifiers.
//   3. Every certificate in that chain was valid at the signing time: a trusted timestamp's time
//      when the file carries one that also chains to AC Raíz, otherwise the time the signer's own
//      computer wrote (signingTime), otherwise the time of this check. Which one is said.
//   4. Revocation, only when the file carries a revocation list (CRL) for the signer's
//      certificate signed by its certifier: then whether it was listed as revoked, and the
//      list's date. Without one, revocation is NOT checked, and the result says so.
// What it never establishes: that the person may sign for the lab or company named, that the
// content is true, or revocation without a CRL in the file (an OCSP answer is noted, not read).
// A signature that checks but doesn't chain to AC Raíz is firma electrónica, not firma digital
// (art. 5): the name is then only what its certificate says.
// SPDX-License-Identifier: Apache-2.0

import { DerError, eq, hex, top } from './der';
import { CMS_OIDS, parseSignedData, readTstInfo, type SignedData } from './cms';
import { findSignatures, isPdf, type PdfSignature } from './pdf';
import {
  KU,
  OIDS,
  Unsupported,
  attr,
  digestOf,
  parseCert,
  sha256Hex,
  verifyWith,
  type Certificate,
  type Crl,
  parseCrlNode,
} from './x509';
import { dssRevocationData, laterAdditions, type Added } from './updates';
import { AC_RAIZ_ROOTS, LICENSED_INTERMEDIATES, type PinnedCert } from './ac-raiz';
import { FORMER_CERTIFIERS, LICENSED_CERTIFIERS } from './certifiers';

export type Revocation =
  | { readonly kind: 'not-checked'; readonly ocsp: boolean }
  | { readonly kind: 'good'; readonly crlDate: string }
  /** The only usable list in the file is older than the signing time: it says nothing about then. */
  | { readonly kind: 'stale'; readonly crlDate: string }
  /**
   * A list in the file, signed by the certifier, has it revoked. Any such list counts, even a
   * delta or partial one, or an older one than another that leaves it out: a certifier's own
   * signed word that a certificate is revoked is never outweighed by a list that doesn't say so.
   */
  | { readonly kind: 'revoked'; readonly at: string; readonly crlDate: string };

export type FirmaStatus =
  /** Firma digital: chained to AC Raíz, valid at the signing time, not revoked by then (as far as checked). */
  | 'digital'
  /** The signature matches, but it is not firma digital (see `reason`). */
  | 'electronic'
  /** The signature does not match the signed bytes: changed after signing, or damaged. */
  | 'broken'
  /** A kind or algorithm this site doesn't check (SHA-1, an old Adobe format, ...). */
  | 'unsupported'
  /** Not readable as a signature. */
  | 'unreadable'
  /** A document timestamp (ETSI.RFC3161), not a person's signature: not checked here. */
  | 'doc-timestamp';

/**
 * Why a signature that matches is not firma digital:
 *   no-chain         its certificate doesn't lead to AC Raíz;
 *   key-usage        its certificate isn't one for signing documents (a certifier's, a time
 *                    stamp's, or one whose key usage leaves signing out);
 *   restricted       its certificate (or one above it) has a critical extension this code can't read;
 *   not-valid-then   its certificate wasn't valid at the signing time;
 *   expired-untimed  only the signer's own clock dates the signature, and the certificate has
 *                    expired since: nothing shows it was signed while the certificate was valid;
 *   revoked          the certifier's list in the file has it revoked, before a trusted signing
 *                    time, or at any date when only the signer's clock dates the signature.
 */
export type NotDigitalReason =
  | 'no-chain'
  | 'key-usage'
  | 'restricted'
  | 'not-valid-then'
  | 'expired-untimed'
  | 'revoked';

export type FirmaResult = {
  readonly status: FirmaStatus;
  readonly reason?: NotDigitalReason;
  /** Technical detail, English: for "Details and limits". */
  readonly problem?: string;
  /** Whether the signed bytes are the whole file (nothing added after signing). */
  readonly whole: boolean;
  /**
   * When not whole: everything added after the signed part was proved to be only signatures,
   * document timestamps or revocation data (long-term validation), with no change to pages,
   * annotations or form values (updates.ts). Undefined when that couldn't be proved.
   */
  readonly laterOnly?: true;
  /**
   * Where the signed bytes end: the version that was signed is the file up to here
   * (updates.ts signedVersion). The signature's check is of that version.
   */
  readonly signedEnd?: number;
  /** When not whole and `laterOnly`: what the later updates were proved to add. */
  readonly added?: readonly Added[];
  /** The signer as its certificate names them. */
  readonly signer?: {
    readonly name?: string;
    /** "CUIL 20123456789" or "CUIT …", as written in the certificate's serialNumber. */
    readonly id?: string;
    readonly org?: string;
  };
  /** SHA-256 of the signer's certificate, hex. */
  readonly certSha256?: string;
  /** Who issued the signer's certificate, by the name people know it by when it is a licensed certifier. */
  readonly issuer?: string;
  /** Whether that certifier is on the licensed list (ac-raiz.ts), for a firma digital. */
  readonly certifierListed?: boolean;
  /** Which AC Raíz certificate the chain ends at. */
  readonly root?: string;
  /** The time the signer's computer wrote, ISO 8601. Not verified by anyone. */
  readonly signingTime?: string;
  /**
   * A timestamp in the signature, checked: its time, who made it, and whether it chains to AC
   * Raíz. `revoked`: a list in the file, signed by the time stamp authority's certifier, has its
   * certificate revoked, so it isn't used (traced is then false).
   */
  readonly timestamp?: {
    readonly time: string;
    readonly tsa: string;
    readonly traced: boolean;
    readonly revoked?: boolean;
  };
  /** The time validity was checked at, and which it was. */
  readonly checkedAt?: { readonly time: string; readonly from: 'timestamp' | 'signer-clock' | 'now' };
  readonly revocation?: Revocation;
};

export type PdfCheck = { readonly pdf: boolean; readonly signatures: readonly FirmaResult[] };

export type Trust = {
  /** Trust anchors: a chain must end at one of these. */
  readonly roots: readonly { readonly name: string; readonly der: Uint8Array }[];
  /** Certificates that may complete a chain. Never trusted on their own. */
  readonly helpers: readonly Uint8Array[];
  /** Certifiers counted as licensed besides LICENSED_CERTIFIERS, by CUIT (test builds only). */
  readonly listed?: Readonly<Record<string, string>>;
};

const fromB64 = (s: string): Uint8Array => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/** The pinned certificates, each checked against its pinned SHA-256: one that doesn't match is left out. */
const pinned = async (list: readonly PinnedCert[]) => {
  const out: { name: string; der: Uint8Array }[] = [];
  for (const p of list) {
    const der = fromB64(p.der);
    if ((await sha256Hex(der)) === p.sha256) out.push({ name: p.name, der });
  }
  return out;
};

/**
 * Only in the end-to-end build (package.json e2e:build sets VITE_E2E_FIXTURES=1): a made-up root
 * and certifier the browser test puts in this browser, so the firma digital path can be walked
 * (e2e/firma-digital.spec.ts). The condition is a constant in every other build, so this is not in
 * the site's code at all, the way instant-stamp.ts handles the test's own time stamp authority.
 */
const e2eTrust = (): { roots: { name: string; der: Uint8Array }[]; listed: Record<string, string> } => {
  if (import.meta.env.VITE_E2E_FIXTURES !== '1') return { roots: [], listed: {} };
  try {
    const v = JSON.parse(localStorage.getItem('veilcore.e2e.firma-root') ?? 'null') as {
      root?: unknown;
      cuit?: unknown;
      name?: unknown;
    } | null;
    if (!v || typeof v.root !== 'string' || typeof v.cuit !== 'string' || typeof v.name !== 'string')
      return { roots: [], listed: {} };
    return { roots: [{ name: 'E2E TEST ROOT', der: fromB64(v.root) }], listed: { [v.cuit]: v.name } };
  } catch {
    return { roots: [], listed: {} };
  }
};

let productionTrust: Promise<Trust> | undefined;
/** AC Raíz 2007 and 2016, and the licensed certifiers' certificates as helpers. Nothing else. */
export const acRaizTrust = (): Promise<Trust> =>
  (productionTrust ??= (async () => {
    const e2e = e2eTrust();
    return {
      roots: [...(await pinned(AC_RAIZ_ROOTS)), ...e2e.roots],
      helpers: (await pinned(LICENSED_INTERMEDIATES)).map((p) => p.der),
      ...(Object.keys(e2e.listed).length ? { listed: e2e.listed } : {}),
    };
  })());

// ---- the chain ------------------------------------------------------------------------------

type Pool = { readonly cert: Certificate; readonly sha: string; readonly root?: string; readonly helper: boolean };

const within = (c: Certificate, at: string) =>
  Date.parse(c.notBefore) <= Date.parse(at) && Date.parse(at) <= Date.parse(c.notAfter);

const MAX_PATH = 5;

/** The only certificates whose signature may be SHA-1: the licensed certifiers' own, pinned here. */
const SHA1_OK: ReadonlySet<string> = new Set(LICENSED_INTERMEDIATES.map((p) => p.sha256));

/**
 * A path from `leaf` to a trust anchor, each link's signature checked; undefined if none.
 * SHA-1 is accepted only on a certificate pinned here as a licensed certifier's (AC Raíz 2007
 * signed those with SHA-1), never on anything a file brings.
 */
const chain = async (
  leaf: Certificate,
  pool: readonly Pool[],
): Promise<{ readonly path: readonly Pool[]; readonly root: string } | undefined> => {
  const walk = async (
    cur: Certificate,
    curSha: string,
    path: Pool[],
  ): Promise<{ path: Pool[]; root: string } | undefined> => {
    if (path.length > MAX_PATH) return undefined;
    for (const cand of pool) {
      if (!eq(cand.cert.subjectDer, cur.issuerDer)) continue;
      if (path.some((p) => p.sha === cand.sha) || cand.sha === curSha) continue;
      if (cur.aki && cand.cert.ski && !eq(cur.aki, cand.cert.ski)) continue;
      // A certifier: marked as one, and allowed to sign certificates.
      if (cand.cert.ca !== true) continue;
      if (cand.cert.keyUsage !== undefined && !(cand.cert.keyUsage & KU.keyCertSign)) continue;
      // Its path length: how many certifiers may stand between it and the signer (all of AC Raíz's
      // licensed certifiers say 0). And nothing critical it can't be checked against.
      if (cand.cert.pathLen !== undefined && path.length > cand.cert.pathLen) continue;
      if (cand.cert.unknownCritical) continue;
      let ok = false;
      try {
        ok = await verifyWith(cand.cert, cur.sigAlg, cur.signature, cur.tbs, { allowSha1: SHA1_OK.has(curSha) });
      } catch {
        ok = false;
      }
      if (!ok) continue;
      if (cand.root) return { path: [...path, cand], root: cand.root };
      const deeper = await walk(cand.cert, cand.sha, [...path, cand]);
      if (deeper) return deeper;
    }
    return undefined;
  };
  return walk(leaf, await sha256Hex(leaf.der), []);
};

const poolOf = async (trust: Trust, fromFile: readonly Certificate[]): Promise<Pool[]> => {
  const out: Pool[] = [];
  const add = async (cert: Certificate, extra: { root?: string; helper: boolean }) => {
    const sha = await sha256Hex(cert.der);
    const known = out.find((p) => p.sha === sha);
    if (known) {
      // A root or pinned helper the file also carries counts as pinned, never the other way round.
      if (extra.root || extra.helper) out[out.indexOf(known)] = { cert, sha, ...extra };
      return;
    }
    out.push({ cert, sha, ...extra });
  };
  for (const r of trust.roots) await add(parseCert(r.der), { root: r.name, helper: false });
  for (const h of trust.helpers) await add(parseCert(h), { helper: true });
  for (const c of fromFile) await add(c, { helper: false });
  return out;
};

// ---- names ----------------------------------------------------------------------------------

const CUIT = /\b(?:CUIT|CUIL)\s*(\d{11})\b/;

/** The licensed certifier a certificate names, by the CUIT in its serialNumber. */
export const certifierOf = (
  c: Certificate,
  extra: Readonly<Record<string, string>> = {},
): { name: string; listed: boolean } => {
  const cuit = CUIT.exec(attr(c.subject, OIDS.serialNumber) ?? '')?.[1];
  if (cuit && LICENSED_CERTIFIERS[cuit]) return { name: LICENSED_CERTIFIERS[cuit], listed: true };
  if (cuit && extra[cuit]) return { name: extra[cuit], listed: true };
  if (cuit && FORMER_CERTIFIERS[cuit]) return { name: FORMER_CERTIFIERS[cuit], listed: false };
  return { name: attr(c.subject, OIDS.cn) ?? attr(c.subject, OIDS.o) ?? '?', listed: false };
};

const signerOf = (c: Certificate) => {
  const name = attr(c.subject, OIDS.cn);
  const id = attr(c.subject, OIDS.serialNumber);
  const org = attr(c.subject, OIDS.o);
  return { ...(name ? { name } : {}), ...(id ? { id } : {}), ...(org ? { org } : {}) };
};

// ---- one signature --------------------------------------------------------------------------

const findSigner = (sd: SignedData): Certificate | undefined => {
  const sid = sd.signer.sid;
  return sd.certs.find((c) =>
    'ski' in sid ? !!c.ski && eq(c.ski, sid.ski) : eq(c.issuerDer, sid.issuerDer) && eq(c.serial, sid.serial),
  );
};

/** Whether the signer's signature in `sd` covers `content` (the signed bytes, in pieces). */
const signatureMatches = async (
  sd: SignedData,
  cert: Certificate,
  content: readonly Uint8Array[],
): Promise<string | undefined> => {
  const s = sd.signer;
  if (s.digest === 'SHA-1') throw new Unsupported('the document digest is SHA-1');
  if (s.signedAttrs) {
    if (!s.messageDigest) return 'the signed attributes carry no message digest';
    if (s.contentType !== sd.eContentType) return 'the content type attribute does not match';
    const d = await digestOf(s.digest, content);
    if (!eq(d, s.messageDigest)) return 'the signed bytes do not match the message digest';
    const ok = await verifyWith(cert, s.sigAlg, s.signature, s.signedAttrs, { digest: s.digest });
    return ok ? undefined : 'the signature does not verify with the signer certificate';
  }
  // No signed attributes (an older adbe.pkcs7.detached): the signature is over the bytes themselves.
  const all = new Uint8Array(content.reduce((a, p) => a + p.length, 0));
  let o = 0;
  for (const p of content) {
    all.set(p, o);
    o += p.length;
  }
  const ok = await verifyWith(cert, s.sigAlg, s.signature, all, { digest: s.digest });
  return ok ? undefined : 'the signature does not verify with the signer certificate';
};

/** A timestamp token over the signature value, checked; undefined if it doesn't check. */
const checkTimestamp = async (
  token: Uint8Array,
  signatureValue: Uint8Array,
  trust: Trust,
  alsoCerts: readonly Certificate[],
  alsoCrls: readonly Crl[],
): Promise<FirmaResult['timestamp'] | undefined> => {
  try {
    const sd = parseSignedData(token);
    if (sd.eContentType !== CMS_OIDS.tstInfo || !sd.eContent) return undefined;
    const tsa = findSigner(sd);
    if (!tsa || !tsa.eku?.includes(OIDS.timeStamping)) return undefined;
    // A time stamp authority's certificate as RFC 3161 2.3 and RFC 5280 4.2 want it: nothing
    // critical this code can't read, not a certifier's, and a key usage that allows signing.
    if (tsa.unknownCritical || tsa.ca === true) return undefined;
    if (tsa.keyUsage !== undefined && !(tsa.keyUsage & (KU.digitalSignature | KU.nonRepudiation))) return undefined;
    if (await signatureMatches(sd, tsa, [sd.eContent])) return undefined;
    const tst = readTstInfo(sd.eContent);
    if (tst.hash === 'SHA-1') return undefined;
    if (!eq(await digestOf(tst.hash, [signatureValue]), tst.imprint)) return undefined;
    if (!within(tsa, tst.genTime)) return undefined;
    const pool = await poolOf(trust, [...sd.certs, ...alsoCerts]);
    const c = await chain(tsa, pool);
    const name = attr(tsa.subject, OIDS.cn) ?? attr(tsa.subject, OIDS.o) ?? '?';
    // Revoked on a list its certifier signed, at any date: a revoked authority's key may have
    // been used to write any time at all, and nothing here reads why it was revoked.
    if (c && (await revokedOn([...sd.crls, ...alsoCrls], tsa, c.path[0].cert)))
      return { time: tst.genTime, tsa: name, traced: false, revoked: true };
    const traced = !!c && c.path.every((p) => within(p.cert, tst.genTime));
    return { time: tst.genTime, tsa: name, traced };
  } catch {
    return undefined;
  }
};

/** Whether a list's signature checks with `issuer`'s key. */
const signedBy = async (crl: Crl, issuer: Certificate): Promise<boolean> => {
  try {
    return await verifyWith(issuer, crl.sigAlg, crl.signature, crl.tbs);
  } catch {
    return false;
  }
};

/**
 * The earliest revocation of `cert` on any list in `crls` signed by its certifier `issuer`: whole,
 * delta or partial, newest or not, whether or not the certifier's key usage names list signing.
 * Only a list that leaves a certificate out is held to those rules (revocationOf); one that
 * lists it revoked is the certifier's own signed word, and it counts.
 */
const revokedOn = async (
  crls: readonly Crl[],
  cert: Certificate,
  issuer: Certificate,
): Promise<{ at: string; crlDate: string } | undefined> => {
  let first: { at: string; crlDate: string } | undefined;
  for (const crl of crls) {
    if (!eq(crl.issuerDer, cert.issuerDer)) continue;
    const at = crl.revoked.get(hex(cert.serial));
    if (!at || (first && Date.parse(first.at) <= Date.parse(at))) continue;
    if (await signedBy(crl, issuer)) first = { at, crlDate: crl.thisUpdate };
  }
  return first;
};

/**
 * The signer's status from the lists the file carries from its certifier. Revoked on any list
 * the certifier signed (revokedOn) is revoked. Otherwise the newest usable list says "not
 * revoked": signed by that certifier, which may sign lists (cRLSign), and whole (not a delta or
 * partial list). A list older than `at` (the signing time) says nothing about then: 'stale'.
 */
const revocationOf = async (
  { crls, ocsp }: RevocationData,
  leaf: Certificate,
  issuer: Certificate,
  at: string,
): Promise<Revocation> => {
  const revoked = await revokedOn(crls, leaf, issuer);
  if (revoked) return { kind: 'revoked', ...revoked };
  let best: { date: string } | undefined;
  if (issuer.keyUsage !== undefined && !(issuer.keyUsage & KU.cRLSign)) return { kind: 'not-checked', ocsp };
  for (const crl of crls) {
    if (!eq(crl.issuerDer, leaf.issuerDer) || crl.unusable) continue;
    if (best && Date.parse(best.date) >= Date.parse(crl.thisUpdate)) continue;
    if (await signedBy(crl, issuer)) best = { date: crl.thisUpdate };
  }
  if (!best) return { kind: 'not-checked', ocsp };
  if (Date.parse(best.date) < Date.parse(at)) return { kind: 'stale', crlDate: best.date };
  return { kind: 'good', crlDate: best.date };
};

/** Revocation data for one signature: lists (in the signature and in the file's /DSS) and whether an OCSP answer is there. */
type RevocationData = { readonly crls: readonly Crl[]; readonly ocsp: boolean };

/** Lists in DER this reader can parse; any other is skipped, as in the signature (cms.ts). */
const crlsOfDer = (ders: readonly Uint8Array[]): Crl[] =>
  ders.flatMap((d) => {
    try {
      return [parseCrlNode(top(d))];
    } catch {
      return [];
    }
  });

const checkOne = async (
  pdf: Uint8Array,
  sig: PdfSignature,
  trust: Trust,
  now: string,
  dss: { readonly crls: readonly Crl[]; readonly ocsp: number },
): Promise<FirmaResult> => {
  const signedEnd = sig.ranges[1][0] + sig.ranges[1][1];
  const later = sig.whole ? undefined : laterAdditions(pdf, signedEnd);
  const base = {
    whole: sig.whole,
    signedEnd,
    ...(later?.proved ? { laterOnly: true as const, added: later.added } : {}),
  };
  let sd: SignedData;
  try {
    sd = parseSignedData(sig.cms, { padded: true });
  } catch (e) {
    return { ...base, status: 'unreadable', problem: e instanceof Error ? e.message : String(e) };
  }
  if (sd.eContentType === CMS_OIDS.tstInfo || sig.subFilter === 'ETSI.RFC3161')
    return { ...base, status: 'doc-timestamp' };
  if (sd.eContent || sig.subFilter === 'adbe.pkcs7.sha1')
    return { ...base, status: 'unsupported', problem: 'adbe.pkcs7.sha1 (the signed content is a SHA-1 digest)' };
  const cert = findSigner(sd);
  if (!cert) return { ...base, status: 'unreadable', problem: 'the signer certificate is not in the file' };
  const certSha256 = await sha256Hex(cert.der);
  const signer = signerOf(cert);
  const signingTime = sd.signer.signingTime;
  const content = sig.ranges.map(([s, l]) => pdf.subarray(s, s + l));
  try {
    const bad = await signatureMatches(sd, cert, content);
    if (bad) return { ...base, status: 'broken', problem: bad, signer, certSha256 };
  } catch (e) {
    if (e instanceof Unsupported) return { ...base, status: 'unsupported', problem: e.message, signer, certSha256 };
    if (e instanceof DerError) return { ...base, status: 'unreadable', problem: e.message, signer, certSha256 };
    return { ...base, status: 'broken', problem: e instanceof Error ? e.message : String(e), signer, certSha256 };
  }
  // The time validity is judged at: a trusted timestamp's, else the signer's clock, else now.
  let timestamp: FirmaResult['timestamp'];
  for (const t of sd.signer.timestamps) {
    timestamp = await checkTimestamp(t, sd.signer.signature, trust, sd.certs, [...sd.crls, ...dss.crls]);
    if (timestamp) break;
  }
  // Lists in the signature and in the file's /DSS (long-term validation) count alike: each is
  // only used once its signature checks with the certifier's key, wherever it sits in the file.
  const revData: RevocationData = { crls: [...sd.crls, ...dss.crls], ocsp: sd.ocspCount > 0 || dss.ocsp > 0 };
  const checkedAt: NonNullable<FirmaResult['checkedAt']> = timestamp?.traced
    ? { time: timestamp.time, from: 'timestamp' }
    : signingTime
      ? { time: signingTime, from: 'signer-clock' }
      : { time: now, from: 'now' };
  const common = {
    ...base,
    signer,
    certSha256,
    ...(signingTime ? { signingTime } : {}),
    ...(timestamp ? { timestamp } : {}),
    checkedAt,
  };
  const pool = await poolOf(trust, sd.certs);
  const found = await chain(cert, pool);
  if (!found) {
    return {
      ...common,
      status: 'electronic',
      reason: 'no-chain',
      issuer: attr(cert.issuer, OIDS.cn) ?? attr(cert.issuer, OIDS.o) ?? '?',
      revocation: { kind: 'not-checked', ocsp: revData.ocsp },
    };
  }
  const certifier = certifierOf(found.path[0].cert, trust.listed);
  const revocation = await revocationOf(revData, cert, found.path[0].cert, checkedAt.time);
  const chained = {
    ...common,
    issuer: certifier.name,
    certifierListed: certifier.listed,
    root: found.root,
    revocation,
  };
  const path = [cert, ...found.path.map((p) => p.cert)];
  // Only a timestamp that leads to AC Raíz dates the signature; the signer's own clock can be set
  // to any day. Without one, the certificate must still be valid today, and any revocation counts.
  const trusted = checkedAt.from === 'timestamp';
  if (cert.unknownCritical) return { ...chained, status: 'electronic', reason: 'restricted' };
  if (!signsDocuments(cert)) return { ...chained, status: 'electronic', reason: 'key-usage' };
  if (!path.every((c) => within(c, checkedAt.time)))
    return { ...chained, status: 'electronic', reason: 'not-valid-then' };
  if (!trusted && !path.every((c) => within(c, now)))
    return { ...chained, status: 'electronic', reason: 'expired-untimed' };
  if (revocation.kind === 'revoked' && (!trusted || Date.parse(revocation.at) <= Date.parse(checkedAt.time)))
    return { ...chained, status: 'electronic', reason: 'revoked' };
  return { ...chained, status: 'digital' };
};

/** Purposes a signer's certificate may name for signing a document (when it names any). */
const SIGNING_PURPOSES = new Set([
  '2.5.29.37.0', // any purpose
  '1.3.6.1.5.5.7.3.4', // email protection (S/MIME): what most firma digital certificates name
  '1.3.6.1.5.5.7.3.2', // client authentication, which Argentine tokens commonly carry
  '1.3.6.1.5.5.7.3.36', // document signing (RFC 9336)
  '1.3.6.1.4.1.311.10.3.12', // Microsoft document signing
  '1.2.840.113583.1.1.5', // Adobe authentic documents
]);

/** A person's signing certificate: not a certifier's, allowed to sign, not limited to other purposes. */
const signsDocuments = (c: Certificate): boolean =>
  c.ca !== true &&
  (c.keyUsage === undefined || !!(c.keyUsage & (KU.digitalSignature | KU.nonRepudiation))) &&
  (c.eku === undefined || c.eku.some((p) => SIGNING_PURPOSES.has(p)));

/** Which trust anchor a certificate chains to (each link's signature checked), or undefined. */
export const chainRootOf = async (der: Uint8Array, trust: Trust): Promise<string | undefined> =>
  (await chain(parseCert(der), await poolOf(trust, [])))?.root;

/** Every signature in a PDF, checked against `trust` (tests pass their own; the site passes none). */
export const checkPdfWith = async (
  pdf: Uint8Array,
  trust: Trust,
  now = new Date().toISOString(),
): Promise<PdfCheck> => {
  if (!isPdf(pdf)) return { pdf: false, signatures: [] };
  const out: FirmaResult[] = [];
  const sigs = findSignatures(pdf);
  const dssData = sigs.length ? await dssRevocationData(pdf) : { crls: [], ocsp: 0 };
  const dss = { crls: crlsOfDer(dssData.crls), ocsp: dssData.ocsp };
  for (const sig of sigs) out.push(await checkOne(pdf, sig, trust, now, dss));
  return { pdf: true, signatures: out };
};

/** Every signature in a PDF, checked against AC Raíz 2007 and 2016 and nothing else. */
export const checkPdf = async (pdf: Uint8Array): Promise<PdfCheck> => checkPdfWith(pdf, await acRaizTrust());

/** The signatures worth sealing and showing as a signer: firma digital, then firma electrónica. */
export const signerResults = (c: PdfCheck): FirmaResult[] =>
  c.signatures.filter((s) => s.status === 'digital' || s.status === 'electronic');
