//! One party of the comparison as its own process, talking to the other over TCP.
//!   vc2pc-engine --party 0|1 --eval 0|1 --session <hex> --circuit <bristol file>
//!                (--listen <port> | --connect <host:port>)
//! The party's input bits come on stdin as a line of 0s and 1s (never on the command line).
//! Prints one JSON line.
// SPDX-License-Identifier: Apache-2.0

use polytune::channel::Channel;
use std::io::Read;
use std::sync::atomic::{AtomicU64, Ordering};
use std::time::Instant;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::tcp::{OwnedReadHalf, OwnedWriteHalf};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::Mutex;
use vc2pc_engine::{load_bristol, run_party};

struct Tcp {
    r: Mutex<OwnedReadHalf>,
    w: Mutex<OwnedWriteHalf>,
    sent: AtomicU64,
    received: AtomicU64,
    messages: AtomicU64,
    trace: bool,
    /// TEST ONLY: change one message this party sends, to check that the other side notices.
    tamper: Option<Tamper>,
    seen: Mutex<std::collections::HashMap<String, usize>>,
}

/// `--tamper <phase>:<nth>:<how>`: in the nth message (from 0) sent in a phase whose name
/// is exactly <phase>, either `byte:<offset>` flips the low bit of that byte (a negative
/// offset counts from the end), or `bool-after-nonzero:<k>` flips the low bit of the byte
/// after the k-th non-zero byte past the first 9 bytes (in Polytune's encoding of a list of
/// optional (bit, MAC) pairs, that is the bit of an entry that is present).
struct Tamper {
    phase: String,
    nth: usize,
    how: String,
    arg: i64,
}

fn parse_tamper(s: &str) -> Option<Tamper> {
    let p: Vec<&str> = s.rsplitn(4, ':').collect();
    if p.len() != 4 {
        return None;
    }
    Some(Tamper { phase: p[3].to_string(), nth: p[2].parse().ok()?, how: p[1].to_string(), arg: p[0].parse().ok()? })
}

/// Largest single message accepted from the other side.
const MAX_MESSAGE: usize = 1 << 30;

impl Channel for Tcp {
    type SendError = std::io::Error;
    type RecvError = std::io::Error;
    async fn send_bytes_to(&self, _party: usize, mut data: Vec<u8>, phase: &str) -> Result<(), Self::SendError> {
        let nth = {
            let mut seen = self.seen.lock().await;
            let n = seen.entry(phase.to_string()).or_insert(0);
            *n += 1;
            *n - 1
        };
        if self.trace {
            let nz: Vec<usize> = data.iter().enumerate().filter(|(_, b)| **b != 0).map(|(i, _)| i).take(6).collect();
            eprintln!("send phase={phase:?} nth={nth} len={} first-nonzero={nz:?}", data.len());
        }
        if let Some(t) = &self.tamper {
            if t.phase == phase && t.nth == nth && !data.is_empty() {
                let at = match t.how.as_str() {
                    "byte" => Some(if t.arg < 0 { data.len() as i64 + t.arg } else { t.arg } as usize),
                    "bool-after-nonzero" => data.iter().enumerate().skip(9).filter(|(_, b)| **b != 0).map(|(i, _)| i + 1).nth(t.arg as usize),
                    _ => None,
                };
                match at {
                    Some(i) if i < data.len() => {
                        data[i] ^= 1;
                        eprintln!("TAMPERED phase={phase:?} nth={nth} byte={i}");
                    }
                    _ => eprintln!("TAMPER MISSED phase={phase:?} nth={nth}"),
                }
            }
        }
        let mut w = self.w.lock().await;
        w.write_all(&(data.len() as u64).to_be_bytes()).await?;
        w.write_all(&data).await?;
        w.flush().await?;
        self.sent.fetch_add(data.len() as u64 + 8, Ordering::Relaxed);
        self.messages.fetch_add(1, Ordering::Relaxed);
        Ok(())
    }
    async fn recv_bytes_from(&self, _party: usize, _phase: &str) -> Result<Vec<u8>, Self::RecvError> {
        let mut r = self.r.lock().await;
        let mut len = [0u8; 8];
        r.read_exact(&mut len).await?;
        let len = u64::from_be_bytes(len) as usize;
        if len > MAX_MESSAGE {
            return Err(std::io::Error::other("message too large"));
        }
        let mut buf = vec![0u8; len];
        r.read_exact(&mut buf).await?;
        self.received.fetch_add(len as u64 + 8, Ordering::Relaxed);
        Ok(buf)
    }
}

