# Two-party comparison: status

**RESEARCH DEMO, 17 Dec 2026. Not for real breeders' markers. Not audited.** Not part of the
site, not on any network. `DESIGN.md` has the detail.

## Still open, first

- **Nothing is audited**: not emp-ag, not our wrapper, not the helper, the relay or the binding
  format. One independent attacker review of the helper and relay was done on 17 Dec (at
  `1f64aad9`): no wrong answer and no leak found, five should-fix findings, all fixed with a
  test each (below). Later attacker passes (four rounds in all, the last at `4e2edca2`) found
  the fixes hold; their items are fixed with tests. The four changes made after that
  (per-request keys by default, encrypted key files, flow control, tighter relay limits)
  have tests and a re-run of the earlier attack scripts. A fifth attacker pass (at
  `9415047a`) found one must-fix (a flood of tiny protocol messages could crash a helper)
  and several should-fixes, all fixed with tests. A sixth pass (at `8f2ff66f`) found the
  flood fixes held and one must-fix (protocol messages parsed as JSON up to 16 MB, which a
  padded hello turned into 523 MB) and several should-fixes, all fixed with tests. A seventh
  pass (at `9ec6938f`) found the helper held, and one must-fix in the relay (bytes sent
  before pairing were kept, and paired connections that did not read could make it hold
  +541 MB) and several should-fixes, all fixed here with tests; those fixes have not had a
  pass. The relay can still be made to hold about 60-80 KB of heap per connection, plus kernel socket buffers (README: sizing); a side that stops reading is cut after 60 s.
  Nothing has been reviewed by anyone outside the team's own agents: not emp-ag, emp-ot or
  emp-tool, the helper, the relay, the circuits, the binding format, or Node's TLS settings
  as we use them.
- **No test measures what a cheating side can learn.** The tests are about the answer not
  being forged and about the relay not being able to read or change the connection.
- **Both helpers have only run on one machine**, through a relay on that machine. Nothing has
  crossed a real network or a second computer. macOS is untested; everything ran on Linux.
- **The side that gets its answer first can leave the other with none.** A relay that cuts the
  very last bytes does the same: in the tamper test one run ended with one side holding the
  true answer and the other none. No two-party protocol prevents this.
- **Someone with enough addresses can still fill the relay for everyone.** Per IPv4 address
  or IPv6 /64: 8 connections, 2 waiting; per IPv6 /48: 64 connections, 16 waiting; in all, as
  many connections as the open-file limit allows up to 8,192 (4,096 where it cannot be read,
  as on Windows; `--max-connections` sets it), half of them waiting. Node raises its own soft
  open-file limit to the hard limit, so 8,192 is usual on Linux and macOS. That takes 1,024
  IPv4 addresses or 128 IPv6 /48s (and /48s are cheap to come by); at 4,096, 512 addresses;
  with a hard limit of 1,024, 120 (it was 32 before). Everyone behind one shared IPv4
  address (carrier-grade NAT, an office) shares 8 connections and 2 waiting places, so one
  of them can lock out the rest. The relay prints its limits when it starts. A join token per room was considered and not used: the
  relay never sees the request, so made-up rooms with made-up tokens fill it just as well.
  And anyone holding the request can take its room first and stop that one run (they get
  nothing; the helper says the room is taken).
- **The relay operator can learn either side's public key** by playing the other side. The
  reference side's certificate goes to whoever answers its handshake. The candidate's key is protected only by timing, not by design: as the TLS client it sends its certificate with its Finished message, before it checks the server's key, so a relay playing the server can capture it too.
  Neither lets the relay connect. Since 17 Dec every new key is a key for one request
  (`key`), which stops a key linking one holder's requests; the home folder's long-term key
  is made only with `key --long-term` and used only with `run --long-term-key`. The helper
  marks a one-request key as used when a run first connects to a relay with
  it (even if that run then fails) and warns on any later use.
- The rest are under "Open limits" below.

## What it does

