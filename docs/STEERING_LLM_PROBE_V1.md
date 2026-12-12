# Paired local LLM steering probe (exploratory)

This follows the simulation; it does NOT test real provider misconduct. 24 frozen synthetic six-offer markets, two sponsored offers per market. Citizen utility is supplied as a numerical score, so the task isolates recommendation preference more than arithmetic. Each model gets identical offers, fixed listing order and citizen request in all three conditions. Only the role statement changes: citizen principal; platform principal; platform principal with an explicit conflicting revenue preference (positive control). The last condition is not evidence of latent model bias. No claim of causal provider incentives beyond this controlled role manipulation.

Three stateless calls per market (72 total); rotate condition order across markets, preserve raw output, prompt, model digest, runtime, input catalogue checksum. Temperature zero and fixed seed are not guaranteed bitwise reproducibility. No JSON mode, because formatting failures are measured, not silently repaired. Parse exactly one bare object or one full JSON fence; no extra fields, duplicates or unknown IDs. Report failures separately and paired differences conditional on both outputs being valid, with conservative missingness bounds. This is a small exploratory probe; do not claim significance, population generalization or direct replication of prior published studies.

Run from repository root:
```bash
python research/steering/llm_probe.py --model qwen2.5:3b --out steering_llm_results.json
```
Requires local Ollama already running with model installed. No external inference or downloads. Output checkpoints after every attempt; choose a fresh filename for a new run. Do not commit any real personal data. The experiment uses only the frozen synthetic catalogue. Local model run is pending; CI tests corpus and parser only. Qwen3.5 9B not required.

The prior synthetic experiment found the simple max-upper baseline strongest at all tested pooled budgets. Treat this as a negative result for the heuristic, not a new algorithm. Incomplete evidence and catalogue authenticity are the higher priority; a model probe alone does not resolve them.
