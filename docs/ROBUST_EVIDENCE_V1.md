# Robust evidence acquisition v1 — finite hypothesis experiment

Research question: given conflicting reports with shared upstream provenance, which evidence queries should a resource-constrained independent verifier make before issuing a bounded-regret decision?

Known sources of inspiration, NOT novelty claims: Dong et al., Global detection of complex copying relationships between sources (https://doi.org/10.14778/1920841.1921008); fault-tolerant interval fusion (https://www.sciencedirect.com/science/article/abs/pii/S0005109805002785); Golovin, Krause and Ray, Near-Optimal Bayesian Active Learning with Noisy Observations (https://proceedings.neurips.cc/paper_files/paper/2010/hash/1e6e0a04d20f50967c64dac2d639a577-Abstract.html). Exact minimax decision trees and bounded-error hypothesis identification are established concepts.

## Threat model and certificate

This is a deliberately small synthetic finite-world problem inspired by the AMFI fee gaps, not real multisource data. The latent annualised fee gap is on a stipulated discrete grid of 0..120 bps in steps of 10. The true world is assumed in the grid. Incremental value of regular-plan assistance is bounded by [20,40] bps, and tolerated regret is 10 bps; hence within-pair if gap <=30, challenge if gap >50, otherwise intrinsic abstention. No global optimality, actual suitability or personalised financial advice.

Each source query returns a bin of the gap given known cutpoints. Costs are abstract positive units. Authentic provenance group IDs are assumed known; at most f=1 distinct roots can return arbitrary wrong bins; honest sources return their stipulated deterministic bin. Mirrors of a root do not create independent fault budget. No real source-independence inference or provenance attestation is implemented. Distinct roots need not be statistically independent; the key assumption is a valid bound on jointly faulty roots.

Given history h and hypothetical gap g, count DISTINCT roots with any observation inconsistent with g. The feasible set consists of all worlds whose mismatch count is <=f. The true world remains feasible under the assumptions, by construction. Emit a label only when the nonempty feasible set has one label. Distinguish intrinsic preference ambiguity from budget abstention and inconsistent evidence. If the model excludes the real world, provenance is mislabelled or the fault bound is exceeded, the certificate can be wrong.

Exact finite-horizon minimax recurrence: terminal homogeneous feasible set has cost 0; otherwise minimize over unqueried tests (test cost + maximum continuation cost over feasible responses). An unresolved state without tests has infinite cost. This returns exact worst-case resolution cost in this small finite model by backward induction, not a scalable algorithm or novel theorem. With an insufficient budget, fall back to worst-pair-reduction heuristic. All robust baselines share the same feasible-set certificate; compare exact minimax, fixed optimum with early stopping, fixed order, cheapest, honest-world entropy per cost, and worst-case cross-label pair reduction per cost. Fixed optimum enumerates subsets with differing-label pairs separated by >2f distinct roots (only one representative per root in main fixture). Mirrors stress is separate. No inference calls needed.

## Evaluation

Enumerate every grid world, no-fault report and each single-root altered answer. This is exhaustive for the specified single-test-per-root model, but equal-weight coverage is a descriptive enumeration fraction, not real prevalence. Budgets 4,6,8,10,12,17. Check wrong certificates, resource caps, intrinsic abstention and budget abstention; report worst and mean cost. Two deliberately violated-assumption cases: copied documents treated as independent roots, and two corrupted roots despite f=1. A false certificate is expected in those controls. No claim of robustness under arbitrary unknown source dependencies.

Run: node research/evidence/robust_evidence.cjs robust_evidence_results.json

## Next gate

Obtain primary HDFC disclosure and an independent record of the same scheme/date/plan, preserve lineage (AMFI and AMC may share the same underlying publisher) and establish what can be independently verified. Evidence acquisition in the wild must address missing provenance, uncertain source quality, non-grid quantities, heterogeneous query costs, source update times and service-level coverage. Compare against existing robust fusion and active diagnosis methods on substantially larger unseen problems. The exact minimax solver is an oracle-sized reference and identifies a possible algorithmic gap, not a flagship paper by itself.
