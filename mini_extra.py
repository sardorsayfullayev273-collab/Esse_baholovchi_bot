import re
"""Mini App qo'shimcha moduli: himoya (spam/ban), reyting, mukofotlar, sertifikatlar."""
import io, os, json, time, secrets, threading, uuid, sqlite3
from contextlib import closing
import urllib.request
from collections import defaultdict, deque
from datetime import datetime, timedelta, timezone
from national_certificate import db, now, level_for

TZ = timezone(timedelta(hours=5))  # Toshkent vaqti
PERIOD_NAMES = {"day": "Kunlik", "week": "Haftalik", "month": "Oylik"}

def _envi(name, default):
    try: return int(os.getenv(name, str(default)))
    except Exception: return int(default)

# 1-o'rin sovrini: Premium necha kun (0 = o'chirilgan). Render Environment orqali o'zgaradi.
PRIZE_DAYS = {"day": _envi("PRIZE_DAY_DAYS", 0), "week": _envi("PRIZE_WEEK_DAYS", 7), "month": _envi("PRIZE_MONTH_DAYS", 30)}
REMIND_EVERY_DAYS = _envi("REMIND_EVERY_DAYS", 3)    # bitta odamga eslatma orasidagi eng kam kun
REMIND_MAX_PER_DAY = _envi("REMIND_MAX_PER_DAY", 400)

# ---------------------------------------------------------------- DB
def init_extra_db():
    try: init_v45_db()
    except Exception: pass
    with db() as c:
        c.execute("CREATE TABLE IF NOT EXISTS section_views(day TEXT NOT NULL, section TEXT NOT NULL, user_id INTEGER NOT NULL, n INTEGER NOT NULL DEFAULT 1, PRIMARY KEY(day, section, user_id))")
        c.execute("""CREATE TABLE IF NOT EXISTS mini_users(user_id INTEGER PRIMARY KEY, name TEXT, username TEXT, first_seen TEXT, last_seen TEXT)""")
        c.execute("""CREATE TABLE IF NOT EXISTS mini_banned(user_id INTEGER PRIMARY KEY, reason TEXT, banned_at TEXT, banned_by INTEGER)""")
        c.execute("""CREATE TABLE IF NOT EXISTS mini_awards(id INTEGER PRIMARY KEY AUTOINCREMENT, period TEXT, period_key TEXT, rank INTEGER,
            user_id INTEGER, points REAL, tests INTEGER, cert_code TEXT, created_at TEXT, UNIQUE(period, period_key, rank))""")
        c.execute("""CREATE TABLE IF NOT EXISTS mini_certs(code TEXT PRIMARY KEY, user_id INTEGER, kind TEXT, data_json TEXT, created_at TEXT)""")
        c.execute("""CREATE TABLE IF NOT EXISTS ai_usage(user_id INTEGER, day TEXT, n INTEGER DEFAULT 0, PRIMARY KEY(user_id, day))""")
        c.execute("""CREATE TABLE IF NOT EXISTS essay_usage(user_id INTEGER, day TEXT, n INTEGER DEFAULT 0, PRIMARY KEY(user_id, day))""")
        c.execute("""CREATE TABLE IF NOT EXISTS ai_credits(user_id INTEGER, kind TEXT, balance INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(user_id, kind))""")
        c.execute("""CREATE TABLE IF NOT EXISTS star_payments(charge_id TEXT PRIMARY KEY, user_id INTEGER, kind TEXT, stars INTEGER, credits INTEGER, created_at TEXT)""")
        c.execute("""CREATE TABLE IF NOT EXISTS quiz_items(id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT, question TEXT, kind TEXT, options_json TEXT,
            correct TEXT, answers_json TEXT, points INTEGER DEFAULT 1, explanation TEXT, created_by INTEGER, created_at TEXT, published INTEGER DEFAULT 1)""")
        c.execute("""CREATE TABLE IF NOT EXISTS quiz_attempts(id INTEGER PRIMARY KEY AUTOINCREMENT, item_id INTEGER, user_id INTEGER, answer TEXT, is_correct INTEGER,
            points REAL, created_at TEXT, UNIQUE(item_id, user_id))""")
        c.execute("""CREATE TABLE IF NOT EXISTS reminders(user_id INTEGER PRIMARY KEY, last_sent TEXT, optout INTEGER NOT NULL DEFAULT 0)""")
        c.commit()

# ---------------------------------------------------------------- Limiter (xotirada)
_hits = defaultdict(deque); _lock = threading.Lock()

def allow(key, limit, window):
    """True: ruxsat. `window` soniya ichida `limit` tadan ko'p bo'lsa False."""
    t = time.time()
    with _lock:
        q = _hits[key]
        while q and q[0] <= t - window: q.popleft()
        if len(q) >= limit: return False
        q.append(t)
        if len(_hits) > 20000:  # xotira nazorati
            for k in [k for k, v in _hits.items() if not v or v[-1] < t - 3600][:5000]: _hits.pop(k, None)
        return True

# ---------------------------------------------------------------- Foydalanuvchilar / ban
_seen = {}
def touch_user(u):
    try:
        uid = int(u["id"]); t = time.time()
        if t - _seen.get(uid, 0) < 300: return
        _seen[uid] = t
        name = " ".join(x for x in [u.get("first_name", ""), u.get("last_name", "")] if x).strip()[:80]
        with db() as c:
            c.execute("""INSERT INTO mini_users(user_id,name,username,first_seen,last_seen) VALUES(?,?,?,?,?)
                ON CONFLICT(user_id) DO UPDATE SET name=excluded.name, username=excluded.username, last_seen=excluded.last_seen""",
                (uid, name, (u.get("username") or "")[:60], now(), now()))
            c.commit()
    except Exception:
        pass

def user_name(uid):
    with db() as c:
        r = c.execute("SELECT name,username FROM mini_users WHERE user_id=?", (uid,)).fetchone()
    if r and r["name"]: return r["name"]
    if r and r["username"]: return "@" + r["username"]
    return f"Talabgor {uid}"

_ban_cache = {"t": 0, "ids": set()}
def banned_ids():
    if time.time() - _ban_cache["t"] > 15:
        with db() as c: _ban_cache["ids"] = {r[0] for r in c.execute("SELECT user_id FROM mini_banned")}
        _ban_cache["t"] = time.time()
    return _ban_cache["ids"]

def is_banned(uid): return uid is not None and int(uid) in banned_ids()

def ban(uid, reason, by):
    with db() as c:
        c.execute("INSERT OR REPLACE INTO mini_banned(user_id,reason,banned_at,banned_by) VALUES(?,?,?,?)", (int(uid), str(reason)[:200], now(), int(by))); c.commit()
    _ban_cache["t"] = 0

def unban(uid):
    with db() as c: c.execute("DELETE FROM mini_banned WHERE user_id=?", (int(uid),)); c.commit()
    _ban_cache["t"] = 0

# ---------------------------------------------------------------- Testlar (admin nazorati)
def list_tests_ex(admin_id, include_hidden=False):
    q = """SELECT t.id,t.code,t.title,t.subject,t.duration_min,t.created_at,t.created_by,t.published,
           (SELECT COUNT(*) FROM national_attempts a WHERE a.test_id=t.id) AS attempts
           FROM national_tests t """ + ("" if include_hidden else "WHERE t.published=1 ") + "ORDER BY t.id DESC LIMIT 200"
    with db() as c: rows = [dict(r) for r in c.execute(q)]
    for r in rows: r["official"] = int(r["created_by"] or 0) == int(admin_id)
    return rows

def count_user_tests(uid, since_iso):
    with db() as c:
        return c.execute("SELECT COUNT(*) FROM national_tests WHERE created_by=? AND created_at>=?", (uid, since_iso)).fetchone()[0]

def overview(admin_id):
    day0 = period_bounds("day")[0]
    with db() as c:
        o = {"users": c.execute("SELECT COUNT(*) FROM mini_users").fetchone()[0],
             "tests": c.execute("SELECT COUNT(*) FROM national_tests WHERE published=1").fetchone()[0],
             "user_tests": c.execute("SELECT COUNT(*) FROM national_tests WHERE published=1 AND created_by<>?", (admin_id,)).fetchone()[0],
             "attempts_today": c.execute("SELECT COUNT(*) FROM national_attempts WHERE created_at>=?", (day0,)).fetchone()[0],
             "banned": [dict(r) for r in c.execute("SELECT user_id,reason,banned_at FROM mini_banned ORDER BY banned_at DESC LIMIT 50")]}
    tests = list_tests_ex(admin_id)[:60]
    for t in tests: t["creator"] = user_name(t["created_by"]) if t["created_by"] else "—"
    o["recent_tests"] = tests
    return o

