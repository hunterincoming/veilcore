// After a mainnet deploy: name the new release in CHANGELOG.md, so the pull requests after it pass
// bboard-ui/src/changelog-releases.test.ts without a separate changelog-only pull request.
//
// Run by npm run deploy:mainnet once veilcore.org serves the release, with the date and commit of
// its release list (releases/mainnet/<commit>.json). The rules are the test's (and the
// changelog's own header):
//   - if "## [Unreleased]" has entries, a heading for the release goes directly under it:
//       ## 16 Dec 2026: veilcore.org release `abcdef1`
//     (the release list's date in UTC, the first 7 characters of its commit), so those entries
//     become the release's section;
//   - if it has none, one line goes at the end of the newest release's section:
//       The release `abcdef1` (16 Dec 2026) carried no change listed here.
//   - if the changelog already names the release (a second run, or the same commit deployed
//     again), nothing is added; only the date in its heading or line is set to the release
//     list's, as the test checks it.
// A changelog it can't read that way is refused with the reason, and the file is left as it was.
// It writes nothing else and commits nothing.
//
// Only mainnet: the changelog follows veilcore.org, and the test reads releases/mainnet only.
// npm run deploy:test (releases/preprod) leaves CHANGELOG.md alone.
// SPDX-License-Identifier: Apache-2.0

import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const CHANGELOG = 'CHANGELOG.md';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** A release list's date as the changelog writes it: "16 Dec 2026", in UTC. */
export const headingDate = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) throw new Error(`not a date: ${iso}`);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};

const check = ({ commit, date }) => {
  if (!/^[0-9a-f]{40}$/.test(commit ?? '')) throw new Error(`not a git commit: ${commit}`);
  headingDate(date);
};

/** The section heading for a release. */
export const releaseHeading = ({ commit, date }) => `## ${headingDate(date)}: veilcore.org release \`${commit.slice(0, 7)}\``;

/** The one line for a release that carried no listed change. */
export const noChangeLine = ({ commit, date }) =>
  `The release \`${commit.slice(0, 7)}\` (${headingDate(date)}) carried no change listed here.`;

const UNRELEASED = '## [Unreleased]';
/** A release heading, as the test reads it. */
const RELEASE_HEADING = /^## (\d{1,2} [A-Z][a-z]{2} \d{4}): veilcore\.org release `([0-9a-f]{7})`$/;
/** How the test finds a release named anywhere: release `<7 hex>`. */
const NAMED = /\brelease `([0-9a-f]{7})`/g;

const refuse = (why) => {
  throw new Error(`CHANGELOG.md was not changed: ${why}`);
};

/**
 * The changelog with `release` named in it, by the rules above.
 * @returns {{ text: string, change: 'heading' | 'no-change-line' | 'already' | 'date-updated', line: string }}
 */
export const changelogWithRelease = (text, release) => {
  check(release);
  const short = release.commit.slice(0, 7);
  const lines = text.split('\n');
  if (text.includes('\r')) refuse('it has Windows line endings (\\r\\n); save it with \\n only.');

  // Every heading that starts with a date must be a release heading (the test refuses others too).
  lines.forEach((l, i) => {
    if (/^## \d/.test(l) && !RELEASE_HEADING.test(l))
      refuse(`line ${i + 1}, "${l}", is not written like "## 16 Dec 2026: veilcore.org release \`abcdef1\`".`);
  });
  const unreleased = lines.flatMap((l, i) => (l.trimEnd() === UNRELEASED ? [i] : []));
  if (unreleased.length !== 1)
    refuse(`it needs exactly one "${UNRELEASED}" heading, and has ${unreleased.length}.`);
  const u = unreleased[0];
  const firstRelease = lines.findIndex((l) => RELEASE_HEADING.test(l));
  if (firstRelease !== -1 && firstRelease < u) refuse(`"${UNRELEASED}" must come before every release section.`);

  // Already named (run twice, or the same commit deployed again): add nothing, keep the date right.
  const named = [...text.matchAll(NAMED)].filter((m) => m[1] === short);
  if (named.length > 0) {
    const want = headingDate(release.date);
    let updated = false;
    const out = lines.map((l) => {
      const h = RELEASE_HEADING.exec(l);
      if (h && h[2] === short && h[1] !== want) {
        updated = true;
        return releaseHeading(release);
      }
      const n = l.replace(new RegExp(`(\\brelease \`${short}\` \\()(\\d{1,2} [A-Z][a-z]{2} \\d{4})(\\) carried no change)`), (all, a, d, b) =>
        d === want ? all : ((updated = true), `${a}${want}${b}`),
      );
      return n;
    });
    return updated
      ? { text: out.join('\n'), change: 'date-updated', line: `release \`${short}\` was named already; its date is now ${want}` }
      : { text, change: 'already', line: `release \`${short}\` is named already` };
  }

  // What is under [Unreleased]: up to the next "## " heading.
  let end = lines.findIndex((l, i) => i > u && l.startsWith('## '));
  if (end === -1) end = lines.length;
  const body = lines.slice(u + 1, end).filter((l) => l.trim() !== '');
  if (body.length > 0) {
    if (!body.some((l) => /^[-*] /.test(l)))
      refuse(`"${UNRELEASED}" has text but no list of changes ("- …"); tidy it, then name release \`${short}\` by hand.`);
    const heading = releaseHeading(release);
    const out = [...lines.slice(0, u + 1), '', heading, ...lines.slice(u + 1)];
    return { text: out.join('\n'), change: 'heading', line: heading };
  }

  // No entries: one line at the end of the newest release's section.
  if (firstRelease === -1) refuse(`"${UNRELEASED}" is empty and there is no release section to add the line for release \`${short}\` to.`);
  let next = lines.findIndex((l, i) => i > firstRelease && l.startsWith('## '));
  if (next === -1) next = lines.length;
  let last = next - 1;
  while (last > firstRelease && lines[last].trim() === '') last -= 1;
  const line = noChangeLine(release);
  const out = [...lines.slice(0, last + 1), '', line, ...lines.slice(last + 1)];
  return { text: out.join('\n'), change: 'no-change-line', line };
};

/**
 * Name `release` in `repoRoot`/CHANGELOG.md. The file is replaced in one step (written beside it,
 * then renamed), so it is either the old file or the new one, never half of either.
 */
export const updateChangelog = ({ repoRoot = process.cwd(), commit, date }) => {
  const file = join(repoRoot, CHANGELOG);
  const before = readFileSync(file, 'utf8');
  const result = changelogWithRelease(before, { commit, date });
  if (result.text !== before) {
    const tmp = `${file}.${process.pid}.tmp`;
    try {
      writeFileSync(tmp, result.text);
      renameSync(tmp, file);
    } finally {
      // Gone after the rename; left only if writing or renaming failed.
      rmSync(tmp, { force: true });
    }
  }
  return result;
};

/** What the maintainer commits after a mainnet deploy: the release list and the changelog together. */
export const COMMIT_COMMAND = 'git add releases CHANGELOG.md && git commit -m "Release list: mainnet" && git push';
