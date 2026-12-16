// Japanese. DRAFT: machine-assisted, to be checked by a fluent speaker before publishing
// (docs/translations/README.md). Terms as in ../../ja.ts, plus the app's: see ./index.ts.
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const chain = {
  'app.chain.inAboutMinutes.other': '約{count}分後に',
  'app.chain.inAFewMinutes': '数分後に',
  'app.chain.txParen': '（トランザクション {tx}）',
  'app.chain.mayHaveGoneOut':
    'すでに送信されている可能性があります{tx}。そのトランザクションをネットワーク上で確認するまで、もう一度試さないでください。',
  'app.chain.nothingSent': '何も送信されていません。',
  'app.chain.unreachable': 'ネットワークに接続できませんでした。{nothingSent}{when}もう一度お試しください。',
  'app.chain.didntGoThrough': 'うまくいきませんでした。{nothingSent}{when}もう一度お試しください。',
  'app.chain.didntGoThroughBecause': 'うまくいきませんでした：{reason}。{nothingSent}',
  'app.chain.details': '詳細',
  'app.chain.stampMayHaveGoneOut':
    '鍵の日付スタンプはすでに送信されている可能性があります{tx}。植物は保存されています。そのトランザクションをネットワーク上で確認するまで、もう一度試さないでください。',
  'app.chain.stampUnreachable':
    'ネットワークに接続できませんでした。植物は保存されています。{when}もう一度試すか、鍵の日付スタンプを後で行ってください。',
  'app.chain.stampDidntGoThrough':
    '鍵の日付スタンプがうまくいきませんでした。植物は保存されています。{when}もう一度試すか、鍵の日付スタンプを後で行ってください。',
  'app.chain.progress.reading': 'ネットワークからコントラクトを読み込んでいます…',
  'app.chain.progress.checkingFiles': 'このサイトの証明用ファイルをコントラクトと照合しています…',
  'app.chain.progress.preparing': 'お使いの端末でトランザクションを準備しています…',
  'app.chain.progress.provingPhone':
    'お使いの端末で証明を作成しています。スマートフォンでは1分ほどかかることがあります…',
  'app.chain.progress.waiting': 'ネットワークに取り込まれるのを待っています（通常1分以内）…',
  'app.chain.progress.proving': 'お使いの端末で証明を作成しています…',
  'app.chain.progress.work': 'スクリプトではなく人であることを示すため、少し計算をしています…',
  'app.chain.progress.sending': 'ネットワーク手数料を支払うVeilCoreに送信しています…',
  'app.chain.progress.keys': '証明用の鍵を用意しています（証明の種類ごとに一度ダウンロードします）…',
  'app.chain.progress.params': '公開パラメーターを用意しています（証明の種類ごとに一度ダウンロードします）…',
  'app.chain.progress.answer': '回答を送り返しています…',
  'app.chain.progress.readingAnswer': 'ネットワークから回答を読み込んでいます…',
  'app.chain.progress.begin': '開始しています…',
  'app.chain.progress.readingClaims': 'ネットワークからクレーム用のコントラクトを読み込んでいます…',
  'app.chain.progress.preparingClaim': 'お使いの端末でクレームを準備しています…',
  'app.chain.progress.provingClaim':
    'お使いの端末で証明を作成しています。クレームはほかの操作より重いため、数分かかることがあります…',
  'app.chain.progress.downloaded':
    '証明用のファイルをダウンロードしています（証明の種類ごとに一度）：{have} / {total} MB…',
  'app.chain.progress.downloadedSoFar':
    '証明用のファイルをダウンロードしています（証明の種類ごとに一度）：これまでに {have} MB…',
  'app.chain.progress.unconfirmed':
    '送信中に接続が切れたため、このページでMidnightに届いたかを確認しています。{time}までかかることがあります。このタブは開いたままにしてください。',
  'app.chain.working': '処理中…',
  'app.chain.txLine': '{label}：トランザクション {tx} · ブロック {block}',
  // components/chain/FamilyOnChain.tsx: a record's parents and offspring on Midnight.
  'app.family.title': 'Midnight上の家系',
  'app.family.intro':
    '両方の保有者が同意した親子関係を、チェーン上に記録します。これにより誰でも植物の系統を確認でき、親の子孫ロイヤリティがその子孫に引き継がれます。確認済みのつながりは公開かつ永久で、取り消せません。親の保有者が後から引き受けるロイヤリティも、この記録の系統に表示されます。',
  'app.family.reading': 'チェーンを読み込んでいます…',
  'app.family.parents': '親：',
  'app.family.noneConfirmed': '確認済みの親はありません',
  'app.family.offspring': '子孫：',
  'app.family.waitingParent':
    '{name}が親であることを確認するのを待っています。保有者には自分の記録のページに表示されます。',
  'app.family.theRecord': '記録{key}',
  'app.family.takeBack': '取り下げる',
  'app.family.putOnChain': '「{name}」を親としてMidnightに記録する',
  'app.family.pasteLabel': '他の人が持つ親：その確認リンクまたはチェーン上の鍵',
  'app.family.nameIt': '指定する',
  'app.family.namesParent':
    '{who}がこの記録を親として指定しています。本当にこの植物の子孫である場合だけ確認してください。確認は公開され、永久に残ります。この植物について現在または今後課される義務は、その系統に表示されます。',
  'app.family.confirm': '確認する',
  'app.family.confirmQ':
    'この植物が{who}の親であることを確認しますか？この植物の子孫だと分かっている記録だけを確認してください。確認は公開され、永久に残ります。その系統と、この植物について現在または今後課される義務が、その記録に表示されます。{fixes}',
  'app.family.confirmFixes': '確認済みの子孫がある記録は、自身の親を変更できなくなります。',
  'app.family.notConfirmed': '確認されませんでした。',
  'app.family.noParentHere': 'このブラウザにはその親の記録がありません。',
  'app.family.step1': 'Midnight上で親を指定しています（1/2）…',
  'app.family.step2': '親から確認しています（2/2）…',
  'app.family.readError': 'チェーンを読めませんでした：{error}',
  'app.family.named': '「{name}」（鍵{key}）',
  'app.family.namedKey': '鍵{key}の記録',
  'app.chain.keepOnScreen':
    '終わるまで、このページを開いたまま画面に表示しておいてください。スマートフォンでは、画面が消えたり別のアプリに切り替えたりすると、証明が止まります。',
  'app.chain.proofInterrupted':
    'この端末での証明が完了しませんでした。終わる前にページが閉じられたか、再読み込みされました。何も送信されておらず、何も公開されていません。スマートフォンでは、画面が消えたとき、別のアプリに切り替えたとき、メモリが足りなくなったときに起こることがあります。もう一度試すときは、終わるまでページを開いたまま画面に表示しておくか、パソコンを使ってください。',
} satisfies Partial<AppTranslation>;
