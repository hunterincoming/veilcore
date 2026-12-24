// Japanese. DRAFT: machine-assisted, to be checked by a fluent speaker before publishing
// (docs/translations/README.md). Terms as in ../../ja.ts, plus the app's: see ./index.ts.
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const verify = {
  'app.verify.report.notSaved': '保有者はこの記録にDNA報告書を保存していません。',
  'app.verify.report.pending':
    '保存されているDNA報告書は現在表示されていません。保有者が共有を選んだ後に記録が変更され、保有者のアプリがまだ更新を送っていません。',
  'app.verify.report.asOf': '（このリンクが作られた時点）',
  'app.verify.report.staleNote':
    'このリンクは別のファイルが保存されていたときに作られました。この行は、今保存されているファイルについてのものです。',
  'app.verify.report.matches':
    '保有者はこの記録にDNA報告書を保存しました{asOf}。そのファイル（SHA-256 {sha}）は{lead}検査報告書と一致します。署名はこのブラウザで確認しました。{rest}{staleNote}',
  'app.verify.report.which': 'この記録に保存されたDNA報告書{asOf}（SHA-256 {sha}）',
  'app.verify.report.replaced': '{which}は、{on}にラボにより訂正版に差し替えられました。{tail}{staleNote}',
  'app.verify.report.withdrawn': '{which}は、{on}にラボにより撤回されました。{tail}{staleNote}',
  'app.verify.report.ownSha':
    '保有者はこの記録にDNA報告書のファイルを保存しました{asOf}（SHA-256 {sha}）。ここに表示されたラボの署名で一致するものはないため、表示されている範囲では保有者自身の陳述です。ラボの署名は、保有者が表示を選ばない限り非公開です。{staleNote}',
  'app.verify.report.own':
    '保有者はこの記録にDNA報告書のファイルを保存しました。ここに表示されたラボの署名で一致するものはないため、表示されている範囲では保有者自身の陳述です。ラボの署名は、保有者が表示を選ばない限り非公開です。{staleNote}',
  'app.verify.report.unnamedSigned':
    '保有者はこの記録にDNA報告書を保存しました。このリンクはファイルを示していないため、上に挙げた署名付きの検査報告書かどうかはこのページではわかりません。',
  'app.verify.report.unnamedWithdrawn':
    '保有者はこの記録にDNA報告書を保存しました。このリンクはファイルを示しておらず、ここに表示された署名済みの検査報告書はすべてラボにより撤回されたため、保有者自身の陳述です。',
  'app.verify.report.unnamedNone':
    '保有者はこの記録にDNA報告書を保存しました。ここには検査報告書へのラボの署名が表示されていないため、表示されている範囲では保有者自身の陳述です。ラボの署名は、保有者が表示を選ばない限り非公開です。',
  'app.verify.kind.receipts.other': 'ラボの受領書{count}件',
  'app.verify.kind.reports.other': '検査報告書{count}件',
  'app.verify.kind.statements.other': '署名付きの陳述{count}件',
  'app.verify.kind.and': 'と',
  'app.verify.withdrawnSignatures.other': '{count}件の署名が署名者により撤回されたため、数えていません：{what}。',
  'app.verify.anchor.registryDate': '{date}（VeilCoreのレジストリの報告による）',
  'app.verify.anchor.noDate': '記載なし（VeilCoreのレジストリはそのトランザクションの日付を示していません）',
  'app.verify.anchor.lookingUp': '{network}でそのトランザクションを調べています…',
  'app.verify.anchor.twoIndexers': '別々の2つのMidnightインデクサーが同じ答えを返しました。',
  'app.verify.anchor.contract': 'この日付はVeilCoreコントラクトのバージョン{version}によるものです。',
  'app.verify.anchor.keys.oneKey': 'このコントラクトを変更できるのは1つの鍵のみで、まだ委員会に引き渡されていません。',
  'app.verify.anchor.keys.committee':
    'このコントラクトを変更できるのは{committee}人中{threshold}人の委員会です（{committee}人のメンバーのうち{threshold}人の同意が必要）。',
  'app.verify.anchor.keys.retired': 'このコントラクトは誰も変更できません。',
  'app.verify.anchor.v2Caution':
    'VeilCoreコントラクトのバージョン2は、VeilCoreがテストのためにMidnightのメインネットワークにデプロイしたものです。まだ第三者による独立したレビューを受けておらず、あなたの記録には使えません。',
  'app.verify.anchor.checked':
    'Midnightで確認しました：このバッチのルートは、ブロック {block} のトランザクション {tx} により、{at}に書き込まれました。{contract}{two}{test}',
  'app.verify.anchor.failed':
    'Midnightで確認できませんでした：{reason}。レジストリが報告する日付に頼らないでください。',
  'app.verify.anchor.dateNotChecked': '日付は{date}です。ここでは確認していません。',
  'app.verify.anchor.oneIndexer':
    '2つのMidnightインデクサーのうち1つしか確認できませんでした。両方の確認が必要です。{date}',
  'app.verify.anchor.unreadable':
    '今はMidnightから日付を読み取れませんでした。確認されるまでこの日付を当てにしないでください。{date}',
  'app.verify.anchor.notYet':
    'Midnightのインデクサーにはまだそのトランザクションが表示されていません。追いついている途中かもしれません。数分後にもう一度お試しください。確認されるまでこの日付を当てにしないでください。{date}',
  'app.verify.anchor.noIndexer': 'Midnightのインデクサーに接続できませんでした。{date}',
  'app.verify.anchor.headingTest': 'テストネットワークで日付スタンプを確認：練習用のデータで、本当の日付ではありません',
  'app.verify.anchor.headingChecked': 'Midnightで日付スタンプを確認済み',
  'app.verify.anchor.headingFailed': 'Midnightで日付スタンプを確認できません',
  'app.verify.anchor.eventTestTitle': 'テストネットワークで日付スタンプを確認',
  'app.verify.anchor.eventChecked':
    'バッチ {batch}：このページは、{where}のブロック {block}、トランザクション {tx} の中にバッチのルートを見つけました。{test}',
  'app.verify.anchor.eventFailed': 'バッチ {batch}：{reason}。レジストリが報告する日付に頼らないでください。',
  'app.verify.anchor.whyChecking': 'このページがMidnightで調べています。',
  'app.verify.anchor.whyUnreachable': 'このページはMidnightに接続できず、確認できませんでした。',
  'app.verify.anchor.whyUnread': 'このページは今、Midnightから読み取れませんでした。',
  'app.verify.anchor.whyNotLooked': 'このページはMidnightで調べていません。',
  'app.verify.anchor.eventReportedTitle': 'レジストリが報告した日付スタンプ',
  'app.verify.anchor.inTx': '（トランザクション {tx}）',
  'app.verify.anchor.eventReported':
    'バッチ {batch}：レジストリの報告では、バッチのルートは{where}に記録されました{tx}。日付は{date}です。{why}確認されるまで、日付に頼らないでください。{test}',
  'app.verify.anchor.summaryAdd': '{summary}Midnightで確認済み：バッチのルートの日付スタンプ。',
  'app.verify.field.existence': 'ある日付までに保有していたこと（バッチに日付が付いてから表示）',
  'app.verify.field.attestation-status': 'DNA報告書が保存されているか',
  'app.verify.field.descent-clean': '系統の状態（レジストリの報告による）',
  'app.verify.field.sealed-at': '封印した日時（保有者の端末の時計）',
  'app.verify.field.parent-names': '親の品種名',
  'app.verify.field.breeding-method': '育種方法',
  'app.verify.field.individual-id': '個体識別番号とその番号の体系',
  'app.verify.field.genetics': '遺伝情報そのもの（設計上、決して開示されません）',
  'app.verify.sum.reports.other': '検査報告書 × {count}',
  'app.verify.sum.receipts.other': 'ラボの受領書 × {count}',
  'app.verify.sum.statements.other': '署名付きの陳述 × {count}',
  'app.verify.sum.what': '（{list}）',
  'app.verify.sum.comma': '、',
  'app.verify.sum.bound': 'リンクの証明コードがレジストリの報告と一致すること',
  'app.verify.sum.inBatch': '記録がそのバッチに入っていること',
  'app.verify.sum.signatures.other': 'それについての署名{count}件{what}',
  'app.verify.sum.nothing':
    'このページの内容は、このブラウザでは何も確認できませんでした。すべてVeilCoreのレジストリの報告です。',
  'app.verify.sum.list': '{rest}、{last}',
  'app.verify.sum.checked': 'このブラウザで確認：{list}。それ以外はすべてVeilCoreのレジストリの報告です。{unbound}',
  'app.verify.sum.unbound':
    'このリンクは証明コードを示していないため、これらの確認にはレジストリ自身のものを使い、チェックは付けていません。',
  'app.verify.heading.nothingSealed': '記録はありますが、何も封印されていません',
  'app.verify.heading.unbound': 'レジストリの報告：このリンクには照合する証明コードがありません',
  'app.verify.heading.checking': '確認しています…',
  'app.verify.heading.reported': 'レジストリが報告した日付スタンプ。ここでは未確認',
  'app.verify.heading.pending': 'バッチに入っています。ここでは日付スタンプはまだです',
  'app.verify.heading.unchecked': '今は日付スタンプを確認できませんでした',
  'app.verify.heading.none': '日付スタンプはまだありません',
  'app.verify.heading.waiting': '日付はこれから付きます',
  'app.verify.heading.waitingStamped': 'タイムスタンプあり。Midnightの日付はこれから付きます',
  'app.verify.thisId': 'このID',
  'app.verify.kindReceipt': 'サンプルについてのラボの受領書',
  'app.verify.kindReport': '検査報告書（ファイルのSHA-256 {sha}）',
  'app.verify.kindStatement': '署名付きの陳述',
  'app.verify.forWhom': 'レジストリが報告する証明コードについて：',
  'app.verify.intro': '確認は無料で、アカウントも不要です。<link>VeilCoreとは？</link>',
  'app.verify.checkingRecord': '記録を確認しています',
  'app.verify.notFound': '{id} の記録は見つかりません',
  'app.verify.notFoundText':
    'このIDの記録はありません。手で入力した場合は、打ち間違いがないか確認してください。リンクで届いた場合は、リンクが途中で切れていないか確認してください。',
  'app.verify.goHome': 'ホーム',
  'app.verify.verdict.checking': 'このブラウザで記録を確認しています…',
  'app.verify.verdict.dated': '{date}に日付が付いています。すべての確認がこのブラウザで通りました。',
  'app.verify.verdict.datedTest':
    '{date}の練習用の日付です（テストネットワーク上のもので、実際の日付ではありません）。すべての確認がこのブラウザで通りました。',
  'app.verify.verdict.datedButFailed':
    '{date}に日付が付いていますが、通らなかった確認があります。下の確認内容を見てください。',
  'app.verify.verdict.reported':
    'VeilCoreのサーバーによると、{date}に日付が付いています。このブラウザではまだその日付を確かめていません。',
  'app.verify.verdict.reportedNoDate':
    'VeilCoreのサーバーによると日付は付いていますが、日時は示されていません。このブラウザではまだ確かめていません。',
  'app.verify.verdict.dateFailed': '日付の確認がこのブラウザで通りませんでした。この日付を当てにしないでください。',
  'app.verify.verdict.notYet': '記録済みです。公開の日付は次のまとまりで付きます。後でもう一度確認してください。',
  'app.verify.verdict.notYetStamped':
    '記録済みです。{date}のタイムスタンプがあります。Midnightでの日付は次のまとまりで付きます。',
  'app.verify.verdict.reportedNoDateButFailed':
    'VeilCoreのサーバーによると日付は付いていますが、日時は示されておらず、通らなかった確認もあります。下の確認内容を見てください。',
  'app.verify.verdict.reportedButFailed':
    'VeilCoreのサーバーによると{date}に日付が付いていますが、通らなかった確認があります。下の確認内容を見てください。',
  'app.verify.verdict.datedWithdrawn':
    '{date}に日付が付いていますが、ラボが署名を取り下げています。下の確認内容を見てください。',
  'app.verify.verdict.dateUnchecked':
    '今は日付を確認できませんでした。VeilCoreのサーバーは日付が付いているとしていますが、このページでは確かめられませんでした。1\u2060分ほどしてからもう一度試してください。',
  'app.verify.verdict.notYetFailed': 'まだ日付は付いておらず、通らなかった確認もあります。下の確認内容を見てください。',
  'app.verify.verdict.inBatch': 'バッチに入っていますが、ここではまだMidnightの日付がありません。',
  'app.verify.verdict.inBatchFailed':
    'バッチに入っていますが、ここではまだMidnightの日付がなく、通らなかった確認もあります。下の確認内容を見てください。',
  'app.verify.verdict.unchecked': '今は日付を確認できませんでした。1\u2060分ほどしてからもう一度試してください。',
  'app.verify.verdict.uncheckedFailed':
    '今は日付を確認できず、通らなかった確認もあります。下の確認内容を見てください。',
  'app.verify.verdict.unbound':
    'このリンクには記録の証明コードが入っていないため、VeilCoreのサーバーがこの記録について答えたかどうかを、このブラウザでは確かめられません。送ってきた相手に新しいリンクを頼んでください。',
  'app.verify.verdict.nothing': 'この記録には証明コードがないため、何も確かめられません。',
  'app.verify.checks.see': '確認内容を見る',
  'app.verify.checks.hide': '確認内容を閉じる',
  'app.verify.cta': '自分の記録にも、このような日付を付けませんか？',
  'app.verify.ctaButton': '無料で記録を作る',
  'app.verify.notFoundAsk': 'または、渡してくれた相手にもう一度送ってもらってください。',
  'app.verify.paste.label': '記録IDまたは確認用リンク',
  'app.verify.noLink': 'ここには確認するリンクがありません。受け取ったリンクを開くか、下に貼り付けてください。',
  'app.verify.another.label': 'ほかの記録IDまたは確認用リンク',
  'app.verify.another.go': '確認する',
  'app.verify.another.bad': '記録IDでも確認用リンクでもありません。',
  'app.verify.unreachable.title': '今はこの記録を確認できませんでした',
  'app.verify.unreachable.text':
    'VeilCoreのサーバーから応答がないか、このページで読めない応答が返ってきました。1\u2060分ほどしてからもう一度試してください。',
  'app.verify.unreachable.retry': 'もう一度試す',
  'app.verify.deleted.title': '{id} は保有者によって削除されました',
  'app.verify.deleted.when': '{date} に削除されました。詳細はもう表示されません。',
  'app.verify.deleted.datedChecked':
    '削除の前にMidnight で日付が記録されていました：ブロック {block}、{date}。このページが日付をMidnight で直接確認しました。',
  'app.verify.deleted.datedReported':
    'VeilCoreのレジストリは、削除前にMidnight で日付が記録されたと報告しています。証明コードを含むリンクなら、このページが直接確認できます。',
  'app.verify.deleted.notDated': 'VeilCoreのレジストリには、この記録のMidnight での日付がありません。',
  'app.verify.deleted.datedReportedPlain':
    'VeilCoreのレジストリは、Midnightで日付が記録されたと報告しています。証明コードを含むリンクなら、このページが直接確認できます。',
  'app.verify.deleted.datedReportedAfter':
    'VeilCoreのレジストリは、削除の後にMidnight で日付が記録されたと報告しています。証明コードを含むリンクなら、このページが直接確認できます。',
  'app.verify.deleted.datedCheckedPlain':
    'Midnightで日付が記録されました：ブロック {block}、{date}。このページが日付をMidnight で直接確認しました。削除は日付単位でしか示されないため、削除の前か後かは判断できません。',
  'app.verify.deleted.datedCheckedAfter':
    '削除の後にMidnight で日付が記録されました：ブロック {block}、{date}。このページが日付をMidnight で直接確認しました。',
  'app.verify.mismatch.title': 'このリンクの証明コードは記録と一致しません：何も確認していません',
  'app.verify.mismatch.dontRely': 'このページに頼らないでください。',
  'app.verify.mismatch.text':
    '{start}しかしレジストリは {id} について{reported}を報告しています。その答えはリンクが示す記録についてのものではないため、このページは何も確認せず、何も表示していません。記録そのものについては、リンクをくれた人に尋ねてください。',
  'app.verify.mismatch.linked': 'このリンクは、証明コード {fp} の記録のために作られました。',
  'app.verify.mismatch.invalid':
    'このリンクの証明コードは有効ではありません（16進数64文字のはずです）。途中で切れたか、変更された可能性があります。',
  'app.verify.mismatch.reportedFp': '証明コード {fp}',
  'app.verify.mismatch.noFp': '証明コードなし',
  'app.verify.mismatch.inLink': 'リンク内の証明コード：{fp}',
  'app.verify.mismatch.chip': 'レジストリの答えはこのリンクと一致しません。このページでは何も確認していません',
  'app.verify.namePublished': '保有者が表示している名前：',
  'app.verify.nameMatches': '名前は記録と一致します：',
  'app.verify.nameUnchecked': 'このリンクにある名前（確認していません）：',
  'app.verify.nameDiffers': 'この名前は記録と一致しません：{name}',
  'app.verify.nameConflict':
    'このリンクには別の名前（{name}）が入っています。保有者が表示している名前は上のとおりです。',
  'app.verify.kindReportBound': '検査報告書',
  'app.verify.withheldReports.other':
    'レジストリによると、ラボがこの記録について{count}件の報告書に署名しました（{dates}）。これらの署名は報告書のファイルを示すため、レジストリは育成者とラボにだけ見せます。このページでは確認できません。',
  'app.verify.report.labUnknown':
    '保有者はこの記録にDNA報告書のファイルを保存しました{asOf}（SHA-256 {sha}）。ラボがこの記録について報告書に署名していますが、このページではこのファイルかどうか判断できません：{why}{staleNote}',
  'app.verify.report.whyNoLabSalt':
    'このリンクには検査報告書の鍵が入っていません。DNA報告書を表示して作った確認リンクを保有者に頼んでください。',
  'app.verify.report.whyWithheld':
    'そのラボの署名は2026年10月17日より前に作られ、レジストリは育成者とラボにだけ見せます。',
  'app.verify.recordId': '記録ID：{id}',
  'app.verify.noCommitment':
    'この記録には確定した内容がないため、何も確認できません。レジストリに存在する、ということだけです。',
  'app.verify.boundFact':
    'このリンクは証明コード {fp} のために作られ、レジストリもこの記録について同じ証明コードを報告しています{firstSeen}。対象となる項目は共有されていないため、このページでは再計算できません。',
  'app.verify.firstStored': '（最初の保存は{date}）',
  'app.verify.unboundFact':
    'レジストリは、証明コード {fp} の記録を報告しています{firstSeen}。対象となる項目は共有されていないため、このページでは再計算できません。',
  'app.verify.noFpInLink':
    'このリンクは記録の証明コードを示していないため、レジストリがこの記録の証明コードで答えたのか、別のもので答えたのか、このページではわかりません。下の項目にはチェックが付きません。今この記録から作るリンクは ?fp=… で終わります。保有者に依頼してください。',
  'app.verify.stampUnchecked':
    '今は日付スタンプを確認できませんでした。記録のバッチについて、このページで使える応答が得られなかったため、日付が付いているかどうかはわかりません。',
  'app.verify.noStampYet':
    'このページでわかる限り、日付スタンプはまだありません。記録が日付スタンプ付きのバッチに入っている証明がここにないため、確認するものがありません。',
  'app.verify.batchBound':
    'このブラウザで確認しました：この証明コードはバッチ {batch} に入っており、その経路はバッチのルート {root}… にたどり着きます。',
  'app.verify.batchUnbound':
    '{forWhom}バッチ {batch} に入っており、その経路はバッチのルート {root}… にたどり着きます。ここで確認しましたが、照合したのはレジストリ自身の証明コードです。',
  'app.verify.rootReported':
    'レジストリの報告では、そのルートは{network}に記録されました{tx}。日付：{date}。{notLooked}{test}',
  'app.verify.notLooked': 'このページは調べていません。日付に頼る前に調べてください。',
  'app.verify.batchNoStamp': 'このバッチには、まだMidnight上の日付スタンプがありません。',
  'app.verify.sigLine': '{forWhom}{kind}。署名はこのブラウザで確認しました。{lead}。',
  'app.verify.sampleDetails': 'サンプルの詳細（レジストリの報告による）：',
  'app.verify.moreSigs': '{forWhom}ほかに署名が{n}件あり、それぞれこのブラウザで確認しました。',
  'app.verify.noneVerified':
    'レジストリは署名付きの陳述を報告していますが、このブラウザではどれも確認できませんでした。',
  'app.verify.noneSigned':
    '保有者はここにラボの署名を表示していません。ラボの受領書と検査報告書は、保有者が表示を選ばない限り非公開です。',
  'app.verify.badSigs.other':
    'レジストリが報告する署名のうち{count}件は、このブラウザで確認できないため、数えていません。',
  'app.verify.ownReceipt': '{lead}。あなたの送付 {tx} に紐付けられています。',
  'app.verify.ownReceiptTail':
    'これが見えるのは、植物がこのブラウザにあるからです。リンクを送った相手には、上の署名の行だけが見えます。',
  'app.verify.sharedTitle': '保有者が共有 · レジストリの報告',
  'app.verify.notGranted': 'このリンクは{list}を求めていますが、保有者は共有していません。',
  'app.verify.unavailable':
    'このリンクは、この記録ではなく保有者についての事実（{list}）を求めています。レジストリはそれには決して答えません。',
  'app.verify.footer': '証明コード {fp} · 送信されたのは上の事実だけです · 遺伝情報は開示されていません',
  'app.verify.mark.checked': 'このブラウザで確認済み',
  'app.verify.mark.reported': 'ここでは未確認',
  'app.verify.mark.failed': '失敗または撤回',
  'app.verify.mark.key': '記号の意味',
  'app.verify.own.preview':
    '日付までの保有：レジストリがこの記録のバッチのアンカーを報告して初めて、レジストリの報告として表示されます。',
  'app.verify.own.anchored':
    '日付までの保有：レジストリの報告では、この記録のバッチは{network}にアンカーされました。{found}{test}',
  'app.verify.own.found':
    'このページは、その日付スタンプをMidnight上で直接見つけました（上記）。日付が示すのは記録が存在したことで、誰が保有していたかは示しません。',
  'app.verify.own.notConfirmed': 'このページはチェーン上で確認していません。',
  'app.verify.own.notAnchored':
    '日付までの保有：まだアンカーされていないため、日付はこのレジストリの記録に基づきます。',
  'app.verify.dna.saved': '保有者はこの記録にDNA報告書を保存しました。',
  'app.verify.lineage.intact':
    'レジストリの報告では、系統は途切れていません。封印された記録まで、途切れずにさかのぼれます。このページでは確認していません。',
  'app.verify.lineage.notChecked':
    '系統：このページでは未確認です。共有されたリンクについては、レジストリは系統をたどりません。',
  'app.verify.sealedAt': '封印（保有者の端末の時計による）：{date}。これは保有者自身の陳述です。{first}',
  'app.verify.firstStoredBy': 'このレジストリへの最初の保存：{date}。',
  'app.verify.parents': '親（保有者の申告による）：{list}',
  'app.verify.noParents': '親は記録されていません。',
  'app.verify.method': '育種方法（保有者の申告による）：{method}',
  'app.verify.noMethod': '育種方法は記録されていません。',
  'app.verify.sharedNothing': '保有者は、上の基本情報以外は何も共有していません。',
  'app.verify.notShared': '保有者が共有していないもの：{list}。',
  'app.verify.alwaysShown':
    '常に表示されるもの：記録ID、その証明コード（{fp}）、レジストリが最初に保存した日時、そしてバッチと表示された署名付きの陳述（ラボの受領書や検査報告書は、表示を選んだときだけ）についてこのページが確認できたこと。名前は、リンクに含まれている場合（あなたのリンクに含まれるのは、そう選んだときだけです）か、表示を選んだ場合だけ表示されます。',
  'app.verify.ex.title': '例：架空の記録です。',
  'app.verify.ex.intro':
    'すべての確認に通ったときの確認ページは、このように表示されます。ここでは何も照会も確認もしていません。灰色のチェックは例です。',
  'app.verify.ex.status': '例',
  'app.verify.ex.name': 'Harbour Pippin（例）',
  'app.verify.ex.verdict': '例：「{verdict}」',
  'app.verify.ex.plain1': 'このリンクが作られた対象の記録です。',
  'app.verify.ex.plain2':
    '日付は公開ブロックチェーンのMidnightに記録されています。実際の記録では、あなたのブラウザがそこで自分で確認します。',
  'app.verify.ex.plain3':
    '「Example Lab」と名乗る鍵が、この記録のDNA報告書に署名しました。実際の記録では、あなたのブラウザがその署名を確認します。その鍵が信頼できるラボのものかどうかは、あなたが判断します。',
  'app.verify.ex.plain4': '保有者はそのDNA報告書をこの記録に保存しました。',
  'app.verify.ex.fact1':
    'このリンクは証明コード 3f9a0c41e2b7… のために作られ、レジストリもこの記録について同じ証明コードを報告しています。',
  'app.verify.ex.note1':
    '証明コードはリンク自体に入っているので、ページがだまされて別の記録の確認結果を表示することはありません。',
  'app.verify.ex.fact2':
    'この証明コードはバッチ 41 に入っています。実際の記録では、その経路がバッチのルートにたどり着くことを、あなたのブラウザが確認します。',
  'app.verify.ex.note2': '記録がバッチに入っていることを、あなた自身のブラウザが確認します。',
  'app.verify.ex.fact3':
    'このバッチのルートは、ブロック 2973563 のトランザクション 9c41e0…b27d により、2026-10-11 14:03 UTCに書き込まれました。実際の記録では、あなたのブラウザがそれをMidnightで確認します。{test}',
  'app.verify.ex.note3':
    '記録に日付を付けるのは、{network}上のこのトランザクションです。実際の記録では、ブラウザがMidnightのインデクサーに問い合わせ、それがこのバッチのルートをVeilCoreのコントラクトに書き込んだかを確認します。どのインデクサーも応答しなければ、行にそう表示され、日付はレジストリの報告にすぎません。頼る前に、midnightexplorer.com などのMidnightエクスプローラーでトランザクションを調べてください。',
  'app.verify.ex.fact4':
    'DNA報告書（ファイルのSHA-256 7c1e04d2…9b3a51）。署名者：「Example Lab」と名乗る鍵（未確認）。実際の記録では、あなたのブラウザがその署名を確認します。',
  'app.verify.ex.note4':
    'ラボは、サンプルの受領書と検査報告書に、自分の鍵で署名できます。各行にどちらかが書かれています。ページは署名を確認します。その鍵が信頼できるラボかどうかは、あなたが判断します。',
  'app.verify.ex.fact5':
    '保有者はこの記録にDNA報告書を保存しました。そのファイル（SHA-256 7c1e04d2…9b3a51）は、「Example Lab」と名乗る鍵（未確認）が署名したDNA報告書と一致します。実際の記録では、あなたのブラウザがその署名を確認します。',
  'app.verify.ex.note5':
    'ここに表示する事実は保有者が選びます。共有されていないものは、共有されていないと表示されます。',
  'app.verify.ex.marks':
    '灰色のチェックは例です。実際の記録では、緑のチェックは、あなたのブラウザがその行を確認したことを示します。',
  'app.verify.ex.checkReal': '実際の記録を確認する',
  'app.verify.ex.what': 'VeilCoreとは？',
  'app.verify.noNameInLink': 'このリンクには名前が入っていません。',
  'app.verify.field.name': '名前',
  'app.verify.nameShared': '保有者がIDを知る誰にでも見せている名前：{name}',
  'app.verify.noNameShared': '名前は記録されていません。',
  'app.verify.field.bred-by': '育成者',
  'app.verify.bredByShared': '育成者（保有者の記載による）：{name}',
  'app.verify.noBredBy': '育成者は記録されていません。',
  'app.verify.mark.anyName':
    '誰でもどんな名前でも鍵を作れます。下の各署名には、その鍵について分かっていることが表示されます：未確認、ウェブサイトに掲載、公開リストで確認済み。',
  'app.verify.summary.checked': '記録は{date}までに存在していました。このページがMidnightで確認しました。{test}',
  'app.verify.summary.reported':
    '記録は{date}までに存在していました。VeilCoreのレジストリの報告によるもので、このページはまだMidnightで確認していません。{test}',
  'app.verify.summary.yourself': 'ご自身で確認する',
  'app.verify.self.explorer':
    '{network}向けのMidnightエクスプローラー（例：{url}。アドレスはご自身で入力してください）を開きます。',
  'app.verify.self.anyExplorer': '{network}向けのMidnightエクスプローラーを開きます。',
  'app.verify.self.tx': 'トランザクション{tx}を検索します。そのブロックの時刻が日付です。',
  'app.verify.self.contract': '成功していて、VeilCoreのコントラクト{contract}を呼び出していることを確認します。',
  'app.verify.self.noContract': '（レジストリは示していません）',
  'app.verify.self.root':
    'バッチのルート{root}を書き込んだことを確認します。エクスプローラーには表示されない場合があります。その場合の読み方は、保有者が持つ記録の証拠バンドルに書かれています。',
  'app.verify.dnaCheck.help':
    '保有者から送られたDNA報告書のファイルをお持ちですか。選ぶと、この記録とともに保存されたものかを確かめられます。ファイルはこのブラウザで読まれ、どこにも送られません。',
  'app.verify.dnaCheck.button': 'DNA報告書のファイルを確かめる',
  'app.verify.dnaCheck.reading': 'ファイルを読み込んでいます…',
  'app.verify.dnaCheck.tooBig': 'このファイルは大きすぎて、ここでは確かめられません。',
  'app.verify.dnaCheck.matches': '{file}は、保有者がこの記録とともに保存したDNA報告書です。',
  'app.verify.dnaCheck.differs': '{file}は、この記録とともに保存されたDNA報告書ではありません。',
  'app.verify.dnaCheck.noSalt':
    'このリンクには、DNA報告書のファイルを確かめるのに必要なものが入っていません。保有者に確認用リンクとファイルを頼んでください。',
  'app.verify.report.fileMatches': '選んだファイルは保存されたものです。',
  'app.verify.report.fileDiffers': '選んだファイルは保存されたものではありません。',
  'app.verify.report.chooseFile':
    '保有者はこの記録にDNA報告書を保存しています。どれかを知るには、保有者から送られたファイルを選んでください。このページが、このリンクの内容を使って記録と照らし合わせます。',
  'app.verify.report.noSaltInLink':
    '保有者はこの記録にDNA報告書を保存しています。どのファイルかは、保有者自身の確認用リンクとファイルがあるときだけ確かめられます。',
  'app.verify.unnamedReceipt':
    'この記録のサンプルについてのラボの受領書（レジストリの報告による）。どのラボが署名したかは、保有者が表示していません。',
  // who-vouches.ts: who stands behind each fact on a check page
  'app.verify.who.viaRelay': 'VeilCoreの中継を通じて読み取りました。',
  'app.verify.layers.standard':
    'VeilCoreが書いていないツールで確認できるもの：{list}。ファイルは保有者の証拠バンドルにあります。',
  'app.verify.layers.btc': 'Bitcoinのスタンプ（OpenTimestampsのクライアント）',
  'app.verify.layers.tsa': 'タイムスタンプ局のトークン（OpenSSL）',
  'app.verify.layers.tx':
    'Midnightのトランザクションが存在し、成功したこととその日時（任意のMidnightエクスプローラー）',
  'app.verify.layers.path': '証明コードからバッチのルートまでの経路（任意のSHA-256ツール）',
  'app.verify.layers.sigs': 'ラボの署名（任意のEd25519ツール）',
  'app.verify.layers.veilcore': 'VeilCore独自のもので、まだ監査されていないもの：{list}。',
  'app.verify.layers.page': 'このページが行う確認',
  'app.verify.layers.root': 'Midnightからバッチのルートを読み取ること（VeilCoreのコンパイル済みコントラクトが必要）',
  'app.verify.layers.key': '記録の鍵を記録に結びつける方法',
  'app.verify.layers.title': '異議のある人がこれを確認する方法',
  'app.verify.signerClock': '署名者の時計だけで日付が付けられています。',
  'app.verify.who.title': 'それぞれの事実の根拠',
  'app.verify.who.date': 'Midnightでの日付',
  'app.verify.who.date.chain': 'Midnight。このページがMidnight上で直接確認しました。',
  'app.verify.who.date.chainTest':
    'Midnightのテストネットワーク。このページが直接確認しましたが、練習用で、頼れる日付ではありません。',
  'app.verify.who.date.registry':
    'VeilCoreのレジストリがそう報告しています。このページはMidnight上で確認していません。',
  'app.verify.who.date.batchOnly':
    'Midnightがバッチに日付を付け、このページがMidnight上でそれを確認しました。この記録がそのバッチに含まれることは、VeilCoreのレジストリが述べているだけです（リンクに確認できる証明コードがありません）。',
  'app.verify.who.date.pending': 'まだありません。このページには、そのバッチのMidnightの日付がありません。',
  'app.verify.who.date.unchecked':
    '確認できていません。このページでは今は日付を確認できませんでした。1\u2060分ほどしてからもう一度試してください。',
  'app.verify.who.code': '証明コード',
  'app.verify.who.code.page': 'このページ：送られてきたリンクのコードと一致します。',
  'app.verify.who.code.registry': 'VeilCoreのレジストリ。送られてきたリンクには照合できる証明コードがありません。',
  'app.verify.who.words': '名前と詳細',
  'app.verify.who.words.holder':
    '保有者自身の言葉です。このページは名前が証明コードと一致することだけを確認し、内容が正しいかは確認しません。',
  'app.verify.who.date.failed': 'ありません：このページのMidnightでの確認は失敗しました（下記参照）。',
  'app.verify.who.words.differs': '保有者の言葉ですが、表示された名前は証明コードと一致しません（下記参照）。',
  'app.verify.who.words.unchecked': '保有者自身の言葉です。何も確認していません。',
  'app.verify.who.lab': 'ラボ',
  'app.verify.who.lab.none': 'このページはどのラボの署名も確認していません。',
  'app.verify.who.signed': '{who}。このページが署名を確認しました。',
  'app.verify.who.withdrawn': 'そのウェブサイトは、その後この鍵の掲載をやめています（下記）。',
  'app.verify.who.signedUnbound': '{who}（VeilCoreのレジストリの報告）。リンクに証明コードがないため確認できません。',
  'app.verify.who.more': 'その他の署名',
  'app.verify.who.moreText': 'ほかに{n}件、下に表示しています。',
  'app.verify.who.date.none': 'まだありません。このページで確認できる限り、日付の付いたバッチに入っていません。',
  'app.verify.who.code.recomputed': 'このページ：リンクの内容からここで計算しました。',
  'app.verify.who.file': 'ファイル',
  'app.verify.who.file.noMatch':
    'あなた自身の端末：選んだファイルは封印されたものではありません。何も送信されていません。',
  'app.verify.who.file.match': 'あなた自身の端末：選んだファイルは封印されたものと同じです。何も送信されていません。',
  'app.verify.who.file.none': 'この文書にはファイルが封印されていません。',
  'app.verify.who.file.waiting': '上でファイルを選ぶと、あなた自身の端末で照合します。何も送信されません。',
  'app.verify.who.signedUnboundMatched':
    '{who}として登録された鍵（VeilCoreのレジストリの報告）。VeilCoreの運営者が名前を公開リストと照合しました（下記）。リンクに証明コードがないため署名を確認できません。',
  'app.verify.who.signedMatched':
    '{who}として登録された鍵。このページが署名を確認しました。VeilCoreの運営者が名前を公開リストと照合しました（下記）。VeilCoreがラボを保証するものではありません。',
  'app.verify.who.typed': '入力された内容（タイトル、保有者、発行者、メモ）',
  'app.verify.who.typed.holder':
    '保有者自身の言葉です。このページは証明コードと一致することだけを確認し、内容が正しいかは確認しません。',
  'app.verify.who.btc': 'Bitcoinのスタンプ',
  'app.verify.who.btc.pending':
    'Bitcoinにはまだありません。スタンプサーバーの約束だけで、まだBitcoinのブロックに入っていません。',
  'app.verify.who.btc.reported':
    'VeilCoreのレジストリは、Bitcoinのブロック{height}に入っていると報告しています。このページはBitcoin上で確認していません。',
  'app.verify.who.btc.reportedAny':
    'VeilCoreのレジストリは、Bitcoinのブロックに入っていると報告しています。このページはBitcoin上で確認していません。',
  'app.verify.who.btc.checking': 'Bitcoinで確認しています…',
  'app.verify.who.btc.linked':
    'このブラウザで確認しました：ブロック{height}のプルーフ・オブ・ワークと、このウェブサイトが固定しているブロックであるチェックポイント{checkpoint}へのつながり。このブロックにはこのバッチのスタンプが入っています。ブロック時刻：{time}。',
  'app.verify.who.btc.explorers':
    'ブロックエクスプローラー（{explorers}）の報告です：ブロック{height}にこのバッチのスタンプが入っています。このブラウザはブロック自体のプルーフ・オブ・ワークを確認しましたが、このウェブサイトが固定しているどのチェックポイントからも遠すぎるため、つながりは確認できていません。',
  'app.verify.who.btc.failed.stamp':
    'ありません：スタンプファイルがこのバッチのものではないか、このブラウザで読み取れません。',
  'app.verify.who.btc.failed.mismatch': 'ありません：スタンプが示すブロックに、このバッチのスタンプが入っていません。',
  'app.verify.who.btc.failed.headers':
    'ありません：エクスプローラーが返したブロックヘッダーが確認を通らないか、2つのエクスプローラーの答えが一致しません。',
  'app.verify.who.btc.unreachable':
    'VeilCoreのレジストリは、Bitcoinのブロックに入っていると報告しています。このブラウザはブロックエクスプローラーに接続できず、確認できませんでした。',
  'app.verify.who.btc.check': 'Bitcoinで確認',
  'app.verify.who.btc.again': 'もう一度試す',
  'app.verify.who.btc.note':
    'mempool.spaceとblockstream.infoにブロックヘッダーを問い合わせます。相手に見えるのはこのブラウザのインターネットアドレス、VeilCoreのバッチを確認していること、どのブロックかで、記録は送信されません。',
  'app.verify.who.btc.linkedUp':
    'このブラウザで確認しました：ブロック{height}のプルーフ・オブ・ワークと、このウェブサイトが固定しているブロックであるチェックポイント{checkpoint}から、Bitcoinの実際の難易度で採掘されたブロックを通じた上向きのつながり。このブロックにはこのバッチのスタンプが入っています。ブロック時刻（マイナーが設定したもの）：{time}。より新しいチェックポイントがあれば、より強く確認できます。',
  'app.verify.who.btc.batchOnly':
    'このブラウザは、バッチのスタンプがBitcoinのブロック{height}に入っていて、チェックポイント{checkpoint}につながることを確認しました。この記録がそのバッチに含まれることは、VeilCoreのレジストリが述べているだけです（送られてきたリンクに確認できる証明コードがありません）。',
  'app.verify.checkYourself':
    'ご自身で確認してください。{site}/verify を開いて記録識別子を入力するか、ご自身でインストールした確認ツールを使ってください。誰かから送られてきたページだけに頼らないでください。',
  'app.verify.addressBar': 'アドレスバーに{site}と表示されていることを確認してください。',
  'app.verify.doc.title': 'この記録は書類です',
  'app.verify.doc.what':
    '栽培ロット、収穫ロット、検査報告、またはその他の書類です。内容はここでは公開されません。このページで確認するのは日付だけです。',
  'app.verify.doc.how':
    '内容を見てファイルを確認するには、封印した人から受け取った書類のリンクを開くか、その人に求めてください。',
  'app.verify.doc.open': '書類を確認する',
} satisfies Partial<AppTranslation>;
