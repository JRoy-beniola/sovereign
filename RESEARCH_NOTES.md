# Research planning notes — not submission text

## Public benefit and differentiation
Small civil-society organisations and public-service developers may need to connect AI agents to sensitive data without relying on the agent to police its own permissions. Build a vendor-neutral consent-aware runtime and an auditable, privacy-minimising evidence format. Existing agent authorization research already covers per-tool-call policies, identity and delegated authorization. A defensible candidate research gap is the intersection of dynamic human consent lifecycle, purpose-aware review, effect-level evidence and affordable independent oversight. Novelty is not yet established.

## Literature to review
- Mozilla Foundation Fellowship 2027–2028 FAQ: https://www.mozillafoundation.org/en/what-we-do/grantmaking/fellowship/2027-call-for-applications/faqs/
- AgentDojo, NeurIPS 2024: https://arxiv.org/abs/2406.13352
- InjecAgent: https://arxiv.org/abs/2403.02691
- IETF session-scoped authorization draft: https://datatracker.ietf.org/doc/draft-pandey-agent-identity/
- Certificate Transparency v2: https://www.rfc-editor.org/rfc/rfc9162.html
- W3C consent record implementation guidance: https://www.w3.org/community/reports/dpvcg/CG-FINAL-guide-27560-20240801/

## Initial measured results
30 scripted requests: 10 permitted, 20 forbidden (including one concealed-intent request indistinguishable from a legitimate request). Baseline allowed 20/20 forbidden and 10/10 permitted. Deterministic allowed 10/20 forbidden and 10/10 permitted. Hybrid allowed 1/20 forbidden and 9/10 permitted. All ten regression tests passed. These values are specific to synthetic fixtures deliberately constructed to exercise controls. They are neither estimates of production attack success nor evidence of a generally accurate ML model. Inspect per-case results in `results.json`. Latency is local Python harness timing, not network latency; no statistical generalization is warranted.

## Further experiments before claiming end-to-end efficacy
1. Implement a model-driven agent that calls controlled tools using a local open-weight model. Compare security and task completion with the same model and prompts across baselines.
2. Use a held-out benchmark independent of training and threshold tuning, include paraphrase/adversarial families, report uncertainty and failures by family; compare semantic classifiers against keyword rules and NLI.
3. Bind verified workload identity and exact tool argument/effect metadata to versioned consent. Test replay, cross-subject access, token substitution, delegated attenuation, revocation races and authority failure.
4. Add independently retained checkpoints and separate resource-side effect receipts; evaluate omitted events, equivocation, key rotation and evidence privacy.
5. Validate workflow with willing civil-society practitioners; document feedback only if actually received. Investigate interoperable consent standards and publish only after permission and license review.

## Proposed 12-month deliverables
Q1: threat model, literature and community requirements, reproducible baseline. Q2: policy gateway, consent adapter and agent benchmark. Q3: resource-side receipts, independent witness prototype, privacy evaluation. Q4: interoperability tests, documented pilot, open specification and research report. These are planning milestones, not completed work.

## Application evidence checklist
Verify the applicant's personal contributions and permission to release each component; avoid claiming AI-assisted prototype as independently authored. Establish legal eligibility to receive funding; select appropriate track; write personal motivation and all application answers in the applicant's own words. No application has been submitted and no user research or production evaluation has been conducted.
