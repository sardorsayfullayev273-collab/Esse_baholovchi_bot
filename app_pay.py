# -*- coding: utf-8 -*-
"""v165 — A+ ilovasi: bepul daraja + Premium obuna (qo'lda to'lov: chek rasmi → admin tasdiqlaydi).
• Bepul daraja: hamma o'zi ro'yxatdan o'tadi (telefon + parol). Bepul: 1 ta AI esse, kuniga ~15 ta mashq savoli, har pullik bo'limning namunasi (1 marta), ball ko'rinadi.
• Premium: A+ yo'li, Mock, Mumtoz tahlil, cheksiz mashq va esse. Muddat paketga qarab (admin paketlarni o'zgartiradi).
• To'lov: foydalanuvchi paket tanlaydi → kartaga to'laydi → «To'lov qildim» + chek rasmi → adminga Telegramda xabar → admin bir bosishda tasdiqlaydi → muddat o'zi qo'yiladi.
• Himoya: bitta chek rasmi ikki marta o'tmaydi (SHA-256), bitta foydalanuvchida bir vaqtda bitta tekshiruvdagi ariza, kuniga 5 ta ariza.
Yo'llar: /api/ax/pay/* (ilova a'zosi), /api/ax/pay/admin/* (faqat admin). Server tomonida majburiy tekshiruv: AI esse. Qolgan bo'limlarni mijoz (pay.js) yopadi."""
import base64, hashlib, json, os, re
from datetime import datetime, timedelta, timezone

_C = {"db": None, "notify": None, "admin_id": None, "card": None}
APP_ID_BASE = 7_000_000_000_000
TZ_H = 5   # Toshkent UTC+5
MAX_IMG = 900_000
DEFAULT_PLANS = [
    {"id": "m1", "title": "1 oy", "days": 30, "price": 49000, "note": "Barcha pullik bo‘limlar 30 kun", "hot": False, "on": True},
    {"id": "dek", "title": "Dekabr imtihoni", "days": 15, "price": 15000, "note": "Dekabrda imtihonga kiruvchilar uchun • 15 kun amal qiladi", "hot": False, "on": True, "until": "2026-12-31"},
    {"id": "till", "title": "Imtihongacha", "days": 14, "price": 30000, "note": "Imtihon kunigacha — eng qulay", "hot": True, "on": True, "till": True},
]
DEFAULT_CFG = {"locked": ["apkRoad", "mock"], "free_essay": 1, "free_practice": 15}
LOCKABLE = ("apkRoad", "mock", "akad", "apkVideos", "apkMist", "national", "books", "gazal")
SEC_NAMES = {"apkRoad": "A+ yo‘li", "mock": "Mock imtihon", "akad": "Mumtoz tahlil maktabi", "apkVideos": "Videodarslar", "apkMist": "Xatolar daftari", "national": "Diagnostik test", "books": "Kitoblar", "gazal": "G‘azal tahlili"}


class PayErr(Exception):
    def __init__(self, status, msg): super().__init__(msg); self.status = status; self.msg = msg


def configure(get_db, notify=None, admin_id=None, card=None, legacy=None):
    """legacy: (uid) -> bool — Telegram foydalanuvchisida botdagi eski Premium hali amalda bo'lsa (v219: yagona Premium, hech kim yo'qotmasin)."""
    _C["db"] = get_db; _C["notify"] = notify; _C["card"] = card; _C["legacy"] = legacy
    try: _C["admin_id"] = int(admin_id) if admin_id else None
    except Exception: _C["admin_id"] = None


def _now(): return datetime.now(timezone.utc)
def _iso(d=None): return (d or _now()).isoformat(timespec="seconds")


def _day_start_iso():
    """Toshkent bo'yicha bugungi kun boshlanishi (UTC ISO) — «bugungi bepul mashq» hisobi uchun."""
    loc = _now() + timedelta(hours=TZ_H)
    return _iso(loc.replace(hour=0, minute=0, second=0, microsecond=0) - timedelta(hours=TZ_H))


