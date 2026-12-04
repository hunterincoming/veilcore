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
    'Dabei entstehen neue Schlösser für Ihre Datensätze, und alle Datensätze werden auf einmal umgestellt. Danach öffnen alte Sicherungsdateien, Wiederherstellungsblätter und Passkeys nichts mehr, was VeilCore aufbewahrt.',
  'app.handover.cant':
    'Was jemand schon kopiert hat, solange er Zugang hatte, lässt sich nicht zurückholen. Für Datensätze, die schon auf Midnight datiert sind, kann eine alte Kopie weiterhin „Beweisen Sie es“-Anfragen beantworten.',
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
    'Ihre alte bei VeilCore gespeicherte Kopie konnte nicht gelöscht werden. Sie enthält nur die alten Schlösser, die nichts mehr öffnen. Richten Sie in den Einstellungen eine neue ein.',
  'app.handover.done.records': 'Zurück zu meinen Datensätzen',
  'app.handover.done.settings': 'Zu den Einstellungen',

  'app.handover.problem.offline':
    'Sie sind offline. Es wurde nichts geändert. Versuchen Sie es wieder, wenn Sie online sind.',
  'app.handover.problem.locked':
    'Einige Datensätze lassen sich auf diesem Gerät nicht öffnen. Holen Sie sie zuerst aus Ihrer Sicherungsdatei zurück und wechseln Sie dann die Schlösser.',
  'app.handover.problem.refused':
    'VeilCore hat den Wechsel nicht angenommen, es wurde nichts umgestellt. Versuchen Sie es erneut.',
  'app.handover.problem.elsewhere':
    'Die Schlösser wurden schon auf einem anderen Gerät gewechselt. Öffnen Sie Ihre Datensätze mit der neuesten Sicherungsdatei.',
  'app.handover.problem.noKeys': 'Auf diesem Gerät gibt es keine Datensätze, deren Schlösser sich wechseln lassen.',
  'app.handover.problem.storage':
    'Dieser Browser speichert gerade nichts (der Speicher ist voll oder in einem privaten Fenster gesperrt), daher wurde nichts geändert.',
  'app.handover.problem.notBackedUp': 'Speichern Sie zuerst die neue Sicherungsdatei und öffnen Sie sie wieder.',
  'app.handover.problem.busy':
    'Ihre Datensätze haben sich währenddessen immer wieder geändert. Schließen Sie andere VeilCore-Tabs und versuchen Sie es erneut.',
} satisfies Partial<AppTranslation>;
