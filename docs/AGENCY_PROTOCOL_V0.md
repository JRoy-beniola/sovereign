# Agency protocol v0 — executable delegation demonstrator

This implements a restricted, single-level mandate and independent relying-party verifier. The owner key and consent state are provisioned out of band in a synthetic fixture. The model/agent proposes an action; a holder key signs a proof binding the exact action digest, mandate hash, server nonce and expiry. The verifier checks owner and holder signatures, audience, expiry, nonce, current version, mandate revocation and exact intersection with the authoritative scope. A successful local effect marker receives a signed receipt. Replay and check/effect race are handled only inside one process under one lock.

Run: python -m unittest discover -v ; python agency_demo.py

No real CMP/DF integration, user identity proofing, agent software attestation, delegation chains, independent hardware, live human approval UI, network protocol, durable replay storage, production canonical encoding, legal sufficiency or distributed commit semantics. A model with access to an agent signing key could sign any proposal; server checks remain mandatory. A stolen owner key undermines the fixture's trust root. The server must be trusted to enforce and truthfully report its effects. This sketch uses explicit domain-separated Ed25519 signatures over constrained JSON rather than claiming standards interoperability. Move to a profiled JOSE/COSE and OAuth flow before pilot.

The synthetic steering scenario violates a protected destination; it does not test actual vendor bias or open-ended recommendations. The legal value of proof is bounded: evidence of registered key authority, mandate scope, freshness and request integrity, not proof of human comprehension or honest model reasoning.