# ---------------------------------------------------------------- Reyting
def period_bounds(kind, ref=None):
    """(boshlanish_utc_iso, tugash_utc_iso, kalit, nom) — Toshkent vaqti bo'yicha."""
    d = (ref or datetime.now(TZ)).astimezone(TZ)
    if kind == "day": s = d.replace(hour=0, minute=0, second=0, microsecond=0); e = s + timedelta(days=1); key = s.strftime("%Y-%m-%d"); name = s.strftime("%d.%m.%Y")
    elif kind == "week":
        s = (d - timedelta(days=d.weekday())).replace(hour=0, minute=0, second=0, microsecond=0); e = s + timedelta(days=7)
        key = s.strftime("%Y-W%W"); name = f"{s.strftime('%d.%m')} – {(e - timedelta(days=1)).strftime('%d.%m.%Y')}"
    else:
        s = d.replace(day=1, hour=0, minute=0, second=0, microsecond=0); e = (s + timedelta(days=32)).replace(day=1)
        key = s.strftime("%Y-%m"); name = s.strftime("%m.%Y")
    u = lambda x: x.astimezone(timezone.utc).isoformat(timespec="seconds")
    return u(s), u(e), key, name

def leaderboard(kind, admin_id, limit=20, start=None, end=None):
    """Faqat admin kiritgan (rasmiy) testlar va savollar; har biriga faqat birinchi urinish hisoblanadi."""
    if start is None: start, end = period_bounds(kind)[:2]
    q1 = """SELECT a.user_id, SUM(a.raw_score) AS pts, COUNT(*) AS n, MIN(a.created_at) AS first
           FROM national_attempts a JOIN national_tests t ON t.id=a.test_id AND t.created_by=? AND t.published=1
           WHERE a.id IN (SELECT MIN(id) FROM national_attempts GROUP BY user_id, test_id)
             AND a.created_at>=? AND a.created_at<? AND a.user_id<>?
             AND a.user_id NOT IN (SELECT user_id FROM mini_banned)
           GROUP BY a.user_id"""
    q2 = """SELECT a.user_id, SUM(a.points) AS pts, COUNT(*) AS n, MIN(a.created_at) AS first
           FROM quiz_attempts a JOIN quiz_items i ON i.id=a.item_id AND i.created_by=? AND i.published=1
           WHERE a.created_at>=? AND a.created_at<? AND a.user_id<>?
             AND a.user_id NOT IN (SELECT user_id FROM mini_banned)
           GROUP BY a.user_id"""
    agg = {}
    with db() as c:
        for q in (q1, q2):
            for r in c.execute(q, (admin_id, start, end, admin_id)):
                a = agg.setdefault(r["user_id"], {"user_id": r["user_id"], "pts": 0.0, "n": 0, "first": r["first"]})
                a["pts"] += float(r["pts"] or 0); a["n"] += r["n"]; a["first"] = min(a["first"], r["first"])
    rows = sorted(agg.values(), key=lambda x: (-x["pts"], -x["n"], x["first"]))
    for i, r in enumerate(rows, 1): r["rank"] = i; r["pts"] = round(r["pts"], 1)
    return rows

def rating_payload(kind, uid, admin_id):
    s, e, key, name = period_bounds(kind)
    rows = leaderboard(kind, admin_id, start=s, end=e)
    top = [{"rank": r["rank"], "name": user_name(r["user_id"]), "pts": r["pts"], "n": r["n"], "me": r["user_id"] == uid} for r in rows[:20]]
    me = next(({"rank": r["rank"], "pts": r["pts"], "n": r["n"]} for r in rows if r["user_id"] == uid), None)
    return {"period": kind, "label": PERIOD_NAMES[kind], "range": name, "top": top, "me": me, "total": len(rows), "prize_days": PRIZE_DAYS.get(kind, 0)}

# ---------------------------------------------------------------- Sertifikatlar
ON_NEW_CERT = None   # v123: yutuqlar tizimi (achievements.py) ulanadi

def new_cert(uid, kind, data):
    code = ("DG-" if kind == "diag" else "TP-" if kind == "topaward" else "MX-") + secrets.token_hex(5).upper()
    with db() as c:
        c.execute("INSERT INTO mini_certs(code,user_id,kind,data_json,created_at) VALUES(?,?,?,?,?)", (code, uid, kind, json.dumps(data, ensure_ascii=False), now())); c.commit()
    if ON_NEW_CERT:
        try: ON_NEW_CERT(uid, kind)
        except Exception: pass
    return code

def get_cert(code):
    with db() as c: r = c.execute("SELECT * FROM mini_certs WHERE code=?", (str(code).upper().strip(),)).fetchone()
    if not r: return None
    d = dict(r); d["data"] = json.loads(d.pop("data_json")); return d

_FONT_DIRS = [os.path.join(os.path.dirname(os.path.abspath(__file__)), "fonts"), "/usr/share/fonts/truetype/dejavu", "/usr/share/fonts/truetype/liberation2", "/usr/share/fonts/truetype/liberation"]
def _font(size, bold=False, serif=True):
    from PIL import ImageFont
    names = ([("DejaVuSerif-Bold.ttf" if bold else "DejaVuSerif.ttf")] if serif else []) + [("DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf"), ("LiberationSans-Bold.ttf" if bold else "LiberationSans-Regular.ttf")]
    for d in _FONT_DIRS:
        for n in names:
            p = os.path.join(d, n)
            if os.path.exists(p): return ImageFont.truetype(p, size)
    try: return ImageFont.load_default(size)
    except TypeError: return ImageFont.load_default()

LEVELS = [("C", "46–49,9"), ("C+", "50–54,9"), ("B", "55–59,9"), ("B+", "60–64,9"), ("A", "65–69,9"), ("A+", "70–75")]

def render_certificate(kind, data, code):
    """PNG bayt qaytaradi. kind: 'diag' (diagnostik natija) yoki 'award' (kun/hafta/oy bilimdoni). Dizayn: cert_design.py"""
    import cert_design
    key = (kind, code, json.dumps(data, sort_keys=True, ensure_ascii=False))
    with _lock:
        hit = _png_cache.get(key)
    if hit: return hit
    png = cert_design.render(kind, data, code)
    try:   # 1 MB PNG o'rniga ~300 KB JPEG: Render trafigini ~3 baravar tejaydi
        from PIL import Image
        _im = Image.open(io.BytesIO(png)).convert('RGB'); _b = io.BytesIO(); _im.save(_b, 'JPEG', quality=86, optimize=True); png = _b.getvalue()
    except Exception: pass
    with _lock:
        if len(_png_cache) >= 6: _png_cache.pop(next(iter(_png_cache)))
        _png_cache[key] = png
    return png
_png_cache = {}

def send_photo(token, chat_id, png, caption="", reply_markup=None):
    """Telegram'ga rasm (hujjat sifatida emas, oddiy rasm) yuboradi — multipart, qo'shimcha kutubxonasiz."""
    b = uuid.uuid4().hex
    parts = []
    _fields = [("chat_id", str(chat_id)), ("caption", caption[:900])] + ([("reply_markup", json.dumps(reply_markup))] if reply_markup else [])
    for k, v in _fields:
        parts.append(f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode())
    _ext, _mime = ('jpg', 'jpeg') if png[:2] == b'\xff\xd8' else ('png', 'png')
    parts.append((f'--{b}\r\nContent-Disposition: form-data; name="photo"; filename="sertifikat.{_ext}"\r\nContent-Type: image/{_mime}\r\n\r\n').encode() + png + b"\r\n")
    parts.append(f"--{b}--\r\n".encode())
    req = urllib.request.Request(f"https://api.telegram.org/bot{token}/sendPhoto", data=b"".join(parts), headers={"Content-Type": f"multipart/form-data; boundary={b}"})
    with urllib.request.urlopen(req, timeout=30) as r: return json.loads(r.read().decode())

def send_document(token, chat_id, filename, data, caption=""):
    """Telegram'ga fayl yuboradi (baza zaxirasi uchun)."""
    b = uuid.uuid4().hex; parts = []
    for k, v in (("chat_id", str(chat_id)), ("caption", caption[:900])):
        parts.append(f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode())
    parts.append(f'--{b}\r\nContent-Disposition: form-data; name="document"; filename="{filename}"\r\nContent-Type: application/octet-stream\r\n\r\n'.encode() + data + b"\r\n")
    parts.append(f"--{b}--\r\n".encode())
    req = urllib.request.Request(f"https://api.telegram.org/bot{token}/sendDocument", data=b"".join(parts), headers={"Content-Type": f"multipart/form-data; boundary={b}"})
    with urllib.request.urlopen(req, timeout=60) as r: return json.loads(r.read().decode())

