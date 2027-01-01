// The app's Ask, between what Shortcuts read (shortcuts.ts) and what is shown: a question never
// starts making a record, only a request to make one (second review of #437: "how do i check a
// record?" opened "Make a record", and "my dog is sick" a record named "is sick").
//
//   1. A request to do something is done as before: "new plant Silver Lantern", "cut 12 clones".
//   2. Anything else that is clearly one of the site's questions gets the site's answer
//      (public-answers.ts).
//   3. A question, or a word of trouble ("my clones got stolen"), never opens a new record or the
//      backup: it gets up to three of the site's questions to tap, or the usual "not sure".
//   4. The rest is as Shortcuts read it.
//
// Pure: no request, nothing kept.
// SPDX-License-Identifier: Apache-2.0

import type { AskResult } from './engine';
import { chipResult, closestActions, normalize } from './shortcuts';
import { fold, publicAnswer, type PublicResult } from './public-answers';

const JA = /[\u3040-\u30ff\u3400-\u9fff]/;

// ---- what was typed is a question ----

/** "Can you cut 12 clones": a request in a question's clothes. What follows is read on its own. */
const POLITE =
  /^(?:(?:can|could|will|would) you|(?:kannst|konntest|wurdest) du|(?:konnen|konnten|wurden) sie|(?:puedes|podrias|puede usted|podria)|(?:peux|pourrais) tu|(?:pouvez|pourriez) vous)(?: (?:please|bitte|mal|por favor|s il te plait|s il vous plait))? /;
/** Words that ask, at the start of what was typed. */
const ASKS_FIRST =
  /^(?:(?:hi|hello|hey|ok|so|and|hallo|und|hola|y|bonjour|salut|et) )?(?:how|what|whats|why|when|where|who|whose|which|is|are|am|was|were|do|does|did|can|could|may|might|must|should|shall|will|would|has|have i|have you|if|wie|warum|wieso|weshalb|wo|wann|wer|wem|wen|welche[nrs]?|kann|konnen|darf|durfen|muss|mussen|soll|sollte|ist|sind|hat|habt|gibt es|geht|brauche ich|wird|werden|falls|wenn|que|como|por que|cuando|donde|quien|quienes|cual|cuales|cuant[oa]s?|puedo|pueden|se puede|debo|hay|es|son|esta|tengo que|si|comment|pourquoi|quand|combien|quel(?:le)?s?|qui|que|qu|ou|est ce|est il|peut on|puis je|peux je|dois je|faut il|ai je|y a t il|c est quoi|a quoi|de quoi) /;
/** ... or anywhere in it: "someone sent me a record how do i check it". */
const ASKS_INSIDE =
  / (?:how (?:do|can|to|does|should|would|long|much|many)|what (?:do|does|is|if|should|happens|now)|why (?:do|does|is)|where (?:do|is|are|should)|should i|do i|can i|wie (?:kann|soll|mache|prufe|komme|geht)|was (?:mache|tun|nun|passiert)|como (?:puedo|lo|la|hago|se)|que (?:hago|pasa)|comment (?:faire|je|le|la)|que (?:faire|dois je)|est ce que|t il|t elle|t on) /;
const ASKS_JA =
  /(?:か|かな|の|には|とき|方|方法|なに|何)$|どう|なぜ|いつ|どこ|どれ|どの|だれ|誰|いくら|方法|たら|れば|ますか|ですか|でしょうか|って何/;
const POLITE_JA = /(?:して|って|んで)(?:ください|くれますか|もらえますか|もらえる|くれる|いただけますか|ほしい)?$/;

const questionMark = (typed: string) => /[?？]\s*$/.test(typed.normalize('NFKC'));

/** What was typed, folded, without a polite "can you". */
const asked = (typed: string): { readonly text: string; readonly polite: boolean } => {
  const text = fold(typed);
  const rest = text.replace(POLITE, '');
  return { text: rest, polite: rest !== text };
};

/** Whether `typed` asks something, rather than asks for something to be done. */
export const isQuestion = (typed: string): boolean => {
  const { text, polite } = asked(typed);
  if (JA.test(text)) {
    const t = text.replaceAll(' ', '');
    return !POLITE_JA.test(t) && (questionMark(typed) || ASKS_JA.test(t));
  }
  if (ASKS_FIRST.test(`${text} `) || ASKS_INSIDE.test(` ${text} `)) return true;
  return questionMark(typed) && !polite;
};

// ---- a request to make a record ----

/** What comes before the verb: "please", "I want to", "ich möchte", "quiero". */
const LEAD =
  /^(?:(?:please|bitte|por favor|ok|hi|hey|hello|hallo|hola|bonjour|so|now|i|we|want|wanna|need|would|d|like|love|to|going|gonna|m|am|let|lets|s|me|us|help|time|ich|wir|mochte|mochten|will|wollen|muss|hiermit|quiero|queremos|quisiera|necesito|voy|a|je|nous|veux|voudrais|voulons|dois|vais) )*/;
