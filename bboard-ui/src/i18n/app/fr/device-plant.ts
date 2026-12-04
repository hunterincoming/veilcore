// The record app in French: a plant kept on this device only (en/device-plant.ts).
// SPDX-License-Identifier: Apache-2.0

export const devicePlant = {
  'app.dplant.p4':
    'Son lien de vérification montre quand il a été daté, pas son nom ni ses détails. Pour les montrer, remettez son dossier de preuve : il se vérifie sans VeilCore.',
  'app.dplant.p6':
    'Non proposé pour lui : l’envoyer à un laboratoire, les licences, les corrections, et montrer des détails choisis sur sa page de vérification. Tout cela passe par la copie de l’enregistrement chez VeilCore.',
  'app.dplant.forced':
    'Un parent que vous avez choisi est gardé uniquement sur cet appareil, donc cette plante aussi. Sinon, le nom et l’identifiant de ce parent partiraient chez VeilCore dans la copie verrouillée de cet enregistrement.',
  'app.dplant.untickConfirm':
    'Cette plante vient d’un enregistrement gardé uniquement sur cet appareil. Si vous décochez ceci, elle est sauvegardée chez VeilCore comme tout enregistrement : ce que vous avez saisi (son nom, l’obtenteur, l’espèce, les notes et sa provenance) part chez VeilCore dans une copie verrouillée que vous seul pouvez ouvrir. Décocher ?',
  'app.dplant.review':
    'Gardé uniquement sur cet appareil. Le scellement envoie à VeilCore son identifiant, son code de preuve et sa liaison de clé, pour le dater, et rien de ce que vous avez saisi. Il n’horodate pas la clé : vous pourrez le faire plus tard depuis sa page.',
  'app.dplant.facts.title': 'Ce qui a été scellé',
  'app.dplant.check.title': 'Lien de vérification',
  'app.dplant.check.text':
    'La personne à qui vous l’envoyez voit que le code de preuve de cet enregistrement est daté, et quand. Pas son nom ni ses détails : VeilCore ne les a pas, et le lien ne les contient pas.',
  'app.dplant.check.copy': 'Copier le lien de vérification',
  'app.dplant.bundle.text':
    'Pour montrer ce qui a été scellé, remettez son dossier de preuve. Il contient les détails de l’enregistrement, et sa page de vérification en recalcule le code de preuve, sans réseau et sans VeilCore.',
  'app.dplant.own.title': 'Montrer que vous le détenez',
  'app.dplant.own.text':
    'Cet enregistrement se reconnaît à sa clé, pas à un nom. Horodatez sa clé, puis répondez avec elle à la demande de la personne qui vérifie. Aucune des deux étapes n’envoie ce que vous avez saisi.',
  'app.dplant.tech.text':
    'Inutile pour la date de cet enregistrement. Horodater sa clé sur Midnight vous permet de montrer plus tard, si on vous le demande, que vous détenez toujours cet enregistrement.',
  'app.dplant.next': 'Enregistrer la génération suivante',
  'app.dplant.nextHint': 'Elle aussi reste uniquement sur cet appareil.',
  'app.dplant.off.title': 'Non proposé pour un enregistrement gardé uniquement sur cet appareil',
  'app.dplant.off.share':
    'Montrer des détails choisis sur sa page de vérification : VeilCore les publierait depuis sa copie.',
  'app.dplant.off.lab':
    'L’envoyer à un laboratoire, et recevoir des rapports de laboratoire : la remise passe par VeilCore.',
  'app.dplant.off.license': 'Licences et accords : VeilCore les garde avec sa copie.',
  'app.dplant.off.correct':
    'Le corriger : une correction est enregistrée chez VeilCore. Créez plutôt un nouvel enregistrement.',
  'app.dplant.off.clones':
    'Plusieurs clones à la fois : ils sont enregistrés par VeilCore. Enregistrez chaque plante séparément.',
  'app.dplant.off.notYet':
    'Associer un rapport de laboratoire, son arbre généalogique sur Midnight et les étiquettes QR : pas encore proposés.',
} as const;
