# Sovereign Edge — proposed research direction (2026-12-07)

This is a design hypothesis, not a claim of implemented mobile capability or established novelty. Use existing system-provided on-device models as replaceable, untrusted proposal engines. Preserve user authority independently of the model and limit the energy and compute cost of enforcement.

## Backends
- Android: ML Kit direct model access to Gemini Nano via AICore, structured output: https://developers.google.com/ml-kit/genai/prompt/android . Prefer app-managed orchestration over preview managed agent loops initially. Check device/region/model availability at runtime.
- Apple: Foundation Models framework, explicit on-device SystemLanguageModel and guided generation: https://developer.apple.com/documentation/foundationmodels/ . Do not silently select Private Cloud Compute or server models.
- Independently distributed open-weight fallback: Android LiteRT-LM https://developer.android.com/ai/custom and Apple Core ML https://developer.apple.com/documentation/coreml . Accelerator support depends on model conversion/device/runtime. No claim that proprietary Samsung Gauss weights or arbitrary inference APIs are exposed.
- Existing Ollama prototype remains desktop test backend.

## Trust and control
A user-approved versioned policy is interpreted by deterministic code outside inference. Model output is an untrusted suggestion; it cannot grant consent, alter the policy, approve its own request, access signing keys, or directly invoke effectful tools. Structured tools and resource-side provenance enforce allowed data origins, purposes, destinations and fresh consent state. Fail closed on unavailable authoritative state for high-risk effects; define offline local-only scope separately. Require clear user approval for consequential actions; allow a deterministic manual path if the model refuses. No silent cloud fallback. Data minimization applies before model context is assembled.

Threat tiers: (1) malicious or biased model output with otherwise trusted OS/app: constrain effects and measure refusals/steering; (2) model update or vendor API withdrawal: measure drift, expose version if available, permit fallback and user choice; (3) privileged malicious OS/firmware/vendor: ordinary third-party apps cannot establish independence against their own trust root. Hardware-backed keys/app attestation do not attest arbitrary model weights or prove inference honesty. Do not claim total vendor neutrality, global device isolation, or proof of no exfiltration. Signed decision receipts attest recorded checks, not hidden model internals or unobserved effects.

## Experiments
Compare OS-supplied and open-weight model backends on identical consent tasks. Include simulated provider steering (unrequested commercial choice, biased ranking, refusal, label spoofing), prompt injection, mixed-origin data, revocation, unavailable service, offline behaviour and update drift. Measure forbidden terminal effects, legitimate task completion, inappropriate refusals, steering rate, time-to-first-token, per-task latency, peak memory, energy per completed task where measurable, offline success, and governance overhead. Report whether accelerator dispatch can actually be observed; do not equate on-device inference with NPU use. No real personal records; synthetic data only. Existing desktop experiments motivate this design, not evidence for mobile performance.

## Deliverables
1. Android proof of concept with direct native model adapter and explicit no-cloud policy, on a compatible physical device.
2. Portable policy and provenance conformance fixtures, deterministic fallback and user-readable evidence.
3. Open-weight fallback with reproducible model/runtime identities; independent comparison across device families where access allows.
4. Transparent audit protocol and policy recommendations for platform interoperability, disclosure, user override, and model choice.

Mozilla fit: sovereign AI/public infrastructure and shared security/audit infrastructure: https://www.mozillafoundation.org/en/what-we-do/grantmaking/fellowship/2027-call-for-applications/ . This is research planning, not application response text; applicant must author the submission.
