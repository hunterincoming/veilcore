// One comparison session between the reference holder (party 0, garbles) and the candidate
// holder (party 1, evaluates). Neither side's values or salts leave its process except as
// garbled labels; what crosses is listed in ../README.md.
//
// WHAT THIS PROTOTYPE DOES NOT GIVE. Its engine (garble.ts, ot.ts) is semi-honest. A
// reference side that changes the program can garble a different circuit or send false
// decode bits, and so make the candidate side read any answer; attack/poc.test.ts shows it.
// Only a maliciously secure engine closes that. Everything below is checked by an honest
// side against a peer that may cheat in every other way the tests cover.
// SPDX-License-Identifier: Apache-2.0

import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createPublicKey,
  diffieHellman,
  generateKeyPairSync,
  randomBytes,
} from "node:crypto";
import { type FieldSetFile, canonicalise, sealFieldSetFile } from "../../../contract/src/field-schema.ts";
import { leavesOf, recordOf, setRootOf } from "../../../contract/src/fields.ts";
import type { Channel } from "../src/channel.ts";
import { circuitId } from "../src/circuit.ts";
import { buildCompareCircuit, inputBitsFor } from "../src/compare-circuit.ts";
import { decodeLabels, evaluateGarbled, garble, labelOf, readReturnedLabels, sessionKey } from "../src/garble.ts";
import { type LabProof, type LabVerifier, refuseLabProof } from "../src/lab-check.ts";
import { otRecv, otSend } from "../src/ot.ts";
import { type CompareRequest, refuseRequest, requestHash } from "../src/request.ts";
import { type CompareResult, resultSecret, sealResult } from "../src/result-record.ts";
import { type SessionLog, differentEarlier } from "../src/session-log.ts";

export type Role = "reference" | "candidate";
export const VERSION = "veilcore/research/two-party-compare/v1";

export type SessionInput = {
  role: Role;
  /** This side's private field-set file (never sent). */
  own: FieldSetFile;
  /** The laboratory's signature on this side's record (what proveAttested publishes). */
  ownLabProof: LabProof;
  /** The request both sides answer. The comparison is read from it. */
  request: CompareRequest;
  /** Laboratory keys this side accepts on the OTHER side's record (lab-check.ts keyId). */
  labAllowList: readonly string[];
  /** Checks a laboratory signature: the contract's verifyRecordSignature. */
  verifyLab: LabVerifier;
  /** This side's own log of earlier comparisons. */
  log: SessionLog;
  /** The holder agreed to ask a different comparison of a pair already compared. */
  consentToDifferentComparison?: boolean;
  /** Test hook: put these values in instead of the sealed ones. */
  cheatValues?: Uint8Array[];
  /** Test hook: show a leaf that is not the sealed one. */
  cheatOpening?: boolean;
};

export type SessionOutput =
  | { ok: true; result: CompareResult; resultCommitment: string; resultFieldSecret: string; timings: Record<string, number>; bytesSent: number; andGates: number }
  | { ok: false; reason: string; timings: Record<string, number>; bytesSent: number };

const hex = (b: Uint8Array): string => Buffer.from(b).toString("hex");
const HEX32 = /^[0-9a-f]{64}$/;
const isHex32 = (v: unknown): v is string => typeof v === "string" && HEX32.test(v);
const unhex = (s: string): Uint8Array => new Uint8Array(Buffer.from(s, "hex"));
const json = (x: unknown): Uint8Array => new TextEncoder().encode(JSON.stringify(x));
const parse = (b: Uint8Array): Record<string, unknown> => {
  const v: unknown = JSON.parse(new TextDecoder().decode(b));
  if (!v || typeof v !== "object" || Array.isArray(v)) throw new Refused("the other side sent a malformed message");
  return v as Record<string, unknown>;
};

/** A reason to stop that is safe to show. */
class Refused extends Error {}

type Hello = { v: string; role: Role; request: string; record: string; nonce: string; dh: string };

const X25519_SPKI = Buffer.from("302a300506032b656e032100", "hex");

