# Sovereign — consent-aware AI execution (research prototype)

**Status:** initial executable synthetic research harness; not production software, not a connected CMP deployment, not an LLM security benchmark. Created with AI assistance. No institutional source code or real personal data is included.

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
