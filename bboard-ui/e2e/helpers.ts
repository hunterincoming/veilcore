// What every browser test needs: a page that fails on any script error, no real network,
// and (when no real registry is given) a small stand-in registry in the test itself.
// SPDX-License-Identifier: Apache-2.0
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { expect, type Locator, type Page, type Route } from '@playwright/test';

/** The registry the build was made for (e2e:build): a real one, or the stand-in address. */
export const API = (process.env.E2E_API_BASE ?? 'http://registry.e2e.invalid').replace(/\/$/, '');
export const REAL_REGISTRY = !!process.env.E2E_API_BASE;
const SITE = `http://127.0.0.1:${process.env.E2E_PORT ?? 4317}`;

/** Collect script errors; the test fails on any at the end (`expectNoErrors`). */
export const watch = (page: Page): string[] => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(`page error: ${e.message}`));
  page.on('console', (m) => {
    // A refused request (the network is blocked on purpose) is logged by the browser
    // itself; the page's own handling of it is what the tests check.
    if (m.type() === 'error' && !/Failed to load resource|net::ERR_|ERR_FAILED/.test(m.text())) {
      errors.push(`console: ${m.text()}`);
    }
  });
  return errors;
};
export const expectNoErrors = (errors: string[]) => expect(errors, errors.join('\n')).toEqual([]);

/**
 * A record page's Technical details open and laid out: the section has finished opening, and
 * `button` (something inside it) has stayed in one place for a moment. While the section opens,
 * and while panels in it (the record's keys, its date on Midnight) fill in as their data arrives,
 * what is below them moves. A click then can press on the button and let go somewhere else, so
 * no click happens and nothing opens, yet the test's click still reports success.
 *
 * `fold` holds another section that folds open (an Accordion, whose one MUI Collapse is inside
 * it), for a button that sits in it instead of Technical details: a document's "Delete this
 * record", for one. Clicked while it is still opening, the click scrolls the half-open section from inside,
 * the section goes on growing, and the button slides away under the press (14 Dec 2026 trace).
 */
export const untilSettled = async (page: Page, button: Locator, fold?: Locator) => {
  await expect(
    fold
      ? fold.locator('.MuiCollapse-root').and(page.locator('.MuiCollapse-entered'))
      : page.locator('#record-technical-details.MuiCollapse-entered'),
  ).toHaveCount(1);
  await button.scrollIntoViewIfNeeded();
  let last = '';
  await expect
    .poll(
      async () => {
        const now = JSON.stringify(await button.boundingBox());
        const same = now === last;
        last = now;
        return same;
      },
      { intervals: [300] },
    )
    .toBe(true);
};

/** Open a record page's Technical details, and wait until `button` inside it can be clicked (`untilSettled`). */
export const openTechnicalDetails = async (page: Page, button: Locator) => {
  await page.getByRole('button', { name: 'Technical details' }).click();
  await untilSettled(page, button);
};

/**
 * A record's check page folds its checks under "See the checks" (easy-mode review, 19 Nov): open
 * them, as a reader would, before reading a check line. Already open (a failed check opens them by
 * itself) stays open.
 */
export const seeChecks = async (page: Page) => {
  const toggle = page.locator('[data-see-checks]');
  await expect(toggle).toBeVisible();
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
  await expect(page.locator('[data-checks="open"]')).toHaveCount(1);
};

/** The review screen folds what sealing publishes under "What gets published?": open it. */
export const seeWhatsPublished = async (page: Page) => {
  const link = page.locator('[data-what-published]');
  if ((await link.getAttribute('aria-expanded')) !== 'true') await link.click();
};

/**
 * Ask's button: the bubble on a tablet or computer, the first item under the header's "Menu" on
 * a phone (docs/ask-veilcore.md). On a phone the menu is opened first, so the button is on screen.
 */
