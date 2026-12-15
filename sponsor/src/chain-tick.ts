// The ten-minute chain read (main.ts): one indexer read, then the fork check exactly as before,
// then the authority check (authority-watch.ts) on the same read. The authority check runs
// after the fork check and its failures are its own, so it can never change or stop the fork
// check (chain-tick.test.ts).
// SPDX-License-Identifier: Apache-2.0

export type ChainTickSteps<C> = {
  /** The fork check. It throwing is reported as before, through onReadError. */
  readonly fork: (read: C) => void;
  /** The authority check, on the same read. Its failures are logged by `onAuthorityError` only. */
  readonly authority: (read: C) => Promise<void>;
  readonly onReadError: (e: unknown) => void;
  readonly onAuthorityError: (e: unknown) => void;
};

export const chainTick = async <C>(read: () => Promise<C>, steps: ChainTickSteps<C>): Promise<void> => {
  let c: C;
  try {
    c = await read();
    steps.fork(c);
  } catch (e) {
    steps.onReadError(e);
    return;
  }
  try {
    await steps.authority(c);
  } catch (e) {
    steps.onAuthorityError(e);
  }
};
