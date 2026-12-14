// French (vous): the pack for the authority. DRAFT: machine-assisted, to be checked by a fluent
// speaker before publishing (docs/translations/README.md). Terms as in ../../fr.ts.
// One of ours is always an "enregistrement VeilCore" or has an "ID VeilCore"; "registre" and
// "inscription" are only the national variety register's.
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const pack = {
  'app.pack.home': 'Dossier pour REPROCANN / SEDRONAR',
  'app.pack.more': 'Dossier pour une autorité',
  'app.pack.title': 'Dossier pour REPROCANN / SEDRONAR',
  'app.pack.intro':
    'Pour une association de cannabis médical en Argentine. Il rassemble ce que vos enregistrements VeilCore montrent sur une période, comme pièces justificatives pour la déclaration semestrielle et le registre de production, indique ce qui manque et donne le lien de vérification de chaque enregistrement VeilCore. Vous le relisez, le signez et l’envoyez vous-même.',
  'app.pack.form.period': 'Période',
  'app.pack.form.periodSix': 'Six derniers mois',
  'app.pack.form.periodPermit': 'Année du permis',
  'app.pack.form.periodOther': 'Autres dates',
  'app.pack.form.permitStart': 'Date de début du permis',
  'app.pack.form.from': 'Du',
  'app.pack.form.to': 'Au',
  'app.pack.form.badPeriod': 'Choisissez une date de début antérieure ou égale à la date de fin.',
  'app.pack.form.association': 'Nom de l’association',
  'app.pack.form.preparedBy': 'Préparé par',
  'app.pack.form.countsTitle': 'Plantes',
  'app.pack.form.countsHelp':
    'Saisissez les chiffres que vous déclarez. Les sommes ci-dessous ne sont qu’un repère : une somme de lots de culture scellés n’est pas un inventaire.',
  'app.pack.form.sumsPlants':
    'Vos lots de culture datés sur cette période totalisent {plants} plantes (lots avec ce comptage : {counted} sur {batches}).',
  'app.pack.form.sumsFlower':
    'Ils totalisent {inFlower} plantes en floraison (lots avec ce comptage : {counted} sur {batches}).',
  'app.pack.form.sumsNone': 'Aucun lot de culture daté sur cette période n’a de comptage de plantes scellé.',
  'app.pack.form.plants': 'Nombre total de plantes',
  'app.pack.form.inFlower': 'Plantes en floraison',
  'app.pack.form.patients': 'Nombre de patients rattachés',
  'app.pack.form.patientsHelp':
    'Un nombre seulement, jamais de noms. Il sert à établir ce dossier et à rien d’autre : il n’est pas enregistré et n’est envoyé ni à VeilCore ni à personne.',
  'app.pack.form.badNumber': 'Saisissez un nombre entier, ou laissez vide.',
  'app.pack.form.lang': 'Langue du dossier',
  'app.pack.form.make': 'Établir le dossier',
  'app.pack.form.making': 'Recherche de la date de chaque enregistrement VeilCore…',
  'app.pack.form.print': 'Imprimer ou enregistrer en PDF',
  'app.pack.form.printHelp': 'Dans la fenêtre d’impression, choisissez « Enregistrer au format PDF » et le papier A4.',
  'app.pack.form.linksWarn':
    'Ces liens montrent les données scellées de chaque enregistrement à quiconque ouvre le PDF, y compris le lieu de culture si vous l’avez scellé. Si ce n’est pas nécessaire, choisissez « ID et code de preuve seulement ». Enregistrements : {list}.',
  'app.pack.form.linksLocal':
    'Certains sont conservés sur cet appareil uniquement. En envoyant le dossier, leurs données en sortent.',
  'app.pack.form.none': 'Aucun lot de culture ni lot de récolte n’est daté sur cette période dans ce navigateur.',
  'app.pack.form.failed': 'Le dossier n’a pas pu être établi : {reason}',
  'app.pack.doc.title': 'Pièces justificatives pour le rapport semestriel et le registre de production',
  'app.pack.doc.sub': 'Établies à partir des enregistrements VeilCore de l’association.',
  'app.pack.doc.notFormShort': 'Ce n’est pas un formulaire officiel.',
  'app.pack.doc.rules':
    'Pour la déclaration semestrielle sous serment et le rapport de chromatographie par lot (Rés. MS 800/2021, art. 4 ter, section « Personas jurídicas permitidas », point f, introduit par la Rés. MS 1780/2025), et pour le registre de production du plan de culture (même section, point h). Compétences déléguées à la SEDRONAR par la Rés. MS 376/2026, art. 17.',
  'app.pack.doc.association': 'Association : {name}',
  'app.pack.doc.preparedBy': 'Préparé par : {name}',
  'app.pack.doc.period': 'Période : du {from} au {to}',
  'app.pack.doc.made': 'Établi le {at} à partir de {records} de ce navigateur.',
  'app.pack.doc.records.one': 'un enregistrement VeilCore',
  'app.pack.doc.records.other': '{count} enregistrements VeilCore',
  'app.pack.doc.pageOf': 'page {page} sur {pages}',
  'app.pack.doc.gapsTitle': 'Liste interne avant l’envoi (non imprimée)',
  'app.pack.doc.gapsNone': 'Rien ne manque, d’après ces enregistrements VeilCore.',
  'app.pack.doc.variety': '1. Variété génétique inscrite utilisée',
  'app.pack.doc.varietyHelp':
    'Les plantes ou souches que nomment les lots de culture. Le numéro d’inscription est celui qu’a indiqué l’association : scellé dans son enregistrement VeilCore ou complété à la main sur cette feuille ; personne ne l’a comparé au registre officiel.',
  'app.pack.doc.col.variety': 'Variété',
  'app.pack.doc.col.registration': 'Numéro d’inscription de la variété',
  'app.pack.doc.col.record': 'ID VeilCore',
  'app.pack.doc.regNone': 'Aucun numéro indiqué dans VeilCore',
  'app.pack.doc.regPending': 'Demandée, pas encore inscrite ({file})',
  'app.pack.doc.regStated': 'Indiqué par l’association : {text}',
  'app.pack.doc.varietyNone':
    'Les lots de culture de ces enregistrements VeilCore ne nomment aucun enregistrement VeilCore d’origine.',
  'app.pack.doc.sourceMissing': '{name} (ID VeilCore {id}) : nommé par un lot de culture, absent de ce navigateur.',
  'app.pack.doc.plants': '2. Plantes',
  'app.pack.doc.plantsTotal': 'Nombre total de plantes',
  'app.pack.doc.plantsFlower': 'Plantes en floraison',
  'app.pack.doc.notGiven': 'Non indiqué',
  'app.pack.doc.typed':
    'Tel que déclaré par le responsable en établissant ce dossier. Pas tiré d’un enregistrement VeilCore scellé.',
  'app.pack.doc.sums':
    'Somme calculée par VeilCore, à titre indicatif : les lots de culture imprimés dans ce dossier totalisent {plants} plantes et {inFlower} en floraison. C’est un calcul sur ces enregistrements, pas un chiffre que déclare l’association, et une somme de lots n’est pas un inventaire.',
  'app.pack.doc.patients': '3. Patients rattachés',
  'app.pack.doc.patientsNote':
    'Un nombre seulement, saisi par le responsable en établissant ce dossier. Il ne figure dans aucun enregistrement VeilCore et n’a pas été envoyé à VeilCore.',
  'app.pack.doc.production': '4. Registre de production',
  'app.pack.doc.productionHelp':
    'Chaque étape est un enregistrement VeilCore scellé par l’association, qui nomme le précédent. Ce lien est la déclaration du détenteur lui-même : personne ne le compare à l’enregistrement VeilCore qu’il nomme.',
  'app.pack.doc.col.step': 'Étape',
  'app.pack.doc.col.name': 'Nom et ID VeilCore',
  'app.pack.doc.col.date': 'Dates',
  'app.pack.doc.col.figures': 'Chiffres (tels que scellés)',
  'app.pack.doc.col.about': 'Concerne',
  'app.pack.doc.outside': 'Daté avant cette période : un lot de récolte de la période le concerne.',
  'app.pack.doc.batchFigures': '{plants} plantes, {inFlower} en floraison',
  'app.pack.doc.batchNoFigures': 'Aucun comptage scellé',
  'app.pack.doc.lotFigures': '{plants} plantes récoltées',
  'app.pack.doc.plan': 'Plan de culture : {plan}',
  'app.pack.doc.harvested': 'Date de récolte déclarée : {date}',
  'app.pack.doc.form': 'Forme du produit : {form}',
  'app.pack.doc.planted': 'Date de plantation déclarée : {date}',
  'app.pack.doc.material': 'Planté à partir de : {material}',
  'app.pack.doc.materialFrom': 'Origine du matériel de multiplication : {from}',
  'app.pack.doc.materialLot': 'Lot ou étiquette du matériel de multiplication : {lot}',
  'app.pack.doc.license': 'Numéro de licence : {license}',
  'app.pack.doc.chromatography': '5. Rapport chromatographique par lot de récolte',
  'app.pack.doc.chromatographyHelp':
    'Un rapport de laboratoire ou un certificat d’analyse scellé comme enregistrement VeilCore concernant le lot. Ses chiffres ne sont montrés que si la signature d’un laboratoire sur eux est vérifiée et que le laboratoire est identifié.',
  'app.pack.doc.lot': 'Lot {lot}',
  'app.pack.doc.labSigned': 'Résultat signé par un laboratoire. {signer}',
  'app.pack.doc.document':
    'Document scellé : « {title} ». Le rapport est le fichier du laboratoire ; ce qu’il dit est dans ce fichier, pas dans ce dossier.',
  'app.pack.doc.labUnnamed':
    'Une signature de laboratoire l’accompagne, mais aucun laboratoire n’est identifié derrière elle ici : ses chiffres ne sont donc pas montrés.',
  'app.pack.doc.missing': 'Aucun rapport de chromatographie sur ce lot n’est scellé dans VeilCore.',
  'app.pack.doc.proofs': '6. Codes de preuve, liens de vérification et dates',
  'app.pack.doc.proofsHelp':
    'Chacun peut ouvrir chaque lien de vérification gratuitement et sans compte. Un enregistrement VeilCore montre que celui qui l’a scellé détenait déjà son fichier et ses données à sa date. Il ne montre pas que ce qu’il dit est vrai.',
  'app.pack.doc.recordId': 'ID VeilCore {id}',
  'app.pack.doc.proofCode': 'Code de preuve',
  'app.pack.doc.checkLink': 'Lien de vérification',
  'app.pack.doc.onPaper':
    'Sur papier : scannez le code QR, ou ouvrez {site}/verify et saisissez l’ID VeilCore {id} et le code de preuve ci-dessus.',
  'app.pack.doc.noLink': 'Pas de lien de vérification : cet enregistrement VeilCore n’est pas encore scellé.',
  'app.pack.doc.local': 'Conservé sur l’appareil de l’association uniquement.',
  'app.pack.doc.dateRests': 'Sur quoi repose la date',
  'app.pack.role.source': 'Origine',
  'app.pack.role.grow-batch': 'Lot de culture',
  'app.pack.role.harvest-lot': 'Lot de récolte',
  'app.pack.role.report': 'Rapport de laboratoire',
  'app.pack.doc.notForm':
    'Ce document n’est pas un formulaire officiel et ne remplace pas le rapport semestriel fait sous serment : c’est un document d’appui. VeilCore n’est pas lié au Ministerio de Salud, au REPROCANN ni à la SEDRONAR, et ne présente rien au nom de l’association. L’association le vérifie, le signe et l’envoie elle-même.',
  'app.pack.doc.handover':
    'Établi uniquement à partir des enregistrements VeilCore de ce navigateur. Les enregistrements VeilCore scellés sur l’appareil d’un autre responsable n’y figurent qu’une fois restaurés ici depuis la sauvegarde de cette personne.',
  'app.pack.doc.signSign': 'Signature',
  'app.pack.doc.signName': 'Nom en capitales',
  'app.pack.doc.signRole': 'Qualité (représentant légal / responsable technique)',
  'app.pack.doc.signDate': 'Date',
  'app.pack.date.unsealed': 'Non scellé : rien ne le date.',
  'app.pack.date.none': 'Pas encore daté sur aucun réseau.',
  'app.pack.date.unchecked':
    'La date n’a pas pu être vérifiée à l’établissement du dossier. Établissez le dossier à nouveau dans une minute.',
  'app.pack.date.pending':
    'Dans un lot. À l’établissement du dossier, ce navigateur n’avait aucune transaction Midnight utilisable pour ce lot.',
  'app.pack.date.test': ' Un réseau de test : données d’exercice, pas une vraie date.',
  'app.pack.date.checked':
    'Sur {where} : vérifié par ce navigateur à l’établissement du dossier. La racine du lot figure dans la transaction {tx}, bloc {block}, {at}.{test}',
  'app.pack.date.failed':
    'Sur {where} : non confirmé. Ce navigateur a recherché la transaction et elle ne correspond pas à ce qu’indique le registre de VeilCore. Ne vous fiez pas à cette date ; le lien de vérification montre pourquoi.',
  'app.pack.date.reported':
    'Sur {where} : {date}, selon le registre de VeilCore. Non vérifié par ce navigateur ; le lien de vérification le recherche.{test}',
  'app.pack.date.noTime': 'heure non indiquée',
  'app.pack.date.bitcoin':
    'Bitcoin : le registre de VeilCore indique la racine du lot dans le bloc Bitcoin {block}, le {at}. Vérifiez-le avec le fichier OpenTimestamps du lot.',
  'app.pack.date.bitcoinPending': 'Bitcoin : horodatage en attente, pas encore dans un bloc Bitcoin.',
  'app.pack.date.tsa':
    'RFC 3161 : la racine du lot porte un horodatage de {tsa}, à {at} selon le jeton. Le jeton a été vérifié contre la racine du lot dans ce navigateur ; la preuve d’inclusion de cet enregistrement VeilCore le relie à cette racine.',
  'app.pack.date.tsaUnnamed': 'une autorité d’horodatage',
  'app.pack.date.tsaNotCompared':
    'Ce jeton d’horodatage n’a pas été comparé à la date sur Midnight, car ce navigateur n’a pas pu vérifier cette date. Une fois la date sur Midnight ou Bitcoin vérifiée, fiez-vous à elle : un jeton d’horodatage ne peut pas rendre la date de l’enregistrement plus ancienne.',
  'app.pack.date.tsaDisagree':
    'Les dates ne concordent pas : ce jeton d’horodatage est antérieur de plus de 24 heures à la date sur Midnight vérifiée par ce navigateur ({at}). Fiez-vous à la date sur Midnight : un jeton d’horodatage ne peut pas rendre la date de l’enregistrement plus ancienne. Un lot est parfois daté sur Midnight ou Bitcoin avec des jours de retard : cela seul ne montre donc pas que le jeton d’horodatage est faux.',
  'app.pack.date.tsaQualified':
    'Le registre de VeilCore indique que cette autorité est qualifiée selon {scheme}. Vérifiez vous-même la liste de confiance avant de vous y fier.',
  'app.pack.gap.chromatography': 'Lot {lot} : aucun rapport chromatographique.',
  'app.pack.gap.registration': '{name} : aucun numéro d’inscription de la variété n’a été indiqué.',
  'app.pack.gap.source': '{name} : nommé par un lot de culture, mais absent de ce navigateur.',
  'app.pack.gap.replaced':
    '{name} : remplacé par une correction, et sa dernière version est introuvable dans ce navigateur, le dossier le laisse donc de côté.',
  'app.pack.gap.noBatches': 'Aucun lot de culture n’est daté sur cette période.',
  'app.pack.gap.noLots': 'Aucun lot de récolte n’est daté sur cette période.',
  'app.pack.gap.plants': 'Nombre total de plantes : non indiqué.',
  'app.pack.gap.inFlower': 'Plantes en floraison : non indiqué.',
  'app.pack.gap.plantsPartial.one': 'Un lot de culture de la période n’a aucun comptage de plantes scellé.',
  'app.pack.gap.plantsPartial.other': '{count} lots de culture de la période n’ont aucun comptage de plantes scellé.',
  'app.pack.gap.inFlowerPartial.one':
    'Un lot de culture de la période n’a aucun comptage scellé des plantes en floraison.',
  'app.pack.gap.inFlowerPartial.other':
    '{count} lots de culture de la période n’ont aucun comptage scellé des plantes en floraison.',
  'app.pack.gap.patients': 'Nombre de patients rattachés : non indiqué.',
  'app.pack.gap.undated.one': 'Un enregistrement VeilCore n’a pas de date sur Midnight dans ce dossier.',
  'app.pack.gap.undated.other': '{count} enregistrements VeilCore n’ont pas de date sur Midnight dans ce dossier.',
  'app.pack.gap.unchecked.one':
    'Une date est celle que donne le registre de VeilCore, non vérifiée sur le réseau principal de Midnight par ce navigateur.',
  'app.pack.gap.unchecked.other':
    '{count} dates sont celles que donne le registre de VeilCore, non vérifiées sur le réseau principal de Midnight par ce navigateur.',
  'app.pack.gap.testing.one':
    'Un enregistrement VeilCore a été daté avec le smart contract de VeilCore, version 2, réservé aux tests de VeilCore et non destiné aux enregistrements : on ne peut pas se fier à cette date.',
  'app.pack.gap.testing.other':
    '{count} enregistrements VeilCore ont été datés avec le smart contract de VeilCore, version 2, réservé aux tests de VeilCore et non destiné aux enregistrements : on ne peut pas se fier à ces dates.',
  'app.pack.gap.locked.one':
    'Un enregistrement VeilCore de ce navigateur est verrouillé (scellé avec une clé qu’il n’a pas) et est laissé de côté.',
  'app.pack.gap.locked.other':
    '{count} enregistrements VeilCore de ce navigateur sont verrouillés (scellés avec une clé qu’il n’a pas) et sont laissés de côté.',
  'app.pack.form.printedHelp': 'Imprimé sur le dossier.',
  'app.pack.form.links': 'Liens de vérification',
  'app.pack.form.linksPlain': 'ID et code de preuve seulement (recommandé)',
  'app.pack.form.linksDetails': 'Avec les données scellées de chaque enregistrement',
  'app.pack.form.linksPlainHelp':
    'Qui ouvre un lien peut vérifier la date de chaque enregistrement VeilCore. Les données que vous avez scellées ne sont pas dans les liens.',
  'app.pack.form.attach':
    'En l’envoyant, joignez ces fichiers tels que vous les avez scellés, sans les modifier : {list}. Un inspecteur en a besoin pour voir ce que dit chaque lot et chaque rapport.',
  'app.pack.doc.notCovered':
    'Non couverts : la liste des usagers, le rapport du directeur médical, les mouvements et le stockage du plan de culture, les lieux de culture et les documents de transport. Ils sont présentés séparément.',
  'app.pack.doc.dateWritten': 'Date du document : {date}',
  'app.pack.doc.dateNet': 'Date sur Midnight : {date}',
  'app.pack.doc.dateNetReported': 'Date sur Midnight : {date}, selon le serveur de registres de VeilCore',
  'app.pack.doc.dateNetNone': 'Date sur Midnight : aucune pour l’instant',
  'app.pack.doc.netLater':
    'La date sur Midnight est postérieure à la date du document : cet enregistrement VeilCore montre seulement qu’il existait au plus tard le {date}.',
  'app.pack.doc.netAfterPeriod':
    'La date sur Midnight est postérieure à la fin de la période : cet enregistrement VeilCore montre seulement qu’il existait au plus tard le {date}.',
  'app.pack.doc.at': '{date} {time} {zone}',
  'app.pack.doc.labUnvetted':
    '{signer}. VeilCore n’a pas vérifié qui détient cette clé, donc ses chiffres ne sont pas affichés ici.',
  'app.pack.doc.labSignatureLaw':
    'La signature d’un laboratoire dans VeilCore est une signature électronique (Argentine, Ley 25.506, art. 5), pas une signature numérique. Le rapport qui fait foi est celui du laboratoire.',
  'app.pack.doc.qrLabel': 'Code QR : lien de vérification de l’ID VeilCore {id}',
  'app.pack.doc.linkNoOwner':
    'Un lien de vérification montre qu’un enregistrement VeilCore existait au plus tard à une date. Il ne montre pas qui le détient : quiconque connaît son ID et son code de preuve peut le citer. Sur demande, l’association montre qu’elle le détient avec ce qu’elle seule conserve : le fichier scellé et les données scellées de chaque enregistrement VeilCore, qui redonnent le même code de preuve. Pour un enregistrement de plante, elle peut aussi répondre, depuis son navigateur, à une demande de preuve sur Midnight.',
  'app.pack.doc.linksPlain':
    'Les liens ne portent que l’ID et le code de preuve de chaque enregistrement VeilCore : ils montrent sa date, pas les données scellées.',
  'app.pack.doc.linksDetails':
    'Les liens portent les données scellées de chaque enregistrement VeilCore : quiconque les ouvre les voit.',
  'app.pack.doc.attachTitle': '7. Fichiers joints',
  'app.pack.doc.attachHelp':
    'L’association joint ces fichiers tels qu’elle les a scellés, sans modification. Pour vérifier qu’un fichier est celui qui a été scellé, il faut le lien du document avec ses données scellées : demandez-le à l’association. Cette page compare le fichier avec celui qui a été scellé.',
  'app.pack.doc.attachHelpDetails':
    'L’association joint ces fichiers tels qu’elle les a scellés, sans modification. Pour vérifier qu’un fichier est celui qui a été scellé, ouvrez le lien de vérification de son enregistrement VeilCore et choisissez le fichier.',
  'app.pack.doc.col.file': 'Fichier',
  'app.pack.doc.col.fileOf': 'Enregistrement VeilCore',
  'app.pack.doc.col.sha': 'Code du fichier (SHA-256)',
  'app.pack.doc.signScope':
    'Par cette signature, l’association déclare, sous sa responsabilité, que le nombre total de plantes, les plantes en floraison et le nombre de patients rattachés figurant dans ce dossier, ainsi que les données qu’elle a écrites dans ses enregistrements VeilCore, sont exacts. Les sommes indicatives de VeilCore, les dates sur Midnight, les codes de preuve et les liens de vérification sont produits par VeilCore et chacun peut les vérifier ; ils ne sont pas une déclaration de l’association.',
  'app.pack.gap.netLater.one':
    'Un enregistrement VeilCore a été daté sur Midnight plus d’une semaine après la date qu’il concerne (sa date du document ou, pour une mise au rebut, la date de mise au rebut). Le dossier le signale.',
  'app.pack.gap.netLater.other':
    '{count} enregistrements VeilCore ont été datés sur Midnight plus d’une semaine après la date qu’ils concernent (la date du document ou, pour une mise au rebut, la date de mise au rebut). Le dossier les signale.',
  'app.pack.doc.netLaterShort': 'postérieure à la date du document',
  'app.pack.doc.netAfterPeriodShort': 'postérieure à la période',
  'app.pack.doc.dateGiven': 'Date indiquée par l’association : {date}',
  'app.pack.doc.dateNetFailed': 'Date sur Midnight : non confirmée (voir le lien de vérification)',
  'app.pack.gap.leftOut.one':
    'Un enregistrement VeilCore n’est pas imprimé : il n’est pas scellé, attend encore sa date sur Midnight, ou sa date n’a pas pu être vérifiée. Refaites le dossier dans quelques minutes ; si cela reste ainsi, corrigez-le avant l’envoi.',
  'app.pack.gap.leftOut.other':
    '{count} enregistrements VeilCore ne sont pas imprimés : ils ne sont pas scellés, attendent encore leur date sur Midnight, ou leur date n’a pas pu être vérifiée. Refaites le dossier dans quelques minutes ; si cela reste ainsi, corrigez-les avant l’envoi.',
  'app.pack.doc.regByHand': '______________ (à compléter à la main)',
  'app.pack.form.nothingToPrint':
    'Rien à imprimer pour l’instant : aucun lot de culture ni lot de récolte de cette période n’a de date sur Midnight. Si vous venez de les sceller, refaites le dossier dans quelques minutes.',
  // A harvest lot's lot sheet (LotSheetPage.tsx): for hemp licensees, Res. ARICCAME 69/2026, Anexo V, art. 12; for an association, inc. h of Res. MS 800/2021 art. 4 ter (docs/argentina-rules.md).
  'app.lotsheet.open': 'Imprimer une fiche de lot',
  'app.lotsheet.title': 'Fiche de lot',
  'app.lotsheet.intro':
    'Une page pour ce lot de récolte, avec ce que vous avez enregistré sur le lot et les enregistrements auxquels il est relié, chacun avec son lien de vérification et sa date sur Midnight. Elle est faite dans ce navigateur. Pour les titulaires d’une licence de chanvre (Res. ARICCAME 69/2026), elle suit la fiche de lot modèle de l’Anexo V, art. 12. Pour une association du REPROCANN, c’est un support pour son registre de production (Rés. MS 800/2021, art. 4 ter, point h).',
  'app.lotsheet.notLot':
    'Cette page est pour un lot de récolte gardé sur cet appareil. Cet enregistrement n’en est pas un, ou il n’est pas ici.',
  'app.lotsheet.back': 'Retour au lot',
  'app.lotsheet.form.who': 'Imprimé en haut (facultatif)',
  'app.lotsheet.form.whoHelp':
    'Pour cette impression seulement : ni enregistré ni envoyé. Laissé vide, chacun s’imprime comme une ligne à remplir à la main.',
  'app.lotsheet.form.lang': 'Langue de la fiche',
  'app.lotsheet.form.make': 'Faire la fiche de lot',
  'app.lotsheet.form.failed': 'La fiche de lot n’a pas pu être faite : {reason}',
  'app.lotsheet.doc.title': 'Fiche de lot',
  'app.lotsheet.doc.lot': 'Lot {id}',
  'app.lotsheet.doc.statement':
    'Les données du lot telles que celui qui l’a scellé les a enregistrées dans VeilCore. VeilCore date ses propres déclarations : personne n’a vérifié ce qu’elles disent.',
  'app.lotsheet.doc.rule':
    'Pour les titulaires d’une licence de chanvre (Res. ARICCAME 69/2026) : construite d’après la fiche de lot modèle de l’Anexo V, art. 12 (points 12.1 à 12.21) ; l’Anexo V, art. 6 énumère les mêmes données pour chaque lot. Pour une association du REPROCANN : support pour son registre de production (Rés. MS 800/2021, art. 4 ter, point h, introduit par la Rés. MS 1780/2025) ; ces règles ne fixent aucun format de fiche de lot. Une ligne sans rien d’enregistré reste à remplir à la main.',
  'app.lotsheet.doc.made':
    'Faite le {at} dans ce navigateur, à partir des enregistrements qu’il garde. Seul le code de preuve de chaque enregistrement a servi, pour chercher sa date.',
  'app.lotsheet.doc.who': 'Titulaire de la licence ou association',
  'app.lotsheet.doc.data': 'Le lot',
  'app.lotsheet.doc.dataHelp':
    'Tel que celui qui l’a scellé l’a enregistré, sur le lot ou sur le lot de culture dont il vient. Les comptes et les poids sont ceux qu’il a saisis ; personne ne les a mesurés.',
  'app.lotsheet.doc.byHand': 'Absent de vos enregistrements : laissé en blanc pour être rempli à la main.',
  'app.lotsheet.doc.onBatch': 'selon {batch}',
  'app.lotsheet.doc.fromSource': 'selon l’enregistrement de génétique du lot de culture',
  'app.lotsheet.doc.wet': 'Poids frais à la récolte, plantes entières coupées : {g} g',
  'app.lotsheet.doc.dry': 'Poids sec, tel que stocké : {g} g',
  'app.lotsheet.doc.discarded': 'D’après les enregistrements de mise au rebut de ce lot : {n}',
  'app.lotsheet.doc.discardedBatch': 'D’après les enregistrements de mise au rebut de son lot de culture {batch} : {n}',
  'app.lotsheet.doc.discardedBatchNote':
    'Les mises au rebut d’un lot de culture comptent pour tout ce lot de culture, qui a pu aussi donner d’autres lots.',
  'app.lotsheet.doc.discardCount': 'Nombre de plantes :',
  'app.lotsheet.doc.recordLine': '{name} (ID VeilCore {id})',
  'app.lotsheet.doc.missing':
    'Nommé par ce lot ou son lot de culture, mais absent de cet appareil : {name} (ID VeilCore {id}).',
  'app.lotsheet.doc.records': 'Enregistrements VeilCore : liens de vérification et dates',
  'app.lotsheet.doc.not':
    'Cette fiche n’est pas un formulaire officiel. Elle ne remplace ni les registres du lot, ni les documents de transport, ni aucun autre document que les autorités délivrent ou demandent, et VeilCore ne leur transmet rien.',
  'app.lotsheet.doc.dateGiven': 'Date indiquée par celui qui l’a scellé : {date}',
  'app.lotsheet.doc.local': 'Gardé seulement sur l’appareil de celui qui l’a scellé.',
  'app.lotsheet.role.source': 'Génétique d’origine',
  'app.lotsheet.role.grow-batch': 'Lot de culture',
  'app.lotsheet.role.harvest-lot': 'Ce lot',
  'app.lotsheet.role.report': 'Rapport de laboratoire',
  'app.lotsheet.role.document': 'Document de transfert',
  'app.lotsheet.role.discard': 'Plantes ou matière mises au rebut',
  'app.lotsheet.i.1': 'Raison sociale',
  'app.lotsheet.i.2': 'Identifiant fiscal (CUIT)',
  'app.lotsheet.i.3': 'Responsable légal',
  'app.lotsheet.i.4': 'Responsable technique',
  'app.lotsheet.i.5': 'Coordonnées',
  'app.lotsheet.i.6': 'Numéro de licence',
  'app.lotsheet.i.7': 'Identifiant du lot',
  'app.lotsheet.i.8': 'Établissement',
  'app.lotsheet.i.9': 'Secteur ou unité de production',
  'app.lotsheet.i.10': 'Variété',
  'app.lotsheet.i.11': 'Matériel de multiplication',
  'app.lotsheet.i.12': 'Date de semis ou de plantation',
  'app.lotsheet.i.13': 'Date de récolte',
  'app.lotsheet.i.14': 'Plantes récoltées',
  'app.lotsheet.i.15': 'Plantes écartées',
  'app.lotsheet.i.16': 'Biomasse obtenue (poids frais après récolte, poids sec après conditionnement)',
  'app.lotsheet.i.17': 'Inflorescences obtenues (poids frais après récolte, poids sec après conditionnement)',
  'app.lotsheet.i.18': 'Résultats d’analyse (certificats d’analyse)',
  'app.lotsheet.i.19': 'Mouvements enregistrés',
  'app.lotsheet.i.20': 'Destination',
  'app.lotsheet.i.21': 'Observations',
  // Combined and split lots, in the pack and on the lot sheet.
  'app.pack.doc.combinedFrom': 'Regroupé à partir des lots : {lots}',
  'app.pack.doc.splitFrom': 'Fraction du lot : {lot}',
  'app.lotsheet.doc.combinedFrom': 'Regroupé à partir des lots {lots}',
  'app.lotsheet.doc.splitFrom': 'Fraction du lot {lot}',
  'app.lotsheet.role.origin-lot': 'Lot d’origine',
  'app.pack.role.discard': 'Mise au rebut',
  'app.pack.doc.lotWet': '{g} g frais',
  'app.pack.doc.lotDry': '{g} g sec',
  'app.pack.doc.discardPlants': '{plants} plantes mises au rebut',
  'app.pack.doc.discardGrams': '{g} g mis au rebut',
  'app.pack.doc.discarded': 'Date de mise au rebut déclarée : {date}',
  'app.pack.doc.discardMaterial': 'Mis au rebut : {material}',
  'app.pack.doc.weightHow.weighed': 'Poids : pesé',
  'app.pack.doc.weightHow.estimated': 'Poids : estimé',
  'app.pack.doc.totals': 'Totaux de la période',
  'app.pack.doc.total.batches': 'Lots de culture',
  'app.pack.doc.total.plants': 'Plantes dans ces lots de culture',
  'app.pack.doc.total.lots': 'Lots de récolte d’origine',
  'app.pack.doc.total.harvested': 'Plantes récoltées',
  'app.pack.doc.total.wet': 'Poids frais',
  'app.pack.doc.total.dry': 'Poids sec',
  'app.pack.doc.total.combined': 'Lots regroupés à partir d’autres lots',
  'app.pack.doc.total.split': 'Fractions de lots divisés',
  'app.pack.doc.total.discards': 'Mises au rebut enregistrées',
  'app.pack.doc.total.plantsDiscarded': 'Plantes mises au rebut',
  'app.pack.doc.total.gramsDiscarded': 'Poids mis au rebut',
  'app.pack.doc.totalGrams': '{g} g',
  'app.pack.doc.totalPartial': '({counted} enregistrements VeilCore sur {of} l’indiquent)',
  'app.pack.doc.totalsNote':
    'Sommes calculées par VeilCore, à titre indicatif, sur les enregistrements VeilCore imprimés dans cette partie. C’est un calcul sur ce que l’association a scellé, pas un chiffre qu’elle déclare, ni un inventaire : rien ici ne montre ce qui a été délivré, déplacé ou est en stock.',
  'app.pack.doc.netLaterDiscarded':
    'La date sur Midnight est postérieure à la date de mise au rebut : cet enregistrement VeilCore montre seulement qu’il existait au plus tard le {date}.',
  'app.pack.doc.netLaterDiscardedShort': 'postérieure à la date de mise au rebut',
  'app.pack.doc.totalTooLarge': 'Trop grand pour être additionné',
  'app.pack.doc.totalsRule':
    'Les lots de récolte, les plantes récoltées et les poids ne comptent que les lots de récolte d’origine : une fraction d’un lot divisé ou un lot regroupé à partir d’autres lots n’est comptée que sur sa propre ligne, pour qu’aucune récolte ne soit comptée deux fois.',
  'app.pack.doc.total.unmarked':
    'Lots qui renvoient à un autre lot sans être marqués regroupés ni divisés (non additionnés)',
  'app.lotsheet.role.sender-record': 'Lot d’origine, tel que l’expéditeur l’a enregistré',
  'app.lotsheet.replaced':
    'Ce lot a été remplacé par une correction. Une fiche n’est faite qu’à partir de la dernière version d’un lot, donc cette version n’est pas imprimée.',
  'app.lotsheet.replacedOpen': 'Ouvrir la fiche de la dernière version',
  'app.lotsheet.replacedNotHere':
    'Ce lot a été remplacé par une correction, et sa dernière version est introuvable dans ce navigateur, donc aucune fiche n’en est faite. Une fiche n’est faite qu’à partir de la dernière version d’un lot.',
  'app.lotsheet.doc.replaced':
    '{name} (ID VeilCore {id}) a été remplacé par une correction, et sa dernière version est introuvable dans ce navigateur, donc cette fiche le laisse de côté.',
  'app.lotsheet.doc.replacedPlanted':
    '{name} (ID VeilCore {id}) : remplacé par une correction dont la dernière version est introuvable dans ce navigateur, donc sa date de plantation n’est pas imprimée.',
  'app.lotsheet.doc.receivedLot':
    '{lot} a été reçu d’un autre détenteur. Son propre enregistrement du lot : ID VeilCore {id}.',
} satisfies Partial<AppTranslation>;
