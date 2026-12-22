// SPDX-License-Identifier: Apache-2.0

// VeilCore is Apache-2.0, so the site must not ship code under the GPL. Three GPL-3.0-or-later
// packages (@subsquid/scale-codec, util-internal-hex, util-internal-json) used to ride into the
// site through Midnight's address library; the site build now uses VeilCore's own small
// replacement (src/shims/subsquid-scale-codec.ts) and fails if any such code comes back.
//
// This file checks, in order: the guard itself; the one way the packages get in; the built
// site when there is one (npm run build, or the e2e build); and the real wiring, by building
// Midnight's address library the way the site does and comparing it, address by address, with
// the original package.

import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { build } from 'vite';
import { isCopyleft, licenceGuard, packageOf, problemsIn, withoutSubsquid } from '../scripts/licence-guard.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const UI = path.resolve(HERE, '..');
const require = createRequire(import.meta.url);
const NODE_MODULES = path.resolve(path.dirname(require.resolve('@subsquid/scale-codec/package.json')), '../..');
const ADDRESS_FORMAT = path.join(NODE_MODULES, '@midnightntwrk/wallet-sdk-address-format');
const REPLACEMENT = path.join(HERE, 'shims/subsquid-scale-codec.ts');

// What the three packages leave in minified code, whatever the minifier does to names: their
// class and enum names are kept as strings. Neither VeilCore's replacement nor Midnight's
// address library uses these words.
const FINGERPRINTS = [
  '@subsquid',
  'HexSink',
  'TypeKind',
  'JsonCodec',
  'decodeBinaryArray',
  'util-internal-hex',
  'util-internal-json',
];

