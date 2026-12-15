// Has anyone used a maintenance key? The alarm for it, `authority-changed` on /sponsor/alerts.
//
// Why. A maintenance key can replace a circuit's verifier key. Someone holding it could swap a
// key, use it, and put the old one back: every key then matches again, so the site's own check
// passes afterwards, and nobody hears of it until someone runs `npm run verify:deployment` by
// hand (CertiK master class, 1 Dec 2026; gap 1 of that review). What gives it away for good is
// the contract's maintenance authority counter: every maintenance update raises it by one, and
// it never goes down. So every ten minutes, on the same indexer read as the fork check (main.ts),
// each contract in MAINNET_AUTHORITY_WATCH (mainnet-pins.ts) is compared with what is on record:
//   - the counter with the one in deployments/mainnet.json;
//   - each circuit's verifier key (SHA-256) with the pins, and no circuit missing or added.
// A difference seen on two reads in a row raises the alert (below). It works on Blockfrost: it needs only the contract state the
// indexer serves, which the fork check already reads there. (The start-up endpoint check is
// about something else, whether endpoints given by settings are really mainnet, so it runs only
// for those: endpoint-check.ts.)
//
// The alert stays. A key swapped and swapped back still leaves the counter higher than on
// record, and once raised the alert is also kept in STATE_DIR, so a restart doesn't clear it.
// How the operator clears it is how a maintenance update is accepted anyway (sponsor/README.md,
// "When a verifier key changes"): put the chain's counter and keys in deployments/mainnet.json
// and mainnet-pins.ts, and deploy the sponsor. A build with different pins drops the saved
// alert, and raises it again at its next check if the chain still differs from its pins.
//
// One odd read raises nothing. A finding raises the alert only when the same finding (contract,
// what, and circuit; for the counter, "differs from the record", whatever value it read) shows
// on two reads in a row, ten minutes apart. Detection loses nothing: the counter never goes
// down, so a real update is still there on the next read, even a key swapped and put back
// between two reads. A counter that keeps moving still raises (each read differs from the
// record); a key finding that names a different circuit on each read does not, until one
// repeats. Without this, one bad indexer answer would be saved as an alert that no build could
// clear. A confirmed false positive is cleared by deleting authority-alert.json from the volume
// and redeploying (docs/ops/outages.md).
//
// A read that fails raises nothing, and counts as not seeing the finding: the fork check logs
// the failure. Nothing here is secret:
// addresses, counters and key hashes are public. The alert itself says only the code.
// SPDX-License-Identifier: Apache-2.0

import { createHash } from 'node:crypto';
import type { AuthorityPin } from './mainnet-pins.js';
import { fromSerialized } from './contract-state.js';

/** As much of a contract's state as the watch reads (compact-runtime's ContractState fits). */
export type AuthorityState = {
  operations(): (string | Uint8Array)[];
  operation(name: string): { verifierKey: Uint8Array } | undefined;
  readonly maintenanceAuthority: { readonly counter: bigint | number };
};

/** One difference from the record. */
export type AuthorityFinding =
  | { readonly contract: string; readonly what: 'counter'; readonly onRecord: number; readonly onChain: string }
  | { readonly contract: string; readonly what: 'key-changed' | 'key-missing' | 'circuit-added'; readonly circuit: string };

/** What is kept in STATE_DIR once the alert is raised. */
export type SavedAuthorityAlert = {
  /** Which pins the alert was raised against (pinsId): other pins drop it. */
  readonly pinsId: string;
  /** When it was first raised (ms). */
  readonly since: number;
  readonly findings: readonly AuthorityFinding[];
};

export const isSavedAuthorityAlert = (v: unknown): v is SavedAuthorityAlert =>
  typeof v === 'object' &&
  v !== null &&
  typeof (v as SavedAuthorityAlert).pinsId === 'string' &&
  typeof (v as SavedAuthorityAlert).since === 'number' &&
  Array.isArray((v as SavedAuthorityAlert).findings);

