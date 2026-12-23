// TEST LABORATORY KEYS. Every seed here is the SHA-256 of a public label, so anyone can compute
// it: a signature made with one proves nothing. They exist so the vectors can be reproduced
// byte for byte. No real laboratory signs marker records yet. Never put a real laboratory's key,
// or any real secret, in this folder.
// SPDX-License-Identifier: Apache-2.0

import { publicKeyOf } from "./envelope.ts";
import { fromLabel } from "./util.ts";

export const TEST_LAB_NAMES = {
  alpha: "TEST LAB ALPHA (not a real laboratory)",
  beta: "TEST LAB BETA (not a real laboratory)",
  gamma: "TEST LAB GAMMA (not a real laboratory)",
  delta: "TEST LAB DELTA (not a real laboratory)",
  epsilon: "TEST LAB EPSILON (not a real laboratory)",
  zeta: "TEST LAB ZETA (not a real laboratory)",
  eta: "TEST LAB ETA (not a real laboratory)",
  owner: "TEST PANEL OWNER (not a real organisation)",
  stranger: "TEST OTHER KEY (not a real organisation)",
} as const;

export type TestLabId = keyof typeof TEST_LAB_NAMES;

export const testLab = (id: TestLabId): { id: TestLabId; name: string; seed: Uint8Array; signer: string } => {
  const seed = fromLabel(`TEST ONLY ed25519 seed for ${id}`);
  return { id, name: TEST_LAB_NAMES[id], seed, signer: publicKeyOf(seed) };
};