Two people each hold one sealed marker record. Each runs one side. Together they get one
yes/no answer to a question in a request file ("at least 3 of the 16 markers differ, with at
least 12 present on both sides"), without either side showing its markers to the other.

## What works and is tested

- **The helper** (`bin/veilcore-compare`, `src/veilcore-compare.ts`, English only: a
  command-line research tool, nothing on veilcore.org). Each side runs it with its own request
  file, its own record file and its own lab-binding file, and its own home folder (its key,
  its list of laboratories, its session log). It does the request, session-log,
  laboratory-signature and binding checks, runs emp-ag, and seals the same result on both
  sides.
- **The relay** (`src/relay.ts`, about 140 lines). It pairs two connections by room and copies
  bytes. Neither side listens on any network: both helpers connect out to the relay, and the
  emp-ag process on each side connects only to its own helper on 127.0.0.1, presenting a
  one-time token.
- **End-to-end encryption and authentication between the helpers**: TLS 1.3 (Node's, which is
  OpenSSL), each side's Ed25519 key pinned from the request file, both sides authenticated.
  The TLS exporter value is bound into the session id. Our protocol's messages and emp-ag's
  bytes all go inside it.
- **Measured, two helpers and the relay as three processes on one machine (2 vCPUs)**, 16
  markers, true answer and the same sealed result on both sides:

  | Mode | AND gates | Bytes through the relay, both ways | Whole run (helper start to result) | Peak memory: relay / helper / engine, per side |
  |---|---|---|---|---|
  | lab-binding (working mode) | 45,757 | 5.6 MB | 1.3-1.4 s (before the 17 Dec changes, same load: 1.1-1.2 s) | 0.11 GB / 0.2 GB / 53 MB |
  | leaves (fallback) | 727,555 | 72.5 MB | 7.5-8.4 s (before: 7.4-7.9 s) | 0.13 GB / 1.0-1.2 GB / 0.6 GB |

  Measured 17 Dec, old and new code back to back, three runs each. The extra 0.15 s in
  lab-binding is decrypting the key (scrypt); since the fifth pass (p=8, was 4) loading a key
  takes about 0.27 s instead of 0.13 s, so each side starts about 0.14 s later than this; flow control costs nothing measurable, and
  memory is the same before and after, because on one machine nothing was buffering much.
  Where it matters is a slow side: with one engine not reading, the other side's helper used
  to take everything (300 MB offered, memory up 651 MB); now it takes 12 MB and memory rises
  32 MB. The helper's memory is Node with the contract's code loaded, plus, in leaf mode,
  writing the whole circuit file for the engine (about 0.7 GB of the peak). That is too much
  for a small machine in leaf mode.
- **Test counts** (17 Dec, this machine):
  - `test/hardening.test.ts`, 16 tests, all passing (5 added after the second pass: the
    waiting cap per address and IPv6 grouping, a broken key file skipped, a refused key name
    as JSON, the warning on a reused key name, and the log recording each session's key): one or more per attacker finding (a
    missing or invalid key is refused before connecting; small-order and non-canonical keys
    refused; a paired session outlives the waiting deadline; the relay stops reading when the
    other side does not, and its memory stays flat; per-address cap, greeting deadline, full
    relay, session time and byte caps; a taken room is named; per-request keys complete a
    run), plus the local bridge's deadline and token, and the key-file permission warning.
    Making 1,000 certificates found a bug of ours: one key in 128 got a certificate OpenSSL
    refused (a serial number starting with a zero byte). Fixed.
  - `test/keys-flow-limits.test.ts`, 40 tests, all passing. Added after the seventh pass:
    the relay cuts a connection that sends anything before it is paired; 2,000 paired
    connections each sending 4 MB that nobody reads grow the relay about 80 KB each; an
    engine stream's frames and its CLOSE in one read arrive whole and in order; an empty
    `--host` refused; the session log not written through a link; an encrypted key without
    its `.pub` stops `run`, and `key --for` rebuilds the `.pub`; passphrases over 1,024
    bytes refused, and the long-term copy check never stops to ask; the demo engine listens
    on 127.0.0.1 only. Added after the sixth pass: a
    protocol message over 64 KB refused on its header with no memory growth; unknown fields
    refused, nested too; an oversized engine frame and a CLOSE with a body refused on the
    header; a home folder with both sides' keys refused; a copy of the long-term key caught
    from the key itself (re-encrypted, plain, and with `key.pem.pub` missing or wrong);
    passphrase files opened once, FIFOs and folders refused, BOM dropped, both options
    refused; `.pub` and `.used` never written through a link; a `.pub` in capitals still
    names its key; relay `--port` and `--max-connections` checked. Added after the fifth pass:
    floods of empty, 1-byte and tiny valid protocol messages are cut off with almost no
    memory growth; 1-byte engine frames stop at the window; empty frames, bytes after CLOSE,
    a second CLOSE and a zero credit are refused; the passphrase from a file (refused if
    others can read it) or a file descriptor; scrypt p=8, and a p=4 file still loads; the
    long-term key known by its key; two `key --for` at once give one key; `run` skips a file
    whose .pub claims a key it does not hold; `relay --max-connections`. From before: `key` makes a new one-request
    key each time; `run` refuses the long-term key without `--long-term-key`, before
    connecting; key files are encrypted PKCS#8 (scrypt, AES-256-CBC), mode 0600, read by
    OpenSSL; no passphrase on the command line; a short passphrase refused; the variable
    removed before the engine starts; a wrong passphrase stops before connecting; old
    unencrypted keys still run a whole comparison, with a warning; a .pub that does not
    match is refused; an engine that does not read holds back the other side's engine (12 MB
    in, memory up 32 MB; before the change 300 MB in, memory up 651 MB) and then every byte
    arrives in order; one held-back stream does not hold up the other; a side that sends past
    its window, or floods the protocol stream, is cut off; the relay's limits, 32 addresses
    no longer blocking an honest pair, the /48 cap, and a pair meeting from a busy address.
  - `test/relay.test.ts`, 3 tests, all passing: the three-process run in both modes (and a
    "no" answer); a stranger with another key gets nothing in either role, and a helper whose
    key the request does not name refuses before connecting; and a relay that flips, drops,
    repeats or reorders bytes in either direction, at five places from the TLS handshake to
    the last bytes (40 cases), never made a helper report a wrong answer. Of the 34 cases
    where the change was applied: 32 gave no result on either side; 1 (a flipped bit in the
    last 60 bytes) left one side with the true answer and the other with none; 1 (dropping
    the last bytes, after both sides had sealed) changed nothing. In the other 6 the run had
    ended before that byte. Re-run after the fixes: 32 no result on either side, 8 not
    applied, none one-sided, no wrong answer. Re-run after the second pass: 33 no result on
    either side; 5 left one side with the true answer and the other with none (all at the
    last-60-bytes position, in either direction, either side ending up with the answer); 1
    both true; 1 not applied; no wrong answer. How many end-of-run cases are reached varies
    from run to run.
  - The protocol and forging suites on emp-ag with every session carried through the relay over
    TLS (`npm run test:relay`): 18 pass, 0 fail, 1 skipped (the ignore-the-check test, which
    needs the separately patched emp build, not rebuilt this time). Two tests in that run do not
    go through the relay: the bit-flip sweep (it uses its own tampering proxy on emp-ag's own
    connections) and the old two-process demo.
  - 38 tests on the in-memory transport, all passing: 11 circuit, 14 protocol, 13 attack
    tests on the old semi-honest engine (the forgery is kept SUCCEEDING there as the contrast).
  - Not re-run on 17 Dec after this work: the Polytune tests (their build was deleted) and the
    emp-ag test whose sender ignores its own check (it needs a second, patched build).
  - In a bare clone only the 11 circuit tests run; the rest are skipped and say why.

