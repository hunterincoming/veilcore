// The app's Ask, between what Shortcuts read (shortcuts.ts) and what is shown: a question never
// starts making a record, only a request to make one (second review of #437: "how do i check a
// record?" opened "Make a record", and "my dog is sick" a record named "is sick").
//
// What Shortcuts read is kept, as it always was, unless there is a reason not to (third review:
// asking for proof of a request had stopped "Registro nuevo" and "make a license" working):
//
//   1. A question never opens a new record or the backup. A clear one gets the site's answer
//      (public-answers.ts), an unclear one up to three of the site's questions to tap.
//   2. Neither does a word of trouble or a plain statement: "my dog is sick", "my clones got
//      stolen", "my buyer wants to check my record".
//   3. Any other request opens what it did. Where the site also has an answer ("make a record"),
//      a request in so many words wins; else the answer does.
//
// Pure: no request, nothing kept.
// SPDX-License-Identifier: Apache-2.0

import { ASK_ACTIONS, type AskAction, type AskResult } from './engine';
import { chipResult, closestActions, normalize } from './shortcuts';
import { fold, publicAnswer, type PublicResult } from './public-answers';

const JA = /[\u3040-\u30ff\u3400-\u9fff]/;

// ---- what was typed is a question ----

/** "Can you cut 12 clones": a request in a question's clothes. What follows is read on its own. */
const POLITE =
  /^(?:(?:can|could|will|would) you|(?:kannst|konntest|wurdest) du|(?:konnen|konnten|wurden) sie|(?:puedes|podrias|puede usted|podria)|(?:peux|pourrais) tu|(?:pouvez|pourriez) vous|(?:how|what) about)(?: (?:please|bitte|mal|por favor|s il te plait|s il vous plait))? /;
/** Words that ask, at the start of what was typed. */
const ASKS_FIRST =
  /^(?:(?:hi|hello|hey|ok|so|and|hallo|und|hola|y|bonjour|salut|et) )?(?:how|what|whats|why|when|where|who|whose|which|is|are|am|was|were|do|does|did|can|could|may|might|must|should|shall|will|would|has|have i|have you|if|wie|warum|wieso|weshalb|wo|wann|wer|wem|wen|welche[nrs]?|kann|konnen|darf|durfen|muss|mussen|soll|sollte|ist|sind|hat|habt|gibt es|geht|brauche ich|wird|werden|falls|wenn|que|como|por que|cuando|donde|quien|quienes|cual|cuales|cuant[oa]s?|puedo|pueden|se puede|debo|hay|es|son|esta|tengo que|si|comment|pourquoi|quand|combien|quel(?:le)?s?|qui|que|qu|ou|est ce|est il|peut on|puis je|peux je|dois je|faut il|ai je|y a t il|c est quoi|a quoi|de quoi) /;
/** ... or anywhere in it: "someone sent me a record how do i check it". */
const ASKS_INSIDE =
  / (?:how (?:do|can|to|does|should|would|long|much|many)|what (?:do|does|is|if|should|happens|now)|why (?:do|does|is)|where (?:do|is|are|should)|should i|do i|can i|wie (?:kann|soll|mache|prufe|komme|geht)|was (?:mache|tun|nun|passiert)|como (?:puedo|lo|la|hago|se)|que (?:hago|pasa)|comment (?:faire|je|le|la)|que (?:faire|dois je)|est ce que|t il|t elle|t on) /;
const ASKS_JA =
  /(?:か|かな|の|には|とき|方|方法|なに|何)$|どう|なぜ|いつ|どこ|どれ|どの|だれ|誰|いくら|方法|たら|れば|ますか|ですか|でしょうか|って何/;
const POLITE_JA = /(?:して|って|んで)(?:ください|くれますか|もらえますか|もらえる|くれる|いただけますか|ほしい)?$/;

/**
 * "Can I cut 12 clones from Harbour Pippin": a named plant or animal to do it for, so a request,
 * where "can i record a dog" asks whether that is possible. The name is one of their records
 * (`named`), or is typed as a name after "for", "from", "called".
 */
