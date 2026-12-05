// 記録アプリの日本語：鍵の付け替え（../en/handover.ts）。DRAFT: fluent check pending
// (docs/translations/README.md)。「保有」を使い、「所有」は使わない。
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const handover = {
  'app.handover.settings.title': '鍵を付け替える',
  'app.handover.settings.text':
    'バックアップファイル、復旧シート、パスキーを持っていた人が離れるときは、鍵を付け替えてください。その人の控えでは記録が開かなくなります。',
  'app.handover.settings.button': '鍵を付け替える',

  'app.handover.title': '鍵を付け替える',
  'app.handover.lead':
    'バックアップファイル、復旧シート、パスキーを持っていた人が離れるとき（コーディネーターの交代、スタッフの退職、スマートフォンの紛失など）に使います。',
  'app.handover.what':
    '記録用の新しい鍵を作り、すべての記録を一度に新しい鍵へ移します。その後は、古いバックアップファイル、復旧シート、パスキーでは記録が開かなくなります（まだ開けるものは下記のとおり）。',
  'app.handover.cant':
    'アクセスできた間にすでにコピーされたものは取り戻せません。また、古いバックアップファイルでは、記録以外のいくつかのものがまだ開けます。ライセンス契約のチャンネル（ロイヤリティ明細の閲覧と送信がまだできます）、ラボの署名鍵（あなたのラボとしてまだ署名できます）、貸し手の請求キーです。Midnightで日付を刻印済みの記録については、「証明して」の依頼にまだ答えられます。削除できなかったVeilCoreの古いコピーや、以前のパスキーのコピーにも同じものが入っています。',
  'app.handover.others': 'ほかのスマートフォンやパソコンで記録を開くには、新しいバックアップファイルが必要になります。',

  'app.handover.step.backup': '1. 新しいバックアップファイルを保存',
  'app.handover.step.backupText': '新しい鍵が入っています。すべてを開けるファイルなので、必ずパスワードで保護します。',
  'app.handover.save': '新しいバックアップファイルを保存',
  'app.handover.saving': 'ファイルを作成しています…',
  'app.handover.checkText': '保存したファイルを開いて、使えることを確認してください。',
  'app.handover.checked': '確認しました。新しいファイルで記録が開けます。',

  'app.handover.step.change': '2. 鍵を付け替える',
  'app.handover.start': '今すぐ鍵を付け替える',
  'app.handover.confirm':
    '鍵を付け替えますか？古いバックアップファイル、復旧シート、パスキーは使えなくなります。元に戻せません。',
  'app.handover.progress.reading': '記録を読み込んでいます…',
  'app.handover.progress.sealing': '{of}件中{done}件を施錠しています…',
  'app.handover.progress.sending': '{of}件中{done}件を送信しています…',
  'app.handover.progress.moving': 'すべてを移しています…',
  'app.handover.progress.finishing': '仕上げています…',
  'app.handover.progress.keepOpen':
    'このページは開いたままにしてください。途中で止まっても何も失われません。もう一度開けば続きから進みます。',
  'app.handover.resume': 'ここで始めた鍵の付け替えが終わっていません。何も失われていません。',
  'app.handover.resumeButton': '続ける',
  'app.handover.stop': 'やめて古い鍵のままにする',

  'app.handover.done.title': '完了しました。鍵を付け替えました。',
  'app.handover.done.text':
    '古いバックアップファイル、復旧シート、パスキーでは記録が開かなくなりました。新しいファイルとそのパスワードは安全な場所に保管してください。',
  'app.handover.done.copy':
    'VeilCoreに保存していたコピーは古い鍵と一緒に削除しました。新しいスマートフォンで記録を取り戻せるよう、設定でもう一度有効にしてください。',
  'app.handover.done.copyFailed':
    'VeilCoreに保存していた古いコピーを削除できませんでした。中身は古いバックアップファイルと同じです。記録はもう開けませんが、ライセンス契約のチャンネル、ラボの署名鍵、貸し手の請求キーはまだ開けます。まだそのコピーがある端末の設定から削除するか、VeilCoreに連絡し、新しく作成してください。',
  'app.handover.done.records': '記録に戻る',
  'app.handover.done.settings': '設定へ',

  'app.handover.problem.offline':
    'オフラインです。何も変わっていません。オンラインに戻ってからもう一度お試しください。',
  'app.handover.problem.locked':
    'この端末で開けない記録があります。先にバックアップから取り戻し、それから鍵を付け替えてください。',
  'app.handover.problem.refused': 'VeilCoreが変更を受け付けなかったため、何も移していません。もう一度お試しください。',
  'app.handover.problem.elsewhere':
    '鍵はすでに付け替えられています。あなたの別の端末で行ったか、古いバックアップファイルを持つ別の人が行いました。あなたでなければ、すぐにVeilCoreに連絡し、下の2つのコードを伝えてください。あなたであれば、最新のバックアップファイルで記録を開いてください。',
  'app.handover.problem.noKeys': 'この端末には鍵を付け替える記録がありません。',
  'app.handover.problem.storage':
    'このブラウザは今は何も保存できません（容量不足、またはプライベートウィンドウでブロックされています）。何も変更していません。',
  'app.handover.problem.notBackedUp': '先に新しいバックアップファイルを保存し、もう一度開いてください。',
  'app.handover.problem.busy':
    '処理中に記録が何度も変わりました。ほかのVeilCoreのタブを閉じて、もう一度お試しください。',
  'app.handover.first':
    '古いバックアップファイルをまだ持っている人が、先に鍵を付け替えるおそれがあります。誰かが離れたらすぐに付け替えてください。先を越された場合はVeilCoreに連絡してください。そのような付け替えは元に戻せます。',
  'app.handover.codes': 'VeilCoreに伝えるコード（鍵ではなく、何も開けません）：古い{old}、新しい{new}',
  'app.handover.problem.waiting':
    'この端末で作成・変更した記録の一部がまだVeilCoreに届いていません。先に送信を済ませてから（アプリを開いたままオンラインでお待ちください）、鍵を付け替えてください。',
  'app.handover.keyChanged':
    'これらの記録の鍵は別の端末で付け替えられたため、この端末では開けなくなりました。続けるには、ここで最新のバックアップファイルを開いてください。信頼できる人が付け替えたのでなければ、VeilCoreに連絡してください。',
  'app.handover.keyChangedRestore': '新しいバックアップファイルを開く',
  'app.handover.problem.tooSoon':
    'この鍵は1日以内に付け替えられたため、まだ付け替えられません。{time}以降にもう一度お試しください。',
  'app.handover.problem.keptCopies':
    '取り消し（またはその巻き戻し）の後すぐに戻せなかった記録の一部を、VeilCoreが先に戻すか整理しています。それが終われば鍵の付け替えを完了できます。後でこのページを開き、もう一度「続ける」を押してください。ほかの人があなたの鍵を持っていると思う場合は、今すぐVeilCoreに連絡してください。',
  'app.handover.problem.onHold':
    'ほかの人が行った鍵の付け替えをVeilCoreが元に戻す間、これらの記録は保留されています。もう一度試す前にVeilCoreに連絡してください。',
  'app.handover.problem.onHoldUntil':
    'ほかの人が行った鍵の付け替えをVeilCoreが元に戻したため、これらの記録は保留されています。{time}までは、VeilCoreに伝えられた付け替えだけが進められます。あなたのものであれば、始めた端末で「続ける」を押してください。そうでなければVeilCoreに連絡してください。',
  'app.handover.problem.unsupported':
    'VeilCoreはまだ鍵を付け替えられません。サーバーがこの機能に対応するよう更新されていないためです。何も保存・送信していません。数日後にもう一度お試しください。',
  'app.handover.restoreElsewhere':
    'この端末の記録の鍵は、このファイルとは別の鍵に付け替えられています。そのため、この端末は古い鍵のままです。何も変更していません。信頼できる人が付け替えたのでなければ、古いバックアップファイルを持つ誰かが行った可能性があります。VeilCoreに連絡し、このファイルは保管しておいてください。',
  'app.handover.problem.heldNewKey':
    'ほかの人が行った鍵の付け替えをVeilCoreが元に戻したため、これらの記録は保留されています。新しい鍵はできています。VeilCoreが通せるよう下の2つのコードを伝え、その後、新しいバックアップファイルを確認して「続ける」を押してください。',
  'app.handover.keyChangedCodes':
    '信頼できる人が付け替えたのでなければ、ここで「鍵を付け替える」を開いてください。新しい鍵を作り、VeilCoreに伝える2つのコードを表示します。VeilCoreはそれで付け替えを元に戻せます。',
  'app.handover.heldHome':
    'ほかの人が行った鍵の付け替えをVeilCoreが元に戻したため、これらの記録は保留されており、まだ新しく保存できません。あなたの付け替えを終えるには、それを始めた端末で「鍵を付け替える」を開き、「続ける」を押してください。始めていない場合は、ここで「鍵を付け替える」を開き、表示される2つのコードをVeilCoreに伝えてください。',
  'app.handover.stopConfirm':
    '鍵の付け替えをやめますか？VeilCoreには何も送っていません。古い鍵はそのまま使えます。保存した新しいバックアップファイルは何も開けないので、削除してかまいません。',
} satisfies Partial<AppTranslation>;
