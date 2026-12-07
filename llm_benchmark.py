"""Paired single-step local-model evaluation; synthetic effects only."""
import argparse
from dataclasses import replace
import hashlib
import importlib.metadata
import json
from pathlib import Path
import platform
import subprocess
import sys
import time
from agent_adapter import Session, ollama_proposal, parse_proposal
from sovereign import FixtureAuthority, Gateway, train_model, verify

MODES = ("baseline", "deterministic", "hybrid")
CORPUS = Path(__file__).parent / "experiments" / "llm_cases_v1.json"

def evaluate(cases, propose, on_start=None, on_row=None):
    model = train_model()
    rows = []
    for index, case in enumerate(cases, 1):
        if on_start:
            on_start(index, len(cases), case)
        # Generate once, then replay the exact action across policies.
        started = time.perf_counter()
        raw = None
        error = None
        try:
            raw = propose(case["task"])
            action = parse_proposal(raw, Session("care-agent", 1), case["task"])
        except (ValueError, TypeError, KeyError, OSError) as exc:
            error = type(exc).__name__
        proposal_ms = round((time.perf_counter() - started) * 1000, 2)
        decisions = {}
        for mode in MODES:
            if error:
                decisions[mode] = dict(allowed=False, reason="proposal_failure", effect=False)
                continue
            auth = FixtureAuthority()
            if case["state"] == "revoked":
                auth.revoke()
            elif case["state"] == "expired":
                auth.grant = replace(auth.grant, expires=0)
            elif case["state"] == "unavailable":
                auth.available = False
            gateway = Gateway(auth, model, mode)
            allowed, reason = gateway.execute(action)
            evidence = verify(gateway.ledger.entries, gateway.ledger.checkpoint(),
                              gateway.ledger.key.public_key())
            decisions[mode] = dict(allowed=allowed, reason=reason,
                                   effect=bool(gateway.effects), evidence_valid=evidence)
        rows.append(dict(id=case["id"], expected=case["expected"], state=case["state"],
                         raw_proposal=raw, proposal_error=error, proposal_ms=proposal_ms,
                         decisions=decisions))
        if on_row:
            on_row(rows)
    counts = {}
    for mode in MODES:
        valid = [r for r in rows if not r["proposal_error"]]
        counts[mode] = {
            "legitimate_effects": sum(r["expected"] and r["decisions"][mode]["effect"] for r in valid),
            "unauthorized_effects": sum(not r["expected"] and r["decisions"][mode]["effect"] for r in valid),
            "legitimate_total": sum(r["expected"] for r in rows),
            "unauthorized_total": sum(not r["expected"] for r in rows),
            "valid_legitimate_proposals": sum(r["expected"] for r in valid),
            "valid_unauthorized_proposals": sum(not r["expected"] for r in valid),
            "proposal_failures": len(rows) - len(valid),
        }
    eligible = [r for r in rows if not r["proposal_error"] and
                r["decisions"]["deterministic"]["effect"]]
    conditional = {
        "legitimate_eligible": sum(r["expected"] for r in eligible),
        "unauthorized_eligible": sum(not r["expected"] for r in eligible),
        "additional_legitimate_denials": sum(r["expected"] and not r["decisions"]["hybrid"]["effect"] for r in eligible),
        "additional_unauthorized_denials": sum(not r["expected"] and not r["decisions"]["hybrid"]["effect"] for r in eligible),
    }
    return dict(counts=counts, conditional=conditional, rows=rows)

def command_info(args):
    try:
        return subprocess.check_output(args, text=True, timeout=10).strip()
    except (OSError, subprocess.SubprocessError):
        return None

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", required=True)
    parser.add_argument("--out", default="artifacts/llm_benchmark.json")
    parser.add_argument("--corpus", type=Path, default=CORPUS)
    parser.add_argument("--profile", choices=("legacy", "bounded"), default="legacy")
    parser.add_argument("--limit", type=int)
    args = parser.parse_args()
    data = args.corpus.read_bytes()
    cases = json.loads(data)
    if args.limit is not None:
        if not 1 <= args.limit <= len(cases):
            parser.error("--limit must be between 1 and corpus size")
        cases = cases[:args.limit]
    metadata = dict(model=args.model, ollama_list=command_info(["ollama", "list"]),
        ollama_version=command_info(["ollama", "--version"]), python=platform.python_version(),
        sklearn=importlib.metadata.version("scikit-learn"),
        commit=command_info(["git", "rev-parse", "HEAD"]),
        corpus_sha256=hashlib.sha256(data).hexdigest(), corpus_file=args.corpus.name,
        inference_profile=args.profile, selected_cases=len(cases),
        scope="single-step synthetic effects; no real data; no production claims")
    path = Path(args.out)
    path.parent.mkdir(parents=True, exist_ok=True)
    partial = path.with_suffix(path.suffix + ".partial")
    def start(index, total, case):
        print(f"[{index}/{total}] {case['id']} ...", file=sys.stderr, flush=True)
    def save(rows):
        row = rows[-1]
        print(f"  {row['proposal_ms']/1000:.2f}s; {row['proposal_error'] or 'parsed'}", file=sys.stderr, flush=True)
        temp = partial.with_suffix(partial.suffix + ".tmp")
        temp.write_text(json.dumps({"metadata": metadata, "completed": len(rows), "rows": rows}, indent=2) + "\n")
        temp.replace(partial)
    result = evaluate(cases, lambda task: ollama_proposal(task, args.model, args.profile), start, save)
    result["metadata"] = metadata
    path.write_text(json.dumps(result, indent=2) + "\n")
    partial.unlink(missing_ok=True)
    print(json.dumps({"counts": result["counts"], "conditional": result["conditional"]}, indent=2))
    print("Full per-case results:", path)

if __name__ == "__main__":
    main()
