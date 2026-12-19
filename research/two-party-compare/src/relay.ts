// The relay. RESEARCH DEMO, not audited. It pairs two connections that name the same room
// and opposite roles, then copies bytes between them and does nothing else. Both helpers
// connect OUT to it; neither listens on the internet.
//
// Everything after the 33-byte greeting is TLS 1.3 between the two helpers (tunnel.ts), so
// the relay cannot read it, and cannot change, drop, replay or reorder it without both
// helpers stopping. What the relay operator still sees:
//   - the two IP addresses, and when each connection came and went;
//   - the room id, a hash of the request, so it can link sessions that answer the same request;
//   - the roles;
//   - how many bytes went each way, which shows which mode ran and whether it ran to the end;
//   - if it plays the other side itself, either side's public key: the reference side's (the
//     TLS server's certificate goes to whoever answers its handshake), and the candidate's,
//     protected by timing only (the client sends its certificate with its Finished message,
//     before it checks the server). Keys are per request by default (`key`), so that does
//     not link one holder across requests.
// It can also refuse or cut any run, including after one side has its answer.
//
// Greeting, client to relay: 32-byte room id, then 1 byte, 1 = reference, 2 = candidate.
// Reply, relay to client: one byte. "P" once the other side has arrived (then bytes flow);
// "T" the room already has a connection waiting in that role; "F" the relay is full or this
// address has too many connections. After "T" or "F" the relay closes the connection.
//
// Limits, so one client cannot take the relay down for everyone: connections per source
// address, connections waiting per source address and in all, a deadline for the greeting, a
// deadline for the partner, and caps on a session's time and bytes. An IPv6 address counts by
// its /64 (one machine usually has a whole /64), and IPv6 /48s (one customer usually has a
// whole /48) have their own, larger caps. A waiting connection costs the relay little, so
// many may wait: by default half of all connections, and all connections are as many as the
// open-file limit allows, up to 8,192 (relayLimits below), or --max-connections. Node raises
// its own soft open-file limit to the hard limit, so on Linux and macOS this is usually
// 8,192. What it takes to fill the relay for everyone at 8,192: 1,024 IPv4 addresses
// (8 connections each), or 128 IPv6 /48s (64 each), and /48s are cheap to come by. Where
// the limit cannot be read (Windows): 4,096 connections, so 512 addresses or 64 /48s. A
// hard limit of 1,024: 960 connections, 120 addresses. Everyone behind one shared IPv4
// address (carrier-grade NAT, an office) shares its 8 connections and 2 waiting places, so
// one of them can lock out the rest.
//
// Why not a join token per room: the relay never sees the request, so it cannot tell a
// token for a real request from a made-up one; an attacker fills the relay with made-up
// rooms as easily as with no token. Only the cost per address helps here.
//
// The relay reads from one side only as fast as the other side takes the bytes
// (backpressure), so a session holds at most about one socket buffer each way in the
// relay's own memory. The kernel's socket buffers are on top of that and are not counted
// (see the README). A side that has not taken the bytes waiting for it for 60 s
// (drainMs) is cut, with its partner.
// SPDX-License-Identifier: Apache-2.0

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { type Server, type Socket, createServer } from "node:net";

export type RelayOptions = {
  port: number;
  host?: string;
  /** A connection with no partner after this long is closed. Matches the helper's 300 s. */
  waitMs?: number;
  /** A connection that has not sent its 33-byte greeting after this long is closed. */
  greetingMs?: number;
  /** How many connections may wait for a partner at once. */
  maxWaiting?: number;
  /** How many connections one source address may hold at once, waiting or paired. */
  maxPerAddress?: number;
  /** How many connections one source address may have waiting for a partner at once. */
  maxWaitingPerAddress?: number;
  /** How many connections one IPv6 /48 may hold at once, waiting or paired. */
  maxPerBlock?: number;
  /** How many connections one IPv6 /48 may have waiting at once. */
  maxWaitingPerBlock?: number;
  /** How many connections in all, at any stage. */
  maxConnections?: number;
  /**
   * A paired session is cut when a side that should be receiving has not taken the bytes
   * waiting for it for this long (default 60 s). Without it a connection that stops reading
   * would hold its place until maxSessionMs.
   */
  drainMs?: number;
  /** A paired session is cut after this long. */
  maxSessionMs?: number;
  /** A paired session is cut after this many bytes, both ways together. */
  maxSessionBytes?: number;
  log?: (line: string) => void;
  /**
   * TESTS ONLY: sees every chunk the relay is about to forward and returns what to forward
   * instead (to change, drop, repeat or reorder bytes). The command-line relay never sets it.
   */
  tap?: (direction: 0 | 1, chunk: Buffer, offset: number) => Buffer[];
  /** TESTS ONLY: the source address to count a connection by (this machine has no IPv6). */
  addressOf?: (sock: Socket) => string | undefined;
  /** TESTS ONLY: do not keep the process alive for the listening socket. */
  unref?: boolean;
};

