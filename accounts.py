"""
Accounts and saved designs, in one SQLite file. Standard library only.

trellis_server.py passes requests under /api/account/ and /api/designs here. Every
query about a design names the signed-in user, so nobody can reach another's work.

    python accounts.py reset-password NAME
    python accounts.py backup FILE
"""

import getpass
import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import sys
import threading
import time
import unicodedata
from contextlib import closing, contextmanager

DB_FILE = os.getenv("STUDIO_DB") or os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "studio.db")
SCHEMA_VERSION = 1
SESSION_SECONDS = 30 * 24 * 3600
COOKIE = "studio_session"
MAX_DESIGNS = 200
MAX_DOC = 256 * 1024
KEPT_DELETIONS = 1000  # per user, so another device learns about a deletion
NAME = re.compile(r"[A-Za-z0-9._+-]+(@[A-Za-z0-9.-]+)?")
DESIGN_ID = re.compile(r"[a-z0-9]{4,20}")
WRONG = "The name or the password is not right"

flag = lambda name, default="0": os.getenv(name, default).strip() == "1"

# --------------------------------------------------------------- database
SCHEMA = """
CREATE TABLE users (id TEXT PRIMARY KEY, name TEXT NOT NULL, name_key TEXT NOT NULL UNIQUE, salt BLOB NOT NULL, hash BLOB NOT NULL, created INTEGER NOT NULL);
CREATE TABLE sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
CREATE INDEX sessions_user ON sessions(user_id);
CREATE TABLE designs (user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, id TEXT NOT NULL, name TEXT NOT NULL, room TEXT NOT NULL,
  updated INTEGER NOT NULL, rev INTEGER NOT NULL, deleted INTEGER NOT NULL DEFAULT 0, doc TEXT NOT NULL, PRIMARY KEY (user_id, id));
"""
_ready = set()
_ready_lock = threading.Lock()

def connect():
    c = sqlite3.connect(DB_FILE, timeout=10, isolation_level=None)
    c.row_factory = sqlite3.Row
    c.execute("PRAGMA foreign_keys = ON")
    return c

def prepare():
    with _ready_lock:
        if DB_FILE in _ready and os.path.exists(DB_FILE):
            return
        os.makedirs(os.path.dirname(os.path.abspath(DB_FILE)), exist_ok=True)
        with closing(connect()) as c:
            c.execute("PRAGMA journal_mode = WAL")
            c.execute("BEGIN IMMEDIATE")  # two servers may start together
            version = c.execute("PRAGMA user_version").fetchone()[0]
            if version > SCHEMA_VERSION:
                raise RuntimeError("the database was made by a newer version of the studio")
            if version == 0:
                for statement in SCHEMA.split(";"):
                    c.execute(statement)
                c.execute(f"PRAGMA user_version = {SCHEMA_VERSION}")
            c.execute("COMMIT")
        if os.name == "posix":
            os.chmod(DB_FILE, 0o600)
        _ready.add(DB_FILE)

@contextmanager
def database(write=False):
    """A connection for one request. Writes are one transaction: all or nothing."""
    prepare()
    with closing(connect()) as c:
        if write:
            c.execute("BEGIN IMMEDIATE")
        yield c
        if c.in_transaction:
            c.execute("COMMIT")  # an exception skips this, and closing rolls back

# --------------------------------------------------------------- passwords
_hashing = threading.BoundedSemaphore(4)  # each hash takes 32 MB of memory

def password_hash(password, salt):
    with _hashing:
        return hashlib.scrypt(unicodedata.normalize("NFKC", password).encode("utf-8"), salt=salt, n=2 ** 15, r=8, p=1, maxmem=64 * 1024 * 1024)

_dummy = (secrets.token_bytes(16), secrets.token_bytes(64))

def password_ok(row, password):
    """Does the same work for an unknown name, so the time taken does not reveal names."""
    salt, expected = (row["salt"], row["hash"]) if row else _dummy
    if not isinstance(password, str) or len(password) > 200:
        password, row = "", None
    try:
        found = password_hash(password, salt)
    except UnicodeEncodeError:
        found, row = password_hash("", salt), None
    return hmac.compare_digest(found, expected) and row is not None

def password_problem(password):
    if not isinstance(password, str) or len(password) < 8:
        return "Use at least 8 characters for the password"
    if len(password) > 200:
        return "Keep the password under 200 characters"
    try:
        password.encode("utf-8")
    except UnicodeEncodeError:
        return "The password has a character that cannot be used"
    return None

