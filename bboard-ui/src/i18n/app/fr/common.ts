// French (vous). DRAFT: machine-assisted, to be checked by a fluent speaker before publishing
// (docs/translations/README.md). Terms as in ../../fr.ts.
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const common = {
  'app.common.next': 'Suivant',
  'app.common.change': 'Modifier',
  'app.common.add': 'Ajouter',
  'app.common.tryAgain': 'Réessayer',
  'app.common.fileInEnglish': 'Ce fichier est en anglais.',
  'app.common.network.mainnet': 'le réseau principal de Midnight',
  'app.common.network.preprod': 'Midnight preprod (réseau de test)',
  'app.common.network.preview': 'Midnight Preview (réseau de test)',
  'app.common.network.local': 'un réseau de développement local',
  'app.common.cancel': 'Annuler',
  'app.common.back': 'Retour',
  'app.common.close': 'Fermer',
  'app.common.closeDetails': 'Fermer les détails et limites',
  'app.common.sentenceSep': ' ',
  // The one label of every "Details and limits" fold (components/DetailsFold.tsx).
  'app.common.details': 'Détails et limites',
  'app.common.period': '.',
  'app.common.pageInEnglish': 'Cette page est en anglais.',
  'app.common.sectionInEnglish': 'Cette section est en anglais, comme les accords dont elle provient.',
  'app.common.noDoc': 'Ce document n’existe pas',
  'app.common.badge.webApp': 'Application web',
  'app.common.badge.demo': 'Démo',
  'app.common.badge.main': 'Réseau principal',
  'app.common.badge.local': 'Local',
  'app.common.badge.test': 'Réseau de test',
  'app.common.doc.published': 'Document publié',
  'app.common.doc.jump': 'Aller à une section',
  'app.common.doc.argentina':
    'En Argentine : ce que montre la date d’un enregistrement en droit argentin (en espagnol)',
} satisfies Partial<AppTranslation>;
