// One comparison session between the reference holder (party 0, garbles) and the candidate
// holder (party 1, evaluates). Neither side's values or salts leave its process except as
// garbled labels; what crosses is listed in ../README.md.
//
// The computation itself is done by an ENGINE (engine.ts). Two exist:
//   - engine-polytune.ts: Polytune, which implements authenticated garbling and states
//     security against malicious parties. Alpha software, not audited.
//   - engine-prototype.ts: this folder's own semi-honest garbling. With it, a reference side
//     that changes the program can make the candidate side read any answer.
// Both sides must name the same engine; it is part of the session and of the result.
// SPDX-License-Identifier: Apache-2.0

import { createHash, createPublicKey, diffieHellman, generateKeyPairSync, randomBytes } from "node:crypto";
import { type FieldSetFile, canonicalise, sealFieldSetFile } from "../../../contract/src/field-schema.ts";
import { leavesOf, recordOf, setRootOf } from "../../../contract/src/fields.ts";
import type { Channel } from "./channel.ts";
import { circuitId } from "./circuit.ts";
import { type BindingStatement, bindingOf, lociOf, packAlleles, readBindingRecord } from "./binding.ts";
import { bitsOf } from "./circuit.ts";
import { buildCompareCircuit, buildPackedCompareCircuit, inputBitsFor } from "./compare-circuit.ts";
import { type Engine, Refused, SHAPES, parse, json, lock, unlock } from "./engine.ts";
import { type LabProof, type LabVerifier, refuseLabProof } from "./lab-check.ts";
import { type CompareRequest, refuseRequest, requestHash } from "./request.ts";
import { type CompareResult, resultSecret, sealResult } from "./result-record.ts";
import { type SessionLog, differentEarlier } from "./session-log.ts";

export type Role = "reference" | "candidate";
export const VERSION = "veilcore/research/two-party-compare/v2";

export type SessionInput = {
  role: Role;
  /** This side's private field-set file (never sent). */
  own: FieldSetFile;
  /** The laboratory's signature on this side's record (what proveAttested publishes). */
  ownLabProof: LabProof;
  /**
   * For requests with binding "lab-binding/v1": the binding record this side's laboratory
   * signed (binding.ts), its field secret and signature, and the binding salt (never sent).
   */
  ownBinding?: { statement: BindingStatement; fieldSecret: string; salt: string; labProof: LabProof };
  /** The request both sides answer. The comparison is read from it. */
  request: CompareRequest;
  /** Laboratory keys this side accepts on the OTHER side's record (lab-check.ts keyId). */
  labAllowList: readonly string[];
  /** Checks a laboratory signature: the contract's verifyRecordSignature. */
  verifyLab: LabVerifier;
  /** This side's own log of earlier comparisons. */
  log: SessionLog;
  /** This side's own public key for the connection, recorded in the log (optional). */
  ownKey?: string;
  /** What runs the computation. Both sides must use the same one. */
  engine: Engine;
  /** The holder agreed to ask a different comparison of a pair already compared. */
  consentToDifferentComparison?: boolean;
  /**
   * Receipt co-signing (receipt.ts): after the result is agreed, both sides sign the receipt's
   * body hash with their one-request keys and swap signatures over the same encrypted channel.
   * `sign` returns this side's signature; `check` says whether the other side's is valid.
   * A missing or bad signature from the other side does not discard the answer.
   */
  cosign?: { sign(r: { result: CompareResult; resultCommitment: string; resultFieldSecret: string }): string; check(r: { result: CompareResult; resultCommitment: string; resultFieldSecret: string }, sig: unknown): boolean };
  /** Test hook: put these values in instead of the sealed ones. */
  cheatValues?: Uint8Array[];
  /** Test hook, lab-binding mode: put these packed alleles in instead of the record's. */
  cheatPacked?: Uint8Array;
  /** Test hook: show a leaf that is not the sealed one. */
  cheatOpening?: boolean;
};

export type SessionOutput =
  | { ok: true; result: CompareResult; resultCommitment: string; resultFieldSecret: string; ownReceiptSignature?: string; peerReceiptSignature?: string; timings: Record<string, number>; bytesSent: number; andGates: number; engine: Record<string, unknown> }
  | { ok: false; reason: string; timings: Record<string, number>; bytesSent: number };

const hex = (b: Uint8Array): string => Buffer.from(b).toString("hex");
const HEX32 = /^[0-9a-f]{64}$/;
const isHex32 = (v: unknown): v is string => typeof v === "string" && HEX32.test(v);
const unhex = (s: string): Uint8Array => new Uint8Array(Buffer.from(s, "hex"));
type Hello = { v: string; role: Role; engine: string; request: string; record: string; nonce: string; dh: string };

