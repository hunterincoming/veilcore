// German (Sie). DRAFT: machine-assisted, to be checked by a fluent speaker before publishing
// (docs/translations/README.md). Terms as in ../../de.ts.
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const verify = {
  'app.verify.report.notSaved': 'Der Inhaber hat keinen DNA-Bericht zu diesem Datensatz gespeichert.',
  'app.verify.report.pending':
    'Welcher DNA-Bericht gespeichert ist, wird gerade nicht angezeigt: Der Datensatz hat sich geändert, nachdem der Inhaber ihn freigegeben hat, und seine App hat die Aktualisierung noch nicht gesendet.',
  'app.verify.report.asOf': ' (zum Zeitpunkt, als dieser Link erstellt wurde)',
  'app.verify.report.staleNote':
    ' Dieser Link wurde erstellt, als eine andere Datei gespeichert war; diese Zeile betrifft die jetzt gespeicherte.',
  'app.verify.report.matches':
    'Der Inhaber hat einen DNA-Bericht zu diesem Datensatz gespeichert{asOf}. Seine Datei (SHA-256 {sha}) passt zum Laborbericht {lead}: Signatur in diesem Browser geprüft.{rest}{staleNote}',
  'app.verify.report.which': 'Der zu diesem Datensatz gespeicherte DNA-Bericht{asOf} (SHA-256 {sha})',
  'app.verify.report.replaced':
    '{which} wurde am {on} von seinem Labor durch einen korrigierten ersetzt. {tail}{staleNote}',
  'app.verify.report.withdrawn': '{which} wurde am {on} von seinem Labor zurückgezogen. {tail}{staleNote}',
  'app.verify.report.ownSha':
    'Der Inhaber hat eine Datei eines DNA-Berichts zu diesem Datensatz gespeichert{asOf} (SHA-256 {sha}). Keine hier gezeigte Laborsignatur passt dazu, daher ist sie, wie gezeigt, die eigene Angabe des Inhabers. Die Signaturen eines Labors sind privat, außer der Inhaber zeigt sie.{staleNote}',
  'app.verify.report.own':
    'Der Inhaber hat eine Datei eines DNA-Berichts zu diesem Datensatz gespeichert. Keine hier gezeigte Laborsignatur passt dazu, daher ist sie, wie gezeigt, die eigene Angabe des Inhabers. Die Signaturen eines Labors sind privat, außer der Inhaber zeigt sie.{staleNote}',
  'app.verify.report.unnamedSigned':
    'Der Inhaber hat einen DNA-Bericht zu diesem Datensatz gespeichert. Dieser Link nennt die Datei nicht, daher kann diese Seite nicht sagen, ob es der oben aufgeführte signierte Laborbericht ist.',
  'app.verify.report.unnamedWithdrawn':
    'Der Inhaber hat einen DNA-Bericht zu diesem Datensatz gespeichert. Dieser Link nennt die Datei nicht, und jeder hier gezeigte signierte Laborbericht wurde von seinem Labor zurückgezogen, daher ist es die eigene Angabe des Inhabers.',
  'app.verify.report.unnamedNone':
    'Der Inhaber hat einen DNA-Bericht zu diesem Datensatz gespeichert. Hier wird keine Signatur eines Laborberichts gezeigt, daher ist es, wie gezeigt, die eigene Angabe des Inhabers. Die Signaturen eines Labors sind privat, außer der Inhaber zeigt sie.',
  'app.verify.kind.receipts.one': 'eine Empfangsbestätigung eines Labors',
  'app.verify.kind.receipts.other': '{count} Empfangsbestätigungen von Laboren',
  'app.verify.kind.reports.one': 'ein Laborbericht',
  'app.verify.kind.reports.other': '{count} Laborberichte',
  'app.verify.kind.statements.one': 'eine signierte Erklärung',
  'app.verify.kind.statements.other': '{count} signierte Erklärungen',
  'app.verify.kind.and': ' und ',
  'app.verify.withdrawnSignatures.one':
    'Eine Signatur wurde von ihrem Unterzeichner zurückgezogen und zählt daher nicht: {what}.',
  'app.verify.withdrawnSignatures.other':
    '{count} Signaturen wurden von ihren Unterzeichnern zurückgezogen und zählen daher nicht: {what}.',
  'app.verify.anchor.registryDate': '{date}, wie das VeilCore-Register meldet',
  'app.verify.anchor.noDate': 'nicht angegeben (das VeilCore-Register nennt für diese Transaktion kein Datum)',
  'app.verify.anchor.lookingUp': 'Diese Transaktion wird auf {network} nachgeschlagen…',
  'app.verify.anchor.twoIndexers': ' Zwei getrennte Midnight-Indexer gaben dieselbe Antwort.',
  'app.verify.anchor.contract': ' Dieses Datum stammt vom VeilCore-Smart-Contract, Version {version}.',
  'app.verify.anchor.keys.oneKey':
    ' Wer diesen Smart-Contract ändern kann: ein einzelner Schlüssel, noch nicht an das Komitee übergeben.',
  'app.verify.anchor.keys.committee':
    ' Wer diesen Smart-Contract ändern kann: das {threshold}-von-{committee}-Komitee ({threshold} seiner {committee} Mitglieder müssen zustimmen).',
  'app.verify.anchor.keys.retired': ' Wer diesen Smart-Contract ändern kann: niemand. Er lässt sich nicht mehr ändern.',
  'app.verify.anchor.v2Caution':
    'Der VeilCore-Smart-Contract, Version 2, ist von VeilCore zum Testen auf dem Hauptnetz von Midnight bereitgestellt. Er ist noch nicht unabhängig geprüft und nicht für Ihre Datensätze gedacht.',
  'app.verify.anchor.checked':
    'Auf Midnight geprüft: Diese Stapelwurzel wurde durch die Transaktion {tx} in Block {block} am {at} geschrieben.{contract}{two}{test}',
  'app.verify.anchor.failed':
    'Auf Midnight nicht bestätigt: {reason}. Verlassen Sie sich nicht auf das Datum, das das Register meldet.',
  'app.verify.anchor.dateNotChecked': 'Das Datum ist {date}; hier nicht geprüft.',
  'app.verify.anchor.oneIndexer':
    'Nur einer der zwei Midnight-Indexer konnte es bestätigen, aber beide müssen es bestätigen. {date}',
  'app.verify.anchor.unreadable':
    'Das Datum ließ sich gerade nicht von Midnight lesen. Verlassen Sie sich nicht auf dieses Datum, bevor es bestätigt ist. {date}',
  'app.verify.anchor.notYet':
    'Der Midnight-Indexer zeigt diese Transaktion noch nicht. Vielleicht holt er noch auf: Versuchen Sie es in ein paar Minuten erneut, und verlassen Sie sich nicht auf dieses Datum, bevor es bestätigt ist. {date}',
  'app.verify.anchor.noIndexer': 'Kein Midnight-Indexer war erreichbar. {date}',
  'app.verify.anchor.headingTest': 'Datumsstempel in einem Testnetz geprüft: Übungsdaten, kein echtes Datum',
  'app.verify.anchor.headingChecked': 'Datumsstempel auf Midnight geprüft',
  'app.verify.anchor.headingFailed': 'Datumsstempel auf Midnight nicht bestätigt',
  'app.verify.anchor.eventTestTitle': 'Datumsstempel in einem Testnetz geprüft',
  'app.verify.anchor.eventChecked':
    'Stapel {batch}: Diese Seite hat die Stapelwurzel in Transaktion {tx}, Block {block}, auf {where} gefunden.{test}',
  'app.verify.anchor.eventFailed':
    'Stapel {batch}: {reason}. Verlassen Sie sich nicht auf das Datum, das das Register meldet.',
  'app.verify.anchor.whyChecking': 'Diese Seite schlägt es auf Midnight nach.',
  'app.verify.anchor.whyUnreachable': 'Diese Seite konnte Midnight zum Prüfen nicht erreichen.',
  'app.verify.anchor.whyUnread': 'Diese Seite konnte es gerade nicht von Midnight lesen.',
  'app.verify.anchor.whyNotLooked': 'Diese Seite hat es nicht auf Midnight nachgeschlagen.',
  'app.verify.anchor.eventReportedTitle': 'Datumsstempel vom Register gemeldet',
  'app.verify.anchor.inTx': ' in Transaktion {tx}',
  'app.verify.anchor.eventReported':
    'Stapel {batch}: Das Register meldet, dass die Stapelwurzel auf {where}{tx} festgehalten wurde. Das Datum ist {date}. {why} Verlassen Sie sich nicht auf das Datum, bis es geprüft ist.{test}',
  'app.verify.anchor.summaryAdd': '{summary} Auf Midnight geprüft: der Datumsstempel der Stapelwurzel.',
  'app.verify.field.existence': 'Früheres Vorliegen (angezeigt, sobald sein Stapel datiert ist)',
  'app.verify.field.attestation-status': 'Ob ein DNA-Bericht gespeichert ist',
  'app.verify.field.descent-clean': 'Status der Abstammung, wie das Register meldet',
  'app.verify.field.sealed-at': 'Wann er versiegelt wurde (Uhr des Geräts des Inhabers)',
  'app.verify.field.parent-names': 'Namen der Elternsorten',
  'app.verify.field.breeding-method': 'Zuchtmethode',
  'app.verify.field.individual-id': 'Einzeltierkennung und ihr Kennzeichnungssystem',
  'app.verify.field.genetics': 'Die Genetik selbst – grundsätzlich nie offengelegt',
  'app.verify.sum.reports.one': 'ein Laborbericht',
  'app.verify.sum.reports.other': '{count} × Laborbericht',
  'app.verify.sum.receipts.one': 'eine Empfangsbestätigung eines Labors',
  'app.verify.sum.receipts.other': '{count} × Empfangsbestätigung eines Labors',
  'app.verify.sum.statements.one': 'eine signierte Erklärung',
  'app.verify.sum.statements.other': '{count} × signierte Erklärung',
  'app.verify.sum.what': ' ({list})',
  'app.verify.sum.comma': ', ',
  'app.verify.sum.bound': 'der Prüfcode des Links passt zu dem, den das Register meldet',
  'app.verify.sum.inBatch': 'der Datensatz ist in seinem Stapel',
  'app.verify.sum.signatures.one': 'eine Signatur dazu{what}',
  'app.verify.sum.signatures.other': '{count} Signaturen dazu{what}',
  'app.verify.sum.nothing':
    'Nichts auf dieser Seite konnte in diesem Browser geprüft werden: Alles ist die Meldung des VeilCore-Registers.',
  'app.verify.sum.list': '{rest} und {last}',
  'app.verify.sum.checked':
    'In diesem Browser geprüft: {list}. Alles andere ist die Meldung des VeilCore-Registers.{unbound}',
  'app.verify.sum.unbound':
    ' Dieser Link nennt keinen Prüfcode, daher nutzten diese Prüfungen den des Registers selbst, und nichts ist abgehakt.',
  'app.verify.heading.nothingSealed': 'Datensatz gefunden, nichts versiegelt',
  'app.verify.heading.unbound': 'Die Meldung des Registers: Dieser Link hat keinen Prüfcode zum Abgleichen',
  'app.verify.heading.checking': 'Wird geprüft…',
  'app.verify.heading.reported': 'Datumsstempel vom Register gemeldet, hier nicht geprüft',
  'app.verify.heading.pending': 'In einem Stapel, hier noch kein Datumsstempel',
  'app.verify.heading.unchecked': 'Der Datumsstempel ließ sich gerade nicht prüfen',
  'app.verify.heading.none': 'Noch kein Datumsstempel',
  'app.verify.heading.waiting': 'Datum folgt',
  'app.verify.heading.waitingStamped': 'Mit Zeitstempel, Midnight-Datum folgt',
  'app.verify.thisId': 'diese ID',
  'app.verify.kindReceipt': 'Empfangsbestätigung eines Labors für eine Probe',
  'app.verify.kindReport': 'Laborbericht (SHA-256 der Datei {sha})',
  'app.verify.kindStatement': 'Signierte Erklärung',
  'app.verify.forWhom': 'Für den Prüfcode, den das Register meldet: ',
  'app.verify.intro': 'Die Prüfung ist kostenlos und braucht kein Konto. <link>Was ist VeilCore?</link>',
  'app.verify.checkingRecord': 'Datensatz wird geprüft',
  'app.verify.notFound': 'Kein Datensatz für {id} gefunden',
  'app.verify.notFoundText':
    'Zu dieser ID gibt es keinen Datensatz. Wenn Sie sie eingetippt haben, prüfen Sie sie auf Tippfehler. Wenn sie aus einem Link stammt, prüfen Sie, ob der Link vollständig ist.',
  'app.verify.goHome': 'Startseite',
  'app.verify.verdict.checking': 'Dieser Datensatz wird in Ihrem Browser geprüft…',
  'app.verify.verdict.dated': 'Datiert am {date}. Alle Prüfungen in Ihrem Browser bestanden.',
  'app.verify.verdict.datedTest':
    'Übungsdatum {date}, auf einem Testnetz: kein echtes Datum. Alle Prüfungen in Ihrem Browser bestanden.',
  'app.verify.verdict.datedButFailed':
    'Datiert am {date}, aber einige Prüfungen sind fehlgeschlagen. Siehe die Prüfungen unten.',
  'app.verify.verdict.reported':
    'Laut dem Server von VeilCore wurde er am {date} datiert. Ihr Browser hat dieses Datum noch nicht selbst bestätigt.',
  'app.verify.verdict.reportedNoDate':
    'Laut dem Server von VeilCore ist er datiert, ein Datum nennt er aber nicht. Ihr Browser hat das noch nicht selbst bestätigt.',
  'app.verify.verdict.dateFailed':
    'Die Prüfung des Datums ist in Ihrem Browser fehlgeschlagen. Verlassen Sie sich nicht auf dieses Datum.',
  'app.verify.verdict.notYet':
    'Erfasst. Das öffentliche Datum kommt mit der nächsten Gruppe von Datensätzen dazu. Schauen Sie später noch einmal nach.',
  'app.verify.verdict.notYetStamped':
    'Erfasst, mit Zeitstempel vom {date}. Das Datum auf Midnight folgt mit der nächsten Gruppe von Datensätzen.',
  'app.verify.verdict.reportedNoDateButFailed':
    'Laut dem Server von VeilCore ist er datiert, ein Datum nennt er aber nicht, und nicht alle Prüfungen sind bestanden. Siehe die Prüfungen unten.',
  'app.verify.verdict.reportedButFailed':
    'Laut dem Server von VeilCore wurde er am {date} datiert, aber nicht alle Prüfungen sind bestanden. Siehe die Prüfungen unten.',
  'app.verify.verdict.datedWithdrawn':
    'Datiert am {date}, aber ein Labor hat seine Signatur zurückgezogen. Siehe die Prüfungen unten.',
  'app.verify.verdict.dateUnchecked':
    'Das Datum ließ sich gerade nicht prüfen. Laut dem Server von VeilCore ist dieser Datensatz datiert, aber diese Seite konnte das nicht bestätigen. Versuchen Sie es in einer Minute noch einmal.',
  'app.verify.verdict.notYetFailed':
    'Noch nicht datiert, und nicht alle Prüfungen sind bestanden. Siehe die Prüfungen unten.',
  'app.verify.verdict.inBatch': 'Im Stapel, hier noch ohne Midnight-Datum.',
  'app.verify.verdict.inBatchFailed':
    'Im Stapel, hier noch ohne Midnight-Datum, und nicht alle Prüfungen sind bestanden. Siehe die Prüfungen unten.',
  'app.verify.verdict.unchecked':
    'Das Datum ließ sich gerade nicht prüfen. Versuchen Sie es in einer Minute noch einmal.',
  'app.verify.verdict.uncheckedFailed':
    'Das Datum ließ sich gerade nicht prüfen, und nicht alle Prüfungen sind bestanden. Siehe die Prüfungen unten.',
  'app.verify.verdict.unbound':
    'Dieser Link enthält den Prüfcode des Datensatzes nicht. Ihr Browser kann daher nicht feststellen, ob der Server von VeilCore zu diesem Datensatz geantwortet hat. Bitten Sie den Absender um einen neuen Link.',
  'app.verify.verdict.nothing': 'An diesem Datensatz lässt sich nichts prüfen: Er hat keinen Prüfcode.',
  'app.verify.checks.see': 'Prüfungen ansehen',
  'app.verify.checks.hide': 'Prüfungen ausblenden',
  'app.verify.cta': 'Möchten Sie so ein Datum für Ihre eigenen Datensätze?',
  'app.verify.ctaButton': 'Datensatz anlegen, kostenlos',
  'app.verify.notFoundAsk': 'Oder bitten Sie die Person, von der Sie sie haben, sie noch einmal zu schicken.',
  'app.verify.paste.label': 'Datensatz-ID oder Prüflink',
  'app.verify.noLink':
    'Hier ist kein Link zum Prüfen. Öffnen Sie den Link, den Sie bekommen haben, oder fügen Sie ihn unten ein.',
  'app.verify.another.label': 'Andere Datensatz-ID oder anderer Prüflink',
  'app.verify.another.go': 'Prüfen',
  'app.verify.another.bad': 'Das ist weder eine Datensatz-ID noch ein Prüflink.',
  'app.verify.unreachable.title': 'Dieser Datensatz konnte gerade nicht geprüft werden',
  'app.verify.unreachable.text':
    'Der Server von VeilCore hat nicht geantwortet oder eine Antwort geschickt, die diese Seite nicht lesen kann. Versuchen Sie es in einer Minute noch einmal.',
  'app.verify.unreachable.retry': 'Erneut versuchen',
  'app.verify.deleted.title': '{id} wurde von seinem Inhaber gelöscht',
  'app.verify.deleted.when': 'Gelöscht am {date}. Seine Angaben werden nicht mehr angezeigt.',
  'app.verify.deleted.datedChecked':
    'Davor wurde er auf Midnight datiert: Block {block}, {date}. Diese Seite hat das Datum selbst auf Midnight geprüft.',
  'app.verify.deleted.datedReported':
    'Das Register von VeilCore meldet, dass er vor dem Löschen auf Midnight datiert wurde. Mit einem Link, der seinen Prüfcode enthält, kann diese Seite das selbst prüfen.',
  'app.verify.deleted.notDated': 'Das Register von VeilCore hat für ihn kein Datum auf Midnight.',
  'app.verify.deleted.datedReportedPlain':
    'Das Register von VeilCore meldet, dass er auf Midnight datiert wurde. Mit einem Link, der seinen Prüfcode enthält, kann diese Seite das selbst prüfen.',
  'app.verify.deleted.datedReportedAfter':
    'Das Register von VeilCore meldet, dass er nach dem Löschen auf Midnight datiert wurde. Mit einem Link, der seinen Prüfcode enthält, kann diese Seite das selbst prüfen.',
  'app.verify.deleted.datedCheckedPlain':
    'Er wurde auf Midnight datiert: Block {block}, {date}. Diese Seite hat das Datum selbst auf Midnight geprüft; ob vor oder nach dem Löschen, lässt sich nicht sagen, weil das Löschen nur auf den Tag genau angegeben wird.',
  'app.verify.deleted.datedCheckedAfter':
    'Er wurde nach dem Löschen auf Midnight datiert: Block {block}, {date}. Diese Seite hat das Datum selbst auf Midnight geprüft.',
  'app.verify.mismatch.title': 'Der Prüfcode dieses Links passt nicht zum Datensatz: nichts geprüft',
  'app.verify.mismatch.dontRely': 'Verlassen Sie sich nicht auf diese Seite.',
  'app.verify.mismatch.text':
    '{start}aber das Register meldet {reported} für {id}. Seine Antwort betrifft nicht den Datensatz, den der Link nennt, daher hat diese Seite nichts geprüft und zeigt nichts davon. Fragen Sie die Person, die Ihnen den Link gegeben hat, nach dem Datensatz selbst.',
  'app.verify.mismatch.linked': 'Dieser Link wurde für den Datensatz mit dem Prüfcode {fp} erstellt, ',
  'app.verify.mismatch.invalid':
    'Dieser Link enthält einen ungültigen Prüfcode (es sollten 64 Hexadezimalzeichen sein); er wurde vielleicht gekürzt oder verändert, ',
  'app.verify.mismatch.reportedFp': 'den Prüfcode {fp}',
  'app.verify.mismatch.noFp': 'keinen Prüfcode',
  'app.verify.mismatch.inLink': 'Prüfcode im Link: {fp}',
  'app.verify.mismatch.chip':
    'Die Antwort des Registers passt nicht zu diesem Link – nichts auf dieser Seite wurde geprüft',
  'app.verify.namePublished': 'Name, den der Inhaber zeigt: ',
  'app.verify.nameMatches': 'Name stimmt mit dem Datensatz überein: ',
  'app.verify.nameUnchecked': 'Name in diesem Link (nicht geprüft): ',
  'app.verify.nameDiffers': 'Dieser Name stimmt nicht mit dem Datensatz überein: {name}',
  'app.verify.nameConflict':
    'Dieser Link enthält einen anderen Namen ({name}). Der Name, den der Inhaber zeigt, steht oben.',
  'app.verify.kindReportBound': 'Laborbericht',
  'app.verify.withheldReports.one':
    'Laut Register hat ein Labor am {dates} einen Bericht über diesen Datensatz signiert. Diese Signatur nennt die Datei des Berichts, daher zeigt das Register sie nur dem Züchter und dem Labor, und diese Seite kann sie nicht prüfen.',
  'app.verify.withheldReports.other':
    'Laut Register hat ein Labor {count} Berichte über diesen Datensatz signiert ({dates}). Diese Signaturen nennen die Dateien der Berichte, daher zeigt das Register sie nur dem Züchter und dem Labor, und diese Seite kann sie nicht prüfen.',
  'app.verify.report.labUnknown':
    'Der Inhaber hat eine Datei eines DNA-Berichts zu diesem Datensatz gespeichert{asOf} (SHA-256 {sha}). Ein Labor hat einen Bericht über diesen Datensatz signiert, aber diese Seite kann nicht sagen, ob es diese Datei ist: {why}{staleNote}',
  'app.verify.report.whyNoLabSalt':
    'Dieser Link enthält den Schlüssel des Laborberichts nicht. Bitten Sie den Inhaber um einen Prüflink, der mit gezeigtem DNA-Bericht erstellt wurde.',
  'app.verify.report.whyWithheld':
    'Diese Laborsignatur wurde vor dem 17. Oktober 2026 erstellt, und das Register zeigt sie nur dem Züchter und dem Labor.',
  'app.verify.recordId': 'Datensatz-ID: {id}',
  'app.verify.noCommitment':
    'Dieser Datensatz enthält keine Festlegung, daher lässt sich nichts an ihm prüfen. Er existiert im Register, mehr nicht.',
  'app.verify.boundFact':
    'Dieser Link wurde für den Prüfcode {fp} erstellt, und das Register meldet denselben Prüfcode für diesen Datensatz{firstSeen}. Die erfassten Felder werden nicht geteilt, daher kann diese Seite ihn nicht neu berechnen.',
  'app.verify.firstStored': ', erstmals gespeichert am {date}',
  'app.verify.unboundFact':
    'Das Register meldet einen Datensatz mit dem Prüfcode {fp}{firstSeen}. Die erfassten Felder werden nicht geteilt, daher kann diese Seite ihn nicht neu berechnen.',
  'app.verify.noFpInLink':
    'Dieser Link nennt den Prüfcode des Datensatzes nicht, daher kann diese Seite nicht sagen, ob das Register mit dem Prüfcode dieses Datensatzes oder eines anderen geantwortet hat. Nichts unten ist abgehakt. Ein jetzt aus dem Datensatz erstellter Link endet auf ?fp=…; bitten Sie den Inhaber um einen.',
  'app.verify.stampUnchecked':
    'Der Datumsstempel ließ sich gerade nicht prüfen: Diese Seite hat keine verwertbare Antwort zum Stapel des Datensatzes erhalten und kann daher nicht sagen, ob der Datensatz datiert ist.',
  'app.verify.noStampYet':
    'Noch kein Datumsstempel, soweit diese Seite erkennen kann: Hier gibt es keinen Nachweis, dass der Datensatz in einem Stapel mit Datumsstempel ist, also gibt es nichts zu prüfen.',
  'app.verify.batchBound':
    'In diesem Browser geprüft: Dieser Prüfcode ist in Stapel {batch}, und sein Pfad führt zur Stapelwurzel {root}….',
  'app.verify.batchUnbound':
    '{forWhom}Er ist in Stapel {batch}, und sein Pfad führt zur Stapelwurzel {root}…. Hier geprüft, aber gegen den eigenen Prüfcode des Registers.',
  'app.verify.rootReported':
    'Das Register meldet, dass diese Wurzel auf {network}{tx} festgehalten wurde. Ihr Datum: {date}.{notLooked}{test}',
  'app.verify.notLooked':
    ' Diese Seite hat sie nicht nachgeschlagen; tun Sie das, bevor Sie sich auf das Datum verlassen.',
  'app.verify.batchNoStamp': 'Der Stapel hat noch keinen Datumsstempel auf Midnight.',
  'app.verify.sigLine': '{forWhom}{kind}, Signatur in diesem Browser geprüft. {lead}.',
  'app.verify.sampleDetails': 'Probendetails, wie das Register meldet:',
  'app.verify.moreSigs': '{forWhom}Und {n} weitere Signaturen, jede in diesem Browser geprüft.',
  'app.verify.noneVerified':
    'Das Register meldet eine signierte Bestätigung, aber keine ließ sich in diesem Browser prüfen.',
  'app.verify.noneSigned':
    'Der Inhaber hat hier keine Laborsignaturen gezeigt. Empfangsbestätigungen und Berichte eines Labors sind privat, außer der Inhaber zeigt sie.',
  'app.verify.badSigs.one':
    'Eine vom Register gemeldete Signatur lässt sich in diesem Browser nicht prüfen und zählt daher nicht.',
  'app.verify.badSigs.other':
    '{count} vom Register gemeldete Signaturen lassen sich in diesem Browser nicht prüfen und zählen daher nicht.',
  'app.verify.ownReceipt': '{lead}, verknüpft mit Ihrer Lieferung {tx}.',
  'app.verify.ownReceiptTail':
    ' Sie sehen das, weil die Pflanze in diesem Browser ist; wer Ihren Link erhält, sieht nur die Signaturzeile oben.',
  'app.verify.sharedTitle': 'Vom Inhaber geteilt · vom Register gemeldet',
  'app.verify.notGranted': 'Dieser Link fragte nach {list}, was der Inhaber nicht freigegeben hat.',
  'app.verify.unavailable':
    'Dieser Link fragte nach Angaben über den Inhaber statt über diesen Datensatz ({list}). Darauf antwortet das Register nie.',
  'app.verify.footer': 'Prüfcode {fp} · nur die Angaben oben wurden gesendet · keine Genetik offengelegt',
  'app.verify.mark.checked': 'In diesem Browser geprüft',
  'app.verify.mark.reported': 'Hier nicht geprüft',
  'app.verify.mark.failed': 'Fehlgeschlagen oder zurückgezogen',
  'app.verify.mark.key': 'Was die Zeichen bedeuten',
  'app.verify.own.preview':
    'Früheres Vorliegen: erst angezeigt, wenn das Register den Stapel dieses Datensatzes als verankert meldet, und dann als Meldung des Registers.',
  'app.verify.own.anchored':
    'Früheres Vorliegen: Das Register meldet den Stapel dieses Datensatzes als auf {network} verankert.{found}{test}',
  'app.verify.own.found':
    ' Diese Seite hat diesen Datumsstempel selbst auf Midnight gefunden (oben). Er datiert den Datensatz, nicht, wer ihn hielt.',
  'app.verify.own.notConfirmed': ' Diese Seite hat das nicht auf der Chain bestätigt.',
  'app.verify.own.notAnchored':
    'Früheres Vorliegen: noch nicht verankert, daher beruht sein Datum auf den Aufzeichnungen dieses Registers.',
  'app.verify.dna.saved': 'Der Inhaber hat einen DNA-Bericht zu diesem Datensatz gespeichert.',
  'app.verify.lineage.intact':
    'Das Register meldet die Abstammung als lückenlos – eine ununterbrochene Kette zurück zum versiegelten Datensatz. Diese Seite hat das nicht geprüft.',
  'app.verify.lineage.notChecked':
    'Abstammung: auf dieser Seite nicht geprüft. Das Register verfolgt die Abstammung für einen geteilten Link nicht.',
  'app.verify.sealedAt':
    'Versiegelt, nach der Uhr des Geräts des Inhabers: {date}. Das ist die eigene Angabe des Inhabers.{first}',
  'app.verify.firstStoredBy': ' Erstmals von diesem Register gespeichert: {date}.',
  'app.verify.parents': 'Eltern, wie vom Inhaber angegeben: {list}',
  'app.verify.noParents': 'Keine Eltern erfasst.',
  'app.verify.method': 'Zuchtmethode, wie vom Inhaber angegeben: {method}',
  'app.verify.noMethod': 'Keine Zuchtmethode erfasst.',
  'app.verify.sharedNothing': 'Der Inhaber hat nichts über die Grundangaben oben hinaus geteilt.',
  'app.verify.notShared': 'Vom Inhaber nicht geteilt: {list}.',
  'app.verify.alwaysShown':
    'Immer angezeigt: die Datensatz-ID, sein Prüfcode ({fp}), wann das Register ihn zuerst gespeichert hat, und was diese Seite über seinen Stapel und gezeigte signierte Bestätigungen (eine Empfangsbestätigung oder ein Bericht eines Labors nur, wenn Sie sie zeigen) prüfen konnte. Der Name nur, wenn der Link ihn trägt (Ihre Links tun das nur, wenn Sie es einschalten) oder Sie ihn zeigen möchten.',
  'app.verify.ex.title': 'Beispiel: ein erfundener Datensatz.',
  'app.verify.ex.intro':
    'So sieht eine Prüfseite aus, wenn alle Prüfungen bestanden sind. Hier wurde nichts nachgeschlagen oder geprüft: Die grauen Haken sind Beispiele.',
  'app.verify.ex.status': 'Beispiel',
  'app.verify.ex.name': 'Harbour Pippin (Beispiel)',
  'app.verify.ex.verdict': 'Beispiel: „{verdict}“',
  'app.verify.ex.plain1': 'Es ist der Datensatz, für den dieser Link erstellt wurde.',
  'app.verify.ex.plain2':
    'Sein Datum steht auf Midnight, einer öffentlichen Blockchain. Bei einem echten Datensatz schlägt Ihr Browser es dort selbst nach.',
  'app.verify.ex.plain3':
    'Ein Schlüssel, der sich „Example Lab“ nennt, hat einen DNA-Bericht dazu signiert. Bei einem echten Datensatz prüft Ihr Browser diese Signatur; ob der Schlüssel zu einem Labor gehört, dem Sie vertrauen, entscheiden Sie.',
  'app.verify.ex.plain4': 'Der Inhaber hat diesen DNA-Bericht zu diesem Datensatz gespeichert.',
  'app.verify.ex.fact1':
    'Dieser Link wurde für den Prüfcode 3f9a0c41e2b7… erstellt, und das Register meldet denselben Prüfcode für diesen Datensatz.',
  'app.verify.ex.note1':
    'Der Prüfcode steht im Link selbst, daher lässt sich die Seite nicht dazu bringen, die Prüfungen eines anderen Datensatzes anzuzeigen.',
  'app.verify.ex.fact2':
    'Dieser Prüfcode ist in Stapel 41. Bei einem echten Datensatz prüft Ihr Browser, dass sein Pfad zur Stapelwurzel führt.',
  'app.verify.ex.note2': 'Ihr eigener Browser prüft, dass der Datensatz im Stapel ist.',
  'app.verify.ex.fact3':
    'Diese Stapelwurzel wurde durch die Transaktion 9c41e0…b27d in Block 2973563 am 2026-10-11 14:03 UTC geschrieben. Bei einem echten Datensatz prüft Ihr Browser das auf Midnight.{test}',
  'app.verify.ex.note3':
    'Diese Transaktion auf {network} datiert den Datensatz. Bei einem echten Datensatz fragt Ihr Browser einen Midnight-Indexer danach und prüft, dass sie diese Stapelwurzel in den VeilCore-Smart-Contract geschrieben hat. Antwortet kein Indexer, sagt die Zeile das, und das Datum ist nur die Meldung des Registers: Schlagen Sie die Transaktion in einem Midnight-Explorer wie midnightexplorer.com nach, bevor Sie sich darauf verlassen.',
  'app.verify.ex.fact4':
    'Laborbericht (SHA-256 der Datei 7c1e04d2…9b3a51), signiert von einem Schlüssel, der sich „Example Lab“ nennt (nicht verifiziert). Bei einem echten Datensatz prüft Ihr Browser die Signatur.',
  'app.verify.ex.note4':
    'Ein Labor kann seine Empfangsbestätigung für eine Probe und seinen Laborbericht mit seinem eigenen Schlüssel signieren. Jede Zeile sagt, welches von beiden es ist. Die Seite prüft die Signatur; ob der Schlüssel zu einem Labor gehört, dem Sie vertrauen, entscheiden Sie.',
  'app.verify.ex.fact5':
    'Der Inhaber hat einen DNA-Bericht zu diesem Datensatz gespeichert. Seine Datei (SHA-256 7c1e04d2…9b3a51) passt zum Laborbericht, signiert von einem Schlüssel, der sich „Example Lab“ nennt (nicht verifiziert). Bei einem echten Datensatz prüft Ihr Browser diese Signatur.',
  'app.verify.ex.note5':
    'Der Inhaber wählt, welche Angaben hier erscheinen. Alles nicht Geteilte wird als nicht geteilt aufgeführt.',
  'app.verify.ex.marks':
    'Graue Haken sind Beispiele. Bei einem echten Datensatz heißt ein grüner Haken: Ihr Browser hat die Zeile geprüft.',
  'app.verify.ex.checkReal': 'Einen echten Datensatz prüfen',
  'app.verify.ex.what': 'Was ist VeilCore?',
  'app.verify.noNameInLink': 'Dieser Link enthält den Namen nicht.',
  'app.verify.field.name': 'Sein Name',
  'app.verify.nameShared': 'Sein Name, vom Inhaber für alle mit der ID sichtbar gemacht: {name}',
  'app.verify.noNameShared': 'Kein Name eingetragen.',
  'app.verify.field.bred-by': 'Gezüchtet von',
  'app.verify.bredByShared': 'Gezüchtet von, wie der Inhaber es angegeben hat: {name}',
  'app.verify.noBredBy': 'Kein Züchter eingetragen.',
  'app.verify.mark.anyName':
    'Jeder kann einen Schlüssel mit jedem Namen erstellen. Jede Signatur unten sagt, was über ihren Schlüssel bekannt ist: nicht verifiziert, auf einer Website aufgeführt oder anhand eines öffentlichen Verzeichnisses verifiziert.',
  'app.verify.summary.checked':
    'Der Datensatz bestand spätestens am {date}: Diese Seite hat es auf Midnight geprüft.{test}',
  'app.verify.summary.reported':
    'Der Datensatz bestand spätestens am {date}. Das sagt das Register von VeilCore; diese Seite hat es noch nicht auf Midnight geprüft.{test}',
  'app.verify.summary.yourself': 'Selbst prüfen',
  'app.verify.self.explorer':
    'Öffnen Sie einen Midnight-Explorer für {network}, etwa {url} (geben Sie die Adresse selbst ein).',
  'app.verify.self.anyExplorer': 'Öffnen Sie einen Midnight-Explorer für {network}.',
  'app.verify.self.tx': 'Suchen Sie nach der Transaktion {tx}. Ihre Blockzeit ist das Datum.',
  'app.verify.self.contract':
    'Prüfen Sie, dass sie erfolgreich war und den Smart Contract von VeilCore {contract} aufgerufen hat.',
  'app.verify.self.noContract': '(das Register hat ihn nicht genannt)',
  'app.verify.self.root':
    'Prüfen Sie, dass sie die Stapelwurzel {root} geschrieben hat. Ein Explorer zeigt ihn vielleicht nicht an: Das Beweispaket des Datensatzes, vom Inhaber, sagt, wie man ihn anders liest.',
  'app.verify.dnaCheck.help':
    'Haben Sie die Datei des DNA-Berichts, die der Inhaber Ihnen geschickt hat? Wählen Sie sie aus, um zu prüfen, ob es die mit diesem Datensatz gespeicherte ist. Die Datei wird in diesem Browser gelesen und nirgendwohin gesendet.',
  'app.verify.dnaCheck.button': 'Datei eines DNA-Berichts prüfen',
  'app.verify.dnaCheck.reading': 'Datei wird gelesen…',
  'app.verify.dnaCheck.tooBig': 'Diese Datei ist zu groß, um sie hier zu prüfen.',
  'app.verify.dnaCheck.matches': '{file} ist der DNA-Bericht, den der Inhaber mit diesem Datensatz gespeichert hat.',
  'app.verify.dnaCheck.differs': '{file} ist nicht der mit diesem Datensatz gespeicherte DNA-Bericht.',
  'app.verify.dnaCheck.noSalt':
    'Dieser Link enthält nicht, was zum Prüfen der Datei des DNA-Berichts nötig ist. Bitten Sie den Inhaber um seinen Prüflink und die Datei.',
  'app.verify.report.fileMatches': 'Die gewählte Datei ist die gespeicherte.',
  'app.verify.report.fileDiffers': 'Die gewählte Datei ist nicht die gespeicherte.',
  'app.verify.report.chooseFile':
    'Der Inhaber hat einen DNA-Bericht zu diesem Datensatz gespeichert. Um zu sehen, welchen, wählen Sie die Datei, die der Inhaber Ihnen geschickt hat: Diese Seite prüft sie mit dem, was in diesem Link steht, gegen den Datensatz.',
  'app.verify.report.noSaltInLink':
    'Der Inhaber hat einen DNA-Bericht zu diesem Datensatz gespeichert. Welche Datei es ist, lässt sich nur mit dem eigenen Prüflink des Inhabers und der Datei prüfen.',
  'app.verify.unnamedReceipt':
    'Eine Empfangsbestätigung eines Labors für eine Probe aus diesem Datensatz, wie das Register meldet. Der Inhaber hat nicht gezeigt, welches Labor sie signiert hat.',
  // who-vouches.ts: who stands behind each fact on a check page
  'app.verify.who.viaRelay': 'Über das Relais von VeilCore gelesen.',
  'app.verify.layers.standard':
    'Prüfbar mit Werkzeugen, die VeilCore nicht geschrieben hat: {list}. Das Beweispaket des Inhabers enthält die Dateien.',
  'app.verify.layers.btc': 'der Bitcoin-Stempel (der OpenTimestamps-Client)',
  'app.verify.layers.tsa': 'das Token einer Zeitstempelstelle (OpenSSL)',
  'app.verify.layers.tx': 'dass die Midnight-Transaktion existiert, erfolgreich war und wann (jeder Midnight-Explorer)',
  'app.verify.layers.path': 'der Pfad vom Prüfcode zur Stapelwurzel (jedes SHA-256-Werkzeug)',
  'app.verify.layers.sigs': 'Signaturen von Laboren (jedes Ed25519-Werkzeug)',
  'app.verify.layers.veilcore': 'VeilCore-spezifisch, noch nicht unabhängig geprüft: {list}.',
  'app.verify.layers.page': 'die Prüfungen dieser Seite',
  'app.verify.layers.root':
    'das Lesen der Stapelwurzel auf Midnight, wofür der kompilierte Smart Contract von VeilCore nötig ist',
  'app.verify.layers.key': 'wie der Schlüssel des Datensatzes an ihn gebunden ist',
  'app.verify.layers.title': 'Wie jemand, der widerspricht, das prüfen kann',
  'app.verify.signerClock': 'Nur nach der Uhr des Unterzeichners datiert.',
  'app.verify.who.title': 'Worauf jede Angabe beruht',
  'app.verify.who.date': 'Das Datum auf Midnight',
  'app.verify.who.date.chain': 'Midnight. Diese Seite hat es dort selbst geprüft.',
  'app.verify.who.date.chainTest':
    'Ein Midnight-Testnetz. Diese Seite hat es dort selbst geprüft: eine Übung, kein Datum, auf das man sich verlassen kann.',
  'app.verify.who.date.registry': 'Das Register von VeilCore sagt es. Diese Seite hat es nicht auf Midnight geprüft.',
  'app.verify.who.date.batchOnly':
    'Midnight hat den Stapel datiert, und diese Seite hat das dort geprüft. Dass dieser Datensatz darin ist, sagt nur das Register von VeilCore: Der Link enthält keinen Prüfcode zum Abgleich.',
  'app.verify.who.date.pending': 'Noch nichts. Diese Seite hat kein Midnight-Datum für seinen Stapel.',
  'app.verify.who.date.unchecked':
    'Nichts geprüft: Diese Seite konnte das Datum gerade nicht prüfen. Versuchen Sie es in einer Minute noch einmal.',
  'app.verify.who.code': 'Der Prüfcode',
  'app.verify.who.code.page': 'Diese Seite: Er stimmt mit dem im Link überein, den Sie erhalten haben.',
  'app.verify.who.code.registry':
    'Das Register von VeilCore. Der Link, den Sie erhalten haben, enthält keinen Prüfcode zum Abgleich.',
  'app.verify.who.words': 'Name und Angaben',
  'app.verify.who.words.holder':
    'Der Inhaber, in eigenen Worten. Diese Seite prüft nur, dass der Name zum Prüfcode passt, nicht, dass etwas davon stimmt.',
  'app.verify.who.date.failed': 'Nichts: Die Prüfung dieser Seite auf Midnight ist fehlgeschlagen (siehe unten).',
  'app.verify.who.words.differs':
    'Die Worte des Inhabers, aber der gezeigte Name passt nicht zum Prüfcode (siehe unten).',
  'app.verify.who.words.unchecked': 'Der Inhaber, in eigenen Worten. Nichts prüft sie.',
  'app.verify.who.lab': 'Ein Labor',
  'app.verify.who.lab.none': 'Diese Seite hat keine Signatur eines Labors geprüft.',
  'app.verify.who.signed': '{who}. Diese Seite hat die Signatur geprüft.',
  'app.verify.who.withdrawn': 'Seine Website führt diesen Schlüssel inzwischen nicht mehr auf (unten).',
  'app.verify.who.signedUnbound':
    '{who}, wie das Register von VeilCore meldet. Der Link enthält keinen Prüfcode, um sie zu prüfen.',
  'app.verify.who.more': 'Weitere Signaturen',
  'app.verify.who.moreText': '{n} weitere, unten aufgeführt.',
  'app.verify.who.date.none':
    'Noch nichts. Soweit diese Seite sehen kann, ist der Datensatz in keinem datierten Stapel.',
  'app.verify.who.code.recomputed': 'Diese Seite: hier aus dem berechnet, was der Link enthält.',
  'app.verify.who.file': 'Die Datei',
  'app.verify.who.file.noMatch':
    'Ihr eigenes Gerät: Die gewählte Datei ist nicht die versiegelte. Nichts wurde gesendet.',
  'app.verify.who.file.match': 'Ihr eigenes Gerät: Die gewählte Datei ist die versiegelte. Nichts wurde gesendet.',
  'app.verify.who.file.none': 'Mit diesem Dokument wurde keine Datei versiegelt.',
  'app.verify.who.file.waiting': 'Ihr eigenes Gerät, sobald Sie oben die Datei wählen. Nichts wird gesendet.',
  'app.verify.who.signedUnboundMatched':
    'Ein Schlüssel, registriert als {who}, wie das Register von VeilCore meldet. Der Betreiber von VeilCore hat den Namen mit einem öffentlichen Verzeichnis abgeglichen (unten). Der Link enthält keinen Prüfcode, um die Signatur zu prüfen.',
  'app.verify.who.signedMatched':
    'Ein Schlüssel, registriert als {who}. Diese Seite hat die Signatur geprüft. Der Betreiber von VeilCore hat den Namen mit einem öffentlichen Verzeichnis abgeglichen (unten); damit bürgt VeilCore nicht für das Labor.',
  'app.verify.who.typed': 'Was eingegeben wurde (Titel, Inhaber, Aussteller, Notizen)',
  'app.verify.who.typed.holder':
    'Der Inhaber, in eigenen Worten. Diese Seite prüft nur, dass sie zum Prüfcode passen, nicht, dass sie stimmen.',
  'app.verify.who.btc': 'Der Bitcoin-Stempel',
  'app.verify.who.btc.pending':
    'Noch nichts auf Bitcoin: nur ein Versprechen der Stempelserver, noch nicht in einem Bitcoin-Block.',
  'app.verify.who.btc.reported':
    'Das Register von VeilCore sagt, er sei in Bitcoin-Block {height}. Diese Seite hat es nicht auf Bitcoin geprüft.',
  'app.verify.who.btc.reportedAny':
    'Das Register von VeilCore sagt, er sei in einem Bitcoin-Block. Diese Seite hat es nicht auf Bitcoin geprüft.',
  'app.verify.who.btc.checking': 'Wird auf Bitcoin geprüft …',
  'app.verify.who.btc.linked':
    'In diesem Browser geprüft: der Arbeitsnachweis (Proof of Work) von Block {height} und seine Verbindung zum Checkpoint {checkpoint}, einem Block, den diese Website fest hinterlegt. Der Block enthält den Stempel dieses Stapels. Blockzeit: {time}.',
  'app.verify.who.btc.explorers':
    'Das Wort der Block-Explorer ({explorers}): Block {height} enthält den Stempel dieses Stapels. Dieser Browser hat den Arbeitsnachweis des Blocks selbst geprüft, aber der Block liegt zu weit von jedem Checkpoint entfernt, den diese Website hinterlegt, um ihn damit zu verbinden.',
  'app.verify.who.btc.failed.stamp':
    'Nichts: Die Stempeldatei betrifft nicht diesen Stapel, oder dieser Browser kann sie nicht lesen.',
  'app.verify.who.btc.failed.mismatch':
    'Nichts: Der Block, den der Stempel nennt, enthält den Stempel dieses Stapels nicht.',
  'app.verify.who.btc.failed.headers':
    'Nichts: Die Block-Header der Explorer bestehen die Prüfung nicht, oder die beiden Explorer stimmen nicht überein.',
  'app.verify.who.btc.unreachable':
    'Das Register von VeilCore sagt, er sei in einem Bitcoin-Block. Dieser Browser hat die Block-Explorer nicht erreicht, um es zu prüfen.',
  'app.verify.who.btc.check': 'Auf Bitcoin prüfen',
  'app.verify.who.btc.again': 'Erneut versuchen',
  'app.verify.who.btc.note':
    'Fragt mempool.space und blockstream.info nach Block-Headern. Sie sehen die Internetadresse dieses Browsers, dass ein VeilCore-Stapel geprüft wird, und welchen Block; nicht den Datensatz.',
  'app.verify.who.btc.linkedUp':
    'In diesem Browser geprüft: der Arbeitsnachweis von Block {height} und seine Verbindung aufwärts vom Checkpoint {checkpoint}, einem Block, den diese Website fest hinterlegt, über Blöcke, die mit Bitcoins echter Schwierigkeit gemined wurden. Der Block enthält den Stempel dieses Stapels. Blockzeit, wie der Miner sie gesetzt hat: {time}. Ein späterer Checkpoint würde ihn stärker prüfen.',
  'app.verify.who.btc.batchOnly':
    'Dieser Browser hat geprüft, dass der Stempel des Stapels in Bitcoin-Block {height} ist, verbunden mit Checkpoint {checkpoint}. Nur das Register von VeilCore sagt, dass dieser Datensatz in dem Stapel ist: Der Link, den Sie erhalten haben, enthält keinen Prüfcode, um das zu prüfen.',
  'app.verify.checkYourself':
    'Prüfen Sie selbst: Öffnen Sie {site}/verify und geben Sie die Datensatzkennung ein, oder nutzen Sie ein Prüfprogramm, das Sie selbst installiert haben. Verlassen Sie sich nicht nur auf eine Seite, die Ihnen jemand geschickt hat.',
  'app.verify.addressBar': 'Achten Sie darauf, dass in der Adressleiste {site} steht.',
  'app.verify.doc.title': 'Dieser Datensatz ist ein Dokument',
  'app.verify.doc.what':
    'Eine Anbaucharge, eine Erntecharge, ein Laborbericht oder ein anderes Dokument. Was darin steht, wird hier nicht veröffentlicht: Diese Seite prüft nur sein Datum.',
  'app.verify.doc.how':
    'Um zu sehen, was darin steht, und seine Datei zu prüfen, öffnen Sie den Link des Dokuments, den Ihnen die Person gegeben hat, die es versiegelt hat, oder bitten Sie sie darum.',
  'app.verify.doc.open': 'Ein Dokument prüfen',
} satisfies Partial<AppTranslation>;
