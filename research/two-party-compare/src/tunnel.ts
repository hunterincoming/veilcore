// The connection between the two helpers: out to the relay, then TLS 1.3 end to end with
// each side's public key pinned from the request, then several streams over that one
// connection.
//
// Why TLS from Node and not emp-tool's own TLS channel: everything that crosses must be
// protected, our protocol messages as well as the engine's bytes, and emp-ag's network code
// takes its own TCP class; using emp-tool's TLS would mean changing emp-ag and would still
// leave our messages outside. Node's TLS is OpenSSL's, which emp already depends on.
//
// Streams, each a sequence of frames [type 1 byte][stream 1 byte][length 4 bytes][bytes]:
//   0     our protocol's messages (Channel below)
//   1, 2  the two connections emp-ag opens to the other party (engineBridge below)
// TLS keeps them in order and refuses anything the relay changes, drops, repeats or
// reorders; any such failure ends the whole connection.
// SPDX-License-Identifier: Apache-2.0

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { type Socket, connect as netConnect, createServer } from "node:net";
import tls from "node:tls";
import type { Channel } from "./channel.ts";
import { type Identity, isPublicKeyHex } from "./identity.ts";

export type Role = "reference" | "candidate";

/** The relay room for a request: a hash of the request's own hash. */
export const roomOf = (requestHash: string): Buffer =>
  createHash("sha256").update(`veilcore-compare:relay-room:v1\0${requestHash}`).digest();

const DATA = 1;
const CLOSE = 2;
const MAX_FRAME = 1 << 24;

export type Tunnel = Channel & {
  /** 32 bytes both sides derive from this TLS connection (RFC 5705 exporter). */
  binding: Uint8Array;
  /** Bytes this side wrote to and read from the relay connection. */
  wire: { sent: number; received: number };
  /**
   * Lets this side's engine process reach the other side's (emp-engine.ts). A local
   * connection must present the token and its slot within `headMs` (default 10 s).
   */
  engineBridge(headMs?: number): Promise<EngineBridge>;
  /** Resolves when the connection has ended, with the reason if it failed. */
  closed: Promise<string | undefined>;
  /** End everything now: the connection, the engine's local connections, pending reads. */
  abort(reason: string): void;
};

export type EngineBridge = { port: number; token: string; close(): void };

class Inbox {
  private items: Uint8Array[] = [];
  private waiting: ((m: Uint8Array | Error) => void)[] = [];
  private failed?: Error;
  push(m: Uint8Array) {
    const w = this.waiting.shift();
    if (w) w(m);
    else this.items.push(m);
  }
  fail(e: Error) {
    this.failed ??= e;
    for (const w of this.waiting.splice(0)) w(e);
  }
  next(): Promise<Uint8Array> {
    const m = this.items.shift();
    if (m) return Promise.resolve(m);
    if (this.failed) return Promise.reject(this.failed);
    return new Promise((resolve, reject) => this.waiting.push((x) => (x instanceof Error ? reject(x) : resolve(x))));
  }
}

/** Connect to the relay, wait for the other side, and return the raw socket. */
const viaRelay = (relay: string, room: Buffer, role: Role, timeoutMs: number): Promise<Socket> =>
  new Promise((resolve, reject) => {
    const m = /^(.+):(\d+)$/.exec(relay);
    if (!m) return reject(new Error("the relay is host:port"));
    const sock = netConnect(Number(m[2]), m[1]);
    const timer = setTimeout(() => {
      sock.destroy();
      reject(new Error("the other side did not arrive at the relay in time"));
    }, timeoutMs);
    sock.once("error", (e) => {
      clearTimeout(timer);
      reject(new Error(`the relay: ${e.message}`));
    });
    sock.once("connect", () => {
      sock.setNoDelay(true);
      sock.write(Buffer.concat([room, Buffer.from([role === "reference" ? 1 : 2])]));
    });
    const onData = (d: Buffer) => {
      sock.off("data", onData);
      sock.pause();
      clearTimeout(timer);
      if (d[0] !== 0x50) {
        sock.destroy();
        if (d[0] === 0x54)
          return reject(new Error("the relay says another connection is already waiting in this request's room in this role: someone else may hold it, so this run cannot go ahead through this relay"));
        if (d[0] === 0x46) return reject(new Error("the relay is full or has too many connections from this address; try again later"));
        return reject(new Error("the relay sent something other than its pairing byte"));
      }
      if (d.length > 1) sock.unshift(d.subarray(1));
      resolve(sock);
    };
    sock.on("data", onData);
    sock.once("close", () => {
      clearTimeout(timer);
      reject(new Error("the relay closed the connection before the other side arrived"));
    });
  });

