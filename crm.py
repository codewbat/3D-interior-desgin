"""
The company app: enquiries, clients, events, quotes, vendors, staff and the price master.
Standard library only. One company per server.

trellis_server.py passes /api/catalog, /api/enquiry and everything under /api/admin/ here.
Sign-in, sessions and the database are those of accounts.py. Every route under /api/admin/
asks for the role first; only /api/catalog and /api/enquiry are open to visitors.

    python crm.py make-owner NAME
"""

import json
import os
import re
import secrets
import sys
import threading
import time
import unicodedata
from datetime import date, datetime, timedelta, timezone

import accounts
from accounts import Refused, database, too_many

ROLES = {"staff": 1, "manager": 2, "owner": 3}
STAGES = ["new", "contacted", "visit", "quote", "booked", "done", "lost"]
STAGE_NAMES = dict(zip(STAGES, ["New", "Contacted", "Site visit", "Quote sent", "Booked", "Done", "Lost"]))
SOURCES = ["website", "phone", "whatsapp", "walk_in", "referral", "instagram", "wedding_site", "other"]
EVENT_TYPES = ["wedding", "engagement", "reception", "birthday", "corporate", "conference", "exhibition", "other"]
MODES = ["cash", "upi", "bank", "cheque", "card", "other"]
PAGE = 25
MOST = 20000            # rows of one kind
MAX_ENQUIRY = 400 * 1024  # a design and a small picture of it
MAX_PICTURE = 120 * 1024
MAX_PRICE = 10 ** 8
INDIA = timezone(timedelta(hours=5, minutes=30))

# ------------------------------------------------------------ checking values
# Each check returns the clean value or raises Refused. They are named after what they accept.
UNSEEN = re.compile("[\u0000-\u0008\u000b-\u001f\u007f\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]")

def clean_text(v, longest, lines=False):
    if v is None:
        return ""
    if not isinstance(v, str):
        raise ValueError("must be text")
    v = UNSEEN.sub(" ", unicodedata.normalize("NFC", v.replace("\r\n", "\n"))).encode("utf-8", "ignore").decode("utf-8")
    v = v.strip() if lines else " ".join(v.split())
    if len(v) > longest:
        raise ValueError(f"is longer than {longest} letters")
    return v

def text(longest, lines=False):
    return lambda v: clean_text(v, longest, lines)

def phone(v):
    v = clean_text(v, 30)
    if v and not re.fullmatch(r"[\d+() .-]{6,30}", v) or v and not 6 <= len(re.sub(r"\D", "", v)) <= 15:
        raise ValueError("does not look like a phone number")
    return v

def email(v):
    v = clean_text(v, 120)
    if v and not re.fullmatch(r"[^\s@<>\"',;]+@[^\s@<>\"',;]+\.[^\s@<>\"',;]+", v):
        raise ValueError("does not look like an email address")
    return v

def day(v):
    v = clean_text(v, 10)
    if not v:
        return ""
    try:
        ok = re.fullmatch(r"\d{4}-\d\d-\d\d", v) and 2000 <= date.fromisoformat(v).year <= 2100
    except ValueError:
        ok = False
    if not ok:
        raise ValueError("is not a date")
    return v

def clock(v):
    v = clean_text(v, 5)
    if v and not re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d", v):
        raise ValueError("is not a time")
    return v

def number(low, high, digits=2):
    def check(v):
        if v is None or v == "":
            return None
        if isinstance(v, bool) or not isinstance(v, (int, float)) or v != v or not low <= v <= high:
            raise ValueError(f"must be a number from {low:,} to {high:,}")
        return round(v, digits) if digits else int(v)
    return check

money = number(0, 10 ** 9)

def one_of(*allowed):
    def check(v):
        if v not in allowed:
            raise ValueError("is not one of the choices")
        return v
    return check

def yes_no(v):
    if v not in (True, False, 0, 1):
        raise ValueError("must be yes or no")
    return int(v)

# --------------------------------------------------------------- the tables
# One entry for each kind of record. The same few functions list, open, save and delete all
# of them. A field: (label, check, SQL type); `ref` fields point to another kind.
class Ref:
    """What happens to this record when the other one goes: 'CASCADE' or 'SET NULL'."""
    def __init__(self, table, gone):
        self.table, self.gone = table, gone

NAME, NOTE = ("Name", text(80), "TEXT"), ("Note", text(4000, True), "TEXT")
KINDS = {
    "clients": dict(one="client", order="name COLLATE NOCASE", search="name phone email city", needs=["name"], fields={
        "name": NAME, "phone": ("Phone", phone, "TEXT"), "email": ("Email", email, "TEXT"), "city": ("City", text(60), "TEXT"),
        "gstin": ("GSTIN", text(20), "TEXT"), "address": ("Address", text(300, True), "TEXT"), "note": NOTE}),
    "enquiries": dict(one="enquiry", order="created DESC", search="name phone email city note number", needs=["name"], filters=["stage", "source", "assigned"], fields={
        "client_id": ("Client", Ref("clients", "SET NULL"), "TEXT"), "name": NAME, "phone": ("Phone", phone, "TEXT"), "email": ("Email", email, "TEXT"),
        "event_type": ("Kind of event", one_of("", *EVENT_TYPES), "TEXT"), "event_date": ("Event date", day, "TEXT"), "guests": ("Guests", number(0, 100000, 0), "INTEGER"),
        "venue": ("Venue", text(120), "TEXT"), "city": ("City", text(60), "TEXT"), "budget": ("Budget", money, "REAL"), "note": NOTE,
        "source": ("Source", one_of(*SOURCES), "TEXT"), "stage": ("Stage", one_of(*STAGES), "TEXT"), "follow_up": ("Next follow-up", day, "TEXT"),
        "lost_reason": ("Reason", text(200), "TEXT"), "assigned": ("Looked after by", Ref("users", "SET NULL"), "TEXT")},
        extra={"number": "INTEGER", "consent": "TEXT", "seen_total": "REAL", "picture": "TEXT"}),
    "notes": dict(one="note", order="created DESC", needs=["enquiry_id", "text"], fields={
        "enquiry_id": ("Enquiry", Ref("enquiries", "CASCADE"), "TEXT"), "text": ("Note", text(2000, True), "TEXT")}),
    "events": dict(one="event", order="created DESC", search="name", needs=["name", "client_id"], filters=["status", "client_id"], fields={
        "name": NAME, "client_id": ("Client", Ref("clients", "SET NULL"), "TEXT"), "enquiry_id": ("Enquiry", Ref("enquiries", "SET NULL"), "TEXT"),
        "event_type": ("Kind of event", one_of("", *EVENT_TYPES), "TEXT"), "status": ("Status", one_of("tentative", "confirmed", "done", "cancelled"), "TEXT"),
        "value": ("Total for the client", money, "REAL"), "note": NOTE}),
    "functions": dict(one="function", order="date, start", needs=["event_id", "name"], delete="staff", fields={
        "event_id": ("Event", Ref("events", "CASCADE"), "TEXT"), "name": NAME, "date": ("Date", day, "TEXT"), "start": ("From", clock, "TEXT"), "end": ("To", clock, "TEXT"),
        "venue": ("Venue", text(120), "TEXT"), "guests": ("Guests", number(0, 100000, 0), "INTEGER"), "budget": ("Budget", money, "REAL"), "note": NOTE}),
    "tasks": dict(one="task", order="done, due = '', due", needs=["event_id", "title"], delete="staff", fields={
        "event_id": ("Event", Ref("events", "CASCADE"), "TEXT"), "title": ("Task", text(200), "TEXT"), "due": ("Due", day, "TEXT"), "done": ("Done", yes_no, "INTEGER"),
        "assigned": ("Who", Ref("users", "SET NULL"), "TEXT")}),
    "vendors": dict(one="vendor", order="name COLLATE NOCASE", search="name work city phone", needs=["name"], write="manager", secret=["terms"], fields={
        "name": NAME, "work": ("Work", text(80), "TEXT"), "phone": ("Phone", phone, "TEXT"), "email": ("Email", email, "TEXT"), "city": ("City", text(60), "TEXT"),
        "terms": ("Rates and terms", text(2000, True), "TEXT"), "note": NOTE}),
    "bookings": dict(one="vendor booking", order="created", needs=["event_id", "vendor_id"], write="manager", secret=["agreed", "paid"], fields={
        "event_id": ("Event", Ref("events", "CASCADE"), "TEXT"), "vendor_id": ("Vendor", Ref("vendors", "CASCADE"), "TEXT"), "work": ("Work", text(200), "TEXT"),
        "agreed": ("Amount agreed", money, "REAL"), "paid": ("Paid so far", money, "REAL"), "due": ("Pay by", day, "TEXT")}),
    "instalments": dict(one="instalment", order="due = '', due, created", needs=["event_id", "title", "amount"], write="manager", fields={
        "event_id": ("Event", Ref("events", "CASCADE"), "TEXT"), "title": ("Name", text(80), "TEXT"), "amount": ("Amount", money, "REAL"), "due": ("Due", day, "TEXT")}),
    "receipts": dict(one="payment", order="date DESC, created DESC", needs=["event_id", "amount", "date"], write="manager", fields={
        "event_id": ("Event", Ref("events", "CASCADE"), "TEXT"), "amount": ("Amount", money, "REAL"), "date": ("Received on", day, "TEXT"),
        "mode": ("Paid by", one_of(*MODES), "TEXT"), "reference": ("Reference", text(80), "TEXT")}),
    # Quotes have their own save, because a quote that was sent must not change any more
    "quotes": dict(one="quote", order="created DESC", search="client_name number title", filters=["status", "enquiry_id", "event_id"], own=True, needs=["client_name"], fields={
        "enquiry_id": ("Enquiry", Ref("enquiries", "SET NULL"), "TEXT"), "event_id": ("Event", Ref("events", "SET NULL"), "TEXT"), "title": ("For", text(120), "TEXT"),
        "client_name": ("Client", text(80), "TEXT"), "client_phone": ("Phone", phone, "TEXT"), "client_address": ("Address", text(300, True), "TEXT"), "client_gstin": ("GSTIN", text(20), "TEXT"),
        "event_date": ("Event date", day, "TEXT"), "valid_until": ("Valid until", day, "TEXT"), "discount": ("Discount", money, "REAL"), "discount_kind": ("Discount in", one_of("amount", "percent"), "TEXT"),
        "terms": ("Terms", text(4000, True), "TEXT")},
        extra={"number": "TEXT", "version": "INTEGER", "status": "TEXT", "lines": "TEXT", "subtotal": "REAL", "tax": "REAL", "total": "REAL", "sent": "TEXT", "picture": "TEXT"}),
}
DEFAULTS = {"enquiries": {"stage": "new", "source": "phone", "event_type": ""}, "events": {"status": "confirmed", "event_type": ""}, "tasks": {"done": 0},
            "receipts": {"mode": "upi"}, "quotes": {"discount_kind": "amount"}}
