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
MAX_DEVICES = int(os.getenv("APP_MAX_DEVICES", "2") or 2)   # v141: bitta login — ko'pi bilan 2 ta qurilma
CODE_TTL = 600
OPEN_SIGNUP = os.getenv("APP_OPEN_SIGNUP", "1") != "0"   # v165: ochiq ro'yxatdan o'tish standart OCHIQ (bepul daraja). Yopish: APP_OPEN_SIGNUP=0 yoki admin sozlamasi
PBKDF_ITERS = 120_000
FAIL_MAX, FAIL_LOCK = 8, 900
LOGIN_RE = re.compile(r"^[a-z0-9_.]{4,24}$")
_C = {"db": None, "on_solo": None, "signup_ok": None, "admin_id": None}


def configure(get_db, on_solo=None, signup_ok=None, admin_id=None):
    """signup_ok: () -> bool — admin panelidan «ro'yxatdan o'tish ochiq/yopiq» (app_config)."""
    _C["db"] = get_db; _C["on_solo"] = on_solo; _C["signup_ok"] = signup_ok
    try: _C["admin_id"] = int(admin_id) if admin_id else None
    except Exception: _C["admin_id"] = None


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
        for col, typ in (("expires_at", "TEXT"), ("blocked", "INTEGER NOT NULL DEFAULT 0"), ("note", "TEXT"), ("plan_until", "TEXT"), ("plan", "TEXT"), ("name", "TEXT"), ("last_login", "TEXT"), ("logins", "INTEGER NOT NULL DEFAULT 0")):   # v141: admin beradigan hisob: muddat, blok, izoh
            try: c.execute("ALTER TABLE app_account ADD COLUMN %s %s" % (col, typ))
            except Exception: pass
        c.commit()


class AuthErr(Exception):
    def __init__(self, status, msg): self.status = status; self.msg = msg


def _hash(pw, salt): return hashlib.pbkdf2_hmac("sha256", pw.encode("utf-8"), bytes.fromhex(salt), PBKDF_ITERS).hex()
def _th(tok): return hashlib.sha256(tok.encode()).hexdigest()


def phone_norm(x):
    """+998 90 123 45 67 / 90 123 45 67 / 998901234567 -> '998901234567' (aks holda None)."""
    raw = str(x or "").strip()
    if not raw or not re.fullmatch(r"[\d\s()+-]+", raw): return None
    d = re.sub(r"\D", "", raw)
    if len(d) == 9: d = "998" + d
    return d if re.fullmatch(r"998\d{9}", d) else None


def clean_name(x, required=True):
    """v201: ism — 2–40 belgi, harflar, bo'shliq, apostrof, tire. Bo'sh bo'lsa (required) xato."""
    n = re.sub(r"\s+", " ", str(x or "").strip())
    if not n:
        if required: raise AuthErr(400, "Ismingizni kiriting.")
        return ""
    if len(n) < 2 or len(n) > 40 or not re.fullmatch(r"[^\W\d_](?:[^\W\d_]|[ '’ʻʼ‘`.\-]){1,39}", n):
        raise AuthErr(400, "Ismni harflar bilan yozing (2–40 belgi).")
    return n


def short_name(n):
    """Boshqalarga ko'rinadigan ko'rinish: 'Sardor Sayfullayev' -> 'Sardor S.'"""
    p = str(n or "").split()
    if not p: return ""
    return p[0] if len(p) == 1 else "%s %s." % (p[0], p[-1][0].upper())


def _norm_login(x):
    ph = phone_norm(x)
    if ph: return ph
    x = str(x or "").strip().lower()
    if not LOGIN_RE.match(x): raise AuthErr(400, "Login 4–24 belgi: lotin harflari, raqam, nuqta yoki pastki chiziq.")
    return x


def _check_pw(p):
    p = str(p or "")
    if len(p) < 6: raise AuthErr(400, "Parol kamida 6 belgi bo‘lsin.")
    if len(p) > 64: raise AuthErr(400, "Parol juda uzun (64 belgigacha).")
    return p


def new_code(uid):
    """Botdagi /app: 6 xonali bir martalik kod (10 daqiqa). Eski kodlar bekor qilinadi.
    v141: kod FAQAT admin uchun (admin hisobi Telegram ID ga bog'lanadi). Boshqalarga None — ularga login-parolni admin beradi."""
    if _C["admin_id"] and int(uid) != _C["admin_id"]: return None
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


