# Two-party comparison: status

**On hold since 17 Dec 2026.** Research, not part of the site, not on any network, not
audited. Never use it to protect real data. `DESIGN.md` has the detail; this page is the
summary to restart from.

## What it does

Two people each hold one sealed marker record. Each runs one side. Together they get one
yes/no answer to a question in a request file ("at least 3 of the 16 markers differ, with at
least 12 present on both sides"), without either side showing its markers to the other.

## What works and is tested

All of this is two processes on ONE machine, talking over a local socket.

- **The comparison under emp-ag** (the working engine), in two modes:

  | Mode | What ties a side's input to its record | AND gates | Bytes, both ways | Engine time | Whole session | Peak memory a side |
  |---|---|---|---|---|---|---|
  | lab-binding (working mode) | A compact commitment the record's laboratory also signed | 45,757 | 5.6 MB | 0.38 s | about 1 s | 55 MB |
  | leaves (fallback) | The record's own 16 salted hashes | 727,555 | 72 MB | 2.6 s | about 10 s | 0.6 GB |

- **The checks around it:** the question is read from the request file; each side's own log
  refuses a second, different question about the same two records; each record's laboratory
  signature is verified against the other side's own list of laboratories; in lab-binding
  mode the binding record must name the right record and carry the same laboratory key; the
  request says which side sees the answer first; both sides build the same result record,
  which names the engine and its commit.
- **Test counts** (17 Dec, this machine):
  - 14 protocol tests, all passing on emp-ag (`npm run test:emp`).
  - 5 emp-ag forging and tampering tests, all passing (`attack/engine-emp.test.ts`): other
    values than the sealed ones give "no result" on both sides, in both modes, from either
    role; a side that lies about its engine's output gets nothing sealed; a wrong circuit,
    wrong session or a stranger without the values gets nothing; one bit flipped in transit
    at about 100 places never produced a wrong answer; and in the 25 cases where only the
    sender's own check had fired, a test build whose sender ignores that check and carries on
    was refused by the receiver's own checks every time.
  - 45 tests on the other two engines, all passing: 11 circuit tests, 14 protocol tests on
    the old semi-honest engine, 13 attack tests against it (one of which, the forgery, is
    kept SUCCEEDING as the contrast), and 7 on Polytune.
  - In a bare clone only the 11 circuit tests run; the rest are skipped and say why.

## What is not built

- **Two machines.** Both sides run on one computer. Nothing crosses a real network.
- **A browser.** emp-ag is native C++; there is no WebAssembly build. No phone.
- **Reading Midnight.** Laboratory signatures are checked off-chain only; whether the
  signature is on Midnight, and its date, is not checked. The request's date and author are
  not checked.
- **Signing.** The result record is built by both sides but not signed, and nothing is
  published.
- **Laboratory side of lab-binding.** No laboratory issues binding records and no form for
  them is agreed. A record sealed before this has none and needs its laboratory to issue one.
- **SNP panels through the protocol.** A 1,000-SNP circuit exists for measuring only.

## Open limits

1. **Nothing is audited**: not emp-ag (its author: "AI-assisted rewrite, not yet audited ...
   do not deploy it without your own audit"), not our wrapper, not the binding format.
2. **The tests are about the answer not being forged. None measures what a cheating side can
   learn about the other side's markers.**
3. **Lab-binding is the weaker guarantee.** It ties the input to a second commitment the
   laboratory signed, not to the record's own leaves. It is as good as that laboratory.
4. **One answer is one bit about the other record.** A holder who agrees to several
   different questions gives away the distance; someone who already knows most of a profile
   can test a guess at one more marker. The same plant sealed again as a new record gets past
   the log.
5. **For a "distinct" question up to a quarter of the markers can go uncompared** (the
   minimum present is three quarters of the panel, our own number). A "same" question needs
   every marker.
6. **The side that sees the answer first can walk away.** No two-party protocol prevents it.
7. **Two holders who both want the same answer can sign it without computing anything.**
   Two signatures show agreement, not truth.
8. **The session is not authenticated.** A relay that alters messages can sit in the middle
   and can hand a side its own encrypted message back. Someone watching can tell "no result"
   from "some result".
9. **"No result" names nobody** and does not say whether values did not match or too few
   markers were present.
10. **The sample may not be the plant.** Same as every laboratory-signed claim.
11. **Statistical security is 40 bits** in both engines' defaults.
12. **Polytune is not to be relied on for privacy against a cheating side** and is kept only
    to compare numbers. A question about it was reported privately to its maintainers on
    17 Dec.

## Engine pins

| Engine | Role | Commit |
|---|---|---|
| emp-ag | Working engine | `2f7c1e903e1cc86149a89e20d3ac0e5df378d616` |
| emp-ot | Needed by emp-ag | `5215f259f9fddac0f05f98b858ec056fa5d8d6e9` |
| emp-tool | Needed by emp-ag | `a86af26cce26081565f66f76508a75358c6d54ba` |
| Polytune | Comparison only | `0c34fe71d6ccd8819c597ab966a012dac1fbe35d` (in `engine/Cargo.toml`, checksums in `engine/Cargo.lock`) |

None of emp is in this repository.

## Rebuild and re-run from a clean clone

Needs Node 22.18+, CMake 3.25+, a C++20 compiler, OpenSSL 3; Rust 1.89+ only for Polytune.

```sh
# 1. The repo, and the claims contract compiled locally (for the laboratory signature check).
#    A --skip-zk compile is enough; contract/ itself is not changed.
npm ci
(cd contract && compact compile --skip-zk src/veilcore-claims.compact ./src/managed/veilcore-claims)

# 2. emp, outside the repo, at the pinned commits.
P=$HOME/emp-prefix
for r in emp-tool emp-ot emp-ag; do git clone https://github.com/emp-toolkit/$r; done
git -C emp-tool checkout a86af26cce26081565f66f76508a75358c6d54ba
git -C emp-ot   checkout 5215f259f9fddac0f05f98b858ec056fa5d8d6e9
git -C emp-ag   checkout 2f7c1e903e1cc86149a89e20d3ac0e5df378d616
cmake -S emp-tool -B build-tool -DCMAKE_BUILD_TYPE=Release -DCMAKE_INSTALL_PREFIX=$P && cmake --build build-tool && cmake --install build-tool
cmake -S emp-ot   -B build-ot   -DCMAKE_BUILD_TYPE=Release -DCMAKE_INSTALL_PREFIX=$P -DCMAKE_PREFIX_PATH=$P && cmake --build build-ot && cmake --install build-ot
cmake -S research/two-party-compare/engine-emp -B build-vc -DCMAKE_BUILD_TYPE=Release -DCMAKE_PREFIX_PATH=$P -DEMP_AG_DIR=$PWD/emp-ag && cmake --build build-vc

# 3. The tests.
cd research/two-party-compare
export VC2PC_EMP=/absolute/path/to/build-vc/vc2pc-emp
npm run test:emp     # the 14 protocol tests on emp-ag
npm test             # everything else; emp-ag and Polytune tests are skipped if not built
npm run build:engine # optional: Polytune, about 300 MB of build output
```

The last emp-ag test (the sender that ignores its own check) needs a second binary,
`VC2PC_EMP_TEST`, built against an emp-tool with `attack/emp-test-ignore-check.patch`
applied; see `engine-emp/README.md`. The steps above were written from the commands used on
17 Dec and have not been re-run from an empty machine.

## Running it between two people: the two options

Neither is built. Detail in `DESIGN.md` section 15.

| | Native helper each side runs | WebAssembly build of emp-ag |
|---|---|---|
| Install | Yes, on a computer. No phone | No |
| Size | About 1 to 2 weeks for a command-line demo on macOS and Linux with a forwarding relay and an encrypted, authenticated channel; several more weeks for signed installers | 4 to 8 weeks, then a review of every replaced primitive. A one-week trial first would settle the unknowns |
| Main risk | People will not install it; support; the local helper is its own attack surface | Software replacements for hardware AES, carry-less multiply and the curve code can break security silently; the fork drifts from upstream |
| Expected, lab-binding | As measured: 5.6 MB, under a second | 5.6 MB; a few seconds on a laptop, perhaps 10 to 30 s on a phone (estimates) |

A relay that does the evaluating is ruled out: it would see a side's inputs.

## What an outside cryptographer should look at first

1. **emp-ag's one-base-OT-per-pair construction.** Each pair of parties runs one public-key
   base OT; the reverse direction's base OTs are derived from a 128-COT prefix of the first
   direction ("consistency-checked before the derivation and hashed under a tweak per row",
   its README). Both sides' authenticated bits rest on that one base OT. An independent
   reader flagged this as the first thing to check.
2. **How the key for authenticated bits is fixed**, as claimed in `DESIGN.md` section 0 with
   file and line: one key per session, set by the key holder's base-OT choices, with no
   key-holder message that could carry a different key per bit. We read it; we did not verify
   that the code does what its comments say.
3. **Our wrapper**: `engine-emp/main.cpp` (how the circuit is fed in, how outputs are opened
   to the first-look side and then the other) and `src/engine-emp.ts` (what is bound into the
   engine's session id).
4. **The circuit**: `src/compare-circuit.ts` (both builders) and `src/sha256-circuit.ts`,
   against `contract/src/fields.ts`.
5. **The binding format**: `src/binding.ts` (packing, the 15-byte salt, the same-key rule) and
   what it does and does not tie to the record.
6. **What is leaked by design**: one bit per answer, the minimum-present rule, the session
   log (`DESIGN.md` section 4).
7. **Whether 40-bit statistical security is acceptable** for this use.
8. **The test harness itself**: `attack/who-stopped.ts` decides who noticed a change by
   matching error text, and the sweeps cover single flipped bits only.
