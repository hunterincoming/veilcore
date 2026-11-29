// The record app in Japanese: lab results, version 2 (../en/labresult.ts). DRAFT: machine-assisted,
// to be checked by a fluent speaker before publishing (docs/translations/README.md).
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const labresult = {
  'app.lr.kind.numbers': '公開された様式による数値',
  'app.lr.kind.pathogen': '病原体・ウイロイド検査',
  'app.lr.kind.match': '別の記録との遺伝子型の比較',
  'app.lr.kind.lineage': '親子判定',
  'app.lr.kind.dna-mark': 'DNAマーク',
  'app.lr.kind.retraction': '以前の結果の撤回',
  'app.doc.schema.pathogen': '病原体・ウイロイド検査（判定）',
  'app.doc.schema.genetic-match': '別の記録との比較（判定）',
  'app.doc.schema.lineage-check': '親子判定（判定）',
  'app.doc.schema.dna-mark': 'DNAマーク（判定）',
  'app.doc.schema.lab-retraction': 'ラボ結果の撤回',
  'app.doc.slot.detected': '検出（1は検出、0は不検出）',
  'app.doc.slot.ct': 'Ct値',
  'app.doc.slot.matches': '一致（1は一致、0は不一致）',
  'app.doc.slot.compared': '比較したマーカー数',
  'app.doc.slot.differing': '異なるマーカー数',
  'app.doc.slot.consistent': '矛盾なし（1は矛盾なし、0は否定）',
  'app.doc.slot.conflictsFirst': '一方の親との不一致数',
  'app.doc.slot.conflictsSecond': 'もう一方の親との不一致数',
  'app.doc.slot.found': 'マーク検出（1は検出、0は不検出）',
  'app.doc.slot.withdrawn': '撤回',
  'app.lr.f.kind': '結果の種類',
  'app.lr.f.subject': 'サンプルの送付時に示された記録（証明コード）',
  'app.lr.f.sampleId': 'サンプルID',
  'app.lr.f.accession': 'ラボの受付番号',
  'app.lr.f.method': '方法',
  'app.lr.f.panel': 'マーカーパネル',
  'app.lr.f.version': '{id}、バージョン{version}',
  'app.lr.f.tested': '検査日',
  'app.lr.f.received': '受領日',
  'app.lr.f.qc': '検査の実施と品質管理',
  'app.lr.f.target': '検査対象',
  'app.lr.f.sampleType': 'サンプルの種類',
  'app.lr.f.call': '結果',
  'app.lr.f.ct': '標的のCt値',
  'app.lr.f.other': '比較したサンプルの送付時に示された記録（証明コード）',
  'app.lr.f.compared': '比較したマーカー数',
  'app.lr.f.differing': '異なるマーカー数',
  'app.lr.f.parents': '示された親（証明コード）',
  'app.lr.f.conflicts': '示された各親との不一致数',
  'app.lr.f.seal': 'マークの封印（配列は含まれません）',
  'app.lr.f.label': 'マークの名前',
  'app.lr.f.code': '結果コード',
  'app.lr.call.detected': '検出',
  'app.lr.call.notDetected': '不検出',
  'app.lr.call.match': '比較したマーカーで遺伝子型が一致',
  'app.lr.call.noMatch': '比較したマーカーで遺伝子型が不一致',
  'app.lr.call.consistent': '示された親と矛盾なし',
  'app.lr.call.excluded': '否定',
  'app.lr.call.found': 'マークあり',
  'app.lr.call.notFound': 'マークなし',
  'app.lr.call.withdrawn': '示された結果を撤回',
  'app.lr.reason.re-test': '再検査',
  'app.lr.reason.correction': '訂正',
  'app.lr.reason.retraction': '撤回',
  'app.lr.replacesLine': '結果{code}を置き換えます（{reason}）。',
  'app.lr.note.lineage':
    '親子関係と矛盾しないことは、親子関係の証明ではありません。ラボが比較したどのマーカーもこれらの親を否定しないという意味です。',
  'app.lr.note.mark':
    'マークの配列は封印されています。結果に入っているのは、ソルト付きのSHA-256だけです。記録したラボが配列を持ち、紛争のときにこの封印と照合できます。VeilCoreはDNAにマークを付けず、検査もしません。',
  'app.lr.note.never':
    'VeilCoreはこのサンプルを採取も検査もしておらず、結果を保証しません。このラボの鍵がこの結果に署名したこと、そして遅くともバッチの日付の時点で存在していたことを示します。サンプルが示された記録から来たことは、送り主の申告です（送付・管理の記録がそれ以上を示す場合を除きます）。',
  'app.lr.tools.title': 'ラボ結果に署名する',
  'app.lr.tools.intro':
    'ラボ向け：各結果を、送り主がサンプルについて示した記録、方法、サンプルID、受付番号とともに署名します。各結果はあなたが保有する記録として保管され、次のバッチで日付が付きます。各結果は個別のファイルとして、そのサンプルの送り主に渡してください。',
  'app.lr.tools.testOnly': 'ラボ結果はテストネットワークだけで使えます。veilcore.orgにはまだありません。',
  'app.lr.tools.setUp': '先にラボの署名鍵を設定してください。',
  'app.lr.tools.single': '結果を1件',
  'app.lr.tools.csv': '表計算ファイルから（CSV）',
  'app.lr.tools.open': 'ラボ結果に署名する',
  'app.lr.tools.check': '結果ファイルを確認する',
  'app.lr.tools.signedOne': '署名して保管しました',
  'app.lr.tools.signedMany': '署名して保管しました：{n}件',
  'app.lr.tools.signedText':
    'それぞれがあなたが保有する記録で、次のバッチで日付が付きます。各ファイルをサンプルの送り主に渡してください。送り主は確認して、自分の記録に追加できます。',
  'app.lr.tools.download': '結果ファイルをダウンロード',
  'app.lr.tools.downloadAll': '各結果を個別のファイルでダウンロード（ZIP）',
  'app.lr.tools.summary': 'LIMS用の一覧をダウンロード（CSV）',
  'app.lr.tools.bound': 'ラボの名前が付いています。',
  'app.lr.tools.notBound':
    '署名して保管しましたが、そのうち{n}件にはまだラボの名前が付いていません（{error}）。それまで確認する人には鍵だけが見えます。下の「ラボの名前を付ける」を使ってください。',
  'app.lr.tools.markOf': 'サンプルID：{id}',
  'app.lr.tools.markTab':
    'マークの配列ファイルはまだダウンロードされていません。ダウンロードするまでこのページに表示されたままです。それでも切り替えますか？',
  'app.lr.tools.markKeep':
    'マークの配列ファイルをダウンロードして、安全に保管してください。これがないと紛争で配列を示せず、VeilCoreは写しを持っていません。',
  'app.lr.tools.markDownload': 'マークの配列ファイルをダウンロード',
  'app.lr.tools.another': '別の結果に署名する',
  'app.lr.tools.failed': '何も署名されませんでした：{error}',
  'app.lr.tools.rowFailed': '署名されていません：{problem}',
  'app.lr.tools.yours': 'あなたが署名した結果',
  'app.lr.tools.none': 'まだありません。',
  'app.lr.form.kind': '結果の種類',
  'app.lr.form.subject': '送り主がこのサンプルについて示した証明コード',
  'app.lr.form.subjectHelp':
    'サンプルの記録で証明コードの横にあるQRコード、またはラベルのQRコードを読み取るか、コード（64文字）を貼り付けてください。USBバーコードスキャナーも使えます。この入力欄をクリックしてから読み取ってください。',
  'app.lr.form.subjectBadCheck':
    'コードを正しく読み取れませんでした。もう一度読み取ってください。USBスキャナーで何度も起きる場合は、スキャナーのキーボード配列をこのコンピューターと同じにしてください。',
  'app.lr.form.subjectNotCode':
    '証明コードではありません。サンプルの記録で証明コードの横にあるQRコード、またはラベルのQRコードを読み取るか、64文字のコードを貼り付けてください。',
  'app.lr.form.sampleId': 'サンプルID（送り主のもの）',
  'app.lr.form.accession': '受付番号（貴ラボ）',
  'app.lr.form.method': '方法またはSOP',
  'app.lr.form.methodVersion': '方法のバージョン',
  'app.lr.form.panel': 'マーカーパネル（任意）',
  'app.lr.form.panelVersion': 'パネルのバージョン',
  'app.lr.form.tested': '検査日',
  'app.lr.form.received': '受領日（任意）',
  'app.lr.form.title': 'この結果の名前（任意）',
  'app.lr.form.qc': '検査の実施と品質管理の情報（任意）',
  'app.lr.form.qcName': '品質管理の項目',
  'app.lr.form.qcValue': '値',
  'app.lr.form.qcAdd': '品質管理の項目を追加',
  'app.lr.form.qcRemove': '削除',
  'app.lr.form.target': '検査対象（選択または入力、例：HLVd）',
  'app.lr.form.sampleType': 'サンプルの種類（葉、根、葉柄、組織培養苗、プール検体など）',
  'app.lr.form.call': '結果',
  'app.lr.form.ct': '標的のCt値（任意）',
  'app.lr.form.other': 'もう一方のサンプルの送付時に示された証明コード',
  'app.lr.form.compared': '比較したマーカー数（任意）',
  'app.lr.form.differing': '異なるマーカー数（任意）',
  'app.lr.form.parent1': '一方の親の証明コード',
  'app.lr.form.parent2': 'もう一方の親の証明コード（任意）',
  'app.lr.form.conflicts1': '一方の親との不一致数（任意）',
  'app.lr.form.conflicts2': 'もう一方の親との不一致数（任意）',
  'app.lr.form.sequence': 'マークの配列（A、C、G、T）',
  'app.lr.form.sequenceHelp':
    '配列かFASTA形式の記載を貼り付けてください。見出し行と空白は無視されます。このブラウザで封印され、送信されません。結果に入るのはソルト付きのSHA-256だけです。',
  'app.lr.form.markLabel': 'マークの呼び名（任意）',
  'app.lr.form.markIntro':
    'マークは、貴ラボがこの系統について記録したDNA配列です。もともとゲノムにある配列か、材料に付けたタグのどちらかです。VeilCoreはDNAにマークを付けず、検査もしません。貴ラボの署名付きの記録に日付を付けます。',
  'app.lr.form.compareIntro': '記録は証明コードだけで示します。遺伝子型は結果にもどこにも入りません。',
  'app.lr.form.replaces': 'あなたの以前の結果を置き換える（任意）',
  'app.lr.form.withdraws': '撤回する結果',
  'app.lr.form.replacesNone': 'なし',
  'app.lr.form.replacesCode': 'またはその結果コード',
  'app.lr.form.reason': '理由',
  'app.lr.form.sign': 'この結果に署名する',
  'app.lr.form.signing': '署名しています…',
  'app.lr.form.numbersIntro': '報告書のとおりに数値を入力してください。',
  'app.lr.csv.kind': '各行の内容',
  'app.lr.csv.defaults': 'すべての行で共通（ファイルの列があればそちらが優先）',
  'app.lr.csv.template': 'テンプレートをダウンロード',
  'app.lr.csv.choose': 'CSVファイルを選ぶ',
  'app.lr.csv.intro':
    '1サンプル・1標的につき1行です。各行がそれぞれ署名された結果になります。subject列はUSBバーコードスキャナーで入力できます。列のセルをクリックして、各サンプルのQRコードを読み取ってください。',
  'app.lr.csv.ready': '署名できるもの{ok}件。{bad}件は署名されません。直して、もう一度署名してください。',
  'app.lr.csv.empty': 'ファイルの見出し行の下に行がありません。',
  'app.lr.csv.columns':
    'ファイルに次の列がありません：{cols}。どの行にも必要です。テンプレートにはすべての列があります。',
  'app.lr.csv.row': '{line}行目：{problem}',
  'app.lr.csv.sign.other': '{count}件の結果に署名する',
  'app.lr.csv.progress': '{total}件中{done}件に署名しました…',
  'app.lr.csv.needs': 'どの行にも次の列が必要です：',
  'app.lr.csv.col.subject': '送り主がサンプルについて示した証明コード',
  'app.lr.csv.col.sampleId': '送り主のサンプルID',
  'app.lr.csv.col.accession': '貴ラボでのサンプルの参照番号',
  'app.lr.csv.col.typed': 'または上で一度入力すれば全行に使われます',
  'app.lr.csv.col.result.pathogen': '「detected」または「not detected」',
  'app.lr.csv.col.result.match': '「match」または「no match」',
  'app.lr.csv.col.result.lineage': '「consistent」または「excluded」',
  'app.lr.csv.col.other': '比較した記録の証明コード',
  'app.lr.csv.col.parent': '親の証明コード（両親を調べた場合は、もう一方をparent 2に）',
  'app.lr.csv.also.pathogen':
    '次の列もあれば読み込みます：tested（空なら上の日付）、received、ct、「qc: …」の列、replaces、reason。',
  'app.lr.csv.also.match':
    '次の列もあれば読み込みます：tested（空なら上の日付）、received、other sample id、panel、panel version、compared、differing、「qc: …」の列、replaces、reason。',
  'app.lr.csv.also.lineage':
    '次の列もあれば読み込みます：tested（空なら上の日付）、received、panel、panel version、compared、conflicts 1、conflicts 2、「qc: …」の列、replaces、reason。',
  'app.lr.csv.templateHas': 'テンプレートにはすべての列と、例の行が1行あります。',
  'app.lr.csv.readyAll': '署名できるもの{ok}件。',
  'app.lr.tools.run': '{run}回目（全{runs}回）：{first}〜{last}行目、署名{n}件',
  'app.lr.tools.runOne': '{run}回目（全{runs}回）：{first}行目、署名{n}件',
  'app.lr.tools.runDownload': '{run}回目をダウンロード',
  'app.lr.tools.runFailed.other':
    '{run}回目（全{runs}回）を保存できませんでした（{error}）。この回以降は署名されていません：{count}行。一覧には未署名として記載されます。それより前の回は署名済みです。同じファイルをもう一度選んでください。署名済みの行は見つけて飛ばします。',
  'app.lr.tools.unsure.heading': 'レジストリから明確な応答がありません',
  'app.lr.tools.unsure.single':
    'レジストリから明確な応答がありませんでした（{error}）。これらの結果が保存されたかどうかは分かりません。同じファイルをもう一度選んでください。保存済みの行は見つけて飛ばし、残りを署名します。一覧では、これらの行を「未確認」として記載します。',
  'app.lr.tools.unsure.run':
    '{run}回目（全{runs}回）はレジストリから明確な応答がありませんでした（{error}）。保存されたかどうかは分かりません。',
  'app.lr.tools.unsure.before': 'それより前の回は署名済みです。',
  'app.lr.tools.unsure.after': 'それより後の回は署名されていません。',
  'app.lr.tools.unsure.again':
    '同じファイルをもう一度選んでください。保存済みの行は見つけて飛ばし、残りを署名します。一覧では、この回の行を「未確認」として記載します。',
  'app.lr.tools.unsure.waiting':
    'レジストリに接続できず、保存された内容を確認できませんでした。応答があるまで、これ以上は署名しません。少し待ってからもう一度お試しください。',
  'app.lr.tools.unsure.checked':
    'レジストリに確認しました。保存済みの行を見つけられるようになりました。行をもう一度確認してから署名してください。',
  'app.lr.tools.unsure.form':
    'レジストリから明確な応答がありませんでした（{error}）。この結果が保存されたかどうかは分かりません。もう一度「この結果に署名する」をタップしてください。先にレジストリに確認するため、保存済みの結果にもう一度署名することはありません。',
  'app.lr.tools.unsure.formFound':
    'レジストリに確認しました。この結果は保存されていました。「あなたが署名した結果」に表示されています。新たに署名したものはありません。',
  'app.lr.tools.unsigned': '署名されていない行：{n}行。一覧に、それぞれの理由とともに記載します。',
  'app.lr.csv.runs':
    '{n}行を超えています。{n}行までずつ{runs}回に分けて、順に署名します。各回はそれぞれ保存され、回ごとにダウンロードできます。',
  'app.lr.csv.tooMany':
    'このファイルは{rows}行あり、1つのファイルで署名できるのは{size}行ずつ、{n}行までです。何も読み込んでいません。分割して、次のファイルは{next}行目から始めてください。',
  'app.lr.csv.missing': '未入力：{cols}。',
  'app.lr.csv.dupes.other':
    'このうち{count}行は、このブラウザーですでに署名されています。記録、サンプルID、accession、結果が同じです（{rows}行目）。もう一度署名すると、それぞれ2つ目のコピーができます。',
  'app.lr.csv.dupesSkip': 'スキップする（新しい行だけに署名）',
  'app.lr.csv.dupesAgain': 'もう一度署名する',
  'app.lr.csv.nothingNew': '新しく署名するものはありません。',
  'app.lr.tools.skipped.other':
    'このブラウザーで署名済みの{count}行をスキップしました。一覧には、それぞれが署名されたときのコードとともに載っています。',
  'app.lr.form.subjectEnd': 'この証明コードの最後の6文字',
  'app.lr.form.subjectEndCheck':
    '送り主がこのサンプルについて示した証明コード（証明書や記録のページにあります）の最後と一致するか確認してください。',
  'app.lr.problem.unreadable': '読み取れません。',
  'app.lr.problem.format': 'バージョン2のラボ結果ではありません。',
  'app.lr.problem.kind': 'この形式にない種類の結果です。',
  'app.lr.problem.subject': '検査した記録の証明コードは16進数64文字です。',
  'app.lr.problem.sampleId': 'サンプルIDを1行で入力してください。',
  'app.lr.problem.accession': '受付番号を1行で入力してください。',
  'app.lr.problem.method': '方法とそのバージョンを入力してください。',
  'app.lr.problem.panel': 'パネルとそのバージョンを両方入力するか、どちらも空にしてください。',
  'app.lr.problem.tested':
    '検査日は実在する日付です。YYYY-MM-DDで書いてください（03/11/2026は11月3日とも3月11日とも読めます）。',
  'app.lr.problem.received': '受領日は実在する日付で、検査日より後ではいけません。',
  'app.lr.problem.qc': '品質管理の項目には名前と値が必要です。最大8件で、名前は重複できません。',
  'app.lr.problem.result': '結果を選んでください。',
  'app.lr.problem.target': '検査対象を入力してください。',
  'app.lr.problem.sampleType': 'サンプルの種類を入力してください。',
  'app.lr.problem.ct':
    'Ct値は100未満、小数点以下2桁までの数値です（24.1287ではなく24.13）。報告書の表示どおりにファイルで丸めてください。',
  'app.lr.problem.other': 'サンプル自身ではなく、もう一方の記録を証明コードで示してください。',
  'app.lr.problem.parents': '親を1件か2件、証明コードで1回ずつ示してください。サンプル自身の記録は示せません。',
  'app.lr.problem.counts': '数は整数で、比較した数より多くは異なりません。',
  'app.lr.problem.seal': 'マークはA、C、G、Tだけの10～100,000文字です。',
  'app.lr.problem.label': 'マークの名前は1行です。',
  'app.lr.problem.replaces': '置き換える結果を64文字のコードと理由で示してください。',
  'app.lr.problem.form': '数値の様式を選んでください。',
  'app.lr.problem.file': '結果の記述が、ラボが署名したものと違います。',
  'app.lr.problem.issued': '記録の日付が検査日と違います。',
  'app.lr.problem.calls': '署名された数値が結果と合わないか、比較対象を示す数値がありません。',
  'app.lr.problem.signature': '署名を確認できません。この鍵がこの結果のために作った署名ではありません。',
  'app.lr.check.title': 'ラボ結果を確認する',
  'app.lr.check.intro':
    'ラボから受け取った結果ファイルを選んでください。このブラウザで確認します。ラボの名前を調べるよう求めない限り、中身は送信しません。求めた場合も、レジストリに送るのは結果コードだけです。',
  'app.lr.check.choose': '結果ファイルを選ぶ',
  'app.lr.check.viabilityTestOnly':
    'これは生存性試験の結果（不活化工程の前または後の試験）です。今のところテストネットワークだけで使えるため、このページでは読み込みません。',
  'app.lr.check.bad': 'この結果は使えません：{problem}',
  'app.lr.check.looking': '誰の鍵か調べています…',
  'app.lr.check.noSalt':
    'この結果は、結果に付くラボ名にソルトが加えられる前に署名されたため、ラボ名は照会しません。以前の形式の名前リンクでは、ラボがどの記録を検査したかが分かってしまう可能性がありました。署名は引き続き有効です。ラボ名を表示するには、ラボに結果を署名し直すよう依頼してください。',
  'app.lr.check.replacedBy': '同じ鍵で署名された結果{code}に置き換えられています（{reason}）。',
  'app.lr.check.namesOther':
    '結果{code}を置き換えたとしています。その結果はこのファイルにないか、別の鍵で署名されているため、ここではその結果について何も変わりません。',
  'app.lr.check.disputeTitle': '紛争の場合：マークの配列ファイルを確認する',
  'app.lr.check.disputeText':
    'マークを記録したラボは、配列が入ったファイルを保管しています。それを選ぶと、この結果に封印された配列かどうかが分かります。ここで確認し、送信しません。',
  'app.lr.check.disputeChoose': '配列ファイルを選ぶ',
  'app.lr.check.disputeYes':
    '一致しました。この結果の日付までにラボが封印した配列です（{n}文字）。紛争中の植物がこの配列を持つかどうかは、その植物を新たに検査する必要があります。',
  'app.lr.check.disputeNo': 'この結果の封印と一致しません。',
  'app.lr.check.disputeBad': 'そのファイルはマークの配列ファイルではありません。',
  'app.lr.check.add': 'あなたが保有する記録として追加',
  'app.lr.check.addText':
    'このサンプルはあなたの記録の1つとともに送られました。その記録に結果を追加すると、ラボの署名をMidnightで公開できます。そのあと、残りを見せずに結果（例えば「不検出」）を示せます。',
  'app.lr.check.open': '記録を開く',
  'app.lr.check.find': 'このサンプルの送付時に示された記録を探す',
  'app.lr.check.finding': 'あなたの記録を探しています…',
  'app.lr.check.notYours': 'サンプルはこのブラウザのどの記録から来たものでもないため、追加する先がありません。',
  'app.lr.check.yours': 'あなたが署名した結果です。あなたの記録にあります。',
  'app.lr.check.signedHere': 'あなたが署名した結果です。',
  'app.lr.check.autoFinding': 'あなたの記録の中から探しています…',
  'app.lr.panelTitle': 'ラボ結果',
  'app.lr.inReport': 'この報告書に付いたラボの署名済みの結果（{kind}）：',
  'app.lr.out.title': 'この報告書に付ける署名済みの結果（任意）',
  'app.lr.out.text':
    'この送付の記録に、方法とサンプルとともに結び付けます。あなたが署名する記録に封印され、報告書とともに鍵をかけて送られます。育成者は残りを見せずに結果を示せます。',
  'app.lr.f.otherSampleId': 'もう一方のサンプルID',
  'app.lr.f.counts': '（比較したマーカー{compared}、異なるもの{differing}）',
  'app.lr.note.match':
    '一致とは、ラボが比較したマーカーで2つのサンプルが同じ判定になったこと（ラボ自身の基準による）を示します。同じ植物や同じ品種であることは示さず、比較していないマーカーについては何も示しません。',
  'app.lr.note.current':
    'これはラボが署名した内容で、検査日は{tested}です。後の結果で置き換えられることがあります。このサンプルの最新の結果をラボか保有者に確認してください。',
  'app.lr.tools.downloadOne': 'ダウンロード',
  'app.lr.tools.archive': 'すべての結果を1つのファイルでダウンロード（保管用、送付しないでください）',
  'app.lr.tools.withdrawFailed':
    '結果{code}にはまだラボの名前が付いています。撤回に失敗しました（{error}）。{code}を署名したブラウザから、もう一度撤回に署名してください。',
  'app.lr.tools.markFirst': '次の結果に署名する前に、マークの配列ファイルを保存してください。',
  'app.lr.tools.nameRetry': '{n}件の結果にラボの名前を付ける',
  'app.lr.tools.nameLeft': '{named}件に付けました。残り{left}件（{error}）：1分後にもう一度試してください。',
  'app.lr.tools.nameDone': 'さらに{named}件の結果にラボの名前が付きました。',
  'app.lr.form.qcUsual': 'qPCRの通常の実施情報を追加',
  'app.lr.form.otherSampleId': 'もう一方のサンプルID（任意）',
  'app.lr.problem.csvResult': '結果の欄が、この種類の結果で使える値ではありません（病原体検査では検出か不検出）。',
  'app.lr.problem.inconclusive':
    '署名できるのは検出か不検出だけです。判定保留や無効の結果は署名しません。再検査して、その結果に署名してください。',
  'app.lr.problem.future': '検査日が明日より後です。確認してください。',
  'app.lr.problem.duplicate': '同じ受付番号・サンプル・標的が、このファイルの別の行にすでにあります。',
  'app.lr.check.nameText':
    'ラボの名前を表示するために、結果コードをレジストリに送り、ラボ自身の結び付けを調べます。ファイルのそれ以外の内容は送信しません。',
  'app.lr.check.nameFind': 'ラボの名前を調べる',
  'app.lr.check.replaced':
    'ラボはこの結果を後の結果で置き換えました。署名は今も確認できます。これはラボが署名した内容ですが、このサンプルの最新の結果をラボか保有者に確認してください。',
  'app.lr.check.withdrawn':
    'このラボはもうこの結果を支持していません。署名は今も確認できます。後の結果で置き換えられた可能性があります。このサンプルの最新の結果をラボか保有者に確認してください。',
  'app.lr.claim.onlyCall':
    'このクレームの対象は結果だけです。何を検査したか、どの記録と比較したかは、ラボの結果ファイルにあり、このクレームにはありません。そのファイルがあれば選んでください。ここでこのクレームと照合し、送信しません。',
  'app.lr.claim.choose': 'ラボの結果ファイルを選ぶ',
  'app.lr.claim.same': '結果ファイルは、このクレームと同じ署名済みの結果のものです：',
  'app.lr.claim.otherResult': 'そのファイルは別の結果のもので、このクレームの結果ではありません。',
  'app.lr.tools.markLeaveKept':
    'マークの配列ファイルはダウンロードされていません。VeilCoreの別の画面に移っても、戻ればここに表示されたままです。このタブを閉じるか再読み込みすると完全に失われ、紛争で封印を開くことは二度とできません。それでも離れますか？',
  'app.lr.tools.markLeaveBoth':
    'ダウンロードされていないマークの配列ファイルがあります。この画面のファイルは、画面を離れると完全に失われ、紛争で封印を開くことは二度とできません。そのほかのファイルは、このタブを閉じるか再読み込みするまで、このページに表示されたままです。それでも離れますか？',
  'app.lr.tools.markLeave':
    'マークの配列ファイルが保存されていません。今離れると完全に失われ、紛争で封印を開くことは二度とできません。それでも離れますか？',
  'app.lr.problem.ctMissing':
    '検出の結果にCt値がない（Undetermined、N/A、>40）のは矛盾しています。結果とCt値の列が入れ替わっていないか確認してください。',
  'app.lr.problem.bindingSalt':
    'ラボ名のソルトが正しい形式ではありません。16進数64文字で、すべて同じ値ではないものが必要です。',
  // ---- viability (../en/labresult.ts) ----
  'app.lr.kind.viability': '不活化工程の前または後の生存性試験',
  'app.doc.schema.viability': '生存性試験（判定）',
  'app.doc.slot.recovered': '生存微生物の検出（1 あり、0 なし）',
  'app.doc.slot.stage': '採取時点（0 不活化工程の前、1 後）',
  'app.lr.f.stage': '採取時点',
  'app.lr.f.batch': 'バッチまたはロット',
  'app.lr.f.killStep': '不活化工程（送付者の記載どおり）',
  'app.lr.f.recovers': '試験で検出する対象',
  'app.lr.f.portion': '試験に用いた量',
  'app.lr.f.cultures': '培地と培養条件',
  'app.lr.f.culture': '{medium}：{temperature}で{time}',
  'app.lr.f.lod': '検出限界',
  'app.lr.f.count': '結果（報告どおり）',
  'app.lr.f.controls': '対照',
  'app.lr.f.positiveGrew': '陽性対照（{control}）は発育',
  'app.lr.f.negativeClean': '陰性対照は発育なし',
  'app.lr.f.sampled': '採取日',
  'app.lr.f.strain': 'バッチの元になった菌株の記録（証明コード）',
  'app.lr.f.before': '指定している工程前サンプルの結果（コード）',
  'app.lr.stage.before': '不活化工程の前',
  'app.lr.stage.after': '不活化工程の後',
  'app.lr.call.recovered': '生存微生物を検出',
  'app.lr.call.noneRecovered': '生存微生物は検出されず',
  'app.lr.note.noneRecovered':
    'ラボは、{method}（バージョン{version}）、検出限界{lod}の条件で、{portion}から生存微生物を検出しなかったと報告しています。',
  'app.lr.note.recovered': 'ラボは、{method}の条件で、{portion}から生存微生物を検出したと報告しています。',
  'app.lr.note.viabilityLimits':
    'これは、ラボがこの条件で試験した量について見いだしたことであり、それ以上ではありません。試験で検出できるのは、その培地・培養時間・温度で発育し、検出限界を超えるものだけです。損傷を受けた微生物、休眠状態のもの（胞子）、別の条件を必要とするものは発育しないことがあり、試験した量がバッチ全体を代表するとは限りません。サンプルがこのバッチから、バッチがこの菌株から来たことは、送付者の申告です。',
  'app.lr.note.strain': '菌株の記録は証明コードだけで示されています。その記録の内容はこの結果に含まれていません。',
  'app.lr.form.viabilityIntro':
    '熱処理や不活化処理などの不活化工程の前または後に採取したサンプル用です。報告書の記載どおりに入力してください。有効な試験だけに署名してください。陽性対照が発育し、陰性対照を置いた場合はそれが発育しなかったものです。',
  'app.lr.form.read': '判定日（培養終了日）',
  'app.lr.form.batch': 'バッチまたはロットID',
  'app.lr.form.stage': 'サンプルの採取時点',
  'app.lr.form.killStep': '不活化工程：方法と条件',
  'app.lr.form.killStepHelp': '送付者の記載どおりに。例：「蒸気、中心温度95 °Cで30分」',
  'app.lr.form.beforePick': 'このバッチの工程前サンプルの結果（任意）',
  'app.lr.form.beforeCode': 'またはその結果コード',
  'app.lr.form.before': '工程前サンプルの結果コード（任意）',
  'app.lr.form.beforeHelp': 'この結果を、同じバッチの工程前サンプルの結果（貴ラボの署名入り）と結び付けます。',
  'app.lr.form.strain': 'バッチの元になった菌株の記録の証明コード',
  'app.lr.form.strainHelp':
    '送付者から受け取った64文字です。結果に入るのはコードだけで、記録の内容は入りません。サンプルのコードと同じでもかまいません。',
  'app.lr.form.sampled': '採取日',
  'app.lr.form.recovers': '試験で検出する対象（生産菌株、真菌数の合計など）',
  'app.lr.form.portion': '試験に用いた量（ブロス225 mL中のミール25 gなど）',
  'app.lr.form.cultures': '培地と培養条件',
  'app.lr.form.culture.medium': '培地',
  'app.lr.form.culture.time': '時間',
  'app.lr.form.culture.temperature': '温度',
  'app.lr.form.cultureAdd': '培地を追加',
  'app.lr.form.lodValue': '検出限界',
  'app.lr.form.unit': '単位（CFU/g、CFU/25 gなど）',
  'app.lr.form.countValue': '報告どおりの数（任意：方法が数を出さない場合は空欄）',
  'app.lr.form.positive': '陽性対照（微生物と量）',
  'app.lr.form.positiveGrew': '陽性対照',
  'app.lr.form.negativeGrew': '陰性対照',
  'app.lr.control.grew': '発育あり',
  'app.lr.control.noGrowth': '発育なし',
  'app.lr.control.notRun': '実施せず',
  'app.lr.form.qcUsualViability': '通常の試験情報を追加',
  'app.lr.problem.batch': 'バッチまたはロットIDを1行で入力してください。',
  'app.lr.problem.stage': 'サンプルを不活化工程の前と後のどちらで採取したかを選んでください。',
  'app.lr.problem.killStep': '工程後のサンプルには不活化工程（方法と条件）を1行で記載します。',
  'app.lr.problem.before':
    '工程前サンプルの結果は64文字のコードで指定してください。指定できるのは工程後のサンプルだけです。',
  'app.lr.problem.strain': '菌株の記録の証明コード（64文字）を入力してください。',
  'app.lr.problem.sampled': '採取日は実在する日付で、受付日や判定日より後にはできません。',
  'app.lr.problem.portion': '試験に用いた量を入力してください。',
  'app.lr.problem.cultures': '各培地を時間と温度とともに入力してください。1～4件で、重複はできません。',
  'app.lr.problem.lod': '検出限界は0より大きい数値と単位です（指数表記は使わず、1e3ではなく1000と書いてください）。',
  'app.lr.problem.count':
    '生存微生物が検出された場合、数は任意です（増菌培養では数が出ません）。入力する場合は0より大きい値を単位とともに入力してください。検出されなかった場合は数を入力しません。検出限界がそれを示します。',
  'app.lr.problem.countUnitAlone':
    '数を入力するか、単位を消してください。数のない単位は署名されません。方法が数を出さない場合は、両方とも空欄にしてください。',
  'app.lr.problem.controls':
    '対照の結果を選んでください。陽性対照が発育しなかった試験、または陰性対照が発育した試験には署名できません。再試験して、その結果に署名してください。',
  'app.lr.check.paired':
    'バッチ{batch}の工程前サンプルの結果{code}と組になっており、同じ鍵で署名されています。両試験とも「{target}」を対象としています。不活化工程の前：{before}。後：{after}。',
  'app.lr.check.pairBothNone':
    '工程前サンプルで何も検出されていないため、この組は不活化工程によって何かが変わったことを示していません。',
  'app.lr.check.pairMissing':
    '工程前サンプルの結果{code}を指定していますが、選んだファイルの中にありません。2つのファイルを一緒に選ぶと、組として表示されます。',
  'app.lr.check.pairNot':
    '結果{code}を工程前サンプルとして指定していますが、組になりません（鍵、バッチ、菌株の記録、検出対象、採取時点のいずれかが異なるか、工程前サンプルの採取が後になっています）。ここでは両者を結び付けません。',
  'app.lr.claim.viability':
    '生存微生物が検出されなかったというクレームは、方法、培地と培養条件、試験に用いた量、検出限界を示さず、それらがなければほとんど意味を持ちません。また、採取時点も併せて示されない限り、サンプルが不活化工程の前と後のどちらで採取されたかも示しません。これらはすべてラボの結果ファイルにあります。これは試験した量についての所見であり、バッチ全体についてのものではありません。',
  'app.lr.f.belowLod': '< {lod}：検出限界を超えるものは検出されず',
  'app.lr.form.belowLod':
    '検出されなかった場合、数はありません。結果は検出限界未満（例：「< 1 CFU/25 g」）として表示され、0とは表示されません。',
  'app.lr.form.numberHelp': '区切りのない数値：1000、0.5。カンマ、空白、桁区切りの点は使いません。',
  'app.lr.problem.lodNumber':
    '検出限界は区切りのない数値で入力してください。数字と、小数の前の点だけです（1000、0.5）。「1,000」「1.000」「1 000」「0,5」は、異なる数を意味しうるため読み取りません。整数の後に小数がちょうど3桁ある数は桁区切りに見えます。千は1000、2.125は2.1250と入力してください。',
  'app.lr.problem.countNumber':
    '数は区切りのない数値で入力してください。数字と、小数の前の点だけです（4300000、0.5）。「4,300」「4.300」「4 300」「0,5」は、異なる数を意味しうるため読み取りません。整数の後に小数がちょうど3桁ある数は桁区切りに見えます。四千三百は4300と入力してください。',
  'app.lr.check.pairMethodSame':
    '両方とも同じ方法（{method}）を用いているため、工程前サンプルは、この方法が不活化工程の前にこのバッチから何かを検出したことを示します。工程後の試験が処理済みの材料からそれを検出できたかどうかは、その試験自体の陽性対照が示します。',
  'app.lr.check.pairMethodsDiffer':
    '2つの試験は異なる方法を用いています（前：{before}、後：{after}）。そのため工程前サンプルが示すのは、不活化工程の前にこのラボが検出したものをバッチが含んでいたことだけで、工程後サンプルの方法がこの材料からそれを検出できることではありません。',
  'app.lr.check.pairWithdrawnBefore':
    '工程前サンプルの結果{code}を指定していますが、その結果は同じ鍵で署名された結果{by}によって取り下げられています。両者はもう組として扱われません。',
  'app.lr.check.pairReplacedBefore':
    '工程前サンプルの結果{code}を指定していますが、その結果は同じ鍵で署名された結果{by}に置き換えられています。両者はもう組として扱われません。新しい結果を確認してください。',
  'app.lr.check.pairWithdrawnAfter':
    'この結果は同じ鍵で署名された結果{by}によって取り下げられているため、工程前サンプルの結果{code}とはもう組として扱われません。',
  'app.lr.check.pairReplacedAfter':
    'この結果は同じ鍵で署名された結果{by}に置き換えられているため、工程前サンプルの結果{code}とはもう組として扱われません。新しい結果を確認してください。',
  'app.lr.check.pairSelfBefore':
    'この結果は工程前サンプルの結果{code}を組の相手として指定していますが、同じ鍵で署名されたこの結果自身がその結果を置き換えています。置き換えた結果とは組として扱われません。',
  'app.lr.check.pairSelfAfter':
    'この結果は、同じ鍵で署名された工程前サンプルの結果{code}自身によって置き換えられているため、両者はもう組として扱われません。',
  'app.lr.f.noCount': '生存微生物を検出（数の報告なし）',

  // ---- claims on a genotype comparison or parentage check (veilcore/marker-claims.ts) ----
  'app.marker.offer.differing': '異なるマーカー数：…以上',
  'app.marker.offer.compared': '比較したマーカー数：…以上',
  'app.marker.offer.conflictsFirst': '親1との矛盾：…以下',
  'app.marker.offer.conflictsSecond': '親2との矛盾：…以下',
  'app.marker.offer.call': 'ラボの判定：{call}',
  'app.marker.callPublish': 'ラボの判定をそのまま公開します：{call}。',
  'app.marker.rounded.down':
    '正確な数を非公開にするため、ラボの数（{sealed}）を切り下げて入力しています。変更できます。',
  'app.marker.rounded.up': '正確な数を非公開にするため、ラボの数（{sealed}）を切り上げて入力しています。変更できます。',
  'app.marker.exactRepeat': 'これらの試料について既に公開されている正確な数：{n}件。',
  'app.marker.panelAlready': 'この結果が示す試料について既に公開されている内容：{list}。',
  'app.marker.panelItem': '{claim}（{result}）',
  'app.marker.thisResult': 'この結果',
  'app.marker.resultNamed': '結果 {accession}、{panel}',
  'app.marker.copyAll': '{n}件のクレームをまとめたリンクをコピー',
  'app.marker.exactWarn.atLeast':
    'これは成り立つ下限のうち最も高いものです。同じ数への上限と合わせると、数が確定します。既知の参照との正確な数を複数合わせると、遺伝子型を絞り込めることがあります。丸めた数のほうが示す情報は少なくなります。',
  'app.marker.exactWarn.atMost':
    'これは成り立つ上限のうち最も低いものです。同じ数への下限と合わせると、数が確定します。既知の参照との正確な数を複数合わせると、遺伝子型を絞り込めることがあります。丸めた数のほうが示す情報は少なくなります。',
  'app.marker.pairWarn':
    'この結果について、ラボの判定と数の両方が公開されることになります。ラボ自身の判定基準を通じて、両者で数が両側から絞り込まれます。',
  'app.marker.pairsPublic': 'ラボの判定と数の両方が公開されている結果：{n}件。',
  'app.marker.source.checking': 'ラボがこれらの数に署名したか確認しています…',
  'app.marker.source.unnamed':
    'ある鍵がこれらの数に署名していますが、特定の一つのラボとは結び付いていません。保有者自身の数としてお読みください。',
  'app.marker.source.withdrawn':
    'これらの数に署名したラボは、その後この結果を取り下げています。保有者自身の数としてお読みください。',
  'app.marker.source.labCall': 'ラボが署名した結果による、ラボの判定です。品種についての判断ではありません。',
  'app.marker.line.differing': '異なるマーカー数：{n}以上',
  'app.marker.line.compared': '比較したマーカー数：{n}以上',
  'app.marker.line.conflictsFirst': '親1との矛盾：{n}以下',
  'app.marker.line.conflictsSecond': '親2との矛盾：{n}以下',
  'app.marker.joined.differing': '異なるマーカー数：比較した{n}以上のうち{m}以上',
  'app.marker.joined.conflictsFirst': '親1との矛盾：比較した{n}マーカー以上のうち{m}以下',
  'app.marker.joined.conflictsSecond': '親2との矛盾：比較した{n}マーカー以上のうち{m}以下',
  'app.marker.source.lab': 'ラボが署名した結果による、ラボの数です。数であって、品種についての判断ではありません。',
  'app.marker.source.holder': 'これらの数へのラボの署名はここで確認できません。保有者自身の数としてお読みください。',
  'app.marker.more.title': '同じ記録についての、このリンクに含まれる他のクレーム',
  'app.marker.limits.title': 'これらのクレームが示さないこと',
  'app.marker.limits.examine':
    'これらはラボが署名した数です。二つの品種が区別できるかどうかは、審査機関がマーカーデータそのものから判断します。これはその審査に代わるものではありません。',
  'app.marker.limits.oneParty':
    '両方の試料を検査した一者が必要です（ここではラボ）。どちらも見せないマーカーデータを二者で比べることはできません。',
  'app.marker.limits.labWord':
    'ラボの署名により、これらはラボの数になります。数が正しいことや、方法が適切であることを示すものではありません。',
  'app.marker.limits.meaning':
    '一致は、比較していないマーカーについて何も示さず、二つの試料が同じ植物・動物・品種であることも示しません。「示された親と矛盾なし」は、由来の証明ではありません。',
  'app.marker.limits.which': 'どの記録を比較したか、方法、パネルはラボの結果ファイルにあり、クレームには含まれません。',
  'app.marker.limits.later':
    '署名された時点の結果についてのものです。ラボがその後訂正したり、再検査したりしている可能性があります。',
  'app.marker.limits.size':
    '一つの記録が持てる数は16までです。大規模なSNP比較はラボ自身の計算であり、ここで扱うのはその数だけです。',
  'app.marker.limits.opening':
    '記録の数とそのフィールド秘密を持つ人は、それらを公開できます。保有者だけでなくラボも同様です。',
  'app.lr.note.sample':
    'ラボは、この記録で受け取ったサンプルを検査しました。この結果は、誰がサンプルを採取したかも、この記録の材料から採ったものかも示しません。また、検査した部分にだけ当てはまります。',
  'app.lr.note.governs':
    'ラボ自身の報告書の要約です。正式な内容は、受付番号{accession}についてのラボ自身の報告書に従います。',
} satisfies Partial<AppTranslation>;
