// Where Home offers the pack for the authority (authority-pack.ts). Kept apart from the pack
// itself so Home loads none of it.
//
// It needs a production chain to be made from: a grow batch or a harvest lot. In Spanish, Home
// names it ("Documentación de respaldo para REPROCANN / SEDRONAR") as soon as there is one: an
// association's coordinator logs batches and lots, and often never fills in a plant's species,
// which sits behind "+ Agregar progenitores, especie…" (Argentina walkthrough, 3 Dec 2026,
// blocker 1). In any other language it stays under More, without naming Argentina's authorities.
// SPDX-License-Identifier: Apache-2.0

import { documentKindOf } from './document-kind';

/** 'home': a button on Home; 'more': under More; 'none': nothing to make it from. */
export const packPlacement = (
  records: readonly { readonly fieldSchema?: string }[],
  lang: string,
  labOnly: boolean,
): 'home' | 'more' | 'none' => {
  if (labOnly || !records.some((r) => documentKindOf(r) !== undefined)) return 'none';
  return lang === 'es' ? 'home' : 'more';
};
