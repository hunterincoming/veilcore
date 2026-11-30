// The words the evidence bundle's files share: dates in UTC, network names, the steps to
// date a record on Midnight and Bitcoin (the same, word for word, as verify.html says them:
// verify-core.js midnightSteps and bitcoinSteps; bundle.test.ts compares the two), and
// line wrapping for plain text. Used by README.txt, EXAMINER-SUMMARY.html and
// DECLARATION-TEMPLATE.txt so the three can't say different things.
// SPDX-License-Identifier: Apache-2.0

import { isNumber, isString } from '../json';
import { MAINNET_PINNED, PREPROD_PINNED, type PinnedEntry } from '../../../../api/src/pinned-contracts';

const NETWORK_WORDS: Record<string, string> = {
  mainnet: "Midnight's main network",
  preprod: 'Midnight preprod (a test network)',
  preview: 'Midnight Preview (a test network)',
};
export const networkWords = (n: unknown): string =>
  (isString(n) && NETWORK_WORDS[n]) || `the Midnight network "${String(n)}"`;

/** The explorers verify.html names (verify-core.js EXPLORERS), by network. */
const EXPLORERS: Record<string, string> = {
  mainnet: 'https://midnightexplorer.com/',
  preprod: 'https://preprod.midnightexplorer.com/',
  preview: 'https://preview.midnightexplorer.com/',
};

/** "2026-10-15 11:00 UTC", as verify.html prints it; null for no time. */
export const utcWords = (t: unknown): string | null => {
  if (!isString(t) && !isNumber(t)) return null;
  const d = new Date(t);
  if (Number.isNaN(d.getTime())) return null;
  const i = d.toISOString();
  return `${i.slice(0, 10)} ${i.slice(11, 16)} UTC`;
};

/** A pinned contract as the steps name it (verify-core.js pinnedOn). */
type Pinned = { readonly address: string; readonly kind: 'veilcore' | 'claims'; readonly version: number };

/** The pinned lists the steps are written from: this release's deployments/*.json. */
export type PinnedLists = { readonly mainnet: readonly PinnedEntry[]; readonly preprod: readonly PinnedEntry[] };
const PINNED: PinnedLists = { mainnet: MAINNET_PINNED, preprod: PREPROD_PINNED };

/** One anchor to look up, as verify.html's lookups() reads it from evidence.json. */
export type AnchorLookup = {
  readonly network: string;
  readonly txHash: string;
  readonly contractAddress: string | null;
  readonly blockHeight: number | null;
  readonly anchoredAt: string | null;
  readonly explorer: string | null;
  readonly root: string;
  /**
   * null: no list for this network, or no contract named. Otherwise whether the contract named
   * is one of VeilCore's pinned main contracts there (docs/contract-v2.md 3.1, rule 10).
   */
  readonly onList: boolean | null;
  readonly contractVersion: number | null;
  /** The network's pinned contracts; empty where it has no list. */
  readonly pinned: readonly Pinned[];
  /** The bundle's batch data came only from a backup file (evidence.json registry.source `backup-file`). */
  readonly fromBackupFile?: true;
};

const HEX64 = /^[0-9a-f]{64}$/;
const normAddress = (v: unknown): string | null => {
  if (!isString(v)) return null;
  const a = v.trim().toLowerCase().replace(/^0x/, '');
  return HEX64.test(a) ? a : null;
};

