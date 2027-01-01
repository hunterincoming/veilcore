// The English strings that differ in a mainnet build (`--mode mainnet`). en.ts holds the
// test-network wording; in a mainnet build every key here replaces it, in every language,
// because a draft translation of the test-network sentence would be wrong on mainnet. A
// language that has translated this overlay shows its own (Japanese: ja.ts, jaMainnet);
// change both together.
//
// Written to be true whether or not the first mainnet batch has been anchored yet: the
// main contract is on Midnight's main network, and records sealed here go into batches
// that are dated there (since 8 Nov 2026 by the sponsor's scheduled job, automatically;
// before that the operator anchored them by hand, see the registry README). Nothing here may
// say a batch has already been anchored on mainnet. The site still sends no transactions itself
// (licenses and lab agreements are simulated; a DNA report pairing is saved but not
// dated). Records sealed here are real records, so the mainnet site doesn't call itself
// a demo; only the simulated parts are named as simulated. The claims contract deploys right after the main one; until its address is
// pinned, the strings say it is not on the main network yet. A mainnet build cannot
// happen before the main contract's address is pinned (vite.config.ts), so none of this
// can be published early.
//
// The maintenance key: the site says the policy is decided only when
// docs/maintenance-policy.md's own status line says APPROVED (read at build time,
// scripts/maintenance-policy.mjs). The claims contract's lack of a maintenance key is
// mentioned only once its address is pinned: the operator tool deploys it on mainnet
// only with the authority retired (assertClaimsDeployAllowed, api/src/claims-api.ts).
//
// The dated update posts keep the network they ran on (Midnight's preprod test
// network): they are history, and the tests exempt them by key (DATED_POSTS).
//
// The check page reading Midnight itself (docs/check-on-chain.md): on mainnet it needs the
// read-only indexer relay, given at build time as VITE_INDEXER_RELAY_URL. `chainReads` is
// true when this build has one (CHAIN_READS, veilcore/chain/config.ts); until then the
// strings say the page will read Midnight once the relay is live, and that the date it
// shows is the registry's report.
//
// Every user-visible string here is listed for fact-checking in
// scratchpad/site-mainnet/new-copy.md.
// SPDX-License-Identifier: Apache-2.0

import type { StringKey } from './en';
import { LICENSE_PROOF_RUN_ON_MAINNET, PROVE_BY_LINK_RUN_ON_MAINNET } from '../config/copy';
import { applyLiveSwaps, withoutCadence, type LiveSwaps } from './mainnet-overlay';

type Overlay = Partial<Record<StringKey, string>>;

