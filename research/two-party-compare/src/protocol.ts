// One comparison session between the reference holder (party 0, garbles) and the candidate
// holder (party 1, evaluates). Neither side's values or salts leave its process except as
// garbled labels; what crosses is listed in ../README.md.
// SPDX-License-Identifier: Apache-2.0

import { createHash, randomBytes } from "node:crypto";
import { type FieldSetFile, sealFieldSetFile } from "../../../contract/src/field-schema.ts";
import { leavesOf, recordOf, setRootOf } from "../../../contract/src/fields.ts";
import type { Channel } from "./channel.ts";
import { circuitId } from "./circuit.ts";
import { type Comparison, buildCompareCircuit, inputBitsFor } from "./compare-circuit.ts";
import { evaluateGarbled, garble, labelOf } from "./garble.ts";
import { otRecv, otSend } from "./ot.ts";
import { type CompareResult, sealResult } from "./result-record.ts";

export type Role = "reference" | "candidate";

export type SessionInput = {
  role: Role;
  /** This side's private field-set file (never sent). */
  own: FieldSetFile;
  /** The record the other side must compare: in the full design, one a lab signed on Midnight. */
  peerRecord: string;
  comparison: Comparison;
  /** Hash of the examiner request this answers, or "" (feat/examiner-request). */
  request: string;
  /** Test hook: put these values in instead of the sealed ones (a cheating side). */
  cheatValues?: Uint8Array[];
  /** Test hook: show a leaf that is not the sealed one. */
  cheatOpening?: boolean;
};

export type SessionOutput =
  | { ok: true; result: CompareResult; resultCommitment: string; timings: Record<string, number>; bytesSent: number; andGates: number }
  | { ok: false; reason: string; timings: Record<string, number>; bytesSent: number };

const hex = (b: Uint8Array): string => Buffer.from(b).toString("hex");
const unhex = (s: string): Uint8Array => new Uint8Array(Buffer.from(s, "hex"));
const json = (x: unknown): Uint8Array => new TextEncoder().encode(JSON.stringify(x));
const parse = <T>(b: Uint8Array): T => JSON.parse(new TextDecoder().decode(b)) as T;

type Hello = {
  v: string;
  role: Role;
  schemaId: string;
  comparison: Comparison;
  ownRecord: string;
  peerRecord: string;
  request: string;
  nonce: string;
};

