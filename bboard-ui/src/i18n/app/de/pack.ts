// German (Sie): the pack for the authority. DRAFT: machine-assisted, to be checked by a fluent
// speaker before publishing (docs/translations/README.md). Terms as in ../../de.ts.
// A record of ours is always a "VeilCore-Eintrag" or has a "VeilCore-ID"; "Register" is only the
// national variety register.
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const pack = {
  'app.pack.home': 'Unterlagen für REPROCANN / SEDRONAR',
  'app.pack.more': 'Unterlagen für eine Behörde',
  'app.pack.title': 'Unterlagen für REPROCANN / SEDRONAR',
  'app.pack.intro':
    'Für einen Verein für medizinisches Cannabis in Argentinien. Die Unterlagen stellen zusammen, was Ihre VeilCore-Einträge für einen Zeitraum zeigen, als Begleitmaterial zur Halbjahreserklärung und zum Produktionsprotokoll, nennen, was fehlt, und geben zu jedem VeilCore-Eintrag den Prüflink. Sie prüfen sie, unterschreiben sie und senden sie selbst.',
  'app.pack.form.period': 'Zeitraum',
  'app.pack.form.periodSix': 'Letzte sechs Monate',
  'app.pack.form.periodPermit': 'Genehmigungsjahr',
  'app.pack.form.periodOther': 'Andere Daten',
  'app.pack.form.permitStart': 'Beginn der Genehmigung',
  'app.pack.form.from': 'Von',
  'app.pack.form.to': 'Bis',
  'app.pack.form.badPeriod': 'Wählen Sie einen Beginn am oder vor dem Ende.',
  'app.pack.form.association': 'Name des Vereins',
  'app.pack.form.preparedBy': 'Erstellt von',
  'app.pack.form.countsTitle': 'Pflanzen',
  'app.pack.form.countsHelp':
    'Geben Sie die Zahlen ein, die Sie erklären. Die Summen unten sind nur ein Anhaltspunkt: Eine Summe versiegelter Anbauchargen ist keine Bestandsaufnahme.',
  'app.pack.form.sumsPlants':
    'Ihre Anbauchargen in diesem Zeitraum ergeben zusammen {plants} Pflanzen (Chargen mit dieser Zahl: {counted} von {batches}).',
  'app.pack.form.sumsFlower':
    'Sie ergeben {inFlower} Pflanzen in Blüte (Chargen mit dieser Zahl: {counted} von {batches}).',
  'app.pack.form.sumsNone': 'Keine Anbaucharge in diesem Zeitraum hat versiegelte Pflanzenzahlen.',
  'app.pack.form.plants': 'Pflanzen insgesamt',
  'app.pack.form.inFlower': 'Pflanzen in Blüte',
  'app.pack.form.patients': 'Anzahl der zugeordneten Patientinnen und Patienten',
  'app.pack.form.patientsHelp':
    'Nur eine Zahl, nie Namen. Sie dient nur dazu, diese Unterlagen zu erstellen: Sie wird nicht gespeichert und weder an VeilCore noch an sonst jemanden gesendet.',
  'app.pack.form.badNumber': 'Geben Sie eine ganze Zahl ein oder lassen Sie das Feld leer.',
  'app.pack.form.lang': 'Sprache der Unterlagen',
  'app.pack.form.make': 'Unterlagen erstellen',
  'app.pack.form.making': 'Das Datum jedes VeilCore-Eintrags wird nachgeschlagen…',
  'app.pack.form.print': 'Drucken oder als PDF speichern',
  'app.pack.form.printHelp': 'Wählen Sie im Druckfenster „Als PDF speichern“ und A4-Papier.',
  'app.pack.form.linksWarn':
    'Diese Links zeigen jedem, der das PDF öffnet, die versiegelten Angaben jedes Datensatzes, auch den Anbauort, falls Sie ihn versiegelt haben. Wenn das nicht nötig ist, wählen Sie „Nur Datensatz-ID und Prüfcode“. Datensätze: {list}.',
  'app.pack.form.linksLocal':
    'Einige werden nur auf diesem Gerät aufbewahrt. Mit dem Versand der Unterlagen verlassen ihre Angaben es.',
  'app.pack.form.none': 'In diesem Browser ist in diesem Zeitraum keine Anbaucharge und kein Erntelos datiert.',
  'app.pack.form.failed': 'Die Unterlagen konnten nicht erstellt werden: {reason}',
  'app.pack.doc.title': 'Begleitmaterial zum Halbjahresbericht und Produktionsprotokoll',
  'app.pack.doc.sub': 'Erstellt aus den eigenen VeilCore-Einträgen des Vereins.',
  'app.pack.doc.notFormShort': 'Kein amtliches Formular.',
  'app.pack.doc.rules':
    'Für die halbjährliche Erklärung unter Eid und den Chromatografiebericht je Los (Res. MS 800/2021, Art. 4 ter, Abschnitt „Personas jurídicas permitidas“, Buchst. f, eingefügt durch Res. MS 1780/2025) und für das Produktionsprotokoll des Anbauplans (derselbe Abschnitt, Buchst. h). Befugnisse auf SEDRONAR übertragen durch Res. MS 376/2026, Art. 17.',
  'app.pack.doc.association': 'Verein: {name}',
  'app.pack.doc.preparedBy': 'Erstellt von: {name}',
  'app.pack.doc.period': 'Zeitraum: {from} bis {to}',
  'app.pack.doc.made': 'Erstellt am {at} aus {records} in diesem Browser.',
  'app.pack.doc.records.one': 'einem VeilCore-Eintrag',
  'app.pack.doc.records.other': '{count} VeilCore-Einträgen',
  'app.pack.doc.pageOf': 'Seite {page} von {pages}',
  'app.pack.doc.gapsTitle': 'Interne Liste vor dem Versand (wird nicht gedruckt)',
  'app.pack.doc.gapsNone': 'Nichts fehlt, soweit diese VeilCore-Einträge es zeigen.',
  'app.pack.doc.variety': '1. Verwendete eingetragene Sorte',
  'app.pack.doc.varietyHelp':
    'Die Pflanzen oder Stämme, die die Anbauchargen nennen. Die Registernummer ist die, die der Verein angegeben hat: versiegelt in seinem VeilCore-Datensatz oder von Hand auf diesem Blatt ergänzt; niemand hat sie mit dem Register abgeglichen.',
  'app.pack.doc.col.variety': 'Sorte',
  'app.pack.doc.col.registration': 'Registernummer der Sorte',
  'app.pack.doc.col.record': 'VeilCore-ID',
  'app.pack.doc.regNone': 'Keine Nummer in VeilCore angegeben',
  'app.pack.doc.regPending': 'Beantragt, noch nicht eingetragen ({file})',
  'app.pack.doc.regStated': 'Angabe des Vereins: {text}',
  'app.pack.doc.varietyNone': 'Die Anbauchargen in diesen VeilCore-Einträgen nennen keinen Ausgangseintrag.',
  'app.pack.doc.sourceMissing': '{name} (VeilCore-ID {id}): von einer Anbaucharge genannt, nicht in diesem Browser.',
  'app.pack.doc.plants': '2. Pflanzen',
  'app.pack.doc.plantsTotal': 'Pflanzen insgesamt',
  'app.pack.doc.plantsFlower': 'Pflanzen in Blüte',
  'app.pack.doc.notGiven': 'Nicht angegeben',
  'app.pack.doc.typed': 'Wie beim Erstellen dieser Unterlagen erklärt. Nicht aus einem versiegelten VeilCore-Eintrag.',
  'app.pack.doc.sums':
    'VeilCores eigene Summe, nur zum Vergleich: Die in diesen Unterlagen gedruckten Anbauchargen ergeben {plants} Pflanzen und {inFlower} in Blüte. Das ist eine Rechnung über diese Datensätze, keine Zahl, die der Verein erklärt, und eine Summe von Chargen ist keine Bestandsaufnahme.',
  'app.pack.doc.patients': '3. Zugeordnete Patientinnen und Patienten',
  'app.pack.doc.patientsNote':
    'Nur eine Zahl, beim Erstellen dieser Unterlagen eingegeben. Sie steht in keinem VeilCore-Eintrag und wurde nicht an VeilCore gesendet.',
  'app.pack.doc.production': '4. Produktionsprotokoll',
  'app.pack.doc.productionHelp':
    'Jeder Schritt ist ein vom Verein versiegelter VeilCore-Eintrag, der den vorherigen nennt. Diese Verknüpfung ist die eigene Angabe des Inhabers: Niemand gleicht sie mit dem genannten VeilCore-Eintrag ab.',
  'app.pack.doc.col.step': 'Schritt',
  'app.pack.doc.col.name': 'Name und VeilCore-ID',
  'app.pack.doc.col.date': 'Daten',
  'app.pack.doc.col.figures': 'Zahlen (wie versiegelt)',
  'app.pack.doc.col.about': 'Bezieht sich auf',
  'app.pack.doc.outside': 'Vor diesem Zeitraum datiert: Ein Erntelos aus dem Zeitraum bezieht sich darauf.',
  'app.pack.doc.batchFigures': '{plants} Pflanzen, {inFlower} in Blüte',
  'app.pack.doc.batchNoFigures': 'Keine Zahlen versiegelt',
  'app.pack.doc.lotFigures': '{plants} Pflanzen geerntet',
  'app.pack.doc.plan': 'Anbauplan: {plan}',
  'app.pack.doc.harvested': 'Erntedatum laut Angabe: {date}',
  'app.pack.doc.form': 'Produktform: {form}',
  'app.pack.doc.planted': 'Pflanzdatum laut Angabe: {date}',
  'app.pack.doc.material': 'Gepflanzt aus: {material}',
  'app.pack.doc.materialFrom': 'Herkunft des Pflanzmaterials: {from}',
  'app.pack.doc.materialLot': 'Charge oder Etikett des Pflanzmaterials: {lot}',
  'app.pack.doc.license': 'Lizenznummer: {license}',
  'app.pack.doc.chromatography': '5. Chromatographiebericht je Erntelos',
  'app.pack.doc.chromatographyHelp':
    'Ein Laborbericht oder Analysezertifikat, als VeilCore-Eintrag zum Los versiegelt. Seine Zahlen werden nur gezeigt, wenn die Signatur eines Labors darauf geprüft ist und das Labor benannt ist.',
  'app.pack.doc.lot': 'Los {lot}',
  'app.pack.doc.labSigned': 'Von einem Labor signiertes Ergebnis. {signer}',
  'app.pack.doc.document':
    'Versiegeltes Dokument: „{title}“. Der Bericht ist die Datei des Labors; was er sagt, steht in dieser Datei, nicht in diesen Unterlagen.',
  'app.pack.doc.labUnnamed':
    'Eine Laborsignatur ist dabei, aber hier ist kein Labor dahinter benannt, daher werden ihre Zahlen nicht gezeigt.',
  'app.pack.doc.missing': 'In VeilCore ist kein Chromatografiebericht zu dieser Charge versiegelt.',
  'app.pack.doc.proofs': '6. Prüfcodes, Prüflinks und Daten',
  'app.pack.doc.proofsHelp':
    'Jeder kann jeden Prüflink kostenlos und ohne Konto öffnen. Ein VeilCore-Datensatz zeigt das frühere Vorliegen seiner Datei und Angaben spätestens zu seinem Datum. Er zeigt nicht, dass stimmt, was er sagt.',
  'app.pack.doc.recordId': 'VeilCore-ID {id}',
  'app.pack.doc.proofCode': 'Prüfcode',
  'app.pack.doc.checkLink': 'Prüflink',
  'app.pack.doc.onPaper':
    'Auf Papier: Scannen Sie den QR-Code, oder öffnen Sie {site}/verify und geben Sie die VeilCore-ID {id} und den Prüfcode oben ein.',
  'app.pack.doc.noLink': 'Kein Prüflink: Dieser VeilCore-Eintrag ist noch nicht versiegelt.',
  'app.pack.doc.local': 'Nur auf dem Gerät des Vereins aufbewahrt.',
  'app.pack.doc.dateRests': 'Worauf das Datum beruht',
  'app.pack.role.source': 'Ausgang',
  'app.pack.role.grow-batch': 'Anbaucharge',
  'app.pack.role.harvest-lot': 'Erntelos',
  'app.pack.role.report': 'Laborbericht',
  'app.pack.doc.notForm':
    'Dieses Dokument ist kein amtliches Formular und ersetzt nicht den halbjährlichen Bericht unter Eid: Es ist Begleitmaterial. VeilCore ist nicht mit dem Ministerio de Salud, REPROCANN oder SEDRONAR verbunden und reicht nichts im Namen des Vereins ein. Der Verein prüft es, unterschreibt es und sendet es selbst.',
  'app.pack.doc.handover':
    'Nur aus den VeilCore-Einträgen in diesem Browser erstellt. VeilCore-Einträge, die auf dem Gerät einer anderen verantwortlichen Person versiegelt wurden, sind nur enthalten, wenn sie hier aus deren Sicherungskopie wiederhergestellt wurden.',
  'app.pack.doc.signSign': 'Unterschrift',
  'app.pack.doc.signName': 'Name in Druckbuchstaben',
  'app.pack.doc.signRole': 'Funktion (gesetzliche Vertretung / technisch verantwortliche Person)',
  'app.pack.doc.signDate': 'Datum',
  'app.pack.date.unsealed': 'Nicht versiegelt, daher datiert ihn nichts.',
  'app.pack.date.none': 'Noch in keinem Netzwerk datiert.',
  'app.pack.date.unchecked':
    'Das Datum ließ sich beim Erstellen der Unterlagen nicht prüfen. Erstellen Sie die Unterlagen in einer Minute noch einmal.',
  'app.pack.date.pending':
    'In einem Stapel. Beim Erstellen der Unterlagen hatte dieser Browser keine verwendbare Midnight-Transaktion für den Stapel.',
  'app.pack.date.test': ' Ein Testnetz: Übungsdaten, kein echtes Datum.',
  'app.pack.date.checked':
    'Auf {where}: von diesem Browser beim Erstellen der Unterlagen geprüft. Die Stapelwurzel steht in Transaktion {tx}, Block {block}, {at}.{test}',
  'app.pack.date.failed':
    'Auf {where}: nicht bestätigt. Dieser Browser hat die Transaktion nachgeschlagen, und sie stimmt nicht mit der Meldung des Registers von VeilCore überein. Verlassen Sie sich nicht auf dieses Datum; der Prüflink zeigt, warum.',
  'app.pack.date.reported':
    'Auf {where}: {date}, wie das Register von VeilCore es meldet. Nicht von diesem Browser geprüft; der Prüflink schlägt es nach.{test}',
  'app.pack.date.noTime': 'keine Zeit angegeben',
  'app.pack.date.bitcoin':
    'Bitcoin: Das Register von VeilCore meldet die Stapelwurzel in Bitcoin-Block {block}, am {at}. Prüfen Sie es mit der OpenTimestamps-Datei des Stapels.',
  'app.pack.date.bitcoinPending': 'Bitcoin: Stempel ausstehend, noch in keinem Bitcoin-Block.',
  'app.pack.date.tsa':
    'RFC 3161: Die Stapelwurzel trägt einen Zeitstempel von {tsa}, um {at} laut Token. Der Token wurde in diesem Browser gegen die Stapelwurzel geprüft; der Inklusionsnachweis dieses VeilCore-Eintrags verbindet ihn mit dieser Wurzel.',
  'app.pack.date.tsaUnnamed': 'einem Zeitstempeldienst',
  'app.pack.date.tsaNotCompared':
    'Dieser Zeitstempel wurde nicht mit dem Datum auf Midnight verglichen, weil dieser Browser dieses Datum nicht prüfen konnte. Sobald das Datum auf Midnight oder Bitcoin geprüft ist, verlassen Sie sich darauf: Ein Zeitstempel kann das Datum des Datensatzes nicht vorverlegen.',
  'app.pack.date.tsaDisagree':
    'Die Daten weichen ab: Dieser Zeitstempel liegt mehr als 24 Stunden vor dem Datum auf Midnight, das dieser Browser geprüft hat ({at}). Verlassen Sie sich auf das Datum auf Midnight: Ein Zeitstempel kann das Datum des Datensatzes nicht vorverlegen. Ein Stapel wird manchmal erst Tage später auf Midnight oder Bitcoin datiert; das allein zeigt also nicht, dass der Zeitstempel falsch ist.',
  'app.pack.date.tsaQualified':
    'Das Register von VeilCore gibt an, dass dieser Dienst nach {scheme} qualifiziert ist. Prüfen Sie die Vertrauensliste selbst, bevor Sie sich darauf stützen.',
  'app.pack.gap.chromatography': 'Los {lot}: kein Chromatographiebericht.',
  'app.pack.gap.registration': '{name}: Es wurde keine Registernummer der Sorte angegeben.',
  'app.pack.gap.source': '{name}: von einer Anbaucharge genannt, aber nicht in diesem Browser.',
  'app.pack.gap.replaced':
    '{name}: durch eine Korrektur ersetzt, und die neueste Fassung ist in diesem Browser nicht zu finden; das Paket lässt es weg.',
  'app.pack.gap.noBatches': 'In diesem Zeitraum ist keine Anbaucharge datiert.',
  'app.pack.gap.noLots': 'In diesem Zeitraum ist kein Erntelos datiert.',
  'app.pack.gap.plants': 'Pflanzen insgesamt: nicht angegeben.',
  'app.pack.gap.inFlower': 'Pflanzen in Blüte: nicht angegeben.',
  'app.pack.gap.plantsPartial.one': 'Eine Anbaucharge im Zeitraum hat keine versiegelte Pflanzenzahl.',
  'app.pack.gap.plantsPartial.other': '{count} Anbauchargen im Zeitraum haben keine versiegelte Pflanzenzahl.',
  'app.pack.gap.inFlowerPartial.one': 'Eine Anbaucharge im Zeitraum hat keine versiegelte Zahl der Pflanzen in Blüte.',
  'app.pack.gap.inFlowerPartial.other':
    '{count} Anbauchargen im Zeitraum haben keine versiegelte Zahl der Pflanzen in Blüte.',
  'app.pack.gap.patients': 'Anzahl der zugeordneten Patientinnen und Patienten: nicht angegeben.',
  'app.pack.gap.undated.one': 'Ein VeilCore-Eintrag hat in diesen Unterlagen kein Datum auf Midnight.',
  'app.pack.gap.undated.other': '{count} VeilCore-Einträge haben in diesen Unterlagen kein Datum auf Midnight.',
  'app.pack.gap.unchecked.one':
    'Ein Datum ist die Meldung des Registers von VeilCore, nicht von diesem Browser im Hauptnetz von Midnight geprüft.',
  'app.pack.gap.unchecked.other':
    '{count} Daten sind die Meldung des Registers von VeilCore, nicht von diesem Browser im Hauptnetz von Midnight geprüft.',
  'app.pack.gap.testing.one':
    'Ein VeilCore-Datensatz wurde mit dem VeilCore-Smart-Contract, Version 2, datiert. Diese Version dient nur zum Testen durch VeilCore und ist nicht für Datensätze gedacht; auf dieses Datum kann man sich nicht verlassen.',
  'app.pack.gap.testing.other':
    '{count} VeilCore-Datensätze wurden mit dem VeilCore-Smart-Contract, Version 2, datiert. Diese Version dient nur zum Testen durch VeilCore und ist nicht für Datensätze gedacht; auf diese Datumsangaben kann man sich nicht verlassen.',
  'app.pack.gap.locked.one':
    'Ein VeilCore-Eintrag in diesem Browser ist gesperrt (mit einem Schlüssel versiegelt, den er nicht hat) und bleibt außen vor.',
  'app.pack.gap.locked.other':
    '{count} VeilCore-Einträge in diesem Browser sind gesperrt (mit einem Schlüssel versiegelt, den er nicht hat) und bleiben außen vor.',
  'app.pack.form.printedHelp': 'Wird auf die Unterlagen gedruckt.',
  'app.pack.form.links': 'Prüflinks',
  'app.pack.form.linksPlain': 'Nur Datensatz-ID und Prüfcode (empfohlen)',
  'app.pack.form.linksDetails': 'Mit den versiegelten Angaben jedes Datensatzes',
  'app.pack.form.linksPlainHelp':
    'Wer einen Link öffnet, kann das Datum jedes VeilCore-Datensatzes prüfen. Die von Ihnen versiegelten Angaben stehen nicht in den Links.',
  'app.pack.form.attach':
    'Hängen Sie beim Versand diese Dateien so an, wie Sie sie versiegelt haben, unverändert: {list}. Eine Prüferin oder ein Prüfer braucht sie, um zu sehen, was in jeder Charge und jedem Bericht steht.',
  'app.pack.doc.notCovered':
    'Nicht enthalten: die Nutzerliste, der Bericht der ärztlichen Leitung, Bewegungen und Lagerung laut Anbauplan, die Anbauorte und die Transportunterlagen. Diese werden getrennt eingereicht.',
  'app.pack.doc.dateWritten': 'Datum des Dokuments: {date}',
  'app.pack.doc.dateNet': 'Datum auf Midnight: {date}',
  'app.pack.doc.dateNetReported': 'Datum auf Midnight: {date}, laut VeilCores Registerserver',
  'app.pack.doc.dateNetNone': 'Datum auf Midnight: noch keines',
  'app.pack.doc.netLater':
    'Das Datum auf Midnight liegt nach dem Datum des Dokuments: Dieser VeilCore-Datensatz zeigt nur, dass er spätestens am {date} existierte.',
  'app.pack.doc.netAfterPeriod':
    'Das Datum auf Midnight liegt nach dem Ende des Zeitraums: Dieser VeilCore-Datensatz zeigt nur, dass er spätestens am {date} existierte.',
  'app.pack.doc.at': '{date} {time} {zone}',
  'app.pack.doc.labUnvetted':
    '{signer}. VeilCore hat nicht geprüft, wer diesen Schlüssel hat, daher werden seine Zahlen hier nicht gezeigt.',
  'app.pack.doc.labSignatureLaw':
    'Die Signatur eines Labors in VeilCore ist eine elektronische Signatur (Argentinien, Ley 25.506, Art. 5), keine digitale Signatur. Maßgeblich ist der Bericht des Labors selbst.',
  'app.pack.doc.qrLabel': 'QR-Code: Prüflink für die VeilCore-ID {id}',
  'app.pack.doc.linkNoOwner':
    'Ein Prüflink zeigt, dass ein VeilCore-Datensatz spätestens an einem Datum existierte. Er zeigt nicht, wer ihn hält: Jeder, der seine ID und seinen Prüfcode kennt, kann ihn anführen. Auf Nachfrage zeigt der Verein, dass er ihn hält, mit dem, was nur er aufbewahrt: der versiegelten Datei und den versiegelten Angaben jedes VeilCore-Datensatzes, die denselben Prüfcode ergeben. Für einen Pflanzendatensatz kann er außerdem aus seinem Browser eine Nachweisanfrage auf Midnight beantworten.',
  'app.pack.doc.linksPlain':
    'Die Links enthalten nur die ID und den Prüfcode jedes VeilCore-Datensatzes: Sie zeigen sein Datum, nicht die versiegelten Angaben.',
  'app.pack.doc.linksDetails':
    'Die Links enthalten die versiegelten Angaben jedes VeilCore-Datensatzes: Wer sie öffnet, sieht sie.',
  'app.pack.doc.attachTitle': '7. Angehängte Dateien',
  'app.pack.doc.attachHelp':
    'Der Verein hängt diese Dateien so an, wie er sie versiegelt hat, unverändert. Um zu prüfen, ob eine Datei die versiegelte ist, braucht es den Link des Dokuments mit seinen versiegelten Angaben: Fragen Sie den Verein danach. Diese Seite vergleicht die Datei mit der versiegelten.',
  'app.pack.doc.attachHelpDetails':
    'Der Verein hängt diese Dateien so an, wie er sie versiegelt hat, unverändert. Um zu prüfen, ob eine Datei die versiegelte ist, öffnen Sie den Prüflink ihres VeilCore-Datensatzes und wählen Sie die Datei.',
  'app.pack.doc.col.file': 'Datei',
  'app.pack.doc.col.fileOf': 'VeilCore-Datensatz',
  'app.pack.doc.col.sha': 'Code der Datei (SHA-256)',
  'app.pack.doc.signScope':
    'Mit dieser Unterschrift erklärt der Verein in eigener Verantwortung, dass die Gesamtzahl der Pflanzen, die Pflanzen in Blüte und die Zahl der verbundenen Patientinnen und Patienten in diesen Unterlagen sowie die Angaben, die er in seine VeilCore-Datensätze geschrieben hat, richtig sind. VeilCores Vergleichssummen, die Daten auf Midnight, Prüfcodes und Prüflinks erstellt VeilCore, und jeder kann sie prüfen; sie sind keine Erklärung des Vereins.',
  'app.pack.gap.netLater.one':
    'Ein VeilCore-Datensatz wurde mehr als eine Woche nach dem Datum, um das es geht (dem Datum des Dokuments oder bei Verworfenem dem Tag des Verwerfens), auf Midnight datiert. Die Unterlagen markieren ihn.',
  'app.pack.gap.netLater.other':
    '{count} VeilCore-Datensätze wurden mehr als eine Woche nach dem Datum, um das es geht (dem Datum des Dokuments oder bei Verworfenem dem Tag des Verwerfens), auf Midnight datiert. Die Unterlagen markieren sie.',
  'app.pack.doc.netLaterShort': 'nach dem Datum des Dokuments',
  'app.pack.doc.netAfterPeriodShort': 'nach dem Zeitraum',
  'app.pack.doc.dateGiven': 'Vom Verein angegebenes Datum: {date}',
  'app.pack.doc.dateNetFailed': 'Datum auf Midnight: nicht bestätigt (siehe Prüflink)',
  'app.pack.gap.leftOut.one':
    'Ein VeilCore-Datensatz wird nicht gedruckt: Er ist nicht versiegelt, wartet noch auf sein Datum auf Midnight, oder sein Datum ließ sich nicht prüfen. Erstellen Sie die Unterlagen in ein paar Minuten neu; bleibt es so, beheben Sie es vor dem Versand.',
  'app.pack.gap.leftOut.other':
    '{count} VeilCore-Datensätze werden nicht gedruckt: Sie sind nicht versiegelt, warten noch auf ihr Datum auf Midnight, oder ihr Datum ließ sich nicht prüfen. Erstellen Sie die Unterlagen in ein paar Minuten neu; bleibt es so, beheben Sie es vor dem Versand.',
  'app.pack.doc.regByHand': '______________ (von Hand ausfüllen)',
  'app.pack.form.nothingToPrint':
    'Noch nichts zu drucken: Keine Anbau- oder Erntecharge in diesem Zeitraum hat ein Datum auf Midnight. Wenn Sie sie gerade versiegelt haben, erstellen Sie die Unterlagen in ein paar Minuten neu.',
  // A harvest lot's lot sheet (LotSheetPage.tsx): for hemp licensees, Res. ARICCAME 69/2026, Anexo V, art. 12; for an association, inc. h of Res. MS 800/2021 art. 4 ter (docs/argentina-rules.md).
  'app.lotsheet.open': 'Ein Losblatt drucken',
  'app.lotsheet.title': 'Losblatt',
  'app.lotsheet.intro':
    'Eine Seite für dieses Erntelos, mit dem, was Sie zum Los erfasst haben, und den Datensätzen, mit denen es verknüpft ist, jeweils mit Prüflink und Datum auf Midnight. Sie wird in diesem Browser erstellt. Für Inhaber einer Hanflizenz (Res. ARICCAME 69/2026) folgt sie dem Muster-Losblatt in Anexo V, art. 12. Für einen Verein im REPROCANN ist sie Begleitmaterial zu seinem Produktionsprotokoll (Res. MS 800/2021, Art. 4 ter, Buchst. h).',
  'app.lotsheet.notLot':
    'Diese Seite ist für ein Erntelos auf diesem Gerät. Dieser Datensatz ist keines, oder er ist nicht hier.',
  'app.lotsheet.back': 'Zurück zum Los',
  'app.lotsheet.form.who': 'Oben gedruckt (optional)',
  'app.lotsheet.form.whoHelp':
    'Nur für diesen Ausdruck: weder gespeichert noch gesendet. Leer gelassen, wird jeweils eine Linie zum Ausfüllen von Hand gedruckt.',
  'app.lotsheet.form.lang': 'Sprache des Losblatts',
  'app.lotsheet.form.make': 'Losblatt erstellen',
  'app.lotsheet.form.failed': 'Das Losblatt konnte nicht erstellt werden: {reason}',
  'app.lotsheet.doc.title': 'Losblatt',
  'app.lotsheet.doc.lot': 'Los {id}',
  'app.lotsheet.doc.statement':
    'Die Angaben zum Los, so wie der Inhaber sie in VeilCore erfasst hat. VeilCore datiert die eigenen Angaben des Inhabers: Niemand hat geprüft, was sie sagen.',
  'app.lotsheet.doc.rule':
    'Für Inhaber einer Hanflizenz (Res. ARICCAME 69/2026): aufgebaut nach dem Muster-Losblatt in Anexo V, art. 12 (Punkte 12.1 bis 12.21); Anexo V, art. 6 nennt dieselben Angaben für jedes Los. Für einen Verein im REPROCANN: Begleitmaterial zu seinem Produktionsprotokoll (Res. MS 800/2021, Art. 4 ter, Buchst. h, eingefügt durch Res. MS 1780/2025); diese Regeln geben kein Format für ein Losblatt vor. Eine Zeile ohne Angabe bleibt zum Ausfüllen von Hand.',
  'app.lotsheet.doc.made':
    'Erstellt {at} in diesem Browser aus den Datensätzen, die er hält. Verwendet wurde nur der Prüfcode jedes Datensatzes, um sein Datum nachzuschlagen.',
  'app.lotsheet.doc.who': 'Lizenznehmer oder Verein',
  'app.lotsheet.doc.data': 'Das Los',
  'app.lotsheet.doc.dataHelp':
    'So, wie der Inhaber es erfasst hat, am Los oder an der Anbaucharge, aus der es stammt. Stückzahlen und Gewichte sind so, wie er sie eingegeben hat; niemand hat sie gemessen.',
  'app.lotsheet.doc.byHand': 'Nicht in Ihren Datensätzen: bleibt leer zum Ausfüllen von Hand.',
  'app.lotsheet.doc.onBatch': 'laut {batch}',
  'app.lotsheet.doc.fromSource': 'laut dem Genetik-Datensatz der Anbaucharge',
  'app.lotsheet.doc.wet': 'Frischgewicht bei der Ernte, ganze Pflanzen wie geschnitten: {g} g',
  'app.lotsheet.doc.dry': 'Trockengewicht, wie gelagert: {g} g',
  'app.lotsheet.doc.discarded': 'Aus den Verwerfungs-Aufzeichnungen dieses Loses: {n}',
  'app.lotsheet.doc.discardedBatch': 'Aus den Verwerfungs-Aufzeichnungen seiner Anbaucharge {batch}: {n}',
  'app.lotsheet.doc.discardedBatchNote':
    'Die Verwerfungen einer Anbaucharge zählen für die ganze Charge, aus der auch andere Lose hervorgegangen sein können.',
  'app.lotsheet.doc.discardCount': 'Anzahl der Pflanzen:',
  'app.lotsheet.doc.recordLine': '{name} (VeilCore-ID {id})',
  'app.lotsheet.doc.missing':
    'Von diesem Los oder seiner Anbaucharge genannt, aber nicht auf diesem Gerät: {name} (VeilCore-ID {id}).',
  'app.lotsheet.doc.records': 'VeilCore-Datensätze: Prüflinks und Daten',
  'app.lotsheet.doc.not':
    'Dieses Blatt ist kein amtliches Formular. Es ersetzt weder die Losaufzeichnungen noch Transportbegleitscheine oder andere Dokumente, die Behörden ausstellen oder verlangen, und VeilCore meldet ihnen nichts.',
  'app.lotsheet.doc.dateGiven': 'Vom Inhaber angegebenes Datum: {date}',
  'app.lotsheet.doc.local': 'Nur auf dem Gerät des Inhabers gespeichert.',
  'app.lotsheet.role.source': 'Ausgangsgenetik',
  'app.lotsheet.role.grow-batch': 'Anbaucharge',
  'app.lotsheet.role.harvest-lot': 'Dieses Los',
  'app.lotsheet.role.report': 'Laborbericht',
  'app.lotsheet.role.document': 'Übergabedokument',
  'app.lotsheet.role.discard': 'Verworfene Pflanzen oder verworfenes Material',
  'app.lotsheet.i.1': 'Firmenname',
  'app.lotsheet.i.2': 'Steuernummer (CUIT)',
  'app.lotsheet.i.3': 'Gesetzlicher Vertreter',
  'app.lotsheet.i.4': 'Technisch Verantwortlicher',
  'app.lotsheet.i.5': 'Kontaktdaten',
  'app.lotsheet.i.6': 'Lizenznummer',
  'app.lotsheet.i.7': 'Los-ID',
  'app.lotsheet.i.8': 'Betrieb',
  'app.lotsheet.i.9': 'Bereich oder Produktionseinheit',
  'app.lotsheet.i.10': 'Sorte',
  'app.lotsheet.i.11': 'Vermehrungsmaterial',
  'app.lotsheet.i.12': 'Pflanzdatum',
  'app.lotsheet.i.13': 'Erntedatum',
  'app.lotsheet.i.14': 'Geerntete Pflanzen',
  'app.lotsheet.i.15': 'Verworfene Pflanzen',
  'app.lotsheet.i.16': 'Gewonnene Biomasse (Frischgewicht nach der Ernte, Trockengewicht nach der Aufbereitung)',
  'app.lotsheet.i.17': 'Gewonnene Blütenstände (Frischgewicht nach der Ernte, Trockengewicht nach der Aufbereitung)',
  'app.lotsheet.i.18': 'Analyseergebnisse (Analysezertifikate)',
  'app.lotsheet.i.19': 'Erfasste Bewegungen',
  'app.lotsheet.i.20': 'Bestimmung',
  'app.lotsheet.i.21': 'Bemerkungen',
  // Combined and split lots, in the pack and on the lot sheet.
  'app.pack.doc.combinedFrom': 'Zusammengeführt aus den Losen: {lots}',
  'app.pack.doc.splitFrom': 'Geteilt aus Los: {lot}',
  'app.lotsheet.doc.combinedFrom': 'Zusammengeführt aus den Losen {lots}',
  'app.lotsheet.doc.splitFrom': 'Teil von Los {lot}',
  'app.lotsheet.role.origin-lot': 'Ausgangslos',
  'app.pack.role.discard': 'Verworfen',
  'app.pack.doc.lotWet': '{g} g frisch',
  'app.pack.doc.lotDry': '{g} g trocken',
  'app.pack.doc.discardPlants': '{plants} Pflanzen verworfen',
  'app.pack.doc.discardGrams': '{g} g verworfen',
  'app.pack.doc.discarded': 'Verworfen am, laut Angabe: {date}',
  'app.pack.doc.discardMaterial': 'Verworfen: {material}',
  'app.pack.doc.weightHow.weighed': 'Gewicht: gewogen',
  'app.pack.doc.weightHow.estimated': 'Gewicht: geschätzt',
  'app.pack.doc.totals': 'Summen für den Zeitraum',
  'app.pack.doc.total.batches': 'Anbauchargen',
  'app.pack.doc.total.plants': 'Pflanzen in diesen Anbauchargen',
  'app.pack.doc.total.lots': 'Ursprüngliche Erntelose',
  'app.pack.doc.total.harvested': 'Geerntete Pflanzen',
  'app.pack.doc.total.wet': 'Frischgewicht',
  'app.pack.doc.total.dry': 'Trockengewicht',
  'app.pack.doc.total.combined': 'Aus anderen Losen zusammengeführte Lose',
  'app.pack.doc.total.split': 'Teile geteilter Lose',
  'app.pack.doc.total.discards': 'Erfasste Aussonderungen',
  'app.pack.doc.total.plantsDiscarded': 'Verworfene Pflanzen',
  'app.pack.doc.total.gramsDiscarded': 'Verworfenes Gewicht',
  'app.pack.doc.totalGrams': '{g} g',
  'app.pack.doc.totalPartial': '({counted} von {of} VeilCore-Einträgen nennen sie)',
  'app.pack.doc.totalsNote':
    'VeilCores eigene Summen, nur zum Vergleich, über die in diesem Teil gedruckten VeilCore-Einträge. Es ist eine Rechnung über das, was der Verein versiegelt hat, keine Zahl, die er erklärt, und keine Bestandsaufnahme: Nichts hier zeigt, was abgegeben, bewegt oder vorrätig ist.',
  'app.pack.doc.netLaterDiscarded':
    'Das Datum auf Midnight liegt nach dem Tag des Verwerfens: Dieser VeilCore-Datensatz zeigt nur, dass er spätestens am {date} existierte.',
  'app.pack.doc.netLaterDiscardedShort': 'nach dem Tag des Verwerfens',
  'app.pack.doc.totalTooLarge': 'Zu groß zum Addieren',
  'app.pack.doc.totalsRule':
    'Erntelose, geerntete Pflanzen und Gewichte zählen nur ursprüngliche Erntelose: Ein Teil eines geteilten Loses oder ein aus anderen Losen zusammengeführtes Los wird nur in seiner eigenen Zeile gezählt, damit keine Ernte doppelt gezählt wird.',
  'app.pack.doc.total.unmarked':
    'Lose, die ein anderes Los nennen, ohne als zusammengeführt oder geteilt markiert zu sein (nicht addiert)',
  'app.lotsheet.role.sender-record': 'Ausgangslos, wie der Absender es erfasst hat',
  'app.lotsheet.replaced':
    'Dieses Los wurde durch eine Korrektur ersetzt. Ein Losblatt wird nur aus der neuesten Fassung eines Loses erstellt, diese Fassung wird also nicht gedruckt.',
  'app.lotsheet.replacedOpen': 'Losblatt der neuesten Fassung öffnen',
  'app.lotsheet.replacedNotHere':
    'Dieses Los wurde durch eine Korrektur ersetzt, und die neueste Fassung ist in diesem Browser nicht zu finden; daraus wird kein Losblatt erstellt. Ein Losblatt wird nur aus der neuesten Fassung eines Loses erstellt.',
  'app.lotsheet.doc.replaced':
    '{name} (VeilCore-ID {id}) wurde durch eine Korrektur ersetzt, und die neueste Fassung ist in diesem Browser nicht zu finden; dieses Blatt lässt es weg.',
  'app.lotsheet.doc.replacedPlanted':
    '{name} (VeilCore-ID {id}): durch eine Korrektur ersetzt, deren neueste Fassung in diesem Browser nicht zu finden ist; das Pflanzdatum wird nicht gedruckt.',
  'app.lotsheet.doc.receivedLot':
    '{lot} wurde von einem anderen Inhaber erhalten. Dessen eigener Datensatz dazu: VeilCore-ID {id}.',
} satisfies Partial<AppTranslation>;
