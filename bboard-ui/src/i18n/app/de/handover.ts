// Die Datensätze-App auf Deutsch: die Schlösser wechseln (../en/handover.ts).
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const handover = {
  'app.handover.settings.title': 'Schlösser wechseln',
  'app.handover.settings.text':
    'Wenn jemand geht, der Ihre Sicherungsdatei, Ihr Wiederherstellungsblatt oder einen Passkey hatte, wechseln Sie die Schlösser. Seine Kopien öffnen Ihre Datensätze dann nicht mehr.',
  'app.handover.settings.button': 'Schlösser wechseln',

  'app.handover.title': 'Schlösser wechseln',
  'app.handover.lead':
    'Für den Fall, dass jemand geht, der Ihre Sicherungsdatei, Ihr Wiederherstellungsblatt oder einen Passkey hatte: eine Koordinatorin, ein Mitarbeiter, ein verlorenes Handy.',
  'app.handover.what':
    'Dabei entstehen neue Schlösser für Ihre Datensätze, und alle Datensätze werden auf einmal umgestellt. Danach öffnen alte Sicherungsdateien, Wiederherstellungsblätter und Passkeys Ihre Datensätze nicht mehr (unten: was sie weiterhin öffnen).',
  'app.handover.cant':
    'Was jemand schon kopiert hat, solange er Zugang hatte, lässt sich nicht zurückholen. Und eine alte Sicherungsdatei öffnet weiterhin einiges, das keine Datensätze sind: Kanäle von Lizenzgeschäften (sie kann dort weiter Lizenzgebührenabrechnungen lesen und senden), den Signaturschlüssel eines Labors (sie kann weiter als Ihr Labor signieren) und die Anspruchsschlüssel eines Kreditgebers. Für Datensätze, die schon auf Midnight datiert sind, kann sie weiterhin „Beweisen Sie es“-Anfragen beantworten. Eine alte bei VeilCore gespeicherte Kopie, die nicht gelöscht werden konnte, oder eine ältere Passkey-Kopie enthält dasselbe.',
  'app.handover.others':
    'Ihre anderen Handys und Computer brauchen die neue Sicherungsdatei, um Ihre Datensätze wieder zu öffnen.',

  'app.handover.step.backup': '1. Neue Sicherungsdatei speichern',
  'app.handover.step.backupText':
    'Sie enthält die neuen Schlösser. Sie ist immer mit einem Passwort gesperrt, weil sie alles öffnet.',
  'app.handover.save': 'Neue Sicherungsdatei speichern',
  'app.handover.saving': 'Die Datei wird erstellt…',
  'app.handover.checkText': 'Öffnen Sie jetzt die gespeicherte Datei, damit wir wissen, dass sie funktioniert.',
  'app.handover.checked': 'Geprüft. Die neue Datei öffnet Ihre Datensätze.',

  'app.handover.step.change': '2. Schlösser wechseln',
  'app.handover.start': 'Schlösser jetzt wechseln',
  'app.handover.confirm':
    'Schlösser wechseln? Alte Sicherungsdateien, Wiederherstellungsblätter und Passkeys funktionieren dann nicht mehr. Das lässt sich nicht rückgängig machen.',
  'app.handover.progress.reading': 'Ihre Datensätze werden gelesen…',
  'app.handover.progress.sealing': '{done} von {of} werden gesperrt…',
  'app.handover.progress.sending': '{done} von {of} werden gesendet…',
  'app.handover.progress.moving': 'Alles wird umgestellt…',
  'app.handover.progress.finishing': 'Wird abgeschlossen…',
  'app.handover.progress.keepOpen':
    'Lassen Sie diese Seite offen. Bricht es ab, geht nichts verloren: Öffnen Sie sie wieder, um weiterzumachen.',
  'app.handover.resume': 'Ein Schlosswechsel wurde hier begonnen und nicht beendet. Es ist nichts verloren.',
  'app.handover.resumeButton': 'Weitermachen',
  'app.handover.stop': 'Abbrechen und die alten Schlösser behalten',

  'app.handover.done.title': 'Fertig. Die Schlösser sind gewechselt.',
  'app.handover.done.text':
    'Alte Sicherungsdateien, Wiederherstellungsblätter und Passkeys öffnen Ihre Datensätze nicht mehr. Bewahren Sie die neue Datei und ihr Passwort sicher auf.',
  'app.handover.done.copy':
    'Ihre bei VeilCore gespeicherte Kopie ist mit den alten Schlössern gelöscht worden. Richten Sie sie in den Einstellungen neu ein, um Ihre Datensätze auf einem neuen Handy zurückzubekommen.',
  'app.handover.done.copyFailed':
    'Ihre alte bei VeilCore gespeicherte Kopie konnte nicht gelöscht werden. Sie enthält, was die alte Sicherungsdatei enthält: Ihre Datensätze öffnet sie nicht mehr, aber weiterhin Ihre Kanäle von Lizenzgeschäften, den Signaturschlüssel eines Labors und die Anspruchsschlüssel eines Kreditgebers. Löschen Sie sie in den Einstellungen auf einem Gerät, das sie noch hat, oder wenden Sie sich an VeilCore, und richten Sie eine neue ein.',
  'app.handover.done.records': 'Zurück zu meinen Datensätzen',
  'app.handover.done.settings': 'Zu den Einstellungen',

  'app.handover.problem.offline':
    'Sie sind offline. Es wurde nichts geändert. Versuchen Sie es wieder, wenn Sie online sind.',
  'app.handover.problem.locked':
    'Einige Datensätze lassen sich auf diesem Gerät nicht öffnen. Holen Sie sie zuerst aus Ihrer Sicherungsdatei zurück und wechseln Sie dann die Schlösser.',
  'app.handover.problem.refused':
    'VeilCore hat den Wechsel nicht angenommen, es wurde nichts umgestellt. Versuchen Sie es erneut.',
  'app.handover.problem.elsewhere':
    'Die Schlösser wurden schon gewechselt, auf einem anderen Ihrer Geräte oder von jemand anderem, der die alte Sicherungsdatei hat. Waren Sie es nicht, wenden Sie sich sofort an VeilCore und nennen Sie die beiden Codes unten. Waren Sie es, öffnen Sie Ihre Datensätze mit der neuesten Sicherungsdatei.',
  'app.handover.problem.noKeys': 'Auf diesem Gerät gibt es keine Datensätze, deren Schlösser sich wechseln lassen.',
  'app.handover.problem.storage':
    'Dieser Browser speichert gerade nichts (der Speicher ist voll oder in einem privaten Fenster gesperrt), daher wurde nichts geändert.',
  'app.handover.problem.notBackedUp': 'Speichern Sie zuerst die neue Sicherungsdatei und öffnen Sie sie wieder.',
  'app.handover.problem.busy':
    'Ihre Datensätze haben sich währenddessen immer wieder geändert. Schließen Sie andere VeilCore-Tabs und versuchen Sie es erneut.',
  'app.handover.first':
    'Wer die alte Sicherungsdatei noch hat, könnte die Schlösser vor Ihnen wechseln. Tun Sie es, sobald jemand geht. Kommt er Ihnen zuvor, wenden Sie sich an VeilCore: Ein solcher Wechsel lässt sich rückgängig machen.',
  'app.handover.codes': 'Codes für VeilCore (keine Schlüssel, sie öffnen nichts): alt {old}, neu {new}',
  'app.handover.problem.waiting':
    'Einige auf diesem Gerät erstellte oder geänderte Datensätze sind noch nicht bei VeilCore angekommen. Lassen Sie sie zuerst senden (bleiben Sie online und lassen Sie die App offen) und wechseln Sie dann die Schlösser.',
  'app.handover.keyChanged':
    'Die Schlösser dieser Datensätze wurden auf einem anderen Gerät gewechselt, daher kann dieses sie nicht mehr öffnen. Öffnen Sie hier die neueste Sicherungsdatei, um weiterzumachen. Hat sie niemand gewechselt, dem Sie vertrauen, wenden Sie sich an VeilCore.',
  'app.handover.keyChangedRestore': 'Neue Sicherungsdatei öffnen',
  'app.handover.problem.tooSoon':
    'Diese Schlösser wurden vor weniger als einem Tag gewechselt und können noch nicht erneut gewechselt werden. Versuchen Sie es nach {time} wieder.',
  'app.handover.problem.keptCopies':
    'VeilCore legt zuerst einige Ihrer Datensätze zurück oder klärt sie, die es nach der Rückgängigmachung oder ihrer Rücknahme nicht sofort zurückgeben konnte. Ihr Schlosswechsel kann abgeschlossen werden, sobald das erledigt ist: Öffnen Sie diese Seite später erneut und tippen Sie auf „Weitermachen“. Wenn Sie glauben, dass jemand anderes Ihren Schlüssel hat, wenden Sie sich jetzt an VeilCore.',
  'app.handover.problem.onHold':
    'VeilCore hält diese Datensätze fest, während es einen Schlosswechsel rückgängig macht, den jemand anderes vorgenommen hat. Wenden Sie sich an VeilCore, bevor Sie es erneut versuchen.',
  'app.handover.problem.onHoldUntil':
    'VeilCore hält diese Datensätze fest, nachdem es einen Schlosswechsel eines anderen rückgängig gemacht hat. Bis {time} kann nur der Wechsel weitergehen, der VeilCore genannt wurde: Ist es Ihrer, tippen Sie auf „Weitermachen“ auf dem Gerät, auf dem er begonnen wurde. Sonst wenden Sie sich an VeilCore.',
  'app.handover.problem.unsupported':
    'VeilCore kann die Schlösser noch nicht wechseln: Sein Server wurde dafür noch nicht aktualisiert. Es wurde nichts gespeichert oder gesendet. Versuchen Sie es in ein paar Tagen erneut.',
  'app.handover.restoreElsewhere':
    'Die Schlösser der Datensätze dieses Geräts wurden auf andere gewechselt als die in dieser Datei, daher behält dieses Gerät seine alten Schlösser. Es wurde nichts geändert. Hat sie niemand gewechselt, dem Sie vertrauen, war es vielleicht jemand mit Ihrer alten Sicherungsdatei: Wenden Sie sich an VeilCore und bewahren Sie diese Datei auf.',
  'app.handover.problem.heldNewKey':
    'VeilCore hält diese Datensätze fest, nachdem es einen Schlosswechsel eines anderen rückgängig gemacht hat. Ihre neuen Schlösser sind erstellt. Nennen Sie VeilCore die beiden Codes unten, damit es sie zulassen kann, prüfen Sie dann die neue Sicherungsdatei und tippen Sie auf „Weitermachen“.',
  'app.handover.keyChangedCodes':
    'Hat sie niemand gewechselt, dem Sie vertrauen, öffnen Sie hier „Schlösser wechseln“: Es erstellt neue Schlösser und zeigt zwei Codes für VeilCore, damit es den Wechsel rückgängig machen kann.',
  'app.handover.heldHome':
    'VeilCore hält diese Datensätze fest, nachdem es einen Schlosswechsel eines anderen rückgängig gemacht hat, daher lässt sich noch nichts Neues speichern. Um Ihren Wechsel abzuschließen, öffnen Sie „Schlösser wechseln“ auf dem Gerät, auf dem er begonnen wurde, und tippen Sie auf „Weitermachen“. Haben Sie keinen begonnen, öffnen Sie hier „Schlösser wechseln“ und nennen Sie VeilCore die beiden Codes, die es zeigt.',
  'app.handover.stopConfirm':
    'Den Schlosswechsel abbrechen? An VeilCore wurde nichts gesendet. Ihre alten Schlösser funktionieren weiter, und die neue Sicherungsdatei, die Sie gespeichert haben, öffnet nichts: Sie können sie löschen.',
} satisfies Partial<AppTranslation>;
