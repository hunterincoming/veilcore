// Spanish (neutral Latin American, usted). DRAFT: machine-assisted, to be checked by a fluent
// speaker before publishing (docs/translations/README.md). Terms as in ../../es.ts.
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const common = {
  'app.common.next': 'Siguiente',
  'app.common.change': 'Cambiar',
  'app.common.add': 'Agregar',
  'app.common.tryAgain': 'Intentar de nuevo',
  'app.common.fileInEnglish': 'Este archivo está en inglés.',
  'app.common.network.mainnet': 'la red principal de Midnight',
  'app.common.network.preprod': 'Midnight preprod (red de pruebas)',
  'app.common.network.preview': 'Midnight Preview (red de pruebas)',
  'app.common.network.local': 'una red local de desarrollo',
  'app.common.cancel': 'Cancelar',
  'app.common.back': 'Atrás',
  'app.common.close': 'Cerrar',
  'app.common.closeDetails': 'Cerrar detalles y límites',
  'app.common.sentenceSep': ' ',
  // The one label of every "Details and limits" fold (components/DetailsFold.tsx).
  'app.common.details': 'Detalles y límites',
  'app.common.period': '.',
  'app.common.pageInEnglish': 'Esta página está en inglés.',
  'app.common.sectionInEnglish': 'Esta sección está en inglés, como los acuerdos de los que proviene.',
  'app.common.noDoc': 'No existe ese documento',
  'app.common.badge.webApp': 'Aplicación web',
  'app.common.badge.demo': 'Demo',
  'app.common.badge.main': 'Red principal',
  'app.common.badge.local': 'Local',
  'app.common.badge.test': 'Red de pruebas',
  'app.common.doc.published': 'Documento publicado',
  'app.common.doc.jump': 'Ir a una sección',
  'app.common.doc.argentina': 'En la Argentina: qué muestra la fecha de un registro según la ley argentina',
} satisfies Partial<AppTranslation>;