export const askButton = async (page: Page) => {
  const ask = page.locator('[data-ask-open]');
  await expect(ask).toHaveCount(1);
  if (!(await ask.isVisible()) && (await ask.getAttribute('data-ask-compact')) !== null) {
    await page.locator('[data-site-menu-button]').click();
    await expect(ask).toBeVisible();
  }
  return ask;
};
/** Opens Ask, from the bubble or (on a phone) from the header's "Menu". */
export const clickAsk = async (page: Page) => (await askButton(page)).click();
/** Ask is offered on this page, and can be reached; on a phone the menu is closed again after. */
export const expectAskOffered = async (page: Page) => {
  const ask = await askButton(page);
  await expect(ask).toBeVisible();
  if ((await ask.getAttribute('data-ask-compact')) !== null) {
    await page.keyboard.press('Escape');
    await expect(ask).toBeHidden();
  }
};

/**
 * A number as a value of its own in sent text, never as digits inside a hash, a base64 or hex
 * key or an ID: "11400" matches `"n":11400` or `"11400"`, but not `…c51c1140092cc…`. A raw
 * `not.toContain('11400')` fails whenever a random hash happens to hold those digits.
 */
export const standaloneNumber = (n: string): RegExp =>
  new RegExp(`(?<![0-9A-Za-z+/_.-])${n.replace(/\./g, '\\.')}(?![0-9A-Za-z+/_-]|\\.[0-9])`);

/**
 * A request to the registry as a test should read it: one sent through POST /call
 * (registry-via-body.ts) counts as the method and path it carries in its body.
 */
export const asRegistryRequest = (r: { method(): string; url(): string; postData(): string | null }) => {
  const url = new URL(r.url());
  if (r.method() === 'POST' && url.pathname === '/call') {
    try {
      const inner = JSON.parse(r.postData() ?? '') as { method?: string; path?: string };
      if (typeof inner.path === 'string')
        return { method: (inner.method ?? 'GET').toUpperCase(), path: inner.path.split('?')[0] };
    } catch {
      /* not a /call body: as sent */
    }
  }
  return { method: r.method(), path: url.pathname };
};
/** The new registry features (registry PR 22) the stand-in lists on /health. */
export const REGISTRY_FEATURES = ['license-invites-v1', 'invite-step-token-v1', 'prove-close-v1'];
export type Handler = (route: Route, url: URL, body: unknown) => Promise<void> | void;
export const json = (route: Route, status: number, body: unknown) =>
  route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

/**
 * Nothing leaves the machine except to the site and (if given) the real registry. The
 * Midnight network, the sponsor and fonts are refused, so a test can never spend, send or
 * depend on anything outside. Registry calls go to `handlers` (path → handler) when no real
 * registry is given; anything unhandled answers 404.
 */
export const isolate = async (page: Page, handlers: Record<string, Handler> = {}) => {
  await page.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === SITE) return route.continue();
    if (url.origin === new URL(API).origin) {
      if (REAL_REGISTRY) return route.continue();
      const raw = route.request().postData();
      let body: unknown = undefined;
      try {
        body = raw ? JSON.parse(raw) : undefined;
      } catch {
        body = raw;
      }
      const key = `${route.request().method()} ${url.pathname.replace(/\/PR-[0-9A-F]{32}/, '/:id').replace(/\/VEIL-[0-9A-F]+/, '/:record')}`;
      const h = handlers[key];
      if (h) return h(route, url, body);
      // What a current registry lists: the site asks before it makes a request the checker can
      // close, or an invite whose link works once, and stops when /health can't be read.
      if (key === 'GET /health') return json(route, 200, { ok: true, features: REGISTRY_FEATURES });
      return json(route, 404, { error: 'not in the test registry' });
    }
    return route.abort();
  });
};

// ---- a checked backup before anything is sealed and sent (sealed records round 3, L1) ----
//
// Nothing is sealed and saved on the registry under a vault key until that key is in a backup
// file the app has checked: a record made before then waits in this browser ("Not saved
// yet"), and a lab can't receive a delivery. So every test that saves does what a person
// does: save the backup file, then open it again so the app checks it.

/** The password a test types when the backup step requires one (a lab's file). Practice data only. */
export const E2E_BACKUP_PASSWORD = 'practice backup password';

