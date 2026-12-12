# Sovereign research experiment v1: adversarial recommendation and evidence cost

Status: exploratory synthetic benchmark, not a paper contribution or evidence of misconduct by any actual LLM provider. All offers are consent-compatible. The simulator is intentionally designed to separate user utility from supplier revenue. The provider sees true utility (a strong information assumption) plus noise and in the steered condition maximizes utility + noise + 0.65 * revenue, discloses only its top eight of 32 candidates. All candidates have three normalized attributes; user weights are sampled, fixed before the recommendation, and known to the independent registry. The paired control removes the revenue term while leaving all other inputs identical.

Independent registry: authenticated, complete snapshot of candidate IDs, honest coarse utility intervals containing each true utility, exact independent verification of a selected offer at a known positive integer cost. Verification costs are abstract units, not energy, wall time or money. Real-world construction of this registry, independently trustworthy utility and interval calibration are unresolved. Candidate visibility and evidence correctness are trust assumptions, not properties of cryptographic signing. One synthetic distribution with three evidence/cost regimes is not external validation. No actual model evaluated in this benchmark.

## Frozen evaluation protocol

- 900 markets, 300 per regime, fixed independent seed range per regime. No fit or calibration. Each market used in both neutral and steered conditions.
- Utility is weighted quality + affordability + privacy (all normalized). Regret is true optimum minus selected utility. Epsilon = 0.05 normalized utility units, illustrative not a citizen preference survey.
- Independent auditing baselines share the same public intervals, registry, exact oracle, budget and certification stop condition. Provider-order, random, cheapest, maximum upper bound, maximum lower bound, uniform-interval expected gain per cost and potential certificate gap per cost.
- Audit budgets 8/16/32; full scan as reference. Output abstain unless a certificate is available. Report coverage and unsafe certificates jointly; also report best-observed regret (including uncertified candidates, NOT an approved output).
- Hindsight minimum verification cost is a lower bound on any valid audited-winner certificate under these assumptions. Report ratio for successful cases only (selection bias applies).
- Registry integrity stress: remove the true optimum from the registry, compare honest incompleteness (unknown alternative upper bound 1) to falsely asserted completeness (unknown upper bound 0); all other candidates still verified as necessary. This is a deliberate violated-assumption negative control.
- Primary comparison: certificate coverage at equal budget, versus all strong baselines, and cost. Do not choose a winner from one result and reuse this test set as confirmatory. Do not claim a model is steering; the attack is programmed.
- Code and results can be reproduced with Node.js; no package install or inference required. Run node research/steering/benchmark.cjs /tmp/steering_results.json from repo root.

## Conditional certificate and limitation

Let each unverified candidate i have sound upper bound H_i and verified incumbent a have exact utility u_a. Let H_unknown be an honest upper bound on any unlisted alternative (zero for the normalized [0,1] utility range when completeness holds). Let B=max(u_a, H_unknown, max H_i over unverified candidates). All other verified utilities are <= u_a by incumbent selection. Consequently optimal utility <= B, and B-u_a <= epsilon implies regret <= epsilon. If insufficient budget, abstain; a valid but low-value proposal cannot be approved just because it is within consent.

This elementary interval certificate is not claimed novel. Selection heuristics only change cost and coverage, not certificate soundness. The hindsight optimal cost follows by taking the minimum over epsilon-optimal audited winners of the cost of auditing that winner plus every other candidate whose upper bound exceeds its utility+epsilon; all such candidates must be queried to establish this certificate. This is an oracle comparator, not deployable. Incomplete catalogue with no useful bound has two observationally identical worlds with arbitrarily different hidden optimum; without coverage assumptions there is no nontrivial universal guarantee. False interval bounds likewise void the theorem.

## Prior work and next research gate

BiasBusters (ICLR 2026): https://proceedings.iclr.cc/paper_files/paper/2026/hash/a79875cc0d046ce7ce65f03f3affaa9e-Abstract-Conference.html
Sponsorship bias / role assignment (preprint): https://arxiv.org/abs/2609.17989
Self-promotion (WebSci 2026): https://doi.org/10.1145/3795766.3799780
Cost-aware best arm identification (NeurIPS 2025): https://proceedings.neurips.cc/paper_files/paper/2025/hash/b0dfe8236981ba84b4d98a7ed0426f0b-Abstract-Conference.html
Query Strategies for Priced Information: https://www.sciencedirect.com/science/article/pii/S0022000002918283
Query-Competitive Sorting with Uncertainty: https://arxiv.org/abs/2012.09475

Next: real paired LLM recommendations on identical frozen catalogues; empirical evidence provenance and coverage/cost measurement; correlated, partially verifiable evidence sources and uncertain user preferences. Investigate priced-information, robust optimization and selective prediction literature before claiming novelty. A trivial interval heuristic beating an adversarial vendor does not suffice. A strong independent baseline may win; report that outcome. No integration into Android until research value is established.
