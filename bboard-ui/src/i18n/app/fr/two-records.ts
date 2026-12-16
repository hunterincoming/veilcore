// L’app des enregistrements en français (vous) : preuves sur deux enregistrements du même détenteur
// (../en/two-records.ts). BROUILLON : assisté par machine, à relire par un locuteur natif avant
// publication (docs/translations/README.md).
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const twoRecords = {
  'app.tworec.more.title': 'Autres façons de prouver',
  'app.tworec.more.text':
    'Comparez les chiffres scellés dans cet enregistrement avec un autre de vos enregistrements, sans montrer les chiffres.',
  'app.tworec.more.distinct': 'Montrer que ces deux enregistrements sont différents',
  'app.tworec.more.unchanged': 'Montrer qu’une correction n’a changé que ce qu’elle indique',
  'app.tworec.more.reissue': 'Montrer seulement ce que le laboratoire a changé en refaisant l’analyse',

  'app.tworec.status.notYet': 'Construit, pas encore utilisé sur le réseau principal de Midnight.',
  'app.tworec.status.ran': 'Cela a été utilisé sur le réseau principal de Midnight.',
  'app.tworec.unpaid':
    'Cela ne peut pas encore être envoyé depuis ce site : ces deux preuves n’y sont pas encore activées. Vous pouvez voir ce qui serait prouvé. Rien n’est envoyé.',
  'app.tworec.what': 'Ce qu’il faut prouver',
  'app.tworec.this': 'Cet enregistrement',
  'app.tworec.other': 'L’autre enregistrement',
  'app.tworec.original': 'L’enregistrement antérieur que celui-ci corrige',
  'app.tworec.none':
    'Vous n’avez pas d’autre enregistrement avec des chiffres selon le formulaire « {schema} ». Scellez-en d’abord un autre.',
  'app.tworec.distinct.text':
    'Cela prouve que les deux enregistrements diffèrent sur au moins {k} des chiffres que leur formulaire compare. Cela ne montre jamais quels chiffres diffèrent, de combien, ni combien. Ce nombre est fixé par le formulaire ; vous ne pouvez pas le choisir.',
  'app.tworec.unchanged.text':
    'Cochez les chiffres que la correction pouvait changer. Cela prouve que tous les autres chiffres sont identiques dans les deux enregistrements. La liste cochée est publique, pas les chiffres.',
  'app.tworec.unchanged.list': 'Pouvait changer',
  'app.tworec.unchanged.carries':
    'Déjà public sur l’enregistrement antérieur : {list}. Prouver ceci rend chacun de ces faits vrai pour cet enregistrement aussi, car ces chiffres ne sont pas cochés.',
  'app.tworec.unchanged.changed': '{label} (changé)',
  'app.tworec.preview.distinct':
    'Cela prouve : ces deux enregistrements diffèrent sur au moins {k} des chiffres que leur formulaire compare.',
  'app.tworec.preview.unchanged':
    'Cela prouve : hormis {list}, chaque chiffre de cet enregistrement est le même que dans l’enregistrement antérieur.',
  'app.tworec.preview.unchangedNone':
    'Cela prouve : chaque chiffre de cet enregistrement est le même que dans l’enregistrement antérieur.',
  'app.tworec.refuse.noNumbers': 'L’un de ces enregistrements n’a pas de chiffres scellés.',
  'app.tworec.refuse.notOffered':
    'Ce type d’enregistrement ne peut pas être comparé ainsi. Cela fonctionne pour les chiffres que vous avez saisis vous-même, selon ces formulaires : {forms}.',
  'app.tworec.refuse.sameRecord': 'C’est le même enregistrement. Choisissez-en un autre.',
  'app.tworec.refuse.otherForm':
    'Les deux enregistrements utilisent des formulaires différents : leurs chiffres ne peuvent pas être comparés.',
  'app.tworec.refuse.notReissue':
    'Sur un formulaire de résultat de laboratoire, cela ne vaut que pour la nouvelle analyse par laquelle le laboratoire remplace son propre résultat antérieur sur le même enregistrement, signée avec la même clé.',
  'app.tworec.refuse.tooFew':
    'Ces deux enregistrements diffèrent sur {n} des chiffres comparés et il en faut au moins {k} : cela ne peut pas être prouvé. Rien n’a été envoyé.',
  'app.tworec.refuse.undeclared':
    '{list} a changé mais n’est pas coché. Cochez-le, sinon cela ne peut pas être prouvé. Rien n’a été envoyé.',
  'app.tworec.refuse.saysNothing': 'Avec tous les chiffres cochés, cela ne dit rien. Laissez-en au moins un non coché.',
  'app.tworec.err.unpaid': 'Cette preuve n’est pas encore activée sur ce site : rien n’a été envoyé.',
  'app.tworec.err.deviceOnly':
    'Un enregistrement conservé seulement sur cet appareil ne peut pas être comparé ainsi. Rien n’a été envoyé.',
  'app.tworec.err.tooFew':
    'Ces deux enregistrements ne diffèrent pas sur assez de chiffres comparés : cela ne peut pas être prouvé. Rien n’a été envoyé.',
  'app.tworec.err.undeclared':
    'Un chiffre absent de votre liste a changé : cela ne peut pas être prouvé. Rien n’a été envoyé.',
  'app.tworec.err.otherRecords': 'Cette preuve porte sur d’autres enregistrements.',
  'app.tworec.err.otherList': 'Cette preuve permettait à d’autres chiffres de changer.',
  'app.tworec.err.listSaysNothing': 'Cette preuve permet à tous les chiffres de changer : elle ne dit rien.',
  'app.tworec.err.notTwo':
    'Cette transaction n’est pas une seule preuve sur deux enregistrements sur le contrat des preuves de VeilCore.',
  'app.tworec.computer':
    'La preuve prend quelques minutes et beaucoup de mémoire : utilisez un ordinateur et gardez cet onglet ouvert jusqu’à la fin. Les téléphones n’ont pas encore été testés.',
  // One line on what goes public, above the button; the full receipt is under Details.
  'app.tworec.public.distinct':
    'Devient public sur Midnight, pour toujours : un code par enregistrement, le fait que cette preuve relie les deux, le formulaire utilisé et la date. Jamais les chiffres.',
  'app.tworec.public.unchanged':
    'Devient public sur Midnight, pour toujours : un code par enregistrement, le fait que cette preuve relie les deux, le formulaire utilisé, la liste cochée et la date. Jamais les chiffres.',
  'app.tworec.tie':
    'Les codes des deux enregistrements vont sur Midnight, où VeilCore, et toute personne ayant le lien de vérification de l’un d’eux, peut rattacher cette preuve à eux. VeilCore peut aussi la rattacher aux clés de détenteur qui les ont datés.',
  'app.tworec.made': 'Ce que vous avez prouvé sur deux enregistrements',
  'app.tworec.line.distinct': '{a} et {b} diffèrent sur au moins {k} des chiffres que leur formulaire compare',
  'app.tworec.line.unchanged': '{b} a les mêmes chiffres que {a}, hormis {list}',
  'app.tworec.line.unchangedNone': '{b} a les mêmes chiffres que {a}',

  'app.tworec.not.title': 'Ce que cela ne montre pas',
  'app.tworec.not.examine':
    'C’est un comptage, pas une décision. C’est à qui les examine, par exemple un office d’examen, de décider si deux variétés ou lots sont distincts. Ceci ne remplace pas cet examen.',
  'app.tworec.not.which': 'Cela ne montre pas quels chiffres diffèrent, de combien, ni combien.',
  'app.tworec.not.typed': 'Cela ne montre pas qu’un laboratoire a mesuré ou signé les chiffres.',
  'app.tworec.not.labKey':
    'Cela ne montre pas qui détient la clé de signature au-delà de ce qui est dit ci-dessus, ni que l’échantillon analysé provenait de l’enregistrement que le laboratoire nomme.',
  'app.tworec.not.sameSample':
    'Cela ne montre pas que les deux résultats portent sur le même échantillon, la même plante, la même cible ou la même méthode : ces éléments sont dans la déclaration signée de chaque laboratoire, pas dans les chiffres comparés.',
  'app.tworec.not.reference':
    'Le détenteur a choisi l’autre enregistrement. Pour une comparaison loyale, quelqu’un d’autre que le détenteur devrait indiquer avec quel enregistrement comparer.',
  'app.tworec.not.oneParty':
    'Le détenteur détient les deux enregistrements. Cela ne permet pas à deux personnes de comparer des chiffres qu’aucune ne veut montrer à l’autre.',
  'app.tworec.not.correction':
    'Cela ne montre pas quel enregistrement est la correction, ni que l’un a remplacé l’autre.',
  'app.tworec.not.ticked': 'Un chiffre de la liste a pu changer ou non.',
  'app.tworec.not.onlyNumbers':
    'Cela porte seulement sur les chiffres scellés, pas sur les autres informations ou fichiers des enregistrements.',
  'app.tworec.not.sealed':
    'Cela porte sur les deux enregistrements tels qu’ils ont été scellés, pas sur le fait que l’un d’eux soit toujours à jour.',

  'app.tworec.check.title': 'Vérifier une preuve sur deux enregistrements',
  'app.tworec.check.intro':
    'Quelqu’un vous a envoyé ce lien pour montrer un fait sur les chiffres de deux de ses enregistrements scellés, sans montrer les chiffres. Cette page lit la preuve sur Midnight et la vérifie.',
  'app.tworec.lead.distinct':
    'Ces deux enregistrements, tous deux sous le formulaire « {form} », diffèrent sur au moins {k} des chiffres que le formulaire compare.',
  'app.tworec.lead.unchanged':
    'Chaque chiffre de l’enregistrement daté du {d2} est le même que dans l’enregistrement daté du {d1}. Seuls les chiffres suivants peuvent différer : {list}.',
  'app.tworec.lead.unchangedNone':
    'Chaque chiffre de l’enregistrement daté du {d2} est le même que dans l’enregistrement daté du {d1}.',
  'app.tworec.lead.unchangedUndated':
    'Chaque chiffre d’un enregistrement est le même que dans l’autre. Seuls les chiffres suivants peuvent différer : {list}.',
  'app.tworec.lead.unchangedNoneUndated': 'Chaque chiffre d’un enregistrement est le même que dans l’autre.',
  'app.tworec.lead.hidden': 'Les chiffres des deux enregistrements restent cachés.',
  'app.tworec.why.distinct': 'Montre qu’un enregistrement n’est pas simplement l’autre recopié sous une nouvelle date.',
  'app.tworec.why.unchanged':
    'Montre qu’aucun chiffre hors de la liste ne diffère entre les deux enregistrements. Cela ne couvre pas les autres informations ni les fichiers des enregistrements.',
  'app.tworec.check.first': 'Le premier enregistrement',
  'app.tworec.check.second': 'Le second enregistrement',
  'app.tworec.check.earlier': 'L’enregistrement antérieur (selon le détenteur)',
  'app.tworec.check.correction': 'La correction (selon le détenteur)',
  'app.tworec.check.datedEarlier': 'L’enregistrement daté plus tôt sur Midnight',
  'app.tworec.check.datedLater': 'L’enregistrement daté plus tard sur Midnight',
  'app.tworec.check.block': 'Bloc {block} sur Midnight, {date}.',

  // The check page, when the link names both records' laboratory signatures (TwoLabSigned.tsx).
  'app.tworec.lab.title': 'Signé avec une clé de laboratoire',
  'app.tworec.lab.both':
    'Les chiffres des deux enregistrements ont été signés par {who}. Les signatures ont été publiées sur Midnight au bloc {first} et au bloc {second}.',
  'app.tworec.lab.each':
    'Les chiffres du premier enregistrement ont été signés par {first}, et ceux du second par {second}. Les signatures ont été publiées sur Midnight au bloc {firstBlock} et au bloc {secondBlock}.',
  'app.tworec.lab.key': 'la clé {key}',
  'app.tworec.lab.binding':
    'Vérifié dans ce navigateur : chaque signature porte exactement sur l’enregistrement que cette preuve a comparé, donc les chiffres comparés sont ceux que cette clé a signés.',
  'app.tworec.lab.whose':
    'À qui est la clé : ce que la clé dit d’elle-même, et toute inscription affichée avec elle, tant qu’aucune liste publiée de clés de laboratoire n’existe. Comparez-la avec la clé que le laboratoire publie sur son propre site ou dans ses rapports.',
  'app.tworec.lab.failed':
    'Une signature de laboratoire de ce lien n’est pas confirmée ({which}) : {reason} Lisez les chiffres comme ceux du détenteur.',
} satisfies Partial<AppTranslation>;