def set_password(c, user_id, password):
    salt = secrets.token_bytes(16)
    c.execute("UPDATE users SET salt = ?, hash = ? WHERE id = ?", (salt, password_hash(password, salt), user_id))
    c.execute("DELETE FROM sessions WHERE user_id = ?", (user_id,))

# ------------------------------------------------------------- rate limits
_calls = {}
_calls_lock = threading.Lock()

def too_many(key, limit, window):
    now = time.monotonic()
    with _calls_lock:
        if len(_calls) > 20000:
            for k in [k for k, (end, _) in _calls.items() if end < now]:
                del _calls[k]
        recent = [t for t in _calls.get(key, (0, []))[1] if now - t < window]
        full = len(recent) >= limit
        if not full:
            recent.append(now)
        _calls[key] = (now + window, recent)
    return full

# --------------------------------------------------------------- requests
class Refused(Exception):
    def __init__(self, code, message, **extra):
        super().__init__(message)
        self.code, self.body = code, {"status": "error", "message": message, **extra}

loopback = lambda address: address == "::1" or address.startswith("127.") or address.startswith("::ffff:127.")

def client_of(h):
    """The visitor's address. Behind a trusted proxy it is the one the proxy added last."""
    forwarded = h.headers.get("X-Forwarded-For", "") if flag("STUDIO_TRUST_PROXY") else ""
    return forwarded.split(",")[-1].strip()[:60] or h.client_address[0]

def is_https(h):
    return flag("STUDIO_HTTPS") or (flag("STUDIO_TRUST_PROXY") and h.headers.get("X-Forwarded-Proto", "").strip().lower() == "https")

def check_private(h):
    """Passwords must not cross a network in the clear."""
    local = loopback(client_of(h)) and (flag("STUDIO_TRUST_PROXY") or not h.headers.get("X-Forwarded-For"))
    if not (is_https(h) or local or flag("STUDIO_ALLOW_HTTP")):
        raise Refused(403, "Accounts need a secure connection (https). Ask the person who runs this site to turn it on.")

def same_origin(h):
    """A browser names the calling site in Origin. No header means it is not a page from elsewhere."""
    origin = h.headers.get("Origin")
    return origin is None or origin.lower() in {f"{scheme}://{h.headers.get('Host', '').lower()}" for scheme in ("http", "https")}

token_hash = lambda token: hashlib.sha256(token.encode("utf-8", "replace")).hexdigest()

def token_of(h):
    for part in h.headers.get("Cookie", "").split(";"):
        name, _, value = part.strip().partition("=")
        if name == COOKIE and value:
            return value
    return None

def cookie(h, token, seconds):
    return {"Set-Cookie": f"{COOKIE}={token}; Path=/; Max-Age={seconds}; HttpOnly; SameSite=Strict" + ("; Secure" if is_https(h) else "")}

def find_user(h, c):
    token = token_of(h)
    row = token and c.execute("SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires > ?",
                              (token_hash(token), int(time.time()))).fetchone()
    # A tab opened before somebody else signed in must not write into the new account
    expected = h.headers.get("X-Studio-User")
    return None if row and expected and expected != row["id"] else row

def need_user(h, c):
    row = find_user(h, c)
    if not row:
        raise Refused(401, "Sign in again")
    return row

def start_session(h, c, user_id):
    token, now = secrets.token_urlsafe(32), int(time.time())
    c.execute("DELETE FROM sessions WHERE expires <= ? OR token_hash = ?", (now, token_hash(token_of(h) or "")))
    c.execute("INSERT INTO sessions VALUES (?, ?, ?)", (token_hash(token), user_id, now + SESSION_SECONDS))
    return cookie(h, token, SESSION_SECONDS)

public = lambda row: {"id": row["id"], "name": row["name"]}

def register(h, data):
    check_private(h)
    if not flag("STUDIO_REGISTRATION", "1"):
        raise Refused(403, "New accounts are switched off on this site")
    name = data.get("name").strip() if isinstance(data.get("name"), str) else ""
    if not 3 <= len(name) <= 40 or not NAME.fullmatch(name):
        raise Refused(400, "Use 3 to 40 letters, digits, dots or dashes for the name, or an email address", field="name")
    problem = password_problem(data.get("password"))
    if problem:
        raise Refused(400, problem, field="password")
    if too_many(("register", client_of(h)), 5, 3600):
        raise Refused(429, "Too many new accounts from here. Try again in an hour.")
    salt = secrets.token_bytes(16)
    user = {"id": secrets.token_hex(8), "name": name}
    hashed = password_hash(data["password"], salt)
    with database(write=True) as c:
        try:
            c.execute("INSERT INTO users VALUES (?, ?, ?, ?, ?, ?)", (user["id"], name, name.lower(), salt, hashed, int(time.time())))
        except sqlite3.IntegrityError:
            raise Refused(409, "That name is taken. Choose another one.", field="name") from None
        headers = start_session(h, c, user["id"])
    return {"user": user}, headers

