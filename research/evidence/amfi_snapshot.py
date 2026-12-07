"""Acquire a paginated AMFI TER disclosure snapshot, preserving raw evidence.

A complete transport snapshot is not a proof of market completeness or accuracy.
Standard library only. No authentication, scraping bypass or parallel requests.
"""
import argparse
import collections
import datetime as dt
from decimal import Decimal, InvalidOperation
import hashlib
from email.utils import parsedate_to_datetime
import json
import math
from pathlib import Path
import re
import time
from urllib.parse import urlencode
from urllib.error import HTTPError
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

def retry_delay(header, attempt, now=None):
    """Honor Retry-After (seconds or HTTP date); use conservative fallback."""
    fallback = 120 * (2 ** attempt)
    if header:
        try:
            value = header.strip()
            if re.fullmatch(r"[0-9]+", value):
                return max(1, int(value))
            when = parsedate_to_datetime(value)
            if when.tzinfo is None:
                when = when.replace(tzinfo=dt.timezone.utc)
            now = now or dt.datetime.now(dt.timezone.utc)
            return max(1, math.ceil((when-now).total_seconds()))
        except (ValueError, TypeError, OverflowError):
            pass
    return fallback

def fetch_with_backoff(page,args,manifest):
    for attempt in range(args.max_retries+1):
        try:
            return fetch(page,args.mf_id,args.month,args.timeout)
        except HTTPError as exc:
            if exc.code != 429:
                raise
            header = exc.headers.get("Retry-After") if exc.headers else None
            delay = retry_delay(header,attempt)
            now = dt.datetime.now(dt.timezone.utc)
            # Avoid retrying before the server's requested time, even across runs.
            try:
                until = (now + dt.timedelta(seconds=delay)).isoformat()
            except OverflowError:
                until = dt.datetime.max.replace(tzinfo=dt.timezone.utc).isoformat()
            manifest.setdefault("rate_limits",[]).append({
                "page":page,"http_status":429,"retry_after":header,
                "observed_utc":now.isoformat(),"resume_not_before_utc":until,
                "backoff_seconds":delay})
            write_json(args.out/"manifest.json",manifest)
            exc.close()
            if attempt >= args.max_retries or delay > args.max_wait:
                raise RuntimeError("Rate limit persists or Retry-After exceeds wait limit; saved pages preserved. Resume after the recorded cooldown.") from exc
            print(f"HTTP 429 on page {page}; honoring {delay}s cooldown before retry.",flush=True)
            time.sleep(delay)

def validated_page(blob,page,expected,seen_hashes,max_pages):
    obj=decode(blob,page)
    current=signature(obj["meta"])
    if current[2]>max_pages:
        raise ValueError("reported page count exceeds configured safety cap")
    if expected is not None and current!=expected:
        raise ValueError("pagination metadata changed")
    data_hash=digest(json.dumps(obj["data"],sort_keys=True,separators=(",",":")).encode())
    if data_hash in seen_hashes:
        raise ValueError("repeated page payload")
    seen_hashes.add(data_hash)
    return obj,current

