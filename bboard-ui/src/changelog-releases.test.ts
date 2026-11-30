// CHANGELOG.md keeps up with veilcore.org. Every mainnet deploy commits a release list
// (releases/mainnet/<commit>.json). This fails when the changelog does not name a release that
// has one, so the pull request after a deploy cannot pass until the changelog has that release.
//
// A release is named by its section heading:
//
//   ## 30 Nov 2026: veilcore.org release `70f7bec`
//
// (the release list's date in UTC, and the first 7 characters of its commit), or, when it first
// carried none of the changes the changelog lists, by one line anywhere in the changelog with
// the words: release `70f7bec`. The 26 releases before this check that have no section are
// listed below (NO_SECTION_BEFORE_THE_CHECK); nothing is added to that list.
//
// On a push to main this only warns. The maintainer pushes the "Release list: mainnet" commit
// straight to main before the changelog can have its section, and the next deploy is refused
// unless CI passed on main (scripts/deploy-gate.mjs). On a pull request, and on your own
// computer, it fails.
// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

type Release = { commit: string; date: string };

/**
 * The releases from 18 October to 23 November 2026 that the changelog has no section for (it says
 * a release that first carried none of the changes it lists has none), written down when this
 * check began on 30 November 2026. Every other release must be named in the changelog. Never add
 * to this list: a later release with no listed change gets its one line in the changelog.
 */
const NO_SECTION_BEFORE_THE_CHECK = (
  '9907f94 c21d4b6 83ef248 6910731 a3377c6 72afd81 8f66c7a 23cd232 84f72f3 c8be597 32fc432 29aaf14 0783ced ' +
  '91094b7 1aa51e0 3bb9da1 870afd1 061bc67 d524b7c 81b0d61 88cff4b e9d0d4c 050c80c 77d4d2f 00aa271 97f4ec6'
).split(' ');
/** Nothing released from this day on is on the list above. */
const CHECK_BEGAN = '2026-11-30T00:00:00.000Z';

const short = (commit: string): string => commit.slice(0, 7);

/** A release list's date as a section heading writes it: "30 Nov 2026", in UTC. */
const headingDate = (iso: string): string => {
  const d = new Date(iso);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};

/** The heading a release's section has. */
const headingFor = (r: Release): string => `## ${headingDate(r.date)}: veilcore.org release \`${short(r.commit)}\``;

