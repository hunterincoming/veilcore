// The licensee's link works once (registry PR 22, license-invites.ts): the accept carries the hash
// of a step token made from the license secret, and the reveal and the activation use that token,
// never the link's. A registry that doesn't list "invite-step-token-v1" keeps the old rule.
import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const local = new Map<string, string>();
const storage = (m: Map<string, string>) => ({
  getItem: (k: string) => m.get(k) ?? null,
  setItem: (k: string, v: string) => void m.set(k, v),
  removeItem: (k: string) => void m.delete(k),
});
const respond = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }));

const ID = `LI-${'AB'.repeat(16)}`;
const LINK = 'LinkTokenLinkTokenLink'; // 22 characters, as in the invite link
const SECRET = '5e'.repeat(32);
const TX = 'aa'.repeat(32);
const IDENTITY = 'e0'.repeat(32);
const sha = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex');

type Sent = { path: string; body: Record<string, string> };
let sent: Sent[];
/** The registry's reply to a step, by path and token; default 200. */
let reply: (path: string, body: Record<string, string>) => Promise<Response>;
let features: string[];

beforeEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
  local.clear();
  sent = [];
  features = ['license-invites-v1', 'invite-step-token-v1'];
  reply = () => respond(200, { ok: true });
  vi.stubGlobal('localStorage', storage(local));
  vi.stubGlobal('sessionStorage', storage(new Map()));
  vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
    const path = new URL(url, 'http://registry.test').pathname;
    if (path === '/health') return respond(200, { ok: true, features });
    const body = JSON.parse(init?.body as string) as Record<string, string>;
    sent.push({ path, body });
    return reply(path, body);
  });
});

const heldFor = (over: Record<string, unknown> = {}) => ({
  inviteId: ID,
  secret: SECRET,
  commitment: '11'.repeat(32),
  identity: IDENTITY,
  issuerRecord: '22'.repeat(32),
  licenseeNonce: '33'.repeat(32),
  label: 'Green Valley Farms',
  acceptedAt: 1,
  ...over,
});
const invite = (over: Record<string, unknown> = {}) => ({
  id: ID,
  identity: IDENTITY,
  label: 'Green Valley Farms',
  createdAt: 1,
  expiresAt: 2,
  commitHash: null,
  acceptedAt: null,
  issuerNonce: '44'.repeat(32),
  commitment: null,
  issuerRecord: null,
  licenseeNonce: null,
  issueTx: null,
  issuedAt: null,
  activateTx: null,
  activatedAt: null,
  ...over,
});
const keep = async (over: Record<string, unknown> = {}) => {
  const hl = await import('./held-licenses');
  hl.keepHeldLicense(heldFor(over));
  return hl;
};

describe('the step token', () => {
  it('is SHA-256 over a fixed tag, the invite id and the license secret, cut to the registry’s token size', async () => {
    const { stepTokenOf } = await import('./license-invites');
    const want = createHash('sha256')
      .update(
        Buffer.concat([Buffer.from('veilcore:invite-step-token:v1'), Buffer.from(ID), Buffer.from(SECRET, 'hex')]),
      )
      .digest()
      .subarray(0, 16)
      .toString('base64url');
    expect(await stepTokenOf(ID, SECRET)).toBe(want);
    expect(want).toMatch(/^[A-Za-z0-9_-]{22}$/);
    // Another invite or another secret: another token.
    expect(await stepTokenOf(`LI-${'CD'.repeat(16)}`, SECRET)).not.toBe(want);
    expect(await stepTokenOf(ID, 'a1'.repeat(32))).not.toBe(want);
  });

  it('is made again from the invite id and the secret alone: a restored backup finishes the license', async () => {
    const hl = await keep({ step: true });
    const { stepTokenOf } = await import('./license-invites');
    const before = await stepTokenOf(ID, SECRET);
    const file = JSON.parse(JSON.stringify(hl.heldLicensesForBackup())) as unknown;
    // A new phone: nothing here, the backup file restored.
    local.clear();
    vi.resetModules();
    const fresh = await import('./held-licenses');
    expect(fresh.heldLicense(ID)).toBeUndefined();
    expect(fresh.mergeHeldLicenses(file)).toBe(1);
    const restored = fresh.heldLicense(ID);
    expect(restored?.step).toBe(true);
    const again = await import('./license-invites');
    expect(await again.stepTokenOf(restored!.inviteId, restored!.secret)).toBe(before);
    // And it is what the reveal sends from there.
    await again.revealAsLicensee(invite(), LINK);
    expect(sent[0].body.token).toBe(before);
  });
});

