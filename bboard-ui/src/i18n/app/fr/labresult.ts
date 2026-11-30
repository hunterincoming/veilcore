// The record app in French: lab results, version 2 (../en/labresult.ts). DRAFT: machine-assisted,
// to be checked by a fluent speaker before publishing (docs/translations/README.md).
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const labresult = {
  'app.lr.kind.numbers': 'Chiffres selon un formulaire publié',
  'app.lr.kind.pathogen': 'Test de pathogène ou de viroïde',
  'app.lr.kind.match': 'Comparaison de génotype avec un autre enregistrement',
  'app.lr.kind.lineage': 'Contrôle de filiation',
  'app.lr.kind.dna-mark': 'Marque ADN',
  'app.lr.kind.retraction': 'Retrait d’un résultat antérieur',
  'app.doc.schema.pathogen': 'Test de pathogène ou de viroïde (le résultat)',
  'app.doc.schema.genetic-match': 'Comparaison avec un autre enregistrement (le résultat)',
  'app.doc.schema.lineage-check': 'Contrôle de filiation (le résultat)',
  'app.doc.schema.dna-mark': 'Marque ADN (le résultat)',
  'app.doc.schema.lab-retraction': 'Retrait d’un résultat de laboratoire',
  'app.doc.slot.detected': 'Détecté (1 oui, 0 non)',
  'app.doc.slot.ct': 'Ct',
  'app.doc.slot.matches': 'Correspondance (1 oui, 0 non)',
  'app.doc.slot.compared': 'Marqueurs comparés',
  'app.doc.slot.differing': 'Marqueurs qui diffèrent',
  'app.doc.slot.consistent': 'Compatible (1 oui, 0 exclu)',
  'app.doc.slot.conflictsFirst': 'Conflits avec le premier parent',
  'app.doc.slot.conflictsSecond': 'Conflits avec le second parent',
  'app.doc.slot.found': 'Marque trouvée (1 oui, 0 non)',
  'app.doc.slot.withdrawn': 'Retrait',
  'app.lr.f.kind': 'Type de résultat',
  'app.lr.f.subject': 'Enregistrement sous lequel l’échantillon a été envoyé (code de preuve)',
  'app.lr.f.sampleId': 'ID de l’échantillon',
  'app.lr.f.accession': 'Numéro d’entrée du laboratoire',
  'app.lr.f.method': 'Méthode',
  'app.lr.f.panel': 'Panel de marqueurs',
  'app.lr.f.version': '{id}, version {version}',
  'app.lr.f.tested': 'Date du test',
  'app.lr.f.received': 'Date de réception',
  'app.lr.f.qc': 'Analyse et contrôle qualité',
  'app.lr.f.target': 'Cible recherchée',
  'app.lr.f.sampleType': 'Type d’échantillon',
  'app.lr.f.call': 'Résultat',
  'app.lr.f.ct': 'Ct de la cible',
  'app.lr.f.other': 'Comparé avec un échantillon envoyé sous (code de preuve)',
  'app.lr.f.compared': 'Marqueurs comparés',
  'app.lr.f.differing': 'Marqueurs qui diffèrent',
  'app.lr.f.parents': 'Parents nommés (codes de preuve)',
  'app.lr.f.conflicts': 'Conflits avec chaque parent nommé',
  'app.lr.f.seal': 'Sceau de la marque (la séquence n’y figure pas)',
  'app.lr.f.label': 'Nom de la marque',
  'app.lr.f.code': 'Code du résultat',
  'app.lr.call.detected': 'Détecté',
  'app.lr.call.notDetected': 'Non détecté',
  'app.lr.call.match': 'Même génotype aux marqueurs comparés',
  'app.lr.call.noMatch': 'Génotype différent aux marqueurs comparés',
  'app.lr.call.consistent': 'Compatible avec les parents nommés',
  'app.lr.call.excluded': 'Exclu',
  'app.lr.call.found': 'Marque trouvée',
  'app.lr.call.notFound': 'Marque non trouvée',
  'app.lr.call.withdrawn': 'Retire le résultat qu’il nomme',
  'app.lr.reason.re-test': 'nouveau test',
  'app.lr.reason.correction': 'correction',
  'app.lr.reason.retraction': 'retrait',
  'app.lr.replacesLine': 'Remplace le résultat {code} ({reason}).',
  'app.lr.note.lineage':
    'Être compatible avec une filiation ne la prouve pas : aucun marqueur comparé par le laboratoire n’exclut ces parents.',
  'app.lr.note.mark':
    'La séquence de la marque est scellée : le résultat ne contient qu’un SHA-256 salé de celle-ci. Le laboratoire qui l’a consignée détient la séquence, qui peut être vérifiée contre ce sceau en cas de litige. VeilCore ne marque ni ne teste l’ADN.',
  'app.lr.note.never':
    'VeilCore n’a ni prélevé ni testé cet échantillon et ne se porte pas garant du résultat. Il montre que la clé de ce laboratoire a signé ce résultat, et la date du lot montre qu’il existait déjà à cette date. Que l’échantillon vienne de l’enregistrement nommé est la parole de l’expéditeur, sauf si un suivi de la chaîne de traçabilité en montre davantage.',
  'app.lr.tools.title': 'Signer des résultats de laboratoire',
  'app.lr.tools.intro':
    'Pour les laboratoires : signez chaque résultat avec l’enregistrement que l’expéditeur a indiqué pour l’échantillon, la méthode, l’ID de l’échantillon et votre numéro d’enregistrement. Chaque résultat est gardé comme un enregistrement que vous détenez et daté dans le prochain lot. Remettez chaque résultat, dans son propre fichier, à qui a envoyé cet échantillon.',
  'app.lr.tools.testOnly':
    'Les résultats de laboratoire sont sur le réseau de test uniquement. Ils ne sont pas encore sur veilcore.org.',
  'app.lr.tools.setUp': 'Configurez d’abord la clé de signature de votre laboratoire.',
  'app.lr.tools.single': 'Un résultat',
  'app.lr.tools.csv': 'Depuis un tableur (CSV)',
  'app.lr.tools.open': 'Signer des résultats de laboratoire',
  'app.lr.tools.check': 'Vérifier un fichier de résultat',
  'app.lr.tools.signedOne': 'Signé et gardé',
  'app.lr.tools.signedMany': 'Signés et gardés : {n}',
  'app.lr.tools.signedText':
    'Chacun est un enregistrement que vous détenez, daté dans le prochain lot. Remettez chaque fichier à qui a envoyé l’échantillon : il peut le vérifier et l’ajouter à ses propres enregistrements.',
  'app.lr.tools.download': 'Télécharger le fichier du résultat',
  'app.lr.tools.downloadAll': 'Télécharger chaque résultat dans son propre fichier (zip)',
  'app.lr.tools.summary': 'Télécharger un récapitulatif pour votre LIMS (CSV)',
  'app.lr.tools.bound': 'Le nom de votre laboratoire y figure.',
  'app.lr.tools.notBound':
    'Signés et gardés, mais le nom de votre laboratoire ne figure pas encore sur {n} d’entre eux ({error}). D’ici là, qui vérifie ne voit que votre clé : utilisez « Ajouter le nom de votre laboratoire » ci-dessous.',
  'app.lr.tools.markOf': 'ID de l’échantillon : {id}',
  'app.lr.tools.markTab.one':
    'Un fichier de séquence de marque n’est pas encore téléchargé. Il reste proposé sur cette page jusqu’à ce que vous le téléchargiez. Changer quand même ?',
  'app.lr.tools.markTab.other':
    '{count} fichiers de séquence de marques ne sont pas encore téléchargés. Ils restent proposés sur cette page jusqu’à ce que vous les téléchargiez. Changer quand même ?',
  'app.lr.tools.markDownloaded': 'Téléchargé. Conservez ce fichier en lieu sûr.',
  'app.lr.tools.markDownloadAgain': 'Télécharger à nouveau',
  'app.lr.tools.marksWaiting.one': '1 fichier de séquence de marque à télécharger',
  'app.lr.tools.marksWaiting.other': '{count} fichiers de séquence de marques à télécharger',
  'app.lr.tools.markKeep':
    'Téléchargez le fichier de séquence de la marque et gardez-le en lieu sûr. Sans lui, la séquence ne peut pas être montrée en cas de litige, et VeilCore n’en garde pas de copie.',
  'app.lr.tools.markDownload': 'Télécharger le fichier de séquence de la marque',
  'app.lr.tools.another': 'En signer un autre',
  'app.lr.tools.failed': 'Rien n’a été signé : {error}',
  'app.lr.tools.rowFailed': 'Non signé : {problem}',
  'app.lr.tools.yours': 'Résultats que vous avez signés',
  'app.lr.tools.none': 'Aucun pour l’instant.',
  'app.lr.form.kind': 'Quel type de résultat',
  'app.lr.form.subject': 'Code de preuve que l’expéditeur a donné pour cet échantillon',
  'app.lr.form.subjectHelp':
    'Scannez le code QR à côté du code de preuve dans l’enregistrement de l’échantillon ou sur son étiquette, ou collez le code (64 caractères). Une douchette USB marche aussi : cliquez dans ce champ, puis scannez.',
  'app.lr.form.subjectBadCheck':
    'Ce code n’a pas été lu correctement. Scannez-le à nouveau. Si une douchette USB le refait, réglez-la sur la même disposition de clavier que cet ordinateur.',
  'app.lr.form.subjectNotCode':
    'Ce n’est pas un code de preuve. Scannez le code QR à côté du code de preuve dans l’enregistrement de l’échantillon ou sur son étiquette, ou collez le code de 64 caractères.',
  'app.lr.form.sampleId': 'ID de l’échantillon (celui de l’expéditeur)',
  'app.lr.form.accession': 'Votre numéro d’enregistrement (laboratoire)',
  'app.lr.form.method': 'Méthode ou mode opératoire (SOP)',
  'app.lr.form.methodVersion': 'Version de la méthode',
  'app.lr.form.panel': 'Panel de marqueurs (facultatif)',
  'app.lr.form.panelVersion': 'Version du panel',
  'app.lr.form.tested': 'Date du test',
  'app.lr.form.received': 'Date de réception (facultatif)',
  'app.lr.form.title': 'Nom de ce résultat (facultatif)',
  'app.lr.form.qc': 'Données d’analyse et de contrôle qualité (facultatif)',
  'app.lr.form.qcName': 'Indicateur',
  'app.lr.form.qcValue': 'Valeur',
  'app.lr.form.qcAdd': 'Ajouter un indicateur',
  'app.lr.form.qcRemove': 'Retirer',
  'app.lr.form.target': 'Cible recherchée (choisissez ou saisissez, par exemple HLVd)',
  'app.lr.form.sampleType': 'Type d’échantillon (feuille, racine, pétiole, vitroplant, échantillon groupé…)',
  'app.lr.form.call': 'Résultat',
  'app.lr.form.ct': 'Ct de la cible (facultatif)',
  'app.lr.form.other': 'Code de preuve sous lequel l’autre échantillon a été envoyé',
  'app.lr.form.compared': 'Marqueurs comparés (facultatif)',
  'app.lr.form.differing': 'Marqueurs qui diffèrent (facultatif)',
  'app.lr.form.parent1': 'Code de preuve du premier parent',
  'app.lr.form.parent2': 'Code de preuve du second parent (facultatif)',
  'app.lr.form.conflicts1': 'Conflits avec le premier parent (facultatif)',
  'app.lr.form.conflicts2': 'Conflits avec le second parent (facultatif)',
  'app.lr.form.sequence': 'La séquence de la marque (A, C, G, T)',
  'app.lr.form.sequenceHelp':
    'Collez la séquence ou une entrée FASTA : les lignes d’en-tête et les espaces sont ignorés. Scellée dans ce navigateur et jamais envoyée. Seul un SHA-256 salé de celle-ci entre dans le résultat.',
  'app.lr.form.markLabel': 'Votre nom pour la marque (facultatif)',
  'app.lr.form.markIntro':
    'La marque est une séquence d’ADN que votre laboratoire a consignée pour cette lignée : une séquence déjà présente dans son génome, ou une étiquette appliquée au matériel. VeilCore ne marque ni ne teste l’ADN : il date l’enregistrement signé de votre laboratoire.',
  'app.lr.form.compareIntro':
    'Les enregistrements ne sont nommés que par leur code de preuve. Aucun génotype n’entre dans le résultat ni ailleurs.',
  'app.lr.form.replaces': 'Remplace un de vos résultats antérieurs (facultatif)',
  'app.lr.form.withdraws': 'Le résultat à retirer',
  'app.lr.form.replacesNone': 'Aucun',
  'app.lr.form.replacesCode': 'Ou son code de résultat',
  'app.lr.form.reason': 'Pourquoi',
  'app.lr.form.sign': 'Signer ce résultat',
  'app.lr.form.signing': 'Signature…',
  'app.lr.form.numbersIntro': 'Saisissez les chiffres exactement comme dans votre rapport.',
  'app.lr.csv.kind': 'Ce que sont les lignes',
  'app.lr.csv.defaults': 'Identique pour chaque ligne (une colonne du fichier prime)',
  'app.lr.csv.template': 'Télécharger un modèle',
  'app.lr.csv.choose': 'Choisir le fichier CSV',
  'app.lr.csv.intro':
    'Une ligne par échantillon et par cible. Chaque ligne devient son propre résultat signé. Une douchette USB peut remplir la colonne subject : cliquez sur une cellule de cette colonne et scannez le code QR de chaque échantillon.',
  'app.lr.csv.ready': '{ok} prêts à signer. {bad} ne seront pas signés : corrigez-les et signez-les de nouveau.',
  'app.lr.csv.empty': 'Le fichier n’a aucune ligne sous son en-tête.',
  'app.lr.csv.columns':
    'Il manque au fichier une colonne pour : {cols}. Chaque ligne en a besoin ; le modèle a toutes les colonnes.',
  'app.lr.csv.row': 'Ligne {line} : {problem}',
  'app.lr.csv.sign.one': 'Signer {count} résultat',
  'app.lr.csv.sign.other': 'Signer {count} résultats',
  'app.lr.csv.progress': '{done} sur {total} signés…',
  'app.lr.csv.needs': 'Chaque ligne a besoin de ces colonnes :',
  'app.lr.csv.col.subject': 'le code de preuve donné par l’expéditeur pour l’échantillon',
  'app.lr.csv.col.sampleId': 'l’identifiant d’échantillon de l’expéditeur',
  'app.lr.csv.col.accession': 'la référence de votre laboratoire pour l’échantillon',
  'app.lr.csv.col.typed': 'ou tapez-les une fois ci-dessus, pour toutes les lignes',
  'app.lr.csv.col.result.pathogen': '« detected » ou « not detected »',
  'app.lr.csv.col.result.match': '« match » ou « no match »',
  'app.lr.csv.col.result.lineage': '« consistent » ou « excluded »',
  'app.lr.csv.col.other': 'le code de preuve de l’enregistrement comparé',
  'app.lr.csv.col.parent': 'le code de preuve d’un parent (parent 2 pour l’autre, si les deux ont été vérifiés)',
  'app.lr.csv.also.pathogen':
    'Lues aussi, si elles sont là : tested (si vide, la date ci-dessus), received, ct, toute colonne « qc: … », replaces et reason.',
  'app.lr.csv.also.match':
    'Lues aussi, si elles sont là : tested (si vide, la date ci-dessus), received, other sample id, panel, panel version, compared, differing, toute colonne « qc: … », replaces et reason.',
  'app.lr.csv.also.lineage':
    'Lues aussi, si elles sont là : tested (si vide, la date ci-dessus), received, panel, panel version, compared, conflicts 1, conflicts 2, toute colonne « qc: … », replaces et reason.',
  'app.lr.csv.templateHas': 'Le modèle a toutes les colonnes, avec une ligne d’exemple.',
  'app.lr.csv.readyAll': '{ok} prêts à signer.',
  'app.lr.tools.run': 'Série {run} sur {runs} : lignes {first} à {last}, {n} signés',
  'app.lr.tools.runOne': 'Série {run} sur {runs} : ligne {first}, {n} signés',
  'app.lr.tools.runDownload': 'Télécharger la série {run}',
  'app.lr.tools.runFailed.one':
    'La série {run} sur {runs} n’a pas pu être enregistrée ({error}). Cette série et les suivantes n’ont pas été signées : {count} ligne, listée comme non signée dans le récapitulatif. Les séries d’avant sont signées. Choisissez à nouveau le même fichier : les lignes déjà signées sont repérées et ignorées.',
  'app.lr.tools.runFailed.other':
    'La série {run} sur {runs} n’a pas pu être enregistrée ({error}). Cette série et les suivantes n’ont pas été signées : {count} lignes, listées comme non signées dans le récapitulatif. Les séries d’avant sont signées. Choisissez à nouveau le même fichier : les lignes déjà signées sont repérées et ignorées.',
  'app.lr.tools.unsure.heading': 'Pas de réponse claire du registre',
  'app.lr.tools.unsure.single':
    'Le registre n’a pas donné de réponse claire ({error}) : ces résultats ont peut-être été enregistrés, peut-être pas. Choisissez à nouveau le même fichier : les lignes enregistrées sont repérées et ignorées, et les autres sont signées. Le récapitulatif liste ces lignes comme non confirmées.',
  'app.lr.tools.unsure.run':
    'La série {run} sur {runs} n’a pas reçu de réponse claire du registre ({error}) : elle a peut-être été enregistrée, peut-être pas.',
  'app.lr.tools.unsure.before': 'Les séries d’avant sont signées.',
  'app.lr.tools.unsure.after': 'Les séries d’après n’ont pas été signées.',
  'app.lr.tools.unsure.again':
    'Choisissez à nouveau le même fichier : les lignes enregistrées sont repérées et ignorées, et les autres sont signées. Le récapitulatif liste les lignes de cette série comme non confirmées.',
  'app.lr.tools.unsure.waiting':
    'Impossible de joindre le registre pour vérifier ce qu’il a enregistré. Rien d’autre n’est signé avant sa réponse : réessayez dans un instant.',
  'app.lr.tools.unsure.checked':
    'Vérifié auprès du registre : les lignes qu’il a enregistrées sont repérées maintenant. Regardez à nouveau les lignes, puis signez.',
  'app.lr.tools.unsure.form':
    'Le registre n’a pas donné de réponse claire ({error}) : ce résultat a peut-être été enregistré, peut-être pas. Touchez de nouveau « Signer ce résultat » : cette page vérifie d’abord auprès du registre, pour qu’un résultat enregistré ne soit pas signé une deuxième fois.',
  'app.lr.tools.unsure.formFound':
    'Vérifié auprès du registre : ce résultat a bien été enregistré. Il figure dans « Résultats que vous avez signés ». Rien de nouveau n’a été signé.',
  'app.lr.tools.unsigned': 'Lignes non signées : {n}. Le récapitulatif liste chacune avec la raison.',
  'app.lr.csv.runs':
    'Plus de {n} lignes : elles sont signées en {runs} séries de {n} au plus, l’une après l’autre. Chaque série est enregistrée à part, et vous pouvez télécharger chacune.',
  'app.lr.csv.tooMany':
    'Ce fichier a {rows} lignes, et un fichier en signe {n} au plus, par séries de {size}. Rien n’a été lu : divisez-le et commencez le fichier suivant à la ligne {next}.',
  'app.lr.csv.missing': 'Manque : {cols}.',
  'app.lr.csv.dupes.one':
    '{count} de ces lignes a déjà été signée dans ce navigateur : même enregistrement, même identifiant d’échantillon, même accession et même résultat (ligne {rows}). La signer de nouveau en fait une deuxième copie.',
  'app.lr.csv.dupes.other':
    '{count} de ces lignes ont déjà été signées dans ce navigateur : même enregistrement, même identifiant d’échantillon, même accession et même résultat (lignes {rows}). Les signer de nouveau fait une deuxième copie de chacune.',
  'app.lr.csv.dupesSkip': 'Les ignorer : ne signer que les nouvelles lignes',
  'app.lr.csv.dupesAgain': 'Les signer de nouveau',
  'app.lr.csv.nothingNew': 'Rien de nouveau à signer.',
  'app.lr.tools.skipped.one':
    '{count} ligne déjà signée dans ce navigateur a été ignorée. Le récapitulatif la liste avec le code sous lequel elle a été signée.',
  'app.lr.tools.skipped.other':
    '{count} lignes déjà signées dans ce navigateur ont été ignorées. Le récapitulatif les liste avec le code sous lequel chacune a été signée.',
  'app.lr.form.subjectEnd': 'Les 6 derniers caractères de ce code de preuve',
  'app.lr.form.subjectEndCheck':
    'Vérifiez qu’ils correspondent à la fin du code de preuve donné par l’expéditeur pour cet échantillon (sur son certificat ou la page de son enregistrement).',
  'app.lr.problem.unreadable': 'Il ne peut pas être lu.',
  'app.lr.problem.format': 'Ce n’est pas un résultat de laboratoire version 2.',
  'app.lr.problem.kind': 'Ce type de résultat n’existe pas dans ce format.',
  'app.lr.problem.subject': 'Le code de preuve de l’enregistrement testé fait 64 caractères hexadécimaux.',
  'app.lr.problem.sampleId': 'Saisissez l’ID de l’échantillon : une ligne.',
  'app.lr.problem.accession': 'Saisissez votre numéro d’enregistrement : une ligne.',
  'app.lr.problem.method': 'Nommez la méthode et sa version.',
  'app.lr.problem.panel': 'Nommez le panel et sa version, ou aucun des deux.',
  'app.lr.problem.tested':
    'La date du test est une vraie date. Écrivez-la AAAA-MM-JJ (03/11/2026 peut être le 3 novembre ou le 11 mars).',
  'app.lr.problem.received': 'La date de réception est une vraie date, pas après la date du test.',
  'app.lr.problem.qc': 'Chaque indicateur a besoin d’un nom et d’une valeur, 8 au plus, sans nom répété.',
  'app.lr.problem.result': 'Choisissez le résultat.',
  'app.lr.problem.target': 'Nommez ce qui a été recherché.',
  'app.lr.problem.sampleType': 'Nommez le type d’échantillon.',
  'app.lr.problem.ct':
    'Le Ct est un nombre inférieur à 100 avec deux décimales au plus (24.13, pas 24.1287). Arrondissez-le dans le fichier comme votre rapport l’affiche.',
  'app.lr.problem.other': 'Nommez l’autre enregistrement par son code de preuve, pas celui de l’échantillon lui-même.',
  'app.lr.problem.parents':
    'Nommez un ou deux parents par code de preuve, chacun une fois, pas l’enregistrement de l’échantillon lui-même.',
  'app.lr.problem.counts':
    'Les décomptes sont des nombres entiers, et il ne peut pas en différer plus qu’il n’en a été comparé.',
  'app.lr.problem.seal': 'Une marque fait de 10 à 100 000 lettres, A, C, G ou T uniquement.',
  'app.lr.problem.label': 'Le nom de la marque tient sur une ligne.',
  'app.lr.problem.replaces': 'Nommez le résultat remplacé par son code de 64 caractères, avec un motif.',
  'app.lr.problem.form': 'Choisissez le formulaire des chiffres.',
  'app.lr.problem.file': 'La déclaration du résultat n’est pas celle que le laboratoire a signée.',
  'app.lr.problem.issued': 'La date de l’enregistrement n’est pas la date du test.',
  'app.lr.problem.calls':
    'Les chiffres signés ne concordent pas avec le résultat, ou il manque celui qui nomme ce qui a été comparé.',
  'app.lr.problem.signature': 'La signature ne se vérifie pas : elle n’a pas été faite pour ce résultat par cette clé.',
  'app.lr.check.title': 'Vérifier un résultat de laboratoire',
  'app.lr.check.intro':
    'Choisissez le fichier de résultat qu’un laboratoire vous a remis. Il est vérifié dans ce navigateur. Rien n’en est envoyé, sauf si vous demandez le nom du laboratoire : seul le code du résultat va alors au registre.',
  'app.lr.check.choose': 'Choisir le fichier de résultat',
  'app.lr.check.viabilityTestOnly':
    'Ceci est un résultat de viabilité (un test avant ou après une étape d’inactivation). Pour l’instant, ils n’existent que sur le réseau de test : cette page ne le lit donc pas.',
  'app.lr.check.bad': 'Ce résultat ne peut pas être utilisé : {problem}',
  'app.lr.check.looking': 'Recherche du détenteur de la clé…',
  'app.lr.check.noSalt':
    'Ce résultat a été signé avant que les noms des laboratoires sur les résultats soient salés : le nom de son laboratoire n’est donc pas recherché, car l’ancien type de lien de nom pouvait montrer quel enregistrement un laboratoire a analysé. La signature reste valable. Pour que le nom du laboratoire s’affiche, demandez au laboratoire de signer à nouveau le résultat.',
  'app.lr.check.replacedBy': 'Remplacé par le résultat {code}, signé avec la même clé ({reason}).',
  'app.lr.check.namesOther':
    'Il nomme le résultat {code} comme remplacé. Ce résultat n’est pas dans ce fichier, ou une autre clé l’a signé, donc rien n’est changé ici à son sujet.',
  'app.lr.check.disputeTitle': 'En cas de litige : vérifier le fichier de séquence de la marque',
  'app.lr.check.disputeText':
    'Le laboratoire qui a consigné la marque garde un fichier avec la séquence. Choisissez-le pour voir s’il s’agit de la séquence scellée dans ce résultat. Il est vérifié ici et n’est pas envoyé.',
  'app.lr.check.disputeChoose': 'Choisir le fichier de séquence',
  'app.lr.check.disputeYes':
    'Il correspond : c’est la séquence que le laboratoire a scellée ({n} lettres) à la date de ce résultat. Savoir si une plante en litige la porte demande un nouveau test de cette plante.',
  'app.lr.check.disputeNo': 'Il ne correspond pas au sceau de ce résultat.',
  'app.lr.check.disputeBad': 'Ce fichier n’est pas un fichier de séquence de marque.',
  'app.lr.check.add': 'L’ajouter comme un enregistrement que vous détenez',
  'app.lr.check.addText':
    'Cet échantillon a été envoyé sous l’un de vos enregistrements. Ajoutez le résultat à cet enregistrement pour publier la signature du laboratoire sur Midnight. Vous pourrez ensuite montrer le résultat (par exemple « non détecté ») sans montrer le reste.',
  'app.lr.check.open': 'Ouvrir l’enregistrement',
  'app.lr.check.find': 'Trouver l’enregistrement sous lequel cet échantillon a été envoyé',
  'app.lr.check.finding': 'Recherche dans vos enregistrements…',
  'app.lr.check.notYours':
    'L’échantillon ne vient d’aucun des enregistrements de ce navigateur, il n’y a donc rien où l’ajouter.',
  'app.lr.check.yours': 'Vous avez signé ce résultat : il est dans vos enregistrements.',
  'app.lr.check.signedHere': 'Vous avez signé ce résultat.',
  'app.lr.check.autoFinding': 'Nous le cherchons dans vos enregistrements…',
  'app.lr.panelTitle': 'Résultat de laboratoire',
  'app.lr.inReport': 'Le résultat signé du laboratoire avec ce rapport ({kind}) :',
  'app.lr.out.title': 'Un résultat signé avec ce rapport (facultatif)',
  'app.lr.out.text':
    'Lié à l’enregistrement de cet envoi, avec la méthode et l’échantillon. Il est scellé dans un enregistrement que vous signez et envoyé verrouillé avec le rapport. L’obtenteur peut montrer le résultat sans montrer le reste.',
  'app.lr.f.otherSampleId': 'ID de l’autre échantillon',
  'app.lr.f.counts': '({compared} marqueurs comparés, {differing} diffèrent)',
  'app.lr.note.match':
    'Une correspondance dit que les deux échantillons ont donné les mêmes résultats aux marqueurs comparés par le laboratoire, selon sa propre règle. Elle ne dit pas qu’il s’agit de la même plante ou de la même variété, et ne dit rien des marqueurs non comparés.',
  'app.lr.note.current':
    'Voici ce que le laboratoire a signé, testé le {tested}. Un résultat ultérieur peut le remplacer : demandez au laboratoire ou au détenteur le dernier résultat pour cet échantillon.',
  'app.lr.tools.downloadOne': 'Télécharger',
  'app.lr.tools.archive': 'Télécharger tous les résultats dans un fichier (pour vos archives, pas à envoyer)',
  'app.lr.tools.withdrawFailed':
    'Le résultat {code} porte encore le nom de votre laboratoire : le retrait a échoué ({error}). Signez de nouveau le retrait depuis le navigateur où {code} a été signé.',
  'app.lr.tools.markFirst': 'Enregistrez le fichier de séquence de la marque avant d’en signer un autre.',
  'app.lr.tools.nameRetry': 'Ajouter le nom de votre laboratoire à {n} résultats',
  'app.lr.tools.nameLeft': 'Ajouté à {named}. Il en reste {left} ({error}) : réessayez dans une minute.',
  'app.lr.tools.nameDone': 'Le nom de votre laboratoire figure maintenant sur {named} résultats de plus.',
  'app.lr.form.qcUsual': 'Ajouter les données habituelles d’une analyse qPCR',
  'app.lr.form.otherSampleId': 'ID de l’autre échantillon (facultatif)',
  'app.lr.problem.csvResult':
    'La cellule du résultat n’est pas une valeur que ce type de résultat accepte (pour un test de pathogène : détecté ou non détecté).',
  'app.lr.problem.inconclusive':
    'Seuls détecté ou non détecté peuvent être signés. Un résultat non concluant ou invalide n’est pas signé : refaites le test et signez le nouveau test.',
  'app.lr.problem.future': 'La date du test est après demain. Vérifiez-la.',
  'app.lr.problem.duplicate':
    'Le même numéro d’enregistrement, échantillon et cible figurent déjà sur une autre ligne de ce fichier.',
  'app.lr.check.nameText':
    'Pour afficher le nom du laboratoire, le code du résultat est envoyé au registre, qui cherche le lien publié par le laboratoire lui-même. Rien d’autre du fichier n’est envoyé.',
  'app.lr.check.nameFind': 'Trouver le nom du laboratoire',
  'app.lr.check.replaced':
    'Le laboratoire a remplacé ce résultat par un résultat ultérieur. Sa signature se vérifie toujours : c’est ce que le laboratoire a signé, mais demandez au laboratoire ou au détenteur le dernier résultat pour cet échantillon.',
  'app.lr.check.withdrawn':
    'Ce laboratoire ne soutient plus ce résultat. La signature se vérifie toujours. Il a peut-être été remplacé par un résultat ultérieur : demandez au laboratoire ou au détenteur le dernier résultat pour cet échantillon.',
  'app.lr.claim.onlyCall':
    'Cette preuve ne porte que sur le résultat. Ce qui a été recherché, ou les enregistrements comparés, figure dans le fichier de résultat du laboratoire, pas dans cette preuve. Si vous avez ce fichier, choisissez-le : il est vérifié ici, contre cette preuve, et n’est pas envoyé.',
  'app.lr.claim.choose': 'Choisir le fichier de résultat du laboratoire',
  'app.lr.claim.same': 'Le fichier de résultat porte sur le même résultat signé que cette preuve :',
  'app.lr.claim.otherResult': 'Ce fichier porte sur un autre résultat, pas sur celui de cette preuve.',
  'app.lr.tools.markLeaveKept.one':
    'Un fichier de séquence de marque n’est pas téléchargé. Si vous allez ailleurs dans VeilCore, il sera toujours proposé sur cette page à votre retour. Si vous fermez ou rechargez cet onglet, il est perdu pour de bon, et son sceau ne pourra jamais être ouvert en cas de litige. Partir quand même ?',
  'app.lr.tools.markLeaveKept.other':
    '{count} fichiers de séquence de marques ne sont pas téléchargés. Si vous allez ailleurs dans VeilCore, ils seront toujours proposés sur cette page à votre retour. Si vous fermez ou rechargez cet onglet, ils sont perdus pour de bon, et leurs sceaux ne pourront jamais être ouverts en cas de litige. Partir quand même ?',
  'app.lr.problem.ctMissing':
    'Un résultat détecté sans Ct (Undetermined, N/A, >40) se contredit. Vérifiez que les colonnes du résultat et du Ct ne sont pas inversées.',
  'app.lr.problem.bindingSalt':
    'Le sel du nom du laboratoire n’est pas dans sa forme : 64 caractères hexadécimaux, pas tous identiques.',
  // ---- viability (../en/labresult.ts) ----
  'app.lr.kind.viability': 'Test de viabilité avant ou après une étape d’inactivation',
  'app.doc.schema.viability': 'Test de viabilité (le résultat)',
  'app.doc.slot.recovered': 'Organismes viables retrouvés (1 oui, 0 aucun)',
  'app.doc.slot.stage': 'Échantillon prélevé (0 avant l’étape d’inactivation, 1 après)',
  'app.lr.f.stage': 'Échantillon prélevé',
  'app.lr.f.batch': 'Lot',
  'app.lr.f.killStep': 'Étape d’inactivation (selon l’expéditeur)',
  'app.lr.f.recovers': 'Ce que le test retrouve',
  'app.lr.f.portion': 'Prise d’essai',
  'app.lr.f.cultures': 'Milieux et incubation',
  'app.lr.f.culture': '{medium} : {time} à {temperature}',
  'app.lr.f.lod': 'Limite de détection',
  'app.lr.f.count': 'Résultat, selon le rapport',
  'app.lr.f.controls': 'Contrôles',
  'app.lr.f.positiveGrew': 'le témoin positif ({control}) a poussé',
  'app.lr.f.negativeClean': 'témoin négatif, aucune pousse',
  'app.lr.f.sampled': 'Date de prélèvement',
  'app.lr.f.strain': 'Fiche de la souche dont le lot est issu (code de preuve)',
  'app.lr.f.before': 'Résultat de l’échantillon d’avant qu’il nomme (code)',
  'app.lr.stage.before': 'Avant l’étape d’inactivation',
  'app.lr.stage.after': 'Après l’étape d’inactivation',
  'app.lr.call.recovered': 'Organismes viables retrouvés',
  'app.lr.call.noneRecovered': 'Aucun organisme viable retrouvé',
  'app.lr.note.noneRecovered':
    'Le laboratoire n’a retrouvé aucun organisme viable dans {portion}, avec {method} (version {version}) et une limite de détection de {lod}.',
  'app.lr.note.recovered': 'Le laboratoire a retrouvé des organismes viables dans {portion}, avec {method}.',
  'app.lr.note.viabilityLimits':
    'C’est ce que le laboratoire a trouvé dans la prise d’essai, dans ces conditions, et rien de plus. Un test ne retrouve que ce qui pousse sur ses milieux, dans son temps et à sa température, au-dessus de sa limite de détection : des organismes abîmés, dormants (spores) ou qui demandent d’autres conditions peuvent ne pas pousser, et une prise d’essai peut ne pas représenter tout le lot. Que l’échantillon vienne de ce lot, et le lot de cette souche, cela repose sur la déclaration de l’expéditeur.',
  'app.lr.note.strain':
    'La fiche de la souche n’est nommée que par son code de preuve : rien de cette fiche ne figure dans ce résultat.',
  'app.lr.form.viabilityIntro':
    'Pour un échantillon prélevé avant ou après une étape d’inactivation, comme un traitement thermique. Saisissez ce que dit votre rapport. Ne signez qu’une série valide : le témoin positif a poussé et, si vous en avez fait un, le témoin négatif non.',
  'app.lr.form.read': 'Date de lecture (fin de l’incubation)',
  'app.lr.form.batch': 'Numéro de lot',
  'app.lr.form.stage': 'Quand l’échantillon a été prélevé',
  'app.lr.form.killStep': 'Étape d’inactivation : méthode et paramètres',
  'app.lr.form.killStepHelp': 'Comme l’indique l’expéditeur, par exemple « vapeur, 95 °C à cœur pendant 30 min ».',
  'app.lr.form.beforePick': 'Le résultat de l’échantillon d’avant pour ce lot (facultatif)',
  'app.lr.form.beforeCode': 'Ou son code de résultat',
  'app.lr.form.before': 'Code du résultat de l’échantillon d’avant (facultatif)',
  'app.lr.form.beforeHelp':
    'Relie ce résultat au résultat de l’échantillon d’avant du même lot, signé par votre laboratoire.',
  'app.lr.form.strain': 'Code de preuve de la fiche de la souche dont le lot est issu',
  'app.lr.form.strainHelp':
    'De l’expéditeur : 64 caractères. Seul le code entre dans le résultat, rien de la fiche. Il peut être le même que celui de l’échantillon.',
  'app.lr.form.sampled': 'Date de prélèvement',
  'app.lr.form.recovers': 'Ce que le test retrouve (la souche de production, levures et moisissures totales…)',
  'app.lr.form.portion': 'Prise d’essai et sa quantité (25 g de farine dans 225 mL de bouillon…)',
  'app.lr.form.cultures': 'Milieux et incubation',
  'app.lr.form.culture.medium': 'Milieu',
  'app.lr.form.culture.time': 'Durée',
  'app.lr.form.culture.temperature': 'Température',
  'app.lr.form.cultureAdd': 'Ajouter un milieu',
  'app.lr.form.lodValue': 'Limite de détection',
  'app.lr.form.unit': 'Unité (UFC/g, UFC pour 25 g…)',
  'app.lr.form.countValue': 'Dénombrement selon le rapport (facultatif : laissez vide si la méthode n’en donne pas)',
  'app.lr.form.positive': 'Témoin positif (organisme et quantité)',
  'app.lr.form.positiveGrew': 'Témoin positif',
  'app.lr.form.negativeGrew': 'Témoin négatif',
  'app.lr.control.grew': 'A poussé',
  'app.lr.control.noGrowth': 'Aucune pousse',
  'app.lr.control.notRun': 'Non réalisé',
  'app.lr.form.qcUsualViability': 'Ajouter les détails habituels de la série',
  'app.lr.problem.batch': 'Saisissez le numéro de lot : une ligne.',
  'app.lr.problem.stage': 'Indiquez si l’échantillon a été prélevé avant ou après l’étape d’inactivation.',
  'app.lr.problem.killStep':
    'Un échantillon d’après nomme son étape d’inactivation : méthode et paramètres, une ligne.',
  'app.lr.problem.before':
    'Nommez le résultat de l’échantillon d’avant par son code de 64 caractères. Seul un échantillon d’après en nomme un.',
  'app.lr.problem.strain': 'Indiquez le code de preuve de la fiche de la souche : 64 caractères.',
  'app.lr.problem.sampled':
    'La date de prélèvement est une vraie date, pas après la date de réception ni la date de lecture.',
  'app.lr.problem.portion': 'Nommez la prise d’essai et sa quantité.',
  'app.lr.problem.cultures': 'Indiquez chaque milieu avec sa durée et sa température : 1 à 4, aucun en double.',
  'app.lr.problem.lod':
    'La limite de détection est un nombre supérieur à 0, avec son unité (sans exposant : écrivez 1000, pas 1e3).',
  'app.lr.problem.count':
    'Si des organismes viables ont été retrouvés, le dénombrement est facultatif (un enrichissement n’en donne pas) ; s’il est indiqué, il est supérieur à 0, avec son unité. S’il n’y en a aucun, il n’y a pas de dénombrement : la limite de détection le dit.',
  'app.lr.problem.countUnitAlone':
    'Saisissez le dénombrement ou effacez son unité : une unité sans dénombrement n’est pas signée. Laissez les deux vides si la méthode n’en donne pas.',
  'app.lr.problem.controls':
    'Indiquez le résultat des témoins. Une série dont le témoin positif n’a pas poussé, ou dont le témoin négatif a poussé, ne peut pas être signée : refaites le test et signez la répétition.',
  'app.lr.check.paired':
    'Apparié au résultat de l’échantillon d’avant {code} pour le lot {batch}, signé par la même clé ; les deux tests recherchaient « {target} ». Avant l’étape d’inactivation : {before}. Après : {after}.',
  'app.lr.check.pairBothNone':
    'L’échantillon d’avant n’a rien donné, donc cette paire ne montre pas que l’étape d’inactivation a changé quoi que ce soit.',
  'app.lr.check.pairMissing':
    'Il nomme le résultat de l’échantillon d’avant {code}, qui n’est pas parmi les fichiers choisis. Choisissez les deux fichiers ensemble pour les voir en paire.',
  'app.lr.check.pairNot':
    'Il nomme le résultat {code} comme échantillon d’avant, mais ils ne forment pas une paire (autre clé, autre lot, autre fiche de souche, autre cible ou autre étape, ou un échantillon d’avant prélevé plus tard) : rien ici ne les relie.',
  'app.lr.claim.viability':
    'Une affirmation selon laquelle aucun organisme viable n’a été retrouvé ne montre ni la méthode, ni les milieux et l’incubation, ni la prise d’essai, ni la limite de détection, et elle dit peu sans eux. Elle ne montre pas non plus si l’échantillon a été prélevé avant ou après l’étape d’inactivation, sauf si l’affirmation montre aussi l’étape. Tout cela figure dans le fichier de résultat du laboratoire. C’est un constat sur la prise d’essai, pas sur tout le lot.',
  'app.lr.f.belowLod': '< {lod} : aucun retrouvé au-dessus de la limite de détection',
  'app.lr.form.belowLod':
    'Aucun retrouvé : pas de dénombrement. Le résultat se lit comme inférieur à la limite de détection (par exemple « < 1 UFC pour 25 g »), jamais comme 0.',
  'app.lr.form.numberHelp': 'Un nombre simple : 1000, 0.5. Sans virgule, espace ni point des milliers.',
  'app.lr.problem.lodNumber':
    'Saisissez la limite de détection comme un nombre simple : des chiffres, et un point seulement avant les décimales (1000, 0.5). « 1,000 », « 1.000 », « 1 000 » et « 0,5 » ne sont pas lus, car ils peuvent désigner des nombres différents. Un nombre entier suivi d’exactement trois décimales ressemble à un point des milliers : saisissez mille comme 1000, et 2,125 comme 2.1250.',
  'app.lr.problem.countNumber':
    'Saisissez le dénombrement comme un nombre simple : des chiffres, et un point seulement avant les décimales (4300000, 0.5). « 4,300 », « 4.300 », « 4 300 » et « 0,5 » ne sont pas lus, car ils peuvent désigner des nombres différents. Un nombre entier suivi d’exactement trois décimales ressemble à un point des milliers : saisissez quatre mille trois cents comme 4300.',
  'app.lr.check.pairMethodSame':
    'Les deux ont utilisé la même méthode, {method} : l’échantillon d’avant montre donc que cette méthode a retrouvé quelque chose dans ce lot avant l’étape d’inactivation. Que la série de l’échantillon d’après pouvait le retrouver dans la matière traitée, c’est son propre témoin positif qui le montre.',
  'app.lr.check.pairMethodsDiffer':
    'Les deux tests ont utilisé des méthodes différentes ({before} avant, {after} après). L’échantillon d’avant montre donc seulement que le lot contenait quelque chose que ce laboratoire a retrouvé avant l’étape d’inactivation, pas que la méthode de l’échantillon d’après le retrouve dans cette matière.',
  'app.lr.check.pairWithdrawnBefore':
    'Il nomme le résultat de l’échantillon d’avant {code}, mais ce résultat a été retiré par le résultat {by}, signé par la même clé. Les deux ne sont plus lus comme une paire.',
  'app.lr.check.pairReplacedBefore':
    'Il nomme le résultat de l’échantillon d’avant {code}, mais ce résultat a été remplacé par le résultat {by}, signé par la même clé. Les deux ne sont plus lus comme une paire : consultez le résultat le plus récent.',
  'app.lr.check.pairWithdrawnAfter':
    'Ce résultat a été retiré par le résultat {by}, signé par la même clé ; il n’est donc plus lu comme une paire avec le résultat de l’échantillon d’avant {code}.',
  'app.lr.check.pairReplacedAfter':
    'Ce résultat a été remplacé par le résultat {by}, signé par la même clé ; il n’est donc plus lu comme une paire avec le résultat de l’échantillon d’avant {code} : consultez le résultat le plus récent.',
  'app.lr.check.pairSelfBefore':
    'Ce résultat nomme comme paire le résultat de l’échantillon d’avant {code}, mais il remplace aussi ce résultat (signé par la même clé). Un résultat n’est pas lu comme une paire avec le résultat qu’il remplace.',
  'app.lr.check.pairSelfAfter':
    'Ce résultat a été remplacé par le résultat de l’échantillon d’avant {code} lui-même, signé par la même clé ; les deux ne sont donc plus lus comme une paire.',
  'app.lr.f.noCount': 'Organismes viables retrouvés (aucun dénombrement rapporté)',

  // ---- claims on a genotype comparison or parentage check (veilcore/marker-claims.ts) ----
  'app.marker.offer.differing': 'Marqueurs qui diffèrent : au moins …',
  'app.marker.offer.compared': 'Marqueurs comparés : au moins …',
  'app.marker.offer.conflictsFirst': 'Conflits avec le parent 1 : au plus …',
  'app.marker.offer.conflictsSecond': 'Conflits avec le parent 2 : au plus …',
  'app.marker.offer.call': 'Le résultat du laboratoire : {call}',
  'app.marker.callPublish': 'Ceci publie le résultat du laboratoire tel quel : {call}.',
  'app.marker.rounded.down':
    'Rempli en arrondissant vers le bas le comptage du laboratoire ({sealed}), afin que le comptage exact reste privé. Vous pouvez le modifier.',
  'app.marker.rounded.up':
    'Rempli en arrondissant vers le haut le comptage du laboratoire ({sealed}), afin que le comptage exact reste privé. Vous pouvez le modifier.',
  'app.marker.exactRepeat': 'Comptages exacts déjà publics sur ces échantillons : {n}.',
  'app.marker.panelAlready': 'Déjà public sur les échantillons que nomme ce résultat : {list}.',
  'app.marker.panelItem': '{claim} ({result})',
  'app.marker.thisResult': 'ce résultat',
  'app.marker.resultNamed': 'résultat {accession}, {panel}',
  'app.marker.copyAll': 'Copier un lien avec les {n} preuves',
  'app.marker.exactWarn.atLeast':
    'C’est la borne inférieure la plus haute qui tient encore : avec n’importe quelle borne supérieure sur le même nombre, elle fixe le comptage. Des comptages exacts par rapport à des références connues, pris ensemble, peuvent cerner le génotype. Un nombre arrondi en montre moins.',
  'app.marker.exactWarn.atMost':
    'C’est la borne supérieure la plus basse qui tient encore : avec n’importe quelle borne inférieure sur le même nombre, elle fixe le comptage. Des comptages exacts par rapport à des références connues, pris ensemble, peuvent cerner le génotype. Un nombre arrondi en montre moins.',
  'app.marker.pairWarn':
    'Le résultat du laboratoire et un comptage sur ce résultat seraient tous deux publics. Ensemble, par le seuil propre au laboratoire pour son résultat, ils encadrent le comptage des deux côtés.',
  'app.marker.pairsPublic': 'Résultats dont le résultat du laboratoire et un comptage sont publics : {n}.',
  'app.marker.source.checking': 'Vérification qu’un laboratoire a signé ces nombres…',
  'app.marker.source.unnamed':
    'Une clé a signé ces nombres, mais aucun laboratoire précis n’y est rattaché : lisez-les donc comme ceux du détenteur.',
  'app.marker.source.withdrawn':
    'Le laboratoire qui a signé ces nombres a depuis retiré le résultat : lisez-les donc comme ceux du détenteur.',
  'app.marker.source.labCall':
    'Le résultat du laboratoire, issu du résultat qu’il a signé. Ce n’est pas une décision sur la variété.',
  'app.marker.line.differing': 'Marqueurs qui diffèrent : au moins {n}',
  'app.marker.line.compared': 'Marqueurs comparés : au moins {n}',
  'app.marker.line.conflictsFirst': 'Conflits avec le parent 1 : au plus {n}',
  'app.marker.line.conflictsSecond': 'Conflits avec le parent 2 : au plus {n}',
  'app.marker.joined.differing': 'Marqueurs qui diffèrent : au moins {m} sur au moins {n} comparés',
  'app.marker.joined.conflictsFirst': 'Conflits avec le parent 1 : au plus {m} sur au moins {n} marqueurs comparés',
  'app.marker.joined.conflictsSecond': 'Conflits avec le parent 2 : au plus {m} sur au moins {n} marqueurs comparés',
  'app.marker.source.lab':
    'Le comptage du laboratoire, issu du résultat qu’il a signé. C’est un comptage, pas une décision sur la variété.',
  'app.marker.source.holder':
    'Aucune signature de laboratoire sur ces nombres n’est vérifiée ici : lisez-les donc comme ceux du détenteur.',
  'app.marker.more.title': 'Aussi dans ce lien, sur le même enregistrement',
  'app.marker.limits.title': 'Ce que ces preuves ne montrent pas',
  'app.marker.limits.examine':
    'Ce sont des comptages signés par un laboratoire. C’est à l’office d’examen de décider si deux variétés sont distinctes, à partir des données de marqueurs elles-mêmes. Ceci ne remplace pas cet examen.',
  'app.marker.limits.oneParty':
    'Elles exigent une partie qui a analysé les deux échantillons : ici, le laboratoire. Elles ne permettent pas à deux parties de comparer des données de marqueurs qu’aucune ne veut montrer.',
  'app.marker.limits.labWord':
    'La signature d’un laboratoire fait de ces nombres ceux du laboratoire. Elle ne les rend pas exacts, ni la méthode fiable.',
  'app.marker.limits.meaning':
    'Une correspondance ne dit rien des marqueurs non comparés, et ne dit pas que les deux échantillons sont la même plante, le même animal ou la même variété. « Compatible avec les parents indiqués » n’est pas une preuve de filiation.',
  'app.marker.limits.which':
    'Les enregistrements comparés, la méthode et le panel figurent dans le fichier de résultat du laboratoire, pas dans la preuve.',
  'app.marker.limits.later':
    'Elles portent sur le résultat tel que signé. Le laboratoire a pu le corriger ou refaire l’analyse depuis.',
  'app.marker.limits.size':
    'Un enregistrement contient au plus 16 nombres. Une grande comparaison de SNP est un calcul propre au laboratoire : seuls ses comptages font ici l’objet d’une preuve.',
  'app.marker.limits.opening':
    'Toute personne qui détient les nombres de l’enregistrement et son secret de champs peut les publier : le détenteur, et aussi le laboratoire.',
  'app.lr.note.sample':
    'Le laboratoire a testé l’échantillon reçu sous cet enregistrement. Ce résultat ne montre ni qui a prélevé l’échantillon, ni qu’il provient du matériel de cet enregistrement, et il ne s’applique qu’à la portion testée.',
  'app.lr.note.governs':
    'Un résumé du rapport du laboratoire ; le rapport du laboratoire lui-même pour le numéro d’entrée {accession} fait foi.',
} satisfies Partial<AppTranslation>;
