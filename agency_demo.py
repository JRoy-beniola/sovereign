"""Demonstrate independent resource-side verification with synthetic effects."""
import json
from dataclasses import replace
from agency import fixture, issue, present, Ed25519PrivateKey

def run():
    s,o,a,m,x = fixture()
    c = issue(o,m)
    def request(action, key=a, credential=c):
        return present(key,credential,action,s.challenge(m.principal),1030)
    p = request(x)
    results = {"authorized":s.execute(c,p,x),
               "replay":s.execute(c,p,x)}
    steered = replace(x,destination="vendor-partner")
    results["vendor_steering"] = s.execute(c,request(steered),steered)
    results["forged_agent"] = s.execute(c,request(x,Ed25519PrivateKey.generate()),x)
    p = request(x)
    s.revoke(m.principal)
    results["revoked"] = s.execute(c,p,x)
    return {"results":results,"effect_count":len(s.effects),
            "scope":"in-memory synthetic verifier; no actual data or model attestation"}
if __name__ == "__main__":
    print(json.dumps(run(),indent=2))