COLUMNS = {k: ["id", "created", "updated", "rev", "demo", "by_user", *v["fields"], *v.get("extra", {})] for k, v in KINDS.items()}
COMPANY = {"name": text(80), "phone": phone, "email": email, "city": text(60), "address": text(300, True), "gstin": text(20), "sac": text(12),
           "gst": number(0, 50), "valid_days": number(1, 365, 0), "terms": text(4000, True), "bank": text(500, True), "enquiries": yes_no}

def schema():
    yield "CREATE TABLE IF NOT EXISTS crm_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)"
    yield "CREATE TABLE IF NOT EXISTS crm_staff (user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, role TEXT NOT NULL, since INTEGER NOT NULL)"
    yield "CREATE TABLE IF NOT EXISTS crm_prices (key TEXT PRIMARY KEY, value TEXT NOT NULL)"
    yield ("CREATE TABLE IF NOT EXISTS crm_price_log (id INTEGER PRIMARY KEY AUTOINCREMENT, change TEXT NOT NULL, at INTEGER NOT NULL, who TEXT NOT NULL, note TEXT NOT NULL, "
           "key TEXT NOT NULL, label TEXT NOT NULL, before TEXT NOT NULL, after TEXT NOT NULL)")
    yield "CREATE INDEX IF NOT EXISTS crm_price_log_change ON crm_price_log(change)"
    for kind, spec in KINDS.items():
        fields = [f'"{f}" {sql}' + (f" REFERENCES {'users' if check.table == 'users' else 'crm_' + check.table}(id) ON DELETE {check.gone}" if isinstance(check, Ref) else "")
                  for f, (_, check, sql) in spec["fields"].items()] + [f'"{f}" {sql}' for f, sql in spec.get("extra", {}).items()]
        yield (f"CREATE TABLE IF NOT EXISTS crm_{kind} (id TEXT PRIMARY KEY, created INTEGER NOT NULL, updated INTEGER NOT NULL, rev INTEGER NOT NULL, demo INTEGER NOT NULL DEFAULT 0, "
               f"by_user TEXT NOT NULL DEFAULT '', {', '.join(fields)})")
        for f, (_, check, _) in spec["fields"].items():
            if isinstance(check, Ref):
                yield f"CREATE INDEX IF NOT EXISTS crm_{kind}_{f} ON crm_{kind}({f})"
    # A design belongs to an enquiry or to one function of an event
    yield ("CREATE TABLE IF NOT EXISTS crm_designs (id TEXT PRIMARY KEY, enquiry_id TEXT UNIQUE REFERENCES crm_enquiries(id) ON DELETE CASCADE, "
           "function_id TEXT UNIQUE REFERENCES crm_functions(id) ON DELETE CASCADE, name TEXT NOT NULL, updated INTEGER NOT NULL, rev INTEGER NOT NULL, doc TEXT NOT NULL)")

_ready = set()
_ready_lock = threading.Lock()

def data_base(write=False):
    """accounts.database(), with the tables of this file in it."""
    if accounts.DB_FILE not in _ready or not os.path.exists(accounts.DB_FILE):
        with _ready_lock, database(write=True) as c:
            for statement in schema():
                c.execute(statement)
            _ready.add(accounts.DB_FILE)
    return database(write)

def meta(c, key, default=None):
    row = c.execute("SELECT value FROM crm_meta WHERE key = ?", (key,)).fetchone()
    return json.loads(row[0]) if row else default

def set_meta(c, key, value):
    c.execute("INSERT OR REPLACE INTO crm_meta VALUES (?, ?)", (key, json.dumps(value)))

def next_number(c, name):
    n = meta(c, name, 0) + 1
    set_meta(c, name, n)
    return n

company_of = lambda c: {"name": "", "enquiries": 1, **meta(c, "company", {})}
now_ms = lambda: int(time.time() * 1000)
new_id = lambda: secrets.token_hex(8)
today = lambda: datetime.now(INDIA).date().isoformat()

# --------------------------------------------------------------------- roles
def member(h, c, least="staff"):
    """The signed-in person, when the company gave them at least this role."""
    user = accounts.need_user(h, c)
    row = c.execute("SELECT role FROM crm_staff WHERE user_id = ?", (user["id"],)).fetchone()
    if not row or ROLES[row["role"]] < ROLES[least]:
        raise Refused(403, "Your role in the company does not allow this" if row else "You are not on the staff of this company")
    return {"id": user["id"], "name": user["name"], "role": row["role"]}

allows = lambda who, least: ROLES[who["role"]] >= ROLES[least]
owners = lambda c: [r[0] for r in c.execute("SELECT user_id FROM crm_staff WHERE role = 'owner'")]

PROXY_HEADER = re.compile(r"x-forwarded.*|x-original.*|.*-(client|connecting|real)-ip|cf-.*|forwarded|via", re.I)

def on_this_computer(h):
    """Only a browser on the server itself, with nothing in between. A proxy makes everybody look local, so any sign of one is a no."""
    host = h.headers.get("Host", "").rsplit(":", 1)[0].lower()
    return (accounts.loopback(h.client_address[0]) and host in ("localhost", "127.0.0.1", "[::1]") and h.request_version == "HTTP/1.1"
            and not any(PROXY_HEADER.fullmatch(n) for n in h.headers)
            and not any(accounts.flag(n) for n in ("STUDIO_TRUST_PROXY", "STUDIO_HTTPS")) and not os.getenv("ALLOWED_HOSTS", "").strip())

def who_am_i(h, data):
    if not accounts.token_of(h):
        return {"user": None}
    with data_base() as c:
        user = accounts.find_user(h, c)
        if not user:
            return {"user": None}
        row = c.execute("SELECT role FROM crm_staff WHERE user_id = ?", (user["id"],)).fetchone()
        out = {"user": accounts.public(user), "role": row["role"] if row else None, "setup": not row and not owners(c) and on_this_computer(h), "today": today()}
        if row:
            out["company"] = company_of(c)
            out["staff"] = [dict(r) for r in c.execute("SELECT u.id, u.name, s.role FROM crm_staff s JOIN users u ON u.id = s.user_id ORDER BY u.name")]
            out["demo"] = bool(c.execute("SELECT 1 FROM crm_clients WHERE demo = 1").fetchone())
        return out

