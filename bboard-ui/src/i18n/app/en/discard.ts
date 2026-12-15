// The record app in English: plants or material discarded from a grow batch or a harvest lot
// (veilcore/discard.ts; docs/document-chain.md, "Discarded plants or material"). Source text.
// SPDX-License-Identifier: Apache-2.0

export const discard = {
  'app.discard.kind': 'Discarded plants or material',
  'app.doc.schema.discard': 'Discarded plants or material',
  'app.doc.slot.plantsDiscarded': 'Plants discarded',
  'app.doc.slot.weightDiscardedGrams': 'Weight discarded',
  // On a batch's or a lot's page, under "Next in its chain".
  'app.discard.next': 'Record discarded plants or material',
  // At the top of the document form, arriving from there.
  'app.discard.guide.title.grow-batch': 'Discarded from batch {id}',
  'app.discard.guide.title.harvest-lot': 'Discarded from lot {id}',
  'app.discard.guide.text':
    'Record plants or material from {id} that were thrown out or destroyed: how many plants, the weight, why and when. As the file, add your own record of it, such as the destruction record or a photo of the scale. It gets its own date and shows in the chain of {id}.',
  // Hemp licensees: Res. ARICCAME 69/2026 Anexo VI, arts. 5, 13 and 16; propagation-material licensees:
  // Res. ARICCAME 41/2026 Anexo I, art. 12.7; an association: Res. MS 800/2021 art. 4 ter inc. h (docs/argentina-rules.md).
  'app.discard.guide.not':
    'This puts a date on your own record. It doesn’t notify or report anything to anyone. Hemp licensees (Res. ARICCAME 69/2026, Anexo VI) still send ARICCAME the notice before destroying and the destruction record, or, for routine small discards ARICCAME has accepted, the two reports a year (art. 16). Propagation-material licensees (Res. ARICCAME 41/2026) keep their destruction records on file. For an association under REPROCANN, the rules say nothing specific on discards beyond its cultivation plan and production record (Res. MS 800/2021, art. 4 ter, item h).',
  'app.discard.titleFor': 'Discarded from {id}',
  'app.discard.f.numbers': 'How much',
  'app.discard.f.weightHelp': 'Pick the unit beside the box. It is sealed in whole grams.',
  'app.discard.f.date': 'Date discarded',
  'app.discard.f.dateHelp': 'The day it was thrown out or destroyed, as you state it. It can’t be after today.',
  // The general "Reference number" and "Date on the document" boxes, named for the destruction record.
  'app.discard.f.reference': 'Destruction record no. (optional)',
  'app.discard.f.referenceHelp': 'The number on your destruction record, if it has one.',
  'app.discard.f.issued': 'Date on that record (optional)',
  'app.discard.f.material': 'What was discarded (optional)',
  'app.discard.f.materialOther': 'What it was',
  'app.discard.material.plants': 'Whole plants',
  'app.discard.material.fresh': 'Fresh flower',
  'app.discard.material.dried': 'Dried flower',
  'app.discard.material.biomass': 'Leaves, stems and trim',
  'app.discard.material.other': 'Other',
  'app.discard.f.reason': 'Why',
  'app.discard.f.reasonHelp': 'For example: mould, male plants, a lab test over the limit. It goes in the notes.',
  'app.discard.f.weightHow': 'The weight was (optional)',
  'app.discard.weightHow.weighed': 'Weighed',
  'app.discard.weightHow.estimated': 'Estimated',
  'app.discard.f.method': 'How it was destroyed (optional)',
  'app.discard.f.methodHelp': 'For example: ground, mixed with soil and composted. It goes in the notes.',
  'app.discard.need.date': 'Give the date it was discarded. It can’t be after today.',
  'app.discard.need.reason': 'Say why it was discarded.',
  'app.discard.need.zero': 'Nothing to record: both numbers are zero.',
  'app.discard.beforeSource': 'This date is before the date stated on {name} ({day}). Check it; you can still seal it.',
  // "What it's about" without "(optional)": on a discard the batch or lot is required and locked.
  'app.discard.f.about': 'What it’s about',
  'app.discard.aboutLocked': 'Linked to {name}, where it came from. You can add other records.',
  // On the record's own page and a check page.
  'app.discard.k.date': 'Date discarded',
  'app.discard.k.material': 'What was discarded',
  'app.discard.k.reason': 'Why',
  'app.discard.k.weightHow': 'The weight was',
  'app.discard.k.method': 'How it was destroyed',
};
