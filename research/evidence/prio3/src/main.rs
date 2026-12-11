//! Synthetic in-process Prio3Count benchmark. Not a network protocol.
use prio::{
    codec::{Decode, Encode, ParameterizedDecode},
    field::{random_vector, Field64, FieldElement},
    vdaf::{prio3::Prio3Count, test_utils::run_vdaf_prepare, Aggregator, Client, Collector, Vdaf},
};
use rand::{rngs::OsRng, RngCore};
use serde_json::{json, Value};
use std::{error::Error, time::Instant};

type Res<T> = Result<T, Box<dyn Error>>;
type Input = <Prio3Count as Vdaf>::InputShare;
type Output = <Prio3Count as Vdaf>::OutputShare;
fn random16() -> [u8; 16] {
    let mut out = [0; 16]; OsRng.fill_bytes(&mut out); out
}

// At this pinned version the first leader field is the measurement share.
// Add one to an honestly generated positive report without changing its proof.
// This is a syntactically valid encoding of a tampered report, not a decode failure.
fn nonbinary_leader(vdaf: &Prio3Count, leader: &Input) -> Res<Input> {
    let mut encoded = leader.get_encoded()?;
    let size = Field64::ENCODED_SIZE;
    let field = Field64::get_decoded(&encoded[..size])?;
    encoded[..size].copy_from_slice(&(field + Field64::one()).get_encoded()?);
    Ok(Input::get_decoded_with_param(&(vdaf, 0usize), &encoded)?)
}

fn prio_batch(bits: &[bool], tamper: bool) -> Res<(u64, usize, usize, usize)> {
    let vdaf = Prio3Count::new_count(2)?;
    let key = random16();
    let mut out: [Vec<Output>; 2] = [Vec::new(), Vec::new()];
    let mut rejected = 0;
    let mut bytes = 0;
    for (i, bit) in bits.iter().enumerate() {
        let nonce = random16();
        let (public, mut shares) = vdaf.shard(bit, &nonce)?;
        if tamper && i == 0 {
            assert!(*bit);
            shares[0] = nonbinary_leader(&vdaf, &shares[0])?;
        }
        bytes += public.get_encoded()?.len() + 2 * nonce.len();
        for share in &shares { bytes += share.get_encoded()?.len(); }
        match run_vdaf_prepare(&vdaf, &key, &(), &nonce, public, shares) {
            Ok(outputs) => {
                assert_eq!(outputs.len(), 2);
                for (dst, share) in out.iter_mut().zip(outputs) { dst.push(share); }
            }
            Err(e) => {
                // Only the deliberately tampered report may be rejected.
                if !tamper || i != 0 { return Err(Box::new(e)); }
                rejected += 1;
            }
        }
    }
    let count = out[0].len();
    assert_eq!(out[1].len(), count);
    assert!(count >= 2, "minimum cohort");
    let aggregate = [vdaf.aggregate(&(), std::mem::take(&mut out[0]))?,
                     vdaf.aggregate(&(), std::mem::take(&mut out[1]))?];
    let total = vdaf.unshard(&(), aggregate, count)?;
    assert!(total <= count as u64);
    Ok((total, count, rejected, bytes))
}

// Same-field unvalidated additive-sharing baseline, not the previous JS implementation.
// OS-backed library field samples, no proof validation. Deliberate 2 replaces a 1.
fn raw_batch(bits: &[bool], tamper: bool) -> Res<u64> {
    let mut a = Field64::zero();
    let mut b = Field64::zero();
    for (i, bit) in bits.iter().enumerate() {
        let r = random_vector::<Field64>(1)?[0];
        let v = u64::from(*bit) + u64::from(tamper && i == 0);
        a += r;
        b += Field64::from(v) - r;
    }
    Ok(u64::from(a + b))
}
fn cert(n: usize, m: usize, p: u64, threshold: usize, f: usize) -> Value {
    assert!(p <= m as u64 && m <= n && threshold <= n && f <= n);
    let p = p as usize;
    let lo = p.saturating_sub(f);
    let hi = n.min(p + (n - m) + f);
    json!({"eligible":n,"contributors":m,"positive":p,"unknown":n-m,"lower":lo,"upper":hi,
        "decision":if lo >= threshold {"investigate"} else if hi < threshold {"below_threshold"} else {"abstain"}})
}
fn main() -> Res<()> {
    let bits = [true, false, false, true, false, false];
    let good = prio_batch(&bits, false)?;
    assert_eq!((good.0, good.1, good.2), (2, 6, 0));
    let bad = prio_batch(&bits, true)?;
    assert_eq!((bad.0, bad.1, bad.2), (1, 5, 1));
    let raw = raw_batch(&bits, true)?;
    assert_eq!(raw, 3); // valid-looking total, yet inaccurate
    let mut runs = Vec::new();
    for n in [50usize, 1000] {
        let bits: Vec<bool> = (0..n).map(|i| i % 3 == 0).collect();
        let expected = bits.iter().filter(|b| **b).count() as u64;
        let mut raw_ms = Vec::new();
        let mut prio_ms = Vec::new();
        let mut client_bytes = 0;
        for _ in 0..5 {
            let t = Instant::now();
            assert_eq!(raw_batch(&bits, false)?, expected);
            raw_ms.push(t.elapsed().as_secs_f64() * 1000.0);
            let t = Instant::now();
            let r = prio_batch(&bits, false)?;
            prio_ms.push(t.elapsed().as_secs_f64() * 1000.0);
            assert_eq!((r.0, r.1, r.2), (expected, n, 0));
            client_bytes = r.3;
        }
        runs.push(json!({"cohort":n,"repetitions":5,"raw_ms":raw_ms,"prio_ms":prio_ms,
            "prio_client_payload_bytes":client_bytes,"raw_share_payload_bytes":n*16,
            "payload_note":"Prio includes two nonce copies, one encoded public share (empty for Count), input shares; raw counts just two field elements. Neither includes transport, credentials, preparation traffic or framing.",
            "count":expected,"certificate":cert(n,n,expected,n/4,3)}));
    }
    let report = json!({"library":"prio 0.16.8 / Prio3Count","execution":"in-process, fresh random keys/nonces",
      "honest":{"expected":2,"count":good.0,"accepted":good.1,"rejected":good.2},
      "negative_control":{"true_count":2,"unvalidated_sum":raw,"prio_count":bad.0,"accepted":bad.1,"rejected":bad.2,
      "certificate":cert(6,bad.1,bad.0,3,0)},
      "benchmark":runs,"limitations":["single-process harness, no independent operators","no eligibility integration or nonce ledger","single tampering strategy is not exhaustive malicious-client evaluation","timings exclude transport and credential verification","mathematical validity is not truthful evidence"]});
    let path = std::env::args().nth(1).unwrap_or_else(|| "prio_results.json".to_string());
    let pretty = serde_json::to_string_pretty(&report)?;
    std::fs::write(path, format!("{pretty}\n"))?;
    println!("{pretty}");
    Ok(())
}