/** Every section heading that names a release: its line number, date as written, and commit. */
const releaseHeadings = (changelog: string): { line: number; date: string; sha: string; text: string }[] =>
  changelog.split('\n').flatMap((text, i) => {
    // Every heading that starts with a date is a release's; "[Unreleased]" and "Up to …" are not.
    if (!/^## \d/.test(text)) return [];
    const m = /^## (\d{1,2} [A-Z][a-z]{2} \d{4}): veilcore\.org release `([0-9a-f]{7})`$/.exec(text);
    return [{ line: i + 1, date: m?.[1] ?? '', sha: m?.[2] ?? '', text }];
  });

/** Every commit the changelog names with the words: release `<first 7 characters of the commit>`. */
const namedReleases = (changelog: string): string[] =>
  [...changelog.matchAll(/\brelease `([0-9a-f]{7})`/g)].map((m) => m[1]);

const isNamed = (r: Release, named: string[]): boolean => named.some((sha) => r.commit.startsWith(sha));

/** Section headings that don't match a release list: one plain line each. */
const headingProblems = (changelog: string, releases: Release[]): string[] =>
  releaseHeadings(changelog).flatMap((h) => {
    const at = `CHANGELOG.md line ${h.line}`;
    if (!h.sha) return [`${at}: "${h.text}" is not written like "## 30 Nov 2026: veilcore.org release \`70f7bec\`".`];
    const matches = releases.filter((r) => r.commit.startsWith(h.sha));
    if (matches.length !== 1) return [`${at}: no release list releases/mainnet/${h.sha}….json for "${h.text}".`];
    const want = headingDate(matches[0].date);
    return h.date === want
      ? []
      : [`${at}: release \`${h.sha}\` is dated ${want} in its release list (UTC), not ${h.date}.`];
  });

/** Releases the changelog does not name, oldest first. `noSection` are the ones let off. */
const missingReleases = (changelog: string, releases: Release[], noSection: string[] = []): Release[] => {
  const named = [...namedReleases(changelog), ...noSection];
  return [...releases].sort((a, b) => a.date.localeCompare(b.date)).filter((r) => !isNamed(r, named));
};

/** What to do about them, for whoever reads the failed check. */
const missingMessage = (missing: Release[]): string =>
  [
    `CHANGELOG.md is behind veilcore.org: ${missing.length === 1 ? 'a release is' : `${missing.length} releases are`} not in it.`,
    'Add a section for each, in order of date with the newest at the top, with exactly this heading:',
    '',
    ...[...missing].reverse().map((r) => `  ${headingFor(r)}      (releases/mainnet/${r.commit}.json)`),
    '',
    'Under it, list what that release first carried (for a new release, move the lines down from',
    '"## [Unreleased]").',
    'If a release first carried nothing the changelog lists, give it no section: add one line to the',
    `section of the release before it, with these words: release \`${short(missing[missing.length - 1].commit)}\` (${headingDate(missing[missing.length - 1].date)}) carried no change listed here.`,
    'Then check the README\'s status table and "Where it stands" still say what is live.',
    "A changelog-only pull request clears this; re-run other pull requests' checks after it merges.",
  ].join('\n');

/** A push to main: the release-list commit lands there before the changelog can name it. */
const onlyWarn = (env: Record<string, string | undefined>): boolean =>
  env.GITHUB_EVENT_NAME === 'push' && env.GITHUB_REF === 'refs/heads/main';

const mainnetReleases = (): Release[] => {
  const dir = path.join(ROOT, 'releases', 'mainnet');
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => {
      const m = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as {
        network?: string;
        commit?: string;
        date?: string;
      };
      if (m.network !== 'mainnet' || `${m.commit}.json` !== f || Number.isNaN(Date.parse(String(m.date))))
        throw new Error(`releases/mainnet/${f} is not a mainnet release list named after its commit, with a date`);
      return { commit: String(m.commit), date: String(m.date) };
    });
};

describe('CHANGELOG.md keeps up with veilcore.org', () => {
  const changelog = fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8');
  let cached: Release[] | undefined;
  const all = (): Release[] => (cached ??= mainnetReleases());

  it('has release lists to read, and sections that name releases', () => {
    expect(all().length).toBeGreaterThan(50);
    expect(releaseHeadings(changelog).length).toBeGreaterThan(20);
  });

  it("every release section's heading matches a release list: its commit and its date (UTC)", () => {
    expect(headingProblems(changelog, all())).toEqual([]);
  });

  it('the list of old releases with no section is only those: real, unnamed, and from before the check', () => {
    expect(NO_SECTION_BEFORE_THE_CHECK.length).toBe(26);
    const named = namedReleases(changelog);
    for (const sha of NO_SECTION_BEFORE_THE_CHECK) {
      const found = all().filter((r) => r.commit.startsWith(sha));
      expect(found.length, `releases/mainnet/${sha}….json`).toBe(1);
      expect(found[0].date < CHECK_BEGAN, `${sha} is from before the check`).toBe(true);
      expect(isNamed(found[0], named), `${sha} is named in CHANGELOG.md, so take it off the list`).toBe(false);
    }
  });

  it('names every mainnet release (on a push to main this only warns)', () => {
    const missing = missingReleases(changelog, all(), NO_SECTION_BEFORE_THE_CHECK);
    if (missing.length === 0) return;
    const message = missingMessage(missing);
    if (onlyWarn(process.env)) {
      // GitHub shows this on the run's page; the next pull request fails until it is done.
      // Written straight to the output: the test runner doesn't print a passing test's console.
      fs.writeSync(
        1,
        `\n::warning file=CHANGELOG.md,title=CHANGELOG.md is behind veilcore.org::${message.replace(/\n/g, '%0A')}\n`,
      );
      return;
    }
    expect.fail(message);
  });
});

