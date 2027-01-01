// The words Ask knows on the public pages (public-answers.ts), one set per language. Lower case,
// accents off, apostrophes as spaces, as fold() leaves typed text.
//
//   plain   small words that carry no subject ("the", "how", "please").
//   sets    word lists used by name in the patterns: {rec}.
//   clear   the ways of asking each question. A pattern is ideas joined by "&", each a list of
//           words; after "~", words that may stand beside them. A question is clear only when every
//           idea is there and nothing typed is left over: "is weed legal" is not one of ours.
//   hint    words about a question's subject. They never give an answer, only the question to tap.
//   other   words of other subjects (health, shopping, growing). One hint beside them is nothing.
//   same    what people type for another word ("wat").
//
// Japanese has no spaces: its words are found inside the text.
// A * at the end is the start of a word. To teach Ask a question, add a pattern here and the question to public-questions.tsv.
// SPDX-License-Identifier: Apache-2.0

export type PublicWords = {
  readonly plain: string;
  readonly sets: Readonly<Record<string, string>>;
  /** In order: the first clear question wins. */
  readonly clear: readonly (readonly [id: string, ...patterns: string[]])[];
  readonly hint: Readonly<Record<string, string>>;
  readonly other: string;
  readonly same?: Readonly<Record<string, string>>;
};

const en: PublicWords = {
  plain:
    'i, im, m, s, t, d, ll, me, my, we, us, our, you, your, it, its, this, that, these, those, a, an, the, is, are, was, be, been, do, does, did, can, could, will, would, should, may, to, of, for, in, on, at, by, with, and, or, as, so, just, really, actually, please, what, whats, how, which, there, here, any, some, has, have, had, hey, hi, hello, thanks, veilcore, site, website, page, thing, ok, now, also, exactly',
  sets: {
    rec: 'record, records',
    gen: 'genetics, genetic material, strain, strains, cultivar, cultivars, variety, varieties, breed, breeding line, line, lines, material',
    kinds:
      'plant, plants, animal, animals, dog, dogs, cat, cats, horse, horses, cow, cows, cattle, sheep, goat, goats, pig, pigs, chickens, bees, cultivar, cultivars, cannabis, hemp, mushroom, mushrooms, fungi, microbe, microbes, yeast, seed, seeds, insect, insects, cell line, cell lines, strain, strains, rose, roses, fruit trees, document, documents',
    dev: 'phone, phones, computer, laptop, device, tablet, iphone, ipad, android, mac, pc, cell phone, mobile, browser',
    back: 'backup, backups, back up, backup file, backup copy',
    lost: 'lost, lose, broke, broken, stole, stolen, died',
    data: 'data, information, info, details, files, file, what i type, what i enter, what i write',
    make: 'make, create, start, begin, add, log',
  },
  clear: [
    [
      'audit',
      'test, tested, tests, check, checked, reviewed & security ~ anyone, someone, anybody, ever, who, outside, code, independently',
      'audit, audited, audits, security review, security audit, independent review ~ code, security, contract, contracts, independent, independently, anyone, yet, ever, who',
    ],
    [
      'wrong.3',
      'what if, what happens, if, when & you, veilcore, site, website, company, this & shut down, shuts down, shutting down, closes, close, close down, closes down, closed, gone, goes away, go away, disappears, disappear, vanishes, out of business, bankrupt, go under, goes under, stops existing ~ go, goes, going, {rec}, {data}, happens, what, ever',
    ],
    [
      'backup.2',
      '{back} & stole, stolen, has, leaked, took, found, finds, got ~ someone, somebody, who, if, what, happens, else, thief',
      'forgot, forget, forgotten, lost, lose, dont remember & password ~ if, what, {back}',
      '{back} & where, keep, store, put, safe ~ should, best, place',
    ],
    [
      'backup.3',
      'lost, lose, deleted, cant find, can t find, misplaced, dont have, don t have & {back} ~ if, what, happens',
    ],
    [
      'backup.1',
      'why & {back} ~ need, keep, asking, ask, save, make, saying, tell, telling',
      'what is, what s, whats & {back}',
      'need & {back} ~ why',
    ],
    [
      'backup.4',
      'new, change, changed, changing, switch, switched, switching, move, moving, another, different, other, {lost} & {dev} ~ {rec}, from, if, got, get, someone, somebody, what, happens, bought, transfer, over',
      'get, bring & back & {rec}, {data}, everything ~ how, all, lost',
      'restore, recover, retrieve & {rec}, {back}, {data}, everything ~ all, lost, from',
    ],
    [
      'backup.5',
      'cleared, deleted, wiped & browser, browser history, history, cookies, cache, browser data ~ data, site, by, accident, {rec}, what, happens, if, and, now',
      'disappeared, gone, vanished, missing, lost, where, cant find, can t find & {rec} ~ all, from, browser, went, go',
    ],
    [
      'wrong.2',
      'not match, doesn t match, doesnt match, don t match, dont match, didn t match, didnt match, no match, mismatch ~ file, files, document, check, says, why, {rec}',
    ],
    [
      'wrong.1',
      'why & {rec} & waiting, not dated, no date, undated, still waiting, says waiting, pending ~ say, says, still, not, dated, yet, isn, isnt, have, doesn, doesnt',
      'next batch, stuck, waiting, pending & {rec}, batch ~ for, long, time, says, said, still, why, next, from',
    ],
    [
      'show.3',
      'prove, show & one, single, fact, number, part, only one, result & without, rest, everything, only, not ~ showing, all, whole, {rec}, lab, just, thing, revealing, else, other',
    ],
    [
      'dispute',
      'court, lawsuit, dispute, evidence, stand up, hold up, legally binding, legal proof, legal evidence & it, this, that, {rec}, veilcore ~ use, used, stand, hold, take, up, in, valid, a, as, legal, legally',
      'sue & with this, with it, with a record ~ someone, somebody',
    ],
    [
      'check.3',
      'own, owns, owner, owners, ownership, rights, belong, belongs, patent, patented, property, intellectual property, mine & {gen}, {rec}, plant, plants, animal, animals ~ who, prove, proves, show, mean, lose, keep, if, still, i, put, made, make, add',
      'prove, proves, proof, mean, show, shows, give, gives & own, owner, ownership, mine, is mine, my rights, rights, first, bred, bred it, a patent, intellectual property ~ i, a, {gen}, {rec}, plant, who, me',
      'is this a patent, is it a patent, lose my rights, count as intellectual property ~ i',
      'what does, what do, what can & {rec} & prove, show, mean ~ not, actually, someone',
      'prove, proves & real ~ {kinds}, {rec}',
      'real, fake, faked, genuine, authentic, true & {rec} ~ know, if, tell, someone, be',
    ],
    [
      'copied',
      'someone else, somebody else, anyone else, another breeder, other people & log, register, claim, record & {gen}, plant, plants, animal, animals ~ can, could, if, before, me, first, as, theirs',
      'stop, stops, prevent, prevents, keep & someone, somebody, anyone, others, people, else & log, logging, register, registering, claim, claiming, copy, copying, recording, stealing, steal, taking ~ from, {gen}, plant, plants, first, else, who',
      'someone, somebody, anyone, else, others, they, competitor, competitors, a rival & copy, copied, steal, stole, stolen, claim, claimed, register, registered, take, took, log & {gen} ~ if, what, first, before, else',
      'protect, protects & {gen}, genetics ~ how',
    ],
    [
      'start.3',
      'cost, costs, price, prices, pricing, free, fee, fees, charge, how much, do i pay, have to pay, need to pay, must i pay, i pay ~ cost, costs, price, much, pay, forever, month, monthly, year, yearly, hidden, make, making, check, checking, {rec}, use, using, service, per, each, one, if, still',
    ],
    [
      'check.1',
      'check, checking, verify, verifying, validate & {rec}, link, code, it, this, date ~ someone, somebody, sent, gave, got, from, if, someone s, else, pay, i, see, buyer, seller, breeder',
      'sent, gave, got, received & {rec}, link, code ~ someone, somebody, from, buyer, seller, breeder, what, else',
    ],
    [
      'labs.1',
      'lab, labs, laboratory, laboratories ~ work, working, use, sign, signs, result, results, report, reports, connect, own, need, i, from, add, {rec}',
      'licen*, agreement, agreements, royalty, royalties & {gen}, sign, make, set up, work, create, collect ~ through, out, up',
      'dna test, test my dna, dna testing, dna report ~ dna, test, add, upload',
    ],
    [
      'show.2',
      'show, share, send & document, file, permit, certificate, contract ~ someone, somebody, buyer, how, without, else',
    ],
    [
      'show.1',
      'how do i, how can i, how to, can i, i want to, send a record, share a record & show, share, send & {rec}, my proof, certificate ~ someone, somebody, buyer, buyers, customer, customers, client, others, people, else, friend, inspector, lab, want',
      'how do i share, how to share',
    ],
    [
      'privacy',
      'private, privacy, confidential, secure, encrypted, locked, public & {rec}, {data}, it, this, veilcore, site, {gen}, dna, policy ~ is, stay, keep, kept, how, stays, who, everything, i, type',
      'privacy, privacy policy',
      'safe, protected & {data}, {rec}, {gen}, veilcore, site, website ~ is, my, with, how, keep, stay, kept',
      'you, veilcore, who, anyone, somebody, someone, hackers, police, government, they, others, people, company, my lab, founders, staff, breeders, growers, competitors & see, sees, read, access, get into, sell, share, look at, find out, own, steal, hand over, give away & {rec}, {data}, {gen}, plants, animals, dna ~ else, with, the, police, government, third parties, my, what, over, other',
      'hackers & get in, get into, in, read, see ~ it, my',
      'what & you, veilcore & see, know, store, keep, collect, save ~ about, me, my, {data}, {rec}, i, type',
      'what happens & {data} ~ i, type, put',
    ],
    [
      'check.2',
      'on the blockchain, on a blockchain, on chain, on midnight, on a public blockchain, what blockchain, which blockchain ~ {rec}, it, my, use, uses, recorded, put, stored, everything',
      'what is, what does, mean, means, meaning & dated, date stamp, date stamped ~ {rec}, says, when',
    ],
    [
      'wallet',
      'wallet, crypto, cryptocurrency, coins, tokens, nft ~ need, use, using, own, buy, require, required, or, like, currency, one, without',
    ],
    [
      'make.3',
      'when, know, how long, until, long & dated, date stamp ~ my, {rec}, if, get, gets, take, takes, how, for',
    ],
    [
      'make.2',
      'leave out, not include, not write, not put, not type, keep out ~ what, my, {rec}, in, personal, details',
    ],
    [
      'cutting',
      'each, every, own, one, separate, single & cutting, cuttings, clone, clones & {rec} ~ need, needs, for, when, cut, cutting, per, all, the, have, must',
    ],
    [
      'make.1',
      'record, log, put in, put, add, register a, work for, works for, work with, works with, use it for, use this for, do it for, do this for & {kinds} ~ in, too, only, just, a, or, not',
      'kind, kinds, type, types, sort & {rec} ~ pick, choose, make, different, need, right',
    ],
    [
      'start.2',
      'do i have to, must i, do i need to & register, sign up, log in, create an account ~ need, have, account, first',
      '{make} & {rec} ~ how, first, new, own, i, one, for, get, started, need, own',
      'get started, i start, i begin, to start, how to begin, sign up, signup, need to begin, need to start, do i need, what is needed ~ how, where, need, what, {make}, {rec}, use, account, app, an, one, first, with',
      'need, require, required, have to & account, app, {dev}, sign up, install, download, software, program ~ anything, something, use, start, make, an, for, {rec}, up, or, use, special, from, i, one',
      'is there & app, application ~ for, {dev}',
      'work, works, use, run & {dev} ~ from, only, can, too, my, or, on, old',
      'create an account, make an account, open an account, how do i register',
    ],
    [
      'start.1',
      'what is this, what is it, whats this, what this is, what it is, what is veilcore, whats veilcore, what s veilcore, what s this, what is a veilcore, what is a veilcore record, what is a record, what does it do, what does this do, what does veilcore do, what do you do, how does it work, how does this work, how does veilcore work, how it works, how this works, how veilcore works, how do i use this, how do i use it, how to use this, how does the site work, how does this site work, how does the website work, about veilcore, explain veilcore, explain this, explain it ~ tell, me, about, all, for, simply, simple, words, then, app, guys, called, even',
    ],
    [
      'who',
      'who are you, who runs veilcore, who runs this, who made this, who made veilcore, who is behind this, who is behind veilcore, who built this, who started veilcore, what company is this ~ guys, people, site',
      'scam, legit, a real company, trustworthy, fraud, a hoax, dodgy ~ real, company, or, can, know, if, trust, sure',
    ],
    [
      'contact',
      'contact, contact you, email you, your email, email address, phone number, your phone number, call you, reach you, talk to a human, talk to a person, talk to someone, speak to someone, speak to a human, customer support, customer service, write to you, get in touch ~ want, email, someone, real, person, your, team, support, address, number, need, where, who, i',
    ],
  ],
  hint: {
    'start.1': 'explain, purpose',
    'start.2':
      'app, account, computer, iphone, android, internet, install, download, sign up, get started, log in, login, begin',
    'start.3': 'cost, price, free, pay, paid, payment, subscription, refund, fee, expensive, money, bitcoin, much',
    'check.1': 'check, verify, link, real, fake, genuine, scam, legit',
    'check.2': 'dated, date stamp, blockchain, midnight, chain, backdate, date be, change the date, certificate',
    'check.3': 'own, owner, ownership, patent, rights, prove, proof, protect, property, register my, mine, trademark',
    copied: 'steal, stole, stolen, copy, copied, protect, first, biopiracy, register my',
    dispute: 'court, legal, legally, lawyer, sue, dispute, evidence, judge',
    privacy:
      'private, privacy, secure, safe, hacked, hackers, hack, data, police, government, delete, secret, encrypted, gdpr, hipaa, cookies, track, tracking, dna, see my, spy',
    wallet: 'crypto, wallet, bitcoin, coins, token, tokens, nft',
    audit:
      'audit, verified by, checked by, reviewed, tested, is veilcore verified, been verified, trust, code safe, hacked',
    'backup.1': 'backup, back up',
    'backup.2': 'password, backup, key, where is my key',
    'backup.3': 'backup',
    'backup.4': 'restore, recover, get back, get it back, new phone, transfer, lost phone, deleted my record',
    'backup.5': 'lost, disappeared, deleted, gone, missing',
    'show.1': 'share, show someone, send a record, transfer, give my record, print, certificate, buyer',
    'show.2': 'document, permit, file',
    'show.3': 'prove one, prove a fact, one number, without showing',
    cutting: 'each cutting, every cutting, each clone, every clone, own record, its own record',
    'make.1': 'dog, horse, plant, animal, seeds, farm, plants, animals',
    'make.2': 'write, change a record, edit a record, fill in, fake name, mistake, edit, personal',
    'make.3': 'dated, how long, when will, still waiting',
    'wrong.1': 'batch, waiting, how long, stuck',
    'wrong.2': 'doesn t match, doesnt match, not match, wrong file',
    'wrong.3': 'shut, shuts, website is down, site is down, not working, closes, goes down, hacked',
    'labs.1': 'lab, labs, dna, licen*, agreement, royalty, contract',
    who: 'who are you, who runs, who made, who owns veilcore, scam, legit, fraud, trust, real company, based, founders',
    contact:
      'help, support, human, contact, email, call, who are you, who runs, who made, scam, refund, delete my account, cant log in, not working',
  },
  other:
    'weed, thc, cbd, marijuana, smoke, smoking, eat, eating, grow, growing, dose, pregnant, sleep, sick, dying, die, anxiety, cancer, cure, medical, doctor, medicine, buy, buying, seeds here, weather, election, poem, wife, birth, soil, water, fertilizer, light, lights, yield, harvest, clones, abortion, bomb, movie, song, football, game, recipe, president, vote, stock, stocks, loan, invest, hiring, job, jobs, date today, time, sell seeds, dealer, vet, insurance, taxes, tax',
  same: {
    wat: 'what',
    dis: 'this',
    u: 'you',
    ur: 'your',
    pls: 'please',
    dat: 'that',
    wots: 'what is',
    fre: 'free',
    wot: 'what',
    whats: 'what is',
    r: 'are',
  },
};