def init():
    with _C["db"]() as c:
        c.execute("CREATE TABLE IF NOT EXISTS app_paycfg(k TEXT PRIMARY KEY, v TEXT NOT NULL DEFAULT '')")
        c.execute("CREATE TABLE IF NOT EXISTS app_payreq(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, login TEXT NOT NULL DEFAULT '', plan_id TEXT NOT NULL, plan_title TEXT NOT NULL DEFAULT '', days INTEGER NOT NULL DEFAULT 30, amount INTEGER NOT NULL DEFAULT 0, method TEXT NOT NULL DEFAULT 'karta', note TEXT NOT NULL DEFAULT '', img BLOB, img_hash TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'new', reason TEXT NOT NULL DEFAULT '', created TEXT NOT NULL, decided TEXT NOT NULL DEFAULT '')")
        c.execute("CREATE INDEX IF NOT EXISTS ix_payreq_u ON app_payreq(user_id, id)")
        c.execute("CREATE INDEX IF NOT EXISTS ix_payreq_s ON app_payreq(status, id)")
        c.execute("CREATE INDEX IF NOT EXISTS ix_payreq_h ON app_payreq(img_hash)")
        c.execute("CREATE TABLE IF NOT EXISTS app_preview(user_id INTEGER NOT NULL, sec TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY(user_id, sec))")
        c.execute("CREATE TABLE IF NOT EXISTS app_promo(code TEXT PRIMARY KEY, kind TEXT NOT NULL, value INTEGER NOT NULL, max_uses INTEGER NOT NULL DEFAULT 1, used INTEGER NOT NULL DEFAULT 0, expires TEXT NOT NULL DEFAULT '', note TEXT NOT NULL DEFAULT '', active INTEGER NOT NULL DEFAULT 1, created TEXT NOT NULL)")
        c.execute("CREATE TABLE IF NOT EXISTS app_promo_use(code TEXT NOT NULL, user_id INTEGER NOT NULL, req_id INTEGER NOT NULL DEFAULT 0, at TEXT NOT NULL, PRIMARY KEY(code, user_id))")
        for col, typ in (("promo", "TEXT NOT NULL DEFAULT ''"), ("orig", "INTEGER NOT NULL DEFAULT 0")):
            try: c.execute("ALTER TABLE app_payreq ADD COLUMN %s %s" % (col, typ))
            except Exception: pass
        for col, typ in (("plan_until", "TEXT"), ("plan", "TEXT")):   # app_auth.init ham qo'shadi; bu yerda ham xavfsiz
            try: c.execute("ALTER TABLE app_account ADD COLUMN %s %s" % (col, typ))
            except Exception: pass
        c.execute("CREATE TABLE IF NOT EXISTS tg_plan(user_id INTEGER PRIMARY KEY, plan_until TEXT, plan TEXT)")   # v219: Telegram foydalanuvchilari uchun ilova Premium'i
        # eski, qaror qilingan arizalarning rasmi 90 kundan keyin tozalanadi (baza hajmi)
        try: c.execute("UPDATE app_payreq SET img=NULL WHERE status!='new' AND img IS NOT NULL AND decided<?", (_iso(_now() - timedelta(days=90)),))
        except Exception: pass
        c.commit()


# ---------------------------------------------------------------- sozlama
def _cfg_all(c):
    out = {"plans": [dict(p) for p in DEFAULT_PLANS], **{k: (list(v) if isinstance(v, list) else v) for k, v in DEFAULT_CFG.items()}}
    for k, v in c.execute("SELECT k, v FROM app_paycfg").fetchall():
        try: val = json.loads(v)
        except Exception: continue
        if k == "plans" and isinstance(val, list) and val: out["plans"] = val
        elif k == "locked" and isinstance(val, list): out["locked"] = [s for s in val if s in LOCKABLE]
        elif k in ("free_essay", "free_practice") and isinstance(val, int): out[k] = val
    if not any(p.get("id") == "dek" for p in out["plans"]) and len(out["plans"]) < 6:   # v205: dekabr paketi (saqlangan sozlamada bo'lmasa ham chiqadi)
        out["plans"].insert(min(1, len(out["plans"])), dict(DEFAULT_PLANS[0 if DEFAULT_PLANS[0]["id"] == "dek" else 1]))
    out["locked"] = [s for s in out["locked"] if s != "akad"]   # v195: Mumtoz tahlil — bo'lim ichida qulflanadi
    return out


def _kv(c, key):
    try:
        r = c.execute("SELECT v FROM app_kv WHERE k=?", (key,)).fetchone()
        return r[0] if r else ""
    except Exception: return ""


def _int(v, d, lo, hi):
    try: x = int(float(v))
    except Exception: x = d
    return max(lo, min(hi, x))


def _exam_days(c):
    """Imtihon sanasigacha (shu kun ham kiradi) qolgan kunlar. Sana yo'q -> None; o'tib ketgan -> -1."""
    v = _kv(c, "exam_date")
    try: d = datetime.strptime(v, "%Y-%m-%d").date()
    except Exception: return None
    t = (_now() + timedelta(hours=TZ_H)).date()
    n = (d - t).days + 1
    return n if n >= 1 else -1


def _plans_eff(c, cfg):
    out = []
    for p in cfg["plans"]:
        if not p.get("on"): continue
        p = dict(p)
        if p.get("until"):
            try:
                if (_now() + timedelta(hours=TZ_H)).date() > datetime.strptime(str(p["until"]), "%Y-%m-%d").date(): continue
            except Exception: pass
        if p.get("till"):
            n = _exam_days(c)
            if n == -1: continue
            if n: p["days"] = n
        out.append(p)
    return out


