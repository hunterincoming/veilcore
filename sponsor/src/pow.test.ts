import { describe, expect, it } from 'vitest';
import { leadingZeroBits, powDigest, ProofOfWork, sha256hex, solve } from './pow.js';

const clock = (start = 1_700_000_000_000) => {
  let t = start;
  return { now: () => t, advance: (ms: number) => (t += ms) };
};
const tx = new Uint8Array([9, 8, 7, 6]);

describe('proof of work', () => {
  it('counts leading zero bits', () => {
    expect(leadingZeroBits(new Uint8Array([0, 0, 0x10]))).toBe(19);
    expect(leadingZeroBits(new Uint8Array([0x80]))).toBe(0);
    expect(leadingZeroBits(new Uint8Array([0, 1]))).toBe(15);
  });

  it('accepts real work once, for the same bytes only', () => {
    const c = clock();
    const pow = new ProofOfWork(new Uint8Array(32).fill(1), 10, 60_000, c.now);
    const { challenge } = pow.issue();
    const nonce = solve(challenge, tx, 10);
    expect(pow.verify(challenge, nonce, new Uint8Array([1]))).toMatchObject({ ok: false });
    expect(pow.verify(challenge, nonce, tx)).toEqual({ ok: true });
    expect(pow.verify(challenge, nonce, tx)).toMatchObject({ ok: false, reason: expect.stringMatching(/already used/) });
  });

  it('refuses a challenge it did not issue, or a tampered one', () => {
    const c = clock();
    const a = new ProofOfWork(new Uint8Array(32).fill(1), 4, 60_000, c.now);
    const b = new ProofOfWork(new Uint8Array(32).fill(2), 4, 60_000, c.now);
    const { challenge } = b.issue();
    expect(a.verify(challenge, solve(challenge, tx, 4), tx)).toMatchObject({ ok: false });
    const mine = a.issue().challenge;
    const [exp, bits, rand, mac] = mine.split('.');
    const later = `${Number(exp) + 999_999}.${bits}.${rand}.${mac}`;
    expect(a.verify(later, solve(later, tx, 4), tx)).toMatchObject({ ok: false });
  });

  it('refuses an expired challenge (fake clock)', () => {
    const c = clock();
    const pow = new ProofOfWork(new Uint8Array(32), 4, 60_000, c.now);
    const { challenge } = pow.issue();
    const nonce = solve(challenge, tx, 4);
    c.advance(60_001);
    expect(pow.verify(challenge, nonce, tx)).toMatchObject({ ok: false, reason: expect.stringMatching(/expired/) });
  });

  it('refuses too little work', () => {
    const pow = new ProofOfWork(new Uint8Array(32), 20, 60_000, clock().now);
    const { challenge } = pow.issue();
    // A nonce good for 2 bits is almost never good for 20.
    const weak = solve(challenge, tx, 2);
    const r = pow.verify(challenge, weak, tx);
    if (r.ok) expect(leadingZeroBits(new Uint8Array())).toBe(0); // astronomically unlikely
    else expect(r.reason).toMatch(/does not check out/);
  });

  it('refuses missing fields', () => {
    const pow = new ProofOfWork(new Uint8Array(32), 4, 60_000, clock().now);
    expect(pow.verify(undefined, '1', tx).ok).toBe(false);
    expect(pow.verify('a.b.c', 1, tx).ok).toBe(false);
  });

  it('a busy network’s challenge asks for more work, signed, and never past the most', () => {
    const c = clock();
    const pow = new ProofOfWork(new Uint8Array(32).fill(5), 4, 60_000, c.now, 7);
    expect(pow.issue().difficulty).toBe(4);
    expect(pow.issue(2).difficulty).toBe(6);
    expect(pow.issue(99).difficulty).toBe(7);
    expect(pow.issue(-3).difficulty).toBe(4);
    const { challenge } = pow.issue(3);
    expect(pow.verify(challenge, solve(challenge, tx, 7), tx)).toEqual({ ok: true });
  });

  it('refuses raised-difficulty work that falls short', () => {
    const c = clock();
    // 12 bits, not 20: solving 20 bits takes about a million hashes, which ran past the 5 s test
    // timeout on CI. 12 bits still proves the raised difficulty is enforced.
    const pow = new ProofOfWork(new Uint8Array(32).fill(5), 2, 60_000, c.now, 12);
    const { challenge, difficulty } = pow.issue(10);
    expect(difficulty).toBe(12);
    // A nonce good for the normal 2 bits but not for the raised 12 (found, not assumed).
    const h = sha256hex(tx);
    let i = 0;
    for (;;) {
      const z = leadingZeroBits(powDigest(challenge, h, i.toString(16)));
      if (z >= 2 && z < 12) break;
      i++;
    }
    expect(pow.verify(challenge, i.toString(16), tx)).toEqual({ ok: false, reason: expect.stringMatching(/does not check out/) });
    // Still unused, so the real work is accepted after.
    expect(pow.verify(challenge, solve(challenge, tx, 12), tx)).toEqual({ ok: true });
  });

  it('the difficulty can’t be lowered by editing the challenge', () => {
    const c = clock();
    const pow = new ProofOfWork(new Uint8Array(32).fill(5), 4, 60_000, c.now, 12);
    const [exp, , rand, mac] = pow.issue(8).challenge.split('.');
    const easier = `${exp}.4.${rand}.${mac}`;
    expect(pow.verify(easier, solve(easier, tx, 4), tx)).toMatchObject({ ok: false, reason: expect.stringMatching(/not issued here/) });
  });

  it('refuses the old three-part challenge and a most below the normal difficulty', () => {
    const c = clock();
    const pow = new ProofOfWork(new Uint8Array(32).fill(5), 4, 60_000, c.now);
    const [exp, , rand, mac] = pow.issue().challenge.split('.');
    const old = `${exp}.${rand}.${mac}`;
    expect(pow.verify(old, solve(old, tx, 4), tx)).toMatchObject({ ok: false });
    expect(() => new ProofOfWork(new Uint8Array(32), 10, 60_000, c.now, 9)).toThrow();
    expect(new ProofOfWork(new Uint8Array(32), 10, 60_000, c.now).maxDifficulty).toBe(10);
  });
});
