// A document's page can delete the record (11 Dec 2026). Until then DocumentDetail had no
// "Delete this record" (RecordDetail hands a document to it before its own delete panel), while
// the privacy page said a record's page has one. And what a document's delete says is what is
// true of a document: a check link already given out carries the sealed fields itself
// (veilcore/document-link.ts), so it goes on showing them; only a look-up by ID says "deleted".
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { document as en } from '../../i18n/app/en/document';
import { document as de } from '../../i18n/app/de/document';
import { document as es } from '../../i18n/app/es/document';
import { document as fr } from '../../i18n/app/fr/document';
import { document as ja } from '../../i18n/app/ja/document';
import { policyEn } from '../../i18n/privacy-policy/en';
import { policyDe } from '../../i18n/privacy-policy/de';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const read = (rel: string) => fs.readFileSync(path.resolve(HERE, rel), 'utf8');

describe('a document record can be deleted from its page', () => {
  const page = read('./DocumentDetail.tsx');
  const panel = read('../DeleteRecord.tsx');

  it('the page offers the registry delete for every document VeilCore holds, behind a visible heading', () => {
    expect(page).toMatch(/\{!local && \(\s*<Accordion[\s\S]{0,400}data-document-delete=""/);
    expect(page).toMatch(/<DeleteRecord\s+doc\s+record=\{record\}/);
    expect(page).toContain("{t('app.plant.delete.title')}");
    // A record kept on this device only keeps its own delete, which sends nothing.
    expect(page).toMatch(/\{local && \(\s*<Box>\s*<Button color="error" onClick=\{removeFromDevice\}/);
  });

  it('it is the same delete every other record uses', () => {
    expect(panel).toContain('await deleteRecord(record.id)');
    expect(read('../RecordDetail.tsx')).toContain("import { DeleteRecord } from './DeleteRecord';");
  });

  it('says what a check link already given out still shows, on the panel and in the confirm', () => {
    expect(panel).toContain("t(doc ? 'app.doc.delete.text' : 'app.plant.delete.text')");
    expect(panel.match(/app\.doc\.delete\.linkStays/g)?.length).toBe(2);
    const words = en as Record<string, string>;
    expect(words['app.doc.delete.linkStays']).toContain('A check link you already gave someone keeps working.');
    expect(words['app.doc.delete.linkStays']).toContain('whoever has it still sees them');
    // Never the plant's line: a document's check link doesn't say "deleted".
    expect(words['app.doc.delete.text']).not.toMatch(/check links? will say/i);
    expect(words['app.doc.delete.text']).toContain(
      'Looking it up by its record ID will say it was deleted by its holder.',
    );
    for (const pack of [de, es, fr, ja] as Record<string, string>[])
      for (const k of ['app.doc.delete.text', 'app.doc.delete.linkStays', 'app.doc.delete.confirm']) {
        expect(pack[k], k).toBeTruthy();
        expect(pack[k], k).not.toBe(words[k]);
      }
  });

  it('the privacy page says the same, and what a record kept on this device only has instead', () => {
    const policy = policyEn as Record<string, string>;
    expect(policy['m.pp.rights.delete.p']).toContain('“Delete this record” on a record’s page');
    expect(policy['m.pp.rights.delete.p']).toContain(
      'A record kept on this device only has “Delete from this device” instead',
    );
    expect(policy['m.pp.rights.keep.p']).toContain(
      'A document’s check link carries the record’s details itself, so it still shows them, and the record’s date if it had one,',
    );
  });

  it('is not offered while an agreement relies on the document, and no agreement can be made on one', () => {
    // The same check a plant's page makes (RecordDetail.tsx), never a fixed "no".
    expect(page).not.toContain('licensed={false}');
    expect(page).toContain('const licensed = useLicenses().some((l) => l.recordId === record.id);');
    expect(page).toContain('licensed={licensed}');
    // /record/<id>/license typed by hand: a document goes back to its page.
    expect(read('../licensing/TermsBuilder.tsx')).toMatch(
      /if \(record && isDocument\(record\)\) return <Navigate to=\{`\/record\/\$\{record\.id\}`\} replace \/>;/,
    );
  });

  it('an agreement on a document offers no renewal: the address it would open sends a document back', () => {
    const detail = read('../licensing/LicenseDetail.tsx');
    expect(detail).toContain('const renewable = !isDocument(record);');
    // Both buttons that open /record/<id>/license?supersede=…, and nothing else, sit behind it.
    const opens = [
      ...detail.matchAll(
        /\{renewable && \(\s*<Button\s+variant="outlined"\s+onClick=\{\(\) => navigate\(`\/record\/\$\{license\.recordId\}\/license\?supersede=/g,
      ),
    ];
    expect(opens.length).toBe(2);
    expect(detail.match(/license\?supersede=/g)?.length).toBe(2);
  });

  it('the German privacy page says the same in a sentence that reads naturally', () => {
    const de = (policyDe as Record<string, string>)['m.pp.rights.keep.p'];
    expect(de).toContain(
      'Er zeigt sie auch dann noch, wenn Sie den Datensatz gelöscht haben, zusammen mit dem Datum des Datensatzes, falls er eines hatte.',
    );
    expect(de).not.toContain('falls er eines hatte, nachdem');
  });
});
