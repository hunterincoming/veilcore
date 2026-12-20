# Two-party comparison (research)

**RESEARCH DEMO. Not for real breeders' markers, not part of the site, not audited. Never use
this to protect real data.**

The comparison runs under emp-ag, an authenticated-garbling engine by a co-author of the
protocol, which its author calls an "AI-assisted rewrite, not yet audited". In our tests the
forgery that broke the first prototype fails against it, and a bit flipped in transit never
produced a wrong answer. Those are test results about an unaudited engine, not a guarantee,
and they are about the answer not being forged: nothing here tests what a cheating side can
learn. `DESIGN.md` section 0 lists what is open, first.

Each side can run a command-line helper, `bin/veilcore-compare`, that reaches the other side
through a relay that only forwards bytes, over TLS 1.3 with both sides' keys pinned from the
request file (`DESIGN.md` section 16). It has run with both helpers and the relay on one
Linux machine; not yet across two machines, and not on macOS. Seven rounds of attacker review
by the team's own agents found no wrong answer and no unintended leak (the leaks that are by
design are in `GAPS.md` section 3); every finding is fixed with a test. A later independent
read of the two-computer demo found problems that the changes since then address (co-signed
receipts, a limit on repeated questions, a longer check code, `verify` exiting 3 when it
cannot confirm the parties); those have tests but no
attacker pass yet. Nothing has had an outside review.

Numbers for 16 markers, three processes on one machine (2 vCPUs, 17 Dec): 5.6 MB through the
relay and 1.1-1.4 s from start to result when each side's input is tied to a compact
commitment its laboratory also signs ("lab-binding", `src/binding.ts`, the working mode);
72.5 MB and 7.4-8.4 s when tied to the record's own 16 leaves (the fallback). Peak memory:
the relay about 0.13 GB; each helper 0.2 GB (lab-binding) or 1.0-1.2 GB (leaves, almost all
of it writing the circuit file for the engine); each engine process 50 MB or 0.6 GB. It has
not run in a browser: the engine is native C++.

Two other engines are kept for comparison only: Polytune (`engine/`; much heavier, and not
to be relied on for privacy, see `DESIGN.md`), and this folder's first, semi-honest engine,
against which a reference side that changes the program can make the other side read and
seal any answer (`attack/poc.test.ts`).

## Try it with a friend on one network (about 15 minutes once the tools are installed)

**RESEARCH DEMO. Use the sample files, or markers you do not mind the other person learning a
yes/no answer about. Not for real breeders' markers. Not audited.** `GAPS.md` says what is
missing before this could be called live.

**Part A, one computer, two terminals ("Try it alone first", below): run and tested, on Linux.
Part B, two computers: not run by us yet.** The route in Part B only works when both computers
can reach the relay directly: on the same Wi-Fi or office network, or on a private network
such as Tailscale that makes two computers look like they are on one. It does not work between
two ordinary home networks (the router blocks it) unless someone rents a server for the
relay, which nobody has tried. Everything on macOS is also untried. If you run it, tell us
what broke.

What you get: you and a friend each have a file of markers. You each run two commands. You
both get the same one-line answer to one question you agreed on ("are these identical?" or
"do they differ at 3 or more loci?") and the same short receipt. Neither of you is shown the
other's markers. The demo's laboratory signature is a **public demo key anyone can use**, so
it proves nothing about where the markers came from.

**Intel Macs are not supported yet.** The setup below uses Homebrew. Homebrew has stopped supporting Macs with an Intel chip (the installer refuses, and it no longer builds ready-made packages), so cmake, OpenSSL and Node would have to be built from source, which takes hours. It was tried on an Intel MacBook Pro (macOS Sequoia) and stopped there. Use a Mac with an Apple chip, or Linux. Linux on an Intel or AMD chip is tested.

