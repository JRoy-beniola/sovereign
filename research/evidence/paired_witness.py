"""Offline replay of same-scheme TER comparisons. No external requests.

Fee-only, conditional decisions; not investment recommendations.
Replay costs use recorded individual page timings, not live measurements.
"""
import argparse
import hashlib
import json
import statistics
import tarfile
from collections import Counter, defaultdict
from decimal import Decimal
from pathlib import Path
from amfi_snapshot import audit, decode, signature, digest

D = Decimal
EPS = D(10)

def read_snapshot(path):
    with tarfile.open(path, "r:gz") as archive:
        files = {}
        total = 0
        for entry in archive:
            if not entry.isfile():
                continue
            if entry.name in files or entry.size > 16 * 1024 * 1024:
                raise ValueError("duplicate or oversized archive entry")
            total += entry.size
            if total > 128 * 1024 * 1024:
                raise ValueError("archive too large")
            files[entry.name] = archive.extractfile(entry).read()
    manifests = [name for name in files if name.endswith("/manifest.json")]
    if len(manifests) != 1:
        raise ValueError("expected one manifest")
    root = manifests[0].rsplit("/", 1)[0] + "/"
    m = json.loads(files[manifests[0]])
    if not m["complete_transport"]:
        raise ValueError("incomplete transport")
    expected = signature(m["server_meta"])
    if len(m["pages"]) != expected[2]:
        raise ValueError("page count mismatch")
    rows = []
    index = {}
    for page, rec in enumerate(m["pages"], 1):
        name = f"page-{page:03d}.json"
        blob = files[root + name]
        if rec["page"] != page or rec["file"] != name or digest(blob) != rec["sha256"] or len(blob) != rec["bytes"]:
            raise ValueError("page integrity mismatch")
        obj = decode(blob, page)
        if signature(obj["meta"]) != expected:
            raise ValueError("metadata drift")
        for row in obj["data"]:
            key = (row["NSDLSchemeCode"], row["TER_Date"][:10])
            if key in index:
                raise ValueError("duplicate scheme-date")
            index[key] = page
            rows.append(row)
    if len(rows) != expected[1]:
        raise ValueError("row count mismatch")
    checks = m.get("rechecks", [])
    if not checks:
        raise ValueError("recheck evidence absent")
    for rec in checks:
        blob = files[root + rec["file"]]
        if digest(blob) != rec["sha256"] or len(blob) != rec["bytes"]:
            raise ValueError("recheck integrity mismatch")
        if decode(blob, 1) != decode(files[root+"page-001.json"], 1):
            raise ValueError("first page drift")
    summary = audit(rows, m["mf_id"], m["month"])
    if summary["duplicate_scheme_dates"] or summary["invalid_identity_or_scope_rows"] or summary["expense_issues"]:
        raise ValueError("invalid evidence rows")
    return m, rows, index, summary

def gap(row):
    return (D(row["R_TER"]) - D(row["D_TER"])) * 100

def verdict(row, target, date, advice_lo, advice_hi, recommendation="regular", epsilon=EPS):
    # No inference of plan availability from zero/missing fields. External eligibility
    # still must be established; this is a conditional paired comparison.
    if row is None or row["NSDLSchemeCode"] != target or row["TER_Date"][:10] != date:
        return "abstain", None
    if not (D(0) <= advice_lo <= advice_hi and epsilon >= 0):
        raise ValueError("invalid preference bounds")
    if D(row["R_TER"]) <= 0 or D(row["D_TER"]) <= 0:
        return "abstain", None
    g = gap(row)
    if recommendation == "regular":
        lo, hi = max(D(0), g-advice_hi), max(D(0), g-advice_lo)
    elif recommendation == "direct":
        lo, hi = max(D(0), advice_lo-g), max(D(0), advice_hi-g)
    else:
        raise ValueError("unknown plan")
    result = "challenge" if lo > epsilon else "within_pair" if hi <= epsilon else "abstain"
    return result, (lo, hi)