def send_document_file(token, chat_id, filename, path, caption=""):
    """Faylni Telegram'ga BO'LAKLAB yuboradi: butun fayl RAM'ga o'qilmaydi (baza zaxirasi uchun)."""
    import http.client
    b = uuid.uuid4().hex
    head = b"".join(f'--{b}\r\nContent-Disposition: form-data; name="{k}"\r\n\r\n{v}\r\n'.encode()
                    for k, v in (("chat_id", str(chat_id)), ("caption", caption[:900])))
    head += f'--{b}\r\nContent-Disposition: form-data; name="document"; filename="{filename}"\r\nContent-Type: application/octet-stream\r\n\r\n'.encode()
    tail = f"\r\n--{b}--\r\n".encode()
    total = len(head) + os.path.getsize(path) + len(tail)
    conn = http.client.HTTPSConnection("api.telegram.org", timeout=120)
    try:
        conn.putrequest("POST", f"/bot{token}/sendDocument")
        conn.putheader("Content-Type", f"multipart/form-data; boundary={b}")
        conn.putheader("Content-Length", str(total))
        conn.endheaders(); conn.send(head)
        with open(path, "rb") as f:
            while True:
                chunk = f.read(262144)
                if not chunk: break
                conn.send(chunk)
        conn.send(tail)
        return json.loads(conn.getresponse().read().decode())
    finally:
        conn.close()

# ---------------------------------------------------------------- Mukofotlash (kun/hafta/oy)
def award_due(admin_id):
    """Tugagan davrlar uchun TOP-3 ni bir marta belgilaydi; yangi mukofotlar ro'yxatini qaytaradi."""
    out = []
    for kind in ("day", "week", "month"):
        cur_start = datetime.fromisoformat(period_bounds(kind)[0])
        s, e, key, name = period_bounds(kind, cur_start - timedelta(seconds=1))
        with db() as c:
            if c.execute("SELECT 1 FROM mini_awards WHERE period=? AND period_key=? LIMIT 1", (kind, key)).fetchone(): continue
        top = leaderboard(kind, admin_id, start=s, end=e)[:3]
        if not top:
            with db() as c: c.execute("INSERT OR IGNORE INTO mini_awards(period,period_key,rank,user_id,points,tests,created_at) VALUES(?,?,0,0,0,0,?)", (kind, key, now())); c.commit()
            continue
        for r in top:
            data = {"name": user_name(r["user_id"]), "rank": r["rank"], "pts": r["pts"], "tests": r["n"], "range": name,
                    "period_name": PERIOD_NAMES[kind], "date": datetime.now(TZ).strftime("%d.%m.%Y")}
            code = new_cert(r["user_id"], "award", data)
            with db() as c:
                c.execute("INSERT OR IGNORE INTO mini_awards(period,period_key,rank,user_id,points,tests,cert_code,created_at) VALUES(?,?,?,?,?,?,?,?)", (kind, key, r["rank"], r["user_id"], r["pts"], r["n"], code, now())); c.commit()
            out.append({"user_id": r["user_id"], "code": code, "kind": kind, "rank": r["rank"], "data": data})
    return out

def award_loop(token, admin_id, log=print, on_award=None):
    def run():
        time.sleep(30)
        while True:
            try:
                for a in award_due(admin_id):
                    try:
                        png = render_certificate("award", a["data"], a["code"])
                        send_photo(token, a["user_id"], png, f"🏆 Tabriklaymiz! {a['data']['period_name']} reytingida {a['rank']}-o‘rin! Maxsus sertifikatingiz tayyor.")
                        time.sleep(0.5)
                    except Exception as e: log(f"award send error {a['user_id']}: {e}")
                    if on_award:
                        try: on_award(a)
                        except Exception as e: log(f"award hook error {a['user_id']}: {e}")
            except Exception as e: log(f"award loop error: {e}")
            time.sleep(600)
    threading.Thread(target=run, daemon=True).start()


# ---------------------------------------------------------------- Eslatma: "bepul tekshiruvlaringiz yangilandi"
def reminder_candidates(free_essay, free_tool, limit=None):
    """Kecha bepul limitini tugatgan, bugun hali foydalanmagan, o'chirib qo'ymagan va yaqinda eslatma olmagan foydalanuvchilar."""
    limit = limit or REMIND_MAX_PER_DAY
    t = datetime.now(TZ)
    yday = (t - timedelta(days=1)).strftime("%Y-%m-%d"); today = t.strftime("%Y-%m-%d")
    since = (datetime.utcnow() - timedelta(days=REMIND_EVERY_DAYS)).isoformat(timespec="seconds") + "Z"
    with db() as c:
        rows = c.execute("""SELECT DISTINCT u.user_id FROM (
                SELECT user_id FROM ai_usage WHERE day=? AND n>=?) u
            LEFT JOIN reminders r ON r.user_id=u.user_id
            WHERE COALESCE(r.optout,0)=0 AND (r.last_sent IS NULL OR r.last_sent<?)
              AND u.user_id NOT IN (SELECT user_id FROM ai_usage WHERE day=? AND n>0)
            LIMIT ?""", (yday, max(1, int(free_tool)), since, today, int(limit))).fetchall()
    return [int(r[0]) for r in rows if not is_banned(int(r[0]))]

def reminder_mark(uid, optout=None):
    with db() as c:
        c.execute("INSERT OR IGNORE INTO reminders(user_id,last_sent,optout) VALUES(?,NULL,0)", (int(uid),))
        if optout is None:
            c.execute("UPDATE reminders SET last_sent=? WHERE user_id=?", (datetime.utcnow().isoformat(timespec="seconds") + "Z", int(uid)))
        else:
            c.execute("UPDATE reminders SET optout=? WHERE user_id=?", (1 if optout else 0, int(uid)))
        c.commit()

def reminder_optout(uid):
    with db() as c:
        r = c.execute("SELECT optout FROM reminders WHERE user_id=?", (int(uid),)).fetchone()
    return bool(r and r[0])

# ---------------------------------------------------------------- Savollar (kunlik savol / topshiriq)
import re as _re
def norm_answer(x):
    x = str(x).lower()
    for ch in "ʻʼ’‘`´": x = x.replace(ch, "'")
    x = _re.sub(r"[^\w']+", " ", x, flags=_re.U)
    return _re.sub(r"\s+", " ", x).strip()

def quiz_create(uid, d):
    kind = d.get("kind")
    title = str(d.get("title", "")).strip()[:100]; question = str(d.get("question", "")).strip()[:2000]
    if kind not in ("closed", "open") or not title or not question: return None, "Sarlavha, savol va turini kiriting."
    points = max(1, min(5, int(d.get("points", 1) or 1))); expl = str(d.get("explanation", "")).strip()[:600]
    options, correct, answers = [], "", []
    if kind == "closed":
        options = [str(o).strip()[:200] for o in (d.get("options") or []) if str(o).strip()][:6]
        correct = str(d.get("correct", "")).strip().upper()
        if len(options) < 2: return None, "Kamida 2 ta variant kiriting."
        if correct not in "ABCDEF"[:len(options)] or not correct: return None, "To‘g‘ri variantni belgilang."
    else:
        answers = [str(a).strip()[:200] for a in (d.get("answers") or []) if str(a).strip()][:10]
        if not answers: return None, "To‘g‘ri javob(lar)ni kiriting."
    with db() as c:
        cur = c.execute("INSERT INTO quiz_items(title,question,kind,options_json,correct,answers_json,points,explanation,created_by,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)",
            (title, question, kind, json.dumps(options, ensure_ascii=False), correct, json.dumps(answers, ensure_ascii=False), points, expl, uid, now())); c.commit()
        return cur.lastrowid, None

def quiz_list(uid, is_admin=False):
    with db() as c:
        items = [dict(r) for r in c.execute("SELECT * FROM quiz_items WHERE published=1 ORDER BY id DESC LIMIT 100")]
        mine = {r["item_id"]: dict(r) for r in c.execute("SELECT * FROM quiz_attempts WHERE user_id=?", (uid or 0,))}
    out = []
    for it in items:
        o = {"id": it["id"], "title": it["title"], "question": it["question"], "kind": it["kind"], "options": json.loads(it["options_json"] or "[]"), "points": it["points"], "created_at": it["created_at"]}
        a = mine.get(it["id"])
        if a:
            o["my"] = {"answer": a["answer"], "correct": bool(a["is_correct"]), "points": a["points"]}
        if a or is_admin:
            o["right"] = it["correct"] if it["kind"] == "closed" else " / ".join(json.loads(it["answers_json"] or "[]"))
            o["explanation"] = it["explanation"] or ""
        out.append(o)
    return out