const MAY_I =
  /^(?:(?:can|could|may) i|(?:kann|konnte|darf) ich|(?:puedo|podria)|(?:puis|peux|pourrais) je|je peux|est ce que je peux) /;
const DOES =
  / (?:make|add|cut|take|record|log|register|create|seal|clone|cross|start|anlegen|erfassen|erstellen|schneiden|nehmen|machen|eintragen|versiegeln|klonen|hacer|crear|cortar|registrar|sacar|agregar|sellar|clonar|cruzar|faire|creer|couper|enregistrer|prendre|ajouter|sceller|cloner|croiser) /;
const FOR_NAME =
  /\s(?:for|from|off|of|called|named|für|von|namens|para|de|del|llamad[oa]|pour|sur|appelée?|nommée?)\s+(?:my\s+|our\s+|meine?[nmrs]?\s+|mi\s+|mon\s+|ma\s+)?["“「«]?([\p{Lu}\d][\p{L}\d-]*)/u;
const MAY_I_JA = /から.*(?:取れ|作れ|でき)(?:ますか|る|る？|ますか？)$/;
const KINDS =
  'plants?|animals?|strains?|cultivars?|clones?|cuttings?|cows?|bulls?|horses?|dogs?|cats?|goats?|sheep|pigs?|calf|calves|pupp(?:y|ies)|yeasts?|pflanzen?|tiere?n?|sorten?|kuhe?|hund(?:e|in)?|katzen?|pferde?|klone?|stecklinge?|datensatze?|plantas?|animales|variedad(?:es)?|cepas?|vacas?|perr[oa]s?|gat[oa]s?|caballos?|esquejes?|registros?|plantes?|animaux|varietes?|souches?|vaches?|chiens?|chats?|chevaux|cheval|boutures?|enregistrements?';
/** Whether a name follows "for", "from", "called": "Blue Dream", not "Pflanzen". */
const KIND_ONLY = new RegExp(`^(?:${KINDS}|records?)$`);
const forName = (typed: string): boolean => {
  const name = FOR_NAME.exec(typed.normalize('NFKC'))?.[1];
  return name !== undefined && !KIND_ONLY.test(fold(name));
};

const mayI = (typed: string, text: string, named: boolean): boolean => {
  if (JA.test(text)) return MAY_I_JA.test(typed.trim());
  if (!MAY_I.test(text) || !DOES.test(` ${text} `)) return false;
  return named || forName(typed);
};

const questionMark = (typed: string) => /[?？]\s*$/.test(typed.normalize('NFKC'));

/** What was typed, folded, without a polite "can you". */
const asked = (typed: string): { readonly text: string; readonly polite: boolean } => {
  const text = fold(typed);
  const rest = text.replace(POLITE, '');
  return { text: rest, polite: rest !== text };
};

/**
 * Whether `typed` asks something, rather than asks for something to be done. `named`: one of the
 * person's own records is named in it.
 */
export const isQuestion = (typed: string, named = false): boolean => {
  const { text, polite } = asked(typed);
  if (mayI(typed, text, named)) return false;
  // "Es un perro llamado Max" says so; Spanish asks it with a mark.
  if (/^(?:es|son) /.test(text) && NAMES_IT.test(` ${text} `) && !questionMark(typed)) return false;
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
  /^(?:(?:please|bitte|por favor|ok|hi|hey|hello|hallo|hola|bonjour|so|now|id|i|we|(?:can|could|may) i|(?:kann|konnte|darf) ich|puedo|podria|puis je|peux je|want|wanna|need|would|d|like|love|to|going|gonna|m|am|let|lets|s|me|us|help|time|ich|wir|mochte|mochten|will|wollen|muss|hiermit|quiero|queremos|quisiera|necesito|voy|a|je|nous|veux|voudrais|voulons|dois|vais) )*/;
const MAKES =
  /^(?:seal|versiegle|versiegeln|sella|sellar|scelle|sceller|date|add|log|record|register|make|create|start|enter|save|begin|keep track|track|put in|lege|leg|erfasse|erfassen|anlegen|erstelle|erstellen|registriere|registrieren|trage|eintragen|crea|crear|registra|registrar|agrega|agregar|anade|anadir|haz|hacer|llevar control|guardar|cree|creer|enregistre|enregistrer|ajoute|ajouter|fais|faire|suivre) /;
/** "a new plant", "meine neue Pflanze": "my record" is a noun, so a verb never follows an article. */
const NEW_FIRST =
  /^(?:(?:the|a|an|another|my|our|ein|eine[nmrs]?|mein|meine[nmrs]?|un|una|unos|unas|mi|mis|une|des|le|la|mon|ma|mes) )?(?:new|neue?[nmrs]?|nuev[oa]s?|nouveau|nouvel|nouvelle|nouvelles) /;
/** German puts the verb last: "eine Kuh namens Bella erfassen", "lege eine Pflanze an". */
const MAKES_LAST =
  / (?:anlegen|erfassen|registrieren|eintragen|erstellen|festhalten|aufnehmen|speichern|versiegeln|registrar|crear|enregistrer|creer)(?: (?:bitte|por favor))?$/;
const MAKES_JA =
  /(?:登録|作成|追加|封印)(?:し|する|$)|記録(?:し(?!た)|する|して)|(?:作る|作って|作りたい|つくる|追加|新しい|新規|管理したい|始める)/;
/** Something went wrong, said as a statement: nothing to make a record of. */
const TROUBLE =
  / (?:sick|ill|dying|died|dead|stolen|stole|lost|lose|gone|broken|broke|hacked|deleted|missing|krank|tot|gestorben|gestohlen|geklaut|verloren|weg|kaputt|geloscht|enfermo|enferma|murio|muerto|muerta|robaron|robado|robada|perdi|perdido|borre|malade|mort|morte|vole|volee|voles|perdu|perdue|supprime|(?:someone|somebody|jemand|alguien|quelqu un) (?:else |anders |mas |d autre )?(?:has|got|took|hat|tiene|a)) /;
const TROUBLE_JA = /病気|死ん|盗まれ|なくし|無くし|失くし|紛失|消え|消し|壊れ/;
const inTrouble = (text: string) => TROUBLE.test(` ${text} `) || TROUBLE_JA.test(text);

/**
 * A sentence about a plant, an animal or a record, not a request: "my dog is sick". Each language's
 * nouns with its own verbs: French "a" (has) is an article in "record a strain".
 */
const TELLS = [
  / (?:plants?|animals?|strains?|cultivars?|clones?|cuttings?|cows?|bulls?|horses?|dogs?|cats?|goats?|sheep|pigs?|records?) (?:is|are|was|were|has|have|had|needs?|wont|won t|will|doesn t|doesnt|don t|dont|does|can t|cant|keeps?|looks?|got|gets|says?|said|wants?) /,
  / (?:pflanzen?|tiere?n?|sorten?|kuhe?|hund(?:e|in)?|katzen?|pferde?|klone?|stecklinge?|datensatze?) (?:ist|sind|war|hat|haben|braucht|brauchen|wird|will|wachst|wachsen|sieht) /,
  / (?:plantas?|animal(?:es)?|variedad(?:es)?|cepas?|vacas?|perr[oa]s?|gat[oa]s?|caballos?|clones|esquejes?|registros?) (?:es|son|tiene|tienen|esta|estan|se|no|necesita|necesitan|sigue) /,
  / (?:plantes?|animal|animaux|varietes?|souches?|vaches?|chiens?|chats?|chevaux|cheval|clones|boutures?|enregistrements?) (?:est|sont|a|ont|ne|n|va|vont|veut) /,
];
/** ... unless it says a name: "my dog is called Rex". */
const NAMES_IT = / (?:called|named|heisst|namens|genannt|se llama|llamad[oa]|s appelle|appelee?|nommee?) /;
const TELLS_JA = /(?:記録|植物|動物|品種|株|犬|猫|牛|馬|豚|羊|山羊|種子)(?:が|は|を(?!登録|記録|作|追加|封印|新))/;
/** A word Shortcuts opens a new record for that is only the noun: "my buyer wants my record". */
const ONLY_NOUN = / records? /;
const MAKES_ANYWHERE = / (?:new|add|log|register|make|create|seal|date|start) /;
const KIND_ANYWHERE = new RegExp(` (?:${KINDS}) `);
const NEW_HERE = / new (?:here|to) /;

const tells = (typed: string, text: string): boolean => {
  const t = ` ${text} `;
  if (JA.test(text)) return TELLS_JA.test(text.replaceAll(' ', '')) && !MAKES_JA.test(text.replaceAll(' ', ''));
  if (NAMES_IT.test(t)) return false;
  return (
    TELLS.some((re) => re.test(t)) ||
    NEW_HERE.test(t) ||
    (ONLY_NOUN.test(t) &&
      !forName(typed) &&
      !/^records? /.test(`${text} `) &&
      !MAKES_ANYWHERE.test(t) &&
      !KIND_ANYWHERE.test(t))
  );
};

/** Whether `typed` asks for a record in so many words: a verb or "new" first. */
export const asksForRecord = (typed: string, named = false): boolean => {
  if (isQuestion(typed, named)) return false;
  const { text } = asked(typed);
  if (JA.test(text)) return !TROUBLE_JA.test(text) && MAKES_JA.test(text.replaceAll(' ', ''));
  if (inTrouble(text)) return false;
  const rest = `${text} `.replace(LEAD, '');
  return MAKES.test(rest) || NEW_FIRST.test(rest) || MAKES_LAST.test(text);
};

// ---- what is shown ----

export type InApp = {
  readonly result: AskResult;
  readonly site?: PublicResult;
  /** Only `site` is shown: to a question, "New record" is no answer, not even as a button. */
  readonly siteOnly?: boolean;
};

const MAKING: readonly AskAction[] = ['record', 'clones', 'offspring', 'cross', 'backup'];

/** The button whose own words were typed, in the language on screen: it does what the button does. */
export const typedButton = (typed: string, label: (a: AskAction) => string): AskAction | undefined => {
  const text = fold(typed);
  return text ? ASK_ACTIONS.find((a) => fold(label(a)) === text) : undefined;
};

/** "Not sure", with the closest things Ask can do that start nothing. */
const unsure = (typed: string): AskResult => {
  const closest = [...closestActions(normalize(typed).trim()), 'search' as const, 'explain' as const, 'due' as const];
  return { type: 'miss', closest: [...new Set(closest)].filter((a) => !MAKING.includes(a)).slice(0, 3) };
};

/** What the app's Ask shows for `typed`, given what Shortcuts (or the model) read. */
export const inApp = (typed: string, read: AskResult): InApp => {
  const named = read.type === 'draft' && !!read.draft.parents?.length;
  const question = isQuestion(typed, named);
  const text = fold(typed);
  const starts = read.type === 'draft' || read.type === 'go';
  const record = read.type === 'draft' && read.draft.preset === 'record';
  const clones = read.type === 'draft' && read.draft.preset === 'clones' && !/\d/.test(text);
  // Trouble with a count and a job beside it is still a job: "lost 2, cut 4 more".
  const job = named || (read.type === 'draft' && /\d/.test(text) && DOES.test(` ${text} `));
  const told = (inTrouble(text) && !job) || ((record || clones) && !named && tells(typed, text));
  if (starts && !question && !told && (!record || asksForRecord(typed, named))) return { result: read };

  const site = publicAnswer(typed);
  // "Lege einen Datensatz an": a request in words Shortcuts doesn't have.
  if (read.type === 'miss' && site.kind === 'answer' && site.id === 'start.2' && asksForRecord(typed))
    return { result: chipResult('record', { records: [], kinds: [] }) };
  // A word it has a meaning for stays a word explained: "what does dating mean".
  const explained = read.type === 'explain' && !!read.topic && site.kind === 'answer' && site.id === 'check.2';
  if (site.kind === 'answer' && !explained) return { result: read, site, siteOnly: true };
  // A name, a kind, "another plant": nothing says it isn't a request.
  if (record && !question && !told) return { result: read };

  const opens = read.type === 'draft' || (read.type === 'go' && read.action === 'backup');
  const result = opens || (read.type === 'miss' && (question || told)) ? unsure(typed) : read;
  const unanswered = result.type === 'miss' || (result.type === 'explain' && !result.topic);
  return unanswered && site.kind !== 'none' ? { result, site, siteOnly: question || told } : { result };
};