describe('the changelog check itself', () => {
  const A = { commit: 'a'.repeat(40), date: '2026-12-01T10:00:00.000Z' };
  const B = { commit: 'b'.repeat(40), date: '2026-12-02T23:30:00.000Z' };
  const C = { commit: 'c'.repeat(40), date: '2026-12-05T00:10:00.000Z' };
  const section = (r: Release): string => `${headingFor(r)}\n\n- Something.\n`;

  it('passes when every release has a section, or is on the list of old ones without', () => {
    expect(missingReleases(`# Changelog\n\n${section(C)}\n${section(B)}\n${section(A)}`, [A, B, C])).toEqual([]);
    expect(missingReleases(`# Changelog\n\n${section(C)}\n${section(A)}`, [A, B, C], ['bbbbbbb'])).toEqual([]);
  });

  it('reports a release in the middle that has no section', () => {
    expect(missingReleases(`# Changelog\n\n${section(C)}\n${section(A)}`, [A, B, C])).toEqual([B]);
  });

  it('reports every release not named, with the heading to add', () => {
    const missing = missingReleases(`# Changelog\n\n${section(A)}`, [C, A, B]);
    expect(missing).toEqual([B, C]);
    const message = missingMessage(missing);
    expect(message).toContain('## 5 Dec 2026: veilcore.org release `ccccccc`');
    expect(message).toContain('## 2 Dec 2026: veilcore.org release `bbbbbbb`');
    expect(message).toContain(`releases/mainnet/${C.commit}.json`);
    expect(message.indexOf('ccccccc')).toBeLessThan(message.indexOf('bbbbbbb'));
  });

  it('reports every release when the changelog names none', () => {
    expect(missingReleases('# Changelog\n', [A, B])).toEqual([A, B]);
  });

  it('takes one line for a release that carried no listed change', () => {
    const changelog = `# Changelog\n\n${section(B)}\n${section(A)}\nThe release \`ccccccc\` (5 Dec 2026) carried no change listed here.\n`;
    expect(missingReleases(changelog, [A, B, C])).toEqual([]);
  });

  it('does not take a commit mentioned without the word "release" before it', () => {
    expect(missingReleases(`# Changelog\n\n${section(A)}\n- Fixed in \`bbbbbbb\`.\n`, [A, B])).toEqual([B]);
    // Only 7 hex characters name a release: the changelog's own placeholder never does.
    expect(namedReleases('release `xxxxxxx` (DD Mon YYYY) carried no change listed here.')).toEqual([]);
    expect(namedReleases(`release \`${B.commit}\``)).toEqual([]);
  });

  it('refuses a heading with a wrong date, an unknown commit, or another shape', () => {
    expect(headingProblems(section(B), [A, B])).toEqual([]);
    expect(headingProblems('## 3 Dec 2026: veilcore.org release `bbbbbbb`\n', [A, B])).toEqual([
      'CHANGELOG.md line 1: release `bbbbbbb` is dated 2 Dec 2026 in its release list (UTC), not 3 Dec 2026.',
    ]);
    expect(headingProblems('## 2 Dec 2026: veilcore.org release `ddddddd`\n', [A, B])[0]).toContain('no release list');
    expect(headingProblems('## 2 December 2026, release bbbbbbb\n', [A, B])[0]).toContain('is not written like');
    expect(headingProblems('## [Unreleased]\n\n## Up to 17 Oct 2026: before release lists\n', [A, B])).toEqual([]);
  });

  it('only warns on a push to main; fails on a pull request and on your own computer', () => {
    expect(onlyWarn({ GITHUB_EVENT_NAME: 'push', GITHUB_REF: 'refs/heads/main' })).toBe(true);
    expect(onlyWarn({ GITHUB_EVENT_NAME: 'pull_request', GITHUB_REF: 'refs/pull/1/merge' })).toBe(false);
    expect(onlyWarn({ GITHUB_EVENT_NAME: 'push', GITHUB_REF: 'refs/heads/some-branch' })).toBe(false);
    expect(onlyWarn({})).toBe(false);
  });
});
