// The record app in English: where a plant came from (veilcore/origin-notes.ts), the batches'
// per-child details (components/flow/BatchFlow.tsx), and correcting an animal's sex and ID.
// Source text; see log.ts.
// SPDX-License-Identifier: Apache-2.0

export const origin = {
  // flow/LogFlow.tsx, the plant's first screen: who it is from.
  'app.origin.source.label': 'Where is it from?',
  'app.origin.source.bred': 'I bred it (made a cross)',
  'app.origin.source.selected': 'I selected it from plants I got',
  'app.origin.source.received': 'I received it from a breeder, seed bank or collection',
  'app.origin.source.landrace': 'A landrace or heirloom kept by a community',
  'app.origin.breederIfKnown': 'Breeder, if known',
  'app.origin.breederHelp': 'Leave it empty unless you know who bred it. Don’t put your own name unless you bred it.',
  'app.origin.needName': 'Add a name. Who bred it is optional here.',
  'app.origin.needNameAndBreeder': 'Add a name and who bred it.',
  'app.origin.notStated': 'Not stated',
  'app.origin.breederNotStated': 'Breeder not stated',
  // flow/OriginStep.tsx: the "Where it came from" step.
  'app.origin.title': 'Where it came from',
  'app.origin.intro':
    'All optional. Write what you know in your own words. It is sealed in the record’s notes, locked like the rest.',
  'app.origin.from': 'Where it came from',
  'app.origin.fromHelp': 'A community, a place, a seed bank or the person you got it from.',
  'app.origin.collection': 'Collection or community name',
  'app.origin.country': 'Country of origin',
  'app.origin.countryHelp': 'A name, or a three-letter code such as MEX.',
  'app.origin.received': 'Date you received it',
  'app.origin.permit': 'Permit number',
  'app.origin.permitHelp': 'A collecting or export permit, if there was one.',
  'app.origin.smta': 'SMTA number',
  'app.origin.smtaHelp': 'The Standard Material Transfer Agreement a genebank sent with it.',
  'app.origin.ircc': 'IRCC number',
  'app.origin.irccHelp': 'An internationally recognized certificate of compliance (Nagoya Protocol).',
  'app.origin.doi': 'GLIS DOI or other permanent ID',
  'app.origin.doiPlaceholder': 'e.g. 10.18730/…',
  'app.origin.selectedFrom': 'Selected from what?',
  'app.origin.selectedFromHelp':
    'The plants or seed you selected from, and where they came from: a community, a seed bank or a person.',
  'app.origin.inherited':
    'Carried over from {name}, the record this one comes from. Change anything that is different.',
  'app.origin.back': 'Back',
  // The "Is this right?" screen.
  'app.origin.x.from': 'From: {v}',
  'app.origin.x.collection': 'Collection or community: {v}',
  'app.origin.x.country': 'Country of origin: {v}',
  'app.origin.x.received': 'Received: {v}',
  'app.origin.x.permit': 'Permit: {v}',
  'app.origin.x.smta': 'SMTA: {v}',
  'app.origin.x.ircc': 'IRCC: {v}',
  'app.origin.x.doi': 'DOI: {v}',
  'app.origin.x.sampStat': 'Biological status (MCPD): {v}',
  'app.origin.x.collSrc': 'Collecting source (MCPD): {v}',

  // Every check page (VerifyPage.tsx, VerifyExample.tsx, ClaimCheck.tsx).
  'app.origin.datedNotOrigin':
    'The date shows the holder had this record by then. It doesn’t show who bred or made it, where it came from, or that what it says is true.',
  'app.origin.datedNotOriginTwo':
    'The dates show the holder had these records by then. They don’t show who bred or made them, where they came from, or that what they say is true.',
  // The same line on a plant's, an animal's or a strain's check page (DatedNotOrigin.tsx).
  'app.origin.datedNotOriginLiving':
    'The date shows the holder had this record by then, not who bred it, where it’s from, or that it’s accurate. The plant or animal may be much older.',

  // lab-import/BulkImportPage.tsx: a genebank passport sheet's columns (MCPD).
  'app.origin.import.show': '+ Where it came from (passport columns)',
  'app.origin.import.hide': '− Hide passport columns',
  'app.origin.import.title': 'Where it came from (passport columns)',
  'app.origin.import.help':
    'For a genebank passport sheet (MCPD). Each value is sealed in the record’s notes, under its own label.',
  'app.import.field.genus': 'Genus (GENUS)',
  'app.import.field.sampStat': 'Biological status (SAMPSTAT)',
  'app.import.field.collSrc': 'Collecting source (COLLSRC)',
  'app.import.field.origCty': 'Country of origin (ORIGCTY)',
  'app.import.field.acqDate': 'Date received (ACQDATE)',
  'app.import.field.puid': 'Permanent ID or DOI (PUID)',

  // flow/BatchFlow.tsx: young animals, one by one, before Save.
  'app.batch.sireTyped': 'Not on VeilCore (type it in)',
  'app.batch.sireName': 'Sire’s name',
  'app.batch.sireId': 'Sire’s ID or registration number',
  'app.batch.semenCode': 'Straw or semen code (optional)',
  'app.batch.semenCodeHelp':
    'If this was artificial insemination: the code on the straw, such as a NAAB code for a bull (7HO12345). Sealed in each young animal’s notes.',
  'app.batch.needSire': 'Type the sire’s name or ID.',
  'app.batch.each.title': 'Each young animal',
  'app.batch.each.help':
    'Sex, ID and date of birth for each one, before you save. Sex and ID can be corrected later: a correction is a new record that points back to this one.',
  'app.batch.each.id': 'ID: ear tag, microchip or registration',
  'app.batch.each.idHelp': 'Exactly as written, country letters included.',
  'app.batch.each.born': 'Born',
  'app.batch.schemeHelp': 'Which numbering the IDs belong to. Pick one or type your own.',
  'app.batch.dupId': 'Two young animals have the same ID: {id}.',
  'app.batch.tooManyToEdit':
    'More than {max} at once: each one’s sex and ID can be added afterwards by correcting its record, or import a spreadsheet instead.',
  'app.batch.x.sex': 'Sex: {v}',
  // Clones: a lot, and a plant tag for each.
  'app.batch.lot.title': 'Lot',
  'app.batch.lot.name': 'Lot name',
  'app.batch.lot.nameHelp': 'Sealed in each clone’s notes with the lot size.',
  'app.batch.lot.count.one': '{count} clone in this lot',
  'app.batch.lot.count.other': '{count} clones in this lot',
  'app.batch.tags.title': 'Plant tags (optional)',
  'app.batch.tags.first': 'First plant tag',
  'app.batch.tags.help': 'The next ones are numbered on from it. Change any of them below.',
  'app.batch.tag': 'Tag for {name}',
  'app.batch.dupTag': 'Two clones have the same tag: {tag}.',

  // CorrectRecord.tsx: an animal's sex and ID.
  'app.plant.fix.field.sex': 'sex',
  'app.plant.fix.field.individualId': 'individual ID',
  'app.plant.fix.field.idScheme': 'ID scheme',
  'app.origin.dateNote': 'Date for your own note (optional)',
  'app.origin.x.donor': 'Donor: {v}',
  'app.origin.x.instCode': 'Holding institute: {v}',
  'app.origin.x.collSite': 'Collecting site: {v}',
  'app.origin.x.mlsStat': 'Multilateral System (MCPD): {v}',
  'app.origin.x.ancest': 'Pedigree: {v}',
  'app.origin.x.registration': 'Variety registration: {v}',
  'app.origin.x.registrationPending': 'Variety registration pending: {v}',
  'app.origin.x.registrationStated': 'Variety registration, as the holder wrote it: {v}',
  'app.origin.mcpdExample': 'For example: {v} ({meaning})',
  'app.origin.mcpd.sampStat.wild': 'wild',
  'app.origin.mcpd.sampStat.weedy': 'weedy',
  'app.origin.mcpd.sampStat.landrace': 'traditional cultivar or landrace',
  'app.origin.mcpd.sampStat.research': 'breeding or research material',
  'app.origin.mcpd.sampStat.improved': 'advanced or improved cultivar',
  'app.origin.mcpd.sampStat.gmo': 'genetically modified',
  'app.origin.mcpd.sampStat.other': 'other',
  'app.origin.mcpd.collSrc.wild': 'wild habitat',
  'app.origin.mcpd.collSrc.farm': 'farm or cultivated habitat',
  'app.origin.mcpd.collSrc.market': 'market or shop',
  'app.origin.mcpd.collSrc.institute': 'institute, research station or genebank',
  'app.origin.mcpd.collSrc.seedCompany': 'seed company',
  'app.origin.mcpd.collSrc.weedy': 'weedy or disturbed habitat',
  'app.origin.mcpd.collSrc.other': 'other',
  'app.origin.mcpd.mlsStat.in': 'in the Multilateral System',
  'app.origin.mcpd.mlsStat.out': 'not in the Multilateral System',
  'app.import.field.donorName': 'Received from (DONORNAME)',
  'app.import.field.donorCode': 'Donor institute code (DONORCODE)',
  'app.import.field.instCode': 'Holding institute code (INSTCODE)',
  'app.import.field.collSite': 'Collecting site (COLLSITE)',
  'app.import.field.mlsStat': 'In the Multilateral System (MLSSTAT)',
  'app.import.field.ancest': 'Pedigree (ANCEST)',
  'app.batch.each.firstId': 'First ID',
  'app.batch.each.firstIdHelp':
    'Exactly as written, country letters included. The next ones are numbered on from it; change any of them below.',
  'app.batch.each.dam': 'Dam (if different)',
  'app.batch.each.damSame': 'Same as above',
  'app.batch.damName': 'Dam’s name',
  'app.batch.damId': 'Dam’s ID',
  'app.batch.bornOnAll': 'Born on (all of them, change any below)',
  'app.batch.takenId': 'One of your records already has the ID {id}.',
  'app.batch.takenTag': 'One of your records already has the tag {tag}.',
  'app.batch.bornFuture': 'A date of birth is not a real date, or is still to come.',
  'app.plant.fix.c.none':
    'Nothing else is affected: this record has no offspring or agreements in this browser. The old version stays on record, and the correction points back to it.',

  // SendToLab.tsx and RecordDetail.tsx: where it came from goes with the material (origin-travels.ts).
  'app.origin.travel.agreements': 'Agreements and permits',
  'app.origin.travel.askAgreements': 'Send the agreements and permits?',
  'app.origin.travel.agreementsHelp': 'These normally have to go with the material. They can show who you are.',
  'app.origin.travel.agreementsLeftOut':
    'Left out. The record they receive won’t show these, only that something was left out:',
  'app.origin.travel.receivedWithout':
    'The sender left out some papers or details about this material. Ask them if you need them.',
  'app.origin.travel.sendAgreements': 'Send these with it',
  'app.origin.travel.agreementsTyped':
    'Anything written in these lines goes with them, so a community’s name doesn’t belong here.',
  'app.origin.travel.community': 'Community, place and pedigree',
  'app.origin.travel.communityHelp':
    'Off unless you tick it, every time. If any of these name a community, send them only if it agreed. Whoever receives them can pass them on.',
  'app.origin.travel.sendCommunity': 'Send these too',
  'app.origin.sentWith': 'Where it came from, as the sender gave it',
  'app.origin.sentWithHelp': 'Sent with it and sealed in this record. Nobody checked it.',
};
