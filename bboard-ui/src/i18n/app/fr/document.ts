// The record app in French: document records (../en/document.ts). DRAFT: machine-assisted,
// to be checked by a fluent speaker before publishing (docs/translations/README.md).
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const document = {
  'app.doc.orDocument':
    'Vous voulez plutôt sceller un document ? Un permis, un certificat d’analyse, un contrat, un document de transport.',
  'app.doc.orDocumentAction': 'Sceller un document',
  'app.doc.new.title': 'Sceller un document',
  'app.doc.new.intro':
    'Choisissez le fichier. Il reste sur cet appareil. Seuls un code calculé à partir de son contenu, son nom et sa taille sont scellés, avec une date que personne ne peut avancer. Si un seul caractère du fichier change, le code ne correspond plus.',
  'app.doc.new.proves':
    'Ce que cela montre : ce fichier exact était entre vos mains au plus tard le jour où il est scellé. Pas que le document est authentique, que l’émetteur l’a émis, ni que ce qu’il dit est vrai.',
  'app.doc.f.files': 'Commencez par le fichier',
  'app.doc.f.filesHelp': 'Jusqu’à {max}, comme un certificat d’analyse et ses chromatogrammes.',
  'app.doc.f.add': 'Ajouter un fichier',
  'app.doc.f.addMore': 'Ajouter un autre fichier',
  'app.doc.f.reading': 'Lecture de {name}…',
  'app.doc.f.tooLarge': '{name} dépasse {mb} Mo, il ne peut donc pas être lu ici.',
  'app.doc.f.duplicate': '{name} est le même fichier qu’un fichier déjà ajouté.',
  'app.doc.f.full': 'Cela fait {max} fichiers, le maximum pour un document.',
  'app.doc.f.remove': 'Retirer {name}',
  'app.doc.f.title': 'Titre',
  'app.doc.f.titleHelp': 'Comment vous l’appelleriez : « Document de transport 0042 », « Certificat d’analyse lot 7 ».',
  'app.doc.f.type': 'Type',
  'app.doc.f.issuer': 'Émis par (facultatif)',
  'app.doc.f.issuerHelp': 'Tel qu’indiqué dessus. C’est votre déclaration : rien ne la vérifie.',
  'app.doc.f.reference': 'Numéro de référence (facultatif)',
  'app.doc.f.referenceHelp': 'Un numéro de permis, de facture ou de lot.',
  'app.doc.f.issued': 'Date sur le document (facultatif)',
  'app.doc.f.about': 'Ce qu’il concerne (facultatif)',
  'app.doc.f.aboutHelp':
    'Vos enregistrements qu’il concerne, comme la plante testée par un certificat d’analyse. C’est votre déclaration : rien ne vérifie ce lien.',
  'app.doc.f.aboutNone': 'Aucun',
  'app.doc.f.holder': 'Détenu par',
  'app.doc.f.holderHelp': 'Vous, ou votre organisation.',
  'app.doc.f.notes': 'Notes (facultatif)',
  'app.doc.need.file': 'Ajoutez le fichier : « {field} », tout en haut.',
  'app.doc.need.title': 'Donnez-lui un titre dans « {field} ».',
  'app.doc.need.holder': 'Indiquez qui le détient dans « {field} ».',
  'app.doc.need.heading': 'Il manque encore (touchez-en un pour y aller) :',
  'app.doc.seal': 'Le sceller',
  'app.doc.sealing': 'Scellement…',
  'app.doc.type.permit': 'Permis ou licence',
  'app.doc.type.certificate-of-analysis': 'Certificat d’analyse (COA)',
  'app.doc.type.lab-report': 'Rapport de laboratoire',
  'app.doc.type.contract': 'Contrat ou accord',
  'app.doc.type.protocol': 'Protocole ou procédure',
  'app.doc.type.transport': 'Document de transport ou d’expédition',
  'app.doc.type.invoice': 'Facture ou reçu',
  'app.doc.type.other': 'Procès-verbal, résolution ou autre',
  'app.doc.kind': 'Document',
  'app.doc.homeLine': 'Document · {type}',
  'app.doc.k.type': 'Type',
  'app.doc.k.issuer': 'Émis par (votre déclaration)',
  'app.doc.k.issuerHolder': 'Émis par (déclaration du détenteur)',
  'app.doc.k.reference': 'Référence',
  'app.doc.k.issued': 'Date sur le document',
  'app.doc.k.files': 'Fichiers',
  'app.doc.k.about': 'Concerne',
  'app.doc.k.holder': 'Détenu par',
  'app.doc.k.notes': 'Notes',
  'app.doc.k.sealed': 'Scellé (horloge de cet appareil)',
  'app.doc.k.dated': 'Date sur Midnight',
  'app.doc.k.proofCode': 'Code de preuve',
  'app.doc.k.harvested': 'Date de récolte',
  'app.doc.k.harvestedNote':
    'Votre propre déclaration. La date de l’enregistrement est le jour où il a été scellé, pas celle-ci.',
  'app.doc.k.harvestedNoteHolder':
    'Déclaration du détenteur. La date de l’enregistrement est le jour où il a été scellé, pas celle-ci.',
  'app.doc.k.productForm': 'Forme du produit',
  'app.doc.k.planVersion': 'Version du plan de culture',
  'app.doc.k.planted': 'Date de plantation',
  'app.doc.k.material': 'Planté à partir de',
  'app.doc.k.materialFrom': 'Origine du matériel de multiplication',
  'app.doc.k.materialLot': 'Lot ou étiquette du matériel de multiplication',
  'app.doc.k.license': 'Numéro de licence',
  'app.doc.fileSize': '{size} octets',
  'app.doc.share.title': 'Prouver que vous aviez ce fichier',
  'app.doc.share.text':
    'Envoyez-lui le fichier et ce lien. Son propre navigateur vérifie que le fichier est exactement l’un de ceux scellés ici, et sa date. Rien n’est envoyé, et il n’a pas à croire VeilCore sur parole.',
  'app.doc.share.warn':
    'Toute personne qui a le lien voit le titre, le type, l’émetteur, la référence et la date de cet enregistrement, qui le détient, les noms, tailles et codes des fichiers, les noms des enregistrements liés, le formulaire de ses chiffres et vos notes. Jamais le fichier lui-même, ni les chiffres.',
  'app.doc.share.copy': 'Copier le lien : prouve que vous aviez ce fichier',
  'app.doc.share.notDatedYet':
    'Pas encore daté. Toute personne qui ouvre le lien maintenant lira qu’il ne faut pas s’y fier. Envoyez-le une fois que cette page affiche une date.',
  'app.doc.share.copied': 'Copié.',
  'app.doc.compare.title': 'Est-ce le même fichier ?',
  'app.doc.compare.text':
    'Choisissez un fichier pour vérifier qu’il est exactement l’un de ceux scellés ici. Il n’est pas envoyé.',
  'app.doc.compare.pick': 'Choisir un fichier',
  'app.doc.compare.match': '<b>{name}</b> est, octet pour octet, {sealed}, scellé ici.',
  'app.doc.compare.matchSame': '<b>{name}</b> est, octet pour octet, le fichier scellé ici.',
  'app.doc.compare.noMatch':
    '<b>Pas de correspondance.</b> {name} n’est pas le fichier scellé. L’enregistrer à nouveau, l’imprimer en PDF ou l’envoyer par certaines applications modifie le fichier : demandez le fichier d’origine.',
  'app.doc.new.introTech': 'Pour les spécialistes : ce code est le SHA-256 du fichier.',
  'app.doc.backupFirst':
    'Scellé. Enregistrez maintenant une sauvegarde et vérifiez-la. D’ici là, les clés de cet enregistrement ne sont que dans ce navigateur, et VeilCore ne conserve pas encore de copie de l’enregistrement pour vous. Cela vous sera demandé jusqu’à ce qu’une sauvegarde contenant la clé de ce navigateur soit vérifiée.',
  'app.doc.notBacked':
    'Pas encore dans une sauvegarde vérifiée. D’ici là, les clés de cet enregistrement ne sont que dans ce navigateur.',
  'app.doc.tech.title': 'Détails techniques',
  'app.doc.tech.text':
    'Inutile pour la date de ce document. Horodater la clé de cet enregistrement sur Midnight vous permet de montrer plus tard, si on vous le demande, que vous détenez toujours cet enregistrement.',
  'app.doc.home.sealedOn': 'Scellé le {date}',
  'app.doc.home.dated': 'Daté le {date}',
  'app.doc.home.waiting': 'en attente de sa date',
  'app.doc.home.datedReported': 'Daté le {date} (selon VeilCore)',
  'app.doc.home.checkingDate': 'date annoncée, en cours de vérification',
  'app.doc.home.notConfirmed': 'date non confirmée sur Midnight',
  'app.doc.compare.tooLarge': 'Ce fichier dépasse {mb} Mo, il ne peut donc pas être lu ici.',
  'app.doc.check.title': 'Vérifier un document',
  'app.doc.check.intro':
    'Quelqu’un vous a envoyé un document et ce lien. Choisissez le fichier reçu : votre navigateur vérifie que c’est le même fichier, octet pour octet (rien n’est envoyé), et affiche sa date sur Midnight, une blockchain publique, en la vérifiant lui-même quand il le peut.',
  'app.doc.check.missing':
    'Ce lien ne contient aucun enregistrement de document. Demandez le lien complet à la personne qui l’a envoyé.',
  'app.doc.check.unreadable': 'Ce lien est endommagé. Redemandez-le.',
  'app.doc.check.notDoc': 'Ce que contient ce lien n’est pas un enregistrement de document vérifiable ici.',
  'app.doc.check.recomputed': 'Code de preuve, recalculé ici à partir du lien',
  'app.doc.check.registryOnly':
    'Le registre de VeilCore donne cette date. Cette page ne peut pas la vérifier sur Midnight : pour l’instant, elle repose sur la parole de VeilCore.',
  'app.doc.check.notConfirmed':
    'Le registre de VeilCore donne cette date, mais cette page n’a pas pu la confirmer sur Midnight pour l’instant. Réessayez dans quelques minutes avant de vous y fier.',
  'app.doc.check.notDated':
    'Rien ne date encore cet enregistrement, ou le lien a été modifié. Ne vous y fiez pas avant qu’il affiche une date.',
  'app.doc.check.what':
    'Ce que cela montre : un fichier avec exactement ces octets était entre les mains du détenteur au plus tard à cette date. Ce que cela ne montre pas : que le document est authentique, que l’émetteur l’a émis, ni que ce qu’il dit est vrai. « Émis par » est la déclaration du détenteur.',
  'app.doc.check.whatUndated':
    'Ce que cela montrera, une fois daté : un fichier avec exactement ces octets était entre les mains du détenteur au plus tard à sa date. Ce que cela ne montre pas : que le document est authentique, que l’émetteur l’a émis, ni que ce qu’il dit est vrai. « Émis par » est la déclaration du détenteur.',
  'app.doc.check.inLink': 'Dans le lien (les propres mots du détenteur)',
  'app.doc.nums.title': 'Les chiffres qui y figurent (facultatif)',
  'app.doc.nums.help':
    'Saisissez-les tels qu’imprimés. Plus tard, vous pourrez en prouver un, comme « germination d’au moins 85 % », sans montrer les autres ni le fichier.',
  'app.doc.nums.which': 'Ce qu’ils mesurent',
  'app.doc.nums.whichHelp': 'Choisissez-en un : une case pour chaque chiffre s’ouvre en dessous.',
  'app.doc.nums.none': 'Aucun chiffre',
  'app.doc.nums.bad': 'Un nombre avec au plus {places} décimales, comme 0,21.',
  'app.doc.need.numbers':
    'L’un des chiffres ne peut pas être enregistré par ce formulaire ({fields}). Corrigez-le ou effacez-le.',
  'app.doc.nums.ambiguous':
    '« {v} » peut vouloir dire {a} ou {b}. Écrivez {a} sans point, ou {b} avec une virgule décimale.',
  'app.doc.nums.badFormat': 'Seulement le nombre, comme 51200 ou 12,5.',
  'app.doc.need.aNumber': 'Saisissez au moins un chiffre, ou mettez « {field} » sur « {none} ».',
  'app.doc.schema.potency': 'Teneur en cannabinoïdes',
  'app.doc.schema.seed-quality': 'Qualité des semences',
  'app.doc.slot.totalThc': 'THC total',
  'app.doc.slot.delta9Thc': 'THC delta-9',
  'app.doc.slot.thca': 'THCA',
  'app.doc.slot.totalCbd': 'CBD total',
  'app.doc.slot.cbda': 'CBDA',
  'app.doc.slot.cbg': 'CBG',
  'app.doc.slot.totalCannabinoids': 'Cannabinoïdes totaux',
  'app.doc.slot.moisture': 'Humidité',
  'app.doc.slot.germination': 'Germination',
  'app.doc.slot.pureSeed': 'Semences pures',
  'app.doc.slot.otherCropSeed': 'Semences d’autres cultures',
  'app.doc.slot.weedSeed': 'Graines d’adventices',
  'app.doc.slot.inertMatter': 'Matières inertes',
  'app.doc.nums.heldTitle': 'Vos chiffres',
  'app.doc.nums.heldText': 'Scellés avec cet enregistrement sous {schema}. Vous seul pouvez les voir.',
  'app.claim.title': 'Prouver un fait',
  'app.claim.text':
    'Prouvez une seule chose sur un chiffre, comme « THC total au plus 0,3 % », ou qu’un résultat était « non détecté ». Le chiffre, les autres chiffres et le document restent cachés. Chacun peut vérifier la preuve sur Midnight.',
  'app.claim.example':
    'Par exemple : montrez à un acheteur que la germination d’un lot de semences est d’au moins 85 %, ou qu’un test de pathogènes a donné « non détecté », sans lui donner le chiffre ni le reste de l’enregistrement. Vous choisissez le chiffre et le seuil. Il reçoit un lien qui le vérifie.',
  'app.claim.notReady': 'Les preuves ne sont pas encore activées sur ce site.',
  'app.claim.number': 'Quel chiffre',
  'app.claim.how': 'Que prouver',
  'app.claim.atMost': 'Il est au plus…',
  'app.claim.atLeast': 'Il est au moins…',
  'app.claim.exactly': 'Il est exactement celui-ci (montre le chiffre)',
  'app.claim.bound': 'Seuil',
  'app.claim.boundBad': 'Un nombre avec au plus {places} décimales.',
  'app.claim.wontMeet':
    'Votre chiffre scellé ne respecte pas cela, il ne peut donc pas être prouvé. Rien n’a été envoyé.',
  'app.claim.exactWarn': 'Cela publie {label} : {value} {unit}, visible de tous, pour toujours.',
  'app.claim.already': 'Déjà public sur {label} : {list}.',
  'app.claim.leak': 'Chaque limite prouvée reste publique, et ensemble elles resserrent votre chiffre.',
  'app.claim.computer':
    'La preuve demande un ordinateur : elle prend une ou deux minutes et beaucoup de mémoire. Les téléphones ne sont pas encore testés.',
  // One line on what goes public, above the button; the full receipt is under Details and limits.
  'app.claim.public.range':
    'Devient public sur Midnight, pour toujours : un code pour cet enregistrement, le formulaire et la ligne, « au plus » ou « au moins », votre limite, un numéro d’étape et la date. Jamais votre chiffre.',
  'app.claim.public.value':
    'Devient public sur Midnight, pour toujours : un code pour cet enregistrement, le formulaire et la ligne, le chiffre de cette ligne, un numéro d’étape et la date.',
  'app.claim.go': 'Le prouver sur Midnight',
  'app.claim.going': 'Preuve en cours…',
  'app.claim.done': 'Prouvé sur Midnight :',
  'app.claim.copy': 'Copier le lien qui le prouve',
  'app.claim.linkLater':
    'Ce lien ne peut pas être créé pour le moment : une partie n’a pas pu être vérifiée sur Midnight. Réessayez dans quelques minutes.',
  'app.claim.linkReady': 'Le lien est prêt. Touchez ici pour le copier.',
  'app.claim.copied': 'Copié.',
  'app.claim.made': 'Ce que vous avez prouvé',
  'app.claim.line.atMost': '{label} est au plus {bound} {unit}',
  'app.claim.line.atLeast': '{label} est au moins {bound} {unit}',
  'app.claim.line.value': '{label} est {value} {unit}',
  'app.claim.holderTyped': 'Les chiffres sont les vôtres, tels que saisis : aucun laboratoire ne les a signés.',
  'app.claim.check.title': 'Vérifier une preuve',
  'app.claim.verdict.bad': 'Ce lien est illisible : rien n’a été vérifié.',
  'app.claim.verdict.checking': 'Vérification de cette preuve dans votre navigateur…',
  'app.claim.verdict.failed': 'Cette preuve n’a pas passé la vérification. Ne vous y fiez pas.',
  'app.claim.verdict.unreadable':
    'Impossible de lire cette preuve sur Midnight pour le moment. Ne vous y fiez pas tant qu’elle n’est pas confirmée : réessayez dans quelques minutes.',
  'app.claim.verdict.labFailed':
    'Cette preuve a passé la vérification, mais pas la signature du laboratoire. Voir ci-dessous.',
  'app.claim.verdict.someFailed':
    'Cette preuve a passé la vérification, mais pas une autre de ce lien. Voir ci-dessous.',
  'app.claim.verdict.okWhen': 'Prouvé le {date}. Vérifié dans votre navigateur.',
  'app.claim.verdict.notDated':
    'Cette preuve a passé la vérification, mais aucune date sur Midnight n’a été confirmée pour un enregistrement qu’elle nomme. Ne vous y fiez pas tant que cet enregistrement n’affiche pas de date.',
  'app.claim.verdict.dateFailed':
    'Cette preuve a passé la vérification, mais pas la date d’un enregistrement qu’elle nomme. Ne vous fiez pas à la date de cet enregistrement.',
  'app.claim.verdict.ok': 'Cette preuve a passé la vérification dans votre navigateur.',
  'app.claim.verdict.labConflict':
    'Cette preuve a passé la vérification, mais plusieurs laboratoires disent détenir la clé qui l’a signée : lisez les chiffres comme la déclaration du détenteur. Voir ci-dessous.',
  'app.claim.verdict.labWithdrawn':
    'Cette preuve a passé la vérification, mais le laboratoire a retiré sa signature : lisez les chiffres comme la déclaration du détenteur. Voir ci-dessous.',
  'app.doc.verdict.noDate':
    'VeilCore n’a pas encore de date pour ce document exact. Un document tout juste scellé reçoit sa date avec le prochain lot ; un lien modifié ne correspondra pas.',
  'app.doc.verdict.bad': 'Ce lien est illisible : rien n’a été vérifié.',
  'app.doc.verdict.dated': 'Daté du {date}. Vérifié dans votre navigateur.',
  'app.doc.verdict.datedChooseFile':
    'Daté du {date}. Vérifié dans votre navigateur. Choisissez le fichier ci-dessous pour vérifier que c’est le même.',
  'app.doc.verdict.datedSameFile':
    'Daté du {date}, et le fichier choisi est bien celui qui a été scellé. Vérifié dans votre navigateur.',
  'app.doc.verdict.datedOtherFile': 'Daté du {date}, mais le fichier choisi n’est pas celui qui a été scellé.',
  'app.claim.check.intro':
    'Quelqu’un vous a envoyé ce lien pour montrer un fait tiré d’un document scellé, sans montrer ses chiffres ni le document. Cette page lit la preuve sur Midnight et la vérifie.',
  'app.claim.check.oldLink':
    'Ce lien de preuve désigne sa transaction comme le faisait une ancienne version du site : il ne peut donc pas être vérifié. Demandez un nouveau lien à l’expéditeur.',
  'app.claim.check.bad': 'Ce lien est illisible. Redemandez-le.',
  'app.claim.check.checking': 'Lecture de la preuve sur Midnight…',
  'app.claim.check.okWhen': 'Prouvé sur Midnight dans le bloc {block}{date}.',
  'app.claim.dayUtc': '{date} UTC',
  'app.claim.check.failed': 'Non confirmé : {reason} Ne vous y fiez pas.',
  'app.claim.check.record': 'L’enregistrement concerné',
  'app.claim.check.what':
    'Ce que cela montre : le chiffre scellé dans cet enregistrement respecte le seuil (ou est cette valeur). Ce que cela ne montre pas : qu’un laboratoire l’a mesuré, ni que le document est authentique ; le détenteur a saisi les chiffres. Chaque seuil prouvé sur un chiffre est public, et ensemble ils le resserrent.',
  'app.claim.check.schema': 'Selon le formulaire publié « {schema} ».',
  // EvidenceBundle.tsx: what differs for a document record.
  'app.doc.bundle.keyIs':
    '(La clé de l’enregistrement est l’identifiant public de la clé créée pour ce document lors du scellement. Sa partie secrète reste dans votre sauvegarde et n’entre jamais dans le dossier.)',
  'app.doc.bundle.includeFiles':
    'Inclure une copie du document. Sans elle, le dossier ne contient que le code de chaque fichier, et la personne qui vérifie aura besoin du fichier séparément.',
  'app.doc.bundle.chooseFiles': 'Choisir le ou les fichiers du document',
  'app.doc.bundle.checkedAgainst':
    'Chacun est comparé aux fichiers scellés dans cet enregistrement avant d’être inclus.',
  'app.doc.bundle.filesAria': 'Fichiers du document',
  'app.doc.bundle.chooseOrUntick': 'Choisissez le fichier du document, ou décochez la case.',
  // ---- kept on this device only (docs/device-only-records.md; DocumentNew.tsx, DocumentDetail.tsx) ----
  'app.doc.local.choice': 'Garder cet enregistrement uniquement sur cet appareil et dans ma sauvegarde',
  'app.doc.local.before': 'Avant de choisir :',
  'app.doc.local.p1':
    'Rien de ce que vous saisissez ici n’est envoyé à VeilCore, verrouillé ou non. Ce qui est envoyé, pour que l’enregistrement reçoive sa date : son identifiant, son code de preuve et sa liaison de clé (un code tiré de la clé propre à l’enregistrement).',
  'app.doc.local.p2': 'Le serveur de VeilCore ne peut pas vous rendre cet enregistrement : il ne l’a à aucun moment.',
  'app.doc.local.p3':
    'Les seules copies sont celle de ce navigateur et celle d’un fichier de sauvegarde enregistré après le scellement. Une sauvegarde enregistrée avant ne contient pas cet enregistrement, et une copie avec clé d’accès ne le contient en aucun cas. Dès le scellement, il vous sera demandé d’enregistrer une sauvegarde et de la vérifier.',
  'app.doc.local.p4': 'Toute personne qui a son lien de vérification et le fichier peut toujours le vérifier.',
  'app.doc.local.p5': 'Ce choix se fait une seule fois, au scellement. Il ne peut pas être modifié ensuite.',
  'app.doc.local.title': 'Gardé uniquement sur cet appareil',
  'app.doc.local.text':
    'Rien de ce qui a été saisi dans cet enregistrement n’a été envoyé à VeilCore, verrouillé ou non. Les seules copies sont dans ce navigateur et dans le fichier de sauvegarde que vous avez vérifié. Si vous perdez les deux, l’enregistrement est perdu : VeilCore ne peut pas vous le rendre. Une sauvegarde enregistrée avant le scellement ne le contient pas, et une copie avec clé d’accès ne le contient en aucun cas.',
  'app.doc.local.notBacked':
    'Pas encore dans une sauvegarde. La seule copie de cet enregistrement est dans ce navigateur : si ses données sont effacées maintenant, l’enregistrement est perdu, et VeilCore ne peut pas vous le rendre. Enregistrez votre fichier de sauvegarde et vérifiez-le maintenant.',
  'app.doc.local.sent':
    'Ce qui est sorti de cet appareil : l’identifiant de l’enregistrement, son code de preuve et sa liaison de clé, envoyés à VeilCore pour le dater. Chaque requête montre à VeilCore votre adresse réseau et l’heure. Si vous avez une copie avec clé d’accès, elle contient l’identifiant et les clés de cet enregistrement, verrouillés, sur le serveur de VeilCore ; en aucun cas ce que vous avez saisi.',
  'app.doc.local.stamp':
    'Horodater la clé de cet enregistrement est votre choix, et seul le bouton ci-dessous le lance. Si vous le faites, un code tiré de la clé part vers Midnight par le service de frais de VeilCore. Rien de ce que vous avez saisi ne l’accompagne.',
  'app.doc.stamp.title': 'Horodatage de la clé de cet enregistrement sur {network}',
  'app.doc.stamp.button': 'Ajouter l’horodatage de la clé',
  // A document's key missing (record-keys.ts keysNotThisRecords): says "record", not "plant".
  'app.doc.keysNotHere':
    'La clé de cet enregistrement n’est pas dans ce navigateur. Récupérez-la depuis votre fichier de sauvegarde : une nouvelle clé ne correspondrait pas à l’enregistrement scellé.',
  'app.doc.keysNotHerePasskey':
    'La clé de cet enregistrement n’est pas dans ce navigateur. Récupérez-la avec {how}, ou depuis le fichier de sauvegarde que vous avez enregistré : une nouvelle clé ne correspondrait pas à l’enregistrement scellé.',
  'app.doc.local.conflict':
    'Le serveur de VeilCore a répondu par autre chose que le seul code de preuve de cet enregistrement. Ce que vous voyez est la copie propre à cet appareil. Rien de plus n’est envoyé, et la réponse du serveur ne change rien ici.',
  'app.doc.local.homeNotBacked': 'Uniquement sur cet appareil · pas encore sauvegardé',
  'app.doc.local.backup': 'Enregistrer une sauvegarde',
  'app.doc.local.homeLine': 'Uniquement sur cet appareil',
  'app.doc.local.staysHere':
    'Cet enregistrement est gardé uniquement sur cet appareil ; ce n’est donc pas proposé pour lui.',
  'app.doc.local.delete': 'Supprimer de cet appareil',
  'app.doc.local.deleteConfirm':
    'Supprimer cet enregistrement de cet appareil ? Cela ne peut pas être annulé ici. Un fichier de sauvegarde qui le contient le contient toujours. VeilCore garde ce qui lui a déjà été envoyé : l’identifiant, le code de preuve et la liaison de clé de l’enregistrement. Une copie avec clé d’accès, si vous en avez une, contient encore son identifiant et ses clés jusqu’à ce que vous mettiez cette copie à jour. Si vous avez horodaté sa clé, cela reste sur Midnight. Sa date reste valable pour quiconque a le lien de vérification.',
  'app.doc.delete.text':
    'Le retire de votre liste, et retire définitivement sa copie verrouillée du registre de VeilCore. VeilCore garde son identifiant, son code de preuve, le moment de sa suppression et un condensé à sens unique de votre clé. Ce qui est déjà sur Midnight reste : sa date, un horodatage de sa clé, un nombre que vous avez prouvé. Une signature qu’un laboratoire a déjà faite dessus reste valable. Qui le cherche par son identifiant lira que son détenteur l’a supprimé. Les fichiers de sauvegarde enregistrés avant le contiennent encore, mais en restaurer un ne le fera pas revenir.',
  'app.doc.delete.linkStays':
    'Un lien de vérification que vous avez déjà donné à quelqu’un continue de fonctionner. Le lien lui-même contient le titre, les notes et les autres champs : quiconque l’a les voit toujours, ainsi que la date si l’enregistrement a été daté avant sa suppression. VeilCore ne peut pas reprendre un lien.',
  'app.doc.delete.confirm': 'Supprimer « {name} » ? C’est irréversible.{named}',
  'app.doc.local.toRecord': 'Aller à l’enregistrement',
  'app.doc.local.backupNow':
    'Scellé. Enregistrez maintenant une sauvegarde et vérifiez-la : d’ici là, la seule copie de cet enregistrement est dans ce navigateur.',
  'app.doc.local.backupMissing':
    'Cette sauvegarde ne contient pas vos enregistrements gardés uniquement sur cet appareil. Enregistrez-en une nouvelle et vérifiez-la.',
  'app.doc.local.backupFailed':
    'La sauvegarde n’a pas pu être créée : un enregistrement gardé uniquement sur cet appareil n’a pas pu y être mis. Rien n’a été enregistré.',
  'app.doc.local.noCorrect':
    'Un enregistrement gardé uniquement sur cet appareil ne peut pas être corrigé. Scellez de nouveau le document comme un nouvel enregistrement.',
  'app.doc.local.unreadable.title': 'Un enregistrement de cet appareil n’a pas pu être lu',
  'app.doc.local.unreadable.text':
    'L’enregistrement {id} est gardé uniquement sur cet appareil, et son entrée dans ce navigateur est endommagée : il ne peut donc pas être affiché. Il n’est envoyé nulle part. Une sauvegarde enregistrée maintenant contient l’entrée telle qu’elle est. Vous pouvez enregistrer l’entrée dans un fichier, ou la supprimer de cet appareil.',
  'app.doc.local.unreadable.export': 'Enregistrer l’entrée dans un fichier',
  'app.doc.local.unreadable.delete': 'La supprimer de cet appareil',
  'app.doc.local.unreadable.deleteConfirm':
    'Supprimer cette entrée endommagée de cet appareil ? Cela ne peut pas être annulé ici. Un fichier de sauvegarde qui la contient la contient toujours.',
  'app.doc.local.unreadable.backupNote':
    'Un enregistrement gardé uniquement sur cet appareil n’a pas pu être lu. Cette sauvegarde contient son entrée telle qu’elle est : rien n’est donc perdu avec le fichier. Tout le reste y figure comme d’habitude.',
  // ---- a production chain, and proving a number from a device-only record (docs/document-chain.md) ----
  'app.doc.chain.kind.grow-batch': 'Lot de culture',
  'app.doc.chain.kind.harvest-lot': 'Lot de récolte',
  'app.doc.schema.grow-batch': 'Lot de culture',
  'app.doc.schema.harvest-lot': 'Lot de récolte',
  'app.doc.slot.plants': 'Plantes du lot',
  'app.doc.slot.plantsInFlower': 'Dont plantes en floraison',
  'app.doc.slot.areaSquareMetres': 'Surface de culture',
  'app.doc.slot.plantsHarvested': 'Plantes récoltées',
  'app.doc.slot.wetWeightGrams': 'Poids frais à la récolte',
  'app.doc.slot.dryWeightGrams': 'Poids sec, emballé ou stocké',
  'app.doc.chain.start.title': 'Enregistrer une chaîne de production ?',
  'app.doc.chain.start.text':
    'Scellez chaque étape comme un enregistrement à part, chacun concernant le précédent : la plante ou la souche d’origine, un lot de culture, un lot de récolte, le rapport de laboratoire. Chacun reçoit sa date.',
  'app.doc.chain.start.plain': 'Un autre document',
  'app.doc.chain.f.titleHelp':
    'Facultatif. Laissé vide, il reprend le type et l’identifiant. N’y mettez ni comptes ni poids.',
  'app.doc.chain.f.reference.grow-batch': 'Identifiant du lot',
  'app.doc.chain.f.reference.harvest-lot': 'Identifiant du lot',
  'app.doc.chain.f.referenceHelp': 'Le même identifiant que dans votre système de traçabilité.',
  'app.doc.chain.f.site': 'Salle ou site (facultatif)',
  'app.doc.chain.f.siteHelp': 'Par exemple « Salle de floraison 2 ».',
  'app.doc.chain.f.variety': 'Variété (facultatif)',
  'app.doc.chain.f.varietyHelp': 'Le nom de la variété ou de la souche.',
  'app.doc.chain.f.numbers': 'Vos chiffres',
  'app.doc.chain.f.numbersHelp':
    'Vous seul pouvez les voir. Ce sont vos propres chiffres, à la date de l’enregistrement : personne ne les pèse ni ne les vérifie. Plus tard, vous pourrez en prouver un, comme « au plus 100 plantes », sans montrer les autres. Tout le reste de ce formulaire est visible par toute personne avec qui vous partagez l’enregistrement.',
  'app.doc.chain.note.site': 'Site',
  'app.doc.chain.note.variety': 'Variété',
  'app.doc.chain.more.harvest-lot':
    'Date de récolte, forme du produit, numéro de licence, regroupé ou fractionné (facultatif)',
  'app.doc.chain.more.grow-batch': 'Ce qui a été planté, quand, version du plan et numéro de licence (facultatif)',
  'app.doc.chain.f.harvested': 'Date de récolte',
  'app.doc.chain.f.harvestedHelp': 'Votre propre date. Pas après aujourd’hui.',
  'app.doc.chain.f.form': 'Forme du produit',
  'app.doc.chain.f.formHelp': 'Ce qu’est le lot maintenant.',
  'app.doc.chain.f.formOther': 'Quelle forme',
  'app.doc.chain.f.plan': 'Version du plan de culture',
  'app.doc.chain.f.planHelp': 'Comme votre plan de culture la nomme, par exemple « v3 » ou « 2026-A ».',
  'app.doc.chain.form.none': 'Non indiquée',
  'app.doc.chain.form.driedFlower': 'Fleurs séchées',
  'app.doc.chain.form.trim': 'Résidus de manucure (trim)',
  'app.doc.chain.form.freshFrozen': 'Congelé frais',
  'app.doc.chain.form.extract': 'Extrait',
  'app.doc.chain.form.seed': 'Graines',
  'app.doc.chain.form.other': 'Autre',
  'app.doc.chain.f.planted': 'Date de plantation',
  'app.doc.chain.f.plantedHelp': 'Le jour de la mise en terre.',
  'app.doc.chain.f.material': 'Planté à partir de',
  'app.doc.chain.f.materialOther': 'Ce que c’était',
  'app.doc.chain.f.materialFrom': 'D’où il provient',
  'app.doc.chain.f.materialFromHelp': 'Vos propres plantes mères, ou le fournisseur et son numéro de licence.',
  'app.doc.chain.f.materialLot': 'Numéro de lot ou étiquette',
  'app.doc.chain.f.materialLotHelp': 'Comme sur le sachet, l’étiquette ou le bon de livraison.',
  'app.doc.chain.prop.seeds': 'Graines',
  'app.doc.chain.prop.cuttings': 'Boutures',
  'app.doc.chain.prop.seedlings': 'Plants',
  'app.doc.chain.prop.other': 'Autre',
  'app.doc.chain.need.planted':
    'La date de plantation ne peut pas être postérieure à aujourd’hui, le jour où cet enregistrement est scellé.',
  'app.doc.chain.f.license': 'Numéro de licence',
  'app.doc.chain.f.licenseHelp': 'La licence sous laquelle c’est cultivé.',
  'app.doc.chain.f.lotIdHint':
    'Pour les titulaires d’une licence de chanvre, la Res. ARICCAME 69/2026 (Anexo V, art. 5) suggère la licence, la date de constitution du lot et un numéro d’ordre, comme dans son exemple LCH-000123-2026-0008. Les règles du REPROCANN ne fixent aucun format : pour une association, c’est un simple choix pratique.',
  'app.doc.chain.f.lotIdHelp':
    'Le même identifiant que dans votre système de traçabilité. N’utilisez chaque identifiant de lot qu’une fois.',
  'app.doc.chain.f.lotIdRules': 'Règles d’identifiant de lot (Argentine)',
  'app.doc.chain.idReused.harvest-lot':
    'Cet identifiant de lot figure déjà sur {name} sur cet appareil. Un identifiant de lot ne sert qu’à un seul lot (pour les titulaires d’une licence de chanvre : Res. ARICCAME 69/2026, Anexo V, art. 5). Vérifiez-le avant de sceller ; vous pouvez quand même sceller.',
  'app.doc.chain.idReused.grow-batch':
    'Cet identifiant figure déjà sur {name} sur cet appareil. Vérifiez qu’il ne s’agit pas d’un autre lot de culture avant de sceller ; vous pouvez quand même sceller.',
  'app.doc.chain.next.transfer': 'Sceller un document de transfert pour ce lot',
  'app.doc.transfer.title': 'Un document de transfert pour le lot {id}',
  'app.doc.transfer.text':
    'Ajoutez le bon de livraison, la facture ou le document de transport avec lequel ce lot a été déplacé ou vendu. Il reçoit sa propre date et est relié au lot sous « Ce qu’il concerne ». Vérifiez que le document lui-même indique l’identifiant du lot {id}. Pour les titulaires d’une licence de chanvre, les documents de transfert et de vente doivent identifier le lot (Res. ARICCAME 69/2026, Anexo I, art. 53). Une association du REPROCANN dépose une Carta de Porte via TAD pour transporter du matériel végétal ou des produits destinés à ses patients rattachés (Rés. MS 1780/2025, Anexo IV).',
  'app.doc.transfer.not':
    'VeilCore date le fichier que vous détenez. Il ne remplace ni un document de transport ni aucun document émis par les autorités, et ne leur transmet rien.',
  'app.doc.chain.need.harvested':
    'La date de récolte ne peut pas être postérieure à aujourd’hui, le jour où cet enregistrement est scellé.',
  'app.doc.chain.titleFor.grow-batch': 'Lot de culture {id}',
  'app.doc.chain.titleFor.harvest-lot': 'Lot de récolte {id}',
  'app.doc.chain.need.reference': 'Indiquez l’identifiant du lot.',
  'app.doc.chain.need.aNumber': 'Saisissez au moins un chiffre.',
  'app.doc.chain.sheet.title': 'Pas de fichier ?',
  'app.doc.chain.sheet.text':
    'Un enregistrement a besoin d’un fichier. Votre propre fiche de lot est le meilleur choix : elle date un document de travail que vous tenez déjà. Si vous n’en avez pas, ceci crée une fiche en texte brut à partir de l’identifiant, de la date, du site, de la variété, du détenteur et de « Concerne » ci-dessus, sans comptes ni poids, et l’enregistre sur cet appareil. Remplissez d’abord ces champs.',
  'app.doc.chain.sheet.make': 'Créer une fiche avec ma saisie',
  'app.doc.chain.sheet.made':
    'Créée et enregistrée sous {name}. Gardez ce fichier : il est nécessaire pour vérifier l’enregistrement et doit rester identique octet pour octet. Si vous modifiez votre saisie ci-dessus, la fiche ne change pas avec elle.',
  'app.doc.chain.aboutHelp':
    'Vos enregistrements qu’il concerne, comme la plante testée par un certificat d’analyse. C’est votre déclaration : rien ne vérifie ce lien.',
  'app.doc.chain.about.grow-batch': 'Cultivé à partir de (facultatif)',
  'app.doc.chain.about.harvest-lot': 'Du lot de culture (facultatif)',
  'app.doc.chain.about.lots': 'Lots d’origine (facultatif)',
  'app.doc.chain.aboutHelpKind': 'Votre enregistrement d’où il provient. Personne ne vérifie ce lien.',
  'app.doc.units.label': 'Unité',
  'app.doc.units.sqft': 'ft²',
  'app.doc.units.m2': 'm²',
  'app.doc.units.g': 'g',
  'app.doc.units.kg': 'kg',
  'app.doc.units.lb': 'lb',
  'app.doc.units.oz': 'oz',
  'app.doc.units.sealedAs': 'Valeur scellée : {value}',
  'app.doc.units.ambiguous': '« {v} » peut vouloir dire {a} ou {b}. Saisissez {a} ou {b}.',
  'app.doc.units.unknown': '« {u} » n’est pas une unité pour cette case. Utilisez {list}.',
  'app.doc.units.badFormat': 'Saisissez un nombre, comme {a} ou {b}.',
  'app.doc.units.tooSmall': 'Trop petit pour être scellé : moins de {min}.',
  'app.doc.units.tooBig': 'Trop grand pour cette case.',
  'app.doc.chain.aboutNote':
    '« Concerne » est la déclaration du détenteur lui-même, scellée avec cet enregistrement. Ni VeilCore ni Midnight ne la comparent à l’enregistrement qu’elle nomme. Une chaîne d’enregistrements ne vaut que par la date et le code de preuve de chacun.',
  'app.doc.chain.carried':
    'Les enregistrements liés ici sont venus dans ce lien, de la personne qui l’a envoyé. L’enregistrement scellé ne nomme chacun que par son identifiant : rien ici ne montre donc qu’un enregistrement lié est bien celui qui est nommé.',
  'app.doc.chain.idOnly':
    'Quand ce lien ne porte que l’identifiant d’un enregistrement, sa page montre ce que le registre de VeilCore rapporte pour cet identifiant, sans rien cocher. Pour une date vérifiée, demandez au détenteur le lien de vérification de cet enregistrement.',
  'app.doc.chain.namedAs':
    'Vous avez ouvert ceci depuis un autre enregistrement, qui le nomme enregistrement {id}. Rien dans le lien ne rattache cet identifiant au code de preuve de cet enregistrement.',
  'app.doc.chain.askRegistry': 'Voir ce que le registre de VeilCore rapporte pour l’enregistrement {id}',
  'app.doc.chain.askRegistrySends':
    'Cette page envoie l’identifiant de l’enregistrement au registre de VeilCore et, dans son adresse, ce code de preuve à l’hébergeur du site. Rien d’autre de ce lien.',
  'app.doc.chain.next.title': 'L’étape suivante de sa chaîne',
  'app.doc.chain.next.text':
    'Scellez l’étape suivante comme un enregistrement à part, qui concerne celui-ci. Elle reçoit sa propre date.',
  'app.doc.chain.next.grow-batch': 'Enregistrer un lot de culture à partir de celui-ci',
  'app.doc.chain.next.harvest-lot': 'Enregistrer son lot de récolte',
  'app.doc.chain.next.report': 'Sceller son rapport de laboratoire',
  'app.doc.chain.title': 'Sa chaîne, sur cet appareil',
  'app.doc.chain.text':
    'Établie ici à partir des enregistrements que ce navigateur détient, y compris ceux gardés uniquement sur cet appareil. Rien n’est demandé à VeilCore pour cela, et un enregistrement détenu ailleurs n’y figure pas.',
  'app.doc.chain.up': 'Ce que ceci concerne',
  'app.doc.chain.down': 'Enregistrements qui concernent celui-ci',
  'app.doc.chain.none': 'Aucun sur cet appareil.',
  'app.doc.chain.notHeld': '{name} (pas sur cet appareil)',
  'app.doc.chain.share.title': 'L’envoyer avec sa chaîne',
  'app.doc.chain.share.text':
    'Ce lien porte aussi les enregistrements que celui-ci concerne, et ceux que ceux-là concernent, pour que la personne qui vérifie puisse ouvrir chacun et voir sa date.',
  'app.doc.chain.share.warn':
    'Quiconque a ce lien voit aussi tout ce que contient chacun de ces enregistrements de document, comme le lien ci-dessus montre celui-ci : {list}. D’un enregistrement qui n’est pas un document, il ne porte que l’identifiant et le code de preuve.',
  'app.doc.chain.share.copy': 'Copier le lien avec sa chaîne',
  'app.doc.chain.share.copied': 'Copié.',
  'app.doc.local.p6':
    'S’il a des chiffres, vous pourrez plus tard choisir de prouver un fait à partir de ceux-ci. Cela publie ce fait sur Midnight, par le service de frais de VeilCore, et seulement si vous l’activez pour cet enregistrement.',
  'app.doc.local.prove.off':
    'Prouver un fait n’est pas activé pour un enregistrement gardé uniquement sur cet appareil.',
  'app.doc.local.prove.title': 'Prouver un fait : à vous de choisir',
  'app.doc.local.prove.text':
    'Désactivé tant que vous ne l’activez pas ici. Prouver publie pour toujours un fait tiré de cet enregistrement sur Midnight, par le service de frais de VeilCore. Rien n’est envoyé au registre de VeilCore. Avant toute preuve, vous voyez exactement ce qui serait publié.',
  'app.doc.local.prove.choice': 'Afficher « Prouver un fait » pour cet enregistrement',
  'app.doc.local.prove.publish.title': 'Ce qui sera publié si vous continuez',
  'app.doc.local.prove.publish.range':
    'Sur Midnight, public et permanent : le formulaire « {schema} », le champ « {label} », le seuil {bound} et le sens ({direction}), avec un code qui représente cet enregistrement. Le chiffre lui-même n’est pas publié. Chaque seuil prouvé le resserre.',
  'app.doc.local.prove.publish.exact':
    'Sur Midnight, public et permanent : le formulaire « {schema} », le champ « {label} » et le chiffre lui-même, {value}, avec un code qui représente cet enregistrement.',
  'app.doc.local.prove.publish.noBound': 'Saisissez un seuil pour voir exactement ce qui serait publié.',
  'app.doc.local.prove.publish.route':
    'Cela part de ce navigateur vers Midnight par le service de frais de VeilCore, qui voit ce qui est publié et votre adresse réseau. Rien n’est envoyé au registre de VeilCore. Le chiffre est celui que vous avez saisi, non celui qu’un laboratoire a mesuré.',
  'app.doc.local.prove.direction.atMost': 'au plus',
  'app.doc.local.prove.direction.atLeast': 'au moins',
  'app.doc.local.prove.confirmExact': 'Oui, publier le chiffre lui-même : {value}, sur Midnight, pour toujours.',
  'app.doc.local.textProved':
    'Rien de ce qui a été saisi dans cet enregistrement n’a été envoyé au registre de VeilCore, verrouillé ou non. Ce que vous avez choisi de prouver sur ses chiffres est public sur Midnight. Les seules copies de l’enregistrement sont dans ce navigateur et dans le fichier de sauvegarde que vous avez vérifié. Si vous perdez les deux, l’enregistrement est perdu : VeilCore ne peut pas vous le rendre. Une sauvegarde enregistrée avant le scellement ne le contient pas, et une copie avec clé d’accès ne le contient en aucun cas.',
  'app.doc.local.proved':
    'Vous avez choisi de prouver des faits sur les chiffres de cet enregistrement. Ils sont partis vers Midnight par le service de frais de VeilCore et sont publics pour toujours ; ils figurent ci-dessous. Rien de ce qui a été saisi dans cet enregistrement n’a été envoyé au registre de VeilCore.',
  'app.claim.tie':
    'Ce que vous prouvez est public sur Midnight d’une manière que VeilCore, et toute personne ayant le lien de vérification de cet enregistrement, peut rattacher à cet enregistrement. VeilCore peut aussi le rattacher à la clé de détenteur qui a daté l’enregistrement.',
  'app.doc.local.aboutStaysHere':
    'Cet enregistrement nomme un enregistrement gardé uniquement sur cet appareil ; il doit donc lui aussi être gardé uniquement sur cet appareil. Sinon, le nom et l’identifiant de cet autre enregistrement partiraient vers VeilCore dans la copie verrouillée de celui-ci. Rien n’a été enregistré ni envoyé.',
  'app.doc.chain.aboutLocalOnly':
    'Pour lier un enregistrement gardé uniquement sur cet appareil, gardez aussi celui-ci uniquement sur cet appareil (la case ci-dessous).',
  'app.doc.chain.aboutLocalOnlyWhy':
    'Ce à quoi un enregistrement est lié est scellé dans sa copie verrouillée, et la copie verrouillée d’un enregistrement ordinaire va à VeilCore. Le nom et l’identifiant de l’enregistrement lié quitteraient donc cet appareil.',
  'app.doc.check.tooLarge':
    'Ce lien porte plus que ce qu’un lien de vérification peut porter. Demandez à l’expéditeur le lien propre à chaque enregistrement.',
  'app.doc.chain.share.warnLocal':
    'Rien de ce qui a été saisi dans un enregistrement gardé uniquement sur cet appareil n’a jamais été envoyé au registre de VeilCore. En copiant ce lien, vous remettez ce qui a été saisi dans chacun de ceux qu’il porte (marqués ci-dessus, et cet enregistrement s’il en est un) à quiconque le reçoit.',
  'app.doc.chain.aboutHolderNote':
    'Ouvrir l’un de ces liens interroge le registre de VeilCore sur l’identifiant de cet enregistrement, depuis votre adresse réseau. Pour un enregistrement gardé uniquement sur cet appareil, c’est une chose de plus que le registre apprend : que ce navigateur l’a consulté.',
  'app.doc.copy.title': 'Votre copie d’un résultat de laboratoire',
  'app.doc.copy.text':
    'Une copie d’un résultat que {lab} conserve. La date est celle du laboratoire, pas la vôtre. VeilCore conserve cette copie, mais ne peut pas la dater pour vous.',
  'app.doc.copy.aLab': 'un laboratoire',
  'app.doc.copy.homeLine': 'Copie d’un résultat que {lab} conserve : la date est celle du laboratoire',
  'app.doc.copy.noExport':
    'Ceci est une copie d’un résultat qu’un laboratoire conserve : elle ne peut pas être exportée comme votre enregistrement.',
  'app.doc.copy.delete':
    'Ceci est votre copie d’un résultat que le laboratoire conserve : la supprimer ne retire que votre copie. L’enregistrement du laboratoire et sa date restent.',
  'app.doc.copy.made': '« {name} » est conservé comme copie du résultat de {lab} : il ne peut pas être daté pour vous.',
  // A harvest lot combined from other lots or split from one: for hemp licensees, Res. ARICCAME 69/2026 Anexo I, arts. 82 (split) and 83 (combined); Anexo V, arts. 8 and 9. No REPROCANN rule sets a procedure (docs/argentina-rules.md).
  'app.doc.chain.f.formed': 'Regroupé ou fractionné',
  'app.doc.chain.formed.none': 'Ni l’un ni l’autre : directement issu d’une récolte',
  'app.doc.chain.formed.combined': 'Regroupé à partir d’autres lots',
  'app.doc.chain.formed.split': 'Une fraction d’un lot divisé',
  'app.doc.chain.formed.help.none':
    'Seulement pour un lot issu du regroupement de lots, ou une fraction d’un lot divisé.',
  'app.doc.chain.formed.help.combined':
    'Choisissez ci-dessous, sous « Lots d’origine », chaque lot regroupé, et donnez à ce lot son propre identifiant. Les titulaires d’une licence de chanvre ne peuvent regrouper des lots que si chaque lot d’origine reste traçable et que le nouveau lot a son propre identifiant (Res. ARICCAME 69/2026, Anexo I, art. 83 ; Anexo V, art. 9). Les règles du REPROCANN ne fixent aucune procédure : pour une association, c’est une aide pratique.',
  'app.doc.chain.formed.help.split':
    'Choisissez ci-dessous, sous « Lots d’origine », le lot dont il est une fraction. Une fraction garde en général l’identifiant de ce lot avec un suffixe, comme -A ou -B (pour les titulaires d’une licence de chanvre : Res. ARICCAME 69/2026, Anexo I, art. 82 ; Anexo V, art. 8). Les règles du REPROCANN ne fixent aucune procédure : pour une association, c’est une aide pratique.',
  'app.doc.chain.formed.sealedCombined': 'Scellé dans les notes ainsi : regroupé à partir des lots {lots}.',
  'app.doc.chain.formed.sealedSplit': 'Scellé dans les notes ainsi : fraction du lot {lot}.',
  'app.doc.chain.formed.useId': 'Utiliser {id} comme identifiant de ce lot',
  'app.doc.chain.need.combined':
    'Un lot regroupé a besoin d’au moins deux lots d’origine, choisis sous « Lots d’origine ».',
  'app.doc.chain.need.split': 'Une fraction a besoin du lot dont elle provient, choisi sous « Lots d’origine ».',
  'app.doc.k.combinedFrom': 'Regroupé à partir des lots',
  'app.doc.k.splitFrom': 'Fraction du lot',
  // ---- fill the numbers from a file (FillFromFile.tsx, veilcore/fill-from-file.ts) ----
  'app.doc.fill.link': 'Remplir à partir d’un fichier',
  'app.doc.fill.reading': 'Lecture de {name} sur cet appareil…',
  'app.doc.fill.tooLarge': 'Ce fichier dépasse {mb} Mo. Exportez seulement les lignes utiles et réessayez.',
  'app.doc.fill.notSheet': 'Ce fichier n’est pas un tableur. Choisissez un export CSV ou Excel (.xlsx).',
  'app.doc.fill.empty': 'Ce fichier n’a aucune ligne pour remplir.',
  'app.doc.fill.onDevice': '{name}, lu sur cet appareil seulement. Rien n’est envoyé.',
  'app.doc.fill.title.columns': 'Quelle colonne est laquelle ?',
  'app.doc.fill.title.rows.grow-batch': 'De quel lot de culture s’agit-il ?',
  'app.doc.fill.title.rows.harvest-lot': 'De quel lot s’agit-il ?',
  'app.doc.fill.title.check': 'Vérifier avant de remplir',
  'app.doc.fill.columnsHelp':
    'Choisissez la colonne de chaque case. Si le fichier n’en a pas pour une case, choisissez « Aucune de celles-ci » et tapez-la vous-même.',
  'app.doc.fill.q.batch.grow-batch': 'Quelle colonne nomme le lot de culture ?',
  'app.doc.fill.q.batch.harvest-lot': 'Quelle colonne nomme le lot ?',
  'app.doc.fill.q.plants': 'Quelle colonne est le nombre de plantes du lot de culture ?',
  'app.doc.fill.q.plantsInFlower': 'Quelle colonne est le nombre de plantes en floraison ?',
  'app.doc.fill.q.plantsHarvested': 'Quelle colonne est le nombre de plantes récoltées ?',
  'app.doc.fill.q.wet': 'Quelle colonne est le poids frais à la récolte ?',
  'app.doc.fill.q.dry': 'Quelle colonne est le poids sec ?',
  'app.doc.fill.q.unit': 'Les poids de ce fichier n’ont pas d’unité. Dans quelle unité sont-ils ?',
  'app.doc.fill.opt.none': 'Aucune de celles-ci',
  'app.doc.fill.opt.eachRow': 'Aucune de celles-ci : chaque ligne est un lot',
  'app.doc.fill.opt.count': 'Compter les lignes de ce lot',
  'app.doc.fill.opt.unitNone': 'Je ne sais pas : je tape les poids',
  'app.doc.fill.q.style': 'Comment ce fichier écrit-il les nombres ?',
  'app.doc.fill.opt.style.en': '1,234.5 : un point avant les décimales',
  'app.doc.fill.opt.style.de': '1.234,5 : une virgule avant les décimales',
  'app.doc.fill.styleWhy': '« {v} » dans ce fichier peut se lire de deux façons : les poids en dépendent.',
  'app.doc.fill.styleUsed.en': 'Nombres lus comme 1,234.5 (un point avant les décimales).',
  'app.doc.fill.styleUsed.de': 'Nombres lus comme 1.234,5 (une virgule avant les décimales).',
  'app.doc.fill.styleChange': 'Changer la lecture des nombres',
  'app.doc.fill.like': 'par ex. « {v} »',
  'app.doc.fill.weightLeftNow':
    '« {col} » n’est pas toujours le poids sec. Dans un export de récolte Metrc, c’est le poids restant : le poids frais moins les déchets et ce qui a été emballé. Ne la choisissez que si c’est le poids sec de ce lot.',
  'app.doc.fill.kept':
    'Vos réponses sont gardées sur cet appareil pour les fichiers ayant les mêmes colonnes. Rien des lignes n’est gardé.',
  'app.doc.fill.remembered': 'Colonnes comme la dernière fois.',
  'app.doc.fill.cut':
    'Ce fichier a plus de lignes que ce qui est lu ici : seules les {n} premières le sont. Les lignes ne peuvent pas être comptées ni additionnées, mais un nombre d’une ligne peut encore servir.',
  'app.doc.fill.search.grow-batch': 'Trouver votre lot de culture',
  'app.doc.fill.search.harvest-lot': 'Trouver votre lot',
  'app.doc.fill.noMatch': 'Rien dans le fichier ne correspond à « {q} ».',
  'app.doc.fill.row': 'Ligne {line}',
  'app.doc.fill.rows.one': '{count} ligne',
  'app.doc.fill.rows.other': '{count} lignes',
  'app.doc.fill.more': '{shown} sur {total} affichés. Tapez pour trouver le vôtre.',
  'app.doc.fill.change': 'Changer quelle colonne est laquelle',
  'app.doc.fill.notInFile': 'Pas de colonne pour cela : tapez-le vous-même.',
  'app.doc.fill.counted.one': '{count} ligne comptée',
  'app.doc.fill.counted.other': '{count} lignes comptées',
  'app.doc.fill.added.one': 'd’après {count} ligne',
  'app.doc.fill.added.other': 'additionné sur {count} lignes',
  'app.doc.fill.inFile': '« {v} » dans le fichier',
  'app.doc.fill.p.empty': 'Vide dans le fichier : tapez-le vous-même.',
  'app.doc.fill.p.noUnit': '« {v} » n’a pas d’unité : tapez-le vous-même.',
  'app.doc.fill.p.cut':
    'Ni compté ni additionné : le fichier a plus de lignes que ce qui est lu ici. Tapez-le vous-même.',
  'app.doc.fill.p.notWhole': '« {v} » n’est pas un nombre entier : tapez-le vous-même.',
  'app.doc.fill.p.notNumber': '« {v} » n’est pas un nombre : tapez-le vous-même.',
  'app.doc.fill.p.left': 'Tapez-le vous-même.',
  'app.doc.fill.addFile': 'Ajouter aussi ce fichier aux fichiers de l’enregistrement',
  'app.doc.fill.addFileWarn':
    'Désactivé tant que vous ne cochez pas. Toute personne à qui vous enverrez ensuite le fichier pour vérifier l’enregistrement en voit toutes les lignes, pas seulement celle-ci.',
  'app.doc.fill.go': 'Remplir les cases',
  'app.doc.fill.back': 'Retour',
  'app.doc.fill.cancel': 'Annuler',
  'app.doc.fill.next': 'Suivant',
  'app.doc.fill.filled': 'Rempli à partir de {name}. Vérifiez chaque nombre avant de sceller.',
} satisfies Partial<AppTranslation>;
