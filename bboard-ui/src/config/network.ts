// Which Midnight network this build talks to, and how to name it. Every network label in
// the app comes from here, so a preprod build never says "Preview" and a test network is
// never presented as the live one.
//
// Explorer addresses are the ones Midnight lists in its network documentation
// (docs.midnight.network/relnotes/network). They are midnightexplorer.com and its preprod
// and preview subdomains, which TexLabs runs (the site says "Powered by TexLabs" and calls
// itself an official partner of the Midnight Network); it is not Midnight's own, so the
// site names it rather than calling it "the Midnight explorer". Midnight does not document
// a per-transaction URL for them, so the app links to the explorer and shows the full
// transaction hash.
// SPDX-License-Identifier: Apache-2.0

export type NetworkId = 'mainnet' | 'preprod' | 'preview' | 'undeployed';

const KNOWN: NetworkId[] = ['mainnet', 'preprod', 'preview', 'undeployed'];

const configured = (import.meta.env.VITE_NETWORK_ID as string | undefined)?.toLowerCase();

/** This build's network. An unknown or missing value is treated as a local, undeployed one. */
export const NETWORK: NetworkId = KNOWN.includes(configured as NetworkId) ? (configured as NetworkId) : 'undeployed';

/** True for every network except mainnet. */
export const isTestNetwork = (n: string = NETWORK): boolean => n !== 'mainnet';

/** Plain name for a network, e.g. "Midnight preprod (test network)". */
export const networkLabel = (n: string = NETWORK): string => {
  switch (n) {
    case 'mainnet':
      return 'Midnight’s main network';
    case 'preprod':
      return 'Midnight preprod (test network)';
    case 'preview':
      return 'Midnight Preview (test network)';
    default:
      return 'a local development network';
  }
};

/** The explorer for a network, if Midnight lists one. */
export const explorerFor = (n: string = NETWORK): string | undefined => {
  switch (n) {
    case 'mainnet':
      return 'https://midnightexplorer.com/';
    case 'preprod':
      return 'https://preprod.midnightexplorer.com/';
    case 'preview':
      return 'https://preview.midnightexplorer.com/';
    default:
      return undefined;
  }
};

/**
 * Which network the site DESCRIBES: Midnight's main network in a `--mode mainnet` build,
 * a test network in every other build. It decides wording, labels and the explorer the
 * site links to. It switches on nothing else: whether the browser sends transactions is
 * decided by the chain settings (veilcore/chain/config.ts CHAIN_READY), and whether
 * agreements go on chain by config/copy.ts. There is deliberately no switch here that
 * turns on chain-writing code.
 */
export const IS_MAINNET: boolean = NETWORK === 'mainnet';

/**
 * The main contract's address on mainnet, for display. Set only in a mainnet build, from
 * MAINNET_VEILCORE_ADDRESS in api/src/deploy-guard.ts (vite.config.ts; a mainnet build
 * refuses to start without it). Empty in every other build.
 */
export const MAINNET_CONTRACT_ADDRESS: string = import.meta.env.VITE_MAINNET_CONTRACT_ADDRESS ?? '';

/** The claims contract's address on mainnet, for display; empty until it is pinned. */
export const MAINNET_CLAIMS_ADDRESS: string = import.meta.env.VITE_MAINNET_CLAIMS_ADDRESS ?? '';

/** The claims contract is on mainnet (its address is pinned) and this is a mainnet build. */
export const CLAIMS_ON_MAINNET: boolean = IS_MAINNET && MAINNET_CLAIMS_ADDRESS !== '';

/**
 * A mainnet build, and docs/maintenance-policy.md's status line says APPROVED (read at
 * build time, vite.config.ts). Until then the site says the policy is proposed, not decided.
 */
export const MAINTENANCE_POLICY_APPROVED: boolean =
  IS_MAINNET && import.meta.env.VITE_MAINTENANCE_POLICY_APPROVED === 'true';

