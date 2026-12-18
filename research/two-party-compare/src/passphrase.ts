// Where the helper gets a key file's passphrase: a prompt in the terminal (nothing echoed), or
// VC2PC_KEY_PASSPHRASE for a scripted run. Never from the command line, where other users of
// the computer can read it in the process list and the shell keeps it in its history.
// The variable is removed from this process's environment once read, so the engine process
// the helper starts does not inherit it.
// SPDX-License-Identifier: Apache-2.0

import { PASSPHRASE_ENV } from "./identity.ts";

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
export const getPassphrase = async (what: string, confirm = false): Promise<string> => {
  const env = process.env[PASSPHRASE_ENV];
  if (env !== undefined) {
    delete process.env[PASSPHRASE_ENV];
    return env;
  }
  if (!process.stdin.isTTY) throw new Error(`no passphrase for ${what}: run in a terminal to be asked, or set ${PASSPHRASE_ENV} for a scripted run`);
  const one = await promptHidden(`passphrase for ${what}: `);
  if (confirm && (await promptHidden("the same passphrase again: ")) !== one) throw new Error("the two passphrases differ");
  return one;
};
