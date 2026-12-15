// The disclosure receipt follows the contracts. This reads contract/src/*.compact, finds every
// disclose() each exported circuit reaches (through the helper circuits it calls, and the
// Schnorr module), and fails when that set differs from onchain-receipt.ts. Change a circuit's
// disclosures and the receipt must change with it.
//
// It also checks that every circuit a screen can call has a receipt, that every fact has its
// words in every language, and that each screen that sends a step shows the receipt for it.
// Run: npx vitest run src/veilcore/onchain-receipt.test.ts
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LEDGER_FACTS, RECEIPTS, STAYS, receiptFacts, type ReceiptCircuit, type ReceiptFact } from './onchain-receipt';
import { BROWSER_CIRCUITS, CLAIMS_BROWSER_CIRCUITS } from './chain/config';
import { appEn } from '../i18n/app/en';
import { appDe } from '../i18n/app/de';
import { appEs } from '../i18n/app/es';
import { appFr } from '../i18n/app/fr';
import { appJa } from '../i18n/app/ja';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CONTRACT = path.resolve(HERE, '../../../contract/src');
const SRC = path.resolve(HERE, '..');

// ---- a small reader for Compact: enough to find circuits, their bodies and disclose() calls ----

const stripComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, ' ');

/** The index of the bracket that closes the one at `i`. */
const closing = (s: string, i: number): number => {
  const open = s[i];
  const close = open === '(' ? ')' : '}';
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === open) depth++;
    else if (s[j] === close && --depth === 0) return j;
  }
  throw new Error(`unbalanced ${open} at ${i}`);
};

type Circuit = { exported: boolean; body: string };

export const circuitsOf = (src: string, prefix = ''): Record<string, Circuit> => {
  const s = stripComments(src);
  const out: Record<string, Circuit> = {};
  const re = /(export\s+)?(?:pure\s+)?circuit\s+(\w+)\s*(?:<[^>]*>)?\s*\(/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    const params = closing(s, m.index + m[0].length - 1);
    const brace = s.indexOf('{', params);
    const semi = s.indexOf(';', params);
    if (brace === -1 || (semi !== -1 && semi < brace)) continue; // a declaration without a body
    const end = closing(s, brace);
    out[prefix + m[2]] = { exported: !!m[1], body: s.slice(brace + 1, end) };
    re.lastIndex = end;
  }
  return out;
};

const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

/** The argument of every disclose() in a body, whitespace collapsed. */
export const disclosesIn = (body: string): string[] => {
  const out: string[] = [];
  const re = /\bdisclose\s*\(/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(body))) {
    const open = m.index + m[0].length - 1;
    out.push(norm(body.slice(open + 1, closing(body, open))));
  }
  return out;
};

/** Every disclose() a circuit reaches, its own and those of the circuits it calls. */
const reach = (all: Record<string, Circuit>, name: string, seen = new Set<string>()): string[] => {
  if (seen.has(name)) return [];
  seen.add(name);
  const c = all[name];
  const out = disclosesIn(c.body);
  for (const other of Object.keys(all))
    if (other !== name && new RegExp(`\\b${other}\\s*(<[^>]*>)?\\s*\\(`).test(c.body))
      out.push(...reach(all, other, seen));
  return out;
};

const read = (f: string) => fs.readFileSync(path.join(CONTRACT, f), 'utf8');
const SCHNORR = circuitsOf(read('schnorr.compact'), 'Schnorr_');
const CONTRACTS = {
  veilcore: { ...SCHNORR, ...circuitsOf(read('veilcore.compact')) },
  claims: { ...SCHNORR, ...circuitsOf(read('veilcore-claims.compact')) },
};

/** circuit -> its disclosed expressions, sorted, for every exported circuit that discloses anything. */
const fromSources = (): Record<string, { contract: string; disclosed: string[] }> => {
  const out: Record<string, { contract: string; disclosed: string[] }> = {};
  for (const [contract, all] of Object.entries(CONTRACTS))
    for (const [name, c] of Object.entries(all)) {
      if (!c.exported || name.startsWith('Schnorr_')) continue;
      const d = [...new Set(reach(all, name))].sort();
      if (d.length) out[name] = { contract, disclosed: d };
    }
  return out;
};

