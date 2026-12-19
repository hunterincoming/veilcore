// Japanese. DRAFT: machine-assisted, to be checked by a fluent speaker before publishing
// (docs/translations/README.md). Terms as in ../../ja.ts, plus the app's: see ./index.ts.
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const log = {
  'app.log.stepOf': 'ステップ {n}/{total}',
  'app.log.optional': '任意',
  'app.log.method.f1': '種子 — F1',
  'app.log.method.f2': '種子 — F2',
  'app.log.method.s1': '種子 — 自殖（S1）',
  'app.log.method.backcross': '種子 — 戻し交配',
  'app.log.method.clone': 'クローン／挿し木',
  'app.log.method.tissue': '組織培養',
  'app.log.method.selection': '選抜',
  'app.log.method.landrace': '在来種／エアルーム',
  'app.log.method.other': 'その他',
  'app.log.nextSaveBackup': '次へ：バックアップを保存する',
  'app.log.reportIntro': 'まだ報告書がなければスキップしてください。入手方法は植物のページに表示されます。',
  'app.log.finish': '完了',
  'app.log.nextStageTitle': '次の世代または選抜を記録する',
  'app.log.opening': '{id} を開いています…',
  'app.log.notInBrowser': '開かない場合、その植物はこのブラウザにありません。<link>代わりに新しい植物を記録する</link>',
  'app.log.keptEitherWay': 'どちらを選んでも、このブラウザに保存されたままです。',
  'app.log.keepAndStart': 'それは残して次の段階を始める',
  'app.log.continueThat': 'その植物の入力を続ける',
  'app.log.unsavedPlant': '保存していない植物があります：{name}。',
  'app.log.noNameYet': '（まだ名前がありません）',
  'app.log.title': '植物を記録する',
  'app.log.fillIn': 'わかることを入力してください。次で確認します。',
  'app.log.sealEachStage':
    '記録は、封印した日より前の日付を示すことはできません。各段階は、その時点で封印してください。',
  'app.log.parentLinked': '親は {name} で、下ですでに紐付けられています。',
  'app.log.keptLastTime': '前回入力した内容を残してあります。',
  'app.log.startOver': 'やり直す',
  'app.log.nameLabel': '植物名または系統名',
  'app.log.namePlaceholder': '例：Harbour Pippin',
  'app.log.nameHelp': '非公開のままです。見せるかどうかは後で選べます（送るリンクに入れるなど）。',
  'app.log.eg': '例：{v}',
  'app.log.egNextSelection': '例：{name}、次の選抜',
  'app.log.bredBy': '育成者',
  'app.log.whenMade': '作出した日（あなた自身のメモ）',
  'app.log.whenMadeHelp': '公開される日付はネットワークから得られます。これはあなた自身のメモです。',
  'app.log.stagePrompt': 'これはどの段階ですか？（例：F3、2回目のクローン）',
  'app.log.stageHelp': 'メモに「Stage: …」として封印されます。',
  'app.log.selectedPrompt': '何を目的に選抜しましたか？',
  'app.log.selectedHelp': 'メモに「Selected for: …」として封印されます。',
  'app.log.fewer': '− 詳細を閉じる',
  'app.log.more': '+ 親、種名、写真、メモを追加',
  'app.log.parents': '親',
  'app.log.parentsHelp': '記録済みの植物を選ぶか、名前を入力してEnterを押してください。',
  'app.log.species': '種名（学名）',
  'app.log.speciesPlaceholder': '例：Solanum lycopersicum',
  'app.log.howMade': '作出方法',
  'app.log.howMadeStageHelp': 'この段階はどのように作出しましたか？親からは引き継がれません。',
  'app.log.notSaying': '回答しない',
  'app.log.readingPhotos': '写真を読み込んでいます…',
  'app.log.addPhotos': '写真を追加',
  'app.log.photos.other': '写真 {count}枚',
  'app.log.photosStay': '写真はお使いの端末に残ります。保存されるのはコードだけです。',
  'app.log.refId': 'あなた自身のロット番号または管理番号',
  'app.log.registration': '品種の登録番号（登録されている場合）',
  'app.log.registrationHelp':
    '登録証の表記どおりに入力してください（例：「INASE RNC 第…号」）。記録のメモに封印されます。これはあなたの申告であり、誰も確認しません。数字だけを入力する場合は、出願番号ではなくINASEの登録番号にしてください。',
  'app.log.registrationPendingTick': '申請中で、まだ登録されていない',
  'app.log.registrationPendingLabel': '申請中の出願の整理番号',
  'app.log.registrationPendingHelp':
    '受付の控えの表記どおりに入力してください（例：「EX-2026-…-APN-…」）。登録番号ではなく、申請中として封印されます。これはあなたの申告であり、誰も確認しません。',
  'app.log.registrationLooksPending':
    '申請中であること、または申請の整理番号が含まれています。登録番号ではなく、申請中として封印されます。',
  'app.log.registrationNotNumber':
    '登録番号の書き方ではありません（例：「INASE RNC 第…号」）。入力どおりに表示され、登録番号としては扱われません。まだ申請中の場合は下のチェックを入れてください。',
  'app.pii.warn':
    '個人の情報のようです（{what}）。封印した内容は消せず、確認リンクで他の人に渡ることがあります。氏名、身分証の番号、電話番号、患者に関することは書かないでください。',
  'app.pii.kind.id': 'DNIやCUITなどの番号',
  'app.pii.kind.phone': '電話番号',
  'app.pii.kind.email': 'メールアドレス',
  'app.pii.kind.patient': '「患者」という言葉',
  'app.pii.kind.title': '名前と敬称',
  'app.pii.sep': '、',
  'app.argentina.cannabisTitle': 'アルゼンチンでの大麻：封印する前にお読みください',
  'app.argentina.cannabisText':
    'アルゼンチンでは、許可なく大麻を栽培したり種子を保管したりすることは犯罪です（Ley 23.737）。ただし、REPROCANNの範囲内またはライセンスがある場合は除きます。日付の入った記録は、その日までにあなたがこの記録を作成したことの証拠になります。刑事事件では、いつ植物や種子を持っていたかを示すために使われる可能性があります。許可されているものだけを封印してください。',
  'app.log.notes': 'メモ',
  'app.log.nextCheck': '次へ：確認する',
  'app.log.readingYourPhotos': '写真を読み込んでいます…',
  'app.log.reviewTitle': 'これで合っていますか？',
  'app.log.fixNow': '確認してください。封印後は変更できません。',
  'app.log.k.plant': '植物または系統',
  'app.log.k.made': '作出日（あなたのメモ）',
  'app.log.k.more': 'その他の詳細',
  'app.log.noneAdded': '追加なし',
  'app.log.x.stage': '段階（メモに「Stage: {v}」として封印）',
  'app.log.x.selectedFor': '選抜の目的（メモに「Selected for: {v}」として封印）',
  'app.log.x.parents': '親：{v}',
  'app.log.x.species': '種名：{v}',
  'app.log.x.madeBy': '作出方法：{v}',
  'app.log.x.ref': '管理番号：{v}',
  'app.log.x.registration': '品種登録：{v}',
  'app.log.x.registrationPending': '品種登録（申請中）：{v}',
  'app.log.x.registrationStated': '品種登録（保有者の記載）：{v}',
  'app.log.x.notes': 'メモあり',
  'app.log.sealedWarn':
    '<b>封印すると、この部分は変更できません。</b>報告書や訂正は後から追加できます。訂正は、この記録を指し示す新しい記録になります。だからこそ日付スタンプに価値があります。',
  'app.log.savedOn':
    '詳細は、後で見返せるように{server}に鍵をかけた状態で保存され、私たちはその鍵を持っていません。名前にも鍵がかけられます。確認リンクの#の後ろに名前が入るのは、そうすると選んだときだけです。日付が付くのは、{datedOn}上の証明コードだけです。',
  'app.log.sealing': '封印しています…',
  'app.log.sealPlain':
    '公開されるのは記録から作ったコードだけで、Midnight上に永久に残ります。書いた内容や写真は公開されません。',
  'app.log.sealDetails': '何が公開されますか？',
  'app.log.seal': '封印する',
  'app.log.sealConsent':
    '封印すると、<link>プライバシーポリシー</link>のとおりデータが米国で処理されることに同意したものとします。',
  'app.consent.import':
    'インポートすると、<link>プライバシーポリシー</link>のとおりこれらの記録が米国で処理されることに同意したものとします。',
  'app.consent.receive':
    '受け取ると、<link>プライバシーポリシー</link>のとおりこの記録が米国で処理されることに同意したものとします。',
  'app.consent.accept':
    'ライセンスを受け入れると、<link>プライバシーポリシー</link>のとおりデータが米国で処理されることに同意したものとします。',
  'app.consent.terms':
    'この条件を保存すると、<link>プライバシーポリシー</link>のとおりデータが米国で処理されることに同意したものとします。',
  'app.consent.prove':
    '証明すると、<link>プライバシーポリシー</link>のとおりデータが米国で処理されることに同意したものとします。',
  'app.consent.send':
    '送信すると、<link>プライバシーポリシー</link>のとおりデータが米国で処理されることに同意したものとします。',
  'app.consent.copy':
    'コピーを保存すると、<link>プライバシーポリシー</link>のとおりデータが米国で処理されることに同意したものとします。',
  'app.consent.copyHere':
    '保存すると、プライバシーポリシー（veilcore.org/privacy）のとおり米国での保管に同意したことになります。',
  'app.log.sealingPlant': '植物を封印しています…',
  'app.log.sealStampsKey':
    '封印すると、植物の鍵にも日付スタンプが押されるので、後で保有していることを証明できます。送信されるのは鍵のコードだけです。',
  'app.log.sealed': '封印しました',
  'app.log.publicStampLater':
    '公開の日付スタンプは、{datedOn}でバッチに日付が付いたときに付きます。それがいつかは植物のページに表示されます。あなたがすることはありません。',
  'app.log.privateWindow':
    'このブラウザは、閉じると何も残しません（プライベートウィンドウか、サイトデータがブロックされています）。先にバックアップを保存してください。その後で鍵の日付スタンプを押します。',
  'app.log.backupFirstTitle': '先にバックアップを保存する',
  'app.log.nowStamp': '鍵の日付スタンプを押す',
  'app.log.recordDatedWaiting': '記録の日付：バッチを待っています',
  'app.log.publicDateLater':
    '公開の日付は、バッチに{datedOn}上で日付が付いたときに付きます。そのとき植物のページに表示されます。',
  'app.log.keyStampedAt':
    '鍵に日付スタンプを押しました：{when}。植物の鍵にも日付が付いたので、後で保有していることを証明できます。{bound}植物については何も送信されていません。',
  'app.log.keyStamped':
    '鍵に日付スタンプを押しました。植物の鍵にも日付が付いたので、後で保有していることを証明できます。{bound}植物については何も送信されていません。',
  'app.log.keyBound': '封印した記録がこの鍵を指定しているので、誰も別の鍵に差し替えられません。',
  'app.log.sealedTitle': '封印しました。',
  'app.log.onlyFingerprint':
    '鍵の日付スタンプも付けています。植物の鍵に日付を付け、後でこの記録を持っているのがあなただと証明できるようにします。外に出るのは鍵から作ったコードだけです。記録の日付はこれを待たずに付きます。',
  'app.log.stampingAria': '鍵の日付スタンプを付けています',
  'app.log.stampLater': '待たずに次へ',
  'app.log.stampNotYet': '鍵の日付スタンプはまだ完了していません。',
  'app.log.stampCannot': '鍵の日付スタンプは止まりました。自動ではもう試しません。{reason}',
  // The stamp stopped because this page's contract or proving files don't match (LogFlow.tsx).
  'app.log.stampReload':
    'VeilCoreの新しい版が出ているかもしれません。このボタンで新しい版の記録ページを開き、鍵の日付スタンプをもう一度試します。それでも止まる場合は、下の情報をコピーしてVeilCoreに連絡してください。',
  'app.log.stampReloadButton': '再読み込みしてもう一度試す',
  'app.log.keepOpen':
    'ここで待つ必要はありません。1分ほどかかり、VeilCoreが開いている間は自動で試し続けます。止まっても何も失われません。植物のページで鍵の日付スタンプをもう一度行えます。',
} satisfies Partial<AppTranslation>;
