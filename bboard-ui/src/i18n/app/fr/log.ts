// French (vous). DRAFT: machine-assisted, to be checked by a fluent speaker before publishing
// (docs/translations/README.md). Terms as in ../../fr.ts.
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const log = {
  'app.log.stepOf': 'Étape {n} sur {total}',
  'app.log.optional': 'Facultatif',
  'app.log.method.f1': 'Graine — F1',
  'app.log.method.f2': 'Graine — F2',
  'app.log.method.s1': 'Graine — autofécondée (S1)',
  'app.log.method.backcross': 'Graine — rétrocroisement',
  'app.log.method.clone': 'Clone / bouture',
  'app.log.method.tissue': 'Culture de tissus',
  'app.log.method.selection': 'Sélection',
  'app.log.method.landrace': 'Variété locale / ancienne',
  'app.log.method.other': 'Autre',
  'app.log.nextSaveBackup': 'Suivant : enregistrer votre sauvegarde',
  'app.log.reportIntro': 'Pas encore de rapport ? Passez : la page de la plante indique comment en obtenir un.',
  'app.log.finish': 'Terminer',
  'app.log.nextStageTitle': 'Enregistrer la génération ou la sélection suivante',
  'app.log.opening': 'Ouverture de {id}…',
  'app.log.notInBrowser':
    'S’il ne s’ouvre pas, cette plante n’est pas dans ce navigateur. <link>Enregistrer plutôt une nouvelle plante</link>',
  'app.log.keptEitherWay': 'Elle reste conservée dans ce navigateur dans tous les cas.',
  'app.log.keepAndStart': 'La garder et commencer l’étape suivante',
  'app.log.continueThat': 'Continuer cette plante',
  'app.log.unsavedPlant': 'Vous avez une plante non enregistrée : {name}.',
  'app.log.noNameYet': '(pas encore de nom)',
  'app.log.title': 'Enregistrer votre plante',
  'app.log.fillIn': 'Indiquez ce que vous savez. Vous vérifierez ensuite.',
  'app.log.sealEachStage':
    'Un enregistrement ne date rien d’antérieur au jour où il est scellé. Scellez chaque étape quand elle a lieu.',
  'app.log.parentLinked': ' Son parent est {name}, déjà lié ci-dessous.',
  'app.log.keptLastTime': 'Nous avons gardé ce que vous aviez saisi la dernière fois.',
  'app.log.startOver': 'Recommencer',
  'app.log.nameLabel': 'Nom de la plante ou de la lignée',
  'app.log.namePlaceholder': 'p. ex. Harbour Pippin',
  'app.log.nameHelp':
    'Reste privé. Plus tard, vous choisissez de le montrer ou non, par exemple dans un lien que vous envoyez.',
  'app.log.eg': 'p. ex. {v}',
  'app.log.egNextSelection': 'p. ex. {name}, sélection suivante',
  'app.log.bredBy': 'Obtenteur',
  'app.log.whenMade': 'Quand vous l’avez obtenue (votre propre note)',
  'app.log.whenMadeHelp': 'L’horodatage public vient du réseau. Ceci est votre note.',
  'app.log.stagePrompt': 'De quelle étape s’agit-il ? (p. ex. F3, deuxième série de clones)',
  'app.log.stageHelp': 'Scellé dans les notes sous la forme « Stage: … ».',
  'app.log.selectedPrompt': 'Sur quoi avez-vous sélectionné ?',
  'app.log.selectedHelp': 'Scellé dans les notes sous la forme « Selected for: … ».',
  'app.log.fewer': '− Moins de détails',
  'app.log.more': '+ Ajouter parents, espèce, photos ou notes',
  'app.log.parents': 'Parents',
  'app.log.parentsHelp': 'Choisissez une plante déjà enregistrée, ou tapez un nom et appuyez sur Entrée.',
  'app.log.species': 'Espèce',
  'app.log.speciesPlaceholder': 'p. ex. Solanum lycopersicum',
  'app.log.howMade': 'Comment elle a été obtenue',
  'app.log.howMadeStageHelp': 'Comment cette étape a-t-elle été obtenue ? Ce n’est pas repris du parent.',
  'app.log.notSaying': 'Je préfère ne pas le dire',
  'app.log.readingPhotos': 'Lecture des photos…',
  'app.log.addPhotos': 'Ajouter des photos',
  'app.log.photos.one': '{count} photo',
  'app.log.photos.other': '{count} photos',
  'app.log.photosStay': 'Les photos restent sur votre appareil. Seuls leurs codes sont conservés.',
  'app.log.refId': 'Votre propre numéro de lot ou de référence',
  'app.log.registration': 'N° d’inscription de la variété, si elle est inscrite',
  'app.log.registrationHelp':
    'Tel qu’il figure sur l’attestation, par exemple « INASE RNC n° … ». Scellé dans les notes de l’enregistrement. C’est votre déclaration : personne ne la vérifie. Un numéro seul doit être le n° d’inscription de l’INASE, pas celui de la demande.',
  'app.log.registrationPendingTick': 'Demandée, pas encore inscrite',
  'app.log.registrationPendingLabel': 'N° de dossier de la demande en cours',
  'app.log.registrationPendingHelp':
    'Tel qu’il figure sur l’accusé de dépôt, par exemple « EX-2026-…-APN-… ». Scellé comme demande en cours, jamais comme n° d’inscription. C’est votre déclaration : personne ne la vérifie.',
  'app.log.registrationLooksPending':
    'Cela indique une demande en cours ou mentionne un n° de dossier : ce sera scellé comme demande en cours, jamais comme n° d’inscription.',
  'app.log.registrationNotNumber':
    'Ce n’est pas écrit comme un n° d’inscription (par exemple « INASE RNC n° … ») : ce sera affiché tel que vous l’avez écrit, jamais comme n° d’inscription. Si l’inscription est en cours, cochez la case ci-dessous.',
  'app.pii.warn':
    'Cela ressemble à des données sur une personne ({what}). Ce que vous scellez ne peut pas être effacé et peut voyager dans un lien de vérification. N’écrivez ni noms, ni numéros d’identité, ni téléphones, ni rien sur des patients.',
  'app.pii.kind.id': 'un numéro d’identité comme un DNI ou un CUIT',
  'app.pii.kind.phone': 'un numéro de téléphone',
  'app.pii.kind.email': 'une adresse e-mail',
  'app.pii.kind.patient': 'le mot « patient »',
  'app.pii.kind.title': 'une civilité devant un nom, comme M. ou Mme',
  'app.pii.sep': ', ',
  'app.argentina.cannabisTitle': 'Cannabis en Argentine : à lire avant de sceller',
  'app.argentina.cannabisText':
    'En Argentine, cultiver du cannabis ou en conserver les graines sans autorisation est un délit (Ley 23.737), sauf dans le cadre du REPROCANN ou avec une licence. Un enregistrement daté est une preuve que vous avez créé cet enregistrement au plus tard à cette date. Dans une procédure pénale, il pourrait servir à montrer quand vous aviez la plante ou les graines. Ne scellez que ce que vous êtes autorisé à avoir.',
  'app.log.notes': 'Notes',
  'app.log.nextCheck': 'Suivant : vérifier',
  'app.log.readingYourPhotos': 'Lecture de vos photos…',
  'app.log.reviewTitle': 'Est-ce correct ?',
  'app.log.fixNow': 'Vérifiez-le : une fois scellé, il ne sera plus modifiable.',
  'app.log.k.plant': 'Plante ou lignée',
  'app.log.k.made': 'Obtenue (votre note)',
  'app.log.k.more': 'Plus de détails',
  'app.log.noneAdded': 'Rien d’ajouté',
  'app.log.x.stage': 'Étape : {v}',
  'app.log.x.selectedFor': 'Sélectionnée pour : {v}',
  'app.log.x.parents': 'Parents : {v}',
  'app.log.x.species': 'Espèce : {v}',
  'app.log.x.madeBy': 'Méthode : {v}',
  'app.log.x.ref': 'Votre référence : {v}',
  'app.log.x.registration': 'Inscription de la variété : {v}',
  'app.log.x.registrationPending': 'Inscription de la variété en cours : {v}',
  'app.log.x.registrationStated': 'Inscription de la variété, selon le détenteur : {v}',
  'app.log.x.notes': 'Notes ajoutées',
  'app.log.sealedWarn':
    '<b>Une fois scellée, cette partie ne sera plus modifiable.</b> Vous pourrez ajouter des rapports et des corrections plus tard ; une correction est un nouvel enregistrement qui renvoie à celui-ci. C’est ce qui donne sa valeur à l’horodatage.',
  'app.log.savedOn':
    'Les détails sont conservés verrouillés sur {server} pour que vous puissiez y revenir, et nous n’avons pas la clé. Le nom est verrouillé lui aussi ; un lien de vérification ne le porte après le # que si vous l’activez. Seul un code de preuve est daté, sur {datedOn}.',
  'app.log.sealing': 'Scellement…',
  'app.log.sealPlain':
    'Seuls des codes tirés de cet enregistrement vont sur Midnight, pour toujours. Jamais vos textes ni vos photos.',
  'app.log.sealDetails': 'Qu’est-ce qui est publié ?',
  'app.log.seal': 'Sceller',
  'app.log.sealConsent':
    'En scellant, vous acceptez que vos données soient traitées aux États-Unis, comme l’explique la <link>politique de confidentialité</link>.',
  'app.consent.import':
    'En important, vous acceptez que ces enregistrements soient traités aux États-Unis, comme l’explique la <link>politique de confidentialité</link>.',
  'app.consent.receive':
    'En le recevant, vous acceptez que cet enregistrement soit traité aux États-Unis, comme l’explique la <link>politique de confidentialité</link>.',
  'app.consent.accept':
    'En acceptant la licence, vous acceptez que vos données soient traitées aux États-Unis, comme l’explique la <link>politique de confidentialité</link>.',
  'app.consent.terms':
    'En enregistrant ces conditions, vous acceptez que vos données soient traitées aux États-Unis, comme l’explique la <link>politique de confidentialité</link>.',
  'app.consent.prove':
    'En le prouvant, vous acceptez que vos données soient traitées aux États-Unis, comme l’explique la <link>politique de confidentialité</link>.',
  'app.consent.send':
    'En l’envoyant, vous acceptez que vos données soient traitées aux États-Unis, comme l’explique la <link>politique de confidentialité</link>.',
  'app.consent.copy':
    'En enregistrant votre copie, vous acceptez que vos données soient traitées aux États-Unis, comme l’explique la <link>politique de confidentialité</link>.',
  'app.consent.copyHere':
    'En enregistrant, vous acceptez qu’elle soit conservée aux États-Unis, selon notre politique de confidentialité, veilcore.org/privacy.',
  'app.log.sealingPlant': 'Scellement de votre plante…',
  'app.log.sealStampsKey':
    'Le scellement horodate aussi la clé de votre plante, pour que vous puissiez prouver plus tard que vous la détenez. Seul un code de la clé est envoyé.',
  'app.log.sealed': 'Scellée',
  'app.log.publicStampLater':
    'Son horodatage public arrive quand son lot est daté sur {datedOn}. La page de votre plante indique quand cela a eu lieu. Vous n’avez rien à faire.',
  'app.log.privateWindow':
    'Ce navigateur ne gardera rien une fois fermé (une fenêtre privée, ou les données du site sont bloquées). Enregistrez d’abord votre sauvegarde, puis nous ajouterons l’horodatage de la clé.',
  'app.log.backupFirstTitle': 'Enregistrez d’abord votre sauvegarde',
  'app.log.nowStamp': 'Ajouter maintenant l’horodatage de la clé',
  'app.log.recordDatedWaiting': 'Enregistrement daté : en attente d’un lot',
  'app.log.publicDateLater':
    'Sa date publique arrive quand son lot est daté sur {datedOn}. La page de votre plante l’affichera alors.',
  'app.log.keyStampedAt':
    'Clé horodatée : {when}. La clé de votre plante est datée elle aussi, pour que vous puissiez prouver plus tard que vous la détenez.{bound} Rien sur la plante n’a été envoyé.',
  'app.log.keyStamped':
    'Clé horodatée. La clé de votre plante est datée elle aussi, pour que vous puissiez prouver plus tard que vous la détenez.{bound} Rien sur la plante n’a été envoyé.',
  'app.log.keyBound': ' L’enregistrement scellé désigne cette clé, donc personne ne peut la remplacer par une autre.',
  'app.log.sealedTitle': 'Enregistrement scellé.',
  'app.log.onlyFingerprint':
    'Nous ajoutons aussi l’horodatage de la clé. Il date la clé de votre plante, pour que vous puissiez prouver plus tard que vous détenez cet enregistrement. Seul un code tiré de la clé est envoyé. La date de l’enregistrement n’en dépend pas.',
  'app.log.stampingAria': 'Horodatage de la clé en cours',
  'app.log.stampLater': 'Continuer sans attendre',
  'app.log.stampNotYet': 'L’horodatage de la clé n’est pas encore passé.',
  'app.log.stampCannot': 'L’horodatage de la clé s’est arrêté et ne sera pas réessayé tout seul. {reason}',
  // The stamp stopped because this page's contract or proving files don't match (LogFlow.tsx).
  'app.log.stampReload':
    'Une version plus récente de VeilCore est peut-être sortie : ceci ouvre la page de l’enregistrement avec elle et réessaie l’horodatage de la clé. Si l’horodatage s’arrête de nouveau, copiez les détails ci-dessous et contactez VeilCore.',
  'app.log.stampReloadButton': 'Recharger et réessayer',
  'app.log.keepOpen':
    'Inutile d’attendre ici. Cela prend environ une minute, et VeilCore réessaie tout seul tant qu’il est ouvert. Si cela s’arrête, rien n’est perdu : la page de votre plante propose à nouveau l’horodatage de la clé.',
} satisfies Partial<AppTranslation>;
