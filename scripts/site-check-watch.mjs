// node scripts/site-check-watch.mjs <url>
//
// The scheduled check of veilcore.org (.github/workflows/site-check.yaml): check:site
// (scripts/check-site.mjs), plus what a check run by a person doesn't need:
//
//   - the site must say it is a mainnet release;
//   - the release it serves must be the NEWEST release list on main (releases/mainnet/, newest
//     by the list's own date, which the deploy wrote on the maintainer's Mac). A site serving an
//     older release, even a real one, fails: that is a downgrade;
//   - the timing of a deploy is waited out, never skipped. `npm run deploy:mainnet` deploys, then
//     "Release list: mainnet" is pushed. So, for a short while, the site can serve a release whose
//     list isn't on main yet, or still serve the older release just after a newer list was pushed
//     (Vercel moving its alias). Either way: fetch main again and look again, every 5 minutes, for
//     up to 45 minutes in all; still not right then, fail. Nothing the site says can shorten this
//     (its release date is the host's to set), so a changed or downgraded site still fails, later;
//   - a file that differs is checked once more 2 minutes later, so a check made while Vercel swaps
//     the alias doesn't raise a false alarm. A real difference is still there, and fails;
//   - a site that can't be read is tried 3 times, 2 minutes apart.
//
// Exit 0: the site is the newest release and matches its list. 1: anything else.
// It shows what this runner was sent, not what everyone was sent (as check-site.mjs says).
// SPDX-License-Identifier: Apache-2.0

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { checkSite } from './check-site.mjs';
import { isManifest, readRelease } from './release-check.mjs';

export const NETWORK = 'mainnet';
export const WAIT_STEP_MIN = 5;
export const WAIT_MAX_MIN = 45;
export const RECHECK_MIN = 2;
export const UNREADABLE_TRIES = 3;

/**
 * The newest release list in this checkout for `network`, by the date the deploy wrote into it.
 * @returns {{ commit: string, date: string, file: string } | undefined}
 */
export const newestList = (repoRoot, network = NETWORK) => {
  const dir = join(repoRoot, 'releases', network);
  if (!existsSync(dir)) return undefined;
  let best;
  for (const name of readdirSync(dir)) {
    if (!name.endsWith('.json')) continue;
    const file = join(dir, name);
    let m;
    try {
      m = JSON.parse(readFileSync(file, 'utf8'));
    } catch {
      continue;
    }
    if (!isManifest(m) || m.network !== network || `${m.commit}.json` !== name) continue;
    const t = Date.parse(m.date);
    if (!Number.isFinite(t)) continue;
    if (!best || t > best.t || (t === best.t && m.commit > best.commit)) best = { commit: m.commit, date: m.date, file, t };
  }
  return best && { commit: best.commit, date: best.date, file: best.file };
};

/** Fetch main again and take its release lists (the runner's checkout is thrown away after). */
const refreshFromMain = (repoRoot) => {
  execFileSync('git', ['fetch', '--no-tags', '--depth=1', 'origin', 'main'], { cwd: repoRoot, stdio: 'inherit' });
  execFileSync('git', ['checkout', 'FETCH_HEAD', '--', 'releases'], { cwd: repoRoot, stdio: 'inherit' });
};

/**
 * The whole scheduled check, for the command and for tests (`sleep` and `refresh` are given).
 * @returns {Promise<{ code: 0 | 1, lines: string[] }>}
 */
