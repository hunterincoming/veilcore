// One side of a comparison, as its own process. The reference side listens on localhost,
// the candidate side connects. Prints one JSON line: the result, or why there is none.
//   node --import ./register.mjs src/cli.ts --role reference --port 4170 \
//     --file ref.json --lab-proof ref-lab.json --request request.json \
//     --allow labs.json --log sessions.log [--consent-different-comparison]
//     [--binding binding.json]   (the lab's binding record, for "lab-binding/v1" requests)
//     [--engine emp-ag | polytune | prototype-semi-honest]
//     (default emp-ag: needs VC2PC_EMP set to a built engine-emp binary; polytune needs engine/ built)
// The comparison is read from the request file; there is no flag for it.
// Needs the repo installed and the claims contract compiled (for the lab signature check).
// SPDX-License-Identifier: Apache-2.0

import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { dial, listen } from "./channel.ts";
import { loadContractAttest } from "./lab-check.ts";
import { type Role, runSession } from "./protocol.ts";
import { FileLog } from "./session-log.ts";
import { empEngine } from "./engine-emp.ts";
import { safeJson } from "./safe-json.ts";
import { polytuneEngine } from "./engine-polytune.ts";
import { prototypeEngine } from "./engine-prototype.ts";

const { values: a } = parseArgs({
  options: {
    role: { type: "string" },
    port: { type: "string", default: "4170" },
    file: { type: "string" },
    "lab-proof": { type: "string" },
    binding: { type: "string" },
    request: { type: "string" },
    allow: { type: "string" },
    log: { type: "string" },
    engine: { type: "string", default: "emp-ag" },
    "consent-different-comparison": { type: "boolean", default: false },
  },
});
const role = a.role as Role;
if (role !== "reference" && role !== "candidate") throw new Error("--role reference|candidate");
for (const k of ["file", "lab-proof", "request", "allow", "log"] as const)
  if (!a[k]) throw new Error(`--${k} is required`);
const attest = await loadContractAttest();
if (a.engine !== "emp-ag" && a.engine !== "polytune" && a.engine !== "prototype-semi-honest") throw new Error("--engine emp-ag|polytune|prototype-semi-honest");
if (!attest) throw new Error("the lab signature check needs the repo installed and the claims contract compiled");
const read = (p: string | undefined) => JSON.parse(readFileSync(p as string, "utf8"));
const port = Number(a.port);
const ch = role === "reference" ? await listen(port) : await dial(port);
const out = await runSession(ch, {
  role,
  own: read(a.file),
  ownLabProof: read(a["lab-proof"]),
  ownBinding: a.binding ? read(a.binding) : undefined,
  request: read(a.request),
  labAllowList: read(a.allow),
  verifyLab: attest.verify,
  log: new FileLog(a.log as string),
  engine: a.engine === "prototype-semi-honest" ? prototypeEngine : a.engine === "polytune" ? polytuneEngine() : empEngine(),
  consentToDifferentComparison: a["consent-different-comparison"],
});
console.log(safeJson({ role, pid: process.pid, ...out }));