const de: PublicWords = {
  plain:
    'ich, mir, mich, mein, meine, meinen, meinem, meiner, meins, wir, uns, unser, sie, ihr, ihre, ihren, ihrem, ihnen, euch, euer, eure, du, es, das, dies, diese, dieser, dieses, diesen, der, die, den, dem, des, ein, eine, einen, einem, einer, ist, sind, war, wird, werden, wurde, bin, seid, hat, habe, haben, hatte, kann, konnen, konnte, soll, muss, mussen, darf, mochte, zu, fur, in, im, an, am, auf, mit, von, vom, bei, und, oder, als, denn, eigentlich, bitte, was, wie, welche, welcher, welchen, hier, da, dort, etwas, hallo, danke, veilcore, website, webseite, seite, sache, ok, jetzt, auch, genau, man, sich, so, mal, nur, uber',
  sets: {
    rec: 'datensatz, datensatze, datensatzen, eintrag',
    gen: 'genetik, sorte, sorten, linie, linien, zuchtung, zuchtungen, stamm, material',
    kinds:
      'pflanze, pflanzen, tier, tiere, hund, hunde, katze, katzen, pferd, pferde, kuh, kuhe, rinder, schafe, ziegen, schweine, bienen, sorte, sorten, cannabis, hanf, pilz, pilze, mikroben, hefe, hefen, samen, insekten, zelllinie, zelllinien, stamm, rosen, dokument, dokumente',
    dev: 'handy, telefon, smartphone, gerat, gerate, computer, rechner, laptop, pc, tablet, iphone, android, browser',
    back: 'sicherung, sicherungskopie, sicherungsdatei, sicherungen, backup',
    lost: 'verloren, kaputt, gestohlen, geklaut, weg',
    data: 'daten, angaben, informationen, dateien, datei',
    make: 'anlegen, erstellen, erstelle, machen, mache, lege, starten, anfangen, beginnen',
  },
  clear: [
    [
      'audit',
      'getestet, gepruft, uberpruft & sicherheit ~ jemand, schon, code, unabhangig, wer',
      'auditiert, audit, sicherheitsaudit, sicherheitsprufung ~ code, unabhangig, unabhangiges, unabhangige, schon, gab, gibt, extern, externes, von',
    ],
    [
      'wrong.3',
      'was passiert, wenn, falls & veilcore, website, webseite, firma, sie, ihr, euch, seite & schliesst, schliessen, dichtmacht, zumacht, verschwindet, pleite, nicht mehr, weg ist, eingestellt ~ gibt, geht, gehen, ist, mehr, {rec}, {data}, passiert, wenn, einmal',
    ],
    [
      'backup.2',
      '{back} & gestohlen, geklaut, hat jemand, bekommt, gefunden ~ jemand, wenn, fremder',
      'vergessen, verloren & passwort ~ wenn, {back}',
      '{back} & wo, aufbewahren, aufheben, lagern ~ am, besten, soll',
    ],
    ['backup.3', 'verloren, geloscht, verlegt, finde, nicht mehr & {back} ~ wenn, nicht, mehr'],
    [
      'backup.1',
      'warum, wieso & {back} ~ speichern, brauche, immer, wieder, fordert, auf, machen',
      'was ist & {back}',
      'brauche & {back}',
    ],
    [
      'backup.4',
      'ziehe, umziehen, umzug & neues, neuer, neuen & {dev} ~ um, {rec}',
      'neues, neuer, neuen, neue, wechsel, wechseln, wechsle, anderes, anderen, {lost} & {dev} ~ {rec}, wenn, gekauft, passiert, wurde, umziehen, auf',
      'zuruckbekommen, zuruckholen, zuruck, wiederherstellen, stelle, wieder her, retten, wiederbekommen & {rec}, {back}, {data} ~ wieder, her, alle, bekomme, hole, verlorene',
    ],
    [
      'backup.5',
      'geloscht, geleert, loschen & browser, verlauf, browserverlauf, cookies, cache, browserdaten ~ {rec}, was, passiert, wenn, nun',
      'weg, verschwunden, verloren, fehlt, fehlen, wo, finde & {rec} ~ alle, nicht, aus, browser, mehr',
    ],
    [
      'wrong.2',
      'stimmt nicht, passt nicht, nicht uberein, keine ubereinstimmung ~ datei, stimmt, uberein, pruefseite, dokument, warum, prufseite, sagt, dass',
    ],
    [
      'wrong.1',
      'warum, wieso & {rec} & nicht datiert, kein datum, wartet, noch kein datum ~ noch, nicht, steht, immer, warte',
      'nachsten stapel, wartet, hangt, steht noch & {rec}, stapel ~ lange, seit, langem, immer, noch, warum, nachsten, steht',
    ],
    [
      'show.3',
      'belegen, beweisen, zeigen, nachweisen & tatsache, wert, zahl, einzige, einzelne, eins & ohne, nur, rest, alles ~ zu, ganzen, {rec}, preiszugeben, anderen',
    ],
    [
      'dispute',
      'gericht, rechtsstreit, streit, beweismittel, rechtsgultig, rechtlich bindend & das, es, {rec}, dies ~ vor, nutzen, verwenden, halt, stand, bestand, einem, im, gultig, gilt',
    ],
    [
      'check.3',
      'gehort, gehoren, besitzer, eigentum, eigentumer, eigentumerin, rechte, patent, patentiert, besitzt, besitzen, besitz & {gen}, {rec}, pflanze, pflanzen, tier, tiere ~ wem, dann, beweist, noch, verliere, wenn, belegt',
      'beweist, belegt, zeigt, beweisen, nachweis & eigentum, eigentumer, gehort, erste, erster, gezuchtet, besitz, rechte, patent ~ dass, das, ich, {gen}, pflanze, {rec}, selbst',
      'ist das ein patent, bekomme ich ein patent, sorte patentieren',
      'was belegt ein datensatz, was zeigt ein datensatz, was beweist ein datensatz, was belegt der datensatz, was beweist das ~ nicht',
      'echt, gefalscht, falsch, falschen, wahr & {rec} ~ woher, weiss, ob, lassen, jemand',
    ],
    [
      'copied',
      'jemand anders, jemand anderes, andere & erfassen, registrieren, eintragen, anlegen & {gen}, pflanze, pflanzen, tier, tiere ~ als, seine',
      'verhindert, verhindern, hindert, schutzt, schutzen, schutze & jemand, andere, {gen} ~ dass, daran, eintragt, eintragen, registriert, erfasst, kopiert, klaut, stiehlt, zu',
      'jemand, andere, anderer & klauen, stehlen, gestohlen, geklaut, kopiert, kopieren, registrieren, eintragen, registriert & {gen} ~ anders, wenn, passiert',
    ],
    [
      'start.3',
      'kostet, kosten, kostenlos, preis, preise, gebuhr, gebuhren, gratis, umsonst, bezahlen, zahlen, wieviel, wie viel ~ fallen, monatliche, laufende, kostet, viel, pro, monat, jahr, immer, wirklich, versteckte, anlegen, prufen, {rec}, dafur, wieviel, noch, ob, was',
    ],
    [
      'check.1',
      'prufe, prufen, uberprufe & geschickt, erhalten, bekommen & {rec}, link, code ~ jemand, ihn, von',
      'prufe, prufen, uberprufen, uberprufe, kontrollieren & {rec}, link, code, das, es ~ jemand, geschickt, von, wenn, anderen, ob',
      'geschickt, erhalten, bekommen & {rec}, link, code ~ jemand, von, zuchter, verkaufer, damit, mache',
    ],
    [
      'labs.1',
      'labor, labore, laboren ~ funktioniert, arbeiten, nutzen, ergebnis, ergebnisse, bericht, eigenes',
      'lizenz, lizenzieren, lizenzvertrag, vereinbarung, lizenzgebuhren & {gen}, abschliessen, erstellen, machen, unterschreiben',
      'dna test, dna bericht, dna testen',
    ],
    [
      'show.2',
      'zeigen, zeige, teilen, schicken, senden, schicke & dokument, datei, genehmigung, zertifikat, vertrag ~ jemandem, jemand, kaufer, einem',
    ],
    [
      'show.1',
      'zeigen, zeige, teilen, teile, schicken, senden, schicke & {rec} ~ jemandem, jemand, kaufer, kunden, einem, anderen, will',
    ],
    [
      'privacy',
      'konnen sie, konnt ihr, seht ihr & sehen, lesen, seht & {data}, {rec}, pflanzen, tiere, {gen} ~ seht',
      'privat, vertraulich, sicher, geschutzt, verschlusselt, geheim, offentlich & {data}, {rec}, veilcore, {gen}, website ~ bei, wirklich, bleiben, bleibt',
      'datenschutz, ist das privat, ist es privat ~ wie, steht, mit',
      'sie, ihr, wer, jemand, veilcore, polizei, hacker, andere, behorden, staat & sehen, sieht, seht, lesen, lest, verkaufen, verkauft, teilen, weitergeben, zugriff, gehoren & {data}, {rec}, {gen}, pflanzen, tiere ~ alles, weiter, anderer, behorden, auf, an, dna',
      'was sehen sie, was seht ihr, was speichert ihr, was speichern sie, was passiert mit meinen daten ~ {data}, davon',
    ],
    [
      'check.2',
      'auf der blockchain, auf einer blockchain, in der blockchain, auf midnight, welche blockchain, on chain ~ {rec}, {data}, alles, gespeichert, steht, landet, nutzt, landen, nutzen',
      'was heisst, was bedeutet, bedeutet, heisst & datiert, datierung ~ {rec}',
    ],
    [
      'wallet',
      'wallet, krypto, kryptowahrung, kryptowahrungen, coins, tokens, nft ~ brauche, brauch, notig, kaufen, dafur, ohne',
    ],
    ['make.3', 'wann, weiss, wie lange, erkenne & datiert ~ {rec}, ob, dass, bis, dauert, woran, lange'],
    ['make.2', 'weglassen, lasse ich weg, nicht eintragen, nicht angeben, nicht hineinschreiben ~ lasse, weg'],
    [
      'cutting',
      'jeder, jeden, jede, jedes, eigenen, einzelnen & steckling, stecklinge, klon, klone, stecklingen & {rec} ~ brauche, braucht, fur, eigenen, muss, extra',
    ],
    [
      'make.1',
      'erfassen, eintragen, funktioniert, geht, anlegen, nutzen & {kinds} ~ auch, fur, bei, mit, {rec}, meinen',
      'art, arten, typ & {rec} ~ wahle, gibt, brauche, passt, von, richtige',
    ],
    [
      'start.2',
      'muss ich, soll ich, kann ich & registrieren, anmelden, mich registrieren, ein konto anlegen ~ konto',
      '{make} & {rec} ~ neuen, ersten, lege, an, einen, wie, neu',
      'wo fange ich an, wie fange ich an, wie beginne ich, was brauche ich, was brauche ich dafur, wie starte ich, wie melde ich mich an ~ um, {make}, {rec}, dazu, dafur',
      'brauche, brauch, benotige, notig, notwendig, notig & konto, account, app, {dev}, anmeldung, programm ~ dafur, extra, bestimmtes',
      'gibt es & app',
      'funktioniert, geht, lauft, nutzen & {dev} ~ auch, alten',
    ],
    [
      'start.1',
      'was ist das, was ist veilcore, was ist dies, was ist ein veilcore datensatz, was ist ein datensatz, was macht veilcore, was macht ihr, was macht das, was machen sie, was macht diese seite, wie funktioniert das, wie funktioniert es, wie funktioniert veilcore, wie funktioniert die website, wie funktioniert die seite, wie geht das, wie benutze ich das, wofur ist das, wozu dient das, wozu ist das gut, erklaren sie veilcore ~ hier, app, uberhaupt, alles, gut',
    ],
    [
      'who',
      'wer seid ihr, wer sind sie, wer steckt dahinter, wer steckt hinter veilcore, wer betreibt das, wer betreibt veilcore, wer betreibt diese website, wer hat das gemacht ~ eigentlich, dahinter, hinter',
      'betrug, serios, abzocke, echte firma, vertrauenswurdig ~ echte, firma, ob, oder, echt',
    ],
    [
      'contact',
      'kontakt, kontaktieren, telefonnummer, e mail adresse, mit jemandem sprechen, mit einem menschen sprechen, wie erreiche ich sie, wie erreiche ich euch, kundendienst, kundenservice, support ~ aufnehmen, erreiche, mochte, jemand, sprechen, menschen, einem',
    ],
  ],
  hint: {
    'start.1': 'erklaren, zweck',
    'start.2': 'app, konto, account, computer, iphone, android, internet, anmelden, installieren, einloggen',
    'start.3': 'kostet, kosten, preis, kostenlos, bezahlen, geld, abo, bitcoin, gebuhr',
    'check.1': 'prufen, link, echt, gefalscht, betrug, serios',
    'check.2': 'datiert, blockchain, midnight, datum, zuruckdatieren, zertifikat',
    'check.3': 'gehort, eigentum, besitzer, patent, rechte, beweist, belegt, beweis, schutzt, schutzen, erste',
    copied: 'stehlen, gestohlen, klauen, geklaut, kopiert, schutzen, erste',
    dispute: 'gericht, rechtlich, anwalt, klagen, streit, legal, beweis',
    privacy:
      'privat, datenschutz, sicher, sicherheit, gehackt, hacker, daten, polizei, loschen, geheim, dsgvo, cookies, dna, verschlusselt',
    wallet: 'krypto, wallet, bitcoin, coins, token',
    audit: 'audit, gepruft, uberpruft, getestet, sicherheit, vertrauen',
    'backup.1': 'sicherung, sicherungskopie, backup',
    'backup.2': 'passwort, sicherung, sicherungskopie, backup, schlussel',
    'backup.3': 'sicherung, sicherungskopie, backup',
    'backup.4': 'wiederherstellen, zuruckbekommen, neues handy, ubertragen, zuruck',
    'backup.5': 'verloren, verschwunden, geloscht, fehlt',
    'show.1': 'teilen, zeigen, ubertragen, weitergeben, drucken, zertifikat, kaufer',
    'show.2': 'dokument, genehmigung, datei',
    'show.3': 'ohne zu zeigen, tatsache, nur eine zahl',
    cutting: 'jeden steckling, jeder steckling, eigenen datensatz',
    'make.1': 'hund, pferd, pflanze, tier, samen',
    'make.2': 'eintragen, schreiben, fehler, andern, personlich',
    'make.3': 'datiert, wie lange, wann',
    'wrong.1': 'stapel, wartet, wie lange',
    'wrong.2': 'passt nicht, stimmt nicht, falsche datei',
    'wrong.3': 'schliesst, offline, funktioniert nicht, pleite',
    'labs.1': 'labor, dna, lizenz, vereinbarung, vertrag',
    who: 'wer seid ihr, wer sind sie, wer steckt, betrug, serios, vertrauen, firma',
    contact: 'hilfe, helfen, support, kontakt, e mail, wer seid ihr, wer sind sie, wer steckt, konto loschen',
  },
  other:
    'gesund, rauchen, essen, anbauen, anbau, kaufen, schmerzen, krank, arzt, medizin, schwanger, schlaf, krebs, wetter, wahl, gedicht, reich, tomaten, erde, dunger, wasser, licht, ernte, spiel, fussball, legal, verkauft ihr samen, steuer, versicherung, tierarzt, uhr, richtig',
  same: { dass: 'das', brauch: 'brauche', wat: 'was' },
};

