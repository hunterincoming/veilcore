// For tests: VeilCore's registry as far as the sealed-records tests need it, in memory, with
// the rules of the real one that matter to them (CONTRACT.md):
//   - rows are kept per holder key; a PUT is refused for a plain-text row, and for a row
//     sealed with another vault key than the holder's rows already use;
//   - an id another holder owns is not written (notWritten);
//   - a proof code stays with the first holder who stored it: another holder's row or dating row
//     carrying it in the clear is refused ("already registered by another holder");
//   - a claim leaves only a stub for the claimant and returns the sealed offer byte for byte;
//     a second claim is refused; GET /transfers/:id/offer answers only the claimant;
//   - `toHandle` must be a tag (64 lowercase hex);
//   - every request is kept, so a test can look for anything that shouldn't be in one.
// A test can make it misbehave: answer a GET with 429, list grants nobody made, send an
// older copy of a row, drop the sealed offer from a claim, refuse a row by id, or lose the
// answer to a request it carried out (`fault`).
//
// Round 3 adds what the third attack review's proofs used from the real registry: agreements
// saved before sealing (putLegacyLicense), the purge's emptied rows (purge), a delivery made
// before offers were sealed (an offer with no sealedOffer: the claim answers offerPlain while
// its source is plain text, and GET /transfers/:id/offer answers 409 once the source is sealed).
//
// Round 5 (CONTRACT.md #28, #29): a PUT with a record name in the clear is refused whole, as
// the real registry does ("strainName belongs inside sealed"); a claim's stub carries no
// name; a grant whose values carry a saved DNA report's plain value is refused; the purge
// drops the clear name of a holder whose app seals names.
//
// The whole-set read carries Express's weak ETag and answers 304 to a read that sends it back.
// SPDX-License-Identifier: Apache-2.0

import { createHash } from 'node:crypto';

export type Row = Record<string, unknown> & { id: string };
type Grant = { show: string[]; forFingerprint: string | null; values: unknown };
type Transfer = {
  id: string;
  from: string;
  body: Record<string, unknown>;
  claimCode: string;
  claimedBy?: string;
  createdAt: number;
  /** The sample details as stored (CONTRACT.md #27): each side a sealed box, unread here. */
  sample?: unknown;
  arrival?: unknown;
  receiptAttestationId?: string;
};

/** Express's default ETag for a body (the `etag` package, weak). */
const expressWeakEtag = (body: string): string =>
  `W/"${Buffer.byteLength(body, 'utf8').toString(16)}-${createHash('sha1').update(body, 'utf8').digest('base64').slice(0, 27)}"`;

export type Sent = { method: string; url: string; headers: string; body: string };

const json = (v: unknown, status = 200, headers: Record<string, string> = {}) =>
  Promise.resolve(
    new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json', ...headers } }),
  );

