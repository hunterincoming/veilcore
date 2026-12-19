// "Prove it" by link: the registry carries messages, this browser does the believing.
import { beforeEach, describe, expect, it, vi } from 'vitest';

const local = new Map<string, string>();
const session = new Map<string, string>();
const storage = (m: Map<string, string>) => ({
  getItem: (k: string) => m.get(k) ?? null,
  setItem: (k: string, v: string) => void m.set(k, v),
  removeItem: (k: string) => void m.delete(k),
});
const ID = `PR-${'AB'.repeat(16)}`;
const IDENTITY = 'e0'.repeat(32);
const TX = 'aa'.repeat(32);
const TOKEN = 'Abcdefghijklmnopqrstu_';
const answer = (txId: string, answeredAt = Date.now()) => ({ txId, answeredAt });

type Sent = { url: string; init?: RequestInit };
let sent: Sent[] = [];
const respond = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }));

beforeEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
  local.clear();
  session.clear();
  sent = [];
  vi.stubGlobal('localStorage', storage(local));
  vi.stubGlobal('sessionStorage', storage(session));
});

describe('the checker asks', () => {
  it('posts its own challenge and only the hash of the answer token, with no holder key, and puts the token in the link fragment', async () => {
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
      // An older registry lists nothing: the request is made as it always was.
      if (url.endsWith('/health')) return respond(200, { ok: true, features: [] });
      sent.push({ url, init });
      return respond(200, { id: ID, expiresAt: 1 });
    });
    const relay = await import('./prove-relay');
    const r = await relay.askToProve({ identity: IDENTITY.toUpperCase(), asker: ' Example Lab ', recordId: 'VEIL-1' });
    if ('error' in r) throw new Error(r.error);
    const m = new RegExp(`/prove/${ID}#t=([A-Za-z0-9_-]{22})$`).exec(r.link);
    expect(m).not.toBeNull();
    const token = m?.[1] ?? '';
    expect(sent).toHaveLength(1);
    const headers = sent[0].init?.headers as Record<string, string>;
    expect(Object.keys(headers).map((h) => h.toLowerCase())).not.toContain('x-holder-key');
    const body = JSON.parse(sent[0].init?.body as string) as Record<string, string>;
    expect(body).toEqual({
      identity: IDENTITY,
      challenge: r.ask.challenge,
      answerTokenHash: await relay.answerTokenHash(token),
      asker: 'Example Lab',
    });
    expect(sent[0].init?.body).not.toContain(token); // the token itself never goes to the registry
    expect(relay.myAsk(ID)).toMatchObject({
      identity: IDENTITY,
      challenge: r.ask.challenge,
      recordId: 'VEIL-1',
      token,
    });
    expect(relay.proveLink(ID, token)).toBe(r.link);
  });

  it('makes a different 128-bit token every time, and hashes it the way the registry does', async () => {
    const relay = await import('./prove-relay');
    const a = relay.newAnswerToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(relay.newAnswerToken()).not.toBe(a);
    // SHA-256 of the text "abc".
    expect(await relay.answerTokenHash('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('reads the token from a link fragment, and nothing else', async () => {
    const relay = await import('./prove-relay');
    expect(relay.tokenFromHash(`#t=${TOKEN}`)).toBe(TOKEN);
    expect(relay.tokenFromHash(`t=${TOKEN}`)).toBe(TOKEN);
    expect(relay.tokenFromHash('')).toBeUndefined();
    expect(relay.tokenFromHash('#t=short')).toBeUndefined();
    expect(relay.tokenFromHash(`#t=${TOKEN}x`)).toBeUndefined();
    expect(relay.tokenFromHash(`#x=${TOKEN}`)).toBeUndefined();
  });

  it('keeps what the record is about, so the answer says "animal" on a page that does not hold it', async () => {
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
      if (url.endsWith('/health')) return respond(200, { ok: true, features: [] });
      sent.push({ url, init });
      return respond(200, { id: ID });
    });
    const relay = await import('./prove-relay');
    const r = await relay.askToProve({ identity: IDENTITY, subject: 'animal' });
    if ('error' in r) throw new Error(r.error);
    expect(r.ask.subject).toBe('animal');
    expect(relay.askSubject(relay.myAsk(ID))).toBe('animal');
    // Only this browser keeps it: the registry is told nothing about the record.
    expect(sent[0].init?.body).not.toContain('animal');
    // A request made before this, or anything else stored, reads as a plant.
    expect(relay.askSubject({})).toBe('plant');
    expect(relay.askSubject(undefined)).toBe('plant');
    expect(relay.askSubject({ subject: 'document' as never })).toBe('plant');
    const plain = await relay.askToProve({ identity: IDENTITY, subject: 'plant' as never });
    if ('error' in plain) throw new Error(plain.error);
    expect('subject' in plain.ask).toBe(false);
  });

  it('says so when the registry is down or answers nonsense, and keeps nothing', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')));
    const relay = await import('./prove-relay');
    expect(await relay.askToProve({ identity: IDENTITY })).toMatchObject({ error: /could not reach/ });
    vi.stubGlobal('fetch', () => respond(200, { id: '../../etc' }));
    expect(await relay.askToProve({ identity: IDENTITY })).toMatchObject({ error: /unexpected/ });
    expect(await relay.askToProve({ identity: 'nope' })).toMatchObject({ error: /no public ID on Midnight/ });
    expect(relay.myAsks()).toHaveLength(0);
  });
});