def setup(h, data):
    if not on_this_computer(h):
        raise Refused(403, "This is only possible on the computer the server runs on. There, use: python crm.py make-owner NAME")
    with data_base(write=True) as c:
        user = accounts.need_user(h, c)
        if owners(c):
            raise Refused(409, "The company already has an owner")
        c.execute("INSERT OR REPLACE INTO crm_staff VALUES (?, 'owner', ?)", (user["id"], now_ms()))
        set_meta(c, "company", {**company_of(c), "name": clean(data, "name", text(80), "Company name")})
    return {}

def save_staff(h, data):
    role, name = data.get("role"), data.get("name")
    if not isinstance(role, str) or role not in ROLES:
        raise Refused(400, "Choose a role", field="role")
    with data_base(write=True) as c:
        me = member(h, c, "owner")
        user = c.execute("SELECT id, name FROM users WHERE name_key = ?", (name.strip().lower() if isinstance(name, str) else "",)).fetchone()
        if not user:
            raise Refused(404, "There is no account with that name. The person first makes an account in the studio, under Share.", field="name")
        if role != "owner" and owners(c) == [user["id"]]:
            raise Refused(409, "This is the only owner. Make somebody else an owner first.")
        c.execute("INSERT INTO crm_staff VALUES (?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET role = excluded.role", (user["id"], role, now_ms()))
        return {"id": user["id"], "self": user["id"] == me["id"]}

def remove_staff(h, data):
    with data_base(write=True) as c:
        member(h, c, "owner")
        if owners(c) == [data.get("id")]:
            raise Refused(409, "This is the only owner. Make somebody else an owner first.")
        if not isinstance(data.get("id"), str) or not c.execute("DELETE FROM crm_staff WHERE user_id = ?", (data["id"],)).rowcount:
            raise Refused(404, "This person is not on the staff")
    return {}

def delete_account(h, data):
    """The account of the only owner stays, or nobody could reach the company's data any more."""
    with data_base() as c:
        user = accounts.find_user(h, c)
        if user and owners(c) == [user["id"]]:
            raise Refused(409, "You are the only owner in the company app. Make somebody else an owner first.")
    return accounts.delete_account(h, data)

# ----------------------------------------------------- list, open, save, delete
def clean(data, name, check, label):
    try:
        return check(data.get(name))
    except (ValueError, TypeError) as e:
        raise Refused(400, f"{label} {e}" if isinstance(e, ValueError) else f"{label} is not right", field=name) from None

def kind_of(data):
    kind = data.get("kind")
    if not isinstance(kind, str) or kind not in KINDS:
        raise Refused(400, "There is no such list")
    return kind, KINDS[kind]

def read_row(kind, row, who):
    out = {k: row[k] for k in row.keys()}
    if "lines" in out:
        out["lines"] = json.loads(out["lines"] or "[]")
    if not allows(who, "manager"):
        for f in KINDS[kind].get("secret", []):
            out.pop(f, None)
    return out

def rows(c, kind, who, where="1", args=(), more=""):
    return [read_row(kind, r, who) for r in c.execute(f"SELECT * FROM crm_{kind} WHERE {where} ORDER BY {KINDS[kind]['order']}, id {more}", args)]

def one_row(c, kind, row_id):
    row = c.execute(f"SELECT * FROM crm_{kind} WHERE id = ?", (row_id if isinstance(row_id, str) else "",)).fetchone()
    if not row:
        raise Refused(404, f"This {KINDS[kind]['one']} is not here any more")
    return row

names_of = lambda c, table, ids: {r[0]: r[1] for r in c.execute(f"SELECT id, name FROM {table} WHERE id IN ({','.join('?' * len(ids))})", ids)} if ids else {}

