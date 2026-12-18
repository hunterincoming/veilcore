// L’application en français : les enregistrements sauvegardés chez VeilCore (../en/account.ts).
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const account = {
  'app.account.use.deviceLock': 'Le verrouillage de cet appareil',
  'app.account.use.passkey': 'Utiliser une clé d’accès',
  'app.account.deviceLock.hint': 'Le code, le visage ou le doigt avec lequel vous déverrouillez votre téléphone.',
  'app.account.deviceLock.hintComputer':
    'Le mot de passe, le code PIN, le visage ou le doigt avec lequel vous déverrouillez votre ordinateur.',

  'app.account.sheet.title': 'Enregistrez votre sauvegarde',
  'app.account.sheet.lead': 'Pour récupérer vos enregistrements, même si vous perdez cet appareil.',
  'app.account.sheet.how':
    'Vos enregistrements sont sauvegardés chez VeilCore, verrouillés pour que vous seul puissiez les ouvrir : VeilCore n’a pas la clé. Vos autres téléphones et ordinateurs sur le même compte Apple ou Google les ouvrent aussi. Les enregistrements que vous gardez sur cet appareil seulement n’en font pas partie.',
  'app.account.sheet.usePhone':
    'Cet appareil ne peut pas déverrouiller une clé d’accès lui-même. Votre navigateur proposera « Utiliser un téléphone » : scannez le code avec votre téléphone.',
  'app.account.sheet.twice':
    'Votre appareil demande deux fois : une fois pour créer la clé d’accès, une fois pour vérifier qu’elle ouvre vos enregistrements.',
  'app.account.sheet.otherWays': 'Autres moyens',
  'app.account.sheet.file': 'Garder un fichier moi-même',
  'app.account.sheet.fileHint':
    'Un fichier que vous gardez vous-même, sur une clé USB ou dans un gestionnaire de mots de passe. Aussi dans les Réglages.',
  'app.account.sheet.notNow': 'Pas maintenant',
  'app.account.sheet.failed': 'Cela n’a pas marché : {why}',
  'app.account.saved.title': 'Sauvegardé.',
  'app.account.saved.text':
    'Vos enregistrements sont sauvegardés chez VeilCore. Les nouveaux se sauvegardent tout seuls.',
  'app.account.saved.bound':
    'Seul cet appareil peut ouvrir vos enregistrements sauvegardés : s’il est perdu, remplacé ou réinitialisé, il vous faudra votre fiche de secours.',
  'app.account.saved.download': 'Télécharger une copie',
  'app.account.saved.done': 'Terminé',

  'app.account.line.none': '<b>Pas encore de sauvegarde.</b>',
  'app.account.line.fix': 'Enregistrer ma sauvegarde',
  'app.account.line.older':
    '<b>Déverrouillez une fois vos enregistrements sauvegardés pour continuer à sauvegarder.</b>',
  'app.account.line.locked':
    '<b>La sauvegarde est en pause sur cet appareil.</b> Ouvrez vos enregistrements une fois pour continuer.',
  'app.account.line.continue': 'Continuer',
  'app.account.line.missing':
    '<b>Vos enregistrements sauvegardés chez VeilCore ne sont plus sur son serveur.</b> Sauvegardez-les à nouveau.',
  'app.account.line.saveAgain': 'Sauvegarder à nouveau',
  'app.account.line.slotMissing':
    '<b>Un moyen d’ouvrir vos enregistrements sauvegardés manque ou a changé sur le serveur de VeilCore.</b> Configurez-le à nouveau.',
  'app.account.line.serverOlder':
    '<b>Quelque chose ne va pas sur le serveur de VeilCore.</b> Vos enregistrements sur cet appareil vont bien, et rien n’a été modifié. Téléchargez une copie par sécurité.',
  'app.account.line.failing':
    '<b>La sauvegarde n’a pas pu être enregistrée.</b> {why} Elle sera réessayée toute seule.',
  'app.account.line.tryNow': 'Réessayer maintenant',
  'app.account.line.bound':
    '<b>Seul cet appareil peut ouvrir vos enregistrements sauvegardés.</b> Créez une fiche de secours pour les récupérer si vous le perdez.',
  'app.account.line.download': 'Télécharger une copie',
  'app.account.line.deviceOnly.one':
    '<b>{count} enregistrement est seulement sur cet appareil.</b> Téléchargez une copie pour le garder en sécurité.',
  'app.account.line.deviceOnly.other':
    '<b>{count} enregistrements sont seulement sur cet appareil.</b> Téléchargez une copie pour les garder en sécurité.',
  'app.account.line.stale':
    'Votre {device} n’a rien sauvegardé depuis le {date}. Si vous l’utilisez encore, ouvrez VeilCore dessus.',
  'app.account.line.gone': 'Retirer cet appareil',
  'app.account.line.unknownSlot':
    '<b>Quelque chose que vous n’avez pas ajouté peut ouvrir vos enregistrements sauvegardés.</b>',
  'app.account.line.seeSettings': 'Voir les Réglages',

  'app.account.device.iphone': 'iPhone',
  'app.account.device.ipad': 'iPad',
  'app.account.device.android': 'téléphone Android',
  'app.account.device.mac': 'Mac',
  'app.account.device.windows': 'ordinateur Windows',
  'app.account.device.linux': 'ordinateur',
  'app.account.device.other': 'autre appareil',

  'app.account.restore.lead': 'Ouvrez vos enregistrements sur cet appareil.',
  'app.account.restore.usePhone':
    'Sur un ordinateur qui ne peut pas déverrouiller une clé d’accès tout seul ? Choisissez « Utiliser un téléphone » dans la fenêtre qui s’ouvre, puis scannez le code avec votre téléphone.',
  'app.account.restore.oldName': 'Clé d’accès créée sur {host} auparavant ? Essayez-la ici',
  'app.account.restore.otherWays': 'Autres moyens',
  'app.account.restore.found':
    'Vos enregistrements sauvegardés chez VeilCore le {date} ont été trouvés. Les amener sur cet appareil ?',
  'app.account.restore.bring': 'Les amener ici',
  'app.account.restore.notThis': 'Pas celle-ci',
  'app.account.restore.welcome.one': 'Bon retour. {count} enregistrement est ici.',
  'app.account.restore.welcome.other': 'Bon retour. {count} enregistrements sont ici.',
  'app.account.restore.elsewhere.one':
    '{count} enregistrement est gardé seulement sur votre {device}, il n’est donc pas affiché ici. Ouvrez-le là-bas.',
  'app.account.restore.elsewhere.other':
    '{count} enregistrements sont gardés seulement sur votre {device}, ils ne sont donc pas affichés ici. Ouvrez-les là-bas.',
  'app.account.restore.savedOn': 'D’après vos enregistrements sauvegardés chez VeilCore le {date}.',

  'app.settings.title': 'Réglages',
  'app.settings.link': 'Réglages',
  'app.settings.account.title': 'Sauvegardé chez VeilCore',
  'app.settings.account.on': 'Sauvegardé le {date}. Les nouveaux enregistrements se sauvegardent tout seuls.',
  'app.settings.account.bound': 'Sauvegardé le {date}, mais seul cet appareil peut l’ouvrir.',
  'app.settings.account.off':
    'Pas configuré. Sauvegardez vos enregistrements chez VeilCore pour les retrouver sur un nouveau téléphone.',
  'app.settings.account.why':
    'Vos enregistrements sont gardés verrouillés sur le serveur de VeilCore, et vous seul pouvez les ouvrir. Ils reviennent de là : cela marche tant que VeilCore fonctionne. Une copie téléchargée marche sans VeilCore.',
  'app.settings.ways.title': 'Moyens de les ouvrir',
  'app.settings.ways.synced': 'Clé d’accès sur vos appareils du même compte Apple ou Google · ajoutée le {date}',
  'app.settings.ways.bound': 'Clé d’accès sur un seul appareil · ajoutée le {date}',
  'app.settings.ways.unknown.one':
    '{count} moyen que vous n’avez pas ajouté peut ouvrir vos enregistrements sauvegardés. Si ce n’est pas vous, arrêtez la sauvegarde chez VeilCore et configurez-la à nouveau.',
  'app.settings.ways.unknown.other':
    '{count} moyens que vous n’avez pas ajoutés peuvent ouvrir vos enregistrements sauvegardés. Si ce n’est pas vous, arrêtez la sauvegarde chez VeilCore et configurez-la à nouveau.',
  'app.settings.devices.title': 'Vos appareils',
  'app.settings.devices.line': '{device} · dernière sauvegarde le {date}',
  'app.settings.devices.here': '{device} (celui-ci) · dernière sauvegarde le {date}',
  'app.settings.stop': 'Arrêter la sauvegarde chez VeilCore',
  'app.settings.stopConfirm':
    'Supprimer vos enregistrements sauvegardés chez VeilCore ? Cet appareil les garde. Vos autres appareils arrêtent de sauvegarder, et le premier qui sauvegarde à nouveau crée une nouvelle copie. Vos fiches de secours ne fonctionnent plus. La clé d’accès reste dans les réglages de votre téléphone.',
  'app.settings.stopped': 'Supprimé. Vos enregistrements restent sur cet appareil.',
  'app.settings.file.title': 'Télécharger une copie',
  'app.settings.file.text':
    'Un fichier que vous gardez vous-même. Il marche sans VeilCore, et c’est le seul autre endroit où sont sauvegardés les enregistrements que vous gardez sur cet appareil seulement.',
  'app.settings.file.button': 'Télécharger une copie',
  'app.wipe.remove.title': 'Retirer VeilCore de cet appareil',
  'app.wipe.remove.text':
    'Supprime tout ce que VeilCore garde dans ce navigateur : les clés qui ouvrent vos enregistrements, vos enregistrements et brouillons, les documents gardés seulement ici, les modifications pas encore envoyées et la copie hors ligne du site. Faites-le avant de donner cet appareil à quelqu’un d’autre.',
  'app.wipe.remove.stays':
    'Vos enregistrements verrouillés restent chez VeilCore. Vous ne pouvez les récupérer qu’avec votre fichier de sauvegarde ou votre copie sauvegardée.',
  'app.wipe.remove.button': 'Retirer de cet appareil',
  'app.wipe.startOver.title': 'Recommencer avec un nouvel ensemble vide ?',
  'app.wipe.startOver.text':
    'Ce navigateur oublie vos clés actuelles et tout ce qui est gardé avec elles. Le nouvel ensemble a de nouvelles clés, donc rien ne le relie à celui-ci.',
  'app.wipe.startOver.stays':
    'Vos enregistrements actuels restent verrouillés chez VeilCore. Vous ne pouvez les récupérer qu’avec votre fichier de sauvegarde ou votre copie sauvegardée. Pour vider complètement cet appareil, utilisez « Retirer VeilCore de cet appareil » dans les Réglages.',
  'app.wipe.startOver.button': 'Recommencer',
  'app.wipe.startOver.partial':
    'Vous avez recommencé, mais une partie de l’ancien ensemble n’a pas pu être supprimée tant que VeilCore est ouvert dans un autre onglet. Fermez tous les onglets VeilCore et rouvrez-le.',
  'app.wipe.backedUp': 'Une sauvegarde vérifiée contient vos clés et tout ce qu’une sauvegarde garde d’autre.',
  'app.wipe.notBackedUp':
    'Tout ce qui est ici n’est pas encore dans une sauvegarde vérifiée. Ce qui n’y est pas ne pourra pas être récupéré.',
  'app.wipe.saveBackup': 'Faire d’abord une sauvegarde',
  'app.wipe.goOn': 'Continuer sans sauvegarde. Je comprends que ces enregistrements ne pourront plus être ouverts.',
  'app.wipe.unsent.one': '{count} modification n’a pas encore été envoyée à VeilCore. Elle sera perdue.',
  'app.wipe.unsent.other': '{count} modifications n’ont pas encore été envoyées à VeilCore. Elles seront perdues.',
  'app.wipe.deviceOnly.one':
    '{count} document est gardé seulement sur cet appareil et n’est dans aucune sauvegarde vérifiée. Il sera perdu.',
  'app.wipe.deviceOnly.other':
    '{count} documents sont gardés seulement sur cet appareil et ne sont dans aucune sauvegarde vérifiée. Ils seront perdus.',
  'app.wipe.lost.recordKeys.one':
    'Un enregistrement a des clés qu’aucune sauvegarde vérifiée ne contient. Elles seront supprimées, et cet enregistrement ne pourra plus être ouvert.',
  'app.wipe.lost.recordKeys.other':
    '{count} enregistrements ont des clés qu’aucune sauvegarde vérifiée ne contient. Elles seront supprimées, et ces enregistrements ne pourront plus être ouverts.',
  'app.wipe.lost.labKey':
    'La clé de signature de votre laboratoire n’est dans aucune sauvegarde vérifiée. Elle sera supprimée, et personne ne pourra plus signer avec elle au nom de votre laboratoire.',
  'app.wipe.lost.deliveries.one':
    'Une livraison reçue en tant que laboratoire n’est dans aucune sauvegarde vérifiée. Sans elle, vous ne pourrez pas renvoyer son rapport de laboratoire.',
  'app.wipe.lost.deliveries.other':
    '{count} livraisons reçues en tant que laboratoire ne sont dans aucune sauvegarde vérifiée. Sans elles, vous ne pourrez pas renvoyer leurs rapports de laboratoire.',
  'app.wipe.lost.heldLicenses.one':
    'Une licence que vous détenez n’est dans aucune sauvegarde vérifiée. Sans elle, vous ne pourrez plus montrer ni utiliser cette licence.',
  'app.wipe.lost.heldLicenses.other':
    '{count} licences que vous détenez ne sont dans aucune sauvegarde vérifiée. Sans elles, vous ne pourrez plus montrer ni utiliser ces licences.',
  'app.wipe.lost.issuerDeals.one':
    'Les clés d’une licence que vous avez accordée ne sont dans aucune sauvegarde vérifiée. Sans elles, vous ne pourrez plus agir sur cet accord.',
  'app.wipe.lost.issuerDeals.other':
    'Les clés de {count} licences que vous avez accordées ne sont dans aucune sauvegarde vérifiée. Sans elles, vous ne pourrez plus agir sur ces accords.',
  'app.wipe.lost.lender':
    'Votre clé de prêteur et vos mentions de prêteur ne sont dans aucune sauvegarde vérifiée. Sans elles, personne ne pourra lever ces mentions.',
  'app.wipe.lost.receiving.one':
    'Vous recevez encore une livraison, et aucune sauvegarde vérifiée ne contient son code. Le code sera supprimé, et sans lui la livraison ne pourra pas être terminée.',
  'app.wipe.lost.receiving.other':
    'Vous recevez encore {count} livraisons, et aucune sauvegarde vérifiée ne contient leurs codes. Les codes seront supprimés, et sans eux ces livraisons ne pourront pas être terminées.',
  'app.wipe.lost.unsure.one':
    'Une modification d’un enregistrement n’est pas encore sauvegardée : sa correction n’a pas reçu de réponse claire. Elle sera supprimée de ce navigateur.',
  'app.wipe.lost.unsure.other':
    'Les modifications de {count} enregistrements ne sont pas encore sauvegardées : leurs corrections n’ont pas reçu de réponse claire. Elles seront supprimées de ce navigateur.',
  'app.wipe.working': 'Suppression…',
  'app.wipe.done.title': 'VeilCore a été retiré de cet appareil',
  'app.wipe.done.text':
    'Ce navigateur ne contient plus vos clés, vos enregistrements, vos brouillons ni la copie hors ligne du site.',
  'app.wipe.done.stays':
    'Toujours gardé ailleurs : vos enregistrements verrouillés chez VeilCore, votre copie sauvegardée si vous en avez créé une, et tout fichier de sauvegarde que vous avez enregistré. Si un fichier de sauvegarde se trouve dans les Téléchargements de cet appareil, supprimez-le aussi ou mettez-le en lieu sûr.',
  'app.wipe.done.browser':
    'Votre navigateur peut encore garder des copies des pages du site, votre historique de navigation, et une clé d’accès enregistrée pour VeilCore. Pour les retirer aussi, effacez les données de ce site et votre historique de navigation dans les réglages de votre navigateur, et supprimez la clé d’accès dans les réglages de mots de passe de votre appareil.',
  'app.wipe.done.partial':
    'Certaines parties n’ont pas pu être supprimées tant que VeilCore est ouvert dans un autre onglet. Fermez tous les onglets VeilCore, puis effacez les données de ce site dans les réglages de votre navigateur.',
  'app.wipe.done.close': 'Vous pouvez fermer cet onglet.',
  'app.wipe.done.home': 'Aller à la page d’accueil',
  'app.settings.devices.removeConfirm':
    'Retirer votre {device} de cette liste ? S’il sauvegarde à nouveau, il revient.',
  'app.account.line.healed':
    'Quelque chose n’allait pas sur le serveur de VeilCore. Votre copie la plus récente a été sauvegardée à nouveau, et rien n’a été perdu.',
  'app.account.line.ok': 'OK',
  'app.account.line.deletedHere.one':
    '<b>{count} enregistrement ici a été supprimé sur votre autre appareil.</b> Le garder ici ?',
  'app.account.line.deletedHere.other':
    '<b>{count} enregistrements ici ont été supprimés sur votre autre appareil.</b> Les garder ici ?',
  'app.account.line.keepThem': 'Garder',
  'app.account.restore.deleted.one':
    '{count} enregistrement a été supprimé sur vos autres appareils et ne sera pas amené ici.',
  'app.account.restore.deleted.other':
    '{count} enregistrements ont été supprimés sur vos autres appareils et ne seront pas amenés ici.',
  'app.account.restore.bringAnyway': 'Les amener quand même',
  'app.account.restore.adoptFailed':
    'Vos enregistrements sont ici, mais cet appareil n’a pas pu commencer à sauvegarder chez VeilCore : {why}',
  'app.account.restore.tryAgain': 'Réessayer',
  'app.account.restore.tryWww': 'Vous avez d’abord utilisé www.veilcore.org ? Ouvrez cette page là-bas.',
  'app.settings.ways.tag': 'Nommée « VeilCore: unlocks your records · {tag} » dans vos mots de passe',
  'app.settings.passkeyCheck':
    'Une clé d’accès ne marche pas sur un appareil ? <link>Vérifiez la prise en charge des clés d’accès par ce navigateur</link>.',
  'app.account.sheet.passkeyCheck':
    'Si cela se reproduit, <link>vérifiez la prise en charge des clés d’accès par ce navigateur</link>. La page montre ce que ce navigateur et cet appareil savent faire, et n’envoie rien.',
  // The way in, as a fragment after “with” (Home's first card, the live test on Windows).
  'app.account.how.deviceLock': 'le verrouillage de cet appareil',
  'app.account.how.passkey': 'une clé d’accès',
  'app.account.line.off':
    '<b>La sauvegarde chez VeilCore est désactivée.</b> Votre copie sauvegardée a été supprimée, peut-être avec « Arrêter la sauvegarde chez VeilCore » sur un autre appareil.',
} satisfies Partial<AppTranslation>;