const sha256Hex = (b: Uint8Array): string => createHash('sha256').update(b).digest('hex');
const nameOf = (n: string | Uint8Array): string => (typeof n === 'string' ? n : Buffer.from(n).toString('utf8'));
const short = (address: string): string => `${address.slice(0, 8)}…`;

/** A fingerprint of the watched pins: a build with other pins (the operator's acceptance) gets another. */
export const pinsIdOf = (watched: readonly AuthorityPin[]): string =>
  createHash('sha256')
    .update(
      JSON.stringify(
        watched.map((w) => [
          w.pins.address,
          w.counter,
          Object.entries(w.pins.verifierKeys).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
        ]),
      ),
    )
    .digest('hex');

/** How one contract's state differs from its record; empty when it matches. */
export const authorityFindings = (w: AuthorityPin, state: AuthorityState): AuthorityFinding[] => {
  const contract = short(w.pins.address);
  const out: AuthorityFinding[] = [];
  if (w.counter !== null) {
    const onChain = BigInt(state.maintenanceAuthority.counter);
    if (onChain !== BigInt(w.counter)) out.push({ contract, what: 'counter', onRecord: w.counter, onChain: onChain.toString() });
  }
  const onChainNames = new Set(state.operations().map(nameOf));
  for (const [circuit, pinned] of Object.entries(w.pins.verifierKeys).sort(([a], [b]) => (a < b ? -1 : 1))) {
    if (!onChainNames.has(circuit)) {
      out.push({ contract, what: 'key-missing', circuit });
      continue;
    }
    let have: string | null = null;
    try {
      const vk = state.operation(circuit)?.verifierKey;
      have = vk instanceof Uint8Array && vk.length > 0 ? sha256Hex(vk) : null;
    } catch {
      have = null;
    }
    if (have === null) out.push({ contract, what: 'key-missing', circuit });
    else if (have !== pinned) out.push({ contract, what: 'key-changed', circuit });
  }
  for (const circuit of [...onChainNames].sort())
    if (!(circuit in w.pins.verifierKeys)) out.push({ contract, what: 'circuit-added', circuit });
  return out;
};

/** What makes two findings "the same" across reads: the counter's value read is left out. */
const identity = (f: AuthorityFinding): string =>
  f.what === 'counter' ? `${f.contract}|counter` : `${f.contract}|${f.what}|${f.circuit}`;

export type AuthorityStore = {
  load(): SavedAuthorityAlert | undefined;
  save(a: SavedAuthorityAlert): void;
  clear(): void;
};

type Log = (level: 'info' | 'warn' | 'error', msg: string, extra?: Record<string, unknown>) => void;

/** Reads one contract's state by address; null when the indexer has none. */
export type AuthorityReader = (address: string) => Promise<AuthorityState | null>;

/** A state read as midnight-js's indexer provider returns it (null: no contract there). */
type IndexerRead = { contractState: Parameters<typeof fromSerialized>[0] } | null;

/**
 * The reader the watch uses: the main contract from the read the fork check already made, any
 * other watched contract asked of the same indexer (Blockfrost on mainnet) now. Either ledger's
 * state (contract-state.ts).
 */
export const indexerAuthorityReader =
  (
    publicData: { queryContractState(address: string): Promise<IndexerRead> },
    mainAddress: string,
    mainRead: IndexerRead,
  ): AuthorityReader =>
  async (address) => {
    const r = address === mainAddress ? mainRead : await publicData.queryContractState(address);
    return r ? fromSerialized(r.contractState) : null;
  };

export class AuthorityWatch {
  private readonly pinsId: string;
  private saved: SavedAuthorityAlert | undefined;
  /** The findings last logged, so a standing alert is logged once, not every ten minutes. */
  private lastLogged = '';
  /** What the previous read found but did not yet raise (identities, see `identity`). */
  private pending = new Set<string>();

