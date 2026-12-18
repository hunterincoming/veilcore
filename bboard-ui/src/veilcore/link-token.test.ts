// A token link's fragment, kept for this tab instead of in the address (link-token.ts). The pages
// themselves, the address and the history entry are checked in e2e/tokens-out-of-history.spec.ts.
// SPDX-License-Identifier: Apache-2.0
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LINK_FRAGMENT_PREFIX, keepLinkFragment, keptLinkFragment } from './link-token';
import { wipeDevice } from './device-wipe';

// Made, not written out: a token-shaped literal reads as a leaked secret to the scanner.
const TOKEN = 'U'.repeat(11) + 'n'.repeat(11);
const session = new Map<string, string>();
const storage = (m: Map<string, string>, refuse = false): Storage =>
  ({
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (refuse) throw new Error('SecurityError');
      m.set(k, v);
    },
    removeItem: (k: string) => void m.delete(k),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    },
  }) as unknown as Storage;

beforeEach(() => {
  session.clear();
  vi.stubGlobal('sessionStorage', storage(session));
});

describe('a token link’s fragment', () => {
  it('is kept for its own page, the hand-on part with it, and read back as it came', () => {
    expect(keepLinkFragment('/license-invite/LI-1', `#t=${TOKEN}&h=${'1f'.repeat(32)}`)).toBe(true);
    expect(keptLinkFragment('/license-invite/LI-1')).toBe(`#t=${TOKEN}&h=${'1f'.repeat(32)}`);
    // Another page's address has none; nor does the same address in another case, kept as one.
    expect(keptLinkFragment('/license-invite/LI-2')).toBe('');
    expect(keptLinkFragment('/LICENSE-INVITE/LI-1')).toBe(`#t=${TOKEN}&h=${'1f'.repeat(32)}`);
  });

  it('is kept only when it carries a token', () => {
    expect(keepLinkFragment('/prove/PR-1', '#about')).toBe(false);
    expect(keepLinkFragment('/prove/PR-1', '#t=short')).toBe(false);
    expect(session.size).toBe(0);
  });

  it('is not taken out of the address where this tab can’t keep it (blocked site data)', () => {
    vi.stubGlobal('sessionStorage', storage(session, true));
    expect(keepLinkFragment('/prove/PR-1', `#t=${TOKEN}`)).toBe(false);
    expect(keptLinkFragment('/prove/PR-1')).toBe('');
  });

  it('goes with "Remove VeilCore from this device" and Start over', async () => {
    for (const mode of ['remove', 'start-over'] as const) {
      keepLinkFragment('/prove-license/PR-1', `#t=${TOKEN}`);
      expect([...session.keys()]).toEqual([`${LINK_FRAGMENT_PREFIX}/prove-license/pr-1`]);
      await wipeDevice(mode, { session: sessionStorage });
      expect(session.size).toBe(0);
    }
  });
});
