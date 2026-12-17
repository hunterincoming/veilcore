// TEST ONLY. Sits between two engine processes, passes every byte on, counts them, and can
// flip one bit at one place in one direction, so that a test can see what each side does
// when the other side's bytes are changed in transit. It knows nothing about the engine.
// SPDX-License-Identifier: Apache-2.0

import { type Server, type Socket, connect, createServer } from "node:net";

export type Flip = { link: number; fromDialer: boolean; offset: number };
export type Link = { listen: number; forwardTo: number };

export type Proxy = {
  /** Bytes carried per link: [dialer to listener, listener to dialer]. */
  counts: [number, number][];
  flipped: boolean;
  close(): void;
};

/** Start one forwarding listener per link. Resolves once all are listening. */
export const startProxy = (links: Link[], flip?: Flip): Promise<Proxy> =>
  new Promise((resolve, reject) => {
    const servers: Server[] = [];
    const socks: Socket[] = [];
    const p: Proxy = {
      counts: links.map(() => [0, 0]),
      flipped: false,
      close() {
        for (const s of socks) s.destroy();
        for (const s of servers) s.close();
      },
    };
    let ready = 0;
    links.forEach((l, li) => {
      const srv = createServer((a) => {
        // The target may not be listening yet: hold the dialer's bytes and keep trying.
        a.pause();
        socks.push(a);
        const pipe = (src: Socket, dst: Socket, dir: 0 | 1) => {
          src.on("data", (d: Buffer) => {
            const start = p.counts[li][dir];
            if (flip && flip.link === li && flip.fromDialer === (dir === 0) && flip.offset >= start && flip.offset < start + d.length) {
              d = Buffer.from(d);
              d[flip.offset - start] ^= 1;
              p.flipped = true;
            }
            p.counts[li][dir] += d.length;
            dst.write(d);
          });
          src.on("end", () => dst.end());
          src.on("error", () => dst.destroy());
        };
        const attempt = (left: number) => {
          const b = connect(l.forwardTo, "127.0.0.1");
          b.once("connect", () => {
            socks.push(b);
            pipe(a, b, 0);
            pipe(b, a, 1);
            a.resume();
          });
          b.once("error", () => {
            if (b.connecting || !b.remoteAddress) {
              if (left > 0) setTimeout(() => attempt(left - 1), 20);
              else a.destroy();
            }
          });
        };
        attempt(500);
      });
      srv.on("error", reject);
      srv.listen(l.listen, "127.0.0.1", () => {
        if (++ready === links.length) resolve(p);
      });
      servers.push(srv);
    });
  });
