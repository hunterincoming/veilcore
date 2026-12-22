// node --test scripts/deploy-mainnet.test.mjs
// SPDX-License-Identifier: Apache-2.0
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MAINNET_DOMAINS, MAINNET_REGISTRY, chainEnv, changelogAfterDeploy, changelogResult, deployOneLiner, shellQuote, httpsOrigin, mainnetClaims, registryAddress, sponsorProblem } from './deploy-mainnet.mjs';
import { COMMIT_COMMAND, changelogWithRelease, updateChangelog } from './changelog-release.mjs';
import { readProofFiles } from './proof-files.mjs';
import { bundlePackage, fetchKeysCommand } from './contracts-package.mjs';

const PIN = 'a04de0a2684f3713276325649540c7278ffd07cba8b014e7489844f319a02347';

test('without a sponsor the site sends nothing, and no leftover indexer reaches the build', () => {
  assert.deepEqual(chainEnv(undefined, undefined, PIN), {
    VITE_REAL_CHAIN: '',
    VITE_SPONSOR_URL: '',
    VITE_REAL_CHAIN_CONTRACT_ADDRESS: '',
    VITE_INDEXER_URL: '',
    VITE_INDEXER_WS_URL: '',
  });
});

test('with a sponsor: the pinned contract, and the indexer through the relay, https and wss', () => {
  assert.deepEqual(chainEnv('https://relay.example.org/indexer/', 'https://s.example.org', PIN), {
    VITE_REAL_CHAIN: '1',
    VITE_SPONSOR_URL: 'https://s.example.org',
    VITE_REAL_CHAIN_CONTRACT_ADDRESS: PIN,
    VITE_INDEXER_URL: 'https://relay.example.org/indexer',
    VITE_INDEXER_WS_URL: 'wss://relay.example.org/indexer/ws',
  });
  assert.throws(() => chainEnv(undefined, 'https://s.example.org', PIN), /needs VITE_INDEXER_RELAY_URL/);
});

test('the sponsor address must be plain https', () => {
  assert.equal(httpsOrigin('X', ' https://s.example.org/ '), 'https://s.example.org');
  assert.equal(httpsOrigin('X', ''), undefined);
  assert.throws(() => httpsOrigin('X', 'http://s.example.org'), /plain https/);
  assert.throws(() => httpsOrigin('X', 'https://s.example.org/?project_id=x'), /plain https/);
});

