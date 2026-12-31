// What Ask answers on the public pages, for someone who may have no record: the Help page's and
// the site's own questions and answers, word for word. It finds the question that fits what was
// typed, in English, German, Spanish, French or Japanese, with fixed word lists; it never writes
// an answer. Nothing fits: undefined, and the sheet says so and links to Help.
//
// A wrong answer is worse than none, so a list matches whole words (a trailing * is a prefix;
// Japanese is matched inside the text), and most rules need two different ideas in the text. The
// sheet shows the question it answered above the answer, so a wrong guess can be seen.
//
// Runs in the page: no request, nothing kept (shortcuts.test.ts reads this folder for both).
// SPDX-License-Identifier: Apache-2.0

import type { StringKey } from '../i18n/en';
import { HELP_SECTIONS } from '../components/site/Help';

export const QUESTION_MAX_CHARS = 300;

export type PublicLink = { readonly label: StringKey; readonly to?: string; readonly href?: string };
export type PublicAnswer = {
  readonly q: StringKey;
  /** One paragraph each. */
  readonly a: readonly StringKey[];
  readonly links: readonly PublicLink[];
};

const helpAnswers = Object.fromEntries(
  HELP_SECTIONS.flatMap((s) =>
    s.items
      .filter((i) => i.answer !== false)
      .map((i): [string, PublicAnswer] => {
        const k = (end: string) => `m.help.${s.id}.${i.n}${end}` as StringKey;
        return [
          `${s.id}.${i.n}`,
          { q: k('q'), a: [k('a')], links: i.to || i.href ? [{ label: k('link'), to: i.to, href: i.href }] : [] },
        ];
      }),
  ),
);

/** Every answer there is, by the name the rules below use. */
export const PUBLIC_ANSWERS: Readonly<Record<string, PublicAnswer>> = {
  ...helpAnswers,
  // "What do I need?" is also where "how do I make one?" lands, so it leads to the first screen.
  'start.2': { ...helpAnswers['start.2'], links: [{ label: 'm.nav.demo', to: '/new' }] },
  // From How it works' questions, where Help has no answer of its own.
  copied: { q: 'm.faq.1q', a: ['m.faq.1a'], links: [] },
  wallet: { q: 'm.faq.2q', a: ['m.faq.2a'], links: [] },
  dispute: { q: 'm.faq.3q', a: ['m.faq.3a'], links: [{ label: 'm.faq.3link', to: '/docs/evidence' }] },
  // "We can't read it" never stands without what it rests on (trust-code.test.ts).
  privacy: {
    q: 'm.faq.4q',
    a: ['m.faq.4a', 'm.trust.code'],
    links: [
      { label: 'm.checksite.title', to: '/check-this-site' },
      { label: 'm.faq.4link1', to: '/privacy' },
    ],
  },
  contact: { q: 'm.help.contact.t', a: ['m.help.contact.p'], links: [] },
};

/** The questions offered as buttons, before anything is typed. */
export const PUBLIC_CHIPS = ['start.1', 'check.1', 'privacy', 'start.3'] as const;

// ---- word lists: lower case, no accents (fold), one string per language ----

const w = (...langs: string[]): string[] => langs.flatMap((l) => l.split(',').map((x) => x.trim()));

