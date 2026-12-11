// What a signature check found, sealed with the document (docs/firma-digital.md).
//
// Why the notes. A document record's sealed fields are fixed by its profile (SPEC 11.11,
// document-profile.ts): a new field would change how every document hashes, here, in the
// registry and in the SDKs. The notes are already sealed, locked and committed, and a grow batch
// already keeps labelled lines there (chain-details.ts). So each signature found in a sealed PDF
// can add one block at the END of the notes, after a blank line, in fixed English whatever the
// screen's language, so every record reads the same and a page can read it back.
//
// Only when the holder ticks it, and it starts unticked (11 Dec 2026; firmaBlocksToSeal): a block
// names a person and carries their CUIL or CUIT, and the notes travel in every check link. Until
// then every signature found was written with no choice. Unticked, nothing about the signature
// is written; whoever has the file can still check it (DocumentParts.tsx FileCompare).
//
//
//   --- Signature check (VeilCore v1) ---
//   File SHA-256: <64 hex, one of the record's files>
//   Result: firma digital
//   Signed by: <the certificate's name>
//   Signer ID: CUIL 20123456789
//   Organisation: <the certificate's organisation, if any>
//   Certificate issued by: AC ONTI
//   Chains to: AC Raíz 2016
//   Certificate SHA-256: <64 hex>
//   Signing time (signer's clock): 2026-11-30T14:02:11Z
//   Timestamp: none
//   Whole file signed: yes
//   Revocation: not checked
//   Checked in the sealer's browser: 2026-12-03T18:00:00Z
//
// A block is only what the sealer says their browser found. Anyone can write notes (the SDK, the
// registry's API, a hand-made record), so a block is never shown as a signature: no page draws
// the firma digital line from it (review of #325, B2). Pages say "the sealer says …, pick the file
// to check it" (DocumentParts.tsx SealedFirmaLines), and the line itself appears only once the
// file has been checked again in the reader's browser (FirmaAgain). The site's own form can't
// make typed notes pose as a block: the marker in anything typed is changed (guardFirmaNotes).
// SPDX-License-Identifier: Apache-2.0

import type { FirmaResult, NotDigitalReason, Revocation } from './verify';
import { DOCUMENT_NOTES_MAX } from '../document-profile';

export const FIRMA_MARKER = '--- Signature check (VeilCore v1) ---';
/** At most this many blocks are sealed in one record (one per signature). */
export const FIRMA_BLOCKS_MAX = 10;

/** A sealed block, read back. */
export type SealedFirma = {
  readonly file: string;
  readonly digital: boolean;
  readonly reason?: NotDigitalReason;
  readonly name?: string;
  readonly id?: string;
  readonly org?: string;
  readonly issuer: string;
  readonly root?: string;
  readonly certSha256: string;
  readonly signingTime?: string;
  readonly timestamp?: { readonly time: string; readonly tsa: string; readonly traced: boolean };
  readonly whole: boolean;
  readonly revocation: Revocation;
  readonly checked: string;
};

const HEX64 = /^[0-9a-f]{64}$/;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;
const REASONS: readonly NotDigitalReason[] = [
  'no-chain',
  'key-usage',
  'restricted',
  'not-valid-then',
  'expired-untimed',
  'revoked',
];

/** One line, no control or invisible characters, at most 200 characters, no leading or trailing space. */
const flat = (s: string | undefined): string =>
  (s ?? '')
    // eslint-disable-next-line no-control-regex -- control characters are what this removes
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200)
    .trim();

const L = {
  file: 'File SHA-256: ',
  result: 'Result: ',
  name: 'Signed by: ',
  id: 'Signer ID: ',
  org: 'Organisation: ',
  issuer: 'Certificate issued by: ',
  root: 'Chains to: ',
  cert: 'Certificate SHA-256: ',
  time: "Signing time (signer's clock): ",
  ts: 'Timestamp: ',
  whole: 'Whole file signed: ',
  rev: 'Revocation: ',
  checked: "Checked in the sealer's browser: ",
} as const;

const revocationLine = (r: Revocation | undefined): string =>
  !r || r.kind === 'not-checked'
    ? r?.ocsp
      ? 'not checked (an OCSP answer is in the file, not read)'
      : 'not checked'
    : r.kind === 'good'
      ? `not revoked, CRL of ${r.crlDate}`
      : r.kind === 'stale'
        ? `not checked, only a CRL of ${r.crlDate}, older than the signing time`
        : `revoked ${r.at}, CRL of ${r.crlDate}`;

const readRevocation = (v: string): Revocation | undefined => {
  if (v === 'not checked') return { kind: 'not-checked', ocsp: false };
  if (v === 'not checked (an OCSP answer is in the file, not read)') return { kind: 'not-checked', ocsp: true };
  let m = /^not revoked, CRL of (\S+)$/.exec(v);
  if (m && ISO.test(m[1])) return { kind: 'good', crlDate: m[1] };
  m = /^not checked, only a CRL of (\S+), older than the signing time$/.exec(v);
  if (m && ISO.test(m[1])) return { kind: 'stale', crlDate: m[1] };
  m = /^revoked (\S+), CRL of (\S+)$/.exec(v);
  if (m && ISO.test(m[1]) && ISO.test(m[2])) return { kind: 'revoked', at: m[1], crlDate: m[2] };
  return undefined;
};