const MAKES =
  /^(?:add|log|record|register|make|create|start|enter|save|begin|keep track|track|put in|lege|leg|erfasse|erfassen|anlegen|erstelle|erstellen|registriere|registrieren|trage|eintragen|crea|crear|registra|registrar|agrega|agregar|anade|anadir|haz|hacer|llevar control|guardar|cree|creer|enregistre|enregistrer|ajoute|ajouter|fais|faire|suivre) /;
/** "a new plant", "meine neue Pflanze": "my record" is a noun, so a verb never follows an article. */
const NEW_FIRST =
  /^(?:(?:the|a|an|another|my|our|ein|eine[nmrs]?|mein|meine[nmrs]?|un|una|unos|unas|mi|mis|une|des|le|la|mon|ma|mes) )?(?:new|neue?[nmrs]?|nuev[oa]s?|nouveau|nouvel|nouvelle|nouvelles) /;
/** German puts the verb last: "eine Kuh namens Bella erfassen", "lege eine Pflanze an". */
const MAKES_LAST =
  / (?:anlegen|erfassen|registrieren|eintragen|erstellen|festhalten|aufnehmen|speichern|registrar|crear|enregistrer|creer)(?: (?:bitte|por favor))?$/;
const MAKES_JA =
  /(?:登録|作成|追加)(?:し|する|$)|記録(?:し(?!た)|する|して)|(?:作る|作って|作りたい|つくる|追加|新しい|新規|管理したい|始める)/;
/** "plant Harbour Pippin": a kind and a name, nothing else. Lower case after it is a sentence. */
const BARE =
  /^(?:plant|animal|strain|cultivar|cow|bull|horse|dog|pflanze|tier|kuh|hund|planta|vaca|perro|plante|vache|chien)\s+[\p{Lu}\d"“「]/iu;

/** Something went wrong, said as a statement: nothing to make a record of. */
const TROUBLE =
  / (?:sick|ill|dying|died|dead|stolen|stole|lost|lose|gone|broken|broke|hacked|deleted|missing|krank|tot|gestorben|gestohlen|geklaut|verloren|weg|kaputt|geloscht|enfermo|enferma|murio|muerto|muerta|robaron|robado|robada|perdi|perdido|borre|malade|mort|morte|vole|volee|voles|perdu|perdue|supprime) /;
const TROUBLE_JA = /病気|死ん|盗まれ|なくし|無くし|失くし|紛失|消え|消し|壊れ/;
const inTrouble = (text: string) => TROUBLE.test(` ${text} `) || TROUBLE_JA.test(text);

/** Whether `typed` asks for a record to be made: a verb or "new" first, or a kind and a name. */
export const asksForRecord = (typed: string): boolean => {
  if (isQuestion(typed)) return false;
  const { text } = asked(typed);
  if (JA.test(text)) return !TROUBLE_JA.test(text) && MAKES_JA.test(text.replaceAll(' ', ''));
  if (inTrouble(text)) return false;
  const rest = `${text} `.replace(LEAD, '');
  return MAKES.test(rest) || NEW_FIRST.test(rest) || MAKES_LAST.test(text) || BARE.test(typed.normalize('NFKC').trim());
};

// ---- what is shown ----

export type InApp = {
  readonly result: AskResult;
  readonly site?: PublicResult;
  /** Only `site` is shown: to a question, "New record" is no answer, not even as a button. */
  readonly siteOnly?: boolean;
};

/** What the app's Ask shows for `typed`, given what Shortcuts (or the model) read. */
export const inApp = (typed: string, read: AskResult): InApp => {
  const question = isQuestion(typed);
  const text = fold(typed);
  const requested =
    read.type === 'draft' &&
    (read.draft.preset === 'record'
      ? asksForRecord(typed)
      : !question && (!inTrouble(text) || !!read.draft.parents?.length));
  if (requested) return { result: read };

  const site = publicAnswer(typed);
  // "Lege einen Datensatz an": a request in words Shortcuts doesn't have.
  if (read.type === 'miss' && site.kind === 'answer' && site.id === 'start.2' && asksForRecord(typed))
    return { result: chipResult('record', { records: [], kinds: [] }) };
  // A word it has a meaning for stays a word explained: "what does dating mean".
  const explained = read.type === 'explain' && !!read.topic && site.kind === 'answer' && site.id === 'check.2';
  if (site.kind === 'answer' && !explained) return { result: read, site, siteOnly: true };

  const opens =
    read.type === 'draft' || (read.type === 'go' && read.action === 'backup' && (question || inTrouble(text)));
  const result: AskResult = opens ? { type: 'miss', closest: closestActions(normalize(typed).trim()) } : read;
  const unanswered = result.type === 'miss' || (result.type === 'explain' && !result.topic);
  return unanswered && site.kind !== 'none' ? { result, site, siteOnly: question } : { result };
};