fn arg(name: &str) -> Option<String> {
    let a: Vec<String> = std::env::args().collect();
    a.iter().position(|x| x == name).and_then(|i| a.get(i + 1).cloned())
}

fn peak_rss_kb() -> u64 {
    std::fs::read_to_string("/proc/self/status")
        .ok()
        .and_then(|s| s.lines().find(|l| l.starts_with("VmHWM:")).and_then(|l| l.split_whitespace().nth(1)?.parse().ok()))
        .unwrap_or(0)
}

fn esc(s: &str) -> String {
    s.chars().flat_map(|c| if c == '"' || c == '\\' { vec!['\\', c] } else if c.is_control() { vec![' '] } else { vec![c] }).collect()
}

async fn go() -> Result<String, String> {
    let party: usize = arg("--party").and_then(|v| v.parse().ok()).ok_or("--party 0|1")?;
    let p_eval: usize = arg("--eval").and_then(|v| v.parse().ok()).ok_or("--eval 0|1")?;
    let session = arg("--session").ok_or("--session <hex>")?;
    let path = arg("--circuit").ok_or("--circuit <file>")?;
    let text = std::fs::read_to_string(&path).map_err(|e| format!("circuit: {e}"))?;
    let t0 = Instant::now();
    let loaded = load_bristol(&text)?;
    drop(text);
    let load_ms = t0.elapsed().as_millis();
    let mut line = String::new();
    std::io::stdin().read_to_string(&mut line).map_err(|e| format!("stdin: {e}"))?;
    let input: Vec<bool> = line.trim().bytes().map(|b| match b {
        b'0' => Ok(false),
        b'1' => Ok(true),
        _ => Err("input bits are 0 or 1".to_string()),
    }).collect::<Result<_, _>>()?;
    let stream = if let Some(port) = arg("--listen") {
        let l = TcpListener::bind(format!("127.0.0.1:{port}")).await.map_err(|e| format!("listen: {e}"))?;
        l.accept().await.map_err(|e| format!("accept: {e}"))?.0
    } else {
        let addr = arg("--connect").ok_or("--listen <port> or --connect <host:port>")?;
        let mut tries = 0;
        loop {
            match TcpStream::connect(&addr).await {
                Ok(s) => break s,
                Err(e) if tries > 100 => return Err(format!("connect: {e}")),
                Err(_) => {
                    tries += 1;
                    tokio::time::sleep(std::time::Duration::from_millis(100)).await;
                }
            }
        }
    };
    stream.set_nodelay(true).ok();
    let (r, w) = stream.into_split();
    let tamper = match arg("--tamper") {
        Some(t) => Some(parse_tamper(&t).ok_or("--tamper <phase>:<nth>:<how>:<arg>")?),
        None => None,
    };
    let ch = Tcp {
        r: Mutex::new(r),
        w: Mutex::new(w),
        sent: 0.into(),
        received: 0.into(),
        messages: 0.into(),
        trace: std::env::args().any(|a| a == "--trace"),
        tamper,
        seen: Mutex::new(Default::default()),
    };
    let t1 = Instant::now();
    let tmp = arg("--tmp-dir").map(std::path::PathBuf::from);
    let out = run_party(&ch, &loaded, &session, party, p_eval, &input, tmp.as_deref()).await;
    let stats = format!(
        "\"andGates\":{},\"loadMs\":{},\"runMs\":{},\"bytesSent\":{},\"bytesReceived\":{},\"messagesSent\":{},\"peakRssKb\":{}",
        loaded.and_gates, load_ms, t1.elapsed().as_millis(),
        ch.sent.load(Ordering::Relaxed), ch.received.load(Ordering::Relaxed), ch.messages.load(Ordering::Relaxed), peak_rss_kb()
    );
    match out {
        Ok(bits) => Ok(format!("{{\"ok\":true,\"output\":\"{}\",{stats}}}", bits.iter().map(|b| if *b { '1' } else { '0' }).collect::<String>())),
        Err(e) => Ok(format!("{{\"ok\":false,\"error\":\"{}\",{stats}}}", esc(&e))),
    }
}

#[tokio::main(flavor = "current_thread")]
async fn main() {
    match go().await {
        Ok(line) => println!("{line}"),
        Err(e) => {
            println!("{{\"ok\":false,\"error\":\"{}\"}}", esc(&e));
            std::process::exit(2);
        }
    }
}
