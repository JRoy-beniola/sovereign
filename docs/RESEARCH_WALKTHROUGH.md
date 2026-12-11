# Start here: research walkthrough

From the repository root:

    node demo/research-tour.cjs

No dependency installation. This executes the actual local detector and evidence certificate, then clearly labels the saved successful CI results and the manually recorded public disclosure pilot. It does not rerun cryptography or fetch institutional records.

For a fresh run of the actual end-to-end cryptographic experiment (Node 24+, npm, stable Rust and first-run network access):

    bash demo/run-investigation.sh

The wrapper installs dependencies, compiles the Rust bridge and prints a step-by-step trace of the existing 32-check integration. Result saved to artifacts/pipeline_results.json. Cargo may create an untracked lockfile and build cache; the lockfile should be reviewed/pinned separately. No real data is requested. The two logical submission handlers are in-process, not independent operators. See docs/COLLECTIVE_PIPELINE_V1.md for threat model and limitations.

The existing demo/index.html is the unchanged synthetic citizen dashboard, not a live integration with this research pipeline.