describe('reading and answering a request', () => {
  it('reads a request, treats unknown as ended, and refuses a body for another id', async () => {
    const good = {
      id: ID,
      identity: IDENTITY,
      challenge: 'cc'.repeat(32),
      asker: '',
      createdAt: 1,
      expiresAt: 2,
      answers: [answer(TX, 5)],
    };
    const relay = await import('./prove-relay');
    vi.stubGlobal('fetch', () => respond(200, good));
    expect(await relay.getProveRequest(ID)).toEqual(good);
    vi.stubGlobal('fetch', () => respond(404, { error: 'no such request' }));
    expect(await relay.getProveRequest(ID)).toBeNull();
    vi.stubGlobal('fetch', () => respond(200, { ...good, id: `PR-${'CD'.repeat(16)}` }));
    expect(await relay.getProveRequest(ID)).toMatchObject({ error: /unexpected/ });
    vi.stubGlobal('fetch', () => respond(200, { ...good, answers: [TX] })); // the old shape
    expect(await relay.getProveRequest(ID)).toMatchObject({ error: /unexpected/ });
    expect(await relay.getProveRequest('PR-../x')).toBeNull();
  });

  it('the holder posts only the transaction id and the token from the link, with no holder key', async () => {
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
      sent.push({ url, init });
      return respond(200, { ok: true, answers: 1 });
    });
    const relay = await import('./prove-relay');
    expect(await relay.answerProveRequest(ID, `0x${TX.toUpperCase()}`, TOKEN)).toEqual({ ok: true });
    expect(sent[0].url).toMatch(new RegExp(`/prove-requests/${ID}/answers$`));
    expect(JSON.parse(sent[0].init?.body as string)).toEqual({ txId: TX, token: TOKEN });
    expect(JSON.stringify(sent[0].init?.headers).toLowerCase()).not.toContain('holder');
  });

  it('without a token nothing is sent, and a refusal from the registry is passed on', async () => {
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
      sent.push({ url, init });
      return respond(403, { error: 'this answer needs the whole link it was sent with' });
    });
    const relay = await import('./prove-relay');
    expect(await relay.answerProveRequest(ID, TX, '')).toMatchObject({ error: /missing its last part/ });
    expect(sent).toHaveLength(0);
    expect(await relay.answerProveRequest(ID, TX, TOKEN)).toMatchObject({ error: /whole link/ });
  });
});