/**
 * The notice that dating on Midnight is paused (components/DatingPausedNotice.tsx), for while
 * Midnight upgrades its network and the site cannot date records. Off unless a build sets
 * VITE_DATING_PAUSED=true; turning it off again is a build without it. It only says so: records
 * are still saved on the device as always, and batches are anchored when the network is back.
 */
export const DATING_PAUSED: boolean = import.meta.env.VITE_DATING_PAUSED === 'true';

/**
 * The origin every shared link and QR code points at. Links used to be built from
 * window.location.origin, so a certificate printed from a preview deployment, or from
 * a copy of the static bundle hosted anywhere, sent whoever scanned it to that host.
 *
 * Any site names itself with VITE_CANONICAL_ORIGIN, a plain https origin: test.veilcore.org
 * (scripts/deploy-test-site.mjs), or a copy someone runs with its own registry
 * (docs/SELF-HOSTING.md), whose records don't exist on veilcore.org. Without it, a mainnet
 * build points at veilcore.org, wherever it is served from, so a preview deployment never
 * prints links to itself; a test-network build points at wherever it is being served from,
 * because its records don't exist on veilcore.org and a link there would tell the person
 * checking it that there is no such record (round 3). vite.config.ts refuses a mainnet build
 * whose registry isn't VeilCore's without the setting, and veilcore.org's own build with it.
 */
export const canonicalOriginFor = (input: {
  mainnet: boolean;
  configured?: string;
  /** window.location.origin, when there is a window. */
  here?: string;
}): string => {
  const MAIN = 'https://veilcore.org';
  const v = (input.configured ?? '').trim();
  if (input.mainnet) return (v && plainHttpsOrigin(v)) || MAIN;
  const fallback = input.here && /^https?:\/\//.test(input.here) ? input.here : MAIN;
  if (!v) return fallback;
  return plainHttpsOrigin(v) ?? fallback;
};

/** The origin of a plain https address (no path, query or fragment), or undefined. */
const plainHttpsOrigin = (v: string): string | undefined => {
  try {
    const u = new URL(v.trim());
    return u.protocol === 'https:' && u.pathname === '/' && !u.search && !u.hash && !u.username && !u.password
      ? u.origin
      : undefined;
  } catch {
    return undefined;
  }
};

const canonicalOrigin = (): string =>
  canonicalOriginFor({
    mainnet: IS_MAINNET,
    configured: import.meta.env.VITE_CANONICAL_ORIGIN,
    here: typeof window !== 'undefined' ? window.location.origin : undefined,
  });
export const CANONICAL_ORIGIN = canonicalOrigin();

/** An absolute link on the canonical site, for a path that starts with "/". */
export const canonicalUrl = (path: string): string => `${CANONICAL_ORIGIN}${path}`;

/** The canonical site's host, as an address bar shows it: "veilcore.org" on veilcore.org's own build. */
export const CANONICAL_HOST = new URL(CANONICAL_ORIGIN).host;

/**
 * Lab reports sent back through the registry (veilcore/lab-results.ts). On in every build,
 * mainnet included (16 Oct 2026): the registry is deployed before the site, and both site
 * deploys refuse a registry whose /health doesn't list "lab-results-v1"
 * (scripts/registry-features.mjs). To turn it off on a network again, list the network in
 * LAB_RESULTS_OFF and change the copy with it (copy-truth.test.ts): there, delivery codes
 * carry no lock, and "Send results back" and the breeder's lab report panels are hidden.
 */
const LAB_RESULTS_OFF: readonly string[] = [];
export const labResultsEnabledFor = (n: string): boolean => !LAB_RESULTS_OFF.includes(n);
export const LAB_RESULTS_ENABLED: boolean = labResultsEnabledFor(NETWORK);