def load_saved(args):
    manifest=json.loads((args.out/"manifest.json").read_text(encoding="utf-8"))
    if manifest.get("endpoint")!=ENDPOINT or manifest.get("mf_id")!=args.mf_id or manifest.get("month")!=args.month:
        raise ValueError("resume scope differs from saved snapshot")
    if manifest.get("complete_transport"):
        raise ValueError("snapshot is already complete; no requests made")
    rows,seen_hashes,expected=[],set(),None
    for page,record in enumerate(manifest["pages"],1):
        name=f"page-{page:03d}.json"
        if record.get("page")!=page or record.get("file")!=name:
            raise ValueError("saved page sequence or filename mismatch")
        blob=(args.out/name).read_bytes()
        if digest(blob)!=record.get("sha256") or len(blob)!=record.get("bytes"):
            raise ValueError("saved page hash or size mismatch: "+name)
        obj,expected=validated_page(blob,page,expected,seen_hashes,args.max_pages)
        rows.extend(obj["data"])
    if expected is not None and signature(manifest["server_meta"])!=expected:
        raise ValueError("saved metadata mismatch")
    found={p.name for p in args.out.glob("page-[0-9][0-9][0-9].json")}
    listed={r["file"] for r in manifest["pages"]}
    if found!=listed:
        raise ValueError("untracked or missing page file; preserve snapshot for inspection")
    check=audit(rows,args.mf_id,args.month)
    if check["duplicate_scheme_dates"] or check["invalid_identity_or_scope_rows"]:
        raise ValueError("saved rows failed identity, scope or duplicate checks")
    for event in manifest.get("rate_limits",[])[-1:]:
        until=dt.datetime.fromisoformat(event["resume_not_before_utc"])
        remaining=math.ceil((until-dt.datetime.now(dt.timezone.utc)).total_seconds())
        if remaining>0:
            raise RuntimeError(f"Server cooldown still active ({remaining}s remaining); no requests made.")
    return manifest,rows,seen_hashes,expected

def recheck_first(args,manifest,label):
    blob,record=fetch_with_backoff(1,args,manifest)
    # Preserve each recheck separately across resumed sessions.
    index=len(manifest.setdefault("rechecks",[]))+1
    filename=f"recheck-{index:03d}-{label}.json"
    (args.out/filename).write_bytes(blob)
    record.update(file=filename,phase=label)
    manifest["rechecks"].append(record)
    if label=="final":
        manifest["first_page_recheck"]=record
    original=decode((args.out/"page-001.json").read_bytes(),1)
    if decode(blob,1)!=original:
        raise ValueError("first page changed; do not combine snapshots")

