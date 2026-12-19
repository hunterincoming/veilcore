// German (Sie). DRAFT: machine-assisted, to be checked by a fluent speaker before publishing
// (docs/translations/README.md). Terms as in ../../de.ts.
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const log = {
  'app.log.stepOf': 'Schritt {n} von {total}',
  'app.log.optional': 'Optional',
  'app.log.method.f1': 'Saatgut — F1',
  'app.log.method.f2': 'Saatgut — F2',
  'app.log.method.s1': 'Saatgut — geselbstet (S1)',
  'app.log.method.backcross': 'Saatgut — Rückkreuzung',
  'app.log.method.clone': 'Klon / Steckling',
  'app.log.method.tissue': 'Gewebekultur',
  'app.log.method.selection': 'Selektion',
  'app.log.method.landrace': 'Landsorte / alte Sorte',
  'app.log.method.other': 'Sonstiges',
  'app.log.nextSaveBackup': 'Weiter: Sicherungskopie speichern',
  'app.log.reportIntro':
    'Noch kein Bericht? Überspringen Sie den Schritt: Die Seite der Pflanze zeigt, wie Sie einen bekommen.',
  'app.log.finish': 'Fertig',
  'app.log.nextStageTitle': 'Die nächste Generation oder Selektion erfassen',
  'app.log.opening': '{id} wird geöffnet…',
  'app.log.notInBrowser':
    'Wenn sie sich nicht öffnet, ist diese Pflanze nicht in diesem Browser. <link>Stattdessen eine neue Pflanze erfassen</link>',
  'app.log.keptEitherWay': 'Sie bleibt in jedem Fall in diesem Browser gespeichert.',
  'app.log.keepAndStart': 'Behalten und die nächste Stufe beginnen',
  'app.log.continueThat': 'Mit dieser Pflanze weitermachen',
  'app.log.unsavedPlant': 'Sie haben eine nicht gespeicherte Pflanze: {name}.',
  'app.log.noNameYet': '(noch ohne Namen)',
  'app.log.title': 'Pflanze erfassen',
  'app.log.fillIn': 'Füllen Sie aus, was Sie wissen. Danach prüfen Sie es.',
  'app.log.sealEachStage':
    'Ein Datensatz datiert nichts, was vor dem Tag seiner Versiegelung liegt. Versiegeln Sie jede Stufe, wenn sie entsteht.',
  'app.log.parentLinked': ' Ihr Elternteil ist {name}, unten bereits verknüpft.',
  'app.log.keptLastTime': 'Wir haben aufbewahrt, was Sie zuletzt eingegeben haben.',
  'app.log.startOver': 'Neu beginnen',
  'app.log.nameLabel': 'Name der Pflanze oder Linie',
  'app.log.namePlaceholder': 'z. B. Harbour Pippin',
  'app.log.nameHelp': 'Bleibt privat. Später entscheiden Sie, ob Sie ihn zeigen, etwa in einem Link, den Sie schicken.',
  'app.log.eg': 'z. B. {v}',
  'app.log.egNextSelection': 'z. B. {name}, nächste Selektion',
  'app.log.bredBy': 'Gezüchtet von',
  'app.log.whenMade': 'Wann Sie sie gezüchtet haben (Ihre eigene Notiz)',
  'app.log.whenMadeHelp': 'Der öffentliche Datumsstempel kommt aus dem Netzwerk, nicht von hier.',
  'app.log.stagePrompt': 'Welche Stufe ist das? (z. B. F3, zweiter Klondurchgang)',
  'app.log.stageHelp': 'Wird in den Notizen als „Stage: …“ versiegelt.',
  'app.log.selectedPrompt': 'Worauf haben Sie selektiert?',
  'app.log.selectedHelp': 'Wird in den Notizen als „Selected for: …“ versiegelt.',
  'app.log.fewer': '− Weniger Details',
  'app.log.more': '+ Eltern, Art, Fotos oder Notizen hinzufügen',
  'app.log.parents': 'Eltern',
  'app.log.parentsHelp': 'Wählen Sie eine erfasste Pflanze oder geben Sie einen Namen ein und drücken Sie Enter.',
  'app.log.species': 'Art',
  'app.log.speciesPlaceholder': 'z. B. Solanum lycopersicum',
  'app.log.howMade': 'Wie sie entstanden ist',
  'app.log.howMadeStageHelp': 'Wie ist diese Stufe entstanden? Das wird nicht vom Elternteil übernommen.',
  'app.log.notSaying': 'Keine Angabe',
  'app.log.readingPhotos': 'Fotos werden gelesen…',
  'app.log.addPhotos': 'Fotos hinzufügen',
  'app.log.photos.one': '{count} Foto',
  'app.log.photos.other': '{count} Fotos',
  'app.log.photosStay': 'Die Fotos bleiben auf Ihrem Gerät. Nur ihre Codes werden gespeichert.',
  'app.log.refId': 'Ihre eigene Chargen- oder Referenznummer',
  'app.log.registration': 'Eintragungsnummer der Sorte, falls eingetragen',
  'app.log.registrationHelp':
    'So, wie sie auf der Eintragungsbescheinigung steht, zum Beispiel „INASE RNC Nr. …“. Wird in den Notizen des Eintrags versiegelt. Es ist Ihre Angabe: Niemand prüft sie. Eine Zahl allein sollte die Eintragungsnummer des INASE sein, nicht die Nummer des Antrags.',
  'app.log.registrationPendingTick': 'Beantragt, noch nicht eingetragen',
  'app.log.registrationPendingLabel': 'Aktenzeichen des laufenden Antrags',
  'app.log.registrationPendingHelp':
    'So, wie es auf der Eingangsbestätigung steht, zum Beispiel „EX-2026-…-APN-…“. Wird als laufender Antrag versiegelt, nie als Eintragungsnummer. Es ist Ihre Angabe: Niemand prüft sie.',
  'app.log.registrationLooksPending':
    'Das nennt einen laufenden Antrag oder ein Aktenzeichen: Es wird als laufender Antrag versiegelt, nie als Eintragungsnummer.',
  'app.log.registrationNotNumber':
    'Das ist nicht wie eine Eintragungsnummer geschrieben (zum Beispiel „INASE RNC Nr. …“): Es wird so gezeigt, wie Sie es geschrieben haben, nie als Eintragungsnummer. Ist die Eintragung erst beantragt, setzen Sie unten das Häkchen.',
  'app.pii.warn':
    'Das sieht nach Angaben zu einer Person aus ({what}). Was Sie versiegeln, lässt sich nicht löschen und kann in einem Prüflink mitgehen. Lassen Sie Namen, Ausweisnummern, Telefonnummern und alles über Patienten weg.',
  'app.pii.kind.id': 'eine Ausweisnummer wie DNI oder CUIT',
  'app.pii.kind.phone': 'eine Telefonnummer',
  'app.pii.kind.email': 'eine E-Mail-Adresse',
  'app.pii.kind.patient': 'das Wort „Patient“',
  'app.pii.kind.title': 'eine Anrede vor einem Namen, etwa Herr oder Frau',
  'app.pii.sep': ', ',
  'app.argentina.cannabisTitle': 'Cannabis in Argentinien: vor dem Versiegeln lesen',
  'app.argentina.cannabisText':
    'In Argentinien ist es eine Straftat, Cannabis ohne Genehmigung anzubauen oder seine Samen aufzubewahren (Ley 23.737), außer im Rahmen von REPROCANN oder mit einer Lizenz. Ein datierter Eintrag ist ein Beleg dafür, dass Sie diesen Eintrag bis zu diesem Datum angelegt haben. In einem Strafverfahren könnte er dazu dienen, zu zeigen, wann Sie die Pflanze oder die Samen hatten. Versiegeln Sie nur, wofür Sie eine Genehmigung haben.',
  'app.log.notes': 'Notizen',
  'app.log.nextCheck': 'Weiter: prüfen',
  'app.log.readingYourPhotos': 'Ihre Fotos werden gelesen…',
  'app.log.reviewTitle': 'Stimmt das so?',
  'app.log.fixNow': 'Prüfen Sie alles: Einmal versiegelt, lässt es sich nicht mehr ändern.',
  'app.log.k.plant': 'Pflanze oder Linie',
  'app.log.k.made': 'Entstanden (Ihre Notiz)',
  'app.log.k.more': 'Weitere Details',
  'app.log.noneAdded': 'Nichts hinzugefügt',
  'app.log.x.stage': 'Stufe: {v}',
  'app.log.x.selectedFor': 'Selektiert auf: {v}',
  'app.log.x.parents': 'Eltern: {v}',
  'app.log.x.species': 'Art: {v}',
  'app.log.x.madeBy': 'Wie entstanden: {v}',
  'app.log.x.ref': 'Ihre Referenz: {v}',
  'app.log.x.registration': 'Sortenregister: {v}',
  'app.log.x.registrationPending': 'Sortenregister, beantragt: {v}',
  'app.log.x.registrationStated': 'Sortenregister, laut Inhaber: {v}',
  'app.log.x.notes': 'Notizen hinzugefügt',
  'app.log.sealedWarn':
    '<b>Einmal versiegelt, lässt sich dieser Teil nicht mehr ändern.</b> Berichte und Korrekturen können Sie später hinzufügen; eine Korrektur ist ein neuer Datensatz, der auf diesen verweist. Genau das macht den Datumsstempel wertvoll.',
  'app.log.savedOn':
    'Die Angaben werden verschlossen auf {server} gespeichert, damit Sie darauf zurückkommen können, und wir haben den Schlüssel nicht. Auch der Name ist verschlossen; ein Prüflink trägt ihn nach dem # nur, wenn Sie das einschalten. Nur ein Prüfcode wird datiert, auf {datedOn}.',
  'app.log.sealing': 'Wird versiegelt…',
  'app.log.sealPlain': 'Auf Midnight kommen dauerhaft nur Codes, die daraus erzeugt werden. Nie Ihre Texte oder Fotos.',
  'app.log.sealDetails': 'Was wird veröffentlicht?',
  'app.log.seal': 'Versiegeln',
  'app.log.sealConsent':
    'Mit dem Versiegeln stimmen Sie zu, dass Ihre Daten in den USA verarbeitet werden, wie die <link>Datenschutzerklärung</link> erläutert.',
  'app.consent.import':
    'Mit dem Importieren stimmen Sie zu, dass diese Datensätze in den USA verarbeitet werden, wie die <link>Datenschutzerklärung</link> erläutert.',
  'app.consent.receive':
    'Mit dem Empfangen stimmen Sie zu, dass dieser Datensatz in den USA verarbeitet wird, wie die <link>Datenschutzerklärung</link> erläutert.',
  'app.consent.accept':
    'Mit dem Annehmen stimmen Sie zu, dass Ihre Daten in den USA verarbeitet werden, wie die <link>Datenschutzerklärung</link> erläutert.',
  'app.consent.terms':
    'Mit dem Speichern dieser Bedingungen stimmen Sie zu, dass Ihre Daten in den USA verarbeitet werden, wie die <link>Datenschutzerklärung</link> erläutert.',
  'app.consent.prove':
    'Mit dem Nachweisen stimmen Sie zu, dass Ihre Daten in den USA verarbeitet werden, wie die <link>Datenschutzerklärung</link> erläutert.',
  'app.consent.send':
    'Mit dem Senden stimmen Sie zu, dass Ihre Daten in den USA verarbeitet werden, wie die <link>Datenschutzerklärung</link> erläutert.',
  'app.consent.copy':
    'Mit dem Speichern Ihrer Kopie stimmen Sie zu, dass Ihre Daten in den USA verarbeitet werden, wie die <link>Datenschutzerklärung</link> erläutert.',
  'app.consent.copyHere':
    'Mit dem Speichern stimmen Sie der Aufbewahrung Ihrer Kopie in den USA zu (siehe Datenschutzerklärung, veilcore.org/privacy).',
  'app.log.sealingPlant': 'Ihre Pflanze wird versiegelt…',
  'app.log.sealStampsKey':
    'Beim Versiegeln bekommt auch der Schlüssel Ihrer Pflanze einen Datumsstempel, damit Sie später nachweisen können, dass Sie ihn halten. Nur ein Code des Schlüssels wird gesendet.',
  'app.log.sealed': 'Versiegelt',
  'app.log.publicStampLater':
    'Den öffentlichen Datumsstempel bekommt sie, wenn ihr Stapel auf {datedOn} datiert wird. Die Seite Ihrer Pflanze zeigt, wann das geschehen ist. Sie müssen nichts tun.',
  'app.log.privateWindow':
    'Dieser Browser behält nichts, wenn Sie ihn schließen (ein privates Fenster, oder Website-Daten sind blockiert). Speichern Sie zuerst Ihre Sicherungskopie, dann setzen wir den Datumsstempel des Schlüssels.',
  'app.log.backupFirstTitle': 'Zuerst die Sicherungskopie speichern',
  'app.log.nowStamp': 'Jetzt den Datumsstempel des Schlüssels setzen',
  'app.log.recordDatedWaiting': 'Datensatz datiert: wartet auf einen Stapel',
  'app.log.publicDateLater':
    'Das öffentliche Datum kommt, wenn ihr Stapel auf {datedOn} datiert wird. Die Seite Ihrer Pflanze zeigt es dann.',
  'app.log.keyStampedAt':
    'Schlüssel mit Datumsstempel: {when}. Auch der Schlüssel Ihrer Pflanze ist datiert, damit Sie später nachweisen können, dass Sie ihn halten.{bound} Über die Pflanze wurde nichts gesendet.',
  'app.log.keyStamped':
    'Schlüssel mit Datumsstempel versehen. Auch der Schlüssel Ihrer Pflanze ist datiert, damit Sie später nachweisen können, dass Sie ihn halten.{bound} Über die Pflanze wurde nichts gesendet.',
  'app.log.keyBound': ' Der versiegelte Datensatz nennt diesen Schlüssel, also kann niemand einen anderen einsetzen.',
  'app.log.sealedTitle': 'Versiegelt.',
  'app.log.onlyFingerprint':
    'Wir setzen auch den Datumsstempel des Schlüssels. Er datiert den Schlüssel Ihrer Pflanze, damit Sie später beweisen können, dass Sie diesen Datensatz haben. Gesendet wird nur ein Code aus dem Schlüssel. Das Datum des Datensatzes hängt nicht davon ab.',
  'app.log.stampingAria': 'Datumsstempel des Schlüssels wird gesetzt',
  'app.log.stampLater': 'Weiter, ohne zu warten',
  'app.log.stampNotYet': 'Der Datumsstempel des Schlüssels ging noch nicht durch.',
  'app.log.stampCannot':
    'Der Datumsstempel des Schlüssels wurde angehalten und wird nicht von selbst wiederholt. {reason}',
  // The stamp stopped because this page's contract or proving files don't match (LogFlow.tsx).
  'app.log.stampReload':
    'Vielleicht gibt es eine neuere Version von VeilCore: Damit öffnet sich die Seite des Datensatzes in dieser Version, und der Datumsstempel des Schlüssels wird noch einmal versucht. Wird der Datumsstempel danach wieder angehalten, kopieren Sie die Angaben unten und wenden Sie sich an VeilCore.',
  'app.log.stampReloadButton': 'Neu laden und erneut versuchen',
  'app.log.keepOpen':
    'Sie müssen hier nicht warten. Es dauert etwa eine Minute und wird von selbst weiter versucht, solange VeilCore offen ist. Bricht es ab, geht nichts verloren: Die Seite Ihrer Pflanze bietet den Datumsstempel des Schlüssels wieder an.',
} satisfies Partial<AppTranslation>;
