// The mainnet overlay in Français (French): the same flags and the same facts as en-mainnet.ts,
// built by mainnet-overlay.ts. The dated posts keep the network they ran on.
// SPDX-License-Identifier: Apache-2.0

import type { Strings } from './en';
import { buildMainnet } from './mainnet-overlay';
import { LICENSE_PROOF_RUN_ON_MAINNET, PROVE_BY_LINK_RUN_ON_MAINNET } from '../config/copy';

// m.for.6p: proving a record by link has worked on veilcore.org since 27 Nov 2026 (config/copy.ts).
const sendsCommon: Strings = {
  'm.hero.status':
    'Le smart contract de VeilCore est sur le réseau principal de Midnight. Les enregistrements scellés sur ce site sont de vrais enregistrements : ils vont dans des lots qui y sont ancrés automatiquement. Dater un rapport ADN fonctionne aussi ici, et VeilCore paie les frais du réseau. Les licences et les accords avec les laboratoires sont encore simulés ici.',
  'm.faq.3a':
    'Il est conçu pour servir de preuve, et notre note pour les juristes dit ce qu’un enregistrement prouve et ce qu’il ne prouve pas. Les enregistrements scellés ici vont dans des lots ancrés automatiquement sur le réseau principal de Midnight. Une fois le lot d’un enregistrement ancré, la date montre que l’enregistrement existait déjà à ce moment-là ; ce que cela vaut dans un litige, c’est au tribunal d’en juger.',
  'm.demo.lede':
    'Pas d’inscription, pas de portefeuille. Les enregistrements que vous scellez ici sont de vrais enregistrements : chacun va dans un lot ancré automatiquement sur le réseau principal de Midnight ; sa page de vérification indique quand son lot est ancré. La vérification est gratuite, et VeilCore paie les frais du réseau pour ce que votre navigateur envoie. Les licences et les accords avec les laboratoires sont simulés. Le nom d’un enregistrement est verrouillé comme le reste ; un lien de vérification ne le contient que si vous l’activez.',
  'm.privacy.lede':
    'Cette note porte sur ce site : vos enregistrements, vos accords et redevances, ce qui va sur Midnight, et l’assistant. Les enregistrements que vous scellez ici sont de vrais enregistrements : ils vont dans des lots ancrés automatiquement sur le réseau principal de Midnight.',
  'm.privacy.test.text':
    'Le code de preuve de votre enregistrement va dans un lot, et le lot est ancré automatiquement sur le réseau principal de Midnight. Quand vous datez la clé propre à votre enregistrement, prouvez un enregistrement par un lien ou datez l’association d’un rapport ADN, votre navigateur envoie lui-même cette transaction, via le service de frais de VeilCore, qui paie les frais. Ce que vous avez saisi et vos fichiers ne sont jamais envoyés au réseau ; ce qui y va est listé sous « Ce qui va sur Midnight ». Une fois sur le réseau, c’est permanent : personne, pas même nous, ne peut le supprimer.',
  'm.privacy.hosts.text':
    'Ce site est hébergé chez Vercel, qui enregistre les adresses IP et les requêtes. Notre serveur de registre et le service qui paie les frais du réseau et relaie les lectures du réseau de cette page fonctionnent chez Railway, qui enregistre les adresses IP et les requêtes. Ce service lit le réseau via Blockfrost ou Demeter (TxPipe), pendant que nous passons du premier au second.',
  'm.for.1p':
    'Scellez un enregistrement et associez-y son rapport ADN. Si la plante réapparaît sous un autre nom, un laboratoire peut comparer un nouveau test avec votre rapport. Sur ce site, vous pouvez dater l’association depuis votre navigateur, et personne ne peut la copier sur son propre enregistrement. VeilCore ne fait pas de tests ADN.',
  'm.for.6p':
    'On vous envoie un lien. Vous touchez une fois, et la page de votre interlocuteur vérifie sur le réseau que vous contrôlez la clé propre à votre enregistrement. Votre enregistrement a nommé cette clé au moment où il a été scellé : elle ne peut donc pas être remplacée. Cela ne dit rien de qui vous êtes ni de qui a obtenu la plante.' +
    (PROVE_BY_LINK_RUN_ON_MAINNET
      ? ' Cela fonctionne sur veilcore.org, sur le réseau principal de Midnight.'
      : ' Pas encore essayé sur le réseau principal.'),
  'm.live.stamp.main':
    'Oui. Les lots sont datés automatiquement, et cela date votre enregistrement. Votre navigateur appose aussi un horodatage sur la clé propre à votre enregistrement, qui ne date que la clé.',
  'm.live.dna.main': 'Oui, envoyé depuis votre navigateur. VeilCore paie les frais.',
};