// ---- ledger writes: what a step reveals beyond its disclose() calls ----

/** The ledger fields a contract declares. */
const ledgerFields = (src: string): string[] =>
  [...stripComments(src).matchAll(/^export\s+(?:sealed\s+)?ledger\s+(\w+)/gm)].map((m) => m[1]);

/** The ledger fields a body writes: assigned, or changed by insert/remove/increment/decrement/resetHistory. */
export const writesIn = (body: string, fields: readonly string[]): string[] =>
  fields.filter(
    (f) =>
      new RegExp(`(?<![\\w.])${f}\\s*=(?!=)`).test(body) ||
      new RegExp(`(?<![\\w.])${f}\\s*\\.\\s*(insert\\w*|remove|increment|decrement|resetHistory)\\s*\\(`).test(body) ||
      new RegExp(
        `(?<![\\w.])${f}\\s*\\.\\s*lookup\\((?:[^()]|\\([^()]*\\))*\\)\\s*\\.\\s*(insert\\w*|remove|increment|decrement)\\s*\\(`,
      ).test(body),
  );

const writesReached = (
  all: Record<string, Circuit>,
  fields: readonly string[],
  name: string,
  seen = new Set<string>(),
): string[] => {
  if (seen.has(name)) return [];
  seen.add(name);
  const out = writesIn(all[name].body, fields);
  for (const other of Object.keys(all))
    if (other !== name && new RegExp(`\\b${other}\\s*(<[^>]*>)?\\s*\\(`).test(all[name].body))
      out.push(...writesReached(all, fields, other, seen));
  return out;
};

const LEDGERS = {
  veilcore: ledgerFields(read('veilcore.compact')),
  claims: ledgerFields(read('veilcore-claims.compact')),
};

/** circuit -> the ledger fields it writes, sorted, for every exported circuit that writes any. */
const writesFromSources = (): Record<string, string[]> => {
  const out: Record<string, string[]> = {};
  for (const [contract, all] of Object.entries(CONTRACTS))
    for (const [name, c] of Object.entries(all)) {
      if (!c.exported || name.startsWith('Schnorr_')) continue;
      const w = [...new Set(writesReached(all, LEDGERS[contract as keyof typeof LEDGERS], name))].sort();
      if (w.length) out[name] = w;
    }
  return out;
};

describe('the receipt names what the ledger writes reveal', () => {
  const writes = writesFromSources();

  it('reads the ledger and its writes (a sanity check on the reader itself)', () => {
    expect(LEDGERS.veilcore).toContain('parentsOf');
    expect(writes.confirmParent).toEqual(expect.arrayContaining(['parentsOf', 'hasOffspring', 'pendingParentOf']));
    // Through a helper (addObligation) and through a map's own counter (lookup(..).increment).
    expect(writes.acceptObligation).toEqual(expect.arrayContaining(['obligationCountOf', 'openObligations']));
    expect(writes.issueLicense).toContain('pendingLicensesBy');
    // Reading is not writing.
    expect(
      writesIn('assert(parentsOf.member(c)); const x = rotationsOf.lookup(o).lessThan(3);', [
        'parentsOf',
        'rotationsOf',
      ]),
    ).toEqual([]);
    expect(writesIn('x == parentsOf', ['parentsOf'])).toEqual([]);
  });

  it('says what writing each ledger field reveals, for every field and no other', () => {
    expect(Object.keys(LEDGER_FACTS).sort()).toEqual([...new Set([...LEDGERS.veilcore, ...LEDGERS.claims])].sort());
  });

  it('every circuit that writes the ledger has a receipt', () => {
    for (const n of Object.keys(writes)) expect(RECEIPTS, n).toHaveProperty(n);
  });

  for (const [name, r] of Object.entries(RECEIPTS))
    it(`${name}: the receipt lists exactly the ledger fields it writes`, () => {
      expect([...r.writes].sort(), `${name}: update onchain-receipt.ts with the contract`).toEqual(writes[name] ?? []);
    });

  it('names the ties and the counts on the steps that make them, and the step on every one', () => {
    expect(receiptFacts(['proposeParent'])).toContain('parentLink');
    expect(receiptFacts(['confirmParent'])).toContain('parentLink');
    expect(receiptFacts(['issueLicense'])).toEqual(expect.arrayContaining(['licenseLink', 'licenseCount']));
    expect(receiptFacts(['countersignLicense'])).toEqual(expect.arrayContaining(['licenseList', 'licenseCount']));
    expect(receiptFacts(['acceptObligation'])).toEqual(expect.arrayContaining(['obligationLink', 'obligationCount']));
    expect(receiptFacts(['anchor'])).toEqual(
      expect.arrayContaining(['keyLink', 'moveCount', 'licenseCount', 'obligationCount']),
    );
    for (const c of Object.keys(RECEIPTS) as ReceiptCircuit[]) expect(receiptFacts([c]).at(-1), c).toBe('step');
  });

  it('a changed write is caught (the check is not vacuous)', () => {
    const changed = circuitsOf(
      read('veilcore.compact').replace('proofSeq.increment(1);', 'proofSeq.increment(1); hasOffspring.insert(c);'),
    );
    const w = [...new Set(writesReached({ ...SCHNORR, ...changed }, LEDGERS.veilcore, 'proveOwnership'))].sort();
    expect(w).not.toEqual([...RECEIPTS.proveOwnership.writes].sort());
  });
});