const common: Overlay = {
  'm.hero.status':
    "VeilCore's contract is on Midnight's main network. Records sealed on this site are real records: they go into batches that are dated there. Licenses and lab agreements here are still simulated.",
  'm.faq.3a':
    "It's built to be evidence, and our note for lawyers says what a record proves and what it doesn't. Records sealed here go into batches that are dated on Midnight's main network. Once a record's batch is anchored, the date shows the record existed by then; what that's worth in a dispute is for the court to weigh.",
  'm.stat2.b': 'Main network',
  'm.foot.about':
    "An open record format for plant, animal and microbial genetics. Records are dated by anchoring on Midnight's main network.",
  'm.get.2b':
    "They attach to the record. A licensee can prove they hold a live license without showing which one. A royalty or other obligation on a parent shows on every offspring both holders confirmed; VeilCore records it and doesn't collect it. Built into the contract on Midnight's main network; simulated on this website.",
  'm.demo.lede':
    "No sign-up, no wallet. Records you seal here are real records: each goes into a batch that is dated on Midnight's main network; its check page shows when its batch is anchored. Checking is free. Licenses and lab agreements are simulated, and DNA report pairings aren't dated. A record's name is locked like the rest; a check link carries it only if you switch that on.",
  // Dated posts: history, so they name the network the run was on (see DATED_POSTS).
  'm.post0.text':
    "Both contracts passed all 37 end-to-end checks on Midnight's preprod test network, including the new claims: a value, a range, a difference, an unchanged correction and a signature from a test lab key. Made-up marker data.",
  'm.post2.title': "A full run on Midnight's preprod test network",
  'm.post2.text':
    "The contract deployed to Midnight's preprod test network and passed all 26 end-to-end checks, using 16 of its 24 operations with real proofs.",
  'm.contact.1p': 'Make a record today. Write to us to fit it into the way you work.',

  // Records made here are real on mainnet: no "demo" labels.
  'm.nav.demo': 'Make a record',
  'm.foot.demo': 'Make a record',
  'm.hero.demoLabel': 'Live proof code',
  'm.demo.label': 'Use it',
  'm.demo.title1': 'Make a record',
  'm.demo.title2': 'or check one.',
  'm.demo.create.text': 'A plant, an animal or a document: seal it, save your backup, then see its page.',
  'm.demo.privacy': 'What this site keeps →',
  'm.faq.4link1': 'What this site keeps →',
  'm.faq.2a':
    'No. Making a record on this site and checking any record need no wallet, no sign-up and nothing to buy. Your browser keeps a random key that finds your records on our server. The proof code goes on Midnight, a network built for privacy. You never deal with it directly.',
  'm.for.1p':
    "Seal a record and pair its DNA report. If the plant turns up under another name, a lab can compare a new test with your report. On this website the pairing is saved with your record but not yet dated. VeilCore doesn't test DNA.",
  'm.for.3p':
    "Send material with a lab code. The lab signs a receipt with its own key, so the record shows a second party. The receipt is a real signature, kept by VeilCore's registry, not on the chain. Terms such as no propagation are practice only on this website.",
  // "Prove it" by link needs the browser to send a transaction, which this site doesn't.
  'm.for.6p':
    "They send you a link. You tap once, and their page checks on the network that you control your record's own key. Your record named that key when it was sealed, so it can't be swapped. It says nothing about who you are or who bred the plant. This website can't do it yet.",
  'footer.privacy': 'Privacy policy',
  'title.privacy': 'Privacy policy',
  'm.privacy.label': 'Site privacy',
  'm.privacy.title': 'What this site keeps.',

  'm.privacy.lede':
    "This note covers this website: your records, your agreements and royalties, what goes on Midnight, and the helper. Records you seal here are real records: they go into batches that are anchored on Midnight's main network automatically.",
  'm.privacy.stored.title': 'Stored on our server',
  'm.privacy.stored.text':
    "Your records and agreements, locked by your browser before they are sent: each record's name, breeder, species, dates, notes, reference numbers, parents, the codes and file names of the photos and lab reports you add, agreement terms and counterparties, the quantity and note you send a lab, the sample details you and the lab write (sample ID, seal number, where and when it was taken, a witness, how it arrived), the names you give recipients, and each record's own secret keys. Our server stores them locked, and we don't have the key: it is in your browser and your backup file. The sample details' key also travels in the lab code, so the lab can open them. If you choose, a record's name also travels in a check link you make, after the #. A browser doesn't send that part when it opens the link, but the link goes whole to anyone you send it to and to any site you paste it into, a partner's form included. Our server can read: each record's ID; its proof code, key binding and profile type; a code made from its name, which says nothing about the name without the key in your check link; its correction links (which record a correction replaces, which fields it changed, and when); when the server first saw it; how many times it was saved, and when it was last saved; roughly how large it is (its size bucket); what you choose to show on its check page (its name, if you choose to show it, and whether a DNA report is saved, as a code that says nothing about the file without the key in your check link); the parent links you register; and its batch and date stamp. If an agreement has a royalty on offspring, our server can read which record it covers and when it took effect, and anyone can ask whether that record carries one: the lineage check needs it. For a delivery: which record it came from, which holder account received it, when it was received, and a tag in place of the recipient's name. For labs: the public signing key and the signatures they make. A lab's receipts and reports about your record are private: our server shows them only to you, the lab and whoever sent the lab the sample, unless you choose to show them on your check link. If you show whether a DNA report is saved, your check page also says, for each receipt, that a lab received a sample and whether what arrived matches what was sent, without the lab's name. A lab's signature on a report names the report bound to your record with a key only you and the lab hold; one made before 17 October 2026 names the report file's SHA-256, which our server shows only to you, the lab and whoever sent the lab the sample. Requests to prove a record's key, with the name the asker typed, kept for 7 days: our server learns which on-chain key each request names. The prove and check pages never send your holder key. Your holder key, which your browser sends with every save so the server can find your records; the server keeps only a one-way digest of it. Text saved before locking was removed from our server on 18 October 2026, and the off-site backups made before then can no longer be opened: we destroyed their key the same day. Locked lab reports a lab sends you: stored locked, without the key, and deleted after 180 days. The server is VeilCore's registry, hosted on Railway.",
  'm.privacy.test.title': "Dated on Midnight's main network",
  'm.privacy.test.text':
    "Your record's proof code goes into a batch, and the batch is anchored on Midnight's main network automatically. What you typed and your files are never sent to the network; what is, is listed under “What goes on Midnight”. Once on the network, it is permanent: nobody, including us, can delete it.",
  'm.privacy.madeup.title': 'What strangers can see',
  'm.privacy.madeup.text':
    "A record's name is stored locked, like everything else you type into a record, unless you choose to show it on its check page. A check link you make carries the name after the # only if you switch that on; then the people you send it to see it, and so does anyone they pass the link on to. The sample details you and a lab write are stored locked too. A lab's receipts and reports about your record are private: only you, the lab and whoever sent the lab the sample see them, unless you show them on your check link. If you show whether a DNA report is saved, your check page also says, for each receipt, that a lab received a sample and whether what arrived matches what was sent, without the lab's name. Your DNA files never leave your device. Lab reports travel locked.",
  'm.privacy.delete.text':
    "We can delete what our server holds for your records: email hunter@veilcore.org with the records' identifiers. A batch's code already anchored on Midnight stays there.",
};

