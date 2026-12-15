// What is known about VeilCore's two mainnet contracts, for the check a mainnet sponsor makes
// of endpoints it was given by settings (endpoint-check.ts): where each was deployed, and the
// SHA-256 of every verifier key it carries.
//
// A copy of deployments/mainnet.json, because the sponsor is built and deployed on its own
// (only sponsor/src is compiled). mainnet-pins.test.ts checks the two agree, so a change to
// that file without one here fails the tests.
// SPDX-License-Identifier: Apache-2.0

export type ContractPins = {
  /** The contract's address. */
  readonly address: string;
  /** The identifier of the transaction that deployed it, and the block it is in. */
  readonly deployTx: string;
  readonly deployBlock: number;
  /** Circuit name to the SHA-256 of its verifier key. */
  readonly verifierKeys: Readonly<Record<string, string>>;
};

/**
 * Pairs of SHA-256 and circuit name, as a lookup from name to SHA-256. The hash is written
 * first because the secret scanners read a name ending "Secret" followed by hex as a leaked
 * secret; these are public hashes of public keys.
 */
const keys = (pairs: readonly (readonly [sha256: string, circuit: string])[]): Readonly<Record<string, string>> =>
  Object.fromEntries(pairs.map(([sha256, circuit]) => [circuit, sha256]));

/**
 * A verifier key about to change on chain (a maintenance update), accepted beside the pinned
 * one from the start of `from` to the end of `until` (UTC). Without it, a sponsor on endpoints
 * of its own refuses to restart from the moment the key changes on chain until a build with
 * the new pins is deployed. The order (sponsor/README.md, "When a verifier key changes"):
 *  1. add the new hash here, `from` today and `until` at most 14 days later, and deploy the
 *     sponsor;
 *  2. make the maintenance update on chain;
 *  3. put the new hash in deployments/mainnet.json and in the pins above, remove the entry
 *     here, and deploy the sponsor again.
 * The 14 days are enforced in code (endpoint-check.ts changeoverProblems): a window longer
 * than 14 days, or one ending more than 14 days from now, is refused, and a sponsor on
 * endpoints of its own does not start with it. `sha256: null` means the circuit may be
 * missing (a key being removed), and only for a circuit that is pinned now. The entry is a
 * hash published by VeilCore for its own contract: the other checks (the deployment
 * transaction in its block, node and indexer on one chain) still decide which chain it is.
 */
export type KeyChangeover = {
  readonly contract: string;
  readonly circuit: string;
  readonly sha256: string | null;
  /** YYYY-MM-DD, the first day (UTC) the entry is accepted. */
  readonly from: string;
  /** YYYY-MM-DD, the last day (UTC) the entry is accepted: at most 14 days after `from`. */
  readonly until: string;
};
export const MAINNET_KEY_CHANGEOVERS: readonly KeyChangeover[] = [];

/** No real mainnet is shorter than this: the newest VeilCore deployment in deployments/mainnet.json. */
export const MAINNET_MIN_HEIGHT = 3614933;

