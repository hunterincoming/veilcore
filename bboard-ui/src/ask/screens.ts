// Where Ask is offered, by address. No imports: the one header reads this on the landing page
// too, so nothing of the record app may come with it (load-split.test.ts).
// SPDX-License-Identifier: Apache-2.0

/**
 * An agreement's screens: its terms (being written or read), accepting or signing it, and its
 * royalty reports and payments. Ask is not offered there on a phone, nor on the public pages'
 * frame at any width, so nothing sits beside a term or a button someone is agreeing to.
 */
export const agreementScreen = (pathname: string): boolean =>
  /^\/record\/[^/]+\/license\/?$/.test(pathname) ||
  /^\/(license|license-invite|prove-license)\/[^/]+(\/.*)?$/.test(pathname) ||
  /^\/(claim|lender)\/?$/.test(pathname);

/**
 * A form a person fills in: logging a record (its first screen, "Where it came from", a batch),
 * a document, an import. The bubble would sit on a choice or a field there on a narrow screen
 * (user review, 7 Nov 2026: it covered the landrace option), so there Ask is in the header.
 */
export const formScreen = (pathname: string): boolean => /^\/(new|documents\/new|records\/import)\/?$/.test(pathname);

/**
 * A "Do it for me" job's page (components/ask/JobPage.tsx): its Approve bar sits at the bottom of
 * the screen, so Ask is never offered there, on any screen size (design v2, 3).
 */
export const jobScreen = (pathname: string): boolean => /^\/ask\/job(\/|$)/.test(pathname);