/** The claims contract's address is pinned: it is on the main network. */
const claimsLive: Overlay = {
  'm.claims.status':
    "A second Midnight contract, on Midnight's main network. Before launch it passed every end-to-end check, with made-up marker data. It isn't on this website yet.",
  'm.stat2.s':
    "Both contracts are on Midnight's main network. Records sealed on this site go into batches that are dated there.",
};

/** "Prove a fact" is on this website (the sponsor pays for VeilCore's claims contract). */
export const CLAIMS_ON_SITE: Overlay = {
  'm.claims.status':
    "A second Midnight contract, on Midnight's main network. On this website you can use it to prove a fact from a certificate or lab result sealed with its numbers: that a number is at most or at least a limit or exactly a value, or that a result is “not detected”, without showing the rest. Use a computer; phones haven't been tried. Two more kinds are on this website and have run on Midnight's main network, both on numbers you typed in: that two of your records differ, and that a correction changed only some numbers. A link that also names a lab's signature on both records is built, not yet run on Midnight's main network.",
};

/** Not pinned yet: the main contract is live, the claims contract is still to follow. */
const claimsPending: Overlay = {
  'm.claims.status':
    "A second Midnight contract. It passed every end-to-end check in pre-launch testing, with made-up marker data. It isn't on Midnight's main network yet, and isn't on this website.",
  'm.stat2.s':
    "The main contract is on Midnight's main network. Records sealed on this site go into batches that are dated there. The claims contract follows.",
};

/**
 * The update posts that are dated history. They say "preprod test network" on the mainnet
 * site too, because that is where those runs happened.
 */
export const DATED_POSTS: readonly StringKey[] = ['m.post0.text', 'm.post2.title', 'm.post2.text'];

const KEY_HOLDERS =
  "One maintenance key can change how VeilCore's main contract on Midnight works. Whoever holds it can add or replace the contract's operations, which could take over any record's identity, add licenses for any issuer, add or remove obligations and parent links, or switch operations off. It cannot backdate the network's block times, and every change shows on chain. It can't change or remove a batch that's already anchored, or the date it gives a record: that is in the transaction that anchored it, which nobody can alter. Today the key is on paper, one copy with each founder, and either copy alone can use it. Moving it to three keys, where two must agree, was planned before Midnight's Ledger 9 upgrade on 6 November 2026 and has not been done. The network still accepts the key, so treat it as live. Anyone can check the contract's change counter on a Midnight explorer, and any change raises it.";
const CLAIMS_NO_KEY = ' The claims contract has no maintenance key: nobody, including us, can change it.';