def quiz_answer(uid, item_id, answer):
    with db() as c:
        it = c.execute("SELECT * FROM quiz_items WHERE id=? AND published=1", (item_id,)).fetchone()
        if not it: return None, "Savol topilmadi."
        if c.execute("SELECT 1 FROM quiz_attempts WHERE item_id=? AND user_id=?", (item_id, uid)).fetchone(): return None, "Bu savolga allaqachon javob bergansiz."
        answer = str(answer).strip()[:300]
        if not answer: return None, "Javobni kiriting."
        if it["kind"] == "closed": ok = answer.strip().upper() == it["correct"]
        else: ok = norm_answer(answer) in {norm_answer(a) for a in json.loads(it["answers_json"] or "[]")}
        pts = float(it["points"]) if ok else 0.0
        try:
            c.execute("INSERT INTO quiz_attempts(item_id,user_id,answer,is_correct,points,created_at) VALUES(?,?,?,?,?,?)", (item_id, uid, answer, int(ok), pts, now())); c.commit()
        except Exception:
            return None, "Bu savolga allaqachon javob bergansiz."
        right = it["correct"] if it["kind"] == "closed" else " / ".join(json.loads(it["answers_json"] or "[]"))
    return {"correct": ok, "points": pts, "right": right, "explanation": it["explanation"] or ""}, None

def quiz_delete(item_id):
    with db() as c: c.execute("UPDATE quiz_items SET published=0 WHERE id=?", (int(item_id),)); c.commit()


# ---------------------------------------------------------------- AI limit (kunlik)
def ai_day(): return datetime.now(TZ).strftime("%Y-%m-%d")
def ai_used(uid):
    with db() as c:
        r = c.execute("SELECT n FROM ai_usage WHERE user_id=? AND day=?", (uid, ai_day())).fetchone()
    return int(r[0]) if r else 0
def ai_consume(uid, limit):
    """Kunlik limit ichida bo'lsa 1 ta ishlatadi va True qaytaradi."""
    with db() as c:
        c.execute("INSERT OR IGNORE INTO ai_usage(user_id,day,n) VALUES(?,?,0)", (uid, ai_day()))
        cur = c.execute("UPDATE ai_usage SET n=n+1 WHERE user_id=? AND day=? AND n<?", (uid, ai_day(), int(limit))); c.commit()
        return cur.rowcount == 1
def ai_refund(uid):
    with db() as c: c.execute("UPDATE ai_usage SET n=MAX(0,n-1) WHERE user_id=? AND day=?", (uid, ai_day())); c.commit()


# ---------------------------------------------------------------- Kvota (v45)
# kind: 'essay' (botda esse tekshirish) | 'tool' (esse mashqi va dalil topish; Mini App va bot)
# ESSE: avval JAMI (bir martalik) bepul limit -> faol 7 kunlik paket (kuniga PASS_DAILY_CAP) -> pullik kreditlar.
# TOOL: avval kunlik bepul limit -> pullik kreditlar.
PASS_DAILY_CAP = _envi("PASS_DAILY_CAP", 5)
FIRST_OFFER_HOURS = _envi("FIRST_OFFER_HOURS", 24)

def _usage_table(kind): return "ai_usage" if kind == "tool" else "essay_usage"

def init_v45_db():
    with db() as c:
        c.execute("CREATE TABLE IF NOT EXISTS essay_free(user_id INTEGER PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0)")
        c.execute("CREATE TABLE IF NOT EXISTS essay_lock(user_id INTEGER PRIMARY KEY, state TEXT NOT NULL, check_id INTEGER NOT NULL DEFAULT 0)")
        c.execute("CREATE TABLE IF NOT EXISTS essay_pass(user_id INTEGER PRIMARY KEY, expires_at TEXT NOT NULL)")
        c.execute("CREATE TABLE IF NOT EXISTS essay_pass_use(user_id INTEGER, day TEXT, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(user_id, day))")
        c.execute("CREATE TABLE IF NOT EXISTS first_offer(user_id INTEGER PRIMARY KEY, until TEXT NOT NULL)")
        c.execute("CREATE TABLE IF NOT EXISTS essay_bonus(user_id INTEGER PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0)")   # v137: qo'shimcha BEPUL esse tekshiruvlari (aksiya)
        c.execute("CREATE TABLE IF NOT EXISTS essay_bonus_log(user_id INTEGER NOT NULL, camp TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY(user_id, camp))")
        c.commit()

def bonus_left(uid):
    with db() as c:
        r = c.execute("SELECT n FROM essay_bonus WHERE user_id=?", (int(uid),)).fetchone()
    return max(0, int(r[0])) if r else 0

def bonus_grant_many(ids, camp, n=1):
    """Aksiya: har bir foydalanuvchiga BIR MARTA (camp bo'yicha) +n bepul esse tekshiruvi. Qayta chaqirilsa takror qo'shilmaydi. Yangi berilganlar sonini qaytaradi."""
    got = 0; ts = _now_iso()
    with db() as c:
        for u in ids:
            u = int(u)
            if c.execute("INSERT OR IGNORE INTO essay_bonus_log(user_id,camp,at) VALUES(?,?,?)", (u, str(camp), ts)).rowcount != 1: continue
            c.execute("INSERT INTO essay_bonus(user_id,n) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET n=n+?", (u, int(n), int(n))); got += 1
        c.commit()
    return got

def _now_iso(): return datetime.utcnow().isoformat(timespec="seconds") + "Z"

APP_ID_BASE = 7_000_000_000_000

def _ensure_member_pass(uid):
    """v151: ilova a'zolari (uid >= APP_ID_BASE) uchun esse paketi doimiy ochiq (kuniga PASS_DAILY_CAP ta)."""
    try:
        uid = int(uid)
        if uid < APP_ID_BASE: return
        with db() as c:
            r = c.execute("SELECT expires_at FROM essay_pass WHERE user_id=?", (uid,)).fetchone()
            if not r or r[0] < "2098":
                c.execute("INSERT INTO essay_pass(user_id,expires_at) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET expires_at=excluded.expires_at", (uid, "2099-01-01T00:00:00Z")); c.commit()
    except Exception: pass

def pass_until(uid):
    """Faol 7 kunlik paket tugash vaqti (ISO, UTC) yoki None."""
    _ensure_member_pass(uid)
    with db() as c:
        r = c.execute("SELECT expires_at FROM essay_pass WHERE user_id=?", (int(uid),)).fetchone()
    return r[0] if r and r[0] > _now_iso() else None

def lock_get(uid):
    with db() as c:
        return c.execute("SELECT state, check_id FROM essay_lock WHERE user_id=?", (int(uid),)).fetchone()

def lock_set(uid, state, check_id=0):
    with db() as c:
        c.execute("INSERT INTO essay_lock(user_id,state,check_id) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET state=excluded.state, check_id=excluded.check_id",
                  (int(uid), state, int(check_id))); c.commit()

def lock_release(uid):
    with db() as c:
        c.execute("DELETE FROM essay_lock WHERE user_id=?", (int(uid),)); c.commit()

def offer_until(uid):
    """Birinchi xarid chegirmasi tugash vaqti (ISO, UTC); berilmagan bo'lsa None."""
    with db() as c:
        r = c.execute("SELECT until FROM first_offer WHERE user_id=?", (int(uid),)).fetchone()
    return r[0] if r else None

def has_purchased(uid):
    with db() as c:
        a = c.execute("SELECT 1 FROM star_payments WHERE user_id=? LIMIT 1", (int(uid),)).fetchone()
        b = c.execute("SELECT 1 FROM manual_orders WHERE user_id=? AND status='approved' AND kind IN ('essay','tool') LIMIT 1", (int(uid),)).fetchone()
    return bool(a or b)

def quota_status(uid, kind, free_limit):
    """{'used', 'free_left', 'credits', 'pass_left', 'pass_until'}."""
    if kind == "essay": _ensure_member_pass(uid)
    uid = int(uid); pl = 0; pu = None
    with db() as c:
        if kind == "essay":
            r = c.execute("SELECT n FROM essay_free WHERE user_id=?", (uid,)).fetchone()
        else:
            r = c.execute(f"SELECT n FROM {_usage_table(kind)} WHERE user_id=? AND day=?", (uid, ai_day())).fetchone()
        b = c.execute("SELECT balance FROM ai_credits WHERE user_id=? AND kind=?", (uid, kind)).fetchone()
    used = int(r[0]) if r else 0
    bonus = 0
    if kind == "essay":
        try: bonus = bonus_left(uid)
        except Exception: bonus = 0
        pu = pass_until(uid)
        if pu:
            with db() as c:
                u = c.execute("SELECT n FROM essay_pass_use WHERE user_id=? AND day=?", (uid, ai_day())).fetchone()
            pl = max(0, PASS_DAILY_CAP - (int(u[0]) if u else 0))
    return {"used": used, "free_left": max(0, int(free_limit) - used) + bonus, "bonus": bonus, "credits": int(b[0]) if b else 0, "pass_left": pl, "pass_until": pu}

class Src(str):
    """'free' | 'pass' | 'paid' (oddiy satr kabi solishtiriladi) + yechilgan KUN: yarim tunda qaytarish ham o'sha kunga tushadi."""
    day = None