export const anchorLookup = (
  a: Record<string, unknown>,
  root: string,
  lists: PinnedLists = PINNED,
  fromBackupFile = false,
): AnchorLookup | null => {
  if (!isString(a.txHash)) return null;
  const network = isString(a.network) ? a.network : 'unknown';
  const list = network === 'mainnet' ? lists.mainnet : network === 'preprod' ? lists.preprod : null;
  const pinned: Pinned[] | null = list
    ? list.map((e) => ({ address: e.address, kind: e.kind, version: e.version === 'v1' ? 1 : 2 }))
    : null;
  const address = normAddress(a.contractAddress);
  const entry = pinned && address ? (pinned.find((c) => c.address === address && c.kind === 'veilcore') ?? null) : null;
  return {
    network,
    txHash: a.txHash,
    contractAddress: isString(a.contractAddress) ? a.contractAddress : null,
    blockHeight: isNumber(a.blockHeight) ? a.blockHeight : null,
    anchoredAt: isString(a.anchoredAt) ? a.anchoredAt : null,
    explorer: (isString(a.network) && EXPLORERS[a.network]) || null,
    root,
    onList: pinned && address ? entry !== null : null,
    contractVersion: entry ? entry.version : null,
    pinned: pinned ?? [],
    ...(fromBackupFile ? { fromBackupFile: true as const } : {}),
  };
};

const pinnedWords = (a: AnchorLookup): string =>
  a.pinned.map((c) => `${c.address} (version ${c.version}${c.kind === 'claims' ? ', claims' : ''})`).join(', ');

/**
 * The steps to date the record on Midnight: the same steps, in the same words, as
 * verify.html (verify-core.js midnightSteps; bundle.test.ts compares the two), in plain
 * ASCII for any text reader.
 */
export const midnightSteps = (a: AnchorLookup): string[] => {
  const when = utcWords(a.anchoredAt);
  const block = a.blockHeight !== null;
  if (a.onList === false)
    return [
      `Don't use this transaction to date the record. The bundle says it called contract ${a.contractAddress ?? ''}, which is not one of VeilCore's main contracts on ${networkWords(a.network)}.`,
      `Anyone can put a copy of VeilCore's contract at another address, so only VeilCore's own addresses count: ${a.pinned.length ? pinnedWords(a) : 'this page lists none'}. Nothing here dates the record.`,
    ];
  const listed = a.pinned.length ? ` (VeilCore's contracts on ${networkWords(a.network)}: ${pinnedWords(a)})` : '';
  const v2 = a.onList
    ? a.contractVersion === 2
    : a.onList === null && a.pinned.some((c) => c.version === 2 && c.kind === 'veilcore');
  return [
    a.explorer
      ? `Open the Midnight explorer for ${networkWords(a.network)}: ${a.explorer} (type the address in yourself).`
      : `Open a Midnight explorer for ${networkWords(a.network)}.`,
    `Search for transaction ${a.txHash}.` +
      (block || when
        ? ` ${a.fromBackupFile ? "The holder's backup file says" : "VeilCore's registry reported"} it is${block ? ` in block ${a.blockHeight}` : ''}${when ? `${block ? ',' : ''} at ${when}` : ''}; the explorer's own block and time are the ones to rely on.`
        : ''),
    a.onList
      ? `Check that the transaction succeeded and that it called VeilCore contract version ${a.contractVersion}, ${normAddress(a.contractAddress)}, and no other VeilCore contract${listed}. Note its block and time: that time is the date.`
      : a.pinned.length
        ? `Check that the transaction succeeded and that it called one of VeilCore's main contracts and no other VeilCore contract${listed}. The bundle doesn't name the contract, so note which one it called: the date is that contract's. Note its block and time: that time is the date.`
        : `Check that the transaction succeeded and that it called VeilCore's contract ${a.contractAddress ?? "(the bundle doesn't name it)"}. Note its block and time: that time is the date.`,
    // Condition 5 of docs/contract-v2.md 7: how version 2 is described until its public switch.
    ...(v2 && a.network === 'mainnet'
      ? [
          `${a.onList ? '' : 'If it called version 2: '}VeilCore contract version 2 is deployed on mainnet for testing by VeilCore. It is not yet independently reviewed and not for your records.`,
        ]
      : []),
    `Check that it wrote this batch root: ${a.root}. The batch root is one code that stands for every record in the batch; this record's proof leads to it.`,
    `We haven't confirmed that any Midnight explorer shows the batch root: it sits inside the contract's state after the call, not in plain text. If yours doesn't show it, we know of no way to see it without running a command. A technical person can run proof/check-on-midnight.mjs (README.txt, "For technical readers", says how): it asks a Midnight indexer directly, with no VeilCore server involved, though the code it runs is VeilCore's published code. This record's check page on VeilCore's site does the same look-up in your browser, but that page is VeilCore's too.`,
    `If the transaction succeeded, called that contract and wrote that root, this record existed, unchanged, by that transaction's time: whoever had it sealed held this record by then. If any of it doesn't match, nothing here dates the record.`,
  ];
};

