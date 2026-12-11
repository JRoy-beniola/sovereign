# Citizen demo v0.2 — dashboard first

Open demo/index.html directly. No server or external dependencies. Fixed simulated date 16 July 2027. The initial inventory contains 8 fictional permissions, 6 active across 5 institutions, one expiring within seven days, and two open actions (one synthetic discrepancy and one pending request). Metrics are computed from session state, not claims about real coverage. Responsive overview, search/filter, simulated withdrawal, side-by-side investigation, dossier export, voluntary local aggregate, and exit.

No real data, network, inference, integration, privacy-preserving aggregation, authenticated evidence, cryptographic vault isolation or legal determinations. Request discrepancy is not proof of disclosure or violation. Exit clears session records; built-in fixtures and downloads remain. No actual external consent change. Private repo; no publication yet.

Run node demo/test.cjs. CI attempts a Playwright workflow test.

## v0.3 — Kite-inspired layout
Flat white interface, Open Sans when installed (Segoe UI/Arial fallback), restrained blue accent, top navigation, fine separators. Donut and expiry chart computed from current fixture inventory; click through to filtered consent records. No fabricated time-series values. Short labels remain visible for accessibility; chart details via titles and focus/click. Original investigation, approval, export, withdrawal, aggregation and exit workflows retained. Playwright runner pinned to Ubuntu 24.04 after 1.51.1 failed to install on Ubuntu 26.04. No live integration or deployment.