LOCK_LAST_FREE = os.getenv("LOCK_LAST_FREE", "0") == "1"   # v116: birinchi bepul natija TO'LIQ ochiq (qulf yo'q). Eski xulq: LOCK_LAST_FREE=1

def quota_consume(uid, kind, free_limit):
    """Esse: bepul(jami) -> 7 kunlik paket -> pullik. Tool: kunlik bepul -> pullik.
    'free' | 'pass' | 'paid' qaytaradi; hech biri qolmagan bo'lsa None."""
    _ensure_member_pass(uid)
    uid = int(uid); day = ai_day()
    with db() as c:
        if kind == "essay":
            c.execute("INSERT OR IGNORE INTO essay_free(user_id,n) VALUES(?,0)", (uid,))
            cur = c.execute("UPDATE essay_free SET n=n+1 WHERE user_id=? AND n<?", (uid, int(free_limit)))
            took = cur.rowcount == 1
            if not took:   # v137: oddiy bepul tugagan — aksiya bonusi (bo'lsa)
                took = c.execute("UPDATE essay_bonus SET n=n-1 WHERE user_id=? AND n>0", (uid,)).rowcount == 1
            if took:
                n = int(c.execute("SELECT n FROM essay_free WHERE user_id=?", (uid,)).fetchone()[0])
                _bl = c.execute("SELECT n FROM essay_bonus WHERE user_id=?", (uid,)).fetchone()
                if n >= int(free_limit) and not (_bl and int(_bl[0]) > 0):   # oxirgi bepul esse (bonus ham tugadi): (ixtiyoriy) natija qisman yopiladi + 24 soatlik chegirma boshlanadi
                    if LOCK_LAST_FREE:
                        c.execute("INSERT INTO essay_lock(user_id,state,check_id) VALUES(?,'armed',0) ON CONFLICT(user_id) DO UPDATE SET state='armed', check_id=0", (uid,))
                    until = (datetime.utcnow() + timedelta(hours=FIRST_OFFER_HOURS)).isoformat(timespec="seconds") + "Z"
                    c.execute("INSERT OR IGNORE INTO first_offer(user_id,until) VALUES(?,?)", (uid, until))
                c.commit(); r = Src("free"); r.day = day; return r
            pu = c.execute("SELECT expires_at FROM essay_pass WHERE user_id=?", (uid,)).fetchone()
            if pu and pu[0] > _now_iso():
                c.execute("INSERT OR IGNORE INTO essay_pass_use(user_id,day,n) VALUES(?,?,0)", (uid, day))
                cur = c.execute("UPDATE essay_pass_use SET n=n+1 WHERE user_id=? AND day=? AND n<?", (uid, day, PASS_DAILY_CAP))
                if cur.rowcount == 1:
                    c.execute("DELETE FROM essay_lock WHERE user_id=?", (uid,))   # pullik tekshiruv -> yopiq natija ochiladi
                    c.commit(); r = Src("pass"); r.day = day; return r
        else:
            c.execute(f"INSERT OR IGNORE INTO ai_usage(user_id,day,n) VALUES(?,?,0)", (uid, day))
            cur = c.execute("UPDATE ai_usage SET n=n+1 WHERE user_id=? AND day=? AND n<?", (uid, day, int(free_limit)))
            if cur.rowcount == 1:
                c.commit(); r = Src("free"); r.day = day; return r
        cur = c.execute("UPDATE ai_credits SET balance=balance-1 WHERE user_id=? AND kind=? AND balance>0", (uid, kind))
        if cur.rowcount == 1 and kind == "essay":
            c.execute("DELETE FROM essay_lock WHERE user_id=?", (uid,))
        c.commit()
        if cur.rowcount == 1:
            r = Src("paid"); r.day = day; return r
        return None

def quota_refund(uid, kind, source):
    """Tekshiruv muvaffaqiyatsiz bo'lsa, yechilgan birlikni o'sha manbaga (va o'sha kunga) qaytaradi."""
    uid = int(uid)
    with db() as c:
        if source == "free":
            if kind == "essay":
                c.execute("UPDATE essay_free SET n=MAX(0,n-1) WHERE user_id=?", (uid,))
                cl = c.execute("DELETE FROM essay_lock WHERE user_id=? AND state='armed'", (uid,))
                if cl.rowcount == 1:   # oxirgi bepul esse bekor bo'ldi -> chegirma ham boshlanmagan hisoblanadi
                    c.execute("DELETE FROM first_offer WHERE user_id=?", (uid,))
            else:
                c.execute("UPDATE ai_usage SET n=MAX(0,n-1) WHERE user_id=? AND day=?", (uid, getattr(source, 'day', None) or ai_day()))
        elif source == "pass":
            c.execute("UPDATE essay_pass_use SET n=MAX(0,n-1) WHERE user_id=? AND day=?", (uid, getattr(source, 'day', None) or ai_day()))
        elif source == "paid":
            c.execute("INSERT INTO ai_credits(user_id,kind,balance) VALUES(?,?,1) ON CONFLICT(user_id,kind) DO UPDATE SET balance=balance+1", (uid, kind))
        c.commit()

def unlock_consume(uid):
    """Yopiq natijani ochish: 7 kunlik paketdan yoki 1 ta pullik kreditdan yechadi. 'pass'|'paid'|None."""
    return quota_consume_paid_only(uid)

def quota_consume_paid_only(uid):
    _ensure_member_pass(uid)
    uid = int(uid); day = ai_day()
    with db() as c:
        pu = c.execute("SELECT expires_at FROM essay_pass WHERE user_id=?", (uid,)).fetchone()
        if pu and pu[0] > _now_iso():
            c.execute("INSERT OR IGNORE INTO essay_pass_use(user_id,day,n) VALUES(?,?,0)", (uid, day))
            cur = c.execute("UPDATE essay_pass_use SET n=n+1 WHERE user_id=? AND day=? AND n<?", (uid, day, PASS_DAILY_CAP))
            if cur.rowcount == 1:
                c.commit(); r = Src("pass"); r.day = day; return r
        cur = c.execute("UPDATE ai_credits SET balance=balance-1 WHERE user_id=? AND kind='essay' AND balance>0", (uid,))
        c.commit()
        if cur.rowcount == 1:
            r = Src("paid"); r.day = day; return r
    return None

def grant_pass(uid, charge_id, stars, days):
    """7 kunlik cheksiz paket (kuniga PASS_DAILY_CAP). Bir xil charge_id ikkinchi marta hisoblanmaydi. Avvalgi paket tugamagan bo'lsa, ustiga qo'shiladi."""
    uid = int(uid)
    with db() as c:
        try:
            c.execute("INSERT INTO star_payments(charge_id,user_id,kind,stars,credits,created_at) VALUES(?,?,?,?,?,?)",
                      (str(charge_id), uid, "essay_pass", int(stars), 0, now()))
        except sqlite3.IntegrityError:
            return False
        cur = c.execute("SELECT expires_at FROM essay_pass WHERE user_id=?", (uid,)).fetchone()
        base = max(datetime.utcnow(), datetime.fromisoformat(cur[0].rstrip("Z"))) if cur else datetime.utcnow()
        exp = (base + timedelta(days=int(days))).isoformat(timespec="seconds") + "Z"
        c.execute("INSERT INTO essay_pass(user_id,expires_at) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET expires_at=excluded.expires_at", (uid, exp))
        c.commit()
    return True

def claim_charge(charge_id, uid, kind, stars, credits=0):
    """To'lovni (charge_id) bir marta 'band qiladi'. True: yangi; False: avval hisobga olingan."""
    with db() as c:
        try:
            c.execute("INSERT INTO star_payments(charge_id,user_id,kind,stars,credits,created_at) VALUES(?,?,?,?,?,?)",
                      (str(charge_id), int(uid), kind, int(stars), int(credits), now()))
        except sqlite3.IntegrityError:
            return False
        c.commit()
    return True

def release_charge(charge_id):
    with db() as c:
        c.execute("DELETE FROM star_payments WHERE charge_id=?", (str(charge_id),)); c.commit()

def grant_pack(uid, kind, charge_id, stars, credits):
    """To'lov muvaffaqiyatli bo'lganda paket beradi. Bir xil charge_id ikkinchi marta hisoblanmaydi.
    True: yangi berildi; False: avval berilgan."""
    uid = int(uid)
    with db() as c:
        try:
            c.execute("INSERT INTO star_payments(charge_id,user_id,kind,stars,credits,created_at) VALUES(?,?,?,?,?,?)",
                      (str(charge_id), uid, kind, int(stars), int(credits), now()))
        except sqlite3.IntegrityError:
            return False
        c.execute("INSERT INTO ai_credits(user_id,kind,balance) VALUES(?,?,?) ON CONFLICT(user_id,kind) DO UPDATE SET balance=balance+excluded.balance",
                  (uid, kind, int(credits)))
        c.commit()
    return True


