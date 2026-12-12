// The record app in Japanese: firma digital in a sealed PDF (../en/firma.ts). 「firma digital」と
// 「firma electrónica」はアルゼンチンの法律上の名称なので、スペイン語のまま。DRAFT: machine-assisted,
// to be checked by a fluent speaker before publishing (docs/translations/README.md).
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const firma = {
  'app.doc.firma.checking': '{name}の署名を探しています…',
  'app.doc.firma.digital': '電子署名（firma digital、アルゼンチン）の署名者：{who}、証明書の発行者：{issuer}',
  'app.doc.firma.electronic':
    'firma electrónicaであり、firma digitalではありません。誰も確認していない証明書によると、署名者は{who}です。',
  'app.doc.firma.why.no-chain': '証明書が、アルゼンチンのfirma digitalのルートであるAC Raízにつながっていません。',
  'app.doc.firma.why.not-valid-then': '署名日に証明書が有効ではありませんでした。',
  'app.doc.firma.why.revoked': 'ファイルに含まれる認証事業者のリストで、証明書が失効しています。',
  'app.doc.firma.why.key-usage': 'この証明書は文書への署名用ではありません。',
  'app.doc.firma.broken': '{name}の署名がファイルと一致しません。署名後にファイルが変更されたか、署名が壊れています。',
  'app.doc.firma.unsupported': '{name}には、このサイトでは確認できない種類の署名があります。',
  'app.doc.firma.unreadable': '{name}には、このサイトでは読めない署名があります。',
  'app.doc.firma.write': '署名者の名前と番号をこの記録に書き込む',
  'app.doc.firma.writeHelp':
    '署名者の名前、CUILまたはCUIT、所属組織、証明書の詳細を、この記録のメモに追加します。この記録を含む確認リンクを受け取った人は誰でも読めます。VeilCoreは読めません。チェックを入れなければ、署名については何も書き込まれません。',
  'app.doc.firma.noRoom':
    '署名の詳細の一部が、この記録のメモに収まりません。メモを短くするか、「{box}」のチェックを外してから、もう一度封印してください。',
  'app.doc.firma.tooMany':
    'これらのファイルには{max}件を超える署名があり、記録のメモに書き込めるのは{max}件分までです。「{box}」のチェックを外すか、ファイルを減らしてから、もう一度封印してください。',
  'app.doc.firma.tooManyOne':
    'このファイルには{max}件を超える署名があり、記録のメモに書き込めるのは{max}件分までです。「{box}」のチェックを外してから、もう一度封印してください。',
  'app.doc.firma.tooManyEach':
    'どのファイルにも{max}件を超える署名があり、記録のメモに書き込めるのは{max}件分までです。「{box}」のチェックを外してから、もう一度封印してください。',
  'app.doc.firma.recordedPick': '上でファイルを選ぶと、ここでご自身で確認できます。',
  'app.doc.firma.again': 'ここでファイルから確認し直した結果：',
  'app.doc.firma.againSame': '封印したときに見つかった内容と同じです。',
  'app.doc.firma.againDiffers': '封印したときに見つかった内容と異なります。',
  'app.doc.firma.againNone': 'ここで確認し直しました：このファイルには、このサイトで確認できる署名がありません。',
  'app.doc.firma.d.checked': 'このブラウザーで、VeilCoreの鍵を使わずに確認したこと：',
  'app.doc.firma.d.unchanged': '署名された文書は、署名後に変更されていません。',
  'app.doc.firma.d.notWhole': 'この署名の後で、ファイルに何かが追加されています。署名された部分は変更されていません。',
  'app.doc.firma.d.chain': '証明書は{issuer}を通じて{root}につながっています。',
  'app.doc.firma.d.unlisted': '{issuer}は{date}時点の認定認証事業者のリストに載っていません。',
  'app.doc.firma.d.id': '証明書にある署名者の番号：{id}。',
  'app.doc.firma.d.time': '署名時刻：{time}（署名者自身のコンピューターによる）。その時計は誰も確認していません。',
  'app.doc.firma.d.noTime': '署名に時刻がないため、証明書は確認した日の時点で確認しました。',
  'app.doc.firma.d.ts':
    'タイムスタンプ：{time}、{tsa}による（AC Raízにつながっています）。証明書はその時刻の時点で確認しました。',
  'app.doc.firma.d.tsUntraced': 'タイムスタンプ：{time}、{tsa}による。AC Raízにつながっていないため、使っていません。',
  'app.doc.firma.d.revGood': 'ファイルに含まれる、認証事業者の{date}付けの失効リストには載っていません。',
  'app.doc.firma.d.revoked': 'ファイルに含まれる認証事業者の{crl}付けのリストによると、{date}に失効しています。',
  'app.doc.firma.d.notChecked': '確認していないこと：',
  'app.doc.firma.d.revNot':
    '証明書が失効していたかどうか：ファイルに失効リストが含まれておらず、今日のリストでは署名日の状態はわかりません。',
  'app.doc.firma.d.ocsp': 'ファイルには、このサイトがまだ読めないオンライン状態応答（OCSP）が含まれています。',
  'app.doc.firma.d.person':
    'この人がラボや会社を代表して署名できるかどうか：証明書が名指しするのは個人です。組織名が併記されていても同じです。',
  'app.doc.firma.d.content': '文書の内容が正しいかどうか。',
  'app.doc.firma.d.electronic':
    'firma electrónicaも署名ですが、firma digitalのような推定は働きません（Ley 25.506第5条）。否認された場合は、それを根拠にする側が証明しなければなりません。',
  'app.doc.firma.electronicChained':
    'firma electrónicaであり、firma digitalではありません。署名者：{who}、証明書の発行者：{issuer}。',
  'app.doc.firma.digitalNotWhole':
    '{who}による署名（firma digital、証明書の発行者：{issuer}）ですが、署名後にファイルに何かが追加されています。表示されている内容は署名された内容と違う可能性があります。',
  'app.doc.firma.digitalFormer':
    '{who}による署名（firma digital）ですが、証明書の発行者{issuer}は現在の認定認証事業者のリストに載っていません。',
  'app.doc.firma.why.restricted': '証明書に、このサイトでは読めない制限があります。',
  'app.doc.firma.why.expired-untimed': '証明書は期限切れで、それより前に署名したと示すのは署名者自身の時計だけです。',
  'app.doc.firma.d.org':
    '証明書には{org}の名前もあります。それだけでは、この人がその組織を代表することにはなりません。',
  'app.doc.firma.d.revStale':
    '署名時に証明書が失効していたかどうか：ファイルの失効リストは{date}付けで、署名より前のものです。',
  'app.doc.firma.sealedSays':
    '封印した人によると、そのブラウザーで{who}の署名（{kind}、証明書の発行者：{issuer}）が見つかりました。ここでは誰も確認していません。',
  'app.doc.firma.recordedPickOwn': '確認するには、下の「同じファイルですか？」でファイルを選んでください。',
  'app.doc.firma.d.laterOnly':
    'この署名の後でファイルに追加されたのは、ほかの署名、タイムスタンプ、失効した証明書のリストだけです。',
  'app.doc.firma.d.tsRevoked':
    'タイムスタンプ：{time}、{tsa}による。ファイルに含まれる認証事業者のリストでその証明書が失効しているため、使っていません。',
  'app.doc.firma.digitalSigned':
    '{who}による署名（firma digital、証明書の発行者：{issuer}）。この確認は、署名された時点の版についてのものです。',
  'app.doc.firma.addedKnown':
    '署名の後に追加されたもの：{what}。PDFビューアはファイル全体を表示するため、署名された版とは見え方が違うことがあります。',
  'app.doc.firma.addedUnknown':
    '署名の後に、このサイトでは判別できないものが追加されています。PDFビューアはファイル全体を表示するため、署名された版とは見え方が違うことがあります。',
  'app.doc.firma.added.signature': 'ほかの署名',
  'app.doc.firma.added.timestamp': 'タイムスタンプ',
  'app.doc.firma.added.validation': '後で証明書を確認するためのデータ',
  'app.doc.firma.saveSigned': '署名された版を保存',
  'app.doc.firma.saveSignedHint':
    '署名された時点そのままのファイルで、後から追加されたものは含みません。開くと、署名された内容を読めます。',
  'app.doc.firma.signedFile': '{name}（署名された版）',
} satisfies Partial<AppTranslation>;
