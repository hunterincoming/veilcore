// Ask's own few words (ask/PublicAskSheet.tsx, SiteAnswer.tsx), in all five languages. Not in en.ts
// and its translations: those come with the landing page's first download, and these only when
// Ask is pressed. The answers themselves are the site's own words (ask/public-answers.ts).
// SPDX-License-Identifier: Apache-2.0

import type { Lang } from '../config/languages';

const en = {
  'm.ask.lede': 'Answers come from this site’s own pages. What you type stays on this device.',
  'm.ask.label': 'Your question',
  'm.ask.go': 'Go',
  'm.ask.close': 'Close',
  'm.ask.none': 'I don’t have an answer to that. Try Help, or email us: the address is there.',
  'm.ask.maybe': 'Did you mean one of these?',
  'm.ask.audit': 'Has an outsider checked VeilCore’s security?',
  'm.ask.help': 'Open Help →',
  'm.ask.yours': 'Ask about your own records →',
  'm.ask.who': 'Who runs VeilCore, and how can I check it?',
} as const;

export type AskWord = keyof typeof en;

export const ASK_WORDS: Readonly<Record<Lang, Readonly<Record<AskWord, string>>>> = {
  en,
  ja: {
    'm.ask.lede': '答えはこのサイトのページにあるものです。ここに入力しても何も送信されません。',
    'm.ask.label': '質問',
    'm.ask.go': '実行',
    'm.ask.close': '閉じる',
    'm.ask.none':
      'その質問への答えはありません。ヘルプをご覧いただくか、メールでお問い合わせください。宛先はヘルプにあります。',
    'm.ask.maybe': '次のどれかでしょうか？',
    'm.ask.audit': 'VeilCoreの外部の人がセキュリティを確認しましたか？',
    'm.ask.help': 'ヘルプを開く →',
    'm.ask.yours': 'あなたの記録について聞く →',
    'm.ask.who': 'VeilCoreは誰が運営していて、どう確かめられますか？',
  },
  es: {
    'm.ask.lede': 'Las respuestas salen de las páginas de este sitio. Lo que escribe se queda en este dispositivo.',
    'm.ask.label': 'Su pregunta',
    'm.ask.go': 'Ir',
    'm.ask.close': 'Cerrar',
    'm.ask.none': 'No tengo respuesta para eso. Mire en Ayuda o escríbanos: la dirección está allí.',
    'm.ask.maybe': '¿Quiso decir una de estas?',
    'm.ask.audit': '¿Alguien ajeno a VeilCore ha revisado su seguridad?',
    'm.ask.help': 'Abrir Ayuda →',
    'm.ask.yours': 'Preguntar sobre sus propios registros →',
    'm.ask.who': '¿Quién está detrás de VeilCore y cómo puedo comprobarlo?',
  },
  de: {
    'm.ask.lede': 'Die Antworten stammen von den Seiten dieser Website. Was Sie eintippen, bleibt auf diesem Gerät.',
    'm.ask.label': 'Ihre Frage',
    'm.ask.go': 'Los',
    'm.ask.close': 'Schließen',
    'm.ask.none':
      'Darauf habe ich keine Antwort. Sehen Sie in der Hilfe nach, oder schreiben Sie uns: Die Adresse steht dort.',
    'm.ask.maybe': 'Meinten Sie eine dieser Fragen?',
    'm.ask.audit': 'Hat jemand außerhalb von VeilCore die Sicherheit geprüft?',
    'm.ask.help': 'Hilfe öffnen →',
    'm.ask.yours': 'Zu Ihren eigenen Datensätzen fragen →',
    'm.ask.who': 'Wer betreibt VeilCore, und wie kann ich das prüfen?',
  },
  fr: {
    'm.ask.lede': 'Les réponses viennent des pages de ce site. Ce que vous tapez reste sur cet appareil.',
    'm.ask.label': 'Votre question',
    'm.ask.go': 'Aller',
    'm.ask.close': 'Fermer',
    'm.ask.none': 'Je n’ai pas de réponse à cela. Voyez l’Aide, ou écrivez-nous : l’adresse s’y trouve.',
    'm.ask.maybe': 'Vouliez-vous dire l’une de ces questions ?',
    'm.ask.audit': 'Quelqu’un d’extérieur à VeilCore a-t-il vérifié sa sécurité ?',
    'm.ask.help': 'Ouvrir l’Aide →',
    'm.ask.yours': 'Demander au sujet de vos propres enregistrements →',
    'm.ask.who': 'Qui gère VeilCore, et comment le vérifier ?',
  },
};

export const isAskWord = (k: string): k is AskWord => k in en;
