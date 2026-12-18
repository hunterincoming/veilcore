// Builds attack/evil-protocol.ts: src/protocol.ts with attacker hooks, so the attack tests
// run a side that has CHANGED the program against a side that has not. Each patch must
// apply exactly once, so a change to protocol.ts that moves a hook breaks loudly.
// From the independent attack review of 16 Dec 2026, adapted to protocol v1.
import { readFileSync, writeFileSync } from "node:fs";
let s = readFileSync(new URL("../src/protocol.ts", import.meta.url), "utf8");
const rep = (a, b) => {
  if (s.split(a).length !== 2) throw new Error("patch miss: " + a);
  s = s.replace(a, b);
};
s = s.replaceAll('from "./', 'from "../src/');
// Pose as the holder of a record seen elsewhere: its commitment, leaves, JSON digest.
rep("const ownRecord = hex(sealed.commitment);",
    "const evil = (input as any).evil ?? {};\n  const ownRecord = evil.impersonate?.record ?? hex(sealed.commitment);");
rep("const ownLeaves = leavesOf(sealed.fieldSet);",
    "const ownLeaves = evil.impersonate ? evil.impersonate.leaves.map(unhex) : leavesOf(sealed.fieldSet);");
rep("jsonDigest: hex(sealed.fieldSet.jsonDigest) }", "jsonDigest: evil.impersonate?.jsonDigest ?? hex(sealed.fieldSet.jsonDigest) }");
// Lab-binding mode: skip this side's own checks of its binding record, to send a bad one.
rep(`stop("this side's binding record is for another record or form");`, `if (!evil.anyBinding) stop("this side's binding record is for another record or form");`);
rep(`stop("this side's binding record does not match this record's markers");`, `if (!evil.anyBinding) stop("this side's binding record does not match this record's markers");`);
// Claim a different session id.
rep('ch.send("session", json({ id: session }));', 'ch.send("session", json({ id: evil.wrongSession ? "00".repeat(32) : session }));');
// Framing attempt: build the circuit with one wrong bit in the OTHER side's leaves...
rep("    // 3. Both build the same circuit, with both records' leaves as its public constants.\n", "    if (evil.framePeer) peerLeaves[slots[0]][0] ^= 1;\n");
// ...and echo the honest side's circuit id instead of sending its own.
rep('ch.send("circuit", json({ id: cid }));\n  if (parse(await ch.recv("circuit"), SHAPES.circuit).id !== cid) stop("the two sides built different circuits");',
    'if (evil.echoCircuit) ch.send("circuit", await ch.recv("circuit"));\n  else {\n    ch.send("circuit", json({ id: cid }));\n    if (parse(await ch.recv("circuit"), SHAPES.circuit).id !== cid) stop("the two sides built different circuits");\n  }');
writeFileSync(new URL("./evil-protocol.ts", import.meta.url), s);

// The same for the semi-honest engine: attack/evil-engine-prototype.ts exports
// evilPrototypeEngine(evil), an engine that cheats as asked.
s = readFileSync(new URL("../src/engine-prototype.ts", import.meta.url), "utf8");
s = s.replaceAll('from "./', 'from "../src/');
rep("export const prototypeEngine: Engine = {", "export const evilPrototypeEngine = (evil: any): Engine => ({");
rep("    return out;\n  },\n};", "    return out;\n  },\n});");
rep('import { type Engine,', 'import { randomBytes } from "node:crypto";\nimport { type Engine,');
// Garbler: send false decode bits (flip "valid", and "result" if asked), and accept whatever comes back.
rep("const g = garble(c, gcKey);\n", "const g = garble(c, gcKey);\n      if (evil.forge !== undefined) { g.decode[0] ^= 1; if (evil.forge) g.decode[1] ^= 1; }\n");
rep("const read = readReturnedLabels(c, g, returned);",
    "const read = evil.forge !== undefined ? Uint8Array.from(g.decode, (d, k) => (returned[k * 16] & 1) ^ d) : readReturnedLabels(c, g, returned);");
// Evaluator: try to report an answer other than the one evaluated.
rep("const outLabels = evaluateGarbled(c, labels, tables, gcKey);\n",
    "let outLabels = evaluateGarbled(c, labels, tables, gcKey);\n    const trueLabels = outLabels.slice();\n    if (evil.lie === 'flip-bit') { outLabels = outLabels.slice(); outLabels[0] ^= 1; outLabels[16] ^= 1; }\n    if (evil.lie === 'random') outLabels = new Uint8Array(randomBytes(32));\n    if (evil.lie === 'swap') outLabels = Uint8Array.from([...outLabels.subarray(16, 32), ...outLabels.subarray(0, 16)]);\n");
rep("out = decodeLabels(outLabels, decode);", "out = evil.lie ? Uint8Array.from([1, 1]) : decodeLabels(trueLabels, decode);");
writeFileSync(new URL("./evil-engine-prototype.ts", import.meta.url), s);
