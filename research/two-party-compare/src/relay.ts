// The relay. It pairs two connections that name the same room and opposite roles, then
// copies bytes between them and does nothing else. Both helpers connect OUT to it; neither
// listens on the internet.
//
// Everything after the 33-byte greeting is TLS 1.3 between the two helpers (tunnel.ts), so
// the relay cannot read it, and cannot change, drop, replay or reorder it without both
// helpers stopping. What the relay operator still sees: the two IP addresses, the room id
// (a hash of the request, so it can link sessions that answer the same request), the roles,
// when each connection came and went, and how many bytes went each way, which shows roughly
// how big the computation was and whether it ran to the end.
//
// Greeting, client to relay: 32-byte room id, then 1 byte, 1 = reference, 2 = candidate.
// Reply, relay to client: the single byte "P" once the other side has arrived.
// SPDX-License-Identifier: Apache-2.0

import { type Server, type Socket, createServer } from "node:net";

export type RelayOptions = {
  port: number;
  host?: string;
  /** A connection with no partner after this long is closed. */
  waitMs?: number;
  /** How many connections may wait for a partner at once. */
  maxWaiting?: number;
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

export const startRelay = (o: RelayOptions): Promise<Relay> =>
  new Promise((resolve, reject) => {
    const waiting = new Map<string, { sock: Socket; role: number; rest: Buffer }>();
    const all = new Set<Socket>();
    const log = o.log ?? (() => {});

    const pair = (a: { sock: Socket; rest: Buffer }, b: { sock: Socket; rest: Buffer }, room: string) => {
      const started = Date.now();
      const bytes = [0, 0];
      const forward = (from: Socket, to: Socket, dir: 0 | 1, first: Buffer) => {
        const send = (chunk: Buffer) => {
          const out = o.tap ? o.tap(dir, chunk, bytes[dir]) : [chunk];
          bytes[dir] += chunk.length;
          for (const c of out) if (c.length) to.write(c);
        };
        if (first.length) send(first);
        from.on("data", send);
        from.on("end", () => to.end());
      };
      a.sock.write("P");
      b.sock.write("P");
      forward(a.sock, b.sock, 0, a.rest);
      forward(b.sock, a.sock, 1, b.rest);
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        a.sock.destroy();
        b.sock.destroy();
        log(`room ${room.slice(0, 16)}… paired ${new Date(started).toISOString()} for ${Date.now() - started} ms, bytes reference->candidate ${bytes[0]}, candidate->reference ${bytes[1]}`);
      };
      for (const s of [a.sock, b.sock]) {
        s.on("close", finish);
        s.on("error", finish);
      }
    };

    const server: Server = createServer((sock) => {
      all.add(sock);
      sock.on("close", () => all.delete(sock));
      sock.on("error", () => sock.destroy());
      let buf = Buffer.alloc(0);
      const timer = setTimeout(() => sock.destroy(), o.waitMs ?? 120_000);
      const onData = (d: Buffer) => {
        buf = Buffer.concat([buf, d]);
        if (buf.length < GREETING) return;
        sock.off("data", onData);
        sock.pause();
        const room = buf.subarray(0, 32).toString("hex");
        const role = buf[32];
        const rest = buf.subarray(GREETING);
        if (role !== 1 && role !== 2) return sock.destroy();
        const other = waiting.get(room);
        if (other && other.role !== role && !other.sock.destroyed) {
          waiting.delete(room);
          clearTimeout(timer);
          const [ref, cand] = role === 1 ? [{ sock, rest }, other] : [other, { sock, rest }];
          pair(ref, cand, room);
          ref.sock.resume();
          cand.sock.resume();
          return;
        }
        if (other || waiting.size >= (o.maxWaiting ?? 64)) return sock.destroy(); // room taken, or too many waiting
        waiting.set(room, { sock, role, rest });
        sock.on("close", () => {
          clearTimeout(timer);
          if (waiting.get(room)?.sock === sock) waiting.delete(room);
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
