**Research, measured on a test machine on 1 Dec 2026. Not built into the site. Nothing here has run on a phone or on mainnet.**

# A lean prover for phones: what it does and what it saves (1 Dec 2026)

This was research and a prototype on the test machine only. No PR was opened, nothing on the site
or in the contracts changed, and nothing was sent to anyone. The keys, verifier keys and circuits
are the published ones. Every proof below was checked with Midnight's own verifier code, which
was left unchanged.

## Plain summary

- **It works. The heaviest claim now needs 0.65 GB instead of 1.64 GB.** I changed how Midnight's
  prover uses memory but not what it computes. It's the same browser prover (WebAssembly, one
  thread), with the same keys, circuits and proof format. Measured in Chromium on this machine,
  prover memory at its peak:

  | Claim | k | Midnight's prover today | Lean prover | Cut |
  |---|---|---|---|---|
  | "exactly this" (proveValue) | 15 | 410 MB | **163 MB** | -60% |
  | "at least / at most" (proveRange) | 16 | 820 MB (30 Nov) | **322 MB** | -61% |
  | two-record (proveDistinct / proveUnchanged) | 17 | 1,641 MB | **647 MB** | -61% |

  Whole browser at its peak: k=17 went from 2.2 GB to 1.2 GB, and k=15 from 1.0 GB to 0.74 GB.
  Proving time didn't change: k=15 took about 61 to 65 s and k=17 about 4 to 4.5 min on this slow
  machine.
- **Every proof verifies.** I checked them with Midnight's unmodified verifier code and the
  published verifier keys, which is the exact call the ledger makes for these keys. The negative
  controls all failed: a flipped proof byte, a wrong public input and the wrong verifier key were
  all rejected. The public inputs came out byte-identical to the unmodified prover's.
- **The two starting ideas turned out different from what we thought:**
  1. *"Load the precomputed proving key instead of rebuilding it."* The prover already loads the
     key and doesn't regenerate it. The key file only holds each column's values (180 MB
     unpacked, 39 MB as shipped). Loading then **expands every column into two more forms,
     including one 4x larger** for the quotient step. That expansion is the 1,080 MB, about 70%
     of the peak. The fix is to never build those big forms. Streaming or memory-mapping the
     file wouldn't help, because the file isn't what's big.
  2. *"Skip the self-verification."* **It costs almost nothing:** about 0.1 s and a 60 MB
     temporary that stays below the peak. The jump we saw at "self-check" time on 30 Nov was
     really the last proving step (the opening), which copied every polynomial. The memory
     timer only ticks when the prover pauses, so the two looked like one event. **Keep the
     self-check.** With a modified prover it is our safety net.
- **Three changes made the cut. All of them are inside the prover; the verifier is untouched:**
  - (a) Don't build the 4x-larger forms of the key at load. Compute the quotient **one quarter
    of the large domain at a time**. This is the known "evaluate h by parts" trick in the
    Halo2 world.
  - (b) Keep each key column in **one form at a time**, switched in place between proving
    phases.
  - (c) In the final opening step, add polynomials up directly instead of **copying all of them
    first**.
- **What a phone can do with it (estimate, not yet tried on a real phone):**
  - **iPhone 15 and later:** k=15, k=16 and k=17 all likely fit. k=17 needs about 0.65 GB of
    prover memory plus the page, which is under the ~1.5 GB point where iOS kills a tab; today
    it is over.
  - **iPhone 13/14:** k=15 and k=16 likely fit. k=17 is still likely over.
  - **Android with 6 GB+:** all three fit.
  - **Time is now the limit, not memory.** On a recent phone, expect 1.5 to 3 min for k=16 and 3
    to 6 min for k=17, with the screen kept on.
- **Faster compiler settings don't help.** Building with speed optimisation instead of size
  optimisation made no difference: k=17 took 269 s against 242 s. The browser prover is about 5x
  slower than native (57 s for k=17 on this machine) because WebAssembly has no wide multiply
  instruction for the big-number arithmetic. **Multiple threads are the speed lever.** Midnight
  already has a threaded browser proving demo. It needs the COOP + COEP headers on
  veilcore.org.