describe('checking the answers', () => {
  const setup = async () => {
    vi.stubGlobal('fetch', (url: string) =>
      url.endsWith('/health') ? respond(200, { ok: true, features: [] }) : respond(200, { id: ID }),
    );
    const relay = await import('./prove-relay');
    const r = await relay.askToProve({ identity: IDENTITY, anchorTx: 'bb'.repeat(32) });
    if ('error' in r) throw new Error(r.error);
    return { relay, ask: r.ask };
  };

  it('checks against the challenge and identity this browser kept', async () => {
    const { relay, ask } = await setup();
    const seen: unknown[] = [];
    const next = await relay.checkAnswers(ask, [answer(TX)], {
      checkOwnership: (input) => {
        seen.push(input);
        return Promise.resolve({ accepted: true, reason: '' });
      },
      checkAnchor: () => Promise.resolve(true),
    });
    expect(seen).toEqual([{ txId: TX, identity: IDENTITY, challenge: ask.challenge }]);
    expect(next.confirmed).toMatchObject({ txId: TX, anchor: true });
    expect(relay.myAsk(ID)?.confirmed?.txId).toBe(TX); // saved, so a new tab shows it
  });

  it('keeps junk answers as refused, tries a not-yet-indexed one again, and confirms the real one', async () => {
    const { relay, ask } = await setup();
    const junk = 'cc'.repeat(32);
    const pending = 'dd'.repeat(32);
    const verdicts: Record<string, { accepted: boolean; reason: string }> = {
      [junk]: { accepted: false, reason: 'that proof did not answer this challenge' },
      [pending]: { accepted: false, reason: 'No such transaction.' },
    };
    const check = {
      checkOwnership: ({ txId }: { txId: string }) => Promise.resolve(verdicts[txId]),
      checkAnchor: () => Promise.resolve(true),
    };
    const answers = [answer(junk), answer(pending)];
    const first = await relay.checkAnswers(ask, answers, check);
    expect(first.confirmed).toBeUndefined();
    expect(Object.keys(first.refused ?? {})).toEqual([junk]);

    verdicts[pending] = { accepted: true, reason: '' };
    const calls: string[] = [];
    const second = await relay.checkAnswers(first, answers, {
      ...check,
      checkOwnership: (i) => {
        calls.push(i.txId);
        return check.checkOwnership(i);
      },
    });
    expect(calls).toEqual([pending]); // the refused one is not checked again
    expect(second.confirmed?.txId).toBe(pending);
  });

  it('gives a transaction the network does not know 15 minutes from when it came in, then refuses it plainly', async () => {
    const { relay, ask } = await setup();
    const t0 = 1_000_000_000;
    let clock = t0;
    const calls: string[] = [];
    const check = {
      checkOwnership: ({ txId }: { txId: string }) => {
        calls.push(txId);
        return Promise.resolve({ accepted: false, reason: 'No such transaction.' });
      },
      checkAnchor: () => Promise.resolve(true),
    };
    const answers = [answer(TX, t0)];
    clock = t0 + relay.NOT_INDEXED_GRACE_MS - 1;
    const within = await relay.checkAnswers(ask, answers, check, () => clock);
    expect(within.refused).toBeUndefined();
    clock = t0 + relay.NOT_INDEXED_GRACE_MS + 1;
    const after = await relay.checkAnswers(within, answers, check, () => clock);
    expect(after.refused?.[TX]).toBe(relay.NEVER_APPEARED);
    await relay.checkAnswers(after, answers, check, () => clock);
    expect(calls).toHaveLength(2); // refused: not checked again
  });

  it('network trouble is never a verdict, however long it lasts', async () => {
    const { relay, ask } = await setup();
    const reasons = [
      'could not reach the Midnight network’s indexer; try again in a few minutes',
      'The indexer answered 502.',
    ];
    for (const reason of reasons) {
      const next = await relay.checkAnswers(
        ask,
        [answer(TX, 0)],
        {
          checkOwnership: () => Promise.resolve({ accepted: false, reason }),
          checkAnchor: () => Promise.resolve(true),
        },
        () => 10 * relay.NOT_INDEXED_GRACE_MS,
      );
      expect(next.refused).toBeUndefined();
    }
  });

  it('checks each answer once per look, even if the registry lists it twice', async () => {
    const { relay, ask } = await setup();
    const calls: string[] = [];
    await relay.checkAnswers(ask, [answer(TX), answer(TX), answer(`0x${TX.toUpperCase()}`)], {
      checkOwnership: ({ txId }) => {
        calls.push(txId);
        return Promise.resolve({ accepted: false, reason: 'could not reach the indexer' });
      },
      checkAnchor: () => Promise.resolve(true),
    });
    expect(calls).toEqual([TX]);
  });
});