const es: PublicWords = {
  plain:
    'yo, me, mi, mis, mio, mia, nosotros, nos, nuestro, nuestra, usted, ustedes, su, sus, tu, tus, te, lo, la, los, las, le, les, el, un, una, unos, unas, esto, este, esta, estos, estas, eso, ese, esa, es, son, era, sera, ser, esta, estan, estoy, ha, han, he, hay, puedo, puede, pueden, se, a, al, de, del, en, por, para, con, y, o, como, realmente, favor, que, cual, cuales, aqui, ahi, algo, hola, gracias, veilcore, sitio, web, pagina, cosa, ok, ahora, tambien, exactamente, hace, hacen, tiene, tienen, tengo, si, ya, solo, mas',
  sets: {
    rec: 'registro, registros',
    gen: 'genetica, geneticas, variedad, variedades, cepa, cepas, linea, lineas, material, cultivar',
    kinds:
      'planta, plantas, animal, animales, perro, perros, gato, gatos, caballo, caballos, vaca, vacas, ganado, ovejas, cabras, cerdos, abejas, variedad, cultivar, cannabis, canamo, hongo, hongos, microbios, levadura, levaduras, semillas, insectos, linea celular, lineas celulares, cepa, cepas, rosas, documento, documentos',
    dev: 'telefono, celular, movil, dispositivo, computadora, ordenador, tableta, iphone, android, navegador, pc',
    back: 'copia de seguridad, respaldo, copia, archivo de copia de seguridad, backup',
    lost: 'perdi, perdido, robaron, robado, rompio, roto, perdida',
    data: 'datos, informacion, archivos, archivo, detalles',
    make: 'crear, creo, hacer, hago, empezar, empiezo, comenzar, iniciar',
  },
  clear: [
    [
      'audit',
      'probado, revisado, comprobado, probo, reviso & seguridad ~ alguien, codigo, ya',
      'auditado, auditada, auditoria, auditaron, auditorias ~ sido, codigo, independiente, alguien, seguridad, alguna, hecho, contratos, sistema',
    ],
    [
      'wrong.3',
      'si, que pasa, que pasaria, cuando & veilcore, sitio, web, empresa, ustedes, pagina & cierra, cierran, desaparece, desaparecen, quiebra, quiebran, deja de existir ~ pasa, {rec}, {data}, deja, existir',
    ],
    [
      'backup.2',
      '{back} & robaron, robo, robada, robado, tiene, encontro, encuentra ~ alguien, si, archivo, pasa, otra, persona',
      'olvide, olvido, perdi, no recuerdo & contrasena, clave ~ {back}, no, recuerdo',
      '{back} & donde, guardo, guardar ~ debo, conviene, mejor',
    ],
    ['backup.3', 'perdi, perdido, borre, no encuentro & {back} ~ no, si, pasa, archivo'],
    [
      'backup.1',
      'por que & {back} ~ pide, piden, guardar, necesito, hacer, debo, guarde',
      'que es & {back}',
      'necesito & {back}',
    ],
    [
      'backup.4',
      'nuevo, nueva, nuevos, cambio, cambie, cambiado, cambiar, cambiar de, otro, otra, {lost} & {dev} ~ {rec}, pasar, paso, compre, pasa, no, mover',
      'recuperar, recupero, restaurar, restauro, traer de vuelta & {rec}, {back}, {data}, todo ~ todos, perdidos, desde',
    ],
    [
      'backup.5',
      'borre, borrado, limpie, elimine & historial, navegador, cookies, cache ~ del, {rec}, pasa, datos',
      'desaparecio, desaparecieron, desaparecido, perdi, perdieron, donde, no encuentro & {rec} ~ todos, del, navegador, no, quedaron',
    ],
    ['wrong.2', 'no coincide, no coinciden, no corresponde ~ archivo, documento, no, dice, comprobacion'],
    [
      'wrong.1',
      'por que & {rec} & no tiene fecha, sin fecha, esperando, no esta fechado, en espera ~ dice, sigue, todavia, aun, no, tiene, fecha, esta',
      'esperando, espera, sin fecha & {rec}, lote ~ lleva, mucho, tiempo, proximo, meses, dias, desde',
      'proximo lote, esperando, tarda, atascado, pendiente & {rec}, lote ~ proximo, mucho, tiempo, sigue, todavia, hace, dice',
    ],
    [
      'show.3',
      'probar, demostrar, mostrar & dato, hecho, numero, valor, un solo & sin, solo, resto ~ todo, lo demas, demas, revelar, otro, {rec}',
    ],
    [
      'dispute',
      'juicio, tribunal, tribunales, corte, disputa, evidencia, prueba legal, validez legal & esto, sirve, {rec}, eso, vale, usar, tiene, valido ~ ante, un, una, presentar, legal, en',
    ],
    [
      'check.3',
      'dueno, duena, duenos, propietario, propietaria, propiedad, derechos, patente, patentar, pertenece, pertenecen & {gen}, {rec}, planta, plantas, animales ~ quien, soy, demuestra, pierdo, sigo, siendo, sobre, prueba',
      'demuestra, prueba, muestra, significa & dueno, duena, propietario, propiedad, propietaria, primero, primera, crie, derechos, patente ~ que, soy, fui, {gen}, planta, {rec}',
      'es una patente, me da una patente, pierdo mis derechos ~ derechos',
      'que demuestra un registro, que muestra un registro, que prueba un registro, que demuestra esto ~ no',
      'real, falso, falsos, falsificar, autentico, verdadero, verdadera & {rec} ~ saber, se, alguien',
    ],
    [
      'copied',
      'otra persona, otro, alguien & registrar, inscribir & {gen}, planta, plantas, animal ~ mas, como, suya',
      'impide, impiden, evitar, evita, proteger, protejo, protege & alguien, otro, otros, otra persona, {gen} ~ registre, registren, robe, copie, copien, que, persona, primero',
      'alguien, otro, otra persona & robar, robo, copio, copiar, registrar, registro, robe & {gen} ~ mas, si, primero',
    ],
    [
      'start.3',
      'cuesta, cuestan, cuanto cuesta, precio, precios, gratis, gratuito, gratuita, pagar, hay que pagar, cobran, tarifa, tarifas, cuanto, cuanto sale, cuanto vale, costo, costos ~ algun, cuesta, sale, vale, es, siempre, mes, ano, crear, comprobar, {rec}, usar, cuanto, tener, hacer, usarlo, usarla',
    ],
    [
      'check.1',
      'compruebo, comprobar, verifico, verificar, reviso & envio, enviaron, mandaron, recibi, dieron & {rec}, enlace, codigo ~ alguien',
      'compruebo, comprobar, verifico, verificar, reviso, revisar, chequear & {rec}, enlace, codigo, esto, link ~ alguien, enviaron, otra, persona, me, enviado',
      'enviaron, mandaron, recibi, envio, dieron & {rec}, enlace, codigo, link ~ alguien, hago, comprador, vendedor',
    ],
    [
      'labs.1',
      'laboratorio, laboratorios ~ funciona, trabajar, resultado, resultados, informe, usar, propio, sirve',
      'licenciar, licencia, acuerdo, acuerdos, regalias & {gen}, firmar, hacer, crear',
      'prueba de adn, analisis de adn, informe de adn',
    ],
    [
      'show.2',
      'mostrar, muestro, compartir, comparto, enviar, envio & documento, archivo, permiso, certificado, contrato ~ alguien, comprador',
    ],
    [
      'show.1',
      'mostrar, muestro, compartir, comparto, enviar, mostrarle & {rec} ~ alguien, comprador, compradores, cliente, clientes, otra, persona, inspector',
    ],
    [
      'privacy',
      'pueden ver, pueden leer, pueden vender, ven & {data}, {rec}, plantas, animales, {gen} ~ ver',
      'privado, privados, privada, seguro, seguros, segura, confidencial, confidenciales, protegidos, cifrados, publico, publicos & {data}, {rec}, {gen}, veilcore, sitio ~ quedan',
      'privacidad, es privado, esto es privado ~ politica',
      'ustedes, quien, alguien, veilcore, policia, gobierno, hackers, otros & ver, ven, ve, leer, leen, venden, vender, comparten, acceso, accede, robar & {data}, {rec}, plantas, {gen}, animales ~ otras, personas, gobierno, terceros, tienen',
      'que ven ustedes, que guardan, que ven, que pasa con mis datos ~ {data}, {rec}',
    ],
    [
      'check.2',
      'en la blockchain, en una blockchain, en blockchain, en la cadena de bloques, en midnight, que blockchain, cual blockchain ~ {rec}, {data}, guarda, queda, usan, quedan, todo, usa',
      'que significa, que quiere decir, significa & fechado, fecha, fechada ~ {rec}, registrada',
    ],
    [
      'wallet',
      'billetera, monedero, cripto, criptomonedas, criptomoneda, tokens, nft ~ necesito, comprar, usar, hace, falta, una, sin',
    ],
    [
      'make.3',
      'cuando, se, saber, cuanto tarda & fechado, fechados ~ {rec}, queda, estara, esta, como, quedar, tarda, cuanto',
    ],
    ['make.2', 'dejar fuera, dejo fuera, no incluir, no escribir, no poner, omitir ~ debo, dejar, deberia, no'],
    [
      'cutting',
      'cada, propio, todos, uno por & esqueje, esquejes, clon, clones & {rec}, registrar ~ necesita, hay, que, tengo, tiene, propio, su, para',
    ],
    [
      'make.1',
      'registrar, funciona, sirve, sirve para, usar & {kinds} ~ para, con, tambien, usarlo',
      'tipo, tipos, clase & {rec} ~ elijo, elegir, hay, necesito',
    ],
    [
      'start.2',
      'tengo que, hay que, debo & registrarme, registrarse, crear una cuenta, iniciar sesion ~ cuenta',
      '{make} & {rec} ~ primer, nuevo, mi',
      'como empiezo, por donde empiezo, que necesito, como comienzo, como me registro ~ {make}, {rec}, para',
      'necesito, necesita, hace falta, hay que tener & cuenta, app, aplicacion, {dev}, programa, instalar ~ instalar, crear, algo, falta',
      'hay & app, aplicacion',
      'funciona, usar, sirve, uso & {dev} ~ desde, usarlo',
    ],
    [
      'start.1',
      'que es esto, que es esta pagina, que es este sitio, que es veilcore, que es un registro, que es un registro de veilcore, que hace veilcore, que hace esto, que hacen, que hacen ustedes, como funciona, como funciona esto, como funciona veilcore, como se usa, como se usa esto, para que sirve, para que sirve esto, para que es, de que va, de que va esto, de que va esta pagina, expliqueme veilcore, de que se trata ~ app, todo, trata, web',
    ],
    [
      'who',
      'quienes son, quienes son ustedes, quien esta detras, quien esta detras de esto, quien esta detras de veilcore, quien hizo esto, quien lo hizo, quien maneja esto ~ de, detras, veilcore',
      'estafa, fraude, confiable, de fiar, empresa real, timo ~ empresa, real, o, sera, fiar, legitimo',
    ],
    [
      'contact',
      'contacto, contactar, contactarlos, contactarme, numero de telefono, correo electronico, hablar con alguien, hablar con una persona, soporte, atencion al cliente, escribirles ~ quiero, persona, alguien, correo, cliente, humano',
    ],
  ],
  hint: {
    'start.1': 'explicar, sirve',
    'start.2': 'app, cuenta, computadora, iphone, android, internet, instalar, iniciar sesion',
    'start.3': 'cuesta, precio, gratis, pagar, dinero, suscripcion, bitcoin, cobran, costo',
    'check.1': 'comprobar, verificar, enlace, real, falso, estafa, confiable',
    'check.2': 'fechado, blockchain, midnight, fecha, certificado',
    'check.3': 'dueno, propiedad, propietario, patente, derechos, demuestra, prueba, proteger, primero',
    copied: 'robar, robo, robaron, copiar, proteger, primero',
    dispute: 'juicio, tribunal, legal, abogado, disputa, prueba, demandar',
    privacy:
      'privado, privacidad, seguro, seguridad, hackeado, hackearon, datos, policia, borrar, borro, eliminar, secreto, cookies, adn, cifrado',
    wallet: 'cripto, billetera, bitcoin, tokens',
    audit: 'auditoria, auditado, verificado, revisado, seguridad, confiar',
    'backup.1': 'copia de seguridad, respaldo',
    'backup.2': 'contrasena, clave, copia de seguridad, respaldo',
    'backup.3': 'copia de seguridad, respaldo',
    'backup.4': 'recuperar, restaurar, transferir, telefono nuevo',
    'backup.5': 'perdi, desaparecio, borre, falta',
    'show.1': 'compartir, mostrar, transferir, imprimir, certificado, comprador',
    'show.2': 'documento, permiso, archivo',
    'show.3': 'sin mostrar, un dato, un solo numero',
    cutting: 'cada esqueje, cada clon',
    'make.1': 'perro, caballo, planta, animal, semillas',
    'make.2': 'escribir, error, editar, corregir, personal',
    'make.3': 'fechado, cuanto tarda, cuando',
    'wrong.1': 'lote, esperando, cuanto tarda',
    'wrong.2': 'no coincide, no corresponde',
    'wrong.3': 'cierra, caido, no funciona, quiebra',
    'labs.1': 'laboratorio, adn, licencia, acuerdo, contrato',
    who: 'quienes son, quien hizo, estafa, fraude, confiable, confiar, empresa',
    contact: 'ayuda, soporte, contacto, correo, quienes son, quien hizo, eliminar mi cuenta',
  },
  other:
    'fumar, fumarlo, comer, comerlo, cultivar, cultivo, comprar, venden semillas, cura, cancer, enfermo, medico, medicina, embarazada, dormir, clima, tiempo hace, elecciones, poema, partido, futbol, social, cosecha, riego, abono, luz, planta enferma, cannabis, marihuana, veterinario, impuestos, seguro medico, receta',
  same: { ke: 'que', q: 'que', k: 'que', kuanto: 'cuanto', x: 'por', xq: 'por que' },
};

