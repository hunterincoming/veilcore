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
//     before it checks the server). With a separate key per request on both sides
//     (`key --for NAME`) that does not link one holder across requests.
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
// its /64 (one machine usually has a whole /64). Someone with 32 addresses (or 32 IPv6 /64s)
// can still fill every waiting place for everyone, at the default limits. The relay
// reads from one side only as fast as the other side takes the bytes (backpressure).
// SPDX-License-Identifier: Apache-2.0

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
  /** How many connections in all, at any stage. */
  maxConnections?: number;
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
  /** TESTS ONLY: do not keep the process alive for the listening socket. */
  unref?: boolean;
};

export type Relay = { port: number; close(): Promise<void> };

const GREETING = 33;
type Waiting = { sock: Socket; role: number; rest: Buffer; timer?: NodeJS.Timeout; addr?: string };

/** The unit a limit counts by: an IPv4 address, or an IPv6 address's /64. */
export const addressGroup = (ip: string | undefined): string => {
  if (!ip) return "?";
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (mapped) return mapped[1];
  if (!ip.includes(":")) return ip;
  const [head, tail = ""] = ip.split("%")[0].toLowerCase().split("::");
  const h = head ? head.split(":") : [];
  const t = tail ? tail.split(":") : [];
  const groups = ip.includes("::") ? [...h, ...Array(8 - h.length - t.length).fill("0"), ...t] : h;
  return `${groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":")}::/64`;
};

export const startRelay = (o: RelayOptions): Promise<Relay> =>
  new Promise((resolve, reject) => {
    const waiting = new Map<string, Waiting>();
    const all = new Set<Socket>();
    const perAddress = new Map<string, number>();
    const waitingPer = new Map<string, number>();
    const count = (m: Map<string, number>, k: string, d: number) => {
      const n = (m.get(k) ?? 0) + d;
      if (n > 0) m.set(k, n);
      else m.delete(k);
    };
    const log = o.log ?? (() => {});
    const maxBytes = o.maxSessionBytes ?? 512 * 1024 * 1024;

    const unwait = (w: Waiting) => {
      if (w.addr !== undefined) count(waitingPer, w.addr, -1);
      w.addr = undefined;
    };
    const pair = (a: Waiting, b: Waiting, room: string) => {
      clearTimeout(a.timer);
      clearTimeout(b.timer);
      unwait(a);
      unwait(b);
      const started = Date.now();
      const bytes = [0, 0];
      let done = false;
      const finish = (why = "") => {
        if (done) return;
        done = true;
        clearTimeout(cap);
        a.sock.destroy();
        b.sock.destroy();
        log(`room ${room.slice(0, 16)}… paired ${new Date(started).toISOString()} for ${Date.now() - started} ms, bytes reference->candidate ${bytes[0]}, candidate->reference ${bytes[1]}${why}`);
      };
      const cap = setTimeout(() => finish(", cut: session too long"), o.maxSessionMs ?? 30 * 60_000);
      const forward = (from: Socket, to: Socket, dir: 0 | 1, first: Buffer) => {
        const send = (chunk: Buffer) => {
          const out = o.tap ? o.tap(dir, chunk, bytes[dir]) : [chunk];
          bytes[dir] += chunk.length;
          if (bytes[0] + bytes[1] > maxBytes) return finish(", cut: too many bytes");
          let ok = true;
          for (const c of out) if (c.length) ok = to.write(c) && ok;
          // Backpressure: stop reading this side until the other side has taken the bytes.
          if (!ok) {
            from.pause();
            to.once("drain", () => from.resume());
          }
        };
        if (first.length) send(first);
        from.on("data", send);
        from.on("end", () => to.end());
      };
      a.sock.write("P");
      b.sock.write("P");
      forward(a.sock, b.sock, 0, a.rest);
      forward(b.sock, a.sock, 1, b.rest);
      for (const s of [a.sock, b.sock]) {
        s.on("close", () => finish());
        s.on("error", () => finish());
      }
      a.sock.resume();
      b.sock.resume();
    };

    const refuse = (sock: Socket, code: "T" | "F") => sock.end(code, () => sock.destroy());

    const server: Server = createServer((sock) => {
      const addr = addressGroup(sock.remoteAddress);
      sock.on("error", () => sock.destroy());
      if (all.size >= (o.maxConnections ?? 1024) || (perAddress.get(addr) ?? 0) >= (o.maxPerAddress ?? 16)) return refuse(sock, "F");
      all.add(sock);
      count(perAddress, addr, 1);
      sock.on("close", () => {
        all.delete(sock);
        count(perAddress, addr, -1);
      });
      let buf = Buffer.alloc(0);
      const greetingTimer = setTimeout(() => sock.destroy(), o.greetingMs ?? 10_000);
      sock.on("close", () => clearTimeout(greetingTimer));
      const onData = (d: Buffer) => {
        buf = Buffer.concat([buf, d]);
        if (buf.length < GREETING) return;
        sock.off("data", onData);
        sock.pause();
        clearTimeout(greetingTimer);
        const room = buf.subarray(0, 32).toString("hex");
        const role = buf[32];
        const rest = buf.subarray(GREETING);
        if (role !== 1 && role !== 2) return sock.destroy();
        const other = waiting.get(room);
        if (other && !other.sock.destroyed) {
          if (other.role === role) return refuse(sock, "T"); // someone holds this room in this role
          waiting.delete(room);
          const me: Waiting = { sock, role, rest };
          const [ref, cand] = role === 1 ? [me, other] : [other, me];
          return pair(ref, cand, room);
        }
        if (waiting.size >= (o.maxWaiting ?? 64) || (waitingPer.get(addr) ?? 0) >= (o.maxWaitingPerAddress ?? 2)) return refuse(sock, "F");
        // The wait timer belongs to the waiting entry, and pair() clears it.
        const entry: Waiting = { sock, role, rest, timer: setTimeout(() => sock.destroy(), o.waitMs ?? 300_000), addr };
        count(waitingPer, addr, 1);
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
        close: () =>
          new Promise((r) => {
            for (const s of all) s.destroy();
            server.close(() => r());
          }),
      });
    });
  });
