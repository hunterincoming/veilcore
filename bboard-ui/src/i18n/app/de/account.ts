// Die Datensätze-App auf Deutsch: bei VeilCore gespeicherte Datensätze (../en/account.ts).
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const account = {
  'app.account.use.deviceLock': 'Sperre dieses Geräts',
  'app.account.use.passkey': 'Passkey verwenden',
  'app.account.deviceLock.hint': 'Der Code, das Gesicht oder der Finger, mit dem Sie Ihr Handy entsperren.',
  'app.account.deviceLock.hintComputer':
    'Das Passwort, die PIN, das Gesicht oder der Finger, mit dem Sie Ihren Computer entsperren.',

  'app.account.sheet.title': 'Sicherungskopie speichern',
  'app.account.sheet.lead': 'Damit Sie Ihre Datensätze zurückbekommen, wenn Sie dieses Gerät verlieren.',
  'app.account.sheet.how':
    'Ihre Datensätze werden bei VeilCore gespeichert, so verschlossen, dass nur Sie sie öffnen können: VeilCore hat den Schlüssel nicht. Ihre anderen Handys und Computer mit demselben Apple- oder Google-Konto öffnen sie ebenfalls. Datensätze, die Sie nur auf diesem Gerät aufbewahren, sind nicht dabei.',
  'app.account.sheet.usePhone':
    'Dieses Gerät kann einen Passkey nicht selbst entsperren. Ihr Browser bietet „Handy verwenden“ an: Scannen Sie den Code mit Ihrem Handy.',
  'app.account.sheet.twice':
    'Ihr Gerät fragt zweimal: einmal, um den Passkey anzulegen, und einmal, um zu prüfen, dass er Ihre Datensätze öffnet.',
  'app.account.sheet.otherWays': 'Andere Wege',
  'app.account.sheet.file': 'Selbst eine Datei aufbewahren',
  'app.account.sheet.fileHint':
    'Eine Datei, die Sie selbst aufbewahren, auf einem USB-Stick oder in einem Passwort-Manager. Auch in den Einstellungen.',
  'app.account.sheet.notNow': 'Nicht jetzt',
  'app.account.sheet.failed': 'Das hat nicht geklappt: {why}',
  'app.account.saved.title': 'Gespeichert.',
  'app.account.saved.text': 'Ihre Datensätze sind bei VeilCore gespeichert. Neue speichern sich von selbst.',
  'app.account.saved.bound':
    'Nur dieses Gerät kann Ihre gespeicherten Datensätze öffnen: Wird es verloren, ersetzt oder zurückgesetzt, brauchen Sie Ihr Wiederherstellungsblatt.',
  'app.account.saved.download': 'Kopie herunterladen',
  'app.account.saved.done': 'Fertig',

  'app.account.line.none': '<b>Sicherungskopie noch nicht gespeichert.</b>',
  'app.account.line.fix': 'Jetzt speichern',
  'app.account.line.older':
    '<b>Entsperren Sie Ihre gespeicherten Datensätze einmal, damit weiter gespeichert wird.</b>',
  'app.account.line.locked':
    '<b>Das Speichern ist auf diesem Gerät pausiert.</b> Öffnen Sie Ihre Datensätze einmal, um weiterzumachen.',
  'app.account.line.continue': 'Weiter',
  'app.account.line.missing':
    '<b>Ihre bei VeilCore gespeicherten Datensätze sind nicht mehr auf dem Server.</b> Speichern Sie sie erneut.',
  'app.account.line.saveAgain': 'Erneut speichern',
  'app.account.line.slotMissing':
    '<b>Ein Weg, Ihre gespeicherten Datensätze zu öffnen, fehlt auf dem Server von VeilCore oder wurde verändert.</b> Richten Sie es neu ein.',
  'app.account.line.serverOlder':
    '<b>Auf dem Server von VeilCore stimmt etwas nicht.</b> Ihre Datensätze auf diesem Gerät sind in Ordnung, und es wurde nichts geändert. Laden Sie zur Sicherheit eine Kopie herunter.',
  'app.account.line.failing':
    '<b>Die Sicherungskopie konnte nicht gespeichert werden.</b> {why} Es wird von selbst erneut versucht.',
  'app.account.line.tryNow': 'Jetzt versuchen',
  'app.account.line.bound':
    '<b>Nur dieses Gerät kann Ihre gespeicherten Datensätze öffnen.</b> Erstellen Sie ein Wiederherstellungsblatt, damit Sie sie zurückbekommen, falls Sie es verlieren.',
  'app.account.line.download': 'Kopie herunterladen',
  'app.account.line.deviceOnly.one':
    '<b>{count} Datensatz ist nur auf diesem Gerät.</b> Laden Sie eine Kopie herunter, um ihn zu sichern.',
  'app.account.line.deviceOnly.other':
    '<b>{count} Datensätze sind nur auf diesem Gerät.</b> Laden Sie eine Kopie herunter, um sie zu sichern.',
  'app.account.line.stale':
    'Ihr {device} hat seit dem {date} nicht gespeichert. Wenn Sie das Gerät noch nutzen, öffnen Sie VeilCore darauf.',
  'app.account.line.gone': 'Dieses Gerät entfernen',
  'app.account.line.unknownSlot':
    '<b>Etwas, das Sie nicht hinzugefügt haben, kann Ihre gespeicherten Datensätze öffnen.</b>',
  'app.account.line.seeSettings': 'Zu den Einstellungen',

  'app.account.device.iphone': 'iPhone',
  'app.account.device.ipad': 'iPad',
  'app.account.device.android': 'Android-Handy',
  'app.account.device.mac': 'Mac',
  'app.account.device.windows': 'Windows-Computer',
  'app.account.device.linux': 'Computer',
  'app.account.device.other': 'anderes Gerät',

  'app.account.restore.lead': 'Öffnen Sie Ihre Datensätze auf diesem Gerät.',
  'app.account.restore.usePhone':
    'Auf einem Computer, der einen Passkey nicht selbst entsperren kann? Wählen Sie im Fenster, das sich öffnet, „Handy verwenden“ und scannen Sie den Code mit Ihrem Handy.',
  'app.account.restore.oldName': 'Passkey früher auf {host} angelegt? Hier versuchen',
  'app.account.restore.otherWays': 'Andere Wege',
  'app.account.restore.found':
    'Ihre am {date} bei VeilCore gespeicherten Datensätze wurden gefunden. Auf dieses Gerät holen?',
  'app.account.restore.bring': 'Hierher holen',
  'app.account.restore.notThis': 'Nicht diese',
  'app.account.restore.welcome.one': 'Willkommen zurück. {count} Datensatz ist hier.',
  'app.account.restore.welcome.other': 'Willkommen zurück. {count} Datensätze sind hier.',
  'app.account.restore.elsewhere.one':
    '{count} Datensatz wird nur auf Ihrem {device} aufbewahrt und darum hier nicht gezeigt. Öffnen Sie ihn dort.',
  'app.account.restore.elsewhere.other':
    '{count} Datensätze werden nur auf Ihrem {device} aufbewahrt und darum hier nicht gezeigt. Öffnen Sie sie dort.',
  'app.account.restore.savedOn': 'Aus Ihren am {date} bei VeilCore gespeicherten Datensätzen.',

  'app.settings.title': 'Einstellungen',
  'app.settings.link': 'Einstellungen',
  'app.settings.account.title': 'Bei VeilCore gespeichert',
  'app.settings.account.on': 'Gespeichert am {date}. Neue Datensätze speichern sich von selbst.',
  'app.settings.account.bound': 'Gespeichert am {date}, aber nur dieses Gerät kann es öffnen.',
  'app.settings.account.off':
    'Nicht eingerichtet. Speichern Sie Ihre Datensätze bei VeilCore, damit Sie sie auf einem neuen Handy zurückbekommen.',
  'app.settings.account.why':
    'Ihre Datensätze liegen verschlossen auf dem Server von VeilCore, und nur Sie können sie öffnen. Sie kommen von dort zurück, das funktioniert also, solange VeilCore läuft. Eine heruntergeladene Kopie funktioniert auch ohne VeilCore.',
  'app.settings.ways.title': 'Wege, sie zu öffnen',
  'app.settings.ways.synced':
    'Passkey auf Ihren Geräten mit demselben Apple- oder Google-Konto · hinzugefügt am {date}',
  'app.settings.ways.bound': 'Passkey nur auf einem Gerät · hinzugefügt am {date}',
  'app.settings.ways.unknown.one':
    '{count} Weg, den Sie nicht hinzugefügt haben, kann Ihre gespeicherten Datensätze öffnen. Wenn nicht Sie ihn hinzugefügt haben, beenden Sie das Speichern bei VeilCore und richten Sie es neu ein.',
  'app.settings.ways.unknown.other':
    '{count} Wege, die Sie nicht hinzugefügt haben, können Ihre gespeicherten Datensätze öffnen. Wenn nicht Sie sie hinzugefügt haben, beenden Sie das Speichern bei VeilCore und richten Sie es neu ein.',
  'app.settings.devices.title': 'Ihre Geräte',
  'app.settings.devices.line': '{device} · zuletzt gespeichert am {date}',
  'app.settings.devices.here': '{device} (dieses) · zuletzt gespeichert am {date}',
  'app.settings.stop': 'Nicht mehr bei VeilCore speichern',
  'app.settings.stopConfirm':
    'Ihre bei VeilCore gespeicherten Datensätze löschen? Dieses Gerät behält sie. Ihre anderen Geräte speichern nicht mehr, und das erste, das wieder speichert, richtet eine neue Kopie ein. Ihre Wiederherstellungsblätter funktionieren nicht mehr. Der Passkey bleibt in den Einstellungen Ihres Handys.',
  'app.settings.stopped': 'Gelöscht. Ihre Datensätze bleiben auf diesem Gerät.',
  'app.settings.file.title': 'Kopie herunterladen',
  'app.settings.file.text':
    'Eine Datei, die Sie selbst aufbewahren. Sie funktioniert ohne VeilCore und ist der einzige andere Ort, an dem nur auf diesem Gerät aufbewahrte Datensätze gespeichert sind.',
  'app.settings.file.button': 'Kopie herunterladen',
  'app.wipe.remove.title': 'VeilCore von diesem Gerät entfernen',
  'app.wipe.remove.text':
    'Löscht alles, was VeilCore in diesem Browser aufbewahrt: die Schlüssel, die Ihre Datensätze öffnen, Ihre Datensätze und Entwürfe, nur hier aufbewahrte Dokumente, noch nicht gesendete Änderungen und die Offline-Kopie der Website. Tun Sie das, bevor Sie dieses Gerät jemand anderem geben.',
  'app.wipe.remove.stays':
    'Ihre verschlossenen Datensätze bleiben bei VeilCore. Zurück bekommen Sie sie nur mit Ihrer Sicherungsdatei oder Ihrer gespeicherten Kopie.',
  'app.wipe.remove.button': 'Von diesem Gerät entfernen',
  'app.wipe.startOver.title': 'Mit neuen, leeren Datensätzen neu beginnen?',
  'app.wipe.startOver.text':
    'Dieser Browser vergisst Ihre jetzigen Schlüssel und alles, was mit ihnen aufbewahrt wird. Die neuen Datensätze bekommen neue Schlüssel, sodass nichts sie mit den jetzigen verbindet.',
  'app.wipe.startOver.stays':
    'Ihre jetzigen Datensätze bleiben verschlossen bei VeilCore. Zurück bekommen Sie sie nur mit Ihrer Sicherungsdatei oder Ihrer gespeicherten Kopie. Um dieses Gerät ganz zu leeren, nutzen Sie „VeilCore von diesem Gerät entfernen“ in den Einstellungen.',
  'app.wipe.startOver.button': 'Neu beginnen',
  'app.wipe.startOver.partial':
    'Neu begonnen, aber einiges der alten Datensätze ließ sich nicht löschen, solange VeilCore in einem anderen Tab offen ist. Schließen Sie alle VeilCore-Tabs und öffnen Sie VeilCore neu.',
  'app.wipe.backedUp':
    'Eine geprüfte Sicherungskopie enthält Ihre Schlüssel und alles andere, was eine Sicherungskopie aufnimmt.',
  'app.wipe.notBackedUp':
    'Noch ist nicht alles hier in einer geprüften Sicherungskopie. Was fehlt, lässt sich nicht zurückholen.',
  'app.wipe.saveBackup': 'Zuerst eine Sicherungskopie speichern',
  'app.wipe.goOn':
    'Ohne Sicherungskopie weitermachen. Mir ist klar, dass sich diese Datensätze dann nicht mehr öffnen lassen.',
  'app.wipe.unsent.one': '{count} Änderung wurde noch nicht an VeilCore gesendet. Sie geht verloren.',
  'app.wipe.unsent.other': '{count} Änderungen wurden noch nicht an VeilCore gesendet. Sie gehen verloren.',
  'app.wipe.deviceOnly.one':
    '{count} Dokument ist nur auf diesem Gerät und in keiner geprüften Sicherungskopie. Es geht verloren.',
  'app.wipe.deviceOnly.other':
    '{count} Dokumente sind nur auf diesem Gerät und in keiner geprüften Sicherungskopie. Sie gehen verloren.',
  'app.wipe.lost.recordKeys.one':
    'Ein Datensatz hat Schlüssel, die keine geprüfte Sicherungskopie enthält. Sie werden gelöscht, und dieser Datensatz lässt sich nicht mehr öffnen.',
  'app.wipe.lost.recordKeys.other':
    '{count} Datensätze haben Schlüssel, die keine geprüfte Sicherungskopie enthält. Sie werden gelöscht, und diese Datensätze lassen sich nicht mehr öffnen.',
  'app.wipe.lost.labKey':
    'Der Signaturschlüssel Ihres Labors ist in keiner geprüften Sicherungskopie. Er wird gelöscht, und niemand kann damit noch als Ihr Labor signieren.',
  'app.wipe.lost.deliveries.one':
    'Eine Lieferung, die Sie als Labor erhalten haben, ist in keiner geprüften Sicherungskopie. Ohne sie können Sie ihren Laborbericht nicht zurücksenden.',
  'app.wipe.lost.deliveries.other':
    '{count} Lieferungen, die Sie als Labor erhalten haben, sind in keiner geprüften Sicherungskopie. Ohne sie können Sie ihre Laborberichte nicht zurücksenden.',
  'app.wipe.lost.heldLicenses.one':
    'Eine Lizenz, die Sie halten, ist in keiner geprüften Sicherungskopie. Ohne sie können Sie diese Lizenz nicht mehr zeigen oder nutzen.',
  'app.wipe.lost.heldLicenses.other':
    '{count} Lizenzen, die Sie halten, sind in keiner geprüften Sicherungskopie. Ohne sie können Sie diese Lizenzen nicht mehr zeigen oder nutzen.',
  'app.wipe.lost.issuerDeals.one':
    'Die Schlüssel einer Lizenz, die Sie vergeben haben, sind in keiner geprüften Sicherungskopie. Ohne sie können Sie bei diesem Vertrag nichts mehr tun.',
  'app.wipe.lost.issuerDeals.other':
    'Die Schlüssel von {count} Lizenzen, die Sie vergeben haben, sind in keiner geprüften Sicherungskopie. Ohne sie können Sie bei diesen Verträgen nichts mehr tun.',
  'app.wipe.lost.lender':
    'Ihr Kreditgeber-Schlüssel und Ihre Ansprüche sind in keiner geprüften Sicherungskopie. Ohne sie kann niemand diese Ansprüche freigeben.',
  'app.wipe.lost.receiving.one':
    'Sie empfangen noch eine Lieferung, und keine geprüfte Sicherungskopie enthält ihren Code. Der Code wird gelöscht, und ohne ihn lässt sich die Lieferung nicht abschließen.',
  'app.wipe.lost.receiving.other':
    'Sie empfangen noch {count} Lieferungen, und keine geprüfte Sicherungskopie enthält ihre Codes. Die Codes werden gelöscht, und ohne sie lassen sich diese Lieferungen nicht abschließen.',
  'app.wipe.lost.unsure.one':
    'Eine Änderung an einem Datensatz ist noch nicht gespeichert: Seine Korrektur bekam keine klare Antwort. Sie wird aus diesem Browser gelöscht.',
  'app.wipe.lost.unsure.other':
    'Änderungen an {count} Datensätzen sind noch nicht gespeichert: Ihre Korrekturen bekamen keine klare Antwort. Sie werden aus diesem Browser gelöscht.',
  'app.wipe.working': 'Wird gelöscht …',
  'app.wipe.done.title': 'VeilCore wurde von diesem Gerät entfernt',
  'app.wipe.done.text':
    'Dieser Browser enthält Ihre Schlüssel, Datensätze, Entwürfe und die Offline-Kopie der Website nicht mehr.',
  'app.wipe.done.stays':
    'Anderswo noch vorhanden: Ihre verschlossenen Datensätze bei VeilCore, Ihre gespeicherte Kopie, falls Sie eine eingerichtet haben, und jede Sicherungsdatei, die Sie gespeichert haben. Liegt eine Sicherungsdatei in den Downloads dieses Geräts, löschen Sie sie auch oder bringen Sie sie an einen sicheren Ort.',
  'app.wipe.done.browser':
    'Ihr Browser kann noch Kopien der Seiten dieser Website aufbewahren, Ihren Browserverlauf, und einen Passkey, den Sie für VeilCore gespeichert haben. Um auch diese zu entfernen, löschen Sie die Daten dieser Website und Ihren Browserverlauf in den Einstellungen Ihres Browsers und den Passkey in den Passwort-Einstellungen Ihres Geräts.',
  'app.wipe.done.partial':
    'Einige Teile ließen sich nicht löschen, solange VeilCore in einem anderen Tab offen ist. Schließen Sie alle VeilCore-Tabs und löschen Sie dann die Daten dieser Website in den Einstellungen Ihres Browsers.',
  'app.wipe.done.close': 'Sie können diesen Tab jetzt schließen.',
  'app.wipe.done.home': 'Zur Startseite',
  'app.settings.devices.removeConfirm':
    'Ihr Gerät „{device}“ von dieser Liste entfernen? Speichert es wieder, erscheint es wieder.',
  'app.account.line.healed':
    'Auf dem Server von VeilCore stimmte etwas nicht. Ihre neueste Kopie wurde wieder gespeichert, und nichts ging verloren.',
  'app.account.line.ok': 'OK',
  'app.account.line.deletedHere.one':
    '<b>{count} Datensatz hier wurde auf Ihrem anderen Gerät gelöscht.</b> Hier behalten?',
  'app.account.line.deletedHere.other':
    '<b>{count} Datensätze hier wurden auf Ihrem anderen Gerät gelöscht.</b> Hier behalten?',
  'app.account.line.keepThem': 'Behalten',
  'app.account.restore.deleted.one':
    '{count} Datensatz wurde auf Ihren anderen Geräten gelöscht und wird nicht hierher geholt.',
  'app.account.restore.deleted.other':
    '{count} Datensätze wurden auf Ihren anderen Geräten gelöscht und werden nicht hierher geholt.',
  'app.account.restore.bringAnyway': 'Trotzdem hierher holen',
  'app.account.restore.adoptFailed':
    'Ihre Datensätze sind hier, aber dieses Gerät konnte nicht mit dem Speichern bei VeilCore beginnen: {why}',
  'app.account.restore.tryAgain': 'Erneut versuchen',
  'app.account.restore.tryWww': 'Zuerst www.veilcore.org genutzt? Öffnen Sie diese Seite dort.',
  'app.settings.ways.tag': 'In Ihren Passwörtern „VeilCore: unlocks your records · {tag}“ genannt',
  'app.settings.passkeyCheck':
    'Funktioniert ein Passkey auf einem Gerät nicht? <link>Passkey-Unterstützung dieses Browsers prüfen</link>.',
  'app.account.sheet.passkeyCheck':
    'Wenn das wieder passiert, <link>prüfen Sie die Passkey-Unterstützung dieses Browsers</link>. Die Seite zeigt, was dieser Browser und dieses Gerät können, und sendet nichts.',
  // The way in, as a fragment after “with” (Home's first card, the live test on Windows).
  'app.account.how.deviceLock': 'der Sperre dieses Geräts',
  'app.account.how.passkey': 'einem Passkey',
  'app.account.line.off':
    '<b>Das Speichern bei VeilCore ist aus.</b> Ihre gespeicherte Kopie wurde gelöscht, vielleicht mit „Nicht mehr bei VeilCore speichern“ auf einem anderen Gerät.',
} satisfies Partial<AppTranslation>;
