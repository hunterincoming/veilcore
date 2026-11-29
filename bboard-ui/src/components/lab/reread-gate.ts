// After a lab's save got no clear answer, the results it may have stored aren't in this browser's
// set yet: signing again would sign them a second time. The gate holds every sign on
// /lab/results until the set has been read again from the registry (PR 249), and gives up on a
// read that takes too long, so the page can say it couldn't reach the registry (review of #249).
// SPDX-License-Identifier: Apache-2.0

/** How long a read may take before the page says it couldn't reach the registry. */
export const REREAD_TIMEOUT_MS = 15_000;

export type RereadGate = {
  /** Whether the set must be read again before anything more is signed. */
  readonly needed: () => boolean;
  /** A save got no clear answer: nothing more is signed until the set has been read again. */
  readonly close: () => void;
  /** Read the set again if needed. True once it has been read (or didn't need to be). */
  readonly first: () => Promise<boolean>;
};

/** `read` reads the set from the registry, and says whether the registry answered. */
export const rereadGate = (read: () => Promise<boolean>, timeoutMs = REREAD_TIMEOUT_MS): RereadGate => {
  let closed = false;
  /** Counts the closes, so a read begun before a newer close doesn't open the gate. */
  let closes = 0;
  return {
    needed: () => closed,
    close: () => {
      closed = true;
      closes += 1;
    },
    first: async () => {
      if (!closed) return true;
      const at = closes;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const late = new Promise<false>((resolve) => {
        timer = setTimeout(() => resolve(false), timeoutMs);
      });
      const answered = await Promise.race([read().catch(() => false), late]).finally(() => clearTimeout(timer));
      // A read that answers after the timeout leaves the gate closed: the next press reads again.
      if (!answered) return false;
      if (at !== closes) return false;
      closed = false;
      return true;
    },
  };
};