export const watchSite = async (
  url,
  {
    repoRoot = process.cwd(),
    fetchImpl = fetch,
    routes,
    sleep = (min) => new Promise((ok) => setTimeout(ok, min * 60_000)),
    refresh = () => refreshFromMain(repoRoot),
    log = () => {},
  } = {},
) => {
  const lines = [];
  const say = (l) => {
    lines.push(l);
    log(l);
  };
  const site = String(url ?? '').trim().replace(/\/+$/, '');
  let waited = 0;
  let unreadable = 0;
  let rechecked = false;
  const waitForMain = async (why) => {
    if (waited >= WAIT_MAX_MIN) return false;
    say(`${why} Fetching main again in ${WAIT_STEP_MIN} minutes (waited ${waited} of ${WAIT_MAX_MIN}).`);
    await sleep(WAIT_STEP_MIN);
    waited += WAIT_STEP_MIN;
    try {
      refresh();
    } catch (e) {
      say(`Could not fetch main (${e instanceof Error ? e.message : String(e)}).`);
    }
    return true;
  };
  const unreadableAgain = async (problem) => {
    unreadable += 1;
    say(problem);
    if (unreadable >= UNREADABLE_TRIES) return false;
    say(`Nothing could be checked this time. Trying again in ${RECHECK_MIN} minutes.`);
    await sleep(RECHECK_MIN);
    return true;
  };

  for (;;) {
    const r = await readRelease(site, fetchImpl);
    if (!r.ok) {
      if (await unreadableAgain(r.problem)) continue;
      say(`FAIL: ${site} could not be checked ${UNREADABLE_TRIES} times in a row.`);
      return { code: 1, lines };
    }
    const { network, commit } = r.release;
    if (network !== NETWORK) {
      say(`FAIL: ${site} says it is a ${network} release, not ${NETWORK}.`);
      return { code: 1, lines };
    }
    const newest = newestList(repoRoot);
    const own = join(repoRoot, 'releases', NETWORK, `${commit}.json`);
    if (!existsSync(own)) {
      if (await waitForMain(`${site} serves release ${commit}, and main has no release list for it yet: a deploy may have just happened.`))
        continue;
      say(
        `FAIL: ${site} serves release ${commit}, and main still has no release list for it after ${WAIT_MAX_MIN} minutes. If you just deployed, push the release list ("Release list: mainnet") and run this again. If you didn't deploy, someone else changed the site.`,
      );
      return { code: 1, lines };
    }
    if (!newest || newest.commit !== commit) {
      if (await waitForMain(`${site} serves release ${commit}, which is not the newest release list on main (${newest?.commit}, ${newest?.date}): a deploy may be under way.`))
        continue;
      say(
        `FAIL: ${site} still serves release ${commit} after ${WAIT_MAX_MIN} minutes, not the newest release list on main (${newest?.commit}, ${newest?.date}). An older release is a downgrade: if you rolled back on purpose, say so in a new release; otherwise someone changed the site.`,
      );
      return { code: 1, lines };
    }
    // Checked against the newest list itself: if the site moved on meanwhile, check:site says so.
    const out = await checkSite(site, { manifestFile: newest.file, repoRoot, fetchImpl, routes });
    for (const l of out.lines) say(l);
    if (out.code === 0) return { code: 0, lines };
    if (out.code === 1) {
      if (!rechecked) {
        rechecked = true;
        say(`Something differs. Checking once more in ${RECHECK_MIN} minutes, in case Vercel was moving its alias.`);
        await sleep(RECHECK_MIN);
        continue;
      }
      say(`FAIL: ${site} differs from its release list, twice, ${RECHECK_MIN} minutes apart.`);
      return { code: 1, lines };
    }
    if (await unreadableAgain('check:site could not check the site this time.')) continue;
    say(`FAIL: ${site} could not be checked ${UNREADABLE_TRIES} times in a row.`);
    return { code: 1, lines };
  }
};

const main = async () => {
  const url = process.argv[2];
  if (!url) {
    console.error('usage: node scripts/site-check-watch.mjs <the site’s address>');
    process.exit(1);
  }
  const { code, lines } = await watchSite(url, { log: (l) => console.log(l) });
  const fail = lines.findLast((l) => l.startsWith('FAIL: '));
  if (code !== 0 && fail) console.log(`::error title=veilcore.org check failed::${fail.slice(6).replace(/[\r\n%]/g, ' ')}`);
  process.exit(code);
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
