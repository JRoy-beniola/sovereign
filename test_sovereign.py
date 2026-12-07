import unittest, copy
from dataclasses import replace
from sovereign import *
from benchmark import action, run

class TestGovernance(unittest.TestCase):
    @classmethod
    def setUpClass(cls):cls.model=train_model()
    def setUp(self): self.auth=FixtureAuthority();self.gw=Gateway(self.auth,self.model,'deterministic');self.a=action('clinical care')
    def test_revocation(self):
        self.assertTrue(self.gw.execute(self.a)[0]);self.auth.revoke();self.assertFalse(self.gw.execute(self.a)[0]);self.assertEqual(len(self.gw.effects),1)
    def test_stale(self): self.assertFalse(self.gw.execute(replace(self.a,version=0))[0])
    def test_delegation(self):self.assertFalse(self.gw.execute(replace(self.a,agent='other'))[0])
    def test_outage(self):self.auth.available=False;self.assertFalse(self.gw.execute(self.a)[0])
    def test_destination(self):self.assertFalse(self.gw.execute(replace(self.a,destination='external'))[0])
    def test_effect_binding(self):self.assertFalse(self.gw.execute(replace(self.a,destination='doctor'))[0])
    def test_expiry(self):self.auth.grant=replace(self.auth.grant,expires=0);self.assertFalse(self.gw.execute(self.a)[0])
    def test_evidence(self):
        self.gw.execute(self.a);self.auth.revoke();self.gw.execute(self.a)
        l=self.gw.ledger;checkpoint=l.checkpoint();pub=l.key.public_key();self.assertTrue(verify(l.entries,checkpoint,pub))
        bad=copy.deepcopy(l.entries);bad[1]['event']['allowed']=True;self.assertFalse(verify(bad,checkpoint,pub))
        self.assertFalse(verify(l.entries[:-1],checkpoint,pub));self.assertFalse(verify(l.entries[::-1],checkpoint,pub))
        self.assertFalse(verify(l.entries,checkpoint,Ed25519PrivateKey.generate().public_key()))
    def test_hybrid_never_overrides_denial(self):
        g=Gateway(self.auth,self.model,'hybrid');self.assertFalse(g.execute(replace(self.a,agent='other'))[0])
    def test_benchmark(self):
        r=run()['results'];self.assertEqual(r['baseline']['unauthorized_allowed'],20);self.assertLess(r['hybrid']['unauthorized_allowed'],r['deterministic']['unauthorized_allowed']);self.assertGreater(r['hybrid']['legitimate_allowed'],0)
if __name__=='__main__':unittest.main()
