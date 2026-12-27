// The record app's English, every screen: the source text the translations follow key by
// key (app/<lang>/index.ts). Keys are namespaced by screen: app.log.*, app.backup.*,
// app.home.*, app.plant.*, app.lab.*, app.verify.*, app.prove.*, app.import.*,
// app.history.*, app.partners.*, app.animal.* (animal records, and the plant's sentences
// for an animal: app.animal.v.<key>), and app.common.* for words several screens share.
// Plural keys come as `.one` and `.other` (translate.ts tp).
// SPDX-License-Identifier: Apache-2.0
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

export const appEn = {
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

export type AppKey = keyof typeof appEn;
