// French (vous). DRAFT: machine-assisted, to be checked by a fluent speaker before publishing
// (docs/translations/README.md). Dater d'abord, l'horodatage réessayé tout seul, « Reprenez
// où vous en étiez » et « Copier les détails pour l'assistance » (CONTRACT.md #38).
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const dating = {
  'app.chain.progress.starting': 'Démarrage du générateur de preuves sur votre appareil…',

  'app.log.recordDatedNext.one':
    'Votre enregistrement reçoit sa date avec le prochain groupe d’enregistrements (environ toutes les {count} minute sur le réseau de test)',
  'app.log.recordDatedNext.other':
    'Votre enregistrement reçoit sa date avec le prochain groupe d’enregistrements (environ toutes les {count} minutes sur le réseau de test)',
  'app.log.recordDatedNextPlain': 'Votre enregistrement reçoit sa date avec le prochain groupe d’enregistrements.',
  'app.log.inSeconds': 'dans {n} s',
  'app.log.retryingIn': 'Nouvel essai automatique {when} (essai {n}).',
  'app.log.retriesUsed':
    'Plusieurs essais ont été faits. Réessayez quand vous voulez : la date de votre enregistrement n’en dépend pas.',
  'app.log.tryNow': 'Réessayer maintenant',
  'app.log.keepsTrying':
    'Les essais continuent tout seuls tant que VeilCore est ouvert, et l’accueil l’affiche jusqu’à ce que cela passe.',

  'app.plant.nextBatch': 'avec le prochain groupe d’enregistrements',
  'app.plant.nextBatchEvery.one': 'environ toutes les {count} minute sur le réseau de test',
  'app.plant.nextBatchEvery.other': 'environ toutes les {count} minutes sur le réseau de test',
  'app.plant.nextBatchWithin.one': 'en général d’ici {count} minute',
  'app.plant.nextBatchWithin.other': 'en général d’ici {count} minutes',
  'app.plant.nextBatchHour': 'en général dans l’heure',
  'app.plant.nextBatchHours.one': 'en général d’ici {count} heure',
  'app.plant.nextBatchHours.other': 'en général d’ici {count} heures',
  'app.plant.notSentYet': 'pas encore envoyé à VeilCore ; nouvel essai automatique',
  'app.plant.keyStampRetrying':
    'Clé horodatée : pas encore. Cela n’est pas passé, et un nouvel essai est fait tout seul.',
  'app.plant.keyStampMaySent':
    'Clé horodatée : pas encore. Un horodatage est peut-être déjà parti, il n’est donc pas renvoyé tout seul : vérifiez ci-dessous avant de réessayer.',
  'app.plant.keyStampCannot':
    'Clé horodatée : pas encore. Ce site ne peut pas le faire pour l’instant ; la raison est ci-dessous.',

  'app.home.restoreFirstTitle': 'Vous avez utilisé VeilCore sur un autre appareil ?',
  'app.home.restoreFirstText':
    'Récupérez d’abord vos enregistrements ici : avec {how}, ou avec le fichier de sauvegarde que vous avez enregistré.',
  'app.home.restoreFirstButton': 'Récupérer mes enregistrements',

  'app.pickup.title': 'En cours',
  'app.pickup.open': 'Ouvrir',
  'app.pickup.tryNow': 'Essayer maintenant',
  'app.pickup.saveBackup': 'Enregistrer ma sauvegarde',
  'app.pickup.openAgreements': 'Ouvrir les accords',
  'app.pickup.dating.notSent': '{name} : scellé. Son code de preuve part chez VeilCore dès que VeilCore répond.',
  'app.pickup.dating.next': '{name} recevra sa date avec le prochain groupe d’enregistrements.',
  'app.pickup.dating.nextEvery.one':
    '{name} recevra sa date avec le prochain groupe d’enregistrements (un groupe environ toutes les {count} minute).',
  'app.pickup.dating.nextEvery.other':
    '{name} recevra sa date avec le prochain groupe d’enregistrements (un groupe environ toutes les {count} minutes).',
  'app.pickup.dating.batched': '{name} est dans un lot et attend sa date.',
  'app.pickup.dating.progress': 'Étape {n} sur {total} vers sa date',
  'app.pickup.more.one': 'et {count} autre en route vers sa date',
  'app.pickup.more.other': 'et {count} autres en route vers leur date',
  'app.pickup.stamp.retrying':
    'L’horodatage de la clé de {name} n’est pas encore passé. Il est réessayé tout seul ; prochain essai {when}.',
  'app.pickup.stamp.now': 'Horodatage de la clé de {name} : essai en cours…',
  'app.pickup.stamp.paused': 'L’horodatage de la clé de {name} n’est pas passé après plusieurs essais.',
  'app.pickup.stamp.sent':
    'L’horodatage de la clé de {name} est peut-être déjà parti. Vérifiez-le sur sa page avant de réessayer.',
  'app.pickup.stamp.cannot':
    'L’horodatage de la clé de {name} ne peut pas être fait depuis ce site pour l’instant. Sa page dit pourquoi.',
  'app.pickup.deliveriesSent.one': '{count} envoi au laboratoire, pas encore reçu.',
  'app.pickup.deliveriesSent.other': '{count} envois au laboratoire, pas encore reçus.',
  'app.pickup.deliveriesUnsigned.one': '{count} envoi reçu par le laboratoire, accusé de réception pas encore signé.',
  'app.pickup.deliveriesUnsigned.other':
    '{count} envois reçus par le laboratoire, accusés de réception pas encore signés.',
  'app.pickup.labUnsigned.one': '{count} échantillon reçu, accusé de réception pas encore signé.',
  'app.pickup.labUnsigned.other': '{count} échantillons reçus, accusés de réception pas encore signés.',
  'app.pickup.results.one': '{count} rapport de laboratoire attend d’être ouvert.',
  'app.pickup.results.other': '{count} rapports de laboratoire attendent d’être ouverts.',
  'app.pickup.agreements.one': '{count} accord attend la contresignature de l’autre partie.',
  'app.pickup.agreements.other': '{count} accords attendent la contresignature de l’autre partie.',

  'app.support.copy': 'Copier les détails pour l’assistance',
  'app.support.copied': 'Copié. Collez-le dans un e-mail à VeilCore.',
  'app.support.email': 'L’envoyer par e-mail à {email}',
  'app.support.selectIt': 'Ce navigateur ne l’a pas copié. Sélectionnez le texte ci-dessous et copiez-le :',
} satisfies Partial<AppTranslation>;
