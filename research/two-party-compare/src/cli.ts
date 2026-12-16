// One side of a comparison, as its own process. The reference side listens on localhost,
// the candidate side connects. Prints one JSON line: the result, or why there is none.
//   node --import ./register.mjs src/cli.ts --role reference --port 4170 \
//     --file ref.json --peer-record <hex> --op atLeast --n 3 [--request <hex>]
// SPDX-License-Identifier: Apache-2.0

import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { dial, listen } from "./channel.ts";
import { type Role, runSession } from "./protocol.ts";

const { values: a } = parseArgs({
  options: {
    role: { type: "string" },
    port: { type: "string", default: "4170" },
    file: { type: "string" },
    "peer-record": { type: "string" },
    op: { type: "string", default: "atLeast" },
    n: { type: "string" },
    request: { type: "string", default: "" },
  },
});
const role = a.role as Role;
if (role !== "reference" && role !== "candidate") throw new Error("--role reference|candidate");
if (!a.file || !a["peer-record"] || a.n === undefined) throw new Error("--file, --peer-record and --n are required");
if (a.op !== "atLeast" && a.op !== "atMost") throw new Error("--op atLeast|atMost");
const port = Number(a.port);
const ch = role === "reference" ? await listen(port) : await dial(port);
const out = await runSession(ch, {
  role,
  own: JSON.parse(readFileSync(a.file, "utf8")),
  peerRecord: a["peer-record"],
  comparison: { op: a.op, n: Number(a.n) },
  request: a.request ?? "",
});
console.log(JSON.stringify({ role, pid: process.pid, ...out }));
ch.close();
