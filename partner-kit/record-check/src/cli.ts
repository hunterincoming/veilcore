// npx @veilcore/partner-kit check <check link> [options]
//
// Prints the check as JSON (or plain words with --text). Exit status: 0 when the record
// exists, the link's fingerprint matches, and nothing contradicts it (sealed fields, the
// key in the link, the inclusion proof, the date stamp when looked up) and the date is not
// on a test network (unless --allow-test-network); 1 when the check ran and any of that is
// not so; 2 when nothing could be checked (a bad link, the registry unreachable, wrong
// options). Exit 0 is not a verdict about the material: read the answer.
//
// The Blockfrost project id is never taken after the command (security audit, 4 Dec 2026): a
// shell keeps every command in its history file. It is asked for with a hidden question, or
// read from BLOCKFROST_PROJECT_ID, as the evidence bundle's check-on-midnight.mjs does, and
// it is never written back: not in the answer, an error, or an address.
// SPDX-License-Identifier: Apache-2.0

import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { acceptable, checkRecord, LinkError, RegistryError, type RecordCheck } from './node.js';

const USAGE = `Check a VeilCore record from its check link. Free, no account, no key.

  partner-kit check <check link or record id> [options]

Options:
  --registry <url>               the registry to ask (default: VeilCore's public registry).
                                 Never taken from the link.
  --fields <file.json>           the record's sealed fields, if the depositor gave them
                                 (record/sealed-fields.json from their evidence bundle):
                                 they must hash to the record's proof code.
  --on-chain                     look the date stamp up on Midnight (needs @veilcore/contracts
                                 installed, and a Blockfrost project id on mainnet/preprod
                                 unless --indexer is given). It asks for the id and hides
                                 what you type or paste.
  --indexer <url>                the Midnight indexer to ask (implies --on-chain).
  --second-indexer <url>         a second indexer; both must agree.
  --allow-test-network           exit 0 even when the date is on a test network (for
                                 trying the kit out; test dates carry no evidential weight).
  --text                         plain words instead of JSON.
  --timeout <seconds>            per request (default 15).

Exit status:
  0  the record exists, the link's proof code matches, and nothing contradicts it.
  1  the check ran and something does not hold: no such record, the link doesn't match or
     looks cut off, the sealed fields or the key in the link don't match, the registry's
     inclusion proof doesn't check out, the date stamp was not confirmed on chain, or the
     date is on a test network (unless --allow-test-network).
  2  nothing could be checked: a bad link, the registry unreachable, wrong options.

The Blockfrost project id: never put it after the command, your shell would keep it in its
history file. To give it without the question (macOS or Linux), set it hidden first:
read -s BLOCKFROST_PROJECT_ID, paste, press Enter, then export BLOCKFROST_PROJECT_ID, run the
command, then unset BLOCKFROST_PROJECT_ID.

VeilCore never vouches: the answer says what was checked and what is someone's word.`;

/** What is said when the project id is given after the command. The id is never repeated. */
const ID_AFTER_COMMAND =
  'Not run: give the project id when asked, or in BLOCKFROST_PROJECT_ID, never after the\n' +
  'command (your shell keeps commands in its history). If you typed it there, change it at\n' +
  'blockfrost.io and clear that line from your shell history.\n';

/** True for --blockfrost-project-id in any spelling parseArgs would take, value or not. */
const isIdFlag = (arg: string): boolean => /^--?blockfrost[-_]?project[-_]?id(=|$)/i.test(arg);

/** Query parameters that carry a credential in a provider's address (Blockfrost: project_id). */
const SECRET_PARAMS = /^(project_?id|api_?key|apikey|key|token|access_?token|auth|secret)$/i;

/** True when an indexer address carries a credential: a project id, a key, or user:password. */
const carriesCredential = (address: string): boolean => {
  try {
    const u = new URL(address);
    return u.password !== '' || [...u.searchParams.keys()].some((k) => SECRET_PARAMS.test(k));
  } catch {
    return /project_?id=/i.test(address);
  }
};