def cfg_set(b):
    with _C["db"]() as c:
        cur = _cfg_all(c)
        if "plans" in b:
            pl = b["plans"]
            if not isinstance(pl, list) or not (1 <= len(pl) <= 6): raise PayErr(400, "Paketlar soni 1–6 bo‘lsin.")
            out, ids = [], set()
            for i, p in enumerate(pl):
                p = p if isinstance(p, dict) else {}
                pid = re.sub(r"[^a-z0-9_]", "", str(p.get("id") or "").lower())[:12] or ("p%d" % (i + 1))
                while pid in ids: pid += "x"
                ids.add(pid)
                title = str(p.get("title") or "").strip()[:30]
                if not title: raise PayErr(400, "Paket nomi bo‘sh bo‘lmasin.")
                out.append({"id": pid, "title": title, "days": _int(p.get("days"), 30, 1, 3650), "price": _int(p.get("price"), 0, 1000, 20_000_000),
                            "note": str(p.get("note") or "").strip()[:90], "hot": bool(p.get("hot")), "on": bool(p.get("on", True)), "till": bool(p.get("till")),
                            "until": (str(p.get("until") or "")[:10] or next((q.get("until", "") for q in cur["plans"] if q.get("id") == pid), ""))})
            if not any(x["on"] for x in out): raise PayErr(400, "Kamida bitta paket yoqilgan bo‘lsin.")
            c.execute("INSERT INTO app_paycfg(k,v) VALUES('plans',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", (json.dumps(out, ensure_ascii=False),))
        if "locked" in b:
            lk = [s for s in (b["locked"] or []) if s in LOCKABLE] if isinstance(b["locked"], list) else cur["locked"]
            c.execute("INSERT INTO app_paycfg(k,v) VALUES('locked',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", (json.dumps(lk),))
        for k, hi in (("free_essay", 20), ("free_practice", 500)):
            if k in b:
                c.execute("INSERT INTO app_paycfg(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", (k, json.dumps(_int(b[k], DEFAULT_CFG[k], 0, hi))))
        c.commit()
    return cfg_get()


def cfg_get():
    with _C["db"]() as c: cur = _cfg_all(c)
    return {"ok": True, "plans": cur["plans"], "locked": cur["locked"], "free_essay": cur["free_essay"], "free_practice": cur["free_practice"],
            "lockable": [{"id": s, "name": SEC_NAMES.get(s, s)} for s in LOCKABLE]}


# ---------------------------------------------------------------- Premium holati
def _until(row):
    """row = (kind, expires_at, plan_until) -> (premium: bool, until: datetime|None, forever: bool)"""
    kind, exp, pu = row
    now = _now(); best = None; forever = False
    if kind == "tg": forever = True
    if kind == "paid":
        if not exp: forever = True
        else:
            try: best = datetime.fromisoformat(exp)
            except Exception: pass
    if pu:
        try:
            d = datetime.fromisoformat(pu)
            if best is None or d > best: best = d
        except Exception: pass
    if forever: return True, None, True
    return bool(best and best > now), best, False


def premium_of(uid, c=None):
    uid = int(uid)
    if _C["admin_id"] and uid == _C["admin_id"]: return True, None, True
    own = c is None
    if own:
        with _C["db"]() as cc: return premium_of(uid, cc)
    r = c.execute("SELECT kind, expires_at, plan_until FROM app_account WHERE user_id=?", (uid,)).fetchone()
    if not r:
        if uid >= APP_ID_BASE: return False, None, False
        if os.getenv("TG_UNIFIED_PREMIUM", "1") == "0": return True, None, True   # eski tartib: Telegram foydalanuvchisiga bu tizim tegmaydi
        # v219: yagona Premium — Telegram foydalanuvchisi ham APK kabi: ilova to'lovi (tg_plan) yoki botdagi eski Premium (grandfather)
        best = None
        try:
            t = c.execute("SELECT plan_until FROM tg_plan WHERE user_id=?", (uid,)).fetchone()
            if t and t[0]:
                d = datetime.fromisoformat(t[0])
                if d > _now(): best = d
        except Exception: pass
        if best: return True, best, False
        try:
            if _C.get("legacy") and _C["legacy"](uid): return True, None, True
        except Exception: pass
        return False, None, False
    return _until(r)


def is_premium(uid):
    try: return bool(premium_of(uid)[0])
    except Exception: return True   # xatoda foydalanuvchini jazolamaymiz


