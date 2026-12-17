// The record app in German: document records (../en/document.ts). DRAFT: machine-assisted,
// to be checked by a fluent speaker before publishing (docs/translations/README.md).
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const document = {
  'app.doc.orDocument':
    'Stattdessen ein Dokument versiegeln? Eine Genehmigung, ein Analysezertifikat, ein Vertrag, ein Transportdokument.',
  'app.doc.orDocumentAction': 'Ein Dokument versiegeln',
  'app.doc.new.title': 'Ein Dokument versiegeln',
  'app.doc.new.intro':
    'Wählen Sie die Datei. Sie bleibt auf diesem Gerät. Versiegelt werden nur ein aus ihrem Inhalt berechneter Code, ihr Name und ihre Größe, mit einem Datum, das niemand vorverlegen kann. Ändert sich auch nur ein Zeichen der Datei, passt der Code nicht mehr.',
  'app.doc.new.proves':
    'Was es zeigt: Genau diese Datei war spätestens an dem Tag, an dem sie versiegelt wird, in Ihren Händen. Nicht, dass das Dokument echt ist, dass der Aussteller es ausgestellt hat oder dass stimmt, was darin steht.',
  'app.doc.f.files': 'Beginnen Sie mit der Datei',
  'app.doc.f.filesHelp': 'Bis zu {max}, etwa ein Analysezertifikat und seine Chromatogramme.',
  'app.doc.f.add': 'Eine Datei hinzufügen',
  'app.doc.f.addMore': 'Noch eine Datei hinzufügen',
  'app.doc.f.reading': '{name} wird gelesen…',
  'app.doc.f.tooLarge': '{name} ist größer als {mb} MB und kann hier nicht gelesen werden.',
  'app.doc.f.duplicate': '{name} ist dieselbe Datei wie eine bereits hinzugefügte.',
  'app.doc.f.full': 'Das sind {max} Dateien, mehr kann ein Dokument nicht haben.',
  'app.doc.f.remove': '{name} entfernen',
  'app.doc.f.title': 'Titel',
  'app.doc.f.titleHelp': 'Wie Sie es nennen würden: „Transportdokument 0042“, „Analysezertifikat Charge 7“.',
  'app.doc.f.type': 'Art',
  'app.doc.f.issuer': 'Ausgestellt von (optional)',
  'app.doc.f.issuerHelp': 'So, wie es darauf steht. Ihre eigene Angabe: Nichts prüft sie.',
  'app.doc.f.reference': 'Referenznummer (optional)',
  'app.doc.f.referenceHelp': 'Eine Genehmigungs-, Rechnungs- oder Chargennummer.',
  'app.doc.f.issued': 'Datum auf dem Dokument (optional)',
  'app.doc.f.about': 'Worum es geht (optional)',
  'app.doc.f.aboutHelp':
    'Ihre Datensätze, die es betrifft, etwa die Pflanze, die ein Analysezertifikat getestet hat. Ihre eigene Angabe: Nichts prüft diese Verknüpfung.',
  'app.doc.f.aboutNone': 'Keine',
  'app.doc.f.holder': 'Gehalten von',
  'app.doc.f.holderHelp': 'Sie oder Ihre Organisation.',
  'app.doc.f.notes': 'Notizen (optional)',
  'app.doc.need.file': 'Fügen Sie die Datei hinzu: „{field}“, ganz oben.',
  'app.doc.need.title': 'Geben Sie unter „{field}“ einen Titel ein.',
  'app.doc.need.holder': 'Geben Sie unter „{field}“ an, wer es hält.',
  'app.doc.need.heading': 'Das fehlt noch (antippen, um dorthin zu springen):',
  'app.doc.seal': 'Versiegeln',
  'app.doc.sealing': 'Wird versiegelt…',
  'app.doc.type.permit': 'Genehmigung oder Lizenz',
  'app.doc.type.certificate-of-analysis': 'Analysezertifikat (COA)',
  'app.doc.type.lab-report': 'Laborbericht',
  'app.doc.type.contract': 'Vertrag oder Vereinbarung',
  'app.doc.type.protocol': 'Protokoll oder SOP',
  'app.doc.type.transport': 'Transport- oder Versanddokument',
  'app.doc.type.invoice': 'Rechnung oder Beleg',
  'app.doc.type.other': 'Sitzungsprotokoll, Beschluss oder Sonstiges',
  'app.doc.kind': 'Dokument',
  'app.doc.homeLine': 'Dokument · {type}',
  'app.doc.k.type': 'Art',
  'app.doc.k.issuer': 'Ausgestellt von (Ihre Angabe)',
  'app.doc.k.issuerHolder': 'Ausgestellt von (Angabe des Inhabers)',
  'app.doc.k.reference': 'Referenz',
  'app.doc.k.issued': 'Datum auf dem Dokument',
  'app.doc.k.files': 'Dateien',
  'app.doc.k.about': 'Betrifft',
  'app.doc.k.holder': 'Gehalten von',
  'app.doc.k.notes': 'Notizen',
  'app.doc.k.sealed': 'Versiegelt (Uhr dieses Geräts)',
  'app.doc.k.dated': 'Datum auf Midnight',
  'app.doc.k.proofCode': 'Prüfcode',
  'app.doc.k.harvested': 'Erntedatum',
  'app.doc.k.harvestedNote':
    'Ihre eigene Angabe. Das Datum des Datensatzes ist der Tag, an dem er versiegelt wurde, nicht dieses.',
  'app.doc.k.harvestedNoteHolder':
    'Die eigene Angabe des Inhabers. Das Datum des Datensatzes ist der Tag, an dem er versiegelt wurde, nicht dieses.',
  'app.doc.k.productForm': 'Produktform',
  'app.doc.k.planVersion': 'Version des Anbauplans',
  'app.doc.k.planted': 'Pflanzdatum',
  'app.doc.k.material': 'Gepflanzt aus',
  'app.doc.k.materialFrom': 'Herkunft des Pflanzmaterials',
  'app.doc.k.materialLot': 'Charge oder Etikett des Pflanzmaterials',
  'app.doc.k.license': 'Lizenznummer',
  'app.doc.fileSize': '{size} Byte',
  'app.doc.share.title': 'Belegen, dass Sie diese Datei hatten',
  'app.doc.share.text':
    'Senden Sie die Datei und diesen Link. Der Browser der anderen Person prüft selbst, ob die Datei genau eine der hier versiegelten ist, und ihr Datum. Nichts wird hochgeladen, und niemand muss sich auf das Wort von VeilCore verlassen.',
  'app.doc.share.warn':
    'Wer den Link hat, sieht Titel, Art, Aussteller, Referenz und Datum dieses Datensatzes, wer ihn hält, Namen, Größen und Codes der Dateien, die Namen verknüpfter Datensätze, das Formular seiner Zahlen und Ihre Notizen. Nie die Datei selbst und nie die Zahlen.',
  'app.doc.share.copy': 'Link kopieren: belegt, dass Sie diese Datei hatten',
  'app.doc.share.notDatedYet':
    'Noch nicht datiert. Wer den Link jetzt öffnet, liest, dass er sich nicht darauf verlassen soll. Senden Sie ihn, sobald diese Seite ein Datum zeigt.',
  'app.doc.share.copied': 'Kopiert.',
  'app.doc.compare.title': 'Ist das dieselbe Datei?',
  'app.doc.compare.text':
    'Wählen Sie eine Datei, um zu prüfen, ob sie genau eine der hier versiegelten ist. Sie wird nicht hochgeladen.',
  'app.doc.compare.pick': 'Eine Datei wählen',
  'app.doc.compare.match': '<b>{name}</b> ist Byte für Byte {sealed}, hier versiegelt.',
  'app.doc.compare.matchSame': '<b>{name}</b> ist Byte für Byte die hier versiegelte Datei.',
  'app.doc.compare.noMatch':
    '<b>Keine Übereinstimmung.</b> {name} ist nicht die versiegelte Datei. Erneutes Speichern, Drucken als PDF oder Versenden über manche Apps verändert die Datei: Bitten Sie um die Originaldatei.',
  'app.doc.new.introTech': 'Technisch gesagt: Der Code ist der SHA-256 der Datei.',
  'app.doc.backupFirst':
    'Versiegelt. Speichern Sie jetzt eine Sicherungskopie und prüfen Sie sie. Bis dahin liegen die Schlüssel dieses Datensatzes nur in diesem Browser, und VeilCore bewahrt noch keine Kopie des Datensatzes für Sie auf. Das wird gefragt, bis eine geprüfte Sicherungskopie den Schlüssel dieses Browsers enthält.',
  'app.doc.notBacked':
    'Noch in keiner geprüften Sicherungskopie. Bis dahin liegen die Schlüssel dieses Datensatzes nur in diesem Browser.',
  'app.doc.tech.title': 'Technische Details',
  'app.doc.tech.text':
    'Für das Datum dieses Dokuments nicht nötig. Wenn Sie den Schlüssel dieses Datensatzes auf Midnight datieren lassen, können Sie später auf Nachfrage zeigen, dass Sie diesen Datensatz noch halten.',
  'app.doc.home.sealedOn': 'Versiegelt am {date}',
  'app.doc.home.dated': 'Datiert am {date}',
  'app.doc.home.waiting': 'wartet auf sein Datum',
  'app.doc.home.datedReported': 'Datiert am {date} (laut VeilCore)',
  'app.doc.home.checkingDate': 'Datum gemeldet, wird geprüft',
  'app.doc.home.notConfirmed': 'Datum auf Midnight nicht bestätigt',
  'app.doc.compare.tooLarge': 'Diese Datei ist größer als {mb} MB und kann hier nicht gelesen werden.',
  'app.doc.check.title': 'Ein Dokument prüfen',
  'app.doc.check.intro':
    'Jemand hat Ihnen ein Dokument und diesen Link geschickt. Wählen Sie die Datei, die Sie bekommen haben: Ihr Browser prüft, ob es Byte für Byte dieselbe Datei ist (nichts wird hochgeladen), und zeigt ihr Datum auf Midnight, einer öffentlichen Blockchain, und prüft es dort selbst, wenn er kann.',
  'app.doc.check.missing': 'In diesem Link ist kein Dokument-Datensatz. Bitten Sie den Absender um den ganzen Link.',
  'app.doc.check.unreadable': 'Dieser Link ist beschädigt. Bitten Sie erneut darum.',
  'app.doc.check.notDoc': 'Was in diesem Link steht, ist kein Dokument-Datensatz, der hier geprüft werden kann.',
  'app.doc.check.recomputed': 'Prüfcode, hier aus dem Link neu berechnet',
  'app.doc.check.registryOnly':
    'Das Register von VeilCore nennt dieses Datum. Diese Seite kann es nicht auf Midnight prüfen; vorerst stützt es sich nur auf die Angabe von VeilCore.',
  'app.doc.check.notConfirmed':
    'Das Register von VeilCore nennt dieses Datum, aber diese Seite konnte es gerade nicht auf Midnight bestätigen. Versuchen Sie es in ein paar Minuten erneut, bevor Sie sich darauf verlassen.',
  'app.doc.check.notDated':
    'Noch datiert nichts diesen Datensatz, oder der Link wurde verändert. Verlassen Sie sich nicht darauf, bevor ein Datum angezeigt wird.',
  'app.doc.check.what':
    'Was das zeigt: Eine Datei mit genau diesen Bytes war spätestens zu diesem Datum in den Händen des Inhabers. Was nicht: dass das Dokument echt ist, dass der Aussteller es ausgestellt hat oder dass stimmt, was darin steht. „Ausgestellt von“ ist die Angabe des Inhabers.',
  'app.doc.check.whatUndated':
    'Was das zeigen wird, sobald er datiert ist: Eine Datei mit genau diesen Bytes war spätestens zu seinem Datum in den Händen des Inhabers. Was nicht: dass das Dokument echt ist, dass der Aussteller es ausgestellt hat oder dass stimmt, was darin steht. „Ausgestellt von“ ist die Angabe des Inhabers.',
  'app.doc.check.inLink': 'Im Link (die eigenen Worte des Inhabers)',
  'app.doc.nums.title': 'Die Zahlen darauf (optional)',
  'app.doc.nums.help':
    'Geben Sie sie so ein, wie sie gedruckt sind. Später können Sie eine davon belegen, etwa „Keimfähigkeit mindestens 85 %“, ohne die anderen oder die Datei zu zeigen.',
  'app.doc.nums.which': 'Was sie messen',
  'app.doc.nums.whichHelp': 'Wählen Sie eines aus, dann öffnet sich unten ein Feld für jede Zahl.',
  'app.doc.nums.none': 'Keine Zahlen',
  'app.doc.nums.bad': 'Eine Zahl mit höchstens {places} Nachkommastellen, etwa 0,21.',
  'app.doc.need.numbers':
    'Eine der Zahlen kann dieses Formular nicht aufnehmen ({fields}). Korrigieren oder löschen Sie sie.',
  'app.doc.nums.ambiguous':
    '„{v}“ kann {a} oder {b} bedeuten. Schreiben Sie {a} ohne Tausenderpunkt oder {b} mit Dezimalkomma.',
  'app.doc.nums.badFormat': 'Nur die Zahl, etwa 51200 oder 12,5.',
  'app.doc.need.aNumber': 'Geben Sie mindestens eine Zahl ein oder setzen Sie „{field}“ auf „{none}“.',
  'app.doc.schema.potency': 'Cannabinoidgehalt',
  'app.doc.schema.seed-quality': 'Saatgutqualität',
  'app.doc.slot.totalThc': 'Gesamt-THC',
  'app.doc.slot.delta9Thc': 'Delta-9-THC',
  'app.doc.slot.thca': 'THCA',
  'app.doc.slot.totalCbd': 'Gesamt-CBD',
  'app.doc.slot.cbda': 'CBDA',
  'app.doc.slot.cbg': 'CBG',
  'app.doc.slot.totalCannabinoids': 'Cannabinoide gesamt',
  'app.doc.slot.moisture': 'Feuchtigkeit',
  'app.doc.slot.germination': 'Keimfähigkeit',
  'app.doc.slot.pureSeed': 'Reinheit',
  'app.doc.slot.otherCropSeed': 'Fremdkultursamen',
  'app.doc.slot.weedSeed': 'Unkrautsamen',
  'app.doc.slot.inertMatter': 'Inerte Bestandteile',
  'app.doc.nums.heldTitle': 'Ihre Zahlen',
  'app.doc.nums.heldText': 'Mit diesem Datensatz versiegelt als {schema}. Nur Sie sehen sie.',
  'app.claim.title': 'Eine Tatsache belegen',
  'app.claim.text':
    'Belegen Sie eine Aussage über eine Zahl, etwa „Gesamt-THC höchstens 0,3 %“, oder dass ein Ergebnis „nicht nachgewiesen“ war. Die Zahl, die anderen Zahlen und das Dokument bleiben verborgen. Jeder kann den Beleg auf Midnight prüfen.',
  'app.claim.example':
    'Zum Beispiel: Zeigen Sie einem Käufer, dass die Keimfähigkeit einer Saatgutpartie mindestens 85 % beträgt oder dass ein Erregertest „nicht nachgewiesen“ ergab, ohne ihm die Zahl oder den Rest des Datensatzes zu geben. Sie wählen die Zahl und die Grenze. Er bekommt einen Link, der es prüft.',
  'app.claim.notReady': 'Belege sind auf dieser Website noch nicht eingeschaltet.',
  'app.claim.number': 'Welche Zahl',
  'app.claim.how': 'Was belegt werden soll',
  'app.claim.atMost': 'Sie ist höchstens…',
  'app.claim.atLeast': 'Sie ist mindestens…',
  'app.claim.exactly': 'Sie ist genau diese (zeigt die Zahl)',
  'app.claim.bound': 'Grenze',
  'app.claim.boundBad': 'Eine Zahl mit höchstens {places} Nachkommastellen.',
  'app.claim.wontMeet':
    'Ihre versiegelte Zahl erfüllt das nicht, daher lässt es sich nicht belegen. Es wurde nichts gesendet.',
  'app.claim.exactWarn': 'Damit wird {label}: {value} {unit} für alle sichtbar, dauerhaft.',
  'app.claim.already': 'Über {label} bereits öffentlich: {list}.',
  'app.claim.leak': 'Jede belegte Grenze bleibt öffentlich, und zusammen grenzen sie Ihre Zahl ein.',
  'app.claim.computer':
    'Für den Beleg brauchen Sie einen Computer: Er dauert ein bis zwei Minuten und braucht viel Speicher. Handys sind noch nicht getestet.',
  // One line on what goes public, above the button; the full receipt is under Details and limits.
  'app.claim.public.range':
    'Wird dauerhaft auf Midnight öffentlich: ein Code für diesen Datensatz, Formular und Zeile, „höchstens“ oder „mindestens“, Ihre Grenze, eine Schrittnummer und das Datum. Nie Ihre Zahl.',
  'app.claim.public.value':
    'Wird dauerhaft auf Midnight öffentlich: ein Code für diesen Datensatz, Formular und Zeile, die Zahl auf dieser Zeile, eine Schrittnummer und das Datum.',
  'app.claim.go': 'Auf Midnight belegen',
  'app.claim.going': 'Wird belegt…',
  'app.claim.done': 'Auf Midnight belegt:',
  'app.claim.copy': 'Den Link kopieren, der das belegt',
  'app.claim.linkLater':
    'Dieser Link lässt sich gerade nicht erstellen: Ein Teil davon konnte auf Midnight nicht geprüft werden. Versuchen Sie es in ein paar Minuten erneut.',
  'app.claim.linkReady': 'Der Link ist fertig. Tippen Sie hier, um ihn zu kopieren.',
  'app.claim.copied': 'Kopiert.',
  'app.claim.made': 'Was Sie belegt haben',
  'app.claim.line.atMost': '{label} ist höchstens {bound} {unit}',
  'app.claim.line.atLeast': '{label} ist mindestens {bound} {unit}',
  'app.claim.line.value': '{label} ist {value} {unit}',
  'app.claim.holderTyped': 'Die Zahlen sind Ihre eigenen Eingaben: Kein Labor hat sie signiert.',
  'app.claim.check.title': 'Einen Beleg prüfen',
  'app.claim.verdict.bad': 'Dieser Link lässt sich nicht lesen, daher wurde nichts geprüft.',
  'app.claim.verdict.checking': 'Dieser Beleg wird in Ihrem Browser geprüft…',
  'app.claim.verdict.failed': 'Dieser Beleg hat die Prüfung nicht bestanden. Verlassen Sie sich nicht darauf.',
  'app.claim.verdict.unreadable':
    'Dieser Beleg ließ sich gerade nicht von Midnight lesen. Verlassen Sie sich nicht darauf, bevor er bestätigt ist: Versuchen Sie es in ein paar Minuten erneut.',
  'app.claim.verdict.labFailed':
    'Dieser Beleg hat die Prüfung bestanden, die Signatur des Labors aber nicht. Siehe unten.',
  'app.claim.verdict.someFailed':
    'Dieser Beleg hat die Prüfung bestanden, ein anderer in diesem Link aber nicht. Siehe unten.',
  'app.claim.verdict.okWhen': 'Belegt am {date}. In Ihrem Browser geprüft.',
  'app.claim.verdict.notDated':
    'Dieser Beleg hat die Prüfung bestanden, aber für einen Datensatz, den er nennt, wurde kein Datum auf Midnight bestätigt. Verlassen Sie sich nicht darauf, bis dieser Datensatz ein Datum zeigt.',
  'app.claim.verdict.dateFailed':
    'Dieser Beleg hat die Prüfung bestanden, das Datum eines Datensatzes, den er nennt, aber nicht. Verlassen Sie sich nicht auf das Datum dieses Datensatzes.',
  'app.claim.verdict.ok': 'Dieser Beleg hat die Prüfung in Ihrem Browser bestanden.',
  'app.claim.verdict.labConflict':
    'Dieser Beleg hat die Prüfung bestanden, aber mehr als ein Labor beansprucht den Schlüssel, der ihn signiert hat. Lesen Sie die Zahlen daher als Angabe des Inhabers. Siehe unten.',
  'app.claim.verdict.labWithdrawn':
    'Dieser Beleg hat die Prüfung bestanden, aber das Labor hat seine Signatur zurückgezogen. Lesen Sie die Zahlen daher als Angabe des Inhabers. Siehe unten.',
  'app.doc.verdict.noDate':
    'VeilCore hat für genau dieses Dokument noch kein Datum. Ein gerade versiegeltes bekommt sein Datum mit dem nächsten Stapel; ein veränderter Link passt nicht.',
  'app.doc.verdict.bad': 'Dieser Link lässt sich nicht lesen, daher wurde nichts geprüft.',
  'app.doc.verdict.dated': 'Datiert am {date}. In Ihrem Browser geprüft.',
  'app.doc.verdict.datedChooseFile':
    'Datiert am {date}. In Ihrem Browser geprüft. Wählen Sie unten die Datei, um zu prüfen, ob es dieselbe ist.',
  'app.doc.verdict.datedSameFile':
    'Datiert am {date}, und die gewählte Datei ist die versiegelte. In Ihrem Browser geprüft.',
  'app.doc.verdict.datedOtherFile': 'Datiert am {date}, aber die gewählte Datei ist nicht die versiegelte.',
  'app.claim.check.intro':
    'Jemand hat Ihnen diesen Link geschickt, um eine Tatsache aus einem versiegelten Dokument zu zeigen, ohne seine Zahlen oder das Dokument zu zeigen. Diese Seite liest den Beleg auf Midnight und prüft ihn.',
  'app.claim.check.oldLink':
    'Dieser Beleg-Link nennt seine Transaktion so, wie es eine ältere Version der Website tat, und lässt sich daher nicht prüfen. Bitten Sie den Absender um einen neuen Link.',
  'app.claim.check.bad': 'Dieser Link ist nicht lesbar. Bitten Sie erneut darum.',
  'app.claim.check.checking': 'Der Beleg wird auf Midnight gelesen…',
  'app.claim.check.okWhen': 'Auf Midnight belegt in Block {block}{date}.',
  'app.claim.dayUtc': '{date} UTC',
  'app.claim.check.failed': 'Nicht bestätigt: {reason} Verlassen Sie sich nicht darauf.',
  'app.claim.check.record': 'Der Datensatz, um den es geht',
  'app.claim.check.what':
    'Was das zeigt: Die in diesem Datensatz versiegelte Zahl hält die Grenze ein (oder ist dieser Wert). Was nicht: dass ein Labor sie gemessen hat oder dass das Dokument echt ist; der Inhaber hat die Zahlen eingegeben. Jede belegte Grenze ist öffentlich, und zusammen grenzen sie die Zahl ein.',
  'app.claim.check.schema': 'Unter dem veröffentlichten Formular „{schema}“.',
  // EvidenceBundle.tsx: what differs for a document record.
  'app.doc.bundle.keyIs':
    '(Der Schlüssel des Datensatzes ist die öffentliche Kennung des Schlüssels, der beim Versiegeln für dieses Dokument erstellt wurde. Sein geheimer Teil bleibt in Ihrer Sicherungskopie und kommt nie in das Paket.)',
  'app.doc.bundle.includeFiles':
    'Eine Kopie des Dokuments beilegen. Ohne sie enthält das Paket nur den Code jeder Datei, und wer es prüft, braucht die Datei gesondert von Ihnen.',
  'app.doc.bundle.chooseFiles': 'Datei(en) des Dokuments auswählen',
  'app.doc.bundle.checkedAgainst':
    'Jede wird vor dem Beilegen mit den in diesem Datensatz versiegelten Dateien abgeglichen.',
  'app.doc.bundle.filesAria': 'Dateien des Dokuments',
  'app.doc.bundle.chooseOrUntick': 'Wählen Sie die Datei des Dokuments aus oder entfernen Sie das Häkchen.',
  // ---- kept on this device only (docs/device-only-records.md; DocumentNew.tsx, DocumentDetail.tsx) ----
  'app.doc.local.choice': 'Diesen Datensatz nur auf diesem Gerät und in meiner Sicherungskopie aufbewahren',
  'app.doc.local.before': 'Bevor Sie wählen:',
  'app.doc.local.p1':
    'Nichts, was Sie hier eingeben, wird an VeilCore gesendet, weder verschlossen noch offen. Gesendet wird, damit der Datensatz sein Datum erhält: seine Kennung, sein Prüfcode und seine Schlüsselbindung (ein Code aus dem eigenen Schlüssel des Datensatzes).',
  'app.doc.local.p2':
    'Der Server von VeilCore kann diesen Datensatz nicht zurückgeben: Er hat ihn zu keinem Zeitpunkt.',
  'app.doc.local.p3':
    'Die einzigen Kopien liegen in diesem Browser und in einer Sicherungsdatei, die nach dem Versiegeln gespeichert wurde. Eine früher gespeicherte Sicherungskopie enthält diesen Datensatz nicht, eine Passkey-Kopie enthält ihn in keinem Fall. Gleich nach dem Versiegeln werden Sie gebeten, eine Sicherungskopie zu speichern und zu prüfen.',
  'app.doc.local.p4': 'Wer den Prüflink und die Datei hat, kann ihn weiterhin prüfen.',
  'app.doc.local.p5': 'Das wird einmal gewählt, beim Versiegeln. Danach lässt es sich nicht ändern.',
  'app.doc.local.title': 'Nur auf diesem Gerät aufbewahrt',
  'app.doc.local.text':
    'Nichts, was in diesen Datensatz eingegeben wurde, ging an VeilCore, weder verschlossen noch offen. Die einzigen Kopien liegen in diesem Browser und in der Sicherungsdatei, die Sie geprüft haben. Gehen beide verloren, ist der Datensatz weg: VeilCore kann ihn nicht zurückgeben. Eine Sicherungskopie von vor dem Versiegeln enthält ihn nicht, eine Passkey-Kopie enthält ihn in keinem Fall.',
  'app.doc.local.notBacked':
    'Noch in keiner Sicherungskopie. Die einzige Kopie dieses Datensatzes liegt in diesem Browser: Werden dessen Daten jetzt gelöscht, ist der Datensatz weg, und VeilCore kann ihn nicht zurückgeben. Speichern Sie jetzt Ihre Sicherungsdatei und prüfen Sie sie.',
  'app.doc.local.sent':
    'Was dieses Gerät verlassen hat: die Kennung des Datensatzes, sein Prüfcode und seine Schlüsselbindung, an VeilCore gesendet, um ihn zu datieren. Bei jeder Anfrage erfährt VeilCore Ihre Netzwerkadresse und die Uhrzeit. Wenn Sie eine Passkey-Kopie haben, enthält sie die Kennung und die Schlüssel dieses Datensatzes, verschlossen, auf dem Server von VeilCore; in keinem Fall das, was Sie eingegeben haben.',
  'app.doc.local.stamp':
    'Ob Sie den Schlüssel dieses Datensatzes mit einem Datum stempeln, entscheiden Sie; gestartet wird das nur über die Schaltfläche unten. Tun Sie es, geht ein Code aus dem Schlüssel über den Gebührendienst von VeilCore an Midnight. Nichts von dem, was Sie eingegeben haben, geht mit.',
  'app.doc.stamp.title': 'Datumsstempel des Schlüssels für diesen Datensatz auf {network}',
  'app.doc.stamp.button': 'Datumsstempel des Schlüssels setzen',
  // A document's key missing (record-keys.ts keysNotThisRecords): says "record", not "plant".
  'app.doc.keysNotHere':
    'Der Schlüssel dieses Datensatzes ist nicht in diesem Browser. Holen Sie ihn aus Ihrer Sicherungsdatei zurück: Ein neuer Schlüssel würde nicht zum versiegelten Datensatz passen.',
  'app.doc.keysNotHerePasskey':
    'Der Schlüssel dieses Datensatzes ist nicht in diesem Browser. Holen Sie ihn mit {how} oder aus der gespeicherten Sicherungsdatei zurück: Ein neuer Schlüssel würde nicht zum versiegelten Datensatz passen.',
  'app.doc.local.conflict':
    'Der Server von VeilCore hat mit etwas anderem geantwortet als nur mit dem Prüfcode dieses Datensatzes. Was Sie sehen, ist die eigene Kopie dieses Geräts. Es wird nichts weiter gesendet, und die Antwort des Servers ändert hier nichts.',
  'app.doc.local.homeNotBacked': 'Nur auf diesem Gerät · noch in keiner Sicherungskopie',
  'app.doc.local.backup': 'Sicherungskopie speichern',
  'app.doc.local.homeLine': 'Nur auf diesem Gerät',
  'app.doc.local.staysHere':
    'Dieser Datensatz wird nur auf diesem Gerät aufbewahrt, deshalb gibt es das für ihn nicht.',
  'app.doc.local.delete': 'Von diesem Gerät löschen',
  'app.doc.local.deleteConfirm':
    'Diesen Datensatz von diesem Gerät löschen? Das lässt sich hier nicht rückgängig machen. Eine Sicherungsdatei, die ihn enthält, enthält ihn weiterhin. VeilCore behält, was bereits gesendet wurde: die Kennung, den Prüfcode und die Schlüsselbindung des Datensatzes. Eine Passkey-Kopie, falls Sie eine haben, enthält seine Kennung und seine Schlüssel weiter, bis Sie diese Kopie aktualisieren. Haben Sie seinen Schlüssel mit einem Datum gestempelt, bleibt das auf Midnight. Sein Datum gilt weiter für alle, die den Prüflink haben.',
  'app.doc.delete.text':
    'Entfernt ihn aus Ihrer Liste und seine verschlossene Kopie endgültig aus dem Register von VeilCore. VeilCore behält seine Eintrags-ID, seinen Prüfcode, den Zeitpunkt des Löschens und einen Einweg-Hash Ihres Schlüssels. Was schon auf Midnight steht, bleibt: sein Datum, ein Datumsstempel seines Schlüssels, eine Zahl, die Sie bewiesen haben. Eine Signatur, die ein Labor schon darauf gesetzt hat, bleibt gültig. Wer ihn über seine Eintrags-ID nachschlägt, liest, dass sein Inhaber ihn gelöscht hat. Früher gespeicherte Sicherungskopien enthalten ihn noch, aber eine Wiederherstellung bringt ihn nicht zurück.',
  'app.doc.delete.linkStays':
    'Ein Prüflink, den Sie schon jemandem gegeben haben, funktioniert weiter. Der Link selbst enthält Titel, Notizen und die übrigen Felder: Wer ihn hat, sieht sie weiterhin, und auch das Datum, wenn der Datensatz vor dem Löschen datiert wurde. VeilCore kann einen Link nicht zurückholen.',
  'app.doc.delete.confirm': '„{name}“ löschen? Das lässt sich nicht rückgängig machen.{named}',
  'app.doc.local.toRecord': 'Zum Datensatz',
  'app.doc.local.backupNow':
    'Versiegelt. Speichern Sie jetzt eine Sicherungskopie und prüfen Sie sie: Bis dahin liegt die einzige Kopie dieses Datensatzes in diesem Browser.',
  'app.doc.local.backupMissing':
    'Diese Sicherungskopie enthält Ihre Datensätze nicht, die nur auf diesem Gerät aufbewahrt werden. Speichern Sie eine neue und prüfen Sie diese.',
  'app.doc.local.backupFailed':
    'Die Sicherungskopie konnte nicht erstellt werden: Ein Datensatz, der nur auf diesem Gerät aufbewahrt wird, ließ sich nicht aufnehmen. Es wurde nichts gespeichert.',
  'app.doc.local.noCorrect':
    'Ein Datensatz, der nur auf diesem Gerät aufbewahrt wird, lässt sich nicht korrigieren. Versiegeln Sie das Dokument erneut als neuen Datensatz.',
  'app.doc.local.unreadable.title': 'Ein Datensatz auf diesem Gerät konnte nicht gelesen werden',
  'app.doc.local.unreadable.text':
    'Der Datensatz {id} wird nur auf diesem Gerät aufbewahrt, und sein Eintrag in diesem Browser ist beschädigt; er kann deshalb nicht angezeigt werden. Er wird nirgendwohin gesendet. Eine jetzt gespeicherte Sicherungskopie enthält den Eintrag genau so, wie er ist. Sie können den Eintrag in einer Datei speichern oder ihn von diesem Gerät löschen.',
  'app.doc.local.unreadable.export': 'Eintrag in einer Datei speichern',
  'app.doc.local.unreadable.delete': 'Von diesem Gerät löschen',
  'app.doc.local.unreadable.deleteConfirm':
    'Diesen beschädigten Eintrag von diesem Gerät löschen? Das lässt sich hier nicht rückgängig machen. Eine Sicherungsdatei, die ihn enthält, enthält ihn weiterhin.',
  'app.doc.local.unreadable.backupNote':
    'Ein Datensatz, der nur auf diesem Gerät aufbewahrt wird, konnte nicht gelesen werden. Diese Sicherungskopie enthält seinen Eintrag genau so, wie er ist; mit der Datei geht also nichts verloren. Alles andere ist wie gewohnt enthalten.',
  // ---- a production chain, and proving a number from a device-only record (docs/document-chain.md) ----
  'app.doc.chain.kind.grow-batch': 'Anbaucharge',
  'app.doc.chain.kind.harvest-lot': 'Erntelos',
  'app.doc.schema.grow-batch': 'Anbaucharge',
  'app.doc.schema.harvest-lot': 'Erntelos',
  'app.doc.slot.plants': 'Pflanzen in der Charge',
  'app.doc.slot.plantsInFlower': 'Davon Pflanzen in der Blüte',
  'app.doc.slot.areaSquareMetres': 'Anbaufläche',
  'app.doc.slot.plantsHarvested': 'Geerntete Pflanzen',
  'app.doc.slot.wetWeightGrams': 'Frischgewicht bei der Ernte',
  'app.doc.slot.dryWeightGrams': 'Trockengewicht, verpackt oder gelagert',
  'app.doc.chain.start.title': 'Eine Produktionskette festhalten?',
  'app.doc.chain.start.text':
    'Versiegeln Sie jeden Schritt als eigenen Datensatz, der den vorherigen nennt: die Ausgangspflanze oder den Stamm, eine Anbaucharge, ein Erntelos, den Laborbericht. Jeder erhält sein eigenes Datum.',
  'app.doc.chain.start.plain': 'Ein anderes Dokument',
  'app.doc.chain.f.titleHelp':
    'Optional. Bleibt er leer, besteht er aus Art und Kennung. Keine Stückzahlen oder Gewichte hineinschreiben.',
  'app.doc.chain.f.reference.grow-batch': 'Chargenkennung',
  'app.doc.chain.f.reference.harvest-lot': 'Loskennung',
  'app.doc.chain.f.referenceHelp': 'Dieselbe ID wie in Ihrem Rückverfolgungssystem.',
  'app.doc.chain.f.site': 'Raum oder Standort (optional)',
  'app.doc.chain.f.siteHelp': 'Etwa „Blüteraum 2“.',
  'app.doc.chain.f.variety': 'Sorte (optional)',
  'app.doc.chain.f.varietyHelp': 'Name der Sorte oder des Strains.',
  'app.doc.chain.f.numbers': 'Ihre Zahlen',
  'app.doc.chain.f.numbersHelp':
    'Nur Sie sehen diese Zahlen. Es sind Ihre eigenen Angaben zum Datum des Datensatzes: Niemand wiegt oder prüft sie nach. Später können Sie eine davon belegen, etwa „höchstens 100 Pflanzen“, ohne die anderen zu zeigen. Alles andere in diesem Formular sieht jeder, mit dem Sie den Datensatz teilen.',
  'app.doc.chain.note.site': 'Standort',
  'app.doc.chain.note.variety': 'Sorte',
  'app.doc.chain.more.harvest-lot': 'Erntedatum, Produktform, Lizenznummer, zusammengeführt oder geteilt (optional)',
  'app.doc.chain.more.grow-batch': 'Was gepflanzt wurde, wann, Planversion und Lizenznummer (optional)',
  'app.doc.chain.f.harvested': 'Erntedatum',
  'app.doc.chain.f.harvestedHelp': 'Ihre eigene Angabe. Nicht nach heute.',
  'app.doc.chain.f.form': 'Produktform',
  'app.doc.chain.f.formHelp': 'Was das Los jetzt ist.',
  'app.doc.chain.f.formOther': 'Welche Form',
  'app.doc.chain.f.plan': 'Version des Anbauplans',
  'app.doc.chain.f.planHelp': 'So, wie Ihr Anbauplan sie nennt, etwa „v3“ oder „2026-A“.',
  'app.doc.chain.form.none': 'Nicht angegeben',
  'app.doc.chain.form.driedFlower': 'Getrocknete Blüten',
  'app.doc.chain.form.trim': 'Trim (Blattschnitt)',
  'app.doc.chain.form.freshFrozen': 'Frisch gefroren',
  'app.doc.chain.form.extract': 'Extrakt',
  'app.doc.chain.form.seed': 'Saatgut',
  'app.doc.chain.form.other': 'Sonstige',
  'app.doc.chain.f.planted': 'Pflanzdatum',
  'app.doc.chain.f.plantedHelp': 'Der Tag, an dem gepflanzt wurde.',
  'app.doc.chain.f.material': 'Gepflanzt aus',
  'app.doc.chain.f.materialOther': 'Was es war',
  'app.doc.chain.f.materialFrom': 'Woher es kam',
  'app.doc.chain.f.materialFromHelp': 'Ihre eigenen Mutterpflanzen, oder der Lieferant und seine Lizenznummer.',
  'app.doc.chain.f.materialLot': 'Chargennummer oder Etikett',
  'app.doc.chain.f.materialLotHelp': 'Wie auf Packung, Etikett oder Lieferschein.',
  'app.doc.chain.prop.seeds': 'Samen',
  'app.doc.chain.prop.cuttings': 'Stecklinge',
  'app.doc.chain.prop.seedlings': 'Jungpflanzen',
  'app.doc.chain.prop.other': 'Sonstiges',
  'app.doc.chain.need.planted':
    'Das Pflanzdatum darf nicht nach heute liegen, dem Tag, an dem dieser Datensatz versiegelt wird.',
  'app.doc.chain.f.license': 'Lizenznummer',
  'app.doc.chain.f.licenseHelp': 'Die Lizenz, unter der angebaut wird.',
  'app.doc.chain.f.lotIdHint':
    'Für Inhaber einer Hanflizenz empfiehlt Res. ARICCAME 69/2026 (Anexo V, art. 5) die Lizenz, das Datum, an dem das Los gebildet wurde, und eine laufende Nummer, wie in ihrem Beispiel LCH-000123-2026-0008. Die REPROCANN-Regeln geben kein ID-Format vor: Für einen Verein ist es nur eine praktische Wahl.',
  'app.doc.chain.f.lotIdHelp': 'Dieselbe ID wie in Ihrem Rückverfolgungssystem. Jede Los-ID nur einmal verwenden.',
  'app.doc.chain.f.lotIdRules': 'Regeln für Los-IDs (Argentinien)',
  'app.doc.chain.idReused.harvest-lot':
    'Diese Los-ID steht schon auf {name} auf diesem Gerät. Eine Los-ID gilt nur für ein Los (für Inhaber einer Hanflizenz: Res. ARICCAME 69/2026, Anexo V, art. 5). Prüfen Sie das vor dem Versiegeln; versiegeln können Sie trotzdem.',
  'app.doc.chain.idReused.grow-batch':
    'Diese Chargen-ID steht schon auf {name} auf diesem Gerät. Prüfen Sie vor dem Versiegeln, dass es keine andere Charge ist; versiegeln können Sie trotzdem.',
  'app.doc.chain.next.transfer': 'Ein Übergabedokument für dieses Los versiegeln',
  'app.doc.transfer.title': 'Ein Übergabedokument für Los {id}',
  'app.doc.transfer.text':
    'Fügen Sie den Lieferschein, die Rechnung oder den Transportbegleitschein hinzu, mit dem dieses Los bewegt oder verkauft wurde. Er bekommt ein eigenes Datum und wird unter „Worum es geht“ mit dem Los verknüpft. Prüfen Sie, dass das Dokument selbst die Los-ID {id} zeigt. Für Inhaber einer Hanflizenz müssen Übergabe- und Verkaufsdokumente das Los angeben (Res. ARICCAME 69/2026, Anexo I, Art. 53). Ein Verein im REPROCANN reicht eine Carta de Porte über TAD ein, um Pflanzenmaterial oder Produkte für seine verbundenen Patienten zu transportieren (Res. MS 1780/2025, Anexo IV).',
  'app.doc.transfer.not':
    'VeilCore datiert die Datei, die Sie haben. Es ersetzt keinen Transportbegleitschein und kein Dokument einer Behörde und meldet ihnen nichts.',
  'app.doc.chain.need.harvested':
    'Das Erntedatum darf nicht nach heute liegen, dem Tag, an dem dieser Datensatz versiegelt wird.',
  'app.doc.chain.titleFor.grow-batch': 'Anbaucharge {id}',
  'app.doc.chain.titleFor.harvest-lot': 'Erntelos {id}',
  'app.doc.chain.need.reference': 'Geben Sie die Chargen- oder Loskennung an.',
  'app.doc.chain.need.aNumber': 'Geben Sie mindestens eine Zahl ein.',
  'app.doc.chain.sheet.title': 'Keine Datei dazu?',
  'app.doc.chain.sheet.text':
    'Ein Datensatz braucht eine Datei. Ihr eigenes Chargenblatt ist die bessere Wahl: Es datiert ein Arbeitsdokument, das Sie ohnehin führen. Wenn Sie keines haben, entsteht hier ein Blatt in reinem Text aus Kennung, Datum, Standort, Sorte, Inhaber und „Betrifft“ von oben, ohne Stückzahlen und Gewichte, und wird auf diesem Gerät gespeichert. Füllen Sie diese Felder zuerst aus.',
  'app.doc.chain.sheet.make': 'Blatt aus meinen Eingaben erstellen',
  'app.doc.chain.sheet.made':
    'Erstellt und gespeichert als {name}. Bewahren Sie diese Datei auf: Sie wird gebraucht, um den Datensatz zu prüfen, und muss Byte für Byte gleich bleiben. Wenn Sie Ihre Eingaben oben ändern, ändert sich das Blatt nicht mit.',
  'app.doc.chain.aboutHelp':
    'Ihre Datensätze, die es betrifft, etwa die Pflanze, die ein Analysezertifikat getestet hat. Ihre eigene Angabe: Nichts prüft diese Verknüpfung.',
  'app.doc.chain.about.grow-batch': 'Gezogen aus (optional)',
  'app.doc.chain.about.harvest-lot': 'Aus Anbaucharge (optional)',
  'app.doc.chain.about.lots': 'Ausgangslose (optional)',
  'app.doc.chain.aboutHelpKind': 'Ihr Datensatz, aus dem dies stammt. Niemand prüft diese Verknüpfung.',
  'app.doc.units.label': 'Einheit',
  'app.doc.units.sqft': 'ft²',
  'app.doc.units.m2': 'm²',
  'app.doc.units.g': 'g',
  'app.doc.units.kg': 'kg',
  'app.doc.units.lb': 'lb',
  'app.doc.units.oz': 'oz',
  'app.doc.units.sealedAs': 'Versiegelt als {value}',
  'app.doc.units.ambiguous': '„{v}“ kann {a} oder {b} bedeuten. Geben Sie {a} oder {b} ein.',
  'app.doc.units.unknown': '„{u}“ ist keine Einheit für dieses Feld. Möglich: {list}.',
  'app.doc.units.badFormat': 'Geben Sie eine Zahl ein, etwa {a} oder {b}.',
  'app.doc.units.tooSmall': 'Zu klein zum Versiegeln: unter {min}.',
  'app.doc.units.tooBig': 'Zu groß für dieses Feld.',
  'app.doc.chain.aboutNote':
    '„Betrifft“ ist die eigene Angabe des Inhabers, mit diesem Datensatz versiegelt. Weder VeilCore noch Midnight gleicht sie mit dem genannten Datensatz ab. Eine Kette von Datensätzen ist nur so stark wie das eigene Datum und der eigene Prüfcode jedes Datensatzes.',
  'app.doc.chain.carried':
    'Die hier verlinkten Datensätze kamen mit diesem Link, von der Person, die ihn gesendet hat. Der versiegelte Datensatz nennt jeden nur mit seiner Kennung; nichts hier zeigt also, dass ein verlinkter Datensatz der genannte ist.',
  'app.doc.chain.idOnly':
    'Wo dieser Link nur die Kennung eines Datensatzes enthält, zeigt dessen Seite, was das Register von VeilCore zu dieser Kennung meldet, ohne Häkchen. Für ein geprüftes Datum bitten Sie den Inhaber um den eigenen Prüflink dieses Datensatzes.',
  'app.doc.chain.namedAs':
    'Sie haben dies von einem anderen Datensatz aus geöffnet, der es als Datensatz {id} nennt. Nichts im Link bindet diese Kennung an den Prüfcode dieses Datensatzes.',
  'app.doc.chain.askRegistry': 'Ansehen, was das Register von VeilCore zu Datensatz {id} meldet',
  'app.doc.chain.askRegistrySends':
    'Diese Seite sendet die Kennung des Datensatzes an das Register von VeilCore und, in ihrer Adresse, diesen Prüfcode an den Host der Website. Sonst nichts aus diesem Link.',
  'app.doc.chain.next.title': 'Der nächste Schritt der Kette',
  'app.doc.chain.next.text':
    'Versiegeln Sie den nächsten Schritt als eigenen Datensatz, der diesen betrifft. Er erhält sein eigenes Datum.',
  'app.doc.chain.next.grow-batch': 'Eine Anbaucharge hieraus festhalten',
  'app.doc.chain.next.harvest-lot': 'Das zugehörige Erntelos festhalten',
  'app.doc.chain.next.report': 'Den zugehörigen Laborbericht versiegeln',
  'app.doc.chain.title': 'Seine Kette, auf diesem Gerät',
  'app.doc.chain.text':
    'Hier aus den Datensätzen ermittelt, die dieser Browser hält, auch aus denen, die nur auf diesem Gerät aufbewahrt werden. VeilCore wird dafür nichts gefragt, und ein Datensatz, der anderswo liegt, erscheint nicht.',
  'app.doc.chain.up': 'Was dies betrifft',
  'app.doc.chain.down': 'Datensätze, die diesen betreffen',
  'app.doc.chain.none': 'Keine auf diesem Gerät.',
  'app.doc.chain.notHeld': '{name} (nicht auf diesem Gerät)',
  'app.doc.chain.share.title': 'Mit seiner Kette senden',
  'app.doc.chain.share.text':
    'Dieser Link enthält auch die Datensätze, die dieser betrifft, und die, die jene betreffen. Wer ihn prüft, kann so jeden öffnen und sein Datum sehen.',
  'app.doc.chain.share.warn':
    'Wer diesen Link hat, sieht auch alles in jedem dieser Dokument-Datensätze, so wie der Link oben diesen zeigt: {list}. Von einem Datensatz, der kein Dokument ist, enthält er nur die Kennung und den Prüfcode.',
  'app.doc.chain.share.copy': 'Link mit seiner Kette kopieren',
  'app.doc.chain.share.copied': 'Kopiert.',
  'app.doc.local.p6':
    'Wenn es Zahlen hat, können Sie später wählen, daraus eine Tatsache zu belegen. Das veröffentlicht diese Tatsache auf Midnight, über den Gebührendienst von VeilCore, und nur, wenn Sie es für diesen Datensatz einschalten.',
  'app.doc.local.prove.off':
    'Das Belegen einer Tatsache ist für einen Datensatz, der nur auf diesem Gerät aufbewahrt wird, nicht eingeschaltet.',
  'app.doc.local.prove.title': 'Eine Tatsache belegen: Ihre Wahl',
  'app.doc.local.prove.text':
    'Aus, solange Sie es hier nicht einschalten. Ein Beleg veröffentlicht dauerhaft eine Tatsache aus diesem Datensatz auf Midnight, über den Gebührendienst von VeilCore. An das Register von VeilCore wird nichts gesendet. Bevor etwas belegt wird, sehen Sie genau, was veröffentlicht würde.',
  'app.doc.local.prove.choice': '„Eine Tatsache belegen“ für diesen Datensatz anzeigen',
  'app.doc.local.prove.publish.title': 'Was veröffentlicht wird, wenn Sie fortfahren',
  'app.doc.local.prove.publish.range':
    'Auf Midnight, öffentlich und dauerhaft: das Formular „{schema}“, das Feld „{label}“, die Grenze {bound} und die Richtung ({direction}), mit einem Code, der für diesen Datensatz steht. Die Zahl selbst wird nicht veröffentlicht. Jede belegte Grenze grenzt sie weiter ein.',
  'app.doc.local.prove.publish.exact':
    'Auf Midnight, öffentlich und dauerhaft: das Formular „{schema}“, das Feld „{label}“ und die Zahl selbst, {value}, mit einem Code, der für diesen Datensatz steht.',
  'app.doc.local.prove.publish.noBound': 'Geben Sie eine Grenze ein, um genau zu sehen, was veröffentlicht würde.',
  'app.doc.local.prove.publish.route':
    'Es geht von diesem Browser über den Gebührendienst von VeilCore an Midnight; der Dienst sieht, was veröffentlicht wird, und Ihre Netzwerkadresse. An das Register von VeilCore wird nichts gesendet. Die Zahl ist Ihre Eingabe, nicht der Messwert eines Labors.',
  'app.doc.local.prove.direction.atMost': 'höchstens',
  'app.doc.local.prove.direction.atLeast': 'mindestens',
  'app.doc.local.prove.confirmExact': 'Ja, die Zahl selbst veröffentlichen: {value}, auf Midnight, dauerhaft.',
  'app.doc.local.textProved':
    'Nichts, was in diesen Datensatz eingegeben wurde, ging an das Register von VeilCore, weder verschlossen noch offen. Was Sie über seine Zahlen belegt haben, ist auf Midnight öffentlich. Die einzigen Kopien des Datensatzes liegen in diesem Browser und in der Sicherungsdatei, die Sie geprüft haben. Gehen beide verloren, ist der Datensatz weg: VeilCore kann ihn nicht zurückgeben. Eine Sicherungskopie von vor dem Versiegeln enthält ihn nicht, eine Passkey-Kopie enthält ihn in keinem Fall.',
  'app.doc.local.proved':
    'Sie haben gewählt, Tatsachen über die Zahlen dieses Datensatzes zu belegen. Sie gingen über den Gebührendienst von VeilCore an Midnight und sind dauerhaft öffentlich; sie stehen unten. Nichts, was in diesen Datensatz eingegeben wurde, ging an das Register von VeilCore.',
  'app.claim.tie':
    'Was Sie belegen, ist auf Midnight so öffentlich, dass VeilCore und jeder, der den Prüflink dieses Datensatzes hat, es diesem Datensatz zuordnen kann. VeilCore kann es außerdem dem Inhaberschlüssel zuordnen, der den Datensatz datiert hat.',
  'app.doc.local.aboutStaysHere':
    'Dieser Datensatz nennt einen Datensatz, der nur auf diesem Gerät aufbewahrt wird, und muss deshalb selbst nur auf diesem Gerät aufbewahrt werden. Sonst gingen Name und Kennung jenes Datensatzes in der verschlossenen Kopie dieses Datensatzes an VeilCore. Nichts wurde gespeichert oder gesendet.',
  'app.doc.chain.aboutLocalOnly':
    'Um einen Datensatz zu verknüpfen, der nur auf diesem Gerät aufbewahrt wird, bewahren Sie auch diesen nur auf diesem Gerät auf (das Kästchen unten).',
  'app.doc.chain.aboutLocalOnlyWhy':
    'Womit ein Datensatz verknüpft ist, wird in seiner verschlossenen Kopie versiegelt, und die verschlossene Kopie eines gewöhnlichen Datensatzes geht an VeilCore. Name und Kennung des verknüpften Datensatzes würden also dieses Gerät verlassen.',
  'app.doc.check.tooLarge':
    'Dieser Link enthält mehr, als ein Prüflink enthalten kann. Bitten Sie den Absender um den eigenen Link jedes Datensatzes.',
  'app.doc.chain.share.warnLocal':
    'Nichts, was in einen nur auf diesem Gerät aufbewahrten Datensatz eingegeben wurde, ging je an das Register von VeilCore. Wenn Sie diesen Link kopieren, geben Sie die Eingaben jedes solchen Datensatzes, den er enthält (oben markiert, und dieser Datensatz, falls er einer ist), an jeden weiter, der den Link erhält.',
  'app.doc.chain.aboutHolderNote':
    'Wenn Sie einen dieser Links öffnen, wird das Register von VeilCore von Ihrer Netzwerkadresse aus nach der Kennung dieses Datensatzes gefragt. Bei einem Datensatz, der nur auf diesem Gerät aufbewahrt wird, erfährt das Register damit eines mehr: dass dieser Browser ihn nachgeschlagen hat.',
  'app.doc.copy.title': 'Ihre Kopie eines Laborergebnisses',
  'app.doc.copy.text':
    'Eine Kopie eines Ergebnisses, das {lab} aufbewahrt. Das Datum ist das des Labors, nicht Ihres. VeilCore bewahrt diese Kopie auf, kann sie aber nicht für Sie datieren.',
  'app.doc.copy.aLab': 'ein Labor',
  'app.doc.copy.homeLine': 'Kopie eines Ergebnisses, das {lab} aufbewahrt: Das Datum ist das des Labors',
  'app.doc.copy.noExport':
    'Dies ist eine Kopie eines Ergebnisses, das ein Labor aufbewahrt. Sie kann nicht als Ihr Datensatz exportiert werden.',
  'app.doc.copy.delete':
    'Dies ist Ihre Kopie eines Ergebnisses, das das Labor aufbewahrt: Beim Löschen wird nur Ihre Kopie entfernt. Der Datensatz des Labors und sein Datum bleiben.',
  'app.doc.copy.made':
    '„{name}“ wird als Kopie des Ergebnisses von {lab} aufbewahrt: Sie kann nicht für Sie datiert werden.',
  // A harvest lot combined from other lots or split from one: for hemp licensees, Res. ARICCAME 69/2026 Anexo I, arts. 82 (split) and 83 (combined); Anexo V, arts. 8 and 9. No REPROCANN rule sets a procedure (docs/argentina-rules.md).
  'app.doc.chain.f.formed': 'Zusammengeführt oder geteilt',
  'app.doc.chain.formed.none': 'Keines von beiden: direkt aus einer Ernte',
  'app.doc.chain.formed.combined': 'Aus anderen Losen zusammengeführt',
  'app.doc.chain.formed.split': 'Teil eines geteilten Loses',
  'app.doc.chain.formed.help.none':
    'Nur für ein Los, das aus Losen zusammengeführt wurde, oder einen Teil eines geteilten Loses.',
  'app.doc.chain.formed.help.combined':
    'Wählen Sie unten unter „Ausgangslose“ jedes Los, aus dem es zusammengeführt wurde, und geben Sie diesem Los eine eigene ID. Inhaber einer Hanflizenz dürfen Lose nur zusammenführen, wenn jedes Ausgangslos rückverfolgbar bleibt und das neue Los eine eigene ID hat (Res. ARICCAME 69/2026, Anexo I, art. 83; Anexo V, art. 9). Die REPROCANN-Regeln geben dafür kein Verfahren vor: Für einen Verein ist es eine praktische Hilfe.',
  'app.doc.chain.formed.help.split':
    'Wählen Sie unten unter „Ausgangslose“ das Los, aus dem es geteilt wurde. Ein Teil behält meist die ID dieses Loses mit einem Zusatz wie -A oder -B (für Inhaber einer Hanflizenz: Res. ARICCAME 69/2026, Anexo I, art. 82; Anexo V, art. 8). Die REPROCANN-Regeln geben dafür kein Verfahren vor: Für einen Verein ist es eine praktische Hilfe.',
  'app.doc.chain.formed.sealedCombined': 'Wird in den Notizen so versiegelt: Zusammengeführt aus den Losen {lots}.',
  'app.doc.chain.formed.sealedSplit': 'Wird in den Notizen so versiegelt: Geteilt aus Los {lot}.',
  'app.doc.chain.formed.useId': '{id} als ID dieses Loses verwenden',
  'app.doc.chain.need.combined':
    'Ein zusammengeführtes Los braucht mindestens zwei Ausgangslose, gewählt unter „Ausgangslose“.',
  'app.doc.chain.need.split':
    'Ein Teil eines geteilten Loses braucht das eine Los, aus dem er stammt, gewählt unter „Ausgangslose“.',
  'app.doc.k.combinedFrom': 'Zusammengeführt aus den Losen',
  'app.doc.k.splitFrom': 'Geteilt aus Los',
  // ---- fill the numbers from a file (FillFromFile.tsx, veilcore/fill-from-file.ts) ----
  'app.doc.fill.link': 'Aus einer Datei ausfüllen',
  'app.doc.fill.reading': '{name} wird auf diesem Gerät gelesen…',
  'app.doc.fill.tooLarge':
    'Diese Datei ist größer als {mb} MB. Exportieren Sie nur die Zeilen, die Sie brauchen, und versuchen Sie es noch einmal.',
  'app.doc.fill.notSheet': 'Diese Datei ist keine Tabelle. Wählen Sie einen CSV- oder Excel-Export (.xlsx).',
  'app.doc.fill.empty': 'Diese Datei hat keine Zeilen zum Ausfüllen.',
  'app.doc.fill.onDevice': '{name}, nur auf diesem Gerät gelesen. Nichts wird gesendet.',
  'app.doc.fill.title.columns': 'Welche Spalte ist welche?',
  'app.doc.fill.title.rows.grow-batch': 'Welche Charge ist es?',
  'app.doc.fill.title.rows.harvest-lot': 'Welches Los ist es?',
  'app.doc.fill.title.check': 'Vor dem Ausfüllen prüfen',
  'app.doc.fill.columnsHelp':
    'Wählen Sie für jedes Feld die Spalte. Hat die Datei keine für ein Feld, wählen Sie „Keine davon“ und tippen Sie es selbst ein.',
  'app.doc.fill.q.batch.grow-batch': 'Welche Spalte nennt die Charge?',
  'app.doc.fill.q.batch.harvest-lot': 'Welche Spalte nennt das Los?',
  'app.doc.fill.q.plants': 'Welche Spalte ist die Zahl der Pflanzen in der Charge?',
  'app.doc.fill.q.plantsInFlower': 'Welche Spalte ist die Zahl der Pflanzen in Blüte?',
  'app.doc.fill.q.plantsHarvested': 'Welche Spalte ist die Zahl der geernteten Pflanzen?',
  'app.doc.fill.q.wet': 'Welche Spalte ist das Frischgewicht bei der Ernte?',
  'app.doc.fill.q.dry': 'Welche Spalte ist das Trockengewicht?',
  'app.doc.fill.q.unit': 'Die Gewichte in dieser Datei haben keine Einheit. In welcher Einheit sind sie?',
  'app.doc.fill.opt.none': 'Keine davon',
  'app.doc.fill.opt.eachRow': 'Keine davon: jede Zeile ist eine eigene',
  'app.doc.fill.opt.count': 'Die Zeilen dieser Charge zählen',
  'app.doc.fill.opt.unitNone': 'Weiß ich nicht: Ich tippe die Gewichte selbst',
  'app.doc.fill.q.style': 'Wie schreibt diese Datei Zahlen?',
  'app.doc.fill.opt.style.en': '1,234.5: ein Punkt vor den Nachkommastellen',
  'app.doc.fill.opt.style.de': '1.234,5: ein Komma vor den Nachkommastellen',
  'app.doc.fill.styleWhy': '„{v}“ in dieser Datei lässt sich zweifach lesen, daher hängen die Gewichte davon ab.',
  'app.doc.fill.styleUsed.en': 'Zahlen gelesen als 1,234.5 (ein Punkt vor den Nachkommastellen).',
  'app.doc.fill.styleUsed.de': 'Zahlen gelesen als 1.234,5 (ein Komma vor den Nachkommastellen).',
  'app.doc.fill.styleChange': 'Ändern, wie Zahlen gelesen werden',
  'app.doc.fill.like': 'z. B. „{v}“',
  'app.doc.fill.weightLeftNow':
    '„{col}“ ist nicht immer das Trockengewicht. In einem Metrc-Ernteexport ist es das jetzt verbleibende Gewicht: das Frischgewicht abzüglich Abfall und Verpacktem. Wählen Sie es nur, wenn es das Trockengewicht dieses Loses ist.',
  'app.doc.fill.kept':
    'Ihre Antworten werden auf diesem Gerät für Dateien mit denselben Spalten gespeichert. Nichts aus den Zeilen wird gespeichert.',
  'app.doc.fill.remembered': 'Spalten wie beim letzten Mal.',
  'app.doc.fill.cut':
    'Diese Datei hat mehr Zeilen, als hier gelesen werden, daher nur die ersten {n}. Zeilen können nicht gezählt oder addiert werden, eine Zahl aus einer Zeile aber schon.',
  'app.doc.fill.search.grow-batch': 'Ihre Charge finden',
  'app.doc.fill.search.harvest-lot': 'Ihr Los finden',
  'app.doc.fill.noMatch': 'Nichts in der Datei passt zu „{q}“.',
  'app.doc.fill.row': 'Zeile {line}',
  'app.doc.fill.rows.one': '{count} Zeile',
  'app.doc.fill.rows.other': '{count} Zeilen',
  'app.doc.fill.more': '{shown} von {total} werden gezeigt. Tippen Sie, um Ihre zu finden.',
  'app.doc.fill.change': 'Ändern, welche Spalte welche ist',
  'app.doc.fill.notInFile': 'Keine Spalte dafür: Tippen Sie es selbst ein.',
  'app.doc.fill.counted.one': '{count} Zeile gezählt',
  'app.doc.fill.counted.other': '{count} Zeilen gezählt',
  'app.doc.fill.added.one': 'aus {count} Zeile',
  'app.doc.fill.added.other': 'aus {count} Zeilen addiert',
  'app.doc.fill.inFile': '„{v}“ in der Datei',
  'app.doc.fill.p.empty': 'In der Datei leer: Tippen Sie es selbst ein.',
  'app.doc.fill.p.noUnit': '„{v}“ hat keine Einheit: Tippen Sie es selbst ein.',
  'app.doc.fill.p.cut':
    'Nicht gezählt oder addiert: Die Datei hat mehr Zeilen, als hier gelesen werden. Tippen Sie es selbst ein.',
  'app.doc.fill.p.notWhole': '„{v}“ ist keine ganze Zahl: Tippen Sie es selbst ein.',
  'app.doc.fill.p.notNumber': '„{v}“ ist keine Zahl: Tippen Sie es selbst ein.',
  'app.doc.fill.p.left': 'Tippen Sie es selbst ein.',
  'app.doc.fill.addFile': 'Diese Datei auch zu den Dateien des Datensatzes hinzufügen',
  'app.doc.fill.addFileWarn':
    'Aus, solange Sie es nicht ankreuzen. Wer die Datei später von Ihnen bekommt, um den Datensatz zu prüfen, sieht jede Zeile darin, nicht nur diese.',
  'app.doc.fill.go': 'Felder ausfüllen',
  'app.doc.fill.back': 'Zurück',
  'app.doc.fill.cancel': 'Abbrechen',
  'app.doc.fill.next': 'Weiter',
  'app.doc.fill.filled': 'Aus {name} ausgefüllt. Prüfen Sie jede Zahl, bevor Sie versiegeln.',
} satisfies Partial<AppTranslation>;
