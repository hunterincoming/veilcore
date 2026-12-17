//! Research only. Runs a two-party boolean circuit, given in Bristol Fashion, under
//! Polytune's implementation of authenticated garbling (Wang, Ranellucci, Katz 2017,
//! "Global-Scale Secure Multiparty Computation"). Polytune states security against malicious
//! parties; it is alpha software and has not been audited, and neither has this wrapper.
// SPDX-License-Identifier: Apache-2.0

use polytune::channel::Channel;
use polytune::garble_lang::circuit::{Circuit as SsaCircuit, Gate};
use polytune::garble_lang::register_circuit::Circuit;
use sha2::{Digest, Sha256};

/// A circuit read from Bristol Fashion text, and the SHA-256 of that text (the circuit id).
pub struct Loaded {
    pub circuit: Circuit,
    pub id: [u8; 32],
    pub inputs: [usize; 2],
    pub outputs: usize,
    pub and_gates: usize,
}

/// Parse Bristol Fashion as `src/circuit.ts` writes it: two parties, one output value,
/// XOR / AND / INV gates, every gate's output wire numbered right after the one before.
pub fn load_bristol(text: &str) -> Result<Loaded, String> {
    let id: [u8; 32] = Sha256::digest(text.as_bytes()).into();
    let mut lines = text.lines();
    let nums = |l: Option<&str>| -> Result<Vec<usize>, String> {
        l.ok_or("truncated header")?
            .split_whitespace()
            .map(|t| t.parse::<usize>().map_err(|_| format!("not a number: {t}")))
            .collect()
    };
    let h1 = nums(lines.next())?;
    let h2 = nums(lines.next())?;
    let h3 = nums(lines.next())?;
    if h1.len() != 2 || h2.len() != 3 || h2[0] != 2 || h3.len() != 2 || h3[0] != 1 {
        return Err("header: expected 'gates wires', '2 n0 n1', '1 outputs'".into());
    }
    let (n_gates, n_wires, n0, n1, n_out) = (h1[0], h1[1], h2[1], h2[2], h3[1]);
    let n_in = n0 + n1;
    if n_wires != n_in + n_gates || n_out == 0 || n_out > n_gates {
        return Err("header: wire count does not match inputs plus gates".into());
    }
    let mut gates = Vec::with_capacity(n_gates);
    let mut and_gates = 0;
    for line in lines {
        if line.is_empty() {
            continue;
        }
        let t: Vec<&str> = line.split_whitespace().collect();
        let w = |s: &str| -> Result<usize, String> {
            let v = s.parse::<usize>().map_err(|_| format!("not a wire: {s}"))?;
            if v >= n_in + gates.len() { Err(format!("wire {v} used before it is made")) } else { Ok(v) }
        };
        let expect_out = n_in + gates.len();
        let (gate, out) = match (t.len(), *t.last().unwrap_or(&"")) {
            (6, "XOR") => (Gate::Xor(w(t[2])?, w(t[3])?), t[4]),
            (6, "AND") => {
                and_gates += 1;
                (Gate::And(w(t[2])?, w(t[3])?), t[4])
            }
            (5, "INV") => (Gate::Not(w(t[2])?), t[3]),
            _ => return Err(format!("unreadable gate: {line}")),
        };
        if out.parse::<usize>().ok() != Some(expect_out) {
            return Err(format!("gate output wires must be in order: {line}"));
        }
        gates.push(gate);
    }
    if gates.len() != n_gates {
        return Err("gate count does not match the header".into());
    }
    let circuit: Circuit = SsaCircuit {
        input_gates: vec![n0, n1],
        gates,
        output_gates: (n_wires - n_out..n_wires).collect(),
    }
    .into();
    Ok(Loaded { circuit, id, inputs: [n0, n1], outputs: n_out, and_gates })
}

/// What both engines must agree on before computing: the session and the exact circuit.
pub fn binding(session: &str, circuit_id: &[u8; 32], p_eval: usize) -> Vec<u8> {
    let mut h = Sha256::new();
    h.update(b"veilcore:2pc:engine:polytune:v1\0");
    h.update(session.as_bytes());
    h.update([0u8, p_eval as u8]);
    h.update(circuit_id);
    h.finalize().to_vec()
}

/// Run one party. Party 0 holds the first input block (the reference record), party 1 the
/// second (the candidate). `p_eval` is the party that evaluates, and so learns the output
/// first. Both parties get the output, or an error.
pub async fn run_party<C: Channel>(
    channel: &C,
    loaded: &Loaded,
    session: &str,
    party: usize,
    p_eval: usize,
    input: &[bool],
    tmp_dir: Option<&std::path::Path>,
) -> Result<Vec<bool>, String> {
    if party > 1 || p_eval > 1 {
        return Err("party and evaluator are 0 or 1".into());
    }
    if input.len() != loaded.inputs[party] {
        return Err(format!("this party puts in {} bits, got {}", loaded.inputs[party], input.len()));
    }
    let other = 1 - party;
    let mine = binding(session, &loaded.id, p_eval);
    channel.send_bytes_to(other, mine.clone(), "vc binding").await.map_err(|e| format!("send: {e:?}"))?;
    let theirs = channel.recv_bytes_from(other, "vc binding").await.map_err(|e| format!("receive: {e:?}"))?;
    if theirs != mine {
        return Err("the two engines were started for different sessions or circuits".into());
    }
    polytune::mpc(channel, &loaded.circuit, input, p_eval, party, &[0, 1], tmp_dir)
        .await
        .map_err(|e| format!("engine refused: {e}"))
}