/** The block for one signature (firma digital or firma electrónica only), or undefined for any other. */
export const firmaBlock = (fileSha: string, r: FirmaResult, checked: string): string | undefined => {
  if ((r.status !== 'digital' && r.status !== 'electronic') || !r.certSha256 || !HEX64.test(fileSha)) return undefined;
  const lines = [
    FIRMA_MARKER,
    `${L.file}${fileSha}`,
    `${L.result}${r.status === 'digital' ? 'firma digital' : `firma electrónica, no firma digital (${r.reason ?? 'no-chain'})`}`,
    ...(flat(r.signer?.name) ? [`${L.name}${flat(r.signer?.name)}`] : []),
    ...(flat(r.signer?.id) ? [`${L.id}${flat(r.signer?.id)}`] : []),
    ...(flat(r.signer?.org) ? [`${L.org}${flat(r.signer?.org)}`] : []),
    `${L.issuer}${flat(r.issuer) || '?'}`,
    ...(r.status === 'digital' && r.root ? [`${L.root}${flat(r.root)}`] : []),
    `${L.cert}${r.certSha256}`,
    `${L.time}${r.signingTime ?? 'not stated'}`,
    `${L.ts}${r.timestamp ? `${r.timestamp.time}, ${flat(r.timestamp.tsa).replace(/,/g, ' ')}, ${r.timestamp.traced ? 'traced to AC Raíz' : 'not traced'}` : 'none'}`,
    `${L.whole}${r.whole ? 'yes' : 'no'}`,
    `${L.rev}${revocationLine(r.revocation)}`,
    `${L.checked}${checked}`,
  ];
  return lines.join('\n');
};

/** What a picked file's check found, as far as sealing needs it. */
type CheckedFile = { readonly signatures: readonly FirmaResult[] };

/**
 * The blocks to seal with a record: none unless the holder chose to write the signer's details
 * (`write`, off until ticked). Then one per firma digital or firma electrónica in the record's
 * files, in the files' order.
 */
export const firmaBlocksToSeal = (
  write: boolean,
  files: readonly { readonly sha256: string }[],
  checks: Readonly<Record<string, CheckedFile | undefined>>,
  checked: string,
): string[] =>
  write
    ? files.flatMap((f) =>
        (checks[f.sha256]?.signatures ?? []).flatMap((r) => {
          const b = firmaBlock(f.sha256, r, checked);
          return b ? [b] : [];
        }),
      )
    : [];

/** Whether any of the record's files carries a signature a block could be written for. */
export const hasFirmaToSeal = (
  files: readonly { readonly sha256: string }[],
  checks: Readonly<Record<string, CheckedFile | undefined>>,
): boolean =>
  files.some((f) =>
    (checks[f.sha256]?.signatures ?? []).some((r) => r.status === 'digital' || r.status === 'electronic'),
  );

/** Typed notes can't pose as a block: the marker in them is changed (its dashes become em dashes). */
export const guardFirmaNotes = (notes: string): string =>
  notes.split(FIRMA_MARKER).join(FIRMA_MARKER.replace(/---/g, '—'));

/**
 * The notes to seal: the holder's (guarded), then a blank line and each block. Blocks that would
 * take the notes past what a document may hold are left out (the rest are still sealed).
 */
export const firmaNotes = (notes: string, blocks: readonly string[], max = DOCUMENT_NOTES_MAX): string => {
  let out = guardFirmaNotes(notes).trim();
  for (const b of blocks.slice(0, FIRMA_BLOCKS_MAX)) {
    const next = out ? `${out}\n\n${b}` : b;
    if (Array.from(next).length > max) break;
    out = next;
  }
  return out;
};

/**
 * Whether every block would be sealed: firmaNotes leaves out the ones that don't fit (the notes'
 * limit, or more than FIRMA_BLOCKS_MAX). Asked before sealing, so a holder who ticked the box is
 * told, never left with a record that silently lacks what they chose to write.
 */
export const firmaBlocksFit = (notes: string, blocks: readonly string[], max = DOCUMENT_NOTES_MAX): boolean =>
  blocks.every((b) => firmaNotes(notes, blocks, max).includes(b));

/**
 * Why not every block would be sealed, so the form can say what helps: `notes` (the typed notes
 * leave no room: shorter notes do), `count` (more signatures than a record holds, and fewer files
 * would do: some file with signatures has no more than FIRMA_BLOCKS_MAX), `count-one-file` (one
 * file has more than that: only unticking does) or `count-each-file` (several files, each with
 * more than that: fewer files never help, only unticking does). Shorter notes never help with
 * too many signatures, so that is asked first. Undefined: all fit.
 */
