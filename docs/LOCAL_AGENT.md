# Local model experiment

This is an optional, one-step Ollama proposal experiment, not a production agent or a measured LLM benchmark. All effects remain synthetic and in-memory. The model has no direct data or tool access. Session identity and consent version are supplied externally by the test harness; they are not authenticated workload credentials yet.

Run `python -m unittest discover -v` for offline tests. With Ollama installed and running locally, use `ollama pull qwen2.5:3b` then `python agent_adapter.py --model qwen2.5:3b`. No API keys needed. Save the actual output for analysis. A different installed model may be specified.

The model proposes one action per task; the gateway determines whether the synthetic effect can execute. Invalid or failed proposals execute nothing. The hybrid classifier observes the original task, not a model-written explanation. That input is still untrusted and cannot establish true intent. This demo does not implement real retrieval, multi-step tool loops, distributed identity or CMP network integration. Do not use real personal data.

## Next experimental stage

Freeze model/version and prompt corpus before comparing modes, log invalid proposals separately from policy denials, and measure actual task completion and unauthorised effects. Replay identical proposals across policies to separate model behavior from enforcement. A separate live CMP adapter requires a scoped machine identity and an explicit mapping between consent scopes and tool effects; never reuse a human's broad bearer token.
