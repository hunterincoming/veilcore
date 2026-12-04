// The record app in French: firma digital in a sealed PDF (../en/firma.ts). « firma digital » et
// « firma electrónica » restent en espagnol : ce sont les noms de la loi argentine. DRAFT:
// machine-assisted, to be checked by a fluent speaker before publishing (docs/translations/README.md).
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const firma = {
  'app.doc.firma.checking': 'Recherche d’une signature dans {name}…',
  'app.doc.firma.digital':
    'Signé numériquement (firma digital, Argentine) par : {who}, certificat délivré par {issuer}',
  'app.doc.firma.electronic': 'Firma electrónica, pas firma digital : signé par {who}, selon le certificat.',
  'app.doc.firma.why.no-chain': 'Le certificat ne remonte pas à l’AC Raíz, la racine argentine de la firma digital.',
  'app.doc.firma.why.not-valid-then': 'Le certificat n’était pas valide à la date de signature.',
  'app.doc.firma.why.revoked': 'Le certificat était révoqué avant la date de signature.',
  'app.doc.firma.why.key-usage': 'Le certificat n’est pas fait pour signer des documents.',
  'app.doc.firma.broken':
    '{name} porte une signature qui ne lui correspond pas : le fichier a été modifié après la signature, ou la signature est abîmée.',
  'app.doc.firma.unsupported': '{name} porte une signature d’un type que ce site ne peut pas vérifier.',
  'app.doc.firma.unreadable': '{name} porte une signature dans un format que ce site ne reconnaît pas.',
  'app.doc.firma.sealedWith': 'Ce qui a été trouvé est scellé avec le registre.',
  'app.doc.firma.recorded': 'Trouvé au moment du scellement, dans le navigateur de la personne qui a scellé :',
  'app.doc.firma.recordedPick': 'Choisissez le fichier ci-dessus pour le vérifier vous-même ici.',
  'app.doc.firma.again': 'Vérifié à nouveau ici, à partir du fichier :',
  'app.doc.firma.againSame': 'C’est ce qui avait été trouvé au scellement.',
  'app.doc.firma.againDiffers': 'Ce n’est pas ce qui avait été trouvé au scellement.',
  'app.doc.firma.againNone':
    'Vérifié à nouveau ici : ce fichier ne porte aucune signature que ce site puisse vérifier.',
  'app.doc.firma.d.checked': 'Vérifié dans ce navigateur, sans aucune clé de VeilCore :',
  'app.doc.firma.d.unchanged': 'Le document signé n’a pas changé depuis sa signature.',
  'app.doc.firma.d.notWhole':
    'Quelque chose a été ajouté au fichier après cette signature. La partie signée n’a pas changé.',
  'app.doc.firma.d.chain': 'Le certificat remonte à l’{root} par {issuer}.',
  'app.doc.firma.d.unlisted': '{issuer} ne figure pas sur la liste des certificateurs agréés du {date}.',
  'app.doc.firma.d.id': 'Numéro du signataire dans le certificat : {id}.',
  'app.doc.firma.d.time':
    'Heure de signature : {time}, selon l’ordinateur du signataire lui-même. Personne n’a vérifié cette horloge.',
  'app.doc.firma.d.noTime':
    'La signature n’indique pas d’heure : le certificat a été vérifié à la date de la vérification.',
  'app.doc.firma.d.ts':
    'Horodatage : {time}, par {tsa}, qui remonte à l’AC Raíz. Le certificat a été vérifié à cette heure-là.',
  'app.doc.firma.d.tsUntraced':
    'Horodatage : {time}, par {tsa}. Il ne remonte pas à l’AC Raíz, il n’a donc pas été utilisé.',
  'app.doc.firma.d.revGood':
    'Absent de la liste des certificats révoqués du certificateur du {date}, que le fichier contient.',
  'app.doc.firma.d.revoked': 'Révoqué le {date}, selon la liste du certificateur du {crl}, que le fichier contient.',
  'app.doc.firma.d.notChecked': 'Non vérifié :',
  'app.doc.firma.d.revNot':
    'Si le certificat avait été révoqué : le fichier ne contient aucune liste de certificats révoqués, et la liste d’aujourd’hui ne dit rien de la date de signature.',
  'app.doc.firma.d.ocsp': 'Le fichier contient une réponse d’état en ligne (OCSP) que ce site ne lit pas encore.',
  'app.doc.firma.d.person':
    'Si cette personne peut signer pour le laboratoire ou l’entreprise : un certificat nomme une personne, même s’il nomme aussi une organisation.',
  'app.doc.firma.d.content': 'Si ce que dit le document est vrai.',
  'app.doc.firma.d.electronic':
    'La firma electrónica est une signature, mais sans les présomptions de la firma digital (Ley 25.506, art. 5) : si elle est contestée, c’est à qui l’invoque de la prouver.',
} satisfies Partial<AppTranslation>;
