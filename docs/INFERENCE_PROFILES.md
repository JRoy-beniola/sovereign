# Inference profiles

Legacy remains the default to preserve the earlier experiment protocol. Bounded uses /api/chat, think=false, context 2048, num_predict=128 and a 60-second socket timeout. This bounds generation tokens but does not guarantee a wall-clock time limit. Model/server support and speed must be checked locally. Compare models using the same profile; do not directly attribute cross-profile differences to model size.

Each completed case is checkpointed to the output file's .partial companion. The final full results replace that partial artifact on completion. No automatic resume is implemented. Progress is printed to stderr. Use --limit 4 with a separate output path for a smoke test. A limited run is not a full benchmark.
