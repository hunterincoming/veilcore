#!/usr/bin/env node
// The committee tools that never touch a network: make a key, check a stored key, read a
// request, sign a request, confirm a new committee. Each holder runs these on their own computer.
//
//   node scripts/committee/cli.mjs keygen --holder mako --paper
//   node scripts/committee/cli.mjs keygen --holder mako --out /Volumes/KEYS/mako-key.json
//   node scripts/committee/cli.mjs keygen --practice --holder practice-mako --out /tmp/x/mako.key
//   node scripts/committee/cli.mjs check  --card committee-key-mako.json [--key-file FILE]
//   node scripts/committee/cli.mjs cards  [--dir FOLDER]     the public cards here, to compare on a call
//   node scripts/committee/cli.mjs read   --request request.json
//   node scripts/committee/cli.mjs sign   --request request.json [--key-file FILE] [--out FILE]
//   node scripts/committee/cli.mjs confirm --record dry-run-....json --card committee-key-mako.json
//                                          [--key-file FILE] [--out FILE]
//
// The third key as a spare in two parts (docs/maintenance-committee.md, "The spare key in two parts"):
//
//   node scripts/committee/cli.mjs keygen --holder spare-part-mako --paper      each founder, his part
//   node scripts/committee/cli.mjs spare-card --mine committee-key-spare-part-mako.json
//                                             --theirs committee-key-spare-part-hunter.json
//   node scripts/committee/cli.mjs check   --card committee-key-spare-part-mako.json
//   node scripts/committee/cli.mjs confirm --record dry-run-....json --card committee-key-spare-part-mako.json
//   node scripts/committee/cli.mjs sign    --request request.json --my-part-card <my NEW part's card>
//                                          signing any change that installs a new spare
//   node scripts/committee/cli.mjs sign    --request request.json --spare-card committee-key-spare.json
//                                          --my-part-card <my NEW part's card> [--second-request FILE]
//                                          a recovery only: both OLD parts typed
//
// spare-card adds the two parts' PUBLIC keys; it asks for no key. sign --spare-card is the one
// place the spare is put together, in memory, for the one change it may sign: replacing a lost
// key in a change that also installs a new spare. The whole spare is never shown or written.
//
// keygen --practice makes a rehearsal card: marked as practice, named practice-..., and refused
// on mainnet by every tool. confirm is what each holder of a NEW committee does just before it
// is sent: sign the dry run's check code with the stored key, so a key that cannot sign is
// found while it is still harmless.
// A signing key is shown on screen only in --paper mode, and is never written to a log.
// With --out it is written to a file you choose (0600, never over an existing file) and
// not shown. Without --key-file, a key is typed in from paper, hidden.
// SPDX-License-Identifier: Apache-2.0

import { createHash } from 'node:crypto';
import {
  closeSync,
  constants,
  existsSync,
  fsyncSync,
  openSync,
  readFileSync,
  readdirSync,
  realpathSync,
  writeSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { sampleSigningKey } from 'ledger-v9-committee';
import { isMainnetAddress, mainnetPinnedContracts } from './pins.mjs';
import {
  DRY_RUN_FORMAT,
  PRACTICE_PREFIX,
  checkKeyCard,
  cleanHex,
  describeRequest,
  fingerprint,
  groupHex,
  isPartHolder,
  isPracticeCard,
  isSpareCard,
  isSpareHolder,
  keyMatchesCard,
  makeConfirmation,
  makeKeyCard,
  makeSpareCard,
  newCommittee,
  ownPartProblems,
  parseSigningKey,
  partIndexOf,
  rebuildRequest,
  signRequest,
  signWithSpare,
  spareUseProblems,
} from './core.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export class Stop extends Error {}

/** Flags as a map: --name value, or --flag alone (true). */
export const parseArgs = (argv) => {
  const [command, ...rest] = argv;
  const flags = {};
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (!a.startsWith('--')) throw new Stop(`Unexpected "${a}". Options start with --.`);
    const name = a.slice(2);
    const next = rest[i + 1];
    if (next === undefined || next.startsWith('--')) flags[name] = true;
    else {
      flags[name] = next;
      i++;
    }
  }
  return { command, flags };
};

/**
 * Where a key file must NOT go: inside this repository (git could publish it), or a folder
 * a cloud service copies (iCloud, including a Mac's synced Desktop and Documents; Dropbox;
 * Google Drive; OneDrive). Returns the reason, or null.
 */
