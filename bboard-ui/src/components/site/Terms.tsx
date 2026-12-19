// /terms — the terms of use. Written for the people who use VeilCore, in plain words, and true
// of what the code does: every promise here is one the code keeps (docs/agreements-live.md says
// what VeilCore never does). The words are i18n/terms/<lang>.ts, m.terms.*, in all five
// languages; terms-of-use.test.ts holds every language to the English's keys and facts. Which text
// governs is m.terms.governs: the Spanish for users in Argentina, the English for everyone else.
//
// Who runs VeilCore is m.terms.operator, the same words as config/copy.ts OPERATOR, so
// incorporating changes one line per language.
// The sections about licenses and royalties apply where the site offers them: on mainnet
// that is once AGREEMENTS_LIVE is on.
// SPDX-License-Identifier: Apache-2.0

import React from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useI18n, type Lang } from '../../i18n';
import type { StringKey } from '../../i18n/en';
import { SiteShell } from './SiteShell';
import { TERMS_UPDATED } from '../../config/copy';
// A copy someone else runs (config/operator.ts): its own page. Decided when the site is built, so
// veilcore.org's build leaves OperatorNotice out entirely.
const OperatorNotice =
  import.meta.env.VITE_SELF_HOSTED === 'on'
    ? React.lazy(() => import('./OperatorNotice').then((m) => ({ default: m.OperatorNotice })))
    : null;

/** The sections, in order, and how many paragraphs each has: m.terms.<id>.t and .1 to .n. */
export const TERMS_SECTIONS = [
  ['what', 3],
  ['not', 2],
  ['yours', 5],
  ['agreements', 5],
  ['payments', 2],
  ['chain', 1],
  ['report', 1],
  ['service', 4],
  ['law', 1],
  ['changes', 1],
] as const;

/** The date in the reader's language ("3 December 2026", "2026年12月3日"). */
export const termsDate = (lang: Lang): string =>
  new Date(`${TERMS_UPDATED}T12:00:00Z`).toLocaleDateString(lang === 'en' ? 'en-GB' : lang, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

export const Terms: React.FC = () => {
  const { t, lang, sp } = useI18n();
  const k = (key: string) => t(key as StringKey);
  // A copy someone else runs: its own terms page, never VeilCore's (config/operator.ts).
  if (OperatorNotice)
    return (
      <SiteShell>
        <React.Suspense fallback={null}>
          <OperatorNotice kind="terms" />
        </React.Suspense>
      </SiteShell>
    );
  const operator = t('m.terms.operator');
  return (
    <SiteShell>
      <header className="wrap page">
        <h1>{t('m.foot.terms')}</h1>
        <p data-terms-updated="">{t('m.terms.updated', { date: termsDate(lang) })}</p>
        <p data-terms-governs="">{t('m.terms.governs')}</p>
      </header>
      <section className="privacy-note">
        <div className="wrap">
          <dl>
            {TERMS_SECTIONS.map(([id, n]) => (
              <div key={id} id={id}>
                <dt>{k(`m.terms.${id}.t`)}</dt>
                {Array.from({ length: n }, (_, i) => (
                  <dd key={i}>{t(`m.terms.${id}.${i + 1}` as StringKey, { operator })}</dd>
                ))}
              </div>
            ))}
            {/* Ley 24.240 and Ley 25.326: what an Argentine user keeps, whatever the rest says. */}
            <div id="argentina">
              <dt>{t('m.terms.ar.t')}</dt>
              <dd>{t('m.terms.ar.1')}</dd>
              <dd>
                {t('m.terms.ar.2')}
                {sp}
                <RouterLink to="/privacy#argentina">{t('m.terms.ar.link')}</RouterLink>
                {lang === 'ja' ? '' : '.'}
              </dd>
            </div>
            <div id="privacy">
              <dt>{t('m.terms.privacy.t')}</dt>
              <dd>
                {t('m.terms.privacy.p')}
                {sp}
                <RouterLink to="/privacy">{t('m.terms.privacy.link')}</RouterLink>
                {lang === 'ja' ? '' : '.'}
              </dd>
            </div>
          </dl>
          <p className="privacy-contact">
            <a href="mailto:hunter@veilcore.org">hunter@veilcore.org</a>
          </p>
        </div>
      </section>
    </SiteShell>
  );
};