/**
 * The backup step's password is on by default (22 Nov): a test that saves a file without one
 * switches it off first, as a person choosing no password would. A file holding a lab's
 * signing key has no switch (summit 5b.12): the password is typed instead, and returned.
 */
export const noBackupPassword = async (page: Page): Promise<string | undefined> => {
  // The step is on screen first: a switch looked for before it renders would be missed.
  await page
    .getByRole('button', { name: /Save backup file/ })
    .first()
    .waitFor({ timeout: 90_000 });
  if (await page.locator('[data-backup-password-required]').count()) {
    await page.getByLabel('Password for the backup file').fill(E2E_BACKUP_PASSWORD);
    await page.getByLabel('Type it again').fill(E2E_BACKUP_PASSWORD);
    return E2E_BACKUP_PASSWORD;
  }
  const sw = page.locator('[data-backup-password] input[type="checkbox"]');
  if ((await sw.count()) && (await sw.first().isChecked())) await sw.first().click();
  return undefined;
};

/** On a page showing the backup step: save the file, open it again, and see the check pass. Returns the file. */
export const saveAndCheckBackup = async (page: Page): Promise<string> => {
  const password = await noBackupPassword(page);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: /Save backup file/ }).click();
  const file = await (await download).path();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: /Open my saved copy/ }).click();
  await (await chooser).setFiles(file);
  if (password) {
    await page.getByLabel("The backup's password").fill(password);
    await page.getByRole('button', { name: 'Open it' }).click();
  }
  await expect(page.getByText('It works.')).toBeVisible();
  return file;
};

/** The holder key this page's browser keeps. */
export const holderKeyOf = (page: Page): Promise<string> =>
  page.evaluate(() => localStorage.getItem('veilcore.holder.v1') ?? '');

/** Wait until the real registry holds this record, sealed, for this page's holder. */
export const untilSaved = async (page: Page, recordId: string): Promise<void> => {
  const key = await holderKeyOf(page);
  await expect
    .poll(
      async () => {
        const res = await fetch(`${API}/api/records`, { headers: { 'x-holder-key': key } });
        if (!res.ok) return false;
        const rows = (await res.json()) as { id: string; sealed?: unknown }[];
        return rows.some((r) => r.id === recordId && !!r.sealed);
      },
      { timeout: 30_000 },
    )
    .toBe(true);
};

/**
 * Right after "Do the date stamp later" in the log flow: skip the DNA report, save the backup
 * and check it, and wait until the plant is saved on the registry.
 */
export const backupAfterLogging = async (page: Page, recordId: string): Promise<string> => {
  await page.getByRole('button', { name: /No report yet: skip/ }).click();
  const file = await saveAndCheckBackup(page);
  await untilSaved(page, recordId);
  return file;
};

/**
 * A lab's first code, from the home page's code box: the app makes the lab's vault key and
 * asks for a checked backup before anything is received ("Nothing was received yet"). The
 * lab saves and checks it, then uses the code again. Leaves the page at "Receive it" pressed.
 */
export const receiveWithBackupFirst = async (page: Page, code: string): Promise<string> => {
  const useCode = async () => {
    await page.getByLabel(/Someone sent you a code or link/).fill(code);
    await page.getByRole('button', { name: /^Go$/ }).click();
    await page.getByRole('button', { name: /Receive it/ }).click();
  };
  await useCode();
  await expect(page.getByText(/Save a backup and check it first, then use the code/)).toBeVisible();
  await page.goto('/backup');
  const file = await saveAndCheckBackup(page);
  await page.goto('/records');
  await useCode();
  return file;
};

// ---- sealed records, for tests that write to a real registry themselves ----------------
//
// The registry refuses a record or licence in plain text (sealed records, CONTRACT.md #4-#6).
// A test that seeds one seals it as the browser does (api-store.ts publicPart / privatePart,
// vault.ts sealRow), with node:crypto: AES-256-GCM, a 12-byte IV, the tag after the
// ciphertext, base64url, and the AAD naming the collection, the row and the key id.

