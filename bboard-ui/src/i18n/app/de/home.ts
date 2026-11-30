// German (Sie). DRAFT: machine-assisted, to be checked by a fluent speaker before publishing
// (docs/translations/README.md). Terms as in ../../de.ts.
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const home = {
  'app.home.firstRecord': 'Legen wir Ihren ersten Datensatz an',
  'app.home.oldLinks':
    'Prüflinks und QR-Codes, die vor dem 17. Oktober 2026 erstellt wurden, zeigen die Namen Ihrer Datensätze nicht mehr: VeilCore hält Namen jetzt verschlossen, daher hat das Register keinen zu zeigen. Um einen Namen zu teilen, öffnen Sie den Datensatz, wählen Sie „Jemandem zeigen“, schalten Sie den Namen ein und senden Sie den neuen Link. Ein neues Zertifikat hat einen neuen QR-Code.',
  'app.home.continueDraftNamed': 'Entwurf fortsetzen: {name}',
  'app.home.continueDraft': 'Entwurf fortsetzen',
  'app.home.draftKept':
    'Was Sie eingegeben haben, ist in diesem Browser gespeichert. Machen Sie dort weiter, wo Sie aufgehört haben.',
  'app.home.aboutThreeMinutes':
    'Etwa 3 Minuten. Danach hat er einen öffentlichen Datumsstempel, und nur Sie halten den Schlüssel.',
  'app.home.aboutThreeMinutesBatch':
    'Etwa 3 Minuten. Danach ist der Datensatz versiegelt; sein öffentliches Datum kommt, sobald sein Stapel automatisch auf Midnight datiert wird. Nur Sie halten den Schlüssel.',
  'app.home.continue': 'Fortsetzen',
  'app.home.start': 'Datensatz anlegen',
  'app.home.spreadsheet': 'Eine Tabelle? Ihre ganze Sammlung datieren',
  'app.home.newPhone': 'Neues Handy? Datensätze wiederherstellen',
  'app.home.newPhoneLab': 'Neues Handy? Schlüssel und Proben Ihres Labors wiederherstellen',
  'app.home.labWhatShows': 'Was zeigt meine Signatur?',
  'app.home.labShows':
    'Sie zeigt, dass Ihr Schlüssel signiert hat: dass eine Probe ankam oder welchen Bericht Sie geschickt haben. Sie zeigt nicht, wer den Schlüssel hält: Jeder kann einen Schlüssel unter jedem Namen registrieren.',
  'app.home.breederToo': 'Ich bin auch Züchter',
  'app.home.imALab': 'Ich bin ein Labor',
  'app.home.whatStops': 'Was hindert jemanden daran, mein Material zuerst zu erfassen?',
  'app.home.samplesReceived': 'Erhaltene Proben',
  'app.home.yourRecords': 'Ihre Datensätze',
  'app.home.logNew': 'Datensatz anlegen',
  'app.home.saveIt': 'Speichern',
  'app.home.finishBackupLine': '<b>Zum Abschluss: Sicherungskopie speichern.</b> {line}',
  'app.home.keysOnlyHereRecords.one': 'Ein Datensatz hat Schlüssel nur auf diesem Gerät.',
  'app.home.keysOnlyHereRecords.other': '{count} Datensätze haben Schlüssel nur auf diesem Gerät.',
  'app.home.resetWarningRecords.one':
    'Ein Datensatz hat Schlüssel ohne geprüfte Sicherungskopie. Speichern Sie zuerst Ihre Sicherungskopie: Wenn Sie den Browser später leeren, wären sie endgültig verloren.',
  'app.home.resetWarningRecords.other':
    '{count} Datensätze haben Schlüssel ohne geprüfte Sicherungskopie. Speichern Sie zuerst Ihre Sicherungskopie: Wenn Sie den Browser später leeren, wären sie endgültig verloren.',
  'app.home.resetReceiving.one':
    'Sie empfangen noch eine Lieferung, und keine geprüfte Sicherungskopie enthält ihren Code. Beim Neubeginn wird der Code aus diesem Browser gelöscht, und ohne ihn lässt sich die Lieferung nicht abschließen. Speichern Sie zuerst Ihre Sicherungskopie.',
  'app.home.resetReceiving.other':
    'Sie empfangen noch {count} Lieferungen, und keine geprüfte Sicherungskopie enthält ihre Codes. Beim Neubeginn werden die Codes aus diesem Browser gelöscht, und ohne sie lassen sich diese Lieferungen nicht abschließen. Speichern Sie zuerst Ihre Sicherungskopie.',
  'app.home.resetUnsure.one':
    'Eine Änderung an einem Datensatz ist noch nicht gespeichert: Seine Korrektur bekam keine klare Antwort. Dieser Browser behält sie 30 Tage, falls Sie diese Datensätze aus ihrer Sicherungskopie wiederherstellen, und entfernt sie danach beim nächsten Öffnen von VeilCore.',
  'app.home.resetUnsure.other':
    'Änderungen an {count} Datensätzen sind noch nicht gespeichert: Ihre Korrekturen bekamen keine klare Antwort. Dieser Browser behält sie 30 Tage, falls Sie diese Datensätze aus ihrer Sicherungskopie wiederherstellen, und entfernt sie danach beim nächsten Öffnen von VeilCore.',
  'app.home.resetConfirm':
    'In diesem Browser mit neuen, leeren Datensätzen neu beginnen?\n\nEs wird nichts gelöscht. Ihre bisherigen Datensätze bleiben verschlossen im Register von VeilCore. Zurück bekommen Sie sie nur mit Ihren jetzigen Schlüsseln, die jetzt in einer Datei heruntergeladen werden. Bewahren Sie sie auf.',
  'app.home.startedOver':
    'Neu begonnen. Ihre alten Datensätze können Sie jederzeit aus der Datei mit dem Inhaberschlüssel wiederherstellen.',
  'app.home.imported.one': '{count} Datensatz importiert.',
  'app.home.imported.other': '{count} Datensätze importiert.',
  'app.home.alreadyHere.one': ' {count} bereits vorhandener Datensatz blieb unverändert.',
  'app.home.alreadyHere.other': ' {count} bereits vorhandene blieben unverändert.',
  'app.home.importFailed': 'Import fehlgeschlagen.',
  'app.home.labJobs': 'Die Aufgaben Ihres Labors',
  'app.home.labJobsText':
    'Bestätigen Sie, was ankommt, und senden Sie dann Ergebnisse von der Seite des Datensatzes zurück. Beides wird mit dem eigenen Schlüssel Ihres Labors signiert, nicht von uns, und Ergebnisse werden so verschlossen, dass nur der Züchter sie öffnen kann.',
  'app.home.confirmDelivery': 'Eine Lieferung bestätigen',
  'app.home.labSignature': 'Der Signaturschlüssel Ihres Labors',
  'app.home.setUpLabSignature': 'Den Signaturschlüssel Ihres Labors einrichten',
  'app.home.openPlant': '{name} öffnen',
  'app.home.quoted': '„{v}“',
  'app.home.labReportWaiting': 'Laborbericht wartet',
  'app.home.openAgreements': 'Meine Vereinbarungen öffnen',
  'app.home.myAgreements': 'Meine Vereinbarungen ({n})',
  'app.home.more': 'Mehr',
  'app.home.saveABackup': 'Sicherungskopie speichern',
  'app.home.exportAll': 'Alle Datensätze exportieren',
  'app.home.importRecords': 'Datensätze importieren',
  'app.home.trust.title': '„Was hindert mich daran, <em>Ihr</em> Material zu erfassen?“',
  'app.home.trust.lede': 'Drei Dinge stehen hinter einem VeilCore-Datensatz:',
  'app.home.trust.1t': 'Ein früherer Datensatz zeigt sich als früher',
  'app.home.trust.1b':
    'Sobald Datensätze verankert sind, kann jeder prüfen, welcher zuerst verankert wurde. Davor ist die Zeit eines Datensatzes die Uhr seines Geräts. Ein Datensatz ist ein Beweismittel, keine Eintragung: Er zeigt, was Sie wann hatten, entscheidet aber für sich allein keinen Streit.',
  'app.home.trust.2t': 'Ein gekoppelter Bericht lässt sich später vergleichen',
  'app.home.trust.2b':
    'Beim Koppeln wird der Code Ihres DNA-Berichts als Ihre Erklärung mit dem Datensatz gespeichert, damit ein neuer Test des Materials später damit verglichen werden kann. Wenn Sie über den Smart Contract von VeilCore auf Midnight koppeln, wird auch die Kopplung datiert: Sie zeigt, dass der Datensatz bis dahin mit diesem Bericht gekoppelt war, nicht, wer den Bericht zuerst hatte. In {thisSite} werden Kopplungen noch nicht datiert.',
  'app.home.trust.3t': 'Eine zweite Partei nimmt die Lieferung an',
  'app.home.trust.3b':
    'Wenn Material übergeben wird, bestätigt der Empfänger den Erhalt mit seinem eigenen Schlüssel. So steht eine zweite Partei im Datensatz, nicht nur Sie. Es zeigt, dass jemand die Lieferung angenommen hat, nicht, wer es ist.',
  'app.home.role.title': 'Was trifft auf Sie zu?',
  'app.home.role.intro':
    'Das ändert nur, was wir Ihnen zuerst zeigen. Es schränkt nicht ein, was Sie tun können, und Sie können es unten auf jeder Seite ändern.',
  'app.home.role.breeder.label': 'Ich züchte oder halte Genetik',
  'app.home.role.breeder.blurb':
    'Versiegeln Sie Datensätze dessen, was Sie halten, senden Sie Proben an Labore und lizenzieren Sie, was Sie gezüchtet haben.',
  'app.home.role.lab.label': 'Ich betreibe ein Labor oder erhalte Material',
  'app.home.role.lab.blurb':
    'Erhalten Sie Material von Kunden, bestätigen Sie, was angekommen ist, und signieren Sie Ihre Berichte mit Ihrem eigenen Schlüssel.',
  'app.home.role.both.label': 'Beides',
  'app.home.role.both.blurb': 'Sie züchten und erhalten auch Material von anderen.',
  'app.home.roleView.breeder': 'Ansicht für Züchter',
  'app.home.roleView.lab': 'Ansicht für Labore',
  'app.home.roleView.both': 'Ansicht für Züchter und Labore',
  'app.home.roleChange': '{view} · ändern',
  'app.home.chooseView': 'Züchter oder Labor? Ansicht wählen',
  // lab/LabDoor.tsx: /for-labs, asked once of a breeder with records of their own
  'app.home.labDoor.title': 'Labor-Werkzeuge hinzufügen?',
  'app.home.labDoor.what':
    'Sie sehen dann eine Ansicht für Labore mit Ihrem Signaturschlüssel und den Proben, die Sie erhalten.',
  'app.home.labDoor.text': 'Ihre Datensätze bleiben, wie sie sind.',
  'app.home.labDoor.add': 'Labor-Werkzeuge hinzufügen',
  'app.home.labDoor.notNow': 'Jetzt nicht',
  'app.labpage.title': 'VeilCore für Labore',
  'app.labpage.lede':
    'Signieren Sie die Ergebnisse, die Sie ohnehin erstellen. Der Züchter kann sie vorzeigen, und wer sie sieht, kann prüfen, welcher Schlüssel sie wann signiert hat. Ihr eigenes System arbeitet weiter wie bisher.',
  'app.labpage.setUp': 'Labor einrichten',
  'app.labpage.gets.title': 'Was Ihr Labor bekommt',
  'app.labpage.gets.key.t': 'Einen Signaturschlüssel.',
  'app.labpage.gets.key.p':
    'In Ihrem Browser erstellt. Die Empfangsbestätigungen und Ergebnisse, die Sie signieren, tragen ihn, und jeder, dem sie gezeigt werden, kann die Signatur prüfen.',
  'app.labpage.gets.arrived.t': 'Eine signierte Empfangsbestätigung für jede Probe.',
  'app.labpage.gets.arrived.p':
    'Ein Züchter schickt eine Probe mit einem VeilCore-Laborcode. Sie bestätigen, dass sie angekommen ist, oder lehnen sie ab, und signieren das.',
  'app.labpage.gets.results.t': 'Ergebnisse, verschlüsselt für den Züchter.',
  'app.labpage.gets.results.p':
    'Nur der Züchter, Ihr Labor und wer die Probe geschickt hat, sehen sie, und nur der Züchter kann sie anderen zeigen.',
  'app.labpage.work.title': 'Was sich an Ihrer Arbeit ändert',
  'app.labpage.work.p1':
    'Nichts in Ihrem eigenen System. Kommt eine Probe mit einem Laborcode, fügen Sie den Code ein oder scannen ihn, bestätigen die Lieferung und signieren später Ihr Ergebnis.',
  'app.labpage.work.p2':
    'Ihre Probendaten und Kundennamen bleiben bei Ihnen. VeilCore bewahrt die Empfangsbestätigungen auf, die Sie signieren, und Ihre Ergebnisse verschlüsselt, sodass nur der Züchter sie öffnen kann.',
  'app.labpage.cost.title': 'Was es kostet',
  'app.labpage.cost.p':
    'Heute kostenlos. Bezahlpläne für Labore sind gebaut, aber nicht eingeschaltet. Bevor etwas berechnet wird, steht es in den Nutzungsbedingungen.',
  'app.labpage.own.title': 'Nutzen Sie es auf Ihre Weise',
  'app.labpage.own.lede':
    'Sie müssen veilcore.org nie benutzen. Der gesamte Code von VeilCore ist offen, unter der Apache-2.0-Lizenz.',
  'app.labpage.own.site.t': 'veilcore.org nutzen.',
  'app.labpage.own.site.p': 'Nichts einzurichten. Wir betreiben den Server und zahlen die Netzwerkgebühren.',
  'app.labpage.own.plug.t': 'In Ihre eigene Software einbinden.',
  'app.labpage.own.plug.p':
    'Ihr System behält Ihre Daten und fügt jedem Datensatz einen Prüfcode hinzu, mit dem Smart-Contract-Paket @veilcore/contracts.',
  'app.labpage.own.plug.link': 'So binden Sie es ein →',
  'app.labpage.own.run.t': 'Eine eigene Kopie betreiben.',
  'app.labpage.own.run.p':
    'Die Website, der Server, der Datensätze aufbewahrt, und der Gebührendienst sind offener Code. Sie würden sie selbst hosten und Ihre eigenen Netzwerkgebühren zahlen. Die Anleitung zum Selbstbetrieb nennt jeden Teil und jede Einstellung.',
  'app.labpage.own.run.link': 'Die Anleitung zum Selbstbetrieb →',
  'app.labpage.own.plainly':
    'Offen gesagt: Eine eigene Kopie ist mit dem offenen Code möglich, aber außerhalb von VeilCore hat das noch niemand getan, ohne unsere Hilfe ist es also ungetestet. Eine Kopie nutzt Ihre eigene Adresse und Ihren Namen, sobald sie damit gebaut wird, wie die Anleitung zeigt. Der Haupt-Smart-Contract für Datensätze hat einen Wartungsschlüssel, den wir halten. Der Smart Contract für Nachweise hat keinen.',
  'app.labpage.own.policyLink': 'Wer den Wartungsschlüssel hält und wann er benutzt werden darf →',
  'app.labpage.own.codeLink': 'Der Code auf GitHub →',
  'app.labpage.gone.title': 'Wenn es VeilCore nicht mehr gibt',
  'app.labpage.gone.p':
    'Was schon datiert ist, bleibt datiert: Die Daten stehen auf Midnight, und die Sicherungsdatei eines Züchters enthält seine Datensätze und die Nachweise, um sie mit freien, offenen Werkzeugen zu prüfen. Was aufhört, ist das Anlegen neuer Datensätze und das Weitergeben von Laborcodes, bis jemand einen Server aus dem offenen Code betreibt.',
  'app.labpage.gone.link': 'Alles, was ohne uns weiterläuft →',
  'app.home.saveProblem.records': 'Datensätze',
  'app.home.saveProblem.agreements': 'Vereinbarungen',
  'app.home.saveProblem.unreachable':
    'VeilCore war nicht erreichbar, daher sind Ihre neuesten {what} dort noch nicht gespeichert. Sie bleiben in diesem Browser und werden mit dem nächsten Speichern erneut gesendet.',
  'app.home.saveProblem.text':
    'Das Register hat einige Ihrer {what} nicht gespeichert, daher wurden sie auf den dort gespeicherten Stand zurückgesetzt: {list}',
  'app.home.sort.recent': 'Neueste zuerst',
  'app.home.sort.oldest': 'Älteste zuerst',
  'app.home.sort.name': 'Name',
  'app.home.sort.breeder': 'Gezüchtet von',
  'app.home.search.lab': 'Name, Züchter, TR-Code, Notiz oder Ihre Eingangsnummer',
  'app.home.search.breeder': 'Name, Züchter oder Ihre eigene Referenz',
  'app.home.search.aria': 'Suchen',
  'app.home.search.nothing':
    'Nichts passt zu "{q}". Die Suche umfasst den Namen, wer gezüchtet hat, die Datensatzkennung, Ihre eigene Referenz und bei einer erhaltenen Probe ihren Laborcode und die Notiz des Züchters.',
  'app.home.search.nOfTotal': '{matched} von {total}',
  'app.home.paste.ownCode': 'Das ist Ihr eigener Code. Senden Sie ihn an das Labor; nehmen Sie ihn hier nicht an.',
  'app.home.paste.cutOff':
    'Dieser Code scheint abgeschnitten. Kopieren Sie den ganzen Laborcode, den man Ihnen geschickt hat.',
  'app.home.paste.noneStamped':
    'Das ist eine Anfrage, nachzuweisen, dass Sie einen Datensatz halten, aber kein Datensatz auf diesem Gerät hat bisher einen Datumsstempel. Neues Gerät? Stellen Sie zuerst Ihre Datensätze aus der Sicherungskopie wieder her.',
  'app.home.paste.unknown':
    'Das sieht nicht nach einem Code oder Link von VeilCore aus. Kopieren Sie alles, was man Ihnen geschickt hat, und versuchen Sie es erneut.',
  'app.home.paste.label': 'Hat Ihnen jemand einen Code oder Link geschickt?',
  'app.home.paste.placeholder': 'Hier einfügen',
  'app.home.paste.go': 'Los',
  'app.home.paste.orMake': 'Nichts einzufügen? Einen Datensatz anlegen',
  'app.home.paste.hint':
    'Ein Laborcode, ein Link zu einem Datensatz oder eine Vereinbarung zum Unterschreiben. Wir erkennen, was es ist.',
  'app.home.paste.whichRecord':
    'Das ist eine Anfrage, nachzuweisen, dass Sie einen Datensatz halten. Nach welchem wurde gefragt?',
  'app.home.receivedFrom': 'Erhalten von {name}',
  'app.home.receivedFromNamed': 'Von {name} · deren Datensatz {id}',
  'app.home.receivedFromName': 'Von {name}',
  'app.home.sealedOn': 'Versiegelt am {date}',
  'app.home.labReportSaved': 'Laborbericht gespeichert',
  'app.home.keyStampQueued': 'Datumsstempel des Schlüssels in der Warteschlange',
  'app.home.keyNotStamped': 'Schlüssel noch ohne Datumsstempel',
  'app.home.reportsSent.one': '{count} Laborbericht gesendet',
  'app.home.reportsSent.other': '{count} Laborberichte gesendet',
  'app.home.reportWithdrawn': 'Laborbericht zurückgezogen',
  'app.home.labReportDated': 'DNA-Bericht datiert',
  'app.home.datesReportFor': 'Datiert einen DNA-Bericht für {name}',
  'app.home.aPlant': 'eine Pflanze',
  'app.home.datingSealed': '{dated} · versiegelt am {date}',
  'app.home.backupLine':
    '<b>Noch nicht in Ihrer Sicherungskopie.</b> Bis Sie sie speichern, ist das, was Sie erfasst haben, nur in diesem Browser gespeichert.',
  'app.home.export.label': 'Ihre Datensätze und Vereinbarungen von VeilCore herunterladen',
  'app.home.export.done':
    'Heruntergeladen: Ihre Datensätze, Vereinbarungen, Freigabe-Einstellungen und jeder Inklusionsnachweis. Lieferungen, ihre Probenangaben und Laborberichte sind nicht dabei: Öffnen Sie sie bei der Lieferung oder auf der Seite der Pflanze. Ihre Schlüssel stehen in Ihrer Sicherungsdatei, nicht in dieser.',
  // PlanBox.tsx, billing.ts, records.ts: paid plans (off unless VITE_PAID_PLANS=on)
  'app.plan.full':
    'Ihre kostenlosen Datensätze sind aufgebraucht, daher wurde kein neuer Datensatz angelegt. Alles, was Sie schon haben, bleibt prüfbar. Wählen Sie auf Ihrer Datensatzseite einen Tarif, um weitere hinzuzufügen.',
  'app.plan.unknown':
    'VeilCore konnte Ihren Tarif gerade nicht prüfen, daher wurde kein neuer Datensatz angelegt. Prüfen Sie Ihre Verbindung und versuchen Sie es erneut.',
  'app.plan.box.free': 'Kostenloser Tarif: {held} von {cap} datierten Datensätzen',
  'app.plan.box.left': 'Noch kostenlos zu datieren: {n}',
  'app.plan.box.countsDeleted': 'Datierte Datensätze zählen auch, wenn Sie sie später löschen.',
  'app.plan.changeFull':
    'Diese Änderung würde eine neue Version datieren, und Ihre kostenlosen datierten Datensätze sind aufgebraucht, daher wurde nichts geändert. Alles, was Sie schon haben, bleibt prüfbar. Wählen Sie auf Ihrer Datensatzseite einen Tarif, um mehr zu datieren.',
  'app.plan.receiveFull':
    'Es ist kein kostenloser datierter Datensatz mehr frei, um diese Lieferung anzunehmen. Ihr Code bleibt in diesem Browser gespeichert: Wählen Sie auf Ihrer Datensatzseite einen Tarif und geben Sie ihn dann erneut ein.',
  'app.plan.box.rules':
    'Die erste Korrektur eines Datensatzes ist kostenlos. Eine Lieferung anzunehmen braucht einen freien datierten Datensatz.',
  'app.plan.box.paid': 'Ihr Tarif: {plan}',
  'app.plan.name.breeder': 'Züchter',
  'app.plan.name.lab': 'Labor',
  'app.plan.name.free': 'Kostenlos',
  'app.plan.choose': 'Tarif wählen',
  'app.plan.buy.breeder': 'Tarif Züchter',
  'app.plan.buy.lab': 'Tarif Labor',
  'app.plan.opens':
    'Öffnet die Seite von Paddle in einem neuen Tab. Paddle verkauft die Tarife für VeilCore und nimmt die Zahlung an; VeilCore sieht weder Ihre Karte noch Ihre E-Mail.',
  'app.plan.keep': 'Was Sie auch wählen: Jeder Datensatz, den Sie schon haben, bleibt prüfbar.',
  'app.plan.recheck': 'Bezahlt? Erneut prüfen',
  'app.plan.err.off': 'Tarife können in diesem Browser noch nicht gekauft werden.',
  'app.plan.err.unreachable':
    'Die Seite von Paddle ließ sich gerade nicht öffnen. Versuchen Sie es gleich noch einmal.',
  'app.plan.err.busy': 'Zu viele Versuche in einer Stunde. Versuchen Sie es später noch einmal.',
  'app.plan.err.noRecord': 'Speichern Sie zuerst einen Datensatz: Ein Tarif gilt für die Datensätze, die Sie datieren.',
  'app.plan.err.blocked':
    'Ihr Browser hat die Seite von Paddle blockiert. Erlauben Sie Pop-ups für diese Website und versuchen Sie es noch einmal.',
  'app.plan.buy.other': 'Tarif {plan}',
  'app.plan.importFull':
    'Diese Datei enthält {n} Datensätze, die für VeilCore neu sind, und Ihr kostenloser Tarif kann noch {left} datieren. Es wurde nichts importiert. Wählen Sie auf Ihrer Datensatzseite einen Tarif, um mehr zu datieren.',
  'app.plan.box.full':
    'Ihre kostenlosen Datensätze sind aufgebraucht. Alles, was Sie schon haben, bleibt prüfbar. Wählen Sie einen Tarif, um weitere hinzuzufügen.',
  'app.home.labSheet': 'Die Tabelle von heute versiegeln',
  'app.labpage.work.sheet':
    'Exportieren Sie jeden Tag eine Tabelle Ihrer Kulturen oder Proben? Versiegeln Sie die ganze Tabelle auf einmal. Nach dem ersten Mal merkt sich dieses Gerät die Spalten, am nächsten Tag ist es ein Knopf.',
  'app.labpage.work.sheetLink': 'Die Tabelle von heute versiegeln',
} satisfies Partial<AppTranslation>;
