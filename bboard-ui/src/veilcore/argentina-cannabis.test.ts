// Before sealing, for Argentine users (Argentina audit, 17 Dec 2026): when the cannabis caution
// (Ley 23.737) shows, and the consent line under the seal button.
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { argentineTimeZone, showsArgentinaCannabisCaution } from './argentina-cannabis';
import { log as en } from '../i18n/app/en/log';
import { log as de } from '../i18n/app/de/log';
import { log as es } from '../i18n/app/es/log';
import { log as fr } from '../i18n/app/fr/log';
import { log as ja } from '../i18n/app/ja/log';

const HERE = join(__dirname, '..');
const src = (f: string) => readFileSync(join(HERE, f), 'utf8');

describe('the cannabis caution', () => {
  it('shows in Spanish, whatever the time zone', () => {
    expect(showsArgentinaCannabisCaution('Cannabis sativa', 'es', 'UTC')).toBe(true);
    expect(showsArgentinaCannabisCaution('cáñamo', 'es', 'Europe/Madrid')).toBe(true);
    expect(showsArgentinaCannabisCaution('Cannabis sativa', 'es', undefined)).toBe(true);
  });

  it('shows in any language on a device set to an Argentine time zone, old names too', () => {
    for (const tz of [
      'America/Argentina/Buenos_Aires',
      'America/Argentina/Cordoba',
      'America/Argentina/Ushuaia',
      'America/Buenos_Aires',
      'America/Cordoba',
      'America/Mendoza',
    ])
      for (const lang of ['en', 'de', 'fr', 'ja']) {
        expect(argentineTimeZone(tz), tz).toBe(true);
        expect(showsArgentinaCannabisCaution('Cannabis sativa', lang, tz), `${lang} ${tz}`).toBe(true);
      }
  });

  it('does not show in another language elsewhere', () => {
    for (const tz of [
      'UTC',
      'America/New_York',
      'America/Montevideo',
      'America/Santiago',
      'Europe/Berlin',
      'Asia/Tokyo',
      undefined,
    ])
      expect(showsArgentinaCannabisCaution('Cannabis sativa', 'en', tz), String(tz)).toBe(false);
    expect(argentineTimeZone('America/Argentinax')).toBe(false);
  });

  it('needs a species that looks like cannabis', () => {
    for (const taxon of ['', undefined, 'Solanum lycopersicum', 'Tomate'])
      expect(showsArgentinaCannabisCaution(taxon, 'es', 'America/Argentina/Salta'), String(taxon)).toBe(false);
  });

  it('shows on the plant form and on the review screen before the seal button', () => {
    const flow = src('components/flow/LogFlow.tsx');
    const uses = flow.match(/showsArgentinaCannabisCaution\(draft\.taxon, tr\.lang\)/g) ?? [];
    expect(uses.length).toBe(2);
    // The review's: before the button that seals.
    const review = flow.slice(flow.indexOf('const Review: React.FC'));
    expect(review.indexOf('<ArgentinaCannabisCaution />')).toBeGreaterThan(0);
    expect(review.indexOf('<ArgentinaCannabisCaution />')).toBeLessThan(review.indexOf("t('app.log.seal')"));
    // The old Spanish-only check is gone.
    expect(flow).not.toMatch(/tr\.lang === 'es' && isCannabisRecord/);
  });
});

