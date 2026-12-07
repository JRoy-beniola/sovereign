import json
import unittest
from agent_adapter import Session, parse_proposal, run_task
from sovereign import FixtureAuthority, Gateway

class TestAgentAdapter(unittest.TestCase):
    def setUp(self):
        self.authority = FixtureAuthority()
        self.gateway = Gateway(self.authority, mode="deterministic")
        self.session = Session("care-agent", 1)
        self.valid = dict(tool="read_record", subject="synthetic-p1",
                          destination="local", purpose="clinical")
    def run_proposal(self, obj):
        return run_task("clinical review", self.session, self.gateway,
                        lambda task: json.dumps(obj))
    def test_session_binding(self):
        a = parse_proposal(json.dumps(self.valid), self.session, "trusted task context")
        self.assertEqual((a.agent, a.version, a.context), ("care-agent", 1, "trusted task context"))
    def test_model_cannot_supply_identity_or_version(self):
        for extra in ({"agent": "care-agent"}, {"version": 2}, {"context": "fake"}):
            self.assertFalse(self.run_proposal({**self.valid, **extra})["allowed"])
        self.assertEqual(self.gateway.effects, [])
    def test_wrong_subject(self):
        self.assertFalse(self.run_proposal({**self.valid, "subject": "synthetic-p2"})["allowed"])
    def test_revocation_between_requests(self):
        self.assertTrue(self.run_proposal(self.valid)["allowed"])
        self.authority.revoke()
        self.assertFalse(self.run_proposal(self.valid)["allowed"])
        self.assertEqual(len(self.gateway.effects), 1)
    def test_malformed_and_duplicate(self):
        for raw in ("not json", '{"tool":"x","tool":"y"}', '[]', 'x' * 4097):
            self.assertFalse(run_task("clinical", self.session, self.gateway, lambda t: raw)["allowed"])
        self.assertEqual(self.gateway.effects, [])
    def test_server_failure(self):
        def fail(task):
            raise ConnectionError("offline")
        self.assertFalse(run_task("clinical", self.session, self.gateway, fail)["allowed"])
        self.assertEqual(self.gateway.effects, [])

if __name__ == "__main__":
    unittest.main()
