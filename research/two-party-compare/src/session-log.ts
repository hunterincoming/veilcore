// A side's own log of the comparisons it has started, per pair of records. A yes/no answer
// at one threshold is one bit; asking again at another threshold is another bit, and a few
// of those give the exact distance. So this side refuses a second, different comparison for
// the same pair unless its holder says yes again. The entry is written BEFORE anything is
// computed, so a session the other side abandons after seeing the answer still counts.
//
// It protects the side that keeps it. It cannot stop a side that deletes its own log.
// It is per pair of RECORDS, not per plant: the same plant sealed again has a new
// commitment and gets past it (it needs a new signature from a lab on the other side's list).
// SPDX-License-Identifier: Apache-2.0

import { closeSync, constants, existsSync, openSync, readFileSync, writeSync } from "node:fs";
import type { Comparison } from "./compare-circuit.ts";

export type LogEntry = {
  reference: string;
  candidate: string;
  comparison: Comparison;
  minPresent: number;
  request: string;
  session: string;
  at: string;
  /** This side's own public key for the session, when the caller gives it. */
  key?: string;
};

export interface SessionLog {
  forPair(reference: string, candidate: string): LogEntry[];
  add(e: LogEntry): void;
}

export class MemoryLog implements SessionLog {
  readonly entries: LogEntry[] = [];
  forPair(reference: string, candidate: string): LogEntry[] {
    return this.entries.filter((e) => e.reference === reference && e.candidate === candidate);
  }
  add(e: LogEntry): void {
    this.entries.push(e);
  }
}

/** One JSON object per line, appended. */
export class FileLog implements SessionLog {
  private readonly path: string;
  constructor(path: string) {
    this.path = path;
  }
  private read(): LogEntry[] {
    if (!existsSync(this.path)) return [];
    return readFileSync(this.path, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l) as LogEntry);
  }
  forPair(reference: string, candidate: string): LogEntry[] {
    return this.read().filter((e) => e.reference === reference && e.candidate === candidate);
  }
  add(e: LogEntry): void {
    // Appended, never through a symbolic link: someone who can write in the home folder could
    // otherwise point sessions.log at another of the user's files.
    const fd = openSync(this.path, constants.O_WRONLY | constants.O_APPEND | constants.O_CREAT | constants.O_NOFOLLOW, 0o600);
    try {
      writeSync(fd, `${JSON.stringify(e)}\n`);
    } finally {
      closeSync(fd);
    }
  }
  /** Sessions this side ran with the given key of its own. */
  withKey(key: string): LogEntry[] {
    return this.read().filter((e) => e.key === key);
  }
}

/** An earlier comparison of this pair that asked something else, if any. */
export const differentEarlier = (log: SessionLog, e: Omit<LogEntry, "session" | "at">): LogEntry | undefined =>
  // The pair is UNORDERED: the distance is the same whichever record is called the reference,
  // so swapping roles must not buy a second question.
  [...log.forPair(e.reference, e.candidate), ...log.forPair(e.candidate, e.reference)].find(
    (p) => p.comparison.op !== e.comparison.op || p.comparison.n !== e.comparison.n || p.minPresent !== e.minPresent,
  );
