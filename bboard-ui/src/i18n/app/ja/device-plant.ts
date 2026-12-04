// The record app in Japanese: a plant kept on this device only (en/device-plant.ts).
// SPDX-License-Identifier: Apache-2.0

export const devicePlant = {
  'app.dplant.p4':
    '確認リンクでわかるのは日付が付いた時期だけで、名前や詳細はわかりません。それらを見せるには証拠バンドルを渡してください。VeilCoreなしで確認できます。',
  'app.dplant.p6':
    'この記録では、ラボへの送付、ライセンス、訂正、確認ページでの選んだ内容の公開は使えません。どれもVeilCoreにある記録の写しを通して動くためです。',
  'app.dplant.forced':
    '選んだ親のひとつがこの端末だけに保管されているため、この植物もこの端末だけに保管します。そうしないと、その親の名前とIDが、この記録の鍵をかけた写しに入ってVeilCoreに送られてしまいます。',
  'app.dplant.untickConfirm':
    'この植物は、この端末だけに保管している記録から来ています。チェックを外すと、ほかの記録と同じようにVeilCoreに保存されます。入力した内容（名前、育成者、種、メモ、入手元）は、あなただけが開ける鍵をかけた写しとしてVeilCoreに送られます。チェックを外しますか？',
  'app.dplant.review':
    'この端末だけに保管します。封印すると、日付を付けるためにID、証明コード、鍵の紐付けがVeilCoreに送られます。入力した内容は送られません。鍵への日付スタンプは付きません。あとで記録のページから付けられます。',
  'app.dplant.facts.title': '封印した内容',
  'app.dplant.check.title': '確認リンク',
  'app.dplant.check.text':
    '受け取った人には、この記録の証明コードに日付が付いていることと、その日時がわかります。名前や詳細はわかりません。VeilCoreはそれらを持っておらず、リンクにも入っていません。',
  'app.dplant.check.copy': '確認リンクをコピー',
  'app.dplant.bundle.text':
    '封印した内容を見せるには、証拠バンドルを渡してください。記録の詳細が入っており、その確認ページが、ネットワークもVeilCoreも使わずに、そこから証明コードを計算し直します。',
  'app.dplant.own.title': '保有していることを示す',
  'app.dplant.own.text':
    'この記録は名前ではなく鍵で識別されます。鍵に日付スタンプを付け、確認する人からの依頼にその鍵で答えてください。どちらも入力した内容は送りません。',
  'app.dplant.tech.text':
    'この記録の日付には必要ありません。鍵にMidnightで日付スタンプを付けておくと、求められたときに、この記録を今も保有していることを後から示せます。',
  'app.dplant.next': '次の世代を記録する',
  'app.dplant.nextHint': 'これもこの端末だけに保管されます。',
  'app.dplant.off.title': 'この端末だけに保管している記録では使えないもの',
  'app.dplant.off.share': '確認ページで選んだ内容を見せること：VeilCoreが写しから公開する仕組みのためです。',
  'app.dplant.off.lab': 'ラボへの送付とラボ報告書の受け取り：受け渡しがVeilCoreを通るためです。',
  'app.dplant.off.license': 'ライセンスと契約：VeilCoreが写しと一緒に保管するためです。',
  'app.dplant.off.correct': '訂正：訂正はVeilCoreに保存されるためです。代わりに新しい記録を作ってください。',
  'app.dplant.off.clones':
    'クローンをまとめて記録すること：VeilCoreを通して保存されるためです。1株ずつ記録してください。',
  'app.dplant.off.notYet': 'ラボ報告書の保存、Midnight上の家系図、QRラベル：まだ使えません。',
} as const;
