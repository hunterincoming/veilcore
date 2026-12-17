// 記録アプリの日本語：証明の依頼（../en/request.ts）。
// 下書き：機械支援。公開前にネイティブ話者の確認が必要（docs/translations/README.md）。
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const request = {
  'app.req.status.notYet': '作成済みですが、Midnightのメインネットワークではまだ実行していません。',
  'app.req.status.ran': 'Midnightのメインネットワークで実行済みです。',
  'app.req.wayIn.claim': 'このような証明を、あなたが決めるしきい値と品種で求めたい場合は、証明を依頼する →',

  'app.req.title': '証明を依頼する',
  'app.req.intro':
    '比較の内容としきい値をあなたが決め、その依頼を植物や種子ロットの保有者に送ります。保有者は依頼どおりのことだけを証明するか、断ることができます。保有者が条件を変えることはできません。',
  'app.req.f.route': '依頼する内容',
  'app.req.route.similarity': '登録品種との類似度（ラボが署名した結果から）',
  'app.req.route.identity': '登録品種との同一性の一致度（ラボが署名した結果から）',
  'app.req.route.distinct': '保有者が入力した二つの記録が異なること（ラボなし）',
  'app.req.f.op': '向き',
  'app.req.op.atMost': '以下',
  'app.req.op.atLeast': '以上',
  'app.req.f.percent': 'パーセント',
  'app.req.f.percentHelp': '小数点以下2桁まで。例：90、94.5。',
  'app.req.f.variety': '品種の登録番号または証明書番号',
  'app.req.f.varietyHelp': 'ラボの様式に記録されているとおり、数字のみ。',
  'app.req.f.panel': 'マーカーパネル',
  'app.req.panel.1': 'BARCSoySNP6K（ダイズ）',
  'app.req.panel.2': 'ISFガイドラインのトウモロコシSNPセット',
  'app.req.panel.3': 'INASEの56 SNPダイズ同一性セット',
  'app.req.panel.0': 'その他のパネル（ラボの報告書に記載）',
  'app.req.f.form': '二つの記録の様式',
  'app.req.f.k': 'この様式では、異なるべき数値の数が決まっています：{k}個以上。あなたも保有者も変更できません。',
  'app.req.f.against': '比較する記録の証明コード',
  'app.req.f.againstHelp': 'あなたが選びます。保有者もその記録を保有している必要があります。',
  'app.req.f.record': '保有者の記録の証明コード（任意）',
  'app.req.f.recordHelp': '空欄にすると、保有者がこの様式の自分の記録から選びます。',
  'app.req.f.distinctNote':
    'これらの数値は保有者が入力したものなので、二つの記録はいつでも異なるように作れます。選んだ記録を日付だけ変えて写したものではないことを確かめるために使ってください。品種を比べるには、ラボが署名した結果を依頼してください。',
  'app.req.f.by': 'お名前',
  'app.req.f.byHelp': '保有者と証明に、あなた自身の申告として表示されます。VeilCoreは確認しません。',
  'app.req.f.org': '所属組織（任意）',
  'app.req.who': '{org}の{by}',
  'app.req.preview': '依頼内容：{terms}',
  'app.req.privacy':
    '依頼はこの端末にのみ保管されます。Midnightで日付を付けるため、証明コードだけがVeilCoreのレジストリに送られます。依頼の文言は、あなたが送るリンクの中でのみ伝わります。',
  'app.req.seal': 'この依頼を封印して日付を付ける',
  'app.req.sealing': '封印しています…',
  'app.req.sealedTitle': '証明の依頼',
  'app.req.bad.by': 'お名前を1行で書いてください。',
  'app.req.bad.org': '所属組織を1行で書いてください。',
  'app.req.bad.bound': '0から100の間で、意味のあるパーセントを書いてください（「100以下」や「0以上」は不可）。',
  'app.req.bad.variety': '登録番号は数字のみで書いてください。',
  'app.req.bad.against': '記録の証明コードを貼り付けてください（0〜9とa〜fの64文字）。',
  'app.req.bad.record': '比較する記録とは別の、64文字の証明コードを貼り付けるか、空欄にしてください。',
  'app.req.bad.link': 'この依頼は読み取れません。',
  'app.req.made.title': '依頼を封印しました',
  'app.req.made.linkLabel': '依頼のリンク',
  'app.req.made.copy': 'リンクをコピー',
  'app.req.made.copied': 'リンクをコピーしました。',
  'app.req.made.qr': '保有者はこのコードを読み取って依頼を開けます。',
  'app.req.made.qrLabel': '依頼のリンクのQRコード',
  'app.req.made.another': '別の証明を依頼する',
  'app.req.mine.title': 'この端末にあるあなたの依頼',
  'app.req.mine.record': 'その記録',

  'app.req.terms.similarity':
    'あなたの植物について、マーカーパネル「{panel}」で登録品種{variety}との類似度が{pct}%{op}であるという結果にラボが署名していることを証明してください。',
  'app.req.terms.identity':
    'あなたの種子ロットまたは植物について、マーカーパネル「{panel}」で登録品種{variety}との一致度が{pct}%{op}であるという結果にラボが署名していることを証明してください。',
  'app.req.terms.distinct':
    'あなたの「{form}」の記録の一つが、記録{against}と、様式が比べる数値のうち少なくとも{k}個で異なることを証明してください。',
  'app.req.terms.distinctRecord':
    'あなたの「{form}」の記録{record}が、記録{against}と、様式が比べる数値のうち少なくとも{k}個で異なることを証明してください。',

  'app.req.ans.title': '証明の依頼',
  'app.req.ans.bad': 'この依頼のリンクは読み取れません。送り主にもう一度依頼してください。',
  'app.req.ans.asks': '依頼の内容',
  'app.req.ans.from': '依頼者：{who}（本人の申告。VeilCoreは誰かを確認しません）。',
  'app.req.ans.fixed': 'この内容どおりに証明するか、断ることができます。内容は変更できません。',
  'app.req.ans.dateTitle': '依頼の日付',
  'app.req.ans.waitDate':
    'この依頼には、Midnight上で確認できた日付がまだありません。証明がその後になるよう、日付が付いてから回答できます。後でもう一度リンクを開いてください。',
  'app.req.ans.noneLab':
    'あなたの記録には、そのパネルで品種{variety}についてラボが署名した「{form}」の結果で、署名がMidnight上にあるものがありません。証明できることはありません。',
  'app.req.ans.notMet':
    'あなたのラボ結果はこの依頼を満たさないため、証明できません。何も送信されず、依頼者にも知らされません。',
  'app.req.ans.againstMissing':
    '比較に指定された記録はこの端末にありません。両方の記録を保有している人だけがこれを証明できます。',
  'app.req.ans.noneMine': '比較できる「{form}」の記録がほかにありません。',
  'app.req.ans.pick': 'どの記録で回答するか',
  'app.req.ans.record': 'あなたの記録',
  'app.req.ans.publicLab':
    'Midnight上に公開されるもの：ラボの結果が{pct}%{op}であること、登録番号{variety}、パネル。この記録が品種{variety}と比較されたことは、Midnight上で誰にでも公開されます。ほかの数値は非公開のままです。',
  'app.req.ans.publicDistinct':
    'Midnight上に公開されるもの：両方の記録のコードと、少なくとも{k}個の数値が異なること。どの数値か、どれだけ異なるかは公開されません。',
  'app.req.ans.notReady': '現在このサイトからは証明を送信できません。何も送信されません。',
  'app.req.ans.prove': 'この内容どおりに証明する',
  'app.req.ans.proving': '証明しています（{total}件中{n}件目）…',
  'app.req.ans.decline': '断る',
  'app.req.ans.declined':
    '断りました。何も証明されず、何も送信されていません。必要なら依頼者にご自身で伝えてください。',
  'app.req.ans.done': 'Midnight上で証明しました。このリンクを依頼者に送り返してください。',
  'app.req.ans.linkLabel': '回答のリンク',
  'app.req.ans.copy': '回答のリンクをコピー',
  'app.req.ans.linkNotReady': '回答のリンクを今は作れません。1分後にもう一度お試しください。',

  'app.req.check.title': '依頼と照合した証明',
  'app.req.check.v.ok':
    '証明されており、この依頼の条件と一致します。依頼の日付が先です。お使いのブラウザで確認しました。',
  'app.req.check.v.mismatch': 'これは依頼に応えていません：証明された内容が依頼の内容と違います。',
  'app.req.check.v.failed': '証明されていません：Midnightはこのリンクの内容を示していません。',
  'app.req.check.v.after': 'これは依頼に応えていません：依頼の日付が証明の後です。',
  'app.req.check.v.requestDate': '依頼の日付をMidnight上で確認できませんでした。',
  'app.req.check.v.lab': 'これは依頼に応えていません：記録へのラボの署名を確認できませんでした。',
  'app.req.check.v.labWho':
    'ラボの結果としては示されていません。ラボがこの署名を撤回したか、複数のラボがこの鍵を自分のものとしています。数値は保有者自身のものとして扱ってください。',
  'app.req.check.v.checking': 'Midnight上で確認しています…',
  'app.req.check.v.unreadable':
    '今はMidnightからすべてを読み取れませんでした。問題は見つかっていません。後でもう一度お試しください。',
  'app.req.check.v.undated':
    '証明は確認できましたが、依頼の日付がMidnight上でまだ確認できないため、順序を確認できません。',
  'app.req.check.lead.similarity':
    '記録{record}（ラボが署名した結果）は、検査された植物がマーカーパネル「{panel}」で登録品種{variety}との類似度{pct}%{op}であることを示しています。',
  'app.req.check.lead.identity':
    '記録{record}（ラボが署名した結果）は、検査された種子ロットまたは植物がマーカーパネル「{panel}」で登録品種{variety}との一致度{pct}%{op}であることを示しています。',
  'app.req.check.lead.distinct':
    '保有者の「{form}」の記録{record}は、依頼が指定する記録{against}と、様式が比べる数値のうち少なくとも{k}個で異なります。',
  'app.req.check.asked': '{who}を依頼者とする依頼は{d1}に日付が付きました。この証明は{d2}に作られました。',
  'app.req.check.why.lab':
    '審査官やライセンシーは、誰もマーカーを渡すことなく、自分で決めたしきい値でラボの比較に頼ることができます。',
  'app.req.check.why.distinct':
    '比較する記録は依頼者が選んだため、保有者が都合のよい記録を選ぶことはできませんでした。',
  'app.req.check.checks': '確認した内容',
  'app.req.check.c.match': '証明が公開した値は、すべて依頼が求めた値です。',
  'app.req.check.c.matchNo': '証明が公開した値は、依頼の内容と違います。{why}',
  'app.req.check.c.order':
    '依頼はMidnight上のブロック{b1}で日付が付き、すべての証明より前です（最初の証明はブロック{b2}）。',
  'app.req.check.c.orderNo':
    '依頼の日付はブロック{b1}ですが、ブロック{b2}で、依頼より前または同時に証明が作られています。',
  'app.req.check.c.orderWait': '依頼の日付とすべての証明をMidnightから読み取るまで、順序は確認できません。',
  'app.req.check.c.claims': '{n}件の証明すべてをMidnight上で確認しました。',
  'app.req.check.c.claimsNo': '証明の一つをMidnight上で確認できませんでした：{reason}',
  'app.req.check.c.claimsWait': 'Midnightから証明を読み取っています…',
  'app.req.check.c.lab': 'これらの証明の対象となる記録の数値に、鍵{key}が署名しています。',
  'app.req.check.c.labNo': 'ラボの署名を確認できませんでした：{reason}',
  'app.req.check.c.labWait': 'Midnightからラボの署名を読み取っています…',
  'app.req.why.route': '種類の違う証明です。',
  'app.req.why.oneRecord': 'すべての証明が一つの記録についてのものではありません。',
  'app.req.why.form': '様式が違います。',
  'app.req.why.bound': '違うしきい値を証明しています。',
  'app.req.why.variety': '違う品種を示しています。',
  'app.req.why.panel': '違うパネルを示しています。',
  'app.req.why.noLab': 'ラボの署名を示していません。',
  'app.req.why.against': '違う記録と比較しています。',
  'app.req.why.record': '保有者の違う記録についての証明です。',
  'app.req.check.who.title': '依頼者',
  'app.req.check.who.text': '本人の申告：{who}。VeilCoreは誰かを確認しません。',
  'app.req.check.request': '依頼',
  'app.req.check.txs': 'Midnight上のトランザクション',
  'app.req.check.tx.at': '{tx}（ブロック{block}）',
  'app.req.check.tx.request': '依頼の日付（バッチのアンカー）',
  'app.req.check.tx.claim': '証明{n}',
  'app.req.check.tx.two': '二つの記録についての証明',
  'app.req.check.tx.lab': 'ラボの署名',
  'app.req.check.tx.record': '証明の対象となる記録',
  'app.req.check.summary': '印刷用の1ページの概要を保存',
  'app.req.check.summaryHelp':
    '弁護士や審査官向け：証明されていること、されていないこと、トランザクション、VeilCoreを使わずに確認する方法。',

  'app.req.gaps.title': 'これが示さないこと',
  'app.req.gap.notInProof':
    '依頼は証明の中に入っていません。値の一致と日付の順序で結び付けられています。同じ証明は、それより前の日付の同じ条件のほかの依頼にも一致します。証明する内容自体は正しいままです。',
  'app.req.gap.who': '依頼者が誰かは本人の申告です。VeilCoreは確認しません。',
  'app.req.gap.public': '登録番号を証明すると、この記録がその品種と比較されたことがMidnight上で誰にでも公開されます。',
  'app.req.gap.labKey':
    'ラボの鍵が誰のものか：ラボの鍵の公開リストができるまでは、「ラボ」とは、そのラボのものだと名乗るこの鍵のことです。',
  'app.req.gap.sample': 'サンプルがこの植物から取られたこと：保管記録がそれ以上を示さない限り、送り主の申告です。',
  'app.req.gap.labKnows': 'ラボは数値を知っており、ラボ自身がそれについて証明することもできます。',
  'app.req.gap.holds':
    '依頼者が選べるのは、保有者が持っている参照だけです：その品種についてのラボの結果、または保有者も保有している記録。',
  'app.req.gap.decision': 'これは測定であり、判断ではありません。判断するのは審査機関です。',
  'app.req.gap.typed':
    '両方の記録の数値は保有者が入力したものなので、二つの記録はいつでも異なるように作れます。どちらの数値が正しいかは示しません。',
  'app.req.gap.k': '異なるべき数値の数は様式が決めます（{k}個以上）。依頼者は決められません。',

  'app.req.sum.title': '依頼と照合した証明：概要',
  'app.req.sum.made':
    '{site}の確認ページから、{network}上で、このブラウザで{date}に保存。そのページが確認した内容を印刷したもので、開いても何も確認しません。',
  'app.req.sum.proved': '証明されていること',
  'app.req.sum.verifyTitle': 'VeilCoreを使わずに確認する方法',
  'app.req.sum.v1':
    '上の各トランザクションを、任意のMidnightインデクサーから読み取ります。それぞれがVeilCoreの証明コントラクト{contract}への1回の呼び出しでなければなりません：一つの数値についての証明はproveRangeまたはproveValue、ラボの署名はproveAttested、二つの記録はproveDistinctです。',
  'app.req.sum.v2':
    'すべての証明が記録のコミットメント{record}を示し、ラボの署名も同じものを示し、公開された値が依頼の求める値でなければなりません。',
  'app.req.sum.v3':
    '依頼の証明コード{code}は、下にある封印されたフィールドから計算されます（VeilCore仕様3.6.1）。そのバッチのアンカーは、すべての証明より前のブロックになければなりません。',
  'app.req.sum.v4': '仕様はveilcore.org/docs/specで公開されています。',
  'app.req.sum.fields': '依頼の封印されたフィールド',
  'app.req.check.v.labUnnamed':
    '証明されており、この依頼の条件と一致しますが、数値に署名した鍵に結び付くラボが見つかりません。数値は保有者自身のものとして扱ってください。',
  'app.req.check.replay':
    'この証明はこの依頼だけに結び付いているわけではありません。それより前の日付の同じ条件の依頼にも一致します。',
  'app.req.check.lead.similarityKey':
    '記録{record}（{signer}が署名した結果）は、検査された植物がマーカーパネル「{panel}」で登録品種{variety}との類似度{pct}%{op}であることを示しています。',
  'app.req.check.lead.identityKey':
    '記録{record}（{signer}が署名した結果）は、検査された種子ロットまたは植物がマーカーパネル「{panel}」で登録品種{variety}との一致度{pct}%{op}であることを示しています。',
  'app.req.check.mine': 'この依頼はこの端末で封印されたものです。',
  'app.req.check.notMine':
    'この依頼はこの端末で封印されたものではありません。あなたが依頼者の場合は、信頼する前に、下の証明コードをご自身の依頼の証明コードと比べてください。',
  'app.req.gap.pick':
    '保有者は複数の結果を持っていて、条件を満たすものだけで回答できます。回答がない場合、結果が条件を満たさない、断った、結果がない、のいずれもあり得ます。',
  'app.req.ans.confirmExact': 'はい、登録番号{variety}とパネルそのものをMidnight上に公開します（取り消せません）。',
  'app.req.ans.optIn': 'この記録はこの端末にのみ保管されています。はい、この記録から証明します。',
  'app.req.ans.narrow':
    '依頼に回答するたびに、同じ記録について上限または下限がもう一つ公開されます。しきい値の異なる依頼が重なると、数値が絞り込まれることがあります。',
  'app.req.made.next':
    '次の手順：このリンクを保有者に送り、保管してください。依頼のすべてが入っています。証明がその後になるよう、保有者は依頼にMidnight上の日付が付いてから回答できます。',
  'app.req.made.codeHelp': '回答が届いたら、その確認ページにこの証明コードが表示されます。見比べてください。',
  'app.req.sum.practice': 'これはテストネットワークです。練習用のデータで、本当の日付ではありません。',
  'app.req.sum.notProved': 'すべての確認に合格していないため、ここでは証明済みとして挙げるものはありません。',
  'app.req.signer.unbound': 'どのラボにも結び付いていない鍵{key}',
  'app.req.check.v.labNotVerified':
    '証明されており、この依頼の条件と一致しますが、数値に署名した鍵はラボのものとして確認されていません。誰でも好きな名前で鍵を作れます。',
  'app.req.check.v.labWebsite':
    '証明されており、この依頼の条件と一致します。数値に署名した鍵はウェブサイトに掲載されていますが、公開リストとの照合による確認はされていません。下をお読みください。',
  'app.req.ans.route':
    'このブラウザからVeilCoreの手数料サービスを通ってMidnightに送られます。このサービスには、公開される内容とあなたのネットワークアドレスが見えます。その後、このブラウザはあなたの記録を、これらの証明を中に記したうえで、鍵をかけたままVeilCoreのレジストリにもう一度保存します。VeilCoreはその鍵を持っていません。この端末にのみ保管されている記録は送信されません。',
  'app.req.gap.labKeyListing':
    'ラボの鍵が誰のものか：VeilCoreの運営者が、この鍵の名前を公開の免許または認定のリストと照合しました。これにより鍵はリストに載ったラボと結び付きます。ラボがどのサンプルを検査したか、またラボの仕事の質については何も示しません。',
} satisfies Partial<AppTranslation>;