/**
 * Logging an animal (veilcore/animal-profile.ts, docs/animal-profile.md). On in every build,
 * mainnet included (16 Oct 2026): veilcore/profile/animal-individual/v1 is final, and any
 * later field change is a v2. Both site deploys refuse a registry whose /health doesn't list
 * "animal-profile-v1". On a network listed in ANIMAL_RECORDS_OFF, the logging flow and the
 * collection import would offer plants alone; animal records that already exist (a backup,
 * a lab code, a check link) show as animals in every build.
 */
const ANIMAL_RECORDS_OFF: readonly string[] = [];
export const animalRecordsEnabledFor = (n: string): boolean => !ANIMAL_RECORDS_OFF.includes(n);
export const ANIMAL_RECORDS_ENABLED: boolean = animalRecordsEnabledFor(NETWORK);

/**
 * Strain and line records (veilcore/strain-profile.ts, docs/strain-profile.md): microbial
 * strains, fungi, cell lines, insect lines. On in every build, mainnet included, since the
 * profile's version 1 was marked final (SPEC 11.9, 3 November 2026).
 */
export const STRAIN_RECORDS_ENABLED = true;

/**
 * Numbers and results a laboratory signs, and the genetic forms (docs/lab-signing.md): a lab's
 * signing tools (/lab/results), the result check (/check-lab-result), numbers added with a
 * report, and the lab-signature panel on a record. On in every build, mainnet included (on
 * veilcore.org from the first site deploy that carries this), after lab signatures went private (registry "private-lab-signatures-v1",
 * which every site deploy requires: scripts/registry-features.mjs). Not called live on
 * veilcore.org until one has been signed and checked there (config/copy.ts
 * LAB_SIGNING_RUN_ON_MAINNET). To turn it off on a network again, list the network in
 * LAB_SIGNING_OFF: the tools then say "test network only" (app.lr.tools.testOnly), and change the
 * "What's live where" row with it (copy-truth.test.ts).
 */
const LAB_SIGNING_OFF: readonly string[] = [];
export const labSigningEnabledFor = (n: string): boolean => !LAB_SIGNING_OFF.includes(n);
export const LAB_SIGNING_ENABLED: boolean = labSigningEnabledFor(NETWORK);

/**
 * A viability result (a sample before or after a kill step; veilcore/lab-result.ts, SPEC 11.12
 * "Viability", draft). It was built after the mainnet switch above was written and has not been
 * reviewed for the main network, so it stays on test networks: on mainnet the lab's forms don't
 * offer it, a draft of one is refused (lab-result-draft.ts tryDraft), and no page reads one (each
 * says so: app.lr.check.viabilityTestOnly; viabilityNotRead below). To turn it on for mainnet, take
 * 'mainnet' out of VIABILITY_RESULTS_OFF in a reviewed change. Never on where lab signing is off.
 */
const VIABILITY_RESULTS_OFF: readonly string[] = ['mainnet'];
export const viabilityResultsEnabledFor = (n: string): boolean =>
  labSigningEnabledFor(n) && !VIABILITY_RESULTS_OFF.includes(n);
export const VIABILITY_RESULTS_ENABLED: boolean = viabilityResultsEnabledFor(NETWORK);

/** The call schema a viability result is sealed under (lab-result.ts CALL_SCHEMA.viability; a test holds them equal). */
export const VIABILITY_CALL_SCHEMA = 'veilcore/schema/viability/v1';
/**
 * True where a viability result is not read. Off means off for showing one too, not only for
 * signing: a result signed on the test site can arrive here in a restored backup, with a report,
 * or behind a claim link. Every screen that would show, publish or prove one asks this, by the
 * result's kind or by the call schema its record or claim is sealed under, and says so instead
 * (app.lr.check.viabilityTestOnly). The record and its file are left as they are: still kept,
 * still downloadable, still in a backup.
 */
export const viabilityNotRead = (
  what: { readonly kind?: string; readonly schema?: string },
  on: boolean = VIABILITY_RESULTS_ENABLED,
): boolean => !on && (what.kind === 'viability' || what.schema === VIABILITY_CALL_SCHEMA);