describe('the licence guard', () => {
  it('knows copyleft from permissive licences', () => {
    for (const yes of [
      'GPL-3.0-or-later',
      'GPL-3.0-only',
      'GPL-2.0+',
      'GPLv3',
      'AGPL-3.0',
      'LGPL-2.1-or-later',
      '(GPL-3.0-or-later)',
      'MIT AND GPL-3.0',
    ])
      expect(isCopyleft(yes), yes).toBe(true);
    for (const no of [
      'MIT',
      'Apache-2.0',
      'ISC',
      'BSD-3-Clause',
      '0BSD',
      'MIT OR GPL-3.0',
      '(MIT OR Apache-2.0)',
      'MPL-2.0',
      'CC0-1.0',
      'Unlicense',
      '',
      'SEE LICENSE IN LICENSE',
      undefined,
      null,
      42,
    ])
      expect(isCopyleft(no as string), String(no)).toBe(false);
  });

  it('reads a package licence from the nearest package.json that has a name', () => {
    const root = mkdtempSync(path.join(tmpdir(), 'licence-guard-'));
    try {
      mkdirSync(path.join(root, 'node_modules/gpl-thing/lib/esm'), { recursive: true });
      writeFileSync(
        path.join(root, 'node_modules/gpl-thing/package.json'),
        JSON.stringify({ name: 'gpl-thing', version: '1.2.3', license: 'GPL-3.0-only' }),
      );
      writeFileSync(path.join(root, 'node_modules/gpl-thing/lib/esm/package.json'), JSON.stringify({ type: 'module' }));
      writeFileSync(path.join(root, 'node_modules/gpl-thing/lib/esm/a.js'), '');
      mkdirSync(path.join(root, 'node_modules/mit-thing'), { recursive: true });
      writeFileSync(
        path.join(root, 'node_modules/mit-thing/package.json'),
        JSON.stringify({ name: 'mit-thing', version: '1.0.0', license: 'MIT' }),
      );
      writeFileSync(path.join(root, 'node_modules/mit-thing/index.js'), '');
      mkdirSync(path.join(root, 'node_modules/old-thing'), { recursive: true });
      writeFileSync(
        path.join(root, 'node_modules/old-thing/package.json'),
        JSON.stringify({ name: 'old-thing', version: '0.1.0', licenses: [{ type: 'AGPL-3.0' }] }),
      );
      writeFileSync(path.join(root, 'node_modules/old-thing/index.js'), '');

      expect(packageOf(path.join(root, 'node_modules/gpl-thing/lib/esm/a.js'))).toMatchObject({
        name: 'gpl-thing',
        licence: 'GPL-3.0-only',
      });
      const found = problemsIn('assets/x.js', [
        path.join(root, 'node_modules/gpl-thing/lib/esm/a.js'),
        `\0${path.join(root, 'node_modules/gpl-thing/lib/esm/a.js')}?commonjs-proxy`,
        path.join(root, 'node_modules/mit-thing/index.js'),
        path.join(root, 'node_modules/old-thing/index.js'),
        path.join(HERE, 'shims/subsquid-scale-codec.ts'),
      ]);
      expect(found.map((p: { module: string }) => p.module)).toEqual(['gpl-thing@1.2.3', 'old-thing@0.1.0']);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('refuses anything from @subsquid, whatever its package.json says', () => {
    const found = problemsIn('assets/x.js', [path.join(NODE_MODULES, '@subsquid/util-internal-hex/lib/index.js')]);
    expect(found).toHaveLength(1);
    expect(found[0].reason).toMatch(/@subsquid/);
  });

  it('fails the build, naming the package and the file, when a chunk holds GPL code', () => {
    const guard = licenceGuard();
    const generate = guard.generateBundle as (o: unknown, b: unknown) => void;
    const chunk = (modules: string[]) => ({
      type: 'chunk',
      modules: Object.fromEntries(modules.map((m) => [m, { renderedLength: 10 }])),
    });
    expect(() =>
      generate(
        {},
        { 'assets/ok.js': chunk([path.join(HERE, 'shims/subsquid-scale-codec.ts')]), 'a.png': { type: 'asset' } },
      ),
    ).not.toThrow();
    expect(() =>
      generate({}, { 'assets/dist-x.js': chunk([path.join(NODE_MODULES, '@subsquid/scale-codec/lib/src.js')]) }),
    ).toThrow(/@subsquid\/scale-codec@4\.0\.1 \(in assets\/dist-x\.js\)/);
    // A module that was shaken out entirely ships nothing.
    expect(() =>
      generate(
        {},
        {
          'assets/y.js': {
            type: 'chunk',
            modules: { [path.join(NODE_MODULES, '@subsquid/scale-codec/lib/src.js')]: { renderedLength: 0 } },
          },
        },
      ),
    ).not.toThrow();
  });
});

describe('the one way the packages get in', () => {
  const walk = (dir: string, out: string[] = []): string[] => {
    for (const name of readdirSync(dir)) {
      const full = path.join(dir, name);
      const stat = statSync(full);
      if (stat.isDirectory()) {
        if (name !== 'node_modules') walk(full, out);
      } else if (/\.(c|m)?js$/.test(name) && stat.size < 5_000_000) out.push(full);
    }
    return out;
  };

  it('is only wallet-sdk-address-format, at the version the replacement was proved against', () => {
    const importers: string[] = [];
    for (const scope of ['@midnightntwrk', '@midnight-ntwrk']) {
      const scopeDir = path.join(NODE_MODULES, scope);
      for (const pkg of readdirSync(scopeDir)) {
        for (const file of walk(path.join(scopeDir, pkg))) {
          if (/(?:from\s*|import\s*\(?\s*|require\(\s*)["']@subsquid\//.test(readFileSync(file, 'utf8')))
            importers.push(`${scope}/${pkg}`);
        }
      }
    }
    expect([...new Set(importers)]).toEqual(['@midnightntwrk/wallet-sdk-address-format']);
    const pkg = JSON.parse(readFileSync(path.join(ADDRESS_FORMAT, 'package.json'), 'utf8')) as {
      version: string;
      license: string;
    };
    // A new version of Midnight's library must be read again for what it asks of the package.
    expect(pkg.version).toBe('4.0.1');
    expect(pkg.license).toBe('Apache-2.0');
  });

  it('is not used by the libraries the site loads for a dust address: they use only Bech32m and the shielded keys', () => {
    // So the replacement is proved identical for a path no page runs today. If this fails, a
    // Midnight library started using dust addresses: look at what the page does with them.
    const used = new Set<string>();
    for (const scope of ['@midnightntwrk', '@midnight-ntwrk']) {
      const scopeDir = path.join(NODE_MODULES, scope);
      for (const pkg of readdirSync(scopeDir)) {
        if (pkg === 'wallet-sdk-address-format' || !pkg.startsWith('midnight-js-')) continue;
        for (const file of walk(path.join(scopeDir, pkg))) {
          const text = readFileSync(file, 'utf8');
          for (const m of text.matchAll(
            /import\s*\{([^}]*)\}\s*from\s*['"]@midnightntwrk\/wallet-sdk-address-format['"]/g,
          ))
            for (const name of m[1].split(',')) used.add(name.trim());
        }
      }
    }
    expect([...used].sort()).toEqual(['MidnightBech32m', 'ShieldedCoinPublicKey', 'ShieldedEncryptionPublicKey']);
  });

  it('asks only for the two classes the replacement has, and only the calls it has', () => {
    const source = readFileSync(path.join(ADDRESS_FORMAT, 'dist/index.js'), 'utf8');
    const members = [...source.matchAll(/subsquidScale\.(\w+)/g)].map((m) => m[1]);
    expect([...new Set(members)].sort()).toEqual(['ByteSink', 'Src']);
    const calls = [...source.matchAll(/\b(?:sink|src)\.(\w+)\(/g)].map((m) => m[1]);
    expect([...new Set(calls)].sort()).toEqual(['assertEOF', 'compact', 'toBytes']);
    // Every import of the package in that file goes through that one namespace.
    expect([...source.matchAll(/["']@subsquid\/([\w-]+)["']/g)].map((m) => m[1])).toEqual(['scale-codec']);
  });
});

describe.each(['dist', 'e2e-dist'])('the built site (%s/), when there is one', (folder) => {
  const dir = path.join(UI, folder);
  let built = false;
  try {
    built = statSync(path.join(dir, 'index.html')).isFile();
  } catch {
    built = false;
  }
  it.skipIf(!built)('has no GPL package in any file or source map', () => {
    const files: string[] = [];
    const list = (d: string) => {
      for (const name of readdirSync(d)) {
        const full = path.join(d, name);
        if (statSync(full).isDirectory()) list(full);
        else if (/\.(js|mjs|cjs|map|html|json|css|txt|webmanifest)$/.test(name) && statSync(full).size < 40_000_000)
          files.push(full);
      }
    };
    list(dir);
    expect(files.length).toBeGreaterThan(10);
    const hits: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      for (const word of FINGERPRINTS) if (text.includes(word)) hits.push(`${path.relative(dir, file)}: ${word}`);
    }
    expect(hits).toEqual([]);
  });
});

describe('the real wiring: Midnight address library built the way the site builds it', () => {
  const work = path.join(UI, '.vite', `licence-test-${process.pid}`);
  afterAll(() => rmSync(work, { recursive: true, force: true }));

  const bundle = async (plugins: unknown[]): Promise<string> => {
    const result = await build({
      root: UI,
      configFile: false,
      logLevel: 'silent',
      plugins: plugins as never,
      build: {
        write: false,
        minify: false,
        target: 'esnext',
        lib: { entry: path.join(ADDRESS_FORMAT, 'dist/index.js'), formats: ['es'], fileName: 'address-format' },
        rollupOptions: { external: ['@midnightntwrk/ledger-v9'] },
      },
    });
    const outputs = (Array.isArray(result) ? result : [result]).flatMap((r) => ('output' in r ? r.output : []));
    return outputs.map((o) => ('code' in o ? o.code : '')).join('\n');
  };

  it('without the replacement the guard stops the build and names the package', async () => {
    await expect(bundle([licenceGuard()])).rejects.toThrow(/@subsquid\/scale-codec@4\.0\.1 .*is from @subsquid/s);
  }, 120_000);

  it('only redirects that library: another file asking for the package still gets the real one', () => {
    const redirect = withoutSubsquid(REPLACEMENT).resolveId as (source: string, importer?: string) => string | null;
    expect(redirect('@subsquid/scale-codec', path.join(ADDRESS_FORMAT, 'dist/index.js'))).toBe(REPLACEMENT);
    expect(redirect('@subsquid/scale-codec', path.join(UI, 'src/anything.ts'))).toBeNull();
    expect(redirect('@subsquid/scale-codec', undefined)).toBeNull();
    expect(redirect('@subsquid/util-internal-hex', path.join(ADDRESS_FORMAT, 'dist/index.js'))).toBeNull();
    expect(redirect('@scure/base', path.join(ADDRESS_FORMAT, 'dist/index.js'))).toBeNull();
  });

  it('with the replacement the build passes, holds no GPL code, and every address comes out the same', async () => {
    const code = await bundle([withoutSubsquid(REPLACEMENT), licenceGuard()]);
    for (const word of FINGERPRINTS) expect(code, word).not.toContain(word);
    expect(code).toContain('Unprocessed data left'); // the replacement is in, and used

    mkdirSync(work, { recursive: true });
    const file = path.join(work, 'address-format.mjs');
    writeFileSync(file, code);
    type Lib = typeof import('@midnightntwrk/wallet-sdk-address-format');
    const theirs = (await import(
      /* @vite-ignore */ pathToFileURL(path.join(ADDRESS_FORMAT, 'dist/index.js')).href
    )) as Lib;
    const mine = (await import(/* @vite-ignore */ pathToFileURL(file).href)) as Lib;
    expect(mine).not.toBe(theirs);

    // What a call did, never throwing, so both sides can be compared (BigInts and Buffers as text).
    const show = (v: unknown): string => {
      if (typeof v === 'bigint') return `big:${v}`;
      if (v instanceof Uint8Array) return `bytes:${Buffer.from(v).toString('hex')}`;
      if (v && typeof v === 'object')
        return JSON.stringify(v, (_k, x: unknown) =>
          typeof x === 'bigint' ? `big:${x}` : x instanceof Uint8Array ? `bytes:${Buffer.from(x).toString('hex')}` : x,
        );
      return String(v);
    };
    const run = (f: () => unknown): string => {
      try {
        return show(f());
      } catch (e) {
        return `error:${(e as Error).message}`;
      }
    };
    let compared = 0;
    let answered = 0;
    const same = (what: string, f: (l: Lib) => unknown) => {
      const a = run(() => f(theirs));
      const b = run(() => f(mine));
      compared++;
      if (!a.startsWith('error:')) answered++;
      if (a !== b) throw new Error(`differs for ${what}\n  original: ${a}\n  ours:     ${b}`);
      return a;
    };

    let seed = 31337;
    const rand = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const bytes = (n: number) => Buffer.from(Array.from({ length: n }, () => Math.floor(rand() * 256)));
    const modulus = theirs.BLSScalar.modulus;
    const randomBelow = (limit: bigint) => {
      let v = 0n;
      for (let i = 0; i < 12; i++) v = (v << 24n) | BigInt(Math.floor(rand() * 0x1000000));
      return v % limit;
    };
    // Every network the app and Midnight use: mainnet, the test networks, a local one, a dev one.
    // The mainnet network is a symbol of the library's own, not the text "mainnet".
    const id = (l: Lib, net: string) => (net === 'mainnet' ? l.mainnet : net) as never;
    const networks = ['mainnet', 'preprod', 'preview', 'undeployed', 'testnet', 'devnet-2'];

    const edge = [
      0n,
      1n,
      2n,
      63n,
      64n,
      65n,
      255n,
      256n,
      (1n << 14n) - 1n,
      1n << 14n,
      (1n << 30n) - 1n,
      1n << 30n,
      1n << 32n,
      1n << 48n,
      1n << 53n,
      1n << 64n,
      1n << 128n,
      1n << 200n,
      modulus - 2n,
      modulus - 1n,
      modulus,
      modulus + 1n,
      1n << 255n,
      1n << 300n,
      -1n,
    ];
    const dust = [
      ...edge,
      ...Array.from({ length: 2500 }, () => randomBelow(modulus)),
      ...Array.from({ length: 500 }, () => randomBelow(1n << BigInt(1 + Math.floor(rand() * 254)))),
    ];

    for (const net of networks) {
      for (const n of dust) {
        // Making the address: number to Bech32m text, and back by two different routes.
        const text = same(`dust encode ${net} ${n}`, (l) => l.DustAddress.encodePublicKey(net, n));
        if (text.startsWith('error:')) continue;
        same(`dust parse ${net} ${n}`, (l) => l.MidnightBech32m.parse(text).decode(l.DustAddress, net).data);
        same(`dust hex ${net} ${n}`, (l) => new l.DustAddress(n).hexString);
        same(`dust equals ${net} ${n}`, (l) => l.MidnightBech32m.parse(text).decode(l.DustAddress, net).equals(n));
        same(`dust shown ${net} ${n}`, (l) => l.MidnightBech32m.encode(net, new l.DustAddress(n)).toString());
      }
      // Any payload at all in a dust address: the reader sees what a stranger could send.
      for (let i = 0; i < 1500; i++) {
        const payload = bytes(Math.floor(rand() * 40));
        if (i % 3 === 0 && payload.length) payload[0] = payload[0] & 0xfc; // plenty of one-byte starts
        same(
          `dust payload ${net} ${payload.toString('hex')}`,
          (l) => new l.MidnightBech32m('dust', id(l, net), payload).decode(l.DustAddress, net).data,
        );
        same(
          `dust payload text ${net} ${payload.toString('hex')}`,
          (l) =>
            l.MidnightBech32m.parse(new l.MidnightBech32m('dust', id(l, net), payload).asString()).decode(
              l.DustAddress,
              net,
            ).data,
        );
      }
      // The other address kinds: unshielded (32 bytes), shielded (32 + 32), and their keys.
      for (let i = 0; i < 200; i++) {
        const a = bytes(32);
        const b = bytes(32);
        same(`unshielded ${net} ${a.toString('hex')}`, (l) => {
          const text = l.MidnightBech32m.encode(net, new l.UnshieldedAddress(a)).toString();
          return `${text}|${l.MidnightBech32m.parse(text).decode(l.UnshieldedAddress, net).hexString}`;
        });
        same(`shielded ${net} ${a.toString('hex')}${b.toString('hex')}`, (l) => {
          const addr = new l.ShieldedAddress(new l.ShieldedCoinPublicKey(a), new l.ShieldedEncryptionPublicKey(b));
          const text = l.MidnightBech32m.encode(net, addr).toString();
          const back = l.MidnightBech32m.parse(text).decode(l.ShieldedAddress, net);
          return `${text}|${back.coinPublicKeyString()}|${back.encryptionPublicKeyString()}`;
        });
        same(`shield keys ${net}`, (l) => {
          const cpk = l.ShieldedCoinPublicKey.codec.encode(net, new l.ShieldedCoinPublicKey(a)).toString();
          const epk = l.ShieldedEncryptionPublicKey.codec.encode(net, new l.ShieldedEncryptionPublicKey(b)).toString();
          const back = (text: string, codec: { decode(n: string, r: unknown): { toHexString(): string } }) =>
            codec.decode(net, l.MidnightBech32m.parse(text)).toHexString();
          return `${cpk}|${back(cpk, l.ShieldedCoinPublicKey.codec)}|${epk}|${back(epk, l.ShieldedEncryptionPublicKey.codec)}`;
        });
        // Wrong length, wrong kind, wrong network: the same refusal.
        same(`unshielded short ${net}`, (l) =>
          new l.MidnightBech32m('addr', id(l, net), bytes(31)).decode(l.UnshieldedAddress, net),
        );
        same(`shielded short ${net}`, (l) =>
          new l.MidnightBech32m('shield-addr', id(l, net), bytes(63)).decode(l.ShieldedAddress, net),
        );
        same(`wrong kind ${net}`, (l) =>
          l.MidnightBech32m.parse(l.MidnightBech32m.encode(net, new l.UnshieldedAddress(a)).toString()).decode(
            l.DustAddress,
            net,
          ),
        );
        same(`wrong network ${net}`, (l) =>
          l.MidnightBech32m.parse(l.MidnightBech32m.encode(net, new l.UnshieldedAddress(a)).toString()).decode(
            l.UnshieldedAddress,
            net === 'preprod' ? 'preview' : 'preprod',
          ),
        );
      }
    }
    // Text that is not an address at all, or not from this network.
    for (const text of [
      '',
      'mn_dust',
      'mn_dust_preprod1',
      'bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh',
      'mn_addr_preprod1qqqqqq',
      'MN_DUST_PREPROD1ABC',
      'mn_dust_pre prod1abc',
      'mn__preprod1abc',
    ])
      same(`not an address ${text}`, (l) => l.MidnightBech32m.parse(text));

    console.log(
      `address library, replacement vs original: ${compared} comparisons (${answered} of them real answers, the rest the same refusals) over ${networks.length} networks, all identical`,
    );
    expect(compared).toBeGreaterThan(40000);
    expect(answered).toBeGreaterThan(30000);
  }, 600_000);
});
