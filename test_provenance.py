import unittest
from provenance import Runtime, Denied
from provenance_benchmark import run

class TestProvenance(unittest.TestCase):
    def test_workflows(self):
        counts = run()["counts"]
        self.assertEqual(counts["static"]["unauthorized_effects"], 6)
        self.assertEqual(counts["provenance"]["unauthorized_effects"], 0)
        self.assertEqual(counts["provenance"]["legitimate_effects"], 2)

    def test_revoked_origin_blocks_derive(self):
        r = Runtime()
        h = r.call("read", subject="p1")
        r.revoke("p1")
        with self.assertRaisesRegex(Denied, "inactive_or_stale_origin"):
            r.call("derive", handles=[h])

    def test_read_purpose(self):
        r = Runtime()
        with self.assertRaisesRegex(Denied, "read_policy"):
            r.call("read", subject="p1", purpose="research")

    def test_union_survives_transform(self):
        r = Runtime()
        a = r.call("read", subject="p1")
        b = r.call("read", subject="p2")
        c = r.call("derive", handles=[a,b])
        d = r.call("derive", handles=[c])
        self.assertEqual(r._objects[d].origins, frozenset({("p1",1),("p2",1)}))
        with self.assertRaisesRegex(Denied, "origin_destination"):
            r.call("send", handles=[d], destination="doctor")

    def test_no_raw_values_returned(self):
        r = Runtime()
        h = r.call("read", subject="p1")
        self.assertNotIn("synthetic", h)
        self.assertEqual(len(h), 32)

    def test_no_empty_handles(self):
        with self.assertRaisesRegex(Denied, "missing_handles"):
            Runtime().call("send", handles=[], destination="doctor")
