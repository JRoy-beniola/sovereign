import json
import unittest
from unittest.mock import patch, MagicMock
from agent_adapter import ollama_proposal

class TestInferenceProfile(unittest.TestCase):
    @patch("agent_adapter.urllib.request.urlopen")
    def test_bounded(self, urlopen):
        response = MagicMock()
        response.read.return_value = b'{"message":{"content":"{}"}}'
        urlopen.return_value.__enter__.return_value = response
        self.assertEqual(ollama_proposal("test", "qwen3.5:9b", "bounded"), "{}")
        req = urlopen.call_args.args[0]
        body = json.loads(req.data)
        self.assertTrue(req.full_url.endswith("/api/chat"))
        self.assertIs(body["think"], False)
        self.assertEqual(body["options"]["num_ctx"], 2048)
        self.assertEqual(body["options"]["num_predict"], 128)
        self.assertEqual(urlopen.call_args.kwargs["timeout"], 60)