/** Who can change the contracts. "Decided" only when the policy's status line says APPROVED. */
const keyStrings = (claimsOnMainnet: boolean, policyApproved: boolean): Overlay => ({
  // Both contracts are shown once the claims address is pinned; otherwise the title stays singular.
  ...(claimsOnMainnet ? { 'm.status.keyTitle': 'Who can change the contracts.' } : {}),
  'm.status.keyText':
    KEY_HOLDERS +
    (policyApproved
      ? ' Every use is announced publicly, under a written maintenance policy.'
      : ' A policy for using it is proposed, not decided.') +
    (claimsOnMainnet ? CLAIMS_NO_KEY : ''),
  'm.status.keyLink': policyApproved ? 'Read the maintenance policy →' : 'Read the proposed policy →',
});

const TECH_HEAD =
  "Recomputing a record's proof code needs only SHA-256 and the open spec. Its inclusion proof ties that proof code to a batch's code anchored on Midnight, and the transaction that anchored it gives the batch's date. The evidence bundle's verify.html does the recomputing offline and names the transaction and root to look up.";
const TECH_TAIL =
  ' Records sealed since 14 October name their own key, so checking them also needs spec section 3.6.1, in the spec on this site and in SDK 0.16.0 and later. Looking a record up by its identifier on this site uses our server.';
/** Before the relay: what the check page does today, and that you can look it up yourself. */
const RELAY_PENDING =
  " The check page will read Midnight itself once our read-only relay is live; until then it says the date is our registry's report, and you can look the transaction up yourself.";

/** Whether the check page reads Midnight itself in this build. */
const chainStrings = (chainReads: boolean): Overlay =>
  chainReads
    ? {
        'm.tech.check.p': `${TECH_HEAD} The check page looks that transaction up on Midnight itself.${TECH_TAIL}`,
        'm.live.chain.main': 'Yes.',
        'm.privacy.hosts.text':
          "This website is hosted on Vercel, which logs IP addresses and requests. Our registry server, and the read-only service that passes this page's reads of the network, run on Railway, which logs IP addresses and requests. That service reads the network through Blockfrost or Demeter (TxPipe), while we move from the first to the second.",
      }
    : {
        'm.tech.check.p': `${TECH_HEAD}${RELAY_PENDING.replace(/\.$/, ' on a Midnight explorer.')}${TECH_TAIL}`,
      };

/** Replace one passage of a string; throws if it is not there, so a copy edit can't silently skip it. */
export const swapIn = (text: string | undefined, from: string, to: string): string => {
  if (!text || !text.includes(from)) throw new Error(`mainnet copy: "${from}" not found`);
  return text.replace(from, to);
};

/**
 * The mainnet sponsor is live (VEILCORE_MAINNET_SPONSOR at deploy, scripts/deploy-mainnet.mjs):
 * batches are anchored by its job, and the browser sends the record-key stamp, the proof by
 * link and the DNA pairing date, with VeilCore paying the fee. The deploy checks the sponsor
 * is on mainnet, VeilCore's contract and synced, and that its anchoring job is on.
 */