**Setup, once on each computer (about 10 minutes of attention, 5 to 10 of compiling).** Needs a
Mac or Linux terminal with git, Node 22.18 or later, cmake 3.25 or later (newer than Ubuntu
22.04 ships; Ubuntu 24.04 is fine), a C++20 compiler and OpenSSL 3 (Ubuntu:
`sudo apt install git cmake g++ libssl-dev make unzip curl`; macOS:
`xcode-select --install` and `brew install cmake openssl@3 node`). The install uses about 1 GB
of disk (954 MB of packages, 175 MB for the engine). `npm ci` may print yellow `EBADENGINE`
lines saying the repository prefers a newer Node: for this demo they are warnings, not errors.

```sh
git clone -b research/two-party-engine https://github.com/hunterincoming/veilcore.git
cd veilcore
sh research/two-party-compare/install.sh      # npm ci, one small compile, builds the engine
export VC2PC_EMP=$HOME/.veilcore-compare-engine/build-vc/vc2pc-emp   # the last line it prints
alias veilcore-demo="$PWD/research/two-party-compare/bin/veilcore-demo"
```

The `export` and the `alias` last only for that terminal. Every new terminal (the relay, your
own side) needs both again, or put the same two lines in `~/.bashrc` or `~/.zshrc`.

On Linux x86-64 `install.sh` has been run from a fresh clone and worked. On macOS it has not
been run: if the contract step stops, it prints the compiler's install lines (also in
`docs/reproduce-build.md`).

**Your marker file** is a CSV, one line per locus (`samples/` has five invented ones; they
say so at the top):

```
locus,allele1,allele2
SSR01,233,233
SSR05,,            <- blank: this marker did not read
```

Loci are `SSR01` to `SSR16` (an example panel nobody has adopted), allele sizes 1 to 1023.

**Step 1. One of you runs the relay**, a program that only passes bytes along (it sees both
addresses and when you talked, not what you said). On the same network:

```sh
veilcore-demo relay --host 0.0.0.0 --port 7700      # leave it running; if the computer asks, allow incoming connections
```

Find that computer's address (`hostname -I` on Linux, `ipconfig getifaddr en0` on a Mac). The
other person uses `ADDRESS:7700`. This only works if the other computer can reach that
address: the same network, or a private network such as Tailscale (use the address Tailscale
gives that computer). Across ordinary home networks it will not connect. A rented server with
port 7700 open running the same command should work; that has not been tried.

**Step 2. Each of you makes an offer** from your own file (asks you to choose a passphrase for
a one-time key):

```sh
veilcore-demo offer --markers my-markers.csv
```

It prints an **offer code** (`vc2pc1.…`, no marker in it) and the folder of your private files.
Send your code to the other person (chat, email) and keep the folder to yourself.

**Step 3. Agree on the question, then each run:**

```sh
veilcore-demo compare --offer <your folder> --theirs <their code> --relay ADDRESS:7700 --question same
#   --question same       identical at all 16 loci
#   --question different  different at 3 or more loci (12 or more read on both sides)
```

It prints a **check code** (eight groups of four, like `aaf2-5a4d-0c91-77be-12e0-b3c4-9d07-61fa`; 128 bits).
Read it to each other on a call or in a channel you trust that is not where you swapped the
offer codes. If the two differ, someone changed an offer code on the way, or you asked
different questions or used the wrong codes; stop and start again.

What the check code does: it is a hash of the whole request (both records, both keys, the
question, the panel), so if someone swapped an offer code, the two of you read different
codes unless they went to the trouble of making both codes collide. For that they must try
fake offers until two match: about 55,000 tries for the first 8-character code, about 2^48
for 96 bits (a funded attacker can do that: days on one graphics card), about 2^64 for the
128 bits here (months on a thousand graphics cards; out of reach of a person or a small
group, not something to promise against a state). What it does not do: it does not protect
against someone who also controls the call or the channel where you read it out (they read
you each the other's code), it does not tell you who is at the other end (you know that by
their voice or by whom you got the offer from), and it does not make the answer true. If
you skip the reading-out, it protects nothing. Your own checks
(a different question for the same pair, too few markers, the limit below) are done first and
refuse at once. After about a second you both get `RESULT: YES` or `RESULT: NO`, and a receipt
(`receipt-….txt` and `.json` in your offer folder), signed by both sides' one-request keys. The
two JSON receipts have the same `bodyHash`.