def essay_gate(uid):
    """AI esse tekshirish: bepul darajada faqat free_essay marta. -> xato matni yoki None."""
    if is_premium(uid): return None
    with _C["db"]() as c:
        lim = _cfg_all(c)["free_essay"]
        n = c.execute("SELECT COUNT(*) FROM app_essay WHERE user_id=? AND status IN ('ok','run')", (int(uid),)).fetchone()[0]
    if n >= lim: return "Bepul esse tekshirish ishlatildi. Cheksiz tekshirish uchun Premium oling."
    return None


def _practice_today(c, uid):
    n = 0; t0 = _day_start_iso()
    for tb in ("game_plays", "simple_attempts"):
        try: n += int(c.execute("SELECT COALESCE(SUM(total),0) FROM %s WHERE user_id=? AND created_at>=?" % tb, (int(uid), t0)).fetchone()[0] or 0)
        except Exception: pass
    return n


def _req_pub(r):
    return {"id": r[0], "plan_title": r[1], "amount": r[2], "status": r[3], "reason": r[4], "created": r[5], "decided": r[6], "days": r[7]}


def state(uid):
    uid = int(uid)
    with _C["db"]() as c:
        cfg = _cfg_all(c); prem, until, forever = premium_of(uid, c)
        card, owner = _kv(c, "pay_card"), _kv(c, "pay_owner")
        if not card and _C["card"]:   # v207: botdagi /karta buyrug'i bilan saqlangan karta
            try: card, owner = _C["card"]()
            except Exception: pass
        cu, cp = _kv(c, "contact_user"), _kv(c, "contact_phone")
        used_p = _practice_today(c, uid)
        ess = c.execute("SELECT COUNT(*) FROM app_essay WHERE user_id=? AND status IN ('ok','run')", (uid,)).fetchone()[0]
        prev = [r[0] for r in c.execute("SELECT sec FROM app_preview WHERE user_id=?", (uid,)).fetchall()]
        last = c.execute("SELECT id, plan_title, amount, status, reason, created, decided, days FROM app_payreq WHERE user_id=? ORDER BY id DESC LIMIT 1", (uid,)).fetchone()
    left = None
    if until: left = max(0, (until - _now()).days + 1)
    pend = None
    if last:
        pr = _req_pub(last)
        if pr["status"] == "new": pend = pr
        elif pr["status"] == "no" or (pr["status"] == "ok" and pr["decided"] >= _iso(_now() - timedelta(days=2))): pend = pr
    return {"ok": True, "premium": bool(prem), "forever": bool(forever), "until": _iso(until) if until else None, "days_left": left,
            "plans": _plans_eff(c, cfg),
            "pay": {"card": card, "owner": owner, "contact_user": cu, "contact_phone": cp},
            "locked": [] if prem else cfg["locked"], "locked_names": {s: SEC_NAMES.get(s, s) for s in cfg["locked"]}, "preview_used": prev,
            "quota": {"essay_used": int(ess), "essay_cap": cfg["free_essay"], "practice_used": used_p, "practice_cap": cfg["free_practice"]},
            "req": pend}


def preview(uid, sec):
    sec = str(sec or "")
    if sec not in LOCKABLE: raise PayErr(400, "Noma’lum bo‘lim.")
    with _C["db"]() as c:
        if sec not in _cfg_all(c)["locked"]: return {"ok": True, "first": True}
        if premium_of(uid, c)[0]: return {"ok": True, "first": True}
        cur = c.execute("INSERT OR IGNORE INTO app_preview(user_id, sec, at) VALUES(?,?,?)", (int(uid), sec, _iso())); c.commit()
        first = cur.rowcount > 0
    return {"ok": True, "first": first}


# ---------------------------------------------------------------- to'lov arizasi
def _decode_img(s):
    s = str(s or "")
    if "," in s[:80]: s = s.split(",", 1)[1]
    try: raw = base64.b64decode(s, validate=False)
    except Exception: raise PayErr(400, "Rasm o‘qilmadi. Qaytadan tanlang.")
    if len(raw) < 3000: raise PayErr(400, "Chek rasmi juda kichik yoki bo‘sh.")
    if len(raw) > MAX_IMG: raise PayErr(413, "Rasm juda katta. Boshqa rasm tanlang.")
    if not (raw[:2] == b"\xff\xd8" or raw[:8] == b"\x89PNG\r\n\x1a\n" or (raw[:4] == b"RIFF" and raw[8:12] == b"WEBP")):
        raise PayErr(400, "Faqat rasm (JPG, PNG yoki WEBP) yuboring.")
    return raw


def _fmt(n): return "{:,}".format(int(n)).replace(",", " ")


