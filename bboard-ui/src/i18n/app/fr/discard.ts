// Français (vous) : plantes ou matière écartées d’un lot de culture ou d’un lot de récolte
// (../en/discard.ts).
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const discard = {
  'app.discard.kind': 'Plantes ou matière écartées',
  'app.doc.schema.discard': 'Plantes ou matière écartées',
  'app.doc.slot.plantsDiscarded': 'Plantes écartées',
  'app.doc.slot.weightDiscardedGrams': 'Poids écarté, en grammes',
  'app.discard.next': 'Enregistrer des plantes ou de la matière écartées',
  'app.discard.guide.title.grow-batch': 'Écarté du lot de culture {id}',
  'app.discard.guide.title.harvest-lot': 'Écarté du lot {id}',
  'app.discard.guide.text':
    'Enregistrez les plantes ou la matière de {id} jetées ou détruites : combien de plantes, le poids, pourquoi et quand. Comme fichier, ajoutez votre propre trace, par exemple le procès-verbal de destruction ou une photo de la balance. Il reçoit sa propre date et apparaît dans la chaîne de {id}.',
  'app.discard.guide.not':
    'Cela date votre propre trace. Rien n’est signalé ni déclaré à personne. En Argentine, l’avis avant destruction et le procès-verbal de destruction vont toujours à l’ARICCAME (Res. ARICCAME 69/2026, Anexo VI).',
  'app.discard.titleFor': 'Écarté de {id}',
  'app.discard.f.numbers': 'Combien',
  'app.discard.f.date': 'Date de l’écart',
  'app.discard.f.dateHelp': 'Le jour où cela a été jeté ou détruit, selon vous. Pas après aujourd’hui.',
  'app.discard.f.material': 'Ce qui a été écarté (facultatif)',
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
  'app.discard.need.date': 'Indiquez la date de l’écart. Pas après aujourd’hui.',
  'app.discard.need.reason': 'Indiquez pourquoi cela a été écarté.',
  'app.discard.k.date': 'Date de l’écart',
  'app.discard.k.material': 'Ce qui a été écarté',
  'app.discard.k.reason': 'Pourquoi',
  'app.discard.k.weightHow': 'Le poids a été',
  'app.discard.k.method': 'Comment cela a été détruit',
} satisfies Partial<AppTranslation>;
