// German: the privacy policy (privacy-policy/en.ts is the source; docs/i18n-glossary.md for the terms).
// SPDX-License-Identifier: Apache-2.0
import type { PolicyStrings } from './index';

export const policyDe: PolicyStrings = {
  'm.pp.title': 'Datenschutzerklärung',
  'm.pp.updated': 'Zuletzt geändert am {date}.',
  'm.pp.lede':
    'Diese Erklärung gilt für veilcore.org: die Website, den Server von VeilCore, der Datensätze aufbewahrt (das Register), und den Dienst, der die Netzwerkgebühren von Midnight für Sie zahlt (den Gebührendienst). Sie sagt, was wir aufbewahren, was öffentlich ist, wer sonst was sieht und was Sie tun können.',

  'm.pp.short.t': 'Kurz gesagt',
  'm.pp.short.1':
    'Ihre DNA-Dateien, Laborberichtsdateien und Fotos verlassen Ihr Gerät nie. Ihr Browser macht aus jeder einen Code; die Datei selbst wird nie hochgeladen.',
  'm.pp.short.2':
    'Was Sie in einen Datensatz eingeben, wird in Ihrem Browser verschlossen, bevor es gesendet wird. Unser Server speichert es verschlossen, und wir haben den Schlüssel nicht.',
  'm.pp.short.code':
    'Das gilt für den Website-Code, den wir veröffentlichen: Jede Version ist öffentlich, Sie können also prüfen, ob Ihr Browser genau diesen Code erhalten hat.',
  'm.pp.short.3':
    'Unser Server kann lesen, was er zum Arbeiten braucht: die ID eines Datensatzes, seinen Prüfcode, wann er gespeichert wurde, und was Sie zeigen möchten. Die vollständige Liste steht unten.',
  'm.pp.short.4':
    'Nur Codes und was Sie belegen möchten landen in öffentlichen Netzwerken (Midnight und, über OpenTimestamps, Bitcoin). Was Sie eingegeben haben, landet dort nur, wenn Sie eine Zahl daraus genau belegen. Dort kann es niemand löschen, auch wir nicht.',
  'm.pp.short.5': 'Wir verkaufen Ihre Daten nicht. Keine Werbung, keine Analyse oder Verfolgung, keine Cookies.',
  'm.pp.short.6':
    'Sie können Ihre Datensätze herunterladen und löschen. Für alles andere schreiben Sie an hunter@veilcore.org.',

  'm.pp.who.t': 'Wer wir sind',
  'm.pp.who.p':
    'Die Gründer von VeilCore betreiben diese Website, das Register und den Gebührendienst. Schreiben Sie uns an hunter@veilcore.org.',

  'm.pp.device.t': 'Was auf Ihrem Gerät bleibt',
  'm.pp.col.what': 'Was',
  'm.pp.device.col': 'Was damit geschieht',
  'm.pp.device.files.t': 'DNA-Berichte, Laborberichtsdateien und Fotos, die Sie hinzufügen',
  'm.pp.device.files.p':
    'Ihr Browser liest jede Datei, um ihren Code (ihren SHA-256) zu bilden. Die Datei wird nie hochgeladen.',
  'm.pp.device.vault.t': 'Der Schlüssel, der Ihre Datensätze verschließt',
  'm.pp.device.vault.p':
    'Liegt in Ihrem Browser und Ihrer Sicherungsdatei und wird nie unverschlossen an uns gesendet. Wenn Sie „Bei VeilCore gespeichert“ einschalten, kommt er in eine verschlossene Kopie, die nur Ihr Passkey oder Ihr Wiederherstellungsblatt öffnet.',
  'm.pp.device.recordkeys.t': 'Die geheimen Schlüssel jedes Datensatzes',
  'm.pp.device.recordkeys.p':
    'Liegen in Ihrem Browser und Ihrer Sicherungsdatei. Eine verschlossene Kopie geht mit dem Datensatz an unseren Server, damit Ihre Sicherungskopie sie zurückbringt.',
  'm.pp.device.labkey.t': 'Der private Signaturschlüssel eines Labors',
  'm.pp.device.labkey.p':
    'Liegt im Browser des Labors und in seiner Sicherungsdatei. Nur der öffentliche Schlüssel wird unverschlossen an uns gesendet. Mit „Bei VeilCore gespeichert“ kommt auch der private Schlüssel in Ihre verschlossene Kopie.',
  'm.pp.device.deviceonly.t': 'Ein Dokument oder Pflanzendatensatz, den Sie nur auf diesem Gerät aufbewahren',
  'm.pp.device.deviceonly.p':
    'Nichts, was Sie darin eingeben, wird an uns gesendet, weder verschlossen noch offen. Wir erhalten seine ID, seinen Prüfcode und seine Schlüsselbindung, damit es datiert werden kann. Mit „Bei VeilCore gespeichert“ kommen seine ID und seine Schlüssel, nicht was Sie eingegeben haben, auch in Ihre verschlossene Kopie. Wir können es nicht zurückgeben: Bewahren Sie die Sicherungsdatei auf, um die die App Sie bittet.',
  'm.pp.device.scan.t': 'Die Kamera, wenn Sie einen Code scannen',
  'm.pp.device.scan.p':
    'Das Bild wird in der Seite gelesen und verworfen. Nur der gelesene Text kommt in das Feld, in das Sie gescannt haben, und von dort nur dorthin, wohin dieses Feld ohnehin geht.',
  'm.pp.device.labels.t': 'QR-Etiketten, die Sie drucken',
  'm.pp.device.labels.p':
    'Auf Ihrem Gerät gezeichnet und von Ihrem Browser gedruckt. Ein Etikett trägt die ID und den Prüfcode des Datensatzes, und seinen Namen nur, wenn Sie das ankreuzen.',
  'm.pp.device.sheet.t': 'Der Code Ihres Wiederherstellungsblatts',
  'm.pp.device.sheet.p':
    'Auf Ihrem Gerät erstellt und von dort gedruckt. Er wird nie an uns gesendet und nicht auf dem Gerät gespeichert.',
  'm.pp.device.passkey.t': 'Die Passkey-Prüfseite',
  'm.pp.device.passkey.p': 'Testet Ihren Passkey in Ihrem Browser. Es wird nichts gesendet.',
  'm.pp.device.import.t': 'Eine Tabelle, die Sie importieren',
  'm.pp.device.import.p':
    'Wird in Ihrem Browser gelesen und nie hochgeladen. Für jede Zeile werden nur die Angaben gespeichert, die Sie auswählen, verschlossen wie bei jedem Datensatz. Ihr Browser behält die Zeilen Ihres letzten Imports (jede Spalte, den Dateinamen und das Ergebnis jeder Zeile), bis Sie Ihre nächste Datei wählen oder „Entfernen“ oder „Eine weitere Datei importieren“ drücken. Wenn Sie sich die Spalten einer Tabelle merken lassen, behält er außerdem ihre Namen, welche Spalte was ist, die Zeile, in der sie stehen, und die dort gesetzten Vorgaben (Züchter, Art, ID-System und Datumsreihenfolge), bis Sie „Vergessen“ drücken, für bis zu 20 Tabellen (die am längsten nicht benutzte fällt zuerst weg). Keines von beiden wird an uns gesendet.',
  'm.pp.device.ask.t': '„Fragen“, der Helfer in der App',
  'm.pp.device.ask.p':
    'Arbeitet auf Ihrem Gerät. Was Sie dort eintippen, wird nicht gesendet. Nur Speichern sendet, oder die Freigabe eines Auftrags „Für mich erledigen“, der dann genau das speichert, als Bericht sendet oder datiert, was Sie freigegeben haben. Ein Auftrag bleibt nur auf Ihrem Gerät und wird 7 Tage nach seinem Ende gelöscht.',

  'm.pp.browser.t': 'Was Ihr Browser speichert',
  'm.pp.browser.p1':
    'Die Website legt Folgendes im Speicher Ihres Browsers auf diesem Gerät ab. Manches davon ist geheim, und manches ist das, was Sie eingegeben haben, unverschlossen gespeichert. Wer den Speicher dieses Browsers lesen kann, könnte es lesen oder benutzen, und wenn Sie ihn löschen, ist es weg, außer es steckt in Ihrer Sicherungsdatei.',
  'm.pp.browser.records.t': 'Ihre Datensätze und ihre Geheimnisse',
  'm.pp.browser.records.p':
    'Ein Datensatz, den Sie noch nicht fertig haben (und je Datensatz einer für seine nächste Stufe), Datensätze, die darauf warten, gespeichert oder geprüft zu werden, nur auf diesem Gerät aufbewahrte Datensätze, Aufträge „Für mich erledigen“ sowie die Zeilen Ihres letzten Tabellenimports und Spalten, die Sie sich merken lassen. Diese liegen so vor, wie sie sind, unverschlossen: Wer den Speicher dieses Browsers lesen kann, kann sie lesen. Ein Datensatz, dessen Korrektur keine klare Antwort bekam, wartet hier, bis unser Server das nächste Mal erreicht wird. Neu beginnen löscht ihn, wie alles andere der alten Datensätze. VeilCore von diesem Gerät entfernen, in den Einstellungen, löscht alles, was hier steht. Geheim sind: Ihr Inhaberschlüssel (der Schlüssel, der Ihre Datensätze auf unserem Server findet), der Schlüssel, der Ihre Datensätze verschließt, die geheimen Schlüssel jedes Datensatzes und der Signaturschlüssel eines Labors. Ihre Sicherungsdatei enthält diese Schlüssel und Ihre Datensätze. Datensätze, die auf das Speichern warten, gehen verschlossen an unseren Server, mit Ihrem Inhaberschlüssel, wie jede Speicherung. Wo der Browser von selbst senden kann (Chrome), liegen dort auch Datensätze, die auf ihr Datum warten, mit Ihrem Inhaberschlüssel, bis wieder Netz da ist. Mit „Bei VeilCore gespeichert“ speichert er außerdem zwei aus Ihrem Kontoschlüssel gebildete Schlüssel, die die Seite benutzen, aber nicht auslesen kann.',
  'm.pp.browser.deals.t': 'Lizenzen und Lizenzgeschäfte',
  'm.pp.browser.deals.p':
    'Die Lizenzen, die Sie halten, mit dem Geheimnis hinter jeder, die Schlüssel der Lizenzgeschäfte, die Sie vergeben, signierte, noch nicht zugestellte Nachrichten eines Lizenzgeschäfts (verschlossen; nach 30 Tagen beim nächsten Öffnen von VeilCore entfernt), die Ansprüche eines Kreditgebers mit ihren Geheimnissen und die Schlüssel von Zahlungspartnern, die Sie benannt haben. Geheim sind: die Geheimnisse der Lizenzen, die Schlüssel der Geschäfte und die Geheimnisse eines Kreditgebers. Ihre Sicherungsdatei enthält sie. Die Ansprüche eines Kreditgebers liegen so vor, wie sie geschrieben wurden, unverschlossen. Nachrichten der Geschäfte gehen verschlossen an unseren Server. Die Partnerschlüssel, die Sie benennen, werden nie gesendet.',
  'm.pp.browser.moving.t': 'Was Sie empfangen oder senden',
  'm.pp.browser.moving.p':
    'Laborcodes, die Sie erstellt oder erhalten haben, ein Code, den Sie gerade empfangen, bis sein Datensatz gespeichert ist, mit dem, was der Absender dazu geschickt hat, Namen, die Sie Empfängern gegeben haben, Lieferschlüssel und Probennummern, die darauf warten, dass ihr Datensatz gespeichert wird, welche Laborberichte Sie geöffnet haben, Ihre Anfragen, den Schlüssel eines Datensatzes nachzuweisen (7 Tage lang), eine Anfrage, die Ihnen die Website eines Partners geschickt hat (in diesem Tab, bis zu einer Stunde), und Datumsstempel für Schlüssel oder Datierungen von Laborberichten, die noch ausstehen. Geheim sind: die Codes und die Lieferschlüssel. Empfängernamen, Probennummern und die Worte des Absenders, die mit einem Code kamen, liegen unverschlossen vor. Ihre Sicherungsdatei enthält die Laborcodes, die Sie erstellt haben, die Lieferungen eines Labors und einen Code, den Sie noch empfangen. Ein Neubeginn löscht einen Code, den Sie noch empfangen, und fragt vorher, wenn keine geprüfte Sicherung ihn enthält. Empfängernamen, Lieferschlüssel und Probennummern gehen in der verschlossenen Kopie des Datensatzes an unseren Server.',
  'm.pp.browser.settings.t': 'Einstellungen und „schon gesehen“-Markierungen',
  'm.pp.browser.settings.p':
    'Ihre Sprache und Rolle, Ihre Entscheidungen, Hinweise, die Sie geschlossen haben, welche Datensätze aus einer Sicherung kamen oder aus diesem Browser entfernt wurden, was eine geprüfte Sicherung enthält, ein zufälliges Ticket für den Gebührendienst und kurzlebige Markierungen, die verhindern, dass zwei Tabs dasselbe tun. Keine davon enthält einen Schlüssel oder etwas, das Sie eingegeben haben. Das Ticket geht an den Gebührendienst, und die ID der gespeicherten Kopie geht an unseren Server, wenn die Kopie gespeichert oder geprüft wird.',
  'm.pp.browser.caches.t': 'Zwischenspeicher mit öffentlichen Dateien',
  'm.pp.browser.caches.p':
    'Eine Kopie des Codes dieser Website, damit sie ohne Netz öffnet, und die öffentlichen Dateien, die Ihr Browser braucht, um einen Beweis für Midnight zu erstellen, einmal von dieser Website geladen. Nichts von Ihnen.',
  'm.pp.browser.p2':
    'Keine Cookies. Um alles zu entfernen, löschen Sie die Daten dieser Website in den Einstellungen Ihres Browsers. Speichern Sie vorher Ihre Sicherungskopie: Ohne sie können Sie Ihre Datensätze nicht mehr finden oder öffnen. Was nicht in Ihrer Sicherung steckt, etwa ein unfertiger Datensatz, ist dann endgültig verloren. Den Namen jedes gespeicherten Eintrags finden Sie unter „Technische Einzelheiten“ am Ende.',

  'm.pp.server.t': 'Was unser Server aufbewahrt',
  'm.pp.server.p':
    'Unser Server ist das Register von VeilCore, gehostet bei Railway. „Verschlossen“ heißt: Ihr Browser hat es vor dem Senden verschlossen, und wir haben den Schlüssel nicht.',
  'm.pp.col.read': 'Können wir es lesen?',
  'm.pp.col.keep': 'Wie lange',
  'm.pp.server.records.t':
    'Ihre Datensätze und Vereinbarungen: Name, Züchter, Art, Daten, Notizen, Referenznummern und Eltern jedes Datensatzes, die Codes und Dateinamen der Fotos und Laborberichte, die Sie hinzufügen, Vertragsbedingungen und die andere Seite, die Namen, die Sie Empfängern geben, und die geheimen Schlüssel jedes Datensatzes',
  'm.pp.server.records.read': 'Nein. Verschlossen.',
  'm.pp.server.records.keep': 'Bis Sie es löschen oder uns darum bitten',
  'm.pp.server.facts.t':
    'Zu jedem Datensatz: seine ID, sein Prüfcode, seine Schlüsselbindung und seine Art; ein Code aus seinem Namen, der ohne den Schlüssel in Ihrem Prüflink nichts über den Namen verrät; seine Korrekturverweise; wann unser Server ihn zuerst gesehen hat; wie oft er gespeichert wurde und wann zuletzt; ungefähr wie groß er ist; die Elternverknüpfungen, die Sie registrieren; sein Stapel und seine Zeitstempel',
  'm.pp.server.facts.read':
    'Ja. Jeder mit der ID des Datensatzes sieht seinen Prüfcode, wann unser Server ihn zuerst gesehen hat, seine Korrekturverweise, seinen Stapel und seine Zeitstempel und ob er Laborsignaturen hat.',
  'm.pp.server.facts.keep': 'So lange wie der Datensatz',
  'm.pp.server.shown.t':
    'Was Sie auf der Prüfseite eines Datensatzes zeigen möchten, etwa seinen Namen, die Signatur eines Labors oder ob ein DNA-Bericht gespeichert ist (als Code)',
  'm.pp.server.shown.read': 'Ja. Jeder mit der ID des Datensatzes sieht es.',
  'm.pp.server.shown.keep': 'Bis Sie es ausschalten oder den Datensatz löschen',
  'm.pp.server.holder.t': 'Ihr Inhaberschlüssel, den Ihr Browser bei jedem Speichern mitsendet',
  'm.pp.server.holder.read': 'Wir behalten davon nur einen Einweg-Hash.',
  'm.pp.server.holder.keep':
    'So lange wie Ihre Datensätze, danach neben jedem gelöschten Datensatz und jedem Prüfcode, den Sie gehalten haben',
  'm.pp.server.keychange.t':
    'Schlösser wechseln (Einstellungen, „Schlösser wechseln“): Ihre Datensätze und Vereinbarungen, mit dem neuen Schlüssel neu verschlossen, solange sie auf den Umzug warten; zu jedem Wechsel eine Kopie von allem, was er umgezogen hat, wie es war: Ihre Datensätze und Vereinbarungen (verschlossen), mit ID, Prüfcode, Daten, Freigaben und Lizenzvermerken jedes Datensatzes; Ihre Lieferungen und Lizenzgebühr-Verpflichtungen; Ihre Abrechnungs-IDs, Ihr Tarif und Ihre Zählungen; und was zu gelöschten Datensätzen (ID, Prüfcode, Zeitpunkt) und gelöschten Vereinbarungen (ID, Zeitpunkt) aufbewahrt wird; die für Ihre Datensätze angefragten Zeitstempel und unsere Zählungen dazu sowie die Zählung der Uploads eines Labors gehen zum neuen Schlüssel mit, werden aber nicht kopiert; wenn wir einen Wechsel rückgängig machen, den jemand anderes mit Ihrer alten Sicherungsdatei gemacht hat, was dessen Schlüssel hielt; wenn wir eine irrtümliche Rückgängigmachung zurücknehmen, eine Kopie dessen, was der alte Schlüssel da hielt, und eine neue Kopie des Wechsels; die IDs von Datensätzen und Vereinbarungen, die eine Rückgängigmachung oder Rücknahme beiseitegelegt hat, damit sie in der Zeit niemand anderes verwendet; unsere Aufzeichnungen zu jeder Rückgängigmachung, Rücknahme und Sperre (die Einweg-Hashes der Schlüssel, Zeitpunkte und unsere Notizen); und ein Protokoll, das den Einweg-Hash jedes alten Inhaberschlüssels mit dem neuen verbindet, mit den Zeitpunkten und unseren Notizen zu jeder Rückgängigmachung (wer gefragt hat, nach Funktion, und wie wir es geprüft haben) und, für einen Datensatz, den wir zurückgelegt oder abgeschlossen haben, seiner ID',
  'm.pp.server.keychange.read':
    'Datensätze und Vereinbarungen bleiben verschlossen. Wir können das Protokoll lesen und die Teile der Kopie, die nie verschlossen waren: IDs, Prüfcodes, Daten, Freigaben, Lizenzvermerke, Lieferungen, Verpflichtungen, Abrechnungs-IDs und Tarif sowie Zeitstempel-Anfragen.',
  'm.pp.server.keychange.keep':
    'Wartend auf den Umzug: 7 Tage. Die Kopie jedes Wechsels: 14 Tage, damit sich ein Wechsel, den jemand anderes gemacht hat, rückgängig machen lässt, und länger nur, solange eine in dieser Zeit erbetene Rückgängigmachung wartet (höchstens 3 Tage). Ein Datensatz, den Sie in diesen 14 Tagen löschen, bleibt darin, bis sie enden: seine verschlossene Kopie und seine unverschlossenen Teile (ID, Prüfcode, Daten, Freigaben). Was eine Rückgängigmachung oder eine Rücknahme genommen hat, und die IDs, die sie beiseitegelegt hat: 30 Tage. Die neue Kopie, die eine Rücknahme anlegt: 14 Tage, wie bei jedem Wechsel. Unsere Aufzeichnungen zu Rückgängigmachungen, Rücknahmen und Sperren: dauerhaft, wie das Protokoll. Eine Kopie, die sich nicht zurücklegen ließ (weil inzwischen etwas anderes an ihrer Stelle steht): aufbewahrt, bis wir sie zurücklegen oder abschließen, und wir werden benachrichtigt; nach dem Abschließen noch 30 Tage, dann gelöscht. Solange sie aufbewahrt wird, bleibt ihre ID für sie reserviert; nach dem Abschließen ist die ID frei, daher wird der Datensatz als neuer Datensatz mit neuer ID neu angelegt. Das Protokoll: dauerhaft, weil es zeigt, welcher Schlüssel Ihre Datensätze wann hielt; es ist in unseren Sicherungskopien.',
  'm.pp.server.copy.t':
    '„Bei VeilCore gespeichert“: eine verschlossene Kopie dessen, was Ihre Sicherungsdatei enthält, außer den Datensätzen selbst und einem Code, den Sie noch empfangen (Ihre Schlüssel, Laborcodes sowie Lizenz- und Geschäftsschlüssel), und ein verschlossener Schlüssel für jeden Zugang (einen Passkey oder ein Wiederherstellungsblatt)',
  'm.pp.server.copy.read':
    'Nein. Verschlossen. Wir sehen, welche Zugänge welche Kopie öffnen und welcher Art sie sind, die ungefähre Größe der Kopie und wann sie gespeichert oder geprüft wird. Uns wird nicht gesagt, von wem die Kopie stammt, aber Zeitpunkt und Adresse einer Speicherung könnten uns erraten lassen, zu welchen Datensätzen sie passt.',
  'm.pp.server.copy.keep': 'Bis Sie „Nicht mehr bei VeilCore speichern“ wählen',
  'm.pp.server.delivery.t':
    'Laborcodes (Lieferungen): aus welchem Datensatz eine Lieferung stammt, welches Konto sie empfangen hat und wann, und ein Kennzeichen anstelle des Empfängernamens. Menge, Notiz und Probenangaben (Proben-ID, Siegelnummer, wo und wann die Probe genommen wurde, ein Zeuge, wie sie ankam) sind mit einem Schlüssel verschlossen, der im Laborcode steckt.',
  'm.pp.server.delivery.read': 'Teilweise. Die Angaben sind verschlossen.',
  'm.pp.server.delivery.keep': 'Keine feste Frist',
  'm.pp.server.labs.t':
    'Labore: der öffentliche Schlüssel eines Labors, der Name, die Rolle und die Website, die es angibt, unsere Notizen zur Prüfung seines Namens und die Signaturen, die es erstellt. Empfangsbestätigungen und Berichte eines Labors zu Ihrem Datensatz sehen nur Sie, das Labor und wer ihm die Probe geschickt hat, außer Sie möchten sie zeigen.',
  'm.pp.server.labs.read': 'Ja',
  'm.pp.server.labs.keep': 'Keine feste Frist',
  'm.pp.server.results.t': 'Laborberichte, die ein Labor Ihnen schickt',
  'm.pp.server.results.read': 'Nein. Verschlossen mit dem Schlüssel Ihres Datensatzes.',
  'm.pp.server.results.keep':
    '180 Tage nach Eingang gelöscht. Jede Kopie in unseren Sicherungskopien wird 181 Tage nach ihrer Erstellung entfernt.',
  'm.pp.server.prove.t':
    'Anfragen, den Schlüssel eines Datensatzes nachzuweisen: der Name, den der Fragende eingegeben hat, und die Antworten. Unser Server erfährt, welchen On-Chain-Schlüssel jede Anfrage nennt.',
  'm.pp.server.prove.read': 'Ja, und auch jeder mit dem Link der Anfrage',
  'm.pp.server.prove.keep': 'Nach 7 Tagen gelöscht',
  'm.pp.server.invites.t':
    'Lizenzeinladungen: die Bezeichnung, die Sie der anderen Seite geben, für welchen Datensatz sie gilt, und die Codes und Transaktions-IDs, die die beiden Browser austauschen',
  'm.pp.server.invites.read': 'Ja, und auch jeder mit dem Link der Einladung',
  'm.pp.server.invites.keep': 'Nach 30 Tagen gelöscht',
  'm.pp.server.deals.t':
    'Die Nachrichten eines Lizenzgeschäfts: die Bedingungen, Berichte über Lizenzgebühren und Antworten darauf, „Ich habe gezahlt“, „Erhalten“ sowie Auszahlungs- und Geschäftsangaben',
  'm.pp.server.deals.read':
    'Nein. Verschlossen mit einem Schlüssel, den nur die beiden Seiten teilen. Wir sehen, zu welcher Lizenz sie gehören, wie viele es sind und wann jede ankam.',
  'm.pp.server.deals.keep':
    'Bis eine Seite uns bittet, sie zu löschen. Ein Geschäft ohne Nachrichten wird nach 7 Tagen gelöscht.',
  'm.pp.server.notices.t':
    'Lizenzzeilen auf der Prüfseite eines Datensatzes (ein überfälliger Bericht, eine Mitteilung über einen Vertragsverstoß, widerrufen) und die Antwort der anderen Seite darauf (ihre Art und ihr Datum)',
  'm.pp.server.notices.read': 'Ja. Jeder mit der ID des Datensatzes sieht sie.',
  'm.pp.server.notices.keep': 'Bis die Zeile entfernt oder der Datensatz gelöscht wird. Antworten bleiben gespeichert.',
  'm.pp.server.obligations.t':
    'Eine Lizenzgebühr auf Nachkommen: welchen Datensatz sie betrifft und seit wann sie gilt. Jeder kann fragen, ob ein Datensatz eine trägt.',
  'm.pp.server.obligations.read': 'Ja',
  'm.pp.server.obligations.keep': 'So lange wie die Lizenz',
  'm.pp.server.receipts.t':
    'Die Quittung eines Zahlungspartners für einen Bericht über Lizenzgebühren: Betrag, Währung, das bezahlte Konto, ihre Referenz und wann',
  'm.pp.server.receipts.read':
    'Ja, von jedem, der den Code des Berichts hat; den haben nur die beiden Seiten und ihr Partner.',
  'm.pp.server.receipts.keep': 'Keine feste Frist',
  'm.pp.server.batches.t':
    'Stapel: der Prüfcode jedes Datensatzes, der Nachweis, dass er in seinem Stapel ist, der Code des Stapels, wo er verankert wurde, sein Bitcoin-Stempel und seine Zeitstempel',
  'm.pp.server.batches.read': 'Ja',
  'm.pp.server.batches.keep': 'Bleiben: Sie machen alte Datensätze prüfbar',
  'm.pp.server.logs':
    'Unser Register führt kein Protokoll der Anfragen und hält nicht fest, wer eine Prüfseite angesehen hat. Gegen Missbrauch zählt es Anfragen je Netzwerkadresse nur im Arbeitsspeicher; die Zählungen sind nach einem Neustart weg. Um Zeitstempel-Anfragen zu begrenzen, behält es außerdem einen Tag lang, wann jeder Inhaberschlüssel einen angefragt hat. Der Gebührendienst protokolliert nur Zähler und Ergebnisse, nie, was gesendet wurde. Unsere Hoster führen eigene Anfrageprotokolle (siehe unten).',
  'm.pp.server.purge':
    'Text, der gespeichert wurde, bevor Datensätze verschlossen wurden, wurde am 18. Oktober 2026 von unserem Server entfernt, und die Sicherungskopien von davor lassen sich nicht mehr öffnen: Wir haben ihren Schlüssel am selben Tag vernichtet.',
  'm.pp.server.backup':
    'Sicherungskopien: Einmal am Tag werden die Daten unseres Registers und die verschlossenen Laborberichtsdateien mit einem Schlüssel verschlüsselt, den unser Server nie hat, und bei Backblaze B2 gespeichert. Der Speicher ist so eingestellt, dass jede Kopie 30 Tage gesperrt ist, sodass niemand sie früher löschen kann, und dass jede Kopie 181 Tage nach ihrer Erstellung entfernt wird. Ein Datensatz, den Sie löschen, bleibt bis zu 181 Tage in den Sicherungskopien von davor, dann ist er auch dort weg.',
  'm.pp.server.deletions':
    'Falls wir unsere Datenbank je aus einer Sicherungskopie wiederherstellen müssen, löschen wir erneut, was Sie nach deren Erstellung gelöscht haben (Datensätze, Lizenzen und die anderen Dinge, die Sie löschen können), und geben erneut nicht mehr frei, was Sie nicht mehr freigegeben haben. Dafür behalten wir die ID jeder gelöschten Sache, nie deren Inhalt, 30 Tage lang und senden sie verschlossen an unseren Sicherungsspeicher, wo sie nach 181 Tagen entfernt wird. Das gilt nur für Löschungen und Freigabe-Entscheidungen: Andere Änderungen, die nach einer Sicherung gemacht wurden, gehen bei einer Wiederherstellung verloren.',

  'm.pp.chain.t': 'Was dauerhaft öffentlich ist',
  'm.pp.chain.p1':
    'Midnight und Bitcoin sind öffentliche Netzwerke. Was dort landet, kann niemand ändern oder entfernen, auch wir nicht, und jeder kann es lesen. Was Sie eingegeben haben und Ihre Dateien landen dort nie, außer einer Zahl, die Sie genau belegen möchten (unten). Was dort landet:',
  'm.pp.chain.1':
    'der Code jedes Stapels von Datensätzen (ein Code, der für jeden Datensatz darin steht), auf Midnight und, über OpenTimestamps, auf Bitcoin;',
  'm.pp.chain.2': 'der eigene Schlüssel eines Datensatzes und sein Datumsstempel, wenn Sie ihn datieren;',
  'm.pp.chain.3': 'ein Code aus einem DNA-Bericht, wenn Sie dessen Kopplung datieren;',
  'm.pp.chain.4':
    'welche Datensätze als Eltern und Nachkommen verknüpft sind, sobald beide Datensatzinhaber bestätigen;',
  'm.pp.chain.5':
    'dass auf einem Datensatz eine Lizenz, eine Verpflichtung oder der Anspruch eines Kreditgebers vermerkt ist, und wann sich das geändert hat;',
  'm.pp.chain.6': 'der öffentliche Schlüssel eines Labors, wenn es dort ein Zertifikat signiert;',
  'm.pp.chain.7':
    'was Sie über eine Zahl belegen möchten: die Grenze und ihre Richtung oder, wenn Sie die Zahl genau belegen, die Zahl selbst. Ein Abstammungsergebnis belegt nur, dass seine Konfliktzahlen und verglichenen SNPs innerhalb der Grenzen der ICAR liegen; kein Genotyp und keine Zählung wird veröffentlicht.',
  'm.pp.chain.p2':
    'Unser Gebührendienst verankert jeden Stapel. Bei den anderen Schritten zeigt die App zuerst eine Quittung, die genau auflistet, was der Schritt öffentlich macht, und Ihr Browser sendet ihn über unseren Gebührendienst, der die Gebühr zahlt. Ein Code oder Schlüssel allein sagt nichts über Sie, aber wer von Ihnen einen Prüflink bekommt, kann von da an verfolgen, was mit diesem Datensatz im Netzwerk geschieht.',

  'm.pp.ts.t': 'Zeitstempel, und Prüfen auf Bitcoin',
  'm.pp.ts.p1':
    'Wenn unser Server den Prüfcode eines Datensatzes annimmt, bittet er einen oder mehrere Zeitstempeldienste (unabhängige Dienste, manche von einer einzelnen Person betrieben) um einen Zeitstempel darauf, und auf jeden Stapel. Jeder Dienst erhält einen aus dem Prüfcode gebildeten Code und den Zeitpunkt der Anfrage und kann ein Protokoll darüber führen. Da Prüfcodes auf Prüfseiten erscheinen, könnte ein Dienst sein Protokoll einem Prüflink zuordnen. Wer einen Prüflink hat, kann sekundengenau lesen, wann unser Server den Prüfcode dieses Datensatzes angenommen hat. Bei einem ohne Netz versiegelten Datensatz ist das, wann Ihr Gerät wieder Netz hatte.',
  'm.pp.ts.p2':
    'Die Prüfseite eines Datensatzes kann seinen Bitcoin-Stempel selbst prüfen. Nur wenn Sie „Auf Bitcoin prüfen“ drücken, fragt Ihr Browser zwei Block-Explorer, mempool.space und blockstream.info, nach Block-Headern. Sie sehen Ihre IP-Adresse, dass ein Stapel von VeilCore geprüft wird, und welchen Block; nicht den Datensatz. Ein Beweispaket tut dasselbe nur, wenn Sie „Bitcoin-Block-Header beifügen“ ankreuzen.',

  'm.pp.others.t': 'Wer sonst mit Daten umgeht',
  'm.pp.others.p': 'Diese Dienste arbeiten für uns, oder es sind die öffentlichen Netzwerke, die wir nutzen.',
  'm.pp.col.service': 'Dienst',
  'm.pp.col.does': 'Was er tut',
  'm.pp.col.gets': 'Was er erhält',
  'm.pp.others.vercel.n': 'Vercel',
  'm.pp.others.vercel.does': 'Hostet diese Website und keys.veilcore.org, ihre Beweisdateien',
  'm.pp.others.vercel.gets':
    'Ihre IP-Adresse und die Seiten und Dateien, die Sie laden, auch die Adresse einer Prüfseite, die ID und Prüfcode des Datensatzes enthält. Vercel führt Anfrageprotokolle.',
  'm.pp.others.railway.n': 'Railway',
  'm.pp.others.railway.does':
    'Betreibt unser Register, den Gebührendienst und das Relais, über das Ihr Browser Midnight liest',
  'm.pp.others.railway.gets':
    'Ihre IP-Adresse und Ihre Anfragen an diese Dienste (das Prüfen eines Datensatzes nennt seine ID), und die gespeicherten Daten des Registers. Railway führt Anfrageprotokolle, mit Ihrer IP-Adresse.',
  'm.pp.others.blockfrost.n': 'Blockfrost oder Demeter (TxPipe)',
  'm.pp.others.blockfrost.does':
    'Verbindet unseren Gebührendienst und unser Relais mit Midnight. Wir wechseln vom ersten zum zweiten.',
  'm.pp.others.blockfrost.gets':
    'Die Transaktionen, die der Gebührendienst sendet, und die Fragen des Relais (was die App und Prüfseiten auf Midnight nachschlagen). Sie kommen von unserem Dienst, nicht von Ihrem Browser.',
  'm.pp.others.midnight.n': 'Das Midnight-Netzwerk',
  'm.pp.others.midnight.does': 'Datiert Stapel und hält fest, was Ihr Browser sendet',
  'm.pp.others.midnight.gets': 'Öffentliche Transaktionen (siehe oben)',
  'm.pp.others.ots.n': 'OpenTimestamps-Kalender',
  'm.pp.others.ots.does': 'Stempeln die Codes der Stapel auf Bitcoin',
  'm.pp.others.ots.gets': 'Die Codes der Stapel, von unserem Register',
  'm.pp.others.tsa.n': 'Zeitstempeldienste, etwa FreeTSA und DigiCert',
  'm.pp.others.tsa.does': 'Stempeln jeden Prüfcode und jeden Stapel mit der Zeit',
  'm.pp.others.tsa.gets': 'Einen aus jedem gebildeten Code und wann er angefragt wurde, von unserem Register',
  'm.pp.others.explorers.n': 'Bitcoin-Block-Explorer: mempool.space und blockstream.info',
  'm.pp.others.explorers.does':
    'Prüfen Bitcoin-Stempel: Unser Register fragt sie für jeden Stapel, Ihr Browser nur, wenn Sie es wollen',
  'm.pp.others.explorers.gets':
    'Welchen Block. Von Ihrem Browser außerdem Ihre IP-Adresse und dass ein Stapel von VeilCore geprüft wird.',
  'm.pp.others.backblaze.n': 'Backblaze B2',
  'm.pp.others.backblaze.does': 'Bewahrt unsere Sicherungskopien auf',
  'm.pp.others.backblaze.gets': 'Verschlüsselte Dateien, die es nicht öffnen kann',
  'm.pp.others.google.n': 'Google (E-Mail)',
  'm.pp.others.google.does': 'Verwaltet die E-Mails an und von hunter@veilcore.org',
  'm.pp.others.google.gets':
    'Nachrichten, die Sie uns senden, mit Ihrer E-Mail-Adresse. Nichts von der Website oder dem Register.',
  'm.pp.others.labsite.n': 'Die eigene Website eines Labors',
  'm.pp.others.labsite.does':
    'Nennt ein Labor seine Website, prüft unser Register täglich, ob sie den Schlüssel des Labors aufführt',
  'm.pp.others.labsite.gets': 'Eine Anfrage von unserem Register. Nichts über Sie.',
  'm.pp.others.passkey.n': 'Ihr Passkey-Anbieter, etwa der iCloud-Schlüsselbund oder der Google Passwortmanager',
  'm.pp.others.passkey.does':
    'Bewahrt den Passkey auf, den Sie für „Bei VeilCore gespeichert“ nutzen, nach seinen eigenen Bedingungen',
  'm.pp.others.passkey.gets': 'Dass Sie einen Passkey für veilcore.org haben. Den Passkey erhalten wir nie.',
  'm.pp.others.links':
    'Seiten hier verlinken auf andere Websites, etwa Midnight-Explorer, GitHub und die Dokumente, die wir zitieren. Wenn Sie eine öffnen, ist das eine Sache zwischen Ihnen und dieser Website.',

  'm.pp.dont.t': 'Was wir nicht tun',
  'm.pp.dont.1': 'Wir verkaufen oder vermieten Ihre Daten nicht und geben sie nicht für Werbung weiter.',
  'm.pp.dont.2':
    'Keine Werbung, keine Analyse, keine Tracking-Pixel, keine Skripte oder Schriften von Dritten und keine Cookies.',
  'm.pp.dont.3': 'VeilCore bürgt für keinen Datensatz, keinen Züchter und kein Labor.',

  'm.pp.pay.t': 'Zahlungen',
  'm.pp.pay.p':
    'Diese Website nimmt keine Zahlungen an, und VeilCore hält oder bewegt nie Geld. Lizenzgebühren zahlen die beiden Seiten untereinander oder über einen Zahlungspartner, den sie wählen (seine Quittung steht oben). Bevor hier eine Zahlungsfunktion eingeschaltet wird, ändern wir diese Seite.',

  'm.pp.rights.t': 'Was Sie tun können',
  'm.pp.rights.see.t': 'Einsehen und herunterladen',
  'm.pp.rights.see.p':
    'Auf Ihrer Datensatzseite unter „Mehr“: „Alle Datensätze exportieren“ lädt herunter, was dieser Browser hält, und „Ihre Datensätze und Vereinbarungen von VeilCore herunterladen“ lädt Ihre Datensätze, Lizenzen und Freigabe-Einstellungen so herunter, wie unser Server sie aufbewahrt. Nicht enthalten sind Lieferungen mit ihren Probenangaben, Laborberichte und -signaturen, Lizenzgebühren auf Nachkommen, Lizenzeinladungen, Nachrichten zu Vereinbarungen, Nachweis-Anfragen und Zeitstempel einzelner Datensätze; Lieferungen und Laborberichte öffnen Sie in der App bei der Lieferung. Ihre Schlüssel stehen in Ihrer Sicherungsdatei (Einstellungen, „Kopie herunterladen“). Für alles andere schreiben Sie uns.',
  'm.pp.rights.delete.t': 'Löschen',
  'm.pp.rights.delete.p':
    '„Diesen Datensatz löschen“ auf der Seite eines Datensatzes entfernt seine Angaben, seine verschlossene Kopie und alles, was Sie gezeigt haben, endgültig von unserem Server. Ein Datensatz, den Sie nur auf diesem Gerät aufbewahren, hat stattdessen „Von diesem Gerät löschen“: Das entfernt ihn von diesem Gerät, und wir behalten die ID, den Prüfcode und die Schlüsselbindung, die er gesendet hat. „Nicht mehr bei VeilCore speichern“ in den Einstellungen löscht Ihre gespeicherte Kopie und jeden Zugang dazu. Für alles andere, etwa Nachrichten zu Vereinbarungen, Lieferungen oder alles auf einmal, schreiben Sie an hunter@veilcore.org und nennen Sie die IDs. Haben Sie die Schlösser in den letzten 14 Tagen gewechselt, bleibt eine verschlossene Kopie eines gelöschten Datensatzes in der Kopie dieses Wechsels, bis die 14 Tage enden.',
  'm.pp.rights.keep.t': 'Was sich nicht löschen lässt',
  'm.pp.rights.keep.p':
    'Alles auf Midnight oder Bitcoin. Nach dem Löschen eines Datensatzes behält unser Server seine ID, seinen Prüfcode, wann er gelöscht wurde, und einen Einweg-Hash Ihres Inhaberschlüssels, damit seine Prüflinks sagen können, dass sein Inhaber ihn gelöscht hat, und niemand ihn wiederverwenden kann. Nach dem Löschen einer Vereinbarung behält er dauerhaft ihre ID, wann sie gelöscht wurde, und diesen Hash, damit niemand die ID wiederverwenden kann. Er behält außerdem dauerhaft jeden Prüfcode, den ein Inhaberschlüssel gehalten hat, mit diesem Hash und dem Zeitpunkt, ab dem er gehalten wurde. Bereits vermerkte Elternverknüpfungen und Verpflichtungen bleiben, ebenso Signaturen, die ein Labor schon erstellt hat. Verschlüsselte Sicherungskopien von vor der Löschung behalten ihre Kopie bis zu 181 Tage, dann ist sie auch dort weg. Kopien, die andere schon haben, etwa ein Prüflink, den Sie geschickt haben, bleiben bei ihnen. Der Prüflink eines Dokuments enthält die Angaben des Datensatzes selbst: Er zeigt sie auch dann noch, wenn Sie den Datensatz gelöscht haben, zusammen mit dem Datum des Datensatzes, falls er eines hatte. Auch das Protokoll der Schlosswechsel bleibt.',
  'm.pp.rights.fix.t': 'Berichtigen',
  'm.pp.rights.fix.p':
    'Ein versiegelter Datensatz kann sich nicht ändern. Um einen zu berichtigen, versiegeln Sie einen neuen Datensatz, der auf den alten verweist.',
  'm.pp.rights.ask.t': 'Uns fragen',
  'm.pp.rights.ask.p':
    'Schreiben Sie an hunter@veilcore.org, um zu erfahren, was wir über Sie aufbewahren, oder um es löschen oder berichtigen zu lassen. Nennen Sie die IDs der betroffenen Datensätze: Unser Server findet Datensätze über ihre IDs oder Ihren Inhaberschlüssel, nicht über Ihren Namen.',

  'm.pp.ar.t': 'Wenn Sie in Argentinien sind',
  'm.pp.ar.who':
    'Für die personenbezogenen Daten, die wir über Sie haben, gilt das argentinische Datenschutzgesetz (Gesetz 25.326). Verantwortlich dafür sind Hunter Roberts und Makoto Steiner, die Gründer von VeilCore, die diese Website, das Register und den Gebührendienst betreiben. Schreiben Sie uns an hunter@veilcore.org.',
  'm.pp.ar.what':
    'Diese Daten sind oben beschrieben: was unser Server über Ihre Datensätze lesen kann, ein Einweg-Hash Ihres Inhaberschlüssels, Ihre IP-Adresse in den Anfrageprotokollen unserer Hoster und Ihre E-Mail-Adresse, wenn Sie uns schreiben. Was Sie in einen Datensatz eingeben, erreicht uns verschlüsselt, und wir haben den Schlüssel nicht. Wir nutzen diese Daten nur, um VeilCore zu betreiben: um Ihre Datensätze zu datieren, aufzubewahren, zu zeigen, was Sie zeigen wollen, und Missbrauch zu begrenzen. Ob Sie sie angeben, entscheiden Sie, aber ohne sie können wir keinen Datensatz datieren. Wenn Ihre Angaben falsch sind, ist auch der datierte Datensatz falsch; Sie berichtigen ihn, indem Sie einen neuen versiegeln.',
  'm.pp.ar.health':
    'Tragen Sie keine Patientendaten (Namen, Ausweisnummern, Diagnosen, Behandlungen) und keine anderen Gesundheitsdaten in VeilCore ein. Dafür ist VeilCore nicht gemacht.',
  'm.pp.ar.abroad':
    'Ihre Daten werden außerhalb Argentiniens verarbeitet. Railway (unser Register, der Gebührendienst und das Relais) und Backblaze B2 (unsere Sicherungskopien) speichern sie in den Vereinigten Staaten. Vercel (diese Website) ist ebenfalls ein Unternehmen in den Vereinigten Staaten, ebenso DigiCert, eine der Zeitstempelstellen. Wenn Sie uns schreiben, liegt Ihre Nachricht bei Google, unserem E-Mail-Anbieter, ebenfalls einem Unternehmen in den Vereinigten Staaten. Die übrigen Dienste in der Tabelle oben können ebenfalls außerhalb Argentiniens sein.',
  'm.pp.ar.basis':
    'Die AAIP, die argentinische Datenschutzbehörde, führt die Vereinigten Staaten nicht unter den Ländern mit angemessenem Schutzniveau. Für das, was Sie versiegeln, empfangen oder importieren, und für Lizenzen, Antworten auf Nachweisanfragen, Sendungen an Labore und die Kopie, die Sie bei VeilCore speichern, ist die Grundlage Ihre Einwilligung, die Sie in diesem Schritt ausdrücklich geben: Eine Zeile an seiner Schaltfläche sagt das. Wenn Sie nicht einverstanden sind, gehen Sie diesen Schritt nicht. Die Hinweise einer Lizenz zu Lizenzgebühren stellt danach ihre Seite von selbst ein, als Teil dieser Lizenz. Zwei Schritte senden Daten ohne eine Zeile an ihrer Schaltfläche. Ein Labor, das seinen Signaturschlüssel registriert, sendet seinen Namen und seine Akkreditierung, die danach öffentlich sind, damit jeder seine Signaturen prüfen kann. „Wählen Sie, was Fremde sehen“ sendet die Teile eines Datensatzes, die Sie auswählen, damit sein Prüflink sie zeigen kann. Sie gehen jeden Schritt selbst, nur zu diesem Zweck (Gesetz 25.326 Art. 5 Abs. 2 Buchst. d), und was er sendet, speichern dieselben Anbieter in den Vereinigten Staaten. Wie jede Website sieht auch diese Ihre IP-Adresse, wenn Sie sie öffnen. Vercel, ein US-Unternehmen, liefert diese Website von Servern in mehreren Regionen aus, und Railway hostet unser Register in den Vereinigten Staaten. Beide speichern die Adresse in ihren Anfrageprotokollen. Das geschieht, bevor Sie etwas versiegeln, deshalb deckt die Einwilligungszeile es nicht ab. Die Anbieter führen diese Protokolle, um Ihnen die Seite auszuliefern, und wir nutzen diese Protokolle für nichts anderes. Unser Register und unser Sponsor zählen nur im Arbeitsspeicher die Anfragen je Adresse, um Missbrauch zu begrenzen. Für diese Protokolle haben wir mit diesen Anbietern keine Vereinbarung über Standardvertragsklauseln. Eine Organisation in Argentinien, die für Daten verantwortlich ist, die sie in VeilCore aufbewahrt, kann uns bitten, die von der Res. AAIP 188/2026 genehmigten Standardvertragsklauseln (Modul Verantwortlicher an Auftragsverarbeiter) zu unterzeichnen. Wir unterzeichnen sie auf Anfrage, nach Prüfung.',
  'm.pp.ar.rights':
    'Sie können von uns Auskunft über Ihre personenbezogenen Daten verlangen und deren Berichtigung oder Löschung (Gesetz 25.326, Art. 14 und 16). Schreiben Sie an hunter@veilcore.org, mit den IDs Ihrer Datensätze. Eine Auskunftsanfrage beantworten wir innerhalb von 10 Kalendertagen, eine Anfrage auf Berichtigung oder Löschung innerhalb von 5 Werktagen. Die Auskunft ist kostenlos. Ein versiegelter Datensatz wird berichtigt, indem Sie einen neuen versiegeln, und was auf Midnight oder Bitcoin ist, lässt sich nicht löschen (siehe oben). Was bereits in unseren verschlüsselten Sicherungskopien von vor Ihrer Anfrage ist, bleibt dort bis zu 181 Tage, bis diese Kopien entfernt werden (siehe oben).',
  'm.pp.ar.legend':
    'Argentinisches Recht (Res. AAIP 14/2018) verlangt den folgenden Hinweis auf Spanisch. Er besagt, dass die Agentur für den Zugang zu öffentlichen Informationen (AAIP), die über das Gesetz 25.326 wacht, Beschwerden aller bearbeitet, deren Rechte beim Schutz personenbezogener Daten verletzt wurden.',

  'm.pp.changes.t': 'Änderungen dieser Erklärung',
  'm.pp.changes.p': 'Jede Änderung veröffentlichen wir hier mit ihrem Datum, bevor sie gilt.',

  'm.pp.tech.t': 'Technische Einzelheiten',
  'm.pp.tech.storage':
    'Speicher im Browser, nach Gruppen: jeder Name, den die Website auf veilcore.org verwendet. Local Storage, wenn nicht anders angegeben.',
  'm.pp.tech.storage.records':
    'Ihre Datensätze und ihre Geheimnisse: veilcore.holder.v1 (Inhaberschlüssel), veilcore.vault.v1 (der Schlüssel, der Ihre Datensätze verschließt), veilcore.vault.made.v1 (wann dieser Schlüssel erstellt wurde), veilcore.handover.v1 (ein laufender Schlosswechsel: die alten und neuen Schlüssel, bis er abgeschlossen ist), veilcore.record-keys.v1 (Schlüssel der Datensätze), veilcore.attester.v1 (der Signaturschlüssel eines Labors), veilcore.log-draft.v1 und veilcore.log-draft.v1.next.<record> (ein unfertiger Datensatz, und einer für die nächste Stufe eines Datensatzes), veilcore.device-only.v1 (nur auf diesem Gerät aufbewahrte Datensätze), veilcore.outbox.v1 (Speicherungen, die auf das Senden warten), veilcore.proof-underway.v1.<claim> (ein Beleg, den dieses Gerät gerade erstellt: währenddessen, welche Art von Beleg, zu welchen Datensätzen, die Adresse des Belege-Vertrags und wann begonnen wurde; sobald er gesendet wird, auch seine Transaktion, wann er gesendet wurde, seine Gültigkeitsdauer und was bei Ankunft gespeichert wird; entfernt, wenn der Beleg endet; wurde die Seite währenddessen geschlossen, bleibt er, bis Sie den Hinweis dazu schließen; höchstens einen Tag lang), veilcore.outbox-unconfirmed.v1 (etwas Gesendetes, dessen Ankunft bei Midnight nicht bestätigt werden konnte: seine Transaktion, wann es gesendet wurde, seine Gültigkeitsdauer, welche Datensätze oder Lizenzen es betraf und was bei Ankunft gespeichert wird; entfernt, sobald Midnight zeigt, dass es angekommen ist oder nicht mehr ankommen kann; kam es erst an, nachdem diese Seite aufgehört hatte zu warten, oder ließ sich Midnight einen Tag lang nicht prüfen, bleibt es, bis Sie den Hinweis dazu schließen; höchstens eine Woche lang gespeichert), veilcore.stamps.v1 (die Einschlussnachweise Ihrer Datensätze und die Bitcoin- und Zeitstempeldienst-Dateien, die ihre Daten belegen; öffentliche Daten, für Ihre Sicherungen aufbewahrt), veilcore.unsure.v1 (ein Datensatz, dessen Korrektur keine klare Antwort bekam, bis er geprüft ist; Neu beginnen löscht ihn), veilcore.link-not-made.v1 (die IDs von Datensätzen, deren Link zum Teilen VeilCore nicht gespeichert hat, bis einer gespeichert oder der Datensatz gelöscht ist), veilcore.bulk-import.job.v1 (die Zeilen Ihres letzten Imports), veilcore.import-layouts.v1 (Spalten, die Sie sich merken lassen), veilcore.fill-layouts.v1 (wenn Sie eine Anbaucharge oder ein Erntelos aus einer Datei ausfüllen: welche Spalte welches Feld füllt, die Gewichtseinheit und wie die Datei Zahlen schreibt, falls Sie danach gefragt wurden; nur die Spaltennamen, nichts aus den Zeilen), veilcore.bulk-import.v1 (welche importierte Zeile zu welchem Datensatz wurde). IndexedDB: veilcore-offline (Datensätze, die auf ihr Datum warten, mit dem Inhaberschlüssel), veilcore.account.v1 (die zwei aus Ihrem Kontoschlüssel gebildeten Schlüssel), veilcore.ask.job.v1 (Aufträge von „Fragen“). Eine ältere Version der Website hat womöglich veilcore.records.v1 oder veilcore.licenses.v1 hinterlassen; nichts liest sie mehr, und das Löschen der Daten dieser Website entfernt sie.',
  'm.pp.tech.storage.deals':
    'Lizenzen und Lizenzgeschäfte: veilcore.held-licenses.v1 (Lizenzen, die Sie halten, mit ihren Geheimnissen), veilcore.issuer-deals.v1 (Schlüssel der Lizenzgeschäfte), veilcore.issuer-revoked.v1 (Lizenzen, die Sie widerrufen haben, damit sie nie wieder vergeben werden), veilcore.deal-outbox.v1.<deal> (noch nicht zugestellte Nachrichten eines Geschäfts, verschlossen; nach 30 Tagen beim nächsten Öffnen von VeilCore entfernt), veilcore.lender.v1 (die Ansprüche eines Kreditgebers), veilcore.partnerKeys.v1 (Schlüssel von Zahlungspartnern, die Sie benannt haben).',
  'm.pp.tech.storage.moving':
    'Empfangen und Senden: veilcore.lab-deliveries.v1, veilcore.sent-codes.v1 und veilcore.opened-results.v1 (Laborcodes und geöffnete Berichte), veilcore.receiving.v1, veilcore.receiving-claims.v1 und veilcore.receiving-refused.v1 (ein Code, der gerade empfangen wird), veilcore.outbox-names.v1, veilcore.outbox-offer-keys.v1 und veilcore.outbox-sample-numbers.v1 (Empfängernamen, Lieferschlüssel und Probennummern, die auf ihren Datensatz warten), veilcore.prove-asks.v1 und veilcore.verifier-challenges.lasting.v1 (Nachweis-Anfragen, 7 Tage), veilcore.key-stamp-retry.v1 (Datumsstempel für Schlüssel, die erneut versucht werden), veilcore.lab-report-dating.v1 (ein Laborbericht, der gerade datiert wird). Session Storage, nur dieser Tab: veilcore.verifier-challenges.v1 (die Herausforderung einer Nachweis-Anfrage, 24 Stunden), veilcore:intake (die Anfrage der Website eines Partners, 1 Stunde), veilcore:link-fragment:<page> (der Code am Ende eines Lizenz-Einladungs- oder Nachweisanfrage-Links, hier statt in der Adresse aufbewahrt), veilcore.stamp-reload (für welchen Datensatz die mit „Neu laden und erneut versuchen“ geöffnete Seite den Datumsstempel des Schlüssels erneut versuchen soll, und wann die Schaltfläche gedrückt wurde; einmal gelesen, gilt 2 Minuten).',
  'm.pp.tech.storage.settings':
    'Einstellungen und Markierungen: veilcore.lang und veilcore.role.v1 (Einstellungen), veilcore.units.v1 (die zuletzt gewählten Einheiten für Fläche und Gewicht), veilcore.bulk-import.stamps-on.v1 und veilcore.bulk-import.stamps.v1 (Datumsstempel für Schlüssel bei Importen), veilcore.sponsor-ticket.v1 (ein zufälliges Ticket für den Gebührendienst, nicht Ihr Inhaberschlüssel), veilcore.midnight-reach.v1 (ob das Datieren auf Midnight beim letzten Blick pausiert war, und wann: von den Tabs dieser Website geteilt, damit sie höchstens einmal pro Minute fragen), veilcore.account-copy.v1 (der Stand der gespeicherten Kopie), veilcore.account.device.v1 (die zufällige ID dieses Geräts in dieser Kopie), veilcore.account.last-passkey.v1 und veilcore:passkey-copy (die ID des zuletzt benutzten Passkeys, nicht der Passkey), veilcore.rev.v1 (die neueste gesehene Version jedes Datensatzes), veilcore.records.arrived.v1, veilcore.record-keys.forgotten.v1, veilcore.record-keys.forgotten-at.v1 und veilcore.record-keys.restored.v1 (IDs von Datensätzen, die aus einer Sicherung kamen, entfernt oder zurückgeholt wurden), veilcore.attester.backed-up.v1, veilcore.attester.backed-up.copy.v1, veilcore.issuer-deals-backed-up.v1, veilcore.issuer-deals-backed-up.copy.v1, veilcore.lab-deliveries-backed-up.v1, veilcore.lab-deliveries-backed-up.copy.v1, veilcore.device-only-backup.v1 und veilcore.receiving-backed-up.v1 (was eine geprüfte Sicherung enthält), veilcore.invite-unsure.v1.<license> (eine Einladung ohne klare Antwort), veilcore.record-watch.seen.v1, veilcore.ask.seen.v1, veilcore.draft-notice-closed.v1, veilcore.install-card.v1, veilcore.lab-visibility-seen.v2, veilcore.log-kind.v1, veilcore.note.old-links.v1, veilcore.stamp-pressed.v1, veilcore.pack.made.v1 (hier wurden schon Unterlagen für eine Behörde erstellt), veilcore.account.keep-safe-shown.v1 und veilcore.account.sheet-reminder.v1 (gesehene oder geschlossene Hinweise), veilcore.lock.<task> (ein Tab nach dem anderen, 30 Sekunden). Session Storage: veilcore.record-watch.v1 (was der letzte Blick ins Netzwerk gefunden hat), veilcore.homescreen.fresh, veilcore.in-app-notice.closed (ein in diesem Tab geschlossener Hinweis), veilcore:backup-return (die Seite, zu der es nach einer Sicherung zurückgeht), veilcore:wipe und veilcore:wipe-done (Neu beginnen oder VeilCore von diesem Gerät entfernen, während die Seite neu lädt, und ob alles gelöscht wurde).',
  'm.pp.tech.storage.caches':
    'Cache Storage: veilcore-shell-<release> und veilcore-offline-meta (der Code dieser Website), veilcore-zk-<contract> und veilcore-zk-claims-<contract> (öffentliche Beweisdateien von keys.veilcore.org, jede Byte für Byte geprüft).',
  'm.pp.tech.locking':
    'Verschließen. Datensätze werden von Ihrem Browser mit AES-GCM verschlossen, bevor sie gesendet werden; die, die er hier aufbewahrt (unfertig, wartend auf das Speichern oder nur auf diesem Gerät), liegen unverschlossen vor. Ihr Inhaberschlüssel wird als h1: und sein SHA-256 gespeichert. Die gespeicherte Kopie ist AES-256-GCM, auf eine Größenstufe aufgefüllt, und unser Server behält nur den SHA-256 der Tokens, die sie lesen oder ändern. Laborberichte werden mit age für den Schlüssel Ihres Datensatzes verschlüsselt.',
  'm.pp.tech.network':
    'Verbindungen. Die Sicherheitsrichtlinie dieser Website erlaubt einer Seite Verbindungen nur zu veilcore.org selbst, keys.veilcore.org (dort liegen die Beweisdateien), unserem Register, unserem Gebührendienst und Relais, mempool.space und blockstream.info. Nur diese Website darf nach der Kamera fragen, und Ihr Browser fragt Sie zuerst; Mikrofon und Standort sind aus.',
  'm.pp.tech.logs':
    'Protokolle. Das Register hat keinen Anfrage-Logger, und sein Test test/no-request-logging.test.mjs schlägt fehl, wenn einer hinzukommt; seine Konsole zeigt Start- und Fehlermeldungen. Seine Begrenzungen zählen Anfragen je Adressblock (eine IPv4-Adresse oder ein IPv6-/64 oder -/48) im Arbeitsspeicher. Der Gebührendienst zählt je Adressblock (/24 oder /48) und je Ticket im Arbeitsspeicher, vergisst eine Adresse, wenn ihr Zeitfenster vorbei ist, und schreibt je Ereignis eine Zeile nur mit Zählern und Ergebnissen.',
  'm.pp.tech.backups':
    'Sicherungskopien. Jeden Tag wird die Datenbank des Registers komprimiert, mit age für den öffentlichen Schlüssel des Betreibers verschlüsselt und jedes Mal unter neuem Namen in einen Bucket bei Backblaze B2 hochgeladen; die verschlossenen Laborberichtsdateien gehen mit. Der Bucket sperrt jede Kopie 30 Tage lang (Object Lock) und entfernt sie 181 Tage nach dem Hochladen (seine Lifecycle-Regel blendet eine Datei nach 180 Tagen aus und löscht sie 1 Tag später).',
};