def _photo_admin(raw, caption):
    """v206: chek rasmini adminga Telegram orqali yuboradi (alohida oqimda; xato bo'lsa jim o'tadi)."""
    import os, threading, urllib.request, uuid
    tok, aid = os.environ.get("TELEGRAM_BOT_TOKEN") or os.environ.get("BOT_TOKEN") or "", _C.get("admin_id")
    if not tok or not aid or not raw: return
    def _go():
        try:
            bd = uuid.uuid4().hex; parts = []
            for k, v in (("chat_id", str(aid)), ("caption", caption[:900])):
                parts.append(("--%s\r\nContent-Disposition: form-data; name=\"%s\"\r\n\r\n%s\r\n" % (bd, k, v)).encode("utf-8"))
            parts.append(("--%s\r\nContent-Disposition: form-data; name=\"photo\"; filename=\"chek.jpg\"\r\nContent-Type: image/jpeg\r\n\r\n" % bd).encode()); parts.append(bytes(raw)); parts.append(("\r\n--%s--\r\n" % bd).encode())
            rq = urllib.request.Request("https://api.telegram.org/bot%s/sendPhoto" % tok, data=b"".join(parts), headers={"Content-Type": "multipart/form-data; boundary=" + bd})
            urllib.request.urlopen(rq, timeout=20).read()
        except Exception: pass
    threading.Thread(target=_go, daemon=True).start()


def submit(uid, b):
    uid = int(uid)
    raw = _decode_img(b.get("img"))
    h = hashlib.sha256(raw).hexdigest()
    method = "click" if str(b.get("method") or "") == "click" else "karta"
    note = str(b.get("note") or "").strip()[:200]
    with _C["db"]() as c:
        cfg = _cfg_all(c)
        plan = next((p for p in _plans_eff(c, cfg) if p["id"] == str(b.get("plan") or "")), None)
        if not plan: raise PayErr(400, "Paket topilmadi. Qaytadan tanlang.")
        if c.execute("SELECT 1 FROM app_payreq WHERE user_id=? AND status='new'", (uid,)).fetchone():
            raise PayErr(409, "Sizda tekshiruvdagi ariza bor. Admin tasdiqlashini kuting.")
        if c.execute("SELECT COUNT(*) FROM app_payreq WHERE user_id=? AND created>=?", (uid, _day_start_iso())).fetchone()[0] >= 5:
            raise PayErr(429, "Bugun juda ko‘p ariza yubordingiz. Ertaga urinib ko‘ring.")
        if c.execute("SELECT 1 FROM app_payreq WHERE img_hash=? AND status IN ('new','ok')", (h,)).fetchone():
            raise PayErr(409, "Bu chek rasmi avval yuborilgan. Yangi chek rasmini yuboring.")
        _ar = c.execute("SELECT login, name FROM app_account WHERE user_id=?", (uid,)).fetchone() or ["", ""]
        lg, uname = _ar[0], (_ar[1] or "")
        amount, pcode, orig = int(plan["price"]), "", int(plan["price"])
        if _ncode(b.get("promo")):
            p = _promo_valid(c, uid, b.get("promo"))
            if p["kind"] == "days": raise PayErr(400, "Bu kod to‘lovsiz Premium beradi: «Kodni faollashtirish» tugmasidan foydalaning.")
            amount, pcode = _disc_price(p, orig), p["code"]
            cur0 = c.execute("UPDATE app_promo SET used=used+1 WHERE code=? AND (max_uses=0 OR used<max_uses)", (pcode,))
            if cur0.rowcount != 1: raise PayErr(404, "Promokod limiti tugagan.")
        cur = c.execute("INSERT INTO app_payreq(user_id, login, plan_id, plan_title, days, amount, method, note, img, img_hash, created, promo, orig) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
                        (uid, lg, plan["id"], plan["title"], int(plan["days"]), amount, method, note, raw, h, _iso(), pcode, orig))
        rid = cur.lastrowid
        if pcode: c.execute("INSERT INTO app_promo_use(code, user_id, req_id, at) VALUES(?,?,?,?)", (pcode, uid, rid, _iso()))
        c.commit()
    try:
        if _C["notify"]: _C["notify"]("💳 Yangi to‘lov arizasi #%d\n👤 %s\n📦 %s — %s so‘m (%d kun)%s\n🏦 %s%s\n\nIlova → Boshqaruv → To‘lov arizalari bo‘limida tasdiqlang." % (rid, ((uname + " • ") if uname else "") + str(lg or uid), plan["title"], _fmt(amount), plan["days"], (" 🎟 %s (asl narx %s)" % (pcode, _fmt(orig))) if pcode else "", "Click" if method == "click" else "Karta", ("\n📝 " + note) if note else ""))
    except Exception: pass
    _photo_admin(raw, "💳 #%d chek — %s so‘m" % (rid, _fmt(amount)))
    return {"ok": True, "id": rid}


# ---------------------------------------------------------------- v172: promokodlar
PROMO_KINDS = ("days", "pct", "sum")
MIN_PAY = 1000
_PFAIL = {}   # uid -> [vaqtlar] (noto'g'ri kod urinishlari)


