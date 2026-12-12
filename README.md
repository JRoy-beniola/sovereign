# Sovereign — discontinued research prototype

**Project status: Discontinued, December 2026.** This repository is being preserved as a historical research record. No active development, maintenance, or production deployment is planned.

## Why Sovereign was discontinued

Sovereign began as an exploration of consent-aware AI execution and evolved into a citizen-facing, privacy-preserving collective investigation prototype. The research produced executable experiments in provenance-aware evidence assessment, bounded-fault collective counts, blind-signature eligibility and verifiable distributed aggregation. However, the technical progress outpaced the validation of the actual problem and the usefulness of the proposed product.

The central unresolved dependency was reliable access to authentic, relevant institutional records. Public policy comparisons provided questions worth investigating, not proof of actual processing or wrongdoing. The collective investigation pipeline was evaluated using synthetic records in a single-machine harness, not independently operated aggregation services or a real citizen cohort. We did not establish sufficient user utility or a viable end-to-end evidence acquisition workflow.

Rather than continue expanding the infrastructure or present an immature system as a validated product, active development was discontinued. The code and experimental results are retained for reference, including negative results and documented limitations. This decision was made by the project author; it does not represent a funding decision or evaluation by Mozilla.

## Repository history

- [Initial consent-aware execution prototype](https://github.com/JRoy-beniola/sovereign/tree/main) — original Python research harness.
- [Research sprint](https://github.com/JRoy-beniola/sovereign/tree/research/mozilla-sprint) — later evidence acquisition, collective verification, local dashboard and cryptographic experiments. See the [research walkthrough](https://github.com/JRoy-beniola/sovereign/blob/research/mozilla-sprint/docs/RESEARCH_WALKTHROUGH.md) for reproduction instructions and limitations.
- [Explore experiment](https://github.com/JRoy-beniola/sovereign/tree/research/mozilla-explore) — alternative analytical interface.

**Do not use Sovereign as a security control, submit sensitive personal records to it, or treat its example findings as allegations against institutions.** It is not a maintained privacy service.

---

## Original prototype

The following describes the initial synthetic consent-aware execution harness, preserved for historical context.

## Run

Python 3.11+ recommended. From this directory:

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python -m unittest -v
python benchmark.py
```

`results.json` records all benchmark decisions. `tests.txt` is the initial test output.

## Research question
Can a consent authority, a fail-closed execution gateway, a learned semantic risk detector and externally retained cryptographic evidence improve the control and auditability of agent-mediated personal-data processing?

## Architecture

```mermaid
flowchart TD
  A[Scripted agent action] --> G[Execution gateway]
  C[Fixture consent authority] --> G
  G --> D[Deterministic policy checks]
  D --> M[TF-IDF logistic regression risk detector]
  M --> E[Synthetic effect or denial]
  E --> L[Hash-chained decision ledger]
  L --> S[Ed25519 signed checkpoint]
  S --> V[Independent verification with pinned public key and checkpoint]
```

This harness compares unprotected calls, deterministic policy, and deterministic policy plus a learned classifier. The 36 training phrases and 30 evaluation cases are hand-authored, separate but not independently sampled. The hybrid classifier can deny or route to review; it cannot grant permissions denied by the deterministic policy. The scripted agent is not a language model. The evaluation isolates authorization decisions rather than end-to-end agent task success.

## Limits
- Untrusted descriptions do not establish actual purpose. The intentionally concealed-intent example passes because it is observationally identical to allowed activity. Do not interpret the classifier as a guarantee of purpose compliance.
- A single-process lock serializes simulated revocation and effects; real distributed enforcement requires resource-side checks, scoped workload identity, and explicit in-flight semantics.
- Logs record decisions and toy effects, not evidence of actual external side effects. A pinned checkpoint detects changed/reordered/truncated history relative to that checkpoint; a signer can still equivocate or omit events unless external witnesses and effect reconciliation exist. No external witness is implemented.
- No real CMP adapter, OAuth flow, agent identity verification, actual prompt injection execution, real patient data, or deployed AI model is included.
- Synthetic text and metadata still need privacy review before any real deployment. Do not deploy this harness as a security control.

## Files
- `sovereign.py`: in-memory authority, decision engine, learned classifier and audit proof verification.
- `benchmark.py`: evaluation harness and hand-authored test scenarios.
- `test_sovereign.py`: ten automated tests.
- `results.json`: actual recorded experiment data.
- `RESEARCH_NOTES.md`: proposed study and remaining work.
