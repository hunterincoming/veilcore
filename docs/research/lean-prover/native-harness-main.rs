// Native measurement harness for Midnight's v1 (verifier-key[v6]) proving path, as zkir-wasm 2.2.0 runs it.
// Usage:
//   lean-prover prove  <files dir> <pre dir> <circuit> <out prefix> [--no-verify]
//   lean-prover verify <files dir> <circuit> <out prefix>      (checks <out>.proof against <out>.pis with the published vk)
use std::alloc::{GlobalAlloc, Layout, System};
use std::sync::atomic::{AtomicUsize, Ordering::Relaxed};
use std::time::Instant;

struct Counting;
static CUR: AtomicUsize = AtomicUsize::new(0);
static PEAK: AtomicUsize = AtomicUsize::new(0);
unsafe impl GlobalAlloc for Counting {
    unsafe fn alloc(&self, l: Layout) -> *mut u8 {
        let p = unsafe { System.alloc(l) };
        if !p.is_null() {
            let c = CUR.fetch_add(l.size(), Relaxed) + l.size();
            PEAK.fetch_max(c, Relaxed);
        }
        p
    }
    unsafe fn dealloc(&self, p: *mut u8, l: Layout) {
        unsafe { System.dealloc(p, l) };
        CUR.fetch_sub(l.size(), Relaxed);
    }
    unsafe fn alloc_zeroed(&self, l: Layout) -> *mut u8 {
        let p = unsafe { System.alloc_zeroed(l) };
        if !p.is_null() {
            let c = CUR.fetch_add(l.size(), Relaxed) + l.size();
            PEAK.fetch_max(c, Relaxed);
        }
        p
    }
    unsafe fn realloc(&self, p: *mut u8, l: Layout, n: usize) -> *mut u8 {
        let q = unsafe { System.realloc(p, l, n) };
        if !q.is_null() {
            if n > l.size() {
                let c = CUR.fetch_add(n - l.size(), Relaxed) + (n - l.size());
                PEAK.fetch_max(c, Relaxed);
            } else {
                CUR.fetch_sub(l.size() - n, Relaxed);
            }
        }
        q
    }
}
#[global_allocator]
static A: Counting = Counting;

static T0: std::sync::OnceLock<Instant> = std::sync::OnceLock::new();
fn mb(x: usize) -> f64 {
    (x as f64 / 1048576.0 * 10.0).round() / 10.0
}
/// Print a phase mark: seconds since start, live heap now, peak heap since last mark; then reset peak.
pub fn mark(label: &str) {
    let t = T0.get().unwrap().elapsed().as_secs_f64();
    let cur = CUR.load(Relaxed);
    let peak = PEAK.swap(cur, Relaxed);
    GLOBAL_PEAK.fetch_max(peak, Relaxed);
    eprintln!("MARK {t:8.2}s  live {:8.1} MB  peak-since-last {:8.1} MB  {label}", mb(cur), mb(peak));
}
static GLOBAL_PEAK: AtomicUsize = AtomicUsize::new(0);
fn track_global() {
    GLOBAL_PEAK.fetch_max(PEAK.load(Relaxed), Relaxed);
}

use tc_old::proofs::{ParamsProver, ParamsProverProvider, ProvingKeyMaterial, Resolver, Zkir};
use zkir::IrSource;

struct Files {
    dir: String,
    circuit: String,
}
impl ParamsProverProvider for Files {
    async fn get_params(&self, k: u8) -> std::io::Result<ParamsProver> {
        track_global();
        mark(&format!("getParams(k={k}) called"));
        let b = std::fs::read(format!("{}/params/bls_midnight_2p{k}", self.dir))?;
        let p = ParamsProver::read(&b[..]);
        track_global();
        mark("params parsed");
        p
    }
}
impl Resolver for Files {
    async fn resolve_key(&self, _k: tc_old::proofs::KeyLocation) -> std::io::Result<Option<ProvingKeyMaterial>> {
        let c = &self.circuit;
        Ok(Some(ProvingKeyMaterial {
            prover_key: std::fs::read(format!("{}/keys/{c}.prover", self.dir))?,
            verifier_key: std::fs::read(format!("{}/keys/{c}.verifier", self.dir))?,
            ir_source: std::fs::read(format!("{}/zkir/{c}.bzkir", self.dir))?,
        }))
    }
}

fn fr_from_dec(s: &str) -> tc::curve::Fr {
    // decimal -> little-endian bytes
    let mut digits: Vec<u32> = vec![0]; // base 2^32 little-endian
    for ch in s.bytes() {
        let d = (ch - b'0') as u64;
        let mut carry = d;
        for limb in digits.iter_mut() {
            let v = (*limb as u64) * 10 + carry;
            *limb = v as u32;
            carry = v >> 32;
        }
        if carry > 0 {
            digits.push(carry as u32);
        }
    }
    let mut bytes: Vec<u8> = digits.iter().flat_map(|l| l.to_le_bytes()).collect();
    while bytes.len() > 32 && *bytes.last().unwrap() == 0 {
        bytes.pop();
    }
    tc::curve::Fr::from_le_bytes(&bytes).expect("in field")
}

