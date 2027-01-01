// French: the privacy policy (privacy-policy/en.ts is the source; docs/i18n-glossary.md for the terms).
// SPDX-License-Identifier: Apache-2.0
import type { PolicyStrings } from './index';

export const policyFr: PolicyStrings = {
  'm.pp.title': 'Politique de confidentialité',
  'm.pp.updated': 'Dernière mise à jour : {date}.',
  'm.pp.lede':
    'Cette politique couvre veilcore.org : le site, le serveur de VeilCore qui conserve les enregistrements (le registre) et le service qui paie pour vous les frais du réseau Midnight (le service de frais). Elle dit ce que nous conservons, ce qui est public, qui d’autre voit quoi, et ce que vous pouvez faire.',

  'm.pp.short.t': 'En bref',
  'm.pp.short.1':
    'Vos fichiers ADN, vos fichiers de rapports de laboratoire et vos photos ne quittent jamais votre appareil. Votre navigateur tire un code de chacun ; le fichier lui-même n’est jamais envoyé.',
  'm.pp.short.2':
    'Ce que vous saisissez dans un enregistrement est verrouillé dans votre navigateur avant d’être envoyé. Notre serveur le conserve verrouillé, et nous n’avons pas la clé.',
  'm.pp.short.code':
    'Cela vaut pour le code du site que nous publions : chaque version est publique, vous pouvez donc vérifier que votre navigateur a bien reçu ce code.',
  'm.pp.short.3':
    'Notre serveur peut lire ce dont il a besoin pour fonctionner : l’identifiant d’un enregistrement, son code de preuve, quand il a été sauvegardé, et ce que vous choisissez de montrer. La liste complète est ci-dessous.',
  'm.pp.short.4':
    'Seuls des codes et ce que vous choisissez de prouver partent sur des réseaux publics (Midnight et, via OpenTimestamps, Bitcoin). Ce que vous avez saisi n’y part que si vous en prouvez un chiffre exactement. Une fois là, personne ne peut le supprimer, nous compris.',
  'm.pp.short.5':
    'Nous ne vendons pas vos données. Pas de publicité, pas de mesure d’audience ni de pistage, pas de cookies.',
  'm.pp.short.6':
    'Vous pouvez télécharger vos enregistrements et les supprimer. Pour tout le reste, écrivez à hunter@veilcore.org.',

  'm.pp.who.t': 'Qui nous sommes',
  'm.pp.who.p':
    'Les fondateurs de VeilCore exploitent ce site, le registre et le service de frais. Écrivez-nous à hunter@veilcore.org.',

  'm.pp.device.t': 'Ce qui reste sur votre appareil',
  'm.pp.col.what': 'Quoi',
  'm.pp.device.col': 'Ce qu’il en advient',
  'm.pp.device.files.t': 'Les rapports ADN, fichiers de rapports de laboratoire et photos que vous ajoutez',
  'm.pp.device.files.p':
    'Votre navigateur lit chacun pour en tirer son code (son SHA-256). Le fichier n’est jamais envoyé.',
  'm.pp.device.vault.t': 'La clé qui verrouille vos enregistrements',
  'm.pp.device.vault.p':
    'Gardée dans votre navigateur et votre fichier de sauvegarde, et jamais envoyée non verrouillée. Si vous activez « Sauvegardé chez VeilCore », elle va dans une copie verrouillée que seule votre clé d’accès ou votre feuille de récupération ouvre.',
  'm.pp.device.recordkeys.t': 'Les clés secrètes de chaque enregistrement',
  'm.pp.device.recordkeys.p':
    'Gardées dans votre navigateur et votre fichier de sauvegarde. Une copie verrouillée part avec l’enregistrement sur notre serveur, pour que votre sauvegarde les ramène.',
  'm.pp.device.labkey.t': 'La clé de signature privée d’un laboratoire',
  'm.pp.device.labkey.p':
    'Gardée dans le navigateur du laboratoire et son fichier de sauvegarde. Seule la clé publique nous est envoyée non verrouillée. Avec « Sauvegardé chez VeilCore » activé, la clé privée va aussi dans votre copie verrouillée.',
  'm.pp.device.deviceonly.t':
    'Un document ou l’enregistrement d’une plante que vous gardez sur cet appareil uniquement',
  'm.pp.device.deviceonly.p':
    'Rien de ce que vous y saisissez ne nous est envoyé, verrouillé ou non. Nous recevons son identifiant, son code de preuve et sa liaison de clé, pour qu’il puisse être daté. Avec « Sauvegardé chez VeilCore » activé, son identifiant et ses clés, pas ce que vous avez saisi, vont aussi dans votre copie verrouillée. Nous ne pouvons pas vous le rendre : gardez le fichier de sauvegarde que l’application vous demande d’enregistrer.',
  'm.pp.device.scan.t': 'La caméra, quand vous scannez un code',
  'm.pp.device.scan.p':
    'L’image est lue dans la page puis jetée. Seul le texte lu va dans le champ où vous avez scanné, et de là seulement là où ce champ va déjà.',
  'm.pp.device.labels.t': 'Les étiquettes QR que vous imprimez',
  'm.pp.device.labels.p':
    'Dessinées sur votre appareil et imprimées par votre navigateur. Une étiquette porte l’identifiant et le code de preuve de l’enregistrement, et son nom seulement si vous le cochez.',
  'm.pp.device.sheet.t': 'Le code de votre feuille de récupération',
  'm.pp.device.sheet.p':
    'Créé sur votre appareil et imprimé depuis celui-ci. Il ne nous est jamais envoyé, et n’est pas gardé sur l’appareil.',
  'm.pp.device.passkey.t': 'La page de vérification des clés d’accès',
  'm.pp.device.passkey.p': 'Teste votre clé d’accès dans votre navigateur. Rien n’est envoyé.',
  'm.pp.device.import.t': 'Un tableur que vous importez',
  'm.pp.device.import.p':
    'Lu dans votre navigateur et jamais téléversé. Pour chaque ligne, seuls les détails que vous choisissez sont enregistrés, verrouillés, comme pour tout enregistrement. Votre navigateur garde les lignes de votre dernière importation (chaque colonne, le nom du fichier et le résultat de chaque ligne) jusqu’à ce que vous choisissiez votre prochain fichier ou appuyiez sur « La retirer » ou « Importer un autre fichier ». Si vous choisissez de retenir les colonnes d’un tableau, il garde aussi leurs noms, laquelle est laquelle, la ligne où elles se trouvent et les valeurs par défaut choisies là (obtenteur, espèce, système d’identification et ordre des dates), jusqu’à ce que vous appuyiez sur « Oublier », pour 20 tableaux au plus (le moins récemment utilisé part en premier). Ni l’un ni l’autre ne nous est envoyé.',
  'm.pp.device.ask.t': '« Demander », l’aide de l’application',
  'm.pp.device.ask.p':
    'Fonctionne sur votre appareil. Ce que vous lui écrivez n’est pas envoyé. Seul Enregistrer envoie, ou l’approbation d’une tâche « Faites-le pour moi », qui enregistre, envoie des relevés ou date alors exactement ce que vous avez approuvé. Une tâche est gardée sur votre appareil uniquement, et supprimée 7 jours après sa fin.',

  'm.pp.browser.t': 'Ce que garde votre navigateur',
  'm.pp.browser.p1':
    'Le site garde ceci dans le stockage de votre navigateur sur cet appareil. Certains éléments sont secrets, et d’autres sont ce que vous avez saisi, gardé non verrouillé. Quiconque peut lire le stockage de ce navigateur pourrait les lire ou s’en servir, et l’effacer les fait disparaître, sauf s’ils sont dans votre fichier de sauvegarde.',
  'm.pp.browser.records.t': 'Vos enregistrements et leurs secrets',
  'm.pp.browser.records.p':
    'Un enregistrement pas encore terminé (et un par enregistrement pour son étape suivante), les enregistrements en attente de sauvegarde ou de vérification, les enregistrements gardés sur cet appareil uniquement, les tâches « Faites-le pour moi », et les lignes de votre dernière importation de tableur et les colonnes que vous avez choisi de retenir. Ils sont gardés tels quels, non verrouillés : quiconque peut lire le stockage de ce navigateur peut les lire. Un enregistrement dont la correction n’a pas eu de réponse claire attend ici jusqu’à ce que notre serveur soit de nouveau joint. Recommencer le supprime, comme tout le reste de l’ancien ensemble. Retirer VeilCore de cet appareil, dans les Réglages, supprime tout ce qui est listé ici. Les secrets : votre clé de détenteur (la clé qui retrouve vos enregistrements sur notre serveur), la clé qui verrouille vos enregistrements, les clés secrètes de chaque enregistrement et la clé de signature d’un laboratoire. Votre fichier de sauvegarde contient ces clés et vos enregistrements. Les enregistrements en attente de sauvegarde partent verrouillés vers notre serveur, avec votre clé de détenteur, comme toute sauvegarde. Là où le navigateur peut envoyer tout seul (Chrome), il garde aussi les enregistrements qui attendent leur date, avec votre clé de détenteur, jusqu’au retour du réseau. Avec « Sauvegardé chez VeilCore » activé, il garde en plus deux clés tirées de votre clé de compte, que la page peut utiliser sans pouvoir les extraire.',
  'm.pp.browser.deals.t': 'Licences et accords',
  'm.pp.browser.deals.p':
    'Les licences que vous détenez, avec le secret de chacune, les clés des accords de licence que vous accordez, les messages d’accord signés mais pas encore remis (verrouillés ; après 30 jours, retirés la prochaine fois que VeilCore est ouvert), les droits d’un prêteur avec leurs secrets, et les clés de prestataires de paiement que vous avez nommées. Les secrets : les secrets des licences, les clés des accords et les secrets d’un prêteur. Votre fichier de sauvegarde les contient. Les droits d’un prêteur sont gardés tels qu’ils ont été écrits, non verrouillés. Les messages d’accord partent verrouillés vers notre serveur. Les clés de prestataires que vous nommez ne sont jamais envoyées.',
  'm.pp.browser.moving.t': 'Ce que vous recevez ou envoyez',
  'm.pp.browser.moving.p':
    'Les codes de laboratoire que vous avez faits ou reçus, un code en cours de réception, jusqu’à ce que son enregistrement soit sauvegardé, avec ce que l’expéditeur a envoyé avec lui, les noms donnés aux destinataires, les clés d’envoi et les numéros d’échantillon qui attendent que leur enregistrement soit sauvegardé, les rapports de laboratoire que vous avez ouverts, les demandes que vous avez faites pour prouver la clé d’un enregistrement (pendant 7 jours), une demande envoyée par le site d’un partenaire (dans cet onglet, jusqu’à une heure), et les horodatages de clé ou datations de rapports de laboratoire pas encore terminés. Les secrets : les codes et les clés d’envoi. Les noms des destinataires, les numéros d’échantillon et les mots de l’expéditeur arrivés avec un code sont gardés non verrouillés. Votre fichier de sauvegarde contient les codes de laboratoire que vous avez faits, les envois reçus par un laboratoire et un code encore en cours de réception. Recommencer supprime un code encore en cours de réception, et le demande d’abord si aucune sauvegarde vérifiée ne le contient. Les noms des destinataires, les clés d’envoi et les numéros d’échantillon partent vers notre serveur dans la copie verrouillée de l’enregistrement.',
  'm.pp.browser.settings.t': 'Réglages et marques « déjà vu »',
  'm.pp.browser.settings.p':
    'Votre langue et votre rôle, vos choix, les avis que vous avez fermés, quels enregistrements viennent d’une sauvegarde ou ont été retirés de ce navigateur, ce que contient une sauvegarde vérifiée, un ticket aléatoire pour le service de frais, et des marques de courte durée qui empêchent deux onglets de faire la même chose. Aucune ne contient de clé ni ce que vous avez saisi. Le ticket va au service de frais, et l’identifiant de la copie sauvegardée va à notre serveur quand la copie est sauvegardée ou vérifiée.',
  'm.pp.browser.caches.t': 'Caches de fichiers publics',
  'm.pp.browser.caches.p':
    'Une copie du code de ce site, pour qu’il s’ouvre sans réseau, et les fichiers publics dont votre navigateur a besoin pour faire une preuve pour Midnight, téléchargés une fois depuis ce site. Aucune de vos données.',
  'm.pp.browser.p2':
    'Pas de cookies. Pour tout retirer, effacez les données de ce site dans les réglages de votre navigateur. Enregistrez d’abord votre sauvegarde : sans elle, vous ne pourrez plus retrouver ni ouvrir vos enregistrements. Ce qui n’est pas dans votre sauvegarde, comme un enregistrement pas terminé, est perdu pour de bon. Le nom de chaque élément stocké figure dans « Détails techniques », à la fin.',

  'm.pp.server.t': 'Ce que conserve notre serveur',
  'm.pp.server.p':
    'Notre serveur est le registre de VeilCore, hébergé chez Railway. « Verrouillé » veut dire que votre navigateur l’a verrouillé avant de l’envoyer, et que nous n’avons pas la clé.',
  'm.pp.col.read': 'Pouvons-nous le lire ?',
  'm.pp.col.keep': 'Combien de temps',
  'm.pp.server.records.t':
    'Vos enregistrements et accords : le nom, l’obtenteur ou l’éleveur, l’espèce, les dates, les notes, les numéros de référence et les parents de chaque enregistrement, les codes et noms de fichier des photos et rapports de laboratoire que vous ajoutez, les conditions des accords et l’autre partie, les noms que vous donnez aux destinataires, et les clés secrètes de chaque enregistrement',
  'm.pp.server.records.read': 'Non. Verrouillé.',
  'm.pp.server.records.keep': 'Jusqu’à ce que vous le supprimiez, ou nous le demandiez',
  'm.pp.server.facts.t':
    'Sur chaque enregistrement : son identifiant, son code de preuve, sa liaison de clé et son type ; un code tiré de son nom, qui ne dit rien du nom sans la clé de votre lien de vérification ; ses liens de correction ; quand notre serveur l’a vu pour la première fois ; combien de fois il a été enregistré, et la dernière fois ; sa taille approximative ; les liens de parenté que vous déclarez ; son lot et ses horodatages',
  'm.pp.server.facts.read':
    'Oui. Toute personne ayant l’identifiant de l’enregistrement voit son code de preuve, quand notre serveur l’a vu pour la première fois, ses liens de correction, son lot et ses horodatages, et s’il a des signatures de laboratoire.',
  'm.pp.server.facts.keep': 'Tant que l’enregistrement existe',
  'm.pp.server.shown.t':
    'Ce que vous choisissez de montrer sur la page de vérification d’un enregistrement, comme son nom, la signature d’un laboratoire, ou si un rapport ADN est enregistré (sous forme de code)',
  'm.pp.server.shown.read': 'Oui. Toute personne ayant l’identifiant de l’enregistrement le voit.',
  'm.pp.server.shown.keep': 'Jusqu’à ce que vous le désactiviez ou supprimiez l’enregistrement',
  'm.pp.server.holder.t': 'Votre clé de détenteur, que votre navigateur envoie chaque fois que vous enregistrez',
  'm.pp.server.holder.read': 'Nous n’en gardons qu’un condensé à sens unique.',
  'm.pp.server.holder.keep':
    'Tant que vos enregistrements existent, puis à côté de chaque enregistrement supprimé et de chaque code de preuve que vous avez détenu',
  'm.pp.server.keychange.t':
    'Changer les serrures (Réglages, « Changer les serrures ») : vos enregistrements et accords verrouillés à nouveau avec la nouvelle clé pendant qu’ils attendent d’être déplacés ; pour chaque changement, une copie de tout ce qu’il a déplacé, tel que c’était : vos enregistrements et accords (verrouillés), avec l’identifiant, le code de preuve, les dates, les choix de partage et les mentions de licence de chaque enregistrement ; vos envois et obligations de redevances ; vos identifiants de facturation, votre formule et vos décomptes ; et ce qui est gardé des enregistrements que vous avez supprimés (identifiant, code de preuve, date) et des accords que vous avez supprimés (identifiant, date) ; les horodatages demandés pour vos enregistrements, et nos décomptes, ainsi que le décompte des fichiers envoyés par un laboratoire, passent à la nouvelle clé mais ne sont pas copiés ; si nous annulons un changement fait par quelqu’un d’autre avec votre ancien fichier de sauvegarde, ce que sa clé détenait ; si nous défaisons une annulation faite par erreur, une copie de ce que l’ancienne clé détenait alors, et une nouvelle copie du changement ; les identifiants des enregistrements et accords qu’une annulation ou un retour en arrière a mis de côté, pour que personne d’autre ne les utilise entre-temps ; nos traces de chaque annulation, retour en arrière et blocage (les condensés à sens unique des clés, les heures et nos notes) ; et un journal qui relie le condensé à sens unique de chaque ancienne clé de détenteur à la nouvelle, avec les heures et nos notes sur chaque annulation (qui l’a demandée, par sa fonction, et comment nous avons vérifié) et, pour un enregistrement que nous avons remis en place ou clôturé, son identifiant',
  'm.pp.server.keychange.read':
    'Les enregistrements et accords restent verrouillés. Nous pouvons lire le journal, et les parties de la copie qui n’ont jamais été verrouillées : identifiants, codes de preuve, dates, choix de partage, mentions de licence, envois, obligations, identifiants de facturation et formule, et demandes d’horodatage.',
  'm.pp.server.keychange.keep':
    'En attente de déplacement : 7 jours. La copie de chaque changement : 14 jours, pour qu’un changement fait par quelqu’un d’autre puisse être annulé, et plus longtemps seulement tant qu’une annulation demandée pendant ce délai attend (3 jours au plus). Un enregistrement que vous supprimez pendant ces 14 jours y reste jusqu’à leur fin : sa copie verrouillée et ses parties non verrouillées (identifiant, code de preuve, dates, choix de partage). Ce qu’une annulation ou un retour en arrière a pris, et les identifiants mis de côté : 30 jours. La nouvelle copie que fait un retour en arrière : 14 jours, comme pour tout changement. Nos traces des annulations, retours en arrière et blocages : pour toujours, comme le journal. Une copie qui n’a pas pu être remise (parce que quelque chose d’autre a pris sa place) : gardée jusqu’à ce que nous la remettions en place ou la clôturions, et nous sommes alertés ; une fois clôturée, 30 jours de plus, puis supprimée. Tant qu’elle est gardée, son identifiant lui reste réservé ; une fois clôturée, l’identifiant est libre, donc l’enregistrement est refait comme un nouvel enregistrement avec un nouvel identifiant. Le journal : pour toujours, car il montre quelle clé détenait vos enregistrements et quand ; il est dans nos sauvegardes.',
  'm.pp.server.copy.t':
    '« Sauvegardé chez VeilCore » : une copie verrouillée de ce que contient votre fichier de sauvegarde, sauf les enregistrements eux-mêmes et un code encore en cours de réception (vos clés, les codes de laboratoire, et les clés de licences et d’accords), et une clé verrouillée pour chaque accès (une clé d’accès ou une feuille de récupération)',
  'm.pp.server.copy.read':
    'Non. Verrouillé. Nous voyons quels accès ouvrent quelle copie et de quel type est chacun, la taille approximative de la copie, et quand elle est enregistrée ou vérifiée. On ne nous dit pas de qui vient la copie, mais l’heure et l’adresse d’un enregistrement pourraient nous laisser deviner à quels enregistrements elle correspond.',
  'm.pp.server.copy.keep': 'Jusqu’à ce que vous choisissiez « Arrêter la sauvegarde chez VeilCore »',
  'm.pp.server.delivery.t':
    'Codes de laboratoire (envois) : de quel enregistrement vient un envoi, quel compte l’a reçu et quand, et une étiquette à la place du nom du destinataire. La quantité, la note et les données d’échantillon (identifiant d’échantillon, numéro de scellé, où et quand il a été prélevé, un témoin, comment il est arrivé) sont verrouillées avec une clé qui voyage dans le code de laboratoire.',
  'm.pp.server.delivery.read': 'En partie. Les détails sont verrouillés.',
  'm.pp.server.delivery.keep': 'Pas de durée fixée',
  'm.pp.server.labs.t':
    'Laboratoires : la clé publique d’un laboratoire, le nom, le rôle et le site qu’il indique, nos notes sur la vérification de son nom, et les signatures qu’il fait. Les accusés de réception et rapports d’un laboratoire sur votre enregistrement ne sont montrés qu’à vous, au laboratoire et à la personne qui lui a envoyé l’échantillon, sauf si vous choisissez de les montrer.',
  'm.pp.server.labs.read': 'Oui',
  'm.pp.server.labs.keep': 'Pas de durée fixée',
  'm.pp.server.results.t': 'Les rapports de laboratoire qu’un laboratoire vous envoie',
  'm.pp.server.results.read': 'Non. Verrouillés avec la clé de votre enregistrement.',
  'm.pp.server.results.keep':
    'Supprimés 180 jours après leur arrivée. Chaque copie dans nos sauvegardes est retirée 181 jours après sa création.',
  'm.pp.server.prove.t':
    'Les demandes de prouver la clé d’un enregistrement : le nom saisi par la personne qui demande, et les réponses. Notre serveur apprend quelle clé on-chain chaque demande nomme.',
  'm.pp.server.prove.read': 'Oui, ainsi que toute personne ayant le lien de la demande',
  'm.pp.server.prove.keep': 'Supprimées après 7 jours',
  'm.pp.server.invites.t':
    'Les invitations de licence : le libellé que vous donnez à l’autre partie, l’enregistrement concerné, et les codes et identifiants de transaction qu’échangent les deux navigateurs',
  'm.pp.server.invites.read': 'Oui, ainsi que toute personne ayant le lien de l’invitation',
  'm.pp.server.invites.keep': 'Supprimées après 30 jours',
  'm.pp.server.deals.t':
    'Les messages d’un accord de licence : les conditions, les relevés de redevances et leurs réponses, « J’ai payé », « Reçu », et les coordonnées de paiement et de l’entreprise',
  'm.pp.server.deals.read':
    'Non. Verrouillés avec une clé que seules les deux parties partagent. Nous voyons à quelle licence ils appartiennent, combien il y en a et quand chacun est arrivé.',
  'm.pp.server.deals.keep':
    'Jusqu’à ce qu’une partie nous demande de les supprimer. Un accord sans message est supprimé après 7 jours.',
  'm.pp.server.notices.t':
    'Les lignes de licence sur la page de vérification d’un enregistrement (un relevé en retard, un avis de manquement, révoquée), et la réponse de l’autre partie (son type et sa date)',
  'm.pp.server.notices.read': 'Oui. Toute personne ayant l’identifiant de l’enregistrement les voit.',
  'm.pp.server.notices.keep':
    'Jusqu’au retrait de la ligne ou à la suppression de l’enregistrement. Les réponses restent conservées.',
  'm.pp.server.obligations.t':
    'Une redevance sur la descendance : quel enregistrement elle couvre et depuis quand elle s’applique. Tout le monde peut demander si un enregistrement en porte une.',
  'm.pp.server.obligations.read': 'Oui',
  'm.pp.server.obligations.keep': 'Tant que la licence existe',
  'm.pp.server.receipts.t':
    'Le reçu d’un prestataire de paiement pour un relevé de redevances : le montant, la devise, le compte payé, sa référence et la date',
  'm.pp.server.receipts.read':
    'Oui, par toute personne ayant le code du relevé, que seules les deux parties et leur prestataire ont.',
  'm.pp.server.receipts.keep': 'Pas de durée fixée',
  'm.pp.server.batches.t':
    'Les lots : le code de preuve de chaque enregistrement, la preuve qu’il est dans son lot, le code du lot, où il a été ancré, son horodatage Bitcoin et ses jetons d’horodatage',
  'm.pp.server.batches.read': 'Oui',
  'm.pp.server.batches.keep': 'Conservés : ce sont eux qui rendent les anciens enregistrements vérifiables',
  'm.pp.server.logs':
    'Notre registre ne tient aucun journal des requêtes et ne note pas qui a consulté une page de vérification. Pour limiter les abus, il compte les requêtes par adresse réseau en mémoire seulement ; les comptes disparaissent à son redémarrage. Pour plafonner les demandes d’horodatage, il garde aussi, pendant un jour, quand chaque clé de détenteur en a demandé un. Le service de frais ne journalise que des compteurs et des résultats, jamais ce qui a été envoyé. Nos hébergeurs tiennent leurs propres journaux de requêtes (ci-dessous).',
  'm.pp.server.purge':
    'Le texte enregistré avant que les enregistrements soient verrouillés a été retiré de notre serveur le 18 octobre 2026, et les sauvegardes faites avant ne peuvent plus être ouvertes : nous avons détruit leur clé le jour même.',
  'm.pp.server.backup':
    'Sauvegardes : une fois par jour, les données de notre registre et les fichiers verrouillés des rapports de laboratoire sont chiffrés avec une clé que notre serveur n’a jamais, et stockés chez Backblaze B2. Le stockage est réglé pour bloquer chaque copie 30 jours, si bien que personne ne peut la supprimer avant, et pour retirer chaque copie 181 jours après sa création. Un enregistrement que vous supprimez reste dans les sauvegardes faites avant pendant 181 jours au plus, puis il en disparaît aussi.',
  'm.pp.server.deletions':
    'Si nous devons un jour restaurer notre base de données à partir d’une sauvegarde, nous supprimons de nouveau ce que vous avez supprimé après sa création (enregistrements, licences et les autres éléments que vous pouvez supprimer), et nous cessons de nouveau de partager ce que vous avez cessé de partager. Pour cela, nous gardons pendant 30 jours l’identifiant de chaque élément supprimé, jamais son contenu, et nous l’envoyons verrouillé à notre stockage de sauvegardes, où il est retiré après 181 jours. Cela ne couvre que les suppressions et les choix de partage : les autres modifications faites après une sauvegarde sont perdues lors d’une restauration.',

  'm.pp.chain.t': 'Ce qui est public, pour toujours',
  'm.pp.chain.p1':
    'Midnight et Bitcoin sont des réseaux publics. Ce qui y part ne peut être modifié ni retiré par personne, nous compris, et tout le monde peut le lire. Ce que vous avez saisi et vos fichiers n’y vont jamais, sauf un chiffre que vous choisissez de prouver exactement (ci-dessous). Ce qui y va :',
  'm.pp.chain.1':
    'le code de chaque lot d’enregistrements (un code qui représente tous les enregistrements du lot), sur Midnight et, via OpenTimestamps, sur Bitcoin ;',
  'm.pp.chain.2': 'la clé propre d’un enregistrement et son horodatage, quand vous datez l’enregistrement ;',
  'm.pp.chain.3': 'un code tiré d’un rapport ADN, quand vous datez son appariement ;',
  'm.pp.chain.4':
    'quels enregistrements sont liés comme parent et descendant, une fois que les deux détenteurs le confirment ;',
  'm.pp.chain.5':
    'qu’un enregistrement porte une licence, une obligation ou le droit d’un prêteur, et quand cela a changé ;',
  'm.pp.chain.6': 'la clé publique d’un laboratoire, quand il y signe un certificat ;',
  'm.pp.chain.7':
    'ce que vous choisissez de prouver sur un chiffre : le seuil et son sens ou, si vous le prouvez exactement, le chiffre lui-même. Un résultat de filiation prouve seulement que ses conflits et ses SNP comparés respectent les seuils de l’ICAR ; aucun génotype ni aucun décompte n’est publié.',
  'm.pp.chain.p2':
    'Notre service de frais ancre chaque lot. Pour les autres étapes, l’application montre d’abord un reçu qui liste exactement ce que l’étape rend public, et votre navigateur l’envoie par notre service de frais, qui paie les frais. Un code ou une clé seuls ne disent rien de vous, mais toute personne à qui vous donnez un lien de vérification peut suivre ce qui arrive à cet enregistrement sur le réseau à partir de là.',

  'm.pp.ts.t': 'Horodatages, et vérification sur Bitcoin',
  'm.pp.ts.p1':
    'Quand notre serveur reçoit le code de preuve d’un enregistrement, il demande à un ou plusieurs services d’horodatage (des services indépendants, certains tenus par une seule personne) un jeton d’horodatage dessus, et sur chaque lot. Chaque service reçoit un code tiré du code de preuve et l’heure de la demande, et peut en garder un journal. Comme les codes de preuve figurent sur les pages de vérification, un service pourrait rapprocher son journal d’un lien de vérification. Toute personne ayant un lien de vérification peut lire, à la seconde, quand notre serveur a reçu le code de preuve de cet enregistrement. Pour un enregistrement scellé sans réseau, c’est le moment où votre appareil a retrouvé du réseau.',
  'm.pp.ts.p2':
    'La page de vérification d’un enregistrement peut vérifier elle-même son horodatage Bitcoin. C’est seulement quand vous appuyez sur « Vérifier sur Bitcoin » que votre navigateur demande des en-têtes de bloc à deux explorateurs de blocs, mempool.space et blockstream.info. Ils voient votre adresse IP, qu’un lot VeilCore est vérifié, et quel bloc ; pas l’enregistrement. Un dossier de preuves fait de même seulement si vous cochez « Inclure les en-têtes de bloc Bitcoin ».',

  'm.pp.others.t': 'Qui d’autre traite des données',
  'm.pp.others.p': 'Ces services travaillent pour nous, ou ce sont les réseaux publics que nous utilisons.',
  'm.pp.col.service': 'Service',
  'm.pp.col.does': 'Ce qu’il fait',
  'm.pp.col.gets': 'Ce qu’il reçoit',
  'm.pp.others.vercel.n': 'Vercel',
  'm.pp.others.vercel.does': 'Héberge ce site et keys.veilcore.org, ses fichiers de preuve',
  'm.pp.others.vercel.gets':
    'Votre adresse IP et les pages et fichiers que vous chargez, y compris l’adresse d’une page de vérification, qui porte l’identifiant et le code de preuve de l’enregistrement. Vercel tient des journaux de requêtes.',
  'm.pp.others.railway.n': 'Railway',
  'm.pp.others.railway.does':
    'Fait tourner notre registre, le service de frais et le relais par lequel votre navigateur lit Midnight',
  'm.pp.others.railway.gets':
    'Votre adresse IP et vos requêtes à ces services (vérifier un enregistrement donne son identifiant), et les données stockées du registre. Railway tient des journaux de requêtes, avec votre adresse IP.',
  'm.pp.others.blockfrost.n': 'Blockfrost ou Demeter (TxPipe)',
  'm.pp.others.blockfrost.does':
    'Relie notre service de frais et notre relais à Midnight. Nous passons du premier au second.',
  'm.pp.others.blockfrost.gets':
    'Les transactions que le service de frais envoie, et les questions du relais (ce que l’application et les pages de vérification consultent sur Midnight). Elles viennent de notre service, pas de votre navigateur.',
  'm.pp.others.midnight.n': 'Le réseau Midnight',
  'm.pp.others.midnight.does': 'Date les lots, et inscrit ce que votre navigateur envoie',
  'm.pp.others.midnight.gets': 'Des transactions publiques (ci-dessus)',
  'm.pp.others.ots.n': 'Les calendriers OpenTimestamps',
  'm.pp.others.ots.does': 'Horodatent les codes des lots sur Bitcoin',
  'm.pp.others.ots.gets': 'Les codes des lots, depuis notre registre',
  'm.pp.others.tsa.n': 'Des services d’horodatage, comme FreeTSA et DigiCert',
  'm.pp.others.tsa.does': 'Horodatent chaque code de preuve et chaque lot',
  'm.pp.others.tsa.gets': 'Un code tiré de chacun, et l’heure de la demande, depuis notre registre',
  'm.pp.others.explorers.n': 'Des explorateurs de blocs Bitcoin : mempool.space et blockstream.info',
  'm.pp.others.explorers.does':
    'Vérifient les horodatages Bitcoin : notre registre les interroge pour chaque lot, votre navigateur seulement quand vous le demandez',
  'm.pp.others.explorers.gets':
    'Quel bloc. Depuis votre navigateur, aussi votre adresse IP et le fait qu’un lot VeilCore est vérifié.',
  'm.pp.others.backblaze.n': 'Backblaze B2',
  'm.pp.others.backblaze.does': 'Stocke nos sauvegardes',
  'm.pp.others.backblaze.gets': 'Des fichiers chiffrés qu’il ne peut pas ouvrir',
  'm.pp.others.google.n': 'Google (messagerie)',
  'm.pp.others.google.does': 'Gère les e-mails envoyés à hunter@veilcore.org et depuis cette adresse',
  'm.pp.others.google.gets':
    'Les messages que vous nous envoyez, avec votre adresse e-mail. Rien du site ni du registre.',
  'm.pp.others.labsite.n': 'Le site d’un laboratoire',
  'm.pp.others.labsite.does':
    'Si un laboratoire indique son site, notre registre vérifie chaque jour qu’il affiche la clé du laboratoire',
  'm.pp.others.labsite.gets': 'Une requête de notre registre. Rien sur vous.',
  'm.pp.others.passkey.n':
    'Votre fournisseur de clés d’accès, comme le trousseau iCloud ou le Gestionnaire de mots de passe de Google',
  'm.pp.others.passkey.does':
    'Garde la clé d’accès que vous utilisez avec « Sauvegardé chez VeilCore », selon ses propres conditions',
  'm.pp.others.passkey.gets': 'Que vous avez une clé d’accès pour veilcore.org. Nous ne recevons jamais la clé.',
  'm.pp.others.links':
    'Des pages d’ici renvoient vers d’autres sites, comme des explorateurs Midnight, GitHub et les documents que nous citons. En ouvrir un, c’est entre vous et ce site.',

  'm.pp.dont.t': 'Ce que nous ne faisons pas',
  'm.pp.dont.1': 'Nous ne vendons ni ne louons vos données, et ne les partageons pas à des fins publicitaires.',
  'm.pp.dont.2':
    'Pas de publicité, pas de mesure d’audience, pas de pixels de pistage, pas de scripts ni de polices de tiers, et pas de cookies.',
  'm.pp.dont.3': 'VeilCore ne se porte garant d’aucun enregistrement, obtenteur, éleveur ou laboratoire.',

  'm.pp.pay.t': 'Paiements',
  'm.pp.pay.p':
    'Ce site ne prend aucun paiement, et VeilCore ne détient ni ne déplace jamais d’argent. Les redevances sont payées entre les deux parties, ou par un prestataire de paiement qu’elles choisissent (son reçu figure ci-dessus). Avant qu’une fonction de paiement soit activée ici, nous mettrons cette page à jour.',

  'm.pp.rights.t': 'Ce que vous pouvez faire',
  'm.pp.rights.see.t': 'Voir et télécharger',
  'm.pp.rights.see.p':
    'Sur votre page d’enregistrements, sous « Plus » : « Exporter tous les enregistrements » télécharge ce que ce navigateur détient, et « Télécharger vos enregistrements et accords depuis VeilCore » télécharge vos enregistrements, licences et choix de partage tels que notre serveur les conserve. Ce téléchargement laisse de côté les envois et leurs données d’échantillon, les rapports et signatures de laboratoire, les redevances sur la descendance, les invitations de licence, les messages d’accords, les demandes de preuve et les horodatages de chaque enregistrement ; ouvrez les envois et les rapports de laboratoire depuis l’envoi dans l’application. Vos clés sont dans votre fichier de sauvegarde (Réglages, « Télécharger une copie »). Pour tout le reste, écrivez-nous.',
  'm.pp.rights.delete.t': 'Supprimer',
  'm.pp.rights.delete.p':
    '« Supprimer cet enregistrement », sur la page d’un enregistrement, retire définitivement de notre serveur ses détails, sa copie verrouillée et tout ce que vous avez montré. Un enregistrement gardé uniquement sur cet appareil a à la place « Supprimer de cet appareil » : cela le retire de cet appareil, et nous gardons l’identifiant, le code de preuve et la liaison de clé qu’il a envoyés. « Arrêter la sauvegarde chez VeilCore », dans les Réglages, supprime votre copie sauvegardée et tous ses accès. Pour tout le reste, comme les messages d’accords, les envois ou tout à la fois, écrivez à hunter@veilcore.org avec les identifiants. Si vous avez changé les serrures au cours des 14 derniers jours, une copie verrouillée d’un enregistrement supprimé reste dans la copie de ce changement jusqu’à la fin des 14 jours.',
  'm.pp.rights.keep.t': 'Ce qui ne peut pas être supprimé',
  'm.pp.rights.keep.p':
    'Tout ce qui est sur Midnight ou Bitcoin. Après la suppression d’un enregistrement, notre serveur garde son identifiant, son code de preuve, le moment de la suppression et un condensé à sens unique de votre clé de détenteur, pour que ses liens de vérification puissent dire que son détenteur l’a supprimé et que personne ne puisse le réutiliser. Après la suppression d’un accord, il garde pour toujours son identifiant, le moment de la suppression et ce condensé, pour que personne ne puisse réutiliser l’identifiant. Il garde aussi, pour toujours, chaque code de preuve qu’une clé de détenteur a détenu, avec ce condensé et la date à partir de laquelle il a été détenu. Les liens de parenté et obligations déjà inscrits restent, tout comme les signatures qu’un laboratoire a déjà faites. Les sauvegardes chiffrées faites avant la suppression gardent leur copie pendant 181 jours au plus, puis elle en disparaît aussi. Les copies que d’autres ont déjà, comme un lien de vérification que vous avez envoyé, restent chez eux. Le lien de vérification d’un document contient lui-même les détails de l’enregistrement : il continue donc de les montrer, avec la date de l’enregistrement s’il en avait une, après que vous avez supprimé l’enregistrement. Le journal des changements de serrures reste aussi.',
  'm.pp.rights.fix.t': 'Corriger',
  'm.pp.rights.fix.p':
    'Un enregistrement scellé ne peut pas changer. Pour en corriger un, vous scellez un nouvel enregistrement qui renvoie à l’ancien.',
  'm.pp.rights.ask.t': 'Nous demander',
  'm.pp.rights.ask.p':
    'Écrivez à hunter@veilcore.org pour savoir ce que nous conservons sur vous, ou pour le faire supprimer ou corriger. Indiquez les identifiants des enregistrements concernés : notre serveur retrouve les enregistrements par leur identifiant ou votre clé de détenteur, pas par votre nom.',

  'm.pp.ar.t': 'Si vous êtes en Argentine',
  'm.pp.ar.who':
    'La loi argentine de protection des données personnelles (loi 25.326) s’applique aux données personnelles que nous détenons sur vous. Les responsables de ces données sont Hunter Roberts et Makoto Steiner, fondateurs de VeilCore, qui exploitent ce site, le registre et le service de frais. Écrivez-nous à hunter@veilcore.org.',
  'm.pp.ar.what':
    'Ces données sont décrites plus haut : ce que notre serveur peut lire sur vos enregistrements, un condensé à sens unique de votre clé de détenteur, votre adresse IP dans les journaux de requêtes de nos hébergeurs, et votre adresse e-mail si vous nous écrivez. Ce que vous saisissez dans un enregistrement nous parvient chiffré, et nous n’avons pas la clé. Nous n’utilisons ces données que pour faire fonctionner VeilCore : dater vos enregistrements, les conserver, montrer ce que vous choisissez de montrer et limiter les abus. Les fournir dépend de vous, mais sans elles nous ne pouvons pas dater un enregistrement. Si ce que vous fournissez est inexact, l’enregistrement daté l’est aussi ; vous le corrigez en en scellant un nouveau.',
  'm.pp.ar.health':
    'Ne mettez dans VeilCore ni données de patients (noms, numéros d’identité, diagnostics, traitements) ni autres données de santé. VeilCore n’est pas fait pour cela.',
  'm.pp.ar.abroad':
    'Vos données sont traitées hors d’Argentine. Railway (notre registre, le service de frais et le relais) et Backblaze B2 (nos sauvegardes) les stockent aux États-Unis. Vercel (ce site) est aussi une entreprise des États-Unis, tout comme DigiCert, l’une des autorités d’horodatage. Si vous nous écrivez, votre message est conservé par Google, notre fournisseur de messagerie, également une entreprise des États-Unis. Les autres services du tableau ci-dessus peuvent aussi se trouver hors d’Argentine.',
  'm.pp.ar.basis':
    'L’AAIP, l’autorité argentine de protection des données, ne compte pas les États-Unis parmi les pays offrant une protection adéquate. Pour ce que vous scellez, recevez ou importez, et pour les licences, les réponses aux demandes de preuve, les envois à un laboratoire et la copie que vous enregistrez chez VeilCore, la base est votre consentement, que vous donnez expressément à cette étape : une ligne près de son bouton le dit. Si vous n’êtes pas d’accord, ne franchissez pas cette étape. Les avis de redevances d’une licence sont ensuite publiés d’eux-mêmes par sa page, dans le cadre de cette licence. Deux étapes envoient des données sans ligne près de leur bouton. Un laboratoire qui enregistre sa clé de signature envoie son nom et son accréditation, publics dès lors pour que chacun puisse vérifier ses signatures. « Choisissez ce que voit un inconnu » envoie les parties d’un enregistrement que vous choisissez, pour que son lien de vérification puisse les montrer. Vous franchissez chaque étape vous-même, pour ce seul but (loi 25.326, art. 5, al. 2, d), et ce qu’elle envoie est conservé par les mêmes hébergeurs aux États-Unis. Comme tout site web, celui-ci voit votre adresse IP quand vous l’ouvrez. Vercel, une société américaine, sert ce site depuis des serveurs situés dans plusieurs régions, et Railway héberge notre registre aux États-Unis. Tous deux la conservent dans leurs journaux de requêtes. Cela se produit avant que vous ne scelliez quoi que ce soit, donc la ligne de consentement ne le couvre pas. Les hébergeurs conservent ces journaux pour vous livrer la page, et nous ne les utilisons pour rien d’autre. Notre registre et notre sponsor comptent seulement en mémoire les requêtes par adresse, pour limiter les abus. Nous n’avons pas d’accord de clauses types avec ces hébergeurs pour ces journaux. Une organisation en Argentine responsable de données qu’elle conserve dans VeilCore peut nous demander de signer les clauses types approuvées par la Rés. AAIP 188/2026 (module responsable du traitement à sous-traitant). Nous les signons sur demande, après examen.',
  'm.pp.ar.rights':
    'Vous pouvez nous demander l’accès à vos données personnelles, ainsi que leur rectification ou leur suppression (loi 25.326, art. 14 et 16). Écrivez à hunter@veilcore.org avec les identifiants de vos enregistrements. Nous répondons à une demande d’accès sous 10 jours calendaires, et à une demande de rectification ou de suppression sous 5 jours ouvrables. L’accès est gratuit. Un enregistrement scellé se corrige en en scellant un nouveau, et ce qui est sur Midnight ou Bitcoin ne peut pas être supprimé (voir plus haut). Ce qui figure déjà dans nos sauvegardes chiffrées faites avant votre demande y reste pendant 181 jours au plus, jusqu’à leur suppression (voir plus haut).',
  'm.pp.ar.legend':
    'Le droit argentin (Rés. AAIP 14/2018) exige l’avis ci-dessous, en espagnol. Il indique que l’Agence d’accès à l’information publique (AAIP), qui contrôle l’application de la loi 25.326, traite les plaintes de toute personne dont les droits sur ses données personnelles ont été violés.',

  'm.pp.changes.t': 'Modifications de cette politique',
  'm.pp.changes.p': 'Nous publierons ici toute modification, avec sa date, avant qu’elle ne s’applique.',

  'm.pp.tech.t': 'Détails techniques',
  'm.pp.tech.storage':
    'Stockage du navigateur, par groupe : chaque nom que le site utilise sur veilcore.org. Local Storage, sauf mention contraire.',
  'm.pp.tech.storage.records':
    'Vos enregistrements et leurs secrets : veilcore.holder.v1 (clé de détenteur), veilcore.vault.v1 (la clé qui verrouille vos enregistrements), veilcore.vault.made.v1 (quand cette clé a été faite), veilcore.handover.v1 (un changement de serrures en cours : les anciennes et les nouvelles clés, jusqu’à ce qu’il soit terminé), veilcore.record-keys.v1 (clés des enregistrements), veilcore.attester.v1 (la clé de signature d’un laboratoire), veilcore.log-draft.v1 et veilcore.log-draft.v1.next.<record> (un enregistrement pas terminé, et un pour l’étape suivante d’un enregistrement), veilcore.device-only.v1 (enregistrements gardés sur cet appareil uniquement), veilcore.outbox.v1 (enregistrements en attente d’envoi), veilcore.proof-underway.v1.<claim> (une preuve que cet appareil est en train de calculer : pendant le calcul, quel type de preuve, sur quels enregistrements, l’adresse du contrat des preuves et quand elle a commencé ; une fois en cours d’envoi, aussi sa transaction, quand elle a été envoyée, sa durée de validité et ce qu’il faut garder si elle arrive ; supprimé quand elle se termine ; si la page a été fermée pendant le calcul, gardé jusqu’à ce que vous fermiez l’avis correspondant ; un jour au plus), veilcore.outbox-unconfirmed.v1 (un envoi dont l’arrivée sur Midnight n’a pas pu être confirmée : sa transaction, quand il a été envoyé, sa durée de validité, les enregistrements ou licences qu’il concernait et ce qu’il faut garder s’il est arrivé ; supprimé dès que Midnight montre qu’il est arrivé ou ne peut plus arriver, sauf s’il est arrivé après que cette page a cessé d’attendre, ou si Midnight n’a pas pu être vérifié pendant un jour : il reste alors jusqu’à ce que vous fermiez l’avis correspondant ; gardé une semaine au plus), veilcore.stamps.v1 (les preuves d’inclusion de vos enregistrements et les fichiers Bitcoin et de l’autorité d’horodatage qui vérifient leurs dates ; données publiques, gardées pour vos sauvegardes), veilcore.unsure.v1 (un enregistrement dont la correction n’a pas eu de réponse claire, jusqu’à vérification ; Recommencer le supprime), veilcore.link-not-made.v1 (les identifiants des enregistrements dont VeilCore n’a pas enregistré le lien de partage, jusqu’à ce qu’un lien soit enregistré ou l’enregistrement supprimé), veilcore.bulk-import.job.v1 (les lignes de votre dernière importation), veilcore.import-layouts.v1 (colonnes que vous avez choisi de retenir), veilcore.fill-layouts.v1 (quand vous remplissez un lot de culture ou de récolte à partir d’un fichier : quelle colonne remplit quelle case, l’unité de poids et la façon dont le fichier écrit les nombres, si la question vous a été posée ; seulement les noms des colonnes, rien des lignes), veilcore.bulk-import.v1 (quelle ligne importée est devenue quel enregistrement). IndexedDB : veilcore-offline (enregistrements en attente de leur date, avec la clé de détenteur), veilcore.account.v1 (les deux clés tirées de votre clé de compte), veilcore.ask.job.v1 (les tâches de « Demander »). Une ancienne version du site a pu laisser veilcore.records.v1 ou veilcore.licenses.v1 ; plus rien ne les lit, et effacer les données de ce site les retire.',
  'm.pp.tech.storage.deals':
    'Licences et accords : veilcore.held-licenses.v1 (licences que vous détenez, avec leurs secrets), veilcore.issuer-deals.v1 (clés des accords de licence), veilcore.issuer-revoked.v1 (licences que vous avez révoquées, pour qu’elles ne soient jamais émises à nouveau), veilcore.deal-outbox.v1.<deal> (messages d’un accord pas encore remis, verrouillés ; après 30 jours, retirés la prochaine fois que VeilCore est ouvert), veilcore.lender.v1 (les droits d’un prêteur), veilcore.partnerKeys.v1 (clés de prestataires de paiement que vous avez nommées).',
  'm.pp.tech.storage.moving':
    'Réception et envoi : veilcore.lab-deliveries.v1, veilcore.sent-codes.v1 et veilcore.opened-results.v1 (codes de laboratoire et rapports ouverts), veilcore.receiving.v1, veilcore.receiving-claims.v1 et veilcore.receiving-refused.v1 (un code en cours de réception), veilcore.outbox-names.v1, veilcore.outbox-offer-keys.v1 et veilcore.outbox-sample-numbers.v1 (noms de destinataires, clés d’envoi et numéros d’échantillon qui attendent leur enregistrement), veilcore.prove-asks.v1 et veilcore.verifier-challenges.lasting.v1 (demandes de preuve, 7 jours), veilcore.key-stamp-retry.v1 (horodatages de clé à réessayer), veilcore.lab-report-dating.v1 (un rapport de laboratoire en cours de datation). Session Storage, cet onglet seulement : veilcore.verifier-challenges.v1 (le défi d’une demande de preuve, 24 heures), veilcore:intake (la demande du site d’un partenaire, 1 heure), veilcore:link-fragment:<page> (le code à la fin d’un lien d’invitation à une licence ou de demande de preuve, gardé ici plutôt que dans l’adresse), veilcore.stamp-reload (l’enregistrement dont la page ouverte par « Recharger et réessayer » doit retenter l’horodatage de la clé, et l’heure à laquelle le bouton a été pressé ; lu une seule fois, valable 2 minutes).',
  'm.pp.tech.storage.settings':
    'Réglages et marques : veilcore.lang et veilcore.role.v1 (réglages), veilcore.units.v1 (les dernières unités choisies pour une surface ou un poids), veilcore.bulk-import.stamps-on.v1 et veilcore.bulk-import.stamps.v1 (horodatages de clé des importations), veilcore.sponsor-ticket.v1 (un ticket aléatoire pour le service de frais, pas votre clé de détenteur), veilcore.midnight-reach.v1 (si la datation sur Midnight était en pause lors du dernier coup d’œil, et quand : partagé par les onglets de ce site pour demander au plus une fois par minute), veilcore.account-copy.v1 (l’état de la copie sauvegardée), veilcore.account.device.v1 (l’identifiant aléatoire de cet appareil dans cette copie), veilcore.account.last-passkey.v1 et veilcore:passkey-copy (l’identifiant de la dernière clé d’accès utilisée, pas la clé), veilcore.rev.v1 (la version la plus récente vue de chaque enregistrement), veilcore.records.arrived.v1, veilcore.record-keys.forgotten.v1, veilcore.record-keys.forgotten-at.v1 et veilcore.record-keys.restored.v1 (identifiants d’enregistrements venus d’une sauvegarde, retirés ou rétablis), veilcore.attester.backed-up.v1, veilcore.attester.backed-up.copy.v1, veilcore.issuer-deals-backed-up.v1, veilcore.issuer-deals-backed-up.copy.v1, veilcore.lab-deliveries-backed-up.v1, veilcore.lab-deliveries-backed-up.copy.v1, veilcore.device-only-backup.v1 et veilcore.receiving-backed-up.v1 (ce que contient une sauvegarde vérifiée), veilcore.invite-unsure.v1.<license> (une invitation sans réponse claire), veilcore.record-watch.seen.v1, veilcore.ask.seen.v1, veilcore.draft-notice-closed.v1, veilcore.install-card.v1, veilcore.lab-visibility-seen.v2, veilcore.log-kind.v1, veilcore.note.old-links.v1, veilcore.stamp-pressed.v1, veilcore.pack.made.v1 (un dossier pour une autorité a déjà été préparé ici), veilcore.account.keep-safe-shown.v1 et veilcore.account.sheet-reminder.v1 (avis vus ou fermés), veilcore.lock.<task> (un onglet à la fois, 30 secondes). Session Storage : veilcore.record-watch.v1 (ce qu’a trouvé le dernier coup d’œil au réseau), veilcore.homescreen.fresh, veilcore.in-app-notice.closed (un avis fermé dans cet onglet), veilcore:backup-return (la page où revenir après une sauvegarde), veilcore:wipe et veilcore:wipe-done (Recommencer ou Retirer VeilCore de cet appareil, pendant que la page se recharge, et si tout a été supprimé).',
  'm.pp.tech.storage.caches':
    'Cache Storage : veilcore-shell-<release> et veilcore-offline-meta (le code de ce site), veilcore-zk-<contract> et veilcore-zk-claims-<contract> (fichiers de preuve publics, venant de keys.veilcore.org, chacun vérifié octet par octet).',
  'm.pp.tech.locking':
    'Verrouillage. Votre navigateur verrouille les enregistrements avec AES-GCM avant de les envoyer ; ceux qu’il garde ici (pas terminés, en attente de sauvegarde ou gardés sur cet appareil uniquement) sont stockés non verrouillés. Votre clé de détenteur est conservée sous la forme h1: suivi de son SHA-256. La copie sauvegardée est en AES-256-GCM, complétée jusqu’à la tranche de taille suivante, et notre serveur ne garde que le SHA-256 des jetons qui la lisent ou la modifient. Les rapports de laboratoire sont chiffrés avec age pour la clé de votre enregistrement.',
  'm.pp.tech.network':
    'Connexions. La politique de sécurité de ce site ne laisse une page se connecter qu’à veilcore.org lui-même, à keys.veilcore.org (où sont les fichiers de preuve), à notre registre, à notre service de frais et relais, à mempool.space et à blockstream.info. Seul ce site peut demander la caméra, et votre navigateur vous le demande d’abord ; le micro et la localisation sont coupés.',
  'm.pp.tech.logs':
    'Journaux. Le registre n’a pas de journal des requêtes, et son test test/no-request-logging.test.mjs échoue si on en ajoute un ; sa console montre les messages de démarrage et d’erreur. Ses limites comptent les requêtes par bloc d’adresses (une adresse IPv4, ou un /64 ou /48 IPv6) en mémoire. Le service de frais compte par bloc d’adresses (/24 ou /48) et par ticket en mémoire, oublie une adresse quand sa fenêtre est passée, et écrit une ligne par événement avec seulement des compteurs et des résultats.',
  'm.pp.tech.backups':
    'Sauvegardes. Chaque jour, la base de données du registre est compressée, chiffrée avec age pour la clé publique de l’opérateur et envoyée dans un bucket Backblaze B2 sous un nouveau nom à chaque fois ; les fichiers verrouillés des rapports de laboratoire partent aussi. Le bucket bloque chaque copie pendant 30 jours (Object Lock) et la retire 181 jours après l’envoi (sa règle de cycle de vie masque un fichier après 180 jours et le supprime 1 jour plus tard).',
};