/** Seal a small message to the other side (AES-256-GCM under the session's shared key). */
const lock = (key: Uint8Array, tag: string, plain: Uint8Array): Uint8Array => {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  c.setAAD(Buffer.from(tag));
  return Buffer.concat([iv, c.update(plain), c.final(), c.getAuthTag()]);
};
const unlock = (key: Uint8Array, tag: string, boxed: Uint8Array): Uint8Array => {
  if (boxed.length < 28) throw new Refused("the other side sent a malformed message");
  const d = createDecipheriv("aes-256-gcm", key, boxed.subarray(0, 12));
  d.setAAD(Buffer.from(tag));
  d.setAuthTag(boxed.subarray(boxed.length - 16));
  try {
    return new Uint8Array(Buffer.concat([d.update(boxed.subarray(12, boxed.length - 16)), d.final()]));
  } catch {
    throw new Refused("a message from the other side did not decrypt");
  }
};

export const NO_RESULT =
  "no result: the values put in did not match the two sealed records, or too few markers were present on both sides";

export const runSession = async (ch: Channel, input: SessionInput): Promise<SessionOutput> => {
  const timings: Record<string, number> = {};
  let t = performance.now();
  const lap = (name: string) => {
    const now = performance.now();
    timings[name] = Math.round(now - t);
    t = now;
  };
  const fail = (reason: string): SessionOutput => ({ ok: false, reason, timings, bytesSent: ch.sent });
  try {
    return await run(ch, input, lap, timings);
  } catch (e) {
    if (e instanceof Refused) return fail(e.message);
    return fail(`the session stopped: ${e instanceof Error ? e.message : "unknown error"}`);
  } finally {
    ch.close();
  }
};

