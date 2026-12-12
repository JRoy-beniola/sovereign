# Collective investigation end-to-end v1

One executable synthetic integration spanning existing local discrepancy comparison, blind RSA issuance and holder signatures, signed share envelopes, Prio3Count validity checks, and the original count-bound certificate.

The Node harness represents clients and two logical submission handlers. The Rust JSON bridge shards individual inputs and prepares paired input shares using libprio. Each handler verifies the credential, signature and its own packet commitment. Identical repeats are idempotent, inconsistent envelopes conflict, withdrawal is terminal within the scope, unmatched shares are excluded at freeze. Nonces are unique within the Rust batch. A report with a valid credential and signature but a nonbinary measurement fails Prio3 preparation and becomes unknown. A minimum of three verified reports is required. One release only within the session. The final certificate calls the original JS certificate on canonical arithmetic slots representing aggregate counts, without inventing actual root identities.

Expected fixture (assertions, not results until CI): 12 eligible, 9 enrolled, 6 matched submissions, 1 invalid mathematical report, 5 verified, 3 positive, 7 unknown, fault limit 1, count bounds [2,11], threshold 2. The threshold is a toy decision rule and not a policy recommendation or evidence of a violation.

## Run
    npm install --prefix research/evidence/credentials --ignore-scripts --no-audit --no-fund
    cargo build --release --manifest-path research/evidence/prio3/Cargo.toml --bin pipeline
    node research/evidence/pipeline/integration.mjs research/evidence/prio3/target/release/pipeline /tmp/pipeline_results.json

## Limits
This is functional integration, not an independent-server deployment: the test driver holds both input shares, calls a single Rust process and can see every bit. Do not claim the harness itself provides end-to-end confidentiality. The earlier two-aggregator experiment models role separation; actual deployment must implement authenticated, independent operators and protocol messages (e.g. DAP), with persistent replay and release ledgers, manifest agreement, privacy review and transport. No public release. No real citizen data, authenticated institutional evidence, grievance submission, or assurance of truthful claims. The issuer's eligibility scope, N and fault budget remain trusted assumptions; unique credentials are not independent evidence roots. No frontend change. Real compilation/integration test runs in dedicated CI, not locally.