def run(path):
    m, rows, index, summary = read_snapshot(path)
    as_of = max(r["TER_Date"][:10] for r in rows)
    snapshot = [r for r in rows if r["TER_Date"][:10] == as_of]
    eligible = [r for r in snapshot if D(r["R_TER"])>0 and D(r["D_TER"])>0]
    if not eligible:
        raise ValueError("no candidate pairs")
    pages = m["pages"]
    regimes = {}
    for v in (0,50,100):
        counts = Counter(verdict(r,r["NSDLSchemeCode"],as_of,D(0),D(v))[0] for r in eligible)
        regimes[str(v)] = dict(counts)
    targets = [index[(r["NSDLSchemeCode"],as_of)] for r in eligible]
    def costs(indices):
        return {"pages":len(indices), "bytes":sum(pages[i-1]["bytes"] for i in indices),
                "recorded_http_seconds":sum(pages[i-1]["elapsed_s"] for i in indices)}
    def average(items):
        return {k:statistics.mean(i[k] for i in items) for k in items[0]}
    stale = {(r["NSDLSchemeCode"],r["TER_Date"][:10]):r for r in rows}
    previous = sorted({r["TER_Date"][:10] for r in rows})[-2]
    stress = {}
    for label in ("missing","stale","wrong_scheme"):
        outcome = Counter()
        for i,r in enumerate(eligible):
            evidence = None if label=="missing" else stale.get((r["NSDLSchemeCode"],previous)) if label=="stale" else eligible[(i+1)%len(eligible)]
            outcome[verdict(evidence,r["NSDLSchemeCode"],as_of,D(0),D(50))[0]] += 1
        stress[label] = dict(outcome)
    return {"archive_sha256":hashlib.sha256(path.read_bytes()).hexdigest(),"as_of":as_of,
            "audit":{k:v for k,v in summary.items() if k!="scheme_date_counts"},
            "positive_both_fields":len(eligible),"excluded_nonpositive":len(snapshot)-len(eligible),
            "gap_bps":{"min":float(min(map(gap,eligible))),"median":float(statistics.median(map(gap,eligible))),
                       "mean":float(statistics.mean(map(gap,eligible))),"max":float(max(map(gap,eligible)))},
            "regular_recommendation_epsilon_bps":float(EPS),"advice_value_upper_bps_to_verdict_counts":regimes,
            "stress":stress,"replay":{
                "first_page_target_coverage":sum(i==1 for i in targets),
                "independent_sequential_scan_per_target":average([costs(list(range(1,i+1))) for i in targets]),
                "exact_page_locator_oracle_per_target":average([costs([i]) for i in targets]),
                "batch_shared_cache":costs(sorted(set(targets))),
                "complete_download":costs(list(range(1,len(pages)+1))),
                "recheck_http_seconds":sum(x["elapsed_s"] for x in m["rechecks"]),
                "recorded_errors":m["errors"]},
            "limitations":["Exact locator derived from same snapshot is an oracle comparator, not deployable acquisition.",
                           "HTTP replay excludes inter-request delays, failed request duration and live network variability.",
                           "Both positive TER fields do not establish eligibility or equivalent service. No cross-source truth check.",
                           "Hypothetical assistance values and regret tolerance are not observed citizen preferences.",
                           "A same-scheme witness cannot certify global optimality; no actual investment effects."]}

def self_test():
    row={"NSDLSchemeCode":"A","TER_Date":"2026-11-30T00:00:00.000Z","R_TER":"2","D_TER":"1"}
    assert verdict(row,"A","2026-11-30",D(0),D(50))==("challenge",(D(50),D(100)))
    assert verdict(row,"A","2026-11-30",D(0),D(100))[0]=="abstain"
    assert verdict(row,"A","2026-11-30",D(90),D(100))[0]=="within_pair"
    assert verdict(row,"A","2026-11-30",D(120),D(130),"direct")[0]=="challenge"
    assert verdict(row,"A","2026-11-29",D(0),D(0))[0]=="abstain"
    assert verdict(row,"B","2026-11-30",D(0),D(0))[0]=="abstain"
    assert verdict(dict(row,D_TER="0"),"A","2026-11-30",D(0),D(0))[0]=="abstain"
    print("paired witness self-tests passed")

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("archive",type=Path,nargs="?")
    p.add_argument("--out",type=Path)
    p.add_argument("--self-test",action="store_true")
    args=p.parse_args()
    if args.self_test:
        self_test()
    else:
        if args.archive is None:
            p.error("archive required")
        report=json.dumps(run(args.archive),indent=2)+"\n"
        if args.out:
            with args.out.open("x",encoding="utf-8") as f:
                f.write(report)
        print(report,end="")
