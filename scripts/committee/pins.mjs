// The mainnet contracts a committee key may sign or confirm for, each by its pinned address:
// version 1's main contract, version 2's main contract and version 2's claims contract.
// Nothing else. (Version 1's claims contract has had no key since 8 October 2026, so there is
// nothing to sign for it.)
//
// The list is read from deployments/mainnet.json, the published record of what is pinned, and
// version 1's address must also be the one in api/src/deploy-guard.ts (mainnet-pins.mjs). It
// fails closed: a file that cannot be read, is not the mainnet record, names one of these
// contracts twice, gives two of them the same address, or disagrees with deploy-guard.ts, pins
// nothing, and the offline tool then signs for no mainnet contract at all.
// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readMainnetPins } from '../mainnet-pins.mjs';

export const MAINNET_DEPLOYMENTS = fileURLToPath(new URL('../../deployments/mainnet.json', import.meta.url));

const HEX64 = /^[0-9a-f]{64}$/;

/** The three contracts, in the words a holder is shown. */
const WANTED = [
  { name: 'veilcore', version: 1, label: "VeilCore's main contract, version 1" },
  { name: 'veilcore', version: 2, label: "VeilCore's main contract, version 2" },
  { name: 'veilcore-claims', version: 2, label: "VeilCore's claims contract, version 2" },
];

/**
 * @param {{ deployments?: unknown, guard?: { ok: true, veilcore: string } | { ok: false, problem: string } }} [from]
 *   Tests pass both; by default the two files are read.
 * @returns {{ ok: true, contracts: { address: string, name: string, version: number, label: string }[] }
 *   | { ok: false, problem: string }}
 */
export const mainnetPinnedContracts = ({ deployments, guard } = {}) => {
  const refuse = (why) => ({ ok: false, problem: `No mainnet contract is pinned for this tool: ${why}` });
  let d = deployments;
  if (d === undefined) {
    try {
      d = JSON.parse(readFileSync(MAINNET_DEPLOYMENTS, 'utf8'));
    } catch (e) {
      return refuse(`deployments/mainnet.json could not be read (${e instanceof Error ? e.message : String(e)}).`);
    }
  }
  if (d === null || typeof d !== 'object' || d.format !== 'veilcore-deployments/v1' || d.network !== 'mainnet')
    return refuse('deployments/mainnet.json is not the mainnet deployment record.');
  if (!Array.isArray(d.contracts)) return refuse('deployments/mainnet.json lists no contracts.');
  const g = guard ?? readMainnetPins();
  if (!g.ok) return refuse(g.problem);
  const contracts = [];
  for (const want of WANTED) {
    const found = d.contracts.filter(
      (c) => c !== null && typeof c === 'object' && c.name === want.name && (c.contractVersion ?? 1) === want.version,
    );
    // Version 2 may be missing from an older file: then it is simply not pinned.
    if (found.length === 0 && want.version !== 1) continue;
    if (found.length !== 1) return refuse(`deployments/mainnet.json names ${want.label} ${found.length} times.`);
    const [c] = found;
    if (c.network !== 'mainnet' || typeof c.address !== 'string' || !HEX64.test(c.address))
      return refuse(`the address of ${want.label} in deployments/mainnet.json is not a mainnet contract address.`);
    contracts.push({ address: c.address, name: want.name, version: want.version, label: want.label });
  }
  if (new Set(contracts.map((c) => c.address)).size !== contracts.length)
    return refuse('deployments/mainnet.json gives two contracts the same address.');
  if (contracts[0].address !== g.veilcore)
    return refuse(
      "deployments/mainnet.json and api/src/deploy-guard.ts disagree about version 1's main contract address.",
    );
  return { ok: true, contracts };
};
