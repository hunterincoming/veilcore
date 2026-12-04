// The terms of use's words: the English source and the type every translation must fill
// (terms/<lang>.ts, spread into each language's pack; components/site/Terms.tsx).
// SPDX-License-Identifier: Apache-2.0
import type { termsEn } from './en';

export type TermsKey = keyof typeof termsEn;
/** Every key, in every language: a missing one is a type error, not English showing through. */
export type TermsStrings = Record<TermsKey, string>;