export const frMainnet = buildMainnet({
  common: {
    'm.hero.status':
      'Le smart contract de VeilCore est sur le réseau principal de Midnight. Les enregistrements scellés sur ce site sont de vrais enregistrements : ils vont dans des lots qui y sont datés. Les licences et les accords avec les laboratoires sont encore simulés ici.',
    'm.faq.3a':
      'Il est conçu pour servir de preuve, et notre note pour les juristes dit ce qu’un enregistrement prouve et ce qu’il ne prouve pas. Les enregistrements scellés ici vont dans des lots datés sur le réseau principal de Midnight. Une fois le lot d’un enregistrement ancré, la date montre que l’enregistrement existait déjà à ce moment-là ; ce que cela vaut dans un litige, c’est au tribunal d’en juger.',
    'm.stat2.b': 'Réseau principal',
    'm.foot.about':
      'Un format d’enregistrement ouvert pour la génétique végétale, animale et microbienne. Les enregistrements sont datés par ancrage sur le réseau principal de Midnight.',
    'm.get.2b':
      'Ils sont attachés à l’enregistrement. Un licencié peut prouver qu’il détient une licence en vigueur sans montrer laquelle. Une redevance ou autre obligation sur un parent apparaît sur chaque descendant confirmé par les deux détenteurs ; VeilCore l’enregistre et ne la perçoit pas. Intégré au smart contract sur le réseau principal de Midnight ; simulé sur ce site.',
    'm.demo.lede':
      'Pas d’inscription, pas de portefeuille. Les enregistrements que vous scellez ici sont de vrais enregistrements : chacun va dans un lot daté sur le réseau principal de Midnight ; sa page de vérification indique quand son lot est ancré. La vérification est gratuite. Les licences et les accords avec les laboratoires sont simulés, et les associations de rapports ADN ne sont pas datées. Le nom d’un enregistrement est verrouillé comme le reste ; un lien de vérification ne le contient que si vous l’activez.',
    'm.post0.text':
      'Les deux smart contracts ont passé les 37 vérifications de bout en bout sur le réseau de test preprod de Midnight, y compris les nouvelles preuves d’un fait : une valeur, une plage, une différence, une correction qui laisse le reste inchangé et une signature d’une clé de laboratoire de test. Données de marqueurs fictives.',
    'm.post2.title': 'Une exécution complète sur le réseau de test preprod de Midnight',
    'm.post2.text':
      'Le smart contract a été déployé sur le réseau de test preprod de Midnight et a passé les 26 vérifications de bout en bout, en utilisant 16 de ses 24 opérations avec de vraies preuves.',
    'm.contact.1p': 'Créez un enregistrement aujourd’hui. Écrivez-nous pour l’adapter à votre façon de travailler.',
    'm.nav.demo': 'Créer un enregistrement',
    'm.foot.demo': 'Créer un enregistrement',
    'm.hero.demoLabel': 'Code de preuve en direct',
    'm.demo.label': 'L’utiliser',
    'm.demo.title1': 'Créez un enregistrement',
    'm.demo.title2': 'ou vérifiez-en un.',
    'm.demo.create.text':
      'Une plante, un animal ou un document : scellez-le, gardez votre sauvegarde, puis voyez sa page.',
    'm.demo.privacy': 'Ce que ce site conserve →',
    'm.faq.4link1': 'Ce que ce site conserve →',
    'm.faq.2a':
      'Non. Créer un enregistrement sur ce site et vérifier n’importe quel enregistrement ne demandent ni portefeuille, ni inscription, ni achat. Votre navigateur garde une clé aléatoire qui retrouve vos enregistrements sur notre serveur. Le code de preuve va sur Midnight, un réseau conçu pour la confidentialité. Vous n’avez jamais affaire à lui directement.',
    'm.for.1p':
      'Scellez un enregistrement et associez-y son rapport ADN. Si la plante réapparaît sous un autre nom, un laboratoire peut comparer un nouveau test avec votre rapport. Sur ce site, l’association est conservée avec votre enregistrement mais pas encore datée. VeilCore ne fait pas de tests ADN.',
    'm.for.3p':
      'Envoyez du matériel avec un code laboratoire. Le laboratoire signe un accusé de réception avec sa propre clé, et l’enregistrement montre ainsi une seconde partie. L’accusé est une vraie signature, conservée par le registre de VeilCore, pas sur la chaîne. Des conditions comme l’interdiction de multiplier ne sont qu’un exercice sur ce site.',
    'm.for.6p':
      'On vous envoie un lien. Vous touchez une fois, et la page de votre interlocuteur vérifie sur le réseau que vous contrôlez la clé propre à votre enregistrement. Votre enregistrement a nommé cette clé au moment où il a été scellé : elle ne peut donc pas être remplacée. Cela ne dit rien de qui vous êtes ni de qui a obtenu la plante. Ce site ne peut pas encore le faire.',
    'footer.privacy': 'Politique de confidentialité',
    'title.privacy': 'Politique de confidentialité',
    'm.privacy.label': 'Confidentialité du site',
    'm.privacy.title': 'Ce que ce site conserve.',
    'm.privacy.lede':
      'Cette note porte sur ce site : vos enregistrements, vos accords et redevances, ce qui va sur Midnight, et l’assistant. Les enregistrements que vous scellez ici sont de vrais enregistrements : ils vont dans des lots ancrés automatiquement sur le réseau principal de Midnight.',
    'm.privacy.stored.title': 'Conservé sur notre serveur',
    'm.privacy.stored.text':
      'Vos enregistrements et accords, verrouillés par votre navigateur avant d’être envoyés : le nom de chaque enregistrement, obtenteur, espèce, dates, notes, numéros de référence, parents, les codes de preuve et noms de fichier des photos et rapports de laboratoire que vous ajoutez, conditions et contreparties des accords, la quantité et la note que vous envoyez à un laboratoire, les informations d’échantillon que vous et le laboratoire écrivez (identifiant d’échantillon, numéro de scellé, où et quand il a été prélevé, un témoin, son état à l’arrivée), les noms que vous donnez aux destinataires, et les clés secrètes de chaque enregistrement. Notre serveur les conserve verrouillés, et nous n’avons pas la clé : elle est dans votre navigateur et dans votre fichier de sauvegarde. La clé des informations d’échantillon se trouve aussi dans le code de laboratoire, pour que le laboratoire puisse les ouvrir. Si vous le choisissez, le nom d’un enregistrement voyage aussi dans un lien de vérification que vous créez, après le #. Un navigateur n’envoie pas cette partie quand il ouvre le lien, mais le lien va entier à toute personne à qui vous l’envoyez et à tout site où vous le collez, y compris le formulaire d’un partenaire. Notre serveur peut lire : l’identifiant de chaque enregistrement ; son code de preuve, son lien de clé et son type de profil ; un code fait à partir de son nom, qui ne dit rien du nom sans la clé de votre lien de vérification ; ses liens de correction (quel enregistrement une correction remplace, quels champs elle a modifiés, et quand) ; quand le serveur l’a vu pour la première fois ; combien de fois il a été enregistré, et quand pour la dernière fois ; à peu près sa taille (sa tranche de taille) ; ce que vous choisissez de montrer sur sa page de vérification (son nom, si vous choisissez de le montrer, et si un rapport ADN est enregistré, sous la forme d’un code qui ne dit rien du fichier sans la clé de votre lien de vérification) ; les liens de parenté que vous enregistrez ; et son lot avec son horodatage. Si un accord prévoit une redevance sur la descendance, notre serveur peut lire quel enregistrement il couvre et depuis quand il s’applique, et chacun peut demander si cet enregistrement en porte une : la vérification de lignée en a besoin. Pour un envoi : de quel enregistrement il vient, quel compte de détenteur l’a reçu, quand il a été reçu, et une étiquette à la place du nom du destinataire. Pour les laboratoires : la clé publique de signature et les signatures qu’ils font. Les accusés de réception et les rapports d’un laboratoire sur votre enregistrement sont privés : notre serveur ne les montre qu’à vous, au laboratoire et à la personne qui lui a envoyé l’échantillon, sauf si vous choisissez de les montrer sur votre lien de vérification. Si vous montrez si un rapport ADN est enregistré, votre page de vérification indique aussi, pour chaque accusé de réception, qu’un laboratoire a reçu un échantillon et si ce qui est arrivé correspond à ce qui a été envoyé, sans le nom du laboratoire. La signature d’un laboratoire sur un rapport désigne le rapport lié à votre enregistrement avec une clé que seuls vous et le laboratoire détenez ; une signature faite avant le 17 octobre 2026 désigne le SHA-256 du fichier du rapport, que notre serveur ne montre qu’à vous, au laboratoire et à la personne qui lui a envoyé l’échantillon. Les demandes de prouver la clé d’un enregistrement, avec le nom saisi par le demandeur, pendant 7 jours : notre serveur apprend quelle clé sur la chaîne chaque demande désigne. Les pages de preuve et de vérification n’envoient jamais votre clé de détenteur. Votre clé de détenteur, que votre navigateur envoie à chaque enregistrement pour que le serveur retrouve vos enregistrements ; le serveur n’en garde qu’un condensé à sens unique. Le texte enregistré avant le verrouillage a été supprimé de notre serveur le 18 octobre 2026, et les sauvegardes externes faites avant ne peuvent plus être ouvertes : nous avons détruit leur clé le même jour. Les rapports de laboratoire verrouillés qu’un laboratoire vous envoie : conservés verrouillés, sans la clé, et supprimés après 180 jours. Le serveur est le registre de VeilCore, hébergé chez Railway.',
    'm.privacy.test.title': 'Daté sur le réseau principal de Midnight',
    'm.privacy.test.text':
      'Le code de preuve de votre enregistrement va dans un lot, et le lot est ancré automatiquement sur le réseau principal de Midnight. Ce que vous avez saisi et vos fichiers ne sont jamais envoyés au réseau ; ce qui y va est listé sous « Ce qui va sur Midnight ». Une fois sur le réseau, c’est permanent : personne, pas même nous, ne peut le supprimer.',
    'm.privacy.madeup.title': 'Ce que des inconnus peuvent voir',
    'm.privacy.madeup.text':
      'Le nom d’un enregistrement est conservé verrouillé, comme tout ce que vous saisissez dans un enregistrement, sauf si vous choisissez de l’afficher sur sa page de vérification. Un lien de vérification que vous créez ne contient le nom après le # que si vous l’activez ; les personnes à qui vous l’envoyez le voient alors, ainsi que toute personne à qui elles transmettent le lien. Les informations d’échantillon que vous et un laboratoire écrivez sont aussi conservées verrouillées. Les accusés de réception et les rapports d’un laboratoire sur votre enregistrement sont privés : seuls vous, le laboratoire et la personne qui lui a envoyé l’échantillon les voyez, sauf si vous les montrez sur votre lien de vérification. Si vous montrez si un rapport ADN est enregistré, votre page de vérification indique aussi, pour chaque accusé de réception, qu’un laboratoire a reçu un échantillon et si ce qui est arrivé correspond à ce qui a été envoyé, sans le nom du laboratoire. Vos fichiers ADN ne quittent jamais votre appareil. Les rapports de laboratoire circulent verrouillés.',
    'm.privacy.delete.text':
      'Nous pouvons supprimer ce que notre serveur conserve pour vos enregistrements : écrivez à hunter@veilcore.org en indiquant les identifiants des enregistrements. Le code d’un lot déjà ancré sur Midnight y reste.',
  },
  claimsLive: {
    'm.claims.status':
      'Un second smart contract Midnight, sur le réseau principal de Midnight. Avant le lancement, il a réussi toutes les vérifications de bout en bout, avec des données de marqueurs inventées. Il n’est pas encore sur ce site.',
    'm.stat2.s':
      'Les deux smart contracts sont sur le réseau principal de Midnight. Les enregistrements scellés sur ce site vont dans des lots qui y sont datés.',
  },
  claimsOnSite: {
    'm.claims.status':
      'Un second smart contract Midnight, sur le réseau principal de Midnight. Sur ce site, vous pouvez l’utiliser pour prouver un fait tiré d’un certificat ou d’un résultat de laboratoire scellé avec ses chiffres : qu’un chiffre est au plus ou au moins une limite, ou exactement une valeur, ou qu’un résultat est « non détecté », sans montrer le reste. Utilisez un ordinateur ; les téléphones n’ont pas encore été essayés. Deux autres preuves sont sur ce site et ont été utilisées sur le réseau principal de Midnight, toutes deux sur des chiffres que vous avez saisis : que deux de vos enregistrements diffèrent, et qu’une correction n’a changé que certains chiffres. Un lien qui nomme en plus la signature d’un laboratoire sur les deux enregistrements est construit, pas encore utilisé sur le réseau principal de Midnight.',
  },
  claimsPending: {
    'm.claims.status':
      'Un second smart contract Midnight. Lors des tests avant le lancement, il a réussi toutes les vérifications de bout en bout, avec des données de marqueurs inventées. Il n’est pas encore sur le réseau principal de Midnight, ni sur ce site.',
    'm.stat2.s':
      'Le smart contract principal est sur le réseau principal de Midnight. Les enregistrements scellés sur ce site vont dans des lots qui y sont datés. Le contrat des preuves suivra.',
  },
  keyHolders:
    'Une clé de maintenance peut modifier le fonctionnement du contrat principal de VeilCore sur Midnight. Son détenteur peut ajouter ou remplacer des opérations du contrat, ce qui pourrait lui permettre de prendre le contrôle de l’identité de n’importe quel enregistrement, d’ajouter des licences au nom de n’importe quel émetteur, d’ajouter ou de retirer des obligations et des liens de parenté, ou de désactiver des opérations. Elle ne peut pas antidater les heures de bloc du réseau, et chaque modification est visible sur la chaîne. Elle ne peut ni modifier ni retirer un lot déjà ancré, ni la date qu’il donne à un enregistrement : elle se trouve dans la transaction qui l’a ancré, que personne ne peut modifier. Aujourd’hui, la clé est sur papier, une copie chez chaque fondateur, et une seule copie suffit pour l’utiliser. Le passage à trois clés, dont deux doivent s’accorder, était prévu avant la mise à niveau Ledger 9 de Midnight du 6 novembre 2026 et n’a pas été fait. Le réseau accepte toujours la clé : considérez-la donc comme active. Tout le monde peut vérifier le compteur de modifications du contrat sur un explorateur Midnight, et toute modification l’augmente.',
  policyApproved: ' Chaque utilisation est annoncée publiquement, selon une politique de maintenance écrite.',
  policyProposed: ' Une politique pour son utilisation est proposée, pas encore décidée.',
  claimsNoKey: ' Le contrat des preuves n’a pas de clé de maintenance : personne, pas même nous, ne peut le modifier.',
  keyTitlePlural: 'Qui peut modifier les smart contracts.',
  keyLinkApproved: 'Lire la politique de maintenance →',
  keyLinkProposed: 'Lire la politique proposée →',
  reads: {
    'm.tech.check.p':
      'Recalculer le code de preuve d’un enregistrement ne demande que SHA-256 et la spécification ouverte. Sa preuve d’inclusion relie ce code de preuve à un code de preuve de lot ancré sur Midnight, et la transaction qui l’a ancré donne la date du lot. Le verify.html du dossier de preuve refait ce calcul hors ligne et nomme la transaction et le code de preuve de lot à consulter. La page de vérification consulte elle-même cette transaction sur Midnight. Les enregistrements scellés depuis le 14 octobre nomment leur propre clé ; les vérifier demande donc aussi la section 3.6.1, dans la spécification sur ce site et dans le SDK 0.16.0 et suivants. Rechercher un enregistrement par son identifiant sur ce site passe par notre serveur.',
    'm.live.chain.main': 'Oui.',
    'm.privacy.hosts.text':
      'Ce site est hébergé chez Vercel, qui enregistre les adresses IP et les requêtes. Notre serveur de registre et le service en lecture seule qui relaie les lectures du réseau de cette page fonctionnent chez Railway, qui enregistre les adresses IP et les requêtes. Ce service lit le réseau via Blockfrost ou Demeter (TxPipe), pendant que nous passons du premier au second.',
  },
  notReads: {
    'm.tech.check.p':
      'Recalculer le code de preuve d’un enregistrement ne demande que SHA-256 et la spécification ouverte. Sa preuve d’inclusion relie ce code de preuve à un code de preuve de lot ancré sur Midnight, et la transaction qui l’a ancré donne la date du lot. Le verify.html du dossier de preuve refait ce calcul hors ligne et nomme la transaction et le code de preuve de lot à consulter. La page de vérification lira elle-même Midnight une fois notre relais en lecture seule en service ; d’ici là, elle indique que la date est celle que rapporte notre registre, et vous pouvez consulter la transaction vous-même sur un explorateur Midnight. Les enregistrements scellés depuis le 14 octobre nomment leur propre clé ; les vérifier demande donc aussi la section 3.6.1, dans la spécification sur ce site et dans le SDK 0.16.0 et suivants. Rechercher un enregistrement par son identifiant sur ce site passe par notre serveur.',
  },
  // Licenses switched on: the same facts as en-mainnet.ts LIVE_SWAPS.
  live: {
    'm.hero.status': [
      'Les licences et les accords avec les laboratoires sont encore simulés ici.',
      'Les licences et les accords avec les laboratoires se font aussi ici, entre les navigateurs des deux parties.',
    ],
    'm.get.2b': [
      'Intégré au smart contract sur le réseau principal de Midnight ; simulé sur ce site.',
      'Les licences se font depuis ce site, sur le réseau principal de Midnight. Le titulaire d’une licence peut prouver qu’elle est en vigueur sans la montrer, en répondant à un lien créé sur la page de vérification de l’enregistrement' +
        (LICENSE_PROOF_RUN_ON_MAINNET ? '.' : ' ; cela n’a pas encore été essayé sur le réseau principal.'),
    ],
    'm.demo.lede': [
      'Les licences et les accords avec les laboratoires sont simulés.',
      'Les licences et les accords avec les laboratoires vont aussi sur Midnight.',
    ],
    'm.for.3p': [
      'Des conditions comme l’interdiction de multiplier ne sont qu’un exercice sur ce site.',
      'Des conditions comme l’interdiction de multiplier figurent dans un accord avec le laboratoire, que vous et le laboratoire concluez sur Midnight.',
    ],
  },
  sends: (claimsOnMainnet) => ({
    ...sendsCommon,
    'm.stat2.s': claimsOnMainnet
      ? 'Les deux smart contracts sont sur le réseau principal de Midnight. Les enregistrements scellés sur ce site vont dans des lots qui y sont ancrés automatiquement.'
      : 'Le smart contract principal est sur le réseau principal de Midnight. Les enregistrements scellés sur ce site vont dans des lots qui y sont ancrés automatiquement. Le contrat des preuves suivra.',
  }),
});
