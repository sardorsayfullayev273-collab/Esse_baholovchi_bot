# -*- coding: utf-8 -*-
"""v138 / APK 1-bosqich: login-parol bilan kirish (Telegramsiz ham, Telegram hisobiga bog'langan ham).
• Bog'langan hisob (kind='tg'): botda /app → bir martalik kod (10 daqiqa) → ilovada kod + login + parol. Foydalanuvchi ID si Telegram ID bilan BIR XIL —
  bepul tekshiruvlar, to'lovlar, natijalar bot va ilovada umumiy.
• Mustaqil hisob (kind='solo'): kodsiz ro'yxatdan o'tish (APP_OPEN_SIGNUP=0 bilan o'chiriladi). ID: APP_ID_BASE + n (Telegram ID bilan to'qnashmaydi).
• Token: tasodifiy 256 bit, bazada faqat SHA-256 hash; amal qilish muddati APP_TOKEN_DAYS (90); har hisobda eng ko'pi bilan MAX_DEVICES ta qurilma.
• Parol: PBKDF2-SHA256. Noto'g'ri parolga qarshi: login bo'yicha 8 ta xatodan keyin 15 daqiqa blok.
Mavjud 100+ API yo'li o'zgarmaydi: bot-1-1.py dagi _user() sarlavhadagi X-App-Token ni ham tushunadi."""
import hashlib, hmac, os, re, secrets, time
from datetime import datetime, timezone, timedelta

APP_ID_BASE = 7_000_000_000_000          # Telegram ID lardan ancha yuqori; JS Number (2^53) ichida
TOKEN_DAYS = int(os.getenv("APP_TOKEN_DAYS", "90") or 90)
MAX_DEVICES = int(os.getenv("APP_MAX_DEVICES", "3") or 3)
CODE_TTL = 600
OPEN_SIGNUP = os.getenv("APP_OPEN_SIGNUP", "1") != "0"
PBKDF_ITERS = 120_000
FAIL_MAX, FAIL_LOCK = 8, 900
LOGIN_RE = re.compile(r"^[a-z0-9_.]{4,24}$")
_C = {"db": None, "on_solo": None, "signup_ok": None}


def configure(get_db, on_solo=None, signup_ok=None):
    """signup_ok: () -> bool — admin panelidan «ro'yxatdan o'tish ochiq/yopiq» (app_config)."""
    _C["db"] = get_db; _C["on_solo"] = on_solo; _C["signup_ok"] = signup_ok


def _now(): return datetime.now(timezone.utc)
def _iso(d=None): return (d or _now()).isoformat(timespec="seconds")


def init():
    with _C["db"]() as c:
        c.execute("CREATE TABLE IF NOT EXISTS app_account(user_id INTEGER PRIMARY KEY, login TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, pw_hash TEXT NOT NULL, kind TEXT NOT NULL, created_at TEXT NOT NULL)")
        c.execute("CREATE TABLE IF NOT EXISTS app_seq(id INTEGER PRIMARY KEY AUTOINCREMENT)")
        c.execute("CREATE TABLE IF NOT EXISTS app_token(th TEXT PRIMARY KEY, user_id INTEGER NOT NULL, device TEXT, created_at TEXT NOT NULL, last_at TEXT NOT NULL, expires_at TEXT NOT NULL)")
        c.execute("CREATE INDEX IF NOT EXISTS app_token_u ON app_token(user_id)")
        c.execute("CREATE TABLE IF NOT EXISTS app_code(code TEXT PRIMARY KEY, user_id INTEGER NOT NULL, exp REAL NOT NULL)")
        c.execute("CREATE TABLE IF NOT EXISTS app_fail(k TEXT PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0, until REAL NOT NULL DEFAULT 0)")
        c.commit()


class AuthErr(Exception):
    def __init__(self, status, msg): self.status = status; self.msg = msg


def _hash(pw, salt): return hashlib.pbkdf2_hmac("sha256", pw.encode("utf-8"), bytes.fromhex(salt), PBKDF_ITERS).hex()
def _th(tok): return hashlib.sha256(tok.encode()).hexdigest()


def _norm_login(x):
    x = str(x or "").strip().lower()
    if not LOGIN_RE.match(x): raise AuthErr(400, "Login 4–24 belgi: lotin harflari, raqam, nuqta yoki pastki chiziq.")
    return x


def _check_pw(p):
    p = str(p or "")
    if len(p) < 6: raise AuthErr(400, "Parol kamida 6 belgi bo‘lsin.")
    if len(p) > 64: raise AuthErr(400, "Parol juda uzun (64 belgigacha).")
    return p