def register(login, password, code="", device="", name=""):
    login = _norm_login(login); password = _check_pw(password); code = str(code or "").strip()
    name = clean_name(name, required=not code)   # v201: o'zi ro'yxatdan o'tishda ism majburiy
    with _C["db"]() as c:
        if code:
            uid = _take_code(c, code)
            if uid is None: raise AuthErr(400, "Kod noto‘g‘ri yoki muddati o‘tgan. Botda /app ni qayta bosing.")
            kind = "tg"
        else:
            if not OPEN_SIGNUP or (_C["signup_ok"] and not _C["signup_ok"]()): raise AuthErr(403, "Ro‘yxatdan o‘tish yopiq. Login va parolni admin beradi.")
            uid = None; kind = "solo"
            if not re.fullmatch(r"998\d{9}", login): raise AuthErr(400, "Telefon raqamingizni kiriting: +998 90 123 45 67")
        own = c.execute("SELECT login FROM app_account WHERE user_id=?", (uid,)).fetchone() if uid else None
        taken = c.execute("SELECT user_id FROM app_account WHERE login=?", (login,)).fetchone()
        if taken and (uid is None or int(taken[0]) != uid): raise AuthErr(409, "Bu login band. Boshqasini tanlang.")
        salt = secrets.token_hex(16); ph = _hash(password, salt)
        if uid is None:
            seq = c.execute("INSERT INTO app_seq DEFAULT VALUES").lastrowid; uid = APP_ID_BASE + int(seq)
            c.execute("INSERT INTO app_account(user_id,login,salt,pw_hash,kind,created_at,name) VALUES(?,?,?,?,?,?,?)", (uid, login, salt, ph, kind, _iso(), name))
            fresh = True
        elif own:   # bog'langan hisob: kod bilan parolni/loginni yangilash (parolni unutgan holat)
            c.execute("UPDATE app_account SET login=?, salt=?, pw_hash=?, name=COALESCE(NULLIF(?,''), name) WHERE user_id=?", (login, salt, ph, name, uid))
            c.execute("DELETE FROM app_token WHERE user_id=?", (uid,)); fresh = False
        else:
            c.execute("INSERT INTO app_account(user_id,login,salt,pw_hash,kind,created_at,name) VALUES(?,?,?,?,?,?,?)", (uid, login, salt, ph, kind, _iso(), name)); fresh = True
        tok = _issue(c, uid, device); c.commit()
    if fresh and kind == "solo" and _C["on_solo"]:
        try: _C["on_solo"](uid, login)
        except Exception: pass
    return {"ok": True, "token": tok, "uid": uid, "login": login, "kind": kind, "name": name}


def _status_err(expires_at, blocked):
    """Hisob faolmi? Xato matni yoki None."""
    if blocked: return "Hisobingiz bloklangan. Admin bilan bog‘laning."
    return None   # v165: muddati tugagan hisob bloklanmaydi — bepul darajaga tushadi (to'lov ilova ichida)


def _locked(c, key):
    r = c.execute("SELECT n, until FROM app_fail WHERE k=?", (key,)).fetchone()
    return bool(r and r[1] > time.time())


def login(login, password, device=""):
    try: lg = _norm_login(login)
    except AuthErr: raise AuthErr(401, "Login yoki parol noto‘g‘ri.")
    key = "acc:" + lg
    with _C["db"]() as c:
        if _locked(c, key): raise AuthErr(429, "Juda ko‘p xato urinish. 15 daqiqadan keyin qayta urinib ko‘ring.")
        r = c.execute("SELECT user_id, salt, pw_hash, kind, expires_at, blocked, name FROM app_account WHERE login=?", (lg,)).fetchone()
        good = bool(r) and hmac.compare_digest(_hash(str(password or ""), r[1]), r[2])
        if not good:
            if not r: _hash("x", "00" * 16)   # vaqt farqi bilan login mavjudligini bildirmaslik
            n = (c.execute("SELECT n FROM app_fail WHERE k=?", (key,)).fetchone() or [0])[0] + 1
            c.execute("INSERT OR REPLACE INTO app_fail(k,n,until) VALUES(?,?,?)", (key, 0 if n >= FAIL_MAX else n, time.time() + FAIL_LOCK if n >= FAIL_MAX else 0)); c.commit()
            raise AuthErr(401, "Login yoki parol noto‘g‘ri.")
        c.execute("DELETE FROM app_fail WHERE k=?", (key,))
        err = _status_err(r[4], r[5])
        if err: c.commit(); raise AuthErr(403, err)
        tok = _issue(c, r[0], device)
        try: c.execute("UPDATE app_account SET last_login=?, logins=COALESCE(logins,0)+1 WHERE user_id=?", (_iso(), int(r[0])))
        except Exception: pass
        c.commit()
    return {"ok": True, "token": tok, "uid": int(r[0]), "login": lg, "kind": r[3], "expires_at": r[4], "name": r[6] or "", "needs_name": not (r[6] or "").strip()}


