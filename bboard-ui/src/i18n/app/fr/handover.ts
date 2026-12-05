// L’application des enregistrements en français : changer les serrures (../en/handover.ts).
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const handover = {
  'app.handover.settings.title': 'Changer les serrures',
  'app.handover.settings.text':
    'Si quelqu’un part qui avait votre fichier de sauvegarde, votre fiche de secours ou une clé d’accès, changez les serrures. Ses copies n’ouvriront plus vos enregistrements.',
  'app.handover.settings.button': 'Changer les serrures',

  'app.handover.title': 'Changer les serrures',
  'app.handover.lead':
    'Pour le jour où part quelqu’un qui avait votre fichier de sauvegarde, votre fiche de secours ou une clé d’accès : une coordinatrice, un salarié, un téléphone perdu.',
  'app.handover.what':
    'De nouvelles serrures sont créées pour vos enregistrements, et tous les enregistrements y passent d’un coup. Ensuite, les anciens fichiers de sauvegarde, fiches de secours et clés d’accès n’ouvrent plus vos enregistrements (ci-dessous : ce qu’ils ouvrent encore).',
  'app.handover.cant':
    'Ce que quelqu’un a déjà copié pendant qu’il avait accès ne peut pas être repris. Et un ancien fichier de sauvegarde ouvre encore certaines choses qui ne sont pas des enregistrements : les canaux d’accords de licence (il peut encore y lire et y envoyer des relevés de redevances), la clé de signature d’un laboratoire (il peut encore signer au nom de votre laboratoire) et les clés de créance d’un prêteur. Pour les enregistrements déjà datés sur Midnight, il peut encore répondre aux demandes « prouvez-le ». Une ancienne copie enregistrée chez VeilCore qui n’a pas pu être supprimée, ou une copie par clé d’accès plus ancienne, contient la même chose.',
  'app.handover.others':
    'Vos autres téléphones et ordinateurs auront besoin du nouveau fichier pour rouvrir vos enregistrements.',

  'app.handover.step.backup': '1. Enregistrer le nouveau fichier de sauvegarde',
  'app.handover.step.backupText':
    'Il contient les nouvelles serrures. Il est toujours protégé par un mot de passe, car il ouvre tout.',
  'app.handover.save': 'Enregistrer le nouveau fichier de sauvegarde',
  'app.handover.saving': 'Préparation du fichier…',
  'app.handover.checkText': 'Ouvrez maintenant le fichier enregistré, pour savoir qu’il fonctionne.',
  'app.handover.checked': 'Vérifié. Le nouveau fichier ouvre vos enregistrements.',

  'app.handover.step.change': '2. Changer les serrures',
  'app.handover.start': 'Changer les serrures maintenant',
  'app.handover.confirm':
    'Changer les serrures ? Les anciens fichiers de sauvegarde, fiches de secours et clés d’accès ne fonctionneront plus. C’est définitif.',
  'app.handover.progress.reading': 'Lecture de vos enregistrements…',
  'app.handover.progress.sealing': 'Verrouillage de {done} sur {of}…',
  'app.handover.progress.sending': 'Envoi de {done} sur {of}…',
  'app.handover.progress.moving': 'Passage de tout aux nouvelles serrures…',
  'app.handover.progress.finishing': 'Finalisation…',
  'app.handover.progress.keepOpen':
    'Laissez cette page ouverte. Si elle s’interrompt, rien n’est perdu : rouvrez-la pour continuer.',
  'app.handover.resume': 'Un changement de serrures a été commencé ici sans être terminé. Rien n’est perdu.',
  'app.handover.resumeButton': 'Continuer',
  'app.handover.stop': 'Arrêter et garder les anciennes serrures',

  'app.handover.done.title': 'C’est fait. Les serrures sont changées.',
  'app.handover.done.text':
    'Les anciens fichiers de sauvegarde, fiches de secours et clés d’accès n’ouvrent plus vos enregistrements. Gardez le nouveau fichier et son mot de passe en lieu sûr.',
  'app.handover.done.copy':
    'Votre copie enregistrée chez VeilCore est partie avec les anciennes serrures. Réactivez-la dans Réglages pour retrouver vos enregistrements sur un nouveau téléphone.',
  'app.handover.done.copyFailed':
    'Votre ancienne copie enregistrée chez VeilCore n’a pas pu être supprimée. Elle contient ce que contient l’ancien fichier de sauvegarde : elle n’ouvre plus vos enregistrements, mais ouvre encore vos canaux d’accords de licence, la clé de signature d’un laboratoire et les clés de créance d’un prêteur. Supprimez-la dans Réglages depuis un appareil qui l’a encore, ou contactez VeilCore, et créez-en une nouvelle.',
  'app.handover.done.records': 'Revenir à mes enregistrements',
  'app.handover.done.settings': 'Aller aux Réglages',

  'app.handover.problem.offline': 'Vous êtes hors ligne. Rien n’a changé. Réessayez une fois en ligne.',
  'app.handover.problem.locked':
    'Certains enregistrements ne s’ouvrent pas sur cet appareil. Récupérez-les d’abord depuis votre sauvegarde, puis changez les serrures.',
  'app.handover.problem.refused': 'VeilCore n’a pas accepté le changement, rien n’a été déplacé. Réessayez.',
  'app.handover.problem.elsewhere':
    'Les serrures ont déjà été changées, sur un autre de vos appareils ou par quelqu’un d’autre qui a l’ancien fichier de sauvegarde. Si ce n’était pas vous, contactez VeilCore tout de suite et donnez les deux codes ci-dessous. Si c’était vous, ouvrez vos enregistrements avec le fichier de sauvegarde le plus récent.',
  'app.handover.problem.noKeys': 'Cet appareil n’a pas d’enregistrements dont changer les serrures.',
  'app.handover.problem.storage':
    'Ce navigateur ne conserve rien pour le moment (stockage plein, ou bloqué dans une fenêtre privée), donc rien n’a été changé.',
  'app.handover.problem.notBackedUp': 'Enregistrez d’abord le nouveau fichier de sauvegarde, puis rouvrez-le.',
  'app.handover.problem.busy':
    'Vos enregistrements changeaient pendant l’opération. Fermez les autres onglets VeilCore et réessayez.',
  'app.handover.first':
    'Quelqu’un qui a encore l’ancien fichier de sauvegarde pourrait changer les serrures avant vous. Faites-le dès que quelqu’un part. S’il vous devance, contactez VeilCore : un tel changement peut être annulé.',
  'app.handover.codes':
    'Codes pour VeilCore (ce ne sont pas des clés, ils n’ouvrent rien) : ancien {old}, nouveau {new}',
  'app.handover.problem.waiting':
    'Des enregistrements créés ou modifiés sur cet appareil ne sont pas encore arrivés chez VeilCore. Laissez-les partir d’abord (restez en ligne avec l’application ouverte), puis changez les serrures.',
  'app.handover.keyChanged':
    'Les serrures de ces enregistrements ont été changées sur un autre appareil, celui-ci ne peut donc plus les ouvrir. Ouvrez ici le fichier de sauvegarde le plus récent pour continuer. Si personne de confiance ne les a changées, contactez VeilCore.',
  'app.handover.keyChangedRestore': 'Ouvrir le nouveau fichier de sauvegarde',
  'app.handover.problem.tooSoon':
    'Ces serrures ont été changées il y a moins d’un jour et ne peuvent pas encore être changées à nouveau. Réessayez après {time}.',
  'app.handover.problem.keptCopies':
    'VeilCore remet d’abord en place ou règle certains de vos enregistrements qu’il n’a pas pu rendre tout de suite après l’annulation ou son retour en arrière. Votre changement de serrures pourra se terminer ensuite : rouvrez cette page plus tard et appuyez à nouveau sur « Continuer ». Si vous pensez que quelqu’un d’autre a votre clé, contactez VeilCore maintenant.',
  'app.handover.problem.onHold':
    'VeilCore bloque ces enregistrements pendant qu’il annule un changement de serrures fait par quelqu’un d’autre. Contactez VeilCore avant de réessayer.',
  'app.handover.problem.onHoldUntil':
    'VeilCore bloque ces enregistrements après avoir annulé un changement de serrures fait par quelqu’un d’autre. Jusqu’au {time}, seul le changement signalé à VeilCore peut se poursuivre : si c’est le vôtre, appuyez sur « Continuer » sur l’appareil qui l’a commencé. Sinon, contactez VeilCore.',
  'app.handover.problem.unsupported':
    'VeilCore ne peut pas encore changer les serrures : son serveur n’a pas encore été mis à jour pour cela. Rien n’a été enregistré ni envoyé. Réessayez dans quelques jours.',
  'app.handover.restoreElsewhere':
    'Les serrures des enregistrements de cet appareil ont été remplacées par d’autres que celles de ce fichier, donc cet appareil garde ses anciennes serrures. Rien n’a été modifié. Si personne de confiance ne les a changées, quelqu’un qui a votre ancien fichier de sauvegarde l’a peut-être fait : contactez VeilCore et gardez ce fichier.',
  'app.handover.problem.heldNewKey':
    'VeilCore bloque ces enregistrements après avoir annulé un changement de serrures fait par quelqu’un d’autre. Vos nouvelles serrures sont prêtes. Donnez à VeilCore les deux codes ci-dessous pour qu’il les laisse passer, puis vérifiez le nouveau fichier de sauvegarde et appuyez sur « Continuer ».',
  'app.handover.keyChangedCodes':
    'Si personne de confiance ne les a changées, ouvrez ici « Changer les serrures » : cela crée de nouvelles serrures et affiche deux codes à donner à VeilCore, pour qu’il puisse annuler le changement.',
  'app.handover.heldHome':
    'VeilCore bloque ces enregistrements après avoir annulé un changement de serrures fait par quelqu’un d’autre, donc rien de nouveau ne peut encore être enregistré. Pour terminer votre changement, ouvrez « Changer les serrures » sur l’appareil qui l’a commencé et appuyez sur « Continuer ». Si vous n’en avez jamais commencé, ouvrez ici « Changer les serrures » et donnez à VeilCore les deux codes affichés.',
  'app.handover.stopConfirm':
    'Arrêter le changement de serrures ? Rien n’a été envoyé à VeilCore. Vos anciennes serrures continuent de fonctionner, et le nouveau fichier de sauvegarde que vous avez enregistré n’ouvrira rien : vous pouvez le supprimer.',
} satisfies Partial<AppTranslation>;