export type Relay = {
  port: number;
  limits: Required<Pick<RelayOptions, "maxConnections" | "maxWaiting" | "maxPerAddress" | "maxWaitingPerAddress" | "maxPerBlock" | "maxWaitingPerBlock">>;
  /** The open-file limit the defaults were worked out from, if known. */
  openFiles?: number;
  close(): Promise<void>;
};

/**
 * This process's limit on open files. Node raises its own soft limit to the hard limit when it
 * starts (on Linux and macOS), so this is usually the hard limit, not what `ulimit -n` says
 * in the shell. Read from /proc on Linux; elsewhere from `ulimit -n` in a child shell, which
 * inherits this process's raised limit; undefined when neither works (Windows).
 */
export const openFileLimit = (): number | undefined => {
  try {
    const m = /^Max open files\s+(\d+|unlimited)/m.exec(readFileSync("/proc/self/limits", "utf8"));
    if (m) return m[1] === "unlimited" ? Number.POSITIVE_INFINITY : Number(m[1]);
  } catch {
    // no /proc
  }
  try {
    const v = execFileSync("sh", ["-c", "ulimit -n"], { encoding: "utf8", timeout: 2000, stdio: ["ignore", "pipe", "ignore"] }).trim();
    if (v === "unlimited") return Number.POSITIVE_INFINITY;
    if (/^\d+$/.test(v)) return Number(v);
  } catch {
    // no shell
  }
  return undefined;
};

/** Connections in all when the open-file limit cannot be read (Windows, which has no such per-process limit on sockets). */
export const UNKNOWN_LIMIT_CONNECTIONS = 4096;

/** The limits a relay runs with: the options given, or the defaults. */
/** The fewest open files a relay will run with, when no --max-connections is given. */
export const MIN_OPEN_FILES = 128;

export const relayLimits = (o: Partial<RelayOptions> = {}, files: number | undefined | null = openFileLimit()) => {
  // Keep 64 files for everything else. An unknown limit (null, undefined or not a number)
  // gives 4,096. Below 128 files there is no sensible relay: refuse rather than run one that
  // allows 16 connections on a handful of files.
  let maxConnections = o.maxConnections;
  if (maxConnections === undefined) {
    if (files == null || Number.isNaN(files)) maxConnections = UNKNOWN_LIMIT_CONNECTIONS;
    else if (files < MIN_OPEN_FILES)
      throw new Error(`the open-file limit (${files}) is too low for a relay, which needs at least ${MIN_OPEN_FILES}; raise it (ulimit -Hn), or set --max-connections`);
    else maxConnections = Math.min(8192, Math.floor(files) - 64);
  }
  return {
    maxConnections,
    maxWaiting: o.maxWaiting ?? Math.floor(maxConnections / 2),
    maxPerAddress: o.maxPerAddress ?? 8,
    maxWaitingPerAddress: o.maxWaitingPerAddress ?? 2,
    maxPerBlock: o.maxPerBlock ?? 64,
    maxWaitingPerBlock: o.maxWaitingPerBlock ?? 16,
  };
};

const GREETING = 33;
type Waiting = { sock: Socket; role: number; timer?: NodeJS.Timeout; addr?: string; block?: string; early?: () => void };