/** The terminal a hidden question is asked in: stdin with raw mode, and where the question goes. */
export type HiddenInput = {
  setRawMode(on: boolean): unknown;
  setEncoding(e: 'utf8'): unknown;
  on(event: 'data', f: (chunk: string) => void): unknown;
  removeListener(event: 'data', f: (chunk: string) => void): unknown;
  resume(): unknown;
  pause(): unknown;
};

/**
 * Asks without showing what is typed or pasted (Enter ends it, Ctrl+C stops: null). The same
 * question the evidence bundle's check-on-midnight.mjs asks.
 */
export const askHidden = (question: string, input: HiddenInput, shown: Out): Promise<string | null> =>
  new Promise((resolve) => {
    shown.write(question);
    input.setRawMode(true);
    input.setEncoding('utf8');
    let typed = '';
    const end = (value: string | null): void => {
      input.removeListener('data', onData);
      input.setRawMode(false);
      input.pause();
      shown.write('\n');
      resolve(value);
    };
    const onData = (chunk: string): void => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n' || ch === '\u0004') return end(typed);
        if (ch === '\u0003') return end(null);
        if (ch === '\u007f' || ch === '\b') typed = typed.slice(0, -1);
        else typed += ch;
      }
    };
    input.on('data', onData);
    input.resume();
  });

/** `text` with the project id, as it is and as an address carries it, replaced. */
const without = (id: string, text: string): string =>
  id.length === 0 ? text : text.split(id).join('[hidden]').split(encodeURIComponent(id)).join('[hidden]');

/** What main reads besides its arguments. Tests give their own. */
export type CliEnvironment = {
  /** Default: process.env. */
  readonly env?: Readonly<Record<string, string | undefined>>;
  /** Asks the hidden question; undefined when there is no terminal to ask in. Default: stdin, when it is one. */
  readonly ask?: (question: string) => Promise<string | null>;
};

/**
 * Exit 0 only when nothing in the answer contradicts the link, and the date is not on a
 * test network (unless allowed). The same rule as the form field's `acceptable`.
 */
export const exitCodeOf = (c: RecordCheck, o: { allowTestNetwork?: boolean } = {}): 0 | 1 => (acceptable(c, o) ? 0 : 1);

/** The answer in plain words. */
export const asText = (c: RecordCheck): string => {
  const lines = [c.summary, ''];
  const d = c.dated;
  // Nothing is listed for a link that doesn't match: none of it was checked.
  if (c.recordExists && c.fingerprint && c.fingerprintMatches !== false) {
    lines.push(`Proof code: ${c.fingerprint}`);
    if (d.batch) lines.push(`Batch: ${d.batch} (root ${d.batchRoot ?? '?'})`);
    lines.push(`Date: ${d.reason}`);
    if (d.bitcoinStamp) lines.push(`Bitcoin stamp file: ${d.bitcoinStamp} (the registry's report)`);
    lines.push(`Key: ${c.keyBound.reason}`);
    for (const r of c.labReceipts) lines.push(`- ${r.words}`);
    for (const u of c.unnamedCustody) lines.push(`- ${u.words}`);
    if (c.labReceiptsTotal > c.labReceipts.length)
      lines.push(`  (${c.labReceiptsTotal - c.labReceipts.length} more not fetched)`);
    if (c.registryFirstSeen) lines.push(`First stored by the registry: ${c.registryFirstSeen} (the registry’s clock)`);
  }
  if (c.problems.length) lines.push('', 'Could not be checked:', ...c.problems.map((p) => `- ${p}`));
  lines.push('', 'What this does not show:', ...c.whatThisDoesNotShow.map((p) => `- ${p}`));
  return lines.join('\n');
};

/** Where the CLI writes: process.stdout and process.stderr, or anything with write(). */
type Out = { write(s: string): unknown };

