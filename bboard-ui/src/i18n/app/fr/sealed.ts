// French (vous). DRAFT: machine-assisted, to be checked by a fluent speaker before publishing
// (docs/translations/README.md). Terms as in ../../fr.ts; "locked" is verrouillé, as for lab
// reports.
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const sealed = {
  'app.sealed.refuse.noKey':
    'ce navigateur n’a pas la clé de vos enregistrements, donc rien n’a été enregistré. Restaurez d’abord votre fichier de sauvegarde.',
  'app.sealed.refuse.noKeyPasskey':
    'ce navigateur n’a pas la clé de vos enregistrements, donc rien n’a été enregistré. Récupérez d’abord vos enregistrements : avec {how}, ou avec le fichier de sauvegarde que vous avez enregistré.',
  'app.sealed.refuse.mismatch': 'il ne correspond pas à son code de preuve, donc il n’a pas été enregistré',
  'app.sealed.refuse.namesKept':
    'il nomme un enregistrement gardé uniquement sur cet appareil, donc il n’a pas été enregistré. Sa copie verrouillée porterait le nom et l’identifiant de cet enregistrement',
  'app.sealed.mismatch':
    'Cet enregistrement ne correspond pas à son code de preuve : il a peut-être été modifié après avoir été scellé. Il ne sera plus enregistré, envoyé ni partagé.',
  'app.sealed.alreadyCorrected':
    'Cet enregistrement a déjà été corrigé, dans un autre onglet ou sur un autre appareil. Ouvrez la dernière version pour la corriger.',
  'app.sealed.correctedSameWay':
    'Cet enregistrement a déjà été corrigé de la même façon, dans un autre onglet ou sur un autre appareil. Votre motif n’a pas été enregistré avec la correction. Ouvrez la dernière version pour la voir.',
  'app.sealed.correctNeedsConnection':
    'Corriger un enregistrement demande une connexion : VeilCore vérifie d’abord qu’il n’a pas été corrigé dans un autre onglet ou sur un autre appareil. Rien n’a été modifié. Réessayez une fois en ligne.',
  'app.sealed.correctionConnectionLost':
    'La connexion a été coupée pendant l’enregistrement de cette correction : elle n’est donc pas gardée ici pour être envoyée plus tard. Cet enregistrement n’est plus enregistré tant que VeilCore ne peut pas dire si la correction est arrivée ; une fois en ligne, l’enregistrement l’affiche si c’est le cas.',
  'app.sealed.correctionNotStored':
    'Cet enregistrement a été modifié dans un autre onglet ou sur un autre appareil pendant l’enregistrement de la correction, donc la correction n’a pas été enregistrée. Rien n’a été modifié. L’enregistrement est affiché tel qu’il est maintenant : vérifiez-le, puis corrigez-le à nouveau.',
  'app.sealed.locked.title.one': '{count} enregistrement verrouillé',
  'app.sealed.locked.title.other': '{count} enregistrements verrouillés',
  'app.sealed.locked.pageTitle': 'Cet enregistrement est verrouillé',
  'app.sealed.locked.text':
    'Ce navigateur n’a pas la clé de ces enregistrements. Restaurez le fichier de sauvegarde enregistré après le {date}. VeilCore ne peut pas les ouvrir pour vous.',
  'app.sealed.locked.textPasskey':
    'Ce navigateur n’a pas la clé de ces enregistrements. Récupérez-les avec {how}, ou restaurez le fichier de sauvegarde enregistré après le {date}. VeilCore ne peut pas les ouvrir pour vous.',
  'app.sealed.locked.textNoDate':
    'Ce navigateur n’a pas la clé de ces enregistrements. Restaurez votre fichier de sauvegarde le plus récent. VeilCore ne peut pas les ouvrir pour vous.',
  'app.sealed.locked.textNoDatePasskey':
    'Ce navigateur n’a pas la clé de ces enregistrements. Récupérez-les avec {how}, ou restaurez votre fichier de sauvegarde le plus récent. VeilCore ne peut pas les ouvrir pour vous.',
  'app.sealed.locked.cantChange':
    'Un enregistrement verrouillé ne peut être ni modifié ni envoyé. Vous pouvez le supprimer.',
  'app.sealed.locked.restore': 'Restaurer ma sauvegarde',
  'app.sealed.locked.unnamed': 'Nom verrouillé',
  'app.sealed.locked.delete': 'Supprimer',
  'app.sealed.locked.deleteConfirm':
    'Supprimer {name} de VeilCore ? Il ne peut pas être ouvert dans ce navigateur, et une fois supprimé, personne ne pourra le récupérer.',
  'app.sealed.locked.deleted': 'Supprimé.',
  'app.sealed.locked.deleteFailed': 'Il n’a pas été supprimé : {error}',
  'app.sealed.locked.deleteUnknown':
    'VeilCore n’a pas répondu à temps, on ne sait donc pas encore si la suppression a eu lieu. Une fois en ligne, appuyez à nouveau sur « Supprimer » pour vérifier.',
  'app.sealed.lockedAgreements.title.one': '{count} accord verrouillé',
  'app.sealed.lockedAgreements.title.other': '{count} accords verrouillés',
  'app.sealed.lockedAgreements.text':
    'Ce navigateur n’a pas la clé de ces accords (licences, envois à un laboratoire ou partages avec un obtenteur). Restaurez votre dernier fichier de sauvegarde. VeilCore ne peut pas les ouvrir pour vous.',
  'app.sealed.lockedAgreements.textPasskey':
    'Ce navigateur n’a pas la clé de ces accords (licences, envois à un laboratoire ou partages avec un obtenteur). Récupérez-les avec {how}, ou restaurez votre dernier fichier de sauvegarde. VeilCore ne peut pas les ouvrir pour vous.',
  'app.sealed.lockedAgreements.cantChange':
    'Un accord verrouillé ne peut être ni modifié ni envoyé. Vous pouvez le supprimer.',
  'app.sealed.lockedAgreements.name': 'Accord verrouillé',
  'app.sealed.lockedAgreements.deleteConfirm':
    'Supprimer l’accord {id} de VeilCore ? Il ne peut pas être ouvert dans ce navigateur, et une fois supprimé, personne ne peut le récupérer.',
  'app.sealed.truncated':
    'VeilCore n’a envoyé qu’une partie de vos enregistrements, donc certains peuvent manquer ici. Rechargez la page pour réessayer.',
  'app.sealed.unreadable.one':
    '{count} enregistrement est revenu sous une forme que cette version ne sait pas lire ; il n’est donc pas affiché.',
  'app.sealed.unreadable.other':
    '{count} enregistrements sont revenus sous une forme que cette version ne sait pas lire ; ils ne sont donc pas affichés.',
  'app.sealed.err.newCode':
    'Ce code a été créé avant que les livraisons soient verrouillées, et il ne fonctionne plus. Demandez un nouveau code à l’expéditeur.',
  'app.sealed.recv.missingKey':
    'Il manque la dernière partie de ce code. Vous pouvez quand même recevoir la livraison, mais les informations de l’expéditeur (qui l’a obtenue, et quand) ne viendront pas avec. Demandez d’abord le code complet.',
  'app.sealed.recv.notOpened':
    'Les informations de l’expéditeur n’ont pas pu être ouvertes avec ce code ; seul le nom est donc arrivé.',
  'app.sealed.backup.noVaultKey':
    'Cette sauvegarde ne contient pas la clé qui ouvre vos enregistrements. Enregistrez-en une nouvelle et vérifiez-la.',
  'app.sealed.backup.differentVault':
    'Ce navigateur ouvre déjà vos enregistrements avec une autre clé. Rien n’a été modifié.',
  'app.sealed.backup.olderFile':
    'Ce fichier date d’avant le verrouillage des enregistrements, il ne contient donc pas leur clé. Les enregistrements verrouillés depuis restent verrouillés jusqu’à ce que vous ouvriez un fichier de sauvegarde plus récent.',
  'app.sealed.refuse.backupFirst':
    'il a été enregistré avant le verrouillage des enregistrements. Enregistrez d’abord une sauvegarde et vérifiez-la ; ses modifications pourront ensuite être enregistrées',
  'app.sealed.refuse.tooLarge':
    'il est trop volumineux pour être enregistré. Créez-en un nouveau avec des notes plus courtes',
  'app.sealed.refuse.unknown':
    'VeilCore n’a pas pu être joint pour vérifier vos enregistrements, donc rien n’a été enregistré. Réessayez dans un instant.',
  'app.sealed.refuse.cantStore':
    'ce navigateur ne peut pas garder la clé qui verrouille vos enregistrements (une fenêtre privée, ou des données de site bloquées), donc rien n’a été enregistré',
  'app.sealed.tooLarge':
    'Cet enregistrement est trop volumineux pour être enregistré. Raccourcissez ses notes et réessayez. Rien de ce que vous avez saisi n’a été perdu.',
  'app.sealed.tooLargeForReport':
    'Cet enregistrement est trop plein pour recevoir un rapport de laboratoire : rien n’a été modifié. Pour y joindre le rapport, créez un nouvel enregistrement avec des notes plus courtes.',
  'app.sealed.size.near': '{used} Ko utilisés sur {max} Ko.',
  'app.sealed.size.over': 'Trop volumineux pour être enregistré. Raccourcissez les notes.',
  'app.sealed.older.pageTitle': 'Une copie plus ancienne de cet enregistrement',
  'app.sealed.older':
    'Le serveur a envoyé une copie de cet enregistrement plus ancienne que celle que ce navigateur a enregistrée en dernier. Si c’est la copie voulue, utilisez-la ; sinon, supprimez-la.',
  'app.sealed.older.beforeLocking':
    'Le serveur de VeilCore a envoyé une copie de cet enregistrement d’avant son verrouillage, plus ancienne que celle que ce navigateur a enregistrée en dernier. Ce navigateur ne l’utilisera pas et ne la verrouillera pas de nouveau. Vous pouvez la supprimer.',
  'app.sealed.older.agreement':
    'Le serveur de VeilCore a envoyé une copie de cet accord plus ancienne que celle que ce navigateur a enregistrée en dernier. Si c’est la copie voulue, utilisez-la ; sinon, supprimez-la.',
  'app.sealed.older.agreementBeforeLocking':
    'Le serveur de VeilCore a envoyé une copie de cet accord d’avant son verrouillage, plus ancienne que celle que ce navigateur a enregistrée en dernier. Ce navigateur ne l’utilisera pas et ne la verrouillera pas de nouveau. Vous pouvez la supprimer.',
  'app.sealed.olderKept.one':
    'Le serveur a envoyé une copie plus ancienne de {count} enregistrement. Ce navigateur a gardé la copie plus récente et l’enregistre à nouveau.',
  'app.sealed.olderKept.other':
    'Le serveur a envoyé des copies plus anciennes de {count} enregistrements. Ce navigateur a gardé les copies plus récentes et les enregistre à nouveau.',
  'app.sealed.revMismatch.one':
    'Le numéro de version du serveur pour {count} enregistrement ne correspondait pas à celui verrouillé à l’intérieur. Ce navigateur se fie à celui verrouillé et enregistre à nouveau cet enregistrement.',
  'app.sealed.revMismatch.other':
    'Les numéros de version du serveur pour {count} enregistrements ne correspondaient pas à ceux verrouillés à l’intérieur. Ce navigateur se fie à ceux verrouillés et enregistre à nouveau ces enregistrements.',
  'app.sealed.importLocked.one': ' {count} enregistrement verrouillé a été ignoré : ce navigateur n’a pas sa clé.',
  'app.sealed.importLocked.other':
    ' {count} enregistrements verrouillés ont été ignorés : ce navigateur n’a pas leur clé.',
  'app.sealed.backupBeforeLocking':
    '<b>Enregistrez une sauvegarde.</b> Vos anciens enregistrements seront verrouillés dès qu’un fichier de sauvegarde contiendra la clé qui les ouvre. D’ici là, ils restent sur le serveur de VeilCore tels qu’ils ont été enregistrés, lisibles par VeilCore, et leurs modifications ne peuvent pas être enregistrées.',
  'app.sealed.cantStore':
    'Ce navigateur ne peut pas garder la clé qui verrouille vos enregistrements (une fenêtre privée, ou des données de site bloquées). Vos anciens enregistrements n’ont donc pas été verrouillés, et rien de nouveau ne peut être enregistré ici. Ouvrez VeilCore dans une fenêtre normale.',
  'app.sealed.lockedParents.one':
    '{count} enregistrement parent est verrouillé dans ce navigateur ; il est donc laissé de côté.',
  'app.sealed.lockedParents.other':
    '{count} enregistrements parents sont verrouillés dans ce navigateur ; ils sont donc laissés de côté.',
  'app.sealed.backup.cantCheck':
    'VeilCore n’a pas pu être joint pour vérifier quelle clé utilisent vos enregistrements, donc rien n’a été changé. Réessayez une fois en ligne.',
  'app.sealed.err.handleTag':
    'Cette page et le serveur de VeilCore ne correspondent pas. Rechargez la page et réessayez.',
  'app.sealed.recv.restoreFirst':
    'Ce navigateur n’a pas la clé de vos enregistrements, il ne peut donc pas enregistrer ce que vous recevez. Restaurez d’abord votre fichier de sauvegarde, puis utilisez le code.',
  'app.sealed.recv.restoreFirstPasskey':
    'Ce navigateur n’a pas la clé de vos enregistrements, il ne peut donc pas enregistrer ce que vous recevez. Récupérez d’abord vos enregistrements, avec {how} ou avec le fichier de sauvegarde que vous avez enregistré, puis utilisez le code.',
  'app.sealed.recv.cantCheck':
    'VeilCore n’a pas pu être joint pour vérifier vos enregistrements, donc rien n’a été reçu. Réessayez dans un instant.',
  'app.sealed.recv.cantStore':
    'Ce navigateur ne peut pas garder la clé qui verrouille vos enregistrements (une fenêtre privée, ou des données de site bloquées), donc rien n’a été reçu. Ouvrez VeilCore dans une fenêtre normale.',
  'app.sealed.recv.notFinished':
    'Il a été reçu, mais son enregistrement n’a pas été enregistré, donc rien n’a été signé : {error}. Utilisez « Terminer la réception » sur l’enregistrement pour réessayer.',
  'app.sealed.recv.failed': 'Un problème est survenu pendant la réception : {error}',
  'app.sealed.recv.notAccepted':
    'Cet enregistrement n’est pas encore enregistré chez VeilCore, il n’y a donc rien à signer. Terminez d’abord la réception.',
  'app.sealed.recv.finishTitle': 'Cette livraison n’est pas terminée',
  'app.sealed.recv.finishText':
    'Elle a été reçue, mais son enregistrement n’est pas encore enregistré. Vérifiez le code laboratoire ci-dessous (collez-le à nouveau s’il est vide), puis terminez.',
  'app.sealed.recv.finish': 'Terminer la réception',
  'app.sealed.recv.finishing': 'En cours…',
  'app.sealed.recv.noRecord': 'Cet enregistrement n’est pas dans ce navigateur.',
  'app.sealed.recv.otherCode': 'Ce code est celui d’une autre livraison.',
  'app.sealed.recv.offerMissing':
    'VeilCore n’a pas envoyé les informations verrouillées de l’expéditeur pour ce code, donc l’enregistrement n’a pas été terminé. Réessayez « Terminer la réception » sur l’enregistrement plus tard, ou demandez à l’expéditeur.',
  // Round 3: held saves, the lost-key path, older copies, grants listed before locking
  'app.sealed.agreementsBackupFirst':
    'Enregistrez d’abord une sauvegarde et vérifiez-la. D’ici là, les accords ne peuvent pas être créés ni modifiés ici.',
  'app.sealed.backup.storageRefused':
    'Ce navigateur ne garde rien pour le moment (son stockage est plein, ou bloqué dans une fenêtre privée), donc rien n’a été changé. Libérez de l’espace ou utilisez une fenêtre normale, puis réessayez.',
  'app.sealed.backupFirstAction': 'Enregistrez d’abord une sauvegarde et vérifiez-la. Ensuite, vous pourrez le faire.',
  'app.sealed.correctBackupFirst':
    'Enregistrez d’abord une sauvegarde et vérifiez-la. Ensuite, vous pourrez corriger cet enregistrement.',
  'app.sealed.correctionLeft':
    'La correction {id} n’a pas pu être retirée de VeilCore. Rechargez la page et vérifiez vos enregistrements.',
  'app.sealed.grantAsk.text':
    'Avant le verrouillage de vos enregistrements, cet enregistrement partageait : {keys}. Ce n’est plus partagé tant que vous ne le dites pas.',
  'app.sealed.grantAsk.yes': 'Partager de nouveau',
  'app.sealed.grantAsk.no': 'Ne pas partager',
  'app.sealed.grantAsk.failed': 'Ce n’a pas été enregistré : {error}',
  'app.sealed.grantDiffers.text':
    'Le serveur de VeilCore affiche pour cet enregistrement un choix de partage différent de celui gardé avec lui. Rien n’a été changé. Choisissez ce que voient les inconnus.',
  'app.sealed.grantDiffers.open': 'Choisir',
  'app.sealed.importNotImported.one':
    ' {count} enregistrement sur VeilCore est verrouillé ou vidé, et le fichier n’a pas pu le remettre, il n’a donc pas été importé.',
  'app.sealed.importNotImported.other':
    ' {count} enregistrements sur VeilCore sont verrouillés ou vidés, et le fichier n’a pas pu les remettre, ils n’ont donc pas été importés.',
  'app.sealed.lost.button': 'Je n’ai pas cette sauvegarde',
  'app.sealed.lost.confirm':
    'Sans ce fichier de sauvegarde, personne ne peut ouvrir ces enregistrements et accords verrouillés, pas même VeilCore. Tant qu’ils sont sur VeilCore, rien de nouveau ne peut être enregistré pour vous. Les supprimer de VeilCore et commencer une nouvelle clé ? C’est irréversible.',
  'app.sealed.lost.done':
    'Supprimés. Une nouvelle clé est prête : enregistrez une sauvegarde et vérifiez-la, et vos nouveaux enregistrements seront enregistrés.',
  'app.sealed.lost.failed': 'Rien n’a été supprimé : {error}',
  'app.sealed.lost.unknown':
    'VeilCore n’a pas répondu à temps, on ne sait donc pas encore ce qui a été supprimé. Une fois en ligne, appuyez à nouveau sur « Je n’ai pas cette sauvegarde » : cela supprime ce qui reste.',
  'app.sealed.lost.nothing': 'rien ici n’est verrouillé avec une clé perdue',
  'app.sealed.older.use': 'Utiliser cette copie',
  'app.sealed.older.deleteConfirm':
    'Supprimer {name} de VeilCore ? Cette copie plus ancienne est la seule copie sur le serveur de VeilCore. Une fois supprimée, personne ne pourra la récupérer.',
  'app.sealed.recv.backupFirst':
    'Cet enregistrement a été enregistré avant le verrouillage des enregistrements. Enregistrez d’abord une sauvegarde et vérifiez-la ; vous pourrez ensuite signer.',
  'app.sealed.recv.backupFirstClaim':
    'Enregistrez d’abord une sauvegarde et vérifiez-la, puis utilisez le code. Rien n’a encore été reçu.',
  'app.sealed.recv.noAnswer':
    'VeilCore n’a pas répondu ({error}). Le code est gardé dans ce navigateur. Si la livraison a été reçue, elle apparaît dans vos enregistrements avec « Terminer la réception » ; sinon, réessayez.',
  'app.sealed.refuse.backupFirstNew':
    'rien n’a encore été enregistré. Enregistrez d’abord une sauvegarde et vérifiez-la',
  'app.sealed.refuse.reserved':
    'VeilCore met cet identifiant de côté pour l’instant, le temps de régler un changement de serrures, donc il n’a pas été enregistré. Rien n’a été perdu ici ; il pourra être enregistré une fois cela réglé',
  'app.sealed.refuse.olderCopy':
    'VeilCore a déjà une copie plus récente, enregistrée depuis un autre onglet ou un autre appareil, donc cette modification n’a pas été enregistrée. La copie plus récente est affichée maintenant ; refaites la modification si vous la voulez toujours',
  'app.sealed.refuse.supersededByLocked':
    'il a déjà été corrigé, et une correction ne peut pas être annulée, donc cette modification n’a pas été enregistrée. Il a été relu depuis VeilCore ; ouvrez sa dernière version pour le modifier',
  'app.sealed.refuse.recordRefused':
    'son enregistrement n’a pas pu être enregistré avec elle, donc la correction ne l’a pas été non plus. Rien n’a été modifié ; il a été relu depuis VeilCore, réessayez donc la correction',
  'app.sealed.unsaved.backup':
    'Copie verrouillée pas encore envoyée — enregistrez et vérifiez votre sauvegarde. La date de votre enregistrement n’attend pas cela.',
  'app.sealed.unsaved.key':
    'Pas encore enregistré. Ce navigateur n’a pas la clé de vos enregistrements sur VeilCore. Restaurez votre sauvegarde ou, si vous ne l’avez pas, utilisez « Je n’ai pas cette sauvegarde » sur la page de vos enregistrements.',
  'app.sealed.unsaved.retry':
    'Pas encore enregistré sur VeilCore. C’est gardé dans ce navigateur et renvoyé au prochain enregistrement.',
  'app.sealed.linksDeletedBar':
    'Une correction gardée dans ce navigateur nomme un enregistrement que son détenteur a supprimé, donc VeilCore ne l’enregistrera pas. Ouvrez-la pour l’abandonner.',
  'app.sealed.linksDeletedOpen': 'L’ouvrir',
  'app.sealed.unsaved.linksDeleted':
    'Cette correction nomme un enregistrement que son détenteur a supprimé, donc VeilCore ne l’enregistrera pas. Elle n’est gardée que dans ce navigateur. Abandonnez-la ici.',
  'app.sealed.unsaved.tooLarge':
    'Cet enregistrement est trop volumineux pour VeilCore ; il n’est donc gardé que dans ce navigateur. Pour l’enregistrer, créez-en un nouveau avec des notes plus courtes.',
  'app.sealed.unsaved.memory':
    'Pas encore enregistré chez VeilCore, et le stockage de ce navigateur est plein ou bloqué : il n’est que sur cette page ouverte. Enregistrez votre sauvegarde maintenant : elle contient cet enregistrement et sa clé. D’ici là, ne fermez pas la page et ne la rechargez pas.',
  'app.sealed.unsaved.shortRetry': 'Pas encore enregistré',
  'app.sealed.unsaved.discardConfirm':
    'Abandonner ce que ce navigateur garde pour cet enregistrement ? Ce n’est pas sur VeilCore, donc impossible à récupérer.',
  'app.sealed.unsaved.discardNew': 'Le supprimer',
  'app.sealed.unsaved.discardChange': 'Annuler la modification',
  'app.sealed.unsaved.undoConfirm':
    'Annuler la modification gardée dans ce navigateur ? La copie de VeilCore de cet enregistrement s’affiche de nouveau. Rien n’est supprimé.',
  'app.sealed.unsaved.deleteConfirm':
    'Supprimer « {name} » ? Son code de preuve a atteint VeilCore, il est donc supprimé aussi du registre de VeilCore. C’est définitif.',
  'app.sealed.unsaved.deleteDatedLoss':
    'Une fois supprimé, ce navigateur n’a plus ce à partir de quoi ce code de preuve a été fait : vous ne pourrez plus prouver ce qu’il a daté.',
  'app.sealed.unsaved.letGoBusy':
    'Quelque chose pour cet enregistrement est encore en route vers VeilCore. Rien n’a été supprimé ; réessayez dans un instant.',
  'app.sealed.unsaved.letGoUnknown': 'VeilCore n’a pas pu être joint, donc rien n’a été supprimé. Réessayez.',
  'app.sealed.unsaved.undoReloadFailed':
    'VeilCore n’a pas pu être joint pour réafficher sa copie. Votre modification reste dans ce navigateur et n’est pas enregistrée.',
  'app.sealed.unsaved.letGoFull':
    'Le stockage de ce navigateur est plein : ceci n’a pas pu être retiré définitivement et rien n’a été changé. Libérez de l’espace, puis réessayez.',
  'app.sealed.unsaved.letGoChanged': 'Quelque chose a changé ; rien n’a été fait. Regardez à nouveau et choisissez.',
  'app.sealed.sendNotSaved':
    'Cet enregistrement n’est pas encore enregistré sur VeilCore, il ne peut donc pas être envoyé. Enregistrez d’abord une sauvegarde et vérifiez-la.',
} satisfies Partial<AppTranslation>;
