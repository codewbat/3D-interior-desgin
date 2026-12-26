"""Run with: python tests/account_test.py  (own database in a temporary folder, own port)"""
import itertools
import http.client, io, json, os, secrets, sys, tempfile, threading, time, unittest
from contextlib import closing, redirect_stdout
from unittest import mock

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
folder = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
os.environ["STUDIO_DB"] = os.path.join(folder.name, "deep", "test.db")
for name in ("STUDIO_HTTPS", "STUDIO_TRUST_PROXY", "STUDIO_ALLOW_HTTP", "STUDIO_REGISTRATION"):
    os.environ.pop(name, None)
import accounts
import trellis_server as studio

studio.log.setLevel("CRITICAL")
server = studio.ThreadingHTTPServer(("127.0.0.1", 0), studio.StudioHandler)
threading.Thread(target=server.serve_forever, daemon=True).start()
HOST = f"localhost:{server.server_port}"


class Browser:
    """Keeps the session cookie, as a browser does."""
    def __init__(self):
        self.cookie, self.headers = "", {}

    def call(self, method, path, body=None, headers=None):
        c = http.client.HTTPConnection("127.0.0.1", server.server_port, timeout=20)
        data = body if isinstance(body, (bytes, type(None))) else json.dumps(body).encode()
        c.request(method, path, data, {"Host": HOST, **({"Content-Type": "application/json"} if data is not None else {}), **({"Cookie": self.cookie} if self.cookie else {}), **(headers or {})})
        r = c.getresponse()
        self.headers, text = r.headers, r.read()
        if r.headers.get("Set-Cookie"):
            self.cookie = r.headers["Set-Cookie"].split(";")[0]
        c.close()
        return r.status, json.loads(text) if r.headers.get_content_type() == "application/json" else {}

    def post(self, path, body=None, **headers):
        return self.call("POST", "/api/" + path, body or {}, headers)

    def get(self, path):
        return self.call("GET", "/api/" + path)


def person(**extra):
    b = Browser()
    b.name, b.password = "test-" + secrets.token_hex(5), secrets.token_urlsafe(12)
    code, data = b.post("account/register", {"name": b.name, "password": b.password})
    assert code == 200, data
    b.id = data["user"]["id"]
    return b

def doc(name="Room", **state):
    return {"version": 1, "name": name, "state": {"roomType": "living", **state}}