const X25519_SPKI = Buffer.from("302a300506032b656e032100", "hex");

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
  const ownRecord = hex(sealed.commitment);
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
  const packedMode = req.binding === "lab-binding/v1";
  const own = input.ownBinding;
  let ownPacked: Uint8Array | undefined;
  if (packedMode) {
    if (!own) return stop("this request needs the laboratory's binding record for this record");
    const st = own.statement;
    if (st.record !== ownRecord || st.schemaId !== schemaId || st.loci !== slots.length)
      stop("this side's binding record is for another record or form");
    ownPacked = packAlleles(lociOf(input.own), st);
    if (hex(bindingOf(ownPacked, unhex(own.salt))) !== st.binding)
      stop("this side's binding record does not match this record's markers");
  }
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
    engine: input.engine.id,
    request: rh,
    record: ownRecord,
    nonce: hex(randomBytes(32)),
    dh: hex(dh.publicKey.export({ type: "spki", format: "der" }).subarray(12)),
  };
  ch.send("hello", json(hello));
  const ph = parse(await ch.recv("hello"), SHAPES.hello);
  if (ph.v !== VERSION) stop("the other side runs a different protocol version");
  if (ph.role !== other) stop("the other side claims the wrong role");
  if (!isHex32(ph.request) || !isHex32(ph.record) || !isHex32(ph.nonce) || !isHex32(ph.dh))
    stop("the other side sent a malformed hello");
  if (ph.engine !== input.engine.id) stop("the two sides are set to use different engines");
  const peer: Hello = { v: VERSION, role: other, engine: input.engine.id, request: ph.request as string, record: ph.record as string, nonce: ph.nonce as string, dh: ph.dh as string };
  if (peer.request !== rh) stop("the two sides answer different requests");
  if (peer.record !== peerRecord) stop("the other side offered a record other than the one the request names");
  const [hr, hc] = input.role === "reference" ? [hello, peer] : [peer, hello];
  // Canonical JSON of the checked fields only, so the id does not depend on key order.
  // When the connection is TLS (tunnel.ts), its exporter value is in the session id too, so
  // the session cannot be carried onto another connection.
  const session = createHash("sha256")
    .update(canonicalise({ reference: hr, candidate: hc, ...(ch.binding ? { channel: hex(ch.binding) } : {}) }))
    .digest("hex");
  // The session id is compared BEFORE anything is opened or computed.
  ch.send("session", json({ id: session }));
  if (parse(await ch.recv("session"), SHAPES.session).id !== session) stop("the two sides did not agree on the session");
  const shared = diffieHellman({
    privateKey: dh.privateKey,
    publicKey: createPublicKey({ key: Buffer.concat([X25519_SPKI, unhex(peer.dh)]), format: "der", type: "spki" }),
  });
  const sharedSecret = createHash("sha256").update(`veilcore:2pc:shared:${session}:`).update(shared).digest("hex");
  const chanKey = createHash("sha256").update(`veilcore:2pc:channel:${sharedSecret}`).digest();
  // Logged before anything is computed: a session the other side abandons still counts.
  input.log.add({ ...asked, session, at: new Date().toISOString(), ...(input.ownKey ? { key: input.ownKey } : {}) });
  lap("agree");

  // 2. Show what ties this side's input to its record, and the lab signature. The other
  // side checks it against the record the request names and its own list of laboratories.
  const ownLeaves = leavesOf(sealed.fieldSet);
  if (input.cheatOpening) ownLeaves[0] = new Uint8Array(32).fill(7);
  ch.send(
    "opening",
    json(
      packedMode
        ? { lab: input.ownLabProof, binding: { statement: own?.statement, fieldSecret: own?.fieldSecret }, bindingLab: own?.labProof }
        : { lab: input.ownLabProof, leaves: ownLeaves.map(hex), jsonDigest: hex(sealed.fieldSet.jsonDigest) },
    ),
  );
  const op = parse(await ch.recv("opening"), SHAPES.opening);
  const labRefused = refuseLabProof(op.lab, unhex(peerRecord), input.labAllowList, input.verifyLab);
  if (labRefused) stop(`the other side's record is refused: ${labRefused}`);
  let cc;
  let bits: Uint8Array;
  if (packedMode && own && ownPacked) {
    // The other record's laboratory also signed a compact commitment to its markers. Check
    // that record: it must name the record in the request, and carry a signature by the
    // SAME laboratory key that signed the marker record.
    const br = readBindingRecord(op.binding);
    if ("refused" in br) return stop(`the other side's binding is refused: ${br.refused}`);
    const pst = br.statement;
    if (pst.record !== peerRecord) stop("the other side's binding record is for a record other than the one the request names");
    if (pst.schemaId !== schemaId || pst.loci !== slots.length) stop("the other side's binding record is for another form");
    if (pst.alleleBits !== own.statement.alleleBits) stop("the two binding records pack alleles differently");
    const sameKey = JSON.stringify((op.bindingLab as LabProof | undefined)?.key) === JSON.stringify((op.lab as LabProof).key);
    if (!sameKey) stop("the other side's binding record is not signed by the laboratory that signed its record");
    const bRefused = refuseLabProof(op.bindingLab, br.commitment, input.labAllowList, input.verifyLab);
    if (bRefused) stop(`the other side's binding is refused: ${bRefused}`);
    lap("open");
    // 3. Both build the same circuit, with both bindings as its public constants.
    cc = buildPackedCompareCircuit({
      loci: slots.length,
      alleleBits: pst.alleleBits,
      comparison: req.comparison,
      minPresent: req.minPresent,
      referenceBinding: unhex(input.role === "reference" ? own.statement.binding : pst.binding),
      candidateBinding: unhex(input.role === "candidate" ? own.statement.binding : pst.binding),
    });
    bits = Uint8Array.from([...bitsOf(input.cheatPacked ?? ownPacked), ...bitsOf(unhex(own.salt))]);
  } else {
    if (!Array.isArray(op.leaves) || op.leaves.length !== 16 || !op.leaves.every(isHex32) || !isHex32(op.jsonDigest))
      stop("the other side sent a malformed opening");
    const peerLeaves = (op.leaves as string[]).map(unhex);
    if (hex(recordOf(setRootOf(sealed.schemaId, peerLeaves), unhex(op.jsonDigest as string))) !== peerRecord)
      stop("the other side's leaves do not belong to the record the request names");
    lap("open");
    // 3. Both build the same circuit, with both records' leaves as its public constants.
    cc = buildCompareCircuit({
      slots,
      comparison: req.comparison,
      minPresent: req.minPresent,
      referenceLeaves: input.role === "reference" ? ownLeaves : peerLeaves,
      candidateLeaves: input.role === "candidate" ? ownLeaves : peerLeaves,
    });
    const ownValues = input.cheatValues ?? sealed.fieldSet.values;
    bits = inputBitsFor(slots, { values: ownValues, salts: sealed.fieldSet.salts });
  }
  const cid = circuitId(cc.circuit);
  ch.send("circuit", json({ id: cid }));
  if (parse(await ch.recv("circuit"), SHAPES.circuit).id !== cid) stop("the two sides built different circuits");
  lap("circuit");

  const c = cc.circuit;
  const engineStats: Record<string, unknown> = { id: input.engine.id };
  // 4. Compute. The engine returns the two output bits to this side, or refuses.
  const out = await input.engine.compute({
    role: input.role,
    firstLook: req.firstLook,
    session,
    circuit: c,
    circuitId: cid,
    bits,
    ch,
    chanKey,
    lap,
    stats: engineStats,
  });
  if (out.length !== 2) stop("the engine returned something other than the two output bits");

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
    engine: input.engine.id,
  };
  const sealedResult = sealResult(result, sharedSecret);
  const rc = hex(sealedResult.commitment);
  ch.send("result", lock(chanKey, "result", json({ commitment: rc })));
  if (parse(unlock(chanKey, "result", await ch.recv("result")), SHAPES.result).commitment !== rc)
    stop("the two sides sealed different results");
  lap("seal");
  const resultFieldSecret = resultSecret(session, sharedSecret);
  let ownReceiptSignature: string | undefined;
  let peerReceiptSignature: string | undefined;
  if (input.cosign) {
    const r = { result, resultCommitment: rc, resultFieldSecret };
    ownReceiptSignature = input.cosign.sign(r);
    try {
      ch.send("rsig", lock(chanKey, "rsig", json({ sig: ownReceiptSignature })));
      let to: NodeJS.Timeout | undefined;
      const got = await Promise.race([ch.recv("rsig"), new Promise<never>((_, rej) => (to = setTimeout(() => rej(new Error("no signature came back")), 20_000)))]).finally(() => clearTimeout(to));
      const sig = parse(unlock(chanKey, "rsig", got), { sig: true }).sig;
      if (input.cosign.check(r, sig)) peerReceiptSignature = sig as string;
    } catch {
      // the answer stands; the receipt is then signed by this side only
    }
  }
  return {
    ok: true,
    result,
    resultCommitment: rc,
    resultFieldSecret,
    ...(ownReceiptSignature ? { ownReceiptSignature } : {}),
    ...(peerReceiptSignature ? { peerReceiptSignature } : {}),
    timings,
    bytesSent: ch.sent,
    andGates: c.andCount,
    engine: engineStats,
  };
};
