import unittest
from dataclasses import replace
from copy import deepcopy
from agency import fixture, issue, present, verify, Ed25519PrivateKey

class TestAgency(unittest.TestCase):
    def setUp(self):
        self.s,self.o,self.a,self.m,self.x = fixture()
    def request(self, credential=None, action=None, agent=None):
        c = credential or issue(self.o,self.m)
        x = action or self.x
        p = present(agent or self.a,c,x,self.s.challenge(self.m.principal),1030)
        return c,p,x
    def test_valid_receipt_and_replay(self):
        c,p,x = self.request()
        r = self.s.execute(c,p,x)
        self.assertTrue(r["allowed"])
        self.assertTrue(verify(self.s.key.public_key(),"receipt-v0",r["receipt"],r["sig"]))
        self.assertEqual(self.s.execute(c,p,x)["reason"],"nonce_invalid")
        self.assertEqual(len(self.s.effects),1)
    def test_forged_owner(self):
        c = issue(Ed25519PrivateKey.generate(),self.m)
        self.assertEqual(self.s.execute(*self.request(c))["reason"],"owner_signature")
    def test_forged_agent(self):
        self.assertEqual(self.s.execute(*self.request(agent=Ed25519PrivateKey.generate()))["reason"],"agent_signature")
    def test_modified_request(self):
        c,p,x = self.request()
        self.assertEqual(self.s.execute(c,p,replace(x,destination="vendor"))["reason"],"request_binding")
    def test_model_steering(self):
        x = replace(self.x,destination="vendor-partner")
        self.assertEqual(self.s.execute(*self.request(action=x))["reason"],"scope_denied")
        self.assertEqual(self.s.effects,[])
    def test_revocation(self):
        args = self.request()
        self.s.revoke(self.m.principal)
        self.assertEqual(self.s.execute(*args)["reason"],"stale_or_revoked_consent")
    def test_mandate_revocation(self):
        args = self.request()
        self.s.revoke_mandate(self.m.principal,self.m.grant_id)
        self.assertEqual(self.s.execute(*args)["reason"],"mandate_revoked")
    def test_audience(self):
        c = issue(self.o,replace(self.m,audience="other"))
        self.assertEqual(self.s.execute(*self.request(c))["reason"],"wrong_audience")
    def test_outage(self):
        args = self.request()
        self.s.available = False
        self.assertEqual(self.s.execute(*args)["reason"],"authority_unavailable")
    def test_expiry(self):
        c,p,x = self.request()
        self.s.clock = lambda: 1031
        self.assertEqual(self.s.execute(c,p,x)["reason"],"expired")
    def test_malformed(self):
        c,p,x = self.request()
        c["body"]["consent_version"] = True
        self.assertEqual(self.s.execute(c,p,x)["reason"],"invalid_mandate")
    def test_tampered_receipt(self):
        r = self.s.execute(*self.request())
        body = deepcopy(r["receipt"]); body["effect"] = "changed"
        self.assertFalse(verify(self.s.key.public_key(),"receipt-v0",body,r["sig"]))