/** TLS 1.3 over the relay socket. The reference side is the TLS server. */
const secure = (raw: Socket, role: Role, me: Identity, peerKey: string, timeoutMs: number): Promise<tls.TLSSocket> =>
  new Promise((resolve, reject) => {
    // Never connect without a real key to pin (a missing key must not compare equal to a
    // missing certificate).
    if (typeof peerKey !== "string" || !isPublicKeyHex(peerKey)) {
      raw.destroy();
      return reject(new Error("the request does not name a valid key for the other side"));
    }
    const opts = { key: me.keyPem, cert: me.certPem, minVersion: "TLSv1.3" as const, maxVersion: "TLSv1.3" as const, rejectUnauthorized: false };
    const s =
      role === "reference"
        ? new tls.TLSSocket(raw, { ...opts, isServer: true, requestCert: true })
        : tls.connect({ ...opts, socket: raw, checkServerIdentity: () => undefined });
    const timer = setTimeout(() => {
      s.destroy();
      reject(new Error("the encrypted connection was not set up in time"));
    }, timeoutMs);
    s.once("error", (e) => {
      clearTimeout(timer);
      reject(new Error(`the encrypted connection failed: ${e.message}`));
    });
    // The check comes after the handshake. On the candidate side (the TLS client) that means
    // its certificate has already gone out with its Finished message, so a relay playing the
    // server can capture the candidate's public key: protected by timing, not design. Hence a
    // key per request on both sides (identity.ts).
    s.once(role === "reference" ? "secure" : "secureConnect", () => {
      clearTimeout(timer);
      const peer = s.getPeerX509Certificate();
      const got = peer ? peer.publicKey.export({ type: "spki", format: "der" }).toString("hex") : undefined;
      if (s.getProtocol() !== "TLSv1.3" || !peer || typeof got !== "string" || got !== peerKey) {
        s.destroy();
        return reject(new Error("the other side's key is not the one the request names"));
      }
      resolve(s);
    });
    raw.resume();
  });

export type TunnelOptions = {
  relay: string;
  requestHash: string;
  role: Role;
  me: Identity;
  /** The other side's public key from the request (identity.ts form). */
  peerKey: string;
  timeoutMs?: number;
};