fn main() -> anyhow_lite::Result {
    T0.set(Instant::now()).unwrap();
    mp::MARK_HOOK.store(mark as fn(&str) as usize, Relaxed);
    let a: Vec<String> = std::env::args().collect();
    match a[1].as_str() {
        "prove" => prove(&a[2], &a[3], &a[4], &a[5], a.iter().any(|x| x == "--no-verify")),
        "verify" => verify(&a[2], &a[3], &a[4]),
        _ => panic!("usage"),
    }
}

mod anyhow_lite {
    pub type Result = std::result::Result<(), Box<dyn std::error::Error>>;
}

fn prove(dir: &str, pre: &str, circuit: &str, out: &str, no_verify: bool) -> anyhow_lite::Result {
    let meta = std::fs::read_to_string(format!("{pre}/{circuit}.json"))?;
    let bind = meta.split("\"bindingInput\": \"").nth(1).and_then(|s| s.split('"').next());
    let mut preimage: tc::proofs::ProofPreimage =
        serialize::tagged_deserialize(&mut &std::fs::read(format!("{pre}/{circuit}.preimage"))?[..])?;
    if let Some(b) = bind {
        preimage.binding_input = fr_from_dec(b);
    }
    let f = Files { dir: dir.into(), circuit: circuit.into() };
    let pkm = futures_executor::block_on(f.resolve_key(tc_old::proofs::KeyLocation(Default::default())))?.unwrap();
    let tag = serialize::peek_tag(&mut std::io::Cursor::new(&pkm.verifier_key))?;
    assert_eq!(tag, "verifier-key[v6]", "this harness covers the v1 path VeilCore's keys use");
    let old = zkir::ir_v1::preimage_to_v1(&preimage);
    mark("start");
    let ir = <IrSource as Zkir>::load_ir_from_tagged(std::io::Cursor::new(&pkm.ir_source[..]))?;
    let vk: tc_old::proofs::VerifierKey = serialize::tagged_deserialize(&mut &pkm.verifier_key[..])?;
    let pk = <IrSource as Zkir>::load_prover_key_from_tagged(std::io::Cursor::new(&pkm.prover_key[..]))?;
    drop(pkm);
    mark("files loaded");
    let t = Instant::now();
    let (proof, pis, _skips) =
        futures_executor::block_on(<IrSource as Zkir>::prove(&ir, rand::rngs::OsRng, &f, pk, &old)).map_err(|e| e.to_string())?;
    track_global();
    mark("proof done");
    let prove_s = t.elapsed().as_secs_f64();
    let mut pis_b = Vec::new();
    serialize::Serializable::serialize(&pis, &mut pis_b)?;
    std::fs::write(format!("{out}.proof"), &proof.0)?;
    std::fs::write(format!("{out}.pis"), &pis_b)?;
    if !no_verify {
        let k = vk.force_init_k();
        mark("self-verify start");
        let params = tc_old::proofs::ParamsVerifier::read(&std::fs::read(format!("{dir}/params/bls_midnight_2p{k}"))?[..])?;
        let r = vk.verify(&params, &proof, pis.iter().copied());
        track_global();
        mark(&format!("self-verify: {}", if r.is_ok() { "OK" } else { "FAILED" }));
    }
    track_global();
    eprintln!(
        "RESULT circuit={circuit} prove_s={prove_s:.1} proof_bytes={} heap_peak_MB={}",
        proof.0.len(),
        mb(GLOBAL_PEAK.load(Relaxed))
    );
    Ok(())
}

fn verify(dir: &str, circuit: &str, out: &str) -> anyhow_lite::Result {
    let vkb = std::fs::read(format!("{dir}/keys/{circuit}.verifier"))?;
    let vk: tc_old::proofs::VerifierKey = serialize::tagged_deserialize(&mut &vkb[..])?;
    let proof = tc_old::proofs::Proof(std::fs::read(format!("{out}.proof"))?);
    let pis: Vec<tc_old::curve::Fr> = serialize::Deserializable::deserialize(&mut &std::fs::read(format!("{out}.pis"))?[..], 0)?;
    let k = vk.force_init_k();
    let params = tc_old::proofs::ParamsVerifier::read(&std::fs::read(format!("{dir}/params/bls_midnight_2p{k}"))?[..])?;
    let r = vk.verify(&params, &proof, pis.iter().copied());
    println!("VERIFY {circuit} {out}: {}", if r.is_ok() { "ACCEPTED" } else { "REJECTED" });
    // negative control: flip one byte in the proof
    let mut bad = proof.0.clone();
    let i = bad.len() / 2;
    bad[i] ^= 1;
    let r2 = vk.verify(&params, &tc_old::proofs::Proof(bad), pis.iter().copied());
    println!("VERIFY {circuit} flipped byte {i}: {}", if r2.is_ok() { "ACCEPTED (BAD!)" } else { "REJECTED (good)" });
    Ok(())
}

trait VkExt {
    fn force_init_k(&self) -> u8;
}
impl VkExt for tc_old::proofs::VerifierKey {
    fn force_init_k(&self) -> u8 {
        // k from the vk header is not public API; read it back through a tiny verify-free path.
        std::env::var("K").ok().and_then(|s| s.parse().ok()).expect("set K env")
    }
}
