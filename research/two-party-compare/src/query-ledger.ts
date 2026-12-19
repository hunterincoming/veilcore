// A side's own count of how many comparisons its markers have been used in, and how many with
// each peer record. One yes/no answer is one bit about the other side's markers; asking again
// with a made-up record, over and over, can pin a profile down (GAPS.md section 3: roughly
// 80 to 560 queries for a 16-marker panel). The session log cannot see this, because every
// made-up record is a new pair. This counts by the MARKERS (a keyed hash of the marker list,
// so making a new offer from the same file does not reset it), and by peer record.
//
// It protects the side that keeps it. It cannot stop someone who deletes the home folder, or
// uses another home folder, or raises the limit. It slows probing down; it does not stop it.
// SPDX-License-Identifier: Apache-2.0

import { createHmac, randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** Comparisons allowed with one set of markers, and with one peer record, before a refusal. */
export const OWN_LIMIT = 20;
export const PEER_LIMIT = 3;

type Data = { own: Record<string, number>; peers: Record<string, number> };

export class QueryLedger {
  private readonly file: string;
  private readonly secretFile: string;
  constructor(home: string) {
    mkdirSync(home, { recursive: true, mode: 0o700 });
    this.file = join(home, "query-ledger.json");
    this.secretFile = join(home, "ledger-secret");
  }
  private secret(): Buffer {
    if (existsSync(this.secretFile)) return Buffer.from(readFileSync(this.secretFile, "utf8").trim(), "hex");
    const s = randomBytes(32);
    writeFileSync(this.secretFile, s.toString("hex"), { mode: 0o600 });
    chmodSync(this.secretFile, 0o600);
    return s;
  }
  private read(): Data {
    if (!existsSync(this.file)) return { own: {}, peers: {} };
    const d = JSON.parse(readFileSync(this.file, "utf8")) as Data;
    return { own: d.own ?? {}, peers: d.peers ?? {} };
  }
  private write(d: Data) {
    writeFileSync(this.file, JSON.stringify(d), { mode: 0o600 });
    chmodSync(this.file, 0o600);
  }
  /** A keyed hash of the marker list: the same markers give the same tag in this home folder only. */
  tag(loci: (string | null)[]): string {
    return createHmac("sha256", this.secret()).update(loci.map((l) => l ?? "").join("|")).digest("hex");
  }
  used(tag: string, peerRecord: string): { own: number; peer: number } {
    const d = this.read();
    return { own: d.own[tag] ?? 0, peer: d.peers[`${tag}:${peerRecord}`] ?? 0 };
  }
  /** Why one more comparison is refused, or undefined. */
  refusal(tag: string, peerRecord: string, ownLimit = OWN_LIMIT, peerLimit = PEER_LIMIT): string | undefined {
    const u = this.used(tag, peerRecord);
    if (u.own >= ownLimit)
      return `these markers have already been used in ${u.own} comparisons from this computer (the limit is ${ownLimit}). Each answer tells the other side a little about your markers, and enough answers can give them away. If you really want more, add --query-limit ${ownLimit + 10} (or another number) and think about who is asking`;
    if (u.peer >= peerLimit)
      return `this other record has already been compared with your markers ${u.peer} times (the limit is ${peerLimit}). If you really want more, add --peer-limit ${peerLimit + 1} (or another number)`;
    return undefined;
  }
  charge(tag: string, peerRecord: string, by = 1) {
    const d = this.read();
    d.own[tag] = Math.max(0, (d.own[tag] ?? 0) + by);
    const k = `${tag}:${peerRecord}`;
    d.peers[k] = Math.max(0, (d.peers[k] ?? 0) + by);
    this.write(d);
  }
}