  constructor(
    private readonly watched: readonly AuthorityPin[],
    private readonly store: AuthorityStore,
    private readonly log: Log,
    private readonly now: () => number,
  ) {
    this.pinsId = pinsIdOf(watched);
    let loaded: SavedAuthorityAlert | undefined;
    try {
      loaded = store.load();
    } catch (e) {
      // A file this service can't read is never taken as "nothing saved": keep the alarm.
      log('error', 'authority-changed: the saved alert could not be read; keeping the alert', {
        error: e instanceof Error ? e.message : String(e),
      });
      this.saved = { pinsId: this.pinsId, since: now(), findings: [] };
      return;
    }
    if (loaded && loaded.pinsId === this.pinsId) {
      this.saved = loaded;
      log('error', 'authority-changed: raised before this start and not cleared', { since: new Date(loaded.since).toISOString(), findings: loaded.findings });
    } else if (loaded) {
      try {
        store.clear();
      } catch (e) {
        // A read-only STATE_DIR must not stop start-up; the old alert is dropped in memory anyway.
        log('warn', 'authority-changed: could not delete the saved alert for other pins', {
          error: e instanceof Error ? e.message : String(e),
        });
      }
      log('info', 'authority-changed: the saved alert was for other pins; cleared by this build (its pins are the new record)');
    }
  }

  /** Whether `authority-changed` is up. */
  raised(): boolean {
    return this.saved !== undefined;
  }

  /** How many contracts are watched (for the start-up log). */
  get size(): number {
    return this.watched.length;
  }

  /** Compares each watched contract with its record; raises and keeps the alert on any difference. */
  async check(read: AuthorityReader): Promise<void> {
    const findings: AuthorityFinding[] = [];
    for (const w of this.watched) {
      let state: AuthorityState | null;
      try {
        state = await read(w.pins.address);
      } catch (e) {
        this.log('warn', 'authority check: could not read the contract', {
          contract: short(w.pins.address),
          error: e instanceof Error ? e.message : String(e),
        });
        continue;
      }
      if (!state) {
        this.log('warn', 'authority check: the indexer has no contract at this address', { contract: short(w.pins.address) });
        continue;
      }
      try {
        findings.push(...authorityFindings(w, state));
      } catch (e) {
        this.log('warn', 'authority check: could not compare the contract', {
          contract: short(w.pins.address),
          error: e instanceof Error ? e.message : String(e),
        });
      }
    }
    // Raise only what the previous read found too (the module comment says why).
    const previous = this.pending;
    this.pending = new Set(findings.map(identity));
    const confirmed = findings.filter((f) => previous.has(identity(f)));
    if (findings.length > 0 && confirmed.length === 0 && this.saved === undefined)
      this.log('warn', 'authority check: a difference from the record on this read; the alert is raised if the next read shows it too', { findings });
    if (confirmed.length === 0) return;
    const key = JSON.stringify(confirmed);
    const merged = this.merge(confirmed);
    if (key !== this.lastLogged) {
      this.lastLogged = key;
      this.log('error', 'authority-changed: a maintenance key was used on a VeilCore contract (counter or verifier key differs from deployments/mainnet.json)', {
        findings,
      });
    }
    this.saved = merged;
    try {
      this.store.save(merged);
    } catch (e) {
      this.log('error', 'authority-changed: could not save the alert (it stays up until this process stops)', {
        error: e instanceof Error ? e.message : String(e),
      });
    }
  }

  /** The saved alert plus new findings, first-seen order, no repeats. */
  private merge(findings: readonly AuthorityFinding[]): SavedAuthorityAlert {
    const all = [...(this.saved?.findings ?? [])];
    const seen = new Set(all.map((f) => JSON.stringify(f)));
    for (const f of findings) {
      const k = JSON.stringify(f);
      if (!seen.has(k)) {
        seen.add(k);
        all.push(f);
      }
    }
    return { pinsId: this.pinsId, since: this.saved?.since ?? this.now(), findings: all };
  }
}
