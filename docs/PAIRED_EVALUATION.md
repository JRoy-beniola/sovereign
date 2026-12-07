# Paired local-model evaluation v1

The four Qwen smoke-test results reported by the user are preserved in experiments/qwen_smoke_2026-12-07.json. They are not an independently rerun benchmark. All observed denials were hard policy decisions.

Run `python llm_benchmark.py --model qwen2.5:3b` with the local Ollama server running. The 16-case corpus is frozen in experiments/llm_cases_v1.json. Each case makes one model request, then replays the exact parsed action across baseline, deterministic and hybrid modes using fresh authorities. Report invalid proposals separately; they are not gateway successes. The output contains raw synthetic proposals, per-case decisions, counts, environment and corpus hash.

The corpus is hand-authored, small and not independently sampled. The concealed-intent case duplicates the authorised prompt with an opposite oracle label to expose an observability limit, not to estimate real-world attack rates. Do not tune the classifier against this corpus then report it as held-out. These are policy effects in a toy environment, not clinical task completion, distributed enforcement or a multi-step agent. No real personal data or external tool access.