export type FirmaNoFit = 'notes' | 'count' | 'count-one-file' | 'count-each-file';
export const firmaBlocksNoFit = (
  notes: string,
  blocks: readonly string[],
  max = DOCUMENT_NOTES_MAX,
): FirmaNoFit | undefined => {
  if (blocks.length > FIRMA_BLOCKS_MAX) {
    // Blocks per file (a block's second line names its file).
    const perFile = new Map<string, number>();
    for (const b of blocks) {
      const file = b.split('\n')[1];
      perFile.set(file, (perFile.get(file) ?? 0) + 1);
    }
    if ([...perFile.values()].some((n) => n <= FIRMA_BLOCKS_MAX)) return 'count';
    return perFile.size > 1 ? 'count-each-file' : 'count-one-file';
  }
  return firmaBlocksFit(notes, blocks, max) ? undefined : 'notes';
};

const parseBlock = (lines: readonly string[]): SealedFirma | undefined => {
  const at = (i: number, label: string): string | undefined =>
    lines[i]?.startsWith(label) ? lines[i].slice(label.length) : undefined;
  let i = 1;
  const file = at(i++, L.file);
  const result = at(i++, L.result);
  if (!file || !HEX64.test(file) || !result) return undefined;
  let digital: boolean;
  let reason: NotDigitalReason | undefined;
  if (result === 'firma digital') digital = true;
  else {
    const m = /^firma electrónica, no firma digital \(([a-z-]+)\)$/.exec(result);
    reason = REASONS.find((x) => x === m?.[1]);
    if (!reason) return undefined;
    digital = false;
  }
  const name = at(i, L.name);
  if (name !== undefined) i++;
  const id = at(i, L.id);
  if (id !== undefined) i++;
  const org = at(i, L.org);
  if (org !== undefined) i++;
  const issuer = at(i++, L.issuer);
  const root = at(i, L.root);
  if (root !== undefined) i++;
  const cert = at(i++, L.cert);
  const time = at(i++, L.time);
  const ts = at(i++, L.ts);
  const whole = at(i++, L.whole);
  const rev = at(i++, L.rev);
  const checked = at(i++, L.checked);
  if (i !== lines.length || !issuer || !cert || !HEX64.test(cert) || time === undefined || ts === undefined)
    return undefined;
  if ((whole !== 'yes' && whole !== 'no') || !rev || !checked || !ISO.test(checked)) return undefined;
  if (time !== 'not stated' && !ISO.test(time)) return undefined;
  if (digital !== (root !== undefined)) return undefined;
  const revocation = readRevocation(rev);
  if (!revocation) return undefined;
  let timestamp: SealedFirma['timestamp'];
  if (ts !== 'none') {
    const m = /^(\S+), ([^,]+), (traced to AC Raíz|not traced)$/.exec(ts);
    if (!m || !ISO.test(m[1])) return undefined;
    timestamp = { time: m[1], tsa: m[2], traced: m[3] === 'traced to AC Raíz' };
  }
  return {
    file,
    digital,
    ...(reason ? { reason } : {}),
    ...(name ? { name } : {}),
    ...(id ? { id } : {}),
    ...(org ? { org } : {}),
    issuer,
    ...(root ? { root } : {}),
    certSha256: cert,
    ...(time !== 'not stated' ? { signingTime: time } : {}),
    ...(timestamp ? { timestamp } : {}),
    whole: whole === 'yes',
    revocation,
    checked,
  };
};

/**
 * The blocks at the end of the notes, and the notes before them. Only whole, well-formed blocks
 * that end the notes count; anything else is left in the notes as the holder's own text.
 */
export const parseFirmaNotes = (notes: unknown): { readonly blocks: readonly SealedFirma[]; readonly rest: string } => {
  if (typeof notes !== 'string' || !notes.includes(FIRMA_MARKER))
    return { blocks: [], rest: typeof notes === 'string' ? notes : '' };
  const parts = notes.split('\n\n');
  const blocks: SealedFirma[] = [];
  let k = parts.length;
  while (k > 0 && blocks.length < FIRMA_BLOCKS_MAX) {
    const lines = parts[k - 1].split('\n');
    if (lines[0] !== FIRMA_MARKER) break;
    const b = parseBlock(lines);
    if (!b) break;
    blocks.unshift(b);
    k--;
  }
  return { blocks, rest: parts.slice(0, k).join('\n\n').trim() };
};

/** Whether a fresh check of a file agrees with what was sealed for it. */
export const sameAsSealed = (sealed: SealedFirma, now: FirmaResult): boolean =>
  sealed.certSha256 === now.certSha256 &&
  sealed.digital === (now.status === 'digital') &&
  (sealed.name ?? '') === flat(now.signer?.name) &&
  (sealed.id ?? '') === flat(now.signer?.id);