def verify_token(tok):
    """-> {'user_id','login','kind'} yoki None. last_at 10 daqiqada bir marta yangilanadi (har so'rovda yozmaslik uchun)."""
    tok = str(tok or "").strip()
    if len(tok) < 20 or len(tok) > 100: return None
    h = _th(tok)
    with _C["db"]() as c:
        r = c.execute("SELECT t.user_id, t.expires_at, t.last_at, a.login, a.kind, a.expires_at, a.blocked FROM app_token t JOIN app_account a ON a.user_id=t.user_id WHERE t.th=?", (h,)).fetchone()
        if not r: return None
        try: exp = datetime.fromisoformat(r[1])
        except Exception: return None
        if exp < _now(): c.execute("DELETE FROM app_token WHERE th=?", (h,)); c.commit(); return None
        if _status_err(r[5], r[6]): return None   # v141: muddati tugagan yoki bloklangan hisob — token ishlamaydi
        try: stale = (_now() - datetime.fromisoformat(r[2])).total_seconds() > 600
        except Exception: stale = True
        if stale: c.execute("UPDATE app_token SET last_at=? WHERE th=?", (_iso(), h)); c.commit()
    return {"user_id": int(r[0]), "login": r[3], "kind": r[4], "expires_at": r[5]}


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
        if path == "/api/app/register": return 200, register(body.get("login"), body.get("password"), body.get("code"), body.get("device"), body.get("name"))
        if path == "/api/app/login": return 200, login(body.get("login"), body.get("password"), body.get("device"))
        if path == "/api/app/forgot":   # v209: parol tiklash so'rovi (adminga)
            import app_grow
            try: return 200, app_grow.forgot(body.get("login"), ip)
            except app_grow.GErr as e: return e.status, {"ok": False, "error": e.msg}
    except AuthErr as e: return e.status, {"ok": False, "error": e.msg}
    return 404, {"ok": False, "error": "Topilmadi."}


def handle_auth(path, body, uid, token=""):
    """Token yoki Telegram bilan kirganlar uchun: /api/app/me, /logout, /passwd -> (status, dict)."""
    try:
        if path == "/api/app/me":
            with _C["db"]() as c: r = c.execute("SELECT login, kind, expires_at, name FROM app_account WHERE user_id=?", (int(uid),)).fetchone()
            return 200, {"ok": True, "uid": int(uid), "name": (r[3] or "") if r else "", "needs_name": bool(r) and not (r[3] or "").strip(), "login": r[0] if r else None, "kind": r[1] if r else None, "expires_at": r[2] if r else None, "devices": devices(uid), "has_account": bool(r)}
        if path == "/api/app/name":   # v201: ismni o'rnatish/yangilash
            nm = clean_name(body.get("name"))
            with _C["db"]() as c: c.execute("UPDATE app_account SET name=? WHERE user_id=?", (nm, int(uid))); c.commit()
            return 200, {"ok": True, "name": nm}
        if path == "/api/app/logout":
            if token: logout(token)
            return 200, {"ok": True}
        if path == "/api/app/passwd":
            change_password(uid, body.get("old"), body.get("new")); return 200, {"ok": True}
    except AuthErr as e: return e.status, {"ok": False, "error": e.msg}
    return 404, {"ok": False, "error": "Topilmadi."}


# ---------------------------------------------------------------- v141: admin foydalanuvchilarni boshqaradi
def is_member(uid):
    """Ilova hisobi (admin bergan login-parol) egasimi? uid faqat tekshirilgan token yoki Telegram imzosidan keladi — shuning uchun ID bo'yicha aniqlash xavfsiz."""
    try: return uid is not None and int(uid) >= APP_ID_BASE
    except Exception: return False


