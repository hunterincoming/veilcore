// SPDX-License-Identifier: Apache-2.0
/**
 * The tool's key loader against the real v1 build (contract/src/managed, compiled with keys,
 * as CI's contract job hands it over): every circuit's keys and ZKIR open, as they did not
 * after the Ledger 9 upgrade (midnight-js 5 refused a build with no integrity list). And the
 * loader still checks: once a list is there, a changed or unlisted file is refused. And every
 * place the tool proves takes its keys from this loader, not from midnight-js directly.
 */
import { createHash } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import { NodeZkConfigProvider } from '@midnight-ntwrk/midnight-js-node-zk-config-provider';
import { NO_LIST_NOTE, keyLoader } from './key-loader';

const MANAGED = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'contract', 'src', 'managed');
const CONTRACTS = ['veilcore', 'veilcore-claims'] as const;

const circuitsOf = (name: string): string[] =>
  readdirSync(path.join(MANAGED, name, 'keys'))
    .filter((f) => f.endsWith('.prover'))
    .map((f) => f.slice(0, -'.prover'.length))
    .sort();

const notes = (): { readonly lines: string[]; readonly info: (m: string) => void } => {
  const lines: string[] = [];
  return { lines, info: (m) => void lines.push(m) };
};

const readAll = async (zk: NodeZkConfigProvider<string>, circuits: readonly string[]): Promise<void> => {
  for (const c of circuits) {
    await zk.getProverKey(c);
    await zk.getVerifierKey(c);
    await zk.getZKIR(c);
  }
};

const temps: string[] = [];
afterAll(() => {
  for (const d of temps) rmSync(d, { recursive: true, force: true });
});

/** A copy of one contract's build with an integrity list covering every file the loader reads. */
const copyWithList = (name: string): string => {
  const d = mkdtempSync(path.join(tmpdir(), 'key-loader-'));
  temps.push(d);
  cpSync(path.join(MANAGED, name), d, { recursive: true });
  const entry = (sub: string, f: string): Record<string, unknown> => {
    const b = readFileSync(path.join(d, sub, f));
    return { type: 'file', size: b.length, hash: createHash('sha256').update(b).digest('hex') };
  };
  const dirOf = (sub: string, keep: (f: string) => boolean): Record<string, unknown> => {
    const out: Record<string, unknown> = { type: 'directory' };
    for (const f of readdirSync(path.join(d, sub)).filter(keep)) out[f] = entry(sub, f);
    return out;
  };
  const list = {
    'manifest-version': '1',
    keys: dirOf('keys', () => true),
    zkir: dirOf('zkir', (f) => f.endsWith('.bzkir')),
    compiler: dirOf('compiler', (f) => f === 'contract-info.json'),
  };
  writeFileSync(path.join(d, 'compiler', 'contract-manifest.json'), JSON.stringify(list));
  return d;
};

describe('the key loader, on the real v1 build', () => {
  it('the build has keys, and no integrity list (compactc 0.31.1 writes none)', () => {
    for (const name of CONTRACTS) {
      expect(circuitsOf(name).length, `${name}: compile with keys (npm run compact)`).toBeGreaterThan(0);
      expect(existsSync(path.join(MANAGED, name, 'compiler', 'contract-manifest.json'))).toBe(false);
    }
  });

  it('midnight-js on its defaults refuses this build: the failure this fixes', async () => {
    const zk = new NodeZkConfigProvider<string>(path.join(MANAGED, 'veilcore'));
    await expect(zk.getProverKey(circuitsOf('veilcore')[0])).rejects.toThrow(/no ZK artifact manifest/);
  });

  for (const name of CONTRACTS) {
    it(`${name}: every circuit's keys and ZKIR open, and the missing list is noted once`, async () => {
      const log = notes();
      const zk = keyLoader<string>(path.join(MANAGED, name), log);
      await readAll(zk, circuitsOf(name));
      expect(await zk.getArtifactRuntimeVersion()).toBe('0.16.0');
      expect(log.lines).toEqual([NO_LIST_NOTE]);
    });
  }

  it('with a list present, a build that matches it opens with nothing noted', async () => {
    const d = copyWithList('veilcore-claims');
    const log = notes();
    await readAll(keyLoader<string>(d, log), circuitsOf('veilcore-claims'));
    expect(log.lines).toEqual([]);
  });

  it('with a list present, a changed key is refused', async () => {
    const d = copyWithList('veilcore-claims');
    const c = circuitsOf('veilcore-claims')[0];
    const f = path.join(d, 'keys', `${c}.prover`);
    const b = readFileSync(f);
    b[b.length - 1] ^= 1;
    writeFileSync(f, b);
    await expect(keyLoader<string>(d, notes()).getProverKey(c)).rejects.toThrow(/failed integrity verification/);
  });

  it('with a list present, a file it does not name is refused', async () => {
    const d = copyWithList('veilcore-claims');
    const c = circuitsOf('veilcore-claims')[0];
    const listFile = path.join(d, 'compiler', 'contract-manifest.json');
    const list = JSON.parse(readFileSync(listFile, 'utf8')) as { keys: Record<string, unknown> };
    delete list.keys[`${c}.verifier`];
    writeFileSync(listFile, JSON.stringify(list));
    await expect(keyLoader<string>(d, notes()).getVerifierKey(c)).rejects.toThrow(/no entry/);
  });
});

/** Every .ts file under bboard-cli/src, tests left out, as path relative to src -> text. */
const sources = (): Map<string, string> => {
  const src = path.dirname(fileURLToPath(import.meta.url));
  const out = new Map<string, string>();
  const walk = (d: string): void => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.ts') && !e.name.endsWith('.test.ts'))
        out.set(path.relative(src, p).split(path.sep).join('/'), readFileSync(p, 'utf8'));
    }
  };
  walk(src);
  return out;
};

describe('every proving call site uses this loader', () => {
  const files = sources();

  it('only key-loader.ts uses midnight-js key loaders directly', () => {
    const direct = [...files]
      .filter(([, t]) => /zk-config-provider['"]|ZkConfigProvider\s*[<(]/.test(t))
      .map(([f]) => f);
    expect(direct).toEqual(['key-loader.ts']);
  });

  it('every file that proves through the proof server takes its keys from key-loader', () => {
    const proving = [...files].filter(([, t]) => t.includes('httpClientProofProvider(')).map(([f]) => f);
    // The deploy and the menu's on-chain actions (index.ts) and the committee tool: if this list
    // changes, check the new file and update it.
    expect(proving.sort()).toEqual(['index.ts', 'launcher/committee.ts']);
    for (const f of proving) {
      const t = files.get(f)!;
      const from = f.includes('/') ? '../key-loader.js' : './key-loader.js';
      expect(t, `${f} imports keyLoader from ${from}`).toContain(`import { keyLoader } from '${from}';`);
      const sites = t.match(/httpClientProofProvider\([^)]*\)/g) ?? [];
      expect(sites.length, f).toBeGreaterThan(0);
      for (const s of sites) {
        const zkName = /,\s*([A-Za-z_]+)\s*\)$/.exec(s)?.[1];
        expect(zkName, `${f}: ${s}`).toBeDefined();
        expect(t, `${f}: ${zkName} comes from keyLoader`).toMatch(new RegExp(`const ${zkName} = keyLoader<`));
      }
    }
  });
});
