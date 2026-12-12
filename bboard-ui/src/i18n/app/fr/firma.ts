// The record app in French: firma digital in a sealed PDF (../en/firma.ts). « firma digital » et
// « firma electrónica » restent en espagnol : ce sont les noms de la loi argentine. DRAFT:
// machine-assisted, to be checked by a fluent speaker before publishing (docs/translations/README.md).
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const firma = {
  'app.doc.firma.checking': 'Recherche d’une signature dans {name}…',
  'app.doc.firma.digital':
    'Signé numériquement (firma digital, Argentine) par : {who}, certificat délivré par {issuer}',
  'app.doc.firma.electronic':
    'Firma electrónica, pas firma digital : un certificat que personne n’a vérifié dit que {who} a signé.',
  'app.doc.firma.why.no-chain': 'Le certificat ne remonte pas à l’AC Raíz, la racine argentine de la firma digital.',
  'app.doc.firma.why.not-valid-then': 'Le certificat n’était pas valide à la date de signature.',
  'app.doc.firma.why.revoked': 'Selon la liste du certificateur contenue dans le fichier, le certificat est révoqué.',
  'app.doc.firma.why.key-usage': 'Le certificat n’est pas fait pour signer des documents.',
  'app.doc.firma.broken':
    '{name} porte une signature qui ne lui correspond pas : le fichier a été modifié après la signature, ou la signature est abîmée.',
  'app.doc.firma.unsupported': '{name} porte une signature d’un type que ce site ne peut pas vérifier.',
  'app.doc.firma.unreadable': '{name} porte une signature dans un format que ce site ne reconnaît pas.',
  'app.doc.firma.write': 'Écrire le nom et le numéro du signataire dans cet enregistrement',
  'app.doc.firma.writeHelp':
    'Ajoute aux notes de cet enregistrement le nom du signataire, son CUIL ou CUIT, son organisation et les détails du certificat. Toute personne qui reçoit un lien de vérification incluant cet enregistrement peut les lire ; VeilCore ne le peut pas. Si la case reste décochée, rien n’est écrit au sujet de la signature.',
  'app.doc.firma.noRoom':
    'Tous les détails des signatures ne tiennent pas dans les notes de cet enregistrement. Raccourcissez vos notes ou décochez « {box} », puis scellez à nouveau.',
  'app.doc.firma.tooMany':
    'Ces fichiers comportent plus de {max} signatures, et les notes d’un enregistrement peuvent contenir les détails de {max} signatures au plus. Décochez « {box} » ou choisissez moins de fichiers, puis scellez à nouveau.',
  'app.doc.firma.tooManyOne':
    'Ce fichier comporte plus de {max} signatures, et les notes d’un enregistrement peuvent contenir les détails de {max} signatures au plus. Décochez « {box} », puis scellez à nouveau.',
  'app.doc.firma.tooManyEach':
    'Chacun de ces fichiers comporte plus de {max} signatures, et les notes d’un enregistrement peuvent contenir les détails de {max} signatures au plus. Décochez « {box} », puis scellez à nouveau.',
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
  'app.doc.firma.electronicChained':
    'Firma electrónica, pas firma digital : signé par {who}, certificat délivré par {issuer}.',
  'app.doc.firma.digitalNotWhole':
    'Signé (firma digital) par {who}, certificat délivré par {issuer}, mais quelque chose a été ajouté au fichier après la signature : ce que vous voyez n’est peut-être pas ce qui a été signé.',
  'app.doc.firma.digitalFormer':
    'Signé (firma digital) par {who} avec un certificat de {issuer}, qui ne figure pas aujourd’hui sur la liste des certificateurs agréés.',
  'app.doc.firma.why.restricted': 'Le certificat porte une restriction que ce site ne sait pas lire.',
  'app.doc.firma.why.expired-untimed':
    'Le certificat a expiré, et seule l’horloge du signataire dit que la signature est antérieure.',
  'app.doc.firma.d.org': 'Le certificat nomme aussi {org}. Cela ne montre pas que cette personne parle en son nom.',
  'app.doc.firma.d.revStale':
    'Si le certificat était révoqué à la date de signature : la liste des certificats révoqués du fichier date du {date}, avant cette date.',
  'app.doc.firma.sealedSays':
    'La personne qui a scellé dit que son navigateur a trouvé une signature de {who} ({kind}, certificat de {issuer}). Rien ici ne l’a vérifiée.',
  'app.doc.firma.recordedPickOwn':
    'Pour la vérifier, choisissez le fichier plus bas, sous « Est-ce le même fichier ? ».',
  'app.doc.firma.d.laterOnly':
    'Après cette signature, le fichier n’a reçu que d’autres signatures, des horodatages ou des listes de certificats révoqués.',
  'app.doc.firma.d.tsRevoked':
    'Horodatage : {time}, par {tsa}. Selon la liste du certificateur que le fichier contient, son certificat est révoqué, il n’a donc pas été utilisé.',
  'app.doc.firma.digitalSigned':
    'Signé (firma digital) par {who}, certificat délivré par {issuer}. Cette vérification porte sur la version qui a été signée.',
  'app.doc.firma.addedKnown':
    'Ajouté après la signature : {what}. Un lecteur PDF affiche le fichier entier, qui peut avoir un autre aspect que la version signée.',
  'app.doc.firma.addedUnknown':
    'Après la signature, quelque chose a été ajouté que ce site ne sait pas identifier. Un lecteur PDF affiche le fichier entier, qui peut avoir un autre aspect que la version signée.',
  'app.doc.firma.added.signature': 'une autre signature',
  'app.doc.firma.added.timestamp': 'un horodatage',
  'app.doc.firma.added.validation': 'des données pour vérifier les certificats plus tard',
  'app.doc.firma.saveSigned': 'Enregistrer la version signée',
  'app.doc.firma.saveSignedHint':
    'Le fichier exactement tel qu’il était à la signature, sans ce qui a été ajouté ensuite. Ouvrez-le pour lire ce qui a été signé.',
  'app.doc.firma.signedFile': '{name} (version signée)',
} satisfies Partial<AppTranslation>;
