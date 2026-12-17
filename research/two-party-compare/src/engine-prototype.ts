// This folder's own engine: semi-honest half-gates garbling and oblivious transfer
// (garble.ts, ot.ts). KEPT ONLY to test the protocol around it and to show the attack a
// maliciously secure engine is needed for: with this engine a reference side that changes
// the program can garble a different circuit or send false decode bits, and so make the
// candidate side read any answer (attack/poc.test.ts, "KNOWN LIMIT (C2)").
// SPDX-License-Identifier: Apache-2.0

import { type Engine, type EngineContext, Refused, lock, unlock } from "./engine.ts";
import { decodeLabels, evaluateGarbled, garble, labelOf, readReturnedLabels, sessionKey } from "./garble.ts";
import { otRecv, otSend } from "./ot.ts";

export const PROTOTYPE_ENGINE_ID = "veilcore-research-semi-honest/v1 (NOT safe against a reference side that changes the program)";

export const prototypeEngine: Engine = {
  id: PROTOTYPE_ENGINE_ID,
  async compute({ role, firstLook, session, circuit: c, bits, ch, chanKey, lap }: EngineContext): Promise<Uint8Array> {
    const gcKey = sessionKey(session);
    let out: Uint8Array;

    if (role === "reference") {
      // 4a. Garble; send the tables and this side's input labels.
      const g = garble(c, gcKey);
      lap("garble");
      ch.send("tables", g.tables);
      const mine = new Uint8Array(c.inputs[0].length * 16);
      c.inputs[0].forEach((w, i) => mine.set(labelOf(g, w, bits[i]), i * 16));
      ch.send("labels", mine);
      if (firstLook === "candidate") ch.send("decode", lock(chanKey, "decode", g.decode));
      await otSend(ch, c.inputs[1].map((w) => [labelOf(g, w, 0), labelOf(g, w, 1)] as [Uint8Array, Uint8Array]), session);
      lap("transfer");
      // The candidate returns output LABELS. Each must be one of the two this side made for
      // that wire, so the candidate cannot report an answer its evaluation did not produce.
      const returned = unlock(chanKey, "output", await ch.recv("output"));
      const read = readReturnedLabels(c, g, returned);
      if (!read) throw new Refused("the other side returned something that is not an output of this computation");
      out = read;
      if (firstLook === "reference") ch.send("decode", lock(chanKey, "decode", g.decode));
      lap("evaluate-wait");
    } else {
      // 4b. Get the labels for this side's bits by oblivious transfer, then evaluate.
      const tables = await ch.recv("tables");
      const theirs = await ch.recv("labels");
      if (theirs.length !== c.inputs[0].length * 16)
          throw new Refused("the other side sent the wrong number of labels");
      const early = firstLook === "candidate" ? unlock(chanKey, "decode", await ch.recv("decode")) : undefined;
      lap("receive");
      const got = await otRecv(ch, bits, session);
      lap("transfer");
      const labels = new Map<number, Uint8Array>();
      c.inputs[0].forEach((w, i) => labels.set(w, theirs.subarray(i * 16, i * 16 + 16)));
      c.inputs[1].forEach((w, i) => labels.set(w, got[i]));
      const outLabels = evaluateGarbled(c, labels, tables, gcKey);
      ch.send("output", lock(chanKey, "output", outLabels));
      const decode = early ?? unlock(chanKey, "decode", await ch.recv("decode"));
      if (decode.length !== c.outputs.length) throw new Refused("the other side sent malformed decode bits");
      // This reading rests on the reference side's garbling and decode bits being honest,
      // which this engine cannot check.
      out = decodeLabels(outLabels, decode);
      lap("evaluate");
    }
    return out;
  },
};
