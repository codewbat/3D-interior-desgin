"""Run with: python tests/crm_test.py  (own database in a temporary folder, own port)"""
import http.client, io, json, os, secrets, sys, tempfile, threading, unittest
from contextlib import redirect_stdout
from datetime import date, timedelta
from unittest import mock

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
folder = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
for name in ("STUDIO_HTTPS", "STUDIO_TRUST_PROXY", "STUDIO_ALLOW_HTTP", "STUDIO_REGISTRATION", "ALLOWED_HOSTS"):
    os.environ.pop(name, None)
os.environ["STUDIO_DB"] = os.path.join(folder.name, "test.db")
import accounts, crm
import trellis_server as studio

studio.log.setLevel("CRITICAL")
server = studio.ThreadingHTTPServer(("127.0.0.1", 0), studio.StudioHandler)
threading.Thread(target=server.serve_forever, daemon=True).start()
HOST = f"localhost:{server.server_port}"
soon = lambda n: (date.fromisoformat(crm.today()) + timedelta(days=n)).isoformat()


class Browser:
    def __init__(self):
        self.cookie = ""

    def call(self, method, path, body=None, headers=None):
        c = http.client.HTTPConnection("127.0.0.1", server.server_port, timeout=20)
        data = body if isinstance(body, (bytes, type(None))) else json.dumps(body).encode()
        c.request(method, path, data, {"Host": HOST, **({"Content-Type": "application/json"} if data is not None else {}), **({"Cookie": self.cookie} if self.cookie else {}), **(headers or {})})
        r = c.getresponse()
        text = r.read()
        if r.headers.get("Set-Cookie"):
            self.cookie = r.headers["Set-Cookie"].split(";")[0]
        c.close()
        return r.status, json.loads(text) if r.headers.get_content_type() == "application/json" else {}

    def post(self, path, body=None, **headers):
        return self.call("POST", "/api/" + path, body or {}, headers)

    def admin(self, path, **body):
        """Must work; answers with the data."""
        code, data = self.post("admin/" + path, body)
        assert code == 200, (path, code, data)
        return data

    def refused(self, path, **body):
        return self.post("admin/" + path, body)[0]

    def save(self, kind, row=None, **fields):
        return self.admin("save", kind=kind, fields=fields, **({"id": row["id"], "rev": row["rev"]} if row else {}))["row"]


def person():
    b = Browser()
    b.name, b.password = "test-" + secrets.token_hex(5), secrets.token_urlsafe(12)
    code, data = b.post("account/register", {"name": b.name, "password": b.password})
    assert code == 200, data
    b.id = data["user"]["id"]
    return b

def design(**state):
    return {"version": 1, "name": "Hall", "state": {"roomType": "hall", **state}}

ASK = {"name": "Visitor One", "phone": "+91 98765 43210", "consent": True, "consent_text": "Yes, contact me"}
PICTURE = "data:image/jpeg;base64,/9j/4AAQSkZJRg=="


