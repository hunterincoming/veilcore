// The record app in French (vous): every key of ../en, screen by screen. Machine-assisted,
// reviewed against native official sources (docs/i18n-glossary.md). Terms are
// the site's (../../fr.ts), plus the app's: obtenteur (breeder), détenteur and détenir (holder,
// hold; never propriétaire or posséder), enregistrement (record), registre (registry),
// code de preuve (proof code; empreinte ADN only for genetic data), horodatage (date stamp), code laboratoire, accusé de réception, sauvegarde,
// rapport de laboratoire, lot (batch), ancrer, association (pairing), livraison (delivery),
// scellé (seal on a sample bag), contrat (agreement).
// SPDX-License-Identifier: Apache-2.0
import type { AppTranslation } from '../../translate';
import { animal } from './animal';
import { strain } from './strain';
import { strainForm } from './strain-form';
import { backup } from './backup';
import { chain } from './chain';
import { common } from './common';
import { copy } from './copy';
import { dating } from './dating';
import { history } from './history';
import { home } from './home';
import { importing } from './import';
import { lab } from './lab';
import { log } from './log';
import { pair } from './pair';
import { twoRecords } from './two-records';
import { request } from './request';
import { devicePlant } from './device-plant';
import { partners } from './partners';
import { plant } from './plant';
import { prove } from './prove';
import { sealed } from './sealed';
import { verify } from './verify';
import { licensing } from './licensing';
import { royalties } from './royalties';
import { royaltyPay } from './royalty-pay';
import { document } from './document';
import { firma } from './firma';
import { attest } from './attest';
import { labresult } from './labresult';
import { parentage } from './parentage';
import { start } from './start';
import { receipt } from './receipt';
import { ask } from './ask';
import { origin } from './origin';
import { job } from './job';
import { pack } from './pack';
import { account } from './account';
import { handover } from './handover';
import { scan } from './scan';
import { offline } from './offline';
import { recovery } from './recovery';
import { watch } from './watch';
import { errors } from './errors';
import { discard } from './discard';
import { ownSample } from './own-sample';

export const appFr: AppTranslation = {
  ...common,
  ...copy,
  ...chain,
  ...log,
  ...pair,
  ...twoRecords,
  ...request,
  ...devicePlant,
  ...backup,
  ...home,
  ...plant,
  ...lab,
  ...verify,
  ...prove,
  ...history,
  ...importing,
  ...partners,
  ...animal,
  ...strain,
  ...strainForm,
  ...sealed,
  ...dating,
  ...licensing,
  ...royalties,
  ...royaltyPay,
  ...document,
  ...firma,
  ...attest,
  ...labresult,
  ...parentage,
  ...start,
  ...receipt,
  ...ask,
  ...origin,
  ...job,
  ...pack,
  ...account,
  ...handover,
  ...scan,
  ...offline,
  ...recovery,
  ...watch,
  ...errors,
  ...discard,
  ...ownSample,
};
