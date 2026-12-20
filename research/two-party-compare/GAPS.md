# Two-party comparison: what is missing before it is "live"

Written 19 Dec 2026 at `8b40f259`, then updated with what the two-computer demo changed
(marked **Now**). **RESEARCH DEMO. Not audited. Not for real breeders' markers.** This file
is the honest gap list; `DESIGN.md` and `STATUS.md` are the detail behind it.

The goal (the maintainer's, 16-17 Dec 2026): make "compare genetics without either side showing markers"
possible for real, not just research. Short answer today: two people can run it on one
computer and get a right answer and a receipt. It is not yet something two growers can
safely use on real plants.

## 1. What happens today when A and B each hold a marker file

At `8b40f259` there was no marker file at all. The engine's inputs were hand-built objects:

1. A **sealed field-set record** per side (SPEC 4.5), its **laboratory signature**, and a
   **binding record** (a second compact commitment the same laboratory signs).
2. A **request file** both sides load (the two record commitments, the form, the question, both
   sides' public keys, who asks). Both sides must hold the identical file.
3. A **key** per side, encrypted with a passphrase, and a **relay** both can reach.

Only `src/fixtures.ts` made these, from made-up data and a made-up laboratory whose secrets
come from public labels. No command turned "my file of markers" into any of it.

**Now:** `bin/veilcore-demo offer` turns a CSV into the private record and binding (random
secrets, a clearly labelled public DEMO laboratory key) and a short offer code to swap;
`bin/veilcore-demo compare` builds the identical request on both sides from the two offers
and the question, prints a check code, runs the helper, and writes a receipt.

## 2. What question the engine answers

- **One yes/no bit**, chosen in the request: "at least n of the loci differ" (different) or
  "at most n of the loci differ" (same), with a minimum number of loci present on both sides.
  The demo's two presets are `same` (at most 0 differ, all 16 present) and `different`
  (at least 3 differ, at least 12 present).
- **The statistic** is a count of loci where both sides have a value and the allele pair is not
  exactly equal. Not a percent, not a distance, not shared-allele similarity, no tolerance. A
  base-pair sizing error of one counts as a difference; real lab calls need a tolerance rule
  the engine does not have. (`snp-circuit.ts`, a 1,000-SNP Rogers similarity, exists for
  measuring only and is not wired in.)
- **A fixed panel**: at most 16 loci, allele pairs of sizes 1 to 1023 (the binding packs 10
  bits an allele). The demo uses an example 16-SSR panel (`SSR01` to `SSR16`) that no body
  has adopted. Real crop panels, SNP sets, animal panels and sequence data are not supported.
- **Not asked:** who is related to whom, how many loci match, which loci differ.

## 3. What leaks

| What | Who learns it | Notes |
|---|---|---|
| The answer (one bit) | Both sides | By design. One answer is one bit about the other record. |
| "No result" | Both sides | Means values did not match the committed records, or too few markers present. Cannot say which or whose. |
| The question, both record commitments, both public keys | Both sides, and the receipt | Commitments are salted and reveal no marker. |
| A salted hash of each side's markers (the binding) | The other side | 120-bit salt, so it cannot be guessed back to markers. The demo uses random salts. |
| How many markers were present | Hidden, except the minimum | With exactly the minimum present, a valid answer also says the other side has those same markers present. |
| Set size | Nobody | The panel is fixed at 16 loci, the circuit is the same size for everyone. |
| Who talks to whom, when, how much, from which address | The relay operator | Plus a room id that links runs of the same request. The relay cannot read or change the content (tested: it never produced a wrong answer). |
| Timing | Measured once, small | The circuit has the same shape whatever the data. An independent check of 10 runs YES and 10 runs NO saw no difference in time (3.30 s v 3.25 s, sd 0.18) or in relay bytes. Ten each narrows the gap, it does not close it. |

**Leaks that matter more than the table, said plainly:**

- **A friend who is allowed to ask many questions can learn your file.** Each answer is one
  bit; about four different questions about the same pair give the exact distance; and
  anyone who fabricates a record (the demo laboratory key is public, so anyone can) can run
  `compare` with a guessed genotype and learn whether it matches. The side that keeps a log
  refuses a *different question about the same pair* without fresh consent; a new guess is a
  new record, so the log does not catch it. The only brake is that you have to agree to each
  run. (The demo now also counts: 20 comparisons per set of markers and 3 per other record,
  then it refuses; `--query-limit` and `--peer-limit` raise them. That slows probing, it does
  not stop it: 80 to 560 answers recover a 16-marker panel, about 83 at the theoretical best.
  The counter is a plain JSON file with no tamper detection: editing it, deleting it or
  `ledger-secret`, or using a fresh home folder resets it, and the same plant with a locus
  left blank counts as a new marker list with its own 20. The helper counts too; only the
  explicit `--no-query-limit` skips it.) With real laboratory keys on your own allow-list, a probe needs a signed record per
  guess, which is a real cost; with the demo key it is free. Do not run it with anyone you
  would not trust with the answer to many yes/no questions.
- **Nothing tests what a cheating side can learn.** The tests are about the answer not being
  forged and about the relay not reading or changing the connection.

## 4. How a normal grower or lab would run it on two computers

What it takes today (`install.sh` does the steps; tested on Linux x86-64 only):

- Node 22.18 or later, git, a C++20 compiler, cmake 3.25+, OpenSSL 3, the repository cloned,
  `npm ci` at its root (about 825 packages, 954 MB), the claims contract's code compiled with the
  pinned compiler (1 second), and the engine built from three pinned commits (about 4
  minutes on 2 cores). On a fresh Linux box with the tools: roughly 10 minutes.
- A relay both computers can reach: on the same network or a private network such as
  Tailscale, one person runs it and the other uses their address; across ordinary home
  networks it does not connect, and a rented server with an open port is untried. Nobody has hosted one.
- A terminal. English only. Passphrase prompts. No Windows. No browser, no phone.

That is not a "normal grower": a terminal, git, a C++ build and a relay are too much. The
honest path to a normal grower is a site flow or an installable app, which does not exist
(section 6).

## 5. What is missing to call it "live" (CLAUDE.md: "Say what is live where precisely ... Nothing is called live until it has worked once on mainnet")

| Requirement | Status |
|---|---|
| Tested across two machines | **No.** Everything ran as separate processes on one Linux machine over localhost. |
| Tested on two operating systems | **No.** Linux only; macOS untested. `install.sh` has macOS branches that have not run. |
| Reproducible install | **Partly now.** `install.sh` worked from a fresh clone on Linux x86-64. Built engine binaries differ byte for byte between builds (build paths), so "reproducible" means same pinned sources, not same bytes. No installer for macOS, ARM Linux or Windows. No Docker (the Docker daemon is not available where this was built; not attempted). |
| Documented | **Now:** README section "Try it with a friend on one network". |
| A clear receipt of the result | **Now:** plain text and JSON, same hash on both sides, checkable (`verify`: consistent, and signed by both named keys; who holds the keys is checked only with both `--offers`, otherwise exit 3; neither shows the answer was computed). Not dated by a trusted clock, not on Midnight. |
| Outside cryptographic review | **No.** emp-ag's author calls it "AI-assisted rewrite, not yet audited". The wrapper, helper, relay, binding and receipt were written and attacked only by the team's own agents (seven passes). |
| Laboratory signature that means something | **No.** In the demo the signing key is public, so the signature proves nothing. A real use needs laboratories that issue a marker record **and** a binding record, and each side's list of laboratories it trusts. No laboratory does this. |
| Real marker formats and panels | **No.** One example panel, one CSV shape. No tolerance for sizing error. |
| Request dated and authored on Midnight | **No.** The request's date and author are not checked. |
| Result signed by both holders and attached to a VeilCore record | **Signing: built** (each side signs the receipt hash with its one-request key; `verify` needs both, and says "PARTIES UNCONFIRMED", exit 3, unless given both offers). **Attaching it to a VeilCore record: designed, not built.** See README. |
| Mainnet | **No.** Not on any network. Nothing here touches `contract/`, the sponsor, the registry or veilcore.org. |
| Site integration (five languages, complexity budget, route tier) | **No.** Command line only, English only. Adding it to the site would need all of `CLAUDE.md`'s "Keep it simple" rules, a plain one-sentence feature description, and a decision on whether the work happens in the browser (no WebAssembly engine exists) or in a helper app. |
| Relay hosting | **No.** Who runs it, who pays, what it logs, how it survives being flooded (an attacker with enough addresses can fill it). |
| Both sides finishing | **Cannot be guaranteed.** The side that gets its answer first can leave the other with none; no two-party protocol prevents this. |

## 6. What the demo adds, and what it does not

**Adds (tested on one machine, Linux):** a marker CSV in; an offer code each; one command each
with the same question; the same answer on both sides; a receipt each with the same hash;
`verify` for the receipt and for "this private record file is one of the two inputs";
tests that run the whole thing as separate processes and search every output, log, offer,
request and receipt for the other side's markers and secrets.

**Does not add:** anything about a cheating side; any second machine; any real laboratory;
any signature; any site integration; any change to the engine, circuits, relay or helper.