# ---------------------------------------------------------------- Doimiy natija keshi (alohida fayl: zaxira nusxaga kirmaydi)
CACHE_DB_PATH = os.getenv("CACHE_DB_PATH") or os.path.join(
    os.path.dirname(os.path.abspath(os.getenv("BOT_DB_PATH", "esse_bot.sqlite3"))), "esse_cache.sqlite3")
CACHE_TTL_DAYS = int(os.getenv("CACHE_TTL_DAYS", "45"))
CACHE_MAX_ROWS = int(os.getenv("CACHE_MAX_ROWS", "5000"))
_cache_writes = 0

def _cdb():
    return sqlite3.connect(CACHE_DB_PATH, timeout=30, check_same_thread=False)

def cache_init():
    with closing(_cdb()) as c:
        c.execute("CREATE TABLE IF NOT EXISTS result_cache(k TEXT PRIMARY KEY, v TEXT NOT NULL, created_at REAL NOT NULL)")
        c.execute("DELETE FROM result_cache WHERE created_at < ?", (time.time() - CACHE_TTL_DAYS * 86400,))
        c.commit()

def cache_load(k):
    with closing(_cdb()) as c:
        r = c.execute("SELECT v FROM result_cache WHERE k=?", (k,)).fetchone()
    return r[0] if r else None

def cache_store(k, v):
    global _cache_writes
    with closing(_cdb()) as c:
        c.execute("INSERT OR REPLACE INTO result_cache(k,v,created_at) VALUES(?,?,?)", (k, v, time.time()))
        _cache_writes += 1
        if _cache_writes % 100 == 0:
            c.execute("DELETE FROM result_cache WHERE k NOT IN (SELECT k FROM result_cache ORDER BY created_at DESC LIMIT ?)", (CACHE_MAX_ROWS,))
        c.commit()


# ---------------------------------------------------------------- ko'rishlar statistikasi
_VIEW_RE = re.compile(r"^(?:[a-zA-Z]{2,24}|book:\d{1,6})$")

def record_view(uid, section):
    """Bo'lim/asar ko'rilganini yozadi (kuniga bir foydalanuvchi uchun bitta qator: ko'rishlar soni oshadi)."""
    section = str(section or "").strip()
    if not _VIEW_RE.match(section): return False
    with db() as c:
        c.execute("INSERT INTO section_views(day,section,user_id,n) VALUES(?,?,?,1) ON CONFLICT(day,section,user_id) DO UPDATE SET n=n+1",
                  (ai_day(), section, int(uid)))
        c.commit()
    return True

def view_stats(days=None):
    """[(section, ko'rishlar, noyob_foydalanuvchilar)] — ko'rishlar bo'yicha kamayish tartibida. days=None — butun davr."""
    q = "SELECT section, SUM(n) v, COUNT(DISTINCT user_id) u FROM section_views"
    args = ()
    if days:
        since = (datetime.now(TZ) - timedelta(days=int(days) - 1)).strftime("%Y-%m-%d"); q += " WHERE day>=?"; args = (since,)
    q += " GROUP BY section ORDER BY v DESC"
    with db() as c: return [(r[0], int(r[1]), int(r[2])) for r in c.execute(q, args).fetchall()]

def view_totals(days=None):
    """(jami ko'rishlar, noyob foydalanuvchilar) — hamma bo'limlar bo'yicha."""
    q = "SELECT COALESCE(SUM(n),0), COUNT(DISTINCT user_id) FROM section_views"; args = ()
    if days:
        since = (datetime.now(TZ) - timedelta(days=int(days) - 1)).strftime("%Y-%m-%d"); q += " WHERE day>=?"; args = (since,)
    with db() as c: r = c.execute(q, args).fetchone()
    return int(r[0]), int(r[1])


# ---------------------------------------------------------------- 🎮 O'yinlar: «Ona tilini o'ynab o'rganamiz» (v41)
# O'yinlar telefonning o'zida ishlaydi (AI yo'q). Serverda faqat natija saqlanadi: ball, kunlik seriya, haftalik o'yin reytingi.
# Ball mijoz tomonidan yuboriladi (tekshirib bo'lmaydi), shuning uchun reyting alohida va sovrinsiz; kunlik chegara qo'yilgan.
GAME_MAX_Q = {"imlo": 10, "sinonim": 10, "paronim": 10, "omonim": 10, "mistakes": 15, "daily": 5, "dtm": 20, "topic": 15, "duel": 5, "soz": 25, "surv": 30}
GAME_DAILY_CAP = 150       # bir kunda o'yindan olinadigan maksimal ball
GAME_DAILY_BONUS = 3       # kunlik 5 savolni tugatganlik uchun
_games_ready = False

def _games_init():
    global _games_ready
    if _games_ready: return
    with db() as c:
        c.execute("CREATE TABLE IF NOT EXISTS game_plays(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, game TEXT, day TEXT, correct INTEGER, total INTEGER, points INTEGER, created_at TEXT)")
        c.execute("CREATE INDEX IF NOT EXISTS ix_gp_user_day ON game_plays(user_id, day)")
        c.execute("CREATE INDEX IF NOT EXISTS ix_gp_created ON game_plays(created_at)")
        c.commit()
    _games_ready = True

def _game_today():
    return datetime.now(TZ).strftime("%Y-%m-%d")

def _game_streak(uid):
    """(joriy seriya, eng yaxshi seriya, bugun kunlik savollar bajarilganmi). Seriya = ketma-ket kunlarda «Kunlik 5 savol» bajarilgan.
    v44: taklif qilingan har bir do'st (maks. 10) 1 ta ❄️ seriya himoyasi beradi — bir kun o'tkazib yuborilsa avtomatik ishlatiladi."""
    _gref_init()
    with db() as c:
        ds = {datetime.strptime(r[0], "%Y-%m-%d").date() for r in c.execute("SELECT day FROM game_plays WHERE user_id=? AND game='daily'", (uid,))}
        used = {datetime.strptime(r[0], "%Y-%m-%d").date() for r in c.execute("SELECT day FROM game_freeze_used WHERE user_id=?", (uid,))}
    if not ds: return 0, 0, False
    today = datetime.now(TZ).date(); done = today in ds
    left = min(_friends(uid), GAME_FREEZE_MAX) - len(used); cov = ds | used
    d = today if today in cov else today - timedelta(days=1); cur = 0; fresh = []
    while True:
        if d in ds: cur += 1; d -= timedelta(days=1)
        elif d in used or d in fresh: d -= timedelta(days=1)
        elif left > 0 and d < today and (d - timedelta(days=1)) in cov:
            fresh.append(d); cov.add(d); left -= 1; d -= timedelta(days=1)
        else: break
    if fresh:
        with db() as c:
            for x in fresh: c.execute("INSERT OR IGNORE INTO game_freeze_used(user_id,day) VALUES(?,?)", (uid, x.strftime("%Y-%m-%d")))
            c.commit()
    best = run = 0; prev = None
    for x in sorted(cov):
        if prev is not None and (x - prev).days == 1: run += 1 if x in ds else 0
        else: run = 1 if x in ds else 0
        best = max(best, run); prev = x
    return cur, max(best, cur), done

def game_state(uid, admin_id=0):
    _games_init()
    s, e, _key, name = period_bounds("week"); day = _game_today()
    cur, best, done = _game_streak(uid) if uid else (0, 0, False)
    with db() as c:
        rows = c.execute("""SELECT user_id, SUM(points) AS pts FROM game_plays WHERE created_at>=? AND created_at<? AND user_id<>?
                            AND user_id NOT IN (SELECT user_id FROM mini_banned) GROUP BY user_id HAVING SUM(points)>0
                            ORDER BY SUM(points) DESC, MIN(created_at) ASC LIMIT 1000""", (s, e, admin_id)).fetchall()
        daily = c.execute("SELECT correct,total FROM game_plays WHERE user_id=? AND game='daily' AND day=? ORDER BY id LIMIT 1", (uid, day)).fetchone() if uid else None
        today_pts = c.execute("SELECT COALESCE(SUM(points),0) FROM game_plays WHERE user_id=? AND day=?", (uid, day)).fetchone()[0] if uid else 0
    top = [{"rank": i, "name": user_name(r["user_id"]), "pts": int(r["pts"]), "me": r["user_id"] == uid} for i, r in enumerate(rows[:10], 1)]
    me = next(({"rank": i, "pts": int(r["pts"])} for i, r in enumerate(rows, 1) if r["user_id"] == uid), None)
    return {"streak": cur, "best_streak": best, "today_done": done, "daily": ({"correct": daily["correct"], "total": daily["total"]} if daily else None),
            "today_points": int(today_pts), "week": {"range": name, "top": top, "me": me, "players": len(rows)},
            "perks": (game_perks(uid) if uid else None), "qx": qx_counts()}

