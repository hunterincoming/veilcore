// Types for core.mjs, so the operator tool (bboard-cli/src/launcher/committee.ts) can import it.
// SPDX-License-Identifier: Apache-2.0
// Ledger 9 types: `ledger-v9-committee` is @midnightntwrk/ledger-v9 1.0.2 (see core.mjs).
import type { MaintenanceUpdate } from 'ledger-v9-committee';

export declare const COMMITTEE_SIZE: number;
export declare const COMMITTEE_THRESHOLD: number;
export declare const KEY_CARD_FORMAT: string;
export declare const REQUEST_FORMAT: string;
export declare const SIGNATURE_FORMAT: string;
export declare const CONFIRMATION_FORMAT: string;
export declare const SPARE_CARD_FORMAT: string;
export declare const PART_CONFIRMATION_FORMAT: string;
export declare const SPARE_HOLDER: string;
export declare const PART_PREFIX: string;
export declare const DRY_RUN_FORMAT: string;
export declare const DRY_RUN_MAX_AGE_MS: number;
export declare const PRACTICE_PREFIX: string;
export declare const PRACTICE_ON_MAINNET: string;
export declare const NETWORKS: readonly string[];

/** A one-key card: a holder's own key, or one founder's part of a two-part spare. */
export type SingleKeyCard = {
  readonly format: string;
  readonly holder: string;
  /** A rehearsal card: refused on mainnet. Covered by the card's proof. */
  readonly practice?: true;
  readonly publicKey: string;
  readonly fingerprint: string;
  readonly possessionProof: string;
  readonly createdAt: string;
};

/**
 * The third key as a spare in two parts: the two founders' part cards, and a public key that is
 * the sum of the parts' public keys (worked out again whenever the card is checked). It has no
 * proof of its own: nobody holds the spare whole, and each part proves itself.
 */
export type SpareKeyCard = {
  readonly format: string;
  readonly holder: string;
  readonly practice?: true;
  readonly publicKey: string;
  readonly fingerprint: string;
  readonly parts: readonly SingleKeyCard[];
  readonly createdAt: string;
};

/** A committee key's card: a one-key card, or (as the third key only) a spare in two parts. */
export type KeyCard = SingleKeyCard | SpareKeyCard;

export type AuthorityView = { readonly committee: string[]; readonly threshold: number; readonly counter: bigint };

export type Action =
  | { readonly kind: 'replace-authority'; readonly committee: readonly KeyCard[]; readonly threshold: number }
  | { readonly kind: 'retire' }
  | { readonly kind: 'remove-key'; readonly circuit: string; readonly keySlot?: KeySlot }
  | {
      readonly kind: 'insert-key';
      readonly circuit: string;
      readonly verifierKey: string;
      readonly verifierKeySha256: string;
      /** The verifier-key slot: 'v3' for v1 (compactc 0.31), 'v4' for contract v2 (0.36). Absent is 'v3'. */
      readonly keySlot?: KeySlot;
    };

export type KeySlot = 'v3' | 'v4';
export declare const slotOfKeyBytes: (vk: Uint8Array) => KeySlot | undefined;
export declare const KEY_SLOTS: readonly KeySlot[];
export declare const keySlotFor: (
  action: { readonly circuit?: string; readonly keySlot?: string },
  current: { readonly keySlot?: string },
) => { slot: KeySlot } | { problem: string };

export type Request = {
  readonly format: string;
  readonly network: string;
  readonly contractAddress: string;
  readonly current: {
    readonly committee: string[];
    readonly threshold: number;
    readonly counter: string;
    /** The slot the contract's verifier keys are in. Absent is 'v3' (v1). */
    readonly keySlot?: KeySlot;
  };
  readonly actions: readonly Action[];
  readonly reason: string;
  readonly createdAt: string;
  readonly dataToSign: string;
  readonly dataToSignSha256: string;
};

export type SignatureFile = {
  readonly format: string;
  readonly network: string;
  readonly contractAddress: string;
  readonly counter: string;
  readonly dataToSignSha256: string;
  readonly index: number;
  readonly publicKey: string;
  readonly signature: string;
};

export type ConfirmationFile = {
  readonly format: string;
  readonly network: string;
  readonly contractAddress: string;
  readonly dataToSignSha256: string;
  readonly holder: string;
  readonly publicKey: string;
  readonly counter: string;
  readonly place: number;
  readonly signature: string;
  readonly createdAt: string;
};

export type Rebuilt = { ok: true; update: MaintenanceUpdate; lines: string[] } | { ok: false; problems: string[] };

/** A committee key as the ledger holds it (Ledger 9: tagged) or as plain hex. */
export type CommitteeKey = string | { readonly tag: string; readonly value: string };
type Authority = {
  readonly committee: Iterable<CommitteeKey>;
  readonly threshold: number;
  readonly counter: bigint;
};