describe('the consent line under the seal button', () => {
  const ALL = { en, de, es, fr, ja };

  it('says it in all five languages, with one link', () => {
    expect(es['app.log.sealConsent']).toBe(
      'Al sellar, acepta que sus datos se traten en los Estados Unidos, como explica la <link>política de privacidad</link>.',
    );
    for (const [lang, d] of Object.entries(ALL)) {
      const v = (d as Record<string, string>)['app.log.sealConsent'];
      expect(v, lang).toBeTruthy();
      expect(v.match(/<link>[^<]+<\/link>/g)?.length, lang).toBe(1);
    }
    expect(en['app.log.sealConsent']).toMatch(/United States/);
    expect(de['app.log.sealConsent']).toMatch(/USA/);
    expect(fr['app.log.sealConsent']).toMatch(/États-Unis/);
    expect(ja['app.log.sealConsent']).toMatch(/米国/);
  });

  it('renders the line with its link to the privacy policy’s Argentina section', async () => {
    const { MemoryRouter } = await import('react-router-dom');
    const { SealConsentLine, SEAL_CONSENT_HREF } = await import('../components/flow/SealConsent');
    expect(SEAL_CONSENT_HREF).toBe('/privacy#argentina');
    const html = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        null,
        React.createElement(SealConsentLine, { text: es['app.log.sealConsent'] }),
      ),
    );
    expect(html).toContain('data-seal-consent');
    expect(html).toContain('id="seal-consent"');
    expect(html).toMatch(/<a [^>]*href="\/privacy#argentina"[^>]*>política de privacidad<\/a>/);
    expect(html.replace(/<style[^>]*>[^<]*<\/style>/g, '').replace(/<[^>]+>/g, '')).toBe(
      'Al sellar, acepta que sus datos se traten en los Estados Unidos, como explica la política de privacidad.',
    );
  });

  it('sits right under every seal button, is read with it, and adds nothing to tick', () => {
    const flow = src('components/flow/LogFlow.tsx');
    const review = flow.slice(flow.indexOf('const Review: React.FC'), flow.indexOf('const Stamp: React.FC'));
    const button = review.indexOf("t('app.log.seal')");
    expect(review.indexOf('<SealConsent />')).toBeGreaterThan(button);
    expect(review).toMatch(/' seal-consent'/);
    expect(review).not.toMatch(/Checkbox/);
    const doc = src('components/document/DocumentNew.tsx');
    expect(doc.indexOf('<SealConsent id="doc-seal-consent"')).toBeGreaterThan(doc.indexOf("t('app.doc.seal')"));
    expect(doc).toMatch(/aria-describedby="doc-seal-consent"/);
  });

  it('matches the privacy policy: consent is given expressly when sealing', async () => {
    const { policyEs } = await import('../i18n/privacy-policy/es');
    expect(policyEs['m.pp.ar.basis']).toMatch(/consentimiento, que da de forma expresa en ese paso/);
    // It doesn't claim to cover the visit logs, which start before any seal (review of #415).
    expect(policyEs['m.pp.ar.basis']).toMatch(
      /Como cualquier sitio web, este ve su dirección IP cuando usted lo abre\./,
    );
    expect(policyEs['m.pp.ar.basis']).toMatch(/así que la línea de consentimiento no lo cubre/);
    // The hosts process the address to deliver the page and we use those logs for nothing else (no art. 5(2)(d)
    // citation for the logs, legal audit M2); for the transfer abroad there is no agreement, said.
    expect(policyEs['m.pp.ar.basis']).toMatch(
      /Los proveedores guardan esos historiales para entregarle la página, y nosotros no los usamos para nada más\. Nuestro servidor de registros y nuestro patrocinador solo cuentan en memoria las solicitudes por dirección, para limitar el abuso\. No tenemos un acuerdo de cláusulas modelo con esos proveedores para esos historiales\./,
    );
    expect(policyEs['m.pp.ar.basis']).not.toMatch(/no abra este sitio/);
    expect(policyEs['m.pp.ar.basis']).toMatch(/Las firmamos a pedido, después de revisarlas\./);
    expect(policyEs['m.pp.ar.basis']).not.toMatch(/sin cambios/);
    // The same in every language: the visit logs said, their basis named, the clauses after review.
    const all = {
      en: (await import('../i18n/privacy-policy/en')).policyEn as Record<string, string>,
      de: (await import('../i18n/privacy-policy/de')).policyDe as Record<string, string>,
      fr: (await import('../i18n/privacy-policy/fr')).policyFr as Record<string, string>,
      ja: (await import('../i18n/privacy-policy/ja')).policyJa as Record<string, string>,
    };
    const AFTER_REVIEW = {
      en: /on request, after review/,
      de: /auf Anfrage, nach Prüfung/,
      fr: /sur demande, après examen/,
      ja: /確認したうえで署名します/,
    };
    for (const [lang, d] of Object.entries(all)) {
      expect(d['m.pp.ar.basis'], lang).toMatch(/Vercel/);
      expect(d['m.pp.ar.basis'], lang).toMatch(/IP/);
      expect(d['m.pp.ar.basis'], lang).not.toMatch(
        /don’t open this site|öffnen Sie diese Website nicht|n’ouvrez pas ce site|開かないでください/,
      );
      expect(d['m.pp.ar.basis'], lang).toMatch(/25\.326/);
      expect(d['m.pp.ar.basis'], lang).toMatch(AFTER_REVIEW[lang as keyof typeof AFTER_REVIEW]);
      expect(d['m.pp.ar.basis'], lang).not.toMatch(/unchanged|unverändert|sans modification|変更なし/);
    }
    expect(all.en['m.pp.ar.basis']).toContain(
      'Like any website, this one sees your IP address when you open it. Vercel, a US company, serves this site from servers in several regions, and Railway hosts our registry in the United States. Both keep it in their request logs. That happens before you seal anything, so the consent line doesn’t cover it. The hosts keep those logs to deliver the page, and we don’t use those logs for anything else. Our registry and sponsor only count requests per address in memory, to limit abuse. We have no model-clause agreement with those hosts for these logs.',
    );
    expect(src('components/site/PrivacyPolicy.tsx')).toMatch(/h2\('argentina', 'm\.pp\.ar\.t'\)/);
  });
});