describe('the accept', () => {
  it('sends stepTokenHash when the registry lists invite-step-token-v1, and a retry sends the same hashes', async () => {
    await keep();
    const li = await import('./license-invites');
    const step = await li.stepTokenOf(ID, SECRET);
    await li.acceptAsLicensee(invite(), LINK);
    expect(sent).toHaveLength(1);
    expect(sent[0].path).toBe(`/license-invites/${ID}/accept`);
    expect(sent[0].body.token).toBe(LINK);
    expect(sent[0].body.stepTokenHash).toBe(sha(step));
    expect(sent[0].body.stepTokenHash).not.toBe(sha(LINK));
    expect((await import('./held-licenses')).heldLicense(ID)?.step).toBe(true);
    // The step token itself never goes to the registry on the accept.
    expect(JSON.stringify(sent[0].body)).not.toContain(step);
    // A reload, a lost reply: the same accept, even if the registry's list has changed since.
    features = [];
    await li.acceptAsLicensee(invite({ commitHash: 'x' }), LINK);
    expect(sent[1].body).toEqual(sent[0].body);
  });

  it('when /health cannot be read it stops with the plain error and decides nothing', async () => {
    await keep();
    const li = await import('./license-invites');
    const hl = await import('./held-licenses');
    for (const down of [
      () => respond(503, { ok: false, status: 'starting' }),
      () => Promise.reject(new TypeError('Failed to fetch')),
    ]) {
      vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
        if (new URL(url, 'http://registry.test').pathname === '/health') return down();
        sent.push({ path: url, body: JSON.parse(init?.body as string) as Record<string, string> });
        return respond(200, { ok: true });
      });
      await expect(li.acceptAsLicensee(invite() as never, LINK)).rejects.toThrow(
        /could not reach the VeilCore registry/,
      );
      expect(sent).toEqual([]);
      expect(hl.heldLicense(ID)?.step).toBeUndefined(); // not stored as the old rule
    }
  });

  it('sends no stepTokenHash to a registry that does not list it, and keeps the old rule for that invite', async () => {
    features = ['license-invites-v1'];
    await keep();
    const li = await import('./license-invites');
    await li.acceptAsLicensee(invite(), LINK);
    expect(sent[0].body).not.toHaveProperty('stepTokenHash');
    expect((await import('./held-licenses')).heldLicense(ID)?.step).toBe(false);
    // The registry gets the feature later: this invite already took the old rule, so it stays.
    features = ['license-invites-v1', 'invite-step-token-v1'];
    await li.acceptAsLicensee(invite({ commitHash: 'x' }), LINK);
    expect(sent[1].body).not.toHaveProperty('stepTokenHash');
    // Its later steps use the link's token.
    await li.revealAsLicensee(invite(), LINK);
    expect(sent[2].body.token).toBe(LINK);
  });

  it('an invite the registry already accepted before this site knew step tokens keeps the old rule', async () => {
    await keep();
    const li = await import('./license-invites');
    await li.acceptAsLicensee(invite({ commitHash: 'ab'.repeat(32) }), LINK);
    expect(sent[0].body).not.toHaveProperty('stepTokenHash');
    expect((await import('./held-licenses')).heldLicense(ID)?.step).toBe(false);
  });
});

describe('the later steps', () => {
  it('reveal and activation use the step token, never the link', async () => {
    await keep({ step: true });
    const li = await import('./license-invites');
    const step = await li.stepTokenOf(ID, SECRET);
    await li.revealAsLicensee(invite(), LINK);
    await li.activateAsLicensee(ID, TX, LINK);
    expect(sent.map((s) => s.path)).toEqual([`/license-invites/${ID}/reveal`, `/license-invites/${ID}/activated`]);
    expect(sent.map((s) => s.body.token)).toEqual([step, step]);
    expect(sent.some((s) => s.body.token === LINK)).toBe(false);
  });

  it('a license kept before this site chose: the step token first, the link only if the registry refuses the token', async () => {
    await keep(); // step undefined: accepted by an older site
    const li = await import('./license-invites');
    const step = await li.stepTokenOf(ID, SECRET);
    reply = (_p, body) =>
      body.token === LINK
        ? respond(200, { ok: true })
        : respond(403, { error: 'this link doesn’t carry the right token' });
    await li.activateAsLicensee(ID, TX, LINK);
    expect(sent.map((s) => s.body.token)).toEqual([step, LINK]);
    // A registry that took the step token is not given the link's.
    sent = [];
    reply = () => respond(200, { ok: true });
    await li.activateAsLicensee(ID, TX, LINK);
    expect(sent.map((s) => s.body.token)).toEqual([step]);
  });

  it('a link used again is said in a word, in every language', async () => {
    await keep({ step: true });
    const li = await import('./license-invites');
    reply = () =>
      respond(409, { error: 'this invite was already accepted; its link can’t be used again.', reason: 'link-used' });
    const err = await li.acceptAsLicensee(invite() as never, LINK).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(li.LinkUsed);
    const { errorWords } = await import('../i18n/error-words');
    const { makeTranslator } = await import('../i18n/translate');
    const { appDe } = await import('../i18n/app/de');
    const { appEn } = await import('../i18n/app/en');
    const { appJa } = await import('../i18n/app/ja');
    expect(errorWords(err, makeTranslator('de', appDe))).toBe(appDe['app.lic.inv.linkUsed']);
    expect(errorWords(err, makeTranslator('ja', appJa))).toBe(appJa['app.lic.inv.linkUsed']);
    expect(errorWords(err)).toBe(appEn['app.lic.inv.linkUsed']);
    // Other refusals are still the registry's own words.
    reply = () => respond(409, { error: 'this invite was already accepted' });
    await expect(li.acceptAsLicensee(invite() as never, LINK)).rejects.toThrow('this invite was already accepted');
  });
});