const run = async (
  ch: Channel,
  input: SessionInput,
  lap: (name: string) => void,
  timings: Record<string, number>,
): Promise<SessionOutput> => {
  const stop = (reason: string): never => {
    throw new Refused(reason);
  };

  // 0. This side's own checks, before anything is sent.
  const sealed = sealFieldSetFile(input.own);
  const evil = (input as any).evil ?? {};
  const ownRecord = evil.impersonate?.record ?? hex(sealed.commitment);
  const schemaId = hex(sealed.schemaId);
  const slots = sealed.terms.comparable.flatMap((c, i) => (c ? [i] : []));
  const req = input.request;
  const refused = refuseRequest(req, slots.length);
  if (refused) stop(`the request is refused: ${refused}`);
  if (req.schemaId !== schemaId) stop("the request names a different form from this record's");
  const other: Role = input.role === "reference" ? "candidate" : "reference";
  if (req[input.role] !== ownRecord) stop(`the request does not name this record as the ${input.role}`);
  const peerRecord = req[other];
  const present = slots.filter((s) => sealed.fieldSet.values[s].some((b) => b !== 0)).length;
  if (present < req.minPresent) stop("this record has fewer markers present than the request requires");
  const rh = requestHash(req);
  const asked = { reference: req.reference, candidate: req.candidate, comparison: req.comparison, minPresent: req.minPresent, request: rh };
  const earlier = differentEarlier(input.log, asked);
  if (earlier && !input.consentToDifferentComparison)
    stop("this pair of records was already compared with a different question; asking another gives away more, so it needs the holder's fresh consent");

  // 1. Agree on the session. Nothing private is sent.
  const dh = generateKeyPairSync("x25519");
  const hello: Hello = {
    v: VERSION,
    role: input.role,
    request: rh,
    record: ownRecord,
    nonce: hex(randomBytes(32)),
    dh: hex(dh.publicKey.export({ type: "spki", format: "der" }).subarray(12)),
  };
  ch.send("hello", json(hello));
  const ph = parse(await ch.recv("hello"));
  if (ph.v !== VERSION) stop("the other side runs a different protocol version");
  if (ph.role !== other) stop("the other side claims the wrong role");
  if (!isHex32(ph.request) || !isHex32(ph.record) || !isHex32(ph.nonce) || !isHex32(ph.dh))
    stop("the other side sent a malformed hello");
  const peer: Hello = { v: VERSION, role: other, request: ph.request as string, record: ph.record as string, nonce: ph.nonce as string, dh: ph.dh as string };
  if (peer.request !== rh) stop("the two sides answer different requests");
  if (peer.record !== peerRecord) stop("the other side offered a record other than the one the request names");
  const [hr, hc] = input.role === "reference" ? [hello, peer] : [peer, hello];
  // Canonical JSON of the checked fields only, so the id does not depend on key order.
  const session = createHash("sha256").update(canonicalise({ reference: hr, candidate: hc })).digest("hex");
  // The session id is compared BEFORE anything is opened or computed.
  ch.send("session", json({ id: evil.wrongSession ? "00".repeat(32) : session }));
  if (parse(await ch.recv("session")).id !== session) stop("the two sides did not agree on the session");
  const shared = diffieHellman({
    privateKey: dh.privateKey,
    publicKey: createPublicKey({ key: Buffer.concat([X25519_SPKI, unhex(peer.dh)]), format: "der", type: "spki" }),
  });
  const sharedSecret = createHash("sha256").update(`veilcore:2pc:shared:${session}:`).update(shared).digest("hex");
  const chanKey = createHash("sha256").update(`veilcore:2pc:channel:${sharedSecret}`).digest();
  // Logged before anything is computed: a session the other side abandons still counts.
  input.log.add({ ...asked, session, at: new Date().toISOString() });
  lap("agree");

  // 2. Show the leaves, JSON digest and lab signature. The other side checks that the
  // leaves rebuild the record the request names and that a lab on ITS list signed it.
  const ownLeaves = evil.impersonate ? evil.impersonate.leaves.map(unhex) : leavesOf(sealed.fieldSet);
  if (input.cheatOpening) ownLeaves[0] = new Uint8Array(32).fill(7);
  ch.send("opening", json({ leaves: ownLeaves.map(hex), jsonDigest: evil.impersonate?.jsonDigest ?? hex(sealed.fieldSet.jsonDigest), lab: input.ownLabProof }));
  const op = parse(await ch.recv("opening"));
  if (!Array.isArray(op.leaves) || op.leaves.length !== 16 || !op.leaves.every(isHex32) || !isHex32(op.jsonDigest))
    stop("the other side sent a malformed opening");
  const peerLeaves = (op.leaves as string[]).map(unhex);
  if (hex(recordOf(setRootOf(sealed.schemaId, peerLeaves), unhex(op.jsonDigest as string))) !== peerRecord)
    stop("the other side's leaves do not belong to the record the request names");
  const labRefused = refuseLabProof(op.lab, unhex(peerRecord), input.labAllowList, input.verifyLab);
  if (labRefused) stop(`the other side's record is refused: ${labRefused}`);
  lap("open");
  if (evil.framePeer) peerLeaves[slots[0]][0] ^= 1;

  // 3. Both build the same circuit, with both records' leaves as its public constants, and
  // check they did.
  const cc = buildCompareCircuit({
    slots,
    comparison: req.comparison,
    minPresent: req.minPresent,
    referenceLeaves: input.role === "reference" ? ownLeaves : peerLeaves,
    candidateLeaves: input.role === "candidate" ? ownLeaves : peerLeaves,
  });
  const cid = circuitId(cc.circuit);
  if (evil.echoCircuit) ch.send("circuit", await ch.recv("circuit"));
  else {
    ch.send("circuit", json({ id: cid }));
    if (parse(await ch.recv("circuit")).id !== cid) stop("the two sides built different circuits");
  }
  lap("circuit");

  const ownValues = input.cheatValues ?? sealed.fieldSet.values;
  const bits = inputBitsFor(slots, { values: ownValues, salts: sealed.fieldSet.salts });
  const c = cc.circuit;
  const gcKey = sessionKey(session);
  let out: Uint8Array;

  if (input.role === "reference") {
    // 4a. Garble; send the tables and this side's input labels.
    const g = garble(c, gcKey);
    if (evil.forge !== undefined) { g.decode[0] ^= 1; if (evil.forge) g.decode[1] ^= 1; }
    lap("garble");
    ch.send("tables", g.tables);
    const mine = new Uint8Array(c.inputs[0].length * 16);
    c.inputs[0].forEach((w, i) => mine.set(labelOf(g, w, bits[i]), i * 16));
    ch.send("labels", mine);
    if (req.firstLook === "candidate") ch.send("decode", lock(chanKey, "decode", g.decode));
    await otSend(ch, c.inputs[1].map((w) => [labelOf(g, w, 0), labelOf(g, w, 1)] as [Uint8Array, Uint8Array]), session);
    lap("transfer");
    // The candidate returns output LABELS. Each must be one of the two this side made for
    // that wire, so the candidate cannot report an answer its evaluation did not produce.
    const returned = unlock(chanKey, "output", await ch.recv("output"));
    const read = evil.forge !== undefined ? Uint8Array.from(g.decode, (d, k) => (returned[k * 16] & 1) ^ d) : readReturnedLabels(c, g, returned);
    if (!read) return stop("the other side returned something that is not an output of this computation");
    out = read;
    if (req.firstLook === "reference") ch.send("decode", lock(chanKey, "decode", g.decode));
    lap("evaluate-wait");
  } else {
    // 4b. Get the labels for this side's bits by oblivious transfer, then evaluate.
    const tables = await ch.recv("tables");
    const theirs = await ch.recv("labels");
    if (theirs.length !== c.inputs[0].length * 16) stop("the other side sent the wrong number of labels");
    const early = req.firstLook === "candidate" ? unlock(chanKey, "decode", await ch.recv("decode")) : undefined;
    lap("receive");
    const got = await otRecv(ch, bits, session);
    lap("transfer");
    const labels = new Map<number, Uint8Array>();
    c.inputs[0].forEach((w, i) => labels.set(w, theirs.subarray(i * 16, i * 16 + 16)));
    c.inputs[1].forEach((w, i) => labels.set(w, got[i]));
    let outLabels = evaluateGarbled(c, labels, tables, gcKey);
    const trueLabels = outLabels.slice();
    if (evil.lie === 'flip-bit') { outLabels = outLabels.slice(); outLabels[0] ^= 1; outLabels[16] ^= 1; }
    if (evil.lie === 'random') outLabels = new Uint8Array(randomBytes(32));
    if (evil.lie === 'swap') outLabels = Uint8Array.from([...outLabels.subarray(16, 32), ...outLabels.subarray(0, 16)]);
    ch.send("output", lock(chanKey, "output", outLabels));
    const decode = early ?? unlock(chanKey, "decode", await ch.recv("decode"));
    if (decode.length !== c.outputs.length) stop("the other side sent malformed decode bits");
    // This reading rests on the reference side's garbling and decode bits being honest,
    // which this engine cannot check.
    out = evil.lie ? Uint8Array.from([1, 1]) : decodeLabels(trueLabels, decode);
    lap("evaluate");
  }

  const [valid, holds] = out;
  // No side is named: the bit cannot say whose input failed, or whether markers were missing.
  if (!valid) stop(NO_RESULT);

  // 5. Both seal the same result record and check they did.
  const result: CompareResult = {
    holds: holds === 1,
    comparison: req.comparison,
    comparableSlots: slots.length,
    minPresent: req.minPresent,
    reference: req.reference,
    candidate: req.candidate,
    schemaId,
    circuitId: cid,
    request: rh,
    session,
  };
  const sealedResult = sealResult(result, sharedSecret);
  const rc = hex(sealedResult.commitment);
  ch.send("result", lock(chanKey, "result", json({ commitment: rc })));
  if (parse(unlock(chanKey, "result", await ch.recv("result"))).commitment !== rc)
    stop("the two sides sealed different results");
  lap("seal");
  return {
    ok: true,
    result,
    resultCommitment: rc,
    resultFieldSecret: resultSecret(session, sharedSecret),
    timings,
    bytesSent: ch.sent,
    andGates: c.andCount,
  };
};