- **What it costs:**
  - A small fork of one Midnight library: midnight-proofs 0.7.3, MIT/Apache, about 450 lines,
    all on the proving side.
  - Our own WebAssembly build, which needs Rust, clang and wasm-bindgen 0.2.108, with its
    SHA-256 pinned like the keys are.
  - A careful security review of that diff.
  - Upkeep is low. VeilCore's frozen keys use Midnight's frozen "v1" proving stack, which
    Midnight keeps pinned for backward compatibility. Frozen contracts mean a frozen target.
- **Recommended path:**
  1. Try the 10-minute phone test from `phone-proving.md` with today's prover first, so we have
     a baseline.
  2. Productionise the lean prover for claims (k=15/16/17) only. Sealing stays on Midnight's
     package. That means a clean patch, a reproducible build, a test matrix over every claim
     circuit checked by the unmodified verifier and by ledger `wellFormed`, and a review agent.
     About 1 to 2 weeks of agent work, with a security review before it ships.
  3. Offer the change to Midnight upstream. Their newer midnight-proofs 0.8.3 has exactly the same
     memory pattern, so their wallets and every dapp would benefit, and we would stop carrying
     the fork. This is the one outside contact worth making, and it is your call.
  4. Then add threads for speed.
  5. If iPhone 13/14 matter for k=17, there's a known next cut (section 6), estimated at a
     further 25-50%.

---

## 1. What the prover really does (from the source)

Source: `@midnight-ntwrk/zkir-v2` 2.2.0 is `midnight-ledger/zkir-wasm` at commit fc055a9. I
confirmed this by matching the crate versions compiled into the npm `.wasm` against
`Cargo.lock`:

- midnight-proofs 0.7.3 + 0.8.2
- midnight-circuits 6.3.0 + 7.3.0
- midnight-zk-stdlib 1.3.0 + 2.4.0
- midnight-transient-crypto 2.2.0

VeilCore's verifier keys are tagged `verifier-key[v6]`, so `prove()` takes the **v1 path**:

1. `zkir::ir_v1`
2. `transient-crypto` 2.2.0
3. `midnight-zk-stdlib` 1.3.0
4. `midnight-proofs` 0.7.3

That is the old stack, which Midnight keeps pinned for backward compatibility.

Sequence (`transient-crypto-2.2.0/src/proofs.rs` `ProofPreimage::prove`, `zkir/src/ir_v1.rs`):

1. **Witness.** The IR is preprocessed into the witness.
2. **Loading the proving key: `ProverKey::init`.**
   - The file is gunzipped and read with `MidnightPK::read(RawBytesUnchecked)`.
   - That calls `midnight-proofs` `ProvingKey::read` (`src/plonk/mod.rs`). The file stores
     only the Lagrange values of 34 fixed and 9 permutation columns. `read` then builds:
     - coefficient forms of all 43 columns;
     - **extended-domain "coset" forms** of all 43, each 4x the column size (`extended_k` =
       k+2, because the gate degree is 5);
     - three extended Lagrange-basis helpers (`l0`, `l_last`, `l_active_row`).
   - The result is cached in a process-global LRU (`PK_CACHE`), so it stays in memory after
     the proof.
3. **`get_params(k)`**: the SRS parsed into memory (k=17: 25 MB file, ~38 MB in memory).
4. **`create_proof`**:
   - Witness columns are committed, then the lookup and permutation products.
   - `compute_h_poly` builds **extended forms of all 8 advice and 2 instance columns** and
     evaluates the quotient over the whole 4n domain.
   - The pieces of h are committed, values are evaluated at x, and `multi_open` runs. It
     **clones every queried polynomial** before combining them.
5. **Self-verify**: parameters re-read, then `VerifierKey::verify`.

Circuit shape (all four claim circuits): degree 5, 8 advice, 34 fixed, 2 instance, 9 permutation
columns, 3 lookups, 1 trashcan, 3 permutation sets. Of the fixed cells, 88% are zero, 18 of 34
columns hold only 0/1, and 31 of 34 have 256 or fewer distinct values.

## 2. Measurements

### Native (to see inside: a counting allocator gives exact live-heap peaks per phase)

Same crates, built for x86-64, single thread (`RAYON_NUM_THREADS=1`). Harness:
`scratchpad/lean/src/main.rs`.

**k=17 proveDistinct, unmodified (LEAN=0)**, peak heap 1,573 MB, 56.6 s:

| Phase | Live after (MB) | Peak in phase (MB) |
|---|---|---|
| key read: extended l-polys | 149 | 165 |
| key read: fixed values + coeff + cosets | 965 | 973 |
| key read: permutation values + coeff + cosets | 1,181 | 1,205 |
| params parsed | 1,140 | |
| advice synthesised + committed | 1,166 | 1,281 |
| lookups, products, vanishing committed | 1,231 | 1,290 |
| advice + instance cosets built | 1,389 | 1,397 |
| h(X) evaluated (whole extended domain) | 1,245 | 1,461 |
| h pieces committed, evals written | 1,237 | 1,284 |
| **multi_open (clones every polynomial)** | 1,237 | **1,573** |
| self-verify | 1,080 | 1,140 (below peak) |

**Lean levels** (environment variable `LEAN`):

| | k=15 peak | k=17 peak | k=17 time |
|---|---|---|---|
| LEAN=0 (upstream) | 393 MB | 1,573 MB | 56.6 s |
| LEAN=1: no cosets in key, h by parts, no clones in opening | 191 MB | 763 MB | 64.5 s |
| LEAN=2: + one form per key column | **148 MB** | **591 MB** | 61.3 s |

Timings on this shared 2-vCPU VM vary by about ±15% between runs. The differences in the time
column are within that noise.

**k=17 at LEAN=2, phase by phase** (the peak is now the per-part quotient step):

| Phase | Live after (MB) | Peak in phase (MB) |
|---|---|---|
| key read | 273 | 273 |
| params | 232 | |
| advice committed | 258 | 373 |
| lookups | 342 | 364 |
| products | 314 | 383 |
| key switched to coefficients | 322 | |
| first coset part built | 574 | |
| **h done** | 338 | **592** |
| opening | 331 | 389 |

### Browser (the real target)

Setup:

- Headless Chromium 158, same harness as `phone-proving.md`, extended in
  `scratchpad/lean-harness/`.
- A fresh page and worker for each proof.
- Files are the SHA-256-checked published keys and params.
- Proof inputs are the saved 30 Nov preimages.

The "WebAssembly peak" is `memory.buffer.byteLength` at the end. WebAssembly memory never
shrinks, so the size at the end is the peak.

| Prover | Claim | k | Time | WebAssembly peak | Whole browser peak RSS |
|---|---|---|---|---|---|
| npm zkir-v2 2.2.0 | proveValue | 15 | 64.7 s | 410 MB | 979 MB |
| lean, size-optimised (`-Oz`, LTO) | proveValue | 15 | 61.4 s | **163 MB** | 739 MB |
| lean, speed-optimised (`-O3`, LTO) | proveValue | 15 | 63.3 s | 163 MB | 745 MB |
| lean, size-optimised | proveRange | 16 | 116.6 s | **322 MB** | 865 MB |
| npm zkir-v2 2.2.0 | proveDistinct | 17 | 245.8 s | 1,641 MB | 2,165 MB |
| lean, size-optimised | proveDistinct | 17 | 242.3 s | **647 MB** | 1,173 MB |
| lean, speed-optimised | proveDistinct | 17 | 269.2 s | 647 MB | 1,182 MB |

The lean WebAssembly file is 3.9 MB (0.89 MB gzipped). The npm one is 3.4 MB (1.0 MB gzipped);
it was built through wasm-opt, which wasn't available here. The exports are identical, so it is a
drop-in for `prover.worker.ts`.

### Verification (must pass, and did)

`scratchpad/lean/bin/lean-verify` is a separate binary built only from Midnight's **published,
unpatched** crates (transient-crypto 2.2.0 → zk-stdlib 1.3.0 → midnight-proofs 0.7.3 from
crates.io). It calls `VerifierKey::verify(&PARAMS_VERIFIER, proof, public inputs)`, which is the
same call `midnight-ledger/ledger/src/structure.rs` makes for v1/v6 contract proofs. It uses the
published verifier keys, whose SHA-256 values match `docs/fingerprints.md` and
`deployments/mainnet.json`.

Proofs checked:

- **Native:** base, LEAN=1 and LEAN=2 at k=15 and k=17, plus LEAN=2 at k=16.
- **Browser:** npm at k=15 and k=17; lean size-optimised at k=15, k=16 and k=17; lean
  speed-optimised at k=15 and k=17.