export const MAINNET_VEILCORE_PINS: ContractPins = {
  address: 'a04de0a2684f3713276325649540c7278ffd07cba8b014e7489844f319a02347',
  deployTx: '007553ba3c32d93d305ec8b828bb3481d3f9c79d9e6644fa12f19e623557141c70',
  deployBlock: 2922687,
  verifierKeys: keys([
    ['ef9db27c4691f23d744cc7fdab7bedc99c8a218f15b59636c9e5622790f4b5a3', 'acceptObligation'],
    ['198c0740486feba610b9e1c7ae3037399f95d4f157c930b120748d66db5e748b', 'anchor'],
    ['8ae5b4c15c3a20993e8d34b4022d180d95ed2d88927fca184527ca6857f06104', 'anchorBatch'],
    ['881a484ee1db8b1308da672e921d7035908b7a7e7be321cb34266afc3b09ae1b', 'approveTransfer'],
    ['39f8c5e68b5b73b6df5a4842c0a9d856b405412f49067b8df062baf18b33e7a1', 'confirmParent'],
    ['71149411b93b5f7dea286a4a651d5bc35f2a28f3e07f23ffc0c31cbb4779df68', 'countersignLicense'],
    ['6e5c082a07834d71bdcef4b00209761da598674625df29209cdb34589c1f2bfe', 'discharge'],
    ['64450fe400ff5b17ae07d5a5f619f7aa3598f6601a7a8e27d10c1fd8a1d4c743', 'encumberOwnRecord'],
    ['7fd3f48b02763c7a99f7cb7571a3fe5923e37b08c1bc57f8fe6ec78ca16b952e', 'issueLicense'],
    ['be1f3fb649332b832548a23b6c873a28a2fa21e1227c8501eec8b594466fbe4c', 'pairDna'],
    ['587f78f979b38bd46e9d0a2e210f54b819ca28253b04e4a97ec0f5632b879dfd', 'proposeObligation'],
    ['4eeb3cc9f91246278c7ba5f6a99148da06eec56ec5094cd2bd6c8211661c7a64', 'proposeParent'],
    ['b74d32cd0cbc9d9aa0ada29badca4dd315796dbb43c4120d1d8d40adb58ab686', 'proposeTransfer'],
    ['b338dda3501ae2dec26b241b353495580debcb359455b0671b6619197f29d59b', 'proveLicense'],
    ['348ea64c7c532fa9ab4d1ad9097de2d2f0f3e4dd4b9369bda4d0fcdc7ae38462', 'proveOwnership'],
    ['d31abbf23545e823fcbac5211812e4e8102083055a120da590769d63f5ee89ed', 'recoverRecordSecret'],
    ['61b2301586c3c9bf4a283a0774d6b7ace2782916854e1d4fcfeb534beb08b282', 'rejectObligation'],
    ['8e694ea480f2d9227c5a89c8d75ae570119124296819350e85207fb3d77483f6', 'replaceRecoveryCommitment'],
    ['56b8ab4be3548195a8eb2dc56a8f678a2f29ef0ffd8f4f97793593eac3333c83', 'revokeLicense'],
    ['e078ccbafad46cd43a3157eb41b715dc0cfcdefbe3a46761ce38b214996e5d71', 'rotateRecordSecret'],
    ['694d4cbcc5d865550f01af1d9b03ade91690a5e5a41b221a713f1f87b02d7d06', 'sealRevocations'],
    ['9757f321082f0239b499c22004d1b66a6b9051607a549175f249c9dbc404a27a', 'withdrawObligation'],
    ['7cb48b4cf19a9f2a1aa8890678f499c3ab5a0dc592799a71c1a3d3181aca1068', 'withdrawParent'],
    ['8ac9fb09ff1f7e74a663faa7b4369fbd7ee5011e3709015e28e0567f9954803f', 'withdrawTransfer'],
  ]),
};

export const MAINNET_CLAIMS_PINS: ContractPins = {
  address: 'ef763eb4ad1846b716dbfa90c00560a9a943ffb4d1fc638b0707df5adefd070d',
  deployTx: '0023acc5850b4fc87f97e12cee605d22e80570f40731e38d8574083984e7868f80',
  deployBlock: 2922871,
  verifierKeys: keys([
    ['3a26f2f34082eccb6a1c96fc9ec20243247d2c723666f218bd61a479432d9f38', 'proveAttested'],
    ['6d1b1166d5ca9e8e3e2e2dcfb83079bfa192f8fdd8a617a74bb15166e921cf24', 'proveDistinct'],
    ['54c8245f19f8296a60dc1110fade6e1b52ba6a3e72ba5be832206c86c145c1ae', 'proveRange'],
    ['cb7d9e9cdbaa82f7b9cc9046405174b40b5b070037d8e79d4d54859b4150b103', 'proveUnchanged'],
    ['af639a1af8e84cde7bf44c4df401db73ecd8ec46074e34e2d9e8a4679834c2ef', 'proveValue'],
  ]),
};

/**
 * A contract whose maintenance authority the sponsor watches (authority-watch.ts): its pins,
 * and the authority counter on record in deployments/mainnet.json (`maintenanceAuthority.counter`).
 * `counter: null` is a retired contract (an empty committee: no update can ever be made), where
 * only the keys are compared. mainnet-pins.test.ts checks both against deployments/mainnet.json.
 */
export type AuthorityPin = { readonly pins: ContractPins; readonly counter: number | null };

/**
 * What the sponsor watches every ten minutes for a maintenance key being used: any change to a
 * counter or a verifier key raises `authority-changed` on /sponsor/alerts. Only v1 today (the
 * main contract, and the retired claims contract). Contract version 2 comes next: it needs a
 * Ledger 9 reader for its state first (as scripts/verify-deployment.mjs v2Facts has), then its
 * ContractPins and an entry here.
 */
export const MAINNET_AUTHORITY_WATCH: readonly AuthorityPin[] = [
  { pins: MAINNET_VEILCORE_PINS, counter: 16 },
  { pins: MAINNET_CLAIMS_PINS, counter: null },
];
