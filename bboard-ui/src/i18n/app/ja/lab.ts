// Japanese. DRAFT: machine-assisted, to be checked by a fluent speaker before publishing
// (docs/translations/README.md). Terms as in ../../ja.ts, plus the app's: see ./index.ts.
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const lab = {
  'app.signer.lead.receipt': '受領書の署名者：{who}',
  'app.signer.lead.signed': '署名者：{who}',
  'app.signer.lead.signedLower': '{who}が署名した',
  'app.signer.lead.by': '{who}による',
  'app.signer.certificateNo': '（証明書 {no}）',
  'app.signer.licenseNo': '（ライセンス {no}）',
  'app.signer.matchBefore': 'VeilCoreの運営者は、この名前を',
  'app.signer.matchAfter': '{number}と{date}に照合しました。',
  'app.signer.disclaimer': 'VeilCoreはラボの作業を保証しません。',
  'app.signer.rest': '{before}{host}{after}{disclaimer}',
  'app.signer.text': '{lead}。{rest}',
  'app.signer.keyNamed': '「{name}」と名乗る鍵（未確認）',
  'app.signer.keyUnnamed': '誰も名前を付けていない鍵（未確認）',
  'app.signer.keyWebsite': '{domain}が掲載している、「{name}」と名乗る鍵',
  'app.signer.keyWebsiteUnnamed': '{domain}が掲載している鍵',
  'app.signer.keyWithdrawn': '「{name}」と名乗る鍵（{domain}が撤回）',
  'app.signer.keyWithdrawnUnnamed': '誰も名前を付けていない鍵（{domain}が撤回）',
  'app.signer.domainBefore': 'この鍵はウェブサイト',
  'app.signer.domainAfter': 'を指定しており、VeilCoreは{date}にそこでこの鍵が掲載されていることを確認しました。',
  'app.signer.domainWithdrawn':
    'を指定していますが、VeilCoreは{date}にそこでこの鍵が掲載されなくなったことを確認しました。',
  'app.labid.aria': '署名用の鍵を持っているのは誰か',
  'app.labid.dash': '：',
  'app.labid.calls': 'この鍵は「{name}」と名乗っています。',
  'app.labid.callsNone': 'この鍵には名前がありません。',
  'app.labid.none.title': '未確認',
  'app.labid.none.body': '誰でもどんな名前でも鍵を作れます。頼りにする前にラボに確認してください。',
  'app.labid.expired.body':
    '以前の公開リストとの照合は期限切れです。誰でもどんな名前でも鍵を作れます。頼りにする前にラボに確認してください。',
  'app.labid.website.title': '{domain}に掲載',
  'app.labid.website.body':
    'そのウェブサイトがこの鍵を掲載しており、鍵もそのウェブサイトを指定しています。VeilCoreが最後にそこで確認したのは{date}です。VeilCoreはウェブサイトの運営者を確認しません。ラボ自身のウェブサイトで、よく似た別のアドレスではないことを確かめてください。',
  'app.labid.website.unmarked': 'VeilCoreの運営者は、この鍵と公開リストとの以前の照合を取り消しています。',
  'app.labid.listing.title': '{listing}で確認済み',
  'app.labid.listing.body':
    'VeilCoreの運営者は{date}に「{name}」という名前をこの公開リストと照合し{number}、ラボはラボのドメインのメールアドレスからこの鍵を確認しました。この照合は{until}まで有効です。',
  'app.labid.listing.website': '{domain}もこの鍵を掲載しています（VeilCoreが最後にそこで確認したのは{date}）。',
  'app.labid.websiteWithdrawn.title': 'ウェブサイトが撤回',
  'app.labid.websiteWithdrawn.body':
    '{domain}はもうこの鍵を掲載していません。VeilCoreは{date}にそれを確認しました。ラボが鍵の使用をやめたか、鍵を否認した可能性があります。ラボに尋ねずに頼りにしないでください。',
  'app.labid.listingWithdrawn.title': '未確認：公開リストとの照合を取り消し',
  'app.labid.listingWithdrawn.body':
    'VeilCoreの運営者は公開リストとの照合を取り消しました。頼りにする前にラボに確認してください。',
  'app.labid.more': 'これはどういう意味ですか？',
  'app.labid.more.what':
    'VeilCoreが確認するのは、どの鍵が署名したかと、その鍵が誰のものかについて分かっていることです。結果の質や、ラボがライセンスを持っているかは確認しません。',
  'app.labid.more.none':
    '<b>未確認</b>：誰でも鍵を作り、実在するラボの名前を含め、どんな名前でも付けられます。期限切れまたは取り消された公開リストとの照合も未確認として扱います。',
  'app.labid.more.website':
    '<b>ウェブサイトに掲載</b>：鍵がウェブサイトを指定し、そのウェブサイトが鍵を掲載しています。そのウェブサイトの運営者が鍵を認めていますが、VeilCoreは運営者が誰かを確認しません。アドレスがラボ自身のものか確かめてください。「確認済み」と表示されるのは公開リストとの照合だけです。',
  'app.labid.more.listing':
    '<b>公開リストで確認済み</b>：VeilCoreの運営者が公開のライセンスまたは認定リストでラボの名前を見つけ、ラボがラボのドメインのメールアドレスから鍵を確認しました。有効期間は最長1年です。',
  'app.labid.more.withdrawn':
    '<b>撤回</b>：ラボのウェブサイトが鍵の掲載をやめたか、VeilCoreの運営者が照合を取り消しました。頼りにする前にラボに尋ねてください。',
  'app.labid.more.how':
    'ラボが確認済みになる方法：自身のウェブサイトに鍵を掲載するか、VeilCoreに名前を公開リストと照合するよう依頼します。ラボに確認するときは、ご自身で調べた連絡先を使ってください。',
  'app.labid.own.title': '確認ページでの現在のあなたの署名用の鍵の表示',
  'app.labid.own.looking': '確認ページでの署名用の鍵の表示を調べています…',
  'app.labid.own.couldNot': '確認ページでの署名用の鍵の表示を今は調べられませんでした。',
  'app.labid.own.next.none':
    '次のステップ：ラボのウェブサイトに署名用の鍵を掲載してください。確認ページに、ウェブサイトのアドレスとともに「掲載」と表示されます。',
  'app.labid.own.next.listingWithdrawn':
    '次のステップ：ラボのウェブサイトに署名用の鍵を掲載してください。確認ページに、ウェブサイトのアドレスとともに「掲載」と表示されます。',
  'app.labid.own.next.website':
    '次のステップ：ラボの名前を公開のライセンスまたは認定リストと照合するようVeilCoreに依頼してください。確認ページにそのリストで「確認済み」と表示されます。',
  'app.labid.own.next.expired':
    '次のステップ：公開リストとの照合が期限切れです。ラボの名前をもう一度確認するようVeilCoreに依頼してください。',
  'app.labid.own.next.listing':
    'これが最も高いレベルです。{date}まで有効です。更新するには、その前にVeilCoreに再確認を依頼してください。',
  'app.labid.own.next.websiteWithdrawn':
    '{domain}はもうこの鍵を掲載していないため、確認ページではこの鍵の署名が撤回として表示されます。間違いであれば、{domain}に鍵を掲載し直してください。鍵が漏れた場合は、新しい鍵を作ってください。',
  'app.labid.own.do.website': '自分のウェブサイトに掲載する',
  'app.labid.own.do.listing': 'VeilCoreにメールする',
  'app.labid.own.mailSubject': 'ラボの鍵の名前の確認',
  'app.lab.saved.lab': '保存済み · ラボが署名した報告書と一致',
  'app.lab.saved.self': '保存済み · 一致するラボの署名なし',
  'app.lab.saved.replacedNewer': 'ラボが差し替えました。訂正版を保存してください',
  'app.lab.saved.replacedNone': 'ラボが差し替えました · {lab}からの現在の報告書なし',
  'app.lab.saved.withdrawn': 'ラボが撤回しました',
  'app.lab.theLab': 'ラボ',
  'app.lab.onDay': '（{date}）',
  'app.lab.replacedTail': '保有者はまだ訂正版を保存していません。',
  'app.lab.withdrawnTail': 'ここに保存されているファイルは今もこれですが、ラボはもうこれを支持していません。',
  'app.lab.sentence.none': 'この植物にはDNA報告書が保存されていません。',
  'app.lab.sentence.lab':
    '保存されたDNA報告書は、SHA-256により、{lead}検査報告書と一致します（署名はこのブラウザで確認済み）。{rest}',
  'app.lab.sentence.self':
    'この植物にはDNA報告書のファイルが保存されています。一致するラボの署名はないため、保有者自身の陳述です。',
  'app.lab.sentence.replaced': 'この植物に保存されたDNA報告書は、ラボにより訂正版に差し替えられました{on}。{tail}',
  'app.lab.sentence.withdrawn': 'この植物に保存されたDNA報告書は、ラボにより撤回されました{on}。{tail}',
  'app.lab.custody.sealIntact': '封緘は無傷',
  'app.lab.custody.sealNotIntact': '封緘に破損あり',
  'app.lab.custody.noSeal': '封緘なし',
  'app.lab.custody.sample': 'サンプル {v}',
  'app.lab.custody.seal': '封緘 {v}',
  'app.lab.custody.takenFromOn': '{from}から{on}に採取',
  'app.lab.custody.takenFrom': '{from}から採取',
  'app.lab.custody.takenOn': '{on}に採取',
  'app.lab.custody.witness': '立会人 {v}（VeilCoreは確認しません）',
  'app.lab.custody.comma': '、',
  'app.lab.custody.arrived': '{v}に到着',
  'app.lab.custody.condition': '状態：{v}',
  'app.lab.custody.labNo': 'ラボ番号 {v}',
  'app.lab.custody.idDiffers': 'サンプルIDが違います：送付時 {sent}、受領時 {got}',
  'app.lab.custody.sealDiffers': '封緘番号が違います：送付時 {sent}、受領時 {got}',
  'app.lab.custody.idNotConfirmed': '到着時にサンプルIDが確認されていません（送付時 {sent}）',
  'app.lab.custody.sealNotConfirmed': '到着時に封緘番号が確認されていません（送付時 {sent}）',
  'app.lab.custody.noSealOnArrival': '到着時に封緘がありません（封緘 {sent} 付きで送付）',
  'app.lab.custody.sealNotIntactOnArrival': '到着時に封緘が破損していました',
  'app.lab.custody.line': '{v}。',
  'app.lab.custody.sent': '送付時：{v}',
  'app.lab.custody.received': '受領時：{v}',
  'app.lab.custody.notCovered': 'ラボの受領書は、サンプルの詳細を対象にしていません。',
  'app.lab.custody.changed': 'ラボが署名後に到着時の詳細を変更したため、受領書はそれを対象にしていません。',
  'app.lab.custody.bothMatch': 'サンプルIDと封緘番号は、送付したものと一致します。',
  'app.lab.custody.idMatches': 'サンプルIDは、送付したものと一致します。',
  'app.lab.custody.sealMatches': '封緘番号は、送付したものと一致します。',
  'app.lab.custody.noDifference': '送付したサンプルの詳細と、ラボが到着時に書いた詳細に違いはありません。',
  'app.lab.custody.joinSentences': '',
  'app.lab.custody.locked':
    'サンプルの詳細には鍵がかかっていて、このブラウザにはその鍵がありません。見るには、ここでバックアップファイルを復元してください。',
  'app.lab.custody.lockedPasskey':
    'サンプルの詳細には鍵がかかっていて、このブラウザにはその鍵がありません。見るには、{how}か保存したバックアップファイルで、ここに記録を取り戻してください。',
  'app.lab.custody.sealedSigned':
    'ラボの受領書はサンプルの詳細に触れています。詳細は鍵をかけた状態で保存され、VeilCoreはその鍵を持っていないため、このページでは確認できません。保有者のアプリなら確認できます。',
  'app.lab.custody.holderMatch':
    '送り手のアプリが比較しました：到着したものは送ったものと一致しています。これは送り手の申告です。',
  'app.lab.custody.holderDiffers':
    '送り手のアプリが比較し、次の項目に違いを見つけました：{fields}。これは送り手の申告です。',
  'app.lab.custody.holderChanged':
    '送り手のアプリが比較しました：ラボは署名後に到着時の詳細を変更したため、受領書はそれを対象にしていません。これは送り手の申告です。',
  'app.lab.custody.removed':
    'この送付のサンプルの詳細は鍵をかける前に書かれ、その後削除されたため、この受領書とは比較できません。',
  'app.lab.send.secretNotSaved':
    'この植物の鍵がまだVeilCoreに保存されていないため、ラボコードは作られませんでした：{error}。検査報告書はこの鍵で鍵がかけられるので、先に植物と一緒に保存する必要があります。もう一度お試しください。',
  'app.lab.send.sampleNotSaved': 'ラボコードは使えますが、サンプルの詳細は保存されませんでした：{error}',
  'app.signer.sep': '',
  'app.lab.strength.unsigned': '署名なし',
  'app.lab.strength.withheld': '検査報告書（署名は非表示）',
  'app.lab.strength.withheldWhy':
    'この検査報告書の署名は報告書のファイルを示すため（2026年10月17日より前の署名）、レジストリは送付の送り主とラボにだけ見せます。ここでは確認できません。',
  'app.lab.strength.unsignedWhy':
    '記録されていますが、署名されていません。相手方による陳述ではなく、相手方についての主張です。',
  'app.lab.strength.invalid': '署名を確認できません',
  'app.lab.strength.invalidWhy':
    'この証明は、示された鍵から来たことを示せません。証明されていないものとして扱ってください。',
  'app.lab.strength.retracted': '撤回済み',
  'app.lab.strength.retractedWhy':
    '証明者が{date}に、自分の鍵で署名した撤回によって取り下げました。記録には残ります。撤回は削除ではありません。',
  'app.lab.strength.unverifiedRetraction':
    'レジストリは証明者の署名がない撤回も報告していますが、ここでは無視しています。',
  'app.lab.strength.matched': '署名あり · 公開リストで確認済み',
  'app.lab.strength.matchedWhy': '{text}署名はこのブラウザで確認しました。{acc}{unverified}',
  'app.lab.strength.accreditation': '{by}による{scheme}の認定が記載されています。{by}に確認してください。',
  'app.lab.strength.expired': 'この名前の以前の照合は期限切れです。',
  'app.lab.strength.notChecked': '署名あり · 未確認',
  'app.lab.strength.listingWithdrawn': '署名あり · 公開リストとの照合を取り消し',
  'app.lab.strength.website': '署名あり · {domain}に掲載',
  'app.lab.strength.websiteWhy': '{text}そのウェブサイトがラボ自身のものか確かめてください。',
  'app.lab.strength.websiteWithdrawn': '署名あり · ウェブサイトが撤回（{domain}）',
  'app.lab.strength.websiteWithdrawnWhy': '{text}ラボに尋ねずに頼りにしないでください。',
  'app.lab.strength.anyName': '{text}。誰でもどんな名前でも鍵を登録できるため、誰が署名したかは示しません。{expired}',
  'app.lab.strength.unregistered':
    '誰も登録していない鍵による署名です。署名は有効ですが、鍵を持つのが誰かはわかりません。',
  'app.lab.field.sampleId': 'サンプルID',
  'app.lab.field.sealNumber': '封緘番号',
  'app.lab.field.takenFrom': '採取元',
  'app.lab.field.takenOn': '採取日',
  'app.lab.field.witness': '立会人',
  'app.lab.field.arrivedOn': '到着日',
  'app.lab.field.condition': '状態',
  'app.lab.field.labRef': '受付番号',
  'app.lab.field.sealIntact': '封緘は無傷',
  'app.lab.field.noHiddenCondition': '{label}には、タブや見えない文字（方向記号など）を入れられません。',
  'app.lab.field.noHidden': '{label}には、改行、タブ、見えない文字（方向記号など）を入れられません。',
  'app.lab.field.realDate': '{label}は実在する日付にしてください。',
  'app.lab.field.tooLong': '{label}は{limit}文字までです。',
  'app.lab.err.noSuch': 'そのラボコードの送付はありません。コードをすべてコピーしたか確認してください。',
  'app.lab.err.used': 'このラボコードはすでに使われています。',
  'app.lab.err.noMatch': 'そのラボコードは一致しません。育成者が受け取ったコードを聞いてください。',
  'app.lab.err.tooOld': 'このラボコードは古すぎて使えません。新しいコードを作るよう育成者に依頼してください。',
  'app.lab.err.gone': 'このラボコードに対応する育成者の記録がありません。新しいコードを作るよう依頼してください。',
  'app.lab.err.changed':
    '育成者がラボコードを作った後で、この植物の記録を変更しました。新しいコードを依頼してください。',
  'app.lab.err.notReceived': 'このラボコードはまだ誰も使っていません。',
  'app.lab.err.onlyLab': 'それができるのは、このラボコードを使ったラボだけです。',
  'app.lab.err.tooMany':
    'まだ誰も使っていないラボコードが多すぎます。いくつか使われるか、古いものが期限切れになるのを待ってください。',
  'app.lab.send.ready': '送る準備ができました',
  'app.lab.send.title': '{name}を送る',
  'app.lab.send.give': 'このラボコードを{handle}に渡してください。入力すると、サンプルが届いたことに署名できます。',
  'app.lab.send.giveWithResults':
    'このラボコードを{handle}に渡してください。入力すると、サンプルが届いたことに署名し、あなただけが開ける検査報告書を送り返せます。',
  'app.lab.send.copied': 'コピーしました',
  'app.lab.send.copy': 'コードをコピー',
  'app.lab.send.dontWrite':
    '<b>メッセージかメールで送ってください。荷物には書かないでください。</b>このラボコードを持つ人は誰でも送付を確認できます。',
  'app.lab.send.shortRef':
    '短い参照番号：<b>{ref}</b>。電話で伝えてもかまいません。これだけでは送付物を受け取れません。相手にも同じ参照番号が表示されます。',
  'app.lab.send.labWillCheck': '<b>相手が確認する内容：</b>{line}。',
  'app.lab.send.nothingYet':
    'まだ何も変わっていません。相手がコードを入力するまで、植物のページには「待機中」と表示され、このコードをもう一度表示できます。相手はVeilCoreのホームの入力欄に貼り付けます。',
  'app.lab.send.intro': '相手は、あなたの記録に紐付いた自分の記録を持ち、届いたことを自分の鍵で署名できます。',
  'app.lab.send.forWhom': '誰に送るものですか？',
  'app.lab.send.forLab': 'ラボ',
  'app.lab.send.forOther': '育成者または購入者',
  'app.lab.send.writeNumber': 'チューブや袋には、サンプル番号 <b>{number}</b> だけを書いてください。',
  'app.lab.send.writeNumberNamed':
    '相手が照合できるように、チューブや袋にサンプル番号 <b>{number}</b> を書いてください。',
  'app.lab.send.number': 'サンプル番号 <b>{number}</b>',
  'app.lab.send.numberHelp':
    '相手に届くのはサンプル番号です。VeilCoreがあなたの名前や記録の名前を相手に伝えることはありません。それでも、2つのサンプルが同じ記録のものであることは相手にわかります。発送や支払いからあなたが誰かわかることもあります。',
  'app.lab.send.speciesGoes': 'いっしょに送るもの：{species}。',
  'app.lab.send.addNames': '名前と詳細を加える',
  'app.lab.send.dropNames': '名前を送らない',
  'app.lab.send.namesGo': '相手に届くもの：{details}。',
  'app.lab.send.alreadyPublic': 'この記録ですでに公開されているもの：{list}。調べた人は誰でも見ることができます。',
  'app.lab.send.wentNumber':
    '相手に届くのはサンプル番号です。VeilCoreがあなたの名前や記録の名前を相手に伝えることはありません。',
  'app.lab.send.failedClosed': '{handle}へのコードはまだありません。入力した内容はフォームに残っています。',
  'app.lab.send.openAgain': 'フォームをもう一度開く',
  'app.lab.send.numbersSent': '送ったときのサンプル番号',
  'app.lab.send.numbersSentHelp':
    'どの番号がどの記録だったかを見られるのは、あなただけです。番号はこの記録といっしょに鍵をかけて保存され、バックアップを復元すると戻ります。',
  'app.lab.send.who': '相手の名前または事業者名',
  'app.lab.send.whoHelp': 'この名前はあなただけに表示されます。',
  'app.lab.send.from': 'あなたの名前または事業者名（相手に表示されます）',
  'app.lab.send.fromHelp': '送り主として相手に表示されます。鍵をかけて保存され、私たちはその鍵を持っていません。',
  'app.lab.send.quantity': '数量（任意）',
  'app.lab.send.quantityPlaceholder': '例：挿し穂10本',
  'app.lab.send.note': '相手へのメモ（任意）',
  'app.lab.send.noteHelp': '相手だけが見られます。名前や場所を書くと、あなたが誰かわかることがあります。',
  'app.lab.send.count': '{max}文字中{n}文字。',
  'app.lab.send.sample': 'サンプル（任意）',
  'app.lab.send.sampleHelp':
    '到着時に相手がこれらを確認し、それぞれを確定または訂正します。相手の署名付きの受領書は、あなたが書いた内容と相手が確認した内容の両方を対象にします。名前や場所を書くと、あなたが誰かわかることがあります。',
  'app.lab.send.sampleIdHelp': '空欄にすると、コードといっしょに表示される番号を使います。',
  'app.lab.send.sampleId': 'サンプルID／チューブや袋のラベル',
  'app.lab.send.sealNumber': '封緘番号または袋の番号',
  'app.lab.send.takenFromHelp': '母株、またはその場所のタグ。',
  'app.lab.send.witness': '立会人（任意）',
  'app.lab.send.witnessHelp': '採取と封緘を見た人。VeilCoreは確認しません。',
  'app.lab.send.addSample': 'サンプルのラベルと封緘を加える（任意）',
  'app.lab.send.make': 'コードを作る',
  'app.lab.send.shareTitle': 'VeilCoreのラボコード',
  'app.lab.send.share': '共有',
  'app.lab.send.hide': '隠す',
  'app.lab.send.showAgain': 'コードをもう一度表示',
  'app.lab.send.waiting': '<b>{handle}に送付、待機中</b>（{date}から）。',
  'app.lab.send.waitingSample': '{line}。',
  'app.lab.send.otherBrowser':
    'このコードは別のブラウザで作られたため、ここにはありません。なくした場合は新しく作ってください。',
  'app.lab.recv.statement': '「{label}」と表示されたサンプル{qty}が{code}届きました。',
  'app.lab.recv.statementNumber': '「{label}」として送られたサンプル{qty}が{code}届きました。',
  'app.lab.recv.unlabelled': 'ラベルなし',
  'app.lab.recv.statementQty': '（{qty}、育成者の記載どおり）',
  'app.lab.recv.statementCode': 'ラボコード {code} で',
  'app.lab.recv.quoted': '「{v}」',
  'app.lab.recv.breederWrote': '<b>育成者の記載：</b>{line}',
  'app.lab.recv.onArrival': '<b>到着時：</b>{line}',
  'app.lab.recv.aboutRecord': '育成者の記録 {id} について。証明コード',
  'app.lab.recv.pointing': '受け取った記録を指しています',
  'app.lab.recv.signedByKey': 'あなたの鍵（{name}）で署名',
  'app.lab.recv.unnamed': '名前なし',
  'app.lab.recv.howArrived': '到着時の様子',
  'app.lab.recv.checkTube': 'チューブや袋を確認してください。育成者の記載と違う点は変更してください。すべて任意です。',
  'app.lab.recv.sampleIdOnArrival': '到着時のサンプルID',
  'app.lab.recv.sampleIdSent': 'チューブや袋に書かれているとおりに入力してください。送り主の記録では {id} です。',
  'app.lab.recv.sealOnArrival': '到着時の封緘番号',
  'app.lab.recv.sealIntactQ': '封緘は無傷ですか？',
  'app.lab.recv.yes': 'はい',
  'app.lab.recv.no': 'いいえ',
  'app.lab.recv.noSeal': '封緘なし',
  'app.lab.recv.arrivedHelp': '届いた日。',
  'app.lab.recv.conditionPlaceholder': '例：低温、袋は乾燥、根は無傷',
  'app.lab.recv.accession': 'あなたの受付番号',
  'app.lab.recv.accessionHelp': '受領書に載るので、育成者に見えます。',
  'app.lab.recv.differs': '育成者の記載と違います。育成者は受領書でこれを見ます：',
  'app.lab.recv.notFilledIn': '未入力です。このまま署名すると、育成者は受領書で次の内容を見ます：',
  'app.lab.recv.exactly': 'あなたの鍵で、この送付の受領書に署名できます。受領書の内容は正確に次のとおりです：',
  'app.lab.recv.fingerprintFrom':
    'この証明コードはレジストリから取得したもので、{id}の公開ページの報告と一致します。育成者から証明コードを受け取っている場合は、署名の前に照合してください。',
  'app.lab.recv.physically': 'この素材を実際に受け取りました。',
  'app.lab.recv.dontSign': '署名しない',
  'app.lab.recv.signWithKey': '自分の鍵で署名する',
  'app.lab.recv.turnAway':
    '受け取りを断りますか？何も署名されず、VeilCoreから育成者には知らされません。ご自身で伝えてください。',
  'app.lab.recv.damaged': '破損して届いた',
  'app.lab.recv.wrongSample': '違うサンプルだった',
  'app.lab.recv.rejected': '受け取ったが拒否（破損または違うサンプル）',
  'app.lab.recv.nothingSigned': '{problems}何も署名されていません',
  'app.lab.recv.askNewCode':
    'この配送では到着時の詳細に鍵をかけられません。コードの最後の部分が欠けているか、送り主のサンプル詳細がVeilCoreに届いていません。何も送信も署名もされていません。送り主に新しいコードを依頼してください。',
  'app.lab.recv.notSaved': '到着時の詳細が保存されなかったため（{error}）、何も署名されていません',
  'app.lab.recv.savedDifferent':
    'レジストリから戻ったサンプルの詳細がこの画面と違うため、何も署名されていません。ページを再読み込みして、もう一度確認してください',
  'app.lab.recv.unlinked':
    '受領書は署名されましたが、この送付に紐付けられなかったため（{error}）、育成者にはまだ見えません。もう一度試すか、後で植物のページから紐付けてください。',
  'app.lab.recv.linkIntro':
    '受領書は署名済みです。育成者に見えるよう、この送付に紐付けてください。それまで育成者のページでは数えられません。植物についての陳述は誰でも署名できますが、送付に紐付けられるのはラボコードを使った人だけだからです。',
  'app.lab.recv.linking': '紐付けています…',
  'app.lab.recv.setUpFirst': '先にラボの署名用の鍵を設定してください。その後、このサンプルが届いたことに署名できます。',
  'app.lab.recv.checking': '育成者の記録を確認しています…',
  'app.lab.recv.notRecorded': '受領書は記録されませんでした：{error}。',
  'app.lab.recv.noCodeHere': 'この端末には、この植物のラボコードがありません',
  'app.lab.recv.receivedNotRecorded':
    '送付は受け取りましたが、署名付きの受領書は記録されませんでした：{error}。後で植物のページから署名できます。',
  'app.lab.recv.title': '素材を受け取る',
  'app.lab.recv.signTitle': '受け取ったものに署名しますか？',
  'app.lab.recv.intro':
    '育成者から受け取ったラボコードを入力してください。受け取ったものについて自分の記録ができ、育成者の記録に紐付けられます。また、このコードを持つ人が送付を受け取ったことがレジストリに記録されます。署名用の鍵があれば、何かに署名する前に、署名する内容をそのまま確認できます。',
  'app.lab.recv.codeLabel': 'ラボコード',
  'app.lab.recv.missingLock':
    'このコードは最後の部分が欠けています。サンプルは受け取れますが、完全なコードを手に入れるまで報告書は送り返せません。',
  'app.lab.recv.refused': '送付は受け取られ、あなたの記録が作られました。{reason}',
  'app.lab.recv.onlyConfirm': '実際に受け取ったものだけを確認してください。これは他の人が頼りにする陳述です。',
  'app.lab.recv.receiveIt': '受け取る',
  'app.lab.recv.saveBackup': 'バックアップを保存する',
  'app.lab.recv.backToCode': 'コードに戻る',
  'app.lab.recv.goToRecord': '記録へ移動',
  'app.lab.key.role.laboratory': 'ラボ',
  'app.lab.key.role.inspector': '検査員',
  'app.lab.key.role.registry': 'レジストリ',
  'app.lab.key.role.breeder': '育成者',
  'app.lab.key.role.other': 'その他',
  'app.lab.key.couldNotCreate': '鍵を作れませんでした。',
  'app.lab.key.notPublished':
    '鍵はこのブラウザに保存されましたが、公開されませんでした：{error}。もう一度お試しください。',
  'app.lab.key.yours': 'あなたの署名用の鍵',
  'app.lab.key.setUp': '署名用の鍵を設定する',
  'app.lab.key.notPublishedYet':
    ' · まだ公開されていません。公開されるまで、誰もあなたの署名をこの名前と照合できません。',
  'app.lab.key.publishAgain': 'もう一度公開する',
  'app.lab.key.publicKey': '公開鍵',
  'app.lab.key.ready': '鍵の準備ができました。サンプルの到着の署名と、検査報告書への署名ができます。',
  'app.lab.key.continue': '続ける',
  'app.lab.key.optional.title': 'この鍵が貴ラボのものだと示す（任意・一度だけ）',
  'app.lab.key.optional.intro':
    'サンプルの受け取りや署名には必要ありません。署名を確認する人が、その名前が貴ラボのものだとわかるようになります。私たちが照合するのは名前だけで、あなたの仕事を保証するものではありません。',
  'app.lab.key.optional.step1':
    '公開されているライセンスまたは認定の登録情報を<mail>hunter@veilcore.org</mail>までメールでお送りください。',
  'app.lab.key.optional.step2':
    'または、ラボのウェブサイトを管理している場合：このファイルを /.well-known/veilcore-lab.json に置き、ドメインを入力して「今すぐ確認」を押してください。VeilCoreに問い合わせなくても、鍵とサイトが対応していることを誰でも確認できます。鍵を使わなくなっても、掲載したままにしてください。掲載をやめるのは鍵を否認するときだけです。VeilCoreの毎日の確認で、約1日あけて2回続けて見つからなかった時点で、各ページにサイトがこの鍵の掲載をやめたと表示され、この鍵は別のサイトを指定できなくなります。鍵が漏えいした場合は、名前確認の取り消しのため hunter@veilcore.org にもご連絡ください。',
  'app.lab.key.optional.otherWays': 'その他の方法',
  'app.lab.key.showKey': '鍵を表示',
  'app.lab.key.hideKey': '鍵を隠す',
  'app.lab.key.copyKey': '鍵をコピー',
  'app.lab.key.copied': 'コピーしました',
  'app.lab.key.domain.saveFile': 'veilcore-lab.json を保存',
  'app.lab.key.domain.orTxt':
    'DNSしか変更できない場合は、_veilcore-lab.<ドメイン> に次のTXTレコードを追加してください：',
  'app.lab.key.domain.field': '自社サイトのドメイン',
  'app.lab.key.domain.look': '今すぐ確認',
  'app.lab.key.domain.found': '確認できました：{domain} はこの鍵を掲載しています。VeilCoreは毎日確認し直します。',
  'app.lab.key.domain.notFound':
    'まだ見つかりません（{why}）。ファイルの場所を確認し、10分後にもう一度確認してください。',
  'app.lab.key.domain.couldNot': '確認できませんでした：{error}',
  'app.lab.key.domain.orDid':
    'または、ウェブサイトにW3C did:web文書（/.well-known/did.json）がある場合は、そこに鍵を掲載できます。次の項目をverificationMethodに、そのidをassertionMethodに追加してください。did.jsonがまだない場合は、下で保存できます。先に上でドメインを入力してください。',
  'app.lab.key.domain.saveDid': 'did.json を保存',
  'app.lab.key.domain.withdrawn':
    '{domain} はこの鍵の掲載をやめたため、この鍵は別のサイトを指定できません。そのサイトが掲載していた場所に鍵を戻すか、新しい鍵を作成してください。',
  'app.lab.key.privateWarning':
    '秘密鍵は暗号化されずにこのブラウザの保存領域に保管され、他の場所にはありません。試すだけなら問題ありません。このサイトで動くもの、またはこのサイトにアクセスできるブラウザ拡張機能なら、読み取れる可能性があります。なくすと新しく署名できなくなります。以前に署名したものは有効なままなので、安全な場所にバックアップしてください。実際に使うラボは、自社のシステム内で署名します。<link>連携ガイド</link>をご覧ください。',
  'app.lab.key.downloadBackup': '鍵のバックアップをダウンロード',
  'app.lab.key.backupNow':
    'ラボの鍵はこのブラウザにしかなく、これまでに保存したバックアップには含まれていません。スマートフォンやコンピューターをなくしても鍵を失わないよう、今すぐ新しいバックアップを保存してください。',
  'app.lab.key.backedUp': 'バックアップを保存し、確認しました。',
  'app.lab.key.matchHow':
    '照合済みと表示するには、公開されているライセンスまたは認定の登録情報を<mail>hunter@veilcore.org</mail>までお送りください。私たちが照合するのは名前だけで、あなたの仕事を保証するものではありません。',
  'app.lab.key.intro':
    '素材を受け取ったことを確認したり、報告書に署名したりすると、あなただけが持つ鍵で署名されます。それは私たちが代わりに記録したものではなく、あなたの陳述になります。鍵はこのブラウザで作られ、公開されるのは公開鍵の部分、名前、入力した認定だけです。',
  'app.lab.key.name': '名前',
  'app.lab.key.nameHelp': 'あなたの署名が表示されるときの名前です。育成者と、育成者が署名を見せた人に表示されます。',
  'app.lab.key.role': '役割',
  'app.lab.key.accreditation': '認定（任意）',
  'app.lab.key.accreditationHelp':
    '記録はしますが、確認はしません。署名を確認する人は、認定機関に直接確かめられます。そのために認定機関の名前を入れます。',
  'app.lab.key.scheme': '制度',
  'app.lab.key.stateLicense': '州のライセンス',
  'app.lab.key.accNumber': '認定番号',
  'app.lab.key.accreditor': '認定機関',
  'app.lab.key.accreditorPlaceholder': '例：A2LA、PJLA、州の機関',
  'app.lab.key.create': '鍵を作る',
  'app.lab.results.replacedNewer':
    '<b>この植物に保存されたDNA報告書は、ラボにより差し替えられました。</b>訂正版を保存してください。開いて「この植物に保存する」をタップします。',
  'app.lab.results.replacedNone':
    '<b>この植物に保存されたDNA報告書は、ラボにより差し替えられました。</b>{lab}からの現在の報告書はありません。元の報告書は差し替えられ、訂正版は撤回されました。',
  'app.lab.results.withdrawn':
    '<b>この植物に保存された検査報告書は、ラボにより撤回されました。</b>別のものを保存するまで保存されたままで、証明書とリンクには撤回されたと表示されます。',
  'app.lab.results.withdrawnNewer':
    '<b>この植物に保存された検査報告書は、ラボにより撤回されました。</b>別のものを保存するまで保存されたままで、証明書とリンクには撤回されたと表示されます。新しい検査報告書が届いています。開いて、この植物に保存してください。',
  'app.lab.results.unsigned':
    'このファイルと完全に一致するラボの署名はありません。あなたの鍵で開きましたが、ラボが署名するまで、ラボの検査報告書として扱わないでください。',
  'app.lab.results.noReceipt':
    '<b>{who}が署名していますが、ラボはこの送付の受領書に署名していません。</b>ファイルはその鍵の署名と一致しますが、その鍵があなたのサンプルを受け取ったことを示すものはありません。頼る前にラボに確認してください。',
  'app.lab.results.otherKey':
    '<b>{who}が署名していますが、この送付の受領書に署名した鍵ではありません。</b>ファイルはその鍵の署名と一致しますが、その鍵があなたのサンプルを受け取ったことを示すものはありません。頼る前にラボに確認してください。',
  'app.lab.results.signed':
    '<b>{lead}</b>（鍵 {key}）。署名はこのブラウザで確認しました。この送付の受領書にも同じ鍵が署名しています。',
  'app.lab.results.locked':
    'バックアップにあるこの植物の鍵で、あなただけが開けるように鍵がかかっています。VeilCoreは鍵がかかったまま保存し、鍵を持っていません。',
  'app.lab.results.noKey':
    'この植物の鍵はこの端末にないため、ここでは検査報告書を開けません。先に<link>バックアップから植物を取り戻してください</link>。',
  'app.lab.results.gotIt': 'わかりました',
  'app.lab.results.whatOthersSee':
    '<b>他の人に見えるもの。</b>この報告書へのラボの署名は、報告書と同じく非公開で、あなたとラボだけが見られます。表示するには、「誰かに見せる」を選び、「ラボの署名」でオンにします。そのリンクを持つ人には、ラボがこの植物についての報告書に署名したことと、ラボの鍵が登録されている名前が見えます。名前には、VeilCoreの運営者が公開のライセンスや認定のリストと照合していない限り「未確認」と表示されます。DNA報告書をこの植物に保存すると、ラボがそのファイルに署名したこともページに表示できます。',
  'app.lab.results.noCurrent':
    '{lab}からの現在の報告書はありません。元の報告書は差し替えられ、訂正版は撤回されました。',
  'app.lab.results.looking': '検査報告書を探しています…',
  'app.lab.results.nothingYet': 'まだありません。この植物を送ったラボが検査報告書を送ると、ここに表示されます。',
  'app.lab.results.from': '{lab}から · {id}',
  'app.lab.results.kindLine': '{kind}（ラボが指定した種類）',
  'app.lab.results.kindUnknown': '検査報告書（ラボが種類を示すようになる前に送られたもの）',
  'app.lab.results.notTie':
    '記録を植物や動物そのものに結び付けるのはDNA報告書だけです。そのため、この報告書は記録のDNA報告書としては保存されません。保管するにはダウンロードしてください。',
  'app.lab.results.sent': '送信：{when}',
  'app.lab.results.corrects': ' · {id}の訂正',
  'app.lab.results.savedHere': ' · この植物に保存済み',
  'app.lab.results.withdrawnOn': '{date}にラボが撤回',
  'app.lab.results.stillSaved': '。この植物には保存されたままです。',
  'app.lab.results.replacedByNewer': '新しい検査報告書に差し替えられました',
  'app.lab.results.opening': '開いています…',
  'app.lab.results.fileLine': '{type} · ファイルのSHA-256 {sha} · 「{name}」としてダウンロード',
  'app.lab.results.download': 'ファイルをダウンロード',
  'app.lab.results.replacesSaved':
    'この植物にはすでに検査報告書が保存されています。これを保存すると置き換わります。次の画面で確認します。',
  'app.lab.facts.title': '一緒に届いたもの',
  'app.lab.facts.labelled': '「{name}」と表示、育成者 {by}',
  'app.lab.facts.numberOnly': '「{name}」として送付。送り主は名前も育成者も伝えていません',
  'app.lab.facts.notGivenBy': '送り主からの記載なし',
  'app.lab.facts.unknown': '不明',
  'app.lab.facts.code': ' · {code}（受付記録用のあなたの参照番号）',
  'app.lab.facts.arrived': ' · {date}に到着',
  'app.lab.facts.quantity': '<b>数量（育成者の記載どおり）：</b>{qty}',
  'app.lab.facts.notGiven': '記載なし',
  'app.lab.facts.note': '<b>育成者のメモ：</b>{note}',
  'app.lab.facts.none': 'なし',
  'app.lab.facts.onArrival': '<b>到着時（あなたの受領書）：</b>{line}',
  'app.lab.facts.ref': 'あなたの参照番号／受付番号',
  'app.lab.facts.refHelp': 'あなただけが見られます。ホームの検索で見つかります。',
  'app.lab.facts.save': '保存',
  'app.lab.out.couldntLoad': '送ったものを読み込めませんでした：{error}。',
  'app.lab.out.offHere':
    'このネットワークでは、まだVeilCoreを通じて検査報告書を送り返せません。いつもの方法で育成者に送ってください。',
  'app.lab.out.noDelivery': 'この植物は送付で届いたものではないため、検査報告書を送り返す相手がいません。',
  'app.lab.out.otherDelivery': 'そのラボコードは別の送付のものです。',
  'app.lab.out.noLock':
    'そのラボコードには、鍵をかけるための情報が含まれていません。アプリからもう一度送るよう育成者に依頼してください。',
  'app.lab.out.tooBig': 'そのファイルは14 MBを超えています。',
  'app.lab.out.withdrawFailed': '何も撤回されていません。署名を撤回できませんでした（{error}）。',
  'app.lab.out.fileStillThere':
    '署名は撤回されましたが、ファイルはまだレジストリにあります（{error}）。もう一度「撤回」をタップしてください。',
  'app.lab.out.withdrawnNote': '撤回しました。育成者には撤回されたことが見え、もう開けません。{extra}',
  'app.lab.out.spaced': '{v}',
  'app.lab.out.correctionWarning':
    '元の報告書は差し替えられたままです。あなたが送るまで、育成者の手元にはあなたからの有効な報告書がありません。',
  'app.lab.out.couldntCheck': '何も署名されていません。すでに送ったものを確認できませんでした（{error}）。',
  'app.lab.out.notConfirmed': '公開レジストリから育成者の記録を確認できなかったため、何も署名されていません。',
  'app.lab.out.notRecorded': '何も送られていません。署名が記録されませんでした（{error}）。',
  'app.lab.out.noAnswer': '応答なし',
  'app.lab.out.didntSendUndoFailed':
    'ファイルを送れず（{error}）、その署名の撤回にも失敗しました（{undo}）。もう一度送ってみてください。失敗が続く場合は、署名用の鍵のページから撤回してください。',
  'app.lab.out.didntSend':
    'ファイルを送れませんでした（{error}）。その署名は撤回したので、育成者が受け取っていないファイルを指すものはありません。もう一度お試しください。',
  'app.lab.out.oldSigLeft': 'その署名を撤回できませんでした（{error}）',
  'app.lab.out.oldFileLeft': 'そのファイルはまだレジストリにあります（{error}）',
  'app.lab.out.oldLeft':
    '訂正版のファイルは送りましたが、古いものが完全には撤回されていません：{left}。このページから古いものを撤回してください。',
  'app.lab.out.andJoin': '。また、',
  'app.lab.out.sent': '送信しました',
  'app.lab.out.sentText':
    '開けるのは育成者だけです。報告書へのあなたの署名も非公開で、育成者とあなただけが見られます。ただし、育成者が確認リンクに表示すると選んだ場合は別です。サンプルの受領書に署名していて、育成者が「DNA報告書が保存されているか」を表示した場合、育成者の確認ページには、ラボがサンプルを受け取ったことと、届いたものが送ったものと一致するかどうかが、あなたのラボの名前なしで表示されます。',
  'app.lab.out.sentName':
    '表示された場合、そのリンクを持つ人にはあなたの鍵が登録されている名前も見えます。VeilCoreの運営者が公開のライセンスや認定のリストと照合するまでは、「「{name}」と名乗る鍵（未確認）」と表示されます。',
  'app.lab.out.yourLab': 'あなたのラボ',
  'app.lab.out.youSent': '送った検査報告書',
  'app.lab.out.rowHead': '{id} · {when}に送信',
  'app.lab.out.withdrawing': '撤回しています…',
  'app.lab.out.yesWithdraw': 'はい、撤回します',
  'app.lab.out.keepIt': '残す',
  'app.lab.out.withdraw': '撤回',
  'app.lab.out.sendCorrected': '訂正したファイルを送る',
  'app.lab.out.confirmText':
    'その署名は撤回され（撤回済みとして記録に残ります）、ファイルは削除されます。育成者には「ラボが撤回」と表示されます。',
  'app.lab.out.replacesIntro':
    'これは、{when}に送った検査報告書 {id} を置き換えます。古いものは撤回され、ファイルは削除され、その署名には「差し替え済み」と記されます。',
  'app.lab.out.intro':
    'ブラウザが、ラボの鍵で検査報告書のコードに署名し、育成者だけが開けるようにファイルに鍵をかけます。鍵のかかったファイルは、育成者が開くまでVeilCoreのサーバーで待機します。VeilCoreはその鍵を持っていません。',
  'app.lab.out.cancelCorrection': '訂正をやめる',
  'app.lab.out.turnedAway': 'このサンプルの受け取りを断ったため、送る検査報告書はありません。',
  'app.lab.out.setUpFirst':
    '先にラボの署名用の鍵を設定してください。そうすると、育成者はその検査報告書があなたのラボが作成したものだとわかります。',
  'app.lab.out.noLockHere':
    'このブラウザには、この送付に育成者の鍵をかけるための情報がありません。育成者から送られたラボコードを貼り付けてください。',
  'app.lab.out.useCode': 'このラボコードを使う',
  'app.lab.out.notSignedReceipt':
    'このサンプルが届いたことに、まだ署名していません。署名するまで、育成者には、あなたの検査報告書がサンプルの受け取りを確認していない鍵による署名と表示されます。',
  'app.lab.out.notLinked': '受領書は署名済みですが、まだこの送付に紐付けられていないため、育成者には見えません。',
  'app.lab.out.fileFp': '{size} · コード {fp}',
  'app.lab.out.differentFile': '別のファイルを選ぶ',
  'app.lab.out.chooseCorrected': '訂正したファイルを選ぶ',
  'app.lab.out.chooseReport': '報告書を選ぶ',
  'app.lab.out.kindTitle': 'どの種類の報告書ですか？',
  'app.lab.out.kindHelp':
    '選んだ種類は育成者に表示されます。記録を植物や動物そのものに結び付けるのはDNA報告書だけです。',
  'app.lab.kind.dna': 'DNA報告書',
  'app.lab.kind.pathogen': '病原体・ウイルス検査',
  'app.lab.kind.other': 'その他の検査報告書',
  'app.lab.out.signing': '署名して鍵をかけています…',
  'app.lab.out.signLockSend': '署名し、鍵をかけて送る',
  'app.lab.out.alreadyGone': '訂正しようとしている検査報告書は、すでに撤回または差し替えられています。',
  'app.lab.out.sameFile': 'この送付で、まったく同じファイルをすでに送っています。何も署名されていません。',
  'app.lab.out.cap':
    'この送付にはすでに検査報告書が{cap}件あり、これが上限です。先に1件撤回してください。何も署名されていません。',
  'app.lab.out.rowsCap':
    'この送付は、撤回したものも含めて、受け付けられる検査報告書の上限に達しました。新しいラボコードを育成者に依頼してください。何も署名されていません。',
  'app.lab.out.rowReplaced': '訂正したファイルに差し替えられました。',
  'app.lab.out.rowWithdrawn': '{date}に撤回しました。',
  'app.lab.out.rowSigned': 'あなたの鍵で署名 · コード {fp}',
  'app.lab.out.rowRetracted': '署名は撤回されましたが、ファイルはまだレジストリにあります。撤回して完了してください。',
  'app.lab.out.rowNotSigned': 'このブラウザの鍵では署名されていません。',
  'app.lab.card.unknownBreeder': '不明な育成者',
  'app.lab.card.numberOnly': '育成者の記載なし',
  'app.lab.card.received': '{date}に受領',
  'app.lab.card.turnedAway': '受け取りを拒否',
  'app.lab.card.signed': '受領書に署名済み ✓',
  'app.lab.card.notSigned': '受領書はまだ署名されていません',
  'app.lab.card.ref': '参照 {ref}',
  'app.lab.send.theLab': 'ラボ',
  // LabResults.tsx: a lock this browser can’t vouch for (round 3, P1)
  'app.lab.out.pasteAgain':
    'この記録の検査報告書に鍵をかけるための情報はラボコードと照合できないため、それを使って何も送りません。ラボコードをもう一度貼り付けてください。',
  'app.signer.demo': '{who}（デモ：VeilCoreのデモ用の鍵で、架空のデータにだけ使います。ラボではありません）',
  'app.labid.demo': 'デモ：これはVeilCoreのデモ用の鍵で、架空のデータにだけ使います。ラボではありません。',
} satisfies Partial<AppTranslation>;
