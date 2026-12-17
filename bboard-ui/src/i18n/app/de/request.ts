// Die Record-App auf Deutsch: eine Nachweisanfrage (../en/request.ts).
// Entwurf: maschinell unterstützt. Vor der Veröffentlichung von Muttersprachlern zu prüfen (docs/translations/README.md).
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const request = {
  'app.req.status.notYet': 'Gebaut, im Hauptnetz von Midnight noch nicht ausgeführt.',
  'app.req.status.ran': 'Dies wurde im Hauptnetz von Midnight ausgeführt.',
  'app.req.wayIn.claim':
    'Sie möchten einen solchen Nachweis mit Ihrem eigenen Schwellenwert und Ihrer Sorte? Einen Nachweis anfordern →',

  'app.req.title': 'Einen Nachweis anfordern',
  'app.req.intro':
    'Sie legen den Vergleich und den Schwellenwert fest und senden die Anfrage an den Inhaber der Pflanze oder Saatgutpartie. Er kann genau das Angefragte beweisen oder ablehnen. Ihre Bedingungen kann er nicht ändern.',
  'app.req.f.route': 'Was angefragt wird',
  'app.req.route.similarity': 'Ähnlichkeit zu einer eingetragenen Sorte, aus einem vom Labor signierten Ergebnis',
  'app.req.route.identity':
    'Identitätsübereinstimmung mit einer eingetragenen Sorte, aus einem vom Labor signierten Ergebnis',
  'app.req.route.distinct': 'Zwei vom Inhaber eingegebene Datensätze sind verschieden (ohne Labor)',
  'app.req.f.op': 'Richtung',
  'app.req.op.atMost': 'höchstens',
  'app.req.op.atLeast': 'mindestens',
  'app.req.f.percent': 'Prozent',
  'app.req.f.percentHelp': 'Bis zu zwei Nachkommastellen, zum Beispiel 90 oder 94,5.',
  'app.req.f.variety': 'Eintragungs- oder Zertifikatsnummer der Sorte',
  'app.req.f.varietyHelp': 'Nur Ziffern, wie im Formular des Labors erfasst.',
  'app.req.f.panel': 'Markerpanel',
  'app.req.panel.1': 'BARCSoySNP6K (Sojabohne)',
  'app.req.panel.2': 'das Mais-SNP-Set der ISF-Leitlinien',
  'app.req.panel.3': 'das 56-SNP-Identitätsset für Sojabohnen des INASE',
  'app.req.panel.0': 'ein anderes Panel, im Bericht des Labors genannt',
  'app.req.f.form': 'Formular der beiden Datensätze',
  'app.req.f.k':
    'Dieses Formular legt fest, wie viele Zahlen abweichen müssen: mindestens {k}. Weder Sie noch der Inhaber können das ändern.',
  'app.req.f.against': 'Prüfcode des Datensatzes, mit dem verglichen wird',
  'app.req.f.againstHelp': 'Sie wählen ihn. Der Inhaber muss diesen Datensatz ebenfalls halten.',
  'app.req.f.record': 'Prüfcode des Datensatzes des Inhabers (optional)',
  'app.req.f.recordHelp': 'Leer lassen, damit der Inhaber einen seiner Datensätze in diesem Formular wählt.',
  'app.req.f.distinctNote':
    'Der Inhaber hat diese Zahlen selbst eingegeben, daher lassen sich zwei Datensätze immer verschieden machen. Nutzen Sie dies, um zu sehen, dass ein Datensatz keine neu datierte Kopie des gewählten ist. Um Sorten zu vergleichen, fordern Sie stattdessen ein vom Labor signiertes Ergebnis an.',
  'app.req.f.by': 'Ihr Name',
  'app.req.f.byHelp': 'Wird dem Inhaber und im Nachweis als Ihre eigene Angabe gezeigt. VeilCore prüft sie nicht.',
  'app.req.f.org': 'Ihre Organisation (optional)',
  'app.req.who': '{by}, {org}',
  'app.req.preview': 'Sie fragen an: {terms}',
  'app.req.privacy':
    'Die Anfrage wird nur auf diesem Gerät aufbewahrt. Nur ihr Prüfcode geht an das Register von VeilCore, um auf Midnight datiert zu werden. Ihr Wortlaut reist nur im Link, den Sie senden.',
  'app.req.seal': 'Diese Anfrage versiegeln und datieren',
  'app.req.sealing': 'Wird versiegelt…',
  'app.req.sealedTitle': 'Nachweisanfrage',
  'app.req.bad.by': 'Schreiben Sie Ihren Namen in eine Zeile.',
  'app.req.bad.org': 'Schreiben Sie Ihre Organisation in eine Zeile.',
  'app.req.bad.bound':
    'Geben Sie einen aussagekräftigen Prozentwert zwischen 0 und 100 an: nicht „höchstens 100“ oder „mindestens 0“.',
  'app.req.bad.variety': 'Schreiben Sie die Eintragungsnummer nur in Ziffern.',
  'app.req.bad.against': 'Fügen Sie den Prüfcode des Datensatzes ein: 64 Zeichen, 0–9 und a–f.',
  'app.req.bad.record':
    'Fügen Sie einen Prüfcode mit 64 Zeichen ein, der sich vom Vergleichsdatensatz unterscheidet, oder lassen Sie das Feld leer.',
  'app.req.bad.link': 'Diese Anfrage kann nicht gelesen werden.',
  'app.req.made.title': 'Anfrage versiegelt',
  'app.req.made.linkLabel': 'Link zur Anfrage',
  'app.req.made.copy': 'Link kopieren',
  'app.req.made.copied': 'Link kopiert.',
  'app.req.made.qr': 'Der Inhaber kann diesen Code scannen, um die Anfrage zu öffnen.',
  'app.req.made.qrLabel': 'QR-Code des Links zur Anfrage',
  'app.req.made.another': 'Einen weiteren Nachweis anfordern',
  'app.req.mine.title': 'Ihre Anfragen auf diesem Gerät',
  'app.req.mine.record': 'Zum Datensatz',

  'app.req.terms.similarity':
    'Beweisen Sie, dass ein Labor ein Ergebnis signiert hat, nach dem Ihre Pflanze der eingetragenen Sorte {variety} zu {op} {pct} % ähnlich ist, auf dem Markerpanel {panel}.',
  'app.req.terms.identity':
    'Beweisen Sie, dass ein Labor ein Ergebnis signiert hat, das eine Übereinstimmung von {op} {pct} % zwischen Ihrer Saatgutpartie oder Pflanze und der eingetragenen Sorte {variety} zeigt, auf dem Markerpanel {panel}.',
  'app.req.terms.distinct':
    'Beweisen Sie, dass einer Ihrer Datensätze „{form}“ sich von Datensatz {against} in mindestens {k} der Zahlen unterscheidet, die das Formular vergleicht.',
  'app.req.terms.distinctRecord':
    'Beweisen Sie, dass Ihr Datensatz „{form}“ {record} sich von Datensatz {against} in mindestens {k} der Zahlen unterscheidet, die das Formular vergleicht.',

  'app.req.ans.title': 'Eine Anfrage für einen Nachweis',
  'app.req.ans.bad': 'Dieser Link zur Anfrage kann nicht gelesen werden. Bitten Sie den Absender erneut darum.',
  'app.req.ans.asks': 'Was angefragt wird',
  'app.req.ans.from': 'Von {who}, in eigenen Worten. VeilCore prüft nicht, wer das ist.',
  'app.req.ans.fixed': 'Sie können genau das beweisen oder ablehnen. Ändern können Sie es nicht.',
  'app.req.ans.dateTitle': 'Das Datum der Anfrage',
  'app.req.ans.waitDate':
    'Diese Anfrage hat noch kein geprüftes Datum auf Midnight. Sie können antworten, sobald sie eines hat, damit Ihr Nachweis danach kommt. Öffnen Sie den Link später erneut.',
  'app.req.ans.noneLab':
    'Keiner Ihrer Datensätze ist ein vom Labor signiertes Ergebnis „{form}“ für Sorte {variety} auf diesem Panel, mit seiner Signatur auf Midnight. Es kann nichts bewiesen werden.',
  'app.req.ans.notMet':
    'Ihr Laborergebnis erfüllt diese Anfrage nicht, daher kann es nicht bewiesen werden. Nichts wird gesendet, und der Anfragende erfährt es nicht.',
  'app.req.ans.againstMissing':
    'Der Datensatz, mit dem verglichen werden soll, ist nicht auf diesem Gerät. Nur wer beide Datensätze hält, kann dies beweisen.',
  'app.req.ans.noneMine': 'Sie haben keinen weiteren Datensatz „{form}“ zum Vergleichen.',
  'app.req.ans.pick': 'Welcher Ihrer Datensätze antwortet',
  'app.req.ans.record': 'Ihr Datensatz',
  'app.req.ans.publicLab':
    'Auf Midnight wird veröffentlicht: dass das Laborergebnis {op} {pct} % beträgt, die Eintragungsnummer {variety} und das Panel. Auf Midnight ist für jeden öffentlich, dass dieser Datensatz mit Sorte {variety} verglichen wurde. Ihre übrigen Zahlen bleiben privat.',
  'app.req.ans.publicDistinct':
    'Auf Midnight wird veröffentlicht: die Codes beider Datensätze und dass sie sich in mindestens {k} Zahlen unterscheiden. Nicht welche Zahlen oder wie stark.',
  'app.req.ans.notReady': 'Von dieser Website können gerade keine Nachweise gesendet werden. Nichts wird gesendet.',
  'app.req.ans.prove': 'Genau das beweisen',
  'app.req.ans.proving': 'Nachweis {n} von {total}…',
  'app.req.ans.decline': 'Ablehnen',
  'app.req.ans.declined':
    'Abgelehnt. Nichts wurde bewiesen und nichts gesendet. Sagen Sie es dem Anfragenden selbst, wenn Sie möchten.',
  'app.req.ans.done': 'Auf Midnight bewiesen. Senden Sie diesen Link an den Anfragenden zurück.',
  'app.req.ans.linkLabel': 'Antwortlink',
  'app.req.ans.copy': 'Antwortlink kopieren',
  'app.req.ans.linkNotReady':
    'Der Antwortlink kann gerade nicht erstellt werden. Versuchen Sie es in einer Minute erneut.',

  'app.req.check.title': 'Ein Nachweis, mit einer Anfrage abgeglichen',
  'app.req.check.v.ok':
    'Bewiesen, und es entspricht den Bedingungen dieser Anfrage. Die Anfrage wurde zuerst datiert. In Ihrem Browser geprüft.',
  'app.req.check.v.mismatch': 'Dies beantwortet die Anfrage nicht: Bewiesen wurde nicht das Angefragte.',
  'app.req.check.v.failed': 'Nicht bewiesen: Midnight zeigt nicht, was dieser Link sagt.',
  'app.req.check.v.after': 'Dies beantwortet die Anfrage nicht: Die Anfrage wurde nach dem Nachweis datiert.',
  'app.req.check.v.requestDate': 'Das Datum der Anfrage ließ sich auf Midnight nicht bestätigen.',
  'app.req.check.v.lab':
    'Dies beantwortet die Anfrage nicht: Die Signatur des Labors auf dem Datensatz ließ sich nicht bestätigen.',
  'app.req.check.v.labWho':
    'Nicht als Laborergebnis belegt: Das Labor hat diese Signatur zurückgezogen, oder mehr als ein Labor beansprucht den Schlüssel. Lesen Sie die Zahlen als die des Inhabers.',
  'app.req.check.v.checking': 'Wird auf Midnight geprüft…',
  'app.req.check.v.unreadable':
    'Nicht alle Teile ließen sich gerade von Midnight lesen. Es wurde nichts Falsches gefunden. Versuchen Sie es später erneut.',
  'app.req.check.v.undated':
    'Die Nachweise wurden bestätigt, aber das Datum der Anfrage ist auf Midnight noch nicht bestätigt, daher lässt sich die Reihenfolge nicht prüfen.',
  'app.req.check.lead.similarity':
    'Datensatz {record}, ein von einem Labor signiertes Ergebnis, zeigt, dass die getestete Pflanze der eingetragenen Sorte {variety} zu {op} {pct} % ähnlich ist, auf dem Markerpanel {panel}.',
  'app.req.check.lead.identity':
    'Datensatz {record}, ein von einem Labor signiertes Ergebnis, zeigt eine Übereinstimmung von {op} {pct} % zwischen der getesteten Saatgutpartie oder Pflanze und der eingetragenen Sorte {variety}, auf dem Markerpanel {panel}.',
  'app.req.check.lead.distinct':
    'Der Datensatz „{form}“ {record} des Inhabers unterscheidet sich von Datensatz {against}, den die Anfrage nennt, in mindestens {k} der Zahlen, die das Formular vergleicht.',
  'app.req.check.asked':
    'Eine Anfrage, die {who} nennt, wurde am {d1} datiert. Dieser Nachweis wurde am {d2} erstellt.',
  'app.req.check.why.lab':
    'Ein Prüfer oder Lizenznehmer kann sich auf den Vergleich eines Labors stützen, mit seinem eigenen Schwellenwert, ohne dass jemand Marker übergibt.',
  'app.req.check.why.distinct':
    'Der Anfragende hat den Vergleichsdatensatz gewählt, daher konnte der Inhaber keinen bequemen auswählen.',
  'app.req.check.checks': 'Was geprüft wurde',
  'app.req.check.c.match': 'Jeder Wert, den der Nachweis veröffentlicht hat, ist der angefragte.',
  'app.req.check.c.matchNo': 'Was der Nachweis veröffentlicht hat, ist nicht das Angefragte. {why}',
  'app.req.check.c.order':
    'Die Anfrage wurde auf Midnight in Block {b1} datiert, vor jedem Nachweis (der erste in Block {b2}).',
  'app.req.check.c.orderNo':
    'Die Anfrage wurde in Block {b1} datiert, aber ein Nachweis wurde in Block {b2} erstellt, davor oder zur selben Zeit.',
  'app.req.check.c.orderWait':
    'Die Reihenfolge lässt sich erst prüfen, wenn das Datum der Anfrage und jeder Nachweis von Midnight gelesen sind.',
  'app.req.check.c.claims': 'Alle {n} Nachweise auf Midnight bestätigt.',
  'app.req.check.c.claimsNo': 'Ein Nachweis ließ sich auf Midnight nicht bestätigen: {reason}',
  'app.req.check.c.claimsWait': 'Nachweise werden von Midnight gelesen…',
  'app.req.check.c.lab':
    'Der Schlüssel {key} hat die Zahlen genau des Datensatzes signiert, um den es in diesen Nachweisen geht.',
  'app.req.check.c.labNo': 'Die Signatur des Labors ließ sich nicht bestätigen: {reason}',
  'app.req.check.c.labWait': 'Die Signatur des Labors wird von Midnight gelesen…',
  'app.req.why.route': 'Es ist eine andere Art von Nachweis.',
  'app.req.why.oneRecord': 'Seine Nachweise betreffen nicht alle einen Datensatz.',
  'app.req.why.form': 'Er betrifft ein anderes Formular.',
  'app.req.why.bound': 'Er hat einen anderen Schwellenwert bewiesen.',
  'app.req.why.variety': 'Er nennt eine andere Sorte.',
  'app.req.why.panel': 'Er nennt ein anderes Panel.',
  'app.req.why.noLab': 'Er nennt keine Laborsignatur.',
  'app.req.why.against': 'Er vergleicht mit einem anderen Datensatz.',
  'app.req.why.record': 'Er betrifft einen anderen Datensatz des Inhabers.',
  'app.req.check.who.title': 'Wer angefragt hat',
  'app.req.check.who.text': 'In eigenen Worten: {who}. VeilCore prüft nicht, wer das ist.',
  'app.req.check.request': 'Die Anfrage',
  'app.req.check.txs': 'Transaktionen auf Midnight',
  'app.req.check.tx.at': '{tx} (Block {block})',
  'app.req.check.tx.request': 'Anfrage datiert (Stapelverankerung)',
  'app.req.check.tx.claim': 'Nachweis {n}',
  'app.req.check.tx.two': 'Nachweis über zwei Datensätze',
  'app.req.check.tx.lab': 'Laborsignatur',
  'app.req.check.tx.record': 'Datensatz, um den es in den Nachweisen geht',
  'app.req.check.summary': 'Eine einseitige Zusammenfassung zum Drucken speichern',
  'app.req.check.summaryHelp':
    'Für Anwälte oder Prüfer: was bewiesen ist, was nicht, die Transaktionen und wie man es ohne VeilCore prüft.',

  'app.req.gaps.title': 'Was das nicht zeigt',
  'app.req.gap.notInProof':
    'Die Anfrage steckt nicht im Nachweis. Sie ist durch übereinstimmende Werte und die Reihenfolge der Daten verbunden. Derselbe Nachweis passt auch zu jeder anderen, früher datierten Anfrage mit denselben Bedingungen; was er beweist, bleibt wahr.',
  'app.req.gap.who': 'Wer die Anfrage gestellt hat, ist dessen eigene Angabe. VeilCore prüft sie nicht.',
  'app.req.gap.public':
    'Wird die Eintragungsnummer bewiesen, ist auf Midnight für jeden öffentlich, dass dieser Datensatz mit dieser Sorte verglichen wurde.',
  'app.req.gap.labKey':
    'Wem der Laborschlüssel gehört: Bis es eine veröffentlichte Liste von Laborschlüsseln gibt, bedeutet „ein Labor“ diesen Schlüssel, der angibt, diesem Labor zu gehören.',
  'app.req.gap.sample':
    'Dass die Probe von dieser Pflanze stammt: Das ist die Angabe des Absenders, sofern kein Verwahrungsnachweis mehr zeigt.',
  'app.req.gap.labKnows': 'Das Labor kennt die Zahlen und könnte selbst Dinge über sie beweisen.',
  'app.req.gap.holds':
    'Der Anfragende kann nur unter Referenzen wählen, die der Inhaber hat: ein Laborergebnis für diese Sorte oder einen Datensatz, den der Inhaber ebenfalls hält.',
  'app.req.gap.decision': 'Es ist eine Messung, keine Entscheidung. Die Prüfstelle entscheidet.',
  'app.req.gap.typed':
    'Der Inhaber hat die Zahlen beider Datensätze eingegeben, daher lassen sich zwei Datensätze immer verschieden machen. Es zeigt nicht, dass eine der Zahlenreihen stimmt.',
  'app.req.gap.k':
    'Das Formular legt fest, wie viele Zahlen abweichen müssen (mindestens {k}). Der Anfragende kann das nicht festlegen.',

  'app.req.sum.title': 'Nachweis, mit einer Anfrage abgeglichen: Zusammenfassung',
  'app.req.sum.made':
    'Gespeichert von der Prüfseite auf {site}, im Netz {network}, in diesem Browser am {date}. Ein Ausdruck dessen, was diese Seite gefunden hat; beim Öffnen wird nichts geprüft.',
  'app.req.sum.proved': 'Was bewiesen ist',
  'app.req.sum.verifyTitle': 'So prüfen Sie es ohne VeilCore',
  'app.req.sum.v1':
    'Lesen Sie jede Transaktion oben bei einem beliebigen Midnight-Indexer. Jede muss ein einzelner Aufruf des Nachweisvertrags {contract} von VeilCore sein: proveRange oder proveValue für einen Nachweis über eine Zahl, proveAttested für die Laborsignatur, proveDistinct für zwei Datensätze.',
  'app.req.sum.v2':
    'Jeder Nachweis muss das Record-Commitment {record} nennen, die Laborsignatur dasselbe, und die veröffentlichten Werte müssen die angefragten sein.',
  'app.req.sum.v3':
    'Der Prüfcode der Anfrage {code} wird aus ihren versiegelten Feldern unten berechnet (VeilCore-Spezifikation, Abschnitt 3.6.1). Ihre Stapelverankerung muss in einem früheren Block liegen als jeder Nachweis.',
  'app.req.sum.v4': 'Die Spezifikation ist öffentlich unter veilcore.org/docs/spec.',
  'app.req.sum.fields': 'Die versiegelten Felder der Anfrage',
  'app.req.check.v.labUnnamed':
    'Bewiesen, und es entspricht den Bedingungen dieser Anfrage, aber dem Schlüssel, der die Zahlen signiert hat, ist kein Labor zugeordnet. Lesen Sie die Zahlen als die des Inhabers.',
  'app.req.check.replay':
    'Dieser Nachweis ist nicht an genau diese Anfrage gebunden: Er würde zu jeder früher datierten Anfrage mit denselben Bedingungen passen.',
  'app.req.check.lead.similarityKey':
    'Datensatz {record}, ein Ergebnis, signiert von {signer}, zeigt, dass die getestete Pflanze der eingetragenen Sorte {variety} zu {op} {pct} % ähnlich ist, auf dem Markerpanel {panel}.',
  'app.req.check.lead.identityKey':
    'Datensatz {record}, ein Ergebnis, signiert von {signer}, zeigt eine Übereinstimmung von {op} {pct} % zwischen der getesteten Saatgutpartie oder Pflanze und der eingetragenen Sorte {variety}, auf dem Markerpanel {panel}.',
  'app.req.check.mine': 'Diese Anfrage wurde auf diesem Gerät versiegelt.',
  'app.req.check.notMine':
    'Diese Anfrage wurde nicht auf diesem Gerät versiegelt. Wenn Sie die Anfrage gestellt haben, vergleichen Sie den Prüfcode unten mit dem Ihrer Anfrage, bevor Sie sich darauf stützen.',
  'app.req.gap.pick':
    'Der Inhaber kann mehrere Ergebnisse haben und mit einem antworten, das die Anfrage erfüllt. Keine Antwort kann ein nicht erfüllendes Ergebnis, eine Ablehnung oder gar kein Ergebnis bedeuten.',
  'app.req.ans.confirmExact':
    'Ja, die Eintragungsnummer {variety} und das Panel selbst auf Midnight veröffentlichen, dauerhaft.',
  'app.req.ans.optIn': 'Dieser Datensatz wird nur auf diesem Gerät aufbewahrt. Ja, daraus beweisen.',
  'app.req.ans.narrow':
    'Jede Anfrage, die Sie beantworten, veröffentlicht eine weitere Grenze zu demselben Datensatz. Mehrere Anfragen mit verschiedenen Schwellenwerten können die Zahl eingrenzen.',
  'app.req.made.next':
    'Als Nächstes: Senden Sie diesen Link an den Inhaber und bewahren Sie ihn auf; er enthält die ganze Anfrage. Der Inhaber kann antworten, sobald die Anfrage ihr Datum auf Midnight hat, damit der Nachweis danach kommt.',
  'app.req.made.codeHelp': 'Kommt eine Antwort zurück, zeigt ihre Prüfseite diesen Prüfcode. Vergleichen Sie beide.',
  'app.req.sum.practice': 'Dies ist ein Testnetz: Übungsdaten, keine echten Datumsangaben.',
  'app.req.sum.notProved': 'Hier ist nichts als bewiesen aufgeführt, weil nicht jede Prüfung bestanden wurde.',
  'app.req.signer.unbound': 'Schlüssel {key}, dem kein Labor zugeordnet ist',
  'app.req.check.v.labNotVerified':
    'Bewiesen, und es entspricht den Bedingungen dieser Anfrage, aber der Schlüssel, der die Zahlen signiert hat, ist nicht als der eines Labors verifiziert. Jeder kann einen Schlüssel mit beliebigem Namen erstellen.',
  'app.req.check.v.labWebsite':
    'Bewiesen, und es entspricht den Bedingungen dieser Anfrage. Der Schlüssel, der die Zahlen signiert hat, ist auf einer Website gelistet, nicht gegen ein öffentliches Verzeichnis verifiziert. Lesen Sie unten weiter.',
  'app.req.ans.route':
    'Es geht von diesem Browser über den Gebührendienst von VeilCore an Midnight; der Dienst sieht, was veröffentlicht wird, und Ihre Netzwerkadresse. Danach speichert dieser Browser Ihren Datensatz erneut im Register von VeilCore, verschlossen, mit diesen Nachweisen darin vermerkt; VeilCore hat den Schlüssel nicht. Ein nur auf diesem Gerät aufbewahrter Datensatz wird nicht gesendet.',
  'app.req.gap.labKeyListing':
    'Wem der Laborschlüssel gehört: Der Betreiber von VeilCore hat den Namen dieses Schlüssels mit einem öffentlichen Lizenz- oder Akkreditierungsverzeichnis abgeglichen. Das verbindet den Schlüssel mit einem dort gelisteten Labor. Es zeigt nicht, welche Probe das Labor getestet hat, und nichts über die Qualität seiner Arbeit.',
} satisfies Partial<AppTranslation>;
