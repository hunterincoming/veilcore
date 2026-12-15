// Deutsch (Sie): verworfene Pflanzen oder verworfenes Material aus einer Anbaucharge oder einem
// Erntelos (../en/discard.ts).
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const discard = {
  'app.discard.kind': 'Verworfene Pflanzen oder verworfenes Material',
  'app.doc.schema.discard': 'Verworfene Pflanzen oder verworfenes Material',
  'app.doc.slot.plantsDiscarded': 'Verworfene Pflanzen',
  'app.doc.slot.weightDiscardedGrams': 'Verworfenes Gewicht',
  'app.discard.next': 'Verworfene Pflanzen oder verworfenes Material festhalten',
  'app.discard.guide.title.grow-batch': 'Verworfen aus der Anbaucharge {id}',
  'app.discard.guide.title.harvest-lot': 'Verworfen aus dem Los {id}',
  'app.discard.guide.text':
    'Halten Sie Pflanzen oder Material aus {id} fest, die weggeworfen oder vernichtet wurden: wie viele Pflanzen, das Gewicht, warum und wann. Fügen Sie als Datei Ihren eigenen Nachweis hinzu, etwa das Vernichtungsprotokoll oder ein Foto der Waage. Er erhält ein eigenes Datum und erscheint in der Kette von {id}.',
  'app.discard.guide.not':
    'Damit erhält Ihr eigener Nachweis ein Datum. Es wird niemand benachrichtigt und nichts gemeldet. Inhaber einer Hanflizenz (Res. ARICCAME 69/2026, Anexo VI) reichen die Anzeige vor der Vernichtung und das Vernichtungsprotokoll weiterhin bei ARICCAME ein, oder, bei von ARICCAME zugelassenen regelmäßigen kleinen Mengen, die zwei Berichte pro Jahr (Art. 16). Inhaber einer Lizenz für Vermehrungsmaterial (Res. ARICCAME 41/2026) bewahren die Protokolle im Betrieb auf. Für einen Verein im REPROCANN sagen die Regeln über Vernichtungen nichts Besonderes, außer Anbauplan und Produktionsprotokoll (Res. MS 800/2021, Art. 4 ter, Buchst. h).',
  'app.discard.titleFor': 'Verworfen aus {id}',
  'app.discard.f.numbers': 'Wie viel',
  'app.discard.f.weightHelp': 'Wählen Sie die Einheit neben dem Feld. Versiegelt wird in ganzen Gramm.',
  'app.discard.f.date': 'Vernichtet am',
  'app.discard.f.dateHelp':
    'Der Tag, an dem es weggeworfen oder vernichtet wurde, nach Ihrer Angabe. Er kann nicht nach heute liegen.',
  'app.discard.f.reference': 'Protokollnummer (optional)',
  'app.discard.f.referenceHelp': 'Die Nummer Ihres Vernichtungsprotokolls, falls es eine hat.',
  'app.discard.f.issued': 'Datum des Protokolls (optional)',
  'app.discard.f.material': 'Was verworfen wurde (optional)',
  'app.discard.f.materialOther': 'Was es war',
  'app.discard.material.plants': 'Ganze Pflanzen',
  'app.discard.material.fresh': 'Frische Blüten',
  'app.discard.material.dried': 'Getrocknete Blüten',
  'app.discard.material.biomass': 'Blätter, Stängel und Schnittreste',
  'app.discard.material.other': 'Anderes',
  'app.discard.f.reason': 'Warum',
  'app.discard.f.reasonHelp':
    'Zum Beispiel: Schimmel, männliche Pflanzen, ein Laborwert über dem Grenzwert. Es kommt in die Notizen.',
  'app.discard.f.weightHow': 'Das Gewicht wurde (optional)',
  'app.discard.weightHow.weighed': 'Gewogen',
  'app.discard.weightHow.estimated': 'Geschätzt',
  'app.discard.f.method': 'Wie es vernichtet wurde (optional)',
  'app.discard.f.methodHelp': 'Zum Beispiel: zerkleinert, mit Erde vermischt und kompostiert. Es kommt in die Notizen.',
  'app.discard.need.date': 'Geben Sie an, wann es vernichtet wurde. Das Datum kann nicht nach heute liegen.',
  'app.discard.need.reason': 'Geben Sie an, warum es verworfen wurde.',
  'app.discard.need.zero': 'Nichts festzuhalten: beide Zahlen sind null.',
  'app.discard.beforeSource':
    'Dieses Datum liegt vor dem bei {name} angegebenen Datum ({day}). Prüfen Sie es; Sie können trotzdem versiegeln.',
  // "What it's about" without "(optional)": on a discard the batch or lot is required and locked.
  'app.discard.f.about': 'Worum es geht',
  'app.discard.aboutLocked': 'Verknüpft mit {name}, woher es stammt. Sie können weitere Einträge hinzufügen.',
  'app.discard.k.date': 'Vernichtet am',
  'app.discard.k.material': 'Was verworfen wurde',
  'app.discard.k.reason': 'Warum',
  'app.discard.k.weightHow': 'Das Gewicht wurde',
  'app.discard.k.method': 'Wie es vernichtet wurde',
} satisfies Partial<AppTranslation>;