/** The Bitcoin stamp's steps, as verify.html says them (verify-core.js bitcoinSteps). */
export const bitcoinSteps = (pending: boolean): string[] => [
  'The batch root was also stamped on Bitcoin with OpenTimestamps. The stamp file is proof/root.bin.ots; the file it stamps is proof/root.bin (the batch root as 32 bytes).',
  'Easiest: on opentimestamps.org, drop in root.bin.ots and then root.bin.',
  'Or with the official OpenTimestamps client, in the proof folder: ots verify root.bin.ots' +
    (pending ? ' (run ots upgrade root.bin.ots first; that needs the internet once).' : '.'),
];

/** How to check the RFC 3161 token, with any standard tool and no VeilCore. */
export const tsaSteps = (t: {
  genTime?: string;
  tsa?: string;
  signer?: string;
  qualified?: { scheme: string; trustedList?: string };
  requestedAfterSeal?: boolean;
  fromBackupFile?: boolean;
  /** More than 24 hours before the checked Bitcoin date (date-rule.ts): not the record's date. */
  conflict?: boolean;
}): string[] => [
  `The batch root was also stamped by a Time Stamping Authority${t.tsa ? ` (${oneLine(t.tsa)}, as ${t.fromBackupFile ? "the holder's backup file says" : "VeilCore's registry reported it"})` : ''}${t.signer ? `; the token names its signer as ${oneLine(t.signer)}` : ''}. The token is proof/root.tst; the file it stamps is proof/root.bin. It states the time ${t.genTime ?? '(not read)'}${t.conflict ? ", more than 24 hours before the Bitcoin date: see CONFLICT above. That time is not the record's date, and the token doesn't show the batch root existed by then." : ': it shows the batch root existed by that time, and nothing earlier.'}${t.requestedAfterSeal ? ' This token was asked for after the batch was sealed, so its time is later than the sealing.' : ''}`,
  "With OpenSSL, in the proof folder: openssl ts -verify -data root.bin -in root.tst -token_in -CAfile <the authority's certificate chain>. It must print Verification: OK. Get the chain from the authority's own website, not from VeilCore.",
  t.qualified
    ? `VeilCore's registry stated this authority is qualified under ${oneLine(t.qualified.scheme)}${t.qualified.trustedList ? ` (${oneLine(t.qualified.trustedList)})` : ''}. Check the trusted list for ${oneLine(t.qualified.scheme)} yourself, for the date of the token.`
    : 'VeilCore does not state this authority is qualified: its date counts as any signed timestamp does, without the legal presumption a qualified one carries in some countries.',
];

/**
 * Text someone else typed (a plant's name, a signer's name, a lab's notes), made safe to put
 * on one line of README.txt, the examiner summary or the declaration (round 2 of the 15 Oct
 * review): every control or format character (line breaks, tabs, direction marks such as
 * U+202E, zero-width characters) and line or paragraph separator becomes a space, and runs
 * of spaces one. A line break in a lab's notes used to start a paragraph of its own in the
 * declaration, and a direction mark reversed the text after it.
 */
export const oneLine = (v: unknown): string =>
  String(v)
    .replace(/[\p{Cc}\p{Cf}\u2028\u2029]+/gu, ' ')
    .replace(/ {2,}/g, ' ')
    .trim();

