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
//
// Flow control, so nothing buffers without limit. Streams 1 and 2 each have a window
// (WINDOW, 4 MB): a side may send at most that many bytes the other has not yet handed to
// its engine. The receiver gives the bytes back (a CREDIT frame) once its engine's socket has
// taken them. A sender out of window, or whose TLS connection is not taking bytes, stops
// reading from its own engine, so the engine blocks in its own write, as on a slow network.
// A window per stream, rather than pausing the whole connection, means one stream the engine
// is not reading yet cannot hold up the other (which could deadlock it). A side that sends
// past its window is cut off. Stream 0 carries only small protocol messages: one larger than
// MAX_MESSAGE (64 KB) is refused on its header, and more than MAX_INBOX bytes or
// MAX_MESSAGES messages waiting to be read cuts the connection.
//
// Every frame costs memory beyond its bytes (an object, a queue entry: about 150 bytes), so
// tiny frames must not get in free. Each frame is charged FRAME_COST bytes on top of its
// length, against the window on streams 1 and 2 and against MAX_INBOX on stream 0, and
// empty DATA frames, and anything after a stream's CLOSE, are refused. That bounds what the
// other side can make this side hold, however it splits its bytes (tunnel memory bound
// below).
// SPDX-License-Identifier: Apache-2.0

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { type Server, type Socket, connect as netConnect, createServer } from "node:net";
import tls from "node:tls";
import type { Channel } from "./channel.ts";
import { type Identity, isPublicKeyHex } from "./identity.ts";

export type Role = "reference" | "candidate";

/** The relay room for a request: a hash of the request's own hash. */
export const roomOf = (requestHash: string): Buffer =>
  createHash("sha256").update(`veilcore-compare:relay-room:v1\0${requestHash}`).digest();

const DATA = 1;
const CLOSE = 2;
const CREDIT = 3;
const MAX_FRAME = 1 << 24;
/** Bytes a side may send on an engine stream before the other side gives them back. */
export const WINDOW = 4 << 20;
/**
 * The largest protocol message (stream 0), refused on its frame header. The real ones are
 * small: hello, session, opening and circuit come to about 2 KB together. Each is parsed as
 * JSON whole, so a large one would cost many times its size in memory.
 */
