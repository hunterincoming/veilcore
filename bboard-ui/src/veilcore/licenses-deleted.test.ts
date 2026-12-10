// An agreement the registry refuses because its holder deleted it (code "deleted", in another
// tab or on another device) is removed here too, as the words say, and said in an agreement's
// words (ninth review KH9-7: it was said "removed here too" while it stayed, and was sent again
// on every save).
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { withoutDeleted, type License } from './licenses';
import { appEn } from '../i18n/app/en';
import { appDe } from '../i18n/app/de';
import { appEs } from '../i18n/app/es';
import { appFr } from '../i18n/app/fr';
import { appJa } from '../i18n/app/ja';

const lic = (id: string) => ({ id, state: 'active' }) as unknown as License;

describe('an agreement deleted elsewhere', () => {
  it('is removed here, and the refusal says so in an agreement’s words', () => {
    const { list, result } = withoutDeleted([lic('LIC-A'), lic('LIC-B')], {
      ok: false,
      refused: [
        { id: 'LIC-A', reason: 'deleted by its holder', words: 'app.plant.delete.gone', deleted: true },
        { id: 'LIC-B', reason: 'something else' },
      ],
    });
    expect(list.map((l) => l.id)).toEqual(['LIC-B']);
    expect(result.refused).toEqual([
      { id: 'LIC-A', reason: 'deleted by its holder', words: 'app.lic.deletedGone', deleted: true },
      { id: 'LIC-B', reason: 'something else' },
    ]);
  });

  it('changes nothing when nothing was deleted', () => {
    const before = [lic('LIC-A')];
    const r = { ok: true, refused: [] };
    expect(withoutDeleted(before, r)).toEqual({ list: before, result: r });
  });

  it('says it in all five languages, as an agreement removed here', () => {
    for (const [lang, d] of Object.entries({ en: appEn, de: appDe, es: appEs, fr: appFr, ja: appJa })) {
      expect((d as Record<string, string>)['app.lic.deletedGone'], lang).toBeTruthy();
    }
    expect(appEn['app.lic.deletedGone']).toMatch(/agreement[^.]*removed here too/);
  });
});
