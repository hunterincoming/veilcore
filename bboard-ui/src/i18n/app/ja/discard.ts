// 日本語（です・ます）：栽培バッチや収穫ロットから廃棄した株や植物材料（../en/discard.ts）。
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';

export const discard = {
  'app.discard.kind': '廃棄した株・植物材料',
  'app.doc.schema.discard': '廃棄した株・植物材料',
  'app.doc.slot.plantsDiscarded': '廃棄した株数',
  'app.doc.slot.weightDiscardedGrams': '廃棄した重量（グラム）',
  'app.discard.next': '廃棄した株や植物材料を記録する',
  'app.discard.guide.title.grow-batch': '栽培バッチ {id} からの廃棄',
  'app.discard.guide.title.harvest-lot': 'ロット {id} からの廃棄',
  'app.discard.guide.text':
    '{id} から廃棄・処分した株や植物材料を記録します。株数、重量、理由、日付です。ファイルには、廃棄の記録書や秤の写真など、ご自身の記録を追加してください。この記録には独自の日付が付き、{id} のつながりに表示されます。',
  'app.discard.guide.not':
    'ご自身の記録に日付を付けるだけです。誰にも通知・報告はしません。アルゼンチンでは、廃棄前の届出と廃棄の記録書は引き続き ARICCAME に提出します（Res. ARICCAME 69/2026, Anexo VI）。',
  'app.discard.titleFor': '{id} からの廃棄',
  'app.discard.f.numbers': '量',
  'app.discard.f.date': '廃棄した日',
  'app.discard.f.dateHelp': '廃棄・処分した日（ご自身の申告）。今日より後の日付は入力できません。',
  'app.discard.f.material': '廃棄したもの（任意）',
  'app.discard.f.materialOther': '何だったか',
  'app.discard.material.plants': '株全体',
  'app.discard.material.fresh': '生の花穂',
  'app.discard.material.dried': '乾燥した花穂',
  'app.discard.material.biomass': '葉・茎・トリム',
  'app.discard.material.other': 'その他',
  'app.discard.f.reason': '理由',
  'app.discard.f.reasonHelp': '例：カビ、雄株、基準値を超えた検査結果。メモに入ります。',
  'app.discard.f.weightHow': '重量の出し方（任意）',
  'app.discard.weightHow.weighed': '計量した',
  'app.discard.weightHow.estimated': '推定した',
  'app.discard.f.method': '処分の方法（任意）',
  'app.discard.f.methodHelp': '例：粉砕し、土と混ぜて堆肥化。メモに入ります。',
  'app.discard.need.date': '廃棄した日を入力してください。今日より後の日付は入力できません。',
  'app.discard.need.reason': '廃棄した理由を入力してください。',
  'app.discard.k.date': '廃棄した日',
  'app.discard.k.material': '廃棄したもの',
  'app.discard.k.reason': '理由',
  'app.discard.k.weightHow': '重量の出し方',
  'app.discard.k.method': '処分の方法',
} satisfies Partial<AppTranslation>;
