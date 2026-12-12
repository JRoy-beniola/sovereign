# Same-scheme fee counterexample v1

Global optimality requires an upper bound on every unobserved alternative. Refutation does not: one independently verified alternative suffices to lower-bound regret. For same-scheme eligible direct/regular plans, define annualized fee gap g in bps and user-assigned net incremental value v of regular-plan assistance, also bps. With v in [L,H], regret of regular within this two-plan comparison is max(0,g-v), bounded by [max(0,g-H),max(0,g-L)]. Challenge if lower endpoint exceeds tolerance; certify within-pair only if upper endpoint is at most tolerance; otherwise abstain. No global certificate or inference of legal eligibility from reported expense fields. Exact identity and as-of date are required. Other transaction costs and eligibility differences must be held equal or modeled separately. This elementary witness is not claimed novel.

The complete HDFC November 2026 archive has 108 schemes, 3,240 rows and 87 positive-both-field pairs as of Nov 30. With tolerance 10 bps, 85 of 87 hypothetical regular recommendations are challengeable assuming zero additional service value; 28 under [0,50] bps; none under [0,100]. Two are within-pair at every tested bound. These are sensitivity scenarios, not actual consumer harms.

Sequential independent scans average 16.07 pages per target; exact same-snapshot page locator averages 1, but is an oracle. All 33 pages are touched by the full 87-target workload, so batch cache matches full retrieval. A cheap complete structured feed defeats the premise of a sophisticated query algorithm here. Do not claim real adaptive speedup from the oracle. Rate-limit failure and measured page times are genuine acquisition observations, but replay timings omit pacing and failed call latency. Future work should target independently sourced, heterogeneous documents with source dependence and freshness/coverage guarantees, not repeated AMFI pagination. Negative control: missing, stale and wrong-scheme evidence must abstain; content falsification from apparently authentic sources is not addressed.

Reproduce using the original archive (not checked into repo):
```bash
python research/evidence/paired_witness.py amfi_hdfc_2026_11.tar.gz --out paired_witness_results.json
```