def _ncode(s): return re.sub(r"[^A-Z0-9_-]", "", str(s or "").upper())[:20]


def _promo_row(c, code):
    r = c.execute("SELECT code, kind, value, max_uses, used, expires, note, active, created FROM app_promo WHERE code=?", (code,)).fetchone()
    return None if not r else {"code": r[0], "kind": r[1], "value": int(r[2]), "max": int(r[3]), "used": int(r[4]), "expires": r[5], "note": r[6], "active": bool(r[7]), "created": r[8]}


def _pfail_check(uid):
    now = _now().timestamp(); L = [t for t in _PFAIL.get(uid, []) if now - t < 3600]; _PFAIL[uid] = L
    if len(L) >= 8: raise PayErr(429, "Juda ko‘p noto‘g‘ri urinish. 1 soatdan keyin qayta urinib ko‘ring.")


def _promo_valid(c, uid, code):
    uid = int(uid); code = _ncode(code)
    if not code: raise PayErr(400, "Promokodni kiriting.")
    _pfail_check(uid)
    p = _promo_row(c, code)
    bad = None
    if not p or not p["active"]: bad = "Promokod topilmadi yoki o‘chirilgan."
    elif p["expires"] and p["expires"] < _iso(): bad = "Promokod muddati tugagan."
    if not bad and c.execute("SELECT 1 FROM app_promo_use WHERE code=? AND user_id=?", (code, uid)).fetchone(): raise PayErr(409, "Siz bu promokoddan allaqachon foydalangansiz.")
    if not bad and p["max"] and p["used"] >= p["max"]: bad = "Promokod limiti tugagan."
    if bad:
        _PFAIL.setdefault(uid, []).append(_now().timestamp()); raise PayErr(404, bad)
    return p


def _disc_price(p, price):
    price = int(price)
    d = price * p["value"] // 100 if p["kind"] == "pct" else p["value"]
    return max(MIN_PAY, price - int(d))


def _promo_label(p):
    return ("%d kun tekin Premium" % p["value"]) if p["kind"] == "days" else (("-%d%% chegirma" % p["value"]) if p["kind"] == "pct" else ("-%s so‘m chegirma" % _fmt(p["value"])))


def promo_check(uid, b):
    with _C["db"]() as c:
        p = _promo_valid(c, uid, b.get("code"))
        out = {"ok": True, "code": p["code"], "kind": p["kind"], "value": p["value"], "label": _promo_label(p)}
        if p["kind"] != "days":
            plan = next((x for x in _plans_eff(c, _cfg_all(c)) if x["id"] == str(b.get("plan") or "")), None)
            if plan: out["price"] = int(plan["price"]); out["new_price"] = _disc_price(p, plan["price"])
        return out


def promo_redeem(uid, b):
    uid = int(uid)
    with _C["db"]() as c:
        p = _promo_valid(c, uid, b.get("code"))
        if p["kind"] != "days": raise PayErr(400, "Bu chegirma kodi: to‘lov ekranida paket tanlab, kodni shu yerda kiriting.")
        cur = c.execute("UPDATE app_promo SET used=used+1 WHERE code=? AND (max_uses=0 OR used<max_uses)", (p["code"],))
        if cur.rowcount != 1: raise PayErr(404, "Promokod limiti tugagan.")
        until = _grant(c, uid, p["value"], "Promokod " + p["code"])
        c.execute("INSERT INTO app_promo_use(code, user_id, req_id, at) VALUES(?,?,?,?)", (p["code"], uid, 0, _iso())); c.commit()
    try:
        if _C["notify"]: _C["notify"]("🎟 Promokod ishlatildi: %s (%d kun)\n👤 %s" % (p["code"], p["value"], _login_of(uid)))
    except Exception: pass
    return {"ok": True, "days": p["value"], "until": until}


def _login_of(uid):
    try:
        with _C["db"]() as c: return (c.execute("SELECT login FROM app_account WHERE user_id=?", (int(uid),)).fetchone() or [uid])[0]
    except Exception: return uid


def _gen_code(c):
    import secrets
    al = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    for _ in range(40):
        code = "".join(secrets.choice(al) for _ in range(8))
        if not c.execute("SELECT 1 FROM app_promo WHERE code=?", (code,)).fetchone(): return code
    raise PayErr(500, "Kod yaratib bo‘lmadi.")