export declare const PERMANENT_WARNING: string;
export declare const cleanHex: (text: unknown) => string;
export declare const bareKey: (key: CommitteeKey) => string;
export declare const changeSummary: (req: Request) => string[];
export declare const fingerprint: (publicKey: string) => string;
export declare const groupHex: (hex: string) => string;
export declare const parseSigningKey: (text: unknown) => { value: string; publicKey: string } | { problem: string };
export declare const parsePublicKey: (text: unknown) => { value: string } | { problem: string };
export declare const possessionMessage: (holder: string, publicKey: string, practice?: boolean) => Uint8Array;
export declare const makeKeyCard: (
  holder: string,
  signingKey: string,
  createdAt?: string,
  options?: { practice?: boolean },
) => SingleKeyCard;
export declare const isPracticeCard: (card: unknown) => boolean;
export type CheckedCard = {
  ok: true;
  holder: string;
  publicKey: string;
  practice: boolean;
  /** Only for a spare in two parts: its two parts, each checked. */
  parts?: { holder: string; publicKey: string }[];
};
export declare const checkKeyCard: (card: unknown) => CheckedCard | { ok: false; problem: string };
export declare const keyMatchesCard: (signingKey: string, card: KeyCard) => boolean;
export declare const sumPublicKeys: (a: unknown, b: unknown) => { value: string } | { problem: string };
export declare const isPartHolder: (holder: unknown) => boolean;
export declare const isSpareHolder: (holder: unknown) => boolean;
export declare const isSpareCard: (card: unknown) => card is SpareKeyCard;
export declare const checkSpareCard: (card: unknown) => CheckedCard | { ok: false; problem: string };
export declare const makeSpareCard: (partCardA: unknown, partCardB: unknown, createdAt?: string) => SpareKeyCard;
export declare const partIndexOf: (signingKey: string, spareCard: unknown) => number;
export declare const committeeProblems: (
  cards: readonly unknown[],
  threshold: number,
  options?: { forbid?: readonly string[] },
) => string[];
export declare const authorityView: (a: Authority) => AuthorityView;
export declare const isRetired: (a: { readonly committee: readonly unknown[]; readonly threshold: number }) => boolean;
export declare const rebuildRequest: (req: unknown, options?: { forbid?: readonly string[] }) => Rebuilt;
export declare const makeRequest: (args: {
  network: string;
  contractAddress: string;
  current: { committee: readonly CommitteeKey[]; threshold: number; counter: bigint | string; keySlot?: KeySlot };
  actions: readonly Action[];
  reason?: string;
  forbid?: readonly string[];
}) => Request;
export declare const describeRequest: (
  req: Request,
  rebuilt: { update: MaintenanceUpdate; lines: string[] },
  options?: {
    pinnedMainnetAddress?: string;
    /** Every pinned mainnet contract a holder may sign for (pins.mjs). */
    pinnedMainnet?: readonly { readonly address: string; readonly label: string }[];
  },
) => string[];
export declare const signRequest: (
  req: Request,
  signingKey: string,
  options?: { forbid?: readonly string[] },
) => SignatureFile;
export declare const ownPartProblems: (req: Request, partCard: unknown) => string[];
export declare const spareUseProblems: (
  req: Request,
  spareCard: unknown,
  options?: { forbid?: readonly string[] },
) => string[];
export declare const signWithSpare: (
  req: Request,
  spareCard: unknown,
  partKeyA: string,
  partKeyB: string,
  options?: { forbid?: readonly string[] },
) => SignatureFile;
export declare const assembleSigned: (
  req: Request,
  signatureFiles: readonly unknown[],
  onChain: Authority,
  options?: { forbid?: readonly string[] },
) => { ok: true; update: MaintenanceUpdate; signers: string[]; warnings: string[] } | { ok: false; problems: string[] };
export declare const newCommittee: (req: unknown) => readonly KeyCard[];
export declare const confirmationMessage: (fields: {
  network: string;
  contractAddress: string;
  dataToSignSha256: string;
  holder: string;
  publicKey: string;
}) => Uint8Array;
/** One part's confirmation, in place of half of a two-part spare's. */
export type PartConfirmationFile = ConfirmationFile & {
  readonly spare: string;
  readonly sparePublicKey: string;
  readonly part: number;
};
export declare const partConfirmationMessage: (fields: {
  network: string;
  contractAddress: string;
  dataToSignSha256: string;
  spare: string;
  sparePublicKey: string;
  holder: string;
  publicKey: string;
}) => Uint8Array;
export declare const makeConfirmation: (
  req: Request,
  card: unknown,
  signingKey: string,
  options?: { forbid?: readonly string[] },
) => ConfirmationFile | PartConfirmationFile;
export declare const confirmationProblems: (
  req: Request,
  files: readonly unknown[],
  options?: { forbid?: readonly string[] },
) => string[];
export declare const requestLanded: (
  req: Request,
  onChain: Authority,
) => boolean;