export const wrap = (text: string, width = 78): string =>
  text
    .split('\n')
    .map((line) => {
      if (line.length <= width) return line;
      const indent = /^\s*(- |\d+\. |[a-z]\. )?/.exec(line)?.[0].replace(/[^ ]/g, ' ') ?? '';
      // The line's own leading spaces stay on its first line (an indented step keeps its indent).
      const lead = /^ */.exec(line)?.[0] ?? '';
      const words = line.slice(lead.length).split(' ');
      const lines: string[] = [];
      let cur = lead;
      for (const w of words) {
        if (cur.trim() && (cur + ' ' + w).length > width) {
          lines.push(cur);
          cur = indent + w;
        } else cur = cur.trim() ? `${cur} ${w}` : `${cur}${w}`;
      }
      if (cur) lines.push(cur);
      return lines.join('\n');
    })
    .join('\n');

/**
 * What the sealed fields describe: 'animal' for a record sealed under the animal profile
 * (veilcore/animal-profile.ts), 'strain' under the strain profile (strain-profile.ts), else
 * 'plant'. The bundle's files say "this animal" or "this strain" where a plant's say "this
 * plant"; nothing else about them changes.
 */
export type Subject = 'plant' | 'animal' | 'strain' | 'document';
export const subjectOf = (fields: unknown): Subject => {
  const profile =
    typeof fields === 'object' && fields !== null ? (fields as Record<string, unknown>).profile : undefined;
  return profile === 'veilcore/profile/animal-individual/v1'
    ? 'animal'
    : profile === 'veilcore/profile/strain/v1'
      ? 'strain'
      : profile === 'veilcore/profile/document/v1'
        ? 'document'
        : 'plant';
};

/** The record's name as sealed: a plant's name, an animal's name or individual ID, a document's title; else ''. */
export const sealedNameOf = (fields: unknown): string => {
  if (typeof fields !== 'object' || fields === null) return '';
  const f = fields as Record<string, unknown>;
  for (const k of ['strainName', 'name', 'individualId', 'designation', 'title'])
    if (isString(f[k]) && f[k]) return f[k];
  return '';
};

/**
 * Said wherever a bundle was made straight from a backup file (source `backup-file`, stamps.ts
 * evidenceFromFile): README.txt, EXAMINER-SUMMARY.html, evidence.json and verify.html.
 */
export const UNCONFIRMED_WORDS =
  'The batch root, the proof that leads to it and its stamps come from the holder’s backup file and are not confirmed with VeilCore’s registry. Check the batch root yourself (on Midnight, or with its Bitcoin stamp or timestamp token) before relying on any date in this bundle.';

/**
 * Said wherever a backup file gives more than one root for a record (evidence.json
 * registry.fileRoots): README.txt, EXAMINER-SUMMARY.html and verify.html.
 */
export const DISAGREE_WORDS =
  'The holder’s backup file gives more than one batch root for this record (VeilCore’s registry gave a second one later, which should never happen). Each is in this bundle in its own folder (proof/backup-file-*), none ranked first. Check each one yourself (on Midnight, or with its Bitcoin stamp or timestamp token); rely only on a root that a check you make yourself dates.';

/**
 * Said wherever a backup file names more than one Midnight transaction for the same batch root
 * (evidence.json registry.fileRoots, otherTransaction; review 10 of PR #233, blocker 3), before
 * the list of each folder's transaction: README.txt, EXAMINER-SUMMARY.html,
 * DECLARATION-TEMPLATE.txt and verify.html.
 */
export const TWO_TX_WORDS =
  'VeilCore’s registry gave two different date records for the same batch root, which should never happen: the holder’s backup file names more than one Midnight transaction for it. Each is in this bundle in its own folder (proof/backup-file-*), none ranked first, and this bundle does not say which is genuine. Look up each one, with the steps for its folder; rely only on one that you check yourself wrote this batch root.';

/** Who said where the batch root was recorded: VeilCore's registry, or only the holder's backup file. */
export const reporterWords = (source: string): string =>
  source === 'backup-file' ? 'the holder’s backup file' : 'VeilCore’s registry';
