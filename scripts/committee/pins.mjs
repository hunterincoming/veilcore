// The mainnet contracts a committee key may sign or confirm for, each by its pinned address:
// version 1's main contract, version 2's main contract and version 2's claims contract.
// Nothing else. (Version 1's claims contract has had no key since 8 October 2026, so there is
// nothing to sign for it.)
//
// Every address has TWO sources that must agree, so that changing one file cannot make this tool
// sign for another contract as "the pinned address":
//  - deployments/mainnet.json, the published record of what is pinned;
//  - a second pin: version 1's main contract in api/src/deploy-guard.ts (mainnet-pins.mjs), and
//    version 2's two contracts written here (SECOND_PIN), inside the protected committee folder.
// It fails closed: a file that cannot be read, is not the mainnet record, names one of these
// contracts twice, gives two of them the same address, or disagrees with its second pin, pins
// nothing, and the offline tool then signs for no mainnet contract at all.
//
// A request's network name is NOT part of what a holder signs (only the address, the change and
// the counter are). So a mainnet contract can never be signed for under a test network's name:
// MAINNET_ADDRESSES lists every VeilCore mainnet address, and cli.mjs refuses any of them in a
// request that says another network.
// SPDX-License-Identifier: Apache-2.0
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { readMainnetPins } from '../mainnet-pins.mjs';

export const MAINNET_DEPLOYMENTS = fileURLToPath(new URL('../../deployments/mainnet.json', import.meta.url));

const HEX64 = /^[0-9a-f]{64}$/;

/**
 * The second pin of contract version 2's addresses (deployment record revision 5, 25 November
 * 2026). deployments/mainnet.json must say the same, or nothing is pinned.
 */
export const SECOND_PIN = Object.freeze({
  'veilcore@2': '2f3392b65bec383d7b33e9883233e8f7e9c9fd696ba4e135e9cb86cf5abf7406',
  'veilcore-claims@2': 'f5bc670dcd8a759a4c0476bc1b7e4183a3f7e3727ee3af7fb54e955fa607f1dc',
});

/**
 * Every VeilCore contract address on mainnet, version 1's claims contract included (it has no
 * key, but its address is still a mainnet address). Written here, so the list never depends on
 * a file that can be changed or missing. A request naming one of these under any network but
 * mainnet is refused by the offline tool. A test checks it against deployments/mainnet.json.
 */
export const MAINNET_ADDRESSES = Object.freeze([
  'a04de0a2684f3713276325649540c7278ffd07cba8b014e7489844f319a02347',
  'ef763eb4ad1846b716dbfa90c00560a9a943ffb4d1fc638b0707df5adefd070d',
  SECOND_PIN['veilcore@2'],
  SECOND_PIN['veilcore-claims@2'],
]);

/**
 * Is this (cleaned) address a mainnet contract's? The written list, plus every contract in
 * deployments/mainnet.json and both pins in deploy-guard.ts when they can be read (so a
 * contract pinned later is covered before this file is updated).
 */
export const isMainnetAddress = (address, { deployments, guard } = {}) => {
  const known = new Set(MAINNET_ADDRESSES);
  try {
    const d = deployments === undefined ? JSON.parse(readFileSync(MAINNET_DEPLOYMENTS, 'utf8')) : deployments;
    for (const c of Array.isArray(d?.contracts) ? d.contracts : [])
      if (typeof c?.address === 'string') known.add(c.address.trim().toLowerCase());
  } catch {
    // The written list still applies.
  }
  try {
    const g = guard === undefined ? readMainnetPins() : guard;
    if (g.ok) for (const a of [g.veilcore, g.claims]) if (a) known.add(a);
  } catch {
    // The written list still applies.
  }
  return known.has(address);
};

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
    const second = SECOND_PIN[`${want.name}@${want.version}`];
    if (second !== undefined && c.address !== second)
      return refuse(
        `deployments/mainnet.json gives ${want.label} an address that is not the one pinned in scripts/committee/pins.mjs.`,
      );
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
