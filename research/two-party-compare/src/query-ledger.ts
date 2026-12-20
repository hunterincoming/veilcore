// A side's own count of how many comparisons its markers have been used in, and how many with
// each peer record. One yes/no answer is one bit about the other side's markers; asking again
// with a made-up record, over and over, can pin a profile down (GAPS.md section 3: roughly
// 80 to 560 queries for a 16-marker panel). The session log cannot see this, because every
// made-up record is a new pair. This counts by the MARKERS (a keyed hash of the marker list,
// so making a new offer from the same file does not reset it), and by peer record.
//
// It protects the side that keeps it. It cannot stop someone who deletes the home folder, or
// uses another home folder, or raises the limit, or edits the counter file (plain JSON, no
// tamper detection: whoever can write it can also read the secret next to it), or deletes
// ledger-secret (the tags change, so the counts are lost). A file with a different locus
// blanked is a different marker list, so it has its own count. It slows probing down; it
// does not stop it. The helper (`veilcore-compare run`) goes through this, not only
// `veilcore-demo compare`; only the explicit --no-query-limit skips it.
// SPDX-License-Identifier: Apache-2.0

import { createHmac, randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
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
    const damaged = () =>
      new Error(`the question counter ${this.file} is damaged, so nothing was sent. Counting starts again only if you move that file away yourself, which also forgets every earlier question`);
    let d: Data;
    try {
      d = JSON.parse(readFileSync(this.file, "utf8")) as Data;
    } catch {
      throw damaged();
    }
    const okMap = (m: unknown) => m === undefined || (!!m && typeof m === "object" && !Array.isArray(m) && Object.values(m).every((v) => Number.isInteger(v) && (v as number) >= 0));
    if (!d || typeof d !== "object" || Array.isArray(d) || !okMap(d.own) || !okMap(d.peers)) throw damaged();
    return { own: d.own ?? {}, peers: d.peers ?? {} };
  }
  private write(d: Data) {
    const tmp = `${this.file}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(d), { mode: 0o600 });
    chmodSync(tmp, 0o600);
    renameSync(tmp, this.file);
  }
  /** Run `f` while holding a lock, so two runs started together cannot both pass the same count. */
  private locked<T>(f: () => T): T {
    const lock = `${this.file}.lock`;
    const sleep = (ms: number) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
    for (let i = 0; ; i++) {
      try {
        mkdirSync(lock, { mode: 0o700 });
        break;
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
        try {
          if (Date.now() - statSync(lock).mtimeMs > 30_000) rmSync(lock, { recursive: true, force: true }); // left behind by a run that died
        } catch {
          // gone already
        }
        if (i > 400) throw new Error("another comparison is changing the question counter; try again in a moment");
        sleep(25);
      }
    }
    try {
      return f();
    } finally {
      rmSync(lock, { recursive: true, force: true });
    }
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
  /** Check and count in one step (under a lock). Returns the refusal, or undefined when it is counted. */
  reserve(tag: string, peerRecord: string, ownLimit = OWN_LIMIT, peerLimit = PEER_LIMIT): string | undefined {
    return this.locked(() => {
      const why = this.refusal(tag, peerRecord, ownLimit, peerLimit);
      if (!why) this.charge(tag, peerRecord, 1);
      return why;
    });
  }
  charge(tag: string, peerRecord: string, by = 1) {
    const d = this.read();
    d.own[tag] = Math.max(0, (d.own[tag] ?? 0) + by);
    const k = `${tag}:${peerRecord}`;
    d.peers[k] = Math.max(0, (d.peers[k] ?? 0) + by);
    this.write(d);
  }
  /** Give back one count (no session started). */
  refund(tag: string, peerRecord: string) {
    this.locked(() => this.charge(tag, peerRecord, -1));
  }
}