def list_rows(h, data):
    kind, spec = kind_of(data)
    where, args = ["1"], []
    q = clean(data, "q", text(80), "Search")
    if q:
        like = "%" + re.sub(r"([\\%_])", r"\\\1", q) + "%"
        fields = spec.get("search", "").split()
        where.append("(" + " OR ".join(f"{f} LIKE ? ESCAPE '\\'" for f in fields) + ")" if fields else "0")
        args += [like] * len(fields)
    filters = data.get("filters") if isinstance(data.get("filters"), dict) else {}
    for f, v in filters.items():
        if f not in spec.get("filters", []):
            raise Refused(400, "This list cannot be narrowed by that")
        if isinstance(v, str) and v:
            where.append(f"{f} = ?")
            args.append(v)
    if kind == "enquiries" and data.get("due") is True:
        where.append("follow_up != '' AND follow_up <= ? AND stage NOT IN ('done', 'lost')")
        args.append(today())
    page, size = clean(data, "page", number(1, 10 ** 6, 0), "Page") or 1, clean(data, "size", number(1, 200, 0), "Size") or PAGE
    with data_base() as c:
        who = member(h, c)
        total = c.execute(f"SELECT COUNT(*) FROM crm_{kind} WHERE {' AND '.join(where)}", args).fetchone()[0]
        page = min(page, max(1, -(-total // size)))
        found = rows(c, kind, who, " AND ".join(where), args, f"LIMIT {size} OFFSET {(page - 1) * size}")
        if kind == "events":
            names = names_of(c, "crm_clients", [r["client_id"] for r in found if r["client_id"]])
            sums = event_money(c, [r["id"] for r in found])
            for r in found:
                r["client_name"], r["money"] = names.get(r["client_id"], ""), sums[r["id"]]
                r["dates"] = [f[0] for f in c.execute("SELECT DISTINCT date FROM crm_functions WHERE event_id = ? AND date != '' ORDER BY date", (r["id"],))]
        for r in found:
            r.pop("picture", None)
        if kind == "quotes":
            for r in found:
                r.pop("lines")
    return {"rows": found, "total": total, "page": page, "pages": max(1, -(-total // size))}

def board(h, data):
    """The open enquiries by stage, the newest 100 of each."""
    with data_base() as c:
        who = member(h, c)
        counts = dict(c.execute("SELECT stage, COUNT(*) FROM crm_enquiries GROUP BY stage").fetchall())
        found = [r for s in STAGES for r in rows(c, "enquiries", who, "stage = ?", (s,), "LIMIT 100")]
    for r in found:
        r.pop("picture", None)
    return {"rows": found, "counts": counts}

def open_row(h, data):
    kind, _ = kind_of(data)
    with data_base() as c:
        who = member(h, c)
        out = {"row": read_row(kind, one_row(c, kind, data.get("id")), who)}
        row = out["row"]
        if kind == "enquiries":
            out["notes"] = rows(c, "notes", who, "enquiry_id = ?", (row["id"],))
            out["quotes"] = rows(c, "quotes", who, "enquiry_id = ?", (row["id"],))
            out["events"] = rows(c, "events", who, "enquiry_id = ?", (row["id"],))
            out["design"] = design_info(c, "enquiry_id", row["id"])
        elif kind == "clients":
            out["enquiries"] = rows(c, "enquiries", who, "client_id = ?", (row["id"],))
            out["events"] = rows(c, "events", who, "client_id = ?", (row["id"],))
        elif kind == "vendors":
            out["bookings"] = rows(c, "bookings", who, "vendor_id = ?", (row["id"],))
            names = names_of(c, "crm_events", [b["event_id"] for b in out["bookings"]])
            for b in out["bookings"]:
                b["event_name"] = names.get(b["event_id"], "")
        elif kind == "events":
            for part in ("functions", "tasks", "bookings", "instalments", "receipts", "quotes"):
                out[part] = rows(c, part, who, "event_id = ?", (row["id"],))
            for f in out["functions"]:
                f["design"] = design_info(c, "function_id", f["id"])
            names = names_of(c, "crm_vendors", [b["vendor_id"] for b in out["bookings"]])
            for b in out["bookings"]:
                b["vendor_name"] = names.get(b["vendor_id"], "")
            client = c.execute("SELECT id, name, phone, email, address, gstin FROM crm_clients WHERE id = ?", (row["client_id"],)).fetchone()
            out["client"] = dict(client) if client else None
            out["money"] = event_money(c, [row["id"]])[row["id"]]
            dates = [f["date"] for f in out["functions"] if f["date"]]
            out["clashes"] = [x for x in clashes(c, min(dates), max(dates)) if row["id"] in x["events"]] if dates else []
            if allows(who, "manager"):
                out["cost"] = sum(b["agreed"] or 0 for b in out["bookings"])
        elif kind == "quotes":
            out["versions"] = [dict(r) for r in c.execute("SELECT id, version, status, total FROM crm_quotes WHERE number = ? ORDER BY version", (row["number"],))]
        for part in ("enquiries", "quotes", "events"):
            for r in out.get(part, []):
                r.pop("picture", None)
                r.pop("lines", None)
        by = {row["by_user"], *(n["by_user"] for n in out.get("notes", []))}
        out["people"] = names_of(c, "users", [b for b in by if b])
    return out

def insert(c, kind, values, who_id="", demo=0):
    if c.execute(f"SELECT COUNT(*) FROM crm_{kind}").fetchone()[0] >= MOST:
        raise Refused(409, f"This list is full: it holds {MOST:,} entries")
    now = now_ms()
    row = {"id": new_id(), "created": now, "updated": now, "rev": 1, "demo": demo, "by_user": who_id, **{f: None if isinstance(s[1], Ref) or s[2] != "TEXT" else "" for f, s in KINDS[kind]["fields"].items()},
           **DEFAULTS.get(kind, {}), **values}
    if kind == "enquiries":
        row["number"] = next_number(c, "enquiry")
    columns = ", ".join(f'"{f}"' for f in row)
    c.execute(f"INSERT INTO crm_{kind} ({columns}) VALUES ({', '.join('?' * len(row))})", list(row.values()))
    return row["id"]

def clean_fields(c, spec, given, new):
    """The fields of a request that belong to this kind, checked. An unknown field is an error, so nothing is lost silently."""
    if not isinstance(given, dict):
        raise Refused(400, "Fields are missing")
    out = {}
    for f in given:
        if f not in spec["fields"]:
            raise Refused(400, f"Unknown field: {str(f)[:30]}")
        label, check, _ = spec["fields"][f]
        if isinstance(check, Ref):
            v = None if given[f] == "" else given[f]
            table = "crm_staff" if check.table == "users" else "crm_" + check.table
            if v is not None and (not isinstance(v, str) or not c.execute(f"SELECT 1 FROM {table} WHERE {'user_id' if table == 'crm_staff' else 'id'} = ?", (v,)).fetchone()):
                raise Refused(400, f"{label} is not here any more", field=f)
            out[f] = v
        else:
            out[f] = clean(given, f, check, label)
    for f in spec["needs"]:
        if (new or f in out) and out.get(f) in (None, ""):
            raise Refused(400, f"{spec['fields'][f][0]} is needed", field=f)
    return out

def check_rev(row, data):
    if data.get("rev") != row["rev"]:
        raise Refused(409, "Somebody else changed this in the meantime. Close it and open it again to see the new version.", rev=row["rev"])

def update(c, kind, row_id, values):
    if values:
        c.execute(f"UPDATE crm_{kind} SET " + ", ".join(f'"{f}" = ?' for f in values) + ", updated = ?, rev = rev + 1 WHERE id = ?", (*values.values(), now_ms(), row_id))

def save_row(h, data):
    kind, spec = kind_of(data)
    if spec.get("own"):
        raise Refused(400, "Quotes are saved in another way")
    with data_base(write=True) as c:
        who = member(h, c, spec.get("write", "staff"))
        old = one_row(c, kind, data.get("id")) if data.get("id") else None
        if old:
            check_rev(old, data)
        values = clean_fields(c, spec, data.get("fields"), not old)
        if old and "event_id" in values and values["event_id"] != old["event_id"] or old and "enquiry_id" in values and kind == "notes" and values["enquiry_id"] != old["enquiry_id"]:
            raise Refused(400, "This cannot be moved to another place")
        # Money that only managers handle; the rest of an event is open to everybody on the staff
        if kind == "events" and "value" in values and not allows(who, "manager") and values["value"] != (old["value"] if old else None):
            raise Refused(403, "Only a manager can change the total of an event", field="value")
        if old:
            row_id = old["id"]
            if kind == "enquiries" and values.get("stage", old["stage"]) != old["stage"]:
                move_note(c, old, values["stage"], who["id"], values.get("lost_reason", ""))
            update(c, kind, row_id, values)
        else:
            if kind != "notes" and too_many(("crm-new", who["id"]), 300, 300):
                raise Refused(429, "Too many new entries. Wait a minute and try again.")
            row_id = insert(c, kind, values, who["id"])
        out = {"row": read_row(kind, one_row(c, kind, row_id), who)}
        if kind == "functions" and out["row"]["date"]:
            out["clashes"] = [x for x in clashes(c, out["row"]["date"], out["row"]["date"]) if out["row"]["event_id"] in x["events"]]
        return out

def move_note(c, enquiry, stage, who_id, reason=""):
    insert(c, "notes", {"enquiry_id": enquiry["id"], "text": f"Stage: {STAGE_NAMES[enquiry['stage']]} to {STAGE_NAMES[stage]}" + (f". {reason}" if stage == "lost" and reason else "")}, who_id)

def delete_row(h, data):
    kind, spec = kind_of(data)
    with data_base(write=True) as c:
        who = member(h, c, "manager" if spec.get("delete", "manager") == "manager" else "staff")
        row = one_row(c, kind, data.get("id"))
        if kind == "notes" and row["text"].startswith("Stage: "):
            raise Refused(409, "The record of a stage change cannot be deleted")
        if kind == "clients" and c.execute("SELECT 1 FROM crm_events WHERE client_id = ?", (row["id"],)).fetchone():
            raise Refused(409, "This client has events. Delete those first.")
        if kind == "vendors" and c.execute("SELECT 1 FROM crm_bookings WHERE vendor_id = ?", (row["id"],)).fetchone():
            raise Refused(409, "This vendor is booked for an event. Remove those bookings first.")
        if kind == "quotes" and row["status"] != "draft" and not row["demo"]:
            raise Refused(409, "Only a draft can be deleted. Mark this quote as declined instead.")
        if kind == "events" and not allows(who, "owner") and c.execute("SELECT 1 FROM crm_receipts WHERE event_id = ?", (row["id"],)).fetchone():
            raise Refused(403, "Money was received for this event, so only an owner can delete it")
        c.execute(f"DELETE FROM crm_{kind} WHERE id = ?", (row["id"],))
    return {}

# ------------------------------------------------------- from enquiry to event
def make_event(h, data):
    """One press: the client, the event and its first function, from what the enquiry says."""
    with data_base(write=True) as c:
        who = member(h, c)
        e = one_row(c, "enquiries", data.get("id"))
        there = c.execute("SELECT id FROM crm_events WHERE enquiry_id = ?", (e["id"],)).fetchone()
        if there:
            return {"id": there["id"], "existed": True}
        client = e["client_id"] or insert(c, "clients", {f: e[f] for f in ("name", "phone", "email", "city")}, who["id"], e["demo"])
        quote = c.execute("SELECT total FROM crm_quotes WHERE enquiry_id = ? AND status = 'accepted' ORDER BY created DESC", (e["id"],)).fetchone()
        kind = e["event_type"] or "event"
        event = insert(c, "events", {"name": f"{e['name'][:60]}, {kind}", "client_id": client, "enquiry_id": e["id"], "event_type": e["event_type"], "value": quote["total"] if quote else None}, who["id"], e["demo"])
        function = insert(c, "functions", {"event_id": event, "name": kind.capitalize(), "date": e["event_date"], "venue": e["venue"], "guests": e["guests"]}, who["id"], e["demo"])
        design = c.execute("SELECT doc FROM crm_designs WHERE enquiry_id = ?", (e["id"],)).fetchone()
        if design:  # a copy: the event's design can change while the enquiry keeps what the client sent
            put_design(c, "function_id", function, json.loads(design["doc"]))
        c.execute("UPDATE crm_quotes SET event_id = ? WHERE enquiry_id = ? AND event_id IS NULL", (event, e["id"]))
        if e["stage"] not in ("booked", "done"):
            move_note(c, e, "booked", who["id"])
        update(c, "enquiries", e["id"], {"client_id": client, **({} if e["stage"] == "done" else {"stage": "booked"})})
        return {"id": event, "existed": False}

# --------------------------------------------------------------------- money
def event_money(c, ids):
    """For each event: its total, what was received, what is left and what is late. Money received pays the earliest instalment first."""
    out = {}
    for i in ids:
        value = c.execute("SELECT value FROM crm_events WHERE id = ?", (i,)).fetchone()[0]
        plan, late = c.execute("SELECT TOTAL(amount), TOTAL(CASE WHEN due != '' AND due < ? THEN amount ELSE 0 END) FROM crm_instalments WHERE event_id = ?", (today(), i)).fetchone()
        received = c.execute("SELECT TOTAL(amount) FROM crm_receipts WHERE event_id = ?", (i,)).fetchone()[0]
        total = plan if value is None else value
        out[i] = {"total": round(total, 2), "planned": round(plan, 2), "received": round(received, 2), "left": round(max(0, total - received), 2), "late": round(max(0, late - received), 2)}
    return out

def clashes(c, first, last):
    """Dates on which two events want the same venue, or the same vendor."""
    found = [dict(r) for r in c.execute("SELECT f.date, f.start, f.end, f.venue, f.name, f.event_id, e.name AS event_name FROM crm_functions f JOIN crm_events e ON e.id = f.event_id "
                                        "WHERE f.date BETWEEN ? AND ? AND e.status != 'cancelled' ORDER BY f.date, f.start", (first, last))]
    out, by_day = [], {}
    for f in found:
        by_day.setdefault(f["date"], []).append(f)
    same_place = lambda v: re.sub(r"[\W_]+", "", v.casefold())
    apart = lambda a, b: all((a["start"], a["end"], b["start"], b["end"])) and a["start"] < a["end"] and b["start"] < b["end"] and (a["end"] <= b["start"] or b["end"] <= a["start"])
    for d, items in by_day.items():
        for i, a in enumerate(items):
            for b in items[i + 1:]:
                if a["event_id"] != b["event_id"] and same_place(a["venue"]) and same_place(a["venue"]) == same_place(b["venue"]) and not apart(a, b):
                    out.append({"date": d, "why": "venue", "what": a["venue"], "events": [a["event_id"], b["event_id"]], "names": [a["event_name"], b["event_name"]]})
        events = {f["event_id"]: f["event_name"] for f in items}
        if len(events) > 1:
            marks = ",".join("?" * len(events))
            for v in c.execute(f"SELECT v.name, GROUP_CONCAT(DISTINCT b.event_id) AS ids FROM crm_bookings b JOIN crm_vendors v ON v.id = b.vendor_id WHERE b.event_id IN ({marks}) GROUP BY v.id HAVING COUNT(DISTINCT b.event_id) > 1", list(events)):
                ids = v["ids"].split(",")
                out.append({"date": d, "why": "vendor", "what": v["name"], "events": ids, "names": [events[i] for i in ids]})
    return out

def calendar(h, data):
    first, last = clean(data, "first", day, "First day"), clean(data, "last", day, "Last day")
    if not first or not last or not 0 <= (date.fromisoformat(last) - date.fromisoformat(first)).days <= 100:
        raise Refused(400, "Choose a shorter time")
    with data_base() as c:
        member(h, c)
        found = [dict(r) for r in c.execute("SELECT f.id, f.date, f.start, f.end, f.venue, f.name, f.guests, f.event_id, e.name AS event_name, e.status FROM crm_functions f "
                                            "JOIN crm_events e ON e.id = f.event_id WHERE f.date BETWEEN ? AND ? AND e.status != 'cancelled' ORDER BY f.date, f.start LIMIT 2000", (first, last))]
        asked = [dict(r) for r in c.execute("SELECT id, number, name, event_date AS date, stage FROM crm_enquiries WHERE event_date BETWEEN ? AND ? AND stage NOT IN ('booked', 'done', 'lost') ORDER BY event_date LIMIT 500", (first, last))]
        return {"functions": found, "enquiries": asked, "clashes": clashes(c, first, last)}

def dashboard(h, data):
    now = today()
    month = now[:7]
    with data_base() as c:
        who = member(h, c)
        one = lambda sql, *a: c.execute(sql, a).fetchone()[0]
        live = [r[0] for r in c.execute("SELECT id FROM crm_events WHERE status IN ('confirmed', 'done')")]
        sums = event_money(c, live)
        open_ = "stage NOT IN ('booked', 'done', 'lost')"
        ahead = (date.fromisoformat(now) + timedelta(days=60)).isoformat()
        names = names_of(c, "crm_events", [i for i in live if sums[i]["left"] > 0][:900])
        out = {
            "open": one(f"SELECT COUNT(*) FROM crm_enquiries WHERE {open_}"),
            "new": one("SELECT COUNT(*) FROM crm_enquiries WHERE stage = 'new'"),
            "month_events": one("SELECT COUNT(DISTINCT f.event_id) FROM crm_functions f JOIN crm_events e ON e.id = f.event_id WHERE f.date LIKE ? AND e.status != 'cancelled'", month + "-%"),
            "quoted": one("SELECT TOTAL(total) FROM crm_quotes WHERE status = 'sent' AND (valid_until = '' OR valid_until >= ?)", now),
            "quotes_out": one("SELECT COUNT(*) FROM crm_quotes WHERE status = 'sent' AND (valid_until = '' OR valid_until >= ?)", now),
            "due": round(sum(m["left"] for m in sums.values()), 2), "late": round(sum(m["late"] for m in sums.values()), 2),
            "follow": [dict(r) for r in c.execute("SELECT id, number, name, phone, follow_up, stage FROM crm_enquiries WHERE follow_up != '' AND follow_up <= ? AND stage NOT IN ('done', 'lost') ORDER BY follow_up LIMIT 8", (now,))],
            "follow_count": one("SELECT COUNT(*) FROM crm_enquiries WHERE follow_up != '' AND follow_up <= ? AND stage NOT IN ('done', 'lost')", now),
            "owing": sorted(({"id": i, "name": names[i], **sums[i]} for i in names), key=lambda r: (-r["late"], -r["left"]))[:8],
            "next": [dict(r) for r in c.execute("SELECT f.date, f.start, f.name, f.venue, f.event_id, e.name AS event_name FROM crm_functions f JOIN crm_events e ON e.id = f.event_id WHERE f.date BETWEEN ? AND ? AND e.status != 'cancelled' ORDER BY f.date, f.start LIMIT 8", (now, ahead))],
            "tasks": [dict(r) for r in c.execute("SELECT t.id, t.title, t.due, t.event_id, e.name AS event_name FROM crm_tasks t JOIN crm_events e ON e.id = t.event_id WHERE t.done = 0 AND t.due != '' AND t.due <= ? AND e.status != 'cancelled' ORDER BY t.due LIMIT 8", (now,))],
            "clashes": clashes(c, now, ahead),
            "sources": [dict(r) for r in c.execute("SELECT source, COUNT(*) AS asked, SUM(stage IN ('booked', 'done')) AS booked, SUM(stage = 'lost') AS lost FROM crm_enquiries GROUP BY source ORDER BY asked DESC")],
        }
        if allows(who, "manager"):
            out["income"] = [dict(r) for r in c.execute("SELECT e.event_type, COUNT(DISTINCT e.id) AS events, TOTAL(r.amount) AS received FROM crm_events e LEFT JOIN crm_receipts r ON r.event_id = e.id WHERE e.status != 'cancelled' GROUP BY e.event_type ORDER BY received DESC")]
            out["vendors"] = [dict(r) for r in c.execute("SELECT v.name, TOTAL(b.agreed) AS agreed, TOTAL(b.paid) AS paid FROM crm_bookings b JOIN crm_vendors v ON v.id = b.vendor_id JOIN crm_events e ON e.id = b.event_id WHERE e.status != 'cancelled' GROUP BY v.id ORDER BY agreed DESC LIMIT 10")]
        return out

# -------------------------------------------------------------------- quotes
def clean_lines(given):
    if not isinstance(given, list) or len(given) > 300:
        raise Refused(400, "A quote holds up to 300 lines")
    out = []
    for i, line in enumerate(given):
        if not isinstance(line, dict):
            raise Refused(400, f"Line {i + 1} is not right")
        get = lambda f, check: clean(line, f, check, f"Line {i + 1}: {f}")
        row = {"name": get("name", text(120)), "details": get("details", text(200)), "unit": get("unit", text(20)), "sac": get("sac", text(12)),
               "qty": get("qty", number(0, 10 ** 6, 3)), "rate": get("rate", money), "gst": get("gst", number(0, 50)) or 0}
        if not row["name"]:
            raise Refused(400, f"Line {i + 1} needs a name", field="lines")
        row["qty"], row["rate"] = 1 if row["qty"] is None else row["qty"], row["rate"] or 0
        if line.get("sample") is True:
            row["sample"] = True  # still a sample price of the app, not one of the company
        out.append(row)
    return out

def half_up(top, bottom=1):
    """top / bottom for whole numbers that are not negative; a half goes up, as in admin.js."""
    return (2 * top + bottom) // (2 * bottom)

def totals(lines, discount, kind):
    """All sums in paise, so that they add up. The discount is shared over the lines before the tax. admin.js works the same out while typing."""
    hundredths = lambda v: round((v or 0) * 100)
    paise = [half_up(round(l["qty"] * 1000) * hundredths(l["rate"]), 1000) for l in lines]
    subtotal = sum(paise)
    off = min(subtotal, half_up(subtotal * min(hundredths(discount), 10000), 10000) if kind == "percent" else hundredths(discount))
    groups, before, taken = {}, 0, 0
    for amount, l in zip(paise, lines):
        before += amount
        share = half_up(off * before, subtotal) - taken if subtotal else 0
        taken += share
        groups[l["gst"]] = groups.get(l["gst"], 0) + amount - share
    taxes = [{"gst": g, "on": v, "tax": half_up(v * hundredths(g), 10000)} for g, v in sorted(groups.items()) if g]
    tax = sum(t["tax"] for t in taxes)
    return {"subtotal": subtotal / 100, "off": off / 100, "taxes": [{"gst": t["gst"], "on": t["on"] / 100, "tax": t["tax"] / 100} for t in taxes], "tax": tax / 100, "total": (subtotal - off + tax) / 100}

def save_quote(h, data):
    spec = KINDS["quotes"]
    with data_base(write=True) as c:
        who = member(h, c)
        old = one_row(c, "quotes", data["id"]) if data.get("id") else None
        if old:
            check_rev(old, data)
            if old["status"] != "draft":
                raise Refused(409, "This quote was sent, so its prices stay as they are. Make a new version to change it.")
        values = clean_fields(c, spec, data.get("fields"), not old)
        lines = clean_lines(data.get("lines") if "lines" in data or not old else json.loads(old["lines"]))
        sums = totals(lines, values.get("discount", old["discount"] if old else 0), values.get("discount_kind", old["discount_kind"] if old else "amount"))
        values.update(lines=json.dumps(lines), subtotal=sums["subtotal"], tax=sums["tax"], total=sums["total"])
        if old:
            update(c, "quotes", old["id"], values)
            row_id = old["id"]
        else:
            if values.get("enquiry_id"):
                values["picture"] = one_row(c, "enquiries", values["enquiry_id"])["picture"]
            year = today()[:4]
            row_id = insert(c, "quotes", {"number": f"Q-{year}-{next_number(c, 'quote ' + year):03d}", "version": 1, "status": "draft", "sent": "", **values}, who["id"])
        return {"row": read_row("quotes", one_row(c, "quotes", row_id), who)}

NEXT = {"draft": ["sent"], "sent": ["accepted", "declined"], "declined": ["accepted"], "accepted": ["declined"], "replaced": []}

def quote_status(h, data):
    with data_base(write=True) as c:
        who = member(h, c)
        q = one_row(c, "quotes", data.get("id"))
        check_rev(q, data)
        status = data.get("to")
        if status in ("accepted", "declined") and not allows(who, "manager"):
            raise Refused(403, "Only a manager can say that a quote was accepted or declined")
        if status not in NEXT[q["status"]]:
            raise Refused(409, "This quote cannot be changed that way")
        if status == "sent":
            if not json.loads(q["lines"]):
                raise Refused(400, "Add at least one line first")
            c.execute("UPDATE crm_quotes SET status = 'replaced', rev = rev + 1 WHERE number = ? AND id != ? AND status = 'sent'", (q["number"], q["id"]))
        if status == "accepted" and c.execute("SELECT 1 FROM crm_quotes WHERE number = ? AND id != ? AND status = 'accepted'", (q["number"], q["id"])).fetchone():
            raise Refused(409, "Another version of this quote is already accepted. Mark that one as declined first.")
        update(c, "quotes", q["id"], {"status": status, **({"sent": today()} if status == "sent" else {})})
        if status == "sent" and q["enquiry_id"]:
            e = one_row(c, "enquiries", q["enquiry_id"])
            if e["stage"] in ("new", "contacted", "visit"):
                move_note(c, e, "quote", who["id"])
                update(c, "enquiries", e["id"], {"stage": "quote"})
        if status == "accepted" and q["event_id"]:
            update(c, "events", q["event_id"], {"value": q["total"]})
        return {"row": read_row("quotes", one_row(c, "quotes", q["id"]), who)}

def quote_version(h, data):
    with data_base(write=True) as c:
        who = member(h, c)
        q = one_row(c, "quotes", data.get("id"))
        draft = c.execute("SELECT id FROM crm_quotes WHERE number = ? AND status = 'draft'", (q["number"],)).fetchone()
        if draft:
            return {"id": draft["id"], "existed": True}
        keep = {f: q[f] for f in (*KINDS["quotes"]["fields"], "number", "lines", "subtotal", "tax", "total", "picture")}
        version = c.execute("SELECT MAX(version) FROM crm_quotes WHERE number = ?", (q["number"],)).fetchone()[0] + 1
        return {"id": insert(c, "quotes", {**keep, "version": version, "status": "draft", "sent": ""}, who["id"], q["demo"]), "existed": False}

# ------------------------------------------------------------------- designs
def design_info(c, column, owner):
    row = c.execute(f"SELECT name, updated, rev, LENGTH(doc) AS size FROM crm_designs WHERE {column} = ?", (owner,)).fetchone()
    return dict(row) if row else None

def design_text(doc):
    """A design as text, without what is nobody's business: vendor rates, older versions, links to homes."""
    if not isinstance(doc, dict) or not isinstance(doc.get("state"), dict):
        raise Refused(400, "This is not a design")
    budget = doc.get("budget") if isinstance(doc.get("budget"), dict) else {}
    kept = {"version": 1, "name": clean(doc, "name", lambda v: clean_text(v[:60] if isinstance(v, str) else "", 60), "Design"), "state": doc["state"],
            "budget": {k: budget[k] for k in ("target", "currency", "locks") if k in budget}, **({"camera": doc["camera"]} if isinstance(doc.get("camera"), dict) else {})}
    try:
        out = json.dumps(kept, separators=(",", ":"), allow_nan=False)
        out.encode("utf-8")
    except (ValueError, RecursionError):
        raise Refused(400, "This is not a design") from None
    if len(out) > accounts.MAX_DOC:
        raise Refused(413, "This design is too big to send")
    return out, kept["name"] or "Design"

def picture_of(data):
    v = data.get("picture")
    ok = isinstance(v, str) and len(v) <= MAX_PICTURE and re.fullmatch(r"data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+={0,2}", v)
    return v if ok else None

def put_design(c, column, owner, doc):
    body, name = design_text(doc)
    c.execute(f"INSERT INTO crm_designs (id, {column}, name, updated, rev, doc) VALUES (?, ?, ?, ?, 1, ?) "
              f"ON CONFLICT({column}) DO UPDATE SET name = excluded.name, updated = excluded.updated, rev = crm_designs.rev + 1, doc = excluded.doc", (new_id(), owner, name, now_ms(), body))

def place_of(c, data):
    of, place = data.get("of"), data.get("place")
    kind = {"enquiry": "enquiries", "function": "functions"}.get(place) if isinstance(place, str) else None
    if not kind:
        raise Refused(400, "Choose an enquiry or a function")
    return place + "_id", one_row(c, kind, of)

def get_design(h, data):
    with data_base() as c:
        member(h, c)
        column, owner = place_of(c, data)
        row = c.execute(f"SELECT * FROM crm_designs WHERE {column} = ?", (owner["id"],)).fetchone()
        if not row:
            raise Refused(404, "There is no design here")
        return {"doc": json.loads(row["doc"]), "rev": row["rev"], "updated": row["updated"]}

def save_design(h, data):
    with data_base(write=True) as c:
        member(h, c)
        column, owner = place_of(c, data)
        there = design_info(c, column, owner["id"])
        if (there["rev"] if there else 0) != data.get("rev") and data.get("replace") is not True:
            raise Refused(409, "There is a newer design here", rev=there["rev"] if there else 0)
        put_design(c, column, owner["id"], data.get("doc"))
        if column == "enquiry_id" and picture_of(data):
            c.execute("UPDATE crm_enquiries SET picture = ? WHERE id = ?", (picture_of(data), owner["id"]))
        return {"rev": design_info(c, column, owner["id"])["rev"]}

def places(h, data):
    """Where the studio can keep a design: open enquiries and functions that are still ahead."""
    with data_base() as c:
        member(h, c)
        return {"enquiries": [dict(r) for r in c.execute("SELECT e.id, e.number, e.name, d.rev FROM crm_enquiries e LEFT JOIN crm_designs d ON d.enquiry_id = e.id WHERE e.stage NOT IN ('done', 'lost') ORDER BY e.updated DESC LIMIT 100")],
                "functions": [dict(r) for r in c.execute("SELECT f.id, f.name, f.date, e.name AS event_name, d.rev FROM crm_functions f JOIN crm_events e ON e.id = f.event_id LEFT JOIN crm_designs d ON d.function_id = f.id "
                                                         "WHERE e.status IN ('tentative', 'confirmed') AND (f.date = '' OR f.date >= ?) ORDER BY f.date LIMIT 100", (today(),))]}

# -------------------------------------------------------------- price master
PRICE_KEY = re.compile(r"[a-z]{2,20}(\.[a-z0-9_-]{1,40}){1,3}")
brand = lambda v: clean_text(v, 30)

def clean_price(v):
    """One entry of the master: what the company says about a key. An empty entry means the built-in sample counts again."""
    if not isinstance(v, dict):
        raise ValueError("is not right")
    out = {}
    price = number(0, MAX_PRICE)(v.get("price_inr"))
    if price is not None:
        out["price_inr"] = price
    name = re.sub("[<>]", "", clean_text(v.get("name"), 60))
    if name:
        out["name"] = name
    if v.get("off"):
        out["off"] = True
    if v.get("brands"):
        if not isinstance(v["brands"], list) or len(v["brands"]) > 40:
            raise ValueError("has too many brands")
        out["brands"] = list(dict.fromkeys(b for b in (re.sub("[<>]", "", brand(b)) for b in v["brands"]) if b))
    return out

def price_items(c):
    return {r["key"]: json.loads(r["value"]) for r in c.execute("SELECT key, value FROM crm_prices ORDER BY key")}

def put_prices(c, who, changes, note):
    """Writes the new entries and one line of history for each that differs. Returns the id of the change, or None."""
    now, change, at, done = price_items(c), new_id(), now_ms(), 0
    for key, value, label in changes:
        before = now.get(key, {})
        if before == value:
            continue
        if value:
            c.execute("INSERT OR REPLACE INTO crm_prices VALUES (?, ?)", (key, json.dumps(value)))
        else:
            c.execute("DELETE FROM crm_prices WHERE key = ?", (key,))
        c.execute("INSERT INTO crm_price_log (change, at, who, note, key, label, before, after) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", (change, at, who["name"], note, key, label, json.dumps(before), json.dumps(value)))
        now[key] = value
        done += 1
    if sum(1 for v in now.values() if v) > 5000:
        raise Refused(409, "The price master holds up to 5,000 entries")
    if done:
        set_meta(c, "prices", meta(c, "prices", 0) + 1)
    return {"change": change if done else None, "changed": done, "rev": meta(c, "prices", 0), "items": price_items(c)}

def get_prices(h, data):
    with data_base() as c:
        member(h, c)
        return {"rev": meta(c, "prices", 0), "items": price_items(c)}

def save_prices(h, data):
    """changes: { key: { set: {price_inr, name, off, brands}, was: the entry the page showed, label } }"""
    given = data.get("changes")
    if not isinstance(given, dict) or not 0 < len(given) <= 5000:
        raise Refused(400, "There is nothing to change")
    with data_base(write=True) as c:
        who = member(h, c, "manager")
        now, changes = price_items(c), []
        for key, v in given.items():
            if not PRICE_KEY.fullmatch(key) or not isinstance(v, dict):
                raise Refused(400, f"This is not a price: {key[:60]}")
            try:
                changes.append((key, clean_price(v.get("set")), clean_text(v.get("label"), 120)))
            except (ValueError, TypeError) as e:
                raise Refused(400, f"{key}: {e}", key=key) from None
            if v.get("was", now.get(key, {})) != now.get(key, {}):
                raise Refused(409, "Somebody else changed a price in the meantime. The list was loaded again: check it and repeat your change.", key=key, items=now)
        return put_prices(c, who, changes, clean(data, "note", text(120), "Note"))

def price_history(h, data):
    page = clean(data, "page", number(1, 10 ** 6, 0), "Page") or 1
    with data_base() as c:
        member(h, c, "manager")
        total = c.execute("SELECT COUNT(DISTINCT change) FROM crm_price_log").fetchone()[0]
        page = min(page, max(1, -(-total // PAGE)))
        found = [dict(r) for r in c.execute("SELECT change, MIN(at) AS at, MIN(who) AS who, MIN(note) AS note, COUNT(*) AS count, MAX(id) AS last FROM crm_price_log GROUP BY change ORDER BY last DESC LIMIT ? OFFSET ?", (PAGE, (page - 1) * PAGE))]
        for r in found:
            r["rows"] = [{**dict(l), "before": json.loads(l["before"]), "after": json.loads(l["after"])} for l in c.execute("SELECT key, label, before, after FROM crm_price_log WHERE change = ? ORDER BY id LIMIT 50", (r["change"],))]
    return {"changes": found, "total": total, "page": page, "pages": max(1, -(-total // PAGE))}

def undo_prices(h, data):
    with data_base(write=True) as c:
        who = member(h, c, "manager")
        log = c.execute("SELECT * FROM crm_price_log WHERE change = ? ORDER BY id", (data.get("change") if isinstance(data.get("change"), str) else "",)).fetchall()
        if not log:
            raise Refused(404, "This change is not in the history")
        now = price_items(c)
        same = [r for r in log if now.get(r["key"], {}) == json.loads(r["after"])]
        if not same:
            raise Refused(409, "These prices were changed again later, so this change cannot be undone")
        out = put_prices(c, who, [(r["key"], json.loads(r["before"]), r["label"]) for r in same], f"Undone: {log[0]['note'] or 'a change'}"[:120])
        return {**out, "left": len(log) - len(same)}

# ------------------------------------------------- open to everybody: two routes
def catalog(h):
    """What the studio may know: prices, own names, brands, what is off, and how to reach the company. Nothing else."""
    if not os.path.exists(accounts.DB_FILE):
        return {"rev": 0, "company": {}, "items": {}, "enquiries": False}
    with data_base() as c:
        company, there = company_of(c), bool(owners(c))
        return {"rev": meta(c, "prices", 0), "items": price_items(c), "enquiries": there and bool(company["enquiries"]), "company": {k: company.get(k, "") for k in ("name", "phone", "email", "city")} if there else {}}

def enquiry(h, data):
    """A visitor asks for a quote. Writes one enquiry and says nothing about others."""
    try:
        accounts.check_private(h)
    except Refused:
        raise Refused(403, "This site has no secure connection (https), so your details were not sent. Please call instead.") from None
    if data.get("website"):
        return {}  # a field people do not see: only programs fill it in
    spec = KINDS["enquiries"]
    if data.get("consent") is not True:
        raise Refused(400, "Please agree that the company may keep your details", field="consent")
    if data.get("phone") in (None, ""):
        raise Refused(400, "Phone is needed", field="phone")
    # One visitor must not be able to use up the day for everybody else
    if too_many(("enquiry", accounts.client_of(h)), 20, 86400) or too_many(("enquiry", "all"), 300, 86400):
        raise Refused(429, "Too many requests today. Please call instead.")
    with data_base(write=True) as c:
        company = company_of(c)
        if not owners(c) or not company["enquiries"]:
            raise Refused(403, "This site does not take requests now")
        values = clean_fields(c, spec, {f: data.get(f) for f in ("name", "phone", "email", "event_type", "event_date", "guests", "city", "note") if data.get(f) not in (None, "")}, True)
        row_id = insert(c, "enquiries", {**values, "source": "website", "stage": "new", "consent": f"{datetime.now(INDIA).isoformat(timespec='minutes')} {clean_text(str(data.get('consent_text') or ''), 300)}",
                                         "seen_total": clean(data, "seen_total", money, "Total"), "picture": picture_of(data)})
        if data.get("doc") is not None:
            put_design(c, "enquiry_id", row_id, data["doc"])
    return {}

# ------------------------------------------------------ company, export, example
def save_company(h, data):
    given = data.get("fields") if isinstance(data.get("fields"), dict) else {}
    with data_base(write=True) as c:
        member(h, c, "owner")
        values = {k: clean(given, k, check, k.capitalize()) for k, check in COMPANY.items() if k in given}
        if values.get("name") == "":
            raise Refused(400, "Name is needed", field="name")
        set_meta(c, "company", {**company_of(c), **values})
        return {"company": company_of(c)}

def export(h, data):
    with data_base() as c:
        who = member(h, c, "owner")
        out = {"made": datetime.now(INDIA).isoformat(timespec="seconds"), "company": company_of(c), "prices": price_items(c)}
        for kind in KINDS:
            out[kind] = [r for r in rows(c, kind, who)]
            for r in out[kind]:
                r.pop("picture", None)
        out["designs"] = [{**dict(r), "doc": json.loads(r["doc"])} for r in c.execute("SELECT * FROM crm_designs")]
        return out

def add_example(h, data):
    """Made-up people, marked as such in the name and in the demo column."""
    on = lambda n: (date.fromisoformat(today()) + timedelta(days=n)).isoformat()
    with data_base(write=True) as c:
        me = member(h, c, "owner")["id"]
        if c.execute("SELECT 1 FROM crm_clients WHERE demo = 1").fetchone():
            raise Refused(409, "The example data is already here")
        add = lambda kind, **v: insert(c, kind, v, me, 1)
        for name, kind, when, guests, source, stage, follow in (("Example: Asha", "wedding", 75, 350, "website", "new", 0), ("Example: Bharat", "corporate", 40, 120, "phone", "contacted", -1),
                                                              ("Example: Chitra", "birthday", 25, 60, "instagram", "visit", 2), ("Example: Farhan", "reception", 90, 400, "walk_in", "lost", None)):
            add("enquiries", name=name, phone="00000 00000", city="Jaipur", event_type=kind, event_date=on(when), guests=guests, source=source, stage=stage, follow_up="" if follow is None else on(follow),
                lost_reason="Date not free" if stage == "lost" else "", note="Example data, not a real person")
        client = add("clients", name="Example: Devika and Eshan", phone="00000 00000", city="Jaipur", note="Example data, not a real person")
        asked = add("enquiries", name="Example: Devika and Eshan", phone="00000 00000", city="Jaipur", client_id=client, event_type="wedding", event_date=on(20), guests=300, source="referral", stage="booked", note="Example data, not a real person")
        lines = [{"name": "Stage and backdrop", "details": "Flower backdrop, 6 m wide", "unit": "", "sac": "", "qty": 1, "rate": 85000, "gst": 0}, {"name": "Round tables with chairs", "details": "8 seats each", "unit": "table", "sac": "", "qty": 38, "rate": 1900, "gst": 0},
                 {"name": "Lighting", "details": "Two evenings", "unit": "", "sac": "", "qty": 2, "rate": 22000, "gst": 0}]
        sums = totals(lines, 0, "amount")
        event = add("events", name="Example: Devika and Eshan, wedding", client_id=client, enquiry_id=asked, event_type="wedding", value=sums["total"])
        for name, n, start, end, venue, guests in (("Mehndi", 18, "16:00", "20:00", "Example Garden", 120), ("Sangeet", 19, "19:00", "23:30", "Example Hall", 250), ("Wedding", 20, "18:00", "23:59", "Example Palace", 300)):
            add("functions", event_id=event, name=name, date=on(n), start=start, end=end, venue=venue, guests=guests)
        for title, n, done in (("Confirm the menu", -1, 0), ("Visit the venue", -5, 1), ("Send the seating plan", 9, 0)):
            add("tasks", event_id=event, title=title, due=on(n), done=done)
        for title, share, n in (("Advance", .2, -10), ("Before the event", .6, -1), ("After the event", .2, 22)):
            add("instalments", event_id=event, title=title, amount=round(sums["total"] * share, 2), due=on(n))
        add("receipts", event_id=event, amount=round(sums["total"] * .2, 2), date=on(-10), mode="upi", reference="Example")
        add("quotes", number=f"EXAMPLE-{secrets.token_hex(2)}", version=1, status="accepted", sent=on(-15), enquiry_id=asked, event_id=event, title="Wedding", client_name="Example: Devika and Eshan", event_date=on(20),
            valid_until=on(-1), lines=json.dumps(lines), subtotal=sums["subtotal"], tax=sums["tax"], total=sums["total"])
        for name, work, agreed, paid in (("Example: Flower vendor", "Flowers", 60000, 20000), ("Example: Light and sound", "Lighting", 35000, 0)):
            add("bookings", event_id=event, vendor_id=add("vendors", name=name, work=work, city="Jaipur", note="Example data, not a real vendor"), work=work, agreed=agreed, paid=paid, due=on(15))
    return {}

def remove_example(h, data):
    with data_base(write=True) as c:
        member(h, c, "owner")
        # Something real that was put on an example event would go with it, so it is not removed unasked
        real = sum(c.execute(f"SELECT COUNT(*) FROM crm_{k} WHERE demo = 0 AND event_id IN (SELECT id FROM crm_events WHERE demo = 1)").fetchone()[0] for k in ("functions", "tasks", "bookings", "instalments", "receipts"))
        real += c.execute("SELECT COUNT(*) FROM crm_events WHERE demo = 0 AND client_id IN (SELECT id FROM crm_clients WHERE demo = 1)").fetchone()[0]
        if real and data.get("sure") is not True:
            raise Refused(409, f"{real} of your own entries belong to the example event or client", own=real)
        for kind in reversed(KINDS):
            c.execute(f"DELETE FROM crm_{kind} WHERE demo = 1")
    return {}

# --------------------------------------------- what trellis_server.py calls
POST = {"me": who_am_i, "setup": setup, "dashboard": dashboard, "list": list_rows, "board": board, "open": open_row, "save": save_row, "delete": delete_row, "calendar": calendar,
        "event": make_event, "quote/save": save_quote, "quote/status": quote_status, "quote/version": quote_version, "design": get_design, "design/save": save_design, "places": places,
        "prices": get_prices, "prices/save": save_prices, "prices/history": price_history, "prices/undo": undo_prices, "staff/save": save_staff, "staff/remove": remove_staff,
        "company": save_company, "export": export, "example/add": add_example, "example/remove": remove_example}
POST = {"/api/admin/" + k: v for k, v in POST.items()} | {"/api/enquiry": enquiry, "/api/account/delete-account": delete_account}
RATE = {"/api/enquiry": (5, 600)}  # calls, seconds, for one visitor
accounts.BODY_LIMIT.update({"/api/enquiry": MAX_ENQUIRY, "/api/admin/design/save": MAX_ENQUIRY, "/api/admin/prices/save": 2 * 1024 * 1024, "/api/admin/quote/save": 256 * 1024})

def guarded(work):
    """Before anything of a request is looked at: a safe connection, and somebody of the staff. The route then asks for the role it needs."""
    def run(h, data):
        accounts.check_private(h)
        if work not in (who_am_i, setup):
            with data_base() as c:
                who = member(h, c)
            if too_many(("crm", who["id"]), 900, 300):
                raise Refused(429, "Too many requests. Wait a minute and try again.")
        try:
            return work(h, data)
        except UnicodeEncodeError:  # half of a letter, which the database cannot hold; nothing was written
            raise Refused(400, "The request has a character that cannot be used") from None
    return run

def post_handler(h):
    work = POST.get(h.path)
    return work and (lambda data: accounts.answer(h, guarded(work) if h.path.startswith("/api/admin/") else work, data))

def get(h):
    """Answers a GET of ours and returns True, or returns False."""
    if h.path != "/api/catalog":
        return False
    accounts.answer(h, catalog)
    return True

# ------------------------------------------------------------ command line
def main(args):
    if len(args) != 2 or args[0] != "make-owner":
        return __doc__.strip().split("\n\n")[-1]
    if not os.path.exists(accounts.DB_FILE):
        return f"There is no database at {accounts.DB_FILE}. Start the server and make an account first."
    with data_base(write=True) as c:
        user = c.execute("SELECT id, name FROM users WHERE name_key = ?", (args[1].strip().lower(),)).fetchone()
        if not user:
            return "There is no account with that name. Make one in the studio first, under Share."
        c.execute("INSERT INTO crm_staff VALUES (?, 'owner', ?) ON CONFLICT(user_id) DO UPDATE SET role = 'owner'", (user["id"], now_ms()))
    print(f"{user['name']} is now an owner. Open /admin.html in the browser.")
    return 0

if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
