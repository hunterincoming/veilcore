// The record app in German: lab results, version 2 (../en/labresult.ts). DRAFT: machine-assisted,
// to be checked by a fluent speaker before publishing (docs/translations/README.md).
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const labresult = {
  'app.lr.kind.numbers': 'Zahlen nach einem veröffentlichten Formular',
  'app.lr.kind.pathogen': 'Erreger- oder Viroidtest',
  'app.lr.kind.match': 'Genotyp-Vergleich mit einem anderen Datensatz',
  'app.lr.kind.lineage': 'Abstammungsprüfung',
  'app.lr.kind.dna-mark': 'DNA-Markierung',
  'app.lr.kind.retraction': 'Rücknahme eines früheren Ergebnisses',
  'app.doc.schema.pathogen': 'Erreger- oder Viroidtest (das Ergebnis)',
  'app.doc.schema.genetic-match': 'Vergleich mit einem anderen Datensatz (das Ergebnis)',
  'app.doc.schema.lineage-check': 'Abstammungsprüfung (das Ergebnis)',
  'app.doc.schema.dna-mark': 'DNA-Markierung (das Ergebnis)',
  'app.doc.schema.lab-retraction': 'Rücknahme eines Laborergebnisses',
  'app.doc.slot.detected': 'Nachgewiesen (1 ja, 0 nein)',
  'app.doc.slot.ct': 'Ct',
  'app.doc.slot.matches': 'Übereinstimmung (1 ja, 0 nein)',
  'app.doc.slot.compared': 'Verglichene Marker',
  'app.doc.slot.differing': 'Abweichende Marker',
  'app.doc.slot.consistent': 'Vereinbar (1 ja, 0 ausgeschlossen)',
  'app.doc.slot.conflictsFirst': 'Konflikte mit dem ersten Elternteil',
  'app.doc.slot.conflictsSecond': 'Konflikte mit dem zweiten Elternteil',
  'app.doc.slot.found': 'Markierung gefunden (1 ja, 0 nein)',
  'app.doc.slot.withdrawn': 'Rücknahme',
  'app.lr.f.kind': 'Art des Ergebnisses',
  'app.lr.f.subject': 'Datensatz, unter dem die Probe geschickt wurde (Prüfcode)',
  'app.lr.f.sampleId': 'Proben-ID',
  'app.lr.f.accession': 'Eingangsnummer des Labors',
  'app.lr.f.method': 'Methode',
  'app.lr.f.panel': 'Markerpanel',
  'app.lr.f.version': '{id}, Version {version}',
  'app.lr.f.tested': 'Prüfdatum',
  'app.lr.f.received': 'Eingangsdatum',
  'app.lr.f.qc': 'Lauf und Qualitätskontrolle',
  'app.lr.f.target': 'Geprüft auf',
  'app.lr.f.sampleType': 'Probenart',
  'app.lr.f.call': 'Ergebnis',
  'app.lr.f.ct': 'Ct des Ziels',
  'app.lr.f.other': 'Verglichen mit einer Probe, geschickt unter (Prüfcode)',
  'app.lr.f.compared': 'Verglichene Marker',
  'app.lr.f.differing': 'Abweichende Marker',
  'app.lr.f.parents': 'Genannte Eltern (Prüfcodes)',
  'app.lr.f.conflicts': 'Konflikte mit jedem genannten Elternteil',
  'app.lr.f.seal': 'Siegel der Markierung (die Sequenz ist nicht darin)',
  'app.lr.f.label': 'Name der Markierung',
  'app.lr.f.code': 'Ergebniscode',
  'app.lr.call.detected': 'Nachgewiesen',
  'app.lr.call.notDetected': 'Nicht nachgewiesen',
  'app.lr.call.match': 'Gleicher Genotyp an den verglichenen Markern',
  'app.lr.call.noMatch': 'Anderer Genotyp an den verglichenen Markern',
  'app.lr.call.consistent': 'Vereinbar mit den genannten Eltern',
  'app.lr.call.excluded': 'Ausgeschlossen',
  'app.lr.call.found': 'Markierung gefunden',
  'app.lr.call.notFound': 'Markierung nicht gefunden',
  'app.lr.call.withdrawn': 'Nimmt das genannte Ergebnis zurück',
  'app.lr.reason.re-test': 'Wiederholungsprüfung',
  'app.lr.reason.correction': 'Korrektur',
  'app.lr.reason.retraction': 'Rücknahme',
  'app.lr.replacesLine': 'Ersetzt Ergebnis {code} ({reason}).',
  'app.lr.note.lineage':
    'Mit einer Abstammung vereinbar heißt nicht, dass sie bewiesen ist: Kein Marker, den das Labor verglichen hat, schließt diese Eltern aus.',
  'app.lr.note.mark':
    'Die Sequenz der Markierung ist versiegelt: Im Ergebnis steht nur ein gesalzener SHA-256-Wert davon. Das Labor, das sie festgehalten hat, hat die Sequenz; sie kann in einem Streitfall mit diesem Siegel geprüft werden. VeilCore markiert und prüft keine DNA.',
  'app.lr.note.never':
    'VeilCore hat diese Probe weder genommen noch geprüft und bürgt nicht für das Ergebnis. Es zeigt, dass der Schlüssel dieses Labors das Ergebnis signiert hat, und das Datum des Stapels zeigt, dass es bis dahin existierte. Dass die Probe aus dem genannten Datensatz stammt, ist die Angabe des Absenders, außer ein Nachweis der Probenkette zeigt mehr.',
  'app.lr.tools.title': 'Laborergebnisse signieren',
  'app.lr.tools.intro':
    'Für Labore: Signieren Sie jedes Ergebnis zusammen mit dem Datensatz, den der Absender für die Probe genannt hat, der Methode, der Proben-ID und Ihrer Eingangsnummer. Jedes Ergebnis wird als Datensatz aufbewahrt, der bei Ihnen liegt, und im nächsten Stapel datiert. Geben Sie jedes Ergebnis als eigene Datei an den Absender dieser Probe.',
  'app.lr.tools.testOnly': 'Laborergebnisse gibt es nur im Testnetz. Auf veilcore.org sind sie noch nicht.',
  'app.lr.tools.setUp': 'Richten Sie zuerst den Signaturschlüssel Ihres Labors ein.',
  'app.lr.tools.single': 'Ein Ergebnis',
  'app.lr.tools.csv': 'Aus einer Tabelle (CSV)',
  'app.lr.tools.open': 'Laborergebnisse signieren',
  'app.lr.tools.check': 'Eine Ergebnisdatei prüfen',
  'app.lr.tools.signedOne': 'Signiert und aufbewahrt',
  'app.lr.tools.signedMany': 'Signiert und aufbewahrt: {n}',
  'app.lr.tools.signedText':
    'Jedes ist ein Datensatz, der bei Ihnen liegt, datiert im nächsten Stapel. Geben Sie jede Datei an den Absender der Probe: Er kann sie prüfen und seinen eigenen Datensätzen hinzufügen.',
  'app.lr.tools.download': 'Ergebnisdatei herunterladen',
  'app.lr.tools.downloadAll': 'Jedes Ergebnis als eigene Datei herunterladen (ZIP)',
  'app.lr.tools.summary': 'Übersicht für Ihr LIMS herunterladen (CSV)',
  'app.lr.tools.bound': 'Der Name Ihres Labors steht darauf.',
  'app.lr.tools.notBound':
    'Signiert und aufbewahrt, aber der Name Ihres Labors steht noch nicht auf {n} davon ({error}). Bis dahin sehen Prüfende nur Ihren Schlüssel: Nutzen Sie unten „Namen Ihres Labors hinzufügen“.',
  'app.lr.tools.markOf': 'Proben-ID: {id}',
  'app.lr.tools.markTab.one':
    'Eine Sequenzdatei einer Markierung ist noch nicht heruntergeladen. Sie bleibt auf dieser Seite angeboten, bis Sie sie herunterladen. Trotzdem wechseln?',
  'app.lr.tools.markTab.other':
    '{count} Sequenzdateien von Markierungen sind noch nicht heruntergeladen. Sie bleiben auf dieser Seite angeboten, bis Sie sie herunterladen. Trotzdem wechseln?',
  'app.lr.tools.markDownloaded': 'Heruntergeladen. Bewahren Sie diese Datei sicher auf.',
  'app.lr.tools.markDownloadAgain': 'Erneut herunterladen',
  'app.lr.tools.marksWaiting.one': '1 Sequenzdatei einer Markierung wartet auf den Download',
  'app.lr.tools.marksWaiting.other': '{count} Sequenzdateien von Markierungen warten auf den Download',
  'app.lr.tools.markKeep':
    'Laden Sie die Sequenzdatei der Markierung herunter und bewahren Sie sie sicher auf. Ohne sie lässt sich die Sequenz in einem Streitfall nicht zeigen, und VeilCore hat keine Kopie.',
  'app.lr.tools.markDownload': 'Sequenzdatei der Markierung herunterladen',
  'app.lr.tools.another': 'Noch eines signieren',
  'app.lr.tools.failed': 'Nichts wurde signiert: {error}',
  'app.lr.tools.rowFailed': 'Nicht signiert: {problem}',
  'app.lr.tools.yours': 'Ergebnisse, die Sie signiert haben',
  'app.lr.tools.none': 'Noch keine.',
  'app.lr.form.kind': 'Art des Ergebnisses',
  'app.lr.form.subject': 'Prüfcode, den der Absender für diese Probe angegeben hat',
  'app.lr.form.subjectHelp':
    'Scannen Sie den QR-Code neben dem Prüfcode im Datensatz der Probe oder auf ihrem Etikett, oder fügen Sie den Code ein (64 Zeichen). Ein USB-Barcodescanner geht auch: In dieses Feld klicken, dann scannen.',
  'app.lr.form.subjectBadCheck':
    'Dieser Code wurde nicht richtig gelesen. Scannen Sie ihn noch einmal. Passiert das mit einem USB-Scanner immer wieder, stellen Sie den Scanner auf dasselbe Tastaturlayout wie diesen Computer ein.',
  'app.lr.form.subjectNotCode':
    'Das ist kein Prüfcode. Scannen Sie den QR-Code neben dem Prüfcode im Datensatz der Probe oder auf ihrem Etikett, oder fügen Sie den 64-stelligen Code ein.',
  'app.lr.form.sampleId': 'Proben-ID (die des Absenders)',
  'app.lr.form.accession': 'Ihre Eingangsnummer',
  'app.lr.form.method': 'Methode oder SOP',
  'app.lr.form.methodVersion': 'Version der Methode',
  'app.lr.form.panel': 'Markerpanel (optional)',
  'app.lr.form.panelVersion': 'Version des Panels',
  'app.lr.form.tested': 'Prüfdatum',
  'app.lr.form.received': 'Eingangsdatum (optional)',
  'app.lr.form.title': 'Name dieses Ergebnisses (optional)',
  'app.lr.form.qc': 'Lauf- und QC-Angaben (optional)',
  'app.lr.form.qcName': 'Kennzahl',
  'app.lr.form.qcValue': 'Wert',
  'app.lr.form.qcAdd': 'Kennzahl hinzufügen',
  'app.lr.form.qcRemove': 'Entfernen',
  'app.lr.form.target': 'Geprüft auf (auswählen oder eingeben, zum Beispiel HLVd)',
  'app.lr.form.sampleType': 'Probenart (Blatt, Wurzel, Blattstiel, Gewebekultur-Pflänzchen, Sammelprobe…)',
  'app.lr.form.call': 'Ergebnis',
  'app.lr.form.ct': 'Ct des Ziels (optional)',
  'app.lr.form.other': 'Prüfcode, unter dem die andere Probe geschickt wurde',
  'app.lr.form.compared': 'Verglichene Marker (optional)',
  'app.lr.form.differing': 'Abweichende Marker (optional)',
  'app.lr.form.parent1': 'Prüfcode des ersten Elternteils',
  'app.lr.form.parent2': 'Prüfcode des zweiten Elternteils (optional)',
  'app.lr.form.conflicts1': 'Konflikte mit dem ersten Elternteil (optional)',
  'app.lr.form.conflicts2': 'Konflikte mit dem zweiten Elternteil (optional)',
  'app.lr.form.sequence': 'Sequenz der Markierung (A, C, G, T)',
  'app.lr.form.sequenceHelp':
    'Fügen Sie die Sequenz oder einen FASTA-Eintrag ein: Kopfzeilen und Leerzeichen werden ignoriert. Wird in diesem Browser versiegelt und nie gesendet. Nur ein gesalzener SHA-256-Wert davon kommt ins Ergebnis.',
  'app.lr.form.markLabel': 'Ihr Name für die Markierung (optional)',
  'app.lr.form.markIntro':
    'Die Markierung ist eine DNA-Sequenz, die Ihr Labor für diese Linie festgehalten hat: eine, die schon in ihrem Genom liegt, oder eine auf das Material aufgebrachte Kennung. VeilCore markiert und prüft keine DNA: Es datiert den signierten Nachweis Ihres Labors.',
  'app.lr.form.compareIntro':
    'Datensätze werden nur mit ihrem Prüfcode genannt. Kein Genotyp kommt ins Ergebnis oder sonst irgendwohin.',
  'app.lr.form.replaces': 'Ersetzt ein früheres Ergebnis von Ihnen (optional)',
  'app.lr.form.withdraws': 'Das Ergebnis, das zurückgenommen wird',
  'app.lr.form.replacesNone': 'Keines',
  'app.lr.form.replacesCode': 'Oder sein Ergebniscode',
  'app.lr.form.reason': 'Warum',
  'app.lr.form.sign': 'Dieses Ergebnis signieren',
  'app.lr.form.signing': 'Wird signiert…',
  'app.lr.form.numbersIntro': 'Geben Sie die Zahlen genau wie in Ihrem Bericht ein.',
  'app.lr.csv.kind': 'Was die Zeilen sind',
  'app.lr.csv.defaults': 'Für jede Zeile gleich (eine Spalte in der Datei geht vor)',
  'app.lr.csv.template': 'Vorlage herunterladen',
  'app.lr.csv.choose': 'CSV-Datei auswählen',
  'app.lr.csv.intro':
    'Eine Zeile pro Probe und Ziel. Jede Zeile wird ein eigenes signiertes Ergebnis. Die Spalte subject kann ein USB-Barcodescanner füllen: Klicken Sie eine Zelle darin an und scannen Sie den QR-Code jeder Probe.',
  'app.lr.csv.ready':
    '{ok} bereit zum Signieren. {bad} werden nicht signiert: Korrigieren Sie sie und signieren Sie sie erneut.',
  'app.lr.csv.empty': 'Die Datei hat keine Zeilen unter der Kopfzeile.',
  'app.lr.csv.columns':
    'Der Datei fehlt eine Spalte für: {cols}. Jede Zeile braucht sie; die Vorlage hat alle Spalten.',
  'app.lr.csv.row': 'Zeile {line}: {problem}',
  'app.lr.csv.sign.one': '{count} Ergebnis signieren',
  'app.lr.csv.sign.other': '{count} Ergebnisse signieren',
  'app.lr.csv.progress': '{done} von {total} signiert…',
  'app.lr.csv.needs': 'Jede Zeile braucht diese Spalten:',
  'app.lr.csv.col.subject': 'der Prüfcode, den der Absender für die Probe angegeben hat',
  'app.lr.csv.col.sampleId': 'die Proben-ID des Absenders',
  'app.lr.csv.col.accession': 'die Referenz Ihres Labors für die Probe',
  'app.lr.csv.col.typed': 'oder einmal oben eingeben, für alle Zeilen',
  'app.lr.csv.col.result.pathogen': '„detected“ oder „not detected“',
  'app.lr.csv.col.result.match': '„match“ oder „no match“',
  'app.lr.csv.col.result.lineage': '„consistent“ oder „excluded“',
  'app.lr.csv.col.other': 'der Prüfcode des verglichenen Datensatzes',
  'app.lr.csv.col.parent': 'der Prüfcode eines Elternteils (parent 2 für den anderen, wenn beide geprüft wurden)',
  'app.lr.csv.also.pathogen':
    'Ebenfalls gelesen, wenn vorhanden: tested (wenn leer, das Datum oben), received, ct, jede Spalte „qc: …“, replaces und reason.',
  'app.lr.csv.also.match':
    'Ebenfalls gelesen, wenn vorhanden: tested (wenn leer, das Datum oben), received, other sample id, panel, panel version, compared, differing, jede Spalte „qc: …“, replaces und reason.',
  'app.lr.csv.also.lineage':
    'Ebenfalls gelesen, wenn vorhanden: tested (wenn leer, das Datum oben), received, panel, panel version, compared, conflicts 1, conflicts 2, jede Spalte „qc: …“, replaces und reason.',
  'app.lr.csv.templateHas': 'Die Vorlage hat alle Spalten und eine Beispielzeile.',
  'app.lr.csv.readyAll': '{ok} bereit zum Signieren.',
  'app.lr.tools.run': 'Durchgang {run} von {runs}: Zeilen {first} bis {last}, {n} signiert',
  'app.lr.tools.runOne': 'Durchgang {run} von {runs}: Zeile {first}, {n} signiert',
  'app.lr.tools.runDownload': 'Durchgang {run} herunterladen',
  'app.lr.tools.runFailed.one':
    'Durchgang {run} von {runs} konnte nicht gespeichert werden ({error}). Dieser und alle folgenden Durchgänge wurden nicht signiert: {count} Zeile, in der Übersicht als nicht signiert aufgeführt. Die Durchgänge davor sind signiert. Wählen Sie dieselbe Datei erneut: Bereits signierte Zeilen werden erkannt und übersprungen.',
  'app.lr.tools.runFailed.other':
    'Durchgang {run} von {runs} konnte nicht gespeichert werden ({error}). Dieser und alle folgenden Durchgänge wurden nicht signiert: {count} Zeilen, in der Übersicht als nicht signiert aufgeführt. Die Durchgänge davor sind signiert. Wählen Sie dieselbe Datei erneut: Bereits signierte Zeilen werden erkannt und übersprungen.',
  'app.lr.tools.unsure.heading': 'Keine eindeutige Antwort vom Register',
  'app.lr.tools.unsure.single':
    'Das Register hat keine eindeutige Antwort gegeben ({error}): Diese Ergebnisse wurden vielleicht gespeichert, vielleicht nicht. Wählen Sie dieselbe Datei erneut: Gespeicherte Zeilen werden erkannt und übersprungen, die übrigen werden signiert. Die Übersicht führt diese Zeilen als nicht bestätigt auf.',
  'app.lr.tools.unsure.run':
    'Durchgang {run} von {runs} hat keine eindeutige Antwort vom Register erhalten ({error}): Er wurde vielleicht gespeichert, vielleicht nicht.',
  'app.lr.tools.unsure.before': 'Die Durchgänge davor sind signiert.',
  'app.lr.tools.unsure.after': 'Die Durchgänge danach wurden nicht signiert.',
  'app.lr.tools.unsure.again':
    'Wählen Sie dieselbe Datei erneut: Gespeicherte Zeilen werden erkannt und übersprungen, die übrigen werden signiert. Die Übersicht führt die Zeilen dieses Durchgangs als nicht bestätigt auf.',
  'app.lr.tools.unsure.waiting':
    'Das Register war nicht erreichbar, daher lässt sich nicht prüfen, was es gespeichert hat. Bis es antwortet, wird nichts weiter signiert: Versuchen Sie es gleich noch einmal.',
  'app.lr.tools.unsure.checked':
    'Beim Register nachgefragt: Gespeicherte Zeilen werden jetzt erkannt. Sehen Sie sich die Zeilen noch einmal an und signieren Sie dann.',
  'app.lr.tools.unsure.form':
    'Das Register hat keine eindeutige Antwort gegeben ({error}): Dieses Ergebnis wurde vielleicht gespeichert, vielleicht nicht. Tippen Sie erneut auf „Dieses Ergebnis signieren“: Diese Seite fragt zuerst beim Register nach, damit ein gespeichertes Ergebnis nicht noch einmal signiert wird.',
  'app.lr.tools.unsure.formFound':
    'Beim Register nachgefragt: Dieses Ergebnis wurde doch gespeichert. Es steht unter „Ergebnisse, die Sie signiert haben“. Nichts Neues wurde signiert.',
  'app.lr.tools.unsigned': 'Nicht signierte Zeilen: {n}. Die Übersicht führt jede mit dem Grund auf.',
  'app.lr.csv.runs':
    'Mehr als {n} Zeilen: Sie werden in {runs} Durchgängen zu höchstens {n} nacheinander signiert. Jeder Durchgang wird für sich gespeichert, und Sie können jeden einzeln herunterladen.',
  'app.lr.csv.tooMany':
    'Diese Datei hat {rows} Zeilen, und eine Datei signiert höchstens {n}, in Durchgängen zu {size}. Nichts wurde gelesen: Teilen Sie sie und beginnen Sie die nächste Datei bei Zeile {next}.',
  'app.lr.csv.missing': 'Fehlt: {cols}.',
  'app.lr.csv.dupes.one':
    '{count} dieser Zeilen wurde in diesem Browser schon signiert: derselbe Datensatz, dieselbe Proben-ID, Accession und dasselbe Ergebnis (Zeile {rows}). Erneut signiert, gibt es sie doppelt.',
  'app.lr.csv.dupes.other':
    '{count} dieser Zeilen wurden in diesem Browser schon signiert: derselbe Datensatz, dieselbe Proben-ID, Accession und dasselbe Ergebnis (Zeilen {rows}). Erneut signiert, gibt es jede doppelt.',
  'app.lr.csv.dupesSkip': 'Überspringen: nur die neuen Zeilen signieren',
  'app.lr.csv.dupesAgain': 'Erneut signieren',
  'app.lr.csv.nothingNew': 'Nichts Neues zu signieren.',
  'app.lr.tools.skipped.one':
    '{count} Zeile übersprungen, die in diesem Browser schon signiert war. Die Übersicht führt sie mit dem Code, unter dem sie signiert wurde.',
  'app.lr.tools.skipped.other':
    '{count} Zeilen übersprungen, die in diesem Browser schon signiert waren. Die Übersicht führt jede mit dem Code, unter dem sie signiert wurde.',
  'app.lr.form.subjectEnd': 'Letzte 6 Zeichen dieses Prüfcodes',
  'app.lr.form.subjectEndCheck':
    'Prüfen Sie, ob sie mit dem Ende des Prüfcodes übereinstimmen, den der Absender für diese Probe angegeben hat (auf seinem Zertifikat oder seiner Datensatzseite).',
  'app.lr.problem.unreadable': 'Es kann nicht gelesen werden.',
  'app.lr.problem.format': 'Es ist kein Laborergebnis der Version 2.',
  'app.lr.problem.kind': 'Diese Art von Ergebnis gibt es in diesem Format nicht.',
  'app.lr.problem.subject': 'Der Prüfcode des geprüften Datensatzes hat 64 Hex-Zeichen.',
  'app.lr.problem.sampleId': 'Geben Sie die Proben-ID ein: eine Zeile.',
  'app.lr.problem.accession': 'Geben Sie Ihre Eingangsnummer ein: eine Zeile.',
  'app.lr.problem.method': 'Nennen Sie die Methode und ihre Version.',
  'app.lr.problem.panel': 'Nennen Sie das Panel und seine Version, oder keines von beiden.',
  'app.lr.problem.tested':
    'Das Prüfdatum ist ein echtes Datum. Schreiben Sie es als JJJJ-MM-TT (03/11/2026 kann der 3. November oder der 11. März sein).',
  'app.lr.problem.received': 'Das Eingangsdatum ist ein echtes Datum, nicht nach dem Prüfdatum.',
  'app.lr.problem.qc': 'Jede Kennzahl braucht einen Namen und einen Wert, höchstens 8, Namen nicht doppelt.',
  'app.lr.problem.result': 'Wählen Sie das Ergebnis.',
  'app.lr.problem.target': 'Nennen Sie, worauf geprüft wurde.',
  'app.lr.problem.sampleType': 'Nennen Sie die Probenart.',
  'app.lr.problem.ct':
    'Ct ist eine Zahl unter 100 mit höchstens zwei Nachkommastellen (24.13, nicht 24.1287). Runden Sie in der Datei so, wie Ihr Bericht es zeigt.',
  'app.lr.problem.other': 'Nennen Sie den anderen Datensatz mit seinem Prüfcode, nicht den der Probe selbst.',
  'app.lr.problem.parents':
    'Nennen Sie ein oder zwei Elternteile mit Prüfcode, jedes einmal, nicht den Datensatz der Probe selbst.',
  'app.lr.problem.counts': 'Anzahlen sind ganze Zahlen, und es können nicht mehr abweichen als verglichen wurden.',
  'app.lr.problem.seal': 'Eine Markierung hat 10 bis 100.000 Buchstaben, nur A, C, G oder T.',
  'app.lr.problem.label': 'Der Name der Markierung ist eine Zeile.',
  'app.lr.problem.replaces': 'Nennen Sie das ersetzte Ergebnis mit seinem 64-stelligen Code und einem Grund.',
  'app.lr.problem.form': 'Wählen Sie das Formular der Zahlen.',
  'app.lr.problem.file': 'Die Ergebnisangabe ist nicht die, die das Labor signiert hat.',
  'app.lr.problem.issued': 'Das Datum des Datensatzes ist nicht das Prüfdatum.',
  'app.lr.problem.calls':
    'Die signierten Zahlen passen nicht zum Ergebnis, oder eine, die das Verglichene nennt, fehlt.',
  'app.lr.problem.signature':
    'Die Signatur stimmt nicht: Sie wurde nicht mit diesem Schlüssel für dieses Ergebnis erstellt.',
  'app.lr.check.title': 'Ein Laborergebnis prüfen',
  'app.lr.check.intro':
    'Wählen Sie die Ergebnisdatei, die Ihnen ein Labor gegeben hat. Sie wird in diesem Browser geprüft. Nichts daraus wird gesendet, außer Sie fragen nach dem Namen des Labors: Dann geht nur der Code des Ergebnisses an das Register.',
  'app.lr.check.choose': 'Ergebnisdatei auswählen',
  'app.lr.check.viabilityTestOnly':
    'Das ist ein Lebensfähigkeitsergebnis (ein Test vor oder nach einem Abtötungsschritt). Diese gibt es vorerst nur im Testnetz, deshalb liest diese Seite es nicht.',
  'app.lr.check.bad': 'Dieses Ergebnis kann nicht verwendet werden: {problem}',
  'app.lr.check.looking': 'Es wird nachgeschlagen, wessen Schlüssel das ist…',
  'app.lr.check.noSalt':
    'Dieses Ergebnis wurde signiert, bevor die Namen von Laboren auf Ergebnissen gesalzen wurden. Deshalb wird der Name des Labors nicht nachgeschlagen: Die alte Art der Namensverknüpfung konnte zeigen, welchen Eintrag ein Labor untersucht hat. Die Signatur ist weiterhin gültig. Damit der Name des Labors angezeigt wird, bitten Sie das Labor, das Ergebnis neu zu signieren.',
  'app.lr.check.replacedBy': 'Ersetzt durch Ergebnis {code}, signiert mit demselben Schlüssel ({reason}).',
  'app.lr.check.namesOther':
    'Es nennt Ergebnis {code} als ersetzt. Dieses Ergebnis ist nicht in dieser Datei, oder ein anderer Schlüssel hat es signiert, also ändert sich hier nichts daran.',
  'app.lr.check.disputeTitle': 'Im Streitfall: die Sequenzdatei der Markierung prüfen',
  'app.lr.check.disputeText':
    'Das Labor, das die Markierung festgehalten hat, bewahrt eine Datei mit der Sequenz auf. Wählen Sie sie, um zu sehen, ob es die in diesem Ergebnis versiegelte Sequenz ist. Sie wird hier geprüft und nicht gesendet.',
  'app.lr.check.disputeChoose': 'Sequenzdatei auswählen',
  'app.lr.check.disputeYes':
    'Sie passt: Das ist die Sequenz, die das Labor bis zum Datum dieses Ergebnisses versiegelt hat ({n} Buchstaben). Ob eine strittige Pflanze sie trägt, braucht eine neue Prüfung dieser Pflanze.',
  'app.lr.check.disputeNo': 'Sie passt nicht zum Siegel dieses Ergebnisses.',
  'app.lr.check.disputeBad': 'Diese Datei ist keine Sequenzdatei einer Markierung.',
  'app.lr.check.add': 'Als Datensatz hinzufügen, der bei Ihnen liegt',
  'app.lr.check.addText':
    'Diese Probe wurde unter einem Ihrer Datensätze geschickt. Fügen Sie das Ergebnis diesem Datensatz hinzu, um die Signatur des Labors auf Midnight zu veröffentlichen. Dann können Sie das Ergebnis zeigen (zum Beispiel „nicht nachgewiesen“), ohne den Rest zu zeigen.',
  'app.lr.check.open': 'Datensatz öffnen',
  'app.lr.check.find': 'Den Datensatz finden, unter dem diese Probe geschickt wurde',
  'app.lr.check.finding': 'Ihre Datensätze werden durchsucht…',
  'app.lr.check.notYours':
    'Die Probe stammt aus keinem Datensatz in diesem Browser, also gibt es nichts, dem sie hinzugefügt werden kann.',
  'app.lr.check.yours': 'Sie haben dieses Ergebnis signiert: Es ist in Ihren Datensätzen.',
  'app.lr.check.signedHere': 'Sie haben dieses Ergebnis signiert.',
  'app.lr.check.autoFinding': 'Es wird in Ihren Datensätzen gesucht…',
  'app.lr.panelTitle': 'Laborergebnis',
  'app.lr.inReport': 'Das signierte Ergebnis des Labors zu diesem Bericht ({kind}):',
  'app.lr.out.title': 'Ein signiertes Ergebnis zu diesem Bericht (optional)',
  'app.lr.out.text':
    'Gebunden an den Datensatz dieser Lieferung, mit Methode und Probe. Es wird in einen Datensatz versiegelt, den Sie signieren, und mit dem Bericht verschlossen gesendet. Der Züchter kann das Ergebnis zeigen, ohne den Rest zu zeigen.',
  'app.lr.f.otherSampleId': 'ID der anderen Probe',
  'app.lr.f.counts': '({compared} Marker verglichen, {differing} abweichend)',
  'app.lr.note.match':
    'Eine Übereinstimmung heißt, dass beide Proben an den verglichenen Markern dieselben Werte ergaben, nach der eigenen Regel des Labors. Sie heißt nicht, dass es dieselbe Pflanze oder dieselbe Sorte ist, und sagt nichts über Marker, die nicht verglichen wurden.',
  'app.lr.note.current':
    'Das hat das Labor signiert, geprüft am {tested}. Ein späteres Ergebnis kann es ersetzen: Fragen Sie das Labor oder den Inhaber nach dem neuesten Ergebnis für diese Probe.',
  'app.lr.tools.downloadOne': 'Herunterladen',
  'app.lr.tools.archive': 'Alle Ergebnisse in einer Datei herunterladen (für Ihre Unterlagen, nicht zum Versenden)',
  'app.lr.tools.withdrawFailed':
    'Ergebnis {code} trägt noch den Namen Ihres Labors: Die Rücknahme ist fehlgeschlagen ({error}). Signieren Sie die Rücknahme erneut in dem Browser, in dem {code} signiert wurde.',
  'app.lr.tools.markFirst': 'Speichern Sie die Sequenzdatei der Markierung, bevor Sie ein weiteres Ergebnis signieren.',
  'app.lr.tools.nameRetry': 'Namen Ihres Labors zu {n} Ergebnissen hinzufügen',
  'app.lr.tools.nameLeft':
    'Zu {named} hinzugefügt. {left} fehlen noch ({error}): Versuchen Sie es in einer Minute erneut.',
  'app.lr.tools.nameDone': 'Der Name Ihres Labors steht jetzt auf {named} weiteren Ergebnissen.',
  'app.lr.form.qcUsual': 'Die üblichen qPCR-Laufangaben hinzufügen',
  'app.lr.form.otherSampleId': 'ID der anderen Probe (optional)',
  'app.lr.problem.csvResult':
    'Diese Ergebniszelle passt nicht zu dieser Art von Ergebnis (bei einem Erregertest: nachgewiesen oder nicht nachgewiesen).',
  'app.lr.problem.inconclusive':
    'Nur nachgewiesen oder nicht nachgewiesen kann signiert werden. Ein unklares oder ungültiges Ergebnis wird nicht signiert: Prüfen Sie erneut und signieren Sie die Wiederholung.',
  'app.lr.problem.future': 'Das Prüfdatum liegt nach morgen. Prüfen Sie es.',
  'app.lr.problem.duplicate':
    'Dieselbe Eingangsnummer, Probe und dasselbe Ziel stehen schon in einer anderen Zeile dieser Datei.',
  'app.lr.check.nameText':
    'Um den Namen des Labors zu zeigen, wird der Code des Ergebnisses an das Register gesendet, das die eigene Bindung des Labors nachschlägt. Sonst wird nichts aus der Datei gesendet.',
  'app.lr.check.nameFind': 'Namen des Labors finden',
  'app.lr.check.replaced':
    'Das Labor hat dieses Ergebnis durch ein späteres ersetzt. Seine Signatur stimmt weiterhin: Das hat das Labor signiert, aber fragen Sie das Labor oder den Inhaber nach dem neuesten Ergebnis für diese Probe.',
  'app.lr.check.withdrawn':
    'Dieses Labor steht nicht mehr hinter diesem Ergebnis. Die Signatur stimmt weiterhin. Es wurde vielleicht durch ein späteres Ergebnis ersetzt: Fragen Sie das Labor oder den Inhaber nach dem neuesten Ergebnis für diese Probe.',
  'app.lr.claim.onlyCall':
    'Dieser Beleg umfasst nur das Ergebnis. Worauf geprüft oder was verglichen wurde, steht in der Ergebnisdatei des Labors, nicht in diesem Beleg. Wenn Sie die Datei haben, wählen Sie sie: Sie wird hier gegen diesen Beleg geprüft und nicht gesendet.',
  'app.lr.claim.choose': 'Ergebnisdatei des Labors auswählen',
  'app.lr.claim.same': 'Die Ergebnisdatei gehört zu demselben signierten Ergebnis wie dieser Beleg:',
  'app.lr.claim.otherResult': 'Diese Datei gehört zu einem anderen Ergebnis, nicht zu dem dieses Belegs.',
  'app.lr.tools.markLeaveKept.one':
    'Eine Sequenzdatei einer Markierung ist nicht heruntergeladen. Wenn Sie in VeilCore woandershin gehen, wird sie auf dieser Seite weiter angeboten, wenn Sie zurückkommen. Wenn Sie diesen Tab schließen oder neu laden, ist sie endgültig verloren, und ihr Siegel lässt sich in keinem Streitfall mehr öffnen. Trotzdem gehen?',
  'app.lr.tools.markLeaveKept.other':
    '{count} Sequenzdateien von Markierungen sind nicht heruntergeladen. Wenn Sie in VeilCore woandershin gehen, werden sie auf dieser Seite weiter angeboten, wenn Sie zurückkommen. Wenn Sie diesen Tab schließen oder neu laden, sind sie endgültig verloren, und ihre Siegel lassen sich in keinem Streitfall mehr öffnen. Trotzdem gehen?',
  'app.lr.problem.ctMissing':
    'Ein nachgewiesenes Ergebnis ohne Ct (Undetermined, N/A, >40) widerspricht sich. Prüfen Sie, ob die Spalten für Ergebnis und Ct vertauscht sind.',
  'app.lr.problem.bindingSalt':
    'Das Salz für den Namen des Labors hat nicht seine Form: 64 Hexadezimalzeichen, nicht alle gleich.',
  // ---- viability (../en/labresult.ts) ----
  'app.lr.kind.viability': 'Lebensfähigkeitstest vor oder nach einem Abtötungsschritt',
  'app.doc.schema.viability': 'Lebensfähigkeitstest (das Ergebnis)',
  'app.doc.slot.recovered': 'Lebensfähige Organismen nachgewiesen (1 ja, 0 keine)',
  'app.doc.slot.stage': 'Probe genommen (0 vor dem Abtötungsschritt, 1 danach)',
  'app.lr.f.stage': 'Probe genommen',
  'app.lr.f.batch': 'Charge oder Los',
  'app.lr.f.killStep': 'Abtötungsschritt (wie vom Absender angegeben)',
  'app.lr.f.recovers': 'Was der Test erfasst',
  'app.lr.f.portion': 'Geprüfte Teilmenge',
  'app.lr.f.cultures': 'Nährmedien und Bebrütung',
  'app.lr.f.culture': '{medium}: {time} bei {temperature}',
  'app.lr.f.lod': 'Nachweisgrenze',
  'app.lr.f.count': 'Ergebnis, wie berichtet',
  'app.lr.f.controls': 'Kontrollen',
  'app.lr.f.positiveGrew': 'Positivkontrolle ({control}) gewachsen',
  'app.lr.f.negativeClean': 'Negativkontrolle ohne Wachstum',
  'app.lr.f.sampled': 'Datum der Probenahme',
  'app.lr.f.strain': 'Stammdatensatz, aus dem die Charge hergestellt wurde (Prüfcode)',
  'app.lr.f.before': 'Genanntes Ergebnis der Probe vor dem Abtötungsschritt (Code)',
  'app.lr.stage.before': 'Vor dem Abtötungsschritt',
  'app.lr.stage.after': 'Nach dem Abtötungsschritt',
  'app.lr.call.recovered': 'Lebensfähige Organismen nachgewiesen',
  'app.lr.call.noneRecovered': 'Keine lebensfähigen Organismen nachgewiesen',
  'app.lr.note.noneRecovered':
    'Das Labor hat in {portion} keine lebensfähigen Organismen nachgewiesen, mit {method} (Version {version}) und einer Nachweisgrenze von {lod}.',
  'app.lr.note.recovered': 'Das Labor hat in {portion} lebensfähige Organismen nachgewiesen, mit {method}.',
  'app.lr.note.viabilityLimits':
    'Das ist, was das Labor in der geprüften Teilmenge unter diesen Bedingungen nachgewiesen hat, und nicht mehr. Ein Test erfasst nur, was auf seinen Nährmedien, in seiner Zeit und bei seiner Temperatur oberhalb seiner Nachweisgrenze wächst: Geschädigte, ruhende (Sporen) oder anders anspruchsvolle Organismen wachsen womöglich nicht, und eine Teilmenge steht nicht unbedingt für die ganze Charge. Dass die Probe aus dieser Charge und die Charge aus diesem Stamm stammt, ist die Angabe des Absenders.',
  'app.lr.note.strain':
    'Der Stammdatensatz ist nur mit seinem Prüfcode genannt: Nichts aus diesem Datensatz steht in diesem Ergebnis.',
  'app.lr.form.viabilityIntro':
    'Für eine Probe, die vor oder nach einem Abtötungsschritt genommen wurde, etwa einer Wärmebehandlung oder einer Inaktivierung. Tragen Sie ein, was in Ihrem Bericht steht. Signieren Sie nur einen gültigen Lauf: Die Positivkontrolle ist gewachsen und, falls Sie eine angesetzt haben, die Negativkontrolle nicht.',
  'app.lr.form.read': 'Datum abgelesen (Ende der Bebrütung)',
  'app.lr.form.batch': 'Chargen- oder Losnummer',
  'app.lr.form.stage': 'Wann die Probe genommen wurde',
  'app.lr.form.killStep': 'Abtötungsschritt: Verfahren und Parameter',
  'app.lr.form.killStepHelp': 'Wie vom Absender angegeben, zum Beispiel „Dampf, 95 °C Kerntemperatur für 30 min“.',
  'app.lr.form.beforePick': 'Das Ergebnis der Probe vor dem Abtötungsschritt für diese Charge (optional)',
  'app.lr.form.beforeCode': 'Oder sein Ergebniscode',
  'app.lr.form.before': 'Code des Ergebnisses der Probe vor dem Abtötungsschritt (optional)',
  'app.lr.form.beforeHelp':
    'Verknüpft dieses Ergebnis mit dem Ergebnis der Probe vor dem Abtötungsschritt aus derselben Charge, von Ihrem Labor signiert.',
  'app.lr.form.strain': 'Prüfcode des Stammdatensatzes, aus dem die Charge hergestellt wurde',
  'app.lr.form.strainHelp':
    'Vom Absender: 64 Zeichen. Nur der Code kommt in das Ergebnis, nichts aus dem Datensatz. Er kann derselbe wie der der Probe sein.',
  'app.lr.form.sampled': 'Datum der Probenahme',
  'app.lr.form.recovers': 'Was der Test erfasst (der Produktionsstamm, Hefen und Schimmelpilze gesamt …)',
  'app.lr.form.portion': 'Geprüfte Teilmenge und ihre Menge (25 g Futtermehl in 225 ml Bouillon …)',
  'app.lr.form.cultures': 'Nährmedien und Bebrütung',
  'app.lr.form.culture.medium': 'Nährmedium',
  'app.lr.form.culture.time': 'Dauer',
  'app.lr.form.culture.temperature': 'Temperatur',
  'app.lr.form.cultureAdd': 'Nährmedium hinzufügen',
  'app.lr.form.lodValue': 'Nachweisgrenze',
  'app.lr.form.unit': 'Einheit (KBE/g, KBE je 25 g …)',
  'app.lr.form.countValue': 'Anzahl wie berichtet (optional: leer lassen, wenn das Verfahren keine liefert)',
  'app.lr.form.positive': 'Positivkontrolle (Organismus und Menge)',
  'app.lr.form.positiveGrew': 'Positivkontrolle',
  'app.lr.form.negativeGrew': 'Negativkontrolle',
  'app.lr.control.grew': 'Gewachsen',
  'app.lr.control.noGrowth': 'Kein Wachstum',
  'app.lr.control.notRun': 'Nicht angesetzt',
  'app.lr.form.qcUsualViability': 'Die üblichen Laufangaben hinzufügen',
  'app.lr.problem.batch': 'Geben Sie die Chargen- oder Losnummer ein: eine Zeile.',
  'app.lr.problem.stage': 'Geben Sie an, ob die Probe vor oder nach dem Abtötungsschritt genommen wurde.',
  'app.lr.problem.killStep':
    'Eine Probe nach dem Abtötungsschritt nennt diesen Schritt: Verfahren und Parameter, eine Zeile.',
  'app.lr.problem.before':
    'Nennen Sie das Ergebnis der Probe vor dem Abtötungsschritt mit seinem 64-stelligen Code. Nur eine Probe nach dem Abtötungsschritt nennt eines.',
  'app.lr.problem.strain': 'Geben Sie den Prüfcode des Stammdatensatzes an: 64 Zeichen.',
  'app.lr.problem.sampled': 'Das Datum der Probenahme ist ein echtes Datum, nicht nach dem Eingangs- oder Ablesedatum.',
  'app.lr.problem.portion': 'Nennen Sie die geprüfte Teilmenge und ihre Menge.',
  'app.lr.problem.cultures': 'Geben Sie jedes Nährmedium mit Dauer und Temperatur an: 1 bis 4, keines doppelt.',
  'app.lr.problem.lod': 'Die Nachweisgrenze ist eine Zahl über 0 mit ihrer Einheit (ohne Exponent: 1000, nicht 1e3).',
  'app.lr.problem.count':
    'Wenn lebensfähige Organismen nachgewiesen wurden, ist eine Anzahl optional (eine Anreicherung liefert keine); wenn angegeben, liegt sie über 0, mit ihrer Einheit. Wenn keine nachgewiesen wurden, gibt es keine Anzahl: Die Nachweisgrenze sagt es.',
  'app.lr.problem.countUnitAlone':
    'Geben Sie die Anzahl ein oder leeren Sie ihre Einheit: Eine Einheit ohne Anzahl wird nicht signiert. Lassen Sie beides leer, wenn das Verfahren keine Anzahl liefert.',
  'app.lr.problem.controls':
    'Geben Sie an, wie die Kontrollen ausfielen. Ein Lauf, bei dem die Positivkontrolle nicht gewachsen ist oder die Negativkontrolle schon, kann nicht signiert werden: Testen Sie erneut und signieren Sie die Wiederholung.',
  'app.lr.check.paired':
    'Gepaart mit dem Ergebnis der Probe vor dem Abtötungsschritt {code} für Charge {batch}, mit demselben Schlüssel signiert; beide Tests suchten nach „{target}“. Vor dem Abtötungsschritt: {before}. Danach: {after}.',
  'app.lr.check.pairBothNone':
    'In der Probe vor dem Abtötungsschritt wurde nichts nachgewiesen, daher zeigt dieses Paar nicht, dass der Abtötungsschritt etwas verändert hat.',
  'app.lr.check.pairMissing':
    'Es nennt das Ergebnis der Probe vor dem Abtötungsschritt {code}, das nicht unter den gewählten Dateien ist. Wählen Sie beide Dateien zusammen, um sie als Paar zu sehen.',
  'app.lr.check.pairNot':
    'Es nennt das Ergebnis {code} als Probe vor dem Abtötungsschritt, aber die beiden passen nicht zusammen (anderer Schlüssel, andere Charge, anderer Stammdatensatz, anderes Testziel oder andere Stufe, oder eine später genommene Probe), daher verknüpft hier nichts sie.',
  'app.lr.claim.viability':
    'Eine Aussage, dass keine lebensfähigen Organismen nachgewiesen wurden, zeigt weder das Verfahren noch die Nährmedien und die Bebrütung, die geprüfte Teilmenge oder die Nachweisgrenze, und ohne diese sagt sie wenig. Sie zeigt auch nicht, ob die Probe vor oder nach dem Abtötungsschritt genommen wurde, außer die Aussage zeigt auch die Stufe. All das steht in der Ergebnisdatei des Labors. Sie ist ein Befund über die geprüfte Teilmenge, nicht über die ganze Charge.',
  'app.lr.f.belowLod': '< {lod}: keine nachgewiesen oberhalb der Nachweisgrenze',
  'app.lr.form.belowLod':
    'Keine nachgewiesen: Es gibt keine Anzahl. Das Ergebnis lautet „unter der Nachweisgrenze“ (zum Beispiel „< 1 KBE je 25 g“), nie 0.',
  'app.lr.form.numberHelp': 'Eine einfache Zahl: 1000, 0.5. Ohne Kommas, Leerzeichen oder Tausenderpunkte.',
  'app.lr.problem.lodNumber':
    'Geben Sie die Nachweisgrenze als einfache Zahl ein: Ziffern und nur vor Dezimalstellen ein Punkt (1000, 0.5). „1,000“, „1.000“, „1 000“ und „0,5“ werden nicht gelesen, weil sie verschiedene Zahlen bedeuten können. Eine ganze Zahl mit genau drei Dezimalstellen sieht aus wie ein Tausenderpunkt: Tausend als 1000 eingeben, 2,125 als 2.1250.',
  'app.lr.problem.countNumber':
    'Geben Sie die Anzahl als einfache Zahl ein: Ziffern und nur vor Dezimalstellen ein Punkt (4300000, 0.5). „4,300“, „4.300“, „4 300“ und „0,5“ werden nicht gelesen, weil sie verschiedene Zahlen bedeuten können. Eine ganze Zahl mit genau drei Dezimalstellen sieht aus wie ein Tausenderpunkt: viertausenddreihundert als 4300 eingeben.',
  'app.lr.check.pairMethodSame':
    'Beide nutzten dasselbe Verfahren, {method}: Die Probe vor dem Abtötungsschritt zeigt also, dass dieses Verfahren vor dem Abtötungsschritt etwas aus dieser Charge nachgewiesen hat. Ob der Lauf der Probe nach dem Abtötungsschritt es aus behandeltem Material nachweisen konnte, zeigt dessen eigene Positivkontrolle.',
  'app.lr.check.pairMethodsDiffer':
    'Die beiden Tests nutzten verschiedene Verfahren ({before} davor, {after} danach). Die Probe vor dem Abtötungsschritt zeigt daher nur, dass die Charge etwas enthielt, das dieses Labor vor dem Abtötungsschritt nachgewiesen hat, nicht, dass das Verfahren der Probe nach dem Abtötungsschritt es aus diesem Material nachweist.',
  'app.lr.check.pairWithdrawnBefore':
    'Es nennt das Ergebnis der Probe vor dem Abtötungsschritt {code}, aber dieses wurde durch Ergebnis {by} zurückgezogen, mit demselben Schlüssel signiert. Die beiden gelten nicht mehr als Paar.',
  'app.lr.check.pairReplacedBefore':
    'Es nennt das Ergebnis der Probe vor dem Abtötungsschritt {code}, aber dieses wurde durch Ergebnis {by} ersetzt, mit demselben Schlüssel signiert. Die beiden gelten nicht mehr als Paar: Prüfen Sie das neuere Ergebnis.',
  'app.lr.check.pairWithdrawnAfter':
    'Dieses Ergebnis wurde durch Ergebnis {by} zurückgezogen, mit demselben Schlüssel signiert, und gilt daher nicht mehr als Paar mit dem Ergebnis der Probe vor dem Abtötungsschritt {code}.',
  'app.lr.check.pairReplacedAfter':
    'Dieses Ergebnis wurde durch Ergebnis {by} ersetzt, mit demselben Schlüssel signiert, und gilt daher nicht mehr als Paar mit dem Ergebnis der Probe vor dem Abtötungsschritt {code}: Prüfen Sie das neuere Ergebnis.',
  'app.lr.check.pairSelfBefore':
    'Dieses Ergebnis nennt das Ergebnis der Probe vor dem Abtötungsschritt {code} als Paar, ersetzt dieses Ergebnis aber zugleich (mit demselben Schlüssel signiert). Ein Ergebnis gilt nicht als Paar mit dem Ergebnis, das es ersetzt.',
  'app.lr.check.pairSelfAfter':
    'Dieses Ergebnis wurde durch das Ergebnis der Probe vor dem Abtötungsschritt {code} selbst ersetzt, mit demselben Schlüssel signiert. Die beiden gelten daher nicht mehr als Paar.',
  'app.lr.f.noCount': 'Lebensfähige Organismen nachgewiesen (keine Anzahl berichtet)',

  // ---- claims on a genotype comparison or parentage check (veilcore/marker-claims.ts) ----
  'app.marker.offer.differing': 'Abweichende Marker: mindestens …',
  'app.marker.offer.compared': 'Verglichene Marker: mindestens …',
  'app.marker.offer.conflictsFirst': 'Konflikte mit Elternteil 1: höchstens …',
  'app.marker.offer.conflictsSecond': 'Konflikte mit Elternteil 2: höchstens …',
  'app.marker.offer.call': 'Das Ergebnis des Labors: {call}',
  'app.marker.callPublish': 'Dies veröffentlicht das Ergebnis des Labors, wie es ist: {call}.',
  'app.marker.rounded.down':
    'Abgerundet aus der Zählung des Labors ({sealed}) eingetragen, damit die genaue Zahl privat bleibt. Sie können sie ändern.',
  'app.marker.rounded.up':
    'Aufgerundet aus der Zählung des Labors ({sealed}) eingetragen, damit die genaue Zahl privat bleibt. Sie können sie ändern.',
  'app.marker.exactRepeat': 'Zu diesen Proben bereits öffentliche genaue Zahlen: {n}.',
  'app.marker.panelAlready': 'Zu den Proben, die dieses Ergebnis nennt, bereits öffentlich: {list}.',
  'app.marker.panelItem': '{claim} ({result})',
  'app.marker.thisResult': 'dieses Ergebnis',
  'app.marker.resultNamed': 'Ergebnis {accession}, {panel}',
  'app.marker.copyAll': 'Einen Link mit allen {n} Belegen kopieren',
  'app.marker.exactWarn.atLeast':
    'Dies ist die höchste Untergrenze, die noch gilt: Mit jeder Obergrenze für dieselbe Zahl legt sie die Zählung fest. Genaue Zahlen gegenüber bekannten Referenzen können zusammen den Genotyp eingrenzen. Eine gerundete Zahl zeigt weniger.',
  'app.marker.exactWarn.atMost':
    'Dies ist die niedrigste Obergrenze, die noch gilt: Mit jeder Untergrenze für dieselbe Zahl legt sie die Zählung fest. Genaue Zahlen gegenüber bekannten Referenzen können zusammen den Genotyp eingrenzen. Eine gerundete Zahl zeigt weniger.',
  'app.marker.pairWarn':
    'Das Ergebnis des Labors und eine Zählung zu diesem Ergebnis wären beide öffentlich. Zusammen grenzen sie die Zählung über die eigene Schwelle des Labors von beiden Seiten ein.',
  'app.marker.pairsPublic': 'Ergebnisse, bei denen das Ergebnis des Labors und eine Zählung öffentlich sind: {n}.',
  'app.marker.source.checking': 'Es wird geprüft, ob ein Labor diese Zahlen signiert hat…',
  'app.marker.source.unnamed':
    'Ein Schlüssel hat diese Zahlen signiert, aber kein einzelnes Labor ist mit ihm verbunden. Lesen Sie sie daher als die eigenen des Inhabers.',
  'app.marker.source.withdrawn':
    'Das Labor, das diese Zahlen signiert hat, hat das Ergebnis inzwischen zurückgezogen. Lesen Sie sie daher als die eigenen des Inhabers.',
  'app.marker.source.labCall':
    'Das Ergebnis des Labors, aus dem Ergebnis, das es signiert hat. Es ist keine Entscheidung über die Sorte.',
  'app.marker.line.differing': 'Abweichende Marker: mindestens {n}',
  'app.marker.line.compared': 'Verglichene Marker: mindestens {n}',
  'app.marker.line.conflictsFirst': 'Konflikte mit Elternteil 1: höchstens {n}',
  'app.marker.line.conflictsSecond': 'Konflikte mit Elternteil 2: höchstens {n}',
  'app.marker.joined.differing': 'Abweichende Marker: mindestens {m} von mindestens {n} verglichenen',
  'app.marker.joined.conflictsFirst':
    'Konflikte mit Elternteil 1: höchstens {m} von mindestens {n} verglichenen Markern',
  'app.marker.joined.conflictsSecond':
    'Konflikte mit Elternteil 2: höchstens {m} von mindestens {n} verglichenen Markern',
  'app.marker.source.lab':
    'Die Zählung des Labors, aus dem Ergebnis, das es signiert hat. Es ist eine Zählung, keine Entscheidung über die Sorte.',
  'app.marker.source.holder':
    'Keine Laborsignatur auf diesen Zahlen wird hier bestätigt. Lesen Sie sie daher als die eigenen des Inhabers.',
  'app.marker.more.title': 'Ebenfalls in diesem Link, zum selben Datensatz',
  'app.marker.limits.title': 'Was diese Belege nicht zeigen',
  'app.marker.limits.examine':
    'Es sind Zählungen, die ein Labor signiert hat. Ob zwei Sorten unterscheidbar sind, entscheidet die Prüfstelle anhand der Markerdaten selbst. Dies ersetzt diese Prüfung nicht.',
  'app.marker.limits.oneParty':
    'Sie brauchen eine Stelle, die beide Proben untersucht hat: hier das Labor. Sie lassen nicht zu, dass zwei Parteien Markerdaten vergleichen, die keine von beiden zeigen will.',
  'app.marker.limits.labWord':
    'Die Signatur eines Labors macht diese Zahlen zu denen des Labors. Sie macht sie nicht richtig und die Methode nicht zuverlässig.',
  'app.marker.limits.meaning':
    'Eine Übereinstimmung sagt nichts über nicht verglichene Marker und nicht, dass die beiden Proben dieselbe Pflanze, dasselbe Tier oder dieselbe Sorte sind. „Vereinbar mit den genannten Eltern“ bedeutet nicht, dass die Abstammung feststeht.',
  'app.marker.limits.which':
    'Welche Datensätze verglichen wurden, die Methode und das Panel stehen in der Ergebnisdatei des Labors, nicht im Beleg.',
  'app.marker.limits.later':
    'Sie betreffen das Ergebnis, wie es signiert wurde. Das Labor kann es seitdem berichtigt oder neu untersucht haben.',
  'app.marker.limits.size':
    'Ein Datensatz enthält höchstens 16 Zahlen. Ein großer SNP-Vergleich ist eine eigene Berechnung des Labors: Hier werden nur seine Zählungen nachgewiesen.',
  'app.marker.limits.opening':
    'Wer die Zahlen des Datensatzes und sein Feldgeheimnis hat, kann sie veröffentlichen: der Inhaber und auch das Labor.',
  'app.lr.note.sample':
    'Das Labor hat die Probe geprüft, die es unter diesem Datensatz erhalten hat. Dieses Ergebnis zeigt nicht, wer die Probe entnommen hat oder dass sie aus dem Material dieses Datensatzes stammt, und es gilt nur für den geprüften Teil.',
  'app.lr.note.governs':
    'Eine Zusammenfassung des Laborberichts; maßgeblich ist der eigene Bericht des Labors zur Eingangsnummer {accession}.',
} satisfies Partial<AppTranslation>;