Results:

- All **ACCEPTED**.
- For every one, flipping byte 100, flipping the middle byte, and changing a public input were
  all **REJECTED**.
- A proveValue proof checked against proveRange's verifier key was **REJECTED**.
- The public-input vectors from the lean prover were byte-identical to the unmodified prover's.

Not done: splicing a lean proof into a full transaction and running ledger `wellFormed`. The
saved 30 Nov `.tx`/`.ledger` files are gone. That check belongs in the production test matrix.
It runs the same verify call as the binary above.

## 3. Each idea: what it saves, what it costs

| Idea | Saves (k=17) | Cost / risk | Verdict |
|---|---|---|---|
| Load the key without rebuilding | It already isn't rebuilt. The cost is the **expansion** into coefficient + 4x coset forms (1,080 MB) | — | Fixed by the next two rows |
| Stream or memory-map the key file | ~0 (file is 39 MB gz / 180 MB raw; the expansion is what's big) | — | No |
| No cosets in the key; quotient computed one coset part at a time (each part is a size-n FFT of the coefficient form, divided by the vanishing polynomial on that part, written into the extended layout) | ~800 MB | Same FFT work as the expansion it replaces (time about equal). ~200 lines | **Yes (done)** |
| `multi_open` adds up references instead of cloning all polynomials | ~340 MB at the very end | Same field arithmetic, same result. ~60 lines | **Yes (done)** |
| One form per key column (values while committing, coefficients after, switched in place) | 172 MB | Small. The key is switched back on the next proof if it is cached | **Yes (done)** |
| Skip self-verify | ~0 MB peak, ~0.1 s native | Removes the check that catches our own bugs | **No, keep it** |
| Speed-optimised build | none measured (242 → 269 s) | — | No |
| WebAssembly memory64 | — | We are well under 4 GB. memory64 is slower and Safari support is new | No |
| Store parameters in OPFS or stream them / reuse them across claims | ~0 memory (params are 25 MB); ~0.3 s | Small | Only as a tidy-up |
| End the prover worker after each claim | gives back 0.2-0.6 GB after the proof | Tiny site change (already planned in `phone-proving.md`) | Yes |
| Threads (wasm-bindgen-rayon) | speed only, 2-4x by literature | COOP+COEP on veilcore.org, build-std atomics. Midnight ships a demo (`wasm-proving-demos/zkir-mt`) | Next, for time |
| WebGPU MSM | MSM is roughly 30-40% of time (commitments + opening) | BLS12-381 WGSL MSMs exist only as early crates. iOS WebGPU arrived only in Safari 26. Large review surface | Not now |
| Compact fixed columns (88% zeros) + coefficient forms made only when needed (section 6) | est. a further 150-200 MB | ~1 week more, a few % more time | If iPhone 13/14 at k=17 matter |
| Per-gate quotient evaluation (only the columns a gate uses) | est. another ~150 MB | Rewrites the expression evaluator. Bigger review | Later, maybe |

## 4. Privacy and soundness of shipping our own prover

- **Proofs can't be forged by a buggy prover.** The verifier on Midnight is unchanged. Our
  change can only make *invalid* proofs, and the self-check refuses those before anything is
  sent.
- **Zero-knowledge.** None of the randomness or blinding code changed:
  - advice blinding rows;
  - the vanishing argument's random polynomial;
  - quotient-limb blinding.

  The quotient polynomial is the same polynomial, computed in a different order. A security
  reviewer should still confirm this line by line; it's the main thing to review.
- **The witness never leaves the device.** Unchanged: the prover runs in the same page worker as
  today.
- **Supply chain.** We would ship a WebAssembly file built from Midnight's tagged source plus
  our patch, reproducibly built and pinned by SHA-256 in `proof-files.json`, the same as the
  keys. This is more surface than today's npm package, which is why the review step matters.

## 5. Estimated phone outcome (lean prover; not yet measured on a phone)

Page overhead is ~0.3-0.5 GB on top of prover memory. The iPhone limits are those in
`phone-proving.md`: ~1.5 GB kill on recent models (2,048 MB process limit, iOS 26); ~400-450 MB
reported budget on iPhone 13/14.

| | k=15 (163 MB) | k=16 (322 MB) | k=17 (647 MB) |
|---|---|---|---|
| iPhone 15 and later | yes, ~40-80 s | yes, ~1.5-3 min | **likely yes** (~1.0-1.2 GB tab), ~3-6 min |
| iPhone 13/14 | yes | likely | likely no (would need section 6) |
| iPhone 11/12 | likely | borderline | no |
| Android 6 GB+ (64-bit Chrome) | yes | yes | yes, 3-6 min |
| Android 3-4 GB | yes | likely | borderline |

Today, for comparison: k=17 is over the iPhone limit on every model, and k=16 is borderline even
on recent ones.

## 6. If more is needed (not built)

- **Compact fixed columns.** 88% of fixed cells are zero, and 31 of 34 columns have 256 or fewer
  distinct values. Keeping them compact and making coefficient forms only when needed (per
  coset part, per opening) would take k=17 to an estimated ~450 MB native / ~500 MB browser.
- **Per-gate quotient evaluation.** This would let each coset part hold only the columns one
  gate uses, not all 56. Estimated ~300-350 MB at k=17.
- **Smaller coset slices.** Rotations are only -1, 0 and +1, so finer slices with neighbour
  rows are possible. This is the most invasive option.

## 7. Prior work (beg, borrow, steal)

I couldn't use GitHub's API from this session (repository access is not enabled), so activity
details come from the pages themselves.

| Project | What it is | Licence | Status / activity | Used? |
|---|---|---|---|---|
| **zcash/halo2 issue #427**, "Use smaller extended domains where possible during proving" | Origin of the "don't materialise the whole extended domain" idea | MIT/Apache | Open; blocked on #360 | Idea |
| **Taiko halo2 fork PR #6** (port of the zcash idea into `evaluate_h` and `domain.rs`) | Quotient by parts. Measured 8.97 GB → 3.30 GB (-63%) on a 2^19 circuit | MIT/Apache (halo2 forks) | Open; review comments asked for refactoring | Same technique as ours, written fresh against midnight-proofs |
| **Scroll halo2 "Feat/scroll mem reduction" (PR #274)**, cited in PSE zkevm-circuits issue #1768 | Chunked-FFT memory reduction. The issue notes extended-domain polynomials are the largest memory source | MIT/Apache | Referenced in 2023 | Idea |
| **Tachyon (Kroma) halo2 notes** | Delay iFFTs, reuse buffers, avoid intermediate copies | Apache-2.0 | — | Matches change (c) |
| **midnight-ledger `wasm-proving-demos/zkir-mt`** | Midnight's own threaded browser prover proof of concept (wasm-bindgen-rayon, atomics, build-std) | Apache-2.0 | In tree at fc055a9; "not production code" | The path for threads |
| **midnight-proofs 0.8.3** (current) | Same key expansion and clone pattern as 0.7.3 | MIT/Apache | Current | Upstream would benefit |
| **Kuira** (Android) | Native `midnight-zkir` over JNI, wallet circuits up to k=15. No prover modifications mentioned | not stated | Alpha | Shows native works, not a browser fix |
| **Mopro / zkmopro** | Native mobile proving toolkit (Circom, Halo2, Noir). Halo2 RSA at ~5 GB crashes phones | MIT/Apache | Active | Reference for a future app |
| **webgpu-groth16** (crate 0.1.x) | BLS12-381 MSM in WGSL (Pippenger), browser-targeted | see crate LICENSE | Early | Candidate if WebGPU is ever pursued |
| **ICME msm-webgpu** | WebGPU MSM, **BN254 only** | not stated | v0.1.0, May 2025 | Wrong curve |
| **Penumbra/demox WebGPU** | WebGPU MSM for BLS12-377 / Edwards BLS12 | not stated in post | Research | Wrong curve |
| **zk-stream** (nzengi) | Out-of-core STARK prover (disk-backed NTT) | not stated | Research | Different proof system |

## 8. Files and how to reproduce

All paths were in the session scratch folder where this was measured (1 Dec 2026); the patch, the native harness source and the browser timings are kept beside this file. The binaries and build folders were not kept: rebuilding takes about 25 minutes.

| Path | What it is |
|---|---|
| `lean/lean-midnight-proofs-0.7.3.patch` | The whole change against crates.io midnight-proofs 0.7.3. Contains the levels via env `LEAN` (default 2; WebAssembly always 2) and the measurement hook `mark()` |
| `lean/mp073/` | Patched crate (git, first commit = pristine) |
| `lean/src/main.rs` | Native harness: counting allocator, phase marks |
| `lean/bin/lean-prover` | Native harness binary |
| `lean/bin/lean-verify` | Independent verifier, unpatched crates only |
| `lean/out/*.proof`, `*.pis` | Native proofs and public inputs |
| `lean-wasm/` | Browser build (zkir-wasm `lib.rs` unchanged, patched midnight-proofs) |
| `lean-wasm/pkg-z/` | Size-optimised build |
| `lean-wasm/pkg-3/` | Speed-optimised build |
| `lean-harness/run.sh <label> <zk dir> <circuit…>` | Browser runs |
| `lean-timing/browser.jsonl` | Browser results |
| `lean-timing/proofs-*/` | Browser proofs |
| `lp-files/` | Keys, IR and params, SHA-256-checked against `docs/fingerprints.md` and `bboard-ui/scripts/params.sha256.json`; params fetched from keys.veilcore.org by fingerprint |

Build notes for this machine:

- static.rust-lang.org is blocked by the proxy, so the wasm32 standard library was built from
  source. Rust 1.97.0's `library/` was cloned from GitHub at the compiler's commit. I built
  with `RUSTC_BOOTSTRAP=1 -Z build-std=std,panic_abort`, `--cfg getrandom_backend="wasm_js"`,
  and `CC_wasm32_unknown_unknown=clang`. The sysroot symlink was removed afterwards.
- A normal setup would just `rustup target add wasm32-unknown-unknown`.
- `cargo fetch` of the ledger workspace pulled the `v8` crate (184 MB); I deleted it.
- Build folders were deleted to free disk. Rebuilding takes about 16 min native and 8 min
  for WebAssembly.

## Sources

- Midnight source: `midnight-ledger` (local clone, commit fc055a9, Apache-2.0):
  - `zkir-wasm/src/lib.rs`
  - `zkir/src/ir_v1.rs`
  - `transient-crypto/src/proofs.rs`
  - `ledger/src/structure.rs` (verify path)
  - `wasm-proving-demos/`
  - `flake.nix`
- crates.io sources:
  - midnight-proofs 0.7.3 (`src/plonk/mod.rs` `ProvingKey::read`, `prover.rs`,
    `evaluation.rs`, `poly/kzg/mod.rs` `multi_open`, `poly/domain.rs`)
  - midnight-proofs 0.8.3 (same pattern)
  - midnight-zk-stdlib 1.3.0
  - midnight-transient-crypto 2.2.0
- zcash halo2 issue #427: https://github.com/zcash/halo2/issues/427
- Taiko halo2 PR #6 (memory reduction port, 8.97 → 3.30 GB): https://github.com/taikoxyz/halo2/pull/6
- PSE zkevm-circuits issue #1768 (extended-domain polys largest; Scroll mem reduction PR #274): https://github.imc.re/privacy-scaling-explorations/zkevm-circuits/issues/1768
- Tachyon halo2 notes: https://github.com/kroma-network/tachyon/blob/af6ffc909cc63318244ea2782f56b97c962c8594/tachyon/zk/plonk/halo2/README.md
- Kuira on-device proving: https://kuiralabs.github.io/kuira-sdk-android/on-device-proving/
- Mopro performance: https://30fcbdc3.mopro.pages.dev/docs/performance
- webgpu-groth16 (BLS12-381 WGSL MSM): https://docs.rs/crate/webgpu-groth16/0.1.1
- ICME msm-webgpu (BN254): https://docs.rs/crate/msm-webgpu/latest
- Penumbra, WebGPU client-side cryptography: https://penumbra.zone/blog/accelerating-client-side-cryptography-with-webgpu
- zk-stream, out-of-core prover: https://dev.to/nzengi/a-zk-provers-ram-is-a-dial-not-a-wall-3blg
- Phone limits: see `phone-proving.md` sources (WebKit bugs 269777/269937, three.js iOS 26 report, Catch Metrics, V8 4 GB).