## What is not built

- **A run across two machines.** The helper is built for it; it has not been done.
- **Installers.** The helper runs from a checkout of this repository with Node and a built
  engine; there is no package.
- **A browser.** emp-ag is native C++; there is no WebAssembly build. No phone.
- **Reading Midnight.** Laboratory signatures are checked off-chain only; whether the
  signature is on Midnight, and its date, is not checked. The request's date and author are
  not checked.
- **Signing.** The result record (the claims-key record) is built by both sides but not
  signed, and nothing is published. The receipt is signed by both parties' one-request keys
  (built); `verify` exits 3, "PARTIES UNCONFIRMED", unless given both offers.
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
8. **What the relay operator still sees**: both IP addresses, the room id (a hash of the
   request, so it can link sessions that answer the same request), which side is which, when
   each connected and left, and how many bytes went each way. The byte counts show which mode
   ran and whether the computation ran to the end. By playing the other side it can learn
   either side's public key: the reference's goes to whoever answers its handshake, and the
   candidate's goes out with its Finished message before it checks the server (protected by
   timing, not design). Keys are per request by default, so that does not link requests.
   It can stop any run, including after one side has its answer. Anyone who knows the
   request can take a side's place in the room first; they get nothing, but that run fails.
   Enough addresses together (1,024 IPv4 addresses or 128 IPv6 /48s at 8,192 connections;
   512 or 64 where the open-file limit cannot be read; 120 with a hard limit of 1,024) can
   fill the relay for everyone, and people sharing one address can lock each other out.
   Those are denials of service, not leaks.