def _gen_pw(n=8):
    al = "abcdefghjkmnpqrstuvwxyz23456789"   # chalkash belgilarsiz (0/o, 1/l/i)
    return "".join(secrets.choice(al) for _ in range(n))


def _row(r, ndev=0, last=None):
    exp = r[4]; left = None
    pu = r[7] if len(r) > 7 else None
    if pu and (not exp or pu > exp) and r[2] != "paid": exp = pu   # v165: o'zi ro'yxatdan o'tgan hisobda Premium muddati
    if exp:
        try: left = (datetime.fromisoformat(exp) - _now()).days + 1
        except Exception: left = None
    return {"uid": int(r[0]), "login": r[1], "kind": r[2], "created": r[3], "expires_at": exp, "days_left": left,
            "blocked": bool(r[5]), "note": r[6] or "", "devices": ndev, "last": (max([x for x in (last, r[8] if len(r) > 8 else None) if x] or [None]) ), "last_login": (r[8] if len(r) > 8 else None), "logins": (r[9] if len(r) > 9 and r[9] else 0),
            "name": (r[10] if len(r) > 10 else "") or "", "active": (not r[5]) and (not exp or exp > _iso()), "premium": bool(exp and exp > _iso()) or (r[2] == "paid" and not r[4])}


def admin_list(q=""):
    q = str(q or "").strip().lower()
    with _C["db"]() as c:
        rows = c.execute("SELECT user_id, login, kind, created_at, expires_at, blocked, note, plan_until, last_login, logins, name FROM app_account WHERE kind IN ('paid','solo') ORDER BY created_at DESC LIMIT 2000").fetchall()
        tk = {int(u): (n, l) for u, n, l in c.execute("SELECT user_id, COUNT(*), MAX(last_at) FROM app_token GROUP BY user_id").fetchall()}
    out = []
    for r in rows:
        if q and q not in (r[1] or "") and q not in (r[6] or "").lower() and q not in (r[10] or "").lower(): continue
        n, l = tk.get(int(r[0]), (0, None)); out.append(_row(r, n, l))
    return out


def admin_create(login, password="", days=365, note="", premium=False, name=""):
    lg = _norm_login(login); name = clean_name(name, required=False); pw = str(password or "").strip() or _gen_pw(); pw = _check_pw(pw)
    try: days = int(days or 0)
    except Exception: days = 0
    if days < 0 or days > 3650: raise AuthErr(400, "Muddat 0–3650 kun bo‘lsin (0 — cheksiz).")
    exp = _iso(_now() + timedelta(days=days)) if (days and premium) else None   # v192: bepul hisobda muddat yo'q
    kind = "paid" if premium else "solo"
    salt = secrets.token_hex(16)
    with _C["db"]() as c:
        if c.execute("SELECT 1 FROM app_account WHERE login=?", (lg,)).fetchone(): raise AuthErr(409, "Bu login band. Boshqasini tanlang.")
        seq = c.execute("INSERT INTO app_seq DEFAULT VALUES").lastrowid; uid = APP_ID_BASE + int(seq)
        c.execute("INSERT INTO app_account(user_id,login,salt,pw_hash,kind,created_at,expires_at,blocked,note,name) VALUES(?,?,?,?,?,?,?,0,?,?)",
                  (uid, lg, salt, _hash(pw, salt), kind, _iso(), exp, str(note or "")[:200], name)); c.commit()
    if _C["on_solo"]:
        try: _C["on_solo"](uid, lg)
        except Exception: pass
    return {"ok": True, "uid": uid, "login": lg, "password": pw, "expires_at": exp, "premium": bool(premium)}


def admin_premium(uid, on, days=365):
    """v192: hisobni Premium qilish yoki bepul holatga qaytarish."""
    uid = int(uid)
    try: days = int(days or 0)
    except Exception: days = 0
    if days < 0 or days > 3650: raise AuthErr(400, "Muddat 0–3650 kun bo‘lsin (0 — cheksiz).")
    with _C["db"]() as c:
        r = c.execute("SELECT kind FROM app_account WHERE user_id=?", (uid,)).fetchone()
        if not r: raise AuthErr(404, "Foydalanuvchi topilmadi.")
        if on:
            exp = _iso(_now() + timedelta(days=days)) if days else None
            c.execute("UPDATE app_account SET kind='paid', expires_at=? WHERE user_id=?", (exp, uid))
        else:
            c.execute("UPDATE app_account SET kind='solo', expires_at=NULL, plan_until=NULL WHERE user_id=?", (uid,))
        c.commit()
    return {"ok": True, "premium": bool(on)}