def login(h, data):
    check_private(h)
    name = data.get("name").strip().lower() if isinstance(data.get("name"), str) else ""
    if too_many(("login", client_of(h)), 10, 300) or too_many(("login-name", name[:40]), 100, 300):
        raise Refused(429, "Too many tries. Wait 5 minutes and try again.")
    with database() as c:
        row = c.execute("SELECT * FROM users WHERE name_key = ?", (name,)).fetchone() if NAME.fullmatch(name) else None
    if not password_ok(row, data.get("password")):
        raise Refused(401, WRONG)
    with database(write=True) as c:
        # The password may have been changed while this one was being checked
        if not c.execute("SELECT 1 FROM users WHERE id = ? AND hash = ?", (row["id"], row["hash"])).fetchone():
            raise Refused(401, WRONG)
        return {"user": public(row)}, start_session(h, c, row["id"])

def logout(h, data):
    token = token_of(h)
    if token:
        with database(write=True) as c:
            c.execute("DELETE FROM sessions WHERE token_hash = ?", (token_hash(token),))
    return {}, cookie(h, "", 0)

def me(h):
    user = None
    if token_of(h):
        with database() as c:
            user = find_user(h, c)
    return {"user": public(user) if user else None, "registration": flag("STUDIO_REGISTRATION", "1")}

def confirmed_user(h, data):
    """The signed-in user, after asking for the password once more."""
    check_private(h)
    with database() as c:
        row = need_user(h, c)
    if too_many(("confirm", row["id"]), 10, 300):
        raise Refused(429, "Too many tries. Wait 5 minutes and try again.")
    if not password_ok(row, data.get("password")):
        raise Refused(403, "The password is not right", field="password")
    return row

def change_password(h, data):
    problem = password_problem(data.get("new_password"))
    if problem:
        raise Refused(400, problem, field="new_password")
    row = confirmed_user(h, data)
    with database(write=True) as c:
        need_user(h, c)
        set_password(c, row["id"], data["new_password"])
        return {}, start_session(h, c, row["id"])

def delete_account(h, data):
    row = confirmed_user(h, data)
    with database(write=True) as c:
        need_user(h, c)
        c.execute("DELETE FROM users WHERE id = ?", (row["id"],))
    return {}, cookie(h, "", 0)

# ----------------------------------------------------------------- designs
def design_user(h, c):
    row = need_user(h, c)
    if too_many(("designs", row["id"]), 600, 300):
        raise Refused(429, "Too many requests. Wait a minute and try again.")
    return row["id"]

def list_designs(h):
    with database() as c:
        user = design_user(h, c)
        rows = c.execute("SELECT id, name, room, updated, rev, deleted FROM designs WHERE user_id = ? ORDER BY updated DESC", (user,)).fetchall()
    return {"designs": [{k: r[k] for k in ("id", "name", "room", "updated", "rev")} for r in rows if not r["deleted"]],
            "deleted": [r["id"] for r in rows if r["deleted"]]}

def get_design(h, design_id):
    with database() as c:
        row = c.execute("SELECT * FROM designs WHERE user_id = ? AND id = ? AND deleted = 0", (design_user(h, c), design_id)).fetchone()
    if not row:
        raise Refused(404, "This design is not in your account")
    return {"id": row["id"], "rev": row["rev"], "updated": row["updated"], "doc": json.loads(row["doc"])}

def id_and_rev(data):
    design_id, rev = data.get("id"), data.get("base_rev")
    if not isinstance(design_id, str) or not DESIGN_ID.fullmatch(design_id):
        raise Refused(400, "The design has a wrong id")
    if type(rev) is not int or not 0 <= rev < 2 ** 53:
        raise Refused(400, "base_rev must be a whole number")
    return design_id, rev

def check_rev(row, rev):
    live = row["rev"] if row and not row["deleted"] else 0
    if rev != live:
        raise Refused(409, "This design was changed somewhere else", rev=live, updated=row["updated"] if live else 0)