export const runSession = async (ch: Channel, input: SessionInput): Promise<SessionOutput> => {
  const timings: Record<string, number> = {};
  let t = performance.now();
  const lap = (name: string) => {
    const now = performance.now();
    timings[name] = Math.round(now - t);
    t = now;
  };
  const fail = (reason: string): SessionOutput => ({ ok: false, reason, timings, bytesSent: ch.sent });

  const sealed = sealFieldSetFile(input.own);
  const ownRecord = hex(sealed.commitment);
  const schemaId = hex(sealed.schemaId);

  // 1. Agree on what is being compared. Nothing private is sent.
  const hello: Hello = {
    v: "veilcore/research/two-party-compare/v0",
    role: input.role,
    schemaId,
    comparison: input.comparison,
    ownRecord,
    peerRecord: input.peerRecord,
    request: input.request,
    nonce: hex(randomBytes(32)),
  };
  ch.send("hello", json(hello));
  const peer = parse<Hello>(await ch.recv("hello"));
  if (peer.v !== hello.v) return fail("the other side runs a different protocol version");
  if (peer.role === hello.role) return fail("both sides claim the same role");
  if (peer.schemaId !== schemaId) return fail("the two records were sealed under different forms");
  if (peer.comparison.op !== input.comparison.op || peer.comparison.n !== input.comparison.n)
    return fail("the two sides asked for different comparisons");
  if (peer.request !== input.request) return fail("the two sides answer different requests");
  if (peer.ownRecord !== input.peerRecord) return fail("the other side offered a record other than the one named");
  if (peer.peerRecord !== ownRecord) return fail("the other side expects a record other than this one");
  const [r0, r1] = input.role === "reference" ? [hello, peer] : [peer, hello];
  const session = createHash("sha256")
    .update(JSON.stringify([r0, r1]))
    .digest("hex");
  lap("agree");

  // 2. Show the leaves and JSON digest (salted hashes; they disclose no value) so the other
  // side can check them against the record it named.
  const ownLeaves = leavesOf(sealed.fieldSet);
  if (input.cheatOpening) ownLeaves[0] = new Uint8Array(32).fill(7);
  ch.send("opening", json({ leaves: ownLeaves.map(hex), jsonDigest: hex(sealed.fieldSet.jsonDigest) }));
  const op = parse<{ leaves: string[]; jsonDigest: string }>(await ch.recv("opening"));
  if (!Array.isArray(op.leaves) || op.leaves.length !== 16) return fail("the other side sent a malformed opening");
  const peerLeaves = op.leaves.map(unhex);
  const peerCommitment = hex(recordOf(setRootOf(sealed.schemaId, peerLeaves), unhex(op.jsonDigest)));
  if (peerCommitment !== input.peerRecord) return fail("the other side's leaves do not belong to the record it named");
  lap("open");

  // 3. Both build the same circuit and check they did.
  const slots = sealed.terms.comparable.flatMap((c, i) => (c ? [i] : []));
  const cc = buildCompareCircuit({ slots, comparison: input.comparison });
  const cid = circuitId(cc.circuit);
  ch.send("circuit", json({ id: cid }));
  if (parse<{ id: string }>(await ch.recv("circuit")).id !== cid) return fail("the two sides built different circuits");
  lap("circuit");

  const ownValues = input.cheatValues ?? sealed.fieldSet.values;
  const bits = inputBitsFor(slots, { values: ownValues, salts: sealed.fieldSet.salts }, peerLeaves);
  const c = cc.circuit;
  let out: Uint8Array;

  if (input.role === "reference") {
    // 4a. Garble; send the tables, this side's input labels and the output decoding.
    const g = garble(c);
    lap("garble");
    ch.send("tables", g.tables);
    const mine = new Uint8Array(c.inputs[0].length * 16);
    c.inputs[0].forEach((w, i) => mine.set(labelOf(g, w, bits[i]), i * 16));
    ch.send("labels", mine);
    ch.send("decode", g.decode);
    await otSend(
      ch,
      c.inputs[1].map((w) => [labelOf(g, w, 0), labelOf(g, w, 1)] as [Uint8Array, Uint8Array]),
    );
    lap("transfer");
    out = await ch.recv("output");
    lap("evaluate-wait");
  } else {
    // 4b. Get the labels for this side's bits by oblivious transfer, then evaluate.
    const tables = await ch.recv("tables");
    const theirs = await ch.recv("labels");
    const decode = await ch.recv("decode");
    lap("receive");
    const got = await otRecv(ch, bits);
    lap("transfer");
    const labels = new Map<number, Uint8Array>();
    c.inputs[0].forEach((w, i) => labels.set(w, theirs.subarray(i * 16, i * 16 + 16)));
    c.inputs[1].forEach((w, i) => labels.set(w, got[i]));
    out = evaluateGarbled(c, labels, tables, decode);
    ch.send("output", out);
    lap("evaluate");
  }

  const [okRef, okCand, holds] = out;
  if (!okRef || !okCand) {
    const who = [!okRef ? "the reference side" : "", !okCand ? "the candidate side" : ""].filter(Boolean).join(" and ");
    return fail(`${who} put in values other than its sealed ones; no result`);
  }

  // 5. Both seal the same result record and check they did.
  const result: CompareResult = {
    holds: holds === 1,
    comparison: input.comparison,
    compared: slots.length,
    reference: input.role === "reference" ? ownRecord : input.peerRecord,
    candidate: input.role === "candidate" ? ownRecord : input.peerRecord,
    schemaId,
    circuitId: cid,
    request: input.request,
    session,
  };
  const rc = hex(sealResult(result).commitment);
  ch.send("result", json({ commitment: rc }));
  if (parse<{ commitment: string }>(await ch.recv("result")).commitment !== rc)
    return fail("the two sides sealed different results");
  lap("seal");
  return { ok: true, result, resultCommitment: rc, timings, bytesSent: ch.sent, andGates: c.andCount };
};