/**
 * Each socket's read and write buffers in the relay (Node's high-water mark). Small, so a
 * paired connection whose other side does not read holds little: about this much in each
 * direction plus one read of at most 64 KB.
 */
export const RELAY_SOCKET_BUFFER = 16 << 10;

/** The unit a limit counts by: an IPv4 address, or an IPv6 address's /64. */
export const addressGroup = (ip: string | undefined): string => {
  if (!ip) return "?";
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (mapped) return mapped[1];
  if (!ip.includes(":")) return ip;
  // A dotted IPv4 tail (as in 2001:db8::1.2.3.4) is two 16-bit groups.
  let v6 = ip.split("%")[0].toLowerCase();
  const dotted = /^(.*:)(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(v6);
  if (dotted) {
    const [a, b, c, d] = dotted.slice(2).map(Number);
    v6 = `${dotted[1]}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }
  const [head, tail = ""] = v6.split("::");
  const h = head ? head.split(":") : [];
  const t = tail ? tail.split(":") : [];
  const groups = v6.includes("::") ? [...h, ...Array(8 - h.length - t.length).fill("0"), ...t] : h;
  return `${groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":")}::/64`;
};

/** An IPv6 address's /48 (from its addressGroup), or undefined for IPv4. */
export const addressBlock = (group: string): string | undefined =>
  group.endsWith("::/64") ? `${group.split(":").slice(0, 3).join(":")}::/48` : undefined;

export const startRelay = (o: RelayOptions): Promise<Relay> =>
  new Promise((resolve, reject) => {
    const waiting = new Map<string, Waiting>();
    const all = new Set<Socket>();
    const perAddress = new Map<string, number>();
    const waitingPer = new Map<string, number>();
    const perBlock = new Map<string, number>();
    const waitingPerBlock = new Map<string, number>();
    const openFiles = o.maxConnections === undefined ? openFileLimit() : undefined;
    const L = relayLimits(o, openFiles);
    const count = (m: Map<string, number>, k: string, d: number) => {
      const n = (m.get(k) ?? 0) + d;
      if (n > 0) m.set(k, n);
      else m.delete(k);
    };
    const log = o.log ?? (() => {});
    const maxBytes = o.maxSessionBytes ?? 512 * 1024 * 1024;

    const unwait = (w: Waiting) => {
      if (w.addr !== undefined) count(waitingPer, w.addr, -1);
      if (w.block !== undefined) count(waitingPerBlock, w.block, -1);
      w.addr = undefined;
      w.block = undefined;
    };
    const pair = (a: Waiting, b: Waiting, room: string) => {
      clearTimeout(a.timer);
      clearTimeout(b.timer);
      unwait(a);
      unwait(b);
      for (const w of [a, b]) if (w.early) w.sock.off("data", w.early);
      const started = Date.now();
      const bytes = [0, 0];
      let done = false;
      const finish = (why = "") => {
        if (done) return;
        done = true;
        clearTimeout(cap);
        for (const t of stalls) clearTimeout(t);
        a.sock.destroy();
        b.sock.destroy();
        log(`room ${room.slice(0, 16)}… paired ${new Date(started).toISOString()} for ${Date.now() - started} ms, bytes reference->candidate ${bytes[0]}, candidate->reference ${bytes[1]}${why}`);
      };
      const cap = setTimeout(() => finish(", cut: session too long"), o.maxSessionMs ?? 30 * 60_000);
      const stalls: NodeJS.Timeout[] = [];
      const forward = (from: Socket, to: Socket, dir: 0 | 1) => {
        const send = (chunk: Buffer) => {
          const out = o.tap ? o.tap(dir, chunk, bytes[dir]) : [chunk];
          bytes[dir] += chunk.length;
          if (bytes[0] + bytes[1] > maxBytes) return finish(", cut: too many bytes");
          let ok = true;
          for (const c of out) if (c.length) ok = to.write(c) && ok;
          // Backpressure: stop reading this side until the other side has taken the bytes.
          if (!ok && !waitingForDrain) {
            waitingForDrain = true;
            from.pause();
            // A receiver that stays undrained is cut, so a stopped reader cannot hold its slot.
            const stall = setTimeout(() => finish(", cut: a side stopped reading"), o.drainMs ?? 60_000);
            stalls.push(stall);
            to.once("drain", () => {
              clearTimeout(stall);
              waitingForDrain = false;
              from.resume();
            });
          }
        };
        let waitingForDrain = false;
        from.on("data", send);
        from.on("end", () => to.end());
      };
      a.sock.write("P");
      b.sock.write("P");
      forward(a.sock, b.sock, 0);
      forward(b.sock, a.sock, 1);
      for (const s of [a.sock, b.sock]) {
        s.on("close", () => finish());
        s.on("error", () => finish());
      }
      a.sock.resume();
      b.sock.resume();
    };

    const refuse = (sock: Socket, code: "T" | "F") => sock.end(code, () => sock.destroy());

    const server: Server = createServer({ highWaterMark: RELAY_SOCKET_BUFFER }, (sock) => {
      const addr = addressGroup(o.addressOf ? o.addressOf(sock) : sock.remoteAddress);
      const block = addressBlock(addr);
      sock.on("error", () => sock.destroy());
      if (all.size >= L.maxConnections || (perAddress.get(addr) ?? 0) >= L.maxPerAddress || (block !== undefined && (perBlock.get(block) ?? 0) >= L.maxPerBlock))
        return refuse(sock, "F");
      all.add(sock);
      count(perAddress, addr, 1);
      if (block !== undefined) count(perBlock, block, 1);
      sock.on("close", () => {
        all.delete(sock);
        count(perAddress, addr, -1);
        if (block !== undefined) count(perBlock, block, -1);
      });
      let buf = Buffer.alloc(0);
      const greetingTimer = setTimeout(() => sock.destroy(), o.greetingMs ?? 10_000);
      sock.on("close", () => clearTimeout(greetingTimer));
      const onData = (d: Buffer) => {
        buf = Buffer.concat([buf, d]);
        if (buf.length < GREETING) return;
        sock.off("data", onData);
        clearTimeout(greetingTimer);
        // An honest helper sends nothing after its greeting until the relay says "P" (its TLS
        // starts only then), so any byte more is refused: the relay never holds bytes for a
        // connection that has no partner.
        if (buf.length > GREETING) return sock.destroy();
        const room = buf.subarray(0, 32).toString("hex");
        const role = buf[32];
        if (role !== 1 && role !== 2) return sock.destroy();
        const other = waiting.get(room);
        if (other && !other.sock.destroyed) {
          if (other.role === role) return refuse(sock, "T"); // someone holds this room in this role
          waiting.delete(room);
          const me: Waiting = { sock, role };
          const [ref, cand] = role === 1 ? [me, other] : [other, me];
          return pair(ref, cand, room);
        }
        if (
          waiting.size >= L.maxWaiting ||
          (waitingPer.get(addr) ?? 0) >= L.maxWaitingPerAddress ||
          (block !== undefined && (waitingPerBlock.get(block) ?? 0) >= L.maxWaitingPerBlock)
        )
          return refuse(sock, "F");
        // The wait timer belongs to the waiting entry, and pair() clears it.
        // While it waits, the connection is still read, and cut at its first byte.
        const early = () => sock.destroy();
        sock.on("data", early);
        const entry: Waiting = { sock, role, timer: setTimeout(() => sock.destroy(), o.waitMs ?? 300_000), addr, block, early };
        count(waitingPer, addr, 1);
        if (block !== undefined) count(waitingPerBlock, block, 1);
        waiting.set(room, entry);
        sock.on("close", () => {
          clearTimeout(entry.timer);
          unwait(entry);
          if (waiting.get(room) === entry) waiting.delete(room);
        });
      };
      sock.on("data", onData);
    });
    server.on("error", reject);
    if (o.unref) server.unref();
    server.listen(o.port, o.host ?? "127.0.0.1", () => {
      resolve({
        port: (server.address() as { port: number }).port,
        limits: L,
        openFiles,
        close: () =>
          new Promise((r) => {
            for (const s of all) s.destroy();
            server.close(() => r());
          }),
      });
    });
  });