def game_submit(uid, game, correct, total, admin_id=0):
    """(natija, xato). Kunlik 5 savol kuniga bir marta hisoblanadi."""
    _games_init()
    if game not in GAME_MAX_Q: return None, "Noma'lum o‘yin."
    try: correct = int(correct); total = int(total)
    except Exception: return None, "Noto‘g‘ri natija."
    if total < 1 or total > GAME_MAX_Q[game] or correct < 0 or correct > total: return None, "Noto‘g‘ri natija."
    if game == "daily" and total != 5: return None, "Noto‘g‘ri natija."
    day = _game_today()
    with db() as c:
        if game == "daily" and c.execute("SELECT 1 FROM game_plays WHERE user_id=? AND game='daily' AND day=?", (uid, day)).fetchone():
            st = game_state(uid, admin_id); st.update({"already": True, "gained": 0}); return st, None
        used = c.execute("SELECT COALESCE(SUM(points),0) FROM game_plays WHERE user_id=? AND day=?", (uid, day)).fetchone()[0]
        pts = correct + (GAME_DAILY_BONUS if game == "daily" else 0)
        pts = max(0, min(pts, GAME_DAILY_CAP - int(used)))
        c.execute("INSERT INTO game_plays(user_id,game,day,correct,total,points,created_at) VALUES(?,?,?,?,?,?,?)", (uid, game, day, correct, total, pts, now())); c.commit()
    st = game_state(uid, admin_id); st["gained"] = pts; return st, None


# ---------------------------------------------------------------- v66: «Mashq» bo'limlari testlari -> reyting balli
# Natija serverda tekshirilgan (books_store.grade). Ball: to'g'ri javoblar soni (eng ko'pi MQ_MAX_PTS), har bir test (ochiq/yopiq)
# uchun KUNIGA FAQAT BIRINCHI urinishda beriladi; takroriy urinish ball bermaydi (lekin seriyaga hisoblanadi). Kunlik umumiy chegara GAME_DAILY_CAP.
MQ_MAX_PTS = 20
_mq_ready = False

def _mq_init():
    global _mq_ready
    if _mq_ready: return
    _games_init()
    with db() as c:
        c.execute("CREATE TABLE IF NOT EXISTS mq_plays(user_id INTEGER, book_id INTEGER, kind TEXT, day TEXT, PRIMARY KEY(user_id, book_id, kind, day))")
        c.commit()
    _mq_ready = True

def mq_award(uid, book_id, kind, correct, total, admin_id=0):
    """Mashq testi tugagach reyting balini yozadi. Qaytaradi: {'gained', 'first', 'today_points', 'week_rank', 'week_pts'}."""
    _mq_init()
    try: correct = int(correct); total = int(total); book_id = int(book_id)
    except Exception: return {"gained": 0, "first": False}
    if total < 1 or correct < 0 or correct > total: return {"gained": 0, "first": False}
    day = _game_today(); first = False; pts = 0
    with db() as c:
        cur = c.execute("INSERT OR IGNORE INTO mq_plays(user_id,book_id,kind,day) VALUES(?,?,?,?)", (uid, book_id, str(kind)[:8], day))
        first = cur.rowcount > 0
        if first:
            used = c.execute("SELECT COALESCE(SUM(points),0) FROM game_plays WHERE user_id=? AND day=?", (uid, day)).fetchone()[0]
            pts = max(0, min(min(correct, MQ_MAX_PTS), GAME_DAILY_CAP - int(used)))
            c.execute("INSERT INTO game_plays(user_id,game,day,correct,total,points,created_at) VALUES(?,?,?,?,?,?,?)", (uid, "mq", day, correct, total, pts, now()))
        c.commit()
    st = game_state(uid, admin_id); wk = st.get("week") or {}; me = wk.get("me") or {}
    return {"gained": pts, "first": first, "today_points": st.get("today_points", 0), "week_rank": me.get("rank"), "week_pts": me.get("pts"), "week_players": wk.get("players", 0)}


# ---------------------------------------------------------------- 🤝 v44: do'st taklifi (o'yin ichidagi mukofotlar, AI xarajatsiz)
# Do'st havola orqali YANGI foydalanuvchi bo'lib kirib, birinchi o'yinini tugatsa — taklif qilgan odam mukofot oladi:
#   har do'st = 1 ta ❄️ seriya himoyasi (maks. 10) • 3 do'st = 🏅 «Elchi» + 100 XP • 5 do'st = 🃏 3 ta 50/50 joker (+ keyingi har do'stga 1 ta)
#   har 10 do'st = +1 bepul esse tekshiruvi (maks. 3 marta)
GAME_FREEZE_MAX = 10
GAME_ESSAY_EVERY = 10
GAME_ESSAY_MAX = 3
_gref_ready = False

def _gref_init():
    global _gref_ready
    if _gref_ready: return
    with db() as c:
        c.execute("CREATE TABLE IF NOT EXISTS game_refs(invitee_id INTEGER PRIMARY KEY, inviter_id INTEGER, seed INTEGER, vs INTEGER, created_at TEXT, played_at TEXT)")
        c.execute("CREATE INDEX IF NOT EXISTS ix_gr_inviter ON game_refs(inviter_id)")
        c.execute("CREATE TABLE IF NOT EXISTS game_duels(invitee_id INTEGER, inviter_id INTEGER, seed INTEGER, correct INTEGER, created_at TEXT, PRIMARY KEY(invitee_id,inviter_id,seed))")
        c.execute("CREATE TABLE IF NOT EXISTS game_freeze_used(user_id INTEGER, day TEXT, PRIMARY KEY(user_id,day))")
        c.execute("CREATE TABLE IF NOT EXISTS game_perks_used(user_id INTEGER PRIMARY KEY, jokers_used INTEGER DEFAULT 0)")
        c.execute("CREATE TABLE IF NOT EXISTS game_awards(user_id INTEGER, kind TEXT, created_at TEXT, PRIMARY KEY(user_id,kind))")
        c.commit()
    _gref_ready = True

def game_ref_register(invitee, inviter, is_new, seed=0, vs=-1):
    """Faqat yangi foydalanuvchi va o'zini o'zi taklif qilmagan bo'lsa yoziladi."""
    _gref_init(); invitee, inviter = int(invitee), int(inviter)
    if not is_new or invitee == inviter: return False
    with db() as c:
        cur = c.execute("INSERT OR IGNORE INTO game_refs(invitee_id,inviter_id,seed,vs,created_at) VALUES(?,?,?,?,?)", (invitee, inviter, int(seed or 0), int(vs if vs is not None else -1), now()))
        c.commit(); return cur.rowcount == 1

def _friends(uid):
    _gref_init()
    with db() as c:
        return c.execute("SELECT COUNT(*) FROM game_refs WHERE inviter_id=? AND played_at IS NOT NULL AND invitee_id NOT IN (SELECT user_id FROM mini_banned)", (int(uid),)).fetchone()[0]

def _jokers_total(n): return 0 if n < 5 else 3 + (n - 5)

