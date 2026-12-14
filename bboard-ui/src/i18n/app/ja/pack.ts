// 記録アプリ（日本語）：当局向け提出資料（../en/pack.ts）。
// こちらの記録は常に「VeilCoreの記録」「VeilCore ID」と書き、「登録」は国の品種登録だけに使う。
// DRAFT: machine-assisted, to be checked by a fluent speaker before publishing (docs/translations/README.md).
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const pack = {
  'app.pack.home': 'REPROCANN / SEDRONAR 向け提出資料',
  'app.pack.more': '当局向けの提出資料',
  'app.pack.title': 'REPROCANN / SEDRONAR 向け提出資料',
  'app.pack.intro':
    'アルゼンチンの医療用大麻団体向けです。半年ごとの申告と生産記録の補足資料として、ある期間のVeilCoreの記録が示す内容をまとめ、足りないものを示し、各VeilCoreの記録の確認リンクを付けます。確認・署名・送付はご自身で行ってください。',
  'app.pack.form.period': '期間',
  'app.pack.form.periodSix': '直近6か月',
  'app.pack.form.periodPermit': '許可の1年間',
  'app.pack.form.periodOther': 'その他の日付',
  'app.pack.form.permitStart': '許可の開始日',
  'app.pack.form.from': '開始',
  'app.pack.form.to': '終了',
  'app.pack.form.badPeriod': '開始日は終了日と同じか、それより前の日にしてください。',
  'app.pack.form.association': '団体名',
  'app.pack.form.preparedBy': '作成者',
  'app.pack.form.countsTitle': '株数',
  'app.pack.form.countsHelp':
    '申告する数値を入力してください。下の合計は目安にすぎません。封印済みの栽培バッチの合計は在庫数ではありません。',
  'app.pack.form.sumsPlants':
    'この期間の日付の栽培バッチを合計すると {plants} 株です（この数のあるバッチ：{batches} 件中 {counted} 件）。',
  'app.pack.form.sumsFlower': '開花中は合計 {inFlower} 株です（この数のあるバッチ：{batches} 件中 {counted} 件）。',
  'app.pack.form.sumsNone': 'この期間の日付の栽培バッチには、封印された株数がありません。',
  'app.pack.form.plants': '総株数',
  'app.pack.form.inFlower': '開花中の株数',
  'app.pack.form.patients': '紐づく患者数',
  'app.pack.form.patientsHelp':
    '数値のみで、氏名は入力しません。この資料の作成にだけ使われ、保存されず、VeilCoreにもほかの誰にも送られません。',
  'app.pack.form.badNumber': '整数を入力するか、空欄のままにしてください。',
  'app.pack.form.lang': '資料の言語',
  'app.pack.form.make': '資料を作成',
  'app.pack.form.making': '各VeilCoreの記録の日付を確認しています…',
  'app.pack.form.print': '印刷またはPDFとして保存',
  'app.pack.form.printHelp': '印刷画面で「PDFに保存」とA4用紙を選んでください。',
  'app.pack.form.linksWarn':
    'これらのリンクは、PDFを開いた人に各記録の封印した内容を見せます。栽培場所を封印していればそれも含まれます。不要なら「IDと証明コードのみ」を選んでください。記録：{list}。',
  'app.pack.form.linksLocal': '一部はこの端末だけに保管されています。資料を送ると、その内容が端末の外に出ます。',
  'app.pack.form.none': 'このブラウザには、この期間の日付の栽培バッチも収穫ロットもありません。',
  'app.pack.form.failed': '資料を作成できませんでした：{reason}',
  'app.pack.doc.title': '半年ごとの報告と生産記録のための補足資料',
  'app.pack.doc.sub': '団体自身のVeilCoreの記録から作成。',
  'app.pack.doc.notFormShort': '公式の様式ではありません。',
  'app.pack.doc.rules':
    '半年ごとの宣誓申告とロットごとのクロマトグラフィー報告（保健省決議800/2021 第4条の3「Personas jurídicas permitidas」の項 f号。保健省決議1780/2025により追加）、および栽培計画の生産記録（同項 h号）のため。保健省決議376/2026 第17条によりSEDRONARに権限が委任されています。',
  'app.pack.doc.association': '団体：{name}',
  'app.pack.doc.preparedBy': '作成者：{name}',
  'app.pack.doc.period': '期間：{from}〜{to}',
  'app.pack.doc.made': '{at}に、このブラウザの{records}から作成。',
  'app.pack.doc.records.other': 'VeilCoreの記録 {count} 件',
  'app.pack.doc.pageOf': '{page} / {pages} ページ',
  'app.pack.doc.gapsTitle': '送る前の内部リスト（印刷されません）',
  'app.pack.doc.gapsNone': 'これらのVeilCoreの記録から見て、不足はありません。',
  'app.pack.doc.variety': '1. 使用した登録品種',
  'app.pack.doc.varietyHelp':
    '栽培バッチが指す植物または系統です。登録番号は団体が示したもので、VeilCoreの記録に封印したものか、この用紙に手書きで記入したものです。公式の登録簿とは照合されていません。',
  'app.pack.doc.col.variety': '品種',
  'app.pack.doc.col.registration': '品種の登録番号',
  'app.pack.doc.col.record': 'VeilCore ID',
  'app.pack.doc.regNone': 'VeilCoreに番号の記載なし',
  'app.pack.doc.regPending': '申請中、未登録（{file}）',
  'app.pack.doc.regStated': '団体の記載：{text}',
  'app.pack.doc.varietyNone': 'これらのVeilCoreの記録の栽培バッチは、元になるVeilCoreの記録を指していません。',
  'app.pack.doc.sourceMissing': '{name}（VeilCore ID {id}）：栽培バッチが指していますが、このブラウザにはありません。',
  'app.pack.doc.plants': '2. 株数',
  'app.pack.doc.plantsTotal': '総株数',
  'app.pack.doc.plantsFlower': '開花中の株数',
  'app.pack.doc.notGiven': '未記入',
  'app.pack.doc.typed': '資料の作成時に担当者が申告した数値です。封印済みのVeilCoreの記録からではありません。',
  'app.pack.doc.sums':
    'VeilCoreによる参考の合計：この資料に印刷された栽培バッチの合計は {plants} 株、うち開花中 {inFlower} 株です。これらの記録の計算であり、団体が申告する数値ではありません。バッチの合計は在庫数ではありません。',
  'app.pack.doc.patients': '3. 紐づく患者',
  'app.pack.doc.patientsNote':
    '数値のみで、資料の作成時に担当者が入力したものです。どのVeilCoreの記録にも含まれず、VeilCoreには送られていません。',
  'app.pack.doc.production': '4. 生産記録',
  'app.pack.doc.productionHelp':
    '各段階は団体が封印したVeilCoreの記録で、一つ前の記録を指しています。このつながりは保有者自身の申告で、指しているVeilCoreの記録と照合する人はいません。',
  'app.pack.doc.col.step': '段階',
  'app.pack.doc.col.name': '名前とVeilCore ID',
  'app.pack.doc.col.date': '日付',
  'app.pack.doc.col.figures': '数値（封印どおり）',
  'app.pack.doc.col.about': '対象',
  'app.pack.doc.outside': 'この期間より前の日付です。期間内の収穫ロットがこれを対象にしています。',
  'app.pack.doc.batchFigures': '{plants} 株、うち開花中 {inFlower} 株',
  'app.pack.doc.batchNoFigures': '株数の封印なし',
  'app.pack.doc.lotFigures': '収穫 {plants} 株',
  'app.pack.doc.plan': '栽培計画：{plan}',
  'app.pack.doc.harvested': '申告された収穫日：{date}',
  'app.pack.doc.form': '製品の形態：{form}',
  'app.pack.doc.planted': '申告された植え付け日：{date}',
  'app.pack.doc.material': '植えたもの：{material}',
  'app.pack.doc.materialFrom': '繁殖材料の入手元：{from}',
  'app.pack.doc.materialLot': '繁殖材料のロットまたはラベル：{lot}',
  'app.pack.doc.license': '免許番号：{license}',
  'app.pack.doc.chromatography': '5. 収穫ロットごとのクロマトグラフィー報告',
  'app.pack.doc.chromatographyHelp':
    'ロットを対象とするVeilCoreの記録として封印された検査報告書または分析証明書です。数値は、ラボの署名が確認でき、そのラボが特定できる場合にだけ表示します。',
  'app.pack.doc.lot': 'ロット {lot}',
  'app.pack.doc.labSigned': 'ラボが署名した結果です。{signer}',
  'app.pack.doc.document':
    '封印済みの文書：「{title}」。報告書はラボのファイルで、その内容はこの資料ではなく、そのファイルにあります。',
  'app.pack.doc.labUnnamed':
    'ラボの署名が付いていますが、ここではその背後のラボを特定できないため、数値は表示しません。',
  'app.pack.doc.missing': 'このロットについてのクロマトグラフィー報告はVeilCoreに封印されていません。',
  'app.pack.doc.proofs': '6. 証明コード、確認リンク、日付',
  'app.pack.doc.proofsHelp':
    '各確認リンクは、誰でも無料で、アカウントなしで開けます。VeilCoreの記録は、遅くともその日付までにファイルと内容を保有していたことを示します。記録の内容が正しいことは示しません。',
  'app.pack.doc.recordId': 'VeilCore ID {id}',
  'app.pack.doc.proofCode': '証明コード',
  'app.pack.doc.checkLink': '確認リンク',
  'app.pack.doc.onPaper':
    '紙の場合：QRコードを読み取るか、{site}/verify を開いてVeilCore ID {id} と上の証明コードを入力してください。',
  'app.pack.doc.noLink': '確認リンクなし：このVeilCoreの記録はまだ封印されていません。',
  'app.pack.doc.local': '団体の端末だけに保管。',
  'app.pack.doc.dateRests': '日付の根拠',
  'app.pack.role.source': '元の記録',
  'app.pack.role.grow-batch': '栽培バッチ',
  'app.pack.role.harvest-lot': '収穫ロット',
  'app.pack.role.report': '検査報告書',
  'app.pack.doc.notForm':
    'この書類は公式の様式ではなく、宣誓申告として出す半年ごとの報告の代わりにもなりません。補足資料です。VeilCoreは保健省、REPROCANN、SEDRONARとは関係がなく、団体に代わって何かを提出することもありません。団体が自分で確認し、署名し、送ります。',
  'app.pack.doc.handover':
    'このブラウザにあるVeilCoreの記録だけから作成しました。別の担当者の端末で封印されたVeilCoreの記録は、その人のバックアップからここに復元した場合にだけ含まれます。',
  'app.pack.doc.signSign': '署名',
  'app.pack.doc.signName': '氏名（楷書）',
  'app.pack.doc.signRole': '資格（法定代表者／技術責任者）',
  'app.pack.doc.signDate': '日付',
  'app.pack.date.unsealed': '封印されていないため、日付はありません。',
  'app.pack.date.none': 'まだどのネットワークでも日付が付いていません。',
  'app.pack.date.unchecked':
    '資料の作成時に日付を確認できませんでした。1分ほどしてから資料をもう一度作成してください。',
  'app.pack.date.pending':
    'バッチに入っています。資料の作成時、このブラウザにはそのバッチについて使えるMidnightのトランザクションがありませんでした。',
  'app.pack.date.test': 'テストネットワークです。練習用のデータで、本当の日付ではありません。',
  'app.pack.date.checked':
    '{where}：資料の作成時にこのブラウザが確認しました。バッチのルートはトランザクション {tx}、ブロック {block}、{at} にあります。{test}',
  'app.pack.date.failed':
    '{where}：確認できませんでした。このブラウザがトランザクションを照会したところ、VeilCoreの登録サーバーの報告と一致しませんでした。その日付に頼らないでください。理由は確認リンクで分かります。',
  'app.pack.date.reported':
    '{where}：VeilCoreの登録サーバーによれば {date}。このブラウザでは確認していません。確認リンクで照会されます。{test}',
  'app.pack.date.noTime': '時刻の記載なし',
  'app.pack.date.bitcoin':
    'Bitcoin：VeilCoreの登録サーバーによれば、バッチのルートはBitcoinのブロック {block} にあります（{at}）。バッチのOpenTimestampsファイルで確認してください。',
  'app.pack.date.bitcoinPending': 'Bitcoin：スタンプは保留中で、まだBitcoinのブロックに入っていません。',
  'app.pack.date.tsa':
    'RFC 3161：バッチのルートには {tsa} のタイムスタンプがあり、トークンの記載では {at} です。トークンはこのブラウザでバッチのルートと照合済みで、このVeilCoreの記録の包含証明がそのルートにつないでいます。',
  'app.pack.date.tsaUnnamed': 'タイムスタンプ局',
  'app.pack.date.tsaNotCompared':
    'このブラウザがMidnightでの日付を確認できなかったため、このタイムスタンプはその日付と比較していません。MidnightまたはBitcoinでの日付を確認したら、それを頼りにしてください。タイムスタンプで記録の日付を早めることはできません。',
  'app.pack.date.tsaDisagree':
    '日付が食い違っています：このタイムスタンプは、このブラウザが確認したMidnightでの日付（{at}）より24時間を超えて前です。Midnightでの日付を頼りにしてください。タイムスタンプで記録の日付を早めることはできません。バッチがMidnightやBitcoinで数日遅れて日付を付けられることもあるため、これだけではタイムスタンプが誤っているとは言えません。',
  'app.pack.date.tsaQualified':
    'VeilCoreの登録サーバーは、その局が {scheme} の適格事業者だとしています。それに頼る前に、トラストリストをご自身で確認してください。',
  'app.pack.gap.chromatography': 'ロット {lot}：クロマトグラフィー報告がありません。',
  'app.pack.gap.registration': '{name}：品種の登録番号が入力されていません。',
  'app.pack.gap.source': '{name}：栽培バッチが指していますが、このブラウザにはありません。',
  'app.pack.gap.replaced':
    '{name}：訂正で置き換えられ、その最新版がこのブラウザで見つからないため、パックには含めません。',
  'app.pack.gap.noBatches': 'この期間の日付の栽培バッチはありません。',
  'app.pack.gap.noLots': 'この期間の日付の収穫ロットはありません。',
  'app.pack.gap.plants': '総株数：未記入です。',
  'app.pack.gap.inFlower': '開花中の株数：未記入です。',
  'app.pack.gap.plantsPartial.other': '期間内の栽培バッチ {count} 件に、封印された株数がありません。',
  'app.pack.gap.inFlowerPartial.other': '期間内の栽培バッチ {count} 件に、封印された開花中の株数がありません。',
  'app.pack.gap.patients': '紐づく患者数：未記入です。',
  'app.pack.gap.undated.other': 'VeilCoreの記録 {count} 件は、この資料ではMidnightの日付がありません。',
  'app.pack.gap.unchecked.other':
    '{count} 件の日付はVeilCoreの登録サーバーによるもので、このブラウザはMidnightのメインネットワークで確認していません。',
  'app.pack.gap.testing.other':
    'VeilCoreの記録 {count} 件は、VeilCoreコントラクトのバージョン2で日付が付けられています。このバージョンはVeilCoreのテスト専用で記録用ではないため、その日付は信頼できません。',
  'app.pack.gap.locked.other':
    'このブラウザのVeilCoreの記録 {count} 件は鍵がかかっており（このブラウザにない鍵で封印）、除外されています。',
  'app.pack.form.printedHelp': '資料に印刷されます。',
  'app.pack.form.links': '確認リンク',
  'app.pack.form.linksPlain': 'IDと証明コードのみ（推奨）',
  'app.pack.form.linksDetails': '各記録の封印した内容を含める',
  'app.pack.form.linksPlainHelp':
    'リンクを開いた人は、各VeilCoreの記録の日付を確認できます。封印した内容はリンクに入りません。',
  'app.pack.form.attach':
    '送るときは、次のファイルを封印したときのまま、変更せずに添付してください：{list}。検査する人が各ロットと各報告の内容を見るのに必要です。',
  'app.pack.doc.notCovered':
    '対象外：利用者名簿、医療責任者の報告、栽培計画の移動と保管、栽培場所、輸送書類。これらは別に提出します。',
  'app.pack.doc.dateWritten': '書類の日付：{date}',
  'app.pack.doc.dateNet': 'Midnight上の日付：{date}',
  'app.pack.doc.dateNetReported': 'Midnight上の日付：{date}（VeilCoreの記録サーバーの報告）',
  'app.pack.doc.dateNetNone': 'Midnight上の日付：まだありません',
  'app.pack.doc.netLater':
    'Midnight上の日付が書類の日付より後です。このVeilCoreの記録が示すのは、{date}の時点で存在していたことだけです。',
  'app.pack.doc.netAfterPeriod':
    'Midnight上の日付が期間の終わりより後です。このVeilCoreの記録が示すのは、{date}の時点で存在していたことだけです。',
  'app.pack.doc.at': '{date} {time} {zone}',
  'app.pack.doc.labUnvetted':
    '{signer}。その鍵を誰が持っているかVeilCoreは確認していないため、数値はここに表示しません。',
  'app.pack.doc.labSignatureLaw':
    'VeilCore内のラボの署名は電子署名（アルゼンチン法律25.506 第5条）であり、デジタル署名ではありません。効力があるのはラボ自身の報告です。',
  'app.pack.doc.qrLabel': 'QRコード：VeilCore ID {id} の確認リンク',
  'app.pack.doc.linkNoOwner':
    '確認リンクが示すのは、VeilCoreの記録がある日付の時点で存在していたことです。誰が持っているかは示しません。IDと証明コードを知っていれば誰でも引用できます。求められたら、団体は自分だけが保管しているもので、それを持っていることを示します。各VeilCoreの記録の封印したファイルと封印した内容で、同じ証明コードが再び得られます。植物の記録なら、ブラウザからMidnight上の証明の依頼に答えることもできます。',
  'app.pack.doc.linksPlain':
    'リンクには各VeilCoreの記録のIDと証明コードだけが入っています。日付は示しますが、封印した内容は示しません。',
  'app.pack.doc.linksDetails': 'リンクには各VeilCoreの記録の封印した内容が入っています。開いた人はそれを見られます。',
  'app.pack.doc.attachTitle': '7. 添付ファイル',
  'app.pack.doc.attachHelp':
    '団体はこれらのファイルを封印したときのまま、変更せずに添付します。ファイルが封印したものと同じか確認するには、封印した内容を含む書類のリンクが必要です。団体に求めてください。そのページがファイルを封印したものと比べます。',
  'app.pack.doc.attachHelpDetails':
    '団体はこれらのファイルを封印したときのまま、変更せずに添付します。ファイルが封印したものと同じか確認するには、そのVeilCoreの記録の確認リンクを開いてファイルを選んでください。',
  'app.pack.doc.col.file': 'ファイル',
  'app.pack.doc.col.fileOf': 'VeilCoreの記録',
  'app.pack.doc.col.sha': 'ファイルのコード（SHA-256）',
  'app.pack.doc.signScope':
    'この署名により、団体は、この資料にある総株数、開花中の株数、関係する患者数、および自分のVeilCoreの記録に書いた内容が正しいことを、自らの責任で申告します。VeilCoreの参考の合計、Midnight上の日付、証明コード、確認リンクはVeilCoreが作成したもので、誰でも確認できます。団体の申告ではありません。',
  'app.pack.gap.netLater.other':
    '{count}件のVeilCoreの記録が、対象の日付（書類の日付、廃棄の場合は廃棄日）から1週間以上後にMidnight上で日付が付けられています。資料に印を付けています。',
  'app.pack.doc.netLaterShort': '書類の日付より後',
  'app.pack.doc.netAfterPeriodShort': '期間より後',
  'app.pack.doc.dateGiven': '団体が示した日付：{date}',
  'app.pack.doc.dateNetFailed': 'Midnight上の日付：確認できていません（確認リンクを参照）',
  'app.pack.gap.leftOut.other':
    '{count}件のVeilCoreの記録は印刷されません。封印されていないか、Midnight上の日付を待っているか、日付を確認できませんでした。数分後に資料を作り直し、変わらなければ送る前に直してください。',
  'app.pack.doc.regByHand': '______________（手書きで記入）',
  'app.pack.form.nothingToPrint':
    'まだ印刷するものがありません。この期間の栽培ロットや収穫ロットにMidnight上の日付があるものはありません。封印したばかりなら、数分後に資料を作り直してください。',
  // A harvest lot's lot sheet (LotSheetPage.tsx): for hemp licensees, Res. ARICCAME 69/2026, Anexo V, art. 12; for an association, inc. h of Res. MS 800/2021 art. 4 ter (docs/argentina-rules.md).
  'app.lotsheet.open': 'ロットシートを印刷する',
  'app.lotsheet.title': 'ロットシート',
  'app.lotsheet.intro':
    'この収穫ロット1つ分のページです。ロットについて記録した内容と、つながっている記録を、それぞれの確認リンクとMidnight上の日付とともに載せます。このブラウザの中で作ります。ヘンプの免許保有者向けには、Res. ARICCAME 69/2026 の Anexo V, art. 12 にあるロットシートのひな形に沿っています。REPROCANN の団体にとっては、生産記録の裏付け資料になります（保健省決議800/2021 第4条の3 h号）。',
  'app.lotsheet.notLot':
    'このページは、この端末にある収穫ロットのためのものです。この記録は収穫ロットではないか、ここにありません。',
  'app.lotsheet.back': 'ロットに戻る',
  'app.lotsheet.form.who': '上部に印刷する内容（任意）',
  'app.lotsheet.form.whoHelp':
    'この印刷のためだけに入力します。保存も送信もされません。空欄のままなら、手書きで記入する線が印刷されます。',
  'app.lotsheet.form.lang': 'シートの言語',
  'app.lotsheet.form.make': 'ロットシートを作る',
  'app.lotsheet.form.failed': 'ロットシートを作れませんでした：{reason}',
  'app.lotsheet.doc.title': 'ロットシート',
  'app.lotsheet.doc.lot': 'ロット {id}',
  'app.lotsheet.doc.statement':
    '封印した人がVeilCoreに記録したとおりのロットの内容です。VeilCoreは、封印した人自身の申告に日付を付けます。内容を確認した人はいません。',
  'app.lotsheet.doc.rule':
    'ヘンプの免許保有者向け（Res. ARICCAME 69/2026）：Anexo V, art. 12 のロットシートのひな形（12.1〜12.21）に沿っており、ロットごとに保つ項目（Anexo V, art. 6）も同じです。REPROCANN の団体向け：生産記録の裏付け資料です（保健省決議800/2021 第4条の3 h号。保健省決議1780/2025により追加）。この規則にロットシートの書式の定めはありません。記録のない行は、手書きで記入するために空けてあります。',
  'app.lotsheet.doc.made':
    '{at}、このブラウザにある記録から作成。日付を調べるために、各記録の証明コードだけを使いました。',
  'app.lotsheet.doc.who': '免許保有者または団体',
  'app.lotsheet.doc.data': 'ロットの内容',
  'app.lotsheet.doc.dataHelp':
    '封印した人が、ロットまたはその元の栽培バッチに記録したとおりです。株数と重量は入力されたとおりで、誰かが測ったものではありません。',
  'app.lotsheet.doc.byHand': '記録にありません。手書きで記入するために空けてあります。',
  'app.lotsheet.doc.onBatch': '{batch}の記録による',
  'app.lotsheet.doc.fromSource': '栽培バッチの遺伝資源の記録による',
  'app.lotsheet.doc.wet': '収穫時の生重量（刈り取ったままの株全体）：{g} g',
  'app.lotsheet.doc.dry': '乾燥重量（保管時）：{g} g',
  'app.lotsheet.doc.discarded': 'このロットの廃棄記録より：{n}',
  'app.lotsheet.doc.discardedBatch': '栽培バッチ{batch}の廃棄記録より：{n}',
  'app.lotsheet.doc.discardedBatchNote':
    '栽培バッチの廃棄はバッチ全体の数です。そのバッチからは他のロットもできている場合があります。',
  'app.lotsheet.doc.discardCount': '株数：',
  'app.lotsheet.doc.recordLine': '{name}（VeilCore ID {id}）',
  'app.lotsheet.doc.missing':
    'このロットまたはその栽培バッチが挙げていますが、この端末にはありません：{name}（VeilCore ID {id}）。',
  'app.lotsheet.doc.records': 'VeilCoreの記録：確認リンクと日付',
  'app.lotsheet.doc.not':
    'このシートは公式の様式ではありません。ロットの記録、輸送書類、そのほか当局が発行または求める書類の代わりにはならず、VeilCoreが当局に何かを報告することもありません。',
  'app.lotsheet.doc.dateGiven': '封印した人が示した日付：{date}',
  'app.lotsheet.doc.local': '封印した人の端末にだけ保存。',
  'app.lotsheet.role.source': '元の遺伝資源',
  'app.lotsheet.role.grow-batch': '栽培バッチ',
  'app.lotsheet.role.harvest-lot': 'このロット',
  'app.lotsheet.role.report': '検査報告書',
  'app.lotsheet.role.document': '譲渡書類',
  'app.lotsheet.role.discard': '廃棄した株・植物材料',
  'app.lotsheet.i.1': '法人名',
  'app.lotsheet.i.2': '納税者番号（CUIT）',
  'app.lotsheet.i.3': '法定代表者',
  'app.lotsheet.i.4': '技術責任者',
  'app.lotsheet.i.5': '連絡先',
  'app.lotsheet.i.6': '免許番号',
  'app.lotsheet.i.7': 'ロットID',
  'app.lotsheet.i.8': '施設',
  'app.lotsheet.i.9': '区画または生産単位',
  'app.lotsheet.i.10': '品種',
  'app.lotsheet.i.11': '繁殖材料',
  'app.lotsheet.i.12': '播種・植え付け日',
  'app.lotsheet.i.13': '収穫日',
  'app.lotsheet.i.14': '収穫した株数',
  'app.lotsheet.i.15': '廃棄した株数',
  'app.lotsheet.i.16': '得られたバイオマス（収穫後の生重量、調製後の乾燥重量）',
  'app.lotsheet.i.17': '得られた花序（収穫後の生重量、調製後の乾燥重量）',
  'app.lotsheet.i.18': '分析結果（分析証明書）',
  'app.lotsheet.i.19': '記録された移動',
  'app.lotsheet.i.20': '仕向け先',
  'app.lotsheet.i.21': '備考',
  // Combined and split lots, in the pack and on the lot sheet.
  'app.pack.doc.combinedFrom': '統合元のロット：{lots}',
  'app.pack.doc.splitFrom': '分割元のロット：{lot}',
  'app.lotsheet.doc.combinedFrom': '統合元のロット {lots}',
  'app.lotsheet.doc.splitFrom': 'ロット {lot} の一部',
  'app.lotsheet.role.origin-lot': '元のロット',
  'app.pack.role.discard': '廃棄',
  'app.pack.doc.lotWet': '生重量 {g} g',
  'app.pack.doc.lotDry': '乾燥重量 {g} g',
  'app.pack.doc.discardPlants': '廃棄 {plants} 株',
  'app.pack.doc.discardGrams': '廃棄 {g} g',
  'app.pack.doc.discarded': '申告された廃棄日：{date}',
  'app.pack.doc.discardMaterial': '廃棄したもの：{material}',
  'app.pack.doc.weightHow.weighed': '重量：計量した',
  'app.pack.doc.weightHow.estimated': '重量：推定した',
  'app.pack.doc.totals': 'この期間の合計',
  'app.pack.doc.total.batches': '栽培バッチ',
  'app.pack.doc.total.plants': 'それらの栽培バッチの株数',
  'app.pack.doc.total.lots': '元の収穫ロット',
  'app.pack.doc.total.harvested': '収穫した株数',
  'app.pack.doc.total.wet': '生重量',
  'app.pack.doc.total.dry': '乾燥重量',
  'app.pack.doc.total.combined': '他のロットから統合したロット',
  'app.pack.doc.total.split': '分割したロットの一部',
  'app.pack.doc.total.discards': '記録した廃棄',
  'app.pack.doc.total.plantsDiscarded': '廃棄した株数',
  'app.pack.doc.total.gramsDiscarded': '廃棄した重量',
  'app.pack.doc.totalGrams': '{g} g',
  'app.pack.doc.totalPartial': '（VeilCoreの記録 {of} 件のうち {counted} 件に記載）',
  'app.pack.doc.totalsNote':
    'VeilCoreによる参考の合計で、この部分に印刷したVeilCoreの記録をもとにしています。団体が封印した内容の計算であり、団体が申告する数値でも在庫数でもありません。渡した量、移動した量、在庫は何も示していません。',
  'app.pack.doc.netLaterDiscarded':
    'Midnight上の日付が廃棄日より後です。このVeilCoreの記録が示すのは、{date}の時点で存在していたことだけです。',
  'app.pack.doc.netLaterDiscardedShort': '廃棄日より後',
  'app.pack.doc.totalTooLarge': '大きすぎて合計できません',
  'app.pack.doc.totalsRule':
    '収穫ロット、収穫した株数、重量は元の収穫ロットだけを数えます。分割したロットの一部や、他のロットから統合したロットは、それぞれの行で数えるだけなので、同じ収穫を二重に数えることはありません。',
  'app.pack.doc.total.unmarked': '統合・分割の記載がないまま他のロットを指しているロット（合計に含めていません）',
  'app.lotsheet.role.sender-record': '元のロット（送り主の記録）',
  'app.lotsheet.replaced':
    'このロットは訂正で置き換えられました。ロットシートはロットの最新版からのみ作るため、この版は印刷しません。',
  'app.lotsheet.replacedOpen': '最新版のロットシートを開く',
  'app.lotsheet.replacedNotHere':
    'このロットは訂正で置き換えられ、その最新版がこのブラウザで見つからないため、ロットシートは作りません。ロットシートはロットの最新版からのみ作ります。',
  'app.lotsheet.doc.replaced':
    '{name}（VeilCore ID {id}）は訂正で置き換えられ、その最新版がこのブラウザで見つからないため、このシートには含めません。',
  'app.lotsheet.doc.replacedPlanted':
    '{name}（VeilCore ID {id}）：訂正で置き換えられ、その最新版がこのブラウザで見つからないため、植え付け日は印刷しません。',
  'app.lotsheet.doc.receivedLot': '{lot} は別の保有者から受け取りました。送り主自身の記録：VeilCore ID {id}。',
} satisfies Partial<AppTranslation>;