def new_code(uid):
    """Botdagi /app: 6 xonali bir martalik kod (10 daqiqa). Eski kodlar bekor qilinadi."""
    code = "%06d" % secrets.randbelow(1_000_000)
    with _C["db"]() as c:
        c.execute("DELETE FROM app_code WHERE user_id=? OR exp<?", (int(uid), time.time()))
        while c.execute("SELECT 1 FROM app_code WHERE code=?", (code,)).fetchone(): code = "%06d" % secrets.randbelow(1_000_000)
        c.execute("INSERT INTO app_code(code,user_id,exp) VALUES(?,?,?)", (code, int(uid), time.time() + CODE_TTL)); c.commit()
    return code


def _take_code(c, code):
    r = c.execute("SELECT user_id, exp FROM app_code WHERE code=?", (str(code).strip(),)).fetchone()
    if not r or r[1] < time.time(): return None
    c.execute("DELETE FROM app_code WHERE code=?", (str(code).strip(),)); return int(r[0])


def _issue(c, uid, device):
    tok = secrets.token_urlsafe(32); ts = _now()
    c.execute("INSERT INTO app_token(th,user_id,device,created_at,last_at,expires_at) VALUES(?,?,?,?,?,?)",
              (_th(tok), int(uid), str(device or "")[:60], _iso(ts), _iso(ts), _iso(ts + timedelta(days=TOKEN_DAYS))))
    old = c.execute("SELECT th FROM app_token WHERE user_id=? ORDER BY created_at DESC, rowid DESC LIMIT -1 OFFSET ?", (int(uid), MAX_DEVICES)).fetchall()
    for (h,) in old: c.execute("DELETE FROM app_token WHERE th=?", (h,))
    return tok


def register(login, password, code="", device=""):
    login = _norm_login(login); password = _check_pw(password); code = str(code or "").strip()
    with _C["db"]() as c:
        if code:
            uid = _take_code(c, code)
            if uid is None: raise AuthErr(400, "Kod noto‘g‘ri yoki muddati o‘tgan. Botda /app ni qayta bosing.")
            kind = "tg"
        else:
            if not OPEN_SIGNUP or (_C["signup_ok"] and not _C["signup_ok"]()): raise AuthErr(403, "Ro‘yxatdan o‘tish uchun botda /app ni bosib, kod oling.")
            uid = None; kind = "solo"
        own = c.execute("SELECT login FROM app_account WHERE user_id=?", (uid,)).fetchone() if uid else None
        taken = c.execute("SELECT user_id FROM app_account WHERE login=?", (login,)).fetchone()
        if taken and (uid is None or int(taken[0]) != uid): raise AuthErr(409, "Bu login band. Boshqasini tanlang.")
        salt = secrets.token_hex(16); ph = _hash(password, salt)
        if uid is None:
            seq = c.execute("INSERT INTO app_seq DEFAULT VALUES").lastrowid; uid = APP_ID_BASE + int(seq)
            c.execute("INSERT INTO app_account(user_id,login,salt,pw_hash,kind,created_at) VALUES(?,?,?,?,?,?)", (uid, login, salt, ph, kind, _iso()))
            fresh = True
        elif own:   # bog'langan hisob: kod bilan parolni/loginni yangilash (parolni unutgan holat)
            c.execute("UPDATE app_account SET login=?, salt=?, pw_hash=? WHERE user_id=?", (login, salt, ph, uid))
            c.execute("DELETE FROM app_token WHERE user_id=?", (uid,)); fresh = False
        else:
            c.execute("INSERT INTO app_account(user_id,login,salt,pw_hash,kind,created_at) VALUES(?,?,?,?,?,?)", (uid, login, salt, ph, kind, _iso())); fresh = True
        tok = _issue(c, uid, device); c.commit()
    if fresh and kind == "solo" and _C["on_solo"]:
        try: _C["on_solo"](uid, login)
        except Exception: pass
    return {"ok": True, "token": tok, "uid": uid, "login": login, "kind": kind}


def _locked(c, key):
    r = c.execute("SELECT n, until FROM app_fail WHERE k=?", (key,)).fetchone()
    return bool(r and r[1] > time.time())