def save_design(h, data):
    design_id, base = id_and_rev(data)
    doc = data.get("doc")
    if not isinstance(doc, dict) or not isinstance(doc.get("state"), dict):
        raise Refused(400, "This is not a design")
    try:
        text = json.dumps(doc, separators=(",", ":"), allow_nan=False)
    except (ValueError, RecursionError):
        raise Refused(400, "This is not a design") from None
    if len(text) > MAX_DOC:
        raise Refused(413, "This design is too big for the account")
    name = str(doc.get("name") or "")[:60].encode("utf-8", "ignore").decode("utf-8")
    room = doc["state"].get("roomType")
    room = room if isinstance(room, str) and re.fullmatch(r"[a-z]{1,20}", room) else ""
    now = int(time.time() * 1000)
    with database(write=True) as c:
        user = design_user(h, c)
        row = c.execute("SELECT rev, deleted, updated FROM designs WHERE user_id = ? AND id = ?", (user, design_id)).fetchone()
        check_rev(row, base)
        if base == 0 and c.execute("SELECT COUNT(*) FROM designs WHERE user_id = ? AND deleted = 0", (user,)).fetchone()[0] >= MAX_DESIGNS:
            raise Refused(403, f"Your account is full: it holds {MAX_DESIGNS} designs. Delete one you do not need.")
        rev = (row["rev"] if row else 0) + 1
        c.execute("INSERT OR REPLACE INTO designs VALUES (?, ?, ?, ?, ?, ?, 0, ?)", (user, design_id, name, room, now, rev, text))
    return {"rev": rev, "updated": now}

def delete_design(h, data):
    design_id, base = id_and_rev(data)
    with database(write=True) as c:
        user = design_user(h, c)
        row = c.execute("SELECT rev, deleted, updated FROM designs WHERE user_id = ? AND id = ?", (user, design_id)).fetchone()
        if row and not row["deleted"]:
            check_rev(row, base)
            c.execute("UPDATE designs SET deleted = 1, doc = '', name = '', rev = rev + 1, updated = ? WHERE user_id = ? AND id = ?", (int(time.time() * 1000), user, design_id))
            c.execute("DELETE FROM designs WHERE user_id = ? AND deleted = 1 AND id NOT IN (SELECT id FROM designs WHERE user_id = ? AND deleted = 1 ORDER BY updated DESC LIMIT ?)", (user, user, KEPT_DELETIONS))
    return {}

# --------------------------------------------- what trellis_server.py calls
POST = {
    "/api/account/register": register, "/api/account/login": login, "/api/account/logout": logout,
    "/api/account/change-password": change_password, "/api/account/delete-account": delete_account,
    "/api/designs/save": save_design, "/api/designs/delete": delete_design,
}
BODY_LIMIT = {"/api/designs/save": MAX_DOC + 4096}

def answer(h, work, *args):
    try:
        result = work(h, *args)
        data, headers = result if isinstance(result, tuple) else (result, {})
        h.reply({"status": "success", **data}, headers=headers)
    except Refused as e:
        h.reply(e.body, e.code)

def post_handler(h):
    work = POST.get(h.path)
    return work and (lambda data: answer(h, work, data))

def get(h):
    """Answers a GET of ours and returns True, or returns False."""
    one = re.fullmatch(r"/api/designs/([a-z0-9]{4,20})", h.path)
    work = (me,) if h.path == "/api/account/me" else (list_designs,) if h.path == "/api/designs" else (get_design, one[1]) if one else None
    if work:
        answer(h, *work)
    return bool(work)

# ------------------------------------------------------------ command line
def main(args):
    if len(args) != 2 or args[0] not in ("reset-password", "backup"):
        return __doc__.strip().split("\n\n")[-1]
    if not os.path.exists(DB_FILE):
        return f"There is no database at {DB_FILE}"
    if args[0] == "backup":
        if os.path.exists(args[1]):
            return f"{args[1]} already exists. Choose a new file name."
        prepare()
        with closing(connect()) as source, closing(sqlite3.connect(args[1])) as target:
            source.backup(target)
        print(f"Saved to {args[1]}")
        return 0
    with database() as c:
        row = c.execute("SELECT * FROM users WHERE name_key = ?", (args[1].strip().lower(),)).fetchone()
    if not row:
        return "There is no account with that name"
    password = getpass.getpass("New password: ")
    problem = password_problem(password)
    if problem:
        return problem
    if getpass.getpass("Again: ") != password:
        return "The two passwords are not the same"
    with database(write=True) as c:
        set_password(c, row["id"], password)
    print("Password changed. The account is signed out everywhere.")
    return 0

if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