describe('how often the checker looks', () => {
  it('every 5 seconds for 2 minutes, then every 30, and stops when the request expires', async () => {
    const relay = await import('./prove-relay');
    const since = 1_000_000;
    const expires = since + 7 * 86_400_000;
    expect(relay.nextPollMs(since, since, expires)).toBe(5_000);
    expect(relay.nextPollMs(since, since + 119_999, expires)).toBe(5_000);
    expect(relay.nextPollMs(since, since + 120_000, expires)).toBe(30_000);
    expect(relay.nextPollMs(since, expires - 1, expires)).toBe(30_000);
    expect(relay.nextPollMs(since, expires, expires)).toBeNull();
  });
});

// A record that names its own key (key-binding.ts).
describe('a record that names its own key', () => {
  const sealedFor = async (secret: string) => {
    const kb = await import('./key-binding');
    const { identity, keySalt, keyBinding } = kb.bindingForSecret(secret);
    const contentHash = 'c4'.repeat(32);
    return { identity, record: { fingerprint: kb.keyBoundFingerprint(keyBinding, contentHash), keySalt, contentHash } };
  };

  it('asks nothing when the link’s key isn’t the record’s (an attacker swapped chain=)', async () => {
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
      sent.push({ url, init });
      return respond(200, { id: ID });
    });
    const relay = await import('./prove-relay');
    const { record } = await sealedFor('11'.repeat(32));
    const r = await relay.askToProve({ identity: IDENTITY, record });
    expect(r).toEqual({ error: expect.stringMatching(/isn’t the one this record names/) as unknown });
    expect(sent).toHaveLength(0);
    expect(relay.myAsks()).toEqual([]);
  });

  it('keeps the record with the request and checks every answer against it', async () => {
    vi.stubGlobal('fetch', (url: string) =>
      url.endsWith('/health') ? respond(200, { ok: true, features: [] }) : respond(200, { id: ID }),
    );
    const relay = await import('./prove-relay');
    const { identity, record } = await sealedFor('22'.repeat(32));
    const r = await relay.askToProve({ identity, record });
    if ('error' in r) throw new Error(r.error);
    expect(relay.myAsk(ID)?.record).toEqual(record);
    const seen: unknown[] = [];
    await relay.checkAnswers(r.ask, [answer(TX)], {
      checkOwnership: (input) => {
        seen.push(input);
        return Promise.resolve({ accepted: true, reason: '' });
      },
      checkAnchor: () => Promise.resolve(true),
    });
    expect(seen).toEqual([{ txId: TX, identity, challenge: r.ask.challenge, record }]);
  });
});

// ---- closed once answered (registry PR 22) ------------------------------------------------

const CLOSE_ID = ID;
const JUNK = 'cc'.repeat(32);

/** A registry that lists the new features, and records every call it gets (health aside). */
const closingRegistry = (features: string[], reply: (url: string, init?: RequestInit) => Promise<Response>) => {
  vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
    if (url.endsWith('/health')) return respond(200, { ok: true, features });
    sent.push({ url, init });
    return reply(url, init);
  });
};
const bodyOf = (i: number) => JSON.parse(sent[i].init?.body as string) as Record<string, string>;