const RECORD = w('record*', 'datensatz*, datensatze*', 'registro*', 'enregistrement*', '記録');
const BACKUP = w('backup*, back up', 'sicherung*', 'copia de seguridad, respaldo*', 'sauvegarde*', 'バックアップ');
const PASSWORD = w('password*', 'passwort*', 'contrasena*', 'mot de passe, mots de passe', 'パスワード');
const LOST = w(
  'lost, lose, losing, forgot, forgotten, stolen, broke, broken',
  'verloren, vergessen, gestohlen, kaputt',
  'perdi, perdido, perdida, olvide, olvidado, robaron, rompio',
  'perdu, perdue, oublie, vole, casse',
  'なくし, 無くし, 失くし, 紛失, 忘れ, 壊れ, 盗まれ',
);
const GONE = w(
  'gone, disappear*, vanish*, missing, lost',
  'verschwunden, weg, verloren',
  'desaparec*, perdi, perdido*',
  'disparu*, perdu*',
  '消え, なくな, 見つから',
);
const DEVICE = w(
  'phone, computer, device, laptop, tablet, browser',
  'handy, telefon, smartphone, gerat, computer, rechner, laptop, browser',
  'telefono, celular, movil, dispositivo, computadora, ordenador, navegador',
  'telephone, portable, smartphone, appareil, ordinateur, navigateur',
  'スマホ, 携帯, 端末, 電話, パソコン, コンピューター, ブラウザ',
);
const SHOW = w(
  'show, share, send',
  'zeige, zeigen, teile, teilen, schicke, schicken, sende, senden',
  'mostrar, muestro, mostrarle, compartir, comparto, enviar, envio',
  'montrer, montre, partager, partage, envoyer, envoie',
  '見せ, 共有, 送る, 送り, 送信',
);
const DATED = w(
  'dated, dating, date',
  'datiert*, datierung, datum',
  'fechado*, fechada*, fecha',
  'date, dates, datee*, datation',
  '日付',
);

type Rule = readonly [id: string, ...needs: readonly (readonly string[])[]];