export const unsafeKeyPath = (file, home = os.homedir(), repo = REPO_ROOT) => {
  const p = path.resolve(file);
  const inside = (dir) => p === dir || p.startsWith(dir + path.sep);
  if (inside(repo)) return 'it is inside the VeilCore code folder, which git could publish';
  const synced = [
    [/\/Library\/Mobile Documents\//, 'iCloud Drive'],
    [/\/Library\/CloudStorage\//, 'a cloud storage folder'],
    [/\/(Dropbox|Google Drive|GoogleDrive|OneDrive|iCloud Drive|Box)( [^/]*)?\//i, 'a cloud-synced folder'],
  ];
  for (const [re, what] of synced) if (re.test(p + path.sep)) return `it is in ${what}`;
  if (inside(path.join(home, 'Desktop')) || inside(path.join(home, 'Documents')))
    return 'Desktop and Documents are often copied to iCloud on a Mac';
  return null;
};

/** Write a secret file: only for this user (0600), never over an existing file. */
export const writeSecretFile = (file, text) => {
  const fd = openSync(file, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL, 0o600);
  try {
    writeSync(fd, text);
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
};

/** Write a public file (a key card, a request, a signature), never over an existing file. */
export const writeNewFile = (file, text) => {
  const fd = openSync(file, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL, 0o644);
  try {
    writeSync(fd, text);
  } finally {
    closeSync(fd);
  }
};

const readJson = (file, what) => {
  if (typeof file !== 'string') throw new Stop(`Say which ${what} file: --${what} FILE.`);
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    throw new Stop(`Could not read the ${what} file ${file}: ${e instanceof Error ? e.message : String(e)}`);
  }
};

/** A key file written by keygen --out: the signing key inside, checked. */
export const readKeyFile = (file) => {
  const k = readJson(file, 'key-file');
  const r = parseSigningKey(k?.signingKey);
  if ('problem' in r) throw new Stop(`The key file ${file} does not hold a valid key: ${r.problem}`);
  return r.value;
};

/** Said before a key is shown or asked for, in a window where typing could not be hidden. */
export const CANNOT_HIDE =
  'This window cannot hide what you type, so a key typed here would show on the screen. Nothing was made or ' +
  'signed. On a Mac use the Terminal app; on Windows use Command Prompt, not Git Bash. Then run the same command again.';

/** Questions on one readline; `hidden` mutes what is typed (a key from paper). */
export const makeIo = (input = process.stdin, output = process.stdout) => {
  // The real keyboard outside a real terminal (Git Bash on Windows, output sent to a file):
  // readline cannot take the keyboard, so the window itself would echo a key as it is typed.
  const canHide = input !== process.stdin || Boolean(input.isTTY && output.isTTY);
  let muted = false;
  const screen = new Writable({
    write(chunk, _e, done) {
      if (!muted) output.write(chunk);
      done();
    },
  });
  Object.defineProperty(screen, 'columns', { get: () => output.columns });
  // On a terminal, readline takes the keyboard (raw mode) and does its own echo through
  // `screen`, so muting `screen` hides a key as it is typed. Piped input (tests) has no echo.
  const rli = createInterface({
    input,
    output: screen,
    terminal: Boolean(input.isTTY && output.isTTY),
    historySize: 0,
  });
  const lines = rli[Symbol.asyncIterator]();
  const ask = async (q) => {
    output.write(q);
    const r = await lines.next();
    if (r.done) throw new Stop('Stopped: no more input.');
    return r.value.trim();
  };
  return {
    canHide,
    say: (text = '') => output.write(`${text}\n`),
    ask,
    hidden: async (q) => {
      if (!canHide) throw new Stop(CANNOT_HIDE);
      muted = true;
      try {
        return await ask(q);
      } finally {
        muted = false;
        output.write('  (hidden)\n');
      }
    },
    /** Clear the screen and, on most Mac terminals, its scrollback. */
    wipe: () => output.isTTY && output.write('\x1b[2J\x1b[3J\x1b[H'),
    close: () => rli.close(),
  };
};

/** A key typed in from paper, hidden; asked again until it parses, blank stops. */
const askKey = async (io, prompt) => {
  for (;;) {
    const typed = await io.hidden(prompt);
    if (typed === '') throw new Stop('Stopped: no key was typed. Nothing was signed.');
    const r = parseSigningKey(typed);
    if ('value' in r) return r.value;
    io.say(`${r.problem} Try again, or press Enter on an empty line to stop.`);
  }
};

/**
 * Typing a key back from paper: what is wrong, in words that say where to look. It names the
 * group of 8 that differs, never a character of it.
 */
const typedBackProblem = (typed, key) => {
  const t = cleanHex(typed);
  if (t.length !== key.length || /[^0-9a-f]/.test(t)) {
    const r = parseSigningKey(typed);
    if ('problem' in r) return r.problem;
  }
  const wrong = (key.match(/.{8}/g) ?? []).flatMap((g, i) => (t.slice(i * 8, i * 8 + 8) === g ? [] : [i + 1]));
  return wrong.length === 1
    ? `Group ${wrong[0]} of 8 does not match.`
    : `Groups ${wrong.slice(0, -1).join(', ')} and ${wrong.at(-1)} of 8 do not match.`;
};

const WARN_FILE = [
  'THIS FILE IS A VEILCORE MAINTENANCE COMMITTEE SIGNING KEY.',
  'Together with one other committee key it can change the VeilCore contract on Midnight.',
  'Keep it offline: on a USB drive kept in a safe place, not on a laptop, not in iCloud,',
  'Dropbox, Google Drive, email, chat, a notes app, a password manager or a photo.',
  'Never send it to anyone, including other VeilCore people. Nobody will ever ask for it.',
].join(' ');

const keygen = async (flags, io) => {
  const holder = String(flags.holder ?? '');
  if (!/^[a-z0-9][a-z0-9-]{0,31}$/.test(holder))
    throw new Stop('Say whose key this is: --holder NAME (small letters, digits, dashes; like --holder mako).');
  const practice = flags.practice !== undefined;
  if (practice && flags.practice !== true) throw new Stop('--practice takes no value. Nothing was made.');
  if (practice && !holder.startsWith(PRACTICE_PREFIX))
    throw new Stop(
      `A practice key's holder name must start with "${PRACTICE_PREFIX}": --practice --holder ${PRACTICE_PREFIX}${holder}. Nothing was made.`,
    );
  if (!practice && holder.startsWith(PRACTICE_PREFIX))
    throw new Stop(
      `A holder name that starts with "${PRACTICE_PREFIX}" is for rehearsals: add --practice. Nothing was made.`,
    );
  if (isSpareHolder(holder))
    throw new Stop(
      `"${holder}" is the name of the spare's own card, which nobody makes a key for. Each founder makes his part ` +
        `(--holder ${practice ? PRACTICE_PREFIX : ''}spare-part-NAME), then spare-card builds the spare's card. Nothing was made.`,
    );
  const part = isPartHolder(holder);
  const paper = flags.paper === true;
  const out = typeof flags.out === 'string' ? path.resolve(flags.out) : undefined;
  if (paper === (out !== undefined))
    throw new Stop('Choose one: --paper (write it on paper) or --out FILE (a key file).');
  const cardFile = path.resolve(typeof flags.card === 'string' ? flags.card : `committee-key-${holder}.json`);
  if (existsSync(cardFile))
    throw new Stop(
      `${cardFile} already exists: a key with this name was made before. Nothing was made. If you are making it again ` +
        'because the first one went wrong, rename the old card first (put "old-" in front of its name), tear up both ' +
        'old sheets, run this again, and send the new card. If the old key is already in use, stop and ask.',
    );
  if (paper && io.canHide === false) throw new Stop(CANNOT_HIDE);
  if (out !== undefined) {
    const why = unsafeKeyPath(out);
    if (why !== null)
      throw new Stop(`Not writing the key to ${out}: ${why}. Use a USB drive (on a Mac, /Volumes/NAME/...).`);
    if (existsSync(out)) throw new Stop(`${out} already exists. A key file is never written over. Nothing was made.`);
  }

  const key = sampleSigningKey().value;
  const card = makeKeyCard(holder, key, undefined, { practice });
  if (practice)
    io.say('PRACTICE KEY: for a rehearsal only. Its card is marked as practice and is refused on mainnet.');
  if (paper) {
    io.say('');
    if (part) {
      io.say('  YOUR PART OF THE SPARE KEY. This is NOT your own committee key: it is one of the two parts of the');
      io.say('  spare, and useless without the other founder\'s part. Write it on paper now, twice, on two sheets,');
      io.say('  and label both "spare, my part". Keep them apart from the sheets of your own key. The spaces are');
      io.say('  only to make copying easier. It is shown once and kept nowhere else: not on this computer, not in a log.');
    } else {
      io.say('  YOUR COMMITTEE SIGNING KEY. Write it on paper now, twice, on two sheets, and label both "my key".');
      io.say('  The spaces are only to make copying easier. It is shown once and kept nowhere else: not on this');
      io.say('  computer, not in a log.');
    }
    io.say('');
    io.say('  Only the digits 0 to 9 and the letters a to f are used: there is no letter o and no letter l.');
    io.say('  Do not photograph it, copy it with the mouse, or show this window on a call.');
    io.say('');
    io.say(`  ${groupHex(key)}`);
    io.say('');
    for (;;) {
      const ok = (await io.ask('Type WRITTEN once both sheets are written and checked: ')).toUpperCase();
      if (ok === 'WRITTEN') break;
    }
    io.wipe();
    for (;;) {
      const back = await io.hidden(
        'Now type the key back FROM THE SECOND SHEET (spaces fine; nothing shows; SHOW to see it again): ',
      );
      if (back.toUpperCase() === 'SHOW') {
        io.say(`\n  ${groupHex(key)}\n`);
        continue;
      }
      if (keyMatchesCard(back, card)) break;
      io.say(
        `That does not match. ${typedBackProblem(back, key)} Nothing is wrong yet: look at the second sheet, type it ` +
          'again, and if the sheet itself is wrong type SHOW, correct BOTH sheets, and go on.',
      );
    }
    io.wipe();
    io.say('Your paper copy matches. The key is not stored on this computer.');
  } else {
    writeSecretFile(
      out,
      `${JSON.stringify(
        practice
          ? {
              warning: 'A PRACTICE key for a VeilCore rehearsal. It protects nothing. Delete it afterwards.',
              practice: true,
              holder,
              publicKey: card.publicKey,
              signingKey: key,
            }
          : { warning: WARN_FILE, holder, publicKey: card.publicKey, signingKey: key },
        null,
        2,
      )}\n`,
    );
    if (keyMatchesCard(readKeyFile(out), card) !== true)
      throw new Stop('The key file did not read back correctly. Delete it and try again.');
    io.say(`Key written to ${out} (only you can read it). It was not shown on screen.`);
    io.say(
      'Move it to an offline USB drive now if it is not on one, and keep a second copy (paper, or a second drive).',
    );
  }
  writeNewFile(cardFile, `${JSON.stringify(card, null, 2)}\n`);
  io.say('');
  if (part) {
    io.say(`Your part's public card written to ${cardFile}. It holds no secret: send it to the other founder.`);
    io.say(`Your part's public key: ${card.publicKey}`);
    io.say(`Your part's fingerprint: ${fingerprint(card.publicKey)}`);
    io.say("Next, once you have the other founder's part card: spare-card --mine <this card> --theirs <their card>.");
    return;
  }
  io.say(`Public key card written to ${cardFile}. It holds no secret: send it to the other founder.`);
  io.say(`Your public key: ${card.publicKey}`);
  io.say(`Fingerprint to read out loud when you confirm it: ${fingerprint(card.publicKey)}`);
};

/**
 * The public cards in a folder, for the call where two founders compare them: each card checked
 * (its proof, and the spare against the two parts), and every fingerprint worked out here from
 * the key itself, never read from the card's own text. It asks for no key and writes nothing.
 */
const cards = async (flags, io) => {
  if (flags.dir === true) throw new Stop('--dir needs a folder.');
  const dir = path.resolve(typeof flags.dir === 'string' ? flags.dir : '.');
  let names;
  try {
    names = readdirSync(dir).filter((n) => /^committee-key.*\.json$/i.test(n)).sort();
  } catch (e) {
    throw new Stop(`Could not read the folder ${dir}: ${e instanceof Error ? e.message : String(e)}`);
  }
  if (names.length === 0)
    throw new Stop(`There are no cards in ${dir}. Go to the folder your cards are in (veilcore-v2/keys) and run this again.`);
  const found = [];
  for (const name of names) {
    const c = checkKeyCard(readJson(path.join(dir, name), 'card'));
    if (!c.ok) throw new Stop(`STOP. ${name}: ${c.problem} Ask for that card again.`);
    const twin = found.find((f) => f.holder === c.holder);
    if (twin !== undefined)
      throw new Stop(`STOP. Two files are both the card of "${c.holder}": ${twin.name} and ${name}. Keep only the right one here.`);
    found.push({ ...c, name });
  }
  const spare = found.find((f) => f.parts !== undefined);
  const parts = found.filter((f) => isPartHolder(f.holder));
  const keys = found.filter((f) => f !== spare && !parts.includes(f));
  const line = (f) => `  ${f.holder.padEnd(28)}${fingerprint(f.publicKey)}${f.practice ? '   (PRACTICE)' : ''}`;
  io.say('The public cards in this folder, each checked. No key is asked for.');
  io.say('');
  for (const f of [...keys, ...(spare === undefined ? [] : [spare])]) io.say(line(f));
  if (parts.length > 0) io.say('The parts of the spare:');
  for (const f of parts) io.say(line(f));
  io.say('');
  if (new Set(found.map((f) => f.practice)).size > 1)
    throw new Stop('STOP. Practice cards and real cards are mixed in this folder. Move the practice cards out.');
  const missing = [
    ...(keys.length < 2 ? [keys.length === 0 ? "both founders' key cards" : "one founder's key card"] : []),
    ...(parts.length < 2 ? [parts.length === 0 ? "both founders' spare-part cards" : "one founder's spare-part card"] : []),
  ];
  if (missing.length > 0) throw new Stop(`Not complete yet: ${missing.join(' and ')} still to come.`);
  if (spare === undefined) throw new Stop('Not complete yet: now build the spare\'s card with spare-card, then run this again.');
  if (keys.length > 2 || parts.length > 2)
    throw new Stop('STOP. There are more cards here than the two founders\' keys, the two parts and the spare. Keep only those five here.');
  if (!parts.every((f) => spare.parts.some((p) => p.holder === f.holder && p.publicKey === f.publicKey)))
    throw new Stop("STOP. The spare's card was not built from the two part cards in this folder. Build it again with spare-card.");
  io.say('All five cards are here, and the spare is built from these two parts.');
  io.say('On the call, each of you reads the three top lines out loud. Both computers must show the same three.');
  io.say('If any differs, stop: a card was changed on the way.');
};

/**
 * Build the spare's card from the two founders' part cards. Public data only: it adds the two
 * parts' public keys and asks for no key. Both founders run it and must get the same
 * fingerprint, which they read to each other on a call.
 */
const spareCard = async (flags, io) => {
  if (typeof flags.mine !== 'string' || typeof flags.theirs !== 'string')
    throw new Stop(
      "Give both part cards: --mine FILE (the card keygen wrote for your part) and --theirs FILE (the other founder's). Nothing was made.",
    );
  const mine = readJson(flags.mine, 'mine');
  const theirs = readJson(flags.theirs, 'theirs');
  let card;
  try {
    card = makeSpareCard(mine, theirs);
  } catch (e) {
    throw new Stop(`${e instanceof Error ? e.message : String(e)} Nothing was made.`);
  }
  const out = path.resolve(typeof flags.out === 'string' ? flags.out : `committee-key-${card.holder}.json`);
  if (existsSync(out)) throw new Stop(`${out} already exists. Nothing was made. Choose another --out name.`);
  writeNewFile(out, `${JSON.stringify(card, null, 2)}\n`);
  if (card.practice === true)
    io.say('PRACTICE SPARE: for a rehearsal only. Its card is marked as practice and is refused on mainnet.');
  io.say(`The spare key's public card written to ${out}. It holds no secret, and no key was asked for.`);
  io.say('The spare is the sum of two parts, one made by each founder. It has not been put together:');
  for (const p of card.parts) io.say(`  part ${p.holder}: ${fingerprint(p.publicKey)}`);
  io.say(`The spare's public key: ${card.publicKey}`);
  io.say(`Fingerprint to read out loud to the other founder: ${fingerprint(card.publicKey)}`);
  io.say('Both of you must see the same fingerprint. If not, a part card was changed on the way: stop.');
  io.say('To see all the cards in a folder at once, for the call: node scripts/committee/cli.mjs cards');
};

const check = async (flags, io) => {
  const card = readJson(flags.card, 'card');
  const c = checkKeyCard(card);
  if (!c.ok) throw new Stop(c.problem);
  if (c.parts !== undefined) {
    // The spare's card: check ONE part against it. The spare is never put together to be checked.
    const key =
      typeof flags['key-file'] === 'string'
        ? readKeyFile(flags['key-file'])
        : await askKey(io, 'Your part of the spare key, from paper (nothing shows): ');
    const place = partIndexOf(key, card);
    if (place < 0)
      throw new Stop(
        `That is NOT either part of this spare (${fingerprint(c.publicKey)}). Check the copy for a typo, and that ` +
          'it is the sheet labelled "spare, my part" and not your own key.',
      );
    io.say(
      `OK: this copy is ${c.parts[place].holder} (${fingerprint(c.parts[place].publicKey)}), one of the two parts of ` +
        `the spare key (${fingerprint(c.publicKey)}). The card's proofs are valid, and its key is the sum of its two parts.`,
    );
    io.say('Only your part was checked. The spare was not put together.');
    if (c.practice) io.say('This is a PRACTICE card: for a rehearsal only. It is refused on mainnet.');
    return;
  }
  const part = isPartHolder(c.holder);
  const key =
    typeof flags['key-file'] === 'string'
      ? readKeyFile(flags['key-file'])
      : await askKey(
          io,
          part ? 'Your part of the spare key, from paper (nothing shows): ' : 'Your committee key, from paper (nothing shows): ',
        );
  if (!keyMatchesCard(key, card))
    throw new Stop(
      `That key is NOT the one on ${c.holder}'s card (${fingerprint(c.publicKey)}). Check the copy for a typo.` +
        (part ? ' Check it is the sheet labelled "spare, my part" and not your own key.' : ''),
    );
  if (part)
    io.say(
      `OK: this copy is ${c.holder} (${fingerprint(c.publicKey)}), your part of the spare key, and the card's proof ` +
        'is valid. Only your part was checked. The spare was not put together.',
    );
  else io.say(`OK: this copy is ${c.holder}'s committee key (${fingerprint(c.publicKey)}), and the card's proof is valid.`);
  if (c.practice) io.say('This is a PRACTICE card: for a rehearsal only. It is refused on mainnet.');
};

/**
 * The mainnet contracts this tool signs and confirms for: version 1's main contract and
 * version 2's main and claims contracts, each by its pinned address (pins.mjs). Empty when the
 * pins cannot be read, so nothing on mainnet is signed.
 */
const pinned = () => {
  const p = mainnetPinnedContracts();
  return p.ok ? p.contracts : [];
};

export const NOT_PINNED = (verb) =>
  `Refused: on mainnet this tool ${verb} only for a pinned VeilCore contract (version 1's main contract, or ` +
  "version 2's main or claims contract, by the addresses in deployments/mainnet.json). Nothing was signed.";

export const MAINNET_AS_TEST = (network) =>
  `Refused: this request says it is for ${String(network)}, a test network, but its contract address is one of ` +
  "VeilCore's contracts on MAINNET. A signature does not cover the network's name, so signing this would sign " +
  'the same change on mainnet. Do not sign it, and tell the other founder. Nothing was signed.';

/**
 * Which contract a request may be signed or confirmed for. Checked before anything is asked for
 * or any key is read, on the address as it is signed (cleaned of spaces and capitals):
 *  - a mainnet request: only a pinned contract;
 *  - any other network: never an address that is a VeilCore mainnet contract. What a holder signs
 *    is the address, the change and the counter, not the network's name, so a "preprod" request
 *    for a mainnet address would be a mainnet signature, with the practice-card and pin checks
 *    skipped.
 */
const mustBePinned = (req, verb) => {
  const address = cleanHex(req.contractAddress);
  if (req.network === 'mainnet') {
    if (!pinned().some((c) => c.address === address)) throw new Stop(NOT_PINNED(verb));
  } else if (isMainnetAddress(address)) throw new Stop(MAINNET_AS_TEST(req.network));
};

/**
 * On a test network: say so for each card of a new committee that is not a practice card.
 * A warning, not a refusal: a real card may be checked on a test network. (On mainnet a
 * practice card is refused by rebuildRequest.)
 */
const warnRealCards = (req, io) => {
  if (req.network === 'mainnet') return;
  for (const card of newCommittee(req))
    if (!isPracticeCard(card))
      io.say(
        `WARNING: "${card.holder}" (${fingerprint(card.publicKey)}) is NOT a practice card, and this is ` +
          `${req.network}, a test network. For a rehearsal, make practice keys (keygen --practice).`,
      );
};

const read = async (flags, io) => {
  const req = readJson(flags.request, 'request');
  const r = rebuildRequest(req);
  if (!r.ok) throw new Stop(`This request cannot be signed: ${r.problems.join(' ')}`);
  for (const l of describeRequest(req, r, { pinnedMainnet: pinned() })) io.say(l);
  if (req.network !== 'mainnet' && isMainnetAddress(cleanHex(req.contractAddress)))
    throw new Stop(MAINNET_AS_TEST(req.network));
  warnRealCards(req, io);
  return { req, r };
};

const sign = async (flags, io) => {
  if (flags['spare-card'] !== undefined) return signFromParts(flags, io);
  if (flags['second-request'] !== undefined || flags['second-out'] !== undefined)
    throw new Stop('--second-request and --second-out are for a recovery with --spare-card. Nothing was signed.');
  const { req } = await read(flags, io);
  mustBePinned(req, 'signs');
  mustHoldOwnPart([req], flags, io);
  io.say('');
  io.say('Sign only if you agreed to exactly this change, for the reason given, and it was announced as the');
  io.say('maintenance policy requires (docs/maintenance-policy.md). Your signature is one of the two needed.');
  if ((await io.ask('Type SIGN to sign it, anything else to stop: ')) !== 'SIGN') throw new Stop('Not signed.');
  const key =
    typeof flags['key-file'] === 'string'
      ? readKeyFile(flags['key-file'])
      : await askKey(io, 'Your committee key, from paper (nothing shows): ');
  const s = signRequest(req, key);
  const out = path.resolve(
    typeof flags.out === 'string'
      ? flags.out
      : `signature-${s.publicKey.slice(0, 8)}-${s.dataToSignSha256.slice(0, 8)}.json`,
  );
  writeNewFile(out, `${JSON.stringify(s, null, 2)}\n`);
  io.wipe();
  io.say(`Signed by ${fingerprint(s.publicKey)} (committee place ${s.index + 1}). Signature written to ${out}.`);
  io.say('It holds no secret. Send it to the person who sends the change. Your key was not stored.');
};

/**
 * Before a founder signs a change that installs a spare in two parts: the new spare must be built
 * from HIS part (core.mjs ownPartProblems). He gives the card keygen wrote for it, --my-part-card.
 * Refused, before anything is asked for, when the card is missing or is not in the new spare.
 */
const mustHoldOwnPart = (reqs, flags, io) => {
  if (!reqs.some((req) => newCommittee(req).some((c) => isSpareCard(c)))) {
    if (flags['my-part-card'] !== undefined)
      throw new Stop('--my-part-card is for a change that installs a spare in two parts; this one does not. Nothing was signed.');
    return;
  }
  const card = flags['my-part-card'] === undefined ? undefined : readJson(flags['my-part-card'], 'my-part-card');
  for (const req of reqs) {
    const why = ownPartProblems(req, card);
    if (why.length > 0) throw new Stop(`Refused. ${why.join(' ')}`);
  }
  io.say('');
  io.say(`Checked: the new spare in this change is built from your part, ${card.holder} (${fingerprint(card.publicKey)}).`);
};

/**
 * A RECOVERY: the founder whose own key is lost or destroyed puts the spare together from its two
 * parts, in memory, and signs the one change it may sign (core.mjs spareUseProblems): his key
 * replaced, and a new spare in two new parts installed, by the same change. The other founder
 * signs with his own key, so it is still two signatures from two people.
 *
 * There are two contracts under the same three keys (version 2's main and claims), so one
 * sitting may sign both: --second-request. Both must install the same new committee. Each part
 * is typed once. The whole spare is never shown, written or kept.
 */
const signFromParts = async (flags, io) => {
  if (flags['key-file'] !== undefined)
    throw new Stop('With --spare-card the two parts are typed in, hidden; --key-file is not used. Nothing was signed.');
  const spare = readJson(flags['spare-card'], 'spare-card');
  const s = checkKeyCard(spare);
  if (!s.ok) throw new Stop(`${s.problem} Nothing was signed.`);
  if (s.parts === undefined)
    throw new Stop(`"${s.holder}" is a one-key card, not a spare in two parts. Sign with that key the usual way (no --spare-card).`);
  const files = [flags.request, ...(flags['second-request'] === undefined ? [] : [flags['second-request']])];
  const reqs = [];
  for (const [n, file] of files.entries()) {
    const req = readJson(file, n === 0 ? 'request' : 'second-request');
    const r = rebuildRequest(req);
    if (!r.ok) throw new Stop(`This request cannot be signed: ${r.problems.join(' ')}`);
    if (files.length > 1) io.say(`${n === 0 ? '' : '\n'}Request ${n + 1} of ${files.length}:`);
    for (const l of describeRequest(req, r, { pinnedMainnet: pinned() })) io.say(l);
    warnRealCards(req, io);
    mustBePinned(req, 'signs');
    const why = spareUseProblems(req, spare);
    if (why.length > 0) throw new Stop(`Refused. ${why.join(' ')}`);
    reqs.push(req);
  }
  if (reqs.length === 2) {
    const keysOf = (req) => newCommittee(req).map((c) => `${c.holder}:${c.publicKey}`).join();
    if (reqs[0].network !== reqs[1].network || reqs[0].contractAddress === reqs[1].contractAddress)
      throw new Stop('The two requests must be for two different contracts on the same network. Nothing was signed.');
    if (keysOf(reqs[0]) !== keysOf(reqs[1]))
      throw new Stop('The two requests install different committees. Both contracts get the same three keys. Nothing was signed.');
  }
  mustHoldOwnPart(reqs, flags, io);
  io.say('');
  if (reqs.length === 1) {
    io.say('ONE REQUEST ONLY. If these three keys hold a second contract (contract version 2 has two: main and');
    io.say('claims), stop and run this again with --second-request: the spare is put together once, and must be');
    io.say('replaced on every contract it holds in the same sitting.');
    io.say('');
  }
  io.say('RECOVERY. You are about to put the spare key together from its two parts, on this computer, in memory.');
  io.say('Do this only if YOUR OWN committee key is lost or destroyed, on the announced day, with the other founder on');
  io.say('a live call. He reads his part to you; he never types yours. He signs this same change with his own key.');
  io.say('After this, one person has held the spare whole, so it is spent: this change installs a new spare, and');
  io.say('all four sheets of the old parts are shredded once the change shows on chain.');
  if ((await io.ask('Type REBUILD SPARE to go on, anything else to stop: ')) !== 'REBUILD SPARE')
    throw new Stop('Not signed. The spare was not put together.');
  const typed = [];
  for (const p of s.parts) {
    const key = await askKey(io, `Part ${p.holder} (${fingerprint(p.publicKey)}), nothing shows: `);
    if (partIndexOf(key, spare) !== s.parts.indexOf(p))
      throw new Stop(
        `That is NOT ${p.holder} (${fingerprint(p.publicKey)}). Check the copy for a typo, and that it is the part ` +
          'and not a key. Nothing was signed.',
      );
    typed.push(key);
  }
  // Sign everything first, then write: a refusal on the second request leaves no signature for the first.
  const signed = reqs.map((req) => signWithSpare(req, spare, typed[0], typed[1]));
  const outs = [flags.out, flags['second-out']];
  for (const [n, sig] of signed.entries()) {
    const out = path.resolve(
      typeof outs[n] === 'string' ? outs[n] : `signature-${sig.publicKey.slice(0, 8)}-${sig.dataToSignSha256.slice(0, 8)}.json`,
    );
    writeNewFile(out, `${JSON.stringify(sig, null, 2)}\n`);
    signed[n] = { sig, out };
  }
  io.wipe();
  for (const { sig, out } of signed)
    io.say(`Signed by the spare ${fingerprint(sig.publicKey)} (committee place ${sig.index + 1}). Signature written to ${out}.`);
  io.say('The signature holds no secret. Send it to the person who sends the change. Neither part and no whole key was stored.');
  io.say('The old spare is spent. Once the change shows on chain, shred all four sheets of its two parts.');
};

/**
 * A holder of a NEW committee signs the dry run's check code with their stored key. The record
 * is only read for the request inside it: the change is rebuilt from that request and shown,
 * and the check code is worked out here, never taken from the file.
 */
const confirm = async (flags, io) => {
  const record = readJson(flags.record, 'record');
  if (record === null || typeof record !== 'object' || record.format !== DRY_RUN_FORMAT)
    throw new Stop(`${flags.record} is not a dry-run record (${DRY_RUN_FORMAT}). Ask for the file the dry run wrote.`);
  const req = record.request;
  const r = rebuildRequest(req);
  if (!r.ok) throw new Stop(`This change cannot be confirmed: ${r.problems.join(' ')}`);
  for (const l of describeRequest(req, r, { pinnedMainnet: pinned() })) io.say(l);
  warnRealCards(req, io);
  const digest = createHash('sha256').update(r.update.dataToSign).digest('hex');
  const code = digest.slice(0, 16);
  if (record.dataToSignSha256 !== digest)
    throw new Stop(
      'The record says one check code and the change inside it gives another: the file was changed after it was ' +
        'made. Do not confirm it. Ask for a fresh dry run. Nothing was signed.',
    );
  if (newCommittee(req).length === 0)
    throw new Stop('This change installs no new committee, so there is nothing to confirm. Nothing was signed.');
  mustBePinned(req, 'confirms');
  const card = readJson(flags.card, 'card');
  const c = checkKeyCard(card);
  if (!c.ok) throw new Stop(c.problem);
  if (c.parts !== undefined)
    throw new Stop(
      'The spare is confirmed by its two parts, never as a whole. Run confirm with the card of YOUR part ' +
        '(the one keygen wrote for it); the other founder does the same with his. Nothing was signed.',
    );
  const spare = newCommittee(req).find((m) => isSpareCard(m));
  const part = spare?.parts.some((p) => p.publicKey === c.publicKey && p.holder === c.holder) === true;
  if (!part && !newCommittee(req).some((m) => m.publicKey === c.publicKey && m.holder === c.holder))
    throw new Stop(
      `"${c.holder}" (${fingerprint(c.publicKey)}) is not one of the keys this change installs. Check you have ` +
        'the right card and the right record. Nothing was signed.',
    );
  io.say('');
  if (part) {
    io.say(`You are confirming that you hold ${c.holder} (${fingerprint(c.publicKey)}), one of the two parts of the`);
    io.say(`spare key ${fingerprint(spare.publicKey)}, and can sign with it, and that the three keys above are the ones`);
    io.say('agreed. Compare the check code with the other founder, out loud. The spare is not put together, and');
    io.say('this does not approve or send anything by itself.');
  } else {
    io.say(`You are confirming that you, ${c.holder}, hold the key ${fingerprint(c.publicKey)} and can sign with it,`);
    io.say('and that the three keys above are the ones agreed. Compare the check code with the other holders, out');
    io.say('loud. This does not approve or send anything by itself.');
  }
  if ((await io.ask('Type CONFIRM to sign the check code, anything else to stop: ')) !== 'CONFIRM')
    throw new Stop('Not confirmed. Nothing was signed.');
  const key =
    typeof flags['key-file'] === 'string'
      ? readKeyFile(flags['key-file'])
      : await askKey(
          io,
          part ? 'Your part of the spare key, from paper (nothing shows): ' : 'Your committee key, from paper (nothing shows): ',
        );
  const s = makeConfirmation(req, card, key);
  const out = path.resolve(
    typeof flags.out === 'string' ? flags.out : `confirmation-${c.holder}-${s.dataToSignSha256.slice(0, 16)}.json`,
  );
  writeNewFile(out, `${JSON.stringify(s, null, 2)}\n`);
  io.wipe();
  io.say(`Confirmed by ${c.holder} (${fingerprint(c.publicKey)}) for check code ${code}. Written to ${out}.`);
  io.say('It holds no secret. Send it to the person who sends the change. Your key was not stored.');
};

const USAGE = `Usage:
  node scripts/committee/cli.mjs keygen --holder NAME (--paper | --out FILE) [--card FILE]
  node scripts/committee/cli.mjs keygen --practice --holder practice-NAME (--paper | --out FILE) [--card FILE]
  node scripts/committee/cli.mjs check  --card FILE [--key-file FILE]
  node scripts/committee/cli.mjs cards  [--dir FOLDER]        the public cards in this folder, to compare on a call
  node scripts/committee/cli.mjs read   --request FILE
  node scripts/committee/cli.mjs sign   --request FILE [--key-file FILE] [--out FILE]
  node scripts/committee/cli.mjs confirm --record FILE --card FILE [--key-file FILE] [--out FILE]
The third key as a spare in two parts:
  node scripts/committee/cli.mjs keygen --holder spare-part-NAME (--paper | --out FILE)   each founder's part
  node scripts/committee/cli.mjs spare-card --mine FILE --theirs FILE [--out FILE]        the spare's public card
  node scripts/committee/cli.mjs sign --request FILE --my-part-card FILE ...               signing a change that installs
                                                                    a new spare: the card of YOUR part of it
  node scripts/committee/cli.mjs sign --request FILE --spare-card FILE --my-part-card FILE [--second-request FILE]
                                      [--out FILE] [--second-out FILE]   a recovery only: both OLD parts are typed in
See docs/maintenance-committee.md.`;

/** Run one command. Returns the exit code. */
export const main = async (argv, io = makeIo()) => {
  try {
    const { command, flags } = parseArgs(argv);
    const run = { keygen, check, cards, read, sign, confirm, 'spare-card': spareCard }[command];
    if (run === undefined) {
      io.say(USAGE);
      return command === undefined || command === 'help' ? 0 : 2;
    }
    await run(flags, io);
    return 0;
  } catch (e) {
    if (e instanceof Stop) {
      io.say(e.message);
      return 1;
    }
    io.say(`Stopped: ${e instanceof Error ? e.message : String(e)}`);
    return 1;
  } finally {
    io.close();
  }
};

/** Was this file started as the command? Also through a linked folder, where Node names the real path. */
const startedHere = () => {
  const started = process.argv[1];
  if (started === undefined) return false;
  const me = fileURLToPath(import.meta.url);
  if (path.resolve(started) === me) return true;
  try {
    return realpathSync(started) === realpathSync(me);
  } catch {
    return false;
  }
};

if (startedHere()) {
  process.exitCode = await main(process.argv.slice(2));
}
