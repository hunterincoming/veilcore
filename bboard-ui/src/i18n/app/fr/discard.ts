// Français (vous) : plantes ou matière mises au rebut d’un lot de culture ou d’un lot de récolte
// (../en/discard.ts).
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const discard = {
  'app.discard.kind': 'Plantes ou matière mises au rebut',
  'app.doc.schema.discard': 'Plantes ou matière mises au rebut',
  'app.doc.slot.plantsDiscarded': 'Plantes mises au rebut',
  'app.doc.slot.weightDiscardedGrams': 'Poids mis au rebut',
  'app.discard.next': 'Enregistrer des plantes ou de la matière mises au rebut',
  'app.discard.guide.title.grow-batch': 'Mis au rebut du lot de culture {id}',
  'app.discard.guide.title.harvest-lot': 'Mis au rebut du lot {id}',
  'app.discard.guide.text':
    'Enregistrez les plantes ou la matière de {id} jetées ou détruites : combien de plantes, le poids, pourquoi et quand. Comme fichier, ajoutez votre propre trace, par exemple le procès-verbal de destruction ou une photo de la balance. Il reçoit sa propre date et apparaît dans la chaîne de {id}.',
  'app.discard.guide.not':
    'Cela date votre propre trace. Rien n’est signalé ni déclaré à personne. Les titulaires d’une licence de chanvre (Res. ARICCAME 69/2026, Anexo VI) envoient toujours à l’ARICCAME l’avis avant destruction et le procès-verbal de destruction, ou, pour les petites mises au rebut courantes que l’ARICCAME a acceptées, les deux rapports annuels (art. 16). Les titulaires d’une licence de matériel de multiplication (Res. ARICCAME 41/2026) gardent les procès-verbaux dans l’établissement. Pour une association du REPROCANN, les règles ne prévoient rien de particulier sur les mises au rebut, au-delà du plan de culture et du registre de production (Rés. MS 800/2021, art. 4 ter, point h).',
  'app.discard.titleFor': 'Mis au rebut de {id}',
  'app.discard.f.numbers': 'Combien',
  'app.discard.f.weightHelp': 'Choisissez l’unité à côté de la case. C’est scellé en grammes entiers.',
  'app.discard.f.date': 'Date de mise au rebut',
  'app.discard.f.dateHelp': 'Le jour où cela a été jeté ou détruit, selon vous. Pas après aujourd’hui.',
  'app.discard.f.reference': 'N° du procès-verbal (facultatif)',
  'app.discard.f.referenceHelp': 'Le numéro de votre procès-verbal de destruction, s’il en a un.',
  'app.discard.f.issued': 'Date du procès-verbal (facultatif)',
  'app.discard.f.material': 'Ce qui a été mis au rebut (facultatif)',
  'app.discard.f.materialOther': 'Ce que c’était',
  'app.discard.material.plants': 'Plantes entières',
  'app.discard.material.fresh': 'Fleur fraîche',
  'app.discard.material.dried': 'Fleur sèche',
  'app.discard.material.biomass': 'Feuilles, tiges et chutes de taille',
  'app.discard.material.other': 'Autre',
  'app.discard.f.reason': 'Pourquoi',
  'app.discard.f.reasonHelp':
    'Par exemple : moisissure, plants mâles, une analyse au-dessus de la limite. Cela va dans les notes.',
  'app.discard.f.weightHow': 'Le poids a été (facultatif)',
  'app.discard.weightHow.weighed': 'Pesé',
  'app.discard.weightHow.estimated': 'Estimé',
  'app.discard.f.method': 'Comment cela a été détruit (facultatif)',
  'app.discard.f.methodHelp': 'Par exemple : broyé, mélangé à de la terre et composté. Cela va dans les notes.',
  'app.discard.need.date': 'Indiquez la date de mise au rebut. Pas après aujourd’hui.',
  'app.discard.need.reason': 'Indiquez pourquoi cela a été mis au rebut.',
  'app.discard.need.zero': 'Rien à enregistrer : les deux nombres sont à zéro.',
  'app.discard.beforeSource':
    'Cette date est antérieure à la date indiquée sur {name} ({day}). Vérifiez-la ; vous pouvez quand même le sceller.',
  // "What it's about" without "(optional)": on a discard the batch or lot is required and locked.
  'app.discard.f.about': 'Ce qu’il concerne',
  'app.discard.aboutLocked': 'Lié à {name}, d’où cela vient. Vous pouvez ajouter d’autres enregistrements.',
  'app.discard.k.date': 'Date de mise au rebut',
  'app.discard.k.material': 'Ce qui a été mis au rebut',
  'app.discard.k.reason': 'Pourquoi',
  'app.discard.k.weightHow': 'Le poids a été',
  'app.discard.k.method': 'Comment cela a été détruit',
} satisfies Partial<AppTranslation>;
