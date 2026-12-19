// The terms of use veilcore.org shows at /terms (components/site/Terms.tsx). The source text;
// de.ts, es.ts, fr.ts and ja.ts beside it translate it key by key, and each language's pack
// spreads its file in (i18n/en.ts, de.ts, ...).
//
// Written for the people who use VeilCore, in plain words, and true of what the code does:
// every promise here is one the code keeps (docs/agreements-live.md says what VeilCore never
// does). Which text governs is m.terms.governs: the Spanish for users in Argentina (Ley 24.240,
// CCyC art. 985: terms a consumer can read), the English for everyone else. So the Spanish is
// a legal text, not only a translation: change it with the English, in the same pull request.
//
// Who runs VeilCore is m.terms.operator, the same words as config/copy.ts OPERATOR (terms-of-use.test.ts
// checks the English), so incorporating changes one line per language.
// The sections about licenses and royalties apply where the site offers them: on mainnet that is
// once AGREEMENTS_LIVE is on.
// SPDX-License-Identifier: Apache-2.0

export const termsEn = {
  'm.terms.updated': 'Last updated {date}.',
  'm.terms.governs':
    'For users in Argentina, the Spanish version of these terms governs. For everyone else, the English version governs; the other languages are translations.',
  'm.terms.operator': 'VeilCore’s founders, until VeilCore is incorporated',

  'm.terms.what.t': 'What VeilCore is',
  'm.terms.what.1':
    'VeilCore is a tool for dating records of plant, animal and microbial genetics on Midnight, a public blockchain, and for keeping a signed, dated record of the licenses and royalties people agree between themselves. It is run by {operator} (“we”).',
  'm.terms.what.2':
    'By using this website or VeilCore’s registry you agree to these terms. If you use VeilCore for a business, you agree for that business.',
  'm.terms.what.3': 'When VeilCore is incorporated, the company takes over these terms and the founders’ role.',

  'm.terms.not.t': 'What VeilCore is not',
  'm.terms.not.1':
    'We are not a party to any license, share, transfer or other agreement you make. We are not a broker, an escrow agent, a bank, a lender, a money transmitter or a payment service. We never hold or move your money. We are not your lawyer, and nothing on this site is legal, tax or financial advice.',
  'm.terms.not.2':
    'A dated record shows that whoever controlled the record’s key had it by that date. It is evidence of prior possession of a record, not proof of who it belongs to, of who bred anything, or that the genetics are what anyone says. We don’t check what you type.',

  'm.terms.yours.t': 'Your part',
  'm.terms.yours.1':
    'Use VeilCore only for what is lawful where you and the other party are. That includes the laws on cannabis and other controlled plants, on moving plant or animal material, on plant variety rights, and on taxes. You are responsible for knowing them.',
  'm.terms.yours.2':
    'Record and license only what you have the right to. Don’t put other people’s personal details into a record without a lawful reason to.',
  'm.terms.yours.3':
    'Don’t record a community’s traditional varieties, landraces or breeds, or knowledge about them, without that community’s free, prior and informed consent, given in the way the community itself decides. That applies to your own community too: a family’s agreement isn’t enough for a variety, landrace or breed the wider community shares, even one the family keeps itself. Never record such material as your own breeding. If you record material a community, a seed bank or another breeder kept or bred, name its breeder only if you know them, leave the breeder empty if you don’t, and say where it came from.',
  'm.terms.yours.4':
    'Keep your backup file safe. Your keys are made in your browser and we don’t have them, so we can’t recover a record, a license or a deal you lose the keys to.',
  'm.terms.yours.5': 'Don’t record human genetic or health data, or anything about a living person’s body.',

  'm.terms.agreements.t': 'Licenses, agreements and royalties',
  'm.terms.agreements.1':
    'The terms of a license are between you and the other party. VeilCore records that the license exists, when it was issued, activated or revoked, and the messages the two of you send each other about it: the terms, each side’s agreement to them, statements of what is owed, replies, and notices of payment.',
  'm.terms.agreements.2':
    'Each of those messages is signed by the person who sent it and encrypted so that only the two of you can read it. A code made from it is dated on Midnight. Either of you may show your messages to anyone, a court included, and anyone can check the signatures. We can’t read them, and we don’t decide disputes.',
  'm.terms.agreements.3':
    'Amounts the site works out from the terms are a convenience. Check them before you agree to them.',
  'm.terms.agreements.4':
    'A license made here is a signed, dated record of what the two of you agreed. It is not legal advice and does not make an agreement enforceable. Cannabis is still illegal under US federal law, and some courts have refused to enforce agreements about it, so have your own lawyer review any agreement that matters to you.',
  'm.terms.agreements.5':
    'A license stays live on Midnight until the breeder revokes it, whatever end date its terms give. A royalty on offspring stays on the record it was accepted for until the breeder releases it.',

  'm.terms.payments.t': 'Payments',
  'm.terms.payments.1':
    'Royalties are paid directly between the parties, or through a payment partner the payer chooses. Payment partners are independent companies with their own terms and their own licenses. A receipt from a payment partner is that partner’s statement, signed with its key. VeilCore keeps no list of partners and checks none of them: your page trusts a partner’s key only when you name it, after checking it with the partner yourself.',
  'm.terms.payments.2':
    'Using VeilCore is free. If we ever charge for it, we will say so on this page before it applies, and a charge will never apply to anything already done.',

  'm.terms.chain.t': 'What can’t be undone',
  'm.terms.chain.1':
    'What goes on Midnight, and the proof codes dated in our batches (also on Bitcoin, through OpenTimestamps), can’t be changed or removed by anyone, us included. Your genetics, your terms and your name never go there. What does go there, permanently and publicly, is what each step’s receipt lists before you take it: proof codes and other codes made from your data; a record’s key and its date stamp; which records are linked as parent and child; that a record has a license, an obligation or a lender’s claim recorded against it, and when that changed; a lab’s public key when it signs a certificate; a value you choose to prove exactly, in full; and, for a royalty paid in NIGHT where this site offers it, the amount and the addresses.',

  'm.terms.report.t': 'Report a record',
  'm.terms.report.1':
    'Write to hunter@veilcore.org with the record link and why. We look at it and, if it breaks these terms or the law, we can take down its check page and any copy we hold. We can’t remove the record itself: it is on Midnight, and its details are encrypted, so we can’t read them.',

  'm.terms.service.t': 'The service',
  'm.terms.service.1':
    'We run VeilCore as it is, and we may change it, pause it or stop it. We pay the network fees for the steps this site offers, within daily limits, and may stop doing so. The code is open: anyone can check what it does and run it themselves.',
  'm.terms.service.2':
    'To the extent the law allows, we give no warranties, and we are not liable for indirect or consequential losses, lost profits, lost keys, or what other people do with VeilCore. Nothing here limits what the law does not let us limit.',
  'm.terms.service.3': 'We may stop serving anyone who abuses VeilCore, its registry or its fee sponsor.',
  'm.terms.service.4':
    'Our total liability to you is limited to US$100, or what you paid us in the last 12 months if more, as far as the law allows. Consumer rights that cannot be limited stay. Nothing limits liability for deceit or wilful misconduct. A business or a paid agreement can set its own cap.',

  'm.terms.law.t': 'Governing law',
  'm.terms.law.1':
    'For anyone who is not a consumer, New Jersey law applies to these terms and New Jersey courts decide disputes about them. If you are a consumer, you keep the rights your local law gives you, including your own local law and courts where it gives you them, and nothing here takes them away (in Argentina, Law 24.240).',

  'm.terms.changes.t': 'Changes to these terms',
  'm.terms.changes.1':
    'We will post any change here, with its date, before it applies. Using VeilCore after that means you accept the change.',
  'm.terms.changes.2':
    'The changes of 19 December 2026 (the liability limit, governing law, the report section and the line on human data) apply from 26 December 2026.',

  'm.terms.ar.t': 'If you are in Argentina',
  'm.terms.ar.1':
    'Nothing in these terms takes away or limits the rights Argentina’s Consumer Protection Law (Law 24.240) gives you, including when you use VeilCore free of charge. Where a clause here conflicts with that law, the law applies.',
  'm.terms.ar.2': 'How we handle your personal data, and your rights under Law 25.326, are in our privacy policy:',
  'm.terms.ar.link': 'If you are in Argentina',

  'm.terms.privacy.t': 'Your data',
  'm.terms.privacy.p': 'What we keep, where, for how long, and how to get it deleted:',
  'm.terms.privacy.link': 'privacy',
} as const;