export const main = async (
  argv: readonly string[],
  out: Out = process.stdout,
  err: Out = process.stderr,
  io: CliEnvironment = {},
): Promise<number> => {
  // Before anything reads the arguments: nothing below may repeat one of them.
  if (argv.some(isIdFlag)) {
    err.write(ID_AFTER_COMMAND);
    return 2;
  }
  let parsed;
  try {
    parsed = parseArgs({
      args: [...argv],
      allowPositionals: true,
      options: {
        registry: { type: 'string' },
        fields: { type: 'string' },
        'on-chain': { type: 'boolean' },
        indexer: { type: 'string' },
        'second-indexer': { type: 'string' },
        text: { type: 'boolean' },
        'allow-test-network': { type: 'boolean' },
        timeout: { type: 'string' },
        help: { type: 'boolean', short: 'h' },
      },
    });
  } catch (e) {
    err.write(`${e instanceof Error ? e.message : String(e)}\n\n${USAGE}\n`);
    return 2;
  }
  const { values: v, positionals } = parsed;
  if (v.help) {
    out.write(`${USAGE}\n`);
    return 0;
  }
  const [cmd, link, ...rest] = positionals;
  if (cmd !== 'check' || !link || rest.length > 0) {
    err.write(`${USAGE}\n`);
    return 2;
  }
  let fields: unknown;
  if (v.fields !== undefined) {
    try {
      fields = JSON.parse(readFileSync(v.fields, 'utf8')) as unknown;
    } catch (e) {
      err.write(`Could not read ${v.fields} as JSON: ${e instanceof Error ? e.message : String(e)}\n`);
      return 2;
    }
  }
  const timeout = v.timeout === undefined ? 15 : Number(v.timeout);
  if (!Number.isFinite(timeout) || timeout <= 0 || timeout > 300) {
    err.write('--timeout is a number of seconds, at most 300.\n');
    return 2;
  }
  // A project id inside an indexer's address is the id after the command all the same.
  if ([v.indexer, v['second-indexer']].some((a) => a !== undefined && carriesCredential(a))) {
    err.write(
      'Not run: that indexer address carries a project id or key, and your shell keeps commands in its\n' +
        'history. For Blockfrost, leave --indexer out and give the project id when asked, or in\n' +
        'BLOCKFROST_PROJECT_ID. If you typed an id there, change it at blockfrost.io and clear that line\n' +
        'from your shell history.\n',
    );
    return 2;
  }
  const onChain = v['on-chain'] === true || v.indexer !== undefined || v['second-indexer'] !== undefined;
  const env = io.env ?? process.env;
  const ask =
    'ask' in io ? io.ask : process.stdin.isTTY ? (q: string) => askHidden(q, process.stdin, process.stderr) : undefined;
  let blockfrostProjectId = (env.BLOCKFROST_PROJECT_ID || env.VEILCORE_BLOCKFROST_PROJECT_ID || '').trim();
  // Asked only when the look-up will need it: on Midnight, through Blockfrost.
  if (onChain && v.indexer === undefined && blockfrostProjectId === '') {
    if (ask) {
      const typed = await ask('Blockfrost project id for Midnight (hidden; Enter alone to go on without one): ');
      if (typed === null) return 130;
      blockfrostProjectId = typed.trim();
    } else {
      err.write(
        'No Blockfrost project id. Run this in a terminal and paste it when asked, or set\n' +
          'BLOCKFROST_PROJECT_ID first (read -s, then export). Going on without one.\n',
      );
    }
  }
  // Nothing written from here on carries the id, whatever a library puts in a reason or an error.
  const id = blockfrostProjectId;
  const write = (to: Out, text: string): unknown => to.write(without(id, text));
  try {
    const c = await checkRecord(link, {
      registry: v.registry,
      fields,
      timeoutMs: timeout * 1000,
      chain: onChain
        ? {
            indexer: v.indexer,
            secondIndexer: v['second-indexer'],
            ...(id === '' ? {} : { blockfrostProjectId: id }),
            timeoutMs: timeout * 1000,
          }
        : undefined,
    });
    write(out, v.text ? `${asText(c)}\n` : `${JSON.stringify(c, null, 2)}\n`);
    return exitCodeOf(c, { allowTestNetwork: v['allow-test-network'] === true });
  } catch (e) {
    if (e instanceof LinkError || e instanceof RegistryError) {
      write(err, `${e.message}\n`);
      return 2;
    }
    write(err, `The check failed: ${e instanceof Error ? e.message : String(e)}\n`);
    return 2;
  }
};
