// VeilCore evidence bundle: the checks verify.html runs (docs/evidence-bundle.md).
//
// Plain browser JavaScript with no imports and no network. It is copied into verify.html
// as it is (minus its last line, the one `export`), right after the canonicalisation code
// of the published SDK (veilcore-records, dist/canonical.js, also copied in as it is), which
// defines `canonicalise`. SHA-256 and Ed25519 come from the browser's own WebCrypto.
//
// The same checks the site and the registry make, written out again here so the page
// needs nothing from VeilCore (the site's commitment.ts, key-binding.ts, proofs.ts; the
// SDK's batch.js and signing.js; the registry's conformance.mjs). The site's tests run
// these against the site's own code for many records (bboard-ui/src/veilcore/evidence/
// verify-page.test.ts), so the two can't drift apart unnoticed.
//
// Every check is a verifier: anything malformed is a failed check with a reason, never a
// thrown error.
// SPDX-License-Identifier: Apache-2.0
/* global canonicalise */
var VeilcoreVerify = (function () {
  'use strict';

  var HEX64 = /^[0-9a-f]{64}$/;
  /** SPEC 5.4: a path deeper than 64 is refused, not folded. */
  var MAX_DEPTH = 64;
  var enc = new TextEncoder();

  function isHex64(v) {
    return typeof v === 'string' && HEX64.test(v);
  }
  /**
   * A registry batch id: B-, the UTC day sealed (YYYYMMDD), -, four uppercase hex characters, the
   * one form the registry makes (the site's veilcore/batch-id-rule.ts; its tests check the two
   * match). Anything else is junk, shown as not given and never printed: a broken registry or an
   * edited file could put a sentence there.
   */
  var BATCH_ID = /^B-[0-9]{8}-[0-9A-F]{4}$/;
  function batchIdOf(v) {
    return typeof v === 'string' && BATCH_ID.test(v) ? v : null;
  }
  /**
   * Text from the registry or a file, on one line: control and format characters (line breaks,
   * tabs, direction marks such as U+202E that show the text after them reversed, zero-width
   * characters) and line or paragraph separators become spaces. README.txt, the examiner summary,
   * the declaration (the site's evidence/words.ts oneLine) and verify.html's own plain do the same.
   */
  function plain(v) {
    return String(v).replace(/[\p{Cc}\p{Cf}\u2028\u2029]+/gu, ' ').replace(/ {2,}/g, ' ').trim();
  }
  function plainOrNull(v) {
    return typeof v === 'string' ? plain(v) : null;
  }
  function isObject(v) {
    return typeof v === 'object' && v !== null && !Array.isArray(v);
  }
  function messageOf(e) {
    return e && typeof e.message === 'string' ? e.message : String(e);
  }
  function hexToBytes(hex) {
    var out = new Uint8Array(hex.length / 2);
    for (var i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(2 * i, 2 * i + 2), 16);
    return out;
  }
  function toHex(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16);
    return s;
  }
  function subtle() {
    if (!globalThis.crypto || !globalThis.crypto.subtle) {
      throw new Error('this browser has no WebCrypto here; open the file in a current Chrome or Firefox');
    }
    return globalThis.crypto.subtle;
  }
  async function sha256Hex(bytes) {
    return toHex(new Uint8Array(await subtle().digest('SHA-256', bytes)));
  }
  function sha256Text(text) {
    return sha256Hex(enc.encode(text));
  }

  /** H(tag, a, b, ...) of SPEC 3.6.1 and 3.7: SHA-256 over the tag padded to 32 bytes and each 32-byte piece. */
  async function tagged(tag, hexParts) {
    var t = enc.encode(tag);
    if (t.length > 32) throw new Error('tag too long');
    var all = new Uint8Array(32 * (hexParts.length + 1));
    all.set(t);
    for (var i = 0; i < hexParts.length; i++) {
      if (!isHex64(hexParts[i])) throw new Error('every piece is 64 lowercase hex characters');
      all.set(hexToBytes(hexParts[i]), 32 * (i + 1));
    }
    return sha256Hex(all);
  }

  // ---- 1. the record's proof code ---------------------------------------------------

  /**
   * Recompute the fingerprint from the sealed fields. A record that names its key (it has
   * keyBinding) folds it in at the top, SPEC 3.6.1: H(keyrecord, keyBinding, contentHash).
   * Any other record: the content hash, SHA-256 of the canonical fields (SPEC 4.4). A record
   * that carries a field set (fieldSchema and fieldSetRoot, both or neither: a certificate's
   * numbers sealed with a document, SPEC 4.5 and 11.11) has the field-set commitment as its
   * content hash: H(frecord, fieldSetRoot, SHA-256 of the canonical fields).
   */
  async function fingerprintOf(fields) {
    if (!isObject(fields)) throw new Error('the sealed fields are not a JSON object');
    var canonical = canonicalise(fields);
    var contentHash = await sha256Text(canonical);
    if (fields.fieldSchema !== undefined || fields.fieldSetRoot !== undefined) {
      if (!isHex64(fields.fieldSchema) || !isHex64(fields.fieldSetRoot)) {
        throw new Error('fieldSchema and fieldSetRoot come together, each 64 lowercase hex characters');
      }
      contentHash = await tagged('veilcore:v1:frecord', [fields.fieldSetRoot, contentHash]);
    }
    if (fields.keyBinding !== undefined) {
      if (!isHex64(fields.keyBinding)) throw new Error('keyBinding is not 64 lowercase hex characters');
      return {
        form: 'key-bound',
        canonical: canonical,
        contentHash: contentHash,
        fingerprint: await tagged('veilcore:v1:keyrecord', [fields.keyBinding, contentHash]),
      };
    }
    return { form: 'content', canonical: canonical, contentHash: contentHash, fingerprint: contentHash };
  }

  async function checkFingerprint(record) {
    var out = { ok: false, form: null, stated: null, computed: null, contentHash: null, canonicalMatches: null, reason: null };
    try {
      if (!isObject(record)) throw new Error('there is no record in this evidence');
      out.stated = typeof record.fingerprint === 'string' ? record.fingerprint : null;
      var fp = await fingerprintOf(record.sealedFields);
      out.form = fp.form;
      out.computed = fp.fingerprint;
      out.contentHash = fp.contentHash;
      if (typeof record.canonical === 'string') out.canonicalMatches = record.canonical === fp.canonical;
      if (out.stated !== out.computed) {
        out.reason = 'The proof code worked out from the sealed fields is not the one this record states. The fields, or the proof code, were changed.';
      } else if (out.canonicalMatches === false) {
        out.reason = 'The canonical bytes in this bundle are not the canonical form of the sealed fields.';
      } else {
        out.ok = true;
      }
    } catch (e) {
      out.reason = 'The sealed fields could not be checked: ' + messageOf(e);
    }
    return out;
  }

  // ---- 2. the inclusion proof ----------------------------------------------------------

  /** SPEC 5.2 to 5.4. Hashing is over the hex TEXT with the ASCII prefixes "00" and "01". */
  async function foldProof(proof) {
    if (!isObject(proof)) return { ok: false, reason: 'the proof is not a JSON object' };
    var commitment = proof.commitment;
    var root = proof.root;
    var path = proof.path;
    if (!isHex64(commitment) || !isHex64(root)) {
      return { ok: false, reason: 'the proof’s commitment and root must be 64 lowercase hex characters' };
    }
    if (!Array.isArray(path)) return { ok: false, reason: 'the proof has no path' };
    if (path.length > MAX_DEPTH) return { ok: false, reason: 'the proof’s path is deeper than 64' };
    var steps = [];
    for (var i = 0; i < path.length; i++) {
      var step = path[i];
      if (!isObject(step) || !isHex64(step.sibling) || typeof step.siblingIsLeft !== 'boolean') {
        return { ok: false, reason: 'step ' + (i + 1) + ' of the proof’s path is malformed' };
      }
      steps.push({ sibling: step.sibling, left: step.siblingIsLeft });
    }
    var node = await sha256Text('00' + commitment);
    for (var j = 0; j < steps.length; j++) {
      node = steps[j].left ? await sha256Text('01' + steps[j].sibling + node) : await sha256Text('01' + node + steps[j].sibling);
    }
    return node === root ? { ok: true, computedRoot: node } : { ok: false, computedRoot: node, reason: 'the proof’s path does not lead to the root it names' };
  }

  async function checkProof(proof, fingerprint, batchRoot) {
    if (proof === null || proof === undefined) return { status: 'none' };
    try {
      if (!isObject(proof)) return { status: 'fail', reason: 'The proof is not a JSON object.' };
      if (proof.commitment !== fingerprint) {
        return { status: 'fail', reason: 'The proof is for a different proof code from this record’s.' };
      }
      var folded = await foldProof(proof);
      if (!folded.ok) return { status: 'fail', reason: 'The proof does not check: ' + folded.reason + '.', computedRoot: folded.computedRoot };
      if (batchRoot !== undefined && batchRoot !== null && batchRoot !== proof.root) {
        return { status: 'fail', reason: 'The proof leads to ' + proof.root + ', not to this bundle’s batch root ' + plain(batchRoot) + '.', computedRoot: folded.computedRoot };
      }
      return { status: 'ok', root: proof.root, batchId: batchIdOf(proof.batchId), depth: proof.path.length };
    } catch (e) {
      return { status: 'fail', reason: 'The proof could not be checked: ' + messageOf(e) };
    }
  }

  // ---- 3. the record's key (only when the holder included it) -----------------------------

  async function checkKey(key, fields, contentHash, fingerprint) {
    if (key === null || key === undefined) return { status: 'absent' };
    try {
      if (!isObject(key) || !isHex64(key.identity) || !isHex64(key.keySalt)) {
        return { status: 'fail', reason: 'The key’s parts are not 64 lowercase hex characters each.' };
      }
      if (!isObject(fields) || !isHex64(fields.keyBinding)) {
        return { status: 'fail', reason: 'This record does not name a key (it has no keyBinding), so no key can be matched to it.' };
      }
      var binding = await tagged('veilcore:v1:keybind', [key.identity, key.keySalt]);
      if (binding !== fields.keyBinding) return { status: 'fail', reason: 'This key is not the one the record names.' };
      if (!isHex64(contentHash) || (await tagged('veilcore:v1:keyrecord', [binding, contentHash])) !== fingerprint) {
        return { status: 'fail', reason: 'The key matches the record’s keyBinding, but the proof code does not follow from it.' };
      }
      return { status: 'ok', identity: key.identity };
    } catch (e) {
      return { status: 'fail', reason: 'The key could not be checked: ' + messageOf(e) };
    }
  }

  // ---- 4. the lab report pairing -------------------------------------------------------

  /** SPEC 3.7: the pairing code is H(commit, the file's SHA-256). */
  async function checkPairing(lab) {
    if (!isObject(lab)) return { status: 'none' };
    try {
      if (!isHex64(lab.fileSha256)) return { status: 'no-sha' };
      var pairing = await tagged('veilcore:v1:commit', [lab.fileSha256]);
      return pairing === lab.pairingFingerprint
        ? { status: 'ok' }
        : { status: 'fail', reason: 'The lab report’s SHA-256 does not lead to the pairing code saved to the plant.' };
    } catch (e) {
      return { status: 'fail', reason: 'The lab report pairing could not be checked: ' + messageOf(e) };
    }
  }

  /**
   * Round 5 (CONTRACT.md #29): what a check link shows of the report. The registry publishes
   * only H("veilcore:v1:dnapair", the file's SHA-256, the record's proof code, the record's
   * pairing salt); the holder's check link carries the salt after #ds=. Recomputed here.
   */
  async function checkLinkBinding(lab, proofCode) {
    if (!isObject(lab) || !isHex64(lab.pairBinding) || !isHex64(lab.pairSalt)) return { status: 'none' };
    if (!isHex64(proofCode)) return { status: 'fail', reason: 'There is no proof code to check the check-link code against.' };
    try {
      var value = isHex64(lab.fileSha256) ? lab.fileSha256 : lab.pairingFingerprint;
      if (!isHex64(value)) return { status: 'fail', reason: 'There is no SHA-256 or pairing code to check the check-link code against.' };
      return (await tagged('veilcore:v1:dnapair', [value, proofCode, lab.pairSalt])) === lab.pairBinding
        ? { status: 'ok' }
        : { status: 'fail', reason: 'The check-link code does not follow from the lab report, the proof code and the salt.' };
    } catch (e) {
      return { status: 'fail', reason: 'The check-link code could not be checked: ' + messageOf(e) };
    }
  }

  // ---- 5. lab signatures (SPEC 7) ------------------------------------------------------

  // Ed25519 keys nobody holds a private key for: with one, a made-up signature verifies for
  // every message under the check WebCrypto runs. Refused, as the SDK refuses them
  // (signing.js SMALL_ORDER), compared with the sign bit cleared, plus any y >= p.
  var SMALL_ORDER = [
    '0000000000000000000000000000000000000000000000000000000000000000',
    '0100000000000000000000000000000000000000000000000000000000000000',
    '26e8958fc2b227b045c3f489f2ef98f0d5dfac05d3c63339b13802886d53fc05',
    'c7176a703d4dd84fba3c0b760d10670f2a2053fa2c39ccc64ec7fd7792ac037a',
    'ecffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff7f',
    'edffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff7f',
    'eeffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff7f',
  ];
  function usableKey(hex) {
    if (!isHex64(hex)) return false;
    var y = hexToBytes(hex);
    y[31] &= 0x7f;
    if (SMALL_ORDER.indexOf(toHex(y)) !== -1) return false;
    if (y[31] === 0x7f && y[0] >= 0xed) {
      for (var i = 1; i < 31; i++) if (y[i] !== 0xff) return true;
      return false;
    }
    return true;
  }
  function isSig(v) {
    return typeof v === 'string' && /^[0-9a-f]{128}$/.test(v);
  }
  function isText(v) {
    return typeof v === 'string' && v.length > 0;
  }

  /** The bytes a lab signs (SDK attester.js attestationPayload). */
  function attestationPayload(a) {
    var who = { publicKey: a.attester.publicKey };
    // Present means signed, null included (which the canonicaliser then refuses), as in the SDK.
    if (a.attester.displayName !== undefined) who.displayName = a.attester.displayName;
    if (a.attester.role !== undefined) who.role = a.attester.role;
    if (a.attester.accreditation !== undefined) who.accreditation = a.attester.accreditation;
    return canonicalise({
      attestationId: a.attestationId,
      attester: who,
      documentHash: a.documentHash,
      hashAlgorithm: a.hashAlgorithm,
      issuedAt: a.issuedAt,
      subjectCommitment: a.subjectCommitment,
      type: a.type,
    });
  }
  function retractionPayload(r) {
    return canonicalise({ attestationId: r.attestationId, attesterPublicKey: r.attesterPublicKey, reason: r.reason, retractedAt: r.retractedAt });
  }

  /** 'valid' | 'invalid' | 'unsupported' (this browser has no Ed25519). */
  async function ed25519(publicKeyHex, signatureHex, text) {
    if (!usableKey(publicKeyHex) || !isSig(signatureHex)) return 'invalid';
    var key;
    try {
      key = await subtle().importKey('raw', hexToBytes(publicKeyHex), { name: 'Ed25519' }, false, ['verify']);
    } catch (e) {
      return e && (e.name === 'NotSupportedError' || /not supported|unrecognized|unknown/i.test(messageOf(e))) ? 'unsupported' : 'invalid';
    }
    try {
      return (await subtle().verify({ name: 'Ed25519' }, key, hexToBytes(signatureHex), enc.encode(text))) ? 'valid' : 'invalid';
    } catch (e) {
      return 'invalid';
    }
  }

  /**
   * What a lab signs about a report since 17 Oct 2026 (the site's lab-doc.ts labDocument):
   * SHA-256("veilcore:labdoc:v1" 0x00 || the report's SHA-256 || the proof code || the lab
   * report salt), each 32 bytes. The salt comes from the delivery's key, which only the sender
   * and the lab hold; the bundle carries it (lab/lab-report-pairing.json labSalt) so this page
   * can tie the signature to the file. Such a signature's id ends in _ld1.
   */
  var LAB_DOC_SUFFIX = '_ld1';
  async function labDocument(reportSha, proofCode, salt) {
    var tag = enc.encode('veilcore:labdoc:v1\0');
    var all = new Uint8Array(tag.length + 96);
    all.set(tag, 0);
    all.set(hexToBytes(reportSha), tag.length);
    all.set(hexToBytes(proofCode), tag.length + 32);
    all.set(hexToBytes(salt), tag.length + 64);
    return sha256Hex(all);
  }

  async function checkSignature(a, fingerprint, labReport) {
    var out = {
      attestationId: isObject(a) && typeof a.attestationId === 'string' ? a.attestationId : '(no id)',
      type: isObject(a) && typeof a.type === 'string' ? a.type : '',
      publicKey: isObject(a) && isObject(a.attester) && typeof a.attester.publicKey === 'string' ? a.attester.publicKey : '',
      displayName: isObject(a) && isObject(a.attester) && typeof a.attester.displayName === 'string' ? a.attester.displayName : '',
      documentHash: isObject(a) && typeof a.documentHash === 'string' ? a.documentHash : '',
      issuedAt: isObject(a) && typeof a.issuedAt === 'string' ? a.issuedAt : '',
      aboutThisRecord: isObject(a) && a.subjectCommitment === fingerprint,
      signature: 'invalid',
      retraction: null,
      // A lab report signature bound to the record (id ending _ld1), and whether it is the
      // report saved to this record: worked out here from the bundle's file SHA-256 and salt.
      bound: isObject(a) && typeof a.attestationId === 'string' && a.attestationId.slice(-LAB_DOC_SUFFIX.length) === LAB_DOC_SUFFIX,
      savedReport: false,
      // The registry left out a signature made before 17 Oct 2026 that names the report file:
      // it shows it only to the delivery's sender and lab.
      withheld: isObject(a) && a.documentWithheld === true,
    };
    if (out.withheld) return out;
    try {
      if (
        !isObject(a) || !isObject(a.attester) || !a.signature ||
        !(a.signatureAlgorithm === undefined || a.signatureAlgorithm === null || a.signatureAlgorithm === 'ed25519') ||
        !isText(a.attestationId) || !isText(a.type) || !isHex64(a.subjectCommitment) || !isText(a.documentHash) ||
        a.hashAlgorithm !== 'sha256' || !isText(a.issuedAt)
      ) {
        return out;
      }
      out.signature = await ed25519(a.attester.publicKey, a.signature, attestationPayload(a));
      if (a.type === 'laboratory-report' && isObject(labReport) && isHex64(labReport.fileSha256)) {
        if (!out.bound) out.savedReport = labReport.fileSha256 === a.documentHash;
        else if (isHex64(labReport.labSalt) && isHex64(a.documentHash))
          out.savedReport = (await labDocument(labReport.fileSha256, a.subjectCommitment, labReport.labSalt)) === a.documentHash;
      }
      var r = a.retraction;
      if (isObject(r)) {
        var ok =
          r.attestationId === a.attestationId && r.attesterPublicKey === a.attester.publicKey && isText(r.reason) && isText(r.retractedAt)
            ? await ed25519(r.attesterPublicKey, r.signature, retractionPayload(r))
            : 'invalid';
        out.retraction = { signature: ok, reason: typeof r.reason === 'string' ? r.reason : '', retractedAt: typeof r.retractedAt === 'string' ? r.retractedAt : '' };
      }
    } catch (e) {
      out.signature = 'invalid';
    }
    return out;
  }

  // ---- 5b. the sample details on deliveries (evidence.json `custody`) --------------------
  //
  // A lab's receipt covers what the breeder wrote about the sample and what the lab wrote on
  // arrival through its signed id, which ends `_sc1_<digest>`: SHA-256 of the canonical JSON
  // of { format: 'veilcore/sample-custody/v1', transferId, sample, arrival } (the site's
  // transfers.ts custodyDigest and the registry's transfer.mjs custodyDigest). Worked out
  // again here from the values in the bundle, so "covered" never rests on the bundle's word.
  //
  // Sample details sealed with the delivery's key (since 16 Oct 2026): the id ends
  // `_sc2_<digest>`, SHA-256 of the canonical JSON of { format: 'veilcore/sample-custody/v2',
  // transferId, salt, sample, arrival }, where the salt is 32 random bytes the breeder sealed
  // with the sample. The bundle carries the salt (entry.salt), so the same check works here.

  var CUSTODY_FORMAT = 'veilcore/sample-custody/v1';
  var CUSTODY_FORMAT_V2 = 'veilcore/sample-custody/v2';
  var CUSTODY_SALT = /^[A-Za-z0-9_-]{43}$/;

  function stringFields(v) {
    if (!isObject(v)) return null;
    var keys = Object.keys(v);
    for (var i = 0; i < keys.length; i++) if (typeof v[keys[i]] !== 'string') return null;
    return v;
  }
  function samePlain(a, b) {
    return a.replace(/\s+/g, ' ').trim().toLowerCase() === b.replace(/\s+/g, ' ').trim().toLowerCase();
  }
  /** Where what arrived differs from what was sent (the site's custody.ts custodyDifferences, word for word). */
  function custodyDifferences(sample, arrival) {
    var out = [];
    function pair(label, sent, got) {
      if (sent && got && !samePlain(sent, got)) out.push(label + ' differs: sent ' + sent + ', received ' + got);
      else if (sent && !got) out.push(label + ' not confirmed on arrival (sent ' + sent + ')');
    }
    pair('Sample ID', sample.sampleId, arrival.sampleId);
    if (arrival.sealIntact === 'no-seal') {
      if (sample.sealNumber) out.push('No seal on arrival (sent with seal ' + sample.sealNumber + ')');
    } else {
      pair('Seal number', sample.sealNumber, arrival.sealNumber);
    }
    if (arrival.sealIntact === 'no') out.push('Seal not intact on arrival');
    return out;
  }

  /**
   * One delivery: 'covered' (the digest of these values is the one the receipt's signed id
   * carries, and that signature checks here, is about this record and isn't withdrawn),
   * 'changed' (the id carries the digest of other values), 'not-covered' (a receipt from
   * before sample details), 'unsigned' (no receipt signature here that checks), 'never-used'
   * (nobody used the lab code), or 'malformed'. `signatures` are checkSignature's results.
   */
  async function checkCustody(entry, signatures, attestations) {
    var out = {
      transferId: isObject(entry) && typeof entry.transferId === 'string' ? entry.transferId : '(no delivery id)',
      received: isObject(entry) && typeof entry.received === 'boolean' ? entry.received : null,
      receiptAttestationId: isObject(entry) && typeof entry.receiptAttestationId === 'string' ? entry.receiptAttestationId : null,
      stated: isObject(entry) && typeof entry.covered === 'string' ? entry.covered : null,
      status: 'malformed',
      computed: null,
      carried: null,
      sample: {},
      arrival: {},
      differences: [],
      format: CUSTODY_FORMAT,
      salt: null,
    };
    try {
      var sample = isObject(entry) ? stringFields(entry.sample || {}) : null;
      var arrival = isObject(entry) ? stringFields(entry.arrival || {}) : null;
      if (!sample || !arrival || typeof entry.transferId !== 'string') return out;
      out.sample = sample;
      out.arrival = arrival;
      // Sealed details the holder's browser couldn't open when the bundle was made: nothing to check.
      if (entry.locked === true) {
        out.status = 'locked';
        return out;
      }
      // Sealed sample details carry their salt; one that isn't 32 bytes of base64url is refused.
      if (entry.salt !== undefined && entry.salt !== null) {
        if (typeof entry.salt !== 'string' || !CUSTODY_SALT.test(entry.salt)) return out;
        out.salt = entry.salt;
        out.format = CUSTODY_FORMAT_V2;
      }
      out.computed = await sha256Text(canonicalise(out.salt
        ? { format: CUSTODY_FORMAT_V2, transferId: entry.transferId, salt: out.salt, sample: sample, arrival: arrival }
        : { format: CUSTODY_FORMAT, transferId: entry.transferId, sample: sample, arrival: arrival }));
      if (out.received === false && !out.receiptAttestationId) {
        out.status = 'never-used';
        return out;
      }
      var m = out.receiptAttestationId ? /_sc([12])_([0-9a-f]{64})$/.exec(out.receiptAttestationId) : null;
      out.carried = m ? m[2] : null;
      // A receipt in the other form than these details carries a digest of something else.
      var sameForm = !!m && (m[1] === '2') === !!out.salt;
      var sig = null;
      for (var i = 0; i < signatures.length; i++) {
        if (signatures[i].attestationId === out.receiptAttestationId && attestations[i] && attestations[i].attestationId === out.receiptAttestationId) sig = signatures[i];
      }
      var good = !!sig && sig.signature === 'valid' && sig.aboutThisRecord && sig.type === 'chain-of-custody' &&
        !(sig.retraction && sig.retraction.signature === 'valid');
      if (!good) out.status = 'unsigned';
      else if (out.carried === null) out.status = 'not-covered';
      else out.status = sameForm && out.carried === out.computed ? 'covered' : 'changed';
      if (out.status === 'covered') out.differences = custodyDifferences(sample, arrival);
    } catch (e) {
      out.status = 'malformed';
      out.reason = messageOf(e);
    }
    return out;
  }

  // ---- 6. the Bitcoin stamp file (OpenTimestamps) ---------------------------------------
  //
  // Read here, so the page says only what the file itself shows: whether it is about this
  // batch root (it starts from SHA-256 of root.bin), and which Bitcoin block it names, with
  // the value that block's merkle root must be. The format is python-opentimestamps' (the
  // same reader as scripts/check-bitcoin-stamp.mjs). This page can't reach Bitcoin, so it
  // never says the block holds that value: the OpenTimestamps tools check that.

  var OTS_MAGIC = [0x00, 0x4f, 0x70, 0x65, 0x6e, 0x54, 0x69, 0x6d, 0x65, 0x73, 0x74, 0x61, 0x6d, 0x70, 0x73, 0x00, 0x00,
    0x50, 0x72, 0x6f, 0x6f, 0x66, 0x00, 0xbf, 0x89, 0xe2, 0xe8, 0x84, 0xe8, 0x92, 0x94];
  var OTS_TAGS = { '0588960d73d71901': 'bitcoin', '83dfe30d2ef90c8e': 'pending', '06869a0d73d71b45': 'litecoin', '30fe8087b5c7ead7': 'ethereum' };
  var OTS_FILE_HASH = { 0x02: { name: 'sha1', len: 20 }, 0x03: { name: 'ripemd160', len: 20 }, 0x08: { name: 'sha256', len: 32 } };
  var OTS_OPS = { 0xf0: 'append', 0xf1: 'prepend', 0xf2: 'reverse', 0xf3: 'hexlify', 0x02: 'sha1', 0x03: 'ripemd160', 0x08: 'sha256', 0x67: 'keccak256' };
  var OTS_MAX_MSG = 4096;
  var OTS_MAX_ATTESTATIONS = 64;
  var OTS_MAX_STEPS = 20000;

  function otsReader(bytes) {
    var pos = 0;
    function take(n) {
      if (pos + n > bytes.length) throw new Error('the file ends too early');
      var b = bytes.subarray(pos, pos + n);
      pos += n;
      return b;
    }
    function varuint() {
      var value = 0;
      var mul = 1;
      for (;;) {
        var b = take(1)[0];
        value += (b & 0x7f) * mul;
        if (!(b & 0x80)) break;
        mul *= 128;
        if (mul > Math.pow(2, 49)) throw new Error('a number in the file is too large');
      }
      return value;
    }
    function varbytes(max, min) {
      var n = varuint();
      if (n > max) throw new Error('a field is too long');
      if (n < (min || 0)) throw new Error('a field is too short');
      return take(n);
    }
    return { take: take, varuint: varuint, varbytes: varbytes, byte: function () { return take(1)[0]; }, done: function () { return pos === bytes.length; } };
  }

  /** The file's structure: the digest it starts from and every attestation with the steps to it. */
  function parseOts(bytes) {
    if (!(bytes instanceof Uint8Array)) throw new Error('no stamp file');
    var r = otsReader(bytes);
    var head = r.take(OTS_MAGIC.length);
    for (var i = 0; i < OTS_MAGIC.length; i++) if (head[i] !== OTS_MAGIC[i]) throw new Error('it is not an OpenTimestamps file');
    if (r.varuint() !== 1) throw new Error('it is an OpenTimestamps version this page doesn’t read');
    var fileHash = OTS_FILE_HASH[r.byte()];
    if (!fileHash) throw new Error('it starts from a hash this page doesn’t know');
    var digest = toHex(r.take(fileHash.len));
    var attestations = [];
    var steps = 0;
    function attestation(path) {
      var tag = toHex(r.take(8));
      var payload = otsReader(r.varbytes(8192));
      var kind = OTS_TAGS[tag] || 'unknown';
      var a = { kind: kind, path: path };
      if (kind === 'bitcoin' || kind === 'litecoin') a.height = payload.varuint();
      else if (kind === 'pending') a.uri = new TextDecoder().decode(payload.varbytes(1000));
      if (kind !== 'unknown' && !payload.done()) throw new Error('an attestation has bytes left over');
      if (attestations.length >= OTS_MAX_ATTESTATIONS) throw new Error('it has too many attestations');
      attestations.push(a);
    }
    function timestamp(path, depth) {
      if (depth > 256) throw new Error('the stamp is nested too deeply');
      function doTag(tag) {
        if (tag === 0x00) return attestation(path);
        var op = OTS_OPS[tag];
        if (!op) throw new Error('it has an operation this page doesn’t know (0x' + tag.toString(16) + ')');
        if (++steps > OTS_MAX_STEPS) throw new Error('it has too many steps');
        var arg = op === 'append' || op === 'prepend' ? toHex(r.varbytes(OTS_MAX_MSG, 1)) : null;
        timestamp(path.concat([{ op: op, arg: arg }]), depth + 1);
      }
      var tag = r.byte();
      while (tag === 0xff) {
        doTag(r.byte());
        tag = r.byte();
      }
      doTag(tag);
    }
    timestamp([], 0);
    if (!r.done()) throw new Error('it has unexpected bytes at the end');
    return { fileHash: fileHash.name, digest: digest, attestations: attestations };
  }

  /** Follow one attestation's steps from the digest. null when a step needs a hash this browser lacks. */
  async function runOtsPath(digestHex, path) {
    var msg = hexToBytes(digestHex);
    for (var i = 0; i < path.length; i++) {
      var s = path[i];
      if (s.op === 'append') msg = concatBytes(msg, hexToBytes(s.arg));
      else if (s.op === 'prepend') msg = concatBytes(hexToBytes(s.arg), msg);
      else if (s.op === 'reverse') msg = msg.slice().reverse();
      else if (s.op === 'hexlify') msg = enc.encode(toHex(msg));
      else if (s.op === 'sha256') msg = new Uint8Array(await subtle().digest('SHA-256', msg));
      else if (s.op === 'sha1') msg = new Uint8Array(await subtle().digest('SHA-1', msg));
      else return null;
      if (msg.length > OTS_MAX_MSG) throw new Error('a step’s result is too long');
    }
    return msg;
  }
  function concatBytes(a, b) {
    var out = new Uint8Array(a.length + b.length);
    out.set(a);
    out.set(b, a.length);
    return out;
  }

  /**
   * What a stamp file shows about a batch root: 'bitcoin' (it names Bitcoin blocks, with
   * the merkle root each must have), 'pending' (only a stamping server's promise),
   * 'other-root' (it is about some other file), or 'unreadable'.
   */
  async function readStamp(bytes, rootHex) {
    var parsed;
    try {
      parsed = parseOts(bytes);
    } catch (e) {
      return { status: 'unreadable', reason: messageOf(e) };
    }
    if (!isHex64(rootHex)) return { status: 'unreadable', reason: 'there is no batch root to compare it with' };
    if (parsed.fileHash !== 'sha256' || parsed.digest !== (await sha256Hex(hexToBytes(rootHex)))) {
      return { status: 'other-root', reason: 'it does not start from SHA-256 of root.bin, so it is about some other file' };
    }
    var bitcoin = [];
    var pending = [];
    for (var i = 0; i < parsed.attestations.length; i++) {
      var a = parsed.attestations[i];
      if (a.kind === 'bitcoin') {
        var msg;
        try {
          msg = await runOtsPath(parsed.digest, a.path);
        } catch (e) {
          return { status: 'unreadable', reason: messageOf(e) };
        }
        // The steps end on the merkle root as it sits in the block header; explorers print it reversed.
        bitcoin.push({ height: a.height, merkleRoot: msg && msg.length === 32 ? toHex(msg.slice().reverse()) : null });
      } else if (a.kind === 'pending') {
        pending.push(a.uri);
      }
    }
    bitcoin.sort(function (x, y) { return x.height - y.height; });
    if (bitcoin.length) return { status: 'bitcoin', bitcoin: bitcoin, pending: pending };
    if (pending.length) return { status: 'pending', bitcoin: [], pending: pending };
    return { status: 'unreadable', reason: 'it names no Bitcoin block and no stamping server' };
  }

  /**
   * The bundle's Bitcoin block headers (proof/bitcoin-headers.json) against what the stamp file
   * names (readStamp) and the checkpoints this page pins, with the header check `chain`
   * (btc-header-chain.js, loaded before this file in verify.html). null when the bundle carries
   * no headers or the stamp names no Bitcoin block; otherwise verifyLink's result, failing when
   * block N's header doesn't hold the value the stamp's steps end on. Never throws.
   */
  async function checkBitcoinHeaders(stamp, headersFile, pins, chain) {
    try {
      if (!isObject(headersFile) || !stamp || stamp.status !== 'bitcoin' || !chain) return null;
      var named = null;
      for (var i = 0; i < stamp.bitcoin.length; i++) if (stamp.bitcoin[i].height === headersFile.height) named = stamp.bitcoin[i];
      if (!named) return { ok: false, reason: 'the headers are for block ' + headersFile.height + ', which the stamp file doesn’t name' };
      if (!named.merkleRoot) return { ok: false, reason: 'the stamp’s steps to block ' + named.height + ' use a hash this browser can’t run' };
      var r = await chain.verifyLink({ height: headersFile.height, headers: headersFile.headers, checkpoints: pins });
      if (!r.ok) return r;
      if (r.merkleRoot !== named.merkleRoot)
        return { ok: false, reason: 'block ' + r.height + '’s header holds merkle root ' + r.merkleRoot + ', not the stamp’s ' + named.merkleRoot };
      var from = Array.isArray(headersFile.from) ? headersFile.from.filter(function (x) { return typeof x === 'string'; }) : [];
      return { ok: true, height: r.height, hash: r.hash, time: r.time, checkpoint: r.checkpoint, direction: r.direction, blocksOfWork: r.blocksOfWork, from: from };
    } catch (e) {
      return { ok: false, reason: messageOf(e) };
    }
  }

  // ---- 7. what to look up --------------------------------------------------------------

  var EXPLORERS = {
    mainnet: 'https://midnightexplorer.com/',
    preprod: 'https://preprod.midnightexplorer.com/',
    preview: 'https://preview.midnightexplorer.com/',
  };

  /**
   * VeilCore's pinned contracts (docs/contract-v2.md 3.1, rule 10), as this page carries them:
   * { mainnet: [{ address, kind, version }], preprod: [...] }, from the release's
   * deployments/mainnet.json and deployments/preprod.json (verify-page.ts puts them in). A
   * contract is VeilCore's only if its address is on the list for its network: a copy of the
   * contract at another address is anyone's. A network with a list but no list given (an old
   * caller) has an empty one, so nothing on it is taken as VeilCore's.
   */
  var LISTED_NETWORKS = { mainnet: true, preprod: true };
  function normAddress(v) {
    if (typeof v !== 'string') return null;
    var a = v.trim().toLowerCase().replace(/^0x/, '');
    return HEX64.test(a) ? a : null;
  }
  function pinnedOn(contracts, network) {
    if (!LISTED_NETWORKS[network]) return null;
    var list = isObject(contracts) && Array.isArray(contracts[network]) ? contracts[network] : [];
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      var a = isObject(c) ? normAddress(c.address) : null;
      if (a && (c.kind === 'veilcore' || c.kind === 'claims') && (c.version === 1 || c.version === 2))
        out.push({ address: a, kind: c.kind, version: c.version });
    }
    return out;
  }

  function anchorLookup(a, root, current, contracts, fromBackupFile) {
    if (!isObject(a)) return null;
    var network = typeof a.network === 'string' ? a.network : 'unknown';
    var pinned = pinnedOn(contracts, network);
    var address = normAddress(a.contractAddress);
    var entry = null;
    if (pinned && address) for (var i = 0; i < pinned.length; i++) if (pinned[i].address === address && pinned[i].kind === 'veilcore') entry = pinned[i];
    return {
      current: current,
      chain: typeof a.chain === 'string' ? plain(a.chain) : 'midnight',
      network: typeof a.network === 'string' ? a.network : 'unknown',
      testNetwork: a.network !== 'mainnet',
      txHash: plainOrNull(a.txHash),
      contractAddress: plainOrNull(a.contractAddress),
      blockHeight: typeof a.blockHeight === 'number' ? a.blockHeight : null,
      anchoredAt: typeof a.anchoredAt === 'string' ? a.anchoredAt : null,
      replacedAt: plainOrNull(a.replacedAt),
      explorer: EXPLORERS[a.network] || null,
      root: root,
      // null: no list for this network (a local chain, Preview), or the bundle names no
      // contract (then every pinned contract is a candidate: rule 10.5). Otherwise whether the
      // contract named is one of VeilCore's main contracts there, and which version.
      onList: pinned && address ? entry !== null : null,
      contractVersion: entry ? entry.version : null,
      pinned: pinned || [],
      // The bundle's batch data came only from the holder's backup file (registry.source
      // 'backup-file'): never said to be VeilCore's registry's report.
      fromBackupFile: fromBackupFile === true ? true : undefined,
    };
  }

  /** "transaction … on Midnight's main network", or "no Midnight transaction" (bundle.ts txWords). */
  function txWords(a) {
    return isObject(a) && isHex64(a.txHash) ? 'transaction ' + a.txHash + ' on ' + networkWords(a.network) : 'no Midnight transaction';
  }

  /**
   * Rule A (bundle.ts registryOtherWords): the bundle describes the main-network transaction the
   * holder's browser kept first for this root; what VeilCore's registry named for it since.
   */
  function registryOther(registry) {
    var out = [];
    var later = Array.isArray(registry.laterAnchors) ? registry.laterAnchors.filter(isObject) : [];
    if (later.length) out.push('later gave the holder’s browser ' + later.map(txWords).join(', and '));
    if (Object.prototype.hasOwnProperty.call(registry, 'registryNow')) out.push('now names ' + txWords(registry.registryNow));
    return out;
  }

  /**
   * The same batch root as the one described, under another batch id, is another batch, not another
   * batch root (bundle.ts otherBatchOf). `id`: the other batch id when it differs, else null.
   */
  function otherBatchOf(o, root, batchId) {
    return {
      sameRoot: !!root && o.root === root,
      id: batchIdOf(o.batchId) && o.batchId !== batchId ? o.batchId : null,
    };
  }

  /** Rule A for roots (bundle.ts otherRootLine): another batch root, or batch, the registry gives now, or null. */
  function registryRoot(registry, root, batchId) {
    var o = isObject(registry.registryRoot) && isHex64(registry.registryRoot.root) ? registry.registryRoot : null;
    if (!o) return null;
    var b = otherBatchOf(o, root, batchId);
    var end = '; this bundle describes the first it gave the holder’s browser. An honest registry never does this.';
    return b.sameRoot
      ? 'VeilCore’s registry now gives this record another batch' + (b.id ? ', ' + b.id + ',' : '') + ' for the same batch root ' + o.root + ' (' + txWords(o.anchor) + ')' + end
      : 'VeilCore’s registry now gives another batch root, ' + o.root + ' (' + (b.id ? 'batch ' + b.id + ', ' : '') + txWords(o.anchor) + '), for this record' + end;
  }

  /** What the set-aside list holds, for a sentence or (`roots` 'roots') a heading (bundle.ts asideNoun). */
  function asideNoun(l, root, roots) {
    var same = l.filter(function (o) { return otherBatchOf(o, root, null).sameRoot; }).length;
    var one = roots.replace(/s$/, '');
    if (same === 0) return l.length === 1 ? 'another ' + one : 'other ' + roots;
    if (same === l.length) return l.length === 1 ? 'another batch' : 'other batches';
    return 'other batches and ' + roots;
  }

  function asideList(registry) {
    return Array.isArray(registry.asideRoots) ? registry.asideRoots.filter(function (o) { return isObject(o) && isHex64(o.root); }) : [];
  }

  /** Other roots (or batches of the same root) set aside before (bundle.ts asideRootsLine), or null. */
  function asideRoots(registry, root, batchId) {
    var l = asideList(registry);
    if (!l.length) return null;
    return 'After the first, VeilCore’s registry also gave the holder’s browser ' + asideNoun(l, root, 'batch roots') + ' for this record, set aside there: ' +
      l.map(function (o) {
        var b = otherBatchOf(o, root, batchId);
        return b.sameRoot
          ? 'batch ' + (b.id || '[not given]') + ' for the same batch root ' + o.root + ' (' + txWords(o.anchor) + ')'
          : o.root + ' (' + (b.id ? 'batch ' + b.id + ', ' : '') + txWords(o.anchor) + ')';
      }).join(', and ') + '. This bundle describes the first. An honest registry never does this.';
  }

  /** Another contract the registry reports now for the transaction described (bundle.ts otherContractLine), or null. */
  function otherContract(registry, a) {
    var c = registry.nowContract;
    if (typeof c !== 'string' || !/^[0-9a-f]{64}$/.test(c) || !isObject(a) || typeof a.contractAddress !== 'string') return null;
    return 'VeilCore’s registry now reports contract ' + c + ' for ' + txWords(a) + '; this bundle names contract ' + plain(a.contractAddress) + ', the one the registry reported first. The transaction itself shows which contract it called: go by that.';
  }

  function lookups(ev, contracts) {
    var batch = isObject(ev.batch) ? ev.batch : null;
    var proof = isObject(ev.proof) ? ev.proof : null;
    var root = batch && isHex64(batch.root) ? batch.root : proof && isHex64(proof.root) ? proof.root : null;
    var batchId = (batch && batchIdOf(batch.batchId)) || (proof && batchIdOf(proof.batchId)) || null;
    var midnight = [];
    var registry = isObject(ev.registry) ? ev.registry : {};
    var source = typeof registry.source === 'string' ? registry.source : null;
    var fromFile = source === 'backup-file';
    var current = (batch && batch.anchor) || (proof && proof.anchor) || null;
    var c = anchorLookup(current, root, true, contracts, fromFile);
    if (c && c.txHash) midnight.push(c);
    var earlier = batch && Array.isArray(batch.earlierAnchors) ? batch.earlierAnchors : [];
    for (var i = 0; i < earlier.length; i++) {
      var e = anchorLookup(earlier[i], root, false, contracts, fromFile);
      if (e && e.txHash) midnight.push(e);
    }
    var ots = batch && isObject(batch.opentimestamps) ? batch.opentimestamps : null;
    // Each root the holder's backup file gives for the record (registry.fileRoots), each looked
    // up the same way, none ranked first.
    var fileRoots = [];
    var secs = fromFile && Array.isArray(registry.fileRoots) ? registry.fileRoots : [];
    for (var j = 0; j < secs.length && j < 16; j++) {
      var x = secs[j];
      if (!isObject(x) || !isHex64(x.root)) continue;
      var folder = typeof x.folder === 'string' ? x.folder : '';
      var files = Array.isArray(x.files) ? x.files.filter(function (f) { return typeof f === 'string'; }) : [];
      var m = anchorLookup(x.anchor, x.root, true, contracts, true);
      // The script that reads this root from Midnight is in the root's own folder, and is
      // written only for a network it can read (bundle.ts inFolder says the same in README.txt).
      if (m) m.script = files.indexOf(folder + '/check-on-midnight.mjs') >= 0 ? folder + '/check-on-midnight.mjs' : false;
      fileRoots.push({
        index: j,
        folder: plain(folder),
        batchId: batchIdOf(x.batchId) || '',
        root: x.root,
        files: files,
        // A root the registry gave later, after giving another for the same batch.
        later: x.later === true,
        // The same root as an earlier folder, with another Midnight transaction the registry gave later.
        otherTransaction: x.otherTransaction === true,
        midnight: m,
      });
    }
    // Each root the file names more than one Midnight transaction for (review 10 of PR #233):
    // every one is named, none ranked first.
    var txByRoot = {};
    var txOrder = [];
    for (var t = 0; t < fileRoots.length; t++) {
      var fr = fileRoots[t];
      if (!fr.midnight || !fr.midnight.txHash) continue;
      var key = fr.batchId + ' ' + fr.root;
      if (!txByRoot[key]) {
        txByRoot[key] = [];
        txOrder.push(key);
      }
      txByRoot[key].push(fr);
    }
    var twoTx = [];
    for (var u = 0; u < txOrder.length; u++) {
      var group = txByRoot[txOrder[u]];
      var seen = {};
      // By chain, network and hash (stamps.ts txKey): the same hash on two networks is two.
      for (var v = 0; v < group.length; v++) seen[JSON.stringify([group[v].midnight.chain, group[v].midnight.network, group[v].midnight.txHash])] = true;
      if (Object.keys(seen).length > 1) twoTx.push({ root: group[0].root, folders: group });
    }
    var distinct = {};
    for (var q = 0; q < fileRoots.length; q++) distinct[fileRoots[q].batchId + ' ' + fileRoots[q].root] = true;
    var registryRoots = Array.isArray(registry.registryRoots) ? registry.registryRoots.filter(isHex64) : [];
    for (var r = 0; r < registryRoots.length; r++) distinct['registry ' + registryRoots[r]] = true;
    return {
      root: root,
      // Where the batch data came from (evidence.json registry.source): 'backup-file' means only
      // the holder's backup file says it, not confirmed with VeilCore's registry or Midnight.
      source: source,
      fromBackupFile: fromFile,
      // The batch files are the copy kept in the holder's browser at its last backup, not the
      // registry's answer when the bundle was made (bundle.ts keptCopy).
      keptCopy: source === 'this-device' || (!fromFile && registryRoot(registry, root, batchId) !== null),
      fileRoots: fileRoots,
      registryRoots: registryRoots,
      // More than one root from the backup file (and the registry's).
      disagree: Object.keys(distinct).length > 1,
      // More than one Midnight transaction for one root from the backup file.
      twoTx: twoTx,
      // What VeilCore's registry named for this root since the transaction described here (rule A).
      registryOther: fromFile ? [] : registryOther(registry),
      registryRoot: fromFile ? null : registryRoot(registry, root, batchId),
      // The headings for those two: another batch, not another root, when only the batch id differs.
      registryRootIsBatch: !fromFile && isObject(registry.registryRoot) && registry.registryRoot.root === root,
      asideRoots: fromFile ? null : asideRoots(registry, root, batchId),
      asideHeading: fromFile || !asideList(registry).length ? null : asideNoun(asideList(registry), root, 'roots'),
      otherContract: fromFile ? null : otherContract(registry, current),
      midnight: midnight,
      // The registry's report of the stamp, named as such; what the file itself shows is readStamp's.
      bitcoin: ots && ots.available ? { status: ots.status === 'bitcoin' ? 'bitcoin' : 'pending', file: ots.file || 'proof/root.bin.ots', bitcoinBlockHeight: typeof ots.bitcoinBlockHeight === 'number' ? ots.bitcoinBlockHeight : null } : null,
    };
  }

  /** "2026-10-15 11:00 UTC", as the site prints times (time.ts utcStamp); null for no time. */
  function utc(t) {
    if (typeof t !== 'string' && typeof t !== 'number') return null;
    var d = new Date(t);
    if (isNaN(d.getTime())) return null;
    var iso = d.toISOString();
    return iso.slice(0, 10) + ' ' + iso.slice(11, 16) + ' UTC';
  }

  /**
   * Which date to rely on (RSA review, 29 Nov 2026). A Bitcoin (OpenTimestamps) or Midnight date
   * outranks an RFC 3161 token's: a token is signed with one company's key, and that key could be
   * forged, so a forger can make a token with any time on it. Nobody can move a Bitcoin or Midnight
   * date earlier. Honestly made, a VeilCore token comes a little before its batch's ledger dates at
   * most (a record's own token about an hour, a batch's token minutes), so a token more than
   * TOKEN_EARLY_MS before the earliest ledger date is a conflict to explain, not the record's date.
   * `ledger`: the Bitcoin block time and Midnight times (RFC 3339 text, or milliseconds); `tokens`:
   * each token's time. Anything that isn't a time is skipped. The site uses this same function
   * (veilcore/date-rule.ts), so the bundle's page and the site can't rank dates differently.
   */
  var TOKEN_EARLY_MS = 24 * 60 * 60 * 1000;
  // A time as text must say its offset (Z or +hh:mm): one without would be read in this
  // computer's own time zone, so it is refused, not guessed.
  var WITH_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
  function msOf(t) {
    if (typeof t === 'number') return isFinite(t) ? t : null;
    if (typeof t !== 'string' || !WITH_OFFSET.test(t)) return null;
    var v = Date.parse(t);
    return isNaN(v) ? null : v;
  }
  function dateRule(ledger, tokens) {
    var earliest = null;
    var ls = Array.isArray(ledger) ? ledger : [];
    for (var i = 0; i < ls.length; i++) {
      var v = msOf(ls[i]);
      if (v !== null && (earliest === null || v < earliest)) earliest = v;
    }
    var ts = Array.isArray(tokens) ? tokens : [];
    var conflicts = [];
    for (var j = 0; j < ts.length; j++) {
      var w = msOf(ts[j]);
      conflicts.push(earliest !== null && w !== null && w < earliest - TOKEN_EARLY_MS);
    }
    return {
      ledger: earliest === null ? null : new Date(earliest).toISOString(),
      conflicts: conflicts,
      conflict: conflicts.indexOf(true) >= 0,
    };
  }

  var NETWORK_WORDS = { mainnet: 'Midnight’s main network', preprod: 'Midnight preprod (a test network)', preview: 'Midnight Preview (a test network)' };
  function networkWords(n) {
    if (NETWORK_WORDS[n]) return NETWORK_WORDS[n];
    // A name not in the registry's form (a short lower-case name, anchor-form.ts NAME) is not
    // quoted: with a hidden character taken out it could read as a network it isn't.
    return typeof n === 'string' && /^[a-z][a-z0-9-]{0,31}$/.test(n) ? 'the Midnight network “' + n + '”' : 'a Midnight network whose name in this bundle isn’t in the registry’s form';
  }

  /**
   * The steps to date the record on Midnight, in plain words, with every value written in.
   * README.txt says the same steps (bundle.ts midnightSteps; the site's tests compare them).
   */
  /** "a04de0… (version 1), ef763e… (version 1, claims)": a network's pinned contracts, in full. */
  function pinnedWords(a) {
    return a.pinned.map(function (c) {
      return c.address + ' (version ' + c.version + (c.kind === 'claims' ? ', claims' : '') + ')';
    }).join(', ');
  }

  function midnightSteps(a) {
    var when = utc(a.anchoredAt);
    var out = [];
    if (a.onList === false) {
      // Rule 10.1: only a pinned contract dates anything. No steps: they would date it.
      out.push('Don’t use this transaction to date the record. The bundle says it called contract ' + a.contractAddress + ', which is not one of VeilCore’s main contracts on ' + networkWords(a.network) + '.');
      out.push('Anyone can put a copy of VeilCore’s contract at another address, so only VeilCore’s own addresses count: ' + (a.pinned.length ? pinnedWords(a) : 'this page lists none') + '. Nothing here dates the record.');
      return out;
    }
    out.push(a.explorer
      ? 'Open the Midnight explorer for ' + networkWords(a.network) + ': ' + a.explorer + ' (type the address in yourself).'
      : 'Open a Midnight explorer for ' + networkWords(a.network) + '.');
    out.push('Search for transaction ' + a.txHash + '.' + (a.blockHeight !== null || when
      ? ' ' + (a.fromBackupFile ? 'The holder’s backup file says' : 'VeilCore’s registry reported') + ' it is' + (a.blockHeight !== null ? ' in block ' + a.blockHeight : '') + (when ? (a.blockHeight !== null ? ',' : '') + ' at ' + when : '') + '; the explorer’s own block and time are the ones to rely on.'
      : ''));
    var listed = a.pinned.length ? ' (VeilCore’s contracts on ' + networkWords(a.network) + ': ' + pinnedWords(a) + ')' : '';
    if (a.onList)
      out.push('Check that the transaction succeeded and that it called VeilCore contract version ' + a.contractVersion + ', ' + normAddress(a.contractAddress) + ', and no other VeilCore contract' + listed + '. Note its block and time: that time is the date.');
    else if (a.pinned.length)
      out.push('Check that the transaction succeeded and that it called one of VeilCore’s main contracts and no other VeilCore contract' + listed + '. The bundle doesn’t name the contract, so note which one it called: the date is that contract’s. Note its block and time: that time is the date.');
    else
      out.push('Check that the transaction succeeded and that it called VeilCore’s contract ' + (a.contractAddress || '(the bundle doesn’t name it)') + '. Note its block and time: that time is the date.');
    // Condition 5 of docs/contract-v2.md 7: how version 2 is described until its public switch.
    var v2 = a.onList ? a.contractVersion === 2 : a.onList === null && a.pinned.some(function (c) { return c.version === 2 && c.kind === 'veilcore'; });
    if (v2 && a.network === 'mainnet')
      out.push((a.onList ? '' : 'If it called version 2: ') + 'VeilCore contract version 2 is deployed on mainnet for testing by VeilCore. It is not yet independently reviewed and not for your records.');
    out.push('Check that it wrote this batch root: ' + a.root + '. The batch root is one code that stands for every record in the batch; this record’s proof leads to it.');
    // a.script: a root from a backup file names its own folder's script, or false where none is
    // written for its network (bundle.ts inFolder); otherwise the bundle's proof/ script.
    var script = a.script === false
      ? 'This bundle has no script that reads it for this network.'
      : 'A technical person can run ' + (typeof a.script === 'string' ? plain(a.script) : 'proof/check-on-midnight.mjs') + ' (README.txt, “For technical readers”, says how): it asks a Midnight indexer directly, with no VeilCore server involved, though the code it runs is VeilCore’s published code.';
    out.push('We haven’t confirmed that any Midnight explorer shows the batch root: it sits inside the contract’s state after the call, not in plain text. If yours doesn’t show it, we know of no way to see it without running a command. ' + script + ' This record’s check page on VeilCore’s site does the same look-up in your browser, but that page is VeilCore’s too.');
    out.push('If the transaction succeeded, called that contract and wrote that root, this record existed, unchanged, by that transaction’s time: whoever had it sealed held this record by then. If any of it doesn’t match, nothing here dates the record.');
    return out;
  }

  /** The Bitcoin stamp's steps. README.txt says the same (bundle.ts bitcoinSteps). */
  function bitcoinSteps(pending) {
    return [
      'The batch root was also stamped on Bitcoin with OpenTimestamps. The stamp file is proof/root.bin.ots; the file it stamps is proof/root.bin (the batch root as 32 bytes).',
      'Easiest: on opentimestamps.org, drop in root.bin.ots and then root.bin.',
      'Or with the official OpenTimestamps client, in the proof folder: ots verify root.bin.ots' +
        (pending ? ' (run ots upgrade root.bin.ots first; that needs the internet once).' : '.'),
    ];
  }

  /**
   * Whether the bundle can be used to date the record at all: its fingerprint matches, its
   * proof leads to the batch root, and the key, if it is included, matches. Otherwise the
   * look-up steps are withheld and the page says which check failed.
   */
  function datable(report) {
    var failed = [];
    if (!report.fingerprint || !report.fingerprint.ok) failed.push('the proof code does not match the sealed fields');
    if (report.proof && report.proof.status === 'fail') failed.push('the proof does not lead to the batch root');
    if (report.key && report.key.status === 'fail') failed.push('the key does not match the record');
    // Not in a batch yet: not a failure, but there is nothing to date it with either.
    var notBatched = !report.proof || report.proof.status === 'none';
    return { ok: failed.length === 0 && !notBatched, failed: failed, notBatched: notBatched };
  }

  // ---- everything ----------------------------------------------------------------------

  /**
   * Run every check on an evidence object (evidence.json). `files` are files the person
   * picked to check as well: { name, bytes } (a lab report, root.bin).
   */
  async function checkAll(ev, files, opts) {
    var out = { fingerprint: null, proof: null, key: null, pairing: null, signatures: [], custody: [], lookups: null, files: [], stamp: null, datable: null };
    if (!isObject(ev)) {
      out.fingerprint = { ok: false, reason: 'This is not a VeilCore evidence file.' };
      out.proof = { status: 'none' };
      out.key = { status: 'absent' };
      out.pairing = { status: 'none' };
      out.lookups = { root: null, midnight: [], bitcoin: null };
      out.datable = datable(out);
      return out;
    }
    var record = isObject(ev.record) ? ev.record : null;
    out.fingerprint = await checkFingerprint(record);
    var fingerprint = out.fingerprint.computed;
    var batchRoot = isObject(ev.batch) ? ev.batch.root : undefined;
    out.proof = await checkProof(ev.proof, fingerprint, batchRoot);
    out.key = await checkKey(ev.key, record && record.sealedFields, out.fingerprint.contentHash, fingerprint);
    out.pairing = await checkPairing(ev.labReport);
    out.linkBinding = await checkLinkBinding(ev.labReport, ev.record && ev.record.fingerprint);
    var sigs = Array.isArray(ev.signatures) ? ev.signatures : [];
    for (var i = 0; i < sigs.length; i++) out.signatures.push(await checkSignature(sigs[i], fingerprint, ev.labReport));
    var custody = Array.isArray(ev.custody) ? ev.custody : [];
    for (var c = 0; c < custody.length; c++) out.custody.push(await checkCustody(custody[c], out.signatures, sigs));
    out.lookups = lookups(ev, opts && opts.contracts);
    out.datable = datable(out);
    var embeddedOts = opts && opts.ots instanceof Uint8Array ? opts.ots : null;
    if (embeddedOts) out.stamp = await readStamp(embeddedOts, out.lookups.root);
    // Each root's own checks: its proof leads from this record to its root, and its stamp file
    // (in evidence.json) starts from that root.
    out.fileRoots = [];
    var cs = out.lookups.fileRoots;
    var raw = isObject(ev.registry) && Array.isArray(ev.registry.fileRoots) ? ev.registry.fileRoots : [];
    for (var ci = 0; ci < cs.length; ci++) {
      var src = raw[cs[ci].index] || {};
      var otsBytes = null;
      if (typeof src.ots === 'string') {
        try {
          otsBytes = Uint8Array.from(atob(src.ots), function (ch) { return ch.charCodeAt(0); });
        } catch (e) {
          otsBytes = null;
        }
      }
      out.fileRoots.push({
        proof: await checkProof(src.proof, fingerprint, cs[ci].root),
        stamp: otsBytes ? await readStamp(otsBytes, cs[ci].root) : null,
        tokens: typeof src.tokens === 'number' ? src.tokens : 0,
      });
    }
    var list = Array.isArray(files) ? files : [];
    // The batch roots a chosen root.bin or stamp file may be about: the bundle's, then each folder's.
    var knownRoots = [];
    if (out.lookups.root) knownRoots.push(out.lookups.root);
    for (var kf = 0; kf < cs.length; kf++) if (knownRoots.indexOf(cs[kf].root) < 0) knownRoots.push(cs[kf].root);
    for (var k = 0; k < list.length; k++) {
      var f = list[k];
      var sha = await sha256Hex(f.bytes);
      var entry = { name: f.name, sha256: sha, is: 'other' };
      if (/(^|\/)root\.bin$/.test(f.name)) {
        entry.is = 'root.bin';
        entry.ok = f.bytes.length === 32 && knownRoots.indexOf(toHex(f.bytes)) >= 0;
        // Which folders' batch root it is, for a bundle made from a backup file (review 11, polish 3).
        entry.folders = entry.ok ? cs.filter(function (x) { return x.root === toHex(f.bytes); }).map(function (x) { return x.folder; }) : [];
      } else if (/(^|\/)root\.bin\.ots$/.test(f.name)) {
        entry.is = 'root.bin.ots';
        // The bundle's root, or (a bundle made from a backup file) any folder's root.
        entry.stamp = await readStamp(f.bytes, knownRoots[0] || null);
        for (var kr = 1; kr < knownRoots.length && !(entry.stamp.status === 'bitcoin' || entry.stamp.status === 'pending'); kr++) {
          var again = await readStamp(f.bytes, knownRoots[kr]);
          if (again.status === 'bitcoin' || again.status === 'pending') entry.stamp = again;
        }
        entry.ok = entry.stamp.status === 'bitcoin' || entry.stamp.status === 'pending';
        if (!out.stamp) out.stamp = entry.stamp;
      } else if (record && isObject(record.sealedFields) && Array.isArray(record.sealedFields.files)) {
        // A document record (SPEC 11.11): is it byte for byte one of the files it seals?
        entry.is = 'sealed file';
        var sealedList = record.sealedFields.files;
        var hit = null;
        for (var s = 0; s < sealedList.length; s++) if (isObject(sealedList[s]) && sealedList[s].sha256 === sha) hit = sealedList[s];
        entry.ok = hit !== null;
        entry.sealedName = hit && typeof hit.name === 'string' ? hit.name : null;
      } else if (isObject(ev.labReport) && isHex64(ev.labReport.fileSha256)) {
        entry.is = 'lab report?';
        entry.ok = sha === ev.labReport.fileSha256;
      }
      out.files.push(entry);
    }
    return out;
  }

  return {
    checkAll: checkAll,
    datable: datable,
    midnightSteps: midnightSteps,
    bitcoinSteps: bitcoinSteps,
    readStamp: readStamp,
    checkBitcoinHeaders: checkBitcoinHeaders,
    parseOts: parseOts,
    networkWords: networkWords,
    utc: utc,
    dateRule: dateRule,
    TOKEN_EARLY_MS: TOKEN_EARLY_MS,
    checkFingerprint: checkFingerprint,
    checkProof: checkProof,
    checkKey: checkKey,
    checkPairing: checkPairing,
    checkLinkBinding: checkLinkBinding,
    checkSignature: checkSignature,
    labDocument: labDocument,
    checkCustody: checkCustody,
    custodyDifferences: custodyDifferences,
    fingerprintOf: fingerprintOf,
    foldProof: foldProof,
    lookups: lookups,
    tagged: tagged,
    sha256Hex: sha256Hex,
  };
})();
// The site imports this file as a module too (veilcore/bitcoin/stamp-check.ts reads stamps with it);
// verify-page.ts removes this one line when it copies the file into verify.html.
export { VeilcoreVerify };