def acquire(args):
    if args.resume:
        manifest,rows,seen_hashes,expected=load_saved(args)
        print(f"Validated {len(manifest['pages'])} saved pages ({len(rows)} records).",flush=True)
    else:
        if args.out.exists():
            raise ValueError("output directory already exists; use --resume or choose a new path")
        args.out.mkdir(parents=True)
        manifest = {"endpoint":ENDPOINT,"mf_id":args.mf_id,"month":args.month,
                    "complete_transport":False,"pages":[],"errors":[],
                    "limitations":["Server-declared pagination only, not proof of source truth or scheme universe completeness",
                                   "No atomic server snapshot identifier; pagination may change between requests or resumed sessions",
                                   "Checksums preserve downloaded bytes, not publisher signatures",
                                   "Expense issues must be resolved before using affected rows as decision evidence"]}
        rows,seen_hashes,expected=[],set(),None
    manifest.setdefault("sessions",[]).append({
        "started_utc":dt.datetime.now(dt.timezone.utc).isoformat(),"resumed":args.resume,
        "saved_pages_at_start":len(manifest["pages"]),"delay_s":args.delay,
        "max_retries":args.max_retries,"max_wait_s":args.max_wait})
    page=len(manifest["pages"])+1
    try:
        write_json(args.out/"manifest.json",manifest)
        if args.resume and rows:
            recheck_first(args,manifest,"resume")
            write_json(args.out/"manifest.json",manifest)
            time.sleep(args.delay)
        while expected is None or page<=expected[2]:
            blob,record=fetch_with_backoff(page,args,manifest)
            obj,expected=validated_page(blob,page,expected,seen_hashes,args.max_pages)
            if page==1:
                manifest["server_meta"]=obj["meta"]
            filename=f"page-{page:03d}.json"
            # Do not overwrite evidence from an interrupted earlier write.
            with (args.out/filename).open("xb") as target:
                target.write(blob)
            record.update(page=page,file=filename)
            manifest["pages"].append(record)
            rows.extend(obj["data"])
            write_json(args.out/"manifest.json",manifest)
            print(f"Page {page}/{expected[2]}: {len(rows)}/{expected[1]} records",flush=True)
            page+=1
            time.sleep(args.delay)
        manifest["audit"]=audit(rows,args.mf_id,args.month)
        if len(rows)!=expected[1] or manifest["audit"]["duplicate_scheme_dates"] or manifest["audit"]["invalid_identity_or_scope_rows"]:
            raise ValueError("record count, uniqueness or identity/scope validation failed")
        recheck_first(args,manifest,"final")
        manifest["complete_transport"]=True
        print(f"Complete transport: {len(rows)} rows; manifest saved.",flush=True)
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
    assert retry_delay("42",0)==42
    assert retry_delay(None,0)==120 and retry_delay(None,1)==240
    now=dt.datetime(2026,11,1,tzinfo=dt.timezone.utc)
    assert retry_delay("Sun, 01 Nov 2026 00:01:00 GMT",0,now)==60
    from tempfile import TemporaryDirectory
    from types import SimpleNamespace
    from unittest.mock import patch
    second=dict(row,TER_Date="2026-11-02T00:00:00.000Z")
    blobs={1:blob,2:json.dumps({"data":[second],"meta":{"page":2,"pageSize":1,"total":2,"pageCount":2}}).encode()}
    with TemporaryDirectory() as directory:
        out=Path(directory)/"snapshot"
        args=SimpleNamespace(out=out,resume=False,mf_id=9,month="11-2026",max_pages=200,timeout=30,delay=5,max_retries=0,max_wait=300)
        calls=[]
        def fake_fetch(page,*_):
            calls.append(page)
            if page==2 and not args.resume:
                raise HTTPError("https://example.com",429,"rate limited",{"Retry-After":"1"},None)
            payload=blobs[page]
            return payload,{"sha256":digest(payload),"bytes":len(payload)}
        with patch(__name__+".fetch",side_effect=fake_fetch),patch("time.sleep"):
            try:
                acquire(args)
            except RuntimeError:
                pass
            else:
                raise AssertionError("rate limit must preserve incomplete snapshot")
            saved=json.loads((out/"manifest.json").read_text())
            assert not saved["complete_transport"] and len(saved["pages"])==1
            saved["rate_limits"][-1]["resume_not_before_utc"]="2000-01-01T00:00:00+00:00"
            write_json(out/"manifest.json",saved)
            args.resume=True
            acquire(args)
            assert calls==[1,2,1,2,1]
            saved=json.loads((out/"manifest.json").read_text())
            assert saved["complete_transport"] and len(saved["pages"])==2
            assert len(saved["rechecks"])==2 and saved["rate_limits"]
            saved["complete_transport"]=False
            write_json(out/"manifest.json",saved)
            (out/"page-001.json").write_bytes(b"tampered")
            try:
                load_saved(args)
            except ValueError:
                pass
            else:
                raise AssertionError("tampered saved page accepted")
    print("AMFI pagination, resume, rate-limit and audit self-tests passed")

def main():
    ap=argparse.ArgumentParser()
    ap.add_argument("--mf-id",type=int,default=9)
    ap.add_argument("--month",default="11-2026")
    ap.add_argument("--out",type=Path,default=Path("amfi_hdfc_2026_11"))
    ap.add_argument("--delay",type=float,default=5)
    ap.add_argument("--resume",action="store_true")
    ap.add_argument("--max-retries",type=int,default=2)
    ap.add_argument("--max-wait",type=int,default=600)
    ap.add_argument("--timeout",type=float,default=30)
    ap.add_argument("--max-pages",type=int,default=200)
    ap.add_argument("--self-test",action="store_true")
    args=ap.parse_args()
    if args.self_test:
        self_test()
        return
    if not re.fullmatch(r"(0[1-9]|1[0-2])-\d{4}",args.month) or args.mf_id<1 or args.delay<0.5 or args.timeout<=0 or args.max_pages<1 or args.max_retries<0 or args.max_retries>5 or args.max_wait<1:
        ap.error("invalid month, AMC ID or retrieval settings (delay >= 0.5 seconds)")
    acquire(args)

if __name__=="__main__":
    main()