describe('the receipt follows the contracts', () => {
  const found = fromSources();

  it('reads the sources (a sanity check on the reader itself)', () => {
    expect(Object.keys(found).length).toBeGreaterThanOrEqual(29);
    expect(found.anchor.disclosed).toEqual(['commit(localGeneticSecret())', 'recoveryCommitment']);
    // Through a helper (liveSelf) and through the Schnorr module.
    expect(found.withdrawParent.disclosed).toEqual(['commit(localGeneticSecret())']);
    expect(found.proveAttested.disclosed).toContain('q');
    // A pure helper with no disclose() adds nothing.
    expect(disclosesIn('return x;')).toEqual([]);
  });

  it('lists every circuit that discloses anything, and no other', () => {
    expect(Object.keys(RECEIPTS).sort()).toEqual(Object.keys(found).sort());
  });

  for (const [name, r] of Object.entries(RECEIPTS)) {
    it(`${name}: the receipt names exactly what its disclose() calls reveal`, () => {
      expect(found[name], `${name} is not an exported circuit that discloses anything`).toBeDefined();
      expect(r.contract).toBe(found[name].contract);
      expect(Object.keys(r.disclosed).sort(), `${name}: update onchain-receipt.ts with the contract`).toEqual(
        found[name].disclosed,
      );
    });
  }

  it('a changed disclose() is caught (the check is not vacuous)', () => {
    const changed = circuitsOf(
      read('veilcore.compact').replace(
        'const ch = disclose(challenge);',
        'const ch = disclose(challenge); disclose(extra);',
      ),
    );
    const d = [...new Set(reach({ ...SCHNORR, ...changed }, 'proveOwnership'))].sort();
    expect(d).not.toEqual(Object.keys(RECEIPTS.proveOwnership.disclosed).sort());
  });
});

