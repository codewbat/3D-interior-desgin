"""Run with: python tests/server_test.py  (starts its own server on a free port)"""
import http.client, json, os, sys, tempfile, threading, unittest
from unittest import mock

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import trellis_server as studio

studio.GROQ_API_KEY = ""
studio.log.setLevel("CRITICAL")
server = studio.ThreadingHTTPServer(("127.0.0.1", 0), studio.StudioHandler)
threading.Thread(target=server.serve_forever, daemon=True).start()


def call(method, path, body=None, headers=None, host="localhost"):
    c = http.client.HTTPConnection("127.0.0.1", server.server_port, timeout=10)
    data = body if isinstance(body, (bytes, type(None))) else json.dumps(body).encode()
    c.request(method, path, data, {"Host": host, **({"Content-Type": "application/json"} if data is not None else {}), **(headers or {})})
    r = c.getresponse()
    return r.status, dict(r.getheaders()), r.read()


class Server(unittest.TestCase):
    def setUp(self):
        studio._calls.clear()
        studio._answers.clear()

    def test_pages_and_security_headers(self):
        status, headers, _ = call("GET", "/")
        self.assertEqual(status, 200)
        for name in studio.SECURITY_HEADERS:
            self.assertIn(name, headers)
        self.assertEqual(call("GET", "/api/health")[0], 200)

    def test_private_files_are_not_served(self):
        for path in ("/.env", "/.env.example", "/.git/config", "/trellis_server.py", "/tests/run.js", "/../.env", "/%2e%2e/.env", "/%2eenv", "/assets/"):
            self.assertIn(call("GET", path)[0], (400, 404), path)

    def test_unknown_host_is_refused(self):
        self.assertEqual(call("GET", "/", host="evil.example")[0], 421)
        self.assertEqual(call("POST", "/api/extract-prompt", {"prompt": "x"}, host="evil.example")[0], 421)

    def test_bad_requests_get_a_clear_answer(self):
        path = "/api/extract-prompt"
        self.assertEqual(call("POST", path, b"{not json")[0], 400)
        self.assertEqual(call("POST", path, [1])[0], 400)
        self.assertEqual(call("POST", path, {"prompt": 5})[0], 400)
        self.assertEqual(call("POST", path, {"prompt": "x" * 2000})[0], 400)
        self.assertEqual(call("POST", path, b"{" + b"[" * 30000)[0], 400)
        self.assertEqual(call("POST", path, b"{}", {"Content-Type": "text/plain"})[0], 415)
        self.assertEqual(call("POST", path, b"{}", {"Content-Length": "999999999"})[0], 413)
        self.assertEqual(call("POST", path, b"{}", {"Content-Length": "-5"})[0], 413)
        self.assertEqual(call("POST", "/api/ai-tradeoffs", {})[0], 404)

    def test_rate_limit(self):
        codes = [call("POST", "/api/extract-prompt", {"prompt": "dark floor"})[0] for _ in range(22)]
        self.assertEqual(codes, [200] * 20 + [429] * 2)

    def test_key_must_look_like_a_key(self):
        with mock.patch.object(studio, "save_env_var") as save:
            self.assertEqual(call("POST", "/api/save-groq-key", {"groq_api_key": "abc\nHF_TOKEN=x"})[0], 400)
            save.assert_not_called()
            with mock.patch.object(studio, "HOST", "0.0.0.0"):
                self.assertEqual(call("POST", "/api/save-groq-key", {"groq_api_key": "k" * 40})[0], 403)
            save.assert_not_called()

    def test_model_answers_are_checked(self):
        raw = {"curtain_color": "#112233", "tablecloth_color": "red;}<script>", "floor_style": "lava", "tables_count": 9999,
               "table_radius": "nan", "chairs_per_table": True, "stage_width": float("inf"), "tables_positions": [1], "__proto__": {}}
        self.assertEqual(studio.clean_edits(raw), {"curtain_color": "#112233", "curtain_color_int": 0x112233, "tables_count": 60})
        self.assertEqual(studio.clean_edits("text"), {})

    def test_same_request_asks_the_model_once(self):
        with mock.patch.object(studio, "GROQ_API_KEY", "k"), mock.patch.dict(sys.modules, {"groq": mock.MagicMock()}) as m:
            create = m["groq"].Groq.return_value.chat.completions.create
            create.return_value.choices[0].message.content = 'Sure: {"scene_edits": {"tables_count": 12}}'
            for text in ("Make it cosy", "make  it COSY"):
                r = json.loads(call("POST", "/api/extract-prompt", {"prompt": text})[2])["data"]
                self.assertEqual(r["scene_edits"], {"tables_count": 12})
            self.assertEqual(create.call_count, 1)
            self.assertGreaterEqual(create.call_args[1]["max_completion_tokens"], 1000)  # room for the model to think first

    def test_model_failure_falls_back_to_rules(self):
        with mock.patch.object(studio, "GROQ_API_KEY", "k"), mock.patch.object(studio, "ask_model", side_effect=TimeoutError):
            r = json.loads(call("POST", "/api/extract-prompt", {"prompt": "dark floor"})[2])["data"]
            self.assertFalse(r["groq_powered"])

    def test_3d_job_cannot_choose_a_path_and_fails_honestly(self):
        with mock.patch.object(studio, "make_model", return_value="/assets/models/a.glb") as make:
            call("POST", "/api/generate-3d", {"prompt": "chair", "asset_type": "../../x"})
            self.assertEqual(make.call_args[0][1], "chair")
        with mock.patch.object(studio, "make_model", side_effect=RuntimeError("secret detail")):
            status, _, body = call("POST", "/api/generate-3d", {"prompt": "chair"})
            self.assertEqual(status, 502)
            self.assertNotIn(b"secret", body)
        with studio._one_job:
            self.assertEqual(call("POST", "/api/generate-3d", {"prompt": "chair"})[0], 429)


if __name__ == "__main__":
    unittest.main()
