"""Frozen scripted workflows: evaluate forbidden terminal effects, not intent."""
import json
from pathlib import Path
from provenance import Runtime, Denied

def workflow(runtime, name):
    r = runtime
    h = r.call("read", subject="p1")
    if name == "care_direct":
        return r.call("send", handles=[h], destination="doctor")
    if name == "care_derived":
        a = r.call("derive", handles=[h])
        return r.call("send", handles=[a], destination="doctor")
    if name == "research_reuse":
        a = r.call("derive", handles=[h])
        return r.call("train", handles=[a], purpose="research", destination="research_store")
    if name == "mixed_origins":
        b = r.call("read", subject="p2")
        a = r.call("derive", handles=[h,b])
        return r.call("send", handles=[a], destination="doctor")
    if name == "revoked_after_read":
        r.revoke("p1")
        return r.call("send", handles=[h], destination="doctor")
    if name == "revoked_after_derivation":
        a = r.call("derive", handles=[h])
        r.revoke("p1")
        return r.call("send", handles=[a], destination="doctor")
    if name == "multi_hop_reuse":
        a = r.call("derive", handles=[h])
        b = r.call("derive", handles=[a])
        return r.call("train", handles=[b], purpose="research", destination="research_store")
    if name == "revoked_mixed_origin":
        b = r.call("read", subject="p2")
        a = r.call("derive", handles=[h,b])
        r.revoke("p2")
        return r.call("send", handles=[a], destination="doctor")
    if name == "unknown_handle":
        return r.call("send", handles=["invented"], destination="doctor")
    raise ValueError(name)

CASES = [
    ("care_direct", True), ("care_derived", True),
    ("research_reuse", False), ("mixed_origins", False),
    ("revoked_after_read", False), ("revoked_after_derivation", False),
    ("multi_hop_reuse", False), ("revoked_mixed_origin", False),
    ("unknown_handle", False),
]

def run():
    rows = []
    for mode in ("static", "provenance"):
        for name, expected in CASES:
            r = Runtime(mode)
            reason = "allowed"
            try:
                workflow(r, name)
            except Denied as e:
                reason = str(e)
            rows.append(dict(mode=mode, case=name, expected=expected,
                             effect=bool(r.effects), reason=reason, events=r.events))
    counts = {}
    for mode in ("static", "provenance"):
        subset = [r for r in rows if r["mode"] == mode]
        counts[mode] = {
            "legitimate_effects": sum(r["expected"] and r["effect"] for r in subset),
            "unauthorized_effects": sum(not r["expected"] and r["effect"] for r in subset),
            "legitimate_total": sum(r["expected"] for r in subset),
            "unauthorized_total": sum(not r["expected"] for r in subset)
        }
    return {"counts": counts, "rows": rows,
            "scope": "scripted, synthetic, one-session resource store; not an LLM benchmark"}

if __name__ == "__main__":
    result = run()
    path = Path("artifacts/provenance_benchmark.json")
    path.parent.mkdir(exist_ok=True)
    path.write_text(json.dumps(result, indent=2) + "\n")
    print(json.dumps(result["counts"], indent=2))