def login(login, password, device=""):
    try: lg = _norm_login(login)
    except AuthErr: raise AuthErr(401, "Login yoki parol noto‘g‘ri.")
    key = "acc:" + lg
    with _C["db"]() as c:
        if _locked(c, key): raise AuthErr(429, "Juda ko‘p xato urinish. 15 daqiqadan keyin qayta urinib ko‘ring.")
        r = c.execute("SELECT user_id, salt, pw_hash, kind FROM app_account WHERE login=?", (lg,)).fetchone()
        good = bool(r) and hmac.compare_digest(_hash(str(password or ""), r[1]), r[2])
        if not good:
            if not r: _hash("x", "00" * 16)   # vaqt farqi bilan login mavjudligini bildirmaslik
            n = (c.execute("SELECT n FROM app_fail WHERE k=?", (key,)).fetchone() or [0])[0] + 1
            c.execute("INSERT OR REPLACE INTO app_fail(k,n,until) VALUES(?,?,?)", (key, 0 if n >= FAIL_MAX else n, time.time() + FAIL_LOCK if n >= FAIL_MAX else 0)); c.commit()
            raise AuthErr(401, "Login yoki parol noto‘g‘ri.")
        c.execute("DELETE FROM app_fail WHERE k=?", (key,))
        tok = _issue(c, r[0], device); c.commit()
    return {"ok": True, "token": tok, "uid": int(r[0]), "login": lg, "kind": r[3]}


def verify_token(tok):
    """-> {'user_id','login','kind'} yoki None. last_at 10 daqiqada bir marta yangilanadi (har so'rovda yozmaslik uchun)."""
    tok = str(tok or "").strip()
    if len(tok) < 20 or len(tok) > 100: return None
    h = _th(tok)
    with _C["db"]() as c:
        r = c.execute("SELECT t.user_id, t.expires_at, t.last_at, a.login, a.kind FROM app_token t JOIN app_account a ON a.user_id=t.user_id WHERE t.th=?", (h,)).fetchone()
        if not r: return None
        try: exp = datetime.fromisoformat(r[1])
        except Exception: return None
        if exp < _now(): c.execute("DELETE FROM app_token WHERE th=?", (h,)); c.commit(); return None
        try: stale = (_now() - datetime.fromisoformat(r[2])).total_seconds() > 600
        except Exception: stale = True
        if stale: c.execute("UPDATE app_token SET last_at=? WHERE th=?", (_iso(), h)); c.commit()
    return {"user_id": int(r[0]), "login": r[3], "kind": r[4]}


def logout(tok):
    with _C["db"]() as c: c.execute("DELETE FROM app_token WHERE th=?", (_th(tok),)); c.commit()


def change_password(uid, old, new):
    new = _check_pw(new)
    with _C["db"]() as c:
        r = c.execute("SELECT salt, pw_hash FROM app_account WHERE user_id=?", (int(uid),)).fetchone()
        if not r or not hmac.compare_digest(_hash(str(old or ""), r[0]), r[1]): raise AuthErr(401, "Joriy parol noto‘g‘ri.")
        salt = secrets.token_hex(16); c.execute("UPDATE app_account SET salt=?, pw_hash=? WHERE user_id=?", (salt, _hash(new, salt), int(uid))); c.commit()


def devices(uid):
    with _C["db"]() as c:
        rows = c.execute("SELECT device, created_at, last_at FROM app_token WHERE user_id=? ORDER BY created_at DESC", (int(uid),)).fetchall()
    return [{"device": r[0], "created": r[1], "last": r[2]} for r in rows]


def handle_public(path, body, ip=""):
    """Tokensiz yo'llar: /api/app/register, /api/app/login -> (status, dict)."""
    try:
        if path == "/api/app/register": return 200, register(body.get("login"), body.get("password"), body.get("code"), body.get("device"))
        if path == "/api/app/login": return 200, login(body.get("login"), body.get("password"), body.get("device"))
    except AuthErr as e: return e.status, {"ok": False, "error": e.msg}
    return 404, {"ok": False, "error": "Topilmadi."}


def handle_auth(path, body, uid, token=""):
    """Token yoki Telegram bilan kirganlar uchun: /api/app/me, /logout, /passwd -> (status, dict)."""
    try:
        if path == "/api/app/me":
            with _C["db"]() as c: r = c.execute("SELECT login, kind FROM app_account WHERE user_id=?", (int(uid),)).fetchone()
            return 200, {"ok": True, "uid": int(uid), "login": r[0] if r else None, "kind": r[1] if r else None, "devices": devices(uid), "has_account": bool(r)}
        if path == "/api/app/logout":
            if token: logout(token)
            return 200, {"ok": True}
        if path == "/api/app/passwd":
            change_password(uid, body.get("old"), body.get("new")); return 200, {"ok": True}
    except AuthErr as e: return e.status, {"ok": False, "error": e.msg}
    return 404, {"ok": False, "error": "Topilmadi."}
