// Where the helper gets a key file's passphrase, in this order:
//   --passphrase-file PATH  the first line of a file only its owner can read (refused otherwise);
//   --passphrase-fd N       the first line read from an open file descriptor (a pipe);
//   VC2PC_KEY_PASSPHRASE    for a scripted run;
//   a prompt in the terminal, nothing echoed.
// Never from the command line itself, where other users of the computer can read it in the
// process list and the shell keeps it in its history.
//
// The environment variable is the weakest: it is removed from this process's environment once
// read, so the engine process the helper starts does not inherit it, but the operating system
// keeps the helper's starting environment, and the same user (and root) can read it in
// /proc/PID/environ for as long as the helper runs. The prompt or a file is better.
// SPDX-License-Identifier: Apache-2.0

import { closeSync, constants, fstatSync, openSync, readSync } from "node:fs";
import { PASSPHRASE_ENV } from "./identity.ts";

export type PassphraseSource = { file?: string; fd?: number };
let source: PassphraseSource = {};
/** Where getPassphrase reads from (set once from the command line). */
export const setPassphraseSource = (s: PassphraseSource) => {
  source = s;
};

/** A passphrase line is at most this long; more is refused (a file descriptor on /dev/zero must not fill memory). */
const MAX_READ = 4096;

/** The first line of what an open file holds, read up to MAX_READ bytes; a leading BOM is dropped. */
const firstLineOf = (fd: number, what: string): string => {
  const buf = Buffer.alloc(MAX_READ + 1);
  let n = 0;
  for (;;) {
    let got: number;
    try {
      got = readSync(fd, buf, n, buf.length - n, null);
    } catch (e) {
      // A non-blocking pipe with nothing in it yet: wait a moment and read again.
      if ((e as { code?: string }).code !== "EAGAIN") throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 20);
      continue;
    }
    n += got;
    if (got === 0 || buf.subarray(0, n).includes(0x0a) || n > MAX_READ) break;
  }
  let text = buf.subarray(0, n).toString("utf8");
  if (text.startsWith("\ufeff")) text = text.slice(1);
  const nl = text.search(/\r?\n/);
  if (nl < 0 && n > MAX_READ) throw new Error(`${what} has no line of ${MAX_READ} bytes or fewer`);
  const line = nl < 0 ? text : text.slice(0, nl);
  if (!line) throw new Error(`the first line of ${what} is empty`);
  return line;
};

/**
 * The passphrase in a file. The file is opened once, and what was opened is checked (fstat),
 * so it cannot be swapped between the check and the read. Refused when it is not a regular
 * file (a FIFO, a device, a folder) or when anyone but its owner can read it.
 */
export const readPassphraseFile = (path: string): string => {
  // O_NONBLOCK so that opening a FIFO with no writer does not hang before it is refused.
  const fd = openSync(path, constants.O_RDONLY | constants.O_NONBLOCK);
  try {
    const st = fstatSync(fd);
    if (!st.isFile()) throw new Error(`${path} is not a regular file`);
    const mode = st.mode & 0o777;
    if (mode & 0o077) throw new Error(`${path} can be read by other users of this computer (mode ${mode.toString(8)}); run: chmod 600 ${path}`);
    return firstLineOf(fd, path);
  } finally {
    closeSync(fd);
  }
};

/**
 * The passphrase from an open file descriptor (3 or more: 0 to 2 are the terminal's), for
 * example `--passphrase-fd 3 3<file` or a pipe. Use one opened for this; there is no mode
 * check, since a pipe has none. A descriptor that never sends a line or closes makes the
 * helper wait.
 */
export const readPassphraseFd = (fd: number): string => {
  if (!Number.isInteger(fd) || fd < 3) throw new Error("--passphrase-fd is a file descriptor number, 3 or more");
  if (fstatSync(fd).isDirectory()) throw new Error(`file descriptor ${fd} is a folder`);
  return firstLineOf(fd, `file descriptor ${fd}`);
};

/** Read one line from the terminal without echoing it. */
const promptHidden = (prompt: string): Promise<string> =>
  new Promise((resolve, reject) => {
    const input = process.stdin;
    process.stderr.write(prompt);
    let text = "";
    const done = (err?: Error) => {
      input.off("data", onData);
      input.setRawMode(false);
      input.pause();
      process.stderr.write("\n");
      if (err) reject(err);
      else resolve(text);
    };
    const onData = (d: Buffer) => {
      for (const ch of d.toString("utf8")) {
        if (ch === "\r" || ch === "\n") return done();
        if (ch === "\u0003" || ch === "\u0004") return done(new Error("cancelled"));
        if (ch === "\u007f" || ch === "\b") text = text.slice(0, -1);
        else text += ch;
      }
    };
    input.setRawMode(true);
    input.resume();
    input.on("data", onData);
  });

/**
 * A passphrase for `what`. With `confirm` (a new key) it is asked twice on a terminal.
 * Throws when there is neither a terminal nor VC2PC_KEY_PASSPHRASE.
 */
export const getPassphrase = async (what: string, confirm = false, interactive = true): Promise<string> =>
  capped(await fromSources(what, confirm, interactive));

/** The longest passphrase taken, in bytes. */
export const MAX_PASSPHRASE_BYTES = 1024;
const capped = (p: string): string => {
  if (Buffer.byteLength(p, "utf8") > MAX_PASSPHRASE_BYTES) throw new Error(`a passphrase is at most ${MAX_PASSPHRASE_BYTES} bytes; this one is longer`);
  return p;
};

const fromSources = async (what: string, confirm: boolean, interactive: boolean): Promise<string> => {
  if (source.file !== undefined && source.fd !== undefined) throw new Error("give --passphrase-file or --passphrase-fd, not both");
  if (source.file !== undefined) return readPassphraseFile(source.file);
  if (source.fd !== undefined) return readPassphraseFd(source.fd);
  const env = process.env[PASSPHRASE_ENV];
  if (env !== undefined) {
    delete process.env[PASSPHRASE_ENV];
    return env;
  }
  if (!interactive) throw new Error(`no passphrase for ${what} without asking`);
  if (!process.stdin.isTTY) throw new Error(`no passphrase for ${what}: run in a terminal to be asked, or give --passphrase-file (or --passphrase-fd, or ${PASSPHRASE_ENV}) for a scripted run`);
  const one = await promptHidden(`passphrase for ${what}: `);
  if (confirm && (await promptHidden("the same passphrase again: ")) !== one) throw new Error("the two passphrases differ");
  return one;
};
