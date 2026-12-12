# Sovereign Edge — owner-controlled inference and verifiable agency
Normative architecture v0.2 | 2026-12-07 | Proposed, not audited or implemented.

## Programme objectives
1. Mozilla 2027–2028 Independent Fellowship: grant-first, public-benefit deployability, feasible twelve-month delivery, no compulsory silicon fabrication.
2. Flagship research publication: target NeurIPS main track or Evaluations & Datasets if the contribution fits; alternatively USENIX Security, IEEE S&P, ACM CCS or MLSys if the strongest contribution is security/systems. Acceptance is not guaranteed; workshops do not substitute for the target.
3. Government deployment: independently validated, open, affordable interoperability profile for India, Vietnam, Philippines and other resource-constrained settings. No claim of endorsement or regulatory compliance.
A low-cost software baseline and optional independent hardware assurance are chosen; custom silicon requires evidence of an unsolved hardware boundary and feasibility. Grant, paper and government outputs must share a core but have distinct acceptance gates.

## 1. Assurance and threats
P0: software on existing mobile/PC, trusted OS/runtime/key store and conforming remote enforcement, untrusted model.
P1: hostile host; independent authority with trusted UI, storage and signing; host receives only explicitly approved releases.
P2: P1 plus independently controlled private inference, memory, accelerator and firmware. Host is optional; independent transport/power required for availability claims.
No silent downgrade. A vendor TEE alone does not establish P1. Private inference on a hostile NPU without independently verified isolation is not private. A hostile host can refuse service. All profiles trust their stated TCB and enforcing resource servers. Model honesty, absence of bias, completeness of external facts and legal validity are not established by signatures or attestation.

Threats: model fabrication/injection/refusal; provider steering and updates; malicious OS, DMA, display spoofing; supply chain and keys; replay, stale consent, cross-principal access; malicious issuers and remote resources; physical attacks; partitions. Explicitly state each threat profile and residual risks.

## 2. Normative invariants
- Model never controls policy, keys, authorization or effect execution. Hard denial cannot be overturned by ML.
- Every protected effect is mediated both locally and by the resource server; no bypass via ambient tokens.
- Owner-approved objective, constraints and exact effect are independently interpreted. Human approval is canonical, not model prose.
- Protected data never enters an untrusted domain without specific approval. Treat embeddings and derivatives as potentially sensitive.
- Controlled derived objects inherit all source restrictions; unknown lineage restricted. No arbitrary neural-state or implicit-flow coverage claimed.
- Freshness, expiry, revocation, replay protection and attenuation apply at effect commit. Offline remote effects fail closed unless explicitly supported by a defensible bounded protocol.
- No unilateral vendor change to protected authority; owner-controlled policy, threshold software release governance and rollback prevention.
- Minimal private evidence, pairwise identities, selective disclosure; no mandatory blockchain, central registry or national biometric dependency.

## 3. Architecture
```mermaid
flowchart LR
 U[Human / trusted confirmation] <--> A[Owner authority]
 A <--> V[Private vault and provenance]
 A -->|approved minimal context| M[Replaceable local inference]
 M -->|untrusted proposal| A
 A <-->|optional independent domain| H[Protected accelerator]
 A -->|action-bound permit| R[DF / CMP / resource server]
 R -->|signed effect receipt| A
 A --> E[Private audit evidence]
 A -->|manual alternative| R
```
Native adapters: Android AICore/ML Kit and Apple Foundation Models where supported; open-weight fallback, Ollama desktop reference. Native APIs are not automatically available on all devices; no silent cloud inference. In P1/P2 host display is untrusted; canonical authorization is approved through independent I/O. P2 not a prerequisite for P0.

## 4. Relying-party verifiable agency
Reuse OAuth/OIDC, RFC 9396 authorization details, RFC 8693 token exchange, RFC 9449 DPoP, RFC 9334 RATS, deterministic encoding (RFC 8785 or CBOR/COSE). DPoP alone does not bind arbitrary body; bind canonical action digest separately. Design profile, not an existing standard.
- Principal binding: trusted issuer, RP-specific subject, owner proof-of-possession key, assurance and applicable representation evidence.
- Delegation: principal, agent key, audience, scopes, purposes, data categories, resource/destination, limits, validity interval, parent hash, delegability and status reference. Child cannot enlarge scope; default no subdelegation.
- Action proof: canonical request digest, nonce, audience, delegation hash, policy/consent versions, holder proof, expiry, approval reference and optional challenge-bound attestation.
- Attestation: measured components, verifier, appraisal policy, nonce/expiry, profile, unknowns. Does not prove truthful inference or understanding.
- Receipt: RP signature over exact request digest, decision, effect status, transaction identifier, policy/consent version and minimal commitment.
RP independently checks issuer, holder, delegation chain, scope, status, replay, canonical binding, required approval and relevant legal basis. Use atomic nonce consumption, idempotency and commit-time recheck or transactional fencing; explicitly document distributed race assumptions. Fail closed when required evidence unavailable. Return separate identity/mandate/freshness/environment/action-binding/effect dimensions, not a magic trust score. Maintain human fallback. Agent-mediated consent only where permitted; human approval default for new grants. Consent is not all lawful bases; signatures do not establish capacity, voluntariness or legal sufficiency.