export const fakeRegistry = () => {
  const records = new Map<string, Row & { holder: string }>();
  /** Ids their holder deleted: refused afterwards with code "deleted". */
  const deleted = new Set<string>();
  /** A deleted record's proof code, as /verify answers it for the tombstone. */
  const deletedFp = new Map<string, string>();
  const licenses = new Map<string, Row & { holder: string }>();
  const grants = new Map<string, Grant & { holder: string }>();
  const transfers = new Map<string, Transfer>();
  /** Each proof code ever stored in the clear, with the holder who stored it first (the registry's fingerprint_holders). */
  const firstHolder = new Map<string, string>();
  const HELD_ELSEWHERE = 'this fingerprint is already registered by another holder';
  const heldElsewhere = (fp: unknown, holder: string): boolean =>
    typeof fp === 'string' && firstHolder.has(fp) && firstHolder.get(fp) !== holder;
  const sent: Sent[] = [];
  const graph = new Map<string, string[]>();
  const misbehave = {
    /** Answer this many whole-set GETs of /api/records with 429. */
    refuseGets: 0,
    /** Grants to list that nobody made, by holder key. */
    inventedGrants: [] as { holder: string; recordId: string; show: string[] }[],
    /** Leave the sealed offer out of claims (and of GET /transfers/:id/offer), and send this instead. */
    offerPlainInstead: null as Record<string, unknown> | null,
    /** Extra fields put on every /transfers/sent row. */
    sentExtra: {} as Record<string, unknown>,
    /** Answer this many whole-set GETs of /api/licenses with 429. */
    refuseLicenseGets: 0,
    /** Ids a PUT rejects (as the real registry rejects a row it won't take). */
    rejectIds: new Set<string>(),
    /**
     * Take a record or agreement whatever its `rev`, as the registry did before round 3 (L2)
     * and round 4 (F1). By default this one refuses an older copy as the real one does: a
     * public `rev` below the one it holds, or none once it holds one, is refused by id with
     * code "older-copy".
     */
    ignoreRev: false,
    /**
     * Called before each request is carried out. Returning 'lose' carries it out and then
     * throws, as a connection lost before the answer arrives does; 'fail' throws without
     * carrying it out; a Response is answered instead.
     */
    fault: null as ((method: string, path: string, body: string) => 'lose' | 'fail' | Response | undefined) | null,
    /**
     * A record is corrected once, as the registry refuses it (veilcore-api corrections.js, a
     * unique index per holder and corrected record): a second correction of a record this
     * holder holds a correction of is refused by id with code "already-corrected", and so is a
     * row in the same save marked `supersededBy` that refused correction.
     */
    oneCorrection: false,
    /**
     * A correction is permanent, so the link to it is too (veilcore-api PR #8): a row that drops
     * or changes a record's `supersededBy` this registry holds is refused by id with code
     * "supersededby-locked" (checked before "already-corrected": a second device re-linking a
     * record to its own correction gets this for the record, and that for the correction).
     */
    lockSupersededBy: false,
    /**
     * A correction and its record's link are kept together or not at all (veilcore-api PR #8):
     * a correction whose record, in the same save and pointing to it, is refused isn't stored,
     * and is refused by id with code "record-refused".
     */
    pairCorrections: false,
  };
  let n = 0;

  const table = (path: string) => (path.startsWith('/api/licenses') ? licenses : records);
  /** What a pre-sealing claim passed on from a plain-text source. */
  const plainOffer = (src: Row, body: Record<string, unknown>) => ({
    strainName: src.strainName,
    bredBy: src.bredBy,
    dateCreated: src.dateCreated,
    ...(src.profile ? { profile: src.profile } : {}),
    ...(typeof body.quantity === 'string' ? { quantity: body.quantity } : {}),
    ...(typeof body.note === 'string' ? { note: body.note } : {}),
  });
  const strip = (r: Row & { holder: string }): Row => {
    const { holder: _h, ...rest } = r;
    void _h;
    return rest;
  };
  const kidOf = (holder: string): string | null => {
    for (const t of [records, licenses])
      for (const r of t.values()) {
        const s = r.sealed as { kid?: string } | undefined;
        if (r.holder === holder && s?.kid) return s.kid;
      }
    return null;
  };

  const fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const method = (init?.method ?? 'GET').toUpperCase();
    const body = typeof init?.body === 'string' ? init.body : '';
    const f = misbehave.fault?.(method, new URL(url).pathname, body);
    if (f === 'fail') throw new TypeError('fetch failed');
    if (f instanceof Response) return f;
    const res = await carry(url, method, body, init);
    if (f === 'lose') throw new TypeError('fetch failed');
    return res;
  };

  const carry = (url: string, method: string, body: string, init?: RequestInit): Promise<Response> => {
    const headers = (init?.headers ?? {}) as Record<string, string>;
    sent.push({ method, url, headers: JSON.stringify(headers), body });
    const holder = headers['x-holder-key'] ?? '';
    const path = new URL(url).pathname;

    // Dating first (CONTRACT.md #38): a proof code alone, before the locked copy.
    if (path === '/api/records/dating' && method === 'PUT') {
      const dated: string[] = [];
      const rejected: { id: string; reason: string; code?: string }[] = [];
      const notWritten: string[] = [];
      for (const r of JSON.parse(body) as Row[]) {
        if (deleted.has(r.id)) {
          rejected.push({
            id: r.id,
            reason: 'this record was deleted by its holder; it can’t be saved again',
            code: 'deleted',
          });
          continue;
        }
        const extra = Object.keys(r).filter((k) => !['id', 'recordFingerprint', 'keyBinding'].includes(k));
        if (extra.length || typeof r.recordFingerprint !== 'string' || !/^[0-9a-f]{64}$/.test(r.recordFingerprint)) {
          rejected.push({ id: r.id, reason: `${extra.join(', ') || 'recordFingerprint'} is not part of a dating row` });
          continue;
        }
        const have = records.get(r.id);
        // The real registry's order: the id's holder first, then the proof code's.
        if (have && have.holder !== holder) notWritten.push(r.id);
        else if (have)
          if (have.recordFingerprint === r.recordFingerprint) dated.push(r.id);
          else rejected.push({ id: r.id, reason: 'this id was dated with a different proof code' });
        else if (heldElsewhere(r.recordFingerprint, holder)) rejected.push({ id: r.id, reason: HELD_ELSEWHERE });
        else {
          records.set(r.id, {
            id: r.id,
            recordFingerprint: r.recordFingerprint,
            ...(typeof r.keyBinding === 'string' ? { keyBinding: r.keyBinding } : {}),
            bodyPending: true,
            holder,
          });
          if (!firstHolder.has(r.recordFingerprint)) firstHolder.set(r.recordFingerprint, holder);
          dated.push(r.id);
        }
      }
      return json({ ok: rejected.length === 0 && notWritten.length === 0, dated, rejected, notWritten });
    }

    if (path === '/api/records' || path === '/api/licenses') {
      const t = table(path);
      if (method === 'PUT') {
        if (path === '/api/records' && (JSON.parse(body) as Row[]).some((r) => typeof r.strainName === 'string'))
          return json({ error: 'strainName belongs inside sealed' }, 400);
        const kid = kidOf(holder);
        const rejected: ({ id: string; reason: string } & Record<string, unknown>)[] = [];
        const notWritten: string[] = [];
        const items = JSON.parse(body) as Row[];
        const theirKid = items.map((r) => (r.sealed as { kid?: string } | undefined)?.kid).find(Boolean);
        const correctionOf = (r: Row) => (r.supersedes as { recordId?: string } | undefined)?.recordId;
        /** Which correction link of this row newly names a deleted id (one already held stays). */
        const linkToDeleted = (r: Row, held: Row | undefined): 'supersedes' | 'supersededBy' | undefined => {
          if (
            typeof r.supersededBy === 'string' &&
            deleted.has(r.supersededBy) &&
            held?.supersededBy !== r.supersededBy
          )
            return 'supersededBy';
          const of = correctionOf(r);
          if (of && deleted.has(of) && (held ? correctionOf(held) : undefined) !== of) return 'supersedes';
          return undefined;
        };
        /** Second corrections in this save: id → the record and the correction held already. */
        const second = new Map<string, { recordId: string; correctionId: string }>();
        if (misbehave.oneCorrection && path === '/api/records')
          for (const r of items) {
            const of = correctionOf(r);
            if (!of) continue;
            const held = [...records.values()].find(
              (x) => x.holder === holder && x.id !== r.id && correctionOf(x) === of,
            );
            if (held) second.set(r.id, { recordId: of, correctionId: held.id });
          }
        const alreadyCorrected = (id: string, c: { recordId: string; correctionId: string }) => ({
          id,
          reason: `already corrected: record ${c.recordId} already has a correction here (${c.correctionId}). A record is corrected once, so correct ${c.correctionId} instead; nothing was changed`,
          code: 'already-corrected',
          status: 409,
          ...c,
        });
        /** Rows to store, written once every row of the save is decided. */
        const writes = new Map<string, Row & { holder: string }>();
        for (const r of items) {
          const refusedCorrection =
            second.get(r.id) ?? (typeof r.supersededBy === 'string' ? second.get(r.supersededBy) : undefined);
          const s = r.sealed as { kid?: string } | undefined;
          const heldRev = typeof t.get(r.id)?.rev === 'number' ? (t.get(r.id)!.rev as number) : null;
          const rev = typeof r.rev === 'number' && Number.isSafeInteger(r.rev) ? r.rev : null;
          const dating = path === '/api/records' ? t.get(r.id) : undefined;
          if (path === '/api/records' && deleted.has(r.id))
            rejected.push({
              id: r.id,
              reason: 'this record was deleted by its holder; it can’t be saved again',
              code: 'deleted',
            });
          // A correction link newly naming a deleted id: the row is live, only the link is refused.
          else if (path === '/api/records' && linkToDeleted(r, t.get(r.id)))
            rejected.push({
              id: r.id,
              reason: `${linkToDeleted(r, t.get(r.id))} names a record that was deleted by its holder; nothing was changed`,
              code: 'links-deleted',
              field: linkToDeleted(r, t.get(r.id)),
            });
          else if (misbehave.rejectIds.has(r.id)) rejected.push({ id: r.id, reason: 'refused for this test' });
          // As the real registry plans a save: the proof code's first holder before the dated proof code and the rev.
          else if (path === '/api/records' && heldElsewhere(r.recordFingerprint, holder))
            rejected.push({ id: r.id, reason: HELD_ELSEWHERE });
          else if (
            dating?.bodyPending === true &&
            dating.holder === holder &&
            dating.recordFingerprint !== r.recordFingerprint
          )
            rejected.push({ id: r.id, reason: 'this id was dated with a different proof code' });
          else if (
            // Records (round 3, L2) and, since round 4 (F1, license-rev-v1), agreements.
            !misbehave.ignoreRev &&
            heldRev !== null &&
            t.get(r.id)!.holder === holder &&
            (rev === null ||
              rev < heldRev ||
              // The same rev only as the very same box (one request sent twice).
              (rev === heldRev &&
                JSON.stringify((t.get(r.id)!.sealed as { iv?: string; ct?: string } | undefined) ?? null) !==
                  JSON.stringify(s ?? null)))
          )
            rejected.push({
              id: r.id,
              reason: `older copy: this registry holds rev ${heldRev} of this ${path === '/api/records' ? 'record' : 'license'} and this save is ${rev === null ? 'without a rev' : `rev ${rev}`}; nothing was changed`,
              code: 'older-copy',
              status: 409,
              storedRev: heldRev,
            });
          // After the rev check, as the registry plans a save: a stale copy is "older-copy" first.
          else if (
            misbehave.lockSupersededBy &&
            path === '/api/records' &&
            typeof t.get(r.id)?.supersededBy === 'string' &&
            t.get(r.id)!.holder === holder &&
            // A link to a correction since deleted may go (the registry's exception).
            t.has(String(t.get(r.id)!.supersededBy)) &&
            t.get(r.id)!.supersededBy !== r.supersededBy
          )
            rejected.push({
              id: r.id,
              reason: `this record's correction is ${String(t.get(r.id)!.supersededBy)}, and a correction is permanent; nothing was changed`,
              code: 'supersededby-locked',
              status: 409,
            });
          else if (refusedCorrection) rejected.push(alreadyCorrected(r.id, refusedCorrection));
          else if (!s) rejected.push({ id: r.id, reason: 'new rows must be sealed' });
          else if ((kid ?? theirKid) !== s.kid)
            rejected.push({ id: r.id, reason: "sealed with a different vault key than this holder's other records" });
          else if (t.has(r.id) && t.get(r.id)!.holder !== holder) notWritten.push(r.id);
          else {
            // The registry keeps what it wrote itself (CONTRACT.md #16).
            const kept = t.get(r.id);
            const { attestation: _a, ...clientRow } = r;
            void _a;
            writes.set(r.id, {
              ...clientRow,
              ...(kept?.attestation ? { attestation: kept.attestation } : {}),
              ...(kept?.receivedFrom ? { receivedFrom: kept.receivedFrom } : {}),
              holder,
            });
          }
        }
        // A correction and its record's link in one save are kept together or not at all: a
        // correction whose record (in this save, pointing to it) was refused isn't stored.
        if (misbehave.pairCorrections && path === '/api/records') {
          const refusedIds = new Set(rejected.map((x) => x.id));
          for (const r of items) {
            const of = correctionOf(r);
            if (!of || !writes.has(r.id) || !refusedIds.has(of)) continue;
            const original = items.find((x) => x.id === of);
            if (original?.supersededBy !== r.id) continue;
            writes.delete(r.id);
            rejected.push({
              id: r.id,
              reason: `record ${of} was refused in this save, so its correction wasn't stored either; nothing was changed`,
              code: 'record-refused',
              status: 409,
              recordId: of,
            });
          }
        }
        for (const [id, row] of writes) {
          t.set(id, row);
          const fp = path === '/api/records' ? row.recordFingerprint : undefined;
          if (typeof fp === 'string' && !firstHolder.has(fp)) firstHolder.set(fp, row.holder);
        }
        return json({ ok: rejected.length === 0, rejected, notWritten });
      }
      if (method === 'DELETE') {
        const ids = (JSON.parse(body) as { ids: string[] }).ids;
        const refused: { id: string; code: string; reason: string }[] = [];
        const correctionOfId = (id: string) => (t.get(id)?.supersedes as { recordId?: string } | undefined)?.recordId;
        // As the registry: a record a live correction still corrects is refused unless both go.
        const removable = ids.filter((id) => {
          if (path !== '/api/records' || t.get(id)?.holder !== holder) return true;
          const live = [...t.values()].some(
            (x) => x.holder === holder && correctionOfId(String(x.id)) === id && !ids.includes(String(x.id)),
          );
          if (live) refused.push({ id, code: 'linked', reason: 'a correction of this record still exists' });
          return !live;
        });
        const removed = removable.filter((id) => {
          const of = correctionOfId(id);
          const fp = t.get(id)?.recordFingerprint;
          if (!(t.get(id)?.holder === holder && t.delete(id))) return false;
          if (path === '/api/records' && typeof fp === 'string') deletedFp.set(id, fp);
          // Deleting a correction takes the corrected record's link to it.
          const orig = of ? t.get(of) : undefined;
          if (orig && orig.supersededBy === id) {
            const { supersededBy: _l, ...rest } = orig;
            void _l;
            t.set(of!, rest);
          }
          return true;
        });
        // Records stay deleted, as the registry's tombstones keep them (veilcore-api tombstones.js).
        if (path === '/api/records') for (const id of removed) deleted.add(id);
        return json({ ok: removed.length === ids.length, removed, ...(refused.length ? { refused } : {}) });
      }
      if (path === '/api/records' && misbehave.refuseGets > 0) {
        misbehave.refuseGets--;
        return json({ error: 'whole-set reads are limited' }, 429);
      }
      if (path === '/api/licenses' && misbehave.refuseLicenseGets > 0) {
        misbehave.refuseLicenseGets--;
        return json({ error: 'whole-set reads are limited' }, 429);
      }
      // As the real registry (Express): a weak ETag on the whole-set answer, and 304 with no
      // body when the read sends the same tag back (api-store.ts weakEtagOf).
      const text = JSON.stringify([...t.values()].filter((r) => r.holder === holder).map(strip));
      const tag = expressWeakEtag(text);
      if (headers['If-None-Match'] === tag)
        return Promise.resolve(new Response(null, { status: 304, headers: { ETag: tag } }));
      return Promise.resolve(
        new Response(text, { status: 200, headers: { 'content-type': 'application/json', ETag: tag } }),
      );
    }

    const grant = /^\/api\/records\/([^/]+)\/disclosure$/.exec(path);
    if (grant && method === 'PUT') {
      const g = JSON.parse(body) as Grant;
      const v = (g.values ?? {}) as Record<string, unknown>;
      for (const k of ['dnaFileSha256', 'dnaFingerprint'])
        if (k in v)
          return json(
            {
              error: `values.${k} is no longer published: send dnaPairBinding, the report's SHA-256 bound with the record's pairing salt`,
            },
            400,
          );
      grants.set(decodeURIComponent(grant[1]), { ...g, holder });
      return json({ recordId: grant[1], show: g.show, updatedAt: '2026-10-16T00:00:00.000Z' });
    }
    if (grant && method === 'GET') {
      const g = grants.get(decodeURIComponent(grant[1]));
      return json({
        recordId: grant[1],
        show: g?.show ?? [],
        forFingerprint: g?.forFingerprint ?? null,
        values: g?.values ?? null,
      });
    }
    if (path === '/api/disclosures') {
      return json([
        ...[...grants]
          .filter(([, g]) => g.holder === holder)
          .map(([recordId, g]) => ({ recordId, show: g.show, forFingerprint: g.forFingerprint, values: g.values })),
        ...misbehave.inventedGrants
          .filter((g) => g.holder === holder)
          .map((g) => ({ recordId: g.recordId, show: g.show, forFingerprint: null, values: null })),
      ]);
    }

    if (path === '/transfers' && method === 'POST') {
      const b = JSON.parse(body) as Record<string, unknown>;
      if (typeof b.toHandle !== 'string' || !/^[0-9a-f]{64}$/.test(b.toHandle))
        return json({ error: 'toHandle is a tag, not a name' }, 400);
      const src = records.get(String(b.sourceRecord));
      if (!src || src.holder !== holder) return json({ error: 'no such record under this holder key' }, 404);
      if (src.sealed && !b.sealedOffer)
        return json({ error: "a sealed record is offered with sealedOffer: the offer's details" }, 400);
      const id = `TR-${(++n).toString(16).toUpperCase().padStart(8, '0')}`;
      const claimCode = `${'c'.repeat(31)}${n % 10}`;
      transfers.set(id, { id, from: holder, body: b, claimCode, createdAt: Date.now() });
      return json({ transferId: id, sourceRecord: src.id, claimCode });
    }
    const claim = /^\/transfers\/([^/]+)\/claim$/.exec(path);
    if (claim && method === 'POST') {
      const t = transfers.get(claim[1]);
      if (!t) return json({ error: 'no such transfer' }, 404);
      if (t.claimedBy) return json({ error: 'this transfer has already been claimed' }, 409);
      const src = records.get(String(t.body.sourceRecord))!;
      // A delivery made before offers were sealed: the registry passes on the source's fields
      // while it can read them, and can't once the source is sealed (CONTRACT.md #8).
      if (!t.body.sealedOffer && src.sealed) return json({ error: 'ask the sender for a new code' }, 409);
      t.claimedBy = holder;
      const stubId = `VEIL-R${claim[1].slice(3)}`;
      records.set(stubId, {
        id: stubId,
        ...(src.sealed ? {} : { strainName: src.strainName }),
        ...(src.profile ? { profile: src.profile } : {}),
        receivedFrom: src.id,
        receivedFromCommitment: src.recordFingerprint,
        receivedAt: Date.UTC(2026, 9, 16),
        transferId: claim[1],
        holder,
      });
      src.attestation = { type: 'receipt-confirmed', transferId: claim[1], attestedAt: Date.UTC(2026, 9, 16) };
      return json({
        recordId: stubId,
        descendedFrom: src.id,
        parentCommitment: src.recordFingerprint,
        ...(misbehave.offerPlainInstead
          ? { offerPlain: misbehave.offerPlainInstead }
          : t.body.sealedOffer
            ? { offerSealed: t.body.sealedOffer }
            : { offerPlain: plainOffer(src, t.body) }),
        ...(!t.body.sealedOffer && typeof t.body.note === 'string' ? { note: t.body.note } : {}),
        sample: t.sample ?? {},
      });
    }
    // A delivery's sample details (CONTRACT.md #27): on a sealed offer each side is a box,
    // stored and served unread; the sender writes the sample before the claim, whoever
    // received it writes the arrival after.
    const custody = /^\/transfers\/([^/]+)\/custody$/.exec(path);
    if (custody) {
      const t = transfers.get(custody[1]);
      if (!t) return json({ error: 'no such transfer' }, 404);
      const isBox = (v: unknown) =>
        typeof v === 'object' && v !== null && ['v', 'alg', 'kid', 'iv', 'ct'].every((k) => k in v);
      if (method === 'POST') {
        const b = JSON.parse(body) as { sample?: unknown; arrival?: unknown };
        if (b.sample !== undefined) {
          if (t.from !== holder)
            return json({ error: 'only whoever made this lab code can write the sample details' }, 403);
          if (t.claimedBy) return json({ error: 'the lab has already received this sample' }, 409);
          if (t.body.sealedOffer && !isBox(b.sample)) return json({ error: 'sample details are sealed here' }, 400);
          t.sample = b.sample;
        } else {
          if (t.claimedBy !== holder)
            return json({ error: 'only whoever received this delivery can write how it arrived' }, 403);
          if (t.body.sealedOffer && !isBox(b.arrival)) return json({ error: 'arrival details are sealed here' }, 400);
          t.arrival = b.arrival;
        }
        return json({ transferId: t.id, sample: t.sample ?? {}, arrival: t.arrival ?? {} });
      }
      if (t.from !== holder && t.claimedBy !== holder) return json({ error: 'not a party to this delivery' }, 403);
      return json({
        transferId: t.id,
        sample: t.sample ?? {},
        arrival: t.arrival ?? {},
        ...(t.receiptAttestationId ? { receiptAttestationId: t.receiptAttestationId } : {}),
      });
    }
    const offer = /^\/transfers\/([^/]+)\/offer$/.exec(path);
    if (offer && method === 'GET') {
      const t = transfers.get(offer[1]);
      if (!t || t.claimedBy !== holder) return json({ error: 'no such delivery' }, 404);
      const src = records.get(String(t.body.sourceRecord));
      if (!t.body.sealedOffer && !misbehave.offerPlainInstead) {
        if (!src || src.sealed) return json({ error: 'ask the sender for a new code' }, 409);
        return json({ transferId: t.id, offerPlain: plainOffer(src, t.body) });
      }
      return json({
        transferId: t.id,
        ...(misbehave.offerPlainInstead
          ? { offerPlain: misbehave.offerPlainInstead }
          : { offerSealed: t.body.sealedOffer }),
      });
    }
    if (path === '/transfers/sent') {
      return json({
        transfers: [...transfers.values()]
          .filter((t) => t.from === holder)
          .map((t) => ({
            id: t.id,
            source_record: t.body.sourceRecord,
            to_handle: t.body.toHandle,
            created_at: t.createdAt,
            ...(t.claimedBy ? { claimed_at: Date.UTC(2026, 9, 16) } : {}),
            ...(t.sample ? { sample_custody: t.sample } : {}),
            ...(t.arrival ? { arrival_custody: t.arrival } : {}),
            ...(t.receiptAttestationId ? { receipt_attestation_id: t.receiptAttestationId } : {}),
            ...misbehave.sentExtra,
          })),
      });
    }
    const anc = /^\/lineage\/ancestors\/([^/]+)$/.exec(path);
    if (anc) return json({ ancestors: graph.get(decodeURIComponent(anc[1])) ?? [] });
    if (path === '/lineage/verify' && method === 'POST') return json({ ok: true, generationsChecked: 1 });
    // Royalty obligations (round 3, P5): kept per record, under the beneficiary id sent; the
    // open listing is gone, as on the real registry.
    if (path === '/lineage/obligations' && method === 'POST') {
      const b = JSON.parse(body) as { beneficiary?: unknown };
      if (b.beneficiary !== undefined && (typeof b.beneficiary !== 'string' || !/^[0-9a-f]{64}$/.test(b.beneficiary)))
        return json({ error: 'beneficiary must be 64 lowercase hexadecimal characters' }, 400);
      return json({ status: 'open', root: '00'.repeat(32), beneficiary: b.beneficiary ?? null });
    }
    if (path === '/lineage/obligations' && method === 'GET')
      return json({ error: 'the listing of all obligations is no longer published' }, 410);
    // /verify for a deleted id: said as deleted by its holder, with its proof code (tombstones.js).
    if (method === 'GET' && path.startsWith('/verify/')) {
      const id = decodeURIComponent(path.slice('/verify/'.length));
      if (deleted.has(id))
        return json(
          {
            found: false,
            deleted: true,
            deletedBy: 'record-holder',
            ...(deletedFp.has(id) ? { recordFingerprint: deletedFp.get(id) } : {}),
            anchored: false,
          },
          404,
        );
    }
    return json({ error: `no route ${method} ${path}` }, 404);
  };

  return {
    fetch,
    records,
    licenses,
    grants,
    transfers,
    sent,
    graph,
    misbehave,
    /** A holder's stored record rows, as the registry holds them. */
    rowsOf: (holder: string): Row[] => [...records.values()].filter((r) => r.holder === holder).map(strip),
    /** Put a row in as an older registry stored it (plain text, before sealing). */
    putLegacy: (holder: string, row: Row) => void records.set(row.id, { ...row, holder }),
    putGrant: (holder: string, recordId: string, show: string[]) =>
      void grants.set(recordId, { show, forFingerprint: null, values: null, holder }),
    /** An agreement as an older registry stored it (plain text). */
    putLegacyLicense: (holder: string, row: Row) => void licenses.set(row.id, { ...row, holder }),
    /** A lab's receipt tied to a delivery, as POST /transfers/:id/receipt stores it. */
    setReceipt: (transferId: string, attestationId: string) => {
      const t = transfers.get(transferId);
      if (t) t.receiptAttestationId = attestationId;
    },
    /** A delivery made before offers were sealed, as the old site made it. */
    putLegacyTransfer: (holder: string, sourceRecord: string, extra: Record<string, unknown> = {}) => {
      const id = `TR-${(++n).toString(16).toUpperCase().padStart(8, '0')}`;
      const claimCode = `${'d'.repeat(31)}${n % 10}`;
      transfers.set(id, { id, from: holder, body: { sourceRecord, ...extra }, claimCode, createdAt: Date.now() });
      return { transferId: id, claimCode };
    },
    /**
     * The purge's two-flag run (scripts/purge-plaintext.mjs): every plain row of this holder
     * keeps only its public fields and `contentsRemoved`; agreements keep only their id.
     */
    purge: (holder: string) => {
      const sealsNames = [...records.values()].some((r) => r.holder === holder && r.sealed && !('strainName' in r));
      for (const [id, r] of records)
        if (r.holder === holder && !r.sealed)
          records.set(id, {
            id,
            ...(sealsNames ? {} : { strainName: r.strainName }),
            ...(r.recordFingerprint ? { recordFingerprint: r.recordFingerprint } : {}),
            contentsRemoved: true,
            holder,
          });
      for (const [id, r] of licenses)
        if (r.holder === holder && !r.sealed) licenses.set(id, { id, contentsRemoved: true, holder });
    },
  };
};

export type FakeRegistry = ReturnType<typeof fakeRegistry>;
