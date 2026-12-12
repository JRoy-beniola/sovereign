# Start here: research walkthrough

From the repository root:

    node demo/research-tour.cjs

No dependency installation. This executes the actual local detector and evidence certificate, then clearly labels the saved successful CI results and the manually recorded public disclosure pilot. It does not rerun cryptography or fetch institutional records.

For a fresh run of the actual end-to-end cryptographic experiment (Node 24+, npm, stable Rust and first-run network access):

    bash demo/run-investigation.sh

The wrapper installs dependencies, compiles the Rust bridge and prints a step-by-step trace of the existing 32-check integration. Result saved to artifacts/pipeline_results.json. Cargo may create an untracked lockfile and build cache; the lockfile should be reviewed/pinned separately. No real data is requested. The two logical submission handlers are in-process, not independent operators. See docs/COLLECTIVE_PIPELINE_V1.md for threat model and limitations.

The existing demo/index.html is the unchanged synthetic citizen dashboard, not a live integration with this research pipeline.

## Local dashboard integration
After the full runner succeeds, run `node demo/serve.cjs` and open http://127.0.0.1:8765. In Collective evidence, click Run verified investigation. The server executes the existing fixed 32-check synthetic integration and returns only the report; no user-supplied data or commands, no public exposure, no saved server-side output. Temporary result removed after execution. Offline index.html remains usable with no network or local API. Browser exit clears displayed results and ignores outstanding responses; it does not cancel the already-started synthetic test. Both input shares still exist in the single-machine harness, and the old voluntary mock counter remains separate. Loopback bind, host/origin/session token checks and one active execution; this is not a hardened service. No live institutional integration or external telemetry. Stop with Ctrl+C. 

## Case workspace
Collective evidence opens the recorded PhonePe case by default; select Paytm or Synthetic lab. Public cases are read-only recorded document findings, not live scans. Review marks are session-local and do not establish source authenticity or close evidence gaps. Export the unsigned JSON inquiry dossier or copy the suggested clarification; neither action contacts an institution. Opening a source explicitly opens its external website. No real citizen reports or opt-in workflow are connected. Synthetic lab runs the actual bounded-count certificate in the browser using hypothetical inputs (12 eligible roots), separately from the fixed 32-check local cryptographic execution. Both the embedded pilot and the certificate function are checked against their source in demo/test.cjs. The old mock collective counter is no longer displayed. Offline mode remains available. No dashboard-wide redesign.