test('the sponsor must say mainnet, the pinned contract and synced', () => {
  const ok = { network: 'mainnet', contractAddress: PIN, synced: true, anchorer: { enabled: true } };
  assert.equal(sponsorProblem(ok, PIN), undefined);
  assert.match(sponsorProblem({ ...ok, network: 'preprod' }, PIN), /not mainnet/);
  assert.match(sponsorProblem({ ...ok, contractAddress: 'ab'.repeat(32) }, PIN), /not VeilCore's/);
  assert.match(sponsorProblem({ ...ok, synced: false }, PIN), /still syncing/);
  assert.match(sponsorProblem(undefined, PIN), /did not answer/);
  assert.match(sponsorProblem({ ...ok, anchorer: { enabled: false } }, PIN), /anchoring job is off/);
});

test('with licenses switched on, the sponsor must pay for license transactions', () => {
  const ok = { network: 'mainnet', contractAddress: PIN, synced: true, anchorer: { enabled: true } };
  assert.equal(sponsorProblem(ok, PIN, false), undefined);
  assert.match(sponsorProblem(ok, PIN, true), /does not pay for license transactions/);
  assert.match(sponsorProblem({ ...ok, agreements: false }, PIN, true), /does not pay for license transactions/);
  assert.equal(sponsorProblem({ ...ok, agreements: true }, PIN, true), undefined);
});

test('the Vercel token comes from the environment or the keychain, and only into Vercel calls', async () => {
  const { vercelToken } = await import('./vercel-token.mjs');
  assert.equal(vercelToken({ VERCEL_TOKEN: ' abc ' }), 'abc');
  const read = () => 'fromkeychain\n';
  if (process.platform === 'darwin') assert.equal(vercelToken({}, read), 'fromkeychain');
  else assert.equal(vercelToken({}, read), undefined);
  const src = (await import('node:fs')).readFileSync(new URL('./deploy-mainnet.mjs', import.meta.url), 'utf8');
  assert.match(src, /delete env\.VERCEL_TOKEN;/);
});

test('claims: on only when the sponsor pays for VeilCore\'s pinned claims contract, with its keys among the pinned proof files', () => {
  const CLAIMS = 'ef763eb4ad1846b716dbfa90c00560a9a943ffb4d1fc638b0707df5adefd070d';
  const all = () => true;
  assert.deepEqual(mainnetClaims({}, CLAIMS, all), {
    ok: true,
    address: '',
    line: 'Claims: off (the sponsor names no claims contract).',
  });
  assert.equal(mainnetClaims({ claimsAddress: CLAIMS.toUpperCase() }, CLAIMS, all).address, CLAIMS);
  assert.match(mainnetClaims({ claimsAddress: 'ab'.repeat(32) }, CLAIMS, all).problem, /not VeilCore's claims contract/);
  assert.match(mainnetClaims({ claimsAddress: CLAIMS }, '', all).problem, /no claims contract is pinned/);
  assert.match(mainnetClaims({ claimsAddress: CLAIMS }, CLAIMS, (f) => !f.endsWith('.prover')).problem, /proving keys .*proof-files\.json/);
  assert.match(mainnetClaims({ claimsAddress: CLAIMS }, CLAIMS, (f) => !f.includes('2p16')).problem, /k=15 and k=16/);
  // The site's own pins carry everything claims need.
  const table = readProofFiles();
  assert.equal(mainnetClaims({ claimsAddress: CLAIMS }, CLAIMS, (f) => Object.hasOwn(table.files, f)).ok, true);
});

test('the registry address: production when unset, any plain https address when set, nothing else', () => {
  assert.equal(MAINNET_REGISTRY, 'https://veilcore-api-production.up.railway.app');
  assert.equal(registryAddress(undefined), MAINNET_REGISTRY);
  assert.equal(registryAddress('  '), MAINNET_REGISTRY);
  assert.equal(registryAddress(' https://r.example.org/ '), 'https://r.example.org');
  assert.throws(() => registryAddress('http://r.example.org'), /VEILCORE_MAINNET_REGISTRY must be a plain https address/);
  assert.throws(() => registryAddress('r.example.org'), /VEILCORE_MAINNET_REGISTRY is not an address/);
  assert.throws(() => registryAddress('https://r.example.org/?token=x'), /plain https/);
  const src = readFileSync(new URL('./deploy-mainnet.mjs', import.meta.url), 'utf8');
  // One address for the preflight, the build and the page's connect-src; no other one in the code.
  assert.match(src, /VITE_API_BASE: registry,\n\s+VEILCORE_API_ORIGIN: registry,/);
  assert.equal(src.split('veilcore-api-production.up.railway.app').length, 2);
});

test('two-record claims on: only against a sponsor that lists both, with their files pinned (two-record-claims.mjs)', async () => {
  const { twoRecordClaimsOn, twoRecordProblem, TWO_RECORD_FILES } = await import('./two-record-claims.mjs');
  const all = () => true;
  const CLAIMS = 'cd'.repeat(32);
  const newSponsor = { claims: true, claimsAddress: CLAIMS, claimsCircuits: ['proveRange', 'proveValue', 'proveAttested', 'proveDistinct', 'proveUnchanged'] };
  // Off: nothing is checked, whatever the sponsor runs.
  assert.equal(twoRecordProblem(false, undefined, () => false), undefined);
  assert.equal(twoRecordProblem(false, { claims: true, claimsAddress: CLAIMS }, all), undefined);
  // On, against the new sponsor with the files pinned: goes ahead.
  assert.equal(twoRecordProblem(true, newSponsor, all), undefined);
  // On, against a sponsor running older code: "claims": true alone is not enough.
  assert.match(twoRecordProblem(true, { claims: true, claimsAddress: CLAIMS }, all), /does not pay for proveDistinct and proveUnchanged.*claimsCircuits/);
  assert.match(twoRecordProblem(true, { ...newSponsor, claimsCircuits: ['proveRange', 'proveDistinct'] }, all), /does not pay for proveUnchanged/);
  assert.match(twoRecordProblem(true, { ...newSponsor, claimsAddress: undefined, claimsCircuits: [] }, all), /does not pay for/);
  assert.match(twoRecordProblem(true, undefined, all), /need the sponsor/);
  // On, with a file unpinned.
  for (const f of TWO_RECORD_FILES)
    assert.match(twoRecordProblem(true, newSponsor, (p) => p !== f), new RegExp(f.replace(/[.]/g, '\\.')));
  // This checkout pins them all, and has the switch on (veilcore.org and the test site, 30 Nov 2026: copy.ts sets
  // it per network, which is not the literal `false`), so both deploys check the live sponsor.
  const table = JSON.parse(readFileSync(new URL('../bboard-ui/src/veilcore/chain/proof-files.json', import.meta.url), 'utf8'));
  assert.equal(twoRecordProblem(true, newSponsor, (f) => Object.hasOwn(table.files, f)), undefined);
  assert.equal(twoRecordClaimsOn(), true);
  assert.equal(twoRecordClaimsOn('export const TWO_RECORD_CLAIMS_SPONSORED = true;'), true);
});

test('the two-record switch fails closed: off only when its value is exactly false, refused when unreadable', async () => {
  const { twoRecordClaimsOn } = await import('./two-record-claims.mjs');
  const D = 'export const TWO_RECORD_CLAIMS_SPONSORED';
  for (const off of [`${D} = false;`, `${D}: boolean = false;`, `${D} =\n  false;`, `${D} = false`, `/** x */\n${D}  =  false ;\nexport const OTHER = true;`])
    assert.equal(twoRecordClaimsOn(off), false, off);
  for (const on of [
    `${D} = true;`,
    `${D}: boolean = true;`,
    `${D} = true as const;`,
    `${D} =\n  true;`,
    `${D} = !false;`,
    `${D} = import.meta.env.VITE_TWO_RECORD === '1';`,
    `${D} = true`,
    `${D} = false as boolean;`,
    `${D} = Boolean(0);`,
  ])
    assert.equal(twoRecordClaimsOn(on), true, on);
  for (const unreadable of ['', '// TWO_RECORD_CLAIMS_SPONSORED = false', `${D} = false;\n${D} = true;`, 'const TWO_RECORD_CLAIMS_SPONSORED = false;'])
    assert.throws(() => twoRecordClaimsOn(unreadable), /Could not read TWO_RECORD_CLAIMS_SPONSORED/, unreadable);
});

test('the deploy points both veilcore.org and www.veilcore.org at the new deployment (docs/ops/deploying.md)', () => {
  // www keeps serving the app: people's records, keys and passkeys from www are only there.
  const src = readFileSync(new URL('./deploy-mainnet.mjs', import.meta.url), 'utf8');
  const code = src.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
  assert.deepEqual(MAINNET_DOMAINS, ['veilcore.org', 'www.veilcore.org']);
  // The one upload names exactly that list (vercel-api-deploy.test.mjs checks it moves and reads back both).
  assert.match(code, /await deployPrebuilt\(\{[^}]*production: true,\s*domains: MAINNET_DOMAINS,/);
});

// The changelog after a deploy (scripts/changelog-release.mjs), on the fixtures in
// scripts/fixtures/changelog. The rules are bboard-ui/src/changelog-releases.test.ts's.
const FIX = new URL('./fixtures/changelog/', import.meta.url);
const fixture = (name) => readFileSync(new URL(name, FIX), 'utf8');
// 02:10 UTC on 17 Dec is still 16 Dec in New Jersey: the changelog takes the UTC date.
const REL = { commit: 'c'.repeat(40), date: '2026-12-17T02:10:00.000Z' };
const HEADING = '## 17 Dec 2026: veilcore.org release `ccccccc`';
/** How the changelog test finds a release named anywhere. */
const named = (text) => [...text.matchAll(/\brelease `([0-9a-f]{7})`/g)].map((m) => m[1]);
const count = (text, s) => text.split(s).length - 1;

test('changelog: entries under [Unreleased] get the release heading directly under it, in UTC', () => {
  const before = fixture('entries.md');
  const r = changelogWithRelease(before, REL);
  assert.equal(r.change, 'heading');
  assert.equal(r.line, HEADING);
  assert.ok(
    r.text.includes(`## [Unreleased]\n\n${HEADING}\n\n- Seal a document: plainer form.\n- Licenses: a revoked license is refused.\n  Second line of the same entry.\n\n## 15 Dec 2026`),
    r.text,
  );
  // Nothing else moved: take the heading out and it is the file as it was.
  assert.equal(r.text.replace(`\n${HEADING}\n`, ''), before);
  assert.deepEqual(named(r.text), ['ccccccc', 'aaaaaaa']);
});

test('changelog: no entries under [Unreleased] adds one line at the end of the newest release section', () => {
  const before = fixture('no-entries.md');
  const r = changelogWithRelease(before, REL);
  assert.equal(r.change, 'no-change-line');
  assert.equal(r.line, 'The release `ccccccc` (17 Dec 2026) carried no change listed here.');
  assert.ok(r.text.includes(`release \`aaaaaaa\`\n\n- Something older.\n\n${r.line}\n\n## 14 Dec 2026`), r.text);
  assert.equal(count(r.text, '## '), count(before, '## '), 'no heading added');
  assert.deepEqual(named(r.text).sort(), ['aaaaaaa', 'bbbbbbb', 'ccccccc']);
  // A second release with nothing listed goes after it, in the same section.
  const D = { commit: 'd'.repeat(40), date: '2026-12-18T09:00:00.000Z' };
  const r2 = changelogWithRelease(r.text, D);
  assert.ok(r2.text.includes(`${r.line}\n\nThe release \`ddddddd\` (18 Dec 2026) carried no change listed here.\n\n## 14 Dec`), r2.text);
});

test('changelog: run twice, or the same commit deployed again, never adds a second heading or line', () => {
  for (const name of ['entries.md', 'no-entries.md']) {
    const once = changelogWithRelease(fixture(name), REL).text;
    const twice = changelogWithRelease(once, REL);
    assert.equal(twice.change, 'already', name);
    assert.equal(twice.text, once, name);
    assert.equal(count(twice.text, 'release `ccccccc`'), 1, name);
  }
  const headed = fixture('already-headed.md');
  const same = changelogWithRelease(headed, { ...REL, date: '2026-12-16T15:00:00.000Z' });
  assert.equal(same.change, 'already');
  assert.equal(same.text, headed);
  // Deployed again on a later day: the release list's date changed, and the test checks the heading against it.
  const later = changelogWithRelease(headed, REL);
  assert.equal(later.change, 'date-updated');
  assert.equal(later.text, headed.replace('## 16 Dec 2026: veilcore.org release `ccccccc`', HEADING));
  const line = changelogWithRelease(fixture('no-entries.md'), { ...REL, date: '2026-12-16T15:00:00.000Z' }).text;
  assert.equal(changelogWithRelease(line, REL).text, line.replace('(16 Dec 2026) carried', '(17 Dec 2026) carried'));
});

test('changelog: a malformed changelog is refused with the reason, and the file is not touched', () => {
  const dir = mkdtempSync(join(tmpdir(), 'changelog-'));
  try {
    const cases = [
      ['malformed-no-unreleased.md', /exactly one "## \[Unreleased\]" heading, and has 0/],
      ['malformed-heading.md', /line \d+, "## 15 December 2026, release aaaaaaa", is not written like/],
    ];
    for (const [name, why] of cases) {
      const before = fixture(name);
      writeFileSync(join(dir, 'CHANGELOG.md'), before);
      assert.throws(() => updateChangelog({ repoRoot: dir, ...REL }), (e) => /^CHANGELOG\.md was not changed: /.test(e.message) && why.test(e.message), name);
      assert.equal(readFileSync(join(dir, 'CHANGELOG.md'), 'utf8'), before, name);
      assert.deepEqual(readdirSync(dir), ['CHANGELOG.md'], 'no half-written file left beside it');
    }
    const entries = fixture('entries.md');
    for (const [text, why] of [
      [entries.replace('## [Unreleased]', '## [Unreleased]\n\n## [Unreleased]'), /has 2/],
      [entries.replace('## [Unreleased]\n', '').replace('# Changelog\n', `# Changelog\n\n## 1 Dec 2026: veilcore.org release \`eeeeeee\`\n\n## [Unreleased]\n`), /must come before every release section/],
      [entries.replace(/\n/g, '\r\n'), /Windows line endings/],
      [entries.replace(/- Seal[^\n]*\n- Licenses[^\n]*\n  Second[^\n]*\n/, 'Nothing yet.\n'), /has text but no list of changes/],
      ['# Changelog\n\n## [Unreleased]\n', /no release section/],
    ])
      assert.throws(() => changelogWithRelease(text, REL), why);
    assert.throws(() => changelogWithRelease(entries, { commit: 'ccccccc', date: REL.date }), /not a git commit/);
    assert.throws(() => changelogWithRelease(entries, { commit: REL.commit, date: 'soon' }), /not a date/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('changelog: the file is written, and the repo CHANGELOG.md is one the deploy can update', () => {
  const dir = mkdtempSync(join(tmpdir(), 'changelog-'));
  try {
    writeFileSync(join(dir, 'CHANGELOG.md'), fixture('entries.md'));
    assert.equal(updateChangelog({ repoRoot: dir, ...REL }).change, 'heading');
    assert.equal(readFileSync(join(dir, 'CHANGELOG.md'), 'utf8'), changelogWithRelease(fixture('entries.md'), REL).text);
    assert.equal(updateChangelog({ repoRoot: dir, ...REL }).change, 'already');
    assert.deepEqual(readdirSync(dir), ['CHANGELOG.md']);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  // The deploy refuses before building if this throws, so keep it readable.
  const repo = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8');
  assert.doesNotThrow(() => changelogWithRelease(repo, { commit: 'f'.repeat(40), date: new Date().toISOString() }));
});

test('after the deploy: the changelog is named from the release list, and the command commits both', () => {
  const dir = mkdtempSync(join(tmpdir(), 'changelog-'));
  try {
    mkdirSync(join(dir, 'releases', 'mainnet'), { recursive: true });
    writeFileSync(join(dir, 'releases', 'mainnet', `${REL.commit}.json`), JSON.stringify({ network: 'mainnet', ...REL }));
    writeFileSync(join(dir, 'CHANGELOG.md'), fixture('entries.md'));
    const out = changelogAfterDeploy({ commit: REL.commit, repoRoot: dir }).join('\n');
    assert.match(out, /added the release's heading/);
    assert.ok(out.includes(HEADING));
    assert.ok(out.includes(`  ${COMMIT_COMMAND}`));
    assert.equal(COMMIT_COMMAND, 'git add releases CHANGELOG.md && git commit -m "Release list: mainnet" && git push');
    assert.ok(readFileSync(join(dir, 'CHANGELOG.md'), 'utf8').includes(HEADING));
    // A problem never throws (the site is live by then): it says so, and still prints the command.
    writeFileSync(join(dir, 'CHANGELOG.md'), fixture('malformed-heading.md'));
    const bad = changelogAfterDeploy({ commit: REL.commit, repoRoot: dir }).join('\n');
    assert.match(bad, /CHANGELOG\.md WAS NOT UPDATED \(veilcore\.org is live all the same\)/);
    assert.ok(bad.includes(COMMIT_COMMAND));
    assert.equal(readFileSync(join(dir, 'CHANGELOG.md'), 'utf8'), fixture('malformed-heading.md'));
    assert.match(changelogAfterDeploy({ commit: 'e'.repeat(40), repoRoot: dir }).join('\n'), /WAS NOT UPDATED/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the deploy checks the changelog before building, and names the release only after the upload', () => {
  const src = readFileSync(new URL('./deploy-mainnet.mjs', import.meta.url), 'utf8');
  const code = src.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
  const at = (s) => {
    const i = code.indexOf(s);
    assert.ok(i >= 0, s);
    return i;
  };
  assert.ok(at('changelogWithRelease(readFileSync(CHANGELOG') < at("run('npm', ['run', 'build:mainnet']"));
  assert.ok(at('await deployPrebuilt(') < at('changelogResult({ commit, deployCommand'));
  assert.ok(at("console.log('\\nveilcore.org is live.\\n');") < at('changelogResult({ commit, deployCommand'));
});

test('after the deploy: the exact one-line form chains the commit after the deploy, so it only runs if the deploy succeeded', () => {
  const dir = mkdtempSync(join(tmpdir(), 'changelog-'));
  try {
    mkdirSync(join(dir, 'releases', 'mainnet'), { recursive: true });
    writeFileSync(join(dir, 'releases', 'mainnet', `${REL.commit}.json`), JSON.stringify({ network: 'mainnet', ...REL }));
    writeFileSync(join(dir, 'CHANGELOG.md'), fixture('entries.md'));
    const deployCommand = 'VITE_INDEXER_RELAY_URL=https://r.example.org/indexer VEILCORE_MAINNET_SPONSOR=https://s.example.org npm run deploy:mainnet';
    const out = changelogAfterDeploy({ commit: REL.commit, repoRoot: dir, deployCommand });
    assert.ok(out.includes(`  ${deployCommand} && ${COMMIT_COMMAND}`));
    assert.ok(!changelogAfterDeploy({ commit: REL.commit, repoRoot: dir }).join('\n').includes('&& git add'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the key-fetch messages name the working command (install into /tmp/vc-keys, run the installed one), at the pinned version', () => {
  const root = join(import.meta.dirname, '..');
  const pinned = bundlePackage(readFileSync(join(root, 'bboard-ui/src/veilcore/evidence/bundle.ts'), 'utf8')).spec;
  const cmd = fetchKeysCommand('contract/src/managed');
  assert.ok(cmd.includes(`npm install --no-audit --no-fund ${pinned}`));
  assert.ok(cmd.endsWith('/tmp/vc-keys/node_modules/.bin/veilcore-keys fetch --to contract/src/managed'));
  assert.doesNotMatch(cmd, /npm exec/);
  assert.match(fetchKeysCommand('x', 'no pin here'), /<the version CONTRACTS_PACKAGE names/);
  for (const f of ['scripts/publish-proof-files.mjs', 'bboard-ui/scripts/copy-claims-keys.mjs']) {
    const src = readFileSync(join(root, f), 'utf8');
    assert.doesNotMatch(src, /npm exec --package/, f);
    assert.match(src, /fetchKeysCommand\(/, f);
  }
});

test('a changelog that could not be named makes the deploy exit 1 (the site is still live), so a chained commit stops', () => {
  const dir = mkdtempSync(join(tmpdir(), 'changelog-'));
  try {
    mkdirSync(join(dir, 'releases', 'mainnet'), { recursive: true });
    writeFileSync(join(dir, 'releases', 'mainnet', `${REL.commit}.json`), JSON.stringify({ network: 'mainnet', ...REL }));
    writeFileSync(join(dir, 'CHANGELOG.md'), fixture('entries.md'));
    assert.equal(changelogResult({ commit: REL.commit, repoRoot: dir }).ok, true);
    writeFileSync(join(dir, 'CHANGELOG.md'), fixture('malformed-heading.md'));
    const bad = changelogResult({ commit: REL.commit, repoRoot: dir });
    assert.equal(bad.ok, false);
    assert.match(bad.lines.join('\n'), /WAS NOT UPDATED \(veilcore\.org is live all the same\)/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
  // main() sets the exit code from both problems, after printing that the site is live.
  const code = readFileSync(new URL('./deploy-mainnet.mjs', import.meta.url), 'utf8').split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
  assert.ok(code.indexOf("console.log('\\nveilcore.org is live.\\n');") < code.indexOf('process.exitCode = 1'));
  assert.equal((code.match(/process\.exitCode = 1/g) ?? []).length, 2);
  const testSite = readFileSync(new URL('./deploy-test-site.mjs', import.meta.url), 'utf8');
  assert.match(testSite, /process\.exitCode = 1/);
});

test('the printed one-line deploy command: checked https addresses, single-quoted; left out when an address is not one', () => {
  assert.equal(
    deployOneLiner({ relay: 'https://r.example.org/indexer', sponsor: 'https://s.example.org/' }),
    "VITE_INDEXER_RELAY_URL='https://r.example.org/indexer' VEILCORE_MAINNET_SPONSOR='https://s.example.org' npm run deploy:mainnet",
  );
  assert.equal(deployOneLiner({}), 'npm run deploy:mainnet');
  // Not a plain https address (a shell metacharacter, a key in the address, http): no line at all.
  assert.equal(deployOneLiner({ relay: 'https://r.example.org/$(touch x)' }), "VITE_INDEXER_RELAY_URL='https://r.example.org/$(touch x)' npm run deploy:mainnet");
  assert.equal(deployOneLiner({ relay: 'http://r.example.org' }), undefined);
  assert.equal(deployOneLiner({ relay: 'https://r.example.org/?project_id=abc' }), undefined);
  assert.equal(shellQuote("a'b"), "'a'\\''b'");
  // A quote in an address is quoted, never open.
  assert.equal(deployOneLiner({ relay: "https://r.example.org/a'b" }), "VITE_INDEXER_RELAY_URL='https://r.example.org/a'\\''b' npm run deploy:mainnet");
});
