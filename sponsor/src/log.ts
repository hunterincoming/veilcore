// One JSON line per event on stdout. Never a request body, a transaction, a ticket, an
// address or a secret: counters and outcomes only.
// SPDX-License-Identifier: Apache-2.0

import { inspect } from 'node:util';

export type Level = 'info' | 'warn' | 'error';

export const log = (level: Level, msg: string, extra: Record<string, unknown> = {}): void => {
  const line = JSON.stringify({ t: new Date().toISOString(), level, msg, ...extra }, (_k, v: unknown) =>
    typeof v === 'bigint' ? v.toString() : v,
  );
  if (level === 'error') console.error(line);
  else console.log(line);
};

/**
 * Keep values out of everything this process writes to stdout and stderr: this log, and
 * libraries that print on their own (the wallet SDK prints its node URL, with the
 * Blockfrost project id in it, on every reconnect). Called once at start-up.
 */
type Writable = { write: (...a: never[]) => boolean };

/**
 * Text with each secret (8 characters or more) replaced by [redacted], plain or URL-encoded.
 * The longest first, so a whole address goes before a part of it. The same scrub as the
 * process output, for what goes out another way (an HTTP answer: server.ts).
 */
export const scrubber = (secrets: readonly string[]): ((text: string) => string) => {
  const list = [...new Set(secrets.filter((x) => x.length >= 8))].sort((a, b) => b.length - a.length);
  return (text) => {
    for (const x of list) text = text.split(x).join('[redacted]').split(encodeURIComponent(x)).join('[redacted]');
    return text;
  };
};

/**
 * A crash (an error nobody caught) is printed by Node itself, straight to the terminal, past
 * scrubOutput: message, stack and every property of the error, an address with its key among
 * them. Print it here instead, scrubbed, and end the process as Node would (exit code 1).
 */
export const scrubCrashes = (): void => {
  process.on('uncaughtException', (e: unknown) => {
    process.stderr.write(`Uncaught ${inspect(e)}\n`);
    process.exit(1);
  });
};

// Everything scrubOutput has been given, as one list: one pass, longest first, so a whole
// address is matched before any part of it.
const processSecrets: string[] = [];
let processScrub: (text: string) => string = (text) => text;

/**
 * Text scrubbed of what scrubOutput was given, for code that cuts text short before it is
 * written (error-chain.ts describeError, ws-diagnostics.ts close reasons): scrubbed first, a
 * key at the cut can't be left half-written where the output scrub no longer sees it.
 */
export const scrubText = (text: string): string => processScrub(text);

export const scrubOutput = (
  secrets: readonly string[],
  streams: readonly Writable[] = [process.stdout, process.stderr],
): void => {
  if (!secrets.some((x) => x.length >= 8)) return;
  const scrub = scrubber(secrets);
  processSecrets.push(...secrets);
  processScrub = scrubber(processSecrets);
  const clean = (chunk: unknown): unknown => {
    if (typeof chunk !== 'string' && !(chunk instanceof Uint8Array)) return chunk;
    return scrub(typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8'));
  };
  for (const stream of streams) {
    const write = stream.write.bind(stream) as (...a: unknown[]) => boolean;
    stream.write = ((chunk: unknown, ...rest: unknown[]) => write(clean(chunk), ...rest)) as typeof stream.write;
  }
};
