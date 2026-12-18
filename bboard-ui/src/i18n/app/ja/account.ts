// 記録アプリの日本語：VeilCoreに保存した記録（../en/account.ts）。DRAFT: fluent check pending
// (docs/translations/README.md)。「保有」を使い、「所有」は使わない。
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const account = {
  'app.account.use.deviceLock': 'この端末の解除方法を使う',
  'app.account.use.passkey': 'パスキーを使う',
  'app.account.deviceLock.hint': 'スマートフォンの解除に使うパスコード、顔、または指です。',
  'app.account.deviceLock.hintComputer': 'パソコンの解除に使うパスワード、PIN、顔、または指です。',

  'app.account.sheet.title': 'バックアップを保存する',
  'app.account.sheet.lead': '端末をなくしても、記録を取り戻せます。',
  'app.account.sheet.how':
    '記録はVeilCoreに保存され、あなただけが開けるように鍵がかかります。VeilCoreはその鍵を持っていません。同じAppleまたはGoogleアカウントのほかのスマートフォンやパソコンでも開けます。この端末だけに保管している記録は含まれません。',
  'app.account.sheet.usePhone':
    'この端末は、パスキーを自分では開けません。ブラウザに「スマートフォンを使う」が表示されたら、スマートフォンでコードを読み取ってください。',
  'app.account.sheet.twice':
    '端末から2回確認されます。1回目はパスキーを作るため、2回目はそれで記録が開けることを確かめるためです。',
  'app.account.sheet.otherWays': 'ほかの方法',
  'app.account.sheet.file': '自分でファイルを保管する',
  'app.account.sheet.fileHint': 'USBメモリやパスワード管理アプリに、自分で保管するファイルです。設定からもできます。',
  'app.account.sheet.notNow': 'あとで',
  'app.account.sheet.failed': 'うまくいきませんでした：{why}',
  'app.account.saved.title': '保存しました。',
  'app.account.saved.text': '記録はVeilCoreに保存されました。新しい記録も自動で保存されます。',
  'app.account.saved.bound':
    '保存済みの記録を開けるのはこの端末だけです。端末をなくしたり、買い替えたり、初期化したりしたときは、復旧シートが必要です。',
  'app.account.saved.download': 'コピーをダウンロード',
  'app.account.saved.done': '完了',

  'app.account.line.none': '<b>バックアップがまだです。</b>',
  'app.account.line.fix': '保存する',
  'app.account.line.older': '<b>保存を続けるには、保存した記録を一度開いてください。</b>',
  'app.account.line.locked': '<b>この端末では保存が止まっています。</b>続けるには、記録を一度開いてください。',
  'app.account.line.continue': '続ける',
  'app.account.line.missing': '<b>VeilCoreに保存した記録がサーバーにありません。</b>もう一度保存してください。',
  'app.account.line.saveAgain': 'もう一度保存',
  'app.account.line.slotMissing':
    '<b>保存した記録を開く方法の一つが、VeilCoreのサーバーから消えたか、変わっています。</b>もう一度設定してください。',
  'app.account.line.serverOlder':
    '<b>VeilCoreのサーバーに問題があるようです。</b>この端末の記録は無事で、何も変更していません。念のためコピーをダウンロードしてください。',
  'app.account.line.failing': '<b>バックアップを保存できませんでした。</b>{why}自動でもう一度試します。',
  'app.account.line.tryNow': '今すぐ試す',
  'app.account.line.bound':
    '<b>保存済みの記録を開けるのはこの端末だけです。</b>端末を失っても取り戻せるよう、復旧シートを作ってください。',
  'app.account.line.download': 'コピーをダウンロード',
  'app.account.line.deviceOnly.other':
    '<b>記録{count}件がこの端末にしかありません。</b>安全のためコピーをダウンロードしてください。',
  'app.account.line.stale':
    'お使いの{device}は{date}から保存していません。まだ使っている場合は、そちらでVeilCoreを開いてください。',
  'app.account.line.gone': 'この端末を外す',
  'app.account.line.unknownSlot': '<b>あなたが追加していないものが、保存した記録を開ける状態です。</b>',
  'app.account.line.seeSettings': '設定を見る',

  'app.account.device.iphone': 'iPhone端末',
  'app.account.device.ipad': 'iPad端末',
  'app.account.device.android': 'Androidスマートフォン',
  'app.account.device.mac': 'Macパソコン',
  'app.account.device.windows': 'Windowsパソコン',
  'app.account.device.linux': 'パソコン',
  'app.account.device.other': 'ほかの端末',

  'app.account.restore.lead': 'この端末で記録を開きます。',
  'app.account.restore.usePhone':
    'パスキーを単独で解除できないパソコンでは、開いた画面で「スマートフォンを使う」を選び、スマートフォンでコードを読み取ってください。',
  'app.account.restore.oldName': '以前{host}でパスキーを作りましたか？ここで試す',
  'app.account.restore.otherWays': 'ほかの方法',
  'app.account.restore.found': '{date}にVeilCoreに保存した記録が見つかりました。この端末に移しますか？',
  'app.account.restore.bring': 'ここに移す',
  'app.account.restore.notThis': 'これではない',
  'app.account.restore.welcome.other': 'おかえりなさい。記録が{count}件あります。',
  'app.account.restore.elsewhere.other':
    '記録{count}件はお使いの{device}だけに保管されているため、ここには表示されません。そちらで開いてください。',
  'app.account.restore.savedOn': '{date}にVeilCoreに保存した記録からです。',

  'app.settings.title': '設定',
  'app.settings.link': '設定',
  'app.settings.account.title': 'VeilCoreに保存',
  'app.settings.account.on': '{date}に保存しました。新しい記録は自動で保存されます。',
  'app.settings.account.bound': '{date}に保存しましたが、開けるのはこの端末だけです。',
  'app.settings.account.off': '未設定です。新しいスマートフォンでも記録を取り戻せるよう、VeilCoreに保存してください。',
  'app.settings.account.why':
    '記録は鍵をかけたままVeilCoreのサーバーに保管され、開けるのはあなただけです。記録はそこから戻るため、これはVeilCoreが動いている間だけ使えます。ダウンロードしたコピーはVeilCoreなしでも使えます。',
  'app.settings.ways.title': '開く方法',
  'app.settings.ways.synced': '同じAppleまたはGoogleアカウントの端末にあるパスキー・{date}に追加',
  'app.settings.ways.bound': '一台の端末だけにあるパスキー・{date}に追加',
  'app.settings.ways.unknown.other':
    'あなたが追加していない方法{count}件で、保存した記録が開ける状態です。心当たりがなければ、VeilCoreへの保存をやめて、もう一度設定してください。',
  'app.settings.devices.title': 'お使いの端末',
  'app.settings.devices.line': '{device}・最後の保存：{date}',
  'app.settings.devices.here': '{device}（この端末）・最後の保存：{date}',
  'app.settings.stop': 'VeilCoreへの保存をやめる',
  'app.settings.stopConfirm':
    'VeilCoreに保存した記録を削除しますか？この端末には記録が残ります。ほかの端末は保存しなくなり、最初にもう一度保存した端末が新しいコピーを作ります。復旧シートは使えなくなります。パスキーはスマートフォンの設定に残ります。',
  'app.settings.stopped': '削除しました。記録はこの端末に残っています。',
  'app.settings.file.title': 'コピーをダウンロード',
  'app.settings.file.text':
    '自分で保管するファイルです。VeilCoreなしでも使え、この端末だけに保管している記録が保存される唯一のほかの場所です。',
  'app.settings.file.button': 'コピーをダウンロード',
  'app.wipe.remove.title': 'この端末からVeilCoreを削除',
  'app.wipe.remove.text':
    'VeilCoreがこのブラウザに保管しているものをすべて削除します。記録を開く鍵、記録と下書き、この端末だけに保管している書類、まだ送信していない変更、オフライン用のサイトのコピーです。この端末をほかの人に渡す前に行ってください。',
  'app.wipe.remove.stays':
    '鍵のかかった記録はVeilCoreに残ります。取り戻せるのは、バックアップファイルか保存したコピーがあるときだけです。',
  'app.wipe.remove.button': 'この端末から削除',
  'app.wipe.startOver.title': '新しい空の一式からやり直しますか？',
  'app.wipe.startOver.text':
    'このブラウザは現在の鍵と、一緒に保管しているものをすべて忘れます。新しい一式には新しい鍵が付くので、今の一式とつながるものは何も残りません。',
  'app.wipe.startOver.stays':
    '現在の記録は、鍵がかかったままVeilCoreに残ります。取り戻せるのは、バックアップファイルか保存したコピーがあるときだけです。この端末を完全に空にするには、設定の「この端末からVeilCoreを削除」を使ってください。',
  'app.wipe.startOver.button': 'やり直す',
  'app.wipe.startOver.partial':
    'やり直しましたが、VeilCoreがほかのタブで開いているため、以前の一式の一部を削除できませんでした。VeilCoreのタブをすべて閉じてから、もう一度開いてください。',
  'app.wipe.backedUp': '鍵と、バックアップに入るほかのものはすべて、確認済みのバックアップに入っています。',
  'app.wipe.notBackedUp':
    'ここにあるもののすべてが、まだ確認済みのバックアップに入っているわけではありません。入っていないものは取り戻せません。',
  'app.wipe.saveBackup': '先にバックアップを保存する',
  'app.wipe.goOn': 'バックアップなしで続けます。これらの記録を二度と開けないことを理解しています。',
  'app.wipe.unsent.other': 'VeilCoreにまだ送信していない変更が{count}件あります。失われます。',
  'app.wipe.deviceOnly.other':
    'この端末だけに保管し、確認済みのバックアップに入っていない書類が{count}件あります。失われます。',
  'app.wipe.lost.recordKeys.other':
    '確認済みのバックアップに入っていない鍵を持つ記録が{count}件あります。鍵は削除され、それらの記録は二度と開けません。',
  'app.wipe.lost.labKey':
    'ラボの署名鍵が確認済みのバックアップに入っていません。削除され、その鍵であなたのラボとして署名することは二度とできません。',
  'app.wipe.lost.deliveries.other':
    'ラボとして受け取った送付のうち{count}件が確認済みのバックアップに入っていません。それがないと、検査報告書を送り返せません。',
  'app.wipe.lost.heldLicenses.other':
    '持っているライセンスのうち{count}件が確認済みのバックアップに入っていません。それがないと、そのライセンスを二度と示したり使ったりできません。',
  'app.wipe.lost.issuerDeals.other':
    '与えたライセンス{count}件の鍵が確認済みのバックアップに入っていません。それがないと、その契約で二度と操作できません。',
  'app.wipe.lost.lender':
    '貸し手の鍵とクレームが確認済みのバックアップに入っていません。それがないと、誰もそのクレームを解除できません。',
  'app.wipe.lost.receiving.other':
    '受け取り中の送付が{count}件あり、そのコードは確認済みのバックアップに入っていません。コードは削除され、それがないとその送付は完了できません。',
  'app.wipe.lost.unsure.other':
    '記録{count}件の変更がまだ保存されていません。修正にはっきりした応答がなかったためです。このブラウザから削除されます。',
  'app.wipe.working': '削除しています…',
  'app.wipe.done.title': 'この端末からVeilCoreを削除しました',
  'app.wipe.done.text': 'このブラウザには、鍵、記録、下書き、オフライン用のサイトのコピーはもうありません。',
  'app.wipe.done.stays':
    'ほかの場所に残っているもの：VeilCoreにある鍵のかかった記録、設定していれば保存したコピー、保存したバックアップファイル。この端末のダウンロードにバックアップファイルがあれば、それも削除するか安全な場所に移してください。',
  'app.wipe.done.browser':
    'ブラウザには、サイトのページのコピー、閲覧履歴、VeilCore用に保存したパスキーが残っていることがあります。それらも削除するには、ブラウザの設定でこのサイトのデータと閲覧履歴を消去し、端末のパスワード設定でパスキーを削除してください。',
  'app.wipe.done.partial':
    'VeilCoreがほかのタブで開いているため、一部を削除できませんでした。VeilCoreのタブをすべて閉じてから、ブラウザの設定でこのサイトのデータを消去してください。',
  'app.wipe.done.close': 'このタブは閉じてかまいません。',
  'app.wipe.done.home': 'ホームページへ',
  'app.settings.devices.removeConfirm':
    'お使いの{device}をこの一覧から外しますか？もう一度保存すると、また表示されます。',
  'app.account.line.healed':
    'VeilCoreのサーバーに問題がありました。最新のコピーをもう一度保存したので、何も失われていません。',
  'app.account.line.ok': '閉じる',
  'app.account.line.deletedHere.other':
    '<b>ここにある記録{count}件は、もう一台の端末で削除されています。</b>ここに残しますか？',
  'app.account.line.keepThem': '残す',
  'app.account.restore.deleted.other': '記録{count}件はほかの端末で削除されたため、ここには移しません。',
  'app.account.restore.bringAnyway': 'それでも移す',
  'app.account.restore.adoptFailed': '記録はここにありますが、この端末でVeilCoreへの保存を始められませんでした：{why}',
  'app.account.restore.tryAgain': 'もう一度試す',
  'app.account.restore.tryWww': '最初にwww.veilcore.orgを使いましたか？そちらでこのページを開いてください。',
  'app.settings.ways.tag': 'パスワードでの名前は「VeilCore: unlocks your records · {tag}」',
  'app.settings.passkeyCheck':
    'パスキーが端末で使えない場合は、<link>このブラウザのパスキー対応を確認</link>してください。',
  'app.account.sheet.passkeyCheck':
    'これが続く場合は、<link>このブラウザのパスキー対応を確認</link>してください。このブラウザと端末でできることを表示し、何も送信しません。',
  // The way in, as a fragment after “with” (Home's first card, the live test on Windows).
  'app.account.how.deviceLock': 'この端末の解除方法',
  'app.account.how.passkey': 'パスキー',
  'app.account.line.off':
    '<b>VeilCoreへの保存はオフです。</b>保存したコピーは削除されました。ほかの端末で「VeilCoreへの保存をやめる」を選んだのかもしれません。',
} satisfies Partial<AppTranslation>;