describe('closing a request (prove-close-v1)', () => {
  it('sends closeTokenHash only when /health lists prove-close-v1, and keeps the token off the link', async () => {
    closingRegistry(['prove-close-v1'], () => respond(200, { id: CLOSE_ID }));
    const relay = await import('./prove-relay');
    const r = await relay.askToProve({ identity: IDENTITY });
    if ('error' in r) throw new Error(r.error);
    const body = bodyOf(0);
    expect(r.ask.closeToken).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(body.closeTokenHash).toBe(await relay.answerTokenHash(r.ask.closeToken ?? ''));
    expect(body.closeTokenHash).not.toBe(body.answerTokenHash); // two tokens, never the same
    expect(r.link).not.toContain(r.ask.closeToken ?? 'x');
    expect(sent[0].init?.body).not.toContain(r.ask.closeToken ?? 'x');
    expect(relay.myAsk(CLOSE_ID)?.closeToken).toBe(r.ask.closeToken);
  });

  it('sends nothing about closing to a registry whose /health was read and does not list it', async () => {
    sent = [];
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
      if (url.endsWith('/health')) return respond(200, { ok: true, features: ['license-invites-v1'] });
      sent.push({ url, init });
      return respond(200, { id: CLOSE_ID });
    });
    const relay = await import('./prove-relay');
    const r = await relay.askToProve({ identity: IDENTITY });
    if ('error' in r) throw new Error(r.error);
    expect(bodyOf(0)).not.toHaveProperty('closeTokenHash');
    expect(r.ask.closeToken).toBeUndefined();
  });

  it('when /health cannot be read it stops with the plain error: no request that could never be closed', async () => {
    for (const reply of [
      () => respond(503, { ok: false, status: 'starting' }), // no features listed: not read
      () => respond(200, 'not an object'),
      () => Promise.reject(new TypeError('Failed to fetch')),
    ]) {
      vi.resetModules();
      sent = [];
      vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
        if (url.endsWith('/health')) return reply();
        sent.push({ url, init });
        return respond(200, { id: CLOSE_ID });
      });
      const relay = await import('./prove-relay');
      expect(await relay.askToProve({ identity: IDENTITY })).toMatchObject({
        error: /could not reach the VeilCore registry/,
      });
      expect(sent).toEqual([]);
      expect(relay.myAsks()).toHaveLength(0);
    }
  });

  const asked = async (reply: (url: string) => Promise<Response> = () => respond(200, { ok: true })) => {
    closingRegistry(['prove-close-v1'], (url) =>
      url.endsWith('/prove-requests') ? respond(200, { id: CLOSE_ID }) : reply(url),
    );
    const relay = await import('./prove-relay');
    const r = await relay.askToProve({ identity: IDENTITY });
    if ('error' in r) throw new Error(r.error);
    sent = [];
    return { relay, ask: r.ask };
  };
  const accept = {
    checkOwnership: () => Promise.resolve({ accepted: true, reason: '' }),
    checkAnchor: () => Promise.resolve(true),
  };

  it('closes with the close token and the confirmed answer, after the on-chain check, once', async () => {
    const { relay, ask } = await asked();
    const next = await relay.checkAnswers(ask, [answer(TX)], accept);
    expect(next.confirmed?.txId).toBe(TX);
    expect(next.closed).toBe(true);
    expect(sent).toHaveLength(1);
    expect(sent[0].url).toMatch(new RegExp(`/prove-requests/${CLOSE_ID}/close$`));
    expect(bodyOf(0)).toEqual({ txId: TX, token: ask.closeToken });
    expect(relay.myAsk(CLOSE_ID)?.closed).toBe(true);
    // Looked at again (a reload): nothing more is sent.
    await relay.checkAnswers(next, [answer(TX)], accept);
    expect(sent).toHaveLength(1);
  });

  it('does not close on an answer that failed the check; a request made without a close token never posts', async () => {
    const { relay, ask } = await asked();
    await relay.checkAnswers(ask, [answer(JUNK)], {
      ...accept,
      checkOwnership: () => Promise.resolve({ accepted: false, reason: 'No such transaction.' }),
    });
    expect(sent).toEqual([]);
    vi.resetModules();
    sent = [];
    vi.stubGlobal('fetch', (url: string, init?: RequestInit) => {
      if (url.endsWith('/health')) return respond(200, { ok: true, features: [] });
      sent.push({ url, init });
      return respond(200, { id: CLOSE_ID });
    });
    const old = await import('./prove-relay');
    const r = await old.askToProve({ identity: IDENTITY });
    if ('error' in r) throw new Error(r.error);
    sent = [];
    await old.checkAnswers(r.ask, [answer(TX)], accept);
    expect(sent).toEqual([]);
  });

  it('a close that could not be sent is kept and sent again; the check result stays', async () => {
    let up = false;
    const { relay, ask } = await asked(() => (up ? respond(200, { ok: true }) : respond(503, { error: 'busy' })));
    const next = await relay.checkAnswers(ask, [answer(TX)], accept);
    expect(next.confirmed?.txId).toBe(TX);
    expect(next.closed).toBeUndefined();
    up = true;
    const again = await relay.settleAsk(next);
    expect(again.closed).toBe(true);
    expect(relay.myAsk(CLOSE_ID)).toMatchObject({ confirmed: { txId: TX }, closed: true });
  });

  it('a request the registry already closed (404 or 409 with closed) counts as done', async () => {
    for (const status of [404, 409]) {
      vi.resetModules();
      const { relay, ask } = await asked(() => respond(status, { error: 'closed', closed: true }));
      const next = await relay.checkAnswers(ask, [answer(TX)], accept);
      expect(next.closed).toBe(true);
    }
  });

  it('clears an answer only for a definite on-chain failure', async () => {
    const { relay, ask } = await asked();
    const wrongCall = 'That transaction is not a single proveOwnership call on this contract.';
    const verdicts: Record<string, string> = {
      [JUNK]: wrongCall, // found, and not this proof: cleared
      ['dd'.repeat(32)]: 'No such transaction.', // not indexed yet: never
      ['ee'.repeat(32)]: 'could not reach the indexer; try again', // couldn't read: never
      ['ff'.repeat(32)]: 'This page did not make that challenge. Make a new one and send it.', // this page's own state: never
      ['ab'.repeat(32)]: 'This record has no public ID on Midnight to check.', // never
    };
    const next = await relay.checkAnswers(
      ask,
      Object.keys(verdicts).map((t) => answer(t)),
      {
        ...accept,
        checkOwnership: ({ txId }: { txId: string }) => Promise.resolve({ accepted: false, reason: verdicts[txId] }),
      },
    );
    expect(sent.map((s) => s.url.split('/').pop())).toEqual(['refuse']);
    expect(bodyOf(0)).toEqual({ txId: JUNK, token: ask.closeToken });
    expect(next.refused?.[JUNK]).toBe(wrongCall);
    expect(next.toClear).toEqual([]); // cleared at the registry
    // Never again for the same answer.
    sent = [];
    await relay.checkAnswers(
      next,
      Object.keys(verdicts).map((t) => answer(t)),
      {
        ...accept,
        checkOwnership: ({ txId }: { txId: string }) => Promise.resolve({ accepted: false, reason: verdicts[txId] }),
      },
    );
    expect(sent).toEqual([]);
  });

  it('a refusal that could not be sent is kept until it can be', async () => {
    let up = false;
    const { relay, ask } = await asked(() =>
      up ? respond(200, { ok: true }) : Promise.reject(new TypeError('offline')),
    );
    const wrongCall = 'That transaction did not succeed.';
    const fail = { ...accept, checkOwnership: () => Promise.resolve({ accepted: false, reason: wrongCall }) };
    const next = await relay.checkAnswers(ask, [answer(JUNK)], fail);
    expect(next.toClear).toEqual([JUNK]);
    up = true;
    const after = await relay.settleAsk(next);
    expect(after.toClear).toEqual([]);
    expect(after.refused?.[JUNK]).toBe(wrongCall);
  });
});

