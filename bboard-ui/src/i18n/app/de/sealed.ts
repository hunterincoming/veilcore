// German (Sie). DRAFT: machine-assisted, to be checked by a fluent speaker before publishing
// (docs/translations/README.md). Terms as in ../../de.ts; "locked" is verschlossen, as for
// lab reports.
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const sealed = {
  'app.sealed.refuse.noKey':
    'dieser Browser hat den Schlüssel für Ihre Datensätze nicht, daher wurde nichts gespeichert. Stellen Sie zuerst Ihre Sicherungsdatei wieder her.',
  'app.sealed.refuse.noKeyPasskey':
    'dieser Browser hat den Schlüssel für Ihre Datensätze nicht, daher wurde nichts gespeichert. Holen Sie zuerst Ihre Datensätze zurück: mit {how} oder mit der gespeicherten Sicherungsdatei.',
  'app.sealed.refuse.mismatch': 'er passt nicht zu seinem Prüfcode und wurde daher nicht gespeichert',
  'app.sealed.refuse.namesKept':
    'er nennt einen Datensatz, der nur auf diesem Gerät aufbewahrt wird, und wurde daher nicht gespeichert. Seine verschlossene Kopie enthielte Name und Kennung jenes Datensatzes',
  'app.sealed.mismatch':
    'Dieser Datensatz passt nicht zu seinem Prüfcode: Er wurde möglicherweise nach dem Versiegeln geändert. Er wird nicht erneut gespeichert, gesendet oder geteilt.',
  'app.sealed.alreadyCorrected':
    'Dieser Datensatz wurde bereits korrigiert, in einem anderen Tab oder auf einem anderen Gerät. Öffnen Sie die neueste Fassung, um sie zu korrigieren.',
  'app.sealed.correctedSameWay':
    'Dieser Datensatz wurde bereits auf dieselbe Weise korrigiert, in einem anderen Tab oder auf einem anderen Gerät. Ihre Begründung wurde nicht mit gespeichert. Öffnen Sie die neueste Fassung, um sie anzusehen.',
  'app.sealed.correctNeedsConnection':
    'Zum Korrigieren eines Datensatzes ist eine Verbindung nötig: VeilCore prüft zuerst, dass er nicht in einem anderen Tab oder auf einem anderen Gerät korrigiert wurde. Es wurde nichts geändert. Versuchen Sie es erneut, wenn Sie online sind.',
  'app.sealed.correctionConnectionLost':
    'Die Verbindung brach ab, während diese Korrektur gespeichert wurde, daher wird sie hier nicht zum späteren Senden aufbewahrt. Dieser Datensatz wird erst wieder gespeichert, wenn VeilCore sagen kann, ob die Korrektur angekommen ist; sobald Sie online sind, zeigt der Datensatz sie an, falls ja.',
  'app.sealed.correctionNotStored':
    'Dieser Datensatz wurde in einem anderen Tab oder auf einem anderen Gerät geändert, während die Korrektur gespeichert wurde, daher wurde die Korrektur nicht gespeichert. Es wurde nichts geändert. Der Datensatz wird so angezeigt, wie er jetzt ist: Prüfen Sie ihn und korrigieren Sie ihn dann erneut.',
  'app.sealed.locked.title.one': '{count} verschlossener Datensatz',
  'app.sealed.locked.title.other': '{count} verschlossene Datensätze',
  'app.sealed.locked.pageTitle': 'Dieser Datensatz ist verschlossen',
  'app.sealed.locked.text':
    'Dieser Browser hat den Schlüssel für diese Datensätze nicht. Stellen Sie die Sicherungsdatei wieder her, die Sie nach dem {date} gespeichert haben. VeilCore kann sie nicht für Sie öffnen.',
  'app.sealed.locked.textPasskey':
    'Dieser Browser hat den Schlüssel für diese Datensätze nicht. Holen Sie sie mit {how} zurück, oder stellen Sie die Sicherungsdatei wieder her, die Sie nach dem {date} gespeichert haben. VeilCore kann sie nicht für Sie öffnen.',
  'app.sealed.locked.textNoDate':
    'Dieser Browser hat den Schlüssel für diese Datensätze nicht. Stellen Sie Ihre neueste Sicherungsdatei wieder her. VeilCore kann sie nicht für Sie öffnen.',
  'app.sealed.locked.textNoDatePasskey':
    'Dieser Browser hat den Schlüssel für diese Datensätze nicht. Holen Sie sie mit {how} zurück, oder stellen Sie Ihre neueste Sicherungsdatei wieder her. VeilCore kann sie nicht für Sie öffnen.',
  'app.sealed.locked.cantChange':
    'Ein verschlossener Datensatz kann nicht geändert oder gesendet werden. Sie können ihn löschen.',
  'app.sealed.locked.restore': 'Sicherungskopie wiederherstellen',
  'app.sealed.locked.unnamed': 'Name verschlossen',
  'app.sealed.locked.delete': 'Löschen',
  'app.sealed.locked.deleteConfirm':
    'Datensatz {name} aus VeilCore löschen? Er lässt sich in diesem Browser nicht öffnen, und nach dem Löschen kann ihn niemand zurückholen.',
  'app.sealed.locked.deleted': 'Gelöscht.',
  'app.sealed.locked.deleteFailed': 'Er wurde nicht gelöscht: {error}',
  'app.sealed.locked.deleteUnknown':
    'VeilCore hat nicht rechtzeitig geantwortet, daher ist noch nicht bekannt, ob es gelöscht wurde. Sobald Sie online sind, tippen Sie erneut auf „Löschen“, um es zu prüfen.',
  'app.sealed.lockedAgreements.title.one': '{count} verschlossene Vereinbarung',
  'app.sealed.lockedAgreements.title.other': '{count} verschlossene Vereinbarungen',
  'app.sealed.lockedAgreements.text':
    'Dieser Browser hat den Schlüssel für diese Vereinbarungen (Lizenzen, Laborübergaben oder Weitergaben an Züchter) nicht. Stellen Sie Ihre neueste Sicherungsdatei wieder her. VeilCore kann sie nicht für Sie öffnen.',
  'app.sealed.lockedAgreements.textPasskey':
    'Dieser Browser hat den Schlüssel für diese Vereinbarungen (Lizenzen, Laborübergaben oder Weitergaben an Züchter) nicht. Holen Sie sie mit {how} zurück, oder stellen Sie Ihre neueste Sicherungsdatei wieder her. VeilCore kann sie nicht für Sie öffnen.',
  'app.sealed.lockedAgreements.cantChange':
    'Eine verschlossene Vereinbarung kann nicht geändert oder gesendet werden. Sie können sie löschen.',
  'app.sealed.lockedAgreements.name': 'Verschlossene Vereinbarung',
  'app.sealed.lockedAgreements.deleteConfirm':
    'Vereinbarung {id} aus VeilCore löschen? Sie lässt sich in diesem Browser nicht öffnen, und nach dem Löschen kann sie niemand zurückholen.',
  'app.sealed.truncated':
    'VeilCore hat nur einen Teil Ihrer Datensätze gesendet, daher fehlen hier vielleicht einige. Laden Sie die Seite neu, um es noch einmal zu versuchen.',
  'app.sealed.unreadable.one':
    '{count} Datensatz kam in einer Form zurück, die diese Version nicht lesen kann, und wird nicht angezeigt.',
  'app.sealed.unreadable.other':
    '{count} Datensätze kamen in einer Form zurück, die diese Version nicht lesen kann, und werden nicht angezeigt.',
  'app.sealed.err.newCode':
    'Dieser Code wurde erstellt, bevor Lieferungen verschlossen wurden, und funktioniert nicht mehr. Bitten Sie den Absender um einen neuen Code.',
  'app.sealed.recv.missingKey':
    'Diesem Code fehlt der letzte Teil. Sie können die Lieferung trotzdem empfangen, aber die Angaben des Absenders (wer sie gezüchtet hat und wann) kommen nicht mit. Bitten Sie zuerst um den vollständigen Code.',
  'app.sealed.recv.notOpened':
    'Die Angaben des Absenders ließen sich mit diesem Code nicht öffnen, daher kam nur der Name mit.',
  'app.sealed.backup.noVaultKey':
    'Diese Sicherungskopie enthält nicht den Schlüssel, der Ihre Datensätze öffnet. Speichern Sie eine neue und prüfen Sie diese.',
  'app.sealed.backup.differentVault':
    'Dieser Browser öffnet Ihre Datensätze bereits mit einem anderen Schlüssel. Es wurde nichts geändert.',
  'app.sealed.backup.olderFile':
    'Diese Datei stammt aus der Zeit, bevor Datensätze verschlossen wurden, und enthält ihren Schlüssel nicht. Seitdem verschlossene Datensätze bleiben verschlossen, bis Sie eine neuere Sicherungsdatei öffnen.',
  'app.sealed.refuse.backupFirst':
    'er wurde gespeichert, bevor Datensätze verschlossen wurden. Speichern und prüfen Sie zuerst eine Sicherungskopie; danach lassen sich Änderungen daran speichern',
  'app.sealed.refuse.tooLarge': 'er ist zu groß zum Speichern. Legen Sie einen neuen mit kürzeren Notizen an',
  'app.sealed.refuse.unknown':
    'VeilCore war nicht erreichbar, um Ihre Datensätze zu prüfen, daher wurde nichts gespeichert. Versuchen Sie es gleich noch einmal.',
  'app.sealed.refuse.cantStore':
    'dieser Browser kann den Schlüssel, der Ihre Datensätze verschließt, nicht behalten (ein privates Fenster oder blockierte Websitedaten), daher wurde nichts gespeichert',
  'app.sealed.tooLarge':
    'Dieser Datensatz ist zu groß zum Speichern. Kürzen Sie die Notizen und versuchen Sie es erneut. Nichts, was Sie eingegeben haben, ging verloren.',
  'app.sealed.tooLargeForReport':
    'Dieser Datensatz ist zu voll für einen Laborbericht, daher wurde nichts geändert. Damit der Bericht dabei ist, erstellen Sie einen neuen Datensatz mit kürzeren Notizen.',
  'app.sealed.size.near': '{used} KB von {max} KB belegt.',
  'app.sealed.size.over': 'Zu groß zum Speichern. Kürzen Sie die Notizen.',
  'app.sealed.older.pageTitle': 'Eine ältere Kopie dieses Datensatzes',
  'app.sealed.older':
    'Der Server hat eine ältere Kopie dieses Datensatzes gesendet, als dieser Browser zuletzt gespeichert hat. Wenn es die gewünschte Kopie ist, verwenden Sie sie; sonst löschen Sie sie.',
  'app.sealed.older.beforeLocking':
    'Der Server von VeilCore hat eine Kopie dieses Datensatzes von vor dem Verschließen gesendet, älter als die, die dieser Browser zuletzt gespeichert hat. Dieser Browser verwendet sie nicht und verschließt sie nicht erneut. Sie können sie löschen.',
  'app.sealed.older.agreement':
    'Der Server von VeilCore hat eine ältere Kopie dieser Vereinbarung gesendet, als dieser Browser zuletzt gespeichert hat. Wenn es die gewünschte Kopie ist, verwenden Sie sie; sonst löschen Sie sie.',
  'app.sealed.older.agreementBeforeLocking':
    'Der Server von VeilCore hat eine Kopie dieser Vereinbarung von vor dem Verschließen gesendet, älter als die, die dieser Browser zuletzt gespeichert hat. Dieser Browser verwendet sie nicht und verschließt sie nicht erneut. Sie können sie löschen.',
  'app.sealed.olderKept.one':
    'Der Server hat eine ältere Kopie von {count} Datensatz gesendet. Dieser Browser hat die neuere Kopie behalten und speichert sie erneut.',
  'app.sealed.olderKept.other':
    'Der Server hat ältere Kopien von {count} Datensätzen gesendet. Dieser Browser hat die neueren Kopien behalten und speichert sie erneut.',
  'app.sealed.revMismatch.one':
    'Die Versionsnummer des Servers für {count} Datensatz stimmte nicht mit der darin verschlossenen überein. Dieser Browser richtet sich nach der verschlossenen und speichert den Datensatz erneut.',
  'app.sealed.revMismatch.other':
    'Die Versionsnummern des Servers für {count} Datensätze stimmten nicht mit den darin verschlossenen überein. Dieser Browser richtet sich nach den verschlossenen und speichert die Datensätze erneut.',
  'app.sealed.importLocked.one':
    ' {count} verschlossener Datensatz wurde übersprungen: Dieser Browser hat seinen Schlüssel nicht.',
  'app.sealed.importLocked.other':
    ' {count} verschlossene Datensätze wurden übersprungen: Dieser Browser hat ihren Schlüssel nicht.',
  'app.sealed.backupBeforeLocking':
    '<b>Speichern Sie eine Sicherungskopie.</b> Ihre älteren Datensätze werden verschlossen, sobald eine Sicherungsdatei den Schlüssel enthält, der sie öffnet. Bis dahin bleiben sie so auf dem Server von VeilCore, wie sie gespeichert wurden, für VeilCore lesbar, und Änderungen daran lassen sich nicht speichern.',
  'app.sealed.cantStore':
    'Dieser Browser kann den Schlüssel, der Ihre Datensätze verschließt, nicht behalten (ein privates Fenster oder blockierte Websitedaten). Daher wurden Ihre älteren Datensätze nicht verschlossen, und hier lässt sich nichts Neues speichern. Öffnen Sie VeilCore in einem normalen Fenster.',
  'app.sealed.lockedParents.one':
    '{count} Elterndatensatz ist in diesem Browser verschlossen und wird daher weggelassen.',
  'app.sealed.lockedParents.other':
    '{count} Elterndatensätze sind in diesem Browser verschlossen und werden daher weggelassen.',
  'app.sealed.backup.cantCheck':
    'VeilCore war nicht erreichbar, um zu prüfen, welchen Schlüssel Ihre Datensätze verwenden, daher wurde nichts geändert. Versuchen Sie es erneut, wenn Sie online sind.',
  'app.sealed.err.handleTag':
    'Diese Seite passt nicht zum Server von VeilCore. Laden Sie die Seite neu und versuchen Sie es erneut.',
  'app.sealed.recv.restoreFirst':
    'Dieser Browser hat den Schlüssel für Ihre Datensätze nicht und kann daher nicht speichern, was Sie empfangen. Stellen Sie zuerst Ihre Sicherungsdatei wieder her und verwenden Sie dann den Code.',
  'app.sealed.recv.restoreFirstPasskey':
    'Dieser Browser hat den Schlüssel für Ihre Datensätze nicht und kann daher nicht speichern, was Sie empfangen. Holen Sie zuerst Ihre Datensätze zurück, mit {how} oder mit der gespeicherten Sicherungsdatei, und verwenden Sie dann den Code.',
  'app.sealed.recv.cantCheck':
    'VeilCore war nicht erreichbar, um Ihre Datensätze zu prüfen, daher wurde nichts empfangen. Versuchen Sie es gleich noch einmal.',
  'app.sealed.recv.cantStore':
    'Dieser Browser kann den Schlüssel, der Ihre Datensätze verschließt, nicht behalten (ein privates Fenster oder blockierte Websitedaten), daher wurde nichts empfangen. Öffnen Sie VeilCore in einem normalen Fenster.',
  'app.sealed.recv.notFinished':
    'Es wurde empfangen, aber sein Datensatz wurde nicht gespeichert, daher wurde nichts signiert: {error}. Verwenden Sie „Empfang abschließen“ beim Datensatz, um es erneut zu versuchen.',
  'app.sealed.recv.failed': 'Beim Empfangen ist etwas schiefgegangen: {error}',
  'app.sealed.recv.notAccepted':
    'Dieser Datensatz ist noch nicht bei VeilCore gespeichert, daher gibt es nichts zu signieren. Schließen Sie zuerst den Empfang ab.',
  'app.sealed.recv.finishTitle': 'Diese Lieferung ist nicht abgeschlossen',
  'app.sealed.recv.finishText':
    'Sie wurde empfangen, aber ihr Datensatz ist noch nicht gespeichert. Prüfen Sie den Laborcode unten (fügen Sie ihn erneut ein, wenn das Feld leer ist) und schließen Sie dann ab.',
  'app.sealed.recv.finish': 'Empfang abschließen',
  'app.sealed.recv.finishing': 'Wird abgeschlossen…',
  'app.sealed.recv.noRecord': 'Dieser Datensatz ist nicht in diesem Browser.',
  'app.sealed.recv.otherCode': 'Dieser Code gehört zu einer anderen Lieferung.',
  'app.sealed.recv.offerMissing':
    'VeilCore hat die verschlossenen Angaben des Absenders zu diesem Code nicht gesendet, daher wurde der Datensatz nicht abgeschlossen. Versuchen Sie später „Empfang abschließen“ beim Datensatz, oder fragen Sie den Absender.',
  // Round 3: held saves, the lost-key path, older copies, grants listed before locking
  'app.sealed.agreementsBackupFirst':
    'Speichern und prüfen Sie zuerst eine Sicherungskopie. Bis dahin lassen sich hier keine Vereinbarungen anlegen oder ändern.',
  'app.sealed.backup.storageRefused':
    'Dieser Browser speichert gerade nichts (sein Speicher ist voll oder in einem privaten Fenster gesperrt), daher wurde nichts geändert. Geben Sie Speicher frei oder nutzen Sie ein normales Fenster, und versuchen Sie es dann erneut.',
  'app.sealed.backupFirstAction': 'Speichern und prüfen Sie zuerst eine Sicherungskopie. Danach können Sie das tun.',
  'app.sealed.correctBackupFirst':
    'Speichern und prüfen Sie zuerst eine Sicherungskopie. Danach können Sie diesen Datensatz korrigieren.',
  'app.sealed.correctionLeft':
    'Die Korrektur {id} ließ sich nicht wieder von VeilCore entfernen. Laden Sie die Seite neu und prüfen Sie Ihre Datensätze.',
  'app.sealed.grantAsk.text':
    'Bevor Ihre Datensätze verschlossen wurden, hat dieser Datensatz geteilt: {keys}. Das wird erst wieder geteilt, wenn Sie es sagen.',
  'app.sealed.grantAsk.yes': 'Wieder teilen',
  'app.sealed.grantAsk.no': 'Nicht teilen',
  'app.sealed.grantAsk.failed': 'Das wurde nicht gespeichert: {error}',
  'app.sealed.grantDiffers.text':
    'Der Server von VeilCore zeigt für diesen Datensatz eine andere Freigabe als die, die beim Datensatz gespeichert ist. Es wurde nichts geändert. Wählen Sie, was Fremde sehen.',
  'app.sealed.grantDiffers.open': 'Auswählen',
  'app.sealed.importNotImported.one':
    ' {count} Datensatz bei VeilCore ist verschlossen oder geleert, und die Datei konnte ihn nicht zurückbringen, daher wurde er nicht importiert.',
  'app.sealed.importNotImported.other':
    ' {count} Datensätze bei VeilCore sind verschlossen oder geleert, und die Datei konnte sie nicht zurückbringen, daher wurden sie nicht importiert.',
  'app.sealed.lost.button': 'Ich habe diese Sicherungskopie nicht',
  'app.sealed.lost.confirm':
    'Ohne diese Sicherungsdatei kann niemand diese verschlossenen Datensätze und Vereinbarungen öffnen, auch VeilCore nicht. Solange sie bei VeilCore liegen, lässt sich für Sie nichts Neues speichern. Sie bei VeilCore löschen und einen neuen Schlüssel beginnen? Das lässt sich nicht rückgängig machen.',
  'app.sealed.lost.done':
    'Gelöscht. Ein neuer Schlüssel ist bereit: Speichern und prüfen Sie eine Sicherungskopie, dann werden Ihre neuen Datensätze gespeichert.',
  'app.sealed.lost.failed': 'Es wurde nichts gelöscht: {error}',
  'app.sealed.lost.unknown':
    'VeilCore hat nicht rechtzeitig geantwortet, daher ist noch nicht bekannt, was gelöscht wurde. Sobald Sie online sind, tippen Sie erneut auf „Ich habe diese Sicherungskopie nicht“: Dann wird gelöscht, was noch übrig ist.',
  'app.sealed.lost.nothing': 'hier ist nichts mit einem verlorenen Schlüssel verschlossen',
  'app.sealed.older.use': 'Diese Kopie verwenden',
  'app.sealed.older.deleteConfirm':
    '{name} bei VeilCore löschen? Diese ältere Kopie ist die einzige Kopie auf dem Server von VeilCore. Nach dem Löschen kann sie niemand zurückholen.',
  'app.sealed.recv.backupFirst':
    'Dieser Datensatz wurde gespeichert, bevor Datensätze verschlossen wurden. Speichern und prüfen Sie zuerst eine Sicherungskopie; danach können Sie signieren.',
  'app.sealed.recv.backupFirstClaim':
    'Speichern und prüfen Sie zuerst eine Sicherungskopie, dann verwenden Sie den Code. Es wurde noch nichts empfangen.',
  'app.sealed.recv.noAnswer':
    'VeilCore hat nicht geantwortet ({error}). Der Code bleibt in diesem Browser. Wurde die Lieferung empfangen, steht sie in Ihren Datensätzen mit „Empfang abschließen“; sonst versuchen Sie es erneut.',
  'app.sealed.refuse.backupFirstNew':
    'es wurde noch nichts gespeichert. Speichern und prüfen Sie zuerst eine Sicherungskopie',
  'app.sealed.refuse.reserved':
    'VeilCore hält diese ID gerade zurück, solange ein Schlösserwechsel geklärt wird, daher wurde sie nicht gespeichert. Hier ist nichts verloren gegangen; sie kann gespeichert werden, sobald das geklärt ist',
  'app.sealed.refuse.olderCopy':
    'VeilCore hat bereits eine neuere Kopie davon, gespeichert in einem anderen Tab oder auf einem anderen Gerät, daher wurde diese Änderung nicht gespeichert. Jetzt wird die neuere Kopie angezeigt; nehmen Sie die Änderung erneut vor, wenn Sie sie noch möchten',
  'app.sealed.refuse.supersededByLocked':
    'er wurde bereits korrigiert, und eine Korrektur lässt sich nicht rückgängig machen, daher wurde diese Änderung nicht gespeichert. Er wurde erneut von VeilCore gelesen; öffnen Sie die neueste Fassung, um ihn zu ändern',
  'app.sealed.refuse.recordRefused':
    'sein Datensatz konnte nicht mit ihr gespeichert werden, daher wurde auch die Korrektur nicht gespeichert. Es wurde nichts geändert; er wurde erneut von VeilCore gelesen, versuchen Sie die Korrektur also noch einmal',
  'app.sealed.unsaved.backup':
    'Verschlossene Kopie noch nicht hochgeladen – Sicherungskopie speichern und prüfen. Das Datum Ihres Datensatzes wartet nicht darauf.',
  'app.sealed.unsaved.key':
    'Noch nicht gespeichert. Dieser Browser hat den Schlüssel für Ihre Datensätze bei VeilCore nicht. Stellen Sie Ihre Sicherungskopie wieder her oder, wenn Sie sie nicht haben, nutzen Sie „Ich habe diese Sicherungskopie nicht“ auf der Seite Ihrer Datensätze.',
  'app.sealed.unsaved.retry':
    'Noch nicht bei VeilCore gespeichert. Es bleibt in diesem Browser und wird beim nächsten Speichern erneut gesendet.',
  'app.sealed.linksDeletedBar':
    'Eine in diesem Browser gespeicherte Korrektur nennt einen Eintrag, den sein Inhaber gelöscht hat, daher speichert VeilCore sie nicht. Öffnen Sie sie, um sie zu verwerfen.',
  'app.sealed.linksDeletedOpen': 'Öffnen',
  'app.sealed.unsaved.linksDeleted':
    'Diese Korrektur nennt einen Eintrag, den sein Inhaber gelöscht hat, daher speichert VeilCore sie nicht. Sie ist nur in diesem Browser gespeichert. Verwerfen Sie sie hier.',
  'app.sealed.unsaved.tooLarge':
    'Dieser Datensatz ist zu groß für VeilCore und bleibt daher nur in diesem Browser. Damit er gespeichert wird, erstellen Sie einen neuen mit kürzeren Notizen.',
  'app.sealed.unsaved.memory':
    'Noch nicht bei VeilCore gespeichert, und der Speicher dieses Browsers ist voll oder gesperrt. Der Datensatz ist deshalb nur auf dieser offenen Seite. Speichern Sie jetzt Ihre Sicherungskopie: Sie enthält diesen Datensatz und seinen Schlüssel. Schließen Sie die Seite bis dahin nicht und laden Sie sie nicht neu.',
  'app.sealed.unsaved.shortRetry': 'Noch nicht gespeichert',
  'app.sealed.unsaved.discardConfirm':
    'Das, was dieser Browser für diesen Datensatz aufbewahrt, verwerfen? Es ist nicht bei VeilCore und lässt sich nicht zurückholen.',
  'app.sealed.unsaved.discardNew': 'Löschen',
  'app.sealed.unsaved.discardChange': 'Änderung verwerfen',
  'app.sealed.unsaved.undoConfirm':
    'Die in diesem Browser gespeicherte Änderung verwerfen? VeilCores Kopie dieses Eintrags wird wieder angezeigt. Nichts wird gelöscht.',
  'app.sealed.unsaved.deleteConfirm':
    '„{name}“ löschen? Sein Prüfcode hat VeilCore erreicht, daher wird er auch aus dem Register von VeilCore gelöscht. Das lässt sich nicht rückgängig machen.',
  'app.sealed.unsaved.deleteDatedLoss':
    'Nach dem Löschen hat dieser Browser nicht mehr, woraus dieser Prüfcode gebildet wurde, und Sie können nicht mehr nachweisen, was er datiert hat.',
  'app.sealed.unsaved.letGoBusy':
    'Für diesen Eintrag ist noch etwas auf dem Weg zu VeilCore. Nichts wurde entfernt; versuchen Sie es gleich noch einmal.',
  'app.sealed.unsaved.letGoUnknown':
    'VeilCore war nicht erreichbar, daher wurde nichts entfernt. Versuchen Sie es erneut.',
  'app.sealed.unsaved.undoReloadFailed':
    'VeilCore war nicht erreichbar, um seine Kopie wieder anzuzeigen. Ihre Änderung bleibt in diesem Browser und ist nicht gespeichert.',
  'app.sealed.unsaved.letGoFull':
    'Der Speicher dieses Browsers ist voll. Deshalb konnte dies nicht endgültig entfernt werden, und es wurde nichts geändert. Geben Sie etwas Speicher frei und versuchen Sie es dann erneut.',
  'app.sealed.unsaved.letGoChanged':
    'Etwas hat sich geändert; es wurde nichts getan. Sehen Sie noch einmal nach und wählen Sie erneut.',
  'app.sealed.sendNotSaved':
    'Dieser Datensatz ist noch nicht bei VeilCore gespeichert und kann daher nicht gesendet werden. Speichern und prüfen Sie zuerst eine Sicherungskopie.',
} satisfies Partial<AppTranslation>;