export const MAX_MESSAGE = 64 << 10;
/** Protocol messages (stream 0) received and not yet read, at most, counting FRAME_COST each. */
const MAX_INBOX = 1 << 20;
/** Protocol messages received and not yet read, at most (a session reads about ten, one at a time). */
export const MAX_MESSAGES = 64;
/** What each frame is charged beyond its length, in the window and the inbox. */
export const FRAME_COST = 128;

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
  /** Bytes received and not yet read, with FRAME_COST for each message. */
  queued = 0;
  push(m: Uint8Array) {
    const w = this.waiting.shift();
    if (w) w(m);
    else {
      this.items.push(m);
      this.queued += m.length + FRAME_COST;
    }
  }
  get count() {
    return this.items.length;
  }
  fail(e: Error) {
    this.failed ??= e;
    for (const w of this.waiting.splice(0)) w(e);
  }
  next(): Promise<Uint8Array> {
    const m = this.items.shift();
    if (m) {
      this.queued -= m.length + FRAME_COST;
      return Promise.resolve(m);
    }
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
  /** TESTS ONLY: a smaller window for the engine streams. */
  window?: number;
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
  const window = o.window ?? WINDOW;
  const grantEvery = Math.max(1, Math.floor(window / 4));
  type Stream = {
    /** This side's engine connection for the stream, once it has presented the token. */
    sock?: Socket;
    /** Bytes from the other side that arrived before the engine connected. */
    pending: { b: Buffer; cost: number }[];
    /** Bytes for the engine from the frames of one TLS read, written to it in one go. */
    batch: Buffer[];
    batchCost: number;
    /** The other side has closed the stream. */
    ended: boolean;
    /** Bytes the other side may still send before more credit. */
    recvAllowed: number;
    /** Bytes handed to the engine, not yet given back to the other side. */
    toGrant: number;
    /** Bytes this side may still send. */
    sendCredit: number;
    /** Bytes from the engine waiting for credit (at most one chunk: the engine is paused). */
    held?: Buffer;
    /** The engine closed its side; CLOSE goes once `held` is sent. */
    localEnded: boolean;
    closeSent: boolean;
  };
  const streams = new Map<number, Stream>();
  const streamOf = (id: number): Stream => {
    let st = streams.get(id);
    if (!st) {
      st = { pending: [], batch: [], batchCost: 0, ended: false, recvAllowed: window, toGrant: 0, sendCredit: window, localEnded: false, closeSent: false };
      streams.set(id, st);
    }
    return st;
  };
  let reason: string | undefined;
  let resolveClosed: (r: string | undefined) => void = () => {};
  const closed = new Promise<string | undefined>((r) => (resolveClosed = r));
  const bridges = new Set<Server>();
  const endAll = (why?: string) => {
    if (why && !reason) reason = why;
    inbox.fail(new Error(reason ?? "the other side closed the connection"));
    for (const st of streams.values()) st.sock?.destroy();
    // A local bridge still listening (an engine that never connected both slots) closes too.
    for (const b of bridges) b.close();
    s.destroy();
    resolveClosed(reason);
  };

  /** Write one frame; false when the TLS connection wants this side to wait for "drain". */
  const frame = (type: number, stream: number, body: Uint8Array = new Uint8Array(0)): boolean => {
    if (s.destroyed) return true;
    const h = Buffer.alloc(6);
    h[0] = type;
    h[1] = stream;
    h.writeUInt32BE(body.length, 2);
    return s.write(body.length ? Buffer.concat([h, body]) : h);
  };

  // ── sending engine bytes: only within the window, and only while TLS takes them ──
  let tlsBlocked = false;
  const canRead = (st: Stream) => !tlsBlocked && !st.held && st.sendCredit > FRAME_COST;
  const resumeAll = () => {
    for (const st of streams.values()) if (st.sock && !st.localEnded && canRead(st)) st.sock.resume();
  };
  const blocked = () => {
    if (tlsBlocked) return;
    tlsBlocked = true;
    for (const st of streams.values()) st.sock?.pause();
    s.once("drain", () => {
      tlsBlocked = false;
      resumeAll();
    });
  };
  const sendClose = (id: number, st: Stream) => {
    if (st.closeSent) return;
    st.closeSent = true;
    frame(CLOSE, id);
  };
  const sendEngineBytes = (id: number, st: Stream, b: Buffer) => {
    if (st.held) {
      st.held = Buffer.concat([st.held, b]);
      st.sock?.pause();
      return;
    }
    // Each frame costs its length plus FRAME_COST of the window.
    const n = Math.min(b.length, st.sendCredit - FRAME_COST);
    let ok = true;
    if (n > 0) {
      st.sendCredit -= n + FRAME_COST;
      ok = frame(DATA, id, b.subarray(0, n));
    }
    if (n < b.length) {
      st.held = b.subarray(n);
      st.sock?.pause();
    }
    if (!ok) blocked();
  };
  const onCredit = (id: number, st: Stream, n: number) => {
    st.sendCredit += n;
    if (st.held) {
      const h = st.held;
      st.held = undefined;
      sendEngineBytes(id, st, h);
    }
    if (!st.held && st.localEnded) sendClose(id, st);
    if (st.sock && !st.localEnded && canRead(st)) st.sock.resume();
  };

  // ── receiving engine bytes: give the window back once the engine has taken them ──
  const delivered = (id: number, st: Stream, n: number) => {
    st.toGrant += n;
    if (st.toGrant >= grantEvery && !s.destroyed) {
      const b = Buffer.alloc(4);
      b.writeUInt32BE(st.toGrant);
      st.recvAllowed += st.toGrant;
      st.toGrant = 0;
      frame(CREDIT, id, b);
    }
  };
  /** Hand bytes to this side's engine; `cost` (their window charge) is given back once it has them. */
  const toEngine = (id: number, st: Stream, body: Buffer, cost: number) => {
    st.sock?.write(body, (err) => {
      if (!err) delivered(id, st, cost);
    });
  };
  /**
   * The frames of one TLS read for a stream go to the engine as one write (or one pending
   * entry), not one write per frame: tiny frames would otherwise cost a write each.
   */
  const flushBatch = (id: number, st: Stream) => {
    if (!st.batch.length) return;
    const b = st.batch.length === 1 ? st.batch[0] : Buffer.concat(st.batch);
    const cost = st.batchCost;
    st.batch = [];
    st.batchCost = 0;
    if (st.sock) toEngine(id, st, b, cost);
    else st.pending.push({ b, cost });
  };

  /** Why a frame header is refused, or undefined. */
  const refuseHeader = (type: number, id: number, n: number): string | undefined => {
    if ((type !== DATA && type !== CLOSE && type !== CREDIT) || id > 2 || n > MAX_FRAME) return "the other side sent a malformed frame";
    if (type === CREDIT) return id === 0 || n !== 4 ? "the other side sent a malformed frame" : undefined;
    if (type === CLOSE) {
      if (n !== 0) return "the other side sent a malformed frame";
      if (id !== 0 && streamOf(id).ended) return "the other side closed a stream twice";
      return undefined;
    }
    if (id === 0) {
      if (n < 2) return "the other side sent an empty or malformed protocol message";
      if (n > MAX_MESSAGE) return "the other side sent a protocol message larger than any the protocol has";
      return undefined;
    }
    const st = streamOf(id);
    if (n === 0) return "the other side sent an empty frame";
    if (st.ended) return "the other side sent bytes after closing the stream";
    if (n + FRAME_COST > st.recvAllowed) return "the other side sent more than the window allows";
    return undefined;
  };

  // ── reading frames: one copy per frame, however many pieces it arrives in ──
  let parts: Buffer[] = [];
  let have = 0;
  let need = 6;
  s.on("data", (d: Buffer) => {
    parts.push(d);
    have += d.length;
    while (have >= need) {
      const all = parts.length === 1 ? parts[0] : Buffer.concat(parts, have);
      parts = [all];
      const n = all.readUInt32BE(2);
      const [type, id] = [all[0], all[1]];
      // Everything about a frame's size and place is checked on its 6-byte header, before any
      // of its body is held: a frame that would be refused is never buffered.
      if (need === 6) {
        const why = refuseHeader(type, id, n);
        if (why) return endAll(why);
      }
      need = 6 + n;
      if (have < need) break;
      const body = all.subarray(6, need);
      const rest = all.subarray(need);
      parts = rest.length ? [rest] : [];
      have = rest.length;
      need = 6;
      if (id === 0) {
        if (type === DATA) {
          // A message is [tag length][tag][payload], with a tag of at least one byte.
          if (body[0] === 0 || 1 + body[0] > body.length) return endAll("the other side sent an empty or malformed protocol message");
          inbox.push(new Uint8Array(body));
          if (inbox.queued > MAX_INBOX || inbox.count > MAX_MESSAGES) return endAll("the other side sent more protocol messages than are read");
        } else return endAll();
        continue;
      }
      const st = streamOf(id);
      if (type === CREDIT) {
        const inc = body.readUInt32BE(0);
        if (inc === 0) return endAll("the other side sent a credit of zero bytes");
        if (st.sendCredit + inc > window) return endAll("the other side gave back more than it was sent");
        onCredit(id, st, inc);
      } else if (type === DATA) {
        st.recvAllowed -= body.length + FRAME_COST; // checked on the header
        st.batch.push(Buffer.from(body));
        st.batchCost += body.length + FRAME_COST;
      } else {
        flushBatch(id, st); // its bytes before its end
        st.ended = true; // a second CLOSE was refused on its header
        st.sock?.end();
      }
    }
    for (const [id, st] of streams) flushBatch(id, st);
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
      // The other side refuses anything larger; only small protocol messages go on stream 0
      // (an engine's bulk goes on streams 1 and 2).
      if (body.length > MAX_MESSAGE) throw new Error(`a ${tag} message of ${body.length} bytes is larger than the connection carries`);
      ch.sent += payload.length + t.length + 5;
      frame(DATA, 0, body);
    },
    async recv(tag: string) {
      const m = await inbox.next();
      const tl = m[0];
      const got = Buffer.from(m.subarray(1, 1 + tl)).toString("utf8");
      // Never echo the other side's text: it is theirs to choose, and it reaches the screen.
      if (got !== tag) throw new Error(`unexpected message (expected ${tag})`);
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
        const streamOf_ = (slot: string) => (o.role === "candidate" ? (slot === "D" ? 1 : 2) : slot === "A" ? 1 : 2);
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
            const id = streamOf_(slot);
            const st = streamOf(id);
            // Only this side's engine, holding the token, once per slot.
            if (!timingSafeEqual(head.subarray(0, 16), token) || (slot !== "D" && slot !== "A") || st.sock) return local.destroy();
            st.sock = local;
            for (const p of st.pending.splice(0)) toEngine(id, st, p.b, p.cost);
            if (st.ended) local.end();
            local.on("data", (b: Buffer) => sendEngineBytes(id, st, b));
            local.on("end", () => {
              st.localEnded = true;
              if (!st.held) sendClose(id, st);
            });
            local.on("error", () => local.destroy());
            if (head.length > 17) sendEngineBytes(id, st, head.subarray(17));
            if (!canRead(st)) local.pause();
            if ([...streams.values()].filter((x) => x.sock).length === 2) server.close();
          };
          local.on("data", onHead);
        });
        server.on("error", reject);
        bridges.add(server);
        server.on("close", () => bridges.delete(server));
        if (s.destroyed) return reject(new Error(reason ?? "the connection has ended"));
        server.listen(0, "127.0.0.1", () =>
          resolve({ port: (server.address() as { port: number }).port, token: token.toString("hex"), close: () => server.close() }),
        );
      }),
  };
  return ch;
};