describe('reading a closed request, and answering one', () => {
  it('a 404 with closed: true is a closed request; a plain 404 is still an ended one', async () => {
    const relay = await import('./prove-relay');
    vi.stubGlobal('fetch', () => respond(404, { error: 'answered and closed', closed: true, closedAt: 5 }));
    expect(await relay.getProveRequest(ID)).toEqual({ closed: true });
    vi.stubGlobal('fetch', () => respond(404, { error: 'no such request, or it has expired' }));
    expect(await relay.getProveRequest(ID)).toBeNull();
    vi.stubGlobal('fetch', () => Promise.resolve(new Response('<html>', { status: 404 })));
    expect(await relay.getProveRequest(ID)).toBeNull();
  });

  it('the holder is told in a word when the request is closed or the answer was refused', async () => {
    const relay = await import('./prove-relay');
    vi.stubGlobal('fetch', () => respond(409, { error: 'already answered', closed: true }));
    expect(await relay.answerProveRequest(ID, TX, TOKEN)).toMatchObject({ reason: 'closed' });
    vi.stubGlobal('fetch', () => respond(409, { error: 'refused', reason: 'refused' }));
    expect(await relay.answerProveRequest(ID, TX, TOKEN)).toMatchObject({ reason: 'refused' });
    vi.stubGlobal('fetch', () => respond(409, { error: 'this request has all the answers it can take' }));
    const full = await relay.answerProveRequest(ID, TX, TOKEN);
    expect(full).toEqual({ error: 'this request has all the answers it can take' });
    // The same answer sent again after the close is accepted by the registry: just ok.
    vi.stubGlobal('fetch', () => respond(200, { ok: true, answers: 1, closed: true }));
    expect(await relay.answerProveRequest(ID, TX, TOKEN)).toEqual({ ok: true });
  });
});

