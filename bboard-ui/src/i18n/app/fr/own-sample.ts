// French (vous): a sample number for a lab's own form. DRAFT: machine-assisted, to be checked by a
// fluent speaker before publishing (docs/translations/README.md). Terms as in ../../fr.ts.
// SPDX-License-Identifier: Apache-2.0

export const ownSample = {
  'app.ownlab.askTitle': 'Obtenir un numéro d’échantillon',
  'app.ownlab.intro':
    'La plupart des laboratoires ont leur propre formulaire. Écrivez-y ce numéro là où il demande le nom ou l’identifiant de l’échantillon, pour que le laboratoire ne sache pas de quel enregistrement il s’agit.',
  'app.ownlab.onePer':
    'Un numéro par échantillon. VeilCore le garde verrouillé avec cet enregistrement et ne l’envoie jamais au laboratoire.',
  'app.ownlab.labName': 'Nom du laboratoire (vous seul le voyez)',
  'app.ownlab.make': 'Créer mon numéro d’échantillon',
  'app.ownlab.making': 'Création de votre numéro d’échantillon…',
  'app.ownlab.failed': 'Rien à noter pour l’instant : le numéro n’a pas pu être gardé ({error}). Réessayez.',
  'app.ownlab.veilcore': 'Pour un obtenteur ou un laboratoire qui utilise VeilCore ? Envoyez plutôt un code',
  'app.ownlab.title': 'Votre numéro d’échantillon',
  'app.ownlab.copy': 'Copier le numéro',
  'app.ownlab.copied': 'Copié',
  'app.ownlab.write':
    'Écrivez ce numéro là où le formulaire du laboratoire demande le nom ou l’identifiant de l’échantillon. Remplissez le reste du formulaire comme d’habitude.',
  'app.ownlab.strainBox': 'Si le formulaire demande un nom de souche ou de variété, écrivez-y aussi le numéro.',
  'app.ownlab.animalId':
    'Si un laboratoire de filiation a besoin du numéro d’enregistrement de l’animal, donnez-le. Le rapport revient quand même à cet enregistrement grâce au numéro.',
  'app.ownlab.leaveOff':
    'Ne mettez pas le nom de l’enregistrement sur le formulaire, ni son étiquette QR sur l’échantillon.',
  'app.ownlab.noDash': 'Le formulaire refuse le tiret ? Écrivez <b>{digits}</b>.',
  'app.ownlab.what':
    'Le laboratoire sait toujours que l’échantillon vient de vous. Le numéro l’empêche de savoir de quel enregistrement il s’agit, mais l’ADN lui-même peut montrer ce que c’est.',
  'app.ownlab.another': 'Un autre échantillon ? Obtenir un nouveau numéro',
  'app.ownlab.remove': 'Pas envoyé ? Le retirer',
  'app.ownlab.done': 'Terminé',
  'app.ownlab.path.text': 'Écrivez un numéro d’échantillon sur le formulaire du laboratoire au lieu du nom.',
  'app.ownlab.path.action': 'Obtenir un numéro d’échantillon',
  'app.ownlab.next.title': 'En attente du rapport ADN',
  'app.ownlab.next.why':
    'L’échantillon {number} est chez {lab}. Quand le laboratoire envoie le rapport, enregistrez-le ici.',
  'app.ownlab.next.whyNoLab':
    'L’échantillon {number} est au laboratoire. Quand le laboratoire envoie le rapport, enregistrez-le ici.',
  'app.ownlab.next.whyMany':
    'Les échantillons {numbers} sont dans des laboratoires. Quand un rapport arrive, enregistrez-le ici.',
  'app.ownlab.next.action': 'Enregistrer le rapport',
  'app.ownlab.next.see': 'Voir le numéro',
  'app.ownlab.fromSend': 'Le laboratoire a son propre formulaire ? Obtenir plutôt un numéro d’échantillon',
  'app.ownlab.pickup.line': '{name} : en attente du rapport ADN de l’échantillon {number}.',
  'app.ownlab.pickup.lineLab': '{name} : en attente du rapport ADN de l’échantillon {number} de {lab}.',
  'app.ownlab.pickup.action': 'Enregistrer son rapport',
  'app.ownlab.pair.for': 'Pour l’échantillon <b>{number}</b>.',
  'app.ownlab.pair.which': 'Pour quel échantillon est ce rapport ?',
  'app.ownlab.pair.option': '{number}, créé le {date}',
  'app.ownlab.pair.optionLab': '{number} pour {lab}, créé le {date}',
  'app.ownlab.pair.none': 'Aucun de ceux-ci',
  'app.ownlab.details.label': 'Numéros d’échantillon pour le formulaire propre d’un laboratoire',
  'app.ownlab.details.made': 'créé le {date}',
  'app.ownlab.details.saved': 'rapport enregistré le {date}',
  'app.ownlab.details.help':
    'Vous seul les voyez. Un rapport de laboratoire qui cite un de ces numéros concerne cet enregistrement.',
  // The line by the button that makes it (components/flow/SealConsent.tsx)
  'app.consent.keep':
    'En le créant, vous acceptez que vos données soient traitées aux États-Unis, comme l’explique la <link>politique de confidentialité</link>.',
};
