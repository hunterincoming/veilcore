// L’app des enregistrements en français : une demande de preuve (../en/request.ts).
// Brouillon : assisté par machine. À faire relire par un locuteur natif avant publication (docs/translations/README.md).
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const request = {
  'app.req.status.notYet': 'Construit, pas encore exécuté sur le réseau principal de Midnight.',
  'app.req.status.ran': 'Ceci a été exécuté sur le réseau principal de Midnight.',
  'app.req.wayIn.claim':
    'Vous voulez une preuve de ce type avec votre propre seuil et votre variété ? Demander une preuve →',

  'app.req.title': 'Demander une preuve',
  'app.req.intro':
    'Vous choisissez la comparaison et le seuil, et vous envoyez la demande au détenteur de la plante ou du lot de semences. Il peut prouver exactement ce que vous avez demandé, ou refuser. Il ne peut pas changer vos conditions.',
  'app.req.f.route': 'Que demander',
  'app.req.route.similarity': 'Similarité avec une variété enregistrée, d’après un résultat signé par un laboratoire',
  'app.req.route.identity':
    'Correspondance d’identité avec une variété enregistrée, d’après un résultat signé par un laboratoire',
  'app.req.route.distinct': 'Deux enregistrements saisis par le détenteur sont différents (sans laboratoire)',
  'app.req.f.op': 'Dans quel sens',
  'app.req.op.atMost': 'au plus',
  'app.req.op.atLeast': 'au moins',
  'app.req.f.percent': 'Pourcentage',
  'app.req.f.percentHelp': 'Jusqu’à deux décimales, par exemple 90 ou 94,5.',
  'app.req.f.variety': 'Numéro d’enregistrement ou de certificat de la variété',
  'app.req.f.varietyHelp': 'Chiffres seulement, tel que le formulaire du laboratoire l’enregistre.',
  'app.req.f.panel': 'Panel de marqueurs',
  'app.req.panel.1': 'BARCSoySNP6K (soja)',
  'app.req.panel.2': 'le jeu de SNP de maïs des lignes directrices de l’ISF',
  'app.req.panel.3': 'le jeu d’identité soja à 56 SNP de l’INASE',
  'app.req.panel.0': 'un autre panel, nommé dans le rapport du laboratoire',
  'app.req.f.form': 'Formulaire des deux enregistrements',
  'app.req.f.k':
    'Ce formulaire fixe combien de chiffres doivent différer : au moins {k}. Ni vous ni le détenteur ne pouvez le changer.',
  'app.req.f.against': 'Code de preuve de l’enregistrement auquel comparer',
  'app.req.f.againstHelp': 'C’est vous qui le choisissez. Le détenteur doit aussi détenir cet enregistrement.',
  'app.req.f.record': 'Code de preuve de l’enregistrement du détenteur (facultatif)',
  'app.req.f.recordHelp': 'Laissez vide pour que le détenteur choisisse l’un de ses enregistrements sur ce formulaire.',
  'app.req.f.distinctNote':
    'Le détenteur a saisi ces chiffres lui-même, donc deux enregistrements peuvent toujours être rendus différents. Utilisez ceci pour voir qu’un enregistrement n’est pas une copie re-datée de celui que vous avez choisi. Pour comparer des variétés, demandez plutôt un résultat signé par un laboratoire.',
  'app.req.f.by': 'Votre nom',
  'app.req.f.byHelp':
    'Montré au détenteur et sur la preuve comme votre propre déclaration. VeilCore ne le vérifie pas.',
  'app.req.f.org': 'Votre organisation (facultatif)',
  'app.req.who': '{by}, {org}',
  'app.req.preview': 'Vous demandez : {terms}',
  'app.req.privacy':
    'La demande est gardée sur cet appareil seulement. Seul son code de preuve va au registre de VeilCore, pour être daté sur Midnight. Son texte ne voyage que dans le lien que vous envoyez.',
  'app.req.seal': 'Sceller et dater cette demande',
  'app.req.sealing': 'Scellement…',
  'app.req.sealedTitle': 'Demande de preuve',
  'app.req.bad.by': 'Écrivez votre nom sur une ligne.',
  'app.req.bad.org': 'Écrivez votre organisation sur une ligne.',
  'app.req.bad.bound':
    'Écrivez un pourcentage entre 0 et 100 qui dise quelque chose : pas « au plus 100 » ni « au moins 0 ».',
  'app.req.bad.variety': 'Écrivez le numéro d’enregistrement en chiffres seulement.',
  'app.req.bad.against': 'Collez le code de preuve de l’enregistrement : 64 caractères, 0–9 et a–f.',
  'app.req.bad.record':
    'Collez un code de preuve de 64 caractères, différent de celui auquel comparer, ou laissez vide.',
  'app.req.bad.link': 'Cette demande ne peut pas être lue.',
  'app.req.made.title': 'Demande scellée',
  'app.req.made.linkLabel': 'Lien de la demande',
  'app.req.made.copy': 'Copier le lien',
  'app.req.made.copied': 'Lien copié.',
  'app.req.made.qr': 'Le détenteur peut scanner ce code pour ouvrir la demande.',
  'app.req.made.qrLabel': 'Code QR du lien de la demande',
  'app.req.made.another': 'Demander une autre preuve',
  'app.req.mine.title': 'Vos demandes sur cet appareil',
  'app.req.mine.record': 'Son enregistrement',

  'app.req.terms.similarity':
    'Prouvez qu’un laboratoire a signé un résultat montrant que votre plante est similaire à {op} {pct} % à la variété enregistrée {variety}, sur le panel de marqueurs {panel}.',
  'app.req.terms.identity':
    'Prouvez qu’un laboratoire a signé un résultat montrant une correspondance de {op} {pct} % entre votre lot de semences ou votre plante et la variété enregistrée {variety}, sur le panel de marqueurs {panel}.',
  'app.req.terms.distinct':
    'Prouvez que l’un de vos enregistrements « {form} » diffère de l’enregistrement {against} par au moins {k} des chiffres que le formulaire compare.',
  'app.req.terms.distinctRecord':
    'Prouvez que votre enregistrement « {form} » {record} diffère de l’enregistrement {against} par au moins {k} des chiffres que le formulaire compare.',

  'app.req.ans.title': 'Une demande de preuve',
  'app.req.ans.bad': 'Ce lien de demande ne peut pas être lu. Redemandez-le à l’expéditeur.',
  'app.req.ans.asks': 'Ce qui est demandé',
  'app.req.ans.from': 'De {who}, selon ses propres mots. VeilCore ne vérifie pas qui c’est.',
  'app.req.ans.fixed': 'Vous pouvez prouver exactement ceci, ou refuser. Vous ne pouvez pas le changer.',
  'app.req.ans.dateTitle': 'La date de la demande',
  'app.req.ans.waitDate':
    'Cette demande n’a pas encore de date vérifiée sur Midnight. Vous pourrez répondre dès qu’elle en aura une, pour que votre preuve vienne après. Rouvrez le lien plus tard.',
  'app.req.ans.noneLab':
    'Aucun de vos enregistrements n’est un résultat « {form} » signé par un laboratoire pour la variété {variety} sur ce panel, avec sa signature sur Midnight. Rien ne peut être prouvé.',
  'app.req.ans.notMet':
    'Votre résultat de laboratoire ne répond pas à cette demande, il ne peut donc pas être prouvé. Rien n’est envoyé, et le demandeur n’en est pas informé.',
  'app.req.ans.againstMissing':
    'L’enregistrement à comparer qu’ils ont nommé n’est pas sur cet appareil. Seul quelqu’un qui détient les deux enregistrements peut prouver ceci.',
  'app.req.ans.noneMine': 'Vous n’avez pas d’autre enregistrement « {form} » à comparer.',
  'app.req.ans.pick': 'Lequel de vos enregistrements répond',
  'app.req.ans.record': 'Votre enregistrement',
  'app.req.ans.publicLab':
    'Ceci publie sur Midnight : que le résultat du laboratoire est {op} {pct} %, le numéro d’enregistrement {variety} et le panel. Il devient public sur Midnight, pour tout le monde, que cet enregistrement a été comparé à la variété {variety}. Vos autres chiffres restent privés.',
  'app.req.ans.publicDistinct':
    'Ceci publie sur Midnight : les codes des deux enregistrements, et qu’ils diffèrent par au moins {k} chiffres. Pas lesquels, ni de combien.',
  'app.req.ans.notReady': 'Aucune preuve ne peut être envoyée depuis ce site pour l’instant. Rien n’est envoyé.',
  'app.req.ans.prove': 'Prouver exactement ceci',
  'app.req.ans.proving': 'Preuve {n} sur {total}…',
  'app.req.ans.decline': 'Refuser',
  'app.req.ans.declined':
    'Refusée. Rien n’a été prouvé ni envoyé. Prévenez vous-même le demandeur si vous le souhaitez.',
  'app.req.ans.done': 'Prouvé sur Midnight. Renvoyez ce lien au demandeur.',
  'app.req.ans.linkLabel': 'Lien de réponse',
  'app.req.ans.copy': 'Copier le lien de réponse',
  'app.req.ans.linkNotReady': 'Le lien de réponse ne peut pas être créé pour l’instant. Réessayez dans une minute.',

  'app.req.check.title': 'Une preuve comparée à une demande',
  'app.req.check.v.ok':
    'Prouvé, et cela correspond aux conditions de cette demande. La demande a été datée en premier. Vérifié dans votre navigateur.',
  'app.req.check.v.mismatch': 'Ceci ne répond pas à la demande : ce qui a été prouvé n’est pas ce qui était demandé.',
  'app.req.check.v.failed': 'Pas prouvé : Midnight ne montre pas ce que dit ce lien.',
  'app.req.check.v.after': 'Ceci ne répond pas à la demande : la demande a été datée après la preuve.',
  'app.req.check.v.requestDate': 'La date de la demande n’a pas pu être confirmée sur Midnight.',
  'app.req.check.v.lab':
    'Ceci ne répond pas à la demande : la signature du laboratoire sur l’enregistrement n’a pas pu être confirmée.',
  'app.req.check.v.labWho':
    'Non présenté comme le résultat d’un laboratoire : le laboratoire a retiré cette signature, ou plusieurs laboratoires revendiquent la clé. Lisez les chiffres comme ceux du détenteur.',
  'app.req.check.v.checking': 'Vérification sur Midnight…',
  'app.req.check.v.unreadable':
    'Tout n’a pas pu être lu sur Midnight pour l’instant. Rien d’anormal n’a été trouvé. Réessayez plus tard.',
  'app.req.check.v.undated':
    'Les preuves sont confirmées, mais la date de la demande n’est pas encore confirmée sur Midnight, donc leur ordre ne peut pas être vérifié.',
  'app.req.check.lead.similarity':
    'L’enregistrement {record}, un résultat signé par un laboratoire, montre que la plante testée est similaire à {op} {pct} % à la variété enregistrée {variety}, sur le panel de marqueurs {panel}.',
  'app.req.check.lead.identity':
    'L’enregistrement {record}, un résultat signé par un laboratoire, montre une correspondance de {op} {pct} % entre le lot de semences ou la plante testés et la variété enregistrée {variety}, sur le panel de marqueurs {panel}.',
  'app.req.check.lead.distinct':
    'L’enregistrement « {form} » {record} du détenteur diffère de l’enregistrement {against}, celui que nomme la demande, par au moins {k} des chiffres que le formulaire compare.',
  'app.req.check.asked': 'Une demande nommant {who} a été datée le {d1}. Cette preuve a été faite le {d2}.',
  'app.req.check.why.lab':
    'Un examinateur ou un licencié peut s’appuyer sur la comparaison d’un laboratoire, à son propre seuil, sans que personne ne remette de marqueurs.',
  'app.req.check.why.distinct':
    'Le demandeur a choisi l’enregistrement auquel comparer, donc le détenteur n’a pas pu en choisir un facile.',
  'app.req.check.checks': 'Ce qui a été vérifié',
  'app.req.check.c.match': 'Chaque valeur publiée par la preuve est celle que la demande exige.',
  'app.req.check.c.matchNo': 'Ce que la preuve a publié n’est pas ce que la demande exige. {why}',
  'app.req.check.c.order':
    'La demande a été datée sur Midnight au bloc {b1}, avant chaque preuve (la première au bloc {b2}).',
  'app.req.check.c.orderNo':
    'La demande a été datée au bloc {b1}, mais une preuve a été faite au bloc {b2}, avant ou en même temps.',
  'app.req.check.c.orderWait':
    'L’ordre ne peut pas être vérifié avant que la date de la demande et chaque preuve aient été lues sur Midnight.',
  'app.req.check.c.claims': 'Les {n} preuves sont confirmées sur Midnight.',
  'app.req.check.c.claimsNo': 'Une preuve n’a pas été confirmée sur Midnight : {reason}',
  'app.req.check.c.claimsWait': 'Lecture des preuves sur Midnight…',
  'app.req.check.c.lab': 'La clé {key} a signé les chiffres d’exactement l’enregistrement de ces preuves.',
  'app.req.check.c.labNo': 'La signature du laboratoire n’a pas été confirmée : {reason}',
  'app.req.check.c.labWait': 'Lecture de la signature du laboratoire sur Midnight…',
  'app.req.why.route': 'C’est une autre sorte de preuve.',
  'app.req.why.oneRecord': 'Ses preuves ne portent pas toutes sur un même enregistrement.',
  'app.req.why.form': 'Elle porte sur un autre formulaire.',
  'app.req.why.bound': 'Elle a prouvé un autre seuil.',
  'app.req.why.variety': 'Elle nomme une autre variété.',
  'app.req.why.panel': 'Elle nomme un autre panel.',
  'app.req.why.noLab': 'Elle ne nomme aucune signature de laboratoire.',
  'app.req.why.against': 'Elle compare à un autre enregistrement.',
  'app.req.why.record': 'Elle porte sur un autre enregistrement du détenteur.',
  'app.req.check.who.title': 'Qui a demandé',
  'app.req.check.who.text': 'Selon ses propres mots : {who}. VeilCore ne vérifie pas qui c’est.',
  'app.req.check.request': 'La demande',
  'app.req.check.txs': 'Transactions sur Midnight',
  'app.req.check.tx.at': '{tx} (bloc {block})',
  'app.req.check.tx.request': 'Demande datée (ancrage du lot)',
  'app.req.check.tx.claim': 'Preuve {n}',
  'app.req.check.tx.two': 'Preuve sur deux enregistrements',
  'app.req.check.tx.lab': 'Signature du laboratoire',
  'app.req.check.tx.record': 'Enregistrement sur lequel portent les preuves',
  'app.req.check.summary': 'Enregistrer un résumé d’une page à imprimer',
  'app.req.check.summaryHelp':
    'Pour un avocat ou un examinateur : ce qui est prouvé, ce qui ne l’est pas, les transactions, et comment le vérifier sans VeilCore.',

  'app.req.gaps.title': 'Ce que cela ne montre pas',
  'app.req.gap.notInProof':
    'La demande n’est pas dans la preuve. Elle y est liée par des valeurs identiques et par l’ordre des dates. La même preuve correspond aussi à toute autre demande aux mêmes conditions datée avant elle ; ce qu’elle prouve reste vrai.',
  'app.req.gap.who': 'Qui a fait la demande est sa propre déclaration. VeilCore ne le vérifie pas.',
  'app.req.gap.public':
    'Prouver le numéro d’enregistrement rend public sur Midnight, pour tout le monde, que cet enregistrement a été comparé à cette variété.',
  'app.req.gap.labKey':
    'À qui est la clé du laboratoire : tant qu’il n’existe pas de liste publiée de clés de laboratoire, « un laboratoire » signifie cette clé, qui dit appartenir à ce laboratoire.',
  'app.req.gap.sample':
    'Que l’échantillon vient de cette plante : c’est la parole de l’expéditeur, sauf si un enregistrement de garde montre davantage.',
  'app.req.gap.labKnows': 'Le laboratoire connaît les chiffres et pourrait prouver des choses à leur sujet lui-même.',
  'app.req.gap.holds':
    'Le demandeur ne peut choisir que parmi les références que le détenteur possède : un résultat de laboratoire pour cette variété, ou un enregistrement que le détenteur détient aussi.',
  'app.req.gap.decision': 'C’est une mesure, pas une décision. L’office d’examen décide.',
  'app.req.gap.typed':
    'Le détenteur a saisi les chiffres des deux enregistrements, donc deux enregistrements peuvent toujours être rendus différents. Cela ne montre pas que l’un ou l’autre jeu de chiffres est vrai.',
  'app.req.gap.k':
    'Le formulaire fixe combien de chiffres doivent différer (au moins {k}). Le demandeur ne peut pas le fixer.',

  'app.req.sum.title': 'Preuve comparée à une demande : résumé',
  'app.req.sum.made':
    'Enregistré depuis la page de vérification sur {site}, sur {network}, dans ce navigateur le {date}. C’est une impression de ce que cette page a trouvé ; il ne vérifie rien à l’ouverture.',
  'app.req.sum.proved': 'Ce qui est prouvé',
  'app.req.sum.verifyTitle': 'Comment le vérifier sans VeilCore',
  'app.req.sum.v1':
    'Lisez chaque transaction ci-dessus depuis n’importe quel indexeur Midnight. Chacune doit être un seul appel au contrat de preuves {contract} de VeilCore : proveRange ou proveValue pour une preuve sur un chiffre, proveAttested pour la signature du laboratoire, proveDistinct pour deux enregistrements.',
  'app.req.sum.v2':
    'Chaque preuve doit nommer l’engagement d’enregistrement {record}, la signature du laboratoire le même, et les valeurs publiées doivent être celles que la demande exige.',
  'app.req.sum.v3':
    'Le code de preuve de la demande {code} est calculé à partir de ses champs scellés ci-dessous (spécification VeilCore, section 3.6.1). Son ancrage de lot doit être dans un bloc antérieur à chaque preuve.',
  'app.req.sum.v4': 'La spécification est publique sur veilcore.org/docs/spec.',
  'app.req.sum.fields': 'Les champs scellés de la demande',
  'app.req.check.v.labUnnamed':
    'Prouvé, et cela correspond aux conditions de cette demande, mais aucun laboratoire n’est lié à la clé qui a signé les chiffres. Lisez-les comme ceux du détenteur.',
  'app.req.check.replay':
    'Cette preuve n’est pas liée à cette seule demande : elle correspondrait à toute demande aux mêmes conditions datée avant elle.',
  'app.req.check.lead.similarityKey':
    'L’enregistrement {record}, un résultat signé par {signer}, montre que la plante testée est similaire à {op} {pct} % à la variété enregistrée {variety}, sur le panel de marqueurs {panel}.',
  'app.req.check.lead.identityKey':
    'L’enregistrement {record}, un résultat signé par {signer}, montre une correspondance de {op} {pct} % entre le lot de semences ou la plante testés et la variété enregistrée {variety}, sur le panel de marqueurs {panel}.',
  'app.req.check.mine': 'Cette demande a été scellée sur cet appareil.',
  'app.req.check.notMine':
    'Cette demande n’a pas été scellée sur cet appareil. Si vous avez fait la demande, comparez le code de preuve ci-dessous à celui de votre demande avant de vous y fier.',
  'app.req.gap.pick':
    'Le détenteur peut avoir plusieurs résultats et répondre avec celui qui passe. L’absence de réponse peut signifier un résultat insuffisant, un refus, ou aucun résultat.',
  'app.req.ans.confirmExact':
    'Oui, publier le numéro d’enregistrement {variety} et le panel eux-mêmes, sur Midnight, pour de bon.',
  'app.req.ans.optIn': 'Cet enregistrement est gardé sur cet appareil seulement. Oui, prouver à partir de lui.',
  'app.req.ans.narrow':
    'Chaque demande à laquelle vous répondez publie une borne de plus sur ce même enregistrement. Plusieurs demandes à des seuils différents peuvent cerner le chiffre.',
  'app.req.made.next':
    'Étape suivante : envoyez ce lien au détenteur et gardez-le ; il contient toute la demande. Le détenteur peut répondre dès que la demande a sa date sur Midnight, pour que la preuve vienne après.',
  'app.req.made.codeHelp': 'Quand une réponse revient, sa page de vérification montre ce code de preuve. Comparez-les.',
  'app.req.sum.practice': 'Ceci est un réseau de test : données d’exercice, pas de vraies dates.',
  'app.req.sum.notProved': 'Rien n’est listé ici comme prouvé, car toutes les vérifications n’ont pas réussi.',
  'app.req.signer.unbound': 'la clé {key}, à laquelle aucun laboratoire n’est lié',
  'app.req.check.v.labNotVerified':
    'Prouvé, et cela correspond aux conditions de cette demande, mais la clé qui a signé les chiffres n’est pas vérifiée comme celle d’un laboratoire. N’importe qui peut créer une clé avec n’importe quel nom.',
  'app.req.check.v.labWebsite':
    'Prouvé, et cela correspond aux conditions de cette demande. La clé qui a signé les chiffres figure sur un site web, elle n’est pas vérifiée auprès d’une liste publique. Lisez ci-dessous.',
  'app.req.ans.route':
    'Cela part de ce navigateur vers Midnight par le service de frais de VeilCore, qui voit ce qui est publié et votre adresse réseau. Ensuite, ce navigateur enregistre de nouveau votre enregistrement dans le registre de VeilCore, verrouillé, avec ces preuves notées à l’intérieur ; VeilCore n’a pas la clé. Un enregistrement gardé sur cet appareil seulement n’est pas envoyé.',
  'app.req.gap.labKeyListing':
    'À qui est la clé du laboratoire : l’opérateur de VeilCore a rapproché le nom de cette clé d’une liste publique de licences ou d’accréditations. Cela lie la clé à un laboratoire listé. Cela ne montre pas quel échantillon le laboratoire a testé, ni rien sur la qualité de son travail.',
} satisfies Partial<AppTranslation>;