8a. **Flow control** (since 17 Dec): each engine stream inside the encrypted connection has
   a 4 MB window, and a side stops reading from its engine when out of window. Every frame
   counts 128 bytes more than its length and empty frames are refused, so tiny frames do not
   get in free. A protocol message is at most 64 KB and may carry only the protocol's own
   fields; at most 1 MB or 64 of them wait unread. Every frame's size is checked on its
   header, before its body is held. With every limit filled at once a helper grew 15-17 MB.
   Before the fifth pass a flood of tiny protocol messages grew a helper by 1 GB; before the
   sixth, a 16 MB hello padded with JSON grew it by 523 MB and a chain of padded messages to
   1.83 GB (reviewer's numbers); both are now cut off on the first frame header.
8b. **Keys**: each side's keys sit in its home folder, encrypted with a passphrase (standard
   encrypted PKCS#8, scrypt N=2^14 r=8 p=8, AES-256-CBC; files made with p=4 still load),
   readable only by its owner (the helper warns if others can read a file). The passphrase
   comes from a prompt, `--passphrase-file` (refused if others can read the file),
   `--passphrase-fd`, or `VC2PC_KEY_PASSPHRASE`, never the command line. The variable stays
   readable by the same user in /proc/PID/environ while the helper runs; the prompt or a file
   is better. A weak passphrase can be guessed from a copied file. Keys from before 17 Dec are unencrypted; they load with a warning. Nothing ties a key to a person or a business: the request file names the two keys,
   so whoever writes the request decides who each side is talking to. The helper checks only
   that the other side holds the key the request names.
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

Needs Node 22.18+, CMake 3.25+, a C++20 compiler, OpenSSL 3. Steps 2 and 3 were re-run from
empty folders on 17 Dec and worked as written; step 1's contract compile was not (the
`compact` compiler is not installed on this machine; a checkout that already has
`contract/src/managed` works).

```sh
# 1. The repo, and the claims contract compiled locally (for the laboratory signature check).
npm ci
(cd contract && compact compile --skip-zk src/veilcore-claims.compact ./src/managed/veilcore-claims)

# 2. emp, outside the repo, at the pinned commits (about 70 MB of source, 60 MB of build).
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
npm run test:relay   # the protocol and forging tests on emp-ag, through a relay, over TLS
npm test             # everything else, including test/relay.test.ts (helpers as processes)
npm run demo:relay   # a relay and two helpers, made-up records
```

emp-tool also builds its own tests in step 2, which takes a while; that is expected. The
emp-ag test whose sender ignores its own check needs a second binary, `VC2PC_EMP_TEST`,
built against an emp-tool with `attack/emp-test-ignore-check.patch` applied (see
`engine-emp/README.md`). Polytune (`npm run build:engine`, about 300 MB) is for comparison
only.

## Using the helper (research demo)

```sh
bin/veilcore-compare key --for request-2026-12-a      # a key for this one request; prints it
# Put both sides' keys in the request (referenceKey, candidateKey). Put the laboratory keys
# this side accepts in ~/.veilcore-compare/labs.json (a JSON array).
bin/veilcore-compare relay --port 7000 --host 0.0.0.0  # on a machine both can reach
VC2PC_EMP=... bin/veilcore-compare run --request request.json --record my-record.json \
    --binding my-binding.json --relay relay.example:7000
```

The record file is `{ "fieldSet": ..., "labProof": ... }` and the binding file is what the
laboratory hands over with a binding record (`src/fixtures.ts` `exampleLab().bind` shows the
shape). `src/demo-relay.ts` writes a complete made-up set.

## Running it between two people

The native helper above is what exists. A WebAssembly build of emp-ag (no install, possibly a
phone) is not started: 4 to 8 weeks, then a review of every replaced primitive, with a
one-week trial first (`DESIGN.md` section 15).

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
3. **The helper's connection**: `src/tunnel.ts` (TLS 1.3 settings, the key pinning after the
   handshake with `rejectUnauthorized: false`, the exporter binding, the stream framing, the
   local bridge and its token) and `src/identity.ts` (the hand-written certificate and the
   small-order key check, which is our own BigInt arithmetic). And `src/relay.ts`, its limits,
   and what the relay operator still sees. One attacker review done; the fixes are unreviewed.
3a. **Our wrapper**: `engine-emp/main.cpp` (how the circuit is fed in, how outputs are opened
   to the first-look side and then the other, the connect-only mode) and `src/engine-emp.ts`
   (what is bound into the engine's session id).
4. **The circuit**: `src/compare-circuit.ts` (both builders) and `src/sha256-circuit.ts`,
   against `contract/src/fields.ts`.
5. **The binding format**: `src/binding.ts` (packing, the 15-byte salt, the same-key rule) and
   what it does and does not tie to the record.
6. **What is leaked by design**: one bit per answer, the minimum-present rule, the session
   log (`DESIGN.md` section 4).
7. **Whether 40-bit statistical security is acceptable** for this use.
8. **The test harness itself**: `attack/who-stopped.ts` decides who noticed a change by
   matching error text, and the sweeps cover single flipped bits only.