**A limit on questions.** Each answer is one yes/no about your markers, and someone who makes
up records can ask again and again. This side keeps a count, by your markers (so making a new
offer from the same file does not reset it) and by the other record. It refuses at 20
comparisons with the same markers, and at 3 with the same other record, and says so before
anything is sent. To go past it on purpose: `--query-limit N` and `--peer-limit N`. It slows
probing down, it does not stop it. What it does not stop:

- The counter is a plain JSON file (`query-ledger.json`) in your home folder with no tamper
  detection. Editing a count back to 0 works, and so does deleting the file, deleting
  `ledger-secret` next to it, or using a fresh `--home`: each starts the count again.
- The count is by the exact marker list. The same plant with one locus left blank is a
  different list and has its own 20 (a lab re-read that fails at another locus does this by
  itself). A friend with a new made-up record each time is held only by the total of 20 for
  that list.
- It is in the helper too (`bin/veilcore-compare run` counts the same way, with the same two
  flags), so running the helper directly is not a way round it. The one way past it is the
  explicit `--no-query-limit` on the helper, which turns the counting off for that run and
  does not count it; it is for tests.
- Reruns of the same question with the same peer count against the 3, as does a run that
  started a session and then dropped, so a retry after a dropped connection can hit the
  limit; `--peer-limit` raises it. When your side refuses, the other person is not told and
  waits until their own timeout.

Roughly 80 to 560 yes/no answers are enough to work out a 16-marker profile (about 83 at
the theoretical best; about 290 on average and 560 at worst for one marker per question), so a
limit of 20 keeps casual probing from finishing, and nothing more.

**The receipt** says in one sentence what was compared, the question, the answer, the 16
loci, the minimum that had to be present on both sides (the exact number compared is not
disclosed), both records' commitments, and a list of what is not proven. Check it, and check
that a private record file is one of its two inputs without sending the file to anyone but the
checker:

```sh
veilcore-demo verify --receipt <receipt.json> --record <your folder>/record.json --offers <your code> --offers <their code>
```