const sendsStrings = (o: Overlay): Overlay => ({
  'm.hero.status': swapIn(
    o['m.hero.status'],
    'they go into batches that are dated there.',
    'they go into batches that are anchored there automatically. Dating a DNA report works here too, and VeilCore pays the network fee.',
  ),
  'm.faq.3a': swapIn(
    o['m.faq.3a'],
    "that are dated on Midnight's main network.",
    "that are anchored on Midnight's main network automatically.",
  ),
  'm.demo.lede': swapIn(
    swapIn(
      swapIn(
        o['m.demo.lede'],
        "that is dated on Midnight's main network;",
        "that is anchored on Midnight's main network automatically;",
      ),
      'Checking is free.',
      'Checking is free, and VeilCore pays the network fee for what your browser sends.',
    ),
    "Licenses and lab agreements are simulated, and DNA report pairings aren't dated.",
    'Licenses and lab agreements are simulated.',
  ),
  'm.privacy.test.text':
    "Your record's proof code goes into a batch, and the batch is anchored on Midnight's main network automatically. When you date your record's own key, prove a record by link or date a DNA report pairing, your browser sends that transaction itself, through VeilCore's fee service, which pays the fee. What you typed and your files are never sent to the network; what is, is listed under “What goes on Midnight”. Once on the network, it is permanent: nobody, including us, can delete it.",
  'm.privacy.hosts.text':
    "This website is hosted on Vercel, which logs IP addresses and requests. Our registry server, and the service that pays the network fee and passes this page's reads of the network, run on Railway, which logs IP addresses and requests. That service reads the network through Blockfrost or Demeter (TxPipe), while we move from the first to the second.",
  'm.stat2.s': swapIn(o['m.stat2.s'], 'that are dated there.', 'that are anchored there automatically.'),
  'm.for.1p': swapIn(
    o['m.for.1p'],
    'On this website the pairing is saved with your record but not yet dated.',
    'On this website you can date the pairing from your browser, and nobody can copy it to their own record.',
  ),
  // Proving a record by link has worked on veilcore.org since 27 Nov 2026 (config/copy.ts).
  'm.for.6p': swapIn(
    o['m.for.6p'],
    " This website can't do it yet.",
    PROVE_BY_LINK_RUN_ON_MAINNET
      ? " This works on veilcore.org, on Midnight's main network."
      : ' Not yet tried on the main network.',
  ),
  'm.live.stamp.main':
    "Yes. Batches are dated automatically, and that dates your record. Your browser also date stamps your record's own key, which dates only the key.",
  'm.live.dna.main': 'Yes, sent from your browser. VeilCore pays the fee.',
});

/**
 * Licenses switched on at veilcore.org (config/copy.ts AGREEMENTS_LIVE, with the sponsor live):
 * the sentences that called licenses and lab agreements simulated say they are made here.
 * Paying royalties on Midnight stays on test networks (ONCHAIN_PAYMENTS), so nothing here says
 * payments move on the main network.
 */
export const LIVE_SWAPS: LiveSwaps = {
  'm.hero.status': [
    'Licenses and lab agreements here are still simulated.',
    "Licenses and lab agreements are made here too, between the two parties' own browsers.",
  ],
  'm.get.2b': [
    "Built into the contract on Midnight's main network; simulated on this website.",
    "Licenses are made from this website, on Midnight's main network. A license holder can prove a license is in force without showing it, by answering a link made on the record's check page" +
      (LICENSE_PROOF_RUN_ON_MAINNET ? '.' : '; that has not been tried on the main network yet.'),
  ],
  'm.demo.lede': ['Licenses and lab agreements are simulated.', 'Licenses and lab agreements go on Midnight too.'],
  'm.for.3p': [
    'Terms such as no propagation are practice only on this website.',
    'Terms such as no propagation go in a lab agreement, which you and the lab make on Midnight.',
  ],
};

/** The overlay for a mainnet build. */
export const mainnetStrings = ({
  claimsOnMainnet,
  policyApproved,
  chainReads = false,
  chainSends = false,
  agreementsLive = false,
  claimsOnSite = false,
}: {
  claimsOnMainnet: boolean;
  policyApproved: boolean;
  /** The check page reads Midnight itself (a read-only relay is configured). */
  chainReads?: boolean;
  /** The browser sends transactions and batches are anchored automatically (the mainnet sponsor is live). */
  chainSends?: boolean;
  /** Licenses are switched on (AGREEMENTS_LIVE); applied only with chainSends. */
  agreementsLive?: boolean;
  /** Mainnet: the site offers "prove a fact" (the sponsor pays for VeilCore's claims contract). Applied only with chainSends. */
  claimsOnSite?: boolean;
}): Overlay => {
  const o: Overlay = {
    ...common,
    ...(claimsOnMainnet ? claimsLive : claimsPending),
    ...keyStrings(claimsOnMainnet, policyApproved),
    ...chainStrings(chainReads),
  };
  if (!chainSends) return withoutCadence(o);
  const sent = { ...o, ...sendsStrings(o), ...(claimsOnMainnet && claimsOnSite ? CLAIMS_ON_SITE : {}) };
  return withoutCadence(agreementsLive ? { ...sent, ...applyLiveSwaps(sent, LIVE_SWAPS, 'en') } : sent);
};
