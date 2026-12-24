// French (vous). DRAFT: machine-assisted, to be checked by a fluent speaker before publishing
// (docs/translations/README.md). Terms as in ../../fr.ts.
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const verify = {
  'app.verify.report.notSaved': 'Le détenteur n’a joint aucun rapport ADN à cet enregistrement.',
  'app.verify.report.pending':
    'Le rapport ADN enregistré n’est pas affiché pour le moment : l’enregistrement a changé après que son détenteur a choisi de le partager, et son application n’a pas encore envoyé la mise à jour.',
  'app.verify.report.asOf': ' (au moment où ce lien a été créé)',
  'app.verify.report.staleNote':
    ' Ce lien a été créé quand un autre fichier était enregistré ; cette ligne concerne celui enregistré maintenant.',
  'app.verify.report.matches':
    'Le détenteur a joint un rapport ADN à cet enregistrement{asOf}. Son fichier (SHA-256 {sha}) correspond au rapport de laboratoire {lead} : signature vérifiée dans ce navigateur.{rest}{staleNote}',
  'app.verify.report.which': 'Le rapport ADN joint à cet enregistrement{asOf} (SHA-256 {sha})',
  'app.verify.report.replaced':
    '{which} a été remplacé par son laboratoire le {on} par un rapport corrigé. {tail}{staleNote}',
  'app.verify.report.withdrawn': '{which} a été retiré par son laboratoire le {on}. {tail}{staleNote}',
  'app.verify.report.ownSha':
    'Le détenteur a joint un fichier de rapport ADN à cet enregistrement{asOf} (SHA-256 {sha}). Aucune signature de laboratoire montrée ici n’y correspond : tel que montré, c’est la propre déclaration du détenteur. Les signatures d’un laboratoire sont privées, sauf si le détenteur choisit de les montrer.{staleNote}',
  'app.verify.report.own':
    'Le détenteur a joint un fichier de rapport ADN à cet enregistrement. Aucune signature de laboratoire montrée ici n’y correspond : tel que montré, c’est la propre déclaration du détenteur. Les signatures d’un laboratoire sont privées, sauf si le détenteur choisit de les montrer.{staleNote}',
  'app.verify.report.unnamedSigned':
    'Le détenteur a joint un rapport ADN à cet enregistrement. Ce lien ne nomme pas le fichier : cette page ne peut donc pas dire s’il s’agit du rapport signé indiqué ci-dessus.',
  'app.verify.report.unnamedWithdrawn':
    'Le détenteur a joint un rapport ADN à cet enregistrement. Ce lien ne nomme pas le fichier, et chaque rapport signé montré ici a été retiré par son laboratoire : c’est donc la propre déclaration du détenteur.',
  'app.verify.report.unnamedNone':
    'Le détenteur a joint un rapport ADN à cet enregistrement. Aucune signature de rapport de laboratoire n’est montrée ici : tel que montré, c’est donc la propre déclaration du détenteur. Les signatures d’un laboratoire sont privées, sauf si le détenteur choisit de les montrer.',
  'app.verify.kind.receipts.one': 'un accusé de réception de laboratoire',
  'app.verify.kind.receipts.other': '{count} accusés de réception de laboratoire',
  'app.verify.kind.reports.one': 'un rapport de laboratoire',
  'app.verify.kind.reports.other': '{count} rapports de laboratoire',
  'app.verify.kind.statements.one': 'une déclaration signée',
  'app.verify.kind.statements.other': '{count} déclarations signées',
  'app.verify.kind.and': ' et ',
  'app.verify.withdrawnSignatures.one':
    'Une signature a été retirée par son signataire et n’est donc pas comptée : {what}.',
  'app.verify.withdrawnSignatures.other':
    '{count} signatures ont été retirées par leurs signataires et ne sont donc pas comptées : {what}.',
  'app.verify.anchor.registryDate': '{date}, selon le registre de VeilCore',
  'app.verify.anchor.noDate': 'non indiquée (le registre de VeilCore ne donne pas de date pour cette transaction)',
  'app.verify.anchor.lookingUp': 'Consultation de cette transaction sur {network}…',
  'app.verify.anchor.twoIndexers': ' Deux indexeurs Midnight distincts ont donné la même réponse.',
  'app.verify.anchor.contract': ' Cette date vient du smart contract de VeilCore, version {version}.',
  'app.verify.anchor.keys.oneKey': ' Qui peut modifier ce contrat : une seule clé, pas encore remise au comité.',
  'app.verify.anchor.keys.committee':
    ' Qui peut modifier ce contrat : le comité {threshold} sur {committee} ({threshold} de ses {committee} membres doivent être d’accord).',
  'app.verify.anchor.keys.retired': ' Qui peut modifier ce contrat : personne. Il ne peut plus être modifié.',
  'app.verify.anchor.v2Caution':
    'Le smart contract de VeilCore, version 2, est déployé sur le réseau principal de Midnight pour des tests de VeilCore. Il n’a pas encore été examiné de façon indépendante et n’est pas destiné à vos enregistrements.',
  'app.verify.anchor.checked':
    'Vérifié sur Midnight : cette racine de lot a été écrite par la transaction {tx} dans le bloc {block} le {at}.{contract}{two}{test}',
  'app.verify.anchor.failed':
    'Non confirmé sur Midnight : {reason}. Ne vous fiez pas à la date signalée par le registre.',
  'app.verify.anchor.dateNotChecked': 'La date est {date} ; non vérifiée ici.',
  'app.verify.anchor.oneIndexer': 'Un seul des deux indexeurs Midnight a pu le confirmer, et il faut les deux. {date}',
  'app.verify.anchor.unreadable':
    'Impossible de lire la date sur Midnight pour le moment. Ne vous fiez pas à cette date tant qu’elle n’est pas confirmée. {date}',
  'app.verify.anchor.notYet':
    'L’indexeur Midnight n’affiche pas encore cette transaction. Il est peut-être encore en train de rattraper son retard : réessayez dans quelques minutes, et ne vous fiez pas à cette date tant qu’elle n’est pas confirmée. {date}',
  'app.verify.anchor.noIndexer': 'Impossible de joindre un indexeur Midnight. {date}',
  'app.verify.anchor.headingTest':
    'Horodatage vérifié sur un réseau de test : données d’entraînement, pas une vraie date',
  'app.verify.anchor.headingChecked': 'Horodatage vérifié sur Midnight',
  'app.verify.anchor.headingFailed': 'Horodatage non confirmé sur Midnight',
  'app.verify.anchor.eventTestTitle': 'Horodatage vérifié sur un réseau de test',
  'app.verify.anchor.eventChecked':
    'Lot {batch} : cette page a trouvé la racine du lot dans la transaction {tx}, bloc {block}, sur {where}.{test}',
  'app.verify.anchor.eventFailed': 'Lot {batch} : {reason}. Ne vous fiez pas à la date signalée par le registre.',
  'app.verify.anchor.whyChecking': 'Cette page la consulte sur Midnight.',
  'app.verify.anchor.whyUnreachable': 'Cette page n’a pas pu joindre Midnight pour la vérifier.',
  'app.verify.anchor.whyUnread': 'Cette page n’a pas pu le lire sur Midnight à l’instant.',
  'app.verify.anchor.whyNotLooked': 'Cette page ne l’a pas consultée sur Midnight.',
  'app.verify.anchor.eventReportedTitle': 'Horodatage signalé par le registre',
  'app.verify.anchor.inTx': ' dans la transaction {tx}',
  'app.verify.anchor.eventReported':
    'Lot {batch} : le registre indique que la racine du lot a été inscrite sur {where}{tx}. La date est {date}. {why} Ne vous fiez pas à la date tant qu’elle n’est pas vérifiée.{test}',
  'app.verify.anchor.summaryAdd': '{summary} Vérifié sur Midnight : l’horodatage de la racine du lot.',
  'app.verify.field.existence': 'Détention antérieure (affichée une fois son lot daté)',
  'app.verify.field.attestation-status': 'Si un rapport ADN est enregistré',
  'app.verify.field.descent-clean': 'État de la lignée, selon le registre',
  'app.verify.field.sealed-at': 'Quand il a été scellé (horloge de l’appareil du détenteur)',
  'app.verify.field.parent-names': 'Noms des cultivars parents',
  'app.verify.field.breeding-method': 'Méthode de sélection',
  'app.verify.field.individual-id': 'Numéro d’identification individuel et son système',
  'app.verify.field.genetics': 'La génétique elle-même — jamais divulguée, par principe',
  'app.verify.sum.reports.one': 'un rapport de laboratoire',
  'app.verify.sum.reports.other': '{count} × rapport de laboratoire',
  'app.verify.sum.receipts.one': 'un accusé de réception de laboratoire',
  'app.verify.sum.receipts.other': '{count} × accusé de réception de laboratoire',
  'app.verify.sum.statements.one': 'une déclaration signée',
  'app.verify.sum.statements.other': '{count} × déclaration signée',
  'app.verify.sum.what': ' ({list})',
  'app.verify.sum.comma': ', ',
  'app.verify.sum.bound': 'le code de preuve du lien correspond à celui que signale le registre',
  'app.verify.sum.inBatch': 'l’enregistrement est dans son lot',
  'app.verify.sum.signatures.one': 'une signature le concernant{what}',
  'app.verify.sum.signatures.other': '{count} signatures le concernant{what}',
  'app.verify.sum.nothing':
    'Rien sur cette page n’a pu être vérifié dans ce navigateur : tout provient du registre de VeilCore.',
  'app.verify.sum.list': '{rest} et {last}',
  'app.verify.sum.checked':
    'Vérifié dans ce navigateur : {list}. Tout le reste provient du registre de VeilCore.{unbound}',
  'app.verify.sum.unbound':
    ' Ce lien ne nomme aucun code de preuve : ces vérifications ont donc utilisé celui du registre, et rien n’est coché.',
  'app.verify.heading.nothingSealed': 'Enregistrement trouvé, rien de scellé',
  'app.verify.heading.unbound': 'Ce que signale le registre : ce lien n’a pas de code de preuve à comparer',
  'app.verify.heading.checking': 'Vérification…',
  'app.verify.heading.reported': 'Horodatage signalé par le registre, non vérifié ici',
  'app.verify.heading.pending': 'Dans un lot, pas encore d’horodatage ici',
  'app.verify.heading.unchecked': 'Impossible de vérifier l’horodatage pour le moment',
  'app.verify.heading.none': 'Pas encore d’horodatage',
  'app.verify.heading.waiting': 'Date à venir',
  'app.verify.heading.waitingStamped': 'Horodaté, date sur Midnight à venir',
  'app.verify.thisId': 'cet identifiant',
  'app.verify.kindReceipt': 'Accusé de réception d’un laboratoire pour un échantillon',
  'app.verify.kindReport': 'Rapport de laboratoire (SHA-256 du fichier {sha})',
  'app.verify.kindStatement': 'Déclaration signée',
  'app.verify.forWhom': 'Pour le code de preuve que signale le registre : ',
  'app.verify.intro': 'La vérification est gratuite et ne demande aucun compte. <link>Qu’est-ce que VeilCore ?</link>',
  'app.verify.checkingRecord': 'Vérification de l’enregistrement',
  'app.verify.notFound': 'Aucun enregistrement trouvé pour {id}',
  'app.verify.notFoundText':
    'Aucun enregistrement ne porte cet identifiant. Si vous l’avez saisi, vérifiez qu’il n’y a pas de faute de frappe. S’il vient d’un lien, vérifiez que le lien est complet.',
  'app.verify.goHome': 'Accueil',
  'app.verify.verdict.checking': 'Vérification de cet enregistrement dans votre navigateur…',
  'app.verify.verdict.dated': 'Daté du {date}. Toutes les vérifications ont réussi dans votre navigateur.',
  'app.verify.verdict.datedTest':
    'Date d’essai, {date}, sur un réseau de test : ce n’est pas une vraie date. Toutes les vérifications ont réussi dans votre navigateur.',
  'app.verify.verdict.datedButFailed':
    'Daté du {date}, mais certaines vérifications ont échoué. Voir les vérifications ci-dessous.',
  'app.verify.verdict.reported':
    'Le serveur de VeilCore indique qu’il a été daté le {date}. Votre navigateur n’a pas encore confirmé cette date lui-même.',
  'app.verify.verdict.reportedNoDate':
    'Le serveur de VeilCore indique qu’il est daté, sans donner de date. Votre navigateur ne l’a pas encore confirmé lui-même.',
  'app.verify.verdict.dateFailed':
    'La vérification de la date a échoué dans votre navigateur. Ne vous fiez pas à cette date.',
  'app.verify.verdict.notYet':
    'Enregistré. Sa date publique est ajoutée avec le prochain groupe d’enregistrements. Revenez voir plus tard.',
  'app.verify.verdict.notYetStamped':
    'Enregistré, avec un horodatage du {date}. La date sur Midnight suit avec le prochain groupe d’enregistrements.',
  'app.verify.verdict.reportedNoDateButFailed':
    'Le serveur de VeilCore indique qu’il est daté, sans donner de date, et toutes les vérifications n’ont pas réussi. Voir les vérifications ci-dessous.',
  'app.verify.verdict.reportedButFailed':
    'Le serveur de VeilCore indique qu’il a été daté le {date}, mais toutes les vérifications n’ont pas réussi. Voir les vérifications ci-dessous.',
  'app.verify.verdict.datedWithdrawn':
    'Daté du {date}, mais un laboratoire a retiré sa signature. Voir les vérifications ci-dessous.',
  'app.verify.verdict.dateUnchecked':
    'Impossible de vérifier la date pour le moment. Le serveur de VeilCore indique que cet enregistrement est daté, mais cette page n’a pas pu le confirmer. Réessayez dans une minute.',
  'app.verify.verdict.notYetFailed':
    'Pas encore daté, et toutes les vérifications n’ont pas réussi. Voir les vérifications ci-dessous.',
  'app.verify.verdict.inBatch': 'Dans un lot, pas encore de date Midnight ici.',
  'app.verify.verdict.inBatchFailed':
    'Dans un lot, pas encore de date Midnight ici, et toutes les vérifications n’ont pas réussi. Voir les vérifications ci-dessous.',
  'app.verify.verdict.unchecked': 'Impossible de vérifier la date pour le moment. Réessayez dans une minute.',
  'app.verify.verdict.uncheckedFailed':
    'Impossible de vérifier la date pour le moment, et toutes les vérifications n’ont pas réussi. Voir les vérifications ci-dessous.',
  'app.verify.verdict.unbound':
    'Ce lien ne contient pas le code de preuve de l’enregistrement : votre navigateur ne peut donc pas savoir si le serveur de VeilCore a répondu au sujet de cet enregistrement. Demandez un nouveau lien à la personne qui vous l’a envoyé.',
  'app.verify.verdict.nothing': 'Rien ne peut être vérifié pour cet enregistrement : il n’a pas de code de preuve.',
  'app.verify.checks.see': 'Voir les vérifications',
  'app.verify.checks.hide': 'Masquer les vérifications',
  'app.verify.cta': 'Vous voulez une date comme celle-ci pour vos propres enregistrements ?',
  'app.verify.ctaButton': 'Créer un enregistrement, gratuit',
  'app.verify.notFoundAsk': 'Ou demandez à la personne qui vous l’a donné de vous le renvoyer.',
  'app.verify.paste.label': 'Identifiant d’enregistrement ou lien de vérification',
  'app.verify.noLink':
    'Il n’y a pas de lien à vérifier ici. Ouvrez le lien que vous avez reçu, ou collez-le ci-dessous.',
  'app.verify.another.label': 'Autre identifiant d’enregistrement ou lien de vérification',
  'app.verify.another.go': 'Vérifier',
  'app.verify.another.bad': 'Ce n’est ni un identifiant d’enregistrement ni un lien de vérification.',
  'app.verify.unreachable.title': 'Impossible de vérifier cet enregistrement pour le moment',
  'app.verify.unreachable.text':
    'Le serveur de VeilCore n’a pas répondu, ou a envoyé une réponse que cette page ne peut pas lire. Réessayez dans une minute.',
  'app.verify.unreachable.retry': 'Réessayer',
  'app.verify.deleted.title': '{id} a été supprimé par son détenteur',
  'app.verify.deleted.when': 'Supprimé le {date}. Ses détails ne sont plus affichés.',
  'app.verify.deleted.datedChecked':
    'Avant cela, il a été daté sur Midnight : bloc {block}, {date}. Cette page a vérifié la date elle-même sur Midnight.',
  'app.verify.deleted.datedReported':
    'Le registre de VeilCore indique qu’il a été daté sur Midnight avant d’être supprimé. Un lien qui porte son code de preuve permet à cette page de le vérifier elle-même.',
  'app.verify.deleted.notDated': 'Le registre de VeilCore n’a aucune date sur Midnight pour lui.',
  'app.verify.deleted.datedReportedPlain':
    'Le registre de VeilCore indique qu’il a été daté sur Midnight. Un lien qui porte son code de preuve permet à cette page de le vérifier elle-même.',
  'app.verify.deleted.datedReportedAfter':
    'Le registre de VeilCore indique qu’il a été daté sur Midnight après la suppression. Un lien qui porte son code de preuve permet à cette page de le vérifier elle-même.',
  'app.verify.deleted.datedCheckedPlain':
    'Il a été daté sur Midnight : bloc {block}, {date}. Cette page a vérifié la date elle-même sur Midnight ; avant ou après la suppression, on ne peut pas le dire, car la suppression n’est donnée qu’au jour près.',
  'app.verify.deleted.datedCheckedAfter':
    'Il a été daté sur Midnight après la suppression : bloc {block}, {date}. Cette page a vérifié la date elle-même sur Midnight.',
  'app.verify.mismatch.title':
    'Le code de preuve de ce lien ne correspond pas à l’enregistrement : rien n’a été vérifié',
  'app.verify.mismatch.dontRely': 'Ne vous fiez pas à cette page.',
  'app.verify.mismatch.text':
    '{start}mais le registre signale {reported} pour {id}. Sa réponse ne concerne pas l’enregistrement que nomme le lien : cette page n’a donc rien vérifié et n’en affiche rien. Demandez l’enregistrement lui-même à la personne qui vous a donné le lien.',
  'app.verify.mismatch.linked': 'Ce lien a été créé pour l’enregistrement de code de preuve {fp}, ',
  'app.verify.mismatch.invalid':
    'Ce lien contient un code de preuve non valide (il devrait compter 64 caractères hexadécimaux) ; il a peut-être été tronqué ou modifié, ',
  'app.verify.mismatch.reportedFp': 'le code de preuve {fp}',
  'app.verify.mismatch.noFp': 'aucun code de preuve',
  'app.verify.mismatch.inLink': 'Code de preuve dans le lien : {fp}',
  'app.verify.mismatch.chip':
    'La réponse du registre ne correspond pas à ce lien — rien sur cette page n’a été vérifié',
  'app.verify.namePublished': 'Nom que le détenteur montre : ',
  'app.verify.nameMatches': 'Le nom correspond à l’enregistrement : ',
  'app.verify.nameUnchecked': 'Nom donné dans ce lien (non vérifié) : ',
  'app.verify.nameDiffers': 'Ce nom ne correspond pas à l’enregistrement : {name}',
  'app.verify.nameConflict': 'Ce lien porte un autre nom ({name}). Le nom que le détenteur montre est ci-dessus.',
  'app.verify.kindReportBound': 'Rapport de laboratoire',
  'app.verify.withheldReports.one':
    'Le registre signale qu’un laboratoire a signé un rapport sur cet enregistrement le {dates}. Cette signature désigne le fichier du rapport : le registre ne la montre donc qu’à l’obtenteur et au laboratoire, et cette page ne peut pas la vérifier.',
  'app.verify.withheldReports.other':
    'Le registre signale qu’un laboratoire a signé {count} rapports sur cet enregistrement ({dates}). Ces signatures désignent les fichiers des rapports : le registre ne les montre donc qu’à l’obtenteur et au laboratoire, et cette page ne peut pas les vérifier.',
  'app.verify.report.labUnknown':
    'Le détenteur a joint un fichier de rapport ADN à cet enregistrement{asOf} (SHA-256 {sha}). Un laboratoire a signé un rapport sur cet enregistrement, mais cette page ne peut pas dire si c’est ce fichier : {why}{staleNote}',
  'app.verify.report.whyNoLabSalt':
    'ce lien ne porte pas la clé du rapport de laboratoire. Demandez au détenteur un lien de vérification fait avec le rapport ADN affiché.',
  'app.verify.report.whyWithheld':
    'cette signature de laboratoire a été faite avant le 17 octobre 2026, et le registre ne la montre qu’à l’obtenteur et au laboratoire.',
  'app.verify.recordId': 'Identifiant de l’enregistrement : {id}',
  'app.verify.noCommitment':
    'Cet enregistrement ne porte aucun engagement : rien ne peut donc y être vérifié. Il existe dans le registre, c’est tout.',
  'app.verify.boundFact':
    'Ce lien a été créé pour le code de preuve {fp}, et le registre signale le même code de preuve pour cet enregistrement{firstSeen}. Les champs qu’il couvre ne sont pas partagés : cette page ne peut donc pas le recalculer.',
  'app.verify.firstStored': ', conservé pour la première fois le {date}',
  'app.verify.unboundFact':
    'Le registre signale un enregistrement de code de preuve {fp}{firstSeen}. Les champs qu’il couvre ne sont pas partagés : cette page ne peut donc pas le recalculer.',
  'app.verify.noFpInLink':
    'Ce lien ne nomme pas le code de preuve de l’enregistrement : cette page ne peut donc pas dire si le registre a répondu avec le code de preuve de cet enregistrement ou celui d’un autre. Rien ci-dessous n’est coché. Un lien créé maintenant depuis l’enregistrement se termine par ?fp=… ; demandez-en un au détenteur.',
  'app.verify.stampUnchecked':
    'Impossible de vérifier l’horodatage pour le moment : cette page n’a reçu aucune réponse exploitable sur le lot de l’enregistrement, elle ne peut donc pas dire si l’enregistrement est daté.',
  'app.verify.noStampYet':
    'Pas encore d’horodatage, pour autant que cette page puisse le dire : il n’y a ici aucune preuve que l’enregistrement est dans un lot horodaté, il n’y a donc rien à vérifier.',
  'app.verify.batchBound':
    'Vérifié dans ce navigateur : ce code de preuve est dans le lot {batch}, et son chemin mène à la racine du lot {root}….',
  'app.verify.batchUnbound':
    '{forWhom}il est dans le lot {batch}, et son chemin mène à la racine du lot {root}…. Vérifié ici, mais avec le code de preuve du registre lui-même.',
  'app.verify.rootReported':
    'Le registre indique que cette racine a été inscrite sur {network}{tx}. Sa date : {date}.{notLooked}{test}',
  'app.verify.notLooked': ' Cette page ne l’a pas consultée ; faites-le avant de vous fier à la date.',
  'app.verify.batchNoStamp': 'Le lot n’a pas encore d’horodatage sur Midnight.',
  'app.verify.sigLine': '{forWhom}{kind}, signature contrôlée dans ce navigateur. {lead}.',
  'app.verify.sampleDetails': 'Détails de l’échantillon, selon le registre :',
  'app.verify.moreSigs': '{forWhom}Et {n} signatures de plus, chacune contrôlée dans ce navigateur.',
  'app.verify.noneVerified':
    'Le registre signale une attestation signée, mais aucune n’a pu être contrôlée dans ce navigateur.',
  'app.verify.noneSigned':
    'Le détenteur n’a montré ici aucune signature de laboratoire. Les accusés de réception et les rapports d’un laboratoire sont privés, sauf si le détenteur choisit de les montrer.',
  'app.verify.badSigs.one':
    'Une signature signalée par le registre ne se vérifie pas dans ce navigateur : elle n’est donc pas comptée.',
  'app.verify.badSigs.other':
    '{count} signatures signalées par le registre ne se vérifient pas dans ce navigateur : elles ne sont donc pas comptées.',
  'app.verify.ownReceipt': '{lead}, lié à votre livraison {tx}.',
  'app.verify.ownReceiptTail':
    ' Vous le voyez parce que la plante est dans ce navigateur ; la personne à qui vous envoyez le lien ne voit que la ligne de signature ci-dessus.',
  'app.verify.sharedTitle': 'Partagé par le détenteur · signalé par le registre',
  'app.verify.notGranted': 'Ce lien demandait {list}, que le détenteur n’a pas choisi de partager.',
  'app.verify.unavailable':
    'Ce lien demandait des informations sur le détenteur plutôt que sur cet enregistrement ({list}). Le registre n’y répond jamais.',
  'app.verify.footer':
    'Code de preuve {fp} · seules les informations ci-dessus ont été envoyées · aucune génétique divulguée',
  'app.verify.mark.checked': 'Vérifié dans ce navigateur',
  'app.verify.mark.reported': 'Non vérifié ici',
  'app.verify.mark.failed': 'Échec ou retrait',
  'app.verify.mark.key': 'Ce que signifient les marques',
  'app.verify.own.preview':
    'Détention antérieure : affichée seulement quand le registre signale le lot de cet enregistrement comme ancré, et alors comme ce que signale le registre.',
  'app.verify.own.anchored':
    'Détention antérieure : le registre signale le lot de cet enregistrement comme ancré sur {network}.{found}{test}',
  'app.verify.own.found':
    ' Cette page a trouvé elle-même cet horodatage sur Midnight (ci-dessus). Il date l’enregistrement, pas qui le détenait.',
  'app.verify.own.notConfirmed': ' Cette page ne l’a pas confirmé sur la chaîne.',
  'app.verify.own.notAnchored':
    'Détention antérieure : pas encore ancré, sa date repose donc sur les données de ce registre.',
  'app.verify.dna.saved': 'Le détenteur a joint un rapport ADN à cet enregistrement.',
  'app.verify.lineage.intact':
    'Le registre signale la lignée comme intacte — une chaîne ininterrompue jusqu’à l’enregistrement scellé. Cette page ne l’a pas vérifié.',
  'app.verify.lineage.notChecked':
    'Lignée : non vérifiée sur cette page. Le registre ne parcourt pas la descendance pour un lien partagé.',
  'app.verify.sealedAt':
    'Scellé, selon l’horloge de l’appareil du détenteur : {date}. C’est la propre déclaration du détenteur.{first}',
  'app.verify.firstStoredBy': ' Conservé pour la première fois par ce registre : {date}.',
  'app.verify.parents': 'Parents, selon le détenteur : {list}',
  'app.verify.noParents': 'Aucun parent enregistré.',
  'app.verify.method': 'Méthode de sélection, selon le détenteur : {method}',
  'app.verify.noMethod': 'Aucune méthode de sélection enregistrée.',
  'app.verify.sharedNothing': 'Le détenteur n’a rien partagé au-delà des éléments de base ci-dessus.',
  'app.verify.notShared': 'Non partagé par le détenteur : {list}.',
  'app.verify.alwaysShown':
    'Toujours affichés : l’identifiant de l’enregistrement, son code de preuve ({fp}), la date à laquelle le registre l’a conservé pour la première fois, et ce que cette page a pu vérifier sur son lot et sur les attestations signées montrées (un accusé de réception ou un rapport de laboratoire seulement si vous choisissez de le montrer). Le nom, seulement quand le lien le porte (les vôtres ne le portent que si vous l’activez) ou que vous choisissez de le montrer.',
  'app.verify.ex.title': 'Exemple : un enregistrement inventé.',
  'app.verify.ex.intro':
    'Voici ce qu’affiche une page de vérification quand tout est validé. Ici, rien n’a été consulté ni vérifié : les coches grises sont des exemples.',
  'app.verify.ex.status': 'Exemple',
  'app.verify.ex.name': 'Harbour Pippin (exemple)',
  'app.verify.ex.verdict': 'Exemple : « {verdict} »',
  'app.verify.ex.plain1': 'C’est bien l’enregistrement pour lequel ce lien a été créé.',
  'app.verify.ex.plain2':
    'Sa date est inscrite sur Midnight, une blockchain publique. Sur un vrai enregistrement, votre navigateur va l’y chercher lui-même.',
  'app.verify.ex.plain3':
    'Une clé qui se présente comme « Example Lab » a signé un rapport ADN à son sujet. Sur un vrai enregistrement, votre navigateur vérifie cette signature ; à vous de juger si cette clé appartient à un laboratoire de confiance.',
  'app.verify.ex.plain4': 'Le détenteur a joint ce rapport ADN à l’enregistrement.',
  'app.verify.ex.fact1':
    'Ce lien a été créé pour le code de preuve 3f9a0c41e2b7…, et le registre signale le même code de preuve pour cet enregistrement.',
  'app.verify.ex.note1':
    'Le code de preuve est dans le lien lui-même : on ne peut donc pas tromper la page pour lui faire afficher les vérifications d’un autre enregistrement.',
  'app.verify.ex.fact2':
    'Ce code de preuve est dans le lot 41. Sur un vrai enregistrement, votre navigateur vérifie que son chemin mène à la racine du lot.',
  'app.verify.ex.note2': 'Votre propre navigateur vérifie que l’enregistrement est dans le lot.',
  'app.verify.ex.fact3':
    'Cette racine de lot a été écrite par la transaction 9c41e0…b27d dans le bloc 2973563 le 2026-10-11 14:03 UTC. Sur un vrai enregistrement, votre navigateur le vérifie sur Midnight.{test}',
  'app.verify.ex.note3':
    'Cette transaction, sur {network}, est ce qui date l’enregistrement. Sur un vrai enregistrement, votre navigateur la demande à un indexeur Midnight et vérifie qu’elle a écrit cette racine de lot dans le smart contract de VeilCore. Si aucun indexeur ne répond, la ligne le dit et la date n’est que ce que signale le registre : consultez la transaction sur un explorateur Midnight, comme midnightexplorer.com, avant de vous y fier.',
  'app.verify.ex.fact4':
    'Rapport de laboratoire (SHA-256 du fichier 7c1e04d2…9b3a51), signé par une clé qui se présente comme « Example Lab » (non vérifiée). Sur un vrai enregistrement, votre navigateur vérifie la signature.',
  'app.verify.ex.note4':
    'Un laboratoire peut signer avec sa propre clé son accusé de réception d’un échantillon et son rapport de laboratoire. Chaque ligne dit de quoi il s’agit. La page vérifie la signature ; c’est à vous de juger si la clé appartient à un laboratoire de confiance.',
  'app.verify.ex.fact5':
    'Le détenteur a joint un rapport ADN à cet enregistrement. Son fichier (SHA-256 7c1e04d2…9b3a51) correspond au rapport de laboratoire signé par une clé qui se présente comme « Example Lab » (non vérifiée). Sur un vrai enregistrement, votre navigateur vérifie cette signature.',
  'app.verify.ex.note5':
    'Le détenteur choisit quelles informations apparaissent ici. Tout ce qui n’est pas partagé est indiqué comme non partagé.',
  'app.verify.ex.marks':
    'Les coches grises sont des exemples. Sur un vrai enregistrement, une coche verte signifie que votre navigateur a vérifié la ligne.',
  'app.verify.ex.checkReal': 'Vérifier un vrai enregistrement',
  'app.verify.ex.what': 'Qu’est-ce que VeilCore ?',
  'app.verify.noNameInLink': 'Ce lien ne porte pas le nom.',
  'app.verify.field.name': 'Son nom',
  'app.verify.nameShared': 'Son nom, montré par le détenteur à quiconque a l’identifiant : {name}',
  'app.verify.noNameShared': 'Aucun nom enregistré.',
  'app.verify.field.bred-by': 'Obtenu par',
  'app.verify.bredByShared': 'Obtenu par, tel que le détenteur l’a écrit : {name}',
  'app.verify.noBredBy': 'Aucun obtenteur enregistré.',
  'app.verify.mark.anyName':
    'N’importe qui peut créer une clé sous n’importe quel nom. Chaque signature ci-dessous indique ce que l’on sait de sa clé : non vérifiée, publiée sur un site web ou vérifiée auprès d’une liste publique.',
  'app.verify.summary.checked':
    'L’enregistrement existait au plus tard le {date} : cette page l’a vérifié sur Midnight.{test}',
  'app.verify.summary.reported':
    'L’enregistrement existait au plus tard le {date}. C’est ce que dit le registre de VeilCore ; cette page ne l’a pas encore vérifié sur Midnight.{test}',
  'app.verify.summary.yourself': 'Le vérifier vous-même',
  'app.verify.self.explorer':
    'Ouvrez un explorateur Midnight pour {network}, par exemple {url} (saisissez l’adresse vous-même).',
  'app.verify.self.anyExplorer': 'Ouvrez un explorateur Midnight pour {network}.',
  'app.verify.self.tx': 'Cherchez la transaction {tx}. L’heure de son bloc est la date.',
  'app.verify.self.contract': 'Vérifiez qu’elle a réussi et qu’elle a appelé le smart contract de VeilCore {contract}.',
  'app.verify.self.noContract': '(le registre ne l’a pas nommé)',
  'app.verify.self.root':
    'Vérifiez qu’elle a écrit la racine du lot {root}. Un explorateur peut ne pas l’afficher : le dossier de preuve de l’enregistrement, fourni par son détenteur, explique comment le lire autrement.',
  'app.verify.dnaCheck.help':
    'Vous avez le fichier du rapport ADN que le détenteur vous a envoyé ? Choisissez-le pour vérifier que c’est celui enregistré avec cet enregistrement. Le fichier est lu dans ce navigateur et n’est envoyé nulle part.',
  'app.verify.dnaCheck.button': 'Vérifier un fichier de rapport ADN',
  'app.verify.dnaCheck.reading': 'Lecture du fichier…',
  'app.verify.dnaCheck.tooBig': 'Ce fichier est trop volumineux pour être vérifié ici.',
  'app.verify.dnaCheck.matches': '{file} est le rapport ADN que le détenteur a enregistré avec cet enregistrement.',
  'app.verify.dnaCheck.differs': '{file} n’est pas le rapport ADN joint à cet enregistrement.',
  'app.verify.dnaCheck.noSalt':
    'Ce lien ne contient pas ce qu’il faut pour vérifier le fichier du rapport ADN. Demandez au détenteur son lien de vérification et le fichier.',
  'app.verify.report.fileMatches': 'Le fichier que vous avez choisi est celui enregistré.',
  'app.verify.report.fileDiffers': 'Le fichier que vous avez choisi n’est pas celui enregistré.',
  'app.verify.report.chooseFile':
    'Le détenteur a enregistré un rapport ADN avec cet enregistrement. Pour savoir lequel, choisissez le fichier que le détenteur vous a envoyé : cette page le vérifie par rapport à l’enregistrement, avec ce que contient ce lien.',
  'app.verify.report.noSaltInLink':
    'Le détenteur a enregistré un rapport ADN avec cet enregistrement. Quel fichier c’est ne peut se vérifier qu’avec le lien de vérification du détenteur lui-même et le fichier.',
  'app.verify.unnamedReceipt':
    'Un accusé de réception de laboratoire pour un échantillon de cet enregistrement, selon le registre. Le détenteur n’a pas montré quel laboratoire l’a signé.',
  // who-vouches.ts: who stands behind each fact on a check page
  'app.verify.who.viaRelay': 'Lue en passant par le relais de VeilCore.',
  'app.verify.layers.standard':
    'Vérifiable avec des outils que VeilCore n’a pas écrits : {list}. Le dossier de preuve du détenteur contient les fichiers.',
  'app.verify.layers.btc': 'l’horodatage Bitcoin (le client OpenTimestamps)',
  'app.verify.layers.tsa': 'le jeton d’une autorité d’horodatage (OpenSSL)',
  'app.verify.layers.tx':
    'que la transaction sur Midnight existe, a réussi, et quand (n’importe quel explorateur Midnight)',
  'app.verify.layers.path': 'le chemin du code de preuve à la racine du lot (n’importe quel outil SHA-256)',
  'app.verify.layers.sigs': 'les signatures de laboratoires (n’importe quel outil Ed25519)',
  'app.verify.layers.veilcore': 'Propre à VeilCore, pas encore audité : {list}.',
  'app.verify.layers.page': 'les vérifications que fait cette page',
  'app.verify.layers.root': 'la lecture de la racine du lot sur Midnight, qui demande le contrat compilé de VeilCore',
  'app.verify.layers.key': 'la façon dont la clé de l’enregistrement lui est liée',
  'app.verify.layers.title': 'Comment quelqu’un qui conteste peut le vérifier',
  'app.verify.signerClock': 'Daté seulement par l’horloge du signataire.',
  'app.verify.who.title': 'Sur quoi repose chaque fait',
  'app.verify.who.date': 'La date sur Midnight',
  'app.verify.who.date.chain': 'Midnight. Cette page l’a vérifiée elle-même sur Midnight.',
  'app.verify.who.date.chainTest':
    'Un réseau de test Midnight. Cette page l’a vérifiée elle-même : un exercice, pas une date sur laquelle compter.',
  'app.verify.who.date.registry': 'Le registre de VeilCore le dit. Cette page ne l’a pas vérifiée sur Midnight.',
  'app.verify.who.date.batchOnly':
    'Midnight a daté le lot, et cette page l’a vérifié sur Midnight. Seul le registre de VeilCore dit que cet enregistrement en fait partie : le lien ne contient pas de code de preuve à vérifier.',
  'app.verify.who.date.pending': 'Rien pour l’instant. Cette page n’a pas de date Midnight pour son lot.',
  'app.verify.who.date.unchecked':
    'Rien de vérifié : cette page n’a pas pu vérifier la date pour le moment. Réessayez dans une minute.',
  'app.verify.who.code': 'Le code de preuve',
  'app.verify.who.code.page': 'Cette page : il correspond à celui du lien qu’on vous a envoyé.',
  'app.verify.who.code.registry':
    'Le registre de VeilCore. Le lien qu’on vous a envoyé ne contient pas de code de preuve pour le comparer.',
  'app.verify.who.words': 'Le nom et les détails',
  'app.verify.who.words.holder':
    'Le détenteur, avec ses propres mots. Cette page vérifie seulement que le nom correspond au code de preuve, pas que son contenu est vrai.',
  'app.verify.who.date.failed': 'Rien : la vérification de cette page sur Midnight a échoué (voir ci-dessous).',
  'app.verify.who.words.differs':
    'Les mots du détenteur, mais le nom affiché ne correspond pas au code de preuve (voir ci-dessous).',
  'app.verify.who.words.unchecked': 'Le détenteur, avec ses propres mots. Rien ne les vérifie.',
  'app.verify.who.lab': 'Un laboratoire',
  'app.verify.who.lab.none': 'Cette page n’a vérifié la signature d’aucun laboratoire.',
  'app.verify.who.signed': '{who}. Cette page a vérifié la signature.',
  'app.verify.who.withdrawn': 'Son site a depuis cessé de publier cette clé (ci-dessous).',
  'app.verify.who.signedUnbound':
    '{who}, selon le registre de VeilCore. Le lien ne contient pas de code de preuve pour la vérifier.',
  'app.verify.who.more': 'Autres signatures',
  'app.verify.who.moreText': '{n} de plus, ci-dessous.',
  'app.verify.who.date.none':
    'Rien pour l’instant. Pour autant que cette page puisse le voir, l’enregistrement n’est dans aucun lot daté.',
  'app.verify.who.code.recomputed': 'Cette page : recalculé ici à partir de ce que contient le lien.',
  'app.verify.who.file': 'Le fichier',
  'app.verify.who.file.noMatch':
    'Votre propre appareil : le fichier choisi n’est pas celui qui a été scellé. Rien n’a été envoyé.',
  'app.verify.who.file.match':
    'Votre propre appareil : le fichier choisi est celui qui a été scellé. Rien n’a été envoyé.',
  'app.verify.who.file.none': 'Aucun fichier n’a été scellé avec ce document.',
  'app.verify.who.file.waiting': 'Votre propre appareil, une fois le fichier choisi ci-dessus. Rien n’est envoyé.',
  'app.verify.who.signedUnboundMatched':
    'Une clé enregistrée au nom de {who}, selon le registre de VeilCore. L’opérateur de VeilCore a rapproché le nom d’une liste publique (ci-dessous). Le lien ne contient pas de code de preuve pour vérifier la signature.',
  'app.verify.who.signedMatched':
    'Une clé enregistrée au nom de {who}. Cette page a vérifié la signature. L’opérateur de VeilCore a rapproché le nom d’une liste publique (ci-dessous) ; VeilCore ne se porte pas garant du laboratoire.',
  'app.verify.who.typed': 'Ce qui est saisi (titre, détenteur, émetteur, notes)',
  'app.verify.who.typed.holder':
    'Le détenteur, avec ses propres mots. Cette page vérifie seulement qu’ils correspondent au code de preuve, pas qu’ils sont vrais.',
  'app.verify.who.btc': 'L’horodatage Bitcoin',
  'app.verify.who.btc.pending':
    'Rien sur Bitcoin pour l’instant : seulement une promesse des serveurs d’horodatage, pas encore dans un bloc Bitcoin.',
  'app.verify.who.btc.reported':
    'Le registre de VeilCore dit qu’il est dans le bloc Bitcoin {height}. Cette page ne l’a pas vérifié sur Bitcoin.',
  'app.verify.who.btc.reportedAny':
    'Le registre de VeilCore dit qu’il est dans un bloc Bitcoin. Cette page ne l’a pas vérifié sur Bitcoin.',
  'app.verify.who.btc.checking': 'Vérification sur Bitcoin…',
  'app.verify.who.btc.linked':
    'Vérifié dans ce navigateur : la preuve de travail du bloc {height} et son lien avec le point de contrôle {checkpoint}, un bloc que ce site fixe. Le bloc contient l’horodatage de ce lot. Heure du bloc : {time}.',
  'app.verify.who.btc.explorers':
    'Ce que disent les explorateurs de blocs ({explorers}) : le bloc {height} contient l’horodatage de ce lot. Ce navigateur a vérifié la preuve de travail du bloc lui-même, mais le bloc est trop loin de tous les points de contrôle que ce site fixe pour l’y relier.',
  'app.verify.who.btc.failed.stamp':
    'Rien : le fichier d’horodatage ne concerne pas ce lot, ou ce navigateur ne peut pas le lire.',
  'app.verify.who.btc.failed.mismatch': 'Rien : le bloc que nomme l’horodatage ne contient pas l’horodatage de ce lot.',
  'app.verify.who.btc.failed.headers':
    'Rien : les en-têtes de bloc donnés par les explorateurs ne passent pas la vérification, ou les deux explorateurs ne concordent pas.',
  'app.verify.who.btc.unreachable':
    'Le registre de VeilCore dit qu’il est dans un bloc Bitcoin. Ce navigateur n’a pas pu joindre les explorateurs de blocs pour le vérifier.',
  'app.verify.who.btc.check': 'Vérifier sur Bitcoin',
  'app.verify.who.btc.again': 'Réessayer',
  'app.verify.who.btc.note':
    'Demande des en-têtes de bloc à mempool.space et blockstream.info. Ils voient l’adresse internet de ce navigateur, qu’il vérifie un lot VeilCore, et quel bloc ; pas l’enregistrement.',
  'app.verify.who.btc.linkedUp':
    'Vérifié dans ce navigateur : la preuve de travail du bloc {height} et son lien vers le haut depuis le point de contrôle {checkpoint}, un bloc que ce site fixe, par des blocs minés à la difficulté réelle de Bitcoin. Le bloc contient l’horodatage de ce lot. Heure du bloc, telle que son mineur l’a fixée : {time}. Un point de contrôle plus récent le vérifierait plus solidement.',
  'app.verify.who.btc.batchOnly':
    'Ce navigateur a vérifié que l’horodatage du lot est dans le bloc Bitcoin {height}, relié au point de contrôle {checkpoint}. Seul le registre de VeilCore dit que cet enregistrement est dans ce lot : le lien qu’on vous a envoyé ne contient pas de code de preuve pour le vérifier.',
  'app.verify.checkYourself':
    'Vérifiez vous-même : ouvrez {site}/verify et saisissez l’identifiant d’enregistrement, ou utilisez un vérificateur que vous avez installé vous-même. Ne vous fiez pas seulement à une page qu’on vous a envoyée.',
  'app.verify.addressBar': 'Vérifiez que la barre d’adresse indique {site}.',
  'app.verify.doc.title': 'Cet enregistrement est un document',
  'app.verify.doc.what':
    'Un lot de culture, un lot de récolte, un rapport de laboratoire ou un autre document. Ce qu’il dit n’est pas publié ici : cette page ne vérifie que sa date.',
  'app.verify.doc.how':
    'Pour voir ce qu’il dit et vérifier son fichier, ouvrez le lien du document que vous a donné la personne qui l’a scellé, ou demandez-le-lui.',
  'app.verify.doc.open': 'Vérifier un document',
} satisfies Partial<AppTranslation>;