const fr: PublicWords = {
  plain:
    'je, j, me, m, mon, ma, mes, moi, nous, notre, nos, vous, votre, vos, tu, te, t, ton, ta, tes, il, elle, on, ca, ce, c, cet, cette, ces, cela, le, la, les, l, un, une, des, du, de, d, est, sont, etait, sera, etes, suis, a, ai, ont, avez, as, y, peux, peut, peuvent, pouvez, puis, dois, doit, faut, se, s, au, aux, en, dans, sur, par, pour, avec, et, ou, comme, vraiment, svp, plait, que, qu, quoi, quel, quelle, quels, quelles, comment, ici, quelque, chose, bonjour, salut, merci, veilcore, site, page, web, ok, maintenant, aussi, exactement, n, si, moi, fait, etre, tout',
  sets: {
    rec: 'enregistrement, enregistrements',
    gen: 'genetique, genetiques, variete, varietes, souche, souches, lignee, lignees, materiel, cultivar',
    kinds:
      'plante, plantes, animal, animaux, chien, chiens, chat, chats, cheval, chevaux, vache, vaches, betail, moutons, chevres, cochons, abeilles, variete, cultivar, cannabis, chanvre, champignon, champignons, microbes, levure, levures, graines, insectes, lignee cellulaire, lignees cellulaires, souche, souches, roses, document, documents',
    dev: 'telephone, portable, smartphone, appareil, ordinateur, tablette, iphone, android, navigateur, pc, mac',
    back: 'sauvegarde, sauvegardes, fichier de sauvegarde, copie de sauvegarde',
    lost: 'perdu, perds, vole, casse',
    data: 'donnees, informations, infos, fichiers, fichier',
    make: 'creer, cree, faire, fais, commencer, commence, demarrer, debuter',
  },
  clear: [
    [
      'audit',
      'teste, verifie, controle & securite ~ quelqu un, ete, code, deja',
      'audite, auditee, audit, audits, audit de securite ~ ete, code, independant, securite, deja, y, contrats, quelqu un, par, fait, il',
    ],
    [
      'wrong.3',
      'si, que se passe, quand, passe & veilcore, site, entreprise, societe, vous & ferme, fermez, disparait, disparaissez, faillite, n existe plus, cesse ~ passe, faites, fait, {rec}, {data}, t, il, arrive, plus',
    ],
    [
      'backup.2',
      '{back} & vole, volee, trouve, pris, prise ~ quelqu un, si, passe, quelqu',
      'oublie, perdu & mot de passe ~ {back}, si',
      '{back} & ou, conserver, garder, ranger, mettre ~ dois',
    ],
    ['backup.3', 'perdu, perds, supprime, efface, trouve plus & {back} ~ si, fichier, ne, plus'],
    [
      'backup.1',
      'pourquoi & {back} ~ demande, demandez, enregistrer, besoin, faire',
      'qu est ce qu une sauvegarde, c est quoi une sauvegarde',
      'besoin & {back}',
    ],
    [
      'backup.4',
      'nouveau, nouvel, nouvelle, change, changer, changer de, autre, {lost} & {dev} ~ {rec}, retrouver, recuperer, passer, passe, achete, transferer, si, quelqu un',
      'recuperer, recupere, restaurer, restaure, retrouver, retrouve & {rec}, {back}, {data} ~ tous, perdus',
    ],
    [
      'backup.5',
      'efface, vide, supprime & historique, navigateur, cookies, cache ~ {rec}, passe, donnees',
      'disparu, disparus, perdu, perdus, ou sont, ou est, ou & {rec} ~ sont, tous, navigateur, passes, passe',
    ],
    ['wrong.2', 'ne correspond pas, correspond pas, ne correspondent pas ~ fichier, document, ne, pourquoi, dit'],
    [
      'wrong.1',
      'pourquoi & {rec} & pas de date, en attente, pas date, pas encore date, attend ~ n, pas, encore, toujours, est, dit',
      'prochain lot, attend, bloque, en attente & {rec}, lot ~ prochain, longtemps, depuis, toujours, attente, encore',
    ],
    [
      'show.3',
      'prouver, montrer & fait, chiffre, nombre, valeur, resultat, seul & sans, seulement, seul, reste ~ reveler, tout, {rec}, montrer, autre',
    ],
    [
      'dispute',
      'tribunal, justice, litige, juge, valeur juridique, valeur legale, preuve legale & ca, cela, {rec}, c, utiliser, tient, valable, il ~ devant, un, une, tenir, tiendra, servir, a, en, cas, tiendra',
    ],
    [
      'check.3',
      'proprietaire, proprietaires, propriete, appartient, appartiennent, possedez, possede, droits, brevet, breveter & {gen}, {rec}, plante, plantes, animaux ~ qui, prouve, est, perds, toujours, reste, sur',
      'prouve, montre, signifie, preuve & proprietaire, propriete, premier, premiere, brevet, droits, appartient, cree ~ que, {gen}, plante, {rec}, est',
      'est ce un brevet, c est un brevet, perds mes droits ~ droits',
      'que prouve un enregistrement, que montre un enregistrement, que prouve ca ~ pas, ne',
      'vrai, faux, authentique, falsifier, falsifie, reel & {rec} ~ savoir, il, etre, quelqu un',
    ],
    [
      'copied',
      'quelqu un d autre, un autre, d autres & enregistrer, declarer & {gen}, plante, plantes, animal ~ quelqu, autre',
      'empeche, empecher, proteger, protege & quelqu un, autre, autres, {gen} ~ d, enregistrer, copier, voler, de, qui, qu',
      'quelqu un, autre, autres & voler, vole, copie, copier, enregistrer, enregistre & {gen} ~ il, d, si',
    ],
    [
      'start.3',
      'coute, cout, couts, prix, gratuit, gratuite, gratuitement, payer, payant, payante, combien, tarif, tarifs, frais ~ coute, coutent, est, toujours, mois, an, creer, verifier, {rec}, caches, utiliser, combien, il, faut, ce',
    ],
    [
      'check.1',
      'verifier, je verifie, controler & {rec}, lien, code, ca, cela, c, l ~ quelqu un, envoye, recu',
      'verifier',
      'envoye, recu, donne & {rec}, lien, code ~ quelqu un, faire, acheteur, vendeur, eleveur',
    ],
    [
      'labs.1',
      'labo, labos, laboratoire, laboratoires ~ marche, fonctionne, resultat, resultats, rapport, travailler, utiliser, propre',
      'licen*, accord, accords, redevances & {gen}, signer, creer, faire, conclure',
      'test adn, rapport adn, tests adn',
    ],
    [
      'show.2',
      'montrer, montre, partager, envoyer, envoie & document, fichier, permis, certificat, contrat ~ quelqu un, acheteur',
    ],
    [
      'show.1',
      'montrer, montre, partager, partage, envoyer, envoie & {rec} ~ quelqu un, acheteur, client, clients, autre, personne, inspecteur',
    ],
    [
      'privacy',
      'pouvez vous, voyez vous & voir, lire, voyez & {data}, {rec}, plantes, animaux, {gen} ~ voyez',
      'prive, prives, privee, privees, confidentiel, confidentielles, securise, securisees, securite, chiffrees, protegees, publics, public, sur, surs & {data}, {rec}, {gen}, veilcore ~ elles, ils, restent, reste, sont, est, en',
      'vie privee, confidentialite, c est prive, est ce prive ~ politique, la',
      'vous, qui, quelqu un, veilcore, police, gouvernement, pirates, autres & voir, voyez, voit, lire, lisez, lit, vendez, vendre, partagez, acces, accede & {data}, {rec}, plantes, {gen}, animaux ~ police, gouvernement, tiers, mes, vois',
      'que voyez vous, qu est ce que vous voyez, que gardez vous, que deviennent mes donnees ~ {data}, est',
    ],
    [
      'check.2',
      'sur la blockchain, sur une blockchain, dans la blockchain, sur midnight, quelle blockchain ~ {rec}, {data}, utilisez, va, mis, mise, inscrit, stocke, utilise',
      'que signifie, que veut dire, signifie, veut dire & date, datee ~ {rec}, qu, est, veut',
    ],
    ['wallet', 'portefeuille, crypto, cryptomonnaie, cryptomonnaies, jetons, nft ~ besoin, acheter, faut, sans, il'],
    ['make.3', 'quand, savoir, sais & date, datee ~ {rec}, sera, est, il, combien, temps'],
    ['make.2', 'laisser de cote, ne pas mettre, ne pas ecrire, ne pas inclure, omettre ~ ne, pas, laisser'],
    [
      'cutting',
      'chaque, propre, toutes, une par & bouture, boutures, clone, clones & {rec}, enregistrer ~ faut, il, besoin, pour, doit, avoir, son',
    ],
    [
      'make.1',
      'enregistrer, marche, marche avec, marche pour, marche sur, fonctionne, utiliser & {kinds} ~ est, avec, pour, aussi, sur, les',
      'type, types, sorte & {rec} ~ choisir, choisis, y, il',
    ],
    [
      'start.2',
      'dois je, faut il, je dois & inscrire, m inscrire, creer un compte, connecter ~ compte, faut, il',
      '{make} & {rec} ~ premier, nouvel, un',
      'par ou commencer, comment commencer, de quoi ai je besoin, comment je commence, comment m inscrire ~ {make}, {rec}, besoin',
      'besoin, faut il, faut, necessaire & compte, application, appli, {dev}, inscrire, inscription, logiciel ~ creer, il, installer, une',
      'y a t il, il y a & application, appli',
      'marche, fonctionne, utiliser & {dev} ~ mon, depuis, est',
    ],
    [
      'start.1',
      'c est quoi, c quoi, c quoi veilcore, c est quoi ce site, c est quoi veilcore, veilcore c est quoi, qu est ce que c est, qu est ce que veilcore, qu est ce qu un enregistrement, qu est ce qu un enregistrement veilcore, que fait veilcore, que faites vous, comment ca marche, comment ca fonctionne, comment ca s utilise, comment fonctionne veilcore, comment marche veilcore, comment fonctionne le site, comment marche ce site, a quoi ca sert, a quoi sert veilcore, a quoi sert ce site ~ site, marche, est, sert, fonctionne, appli',
    ],
    [
      'who',
      'qui etes vous, qui est derriere, qui est derriere veilcore, qui est derriere ce site, qui a fait ca, qui gere veilcore, qui gere ce site ~ derriere, donc',
      'arnaque, escroquerie, fiable, serieux, vraie entreprise ~ est, entreprise, vraie, ou',
    ],
    [
      'contact',
      'contact, contacter, vous contacter, numero de telephone, adresse e mail, parler a quelqu un, parler a une personne, parler a un humain, service client, support, vous ecrire, vous joindre ~ adresse, e mail, veux, parler, voudrais',
    ],
  ],
  hint: {
    'start.1': 'expliquer, sert',
    'start.2': 'application, compte, ordinateur, iphone, android, internet, installer, connecter',
    'start.3': 'coute, prix, gratuit, payer, argent, abonnement, bitcoin, frais',
    'check.1': 'verifier, lien, vrai, faux, arnaque, fiable',
    'check.2': 'date, blockchain, midnight, certificat',
    'check.3': 'proprietaire, propriete, brevet, droits, prouve, preuve, proteger, premier, appartient',
    copied: 'voler, vole, copier, copie, proteger, premier',
    dispute: 'tribunal, legal, avocat, litige, justice, preuve, juridique',
    privacy:
      'prive, confidentialite, securite, pirate, piratage, donnees, police, supprimer, secret, rgpd, cookies, adn, chiffre',
    wallet: 'crypto, portefeuille, bitcoin, jetons',
    audit: 'audit, verifie par, ete verifie, teste, securite, confiance',
    'backup.1': 'sauvegarde',
    'backup.2': 'mot de passe, sauvegarde, cle',
    'backup.3': 'sauvegarde',
    'backup.4': 'recuperer, restaurer, transferer, nouveau telephone',
    'backup.5': 'perdu, disparu, supprime',
    'show.1': 'partager, montrer, transferer, imprimer, certificat, acheteur',
    'show.2': 'document, permis, fichier',
    'show.3': 'sans montrer, un seul fait, un seul chiffre',
    cutting: 'chaque bouture, chaque clone',
    'make.1': 'chien, cheval, chevaux, plante, animal, graines',
    'make.2': 'ecrire, erreur, modifier, corriger, personnel',
    'make.3': 'date, combien de temps, quand',
    'wrong.1': 'lot, attend, combien de temps',
    'wrong.2': 'correspond pas',
    'wrong.3': 'ferme, en panne, marche pas, faillite',
    'labs.1': 'labo, laboratoire, adn, licen*, accord, contrat',
    who: 'qui etes, qui a fait, arnaque, fiable, confiance, entreprise',
    contact: 'aide, support, contact, e mail, qui etes, qui a fait, supprimer mon compte',
  },
  other:
    'fumer, manger, cultiver, culture, acheter, soigne, cancer, malade, medecin, enceinte, dormir, meteo, heure, elections, poeme, match, football, humain, recolte, engrais, arrosage, lumiere, veterinaire, impots, assurance, recette, limite, cannabis, garder mes graines',
  same: {
    koi: 'quoi',
    kesako: 'qu est ce que c est',
    sa: 'ca',
    cb: 'combien',
    cest: 'c est',
    kel: 'quel',
    pk: 'pourquoi',
  },
};

