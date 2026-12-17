// Shared by the tests: a made-up laboratory, and two sides over an in-memory channel.
// SPDX-License-Identifier: Apache-2.0

import type { FieldSetFile } from "../../../contract/src/field-schema.ts";
import { type Channel, memoryPair } from "../src/channel.ts";
import type { Comparison } from "../src/compare-circuit.ts";
import { EXAMPLE_KEYS, exampleLab, requestFor } from "../src/fixtures.ts";
import { startRelay } from "../src/relay.ts";
import { openTunnel } from "../src/tunnel.ts";
import { requestHash } from "../src/request.ts";
import { loadContractAttest } from "../src/lab-check.ts";
import { type SessionInput, type SessionOutput, runSession } from "../src/protocol.ts";
import type { CompareRequest } from "../src/request.ts";
import { MemoryLog } from "../src/session-log.ts";
import { empBuilt, empEngine } from "../src/engine-emp.ts";
import { engineBuilt, polytuneEngine } from "../src/engine-polytune.ts";
import { prototypeEngine } from "../src/engine-prototype.ts";

/**
 * Which engine the protocol tests run on: VC2PC_TEST_ENGINE = emp-ag | polytune |
 * prototype-semi-honest (the default, because it needs nothing built).
 */
export const TEST_ENGINE = process.env.VC2PC_TEST_ENGINE ?? "prototype-semi-honest";
if (!["emp-ag", "polytune", "prototype-semi-honest"].includes(TEST_ENGINE)) throw new Error("VC2PC_TEST_ENGINE is emp-ag, polytune or prototype-semi-honest");
if (TEST_ENGINE === "emp-ag" && !empBuilt()) throw new Error("VC2PC_TEST_ENGINE=emp-ag needs VC2PC_EMP set to a built engine-emp binary");
if (TEST_ENGINE === "polytune" && !engineBuilt()) throw new Error("VC2PC_TEST_ENGINE=polytune needs engine/ built");
export const testEngine = () => (TEST_ENGINE === "emp-ag" ? empEngine() : TEST_ENGINE === "polytune" ? polytuneEngine() : prototypeEngine);

export const attest = await loadContractAttest();
/** Why whole-session tests are skipped, or false. They need the contract's signature code. */
export const SKIP: string | false = attest
  ? false
  : "needs `npm ci` at the repo root and the claims contract compiled (contract/src/managed)";
export const lab = attest ? exampleLab(attest) : undefined;

/**
 * How the two sides of a test session talk: VC2PC_TEST_TRANSPORT = memory (default) or relay
 * (a relay in this process, and TLS between the two sides through it, as the helper does).
 */
export const TRANSPORT = process.env.VC2PC_TEST_TRANSPORT ?? "memory";
if (TRANSPORT !== "memory" && TRANSPORT !== "relay") throw new Error("VC2PC_TEST_TRANSPORT is memory or relay");
let relayPort: Promise<number> | undefined;
const relayFor = () => {
  // One relay for the whole test file; it does not keep the process alive.
  relayPort ??= startRelay({ port: 0, unref: true }).then((r) => r.port);
  return relayPort;
};
/** Two connected channels over the relay, keyed by the example identities. */
export const tunnelPair = async (roomOf: string): Promise<[Channel, Channel]> => {
  const relay = `127.0.0.1:${await relayFor()}`;
  const [a, b] = await Promise.all([
    openTunnel({ relay, requestHash: roomOf, role: "reference", me: EXAMPLE_KEYS.reference, peerKey: EXAMPLE_KEYS.candidate.publicKey, timeoutMs: 60_000 }),
    openTunnel({ relay, requestHash: roomOf, role: "candidate", me: EXAMPLE_KEYS.candidate, peerKey: EXAMPLE_KEYS.reference.publicKey, timeoutMs: 60_000 }),
  ]);
  return [a, b];
};
export const otherLab = attest ? exampleLab(attest, "a key nobody listed") : undefined;

type Run = (ch: Channel, input: SessionInput) => Promise<SessionOutput>;
export type Extra = Partial<SessionInput> & { evil?: Record<string, unknown> };

export const sideInput = (role: "reference" | "candidate", own: FieldSetFile, request: CompareRequest, extra: Extra = {}): SessionInput => ({
  role,
  own,
  ownLabProof: lab!.sign(own),
  ownBinding: lab!.bind(own),
  request,
  labAllowList: [lab!.id],
  verifyLab: attest!.verify,
  log: new MemoryLog(),
  engine: testEngine(),
  ...extra,
});

/** Run both sides to the end. Each side closes its channel when it stops, so neither hangs. */
export const session = async (
  ref: FieldSetFile,
  cand: FieldSetFile,
  comparison: Comparison,
  o: { reference?: Extra; candidate?: Extra; request?: Partial<CompareRequest>; runReference?: Run; runCandidate?: Run; tap?: (from: string, tag: string, payload: Uint8Array) => void } = {},
): Promise<[SessionOutput, SessionOutput]> => {
  const request = requestFor(ref, cand, comparison, o.request);
  let [a, b] = TRANSPORT === "relay" ? await tunnelPair(requestHash(request)) : memoryPair();
  if (o.tap) {
    const wrap = (ch: Channel, from: string): Channel => ({
      ...(ch as object),
      get sent() { return ch.sent; },
      binding: ch.binding,
      send(tag, payload) { o.tap!(from, tag, payload); ch.send(tag, payload); },
      recv: (tag) => ch.recv(tag),
      close: () => ch.close(),
    });
    [a, b] = [wrap(a, "reference"), wrap(b, "candidate")];
  }
  return Promise.all([
    (o.runReference ?? runSession)(a, sideInput("reference", ref, request, o.reference)),
    (o.runCandidate ?? runSession)(b, sideInput("candidate", cand, request, o.candidate)),
  ]);
};

export const reasonOf = (s: SessionOutput): string => (s.ok ? "" : s.reason);