describe('every step a screen can send has a receipt', () => {
  it('the browser’s circuits are the ones marked as on a screen', () => {
    const onScreen = Object.entries(RECEIPTS)
      .filter(([, r]) => r.screen)
      .map(([n]) => n)
      .sort();
    expect(onScreen).toEqual([...BROWSER_CIRCUITS, ...CLAIMS_BROWSER_CIRCUITS].sort());
  });

  it('dedupes facts and keeps table order', () => {
    expect(receiptFacts(['proveLicense'])).toEqual(['checkPassed', 'listVersion', 'presentation', 'step']);
    expect(receiptFacts(['proposeParent', 'confirmParent'])).toEqual([
      'yourRecord',
      'otherRecord',
      'parentLink',
      'step',
    ]);
  });

  it('has words for every fact in every language', () => {
    const facts = new Set([
      ...Object.values(RECEIPTS).flatMap((r) => Object.values(r.disclosed) as string[]),
      ...(Object.values(LEDGER_FACTS) as string[]),
    ]);
    for (const dict of [appEn, appDe, appEs, appFr, appJa] as Record<string, string>[]) {
      for (const f of facts) expect(dict[`app.receipt.fact.${f}`], f).toBeTruthy();
      for (const s of STAYS) expect(dict[`app.receipt.stay.${s}`], s).toBeTruthy();
    }
  });

  it('says what stays private in the approved words', () => {
    expect(appEn['app.receipt.stay.genetics']).toBe('Genetics and DNA files never leave this device unlocked.');
  });

  it('names everything the registry holds in the clear (api-store.ts PUBLIC_FIELDS and the wire row)', () => {
    const store = fs.readFileSync(path.join(SRC, 'veilcore/api-store.ts'), 'utf8');
    const publicFields = [
      ...(/const PUBLIC_FIELDS = \[([\s\S]*?)\] as const;/.exec(store)?.[1] ?? '').matchAll(/'(\w+)'/g),
    ].map((m) => m[1]);
    // Each field the registry can read, and the words of the sentence that say it.
    const COVERED: Record<string, string> = {
      id: 'the kind of record',
      profile: 'the kind of record',
      recordFingerprint: 'its proof code',
      keyBinding: 'the codes tied to it',
      supersededBy: 'what replaced it',
      receivedFrom: 'where one came from',
      receivedFromCommitment: 'where one came from',
      receivedAt: 'where one came from',
      transferId: 'where one came from',
    };
    expect(publicFields.length).toBeGreaterThan(5);
    const kind = appEn['app.receipt.stay.kind'];
    for (const f of publicFields) {
      expect(COVERED[f], `${f} is public: say so in app.receipt.stay.kind`).toBeDefined();
      expect(kind).toContain(COVERED[f]);
    }
    // Sent beside the sealed box on every row: the name's salted code, the rev, the correction pointer.
    expect(store).toMatch(/\.\.\.publicPart\(item\), \.\.\.nameCodeField\(item\), rev, sealed/);
    expect(kind).toContain('the codes tied to it');
    // A correction's pointer goes in the clear with which fields changed and from when (publicPart).
    const part = /export const publicPart = [\s\S]*?\n\};/.exec(store)?.[0] ?? '';
    for (const f of ['recordId', 'changedFields', 'effectiveAt']) expect(part, f).toContain(f);
    expect(kind).toContain('what replaced it');
    expect(kind).toContain('which fields changed and from when');
    expect(kind).toContain('links between records');
    // The name is sealed; the kind (`profile`) is not.
    expect(publicFields).toContain('profile');
    expect(publicFields).not.toContain('strainName');
  });

  // Each screen that sends a step, and the circuits its receipt must name.
  const SCREENS: Record<string, ReceiptCircuit[]> = {
    'components/flow/LogFlow.tsx': ['anchor'],
    'components/flow/ProvePage.tsx': ['proveOwnership'],
    'components/chain/ProveOwnershipPanel.tsx': ['proveOwnership'],
    'components/chain/PairDnaOnChainPanel.tsx': ['pairDna'],
    'components/chain/FamilyOnChain.tsx': ['proposeParent', 'confirmParent', 'withdrawParent'],
    'components/lab-import/BulkImportPage.tsx': ['anchor'],
    'components/document/ProveNumber.tsx': ['proveValue', 'proveRange'],
    'components/document/LabSignaturePanel.tsx': ['proveAttested'],
    'components/document/TwoRecordClaims.tsx': ['proveDistinct', 'proveUnchanged'],
    'components/licensing/RealLicensePanel.tsx': ['issueLicense', 'revokeLicense'],
    'components/licensing/LicenseInvitePage.tsx': ['countersignLicense'],
    'components/licensing/LicenseProof.tsx': ['proveLicense'],
    'components/licensing/HandOnIssuer.tsx': ['approveTransfer'],
    'components/licensing/HandOnHolder.tsx': ['proposeTransfer', 'withdrawTransfer'],
    'components/licensing/OffspringRoyalty.tsx': [
      'proposeObligation',
      'withdrawObligation',
      'discharge',
      'acceptObligation',
      'rejectObligation',
    ],
    'components/licensing/LenderPage.tsx': ['anchor', 'proposeObligation', 'withdrawObligation', 'discharge'],
  };
  for (const [file, circuits] of Object.entries(SCREENS))
    it(`${file} shows the receipt for ${circuits.join(', ')}`, () => {
      const src = fs.readFileSync(path.join(SRC, file), 'utf8');
      // The circuits named in the file's receipts: <DisclosureReceipt circuits={[...]} />, or
      // a RECEIPT_FOR table the file passes to it.
      const named = [...src.matchAll(/<DisclosureReceipt[^>]*?circuits=\{\[([^\]]*)\]\}/g)]
        .flatMap((m) => [...m[1].matchAll(/'(\w+)'/g)].map((x) => x[1]))
        .concat(
          [...src.matchAll(/RECEIPT_FOR[^=]*=\s*\{([\s\S]*?)\};/g)].flatMap((m) =>
            [...m[1].matchAll(/'(\w+)'/g)].map((x) => x[1]),
          ),
        );
      expect(src).toMatch(/<DisclosureReceipt\b/);
      for (const c of circuits) expect(named, `${file} names ${c} in a receipt`).toContain(c);
    });

  it('every screen circuit is shown by some screen', () => {
    const shown = new Set(Object.values(SCREENS).flat());
    for (const c of [...BROWSER_CIRCUITS, ...CLAIMS_BROWSER_CIRCUITS]) expect(shown.has(c), c).toBe(true);
  });
});