/**
 * Document records (veilcore/document-profile.ts, docs/document-profile.md): a permit, a COA, a
 * contract, sealed by its files' fingerprints. On in every build, mainnet included (31 Oct 2026):
 * veilcore/profile/document/v1 is final (SPEC 11.11). Every site deploy refuses a registry whose
 * /health doesn't list "document-profile-v1" (scripts/registry-features.mjs).
 */
export const DOCUMENT_RECORDS_ENABLED = true;

/**
 * "Keep on this device only" for document records (docs/device-only-records.md): a choice on the
 * document sealing screen, off unless the holder ticks it. Such a record sends VeilCore its proof
 * code and nothing else, ever: nothing typed, locked or not. On in every build, mainnet included:
 * it needs nothing new from the registry (a proof code dated first, CONTRACT.md #38, is kept and
 * batched like any record). Not called live on veilcore.org until one has been sealed and
 * checked there (config/copy.ts DEVICE_ONLY_RUN_ON_MAINNET). Plants have their own switch below;
 * never offered for other kinds of record: their lab hand-overs, received material and
 * corrections read the locked copy VeilCore keeps.
 */
export const DEVICE_ONLY_RECORDS_ENABLED = true;

/**
 * "Keep on this device only" for a plant of the holder's own (docs/device-only-records.md, "Plants
 * kept on this device only", 3 Dec 2026): the same box, at the end of the plant form's "More",
 * off unless ticked. Such a plant's page offers only what works without VeilCore's copy (its date,
 * the key's date stamp and "Prove you hold it", the check link, the evidence bundle, the backup,
 * the next generation) and lists the rest with the reason. Like documents, it needs nothing new
 * from the registry, the contracts or the sponsor. Built and tested; not yet run on the main
 * network, and nothing on the site calls it live. Off, the box isn't shown; a plant already kept
 * on this device still opens on its own page, and a backup holding one still restores.
 */
export const DEVICE_ONLY_PLANTS_ENABLED = DEVICE_ONLY_RECORDS_ENABLED;

/**
 * A production chain as document records (docs/document-chain.md): "Grow batch" and "Harvest lot"
 * on "Seal a document", a document that is about another document, the links between check
 * pages, and the chain view on a record's page. It adds nothing to the record format, the
 * registry, the contracts or the sponsor, so it is on in every build, mainnet included. Not
 * called live on veilcore.org until a chain has been sealed and followed there (config/copy.ts
 * DOCUMENT_CHAIN_RUN_ON_MAINNET).
 */
export const DOCUMENT_CHAIN_ENABLED = true;

/**
 * "Prove a fact" for a document kept on this device only (docs/device-only-records.md,
 * "Proving a number"): the holder's own choice on that record's page, off each time the page is
 * opened, with what would be published said first. Proving runs in the browser; the claim goes
 * to Midnight through the sponsor, and nothing goes to the registry. On in every build where
 * claims are (veilcore/chain/config.ts CLAIMS_READY decides that, as for any document). Not
 * called live on veilcore.org until one has been proved and checked there (config/copy.ts
 * DEVICE_ONLY_CLAIMS_RUN_ON_MAINNET). Off, the record's page says proving isn't offered for it.
 */
export const DEVICE_ONLY_CLAIMS_ENABLED = true;

/**
 * Paid plans (docs/billing.md; the registry's billing.js). Off unless the build says
 * VITE_PAID_PLANS=on, and the registry it talks to has BILLING=on. Off, nothing here shows and
 * nothing is checked: the registry's ceiling is the same for everyone. On, a holder without a
 * paid plan keeps the free number of records; adding past it stops (nothing held is touched,
 * every record keeps verifying), and a plan is bought on Paddle's own page, opened by the
 * registry: no payment company's code runs on this site.
 */
export const PAID_PLANS_ENABLED: boolean = import.meta.env.VITE_PAID_PLANS === 'on';