def promo_create(b):
    kind = str(b.get("kind") or "")
    if kind not in PROMO_KINDS: raise PayErr(400, "Kod turi noto‘g‘ri.")
    val = _int(b.get("value"), 0, 0, 10_000_000)
    if kind == "days" and not (1 <= val <= 3650): raise PayErr(400, "Kun soni 1–3650 oralig‘ida bo‘lsin.")
    if kind == "pct" and not (1 <= val <= 95): raise PayErr(400, "Foiz 1–95 oralig‘ida bo‘lsin.")
    if kind == "sum" and not (1000 <= val <= 1_000_000): raise PayErr(400, "Summa 1 000 – 1 000 000 so‘m oralig‘ida bo‘lsin.")
    mx = _int(b.get("max_uses"), 1, 0, 1_000_000)
    vd = _int(b.get("valid_days"), 0, 0, 3650)
    exp = _iso(_now() + timedelta(days=vd)) if vd else ""
    note = str(b.get("note") or "").strip()[:60]
    n = _int(b.get("count"), 1, 1, 50)
    custom = _ncode(b.get("code"))
    if custom and n > 1: raise PayErr(400, "Bir nechta kod yaratishda kodni o‘zi tanlab bo‘lmaydi.")
    made = []
    with _C["db"]() as c:
        for _ in range(n):
            code = custom or _gen_code(c)
            if custom and (len(custom) < 4 or c.execute("SELECT 1 FROM app_promo WHERE code=?", (code,)).fetchone()): raise PayErr(409, "Bu kod band yoki juda qisqa (kamida 4 belgi).")
            c.execute("INSERT INTO app_promo(code, kind, value, max_uses, expires, note, created) VALUES(?,?,?,?,?,?,?)", (code, kind, val, mx if n == 1 else (mx or 1), exp, note, _iso())); made.append(code)
        c.commit()
    return {"ok": True, "codes": made}


def promo_list():
    with _C["db"]() as c:
        rows = c.execute("SELECT code, kind, value, max_uses, used, expires, note, active, created FROM app_promo ORDER BY created DESC, rowid DESC LIMIT 300").fetchall()
    now = _iso()
    return {"ok": True, "items": [{"code": r[0], "kind": r[1], "value": r[2], "max": r[3], "used": r[4], "expires": r[5], "note": r[6], "active": bool(r[7]), "created": r[8],
                                   "label": _promo_label({"kind": r[1], "value": int(r[2])}), "expired": bool(r[5] and r[5] < now)} for r in rows]}


def promo_uses(code):
    code = _ncode(code)
    with _C["db"]() as c:
        rows = c.execute("SELECT u.user_id, a.login, u.at, u.req_id FROM app_promo_use u LEFT JOIN app_account a ON a.user_id=u.user_id WHERE u.code=? ORDER BY u.at DESC LIMIT 200", (code,)).fetchall()
    return {"ok": True, "items": [{"uid": r[0], "login": r[1] or "", "at": r[2], "req": r[3]} for r in rows]}


def promo_toggle(code, on):
    with _C["db"]() as c:
        c.execute("UPDATE app_promo SET active=? WHERE code=?", (1 if on else 0, _ncode(code))); c.commit()
    return {"ok": True}


def promo_del(code):
    code = _ncode(code)
    with _C["db"]() as c:
        c.execute("DELETE FROM app_promo WHERE code=?", (code,)); c.execute("DELETE FROM app_promo_use WHERE code=?", (code,)); c.commit()
    return {"ok": True}


def _promo_release(c, rid):
    """Rad etilgan ariza: kodni qaytarib beramiz (foydalanuvchi qayta urina oladi)."""
    r = c.execute("SELECT promo FROM app_payreq WHERE id=?", (int(rid),)).fetchone()
    if r and r[0]:
        d = c.execute("DELETE FROM app_promo_use WHERE code=? AND req_id=?", (r[0], int(rid)))
        if d.rowcount: c.execute("UPDATE app_promo SET used=MAX(0, used-1) WHERE code=?", (r[0],))


def _grant(c, uid, days, title):
    uid = int(uid); now = _now()
    r = c.execute("SELECT kind, expires_at, plan_until FROM app_account WHERE user_id=?", (uid,)).fetchone()
    if not r:
        if uid >= APP_ID_BASE: raise PayErr(404, "Foydalanuvchi hisobi topilmadi.")
        t = c.execute("SELECT plan_until FROM tg_plan WHERE user_id=?", (uid,)).fetchone()   # v219: Telegram foydalanuvchisi
        base = now
        if t and t[0]:
            try: base = max(base, datetime.fromisoformat(t[0]))
            except Exception: pass
        new = _iso(base + timedelta(days=int(days)))
        c.execute("INSERT INTO tg_plan(user_id, plan_until, plan) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET plan_until=excluded.plan_until, plan=excluded.plan", (uid, new, title))
        return new
    base = now
    if r[2]:
        try: base = max(base, datetime.fromisoformat(r[2]))
        except Exception: pass
    new = _iso(base + timedelta(days=int(days)))
    c.execute("UPDATE app_account SET plan_until=?, plan=? WHERE user_id=?", (new, title, uid))
    return new


