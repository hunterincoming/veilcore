// A message channel between the two sides: in memory (tests) or over TCP (two processes).
// Every message has a tag, and a side that receives a tag it did not expect stops.
// In a browser this would be WebRTC, or a relay that only ever sees these bytes.
// SPDX-License-Identifier: Apache-2.0

import { type Socket, connect, createServer } from "node:net";

export interface Channel {
  send(tag: string, payload: Uint8Array): void;
  recv(tag: string): Promise<Uint8Array>;
  /** Bytes sent so far, by this side. */
  readonly sent: number;
  /** When set, 32 bytes both sides derive from the connection; bound into the session id. */
  readonly binding?: Uint8Array;
  close(): void;
}

class Queue {
  private items: { tag: string; payload: Uint8Array }[] = [];
  private waiting: ((m: { tag: string; payload: Uint8Array } | Error) => void)[] = [];
  private failed: Error | undefined;
  push(m: { tag: string; payload: Uint8Array }) {
    const w = this.waiting.shift();
    if (w) w(m);
    else this.items.push(m);
  }
  fail(e: Error) {
    this.failed = e;
    for (const w of this.waiting.splice(0)) w(e);
  }
  async next(tag: string): Promise<Uint8Array> {
    const m =
      this.items.shift() ??
      (this.failed ? this.failed : await new Promise<{ tag: string; payload: Uint8Array } | Error>((r) => this.waiting.push(r)));
    if (m instanceof Error) throw m;
    if (m.tag !== tag) throw new Error(`unexpected message (expected ${tag})`);
    return m.payload;
  }
}

/** Two connected in-memory channels. */
export const memoryPair = (): [Channel, Channel] => {
  const qa = new Queue();
  const qb = new Queue();
  const make = (inbox: Queue, outbox: Queue): Channel => {
    const ch = {
      sent: 0,
      send(tag: string, payload: Uint8Array) {
        ch.sent += payload.length + tag.length + 5;
        outbox.push({ tag, payload: new Uint8Array(payload) });
      },
      recv: (tag: string) => inbox.next(tag),
      close() {
        outbox.fail(new Error("the other side closed the connection"));
      },
    };
    return ch;
  };
  return [make(qa, qb), make(qb, qa)];
};

const socketChannel = (sock: Socket): Channel => {
  const q = new Queue();
  let buf = Buffer.alloc(0);
  sock.on("data", (d: Buffer) => {
    buf = Buffer.concat([buf, d]);
    while (buf.length >= 5) {
      const len = buf.readUInt32BE(0);
      const tlen = buf[4];
      if (buf.length < 5 + tlen + len) break;
      const tag = buf.subarray(5, 5 + tlen).toString("utf8");
      const payload = new Uint8Array(buf.subarray(5 + tlen, 5 + tlen + len));
      buf = buf.subarray(5 + tlen + len);
      q.push({ tag, payload });
    }
  });
  sock.on("error", (e) => q.fail(e));
  sock.on("close", () => q.fail(new Error("the other side closed the connection")));
  const ch = {
    sent: 0,
    send(tag: string, payload: Uint8Array) {
      const t = Buffer.from(tag, "utf8");
      const head = Buffer.alloc(5);
      head.writeUInt32BE(payload.length, 0);
      head[4] = t.length;
      sock.write(Buffer.concat([head, t, Buffer.from(payload)]));
      ch.sent += payload.length + t.length + 5;
    },
    recv: (tag: string) => q.next(tag),
    close: () => sock.end(),
  };
  return ch;
};

/** Wait for one connection on localhost:port. */
export const listen = (port: number): Promise<Channel> =>
  new Promise((resolve, reject) => {
    const server = createServer((sock) => {
      server.close();
      resolve(socketChannel(sock));
    });
    server.on("error", reject);
    server.listen(port, "127.0.0.1");
  });

/** Connect to localhost:port, retrying while the other side starts. */
export const dial = async (port: number, tries = 50): Promise<Channel> => {
  for (let i = 0; ; i++) {
    try {
      return await new Promise<Channel>((resolve, reject) => {
        const s = connect(port, "127.0.0.1", () => resolve(socketChannel(s)));
        s.on("error", reject);
      });
    } catch (e) {
      if (i >= tries) throw e;
      await new Promise((r) => setTimeout(r, 100));
    }
  }
};