/** Tried in order; a rule fits when every one of its lists has a word in the text. */
const RULES: readonly Rule[] = [
  // The site or the company gone, asked as an "if".
  [
    'wrong.3',
    w(
      'if, what happens, when',
      'wenn, falls, was passiert',
      'si, que pasa',
      'si, que se passe',
      'たら, 場合, れば, どうな',
    ),
    w(
      'site, website, veilcore, company',
      'website, webseite, veilcore, firma',
      'sitio, web, veilcore, empresa',
      'site, veilcore, entreprise',
      'サイト, 会社, veilcore',
    ),
    w(
      'gone, disappear*, shut*, close*, closing, bankrupt, out of business, goes away, offline, down',
      'weg, verschwind*, schliesst, pleite, offline, nicht mehr',
      'desaparec*, cierra*, cerrar, quiebra',
      'dispara*, ferme*, faillite',
      'なくな, 閉鎖, 倒産, 終了, 消え',
    ),
  ],
  ['backup.3', LOST, BACKUP],
  ['backup.1', w('why', 'warum, wieso', 'por que', 'pourquoi', 'なぜ, どうして'), BACKUP],
  ['backup.2', PASSWORD],
  [
    'backup.4',
    [
      ...LOST,
      ...w(
        'new, change*, switch*, move, another, other',
        'neue*, wechsel*, umzieh*, anderes, anderen',
        'nuevo, nueva, nuevos, cambi*, otro, otra, pasar',
        'nouveau, nouvel, nouvelle, chang*, autre',
        '新しい, 変え, 変更, 別の, 他の, 移, 機種変更',
      ),
    ],
    DEVICE,
  ],
  ['backup.5', GONE, RECORD],
  [
    'wrong.2',
    w(
      'not match, doesn t match, doesnt match, mismatch*, no match',
      'nicht uberein, stimmt nicht, passt nicht',
      'no coincid*, no corresponde',
      'ne correspond pas, correspond pas',
      '一致し',
    ),
  ],
  [
    'wrong.1',
    w(
      'next batch, waiting, stuck, pending',
      'nachsten stapel, wartet, hangt',
      'proximo lote, esperando, tarda*',
      'prochain lot, attend, attente, bloque',
      '次のバッチ, 待ち, 待って, まだ',
    ),
    [...RECORD, ...DATED, ...w('batch', 'stapel', 'lote', 'lot', 'バッチ')],
  ],
  [
    'show.3',
    w(
      'prove, proof, show',
      'beleg*, beweis*, nachweis*, zeigen',
      'probar, demostrar, mostrar',
      'prouver, montrer',
      '証明, 見せ',
    ),
    w(
      'without, only one, one fact, one number',
      'ohne, nur eine, nur einen',
      'sin mostrar, sin revelar, solo un, un solo',
      'sans montrer, sans reveler, sans tout, un seul',
      'せずに, 見せない, 見せず, だけ, ひとつの, 一つの',
    ),
  ],
  [
    'dispute',
    w(
      'dispute*, court, lawsuit*, legal, legally, lawyer*, judge*, evidence',
      'streit*, gericht*, rechtlich*, anwalt*, beweismittel, beweiskraft',
      'disputa*, juicio, tribunal*, juez, legal*, abogad*, litigio*',
      'litige*, tribunal, tribunaux, justice, juge, juridique*, legal*, avocat*',
      '裁判, 紛争, 争い, 法廷, 証拠, 法的, 弁護士',
    ),
  ],
  // Anything about owning or rights gets the limits of what a record shows.
  [
    'check.3',
    w(
      'i own, own it, own this, own the, owns, owner*, ownership, patent*, rights, belongs to, property',
      'eigentum*, eigentumer*, gehort, besitz*, patent*, rechte, sortenschutz',
      'propiedad, propietari*, dueno*, duena*, pertenece*, patente*, derechos',
      'propriete, proprietaire*, appartien*, possede*, brevet*, droits',
      '所有, 権利, 特許, 持ち主, 品種登録',
    ),
  ],
  [
    'check.3',
    w(
      'a record show, record prove*, record shows, it prove, it show, this prove, records prove, does it mean i had',
      'zeigt ein, belegt ein, beweist ein, zeigt der, belegt der, belegt das, beweist das',
      'muestra un, demuestra*, prueba un, prueba esto',
      'montre un, prouve*',
      '何を示, 何を証明, 何が証明, 何がわか',
    ),
  ],
  [
    'copied',
    w(
      'stop*, prevent*, someone else, somebody else, copied, steal*',
      'hindert, verhinder*, jemand anders, jemand anderes, stehl*',
      'impide*, evita*, otra persona, alguien mas, robar*',
      'empeche*, quelqu un d autre, voler',
      '他人, 他の人, 盗, 勝手に',
    ),
    w(
      'log, logs, logging, record, recording, register*, claim*, seal*, my genetics, my plant*, my strain*, my material',
      'eintrag*, eintragt, erfass*, registrier*, meine genetik, meine sorte*, mein material',
      'registr*, mi genetica, mi material, mis plantas',
      'enregistr*, ma genetique, mon materiel, mes plantes',
      '記録, 登録, 遺伝資源, 素材',
    ),
  ],
  [
    'check.1',
    w(
      'check*, verify*, verif*, sent me, received, got a link, got a code',
      'prufe*, prufen, uberpruf*, geschickt, erhalten, bekommen',
      'compruebo, comprobar, verific*, reviso, revisar, enviaron, envio un, recibi',
      'verifi*, envoye, recu',
      '確認, 送られ, 届い, 届き, 受け取',
    ),
  ],
  [
    'backup.2',
    BACKUP,
    w(
      'where, keep, store, safe',
      'wo, aufbewahr*',
      'donde, guardar, guardo',
      'ou, garder, conserver, ranger',
      'どこ, 保管, 置',
    ),
  ],
  ['backup.1', BACKUP],
  [
    'labs.1',
    w(
      'lab, labs, laborator*, dna, licen*, agreement*, royalt*, contract*',
      'labor, labore, laboren, dna, dns, lizenz*, vereinbarung*, vertrag, vertrage',
      'laboratorio*, adn, licencia*, acuerdo*, regalia*, contrato*',
      'labo, labos, laboratoire*, adn, licence*, accord*, redevance*, contrat*',
      'ラボ, 検査, dna, ライセンス, 契約, ロイヤリティ',
    ),
  ],
  [
    'privacy',
    w(
      'privacy, private, confidential, secret, data, encrypt*, safe, secure, security, spy*, sell, steal*, leak*, hack*, server*, upload*, you see, you read, veilcore see, veilcore read, who can see, who can read, who sees',
      'datenschutz, privat, vertraulich, geheim, daten, verschlussel*, sicher, sicherheit, server*, hochgeladen, hochladen, sehen sie, lesen sie, wer kann, wer sieht',
      'privacidad, privad*, confidencial*, secret*, datos, cifra*, segur*, servidor*, suben, sube, ven ustedes, quien puede ver, quien ve',
      'confidential*, prive*, secret*, donnees, chiffre*, securise*, securite, serveur*, televers*, voyez vous, qui peut voir, qui voit',
      'プライバシー, 秘密, 非公開, データ, 暗号化, 安全, 個人情報, サーバー, 見られ, 見え, 漏れ, アップロード',
    ),
  ],
  [
    'wallet',
    w(
      'wallet*, crypto*, coin*, token*, bitcoin, blockchain*, midnight',
      'krypto*',
      'billetera*, monedero*, cripto*',
      'portefeuille*',
      'ウォレット, 暗号資産, 仮想通貨, 財布, ブロックチェーン, トークン',
    ),
  ],
  [
    'start.2',
    w(
      'sign up, signup, sign in, account, login, log in, app, install*',
      'anmeld*, konto, app, installier*',
      'cuenta, registrarme, iniciar sesion, app, aplicacion, instalar',
      'compte, inscri*, connexion, application, appli, installer',
      'アカウント, 会員登録, ログイン, アプリ, インストール',
    ),
  ],
  [
    'start.3',
    w(
      'cost*, price*, pricing, pay, paid, payment, free, fee, fees, money, how much is, how much does it, how much do you, charge*, expensive, subscription',
      'kostet, kosten, kostenlos*, preis*, gebuhr*, bezahl*, gratis, geld, teuer, abo',
      'cuesta*, costo*, cuanto vale, cuanto sale, precio*, pagar, pago, gratis, gratuit*, tarifa*, dinero, cobran',
      'coute*, cout, couts, prix, c est combien, payer, payant*, gratuit*, argent, tarif*, frais, abonnement',
      '費用, 料金, 値段, 価格, 無料, 有料, いくら, お金, 支払',
    ),
  ],
  [
    'show.2',
    SHOW,
    w(
      'document*, file, permit*, certificate*',
      'dokument*, datei, genehmigung*',
      'documento*, archivo, permiso*',
      'document*, fichier, permis',
      '書類, 文書, ドキュメント, ファイル, 許可証',
    ),
  ],
  [
    'show.1',
    SHOW,
    [
      ...RECORD,
      ...w(
        'someone, somebody, buyer*, customer*, people, link',
        'jemand*, kaufer*, kunde*, kunden, link',
        'alguien, comprador*, cliente*, enlace',
        'quelqu un, acheteur*, client*, lien',
        '人に, 相手, 買い手, 顧客, リンク',
      ),
    ],
  ],
  [
    'check.2',
    DATED,
    w(
      'mean*, what is, what does',
      'bedeutet, heisst, was ist',
      'significa, que es',
      'signifie, veut dire, qu est ce',
      '意味, とは何, 日付とは',
    ),
  ],
  ['make.3', DATED, [...RECORD, ...w('when, know', 'wann', 'cuando', 'quand', 'いつ')]],
  [
    'make.2',
    w(
      'leave out, not include, not write, not put',
      'weglass*, lasse ich weg, nicht eintragen',
      'dejar fuera, omitir, no incluir, no debo',
      'laisser de cote, omettre, ne pas mettre, ne pas ecrire',
      '書かない, 入れない, 入力しない, 書いてはいけない, 書くべきでない',
    ),
  ],
  [
    'make.1',
    w('kind, kinds, type, types', 'art, arten, typ, typen', 'tipo, tipos', 'type, types, sorte', '種類'),
    RECORD,
  ],
  [
    'start.2',
    w(
      'make, create, start, begin, get started, need, require*',
      'anlegen, erstelle*, anfangen, beginne*, starte*, brauche, brauch*, benotig*',
      'crear, creo, hago, hacer, empezar, empiezo, comenzar, necesito, necesita*',
      'creer, cree, faire, commencer, commence, besoin, faut il',
      '作る, 作り, 作成, 始め, 必要',
    ),
    [
      ...RECORD,
      ...DEVICE,
      ...w(
        'do i need, i start, get started, i begin',
        'brauche ich, fange ich, beginne ich, ich anfangen',
        'que necesito, como empiezo, por donde',
        'ai je besoin, je commence, faut il',
        '何が必要, 始め方, 始めるに, 始めれば',
      ),
    ],
  ],
  [
    'make.1',
    w(
      'can i, does it work, record a, log a, works for',
      'kann ich, funktioniert',
      'puedo, sirve, funciona',
      'puis je, peut on, marche',
      '記録でき, 使え',
    ),
    w(
      'plant*, animal*, dog*, cat*, horse*, cow*, cattle, cultivar*, cannabis, hemp, mushroom*, fung*, microbe*, yeast*, seed*, insect*, cell line*, strain*, document*',
      'pflanze*, tier*, hund*, katze*, pferd*, kuh, kuhe, rind*, sorte*, cannabis, hanf, pilz*, mikrob*, hefe*, samen, insekt*, zelllinie*, dokument*',
      'planta*, animal*, perro*, gato*, caballo*, vaca*, cultivar*, cannabis, canamo, hongo*, microb*, levadura*, semilla*, insecto*, linea celular, cepa*, documento*',
      'plante*, anima*, chien*, chat*, cheval*, vache*, cultivar*, cannabis, chanvre, champignon*, microb*, levure*, graine*, insecte*, lignee*, souche*, document*',
      '植物, 動物, 犬, 猫, 馬, 牛, 品種, 大麻, キノコ, きのこ, 菌, 酵母, 種子, 昆虫, 細胞, 書類',
    ),
  ],
  [
    'start.1',
    w(
      'what is this, what s this, whats this, what is it, what is veilcore, what s veilcore, whats veilcore, what is a veilcore, what is a record, what does veilcore do, what does this do, what does it do, what do you do, how does it work, how does this work, how does veilcore work, how veilcore works, how it works, about veilcore, explain veilcore, explain this',
      'was ist das, was ist veilcore, was ist ein veilcore, was ist ein datensatz, was macht veilcore, was macht ihr, was machen sie, wie funktioniert das, wie funktioniert es, wie funktioniert veilcore, wozu dient, wofur ist',
      'que es esto, que es veilcore, que es un registro, que hace veilcore, que hace esto, que hacen, como funciona, para que sirve',
      'c est quoi veilcore, c est quoi ce, veilcore c est quoi, qu est ce que c est, qu est ce que veilcore, qu est ce qu un enregistrement, que fait veilcore, que faites vous, comment ca marche, comment ca fonctionne, comment fonctionne, a quoi ca sert, a quoi sert',
      'これは何, これって何, ここは何, veilcoreとは, veilcoreって, veilcoreは何, 記録とは, 仕組み, 何ができ, 何のサイト',
    ),
  ],
  [
    'contact',
    w(
      'contact*, email, e mail, talk to, speak to, support, a human, phone number, write to you',
      'kontakt*, e mail, support, schreiben sie, sprechen',
      'contact*, correo, e mail, soporte, hablar con, escribirles',
      'contact*, e mail, courriel, support, parler a, vous ecrire',
      '問い合わせ, 連絡, メール, サポート',
    ),
  ],
];

