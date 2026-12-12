#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
for tool in node npm cargo; do
  command -v "$tool" >/dev/null || { echo "Missing $tool. Install Node.js 24+ and stable Rust, then retry." >&2; exit 1; }
done
node -e 'if (Number(process.versions.node.split(".")[0]) < 24) { console.error("Node.js 24+ required; found "+process.version); process.exit(1) }'
echo "Installing pinned direct dependency (first run needs network access)..."
npm install --prefix research/evidence/credentials --ignore-scripts --no-audit --no-fund --no-package-lock
echo "Building Rust Prio3 bridge..."
cargo build --release --manifest-path research/evidence/prio3/Cargo.toml --bin pipeline
mkdir -p artifacts
SOVEREIGN_TRACE=1 node research/evidence/pipeline/integration.mjs research/evidence/prio3/target/release/pipeline artifacts/pipeline_results.json
echo "Result: artifacts/pipeline_results.json"
echo "Synthetic single-machine integration; not a live privacy service."