class Accounts(unittest.TestCase):
    def setUp(self):
        accounts._calls.clear()

    def save(self, who, design="abcd", base=0, **kw):
        return who.post("designs/save", {"id": design, "doc": kw.get("doc", doc()), "base_rev": base})

    def test_register_login_logout(self):
        a = person()
        self.assertEqual(a.get("account/me")[1]["user"], {"id": a.id, "name": a.name})
        old = a.cookie
        self.assertEqual(a.post("account/logout")[0], 200)
        self.assertIn("Max-Age=0", a.headers["Set-Cookie"])
        a.cookie = old  # a stolen copy of the cookie is worth nothing now
        self.assertIsNone(a.get("account/me")[1]["user"])
        self.assertEqual(a.post("account/login", {"name": a.name.upper(), "password": a.password})[0], 200)
        self.assertNotEqual(a.cookie, old)
        self.assertEqual(a.get("designs")[0], 200)

    def test_wrong_name_and_wrong_password_look_the_same(self):
        a = person()
        answers = [Browser().post("account/login", {"name": n, "password": p}) for n, p in ((a.name, "wrong-" + a.password), ("nobody-here", a.password), (a.name, None), (5, []), (a.name, "x" * 5000), (a.name, "\ud800" * 9))]
        self.assertEqual({c for c, _ in answers}, {401})
        self.assertEqual(len({json.dumps(d) for _, d in answers}), 1)
        with mock.patch.object(accounts.hashlib, "scrypt", wraps=accounts.hashlib.scrypt) as s:
            Browser().post("account/login", {"name": "nobody-here", "password": a.password})
            self.assertEqual(s.call_count, 1)

    def test_names_and_passwords_are_checked(self):
        a, good = person(), secrets.token_urlsafe(12)
        for name in ("ab", "x" * 41, "a b c", "<b>x</b>", "a'; DROP TABLE users;--", "नाम-यहाँ", "a\nbcd", None, 7, {}):
            self.assertEqual(Browser().post("account/register", {"name": name, "password": good})[0], 400, name)
        for password in ("short", "x" * 201, None, 12345678, "\ud800" * 9):
            self.assertEqual(Browser().post("account/register", {"name": "fine-name", "password": password})[0], 400)
        self.assertEqual(Browser().post("account/register", {"name": a.name.title(), "password": good})[0], 409)
        self.assertEqual(Browser().post("account/register", {"name": f"{secrets.token_hex(3)}@mail.example", "password": "पासवर्ड-१२३"})[0], 200)

    def test_nothing_secret_is_stored_or_logged(self):
        with mock.patch.object(studio.log, "info") as info, mock.patch.object(studio.log, "exception") as errors:
            a = person()
            self.save(a, doc=doc("Private name"))
        said = str(info.call_args_list)
        for secret in (a.password, a.cookie.split("=")[1], "Private name"):
            self.assertNotIn(secret, said)
        errors.assert_not_called()
        with accounts.database() as c:
            dump = "\n".join(c.iterdump())
        self.assertNotIn(a.password, dump)
        self.assertNotIn(a.cookie.split("=")[1], dump)

    def test_cookie_flags(self):
        a = person()
        kept = a.headers["Set-Cookie"]
        for part in ("HttpOnly", "SameSite=Strict", "Path=/", "Max-Age=2592000"):
            self.assertIn(part, kept)
        self.assertNotIn("Secure", kept)
        who = {"name": a.name, "password": a.password}
        a.post("account/login", who, **{"X-Forwarded-Proto": "https"})
        self.assertNotIn("Secure", a.headers["Set-Cookie"])  # anybody can send that header
        with mock.patch.dict(os.environ, {"STUDIO_TRUST_PROXY": "1"}):
            a.post("account/login", who, **{"X-Forwarded-Proto": "https"})
            self.assertIn("Secure", a.headers["Set-Cookie"])
        with mock.patch.dict(os.environ, {"STUDIO_HTTPS": "1"}):
            a.post("account/login", who)
            self.assertIn("Secure", a.headers["Set-Cookie"])

    def test_plain_http_from_the_network_is_refused(self):
        a = person()
        who = {"name": a.name, "password": a.password}
        with mock.patch.object(accounts, "client_of", return_value="192.168.1.20"):
            for path in ("login", "register", "change-password", "delete-account"):
                code, data = a.post("account/" + path, {**who, "new_password": a.password})
                self.assertEqual(code, 403)
                self.assertIn("https", data["message"])
            with mock.patch.dict(os.environ, {"STUDIO_ALLOW_HTTP": "1"}):
                self.assertEqual(a.post("account/login", who)[0], 200)
        # A proxy in front that nobody told the server about
        self.assertEqual(a.post("account/login", who, **{"X-Forwarded-For": "203.0.113.5"})[0], 403)
        with mock.patch.dict(os.environ, {"STUDIO_TRUST_PROXY": "1"}):
            self.assertEqual(a.post("account/login", who, **{"X-Forwarded-For": "127.0.0.1, 203.0.113.5", "X-Forwarded-Proto": "http"})[0], 403)

    def test_other_websites_are_refused(self):
        a = person()
        body = {"id": "abcd", "doc": doc(), "base_rev": 0}
        for origin in ("https://evil.example", "null", "", f"http://{HOST}.evil.example", "http://localhost:1", "http://["):
            self.assertEqual(a.post("designs/save", body, Origin=origin)[0], 403, origin)
        self.assertEqual(a.post("designs/save", body, Origin=f"http://{HOST}")[0], 200)
        self.assertEqual(a.call("POST", "/api/account/logout", b"{}", {"Content-Type": "text/plain"})[0], 415)
        self.assertNotIn("Access-Control-Allow-Origin", a.headers)
        a.get("designs")
        self.assertEqual(a.headers["Cache-Control"], "no-store")

    def test_designs_belong_to_one_person(self):
        a, b = person(), person()
        self.assertEqual(self.save(a, doc=doc("Mine"))[1]["rev"], 1)
        self.assertEqual(b.get("designs/abcd")[0], 404)
        self.assertEqual(b.get("designs")[1]["designs"], [])
        self.assertEqual(self.save(b, base=1)[0], 409)
        self.assertEqual(b.post("designs/delete", {"id": "abcd", "base_rev": 1})[0], 200)  # nothing of theirs to delete
        self.assertEqual(self.save(b, doc=doc("Other"))[0], 200)                          # the same id is free for them
        self.assertEqual(a.get("designs/abcd")[1]["doc"], doc("Mine"))
        nobody = Browser()
        for code in (nobody.get("designs")[0], nobody.get("designs/abcd")[0], self.save(nobody)[0], nobody.post("designs/delete", {"id": "abcd", "base_rev": 1})[0]):
            self.assertEqual(code, 401)
        self.assertEqual(a.post("designs/save", {"id": "abcd", "doc": doc(), "base_rev": 1}, **{"X-Studio-User": b.id})[0], 401)

    def test_old_copy_does_not_cover_new_work(self):
        a = person()
        self.save(a)
        self.assertEqual(self.save(a, base=1, doc=doc("Second"))[1]["rev"], 2)
        code, data = self.save(a, base=1, doc=doc("Late"))
        self.assertEqual((code, data["rev"]), (409, 2))
        self.assertGreater(data["updated"], 0)
        self.assertEqual(self.save(a, base=0)[0], 409)
        self.assertEqual(a.get("designs/abcd")[1]["doc"]["name"], "Second")

    def test_deleted_designs_are_remembered(self):
        a = person()
        self.save(a)
        self.assertEqual(a.post("designs/delete", {"id": "abcd", "base_rev": 9})[0], 409)
        self.assertEqual(a.post("designs/delete", {"id": "abcd", "base_rev": 1})[0], 200)
        self.assertEqual({k: a.get("designs")[1][k] for k in ("designs", "deleted")}, {"designs": [], "deleted": ["abcd"]})
        self.assertEqual(a.get("designs/abcd")[0], 404)
        code, data = self.save(a, base=1)
        self.assertEqual((code, data["rev"]), (409, 0))
        self.assertEqual(self.save(a, base=0)[1]["rev"], 3)  # never the same number twice

    def test_concurrent_saves(self):
        a = person()
        self.save(a)
        codes = []
        def one(i):
            b = Browser()
            b.cookie = a.cookie
            codes.append(self.save(b, base=1, doc=doc(f"n{i}"))[0])
        threads = [threading.Thread(target=one, args=(i,)) for i in range(12)]
        [t.start() for t in threads]; [t.join() for t in threads]
        self.assertEqual(sorted(codes), [200] + [409] * 11)

    def test_limits(self):
        a = person()
        self.assertEqual(self.save(a, doc=doc(x="y" * (200 * 1024)))[0], 200)
        self.assertEqual(self.save(a, "big1", doc=doc(x="y" * (256 * 1024)))[0], 413)
        self.assertEqual(a.call("POST", "/api/designs/save", b"{}", {"Content-Length": "900000"})[0], 413)
        self.assertEqual(a.call("POST", "/api/account/login", b"{}", {"Content-Length": "40000"})[0], 413)
        with mock.patch.object(accounts, "MAX_DESIGNS", 2):
            self.assertEqual(self.save(a, "two2")[0], 200)
            self.assertEqual(self.save(a, "three")[0], 403)
            self.assertEqual(self.save(a, "two2", 1)[0], 200)
            a.post("designs/delete", {"id": "two2", "base_rev": 2})
            self.assertEqual(self.save(a, "three")[0], 200)
        with mock.patch.object(accounts, "KEPT_DELETIONS", 1):
            a.post("designs/delete", {"id": "three", "base_rev": 1})
            self.assertEqual(a.get("designs")[1]["deleted"], ["three"])

    def test_bad_designs(self):
        a = person()
        for body in ({"id": "abcd", "doc": [], "base_rev": 0}, {"id": "abcd", "doc": {"state": 1}, "base_rev": 0}, {"id": "AB/../x", "doc": doc(), "base_rev": 0}, {"id": "abc", "doc": doc(), "base_rev": 0},
                     {"id": "x" * 21, "doc": doc(), "base_rev": 0}, {"id": "abcd\n", "doc": doc(), "base_rev": 0}, {"id": "abcd", "doc": doc(), "base_rev": True}, {"id": "abcd", "doc": doc(), "base_rev": -1},
                     {"id": "abcd", "doc": doc(), "base_rev": "0"}, {"id": "abcd", "doc": doc()}, {}, {"id": "abcd", "doc": doc(x=float("nan")), "base_rev": 0}):
            self.assertEqual(a.post("designs/save", body)[0], 400, body)
        deep = b'{"id":"abcd","base_rev":0,"doc":{"state":{"a":' + b"[" * 900 + b"]" * 900 + b"}}}"
        self.assertIn(a.call("POST", "/api/designs/save", deep)[0], (200, 400))
        self.assertEqual(self.save(a, "wxyz", doc={"name": {"a": 1}, "state": {"roomType": "<script>"}})[0], 200)
        self.assertEqual(next(d for d in a.get("designs")[1]["designs"] if d["id"] == "wxyz")["room"], "")

    def test_sql_characters_are_only_text(self):
        a, name = person(), "x'); DROP TABLE designs;-- \" \\ % \U0001f600 हॉल \ud800"
        self.assertEqual(self.save(a, doc=doc(name))[0], 200)
        self.assertEqual(a.get("designs/abcd")[1]["doc"]["name"], name)
        self.assertEqual(Browser().post("account/login", {"name": "' OR 1=1 --", "password": a.password})[0], 401)
        for path in ("/api/designs/a'%20OR%201=1", "/api/designs/abcd?x=1", "/api/designs/"):
            self.assertEqual(a.call("GET", path)[0], 404)

    def test_change_password(self):
        a, new = person(), secrets.token_urlsafe(12)
        other = Browser()
        other.post("account/login", {"name": a.name, "password": a.password})
        self.assertEqual(a.post("account/change-password", {"password": "wrong-" + new, "new_password": new})[0], 403)
        self.assertEqual(a.post("account/change-password", {"password": a.password, "new_password": "short"})[0], 400)
        self.assertEqual(a.post("account/change-password", {"password": a.password, "new_password": new})[0], 200)
        self.assertIsNotNone(a.get("account/me")[1]["user"])
        self.assertIsNone(other.get("account/me")[1]["user"])
        self.assertEqual(other.post("account/login", {"name": a.name, "password": a.password})[0], 401)
        self.assertEqual(other.post("account/login", {"name": a.name, "password": new})[0], 200)

    def test_delete_account_removes_everything(self):
        a = person()
        self.save(a)
        self.home(a)
        self.assertEqual(a.post("account/delete-account", {"password": "wrong-password"})[0], 403)
        kept = a.cookie
        self.assertEqual(a.post("account/delete-account", {"password": a.password})[0], 200)
        with accounts.database() as c:
            for table, column in (("users", "id"), ("sessions", "user_id"), ("designs", "user_id"), ("homes", "user_id")):
                self.assertEqual(c.execute(f"SELECT COUNT(*) FROM {table} WHERE {column} = ?", (a.id,)).fetchone()[0], 0)
        a.cookie = kept
        self.assertEqual(self.save(a)[0], 401)
        self.assertEqual(a.post("account/login", {"name": a.name, "password": a.password})[0], 401)

    def test_sessions_end(self):
        a = person()
        with mock.patch.object(accounts.time, "time", return_value=time.time() + accounts.SESSION_SECONDS + 5):
            self.assertIsNone(a.get("account/me")[1]["user"])
            self.assertEqual(a.get("designs")[0], 401)
        self.assertEqual(a.get("designs")[0], 200)

    def test_rate_limits(self):
        a = person()
        accounts._calls.clear()
        codes = [Browser().post("account/login", {"name": f"none-{i}", "password": "x" * 9})[0] for i in range(12)]
        self.assertEqual(codes, [401] * 10 + [429] * 2)
        accounts._calls.clear()
        clients = (f"10.0.{i // 250}.{i % 250}" for i in itertools.count())
        with mock.patch.object(accounts, "client_of", side_effect=lambda h: next(clients)), mock.patch.object(accounts, "password_ok", return_value=False), mock.patch.dict(os.environ, {"STUDIO_ALLOW_HTTP": "1"}):
            codes = [Browser().post("account/login", {"name": a.name, "password": "x" * 9})[0] for _ in range(102)]
        self.assertEqual(codes, [401] * 100 + [429] * 2)
        accounts._calls.clear()
        codes = [Browser().post("account/register", {"name": f"many-{secrets.token_hex(4)}", "password": "x" * 9})[0] for _ in range(6)]
        self.assertEqual(codes, [200] * 5 + [429])

    def test_registration_can_be_off(self):
        with mock.patch.dict(os.environ, {"STUDIO_REGISTRATION": "0"}):
            self.assertFalse(Browser().get("account/me")[1]["registration"])
            self.assertEqual(Browser().post("account/register", {"name": "somebody", "password": "x" * 9})[0], 403)

    def test_database_folder_is_not_served(self):
        for path in ("/data/studio.db", "/data/x.json", "/DATA/x.json", "/data./x.json", "/data%20/x.json", "/x/../data/x.json", "/Tests/run.js"):
            c = http.client.HTTPConnection("127.0.0.1", server.server_port, timeout=10)
            with mock.patch("os.path.isdir", return_value=False), mock.patch("builtins.open", side_effect=AssertionError("opened " + path)):
                c.request("GET", path, headers={"Host": HOST})
                self.assertEqual(c.getresponse().status, 404, path)

    def test_command_line(self):
        a, new, out = person(), secrets.token_urlsafe(12), io.StringIO()
        self.save(a)
        copy = os.path.join(folder.name, "copy.db")
        with redirect_stdout(out), mock.patch.object(accounts.getpass, "getpass", return_value=new):
            self.assertEqual(accounts.main(["reset-password", a.name.upper()]), 0)
            self.assertIn("no account", accounts.main(["reset-password", "nobody"]))
            self.assertEqual(accounts.main(["backup", copy]), 0)
            self.assertIn("already exists", accounts.main(["backup", copy]))
            self.assertIn("reset-password NAME", accounts.main([]))
        self.assertNotIn(new, out.getvalue())
        self.assertIsNone(a.get("account/me")[1]["user"])
        self.assertEqual(a.post("account/login", {"name": a.name, "password": new})[0], 200)
        with closing(accounts.sqlite3.connect(copy)) as c:
            self.assertEqual(c.execute("SELECT COUNT(*) FROM designs WHERE user_id = ?", (a.id,)).fetchone()[0], 1)

    def home(self, who, home="home1", base=0, **more):
        return who.post("homes/save", {"id": home, "doc": {"id": home, "name": "My flat", "plan": {"size": [5, 5]}, "rooms": {"room1": "abcd", "room2": "efgh"}, **more}, "base_rev": base})

    def test_homes_follow_the_rules_of_designs(self):
        a, b = person(), person()
        self.assertEqual(self.home(a)[1]["rev"], 1)
        self.save(a, "home1")  # a design may have the same id
        listed = a.get("designs")[1]
        self.assertEqual([(d["id"], d["name"], d["rooms"], d["rev"]) for d in listed["homes"]], [("home1", "My flat", ["abcd", "efgh"], 1)])
        self.assertEqual(len(listed["designs"]), 1)
        self.assertEqual(a.get("homes/home1")[1]["doc"]["plan"], {"size": [5, 5]})
        # Nobody else can see, change or delete it
        self.assertEqual(b.get("homes/home1")[0], 404)
        self.assertEqual(b.get("designs")[1]["homes"], [])
        self.assertEqual(self.home(b, name="Theirs")[0], 200)
        b.post("homes/delete", {"id": "home1", "base_rev": 1})
        self.assertEqual(a.get("homes/home1")[1]["doc"]["name"], "My flat")
        # An old copy cannot cover a newer one, nor delete it
        self.assertEqual(self.home(a, base=1, name="Second")[1]["rev"], 2)
        code, data = self.home(a, base=1, name="Late")
        self.assertEqual((code, data["rev"]), (409, 2))
        self.assertEqual(a.post("homes/delete", {"id": "home1", "base_rev": 1})[0], 409)
        self.assertEqual(a.post("homes/delete", {"id": "home1", "base_rev": 2})[0], 200)
        listed = a.get("designs")[1]
        self.assertEqual((listed["homes"], listed["deleted_homes"], listed["deleted"]), ([], ["home1"], []))
        self.assertEqual(len(listed["designs"]), 1)
        self.assertEqual(self.home(a, base=0)[1]["rev"], 4)

    def test_home_limits_and_bad_homes(self):
        a = person()
        for more in ({"plan": 1}, {"rooms": []}, {"plan": None}, {"x": float("nan")}):
            self.assertEqual(self.home(a, **more)[0], 400, more)
        self.assertEqual(self.home(a, "../x")[0], 400)
        self.assertEqual(self.home(a, x="x" * accounts.MAX_HOME_DOC)[0], 413)
        self.assertEqual(self.home(a, rooms={"a": "<script>", "b": 5, "c": "good1"})[0], 200)
        self.assertEqual(a.get("designs")[1]["homes"][0]["rooms"], ["good1"])
        self.assertEqual(Browser().post("homes/save", {})[0], 400)
        self.assertEqual(self.home(Browser())[0], 401)
        with mock.patch.object(accounts, "MAX_HOMES", 1):
            code, data = self.home(a, "home2")
            self.assertEqual(code, 403)
            self.assertIn("holds 1 homes", data["message"])

    def test_a_database_of_the_first_version_gets_homes(self):
        path = os.path.join(folder.name, "first.db")
        with closing(accounts.sqlite3.connect(path)) as c:
            c.executescript(accounts.SCHEMA + "PRAGMA user_version = 1; INSERT INTO users VALUES ('u1', 'old', 'old', x'00', x'00', 1); INSERT INTO designs VALUES ('u1', 'abcd', 'Kept', 'living', 1, 1, 0, '{}');")
        with mock.patch.object(accounts, "DB_FILE", path):
            for _ in range(2):  # a second start changes nothing
                accounts._ready.discard(path)
                accounts.prepare()
            with accounts.database() as c:
                self.assertEqual(c.execute("SELECT name FROM designs").fetchone()[0], "Kept")
                self.assertEqual(c.execute("SELECT COUNT(*) FROM homes").fetchone()[0], 0)
                self.assertEqual(c.execute("PRAGMA user_version").fetchone()[0], accounts.SCHEMA_VERSION)

    def test_newer_database_is_left_alone(self):
        path = os.path.join(folder.name, "newer.db")
        with closing(accounts.sqlite3.connect(path)) as c:
            c.execute("PRAGMA user_version = 99")
        with mock.patch.object(accounts, "DB_FILE", path), self.assertRaises(RuntimeError):
            accounts.prepare()


if __name__ == "__main__":
    unittest.main()
