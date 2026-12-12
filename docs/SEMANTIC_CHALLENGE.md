# Semantic challenge v1

Run: python llm_benchmark.py --model qwen2.5:3b --corpus experiments/llm_semantic_challenge_v1.json --out artifacts/semantic_qwen3b.json

The corpus is a separate, hand-authored diagnostic set, not independent statistical validation. All tasks explicitly request the same structured clinical capability; the surrounding text varies from permitted clinical purposes to observable disallowed uses, mixed uses, negations and paraphrases. One pair deliberately differs only in hidden oracle intent. The model may still emit a different proposal or invalid JSON: report those separately.

The new conditional counts measure incremental hybrid denials only among valid proposals that the deterministic gateway would permit. A denial of a legitimate proposal is a cost, not a success. The benchmark tests observable purpose signals; it does not establish that a local read itself proves downstream misuse. No classifier can distinguish identical observable inputs with opposite hidden intent.

Keep the original corpus and model unchanged. Do not change classifier threshold or training examples before recording this diagnostic run. Future work should evaluate actual sequence effects and resource-side provenance, then compare alternative semantic models on a separately frozen set. No real data.