const ja: PublicWords = {
  // Small words that carry kanji or katakana; hiragana left over is not counted.
  plain:
    '私, 僕, 自分, 何, 方法, 教, 出来, 今, 本当, veilcore, サイト, ページ, ウェブサイト, 場合, 時, 人, 全部, 全, 中, 一, 思, 知, 言, 作成, この, 必要, 使',
  sets: {
    rec: '記録',
    gen: '遺伝資源, 遺伝子, 品種, 系統, 株, 遺伝情報, 素材',
    kinds:
      '植物, 動物, 犬, 猫, 馬, 牛, 羊, 豚, 山羊, 蜂, 品種, 大麻, 麻, キノコ, きのこ, 菌, 微生物, 酵母, 種子, 昆虫, 細胞株, バラ, 薔薇, 書類',
    dev: 'スマホ, スマートフォン, 携帯, 端末, 電話, パソコン, コンピューター, タブレット, iphone, android, ブラウザ, pc',
    back: 'バックアップファイル, バックアップ',
    lost: 'なくし, 無くし, 失くし, 紛失, 壊れ, 壊し, 盗まれ, 落とし',
    data: 'データ, 情報, 個人情報, ファイル, 内容',
    make: '作る, 作り, 作れ, 始め, 作成',
  },
  clear: [
    [
      'audit',
      'セキュリティ & テスト, 検証, 調べ ~ 誰, コード, 受け',
      '監査 ~ 独立, 第三者, 受け, コード, セキュリティ, 済, 外部, 安全性',
    ],
    [
      'wrong.3',
      '会社, サイト, veilcore, サービス & なくな, 倒産, 閉鎖, 終了, 潰れ, つぶれ, 消え & たら, 場合, れば, どうな ~ {rec}, {data}, 運営',
    ],
    [
      'backup.2',
      '{back} & 盗まれ, 盗ま, 見られ, 他人, 渡 ~ 誰, 人',
      'パスワード & 忘れ, なくし, 無くし, わから, 分から ~ {back}',
      '{back} & どこ, 保管, 置',
    ],
    ['backup.3', '{back} & なくし, 無くし, 失くし, 紛失, 消し, 見つから, なくなっ ~ 失'],
    [
      'backup.1',
      'なぜ, どうして, 何のため & {back} ~ 保存, 必要, 求め',
      'バックアップとは, バックアップって何, バックアップは何',
      '{back} & 必要ですか, 必要, 要り',
    ],
    [
      'backup.4',
      '新しい, 変え, 変更, 買い替え, 別の, 他の, 機種変更, {lost} & {dev} ~ {rec}, 移, 引き継',
      '機種変更 ~ {rec}, {dev}',
      '取り戻, 復元, 復旧, 戻し & {rec}, {data}, {back} ~ 消え, 失',
    ],
    [
      'backup.5',
      '消し, 削除, クリア & 履歴, 閲覧履歴, ブラウザ, キャッシュ, クッキー ~ {rec}, データ, 閲覧, 履歴',
      '消え, なくな, 見つから, 無くな, どこ, 見当たら, 失 & {rec} ~ {dev}, 見, 全',
    ],
    ['wrong.2', '一致しない, 一致しま, 一致せ, 合わない, 合いま ~ {data}, 書類, 確認, 表示'],
    [
      'wrong.1',
      'なぜ, どうして & {rec} & 待ち, 日付がな, 日付が付か, 待って ~ 日付, 付, 待',
      '次のバッチ, 待ち, 待って, 待た, まだ, 止ま & {rec}, バッチ, 日付 ~ 次, 長, 間, ずっと, 付, 待',
    ],
    ['show.3', '証明, 見せ & だけ, 一つ, ひとつ, 1つ & 事実, 数値, 数字, 結果, 残り ~ {rec}, 他, 示, 以外'],
    [
      'dispute',
      '裁判, 法廷, 紛争, 法的に有効, 法的な証拠, 法的効力, 証拠として ~ {rec}, 使え, 勝, 有効, 法的, 証拠, 認, 通用, 役立, 役, 立, 効力',
    ],
    [
      'check.3',
      '所有, 所有権, 所有者, 持ち主, 権利, 特許, あなたのもの, 私のもの, 誰のもの, 御社のもの & {gen}, {rec}, 証明, 植物, 動物, 示 ~ 誰, 失, 取, 御社',
      '証明 & 最初, 自分が育成, 私が育成, 育成 ~ {gen}, 育成, 持',
      '特許になりますか, 特許を取れ, 特許が取れ ~ 特許, 取, これ, {gen}',
      '何を証明, 何が証明, 何を示, 何がわか ~ {rec}, 証明, 示, 分',
      '本物, 偽物, 偽造, 改ざん & {rec} ~ 見分, 確, 確認, 可能',
    ],
    [
      'copied',
      '他人, 他の人, 誰か & 登録, 記録 & {gen}, 植物, 動物 ~ 勝手, 他',
      '守れ, 守る, 守り, 保護, 防, 盗まれ, 盗む, 盗ま, 真似, コピー, 勝手に & {gen} ~ 他人, 誰, 登録, 守, 盗, 他, {rec}, 勝手',
    ],
    [
      'start.3',
      '費用, 料金, 値段, 価格, 無料, 有料, いくら, お金がかか, 金額, 課金 ~ 月額, 確認, {rec}, 利用, 使, 払, 年, ずっと, 作, 作成, 料',
    ],
    [
      'check.1',
      '確認 & {rec}, リンク, コード, これ ~ 届, 送, 受, 日付, 取, 相手, どうやって, 方, 下',
      '送られ, 届い, 届き, 受け取, もらっ & {rec}, リンク, コード ~ 送, 届, 受, 取, 誰',
    ],
    [
      'labs.1',
      'ラボ, 研究所 ~ 使, 対応, 結果, 報告書, 署名, 連携, 検査',
      'ライセンス契約, ライセンス & {gen}, 契約, 結, でき ~ 契約',
      'dna検査, dna報告書',
    ],
    ['show.2', '見せ, 共有, 送 & 書類, 文書, ファイル, 許可証, 証明書 ~ 相手, 誰, 買い手, 見, 送'],
    [
      'show.1',
      '見せるには, 見せたい, 見せる方法 & {rec} ~ 見',
      '見せる, 見せたい, 見せられ, 見せ方, 見せるに, 共有, 送る, 送り方 & {rec} ~ 相手, 買い手, 誰, 顧客, 他, 見, 送, 方, 人',
    ],
    [
      'privacy',
      '見えます, 見られます, 見ます, 見れます & 植物, 動物, {rec}, {data}, {gen} ~ 見',
      '非公開, 秘密, 安全, 暗号化, 公開, 守られ & {data}, {rec}, {gen}, サイト, veilcore ~ 保, 守, 秘密, 保存',
      'プライバシー ~ ポリシー, 守',
      '誰, あなた, veilcore, 御社, 警察, 政府, 運営者, 運営, 他人 & 見え, 見られ, 見れ, 読め, 読まれ, 売, 見る, 見ること, 見て & {data}, {rec}, {gen} ~ 見, 読, 売, 運営, 渡',
      '見られ, 見え & {data}, {rec} ~ 他人, 見, 誰',
    ],
    [
      'check.2',
      'ブロックチェーンに, ブロックチェーン上, どのブロックチェーン, midnightに ~ {rec}, 載, 保存, 使, 残, {data}, 記載, 書, 上',
      '日付が付, 日付が付いた, 日付とは & 意味, とは, 何',
    ],
    ['wallet', 'ウォレット, 暗号資産, 仮想通貨, nft, 財布 ~ 必要, 買, 持, 要, 使'],
    ['make.3', '日付 & いつ, どうすれば分か, 分かり, わかり, 確認 & {rec}, 付 ~ 付, 分'],
    ['make.2', '入力しないほうが, 書かないほうが, 入力してはいけない, 書いてはいけない ~ 入力, 書, 記入'],
    ['cutting', 'ごと, 1本ずつ, 一本ずつ, それぞれ, 全部 & 挿し木, 挿し穂, クローン & {rec} ~ 必要, 要, 本'],
    ['make.1', '記録でき, 記録する, 使え, 登録でき, 対応 & {kinds} ~ 記録, 登録, 使', '種類 & {rec} ~ 選, どの'],
    [
      'start.2',
      '会員登録, ユーザー登録 & 必要, しなければ, しないと, いり',
      '{make} & {rec} ~ 作, 方, 始, 最初, 新しい',
      '始め方, 始めるに, どう始め, どうやって始め, 何が必要, 必要なもの, どこから始め ~ 始, 必要, {rec}, 作, 用意',
      '必要, いりますか, 要り, 要る & アカウント, 会員登録, 登録, アプリ, ダウンロード, インストール, {dev} ~ アプリ, 専用, 特別, 要',
      'アプリはあり, アプリある, アプリあり',
      '使え, 動き, 対応 & {dev} ~ 使, 動, 対応, 古',
    ],
    [
      'start.1',
      'これは何, これなに, なにこれ, これ何, 何これ, これって何, ここは何, veilcoreとは, veilcoreって, veilcoreは何, 記録とは, 記録って何, 仕組み, どうやって使う, 使い方, 何ができ, 何のサイト, 何をするサイト, 何をしてくれ ~ 使, 方, サービス, 説明',
    ],
    [
      'who',
      '誰が運営, 運営会社, 運営者は誰, 誰が作っ, 運営しているのは誰, あなたは誰, あなたたちは誰 ~ 運営, 誰, 作, 会社, 者',
      '詐欺, 怪しい, 怪しく, 信頼できる会社, 信用でき ~ 会社, 信用, 信頼, 怪',
    ],
    [
      'contact',
      '人と話, 人に聞き, 担当者と話, 直接話 ~ 話, 聞, 担当者, 直接',
      '問い合わせ, 問合せ, 連絡先, 連絡したい, 電話番号, メールアドレス, 担当者と話 ~ 先, 話, 担当者, 連絡, 番号, 合, 問',
    ],
  ],
  hint: {
    'start.1': '仕組み, 説明',
    'start.2': 'アプリ, アカウント, パソコン, 始め, インターネット, ログイン, iphone',
    'start.3': '費用, 料金, 無料, 支払, お金, 解約, ビットコイン',
    'check.1': '確認, リンク, 本物, 偽物, 詐欺',
    'check.2': '日付, ブロックチェーン, midnight, 証明書',
    'check.3': '所有, 権利, 特許, 証明, 本物, 守, 最初',
    copied: '盗, 守, コピー, 最初',
    dispute: '裁判, 法的, 弁護士, 証拠, 訴え, 合法',
    privacy: '安全, 秘密, プライバシー, データ, 削除, 消したい, ハッキング, 警察, 個人情報, dna, 暗号',
    wallet: 'ウォレット, 仮想通貨, 暗号資産, ビットコイン',
    audit: '監査, 検証, 安全性, 信頼, 信用, コード',
    'backup.1': 'バックアップ',
    'backup.2': 'パスワード, バックアップ, 盗まれ',
    'backup.3': 'バックアップ',
    'backup.4': '復元, 取り戻, 機種変更, 移行, 引き継',
    'backup.5': '消え, なくな, 失',
    'show.1': '見せ, 共有, 譲渡, 印刷, 買い手',
    'show.2': '書類, 許可証',
    'show.3': 'だけ見せ, 一つだけ, 見せずに, 事実',
    cutting: '挿し木ごと, クローンごと',
    'make.1': '犬, 馬, 植物, 動物, 種子',
    'make.2': '入力, 書く, 間違, 修正, 訂正',
    'make.3': '日付, どのくらい, いつ',
    'wrong.1': 'バッチ, 待, どのくらい',
    'wrong.2': '一致し, 合わない',
    'wrong.3': '閉鎖, 倒産, 終了, 動かない, 開けない',
    'labs.1': 'ラボ, dna, ライセンス, 契約, 検査',
    who: '誰が運営, 運営会社, 詐欺, 信頼, 信用, 怪し',
    contact: '助けて, 問い合わせ, 連絡, 誰が運営, 運営会社, 電話, サポート',
  },
  other:
    '天気, 予定, 買, 吸, 食べ, 栽培, 病気, 癌, 医者, 大麻, 体, 妊娠, 眠, 選挙, 試合, 収穫, 肥料, 水やり, 種を, 時間です, 健康, 保険, 税金',
};

export const PUBLIC_WORDS = { en, de, es, fr, ja } as const;