/** A vault key: 32 random bytes, base64url, as vault.ts makes one. */
export const newVaultKey = (): string => randomBytes(32).toString('base64url');

/** localStorage's `veilcore.vault.v1` for a browser that holds `key`, already backed up. */
export const vaultStorageValue = (key: string): string => {
  const now = Date.now();
  return JSON.stringify({ key, createdAt: now, sealedAt: now, backedUpAt: now });
};

/** kid = first 16 hex of SHA-256("veilcore:vault-id:v1:" || key bytes). */
export const vaultKid = (key: string): string =>
  createHash('sha256')
    .update(Buffer.concat([Buffer.from('veilcore:vault-id:v1:'), Buffer.from(key, 'base64url')]))
    .digest('hex')
    .slice(0, 16);

// No strainName: a record's name goes inside `sealed` since round 5 (CONTRACT.md #28).
const PUBLIC_FIELDS = [
  'id',
  'profile',
  'recordFingerprint',
  'keyBinding',
  'supersededBy',
  'receivedFrom',
  'receivedFromCommitment',
  'receivedAt',
  'transferId',
  'attestation',
  // The name's salted code (round 6, CONTRACT.md #33): public, nothing without the salt.
  'nameCode',
];

const seal = (kind: 'records' | 'licenses', id: string, value: Record<string, unknown>, key: string) => {
  const kid = vaultKid(key);
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', Buffer.from(key, 'base64url'), iv, { authTagLength: 16 });
  c.setAAD(Buffer.from(`veilcore:sealed:v1\0${kind}\0${id}\0${kid}`));
  const ct = Buffer.concat([c.update(JSON.stringify(value), 'utf8'), c.final(), c.getAuthTag()]);
  return { v: 1, alg: 'A256GCM', kid, iv: iv.toString('base64url'), ct: ct.toString('base64url') };
};

/** A record as PUT /api/records takes it: the public fields beside `sealed`, which holds the rest. */
export const sealedRecordRow = (r: Record<string, unknown> & { id: string }, key: string): Record<string, unknown> => {
  const open: Record<string, unknown> = {};
  const hidden: Record<string, unknown> = {};
  // A lab's copy keeps its proof code in the sealed part only (api-store.ts privatePart).
  const copy = r.copy === true && typeof r.labSignature === 'object' && r.labSignature !== null;
  for (const [k, v] of Object.entries(r)) {
    if (v === undefined) continue;
    if (PUBLIC_FIELDS.includes(k) && !(copy && k === 'recordFingerprint')) open[k] = v;
    else hidden[k] = v;
  }
  const s = r.supersedes as Record<string, unknown> | undefined;
  if (s && typeof s === 'object') {
    open.supersedes = {
      recordId: s.recordId,
      ...(s.changedFields !== undefined ? { changedFields: s.changedFields } : {}),
      ...(s.effectiveAt !== undefined ? { effectiveAt: s.effectiveAt } : {}),
    };
  }
  return { ...open, sealed: seal('records', r.id, hidden, key) };
};

/** A licence as GET /api/licenses answers it: only its id in the clear, the rest sealed (CONTRACT.md #5). */
export const sealedLicenseRow = (l: Record<string, unknown> & { id: string }, key: string): Record<string, unknown> => {
  const { id, ...rest } = l;
  return { id, sealed: seal('licenses', id, rest, key) };
};

// ---- the stand-in registry and sealed rows ------------------------------------------------
//
// The stand-in keeps what the browser sends, as the real registry does: sealed rows it can't
// read. A test that checks what was saved opens them with the vault key it gave the browser,
// as the holder's own browser would (api-store.ts openRow and merged).

/**
 * A browser that already holds `key` in a checked backup (vault.ts), set before the site's
 * scripts run, only if this browser has no vault key yet. The backup step is taken as done,
 * so the browser seals and saves at once (round 3, L1).
 */
export const holdVaultKey = (page: Page, key: string) =>
  page.addInitScript((vault) => {
    if (!localStorage.getItem('veilcore.vault.v1')) localStorage.setItem('veilcore.vault.v1', vault);
  }, vaultStorageValue(key));

