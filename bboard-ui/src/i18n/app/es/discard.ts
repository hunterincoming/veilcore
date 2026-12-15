// Español (usted): plantas o material descartado de un lote de cultivo o de cosecha
// (../en/discard.ts). Términos de Res. ARICCAME 69/2026 (licencias de cáñamo), Anexos V y VI: «plantas descartadas»,
// «material vegetal descartado», «acta de inutilización», «registro interno acumulativo».
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const discard = {
  'app.discard.kind': 'Plantas o material descartado',
  'app.doc.schema.discard': 'Plantas o material descartado',
  'app.doc.slot.plantsDiscarded': 'Plantas descartadas',
  'app.doc.slot.weightDiscardedGrams': 'Peso descartado',
  'app.discard.next': 'Registrar plantas o material descartado',
  'app.discard.guide.title.grow-batch': 'Descartado del lote de cultivo {id}',
  'app.discard.guide.title.harvest-lot': 'Descartado del lote {id}',
  'app.discard.guide.text':
    'Registre las plantas o el material de {id} que se descartaron o destruyeron: cuántas plantas, el peso, por qué y cuándo. Como archivo, agregue su propio registro, por ejemplo el acta de inutilización o una foto de la balanza. Recibe su propia fecha y aparece en la cadena de {id}.',
  'app.discard.guide.not':
    'VeilCore le pone fecha a su propio registro. No avisa ni informa nada a nadie. Si tiene licencia de cáñamo (Res. ARICCAME 69/2026, Anexo VI), el aviso previo a la destrucción y el acta de inutilización se siguen presentando ante ARICCAME o, para los descartes menores habituales que ARICCAME haya admitido, los dos reportes anuales (art. 16). Si tiene licencia de material de propagación (Res. ARICCAME 41/2026), las actas se conservan en el establecimiento. Para una asociación del REPROCANN, las normas no dicen nada específico sobre descartes más allá del plan de cultivo y su registro de producción (Res. MS 800/2021, art. 4° ter, inc. h).',
  'app.discard.titleFor': 'Descartado de {id}',
  'app.discard.f.numbers': 'Cuánto',
  'app.discard.f.weightHelp': 'Elija la unidad junto a la casilla. Se sella en gramos enteros.',
  'app.discard.f.date': 'Fecha del descarte',
  'app.discard.f.dateHelp':
    'El día en que se descartó o destruyó, según lo declara usted. No puede ser posterior a hoy.',
  'app.discard.f.reference': 'Número de acta (opcional)',
  'app.discard.f.referenceHelp': 'El número de su acta de inutilización, si lo tiene.',
  'app.discard.f.issued': 'Fecha del acta (opcional)',
  'app.discard.f.material': 'Qué se descartó (opcional)',
  'app.discard.f.materialOther': 'Qué fue',
  'app.discard.material.plants': 'Plantas enteras',
  'app.discard.material.fresh': 'Flor fresca',
  'app.discard.material.dried': 'Flor seca',
  'app.discard.material.biomass': 'Hojas, tallos y recortes',
  'app.discard.material.other': 'Otro',
  'app.discard.f.reason': 'Motivo',
  'app.discard.f.reasonHelp': 'Por ejemplo: hongos, plantas macho, un análisis por encima del límite. Va en las notas.',
  'app.discard.f.weightHow': 'El peso fue (opcional)',
  'app.discard.weightHow.weighed': 'Pesado',
  'app.discard.weightHow.estimated': 'Estimado',
  'app.discard.f.method': 'Cómo se destruyó (opcional)',
  'app.discard.f.methodHelp': 'Por ejemplo: triturado, mezclado con tierra y compostado. Va en las notas.',
  'app.discard.need.date': 'Indique la fecha del descarte. No puede ser posterior a hoy.',
  'app.discard.need.reason': 'Indique el motivo del descarte.',
  'app.discard.need.zero': 'No hay nada que registrar: los dos números son cero.',
  'app.discard.beforeSource':
    'Esta fecha es anterior a la fecha indicada en {name} ({day}). Revísela; igual puede sellarlo.',
  // "What it's about" without "(optional)": on a discard the batch or lot is required and locked.
  'app.discard.f.about': 'Sobre qué es',
  'app.discard.aboutLocked': 'Vinculado a {name}, de donde proviene. Puede agregar otros registros.',
  'app.discard.k.date': 'Fecha del descarte',
  'app.discard.k.material': 'Qué se descartó',
  'app.discard.k.reason': 'Motivo',
  'app.discard.k.weightHow': 'El peso fue',
  'app.discard.k.method': 'Cómo se destruyó',
} satisfies Partial<AppTranslation>;