// ---- reading ----

const CJK = /[\u3040-\u30ff\u3400-\u9fff]/;

/** Lower case, full-width letters plain, accents off (Japanese marks kept), punctuation to spaces. */
export const fold = (s: string): string =>
  s
    .slice(0, QUESTION_MAX_CHARS)
    .normalize('NFKC')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** One word, prefix* or phrase, found in `text` (folded, with a space at each end). */
const has = (text: string, word: string): boolean =>
  CJK.test(word)
    ? text.replaceAll(' ', '').includes(word)
    : word.endsWith('*')
      ? text.includes(` ${word.slice(0, -1)}`)
      : text.includes(` ${word} `);

/** The answer whose question fits `typed`, by name, or undefined: never a guess at an answer. */
export const publicAnswer = (typed: string): string | undefined => {
  // Latin words inside Japanese text have no spaces around them ("DNAの検査", "VeilCoreとは").
  const text = ` ${fold(typed).replace(/([a-z0-9])(?=[\u3040-\u30ff\u3400-\u9fff])|([\u3040-\u30ff\u3400-\u9fff])(?=[a-z0-9])/g, '$1$2 ')} `;
  return RULES.find(([, ...needs]) => needs.every((words) => words.some((x) => has(text, x))))?.[0];
};

/** For the tests: the names the rules use, and their words. */
export const PUBLIC_RULES = RULES;