def admin_list(status="new"):
    st = str(status or "new")
    with _C["db"]() as c:
        q = "SELECT id, user_id, login, plan_title, days, amount, method, note, status, reason, created, decided, (img IS NOT NULL), promo, orig FROM app_payreq"
        rows = c.execute(q + (" WHERE status='new' ORDER BY id" if st == "new" else " ORDER BY id DESC LIMIT 60")).fetchall()
        cnt = c.execute("SELECT COUNT(*) FROM app_payreq WHERE status='new'").fetchone()[0]
    return {"ok": True, "new_count": int(cnt), "items": [{"id": r[0], "uid": r[1], "login": r[2], "plan_title": r[3], "days": r[4], "amount": r[5], "method": r[6], "note": r[7],
                                                      "status": r[8], "reason": r[9], "created": r[10], "decided": r[11], "has_img": bool(r[12]), "promo": r[13], "orig": r[14]} for r in rows]}


def admin_img(rid):
    with _C["db"]() as c: r = c.execute("SELECT img FROM app_payreq WHERE id=?", (int(rid),)).fetchone()
    if not r or not r[0]: raise PayErr(404, "Rasm topilmadi.")
    raw = bytes(r[0]); mime = "image/jpeg" if raw[:2] == b"\xff\xd8" else ("image/png" if raw[:4] == b"\x89PNG" else "image/webp")
    return {"ok": True, "img": "data:%s;base64,%s" % (mime, base64.b64encode(raw).decode())}


def admin_decide(rid, ok, reason="", days=None):
    rid = int(rid)
    with _C["db"]() as c:
        r = c.execute("SELECT user_id, plan_title, days, status FROM app_payreq WHERE id=?", (rid,)).fetchone()
        if not r: raise PayErr(404, "Ariza topilmadi.")
        if ok:
            if r[3] == "ok": raise PayErr(409, "Bu ariza allaqachon tasdiqlangan.")
            d = _int(days, r[2], 1, 3650) if days not in (None, "") else int(r[2])
            until = _grant(c, r[0], d, r[1])
            c.execute("UPDATE app_payreq SET status='ok', decided=?, reason='' WHERE id=?", (_iso(), rid))
            try:
                import app_grow; app_grow.push(r[0], "👑 To‘lov tasdiqlandi", "Premium %d kunga faollashtirildi. Omad tilaymiz!" % d, "pay", c)
            except Exception: pass
            c.commit()
            return {"ok": True, "until": until}
        if r[3] == "ok": raise PayErr(409, "Tasdiqlangan arizani rad etib bo‘lmaydi.")
        why = str(reason or "").strip()[:160] or "Chek tasdiqlanmadi"
        c.execute("UPDATE app_payreq SET status='no', decided=?, reason=? WHERE id=?", (_iso(), why, rid)); _promo_release(c, rid)
        try:
            import app_grow; app_grow.push(r[0], "To‘lov arizasi rad etildi", why + ". Qayta urinib ko‘ring yoki admin bilan bog‘laning.", "pay", c)
        except Exception: pass
        c.commit()
    return {"ok": True}


# ---------------------------------------------------------------- marshrutlash
def handle(path, body, uid, admin):
    """/api/ax/pay/* -> (status, dict). (Ilova a'zosi yoki admin tekshiruvi app_extra.handle da bajarilgan.)"""
    body = body if isinstance(body, dict) else {}
    try:
        a = path.split("?")[0][len("/api/ax/pay/"):]
        if a.startswith("admin/"):
            if not admin: return 403, {"ok": False, "error": "Faqat admin."}
            a = a[6:]
            if a == "list": return 200, admin_list(body.get("status"))
            if a == "img": return 200, admin_img(body.get("id"))
            if a == "approve": return 200, admin_decide(body.get("id"), True, days=body.get("days"))
            if a == "reject": return 200, admin_decide(body.get("id"), False, reason=body.get("reason"))
            if a == "promo/list": return 200, promo_list()
            if a == "promo/create": return 200, promo_create(body)
            if a == "promo/toggle": return 200, promo_toggle(body.get("code"), bool(body.get("on")))
            if a == "promo/del": return 200, promo_del(body.get("code"))
            if a == "promo/uses": return 200, promo_uses(body.get("code"))
            if a == "cfg/get": return 200, cfg_get()
            if a == "cfg/set": return 200, cfg_set(body)
            return 404, {"ok": False, "error": "Topilmadi."}
        if a == "state": return 200, state(uid)
        if a == "promo/check": return 200, promo_check(uid, body)
        if a == "promo/redeem": return 200, promo_redeem(uid, body)
        if a == "submit": return 200, submit(uid, body)
        if a == "preview": return 200, preview(uid, body.get("sec"))
    except PayErr as e: return e.status, {"ok": False, "error": e.msg}
    return 404, {"ok": False, "error": "Topilmadi."}
