# AMFI evidence acquisition v1

The first uploaded response returned 100 of 3,240 reported HDFC November 2026 scheme-date rows across 33 pages, despite a requested page size of 10,000. Its first page contains four distinct scheme identities, with only ten days for the fourth. Record in experiments/amfi_hdfc_page1_observation.json. This is observed incomplete transport, not evidence of intentional concealment.

From the root:
```bash
python research/evidence/amfi_snapshot.py --mf-id 9 --month 11-2026 --out amfi_hdfc_2026_11
tar -czf amfi_hdfc_2026_11.tar.gz amfi_hdfc_2026_11
```

Preserve exact response bytes, query URLs, receipt timestamps, latency, metadata and SHA-256 per page. Query the server's actual reported page count sequentially; verify scope, counts, duplicate scheme-date keys, consistent metadata, and recheck page 1. On inconsistency fail closed; retain partial manifest and raw evidence. One failed request stops retrieval, no hidden retries. Component reconciliation issues are logged separately from transport completeness and cannot be silently treated as correct prices. Do not infer missing plan eligibility from a numeric zero. Source authenticity, complete economic market coverage, atomicity across pages and cross-source consistency are still unresolved. A checksum is not publisher authentication. No independent AMC source yet.

Next experiment after complete retrieval: fixed scheme/date fee-only decisions with advice requirement explicitly held equal; use whole schemes and time periods as clusters, not thousands of daily independent samples. Compare naive page-one ranking, exhaustive retrieval and metadata-aware targeted acquisition; use replayed missing/stale/corrupted pages as labeled interventions, not accusations about the provider. Measure actual HTTP calls/bytes/latency and abstention. Full snapshot is only a reference within scope. A cheap full download may dominate adaptive acquisition; report it if so. For a defensible research contribution, generalize to heterogeneous independently obtained documents with shared upstream sources and costly corroboration; do not claim a pagination fix is novel.

## Rate-limit recovery (v1.1)

Resume an incomplete snapshot with `--resume --delay 10`. Preserve the same directory, AMC and month. Validate stored page hashes, byte counts, order, metadata and record identities before any network request. Recheck page 1 at resume and at completion. HTTP 429 is logged; honor Retry-After in seconds or HTTP-date form, or use 120/240 second fallback backoff, at most two retries by default. Long cooldowns or exhausted retries stop safely. No concurrency, proxy rotation or bypass. A resumed snapshot is still not atomic; a first-page recheck cannot detect changes on other pages. Historical failed requests and session boundaries remain in the manifest. The prior v1 error lacks Retry-After metadata; allow its rate limit to expire before attempting resume.