`verify` checks that the receipt is written consistently and that **both** keys it names
signed it. **Without `--offers` that only shows that two keys signed this text**: anyone can
make two keys, name them as the parties and sign a receipt with any answer. So without
`--offers` it prints `PARTIES UNCONFIRMED` and exits with code 3, not 0. With `--offers`
(both people's offer codes, one `--offers` each, taken from the people themselves) it checks
that those keys and records are the two parties named, and only then exits 0. It does **not**
and cannot check that the answer was really computed: two people who both sign can sign any
answer without running anything. It says so before it prints anything.

**Try it alone first** (two terminals, one computer, the samples):

```sh
# run from the repository's top folder (the relative paths below start there)
V=research/two-party-compare; umask 077
read -rs -p "passphrase for A: " PA; echo "$PA" > /tmp/pa; read -rs -p "passphrase for B: " PB; echo "$PB" > /tmp/pb; unset PA PB
veilcore-demo relay --port 7700 &                       # terminal 1 (or background)
veilcore-demo offer --markers $V/samples/reference.csv --home /tmp/A --passphrase-file /tmp/pa
veilcore-demo offer --markers $V/samples/different.csv --home /tmp/B --passphrase-file /tmp/pb
# then in two terminals, each with the other's code:
veilcore-demo compare --offer <A folder> --theirs <B code> --relay 127.0.0.1:7700 --question different --home /tmp/A --passphrase-file /tmp/pa
veilcore-demo compare --offer <B folder> --theirs <A code> --relay 127.0.0.1:7700 --question different --home /tmp/B --passphrase-file /tmp/pb
```

Each side needs its own `--home`. Expected answers for `reference.csv` against: `same.csv`
same YES, different NO; `related.csv` (2 loci differ) same NO, different NO; `different.csv`
(6 loci differ) same NO, different YES; `partial.csv` (2 loci not read) refuses `same` before
sending anything, and answers `different` NO.

**What a receipt can become (designed, not built).** The `bodyHash` is a SHA-256 of a canonical
JSON body (the contract's own `canonicalise`) that holds no marker, salt or key, and is the
same on both sides. Later, each holder could sign that hash with their claims key, or put it
in a field of a VeilCore record, to show "these two sealed records were compared on this
question and got this answer". The check that the same file was used is already built: a
record's commitment is salted, so the receipt shows nothing about the markers, and handing a
checker the private `record.json` lets them recompute it (`verify --record`). Two holders
who both want the same answer can write and sign the same receipt without computing anything;
the sealed result commitment and the session ties only help the two parties themselves.

**Not proven.** No outside cryptographic review. The engine's author says it is not audited;
everything else was written and attacked by the team's own agents. Only tested on localhost,
Linux. Nothing about what a side that cheats can learn. A friend who may run many
comparisons, or one who makes up a record per question, can learn your file one yes/no at a
time: no knowledge of your profile is needed to start, and the limit above only slows it
(`GAPS.md` section 3). No Docker: the
Docker daemon was not available where this was built, so it was not attempted.

## What it is for

Two people each hold one sealed marker record (SPEC 4.5, `sha256/fields/v1`): one the
reference variety, one the candidate. Each runs one side on their own machine. Together they
get one yes/no answer to a question someone else asked in a request file, such as "at least
3 of the 16 loci differ, with at least 12 present on both sides", without either side
showing its markers to the other.

## What holds, and when

The "holds against" column describes the **semi-honest engine**. With emp-ag the rows about
forging rest on what emp-ag and the papers state (`DESIGN.md` section 0) and on the tests in
`attack/engine-emp.test.ts`.

| Property | Holds against |
|---|---|
| Neither side's values or salts leave its machine except inside the joint computation | A side that follows the program. A side that changes it can attack the oblivious transfer, which has no checks. |
| The values put in are the ones in the sealed record (each must hash to that record's leaves, which are fixed constants of the circuit) | A candidate side that cheats in any way tested here. **Not** a reference side that changes the program. |
| The candidate cannot report an answer other than the one computed (it returns output labels, and can only hold the ones its evaluation produced) | A candidate that does not break the oblivious transfer. The transfer has no checks, so this is not shown against a candidate that attacks it. |
| A stranger with a record's leaves, JSON digest and lab signature, but not its values, cannot stand in for its holder | In the candidate role, unless it breaks the oblivious transfer. **Not** in the reference role. |
| An honest side cannot be made to look like the cheat | Either side. No message names a side. |
| Each side's record is signed by a laboratory key on the OTHER side's own list | Either side. Checked with the claims contract's own signature code. Whether the signature is on Midnight, and its date, is not checked. |
| The question (comparison, threshold, minimum present) comes from the request file, not from what a side types | Either side. That the request is dated on Midnight, and who the requester is, is not checked. |
| A second, different question about the same two records (in either role order) is refused without fresh consent | Protects the side that keeps its log. The same plant sealed again as a new record gets past it. |
| A record with too few markers present gets no answer. A "same" (identity) question needs every marker present on both sides | Either side (it is part of the circuit). For a "distinct" question the floor is three quarters of the panel, so up to a quarter can go uncompared. |
| Someone watching the connection does not see the answer or the result commitment | A watcher. Through the helper and relay, also a relay that alters, drops, replays or reorders bytes (tested); it can still stop the run, including after one side has its answer. In the in-memory test transport the key exchange is not authenticated. |

## What does not hold

- **With the semi-honest engine, the reference side can forge the answer** by garbling a
  different circuit or sending false decode bits. With emp-ag the forgeries we tried fail;
  emp-ag is not audited, so this is not a guarantee.
- **No test covers privacy against a cheating side.**
- **"No result" names nobody.** It means the values did not match the two records, or too few
  markers were present on both sides. It cannot say which, or whose.
- **One answer is one bit about the other record.** A holder who agrees to several different
  questions gives away the exact distance in about four answers. Worse, nobody needs to know
  a profile first: someone who makes up a record (the demo laboratory key is public, so that
  is free; with real laboratory keys it costs one signed record per guess) can test one
  marker, or an "or" over up to 12 markers, per answer, and 80 to 560 answers recover a
  16-marker profile. The counts in this demo (20 per set of markers, 3 per other record) slow
  that down; the minimum-present rule and the pair log do not stop it.
- **Two signatures show agreement, not truth.** The receipt is now signed by both parties'
  one-request keys, and `verify` requires both. Two holders who both want the same answer
  can sign it without computing anything, and nobody outside can tell.
- **The side with the first look can walk away.** The request says which side that is. The
  other side's log still records the session.
- **The relay operator sees** both IP addresses, a room id that links sessions for the same
  request, which side is which, timing and bytes each way, and, by playing the other side,
  either side's public key (the candidate's only by timing: its certificate goes out before
  it checks the server). Each new key is now made for one request by default, so a captured
  key does not link a side's requests; the long-term key is used only with
  `--long-term-key`. The relay can stop any run. Anyone holding the request can take a room
  first and stop that run (they get nothing).
- **Someone with enough addresses can still fill the relay for everyone.** With 8,192
  connections (the default wherever the relay can open that many files, which Node usually
  allows on Linux and macOS because it raises its own soft limit to the hard limit) that
  takes 1,024 IPv4 addresses, or 128 IPv6 /48s. /48s are cheap: hosting companies and free
  tunnel services hand them out, so the IPv6 figure is a low bar. Where the limit cannot be
  read (Windows) the relay allows 4,096 connections: 512 addresses or 64 /48s. With a hard
  limit of 1,024, 120 addresses. `--max-connections` sets it by hand. A join token per room
  would not help: the relay never sees the request, so it cannot tell a real room from a
  made-up one.
- **The relay's memory grows with its connections.** A connection that sends anything
  before it is paired is cut, so a waiting connection holds nothing but itself (about 10-16
  KB: 4,000 connections each trying to send 1 MB with their greeting grew the relay 34-36 MB,
  and with 64 KB each 46-62 MB; before, 518 MB and 270 MB). A
  paired connection whose other side does not read holds about 58 KB in the relay's own
  memory (measured on 1,000 connections in 500 pairs, each pair sending 4 MB and reading
  nothing: the relay grew 57 MB; the most it can hold is its 16 KB socket buffers and one read
  of up to 64 KB, about 80 KB). So the relay's own memory is about 60-80 KB times its
  connection cap: about 480-650 MB at 8,192 connections. **The 80 KB figure does not count the
  kernel's socket buffers**, which are system memory outside the relay process (it does not
  show in the process's size, but the host runs out of it all the same). Measured on the same
  run, on one machine over loopback: the kernel held 764 MB for the 500 flooded pairs (1.5 MB a
  pair, counting the flooding client's sockets, which on loopback are on the same host; about
  half of that is the relay's side), and Linux can grow a socket's buffers further when its
  limits (`sysctl net.ipv4.tcp_rmem net.ipv4.tcp_wmem`) allow: budget up to about 4 MB of system
  memory per flooded pair, 2 MB per connection, on top of the relay's heap. To size
  `--max-connections` for a host: connections times (80 KB + 2 MB) must fit in free memory with
  room to spare, so about 400 connections per GB (a 1 GB host: `--max-connections 400`; the
  default 8,192 wants about 17 GB to be safe against a flood). `net.ipv4.tcp_mem` is the
  host's own cap on TCP buffer memory and is a second limit worth checking. A pair whose
  receiving side has not taken the bytes waiting for it for 60 s is cut, with its partner, so a
  connection that stops reading no longer holds its slot until the 30-minute session cap
  (`drainMs` in the code; a flood that keeps reading slowly is held until that cap).
  The memory is kept by the allocator after the connections close and used again.
- **People behind one shared address can lock each other out.** Everyone behind one IPv4
  address (carrier-grade NAT on a mobile network, an office, a campus) shares its 8
  connections and 2 waiting places, so one of them, or an attacker on the same network, can
  take them all and the rest are told the relay is full.
- **What the other side can make a helper hold is bounded.** Through the encrypted
  connection: up to 4 MB in each engine window (every frame counted at 128 bytes more than
  its length, so tiny frames do not get in free), and at most 1 MB or 64 unread protocol
  messages of at most 64 KB each. Everything about a frame's size is checked on its 6-byte
  header, so a frame that would be refused is never held. Measured with every one of those
  limits filled at once (both windows full of 1-byte frames, the inbox full, one more message
  held one byte short): a helper grew 15-17 MB. Past any limit the helper cuts the
  connection. Earlier versions could be grown by 1 GB or more (tiny messages, or 16 MB
  protocol messages padded with JSON) and crashed; those are now cut off at once.
- **Key files are only as safe as their passphrase.** They are encrypted (scrypt and
  AES-256, standard encrypted PKCS#8), but a weak passphrase can be guessed from a copied
  file.
- **A passphrase in `VC2PC_KEY_PASSPHRASE` stays readable for the whole run.** The helper
  takes it out of its own environment so the engine does not inherit it, but the operating
  system keeps the environment the helper started with: the same user (and root) can read it
  in `/proc/PID/environ` until the helper exits. Use the prompt, or `--passphrase-file` (a
  file only you can read), instead. `--passphrase-fd` has no permission check (a pipe has
  none), and a descriptor that never sends a line or closes makes the helper wait.
- **A home folder others can write to is not safe.** The helper warns when the home folder
  or its `keys` folder can be read or changed by other users, and never writes a key's
  `.pub` or `.used` file through a symbolic link, but someone who can write there can still
  delete or swap files.
- **Smaller known limits** (the in-memory test channel, not the helper). A relay that alters messages can hand a side its own encrypted
  message back (one key for both directions). Someone watching can tell "no result" from
  "some result", though not the answer. Anyone holding the request file can cause a harmless
  entry in a side's log by starting a session. With exactly the minimum present, `valid` also
  tells a side whether the other has those same markers present.
- **Nothing is dated or on Midnight.** The receipt is signed by the two parties' one-request
  keys; there is no claims-key signature, no `proveAttested`, no Midnight read.

## How a session runs

1. Each side checks the request, that it names this side's record, that this record has
   enough markers present, and its own log.
2. Hello: protocol version, role, request hash, record, a nonce and a key-exchange key. Both
   compute the session id and compare it before anything else.
3. Each side shows its record's 16 leaves (`SHA-256(value || salt)`, salted, so they reveal no
   value), the JSON digest and the lab signature. The other side checks the leaves rebuild
   the record the request names and that a lab on its list signed it.
4. Both build the same circuit, with both records' leaves as constants, and compare its id.
5. The reference side garbles; the candidate evaluates and returns the output labels.
6. Two bits come out: `valid` and `result`. If `valid` is 0 there is no result.
7. Both build the same result record (no markers in it) and compare its commitment.

## What crosses between the two sides

| Sent | Private? |
|---|---|
| Version, role, request hash, record commitment, nonce, key-exchange key, session id | Public |
| Working mode (lab-binding): the binding statement (a salted hash of the packed markers), its field secret and a second lab signature, plus the record's lab signature. Fallback mode: the record's 16 leaves, JSON digest and lab signature | Salted hashes and signatures; reveal no value |
| Circuit id | Anyone with the request and both records' leaves can rebuild it |
| Garbled tables, input labels, oblivious-transfer messages | Reveal nothing to a side that follows the program |
| Decode bits, output labels, result commitment | Encrypted between the two sides |

## Run it

Node 22.18 or later. The circuit tests run in a bare clone with no packages installed. Whole
sessions check lab signatures with the contract's own code, so they need the repo installed
(`npm ci` at the root) and the claims contract compiled locally (`contract/src/managed`, a
`--skip-zk` compile is enough). The engines are built separately, and tests that need one
are skipped, and say so, when it is missing:

- emp-ag: built outside the repository at pinned commits (`engine-emp/README.md`); set
  `VC2PC_EMP` to the binary. `npm run test:emp` runs every protocol test on it.
- Polytune: `npm run build:engine` (Rust 1.89 or later, about 300 MB of build output), pinned
  to one commit with every checksum in `engine/Cargo.lock`.

```sh
npm test          # circuits, whole sessions, and the attack tests
npm run demo      # two processes, made-up data (the engines talk over 127.0.0.1 only)
npm run measure   # sizes and timings
npm run demo:relay # two helpers and a relay as three processes (needs VC2PC_EMP)
npm run test:relay # the protocol and forging tests on emp-ag, through the relay
```

The helper, one machine per side (English only: a command-line research tool, nothing on
the site):

```sh
bin/veilcore-compare key                       # a new key for one request; asks for a passphrase
bin/veilcore-compare relay --port 7700 --host 0.0.0.0   # the relay, on a machine both can reach
bin/veilcore-compare run --request request.json --record record.json \
    --binding binding.json --relay host:7700   # each side, with its own files; asks for the passphrase
```

`run` keeps the same count of questions as `veilcore-demo compare` (20 with the same markers,
3 with the same other record; `--query-limit N`, `--peer-limit N`). `--no-query-limit` turns
the count off for that run and the run is not counted: it bypasses the limit, so it is for
tests, not for answering other people's requests.

Keys. `key` makes a new key every time, for one request, and prints its public key and its
name; put the public key in the request file. `key --for NAME` names it. A run marks the key
as used and warns if it is used again. `key --long-term` makes one key for the whole home
folder instead; `run` refuses it unless given `--long-term-key`, because a relay that learns
it can link every request it is used for. Whether a key is the long-term one is decided from
the keys themselves (the loaded key against `key.pem` decrypted), so a copy of it under
another name is caught too (checked with a passphrase from a file, descriptor or the
environment; the helper does not stop to ask just for this check, and warns when it could not
make it). A home folder holding keys for both sides of one request is refused: run each side
with its own `--home`. So is one holding an encrypted key whose `.pub` is missing, since it
could be either side's; `key --for NAME` rebuilds the `.pub` (it asks for the passphrase).
The session log, like `.pub` and `.used`, is never written through a symbolic link.

Passphrases. Every new key file is encrypted with a passphrase of at least 8 characters
(standard encrypted PKCS#8: scrypt with N=2^14, r=8, p=8, then AES-256-CBC; `openssl pkey`
reads it; files made with the earlier p=4 still load). The helper asks for it in the
terminal and does not echo it. For scripts, best is `--passphrase-file PATH`, the first line
of a file only you can read (the helper refuses a file others can read), or
`--passphrase-fd N` to read it from a file descriptor you opened for it (3 or more; for
example `--passphrase-fd 3 3<file`). A passphrase file is opened once and checked as opened,
and must be a regular file (not a pipe, device or folder); a leading byte-order mark is
dropped, and only the first line, up to 4 KB, is read; a passphrase is at most 1,024 bytes.
Giving both options is refused. The
environment variable
`VC2PC_KEY_PASSPHRASE` also works, but stays readable by the same user while the helper runs
(below). There is no option that takes the passphrase itself, on purpose: other users can
read a command line. Key files made before this change are not encrypted; they
still work, with a warning each time. Next to each key is `NAME.pem.pub`, its public key, so
finding the right key needs no passphrase.

Flow control. Nothing in the path keeps taking bytes when the next step is not reading. The
relay stops reading from one side while the other side is behind. Inside the encrypted
connection, each of the engine's two connections has a 4 MB window: a side sends at most
4 MB that the other side's engine has not taken yet, then stops reading from its own engine
until it gets them back. Each frame counts 128 bytes more than its length, and empty frames
are refused, so splitting bytes into tiny frames does not get around the window. A protocol
message (not engine bytes) is at most 64 KB, and a message with any field the protocol does
not have is refused; at most 1 MB or 64 of them wait to be read. All of this is checked on
each frame's header, before its body is held. Test: with one engine
not reading, the other could push in 12 MB and memory grew 32 MB; before this change it took
all 300 MB offered and memory grew 651 MB.

Relay limits. Per IPv4 address or IPv6 /64: 8 connections, 2 of them waiting for a partner.
Per IPv6 /48: 64 connections, 16 waiting. In all: as many connections as the open-file limit
allows, up to 8,192 (4,096 where the limit cannot be read), or `--max-connections N` (16 to
1,000,000; it warns if that is more than the open-file limit allows); half of them may wait.
Below 128 open files the relay refuses to start. `--port` is a plain number (0 takes any
free port), and `--host` must name an address (an empty one would mean every interface; the
default is 127.0.0.1). The relay prints its limits when it starts. Honest helpers send
nothing until the relay says they are paired, so the relay cuts any connection that does.
A side whose partner is already waiting never needs a waiting place.

The home folder (`~/.veilcore-compare`, or `--home`) holds this side's keys, its list of
laboratory keys (`labs.json`) and its session log. `STATUS.md` has the file formats.

The attack tests are named CLOSED (the attack now fails) or KNOWN LIMIT (it still works, and
the test proves it).

## Files

- `src/circuit.ts`: boolean circuit builder, plain evaluator, Bristol Fashion export, circuit id.
- `src/sha256-circuit.ts`: SHA-256 of one block; a leaf is one block.
- `src/compare-circuit.ts`: the comparison, input binding to public leaves, minimum present.
- `src/snp-circuit.ts`: for measuring only: 1,000 SNPs packed 2 bits each, Rogers similarity.
- `src/engine.ts`: what an engine is. `src/engine-emp.ts` and `engine-emp/`: emp-ag, one
  process per side. `src/engine-polytune.ts` and `engine/`: Polytune. `src/engine-prototype.ts`:
  the semi-honest one.
- `src/garble.ts`, `src/ot.ts`: semi-honest half-gates garbling and IKNP OT extension. Never reuse.
- `src/binding.ts`: the lab-binding format and record.
- `src/request.ts`: the request file and its hash.
- `src/lab-check.ts`: the laboratory signature and allow-list check.
- `src/session-log.ts`: this side's log of comparisons started.
- `src/protocol.ts`: one session.
- `src/result-record.ts`: the result as a sealed field set.
- `src/channel.ts`, `src/cli.ts`, `src/demo.ts`: transport, one side per process.
- `src/veilcore-compare.ts`, `bin/veilcore-compare`: the helper. `src/relay.ts`: the relay.
  `src/tunnel.ts`: TLS through the relay, with pinned keys, and the streams inside it.
  `src/identity.ts`: the helper's key and certificate. `src/demo-relay.ts`: three-process demo.
  `test/relay.test.ts`: three processes, a stranger, and a tampering relay.
  `test/hardening.test.ts`: one test per finding of the attacker reviews.
  `test/keys-flow-limits.test.ts`: per-request keys, encrypted key files, flow control and
  the relay limits. `src/passphrase.ts`: where a key's passphrase comes from.
- `src/fixtures.ts`: an example 16-locus panel form, made-up plants, a made-up lab key.
- `bin/veilcore-demo`, `src/friend.ts`, `src/markers.ts`, `src/receipt.ts`, `samples/`, `install.sh`,
  `install-engine.sh`, `test/friend.test.ts`: the two-computer demo (above). `GAPS.md`: what is missing to call it live.
- `attack/engine-emp.test.ts`, `attack/tamper-proxy.ts`, `attack/who-stopped.ts`,
  `attack/emp-test-ignore-check.patch`: the emp-ag forging tests and bit-flip sweep.
- `attack/poc.test.ts`: the reviewer's attacks against the semi-honest engine; `make-evil.mjs`
  builds the attacker's program. `attack/engine.test.ts`: cheats against the Polytune engine.

The contract's own field and signature code (`contract/src/fields.ts`, `field-schema.ts`,
`attest.ts`) is imported, not copied. `register.mjs` lets Node load those `.ts` files.
