// The record app in German: firma digital in a sealed PDF (../en/firma.ts). "firma digital" and
// "firma electrónica" stay in Spanish: they are the names in Argentine law. DRAFT:
// machine-assisted, to be checked by a fluent speaker before publishing (docs/translations/README.md).
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const firma = {
  'app.doc.firma.checking': 'Suche nach einer Signatur in {name} …',
  'app.doc.firma.digital':
    'Digital signiert (firma digital, Argentinien) von: {who}, Zertifikat ausgestellt von {issuer}',
  'app.doc.firma.electronic':
    'Firma electrónica, keine firma digital: Ein Zertifikat, das niemand geprüft hat, nennt als signierende Person {who}.',
  'app.doc.firma.why.no-chain': 'Das Zertifikat führt nicht zur AC Raíz, Argentiniens Wurzel für die firma digital.',
  'app.doc.firma.why.not-valid-then': 'Das Zertifikat war am Tag der Signatur nicht gültig.',
  'app.doc.firma.why.revoked': 'Laut der Liste des Zertifizierers in der Datei ist das Zertifikat widerrufen.',
  'app.doc.firma.why.key-usage': 'Das Zertifikat ist nicht zum Signieren von Dokumenten bestimmt.',
  'app.doc.firma.broken':
    '{name} hat eine Signatur, die nicht dazu passt: Die Datei wurde nach dem Signieren geändert, oder die Signatur ist beschädigt.',
  'app.doc.firma.unsupported': '{name} hat eine Signatur einer Art, die diese Seite nicht prüfen kann.',
  'app.doc.firma.unreadable': '{name} hat eine Signatur in einem Format, das diese Seite nicht kennt.',
  'app.doc.firma.write': 'Name und Nummer der signierenden Person in diesen Datensatz schreiben',
  'app.doc.firma.writeHelp':
    'Schreibt Name, CUIL oder CUIT und Organisation der signierenden Person sowie die Angaben zum Zertifikat in die Notizen dieses Datensatzes. Jeder, der einen Prüflink erhält, der diesen Datensatz enthält, kann sie lesen; VeilCore nicht. Ohne Häkchen wird nichts über die Signatur geschrieben.',
  'app.doc.firma.noRoom':
    'Nicht alle Angaben zu den Signaturen passen in die Notizen dieses Datensatzes. Kürzen Sie Ihre Notizen oder entfernen Sie das Häkchen bei „{box}“, und versiegeln Sie dann erneut.',
  'app.doc.firma.tooMany':
    'Diese Dateien enthalten mehr als {max} Signaturen, und die Notizen eines Datensatzes fassen die Angaben zu höchstens {max} Signaturen. Entfernen Sie das Häkchen bei „{box}“ oder wählen Sie weniger Dateien, und versiegeln Sie dann erneut.',
  'app.doc.firma.tooManyOne':
    'Diese Datei enthält mehr als {max} Signaturen, und die Notizen eines Datensatzes fassen die Angaben zu höchstens {max} Signaturen. Entfernen Sie das Häkchen bei „{box}“, und versiegeln Sie dann erneut.',
  'app.doc.firma.tooManyEach':
    'Jede dieser Dateien enthält mehr als {max} Signaturen, und die Notizen eines Datensatzes fassen die Angaben zu höchstens {max} Signaturen. Entfernen Sie das Häkchen bei „{box}“, und versiegeln Sie dann erneut.',
  'app.doc.firma.recordedPick': 'Wählen Sie oben die Datei, um es hier selbst zu prüfen.',
  'app.doc.firma.again': 'Hier erneut geprüft, aus der Datei:',
  'app.doc.firma.againSame': 'Dasselbe, was beim Versiegeln gefunden wurde.',
  'app.doc.firma.againDiffers': 'Das ist nicht, was beim Versiegeln gefunden wurde.',
  'app.doc.firma.againNone': 'Hier erneut geprüft: Diese Datei hat keine Signatur, die diese Seite prüfen kann.',
  'app.doc.firma.d.checked': 'In diesem Browser geprüft, ohne einen Schlüssel von VeilCore:',
  'app.doc.firma.d.unchanged': 'Das signierte Dokument ist seit dem Signieren unverändert.',
  'app.doc.firma.d.notWhole':
    'Nach dieser Signatur wurde der Datei etwas hinzugefügt. Der signierte Teil ist unverändert.',
  'app.doc.firma.d.chain': 'Das Zertifikat führt über {issuer} zur {root}.',
  'app.doc.firma.d.unlisted': '{issuer} steht nicht auf der Liste der zugelassenen Zertifizierer vom {date}.',
  'app.doc.firma.d.id': 'Nummer der signierenden Person im Zertifikat: {id}.',
  'app.doc.firma.d.time':
    'Zeitpunkt der Signatur: {time}, laut dem eigenen Computer der signierenden Person. Diese Uhr hat niemand geprüft.',
  'app.doc.firma.d.noTime': 'Die Signatur nennt keinen Zeitpunkt: Das Zertifikat wurde zum Tag der Prüfung geprüft.',
  'app.doc.firma.d.ts':
    'Zeitstempel: {time}, von {tsa}, der zur AC Raíz führt. Das Zertifikat wurde zu diesem Zeitpunkt geprüft.',
  'app.doc.firma.d.tsUntraced':
    'Zeitstempel: {time}, von {tsa}. Er führt nicht zur AC Raíz und wurde daher nicht verwendet.',
  'app.doc.firma.d.revGood':
    'Nicht auf der Liste widerrufener Zertifikate des Zertifizierers vom {date}, die die Datei mitbringt.',
  'app.doc.firma.d.revoked':
    'Widerrufen am {date}, laut der Liste des Zertifizierers vom {crl}, die die Datei mitbringt.',
  'app.doc.firma.d.notChecked': 'Nicht geprüft:',
  'app.doc.firma.d.revNot':
    'Ob das Zertifikat widerrufen war: Die Datei bringt keine Liste widerrufener Zertifikate mit, und die heutige Liste sagt nichts über den Tag der Signatur.',
  'app.doc.firma.d.ocsp': 'Die Datei enthält eine Online-Statusantwort (OCSP), die diese Seite noch nicht liest.',
  'app.doc.firma.d.person':
    'Ob diese Person für das Labor oder das Unternehmen signieren darf: Ein Zertifikat nennt eine Person, auch wenn es zusätzlich eine Organisation nennt.',
  'app.doc.firma.d.content': 'Ob stimmt, was im Dokument steht.',
  'app.doc.firma.d.electronic':
    'Eine firma electrónica ist eine Signatur, aber ohne die Vermutungen der firma digital (Ley 25.506, Art. 5): Wird sie bestritten, muss sie beweisen, wer sich auf sie beruft.',
  'app.doc.firma.electronicChained':
    'Firma electrónica, keine firma digital: signiert von {who}, Zertifikat ausgestellt von {issuer}.',
  'app.doc.firma.digitalNotWhole':
    'Signiert (firma digital) von {who}, Zertifikat ausgestellt von {issuer}, aber der Datei wurde nach dem Signieren etwas hinzugefügt: Was Sie sehen, ist vielleicht nicht, was signiert wurde.',
  'app.doc.firma.digitalFormer':
    'Signiert (firma digital) von {who} mit einem Zertifikat von {issuer}, der heute nicht auf der Liste der zugelassenen Zertifizierer steht.',
  'app.doc.firma.why.restricted': 'Das Zertifikat enthält eine Einschränkung, die diese Seite nicht lesen kann.',
  'app.doc.firma.why.expired-untimed':
    'Das Zertifikat ist abgelaufen, und nur die eigene Uhr der signierenden Person sagt, dass vorher signiert wurde.',
  'app.doc.firma.d.org': 'Das Zertifikat nennt auch {org}. Das zeigt nicht, dass diese Person dafür spricht.',
  'app.doc.firma.d.revStale':
    'Ob das Zertifikat zum Zeitpunkt der Signatur widerrufen war: Die Liste widerrufener Zertifikate in der Datei ist vom {date}, also älter.',
  'app.doc.firma.sealedSays':
    'Die Person, die versiegelt hat, sagt, ihr Browser habe eine Signatur von {who} gefunden ({kind}, Zertifikat von {issuer}). Hier hat das niemand geprüft.',
  'app.doc.firma.recordedPickOwn': 'Zum Prüfen wählen Sie die Datei unten unter „Ist das dieselbe Datei?“.',
  'app.doc.firma.d.laterOnly':
    'Nach dieser Signatur kamen nur weitere Signaturen, Zeitstempel oder Listen widerrufener Zertifikate zur Datei hinzu.',
  'app.doc.firma.d.tsRevoked':
    'Zeitstempel: {time}, von {tsa}. Laut der Liste des Zertifizierers in der Datei ist sein Zertifikat widerrufen, daher wurde er nicht verwendet.',
  'app.doc.firma.digitalSigned':
    'Signiert (firma digital) von {who}, Zertifikat ausgestellt von {issuer}. Diese Prüfung gilt der Fassung, die signiert wurde.',
  'app.doc.firma.addedKnown':
    'Nach dem Signieren hinzugefügt: {what}. Ein PDF-Programm zeigt die ganze Datei, und die kann anders aussehen als die signierte Fassung.',
  'app.doc.firma.addedUnknown':
    'Nach dem Signieren wurde etwas hinzugefügt, das diese Seite nicht erkennen kann. Ein PDF-Programm zeigt die ganze Datei, und die kann anders aussehen als die signierte Fassung.',
  'app.doc.firma.added.signature': 'eine weitere Signatur',
  'app.doc.firma.added.timestamp': 'ein Zeitstempel',
  'app.doc.firma.added.validation': 'Daten, um die Zertifikate später zu prüfen',
  'app.doc.firma.saveSigned': 'Signierte Fassung speichern',
  'app.doc.firma.saveSignedHint':
    'Die Datei genau so, wie sie signiert wurde, ohne das später Hinzugefügte. Öffnen Sie sie, um zu lesen, was signiert wurde.',
  'app.doc.firma.signedFile': '{name} (signierte Fassung)',
} satisfies Partial<AppTranslation>;