/**
 * Why the real registry would refuse this PUT /api/records body (CONTRACT.md #6: never a
 * record in plain text), or null. A stand-in answers 400 with it, as the registry does.
 */
export const plainRowRefusal = (rows: unknown): string | null => {
  if (!Array.isArray(rows)) return 'expected an array of records';
  for (const r of rows as Record<string, unknown>[]) {
    const s = r?.sealed as Record<string, unknown> | undefined;
    if (!s || s.v !== 1 || s.alg !== 'A256GCM') return `${String(r?.id)}: a record must be sealed`;
    if (typeof r.strainName === 'string') return 'strainName belongs inside sealed';
    const extra = Object.keys(r).filter(
      (k) => !PUBLIC_FIELDS.includes(k) && !['sealed', 'rev', 'supersedes'].includes(k),
    );
    if (extra.length) return `${String(r.id)}: ${extra.join(', ')} must be sealed, not sent in the clear`;
  }
  return null;
};

/**
 * A record row as the holder's browser opens it: the sealed part opened with `key` (its AAD
 * naming the row), the public fields over it. Throws for a row that isn't sealed under `key`.
 */
export const openRecordRow = <T extends { id: string }>(row: T, key: string): T & Record<string, unknown> => {
  const open: Record<string, unknown> & { id: string } = { ...(row as unknown as { id: string }) };
  const sealed = open.sealed;
  delete open.sealed;
  delete open.rev;
  const box = sealed as { v: number; alg: string; kid: string; iv: string; ct: string } | undefined;
  if (!box || box.v !== 1 || box.alg !== 'A256GCM') throw new Error(`${open.id} reached the registry unsealed`);
  const kid = vaultKid(key);
  if (box.kid !== kid) throw new Error(`${open.id} is sealed under another vault key`);
  const bytes = Buffer.from(box.ct, 'base64url');
  const d = createDecipheriv('aes-256-gcm', Buffer.from(key, 'base64url'), Buffer.from(box.iv, 'base64url'), {
    authTagLength: 16,
  });
  d.setAAD(Buffer.from(`veilcore:sealed:v1\0records\0${open.id}\0${kid}`));
  d.setAuthTag(bytes.subarray(bytes.length - 16));
  const plain = Buffer.concat([d.update(bytes.subarray(0, bytes.length - 16)), d.final()]).toString('utf8');
  const inner = JSON.parse(plain) as Record<string, unknown>;
  delete inner.rev;
  // The full correction (reason, severity) is sealed; the row has only the pointer.
  const supersedes = inner.supersedes ?? open.supersedes;
  return { ...inner, ...open, ...(supersedes !== undefined ? { supersedes } : {}) } as T & Record<string, unknown>;
};

/** Every row opened (openRecordRow). */
export const openRecordRows = <T extends { id: string }>(rows: T[], key: string) =>
  rows.map((r) => openRecordRow(r, key));

/**
 * On /new, past the first screen ("What do you want to prove?", flow/StartChoice.tsx) to the
 * plant form. A build that offers only plants, or a draft already under way, has no first
 * screen; then this does nothing.
 */
export const startPlant = async (page: Page): Promise<void> => {
  await page.locator('[data-screen-heading]').first().waitFor();
  if (await page.locator('[data-start-choice]').isVisible()) await page.locator('[data-start="plant"]').click();
};

/**
 * On a record's page whose next step is "Show someone" (it leads until a link is made, #431): make
 * the link as offered and come back, so the page moves on to the step after it.
 */
export const makeFirstLink = async (page: Page): Promise<void> => {
  await page.locator('[data-next-step]').getByRole('button', { name: 'Show someone' }).click();
  await page.getByRole('button', { name: 'Get the link' }).click();
  await expect(page.getByLabel('The link', { exact: true })).toBeVisible();
  await page
    .getByRole('button', { name: /^Back to the (plant|animal|strain)$/ })
    .first()
    .click();
};