def _paid_row(c, uid):
    r = c.execute("SELECT user_id, kind FROM app_account WHERE user_id=?", (int(uid),)).fetchone()
    if not r or r[1] not in ("paid", "solo"): raise AuthErr(404, "Hisob topilmadi.")
    return r


def admin_reset(uid, password=""):
    pw = _check_pw(str(password or "").strip() or _gen_pw()); salt = secrets.token_hex(16)
    with _C["db"]() as c:
        _paid_row(c, uid)
        c.execute("UPDATE app_account SET salt=?, pw_hash=? WHERE user_id=?", (salt, _hash(pw, salt), int(uid)))
        c.execute("DELETE FROM app_token WHERE user_id=?", (int(uid),)); c.commit()
    try:
        import app_grow; app_grow.pw_done_uid(uid)   # v209: ochiq parol so'rovi yopiladi
    except Exception: pass
    return {"ok": True, "password": pw}


def admin_extend(uid, days):
    try: days = int(days)
    except Exception: raise AuthErr(400, "Kun soni noto‘g‘ri.")
    if days < 1 or days > 3650: raise AuthErr(400, "Kun soni 1–3650 bo‘lsin.")
    with _C["db"]() as c:
        _paid_row(c, uid)
        cur = c.execute("SELECT expires_at FROM app_account WHERE user_id=?", (int(uid),)).fetchone()[0]
        base = _now()
        if cur:
            try: base = max(base, datetime.fromisoformat(cur))
            except Exception: pass
        exp = _iso(base + timedelta(days=days))
        c.execute("UPDATE app_account SET expires_at=? WHERE user_id=?", (exp, int(uid))); c.commit()
    return {"ok": True, "expires_at": exp}


def admin_block(uid, flag=True):
    with _C["db"]() as c:
        _paid_row(c, uid)
        c.execute("UPDATE app_account SET blocked=? WHERE user_id=?", (1 if flag else 0, int(uid)))
        if flag: c.execute("DELETE FROM app_token WHERE user_id=?", (int(uid),))
        c.commit()
    return {"ok": True}


def admin_delete(uid):
    with _C["db"]() as c:
        _paid_row(c, uid)
        c.execute("DELETE FROM app_token WHERE user_id=?", (int(uid),)); c.execute("DELETE FROM app_account WHERE user_id=?", (int(uid),)); c.commit()
    return {"ok": True}


def handle_admin(path, body):
    """Faqat admin uchun (bot-1-1.py tekshiradi): /api/app/admin/{list,create,reset,extend,block,delete,kick} -> (status, dict)."""
    try:
        if path == "/api/app/admin/list": return 200, {"ok": True, "items": admin_list(body.get("q")), "max_devices": MAX_DEVICES}
        if path == "/api/app/admin/create": return 200, admin_create(body.get("login"), body.get("password"), body.get("days", 365), body.get("note"), bool(body.get("premium")), body.get("name"))
        if path == "/api/app/admin/premium": return 200, admin_premium(body.get("uid"), bool(body.get("on")), body.get("days", 365))
        if path == "/api/app/admin/reset": return 200, admin_reset(body.get("uid"), body.get("password"))
        if path == "/api/app/admin/extend": return 200, admin_extend(body.get("uid"), body.get("days"))
        if path == "/api/app/admin/block": return 200, admin_block(body.get("uid"), bool(body.get("blocked", True)))
        if path == "/api/app/admin/delete": return 200, admin_delete(body.get("uid"))
        if path == "/api/app/admin/kick":   # barcha qurilmalardan chiqarish
            with _C["db"]() as c: _paid_row(c, body.get("uid")); c.execute("DELETE FROM app_token WHERE user_id=?", (int(body.get("uid")),)); c.commit()
            return 200, {"ok": True}
    except AuthErr as e: return e.status, {"ok": False, "error": e.msg}
    except (TypeError, ValueError): return 400, {"ok": False, "error": "So‘rov noto‘g‘ri."}
    return 404, {"ok": False, "error": "Topilmadi."}