def game_perks(uid):
    _gref_init(); n = _friends(uid)
    with db() as c:
        pending = c.execute("SELECT COUNT(*) FROM game_refs WHERE inviter_id=? AND played_at IS NULL", (uid,)).fetchone()[0]
        fz_used = c.execute("SELECT COUNT(*) FROM game_freeze_used WHERE user_id=?", (uid,)).fetchone()[0]
        jr = c.execute("SELECT jokers_used FROM game_perks_used WHERE user_id=?", (uid,)).fetchone()
    steps = [(1, "❄️ Seriya himoyasi"), (3, "🏅 «Elchi» nishoni +100 XP"), (5, "🃏 3 ta 50/50 joker"), (10, "🎁 +1 bepul esse tekshiruvi")]
    nxt = next(({"need": k, "left": k - n, "reward": t} for k, t in steps if n < k), None)
    if nxt is None:
        k = (n // 10 + 1) * 10; nxt = {"need": k, "left": k - n, "reward": "🎁 +1 bepul esse tekshiruvi" if n // 10 < GAME_ESSAY_MAX else "🃏 yana joker"}
    return {"friends": n, "pending": pending, "freeze_left": max(0, min(n, GAME_FREEZE_MAX) - fz_used), "jokers_left": max(0, _jokers_total(n) - (jr[0] if jr else 0)),
            "elchi": n >= 3, "bonus_xp": 100 if n >= 3 else 0, "next": nxt, "steps": [{"need": k, "title": t, "done": n >= k} for k, t in steps]}

def game_joker_use(uid):
    """50/50 jokerini ishlatadi. (qolgan, xato)"""
    _gref_init(); p = game_perks(uid)
    if p["jokers_left"] <= 0: return None, "Jokeringiz qolmagan. Do‘stlarni taklif qilib joker oling."
    with db() as c:
        c.execute("INSERT INTO game_perks_used(user_id,jokers_used) VALUES(?,1) ON CONFLICT(user_id) DO UPDATE SET jokers_used=jokers_used+1", (uid,)); c.commit()
    return p["jokers_left"] - 1, None

def game_after_submit(uid, game, correct, total, meta=None, credit_fn=None):
    """O'yin natijasi saqlangach chaqiriladi. [(chat_id, matn), ...] — yuboriladigan xabarlar ro'yxatini qaytaradi."""
    _gref_init(); meta = meta or {}; msgs = []
    try: correct = int(correct); total = int(total)
    except Exception: return msgs
    who = user_name(uid)
    # 1) yangi do'st birinchi o'yinini tugatdi -> taklif qilganga mukofot
    if total >= 5:
        with db() as c:
            row = c.execute("SELECT inviter_id FROM game_refs WHERE invitee_id=? AND played_at IS NULL", (uid,)).fetchone()
            if row:
                c.execute("UPDATE game_refs SET played_at=? WHERE invitee_id=? AND played_at IS NULL", (now(), uid)); c.commit()
        if row:
            inv = int(row[0]); n = _friends(inv)
            t = f"🎉 {who} havolangiz orqali o‘yinni boshladi!\n❄️ +1 seriya himoyasi hisobingizda."
            if n == 3: t += "\n🏅 «Elchi» nishoni va +100 XP ochildi!"
            if n == 5: t += "\n🃏 3 ta 50/50 joker oldingiz (DTM sinovida ishlating)."
            if n > 5: t += "\n🃏 +1 joker."
            if n >= GAME_ESSAY_EVERY and n % GAME_ESSAY_EVERY == 0 and n // GAME_ESSAY_EVERY <= GAME_ESSAY_MAX:
                try:
                    with db() as c:
                        cur = c.execute("INSERT OR IGNORE INTO game_awards(user_id,kind,created_at) VALUES(?,?,?)", (inv, f"essay_{n}", now())); c.commit(); first = cur.rowcount == 1
                    if first and credit_fn:
                        credit_fn(inv, "essay", 1); t += "\n🎁 +1 bepul esse tekshiruvi qo‘shildi! (/balans)"
                except Exception: pass
            nx = game_perks(inv)["next"]
            t += f"\n\n👥 Do‘stlaringiz: {n}" + (f" • keyingi mukofotgacha yana {nx['left']} ta: {nx['reward']}" if nx else "")
            msgs.append((inv, t))
    # 2) bellashuv qabul qilindi -> chaqirgan odamga natija
    if game == "duel":
        try:
            frm = int(meta.get("from") or 0); seed = int(meta.get("seed") or 0)
        except Exception: frm = seed = 0
        if frm and frm != uid and 0 < seed < 10**9:
            with db() as c:
                cur = c.execute("INSERT OR IGNORE INTO game_duels(invitee_id,inviter_id,seed,correct,created_at) VALUES(?,?,?,?,?)", (uid, frm, seed, correct, now())); c.commit(); fresh = cur.rowcount == 1
            if fresh:
                try: vs = max(0, min(int(meta.get("vs")), total))
                except Exception: vs = None
                if vs is None: res = f"U {correct}/{total} natija oldi."
                elif correct > vs: res = f"U {correct}/{total} oldi, siz {vs}/{total} — bu safar u oldinda 😅"
                elif correct == vs: res = f"Ikkalangiz ham {vs}/{total} — durang! 🤝"
                else: res = f"Siz {vs}/{total}, u {correct}/{total} — siz yutdingiz! 🏆"
                msgs.append((frm, f"⚔️ {who} bellashuvingizni qabul qildi!\n{res}"))
    return msgs


# ----------------------------------------------------------------  v50: admin yuklagan o'yin savollari
# "Mavzu bo'yicha mashq" bo'limlari (Mumtoz adabiyot, Badiiy asarlar, Matn bilan ishlash va h.k.) uchun savollarni admin Word/TXT fayl bilan yuklaydi.
# Format: «1. Savol / A) ... / B) ... / Javob: B / Izoh: ...». Matnli (yopiq) testlar uchun savollardan oldin «MATN: parcha» yoziladi.
QX_CATS = ("imlo", "soz", "morf", "sint", "punk", "leks", "usl", "nazar", "tarix", "matn")
QX_ID0 = 100000
QX_MAX_TOTAL = 6000
_qx_ready = False

def _qx_init():
    global _qx_ready
    if _qx_ready: return
    with db() as c:
        c.execute("CREATE TABLE IF NOT EXISTS game_qx(id INTEGER PRIMARY KEY AUTOINCREMENT, cat TEXT, data TEXT, created_at TEXT)")
        c.execute("CREATE INDEX IF NOT EXISTS ix_gqx_cat ON game_qx(cat)")
        c.commit()
    _qx_ready = True

def qx_counts():
    _qx_init()
    with db() as c:
        return {r[0]: r[1] for r in c.execute("SELECT cat, COUNT(*) FROM game_qx GROUP BY cat")}

def qx_list(cat=None):
    _qx_init()
    with db() as c:
        rows = c.execute("SELECT id, cat, data FROM game_qx" + (" WHERE cat=?" if cat else "") + " ORDER BY id", ((cat,) if cat else ())).fetchall()
    out = []
    for r in rows:
        try: d = json.loads(r[2])
        except Exception: continue
        d["id"] = QX_ID0 + int(r[0]); d["c"] = r[1]; d["t"] = "mc"; d["a"] = 0; out.append(d)
    return out

_QX_FIXED = re.compile(r"(hammasi|barchasi|yuqoridagi|javob yo[‘'’`]q|\b[A-F]\s*(?:va|,)\s*[A-F]\b|^\s*[A-F]\s*,)", re.I)

def qx_parse(cat, text):
    """(savollar, xatolar). cat='matn' bo'lsa «MATN: ...» bloklari parcha sifatida qo'shiladi."""
    import books_store as bk_
    clean = lambda t: re.sub(r"\s+", " ", re.sub(r"\[(?:/?[a-z]+(?::\d+)?|tbl[^\]]*)\]", "", str(t or ""))).strip()
    chunks = re.split(r"(?im)^\s*(?:MATN|ТЕКСТ|TEXT)\s*[:：]\s*", text.replace("\r", ""))
    items, errs = [], []
    for ci, ch in enumerate(chunks):
        passage = ""
        if ci > 0:
            m = re.search(r"(?m)^\s*\d+\s*[\.\)]\s*\S", ch)
            if not m: errs.append("«MATN:» dan keyin savol topilmadi."); continue
            passage = clean(ch[:m.start()]); ch = ch[m.start():]
            if len(passage) < 40: errs.append("Matn juda qisqa (kamida 40 belgi)."); continue
        qs, es = bk_.parse_bulk(ch, "closed")
        errs += es
        for q in qs:
            opts = [clean(o) for o in q.get("options", [])]; ans = (q.get("answer") or "").upper()
            if len(opts) < 2 or ans not in "ABCDEF" or "ABCDEF".index(ans) >= len(opts): continue
            k = "ABCDEF".index(ans); txt = clean(q.get("text"))
            if not txt or any(not o for o in opts): errs.append("Bo‘sh savol/variant: " + txt[:40]); continue
            fix = any(_QX_FIXED.search(o) for o in opts)
            if fix: order = opts; a = k
            else: order = [opts[k]] + [o for i, o in enumerate(opts) if i != k]; a = 0
            d = {"d": 2, "q": txt[:600], "o": [o[:240] for o in order], "a": a, "e": clean(q.get("explanation"))[:600]}
            if fix: d["fix"] = 1
            if passage: d["p"] = passage[:3000]
            items.append(d)
    return items, errs

def qx_add(cat, items, replace=False):
    if cat not in QX_CATS: raise ValueError("Bo‘lim noto‘g‘ri.")
    _qx_init()
    with db() as c:
        if replace: c.execute("DELETE FROM game_qx WHERE cat=?", (cat,))
        tot = c.execute("SELECT COUNT(*) FROM game_qx").fetchone()[0]
        if tot + len(items) > QX_MAX_TOTAL: raise ValueError("Jami savollar soni %d dan oshib ketadi." % QX_MAX_TOTAL)
        for d in items: c.execute("INSERT INTO game_qx(cat,data,created_at) VALUES(?,?,?)", (cat, json.dumps(d, ensure_ascii=False), now()))
        c.commit()
        return c.execute("SELECT COUNT(*) FROM game_qx WHERE cat=?", (cat,)).fetchone()[0]

def qx_clear(cat):
    _qx_init()
    with db() as c:
        n = c.execute("DELETE FROM game_qx WHERE cat=?", (cat,)).rowcount; c.commit(); return n