describe('what the registry answer to a close or a refusal means', () => {
  const confirmed = async (status: number, body: unknown) => {
    closingRegistry(['prove-close-v1'], (url) =>
      url.endsWith('/prove-requests') ? respond(200, { id: CLOSE_ID }) : respond(status, body),
    );
    const relay = await import('./prove-relay');
    const r = await relay.askToProve({ identity: IDENTITY });
    if ('error' in r) throw new Error(r.error);
    sent = [];
    const accept = {
      checkOwnership: () => Promise.resolve({ accepted: true, reason: '' }),
      checkAnchor: () => Promise.resolve(true),
    };
    const next = await relay.checkAnswers(r.ask, [answer(TX)], accept);
    return { relay, next };
  };

  it('200, 404 and 409 with closed:true are done', async () => {
    for (const [status, body] of [
      [200, { ok: true }],
      [404, { error: 'gone' }],
      [409, { error: 'closed', closed: true }],
    ] as const) {
      vi.resetModules();
      const { next } = await confirmed(status, body);
      expect(next.closed, String(status)).toBe(true);
    }
  });

  it('400, 403 and another 409 stop the retrying and are never called closed', async () => {
    for (const [status, body] of [
      [400, { error: 'bad' }],
      [403, { error: 'only the page that asked' }],
      [409, { error: 'not one of its answers' }],
    ] as const) {
      vi.resetModules();
      const { relay, next } = await confirmed(status, body);
      expect(next.closed, String(status)).toBeUndefined();
      expect(next.closeRefused).toBe(true);
      expect(next.confirmed?.txId).toBe(TX);
      sent = [];
      await relay.settleAsk(next);
      expect(sent, 'not sent again').toEqual([]);
    }
  });

  it('a server error is retried and stays open', async () => {
    const { relay, next } = await confirmed(500, { error: 'down' });
    expect(next.closed).toBeUndefined();
    expect(next.closeRefused).toBeUndefined();
    await relay.settleAsk(next);
    expect(sent).toHaveLength(2); // the close, and again
  });

  it('a reason from this page’s own state never clears an answer', async () => {
    closingRegistry(['prove-close-v1'], (url) =>
      url.endsWith('/prove-requests') ? respond(200, { id: CLOSE_ID }) : respond(200, { ok: true }),
    );
    const relay = await import('./prove-relay');
    const r = await relay.askToProve({ identity: IDENTITY });
    if ('error' in r) throw new Error(r.error);
    sent = [];
    const next = await relay.checkAnswers(r.ask, [answer(TX)], {
      checkOwnership: () => Promise.resolve({ accepted: false, reason: 'No record key to check against.' }),
      checkAnchor: () => Promise.resolve(true),
    });
    expect(next.refused?.[TX]).toBe('No record key to check against.');
    expect(sent).toEqual([]);
    expect(relay.definiteOnChainFailure('No record key to check against.')).toBe(false);
  });
});