// Where the receipt is folded under "Details and limits" (components/DetailsFold.tsx), one line above
// the button says what goes public. Each line has words for every fact on its step's receipt, in
// every language (the same rule as the two-record line, two-record-claims.test.ts): a fact the
// receipt gains, and this table or the line lacks, fails here until the line says it.
describe('the one line above a folded receipt', () => {
  type Lang = 'en' | 'de' | 'es' | 'fr' | 'ja';
  const LANGS: Record<Lang, Record<string, string>> = { en: appEn, de: appDe, es: appEs, fr: appFr, ja: appJa };
  /**
   * The words for a fact: every one of them is on the line. A list inside the list is a choice
   * of wordings, any one of which says it (the number panel's shorter line, 15 Dec 2026, says
   * "a code for this record, the form and line"; the other lines keep their wording).
   */
  type Words = readonly (string | readonly string[])[];
  const SAYS: Partial<Record<ReceiptFact, Record<Lang, Words>>> = {
    certificate: {
      en: [['the certificate’s proof code', 'a code for this record']],
      de: [['der Prüfcode des Zertifikats', 'ein Code für diesen Datensatz']],
      es: [['el código de prueba del certificado', 'un código de este registro']],
      fr: [['le code de preuve du certificat', 'un code pour cet enregistrement']],
      ja: [['証明書の証明コード', 'この記録を表すコード']],
    },
    certKind: {
      en: [['which form it uses', 'the form and line']],
      de: [['welches Formular es nutzt', 'Formular und Zeile']],
      es: [['qué formulario usa', 'el formulario y la línea']],
      fr: [['le formulaire utilisé', 'le formulaire et la ligne']],
      ja: [['使っているフォームの種類', 'フォームと行']],
    },
    line: {
      en: [['which line', 'the form and line']],
      de: [['welche Zeile', 'Formular und Zeile']],
      es: [['qué línea', 'el formulario y la línea']],
      fr: [['quelle ligne', 'le formulaire et la ligne']],
      ja: [['どの行か', 'フォームと行']],
    },
    comparison: {
      en: [['at most or at least', '“at most” or “at least”']],
      de: [['mindestens oder höchstens', '„höchstens“ oder „mindestens“']],
      es: [['si es al menos o como máximo', '«como máximo» o «al menos»']],
      fr: [['au moins ou au plus', '« au plus » ou « au moins »']],
      ja: [['以上か以下か', '「以下」か「以上」か']],
    },
    limit: {
      en: [['the limit you chose', 'your limit']],
      de: [['die gewählte Grenze', 'Ihre Grenze']],
      es: [['el límite que eligió', 'su límite']],
      fr: [['la limite choisie', 'votre limite']],
      ja: [['選んだ基準値', 'あなたの基準値']],
    },
    value: {
      en: [['the value on that line', 'the number on that line']],
      de: [['der Wert auf dieser Zeile', 'die Zahl auf dieser Zeile']],
      es: [['el valor de esa línea', 'el número de esa línea']],
      fr: [['la valeur de cette ligne', 'le chiffre de cette ligne']],
      ja: [['その行の値', 'その行の数値']],
    },
    labKey: {
      en: ['the lab’s public key', 'names the lab'],
      de: ['der öffentliche Schlüssel des Labors', 'das Labor nennt'],
      es: ['la clave pública del laboratorio', 'que lo nombra'],
      fr: ['la clé publique du laboratoire', 'qui le nomme'],
      ja: ['ラボの公開鍵', 'ラボ名がわかります'],
    },
    signatureCheck: {
      en: ['a check that the lab really signed it'],
      de: ['ein Nachweis, dass das Labor wirklich signiert hat'],
      es: ['una prueba de que el laboratorio de verdad lo firmó'],
      fr: ['une vérification que le laboratoire l’a bien signé'],
      ja: ['ラボが本当に署名したことを示す値'],
    },
    presentation: {
      en: ['a one-time code only they can match'],
      de: ['ein Einmalcode, den nur die prüfende Person zuordnen kann'],
      es: ['un código de un solo uso que solo quien comprueba puede cotejar'],
      fr: ['un code à usage unique que seule la personne qui vérifie peut rapprocher'],
      ja: ['確認する人だけが照合できる1回限りのコード'],
    },
    checkPassed: {
      en: ['that the check passed'],
      de: ['dass die Prüfung bestanden wurde'],
      es: ['que la comprobación pasó'],
      fr: ['la vérification a réussi'],
      ja: ['確認に通ったこと'],
    },
    listVersion: {
      en: ['which version of the license list it matched'],
      de: ['welche Version der Lizenzliste passte'],
      es: ['con qué versión de la lista de licencias coincidió'],
      fr: ['la version de la liste des licences concernée'],
      ja: ['一致したライセンス一覧の版'],
    },
    yourRecord: {
      en: ['your record’s key'],
      de: ['Schlüssel Ihres Datensatzes'],
      es: ['la clave de su registro'],
      fr: ['la clé de votre enregistrement'],
      ja: ['あなたの記録の鍵'],
    },
    issuerRecord: {
      en: ['the licensed record’s key'],
      de: ['Schlüssel des lizenzierten Datensatzes'],
      es: ['la clave del registro licenciado'],
      fr: ['la clé de l’enregistrement concédé'],
      ja: ['ライセンス元の記録の鍵'],
    },
    license: {
      en: ['from the license'],
      de: ['aus der Lizenz'],
      es: ['de la licencia'],
      fr: ['de la licence'],
      ja: ['ライセンスから作ったコード'],
    },
    // "That this license is tied to the licensed record, and whether it is live."
    licenseLink: {
      en: ['tied', 'whether it is live'],
      de: ['verbunden', 'ob sie gilt'],
      es: ['vinculad', 'si está vigente'],
      fr: ['lié', 'si elle est en vigueur'],
      ja: ['結び付いて', '有効かどうか'],
    },
    licenseEntry: {
      en: ['its entry'],
      de: ['ihr Eintrag'],
      es: ['su entrada'],
      fr: ['son entrée'],
      ja: ['登録コード'],
    },
    slot: {
      en: ['place on the public license list'],
      de: ['Platz auf der öffentlichen Lizenzliste'],
      es: ['su lugar en la lista pública de licencias'],
      fr: ['sa place sur la liste publique des licences'],
      ja: ['公開ライセンス一覧', '位置'],
    },
    licenseList: {
      en: ['that the list changed'],
      de: ['dass sich die Liste geändert hat'],
      es: ['que la lista cambió'],
      fr: ['le fait que la liste a changé'],
      ja: ['一覧が変わったこと'],
    },
    licenseCount: {
      en: ['how many licenses the record has'],
      de: ['wie viele Lizenzen der Datensatz hat'],
      es: ['cuántas licencias tiene el registro'],
      fr: ['le nombre de licences de l’enregistrement'],
      ja: ['その記録のライセンス数'],
    },
    // "Which step this was, and that it ties the codes above together."
    step: {
      en: [['which step this was', 'a step number']],
      de: [['welcher Schritt es war', 'eine Schrittnummer']],
      es: [['qué paso fue', 'un número de paso']],
      fr: [['de quelle étape il s’agit', 'un numéro d’étape']],
      ja: [['どの手順か', '手順番号']],
    },
  };
  /** Whether the line says it: the words, or any one of a choice of wordings. */
  const says = (line: string, w: string | readonly string[]): boolean =>
    typeof w === 'string' ? line.includes(w) : w.some((x) => line.includes(x));
  // Not a receipt row, and on every line: the block's date.
  const DATE: Record<Lang, string> = { en: 'the date', de: 'das Datum', es: 'la fecha', fr: 'la date', ja: '日付' };
  const LINES: Record<string, { circuit: ReceiptCircuit; file: string }> = {
    'app.claim.public.range': { circuit: 'proveRange', file: 'components/document/ProveNumber.tsx' },
    'app.claim.public.value': { circuit: 'proveValue', file: 'components/document/ProveNumber.tsx' },
    'app.attest.public': { circuit: 'proveAttested', file: 'components/document/LabSignaturePanel.tsx' },
    'app.lic.proof.public': { circuit: 'proveLicense', file: 'components/licensing/LicenseProof.tsx' },
    'app.lic.real.public': { circuit: 'issueLicense', file: 'components/licensing/RealLicensePanel.tsx' },
    'app.lic.inv.public': { circuit: 'countersignLicense', file: 'components/licensing/LicenseInvitePage.tsx' },
  };
  for (const [key, { circuit, file }] of Object.entries(LINES))
    it(`${key}: every fact on ${circuit}'s receipt is on the line, in every language`, () => {
      const facts = receiptFacts([circuit]);
      for (const lang of Object.keys(LANGS) as Lang[]) {
        const line = LANGS[lang][key];
        expect(line, `${lang} ${key}`).toBeTruthy();
        for (const fact of facts) {
          const words = SAYS[fact];
          expect(words, `no words for the receipt's "${fact}"`).toBeDefined();
          for (const w of words![lang]) expect(says(line, w), `${lang} ${key}: "${fact}" (${String(w)})`).toBe(true);
        }
        expect(line, `${lang} ${key}`).toContain(DATE[lang]);
        // Nothing the receipt doesn't have: a range claim never says the value, a value claim never a limit.
        if (circuit === 'proveRange') for (const w of SAYS.value![lang].flat()) expect(line, lang).not.toContain(w);
        if (circuit === 'proveValue') for (const w of SAYS.limit![lang].flat()) expect(line, lang).not.toContain(w);
      }
      // Shown, with the full receipt under the fold beside it.
      const src = fs.readFileSync(path.join(SRC, file), 'utf8');
      expect(src).toContain(`'${key}'`);
      expect(src).toMatch(/<DetailsFold\b[\s\S]*<DisclosureReceipt\b[\s\S]*<\/DetailsFold>/);
    });

  it('a fact a receipt gains fails until its line says it (the check is not vacuous)', () => {
    const facts = receiptFacts(['proveRange']);
    const without = [SAYS.certificate!.en[0]]
      .flat()
      .reduce((line, w) => line.replace(w, ''), LANGS.en['app.claim.public.range']);
    expect(facts.some((f) => SAYS[f]!.en.some((w) => !says(without, w)))).toBe(true);
  });
});