## 5. Steering safeguards
Use independently specified objectives, verified input facts, deterministic ranking for protected structured choices, explicit missing-data and source coverage disclosures. Model can parse requests and propose candidates, not rewrite objective weights or suppress required options. Evaluate refusal, omission, fabricated facts, objective substitution and update drift. Allow manual and open-weight fallback. Cannot eliminate all bias in open-ended advice or guarantee completeness against hostile data providers.

## 6. Hardware and cost
Software-first P0: no compulsory additional device, no per-request license, low-bandwidth signed envelopes, federated optional verification, multilingual accessibility and legacy human path. P1: prototype with off-the-shelf independent MCU/secure storage and trusted buttons/display; a bare signing token is insufficient. P2: independent FPGA/compute module before ASIC. Open RTL, separation of authority/accelerator, memory and DMA isolation, secure boot, TRNG, counters, debug lock, update/recovery, physical testing. Open RTL alone does not prove fabrication integrity or side-channel resistance. Cost and energy targets must be measured, not advertised as achieved. Publish Java/Python/JS verifier SDKs, schemas, test vectors, adapter recipes, licensing subject to IP clearance. Legal profiles for India DPDP, Vietnam data protection regime, Philippines Data Privacy Act and GDPR must be verified with local specialists; distinguish lawful bases, consent, notice, representatives, rights, retention and cross-border restrictions. Never imply uniform laws.

## 7. Research novelty gate
Prior work explicitly overlaps: CaMeL (https://arxiv.org/abs/2503.18813), AgentDojo (https://arxiv.org/abs/2406.13352), Bounded Agents (https://arxiv.org/abs/2608.15888), Execution-Bound Authorization (https://arxiv.org/abs/2612.00103), recent access-control survey (https://arxiv.org/abs/2611.40914). Study full papers before claiming novelty. Inference cascades, selective prediction, information-flow control and cryptographic delegation are established.
Candidate ML contribution: risk-constrained adaptive execution for consent-governed agents under provider/output-distribution shift. Router chooses local deterministic parsing, compact semantic model, native LLM, independent backend or human review; hard policy monitor is unchanged. Minimize measured energy/latency/review cost while meeting prespecified observable risk and legitimate completion constraints. Calibrate on separate data; test shift and adversarially manipulated proposals; no statistical guarantee under arbitrary shifts. Prove any claimed bound with explicit assumptions or withdraw it. Compare against static routing, fixed-model, confidence threshold, non-ML rules, relevant routing methods and strong existing agent-security controls. An integration alone is not a flagship ML contribution.
Alternative if methods lack novelty: reproducible benchmark of vendor steering, dynamic revocation and multi-origin effects on constrained devices, with independent task families, validated labels, multiple models/platforms, matched baselines, ablations, uncertainty, licenses and released runner. For systems/security venue: formal delegation/provenance properties and adversarial proof/implementation evaluation. Choose venue based on evidence, not prestige alone.

## 8. Evaluation gates
Existing smoke and semantic tests are preliminary synthetic evidence; no claims of real mobile or independently verified execution. Freeze existing observations. Establish separate development, calibration and held-out test groups; include unseen task templates, languages, consent transitions, model versions and controlled simulated steering. Separate malformed proposals, refusal, security violations, legitimate task completion and review overhead; evaluate actual resource-side effect markers and signed receipts. Use matched compute budgets, repeated runs and task-family confidence intervals; disclose hardware, software, model version and unavailable telemetry. Measure energy per legitimate completed task with actual power measurement, peak memory, end-to-end latency, offline success, integration cost. Compare strong baselines including equivalent consent-aware resource policy, not only intentionally weak static baseline. No real personal data without appropriate approvals. No accusations against vendors from synthetic experiments.

## 9. Milestones and acceptance
Grant LOI: define public problem, feasible beneficiary group, candidate novelty, existing measured results and limitations, architecture and realistic milestones; applicant writes authentic submission; seek actual practitioner feedback and funding/IP clearance. No need to fabricate a chip or complete paper by December deadline.
Q1 fellowship: prior-art matrix, threat model, legal-profile review, frozen evaluation design and first native device feasibility.
Q2: local authority, RP verifier, CMP/DF integration, controlled effects and baseline evaluation.
Q3: risk-constrained routing research, independent evaluation, native energy/latency comparison, optional hardware feasibility.
Q4: reproducible artifact, flagship manuscript submission when evidence meets venue bar, external audit/pilot plan and policy brief. Government pilot follows verified results, not before.
NeurIPS criteria reference: https://neurips.cc/Conferences/2026/ReviewerGuidelines and https://neurips.cc/Conferences/2026/EvaluationsDatasetsReviewerGuidelines . Future submission dates/criteria must be checked. No accepted-paper or funded-grant claim.
