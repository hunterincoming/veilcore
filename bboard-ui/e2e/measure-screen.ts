// What a screen shows by default: things to tap, filled buttons and words, counted the same way by
// complexity-budget.spec.ts (the budget) and record-page-busy.spec.ts (a record's later states).
// SPDX-License-Identifier: Apache-2.0
import type { Page } from '@playwright/test';

/** What the screen shows by default, before anything is opened: in `main`, or in a sheet over it. */
export const measureScreen = (
  page: Page,
  rootSelector: string,
  jargon: { lang?: string; terms: string[] } = { terms: [] },
) =>
  page.evaluate(
    ({ lang, terms, rootSelector }) => {
      const root = document.querySelector(rootSelector);
      if (!root) throw new Error(`no ${rootSelector} on this screen`);
      // On screen: rendered, not transparent, not folded away, and not hidden from people
      // (an outlined field's notch repeats its label, aria-hidden).
      const shown = (el: Element) => {
        if (el.closest('[aria-hidden="true"]')) return false;
        if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      };
      const ACTION = 'button, a[href], [role="button"], [role="link"], [role="tab"], summary';
      const actions = [...root.querySelectorAll(ACTION)]
        .filter(shown)
        // A button inside a tappable card is one thing to tap, not two.
        .filter((el) => {
          const outer = el.parentElement?.closest(ACTION);
          return !outer || !root.contains(outer);
        });
      const primary = actions.filter((el) => el.matches('.MuiButton-contained, .MuiFab-root')).length;
      // The words a person can see: text whose element is on screen.
      const parts: string[] = [];
      const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) {
        const el = n.parentElement;
        if (el && !el.closest('script, style') && shown(el)) parts.push(n.textContent ?? '');
      }
      const text = parts.join(' ');
      // Words: anything between spaces with a letter or digit in it. Japanese has no spaces, so
      // its characters are counted apart, 2.5 to a word. Plain counting, so the same text gives
      // the same number in every browser version.
      const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu;
      const cjk = (text.match(CJK) ?? []).length;
      const spaced = text
        .replace(CJK, ' ')
        .split(/\s+/)
        .filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
      const words = spaced + Math.round(cjk / 2.5);
      // A term matches at the start of a word ("anchor" finds "anchored", never "re-anchor"
      // inside another word); Japanese has no spaces, so there it matches anywhere.
      const jargon = terms.filter((t) => {
        const escaped = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return new RegExp(lang === 'ja' ? escaped : `(?<![\\p{L}\\p{N}])${escaped}`, 'iu').test(text);
      });
      return { primary, buttons: actions.length, words, jargon, text };
    },
    { lang: jargon.lang, terms: jargon.terms, rootSelector },
  );