export const openTunnel = async (o: TunnelOptions): Promise<Tunnel> => {
  const timeoutMs = o.timeoutMs ?? 300_000;
  if (typeof o.peerKey !== "string" || !isPublicKeyHex(o.peerKey)) throw new Error("the request does not name a valid key for the other side");
  const raw = await viaRelay(o.relay, roomOf(o.requestHash), o.role, timeoutMs);
  const wire = {
    get sent() {
      return raw.bytesWritten;
    },
    get received() {
      return raw.bytesRead;
    },
  };
  const s = await secure(raw, o.role, o.me, o.peerKey, timeoutMs);
  const binding = new Uint8Array(s.exportKeyingMaterial(32, "veilcore-compare channel binding v1"));

  const inbox = new Inbox(); // stream 0
  const streams = new Map<number, { sock?: Socket; pending: Buffer[]; ended: boolean }>();
  let reason: string | undefined;
  let resolveClosed: (r: string | undefined) => void = () => {};
  const closed = new Promise<string | undefined>((r) => (resolveClosed = r));
  const endAll = (why?: string) => {
    if (why && !reason) reason = why;
    inbox.fail(new Error(reason ?? "the other side closed the connection"));
    for (const st of streams.values()) st.sock?.destroy();
    s.destroy();
    resolveClosed(reason);
  };

  const frame = (type: number, stream: number, body: Uint8Array = new Uint8Array(0)) => {
    const h = Buffer.alloc(6);
    h[0] = type;
    h[1] = stream;
    h.writeUInt32BE(body.length, 2);
    if (!s.destroyed) s.write(Buffer.concat([h, Buffer.from(body)]));
  };

  let buf = Buffer.alloc(0);
  s.on("data", (d: Buffer) => {
    buf = buf.length ? Buffer.concat([buf, d]) : d;
    while (buf.length >= 6) {
      const n = buf.readUInt32BE(2);
      if (n > MAX_FRAME || (buf[0] !== DATA && buf[0] !== CLOSE) || buf[1] > 2) return endAll("the other side sent a malformed frame");
      if (buf.length < 6 + n) break;
      const [type, id] = [buf[0], buf[1]];
      const body = buf.subarray(6, 6 + n);
      buf = buf.subarray(6 + n);
      if (id === 0) {
        if (type === DATA) inbox.push(new Uint8Array(body));
        else return endAll();
        continue;
      }
      const st = streams.get(id) ?? { pending: [], ended: false };
      streams.set(id, st);
      if (type === DATA) {
        if (st.sock) st.sock.write(body);
        else st.pending.push(Buffer.from(body));
      } else {
        st.ended = true;
        st.sock?.end();
      }
    }
  });
  s.on("error", (e) => endAll(`the encrypted connection failed: ${e.message}`));
  s.on("close", () => endAll());

  // Stream 0: the same framing as channel.ts (tag, then payload).
  const ch: Tunnel = {
    sent: 0,
    binding,
    wire,
    closed,
    abort: (why: string) => endAll(why),
    send(tag: string, payload: Uint8Array) {
      const t = Buffer.from(tag, "utf8");
      const body = Buffer.concat([Buffer.from([t.length]), t, Buffer.from(payload)]);
      ch.sent += payload.length + t.length + 5;
      frame(DATA, 0, body);
    },
    async recv(tag: string) {
      const m = await inbox.next();
      const tl = m[0];
      const got = Buffer.from(m.subarray(1, 1 + tl)).toString("utf8");
      if (got !== tag) throw new Error(`expected ${tag}, got ${got}`);
      return m.subarray(1 + tl);
    },
    close() {
      if (!s.destroyed) {
        frame(CLOSE, 0);
        s.end();
      }
    },
    // Streams 1 and 2. emp-ag's party 1 (the candidate side) pairs its 'D' connection with
    // party 2's 'A' connection, and its 'A' with party 2's 'D' (emp-ag's netmp convention).
    engineBridge: (headMs = 10_000) =>
      new Promise((resolve, reject) => {
        const token = randomBytes(16);
        const streamOf = (slot: string) => (o.role === "candidate" ? (slot === "D" ? 1 : 2) : slot === "A" ? 1 : 2);
        const server = createServer((local) => {
          local.setNoDelay(true);
          let head = Buffer.alloc(0);
          // A connection that has not presented the token and its slot in time is closed.
          const deadline = setTimeout(() => local.destroy(), headMs);
          local.on("close", () => clearTimeout(deadline));
          const onHead = (d: Buffer) => {
            head = Buffer.concat([head, d]);
            if (head.length < 17) return;
            local.off("data", onHead);
            clearTimeout(deadline);
            const slot = String.fromCharCode(head[16]);
            const id = streamOf(slot);
            const st = streams.get(id) ?? { pending: [], ended: false };
            // Only this side's engine, holding the token, once per slot.
            if (!timingSafeEqual(head.subarray(0, 16), token) || (slot !== "D" && slot !== "A") || st.sock) return local.destroy();
            streams.set(id, st);
            st.sock = local;
            for (const p of st.pending.splice(0)) local.write(p);
            if (st.ended) local.end();
            if (head.length > 17) frame(DATA, id, head.subarray(17));
            local.on("data", (b: Buffer) => frame(DATA, id, b));
            local.on("end", () => frame(CLOSE, id));
            local.on("error", () => local.destroy());
            if ([...streams.values()].filter((x) => x.sock).length === 2) server.close();
          };
          local.on("data", onHead);
        });
        server.on("error", reject);
        server.listen(0, "127.0.0.1", () =>
          resolve({ port: (server.address() as { port: number }).port, token: token.toString("hex"), close: () => server.close() }),
        );
      }),
  };
  return ch;
};