class Company(unittest.TestCase):
    """Each test starts with an empty company: an owner, a manager and one of the staff."""
    @classmethod
    def setUpClass(cls):
        accounts._calls.clear()
        cls.owner, cls.manager, cls.staff, cls.stranger = (person() for _ in range(4))

    def setUp(self):
        accounts._calls.clear()
        studio._calls.clear()
        with crm.data_base(write=True) as c:
            for t in ("meta", "staff", "prices", "price_log", "designs", *reversed(crm.KINDS)):
                c.execute(f"DELETE FROM crm_{t}")
        self.owner.admin("setup", name="Test Events")
        for who, role in ((self.manager, "manager"), (self.staff, "staff")):
            self.owner.admin("staff/save", name=who.name, role=role)

    def test_every_admin_route_asks_for_the_role(self):
        for path in crm.POST:
            if path.startswith("/api/admin/") and path not in ("/api/admin/me", "/api/admin/setup"):
                self.assertEqual(Browser().call("POST", path, {})[0], 401, path)
                self.assertEqual(self.stranger.call("POST", path, {})[0], 403, path)
        self.assertEqual(Browser().post("admin/me")[1], {"status": "success", "user": None})
        me = self.stranger.admin("me")
        self.assertIsNone(me["role"])
        self.assertFalse(me["setup"])
        self.assertNotIn("company", me)
        self.assertNotIn("staff", me)
        self.assertEqual(self.owner.call("GET", "/api/admin/dashboard")[0], 404)

    def test_only_a_person_at_the_server_can_set_up_an_empty_company(self):
        with crm.data_base(write=True) as c:
            c.execute("DELETE FROM crm_staff")
        s = self.stranger
        for headers in ({"X-Forwarded-For": "1.2.3.4"}, {"X-Real-IP": "1.2.3.4"}, {"Forwarded": "for=1.2.3.4"}, {"Via": "1.1 proxy"},
                        {"X-Forwarded-Server": "a"}, {"X-Forwarded-Port": "443"}, {"CF-Connecting-IP": "1.2.3.4"}, {"X-Client-IP": "1.2.3.4"}, {"True-Client-IP": "1.2.3.4"}):
            self.assertEqual(s.call("POST", "/api/admin/setup", {"name": "X"}, headers)[0], 403, headers)
        for name, value in (("STUDIO_TRUST_PROXY", "1"), ("STUDIO_HTTPS", "1"), ("ALLOWED_HOSTS", "shop.example")):
            with mock.patch.dict(os.environ, {name: value}):
                self.assertEqual(s.refused("setup", name="X"), 403, name)
        with mock.patch.object(accounts, "loopback", side_effect=lambda a: False), mock.patch.dict(os.environ, {"STUDIO_ALLOW_HTTP": "1"}):
            self.assertEqual(s.refused("setup", name="X"), 403)
        self.assertEqual(Browser().post("admin/setup", {"name": "X"})[0], 401)
        self.assertTrue(s.admin("me")["setup"])
        s.admin("setup", name="X")
        self.assertEqual(s.admin("me")["role"], "owner")
        self.assertEqual(self.owner.refused("setup", name="Y"), 409)

    def test_nobody_raises_their_own_role_and_the_last_owner_stays(self):
        for who in (self.staff, self.manager):
            self.assertEqual(who.refused("staff/save", name=who.name, role="owner"), 403)
            self.assertEqual(who.refused("staff/remove", id=self.owner.id), 403)
            self.assertEqual(who.refused("company", fields={"name": "Mine"}), 403)
            self.assertEqual(who.refused("export"), 403)
        self.assertEqual(self.owner.refused("staff/save", name=self.owner.name, role="staff"), 409)
        self.assertEqual(self.owner.refused("staff/remove", id=self.owner.id), 409)
        code, said = self.owner.post("account/delete-account", {"password": self.owner.password})
        self.assertEqual(code, 409)
        self.assertIn("only owner", said["message"])
        self.assertEqual(self.owner.refused("staff/save", name="nobody-here", role="staff"), 404)
        self.assertEqual(self.owner.refused("staff/save", name=self.staff.name, role="king"), 400)
        self.owner.admin("staff/save", name=self.manager.name, role="owner")
        self.owner.admin("staff/save", name=self.owner.name, role="staff")
        self.assertEqual(self.owner.refused("export"), 403)
        self.manager.admin("staff/remove", id=self.staff.id)
        self.assertEqual(self.staff.refused("dashboard"), 403)

    def test_an_account_that_is_not_the_last_owner_can_be_deleted(self):
        p = person()
        self.owner.admin("staff/save", name=p.name, role="staff")
        row = p.save("clients", name="Stays")
        self.assertEqual(p.post("account/delete-account", {"password": p.password})[0], 200)
        self.assertEqual(self.owner.admin("open", kind="clients", id=row["id"])["row"]["name"], "Stays")

    def test_requests_from_other_sites_are_refused(self):
        self.assertEqual(self.owner.call("POST", "/api/admin/dashboard", {}, {"Origin": "http://evil.example"})[0], 403)
        self.assertEqual(self.owner.call("POST", "/api/admin/dashboard", b"{}", {"Content-Type": "text/plain"})[0], 415)
        self.assertEqual(Browser().call("POST", "/api/enquiry", ASK, {"Origin": "http://evil.example"})[0], 403)
        self.assertEqual(self.owner.call("POST", "/api/admin/dashboard", {}, {"X-Studio-User": "somebody"})[0], 401)

    def test_staff_do_not_see_costs_and_cannot_write_money(self):
        client = self.staff.save("clients", name="Asha")
        event = self.staff.save("events", name="Wedding", client_id=client["id"])
        vendor = self.manager.save("vendors", name="Flowers", terms="secret-rate 40%")
        self.manager.save("bookings", event_id=event["id"], vendor_id=vendor["id"], agreed=98765, paid=4321)
        for answer in (self.staff.admin("open", kind="events", id=event["id"]), self.staff.admin("open", kind="vendors", id=vendor["id"]), self.staff.admin("list", kind="bookings"),
                       self.staff.admin("list", kind="vendors"), self.staff.admin("dashboard")):
            for secret in ("98765", "4321", "secret-rate", '"cost"', '"income"'):
                self.assertNotIn(secret, json.dumps(answer))
        self.assertEqual(self.staff.admin("list", kind="vendors", q="secret-rate")["total"], 0)
        self.assertEqual(self.manager.admin("open", kind="events", id=event["id"])["cost"], 98765)
        for kind, fields in (("vendors", {"name": "X"}), ("bookings", {"event_id": event["id"], "vendor_id": vendor["id"]}), ("instalments", {"event_id": event["id"], "title": "A", "amount": 1}),
                             ("receipts", {"event_id": event["id"], "amount": 1, "date": "2026-01-01"}), ("events", {"name": "Y", "client_id": client["id"], "value": 5})):
            self.assertEqual(self.staff.refused("save", kind=kind, fields=fields), 403, kind)
        for path, body in (("delete", {"kind": "clients", "id": client["id"]}), ("prices/save", {"changes": {"item.sofa_3": {"set": {"price_inr": 1}}}}), ("prices/undo", {"change": "x"}), ("prices/history", {})):
            self.assertEqual(self.staff.refused(path, **body), 403, path)

    def test_records_are_checked_saved_and_not_overwritten(self):
        row = self.staff.save("clients", name="  Asha\u202e  Rao ", phone="98765 43210", note="a\r\nb")
        self.assertEqual((row["name"], row["note"]), ("Asha Rao", "a\nb"))
        new = self.owner.save("clients", row, city="Pune")
        self.assertEqual((new["name"], new["city"], new["rev"]), ("Asha Rao", "Pune", 2))
        self.assertEqual(self.staff.refused("save", kind="clients", id=row["id"], rev=1, fields={"city": "Delhi"}), 409)
        for fields in ({}, {"name": ""}, {"name": "x" * 81}, {"name": 5}, {"name": "A", "phone": "call me"}, {"name": "A", "email": "a@b"}, {"name": "A", "id": "x"}, {"name": "A", "demo": 1}, {"name": "A", "rev": 9}):
            self.assertEqual(self.staff.refused("save", kind="clients", fields=fields), 400, fields)
        for fields in ({"event_date": "2026-02-30"}, {"event_date": "20260101"}, {"guests": -1}, {"guests": True}, {"guests": "5"}, {"stage": "won"}, {"stage": []}, {"client_id": "nobody"}, {"client_id": {}}, {"assigned": self.stranger.id}, {"number": 5}, {"consent": "yes"}):
            self.assertEqual(self.staff.refused("save", kind="enquiries", fields={"name": "A", **fields}), 400, fields)
        for kind in ("users", "crm_staff", "clients; DROP TABLE users", None, [], "quotes"):
            self.assertEqual(self.owner.refused("save", kind=kind, fields={"name": "x"}), 400, kind)
        self.assertEqual(self.owner.refused("open", kind="clients", id={"a": 1}), 404)
        self.assertEqual(self.owner.refused("list", kind="clients", page="x"), 400)
        self.assertEqual(self.owner.refused("list", kind="clients", filters={"name = '' OR 1": "1"}), 400)

    def test_values_of_a_wrong_kind_are_refused_and_not_a_crash(self):
        half = "\ud800"
        for path, body in (("open", {"kind": "clients", "id": half}), ("event", {"id": half}), ("quote/version", {"id": half}), ("prices/undo", {"change": half}), ("staff/remove", {"id": half}),
                           ("save", {"kind": "enquiries", "fields": {"name": "A", "client_id": half}}), ("staff/save", {"name": half, "role": "staff"}), ("staff/save", {"name": self.staff.name, "role": []}),
                           ("design", {"place": {}, "of": "x"}), ("design/save", {"place": [], "of": "x"})):
            self.assertEqual(self.owner.refused(path, **body), 400, (path, body))

    def test_search_and_pages(self):
        for i in range(30):
            self.staff.save("clients", name=f"Person {i:02d}", city="100%" if i == 3 else "Agra")
        first, last = self.staff.admin("list", kind="clients"), self.staff.admin("list", kind="clients", page=99)
        self.assertEqual((first["total"], first["pages"], len(first["rows"]), len(last["rows"]), last["page"]), (30, 2, 25, 5, 2))
        self.assertEqual(self.staff.admin("list", kind="clients", q="%")["total"], 1)
        self.assertEqual(self.staff.admin("list", kind="clients", q="' OR '1'='1")["total"], 0)

    def test_from_the_studio_to_the_event(self):
        visitor = Browser()
        code, said = visitor.post("enquiry", {**ASK, "event_type": "wedding", "event_date": soon(30), "guests": 200, "doc": {**design(), "budget": {"target": 5, "rates": {"phone": "111-secret"}}, "home": {"id": "x"}}, "picture": PICTURE, "seen_total": 5000})
        self.assertEqual((code, said), (200, {"status": "success"}))
        row = self.staff.admin("list", kind="enquiries")["rows"][0]
        self.assertEqual((row["source"], row["stage"], row["number"], row["guests"], row["seen_total"]), ("website", "new", 1, 200, 5000))
        self.assertIn("Yes, contact me", row["consent"])
        d = self.staff.admin("open", kind="enquiries", id=row["id"])
        self.assertEqual((d["design"]["rev"], d["row"]["picture"]), (1, PICTURE))
        doc = self.staff.admin("design", place="enquiry", of=row["id"])["doc"]
        self.assertEqual(doc["state"], {"roomType": "hall"})
        self.assertNotIn("secret", json.dumps(doc))
        self.assertNotIn("home", doc)
        q = self.staff.admin("quote/save", fields={"client_name": "Visitor One", "enquiry_id": row["id"]}, lines=[{"name": "Stage", "qty": 1, "rate": 1000, "gst": 18}])["row"]
        self.assertEqual((q["total"], q["picture"]), (1180, PICTURE))
        q = self.staff.admin("quote/status", id=q["id"], rev=q["rev"], to="sent")["row"]
        self.assertEqual(self.staff.admin("open", kind="enquiries", id=row["id"])["row"]["stage"], "quote")
        self.assertEqual(self.staff.refused("quote/status", id=q["id"], rev=q["rev"], to="accepted"), 403)
        self.manager.admin("quote/status", id=q["id"], rev=q["rev"], to="accepted")
        event = self.staff.admin("event", id=row["id"])
        self.assertTrue(self.staff.admin("event", id=row["id"])["existed"])
        e = self.manager.admin("open", kind="events", id=event["id"])
        self.assertEqual((e["money"]["total"], e["client"]["name"], e["functions"][0]["date"], e["functions"][0]["guests"], len(e["quotes"])), (1180, "Visitor One", soon(30), 200, 1))
        self.assertTrue(e["functions"][0]["design"], "the client's design goes along to the event")
        d = self.staff.admin("open", kind="enquiries", id=row["id"])
        self.assertEqual(d["row"]["stage"], "booked")
        self.assertEqual([n["text"] for n in d["notes"]][::-1], ["Stage: New to Quote sent", "Stage: Quote sent to Booked"])

    def test_the_public_form_says_no_when_it_must(self):
        send = lambda **v: Browser().post("enquiry", {**ASK, **v})
        for v in ({"consent": False}, {"consent": "yes"}, {"name": ""}, {"phone": ""}, {"phone": None}, {"phone": "<script>"}, {"doc": {"state": 5}}, {"doc": "x"}, {"guests": 1e99}, {"event_type": "raid"}):
            studio._calls.clear()
            self.assertEqual(send(**v)[0], 400, v)
        self.assertEqual(self.staff.admin("list", kind="enquiries")["total"], 0, "a refused design leaves no half enquiry")
        studio._calls.clear()
        self.assertEqual(send(website="http://spam")[0], 200)
        self.assertEqual(self.staff.admin("list", kind="enquiries")["total"], 0)
        self.assertEqual(send(stage="booked", source="referral", assigned=self.owner.id, client_id="x", picture="data:image/svg+xml,<svg onload=alert(1)>")[0], 200)
        row = self.staff.admin("list", kind="enquiries")["rows"][0]
        self.assertEqual((row["stage"], row["source"], row["assigned"]), ("new", "website", None))
        self.assertIsNone(self.staff.admin("open", kind="enquiries", id=row["id"])["row"]["picture"])
        studio._calls.clear()
        self.assertEqual(Browser().call("POST", "/api/enquiry", b"{" + b" " * crm.MAX_ENQUIRY + b"}")[0], 413)
        self.assertEqual([send()[0] for _ in range(6)], [200] * 5 + [429])
        accounts._calls.clear()
        codes = []
        for _ in range(21):
            studio._calls.clear()
            codes.append(send()[0])
        self.assertEqual(codes, [200] * 20 + [429], "one visitor cannot use up the day for everybody")
        accounts._calls.clear()
        studio._calls.clear()
        self.owner.admin("company", fields={"enquiries": 0})
        self.assertEqual(send()[0], 403)
        self.assertFalse(Browser().call("GET", "/api/catalog")[1]["enquiries"])

    def test_the_catalogue_tells_nothing_else(self):
        self.owner.admin("company", fields={"phone": "0141 2345678", "city": "Jaipur", "bank": "secret account", "terms": "secret terms", "gstin": "secretgstin"})
        self.manager.admin("prices/save", changes={"item.sofa_3": {"set": {"price_inr": 45000, "name": "Big sofa", "off": True, "brands": ["Own", "Own", "<b>"]}}}, note="secret note")
        self.staff.save("clients", name="secret client")
        code, d = Browser().call("GET", "/api/catalog")
        self.assertEqual(code, 200)
        self.assertEqual(d["items"], {"item.sofa_3": {"price_inr": 45000, "name": "Big sofa", "off": True, "brands": ["Own", "b"]}})
        self.assertEqual(d["company"], {"name": "Test Events", "phone": "0141 2345678", "email": "", "city": "Jaipur"})
        self.assertNotIn("secret", json.dumps(d))
        self.assertEqual(set(d), {"status", "rev", "company", "items", "enquiries"})

    def test_prices_history_and_undo(self):
        save = lambda **c: self.manager.admin("prices/save", changes={k.replace("__", "."): {"set": v} for k, v in c.items()}, note="Test")
        a = save(item__bed={"price_inr": 100}, item__sofa={"price_inr": 200.5})
        self.assertEqual(a["changed"], 2)
        self.assertIsNone(save(item__bed={"price_inr": 100})["change"])
        b = save(item__bed={"price_inr": 150})
        u = self.manager.admin("prices/undo", change=a["change"])
        self.assertEqual((u["items"], u["left"]), ({"item.bed": {"price_inr": 150}}, 1))
        self.assertEqual(self.manager.refused("prices/undo", change=a["change"]), 409)
        self.assertEqual(self.manager.admin("prices/undo", change=b["change"])["items"], {"item.bed": {"price_inr": 100}})
        self.assertEqual(self.manager.admin("prices/undo", change=u["change"])["items"], {"item.bed": {"price_inr": 100}, "item.sofa": {"price_inr": 200.5}})
        h = self.manager.admin("prices/history")
        self.assertEqual((h["total"], h["changes"][0]["who"]), (5, self.manager.name))
        self.assertEqual(self.manager.refused("prices/save", changes={"item.bed": {"set": {"price_inr": 1}, "was": {"price_inr": 999}}}), 409)
        for changes in ({"item.bed": {"set": {"price_inr": -1}}}, {"item.bed": {"set": {"price_inr": "5"}}}, {"item.bed": {"set": {"price_inr": 1e9}}}, {"../x": {"set": {}}}, {"item": {"set": {}}}, {"item.bed": 5}, {}, []):
            self.assertEqual(self.manager.refused("prices/save", changes=changes), 400, changes)
        self.assertEqual(self.manager.refused("prices/save", changes={"item.ok": {"set": {"price_inr": 5}}, "item.bed": {"set": {"price_inr": -1}}}), 400)
        self.assertNotIn("item.ok", self.staff.admin("prices")["items"], "all or nothing")

    def test_a_sent_quote_never_changes(self):
        lines = [{"name": "Sofa", "qty": 3, "rate": 45000}]
        q = self.staff.admin("quote/save", fields={"client_name": "A"}, lines=lines)["row"]
        self.assertEqual(self.staff.refused("quote/status", id=q["id"], rev=q["rev"], to="accepted"), 403)
        sent = self.staff.admin("quote/status", id=q["id"], rev=q["rev"], to="sent")["row"]
        self.manager.admin("prices/save", changes={"item.sofa": {"set": {"price_inr": 1}}})
        self.assertEqual(self.owner.refused("quote/save", id=q["id"], rev=sent["rev"], fields={}, lines=[]), 409)
        self.assertEqual(self.owner.refused("save", kind="quotes", id=q["id"], rev=sent["rev"], fields={"discount": 5}), 400)
        self.assertEqual(self.owner.refused("delete", kind="quotes", id=q["id"]), 409)
        v = self.staff.admin("quote/version", id=q["id"])
        self.assertTrue(self.staff.admin("quote/version", id=q["id"])["existed"])
        two = self.staff.admin("open", kind="quotes", id=v["id"])["row"]
        self.assertEqual((two["number"], two["version"], two["status"], two["total"]), (q["number"], 2, "draft", 135000))
        two = self.staff.admin("quote/save", id=two["id"], rev=two["rev"], fields={"discount": 10, "discount_kind": "percent"})["row"]
        self.assertEqual(two["total"], 121500)
        two = self.staff.admin("quote/status", id=two["id"], rev=two["rev"], to="sent")["row"]
        old = self.staff.admin("open", kind="quotes", id=q["id"])
        self.assertEqual((old["row"]["status"], old["row"]["total"], len(old["versions"])), ("replaced", 135000, 2))
        self.assertEqual(self.staff.admin("quote/save", fields={"client_name": "B"}, lines=[])["row"]["number"][-3:], "002")
        self.assertEqual(self.staff.admin("dashboard")["quoted"], 121500)

    def test_quote_sums(self):
        t = crm.totals([{"qty": 1, "rate": 100, "gst": 18}, {"qty": 1, "rate": 200, "gst": 5}, {"qty": 1, "rate": 0.01, "gst": 0}], 30, "amount")
        self.assertEqual((t["subtotal"], t["off"]), (300.01, 30))
        self.assertEqual([x["gst"] for x in t["taxes"]], [5, 18])
        self.assertAlmostEqual(sum(x["on"] for x in t["taxes"]), 270.01 - 0.01, places=1)
        self.assertEqual(crm.totals([{"qty": 2.5, "rate": 33.33, "gst": 0}], 0, "amount")["total"], 83.33)
        self.assertEqual(crm.totals([{"qty": 1, "rate": 100, "gst": 18}], 500, "amount")["total"], 0)
        self.assertEqual(crm.totals([{"qty": 1, "rate": 100, "gst": 18}], 100, "percent")["total"], 0)
        self.assertEqual(crm.totals([], 5, "amount")["total"], 0)
        for line in ({"name": ""}, {"name": "A", "qty": -1}, {"name": "A", "gst": 51}, {"name": "A", "rate": "5"}, "x"):
            self.assertEqual(self.staff.refused("quote/save", fields={"client_name": "A"}, lines=[line]), 400, line)

    def test_money_and_dates_of_events(self):
        client = self.staff.save("clients", name="Asha")
        a, b = (self.manager.save("events", name=n, client_id=client["id"], value=1000) for n in ("One", "Two"))
        self.manager.save("instalments", event_id=a["id"], title="Advance", amount=300, due=soon(-3))
        self.manager.save("instalments", event_id=a["id"], title="Rest", amount=700, due=soon(3))
        self.manager.save("receipts", event_id=a["id"], amount=100, date=soon(-3))
        self.assertEqual(self.staff.admin("open", kind="events", id=a["id"])["money"], {"total": 1000, "planned": 1000, "received": 100, "left": 900, "late": 200})
        f = self.staff.save("functions", event_id=a["id"], name="Sangeet", date=soon(5), venue="Rose Garden", start="10:00", end="14:00")
        self.assertEqual(self.staff.admin("save", kind="functions", fields={"event_id": b["id"], "name": "Lunch", "date": soon(5), "venue": "ROSE garden", "start": "15:00", "end": "17:00"})["clashes"], [])
        r = self.staff.admin("save", kind="functions", fields={"event_id": b["id"], "name": "Party", "date": soon(5), "venue": "rose-garden", "start": "13:00", "end": "17:00"})
        self.assertEqual([(c["why"], c["date"]) for c in r["clashes"]], [("venue", soon(5))])
        v = self.manager.save("vendors", name="Light")
        for e in (a, b):
            self.manager.save("bookings", event_id=e["id"], vendor_id=v["id"])
        d = self.staff.admin("calendar", first=soon(0), last=soon(10))
        self.assertEqual({c["why"] for c in d["clashes"]}, {"venue", "vendor"})
        dash = self.staff.admin("dashboard")
        self.assertEqual((dash["due"], dash["late"]), (1900, 200))
        self.owner.save("events", b, status="cancelled")
        self.assertEqual(self.staff.admin("calendar", first=soon(0), last=soon(10))["clashes"], [])
        self.assertEqual(self.staff.refused("save", kind="functions", id=f["id"], rev=f["rev"], fields={"event_id": b["id"]}), 400)
        self.assertEqual(self.manager.refused("delete", kind="clients", id=client["id"]), 409)
        self.assertEqual(self.manager.refused("delete", kind="vendors", id=v["id"]), 409)
        self.assertEqual(self.manager.refused("delete", kind="events", id=a["id"]), 403)
        self.owner.admin("delete", kind="events", id=a["id"])
        with crm.data_base() as c:
            self.assertEqual(c.execute("SELECT COUNT(*) FROM crm_functions WHERE event_id = ?", (a["id"],)).fetchone()[0], 0)

    def test_a_design_is_not_overwritten_by_accident(self):
        e = self.staff.save("enquiries", name="A")
        place = {"place": "enquiry", "of": e["id"]}
        self.assertEqual(self.staff.refused("design", **place), 404)
        self.assertEqual(self.staff.admin("design/save", **place, rev=0, doc=design())["rev"], 1)
        self.assertEqual(self.staff.refused("design/save", **place, rev=0, doc=design()), 409)
        self.assertEqual(self.staff.admin("design/save", **place, rev=0, replace=True, doc=design())["rev"], 2)
        self.assertEqual(self.staff.refused("design/save", place="users", of=e["id"], rev=0, doc=design()), 400)
        self.assertEqual(self.staff.refused("design/save", **place, rev=2, doc=design(big="x" * accounts.MAX_DOC)), 413)
        self.assertEqual(self.staff.admin("places")["enquiries"][0]["rev"], 2)

    def test_example_data_comes_and_goes(self):
        real = self.staff.save("clients", name="Real")
        self.assertEqual(self.manager.refused("example/add"), 403)
        self.owner.admin("example/add")
        self.assertEqual(self.owner.refused("example/add"), 409)
        self.assertTrue(self.owner.admin("me")["demo"])
        self.assertGreater(self.owner.admin("dashboard")["late"], 0)
        event = self.owner.admin("list", kind="events")["rows"][0]
        self.staff.save("tasks", event_id=event["id"], title="My own task")
        self.assertEqual(self.owner.refused("example/remove"), 409)
        self.owner.admin("example/remove", sure=True)
        with crm.data_base() as c:
            for kind in crm.KINDS:
                self.assertEqual([r[0] for r in c.execute(f"SELECT id FROM crm_{kind}")], [real["id"]] if kind == "clients" else [], kind)

    def test_export_and_command_line(self):
        self.staff.save("clients", name="Asha")
        d = self.owner.admin("export")
        self.assertEqual(d["clients"][0]["name"], "Asha")
        self.assertNotIn(self.owner.password, json.dumps(d))
        self.assertNotIn("hash", d)
        self.assertIn("make-owner", crm.main([]))
        self.assertIn("no account", crm.main(["make-owner", "nobody-here"]))
        with redirect_stdout(io.StringIO()):
            self.assertEqual(crm.main(["make-owner", self.stranger.name.upper()]), 0)
        self.assertEqual(self.stranger.admin("me")["role"], "owner")

    def test_pages_are_served_and_the_source_is_not(self):
        for path, code in (("/admin.html", 200), ("/admin.js?v=1", 200), ("/css/admin.css", 200), ("/crm.py", 404), ("/tests/crm_test.py", 404)):
            self.assertEqual(Browser().call("GET", path)[0], code, path)


if __name__ == "__main__":
    unittest.main()
