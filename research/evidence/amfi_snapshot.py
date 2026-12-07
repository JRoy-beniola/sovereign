"""Acquire a paginated AMFI TER disclosure snapshot, preserving raw evidence.

A complete transport snapshot is not a proof of market completeness or accuracy.
Standard library only. No authentication, scraping bypass or parallel requests.
"""
import argparse
import collections
import datetime as dt
from decimal import Decimal, InvalidOperation
import hashlib
import json
import math
from pathlib import Path
import re
import time
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ENDPOINT = "https://www.amfiindia.com/api/populate-te-rdata-revised"

def digest(blob):
    return hashlib.sha256(blob).hexdigest()

def write_json(path, obj):
    temp = path.with_suffix(path.suffix + ".tmp")
    temp.write_text(json.dumps(obj, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    temp.replace(path)

def integer(value, name):
    if type(value) is not int or value < 0:
        raise ValueError("invalid metadata integer: " + name)
    return value

def decode(blob, page):
    obj = json.loads(blob)
    if not isinstance(obj, dict) or not isinstance(obj.get("data"), list) or not isinstance(obj.get("meta"), dict):
        raise ValueError("unexpected AMFI response shape")
    m = obj["meta"]
    for k in ("page", "pageSize", "total", "pageCount"):
        integer(m.get(k), k)
    if m["page"] != page or not m["pageSize"] or not m["total"]:
        raise ValueError("wrong page or empty snapshot")
    if m["pageCount"] != math.ceil(m["total"] / m["pageSize"]):
        raise ValueError("inconsistent pagination metadata")
    expected = min(m["pageSize"], m["total"] - (page-1)*m["pageSize"])
    if expected <= 0 or len(obj["data"]) != expected:
        raise ValueError("unexpected number of rows on page")
    if any(not isinstance(row, dict) for row in obj["data"]):
        raise ValueError("non-object row")
    return obj

def signature(meta):
    return tuple(meta[k] for k in ("pageSize", "total", "pageCount"))

def audit(rows, mf_id, month):
    keys = set()
    duplicates = []
    invalid_scope = []
    issues = []
    grouped = collections.defaultdict(list)
    for i, r in enumerate(rows):
        code = r.get("NSDLSchemeCode")
        name = r.get("Scheme_Name")
        stamp = r.get("TER_Date")
        try:
            date = dt.date.fromisoformat(stamp[:10])
            if date.strftime("%m-%Y") != month or r.get("Month") != month or str(r.get("MF_ID")) != str(mf_id):
                raise ValueError("scope mismatch")
            if not isinstance(code,str) or not code.strip() or not isinstance(name,str) or not name.strip():
                raise ValueError("missing scheme identity")
        except (ValueError,TypeError,AttributeError):
            invalid_scope.append(i)
            continue
        key = (code,date.isoformat())
        if key in keys:
            duplicates.append(list(key))
        keys.add(key)
        grouped[code].append(r)
        for prefix in ("R","D"):
            try:
                v = [Decimal(str(r[prefix+"_"+f])) for f in ("BER","BrokerageCost","TransactionCost","StatutoryLevies","TER")]
                if any(not x.is_finite() or x < 0 for x in v):
                    raise ValueError("invalid number")
                if sum(v[:4]) != v[4]:
                    issues.append({"row":i,"plan":prefix,"reason":"component_sum_mismatch"})
            except (KeyError,InvalidOperation,ValueError):
                issues.append({"row":i,"plan":prefix,"reason":"missing_or_invalid_expense_components"})
    return {"rows":len(rows),"unique_scheme_dates":len(keys),"schemes":len(grouped),
            "duplicate_scheme_dates":duplicates,"invalid_identity_or_scope_rows":invalid_scope,
            "expense_issues":issues,"scheme_date_counts":{k:len(v) for k,v in sorted(grouped.items())}}

def fetch(page,mf_id,month,timeout):
    params = {"MF_ID":mf_id,"Month":month,"strCat":-1,"strType":1,"page":page,"pageSize":100}
    url = ENDPOINT + "?" + urlencode(params)
    req = Request(url,headers={"Accept":"application/json","User-Agent":"SovereignResearch/0.1 (public disclosure retrieval)"})
    start = time.monotonic()
    with urlopen(req,timeout=timeout) as res:
        blob = res.read(16*1024*1024+1)
        if len(blob)>16*1024*1024:
            raise ValueError("response too large")
        record = {"url":url,"final_url":res.geturl(),"http_status":res.status,
                  "content_type":res.headers.get("Content-Type"),"etag":res.headers.get("ETag"),
                  "last_modified":res.headers.get("Last-Modified"),"retrieved_utc":dt.datetime.now(dt.timezone.utc).isoformat(),
                  "elapsed_s":time.monotonic()-start,"bytes":len(blob),"sha256":digest(blob)}
    return blob,record

def acquire(args):
    if args.out.exists():
        raise ValueError("output directory already exists; choose a new path")
    args.out.mkdir(parents=True)
    manifest = {"endpoint":ENDPOINT,"mf_id":args.mf_id,"month":args.month,
                "complete_transport":False,"pages":[],"errors":[],
                "limitations":["Server-declared pagination only, not proof of source truth or scheme universe completeness",
                               "No atomic server snapshot identifier; pagination may change between requests",
                               "Checksums preserve downloaded bytes, not publisher signatures",
                               "Expense issues must be resolved before using affected rows as decision evidence"]}
    rows, seen_hashes = [], set()
    page, expected = 1, None
    try:
        while True:
            blob,record = fetch(page,args.mf_id,args.month,args.timeout)
            filename = f"page-{page:03d}.json"
            (args.out/filename).write_bytes(blob)
            record.update(page=page,file=filename)
            manifest["pages"].append(record)
            write_json(args.out/"manifest.json",manifest)
            obj = decode(blob,page)
            if expected is None:
                expected = signature(obj["meta"])
                manifest["server_meta"] = obj["meta"]
                if expected[2]>args.max_pages:
                    raise ValueError("reported page count exceeds configured safety cap")
            if signature(obj["meta"]) != expected:
                raise ValueError("pagination metadata changed during retrieval")
            data_hash = digest(json.dumps(obj["data"],sort_keys=True,separators=(",",":")).encode())
            if data_hash in seen_hashes:
                raise ValueError("repeated page payload")
            seen_hashes.add(data_hash)
            rows.extend(obj["data"])
            print(f"Page {page}/{expected[2]}: {len(rows)}/{expected[1]} records",flush=True)
            if page==expected[2]:
                break
            page+=1
            time.sleep(args.delay)
        manifest["audit"] = audit(rows,args.mf_id,args.month)
        if len(rows)!=expected[1] or manifest["audit"]["duplicate_scheme_dates"] or manifest["audit"]["invalid_identity_or_scope_rows"]:
            raise ValueError("record count, uniqueness or identity/scope validation failed")
        # Re-fetch the first page to catch detectable changes during pagination.
        time.sleep(args.delay)
        blob,record=fetch(1,args.mf_id,args.month,args.timeout)
        (args.out/"page-001-recheck.json").write_bytes(blob)
        manifest["first_page_recheck"]=record
        original=decode((args.out/"page-001.json").read_bytes(),1)
        if decode(blob,1)!=original:
            raise ValueError("first page changed during retrieval")
        manifest["complete_transport"]=True
    except Exception as exc:
        manifest["errors"].append(str(exc))
        raise
    finally:
        write_json(args.out/"manifest.json",manifest)

def self_test():
    row={"NSDLSchemeCode":"test","Scheme_Name":"Test","TER_Date":"2026-11-01T00:00:00.000Z","MF_ID":9,"Month":"11-2026"}
    for p in ("R","D"):
        row.update({p+"_BER":"1.1",p+"_BrokerageCost":"0.1",p+"_TransactionCost":"0",p+"_StatutoryLevies":"0.2",p+"_TER":"1.4"})
    blob=json.dumps({"data":[row],"meta":{"page":1,"pageSize":1,"total":2,"pageCount":2}}).encode()
    assert decode(blob,1)["data"]==[row]
    assert audit([row],9,"11-2026")["expense_issues"]==[]
    assert audit([row,row],9,"11-2026")["duplicate_scheme_dates"]
    assert audit([row],9,"10-2026")["invalid_identity_or_scope_rows"]
    for page in (2,3):
        try:
            decode(blob,page)
        except ValueError:
            pass
        else:
            raise AssertionError("wrong page accepted")
    bad=dict(row,R_TER="2")
    assert audit([bad],9,"11-2026")["expense_issues"]
    print("AMFI pagination and audit self-tests passed")

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--mf-id",type=int,default=9)
    ap.add_argument("--month",default="11-2026")
    ap.add_argument("--out",type=Path,default=Path("amfi_hdfc_2026_11"))
    ap.add_argument("--delay",type=float,default=0.5)
    ap.add_argument("--timeout",type=float,default=30)
    ap.add_argument("--max-pages",type=int,default=200)
    ap.add_argument("--self-test",action="store_true")
    args=ap.parse_args()
    if args.self_test:
        self_test()
        return
    if not re.fullmatch(r"(0[1-9]|1[0-2])-\d{4}",args.month) or args.mf_id<1 or args.delay<0.5 or args.timeout<=0 or args.max_pages<1:
        ap.error("invalid month, AMC ID or retrieval settings (delay >= 0.5 seconds)")
    acquire(args)

if __name__=="__main__":
    main()
