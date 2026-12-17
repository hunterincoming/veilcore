# vc2pc-engine (research)

**Research demo, not audited, not for real breeders' markers.** Kept for comparison only.

Runs VeilCore's two-party comparison circuit (Bristol Fashion, written by `../src/circuit.ts`)
under [Polytune](https://github.com/sine-fdn/polytune), one process per side over TCP.

- Polytune is pinned to commit `0c34fe71d6ccd8819c597ab966a012dac1fbe35d` (11 Dec 2026) in
  `Cargo.toml`; `Cargo.lock` records it and the checksum of every other crate. Build with
  `cargo build --release --locked`.
- Polytune states that it implements the multi-party authenticated-garbling protocol of
  Wang, Ranellucci and Katz (2017) and is secure against malicious parties controlling all but
  one party. It is alpha software and claims no audit. This wrapper is not reviewed either.
- Before computing, the two processes compare a hash of the session id, the circuit's SHA-256
  and which party evaluates, and stop if it differs.
- A side's input bits come on standard input, never on the command line.
- `--tamper` and `--trace` exist only for the tests in `../attack/engine.test.ts`: `--tamper`
  flips one bit in one message this side sends, to check the other side notices.

Other engines read on 16-17 Dec 2026 and not used (reasons in `../DESIGN.md` section 0):
emp-ag2pc `d91b49c2` (archived), emp-ag `2f7c1e90` (not yet built or measured),
mpz `dba3538b` (semi-honest garbling only; TLSNotary-specific).
