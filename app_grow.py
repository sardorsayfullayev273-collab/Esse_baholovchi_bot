# -*- coding: utf-8 -*-
"""v209 — o'sish va aloqa: parol tiklash so'rovi, ilova ichidagi bildirishnoma qutisi, referal.
• Parol so'rovi: foydalanuvchi «Parolni unutdim»da loginini yozadi → adminga Telegram xabari + admin panelda ro'yxat → admin yangi parol beradi.
• Bildirishnomalar (app_inbox): to'lov tasdiqlandi/rad etildi, referal bonusi, admin e'lonlari (hammaga). Ilova ochilganda 🔔 belgisi.
• Referal: har foydalanuvchining kodi bor; yangi foydalanuvchi kodni kiritsa — ikkalasiga REF_DAYS kun Premium (kuniga/umumiy chegara bilan).
Marshrut: /api/ax/g/* (app_extra.handle orqali, faqat ilova a'zolari) va /api/app/forgot (tokensiz, app_auth.handle_public orqali)."""
import re, secrets, time
from datetime import datetime, timezone, timedelta

REF_DAYS = 3            # taklif qilgan ham, taklif qilingan ham shuncha kun oladi
REF_MAX = 10            # bitta foydalanuvchi ko'pi bilan nechta taklif uchun bonus oladi
REF_WINDOW_DAYS = 7     # kodni faqat yangi hisob (ro'yxatdan 7 kun ichida) kirita oladi
INBOX_KEEP = 40
_C = {"db": None, "notify": None}
_AL = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"


class GErr(Exception):
    def __init__(self, status, msg): self.status = status; self.msg = msg


def configure(get_db, notify=None):
    _C["db"] = get_db; _C["notify"] = notify


def _now(): return datetime.now(timezone.utc)
def _iso(d=None): return (d or _now()).isoformat(timespec="seconds")


def init():
    with _C["db"]() as c:
        c.execute("CREATE TABLE IF NOT EXISTS app_pwreq(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, login TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'new', created TEXT NOT NULL, done TEXT, ip TEXT)")
        c.execute("CREATE INDEX IF NOT EXISTS ix_pwreq_s ON app_pwreq(status, id)")
        c.execute("CREATE TABLE IF NOT EXISTS app_inbox(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL DEFAULT 0, title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', kind TEXT NOT NULL DEFAULT 'info', created TEXT NOT NULL)")
        c.execute("CREATE INDEX IF NOT EXISTS ix_inbox_u ON app_inbox(user_id, id)")
        c.execute("CREATE TABLE IF NOT EXISTS app_inbox_seen(user_id INTEGER PRIMARY KEY, last_id INTEGER NOT NULL DEFAULT 0)")
        c.execute("CREATE TABLE IF NOT EXISTS app_ref(user_id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL)")
        c.execute("CREATE TABLE IF NOT EXISTS app_ref_use(invitee INTEGER PRIMARY KEY, inviter INTEGER NOT NULL, at TEXT NOT NULL, rewarded INTEGER NOT NULL DEFAULT 0)")
        c.execute("CREATE INDEX IF NOT EXISTS ix_refuse_i ON app_ref_use(inviter)")
        c.commit()


# ---------------------------------------------------------------- bildirishnoma qutisi
def push(uid, title, body="", kind="info", c=None):
    """uid=0 — hammaga. Xato bo'lsa jim: asosiy ish (to'lov, referal) buzilmasin."""
    try:
        if c is not None:
            c.execute("INSERT INTO app_inbox(user_id,title,body,kind,created) VALUES(?,?,?,?,?)", (int(uid), str(title)[:80], str(body)[:400], str(kind)[:12], _iso()))
            return
        with _C["db"]() as cc:
            cc.execute("INSERT INTO app_inbox(user_id,title,body,kind,created) VALUES(?,?,?,?,?)", (int(uid), str(title)[:80], str(body)[:400], str(kind)[:12], _iso())); cc.commit()
    except Exception:
        pass


def inbox(uid):
    uid = int(uid)
    with _C["db"]() as c:
        rows = c.execute("SELECT id, title, body, kind, created FROM app_inbox WHERE user_id IN (0, ?) ORDER BY id DESC LIMIT ?", (uid, INBOX_KEEP)).fetchall()
        s = c.execute("SELECT last_id FROM app_inbox_seen WHERE user_id=?", (uid,)).fetchone()
        if s is None:   # yangi foydalanuvchiga eski e'lonlar «o'qilmagan» bo'lib ko'rinmasin
            mx = c.execute("SELECT COALESCE(MAX(id),0) FROM app_inbox WHERE user_id=0").fetchone()[0]
            own = c.execute("SELECT COALESCE(MIN(id),0) FROM app_inbox WHERE user_id=?", (uid,)).fetchone()[0]
            last = min(mx, own - 1) if own else mx
            c.execute("INSERT OR IGNORE INTO app_inbox_seen(user_id,last_id) VALUES(?,?)", (uid, max(0, last))); c.commit()
            last = max(0, last)
        else:
            last = int(s[0])
    items = [{"id": r[0], "title": r[1], "body": r[2], "kind": r[3], "at": r[4], "new": r[0] > last} for r in rows]
    return {"ok": True, "unread": sum(1 for x in items if x["new"]), "items": items}


def inbox_seen(uid):
    uid = int(uid)
    with _C["db"]() as c:
        mx = c.execute("SELECT COALESCE(MAX(id),0) FROM app_inbox WHERE user_id IN (0, ?)", (uid,)).fetchone()[0]
        c.execute("INSERT INTO app_inbox_seen(user_id,last_id) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET last_id=excluded.last_id", (uid, int(mx))); c.commit()
    return {"ok": True}


def broadcast(title, body):
    title = str(title or "").strip(); body = str(body or "").strip()
    if len(title) < 3: raise GErr(400, "Sarlavha kamida 3 belgi.")
    push(0, title, body, "news")
    with _C["db"]() as c:   # eskilarini tozalash
        c.execute("DELETE FROM app_inbox WHERE id < (SELECT COALESCE(MAX(id),0) FROM app_inbox) - 400"); c.commit()
    return {"ok": True}


# ---------------------------------------------------------------- parol tiklash so'rovi
def forgot(login, ip=""):
    """Tokensiz. Hisob bor-yo'qligini bildirmaydi: har doim bir xil javob."""
    s = str(login or "").strip().lower()
    d = re.sub(r"\D", "", s)
    if re.fullmatch(r"(998)?\d{9}", d) and not re.search(r"[a-z_]", s): s = d if d.startswith("998") else "998" + d
    if not re.fullmatch(r"[a-z0-9_.]{4,24}", s): raise GErr(400, "Telefon raqam yoki loginingizni to‘g‘ri kiriting.")
    note = None
    with _C["db"]() as c:
        r = c.execute("SELECT user_id, login, name, created_at, last_login, kind FROM app_account WHERE login=? AND kind IN ('solo','paid')", (s,)).fetchone()
        if ip:   # bitta IP soatiga 5 tadan ortiq so'rov yarata olmaydi (adminga spam bo'lmasin)
            since = _iso(_now() - timedelta(hours=1))
            if c.execute("SELECT COUNT(*) FROM app_pwreq WHERE ip=? AND created>?", (str(ip)[:45], since)).fetchone()[0] >= 5: r = None
        if r:
            ex = c.execute("SELECT id FROM app_pwreq WHERE user_id=? AND status='new'", (int(r[0]),)).fetchone()
            if not ex:
                c.execute("INSERT INTO app_pwreq(user_id,login,status,created,ip) VALUES(?,?,?,?,?)", (int(r[0]), r[1], "new", _iso(), str(ip)[:45])); c.commit()
                note = "🔑 Parol tiklash so‘rovi\n👤 %s\n📱 %s\n📝 Ro‘yxatdan: %s\n🕒 Oxirgi kirish: %s\n\nIlova → Boshqaruv → Foydalanuvchilar → «Parol so‘rovlari» bo‘limida yangi parol bering va foydalanuvchiga Telegramda yuboring." % ((r[2] or "—"), r[1], (r[3] or "")[:10], (r[4] or "hali kirmagan")[:16].replace("T", " "))
    if note and _C["notify"]:
        try: _C["notify"](note)
        except Exception: pass
    return {"ok": True, "msg": "So‘rovingiz adminga yuborildi. Admin yangi parolni Telegram orqali yuboradi. Tezroq bo‘lishi uchun adminga ham yozing."}


def pw_list():
    with _C["db"]() as c:
        rows = c.execute("SELECT q.id, q.user_id, q.login, q.created, a.name, a.created_at, a.last_login, a.kind FROM app_pwreq q LEFT JOIN app_account a ON a.user_id=q.user_id WHERE q.status='new' ORDER BY q.id").fetchall()
    return {"ok": True, "items": [{"id": r[0], "uid": r[1], "login": r[2], "at": r[3], "name": r[4] or "", "reg": r[5], "last": r[6]} for r in rows]}


def pw_done(rid):
    with _C["db"]() as c:
        c.execute("UPDATE app_pwreq SET status='done', done=? WHERE id=?", (_iso(), int(rid or 0))); c.commit()
    return {"ok": True}


def pw_done_uid(uid):
    """Admin parolni boshqa yo'l bilan (Foydalanuvchi kartasidan) tiklasa — ochiq so'rov yopiladi."""
    try:
        with _C["db"]() as c:
            c.execute("UPDATE app_pwreq SET status='done', done=? WHERE user_id=? AND status='new'", (_iso(), int(uid))); c.commit()
    except Exception: pass


# ---------------------------------------------------------------- referal
def _code_of(c, uid):
    r = c.execute("SELECT code FROM app_ref WHERE user_id=?", (int(uid),)).fetchone()
    if r: return r[0]
    for _ in range(20):
        code = "".join(secrets.choice(_AL) for _ in range(6))
        try:
            c.execute("INSERT INTO app_ref(user_id, code) VALUES(?,?)", (int(uid), code)); return code
        except Exception: continue
    raise GErr(500, "Kod yaratib bo‘lmadi. Keyinroq urinib ko‘ring.")


def ref_state(uid):
    uid = int(uid)
    with _C["db"]() as c:
        code = _code_of(c, uid); c.commit()
        rows = c.execute("SELECT u.at, a.name, a.login, u.rewarded FROM app_ref_use u LEFT JOIN app_account a ON a.user_id=u.invitee WHERE u.inviter=? ORDER BY u.at DESC LIMIT 30", (uid,)).fetchall()
        used = c.execute("SELECT inviter FROM app_ref_use WHERE invitee=?", (uid,)).fetchone()
        acc = c.execute("SELECT created_at FROM app_account WHERE user_id=?", (uid,)).fetchone()
    can = False
    if acc and not used:
        try: can = (_now() - datetime.fromisoformat(acc[0])).days < REF_WINDOW_DAYS
        except Exception: can = False
    def nm(n, lg): n = (n or "").strip().split(" ")[0] if n else ""; return n or ("…" + str(lg or "")[-3:])
    return {"ok": True, "code": code, "days": REF_DAYS, "max": REF_MAX, "friends": [{"name": nm(r[1], r[2]), "at": r[0], "rewarded": bool(r[3])} for r in rows],
            "earned": sum(1 for r in rows if r[3]) * REF_DAYS, "used": bool(used), "can_enter": can}


def ref_use(uid, code):
    uid = int(uid); code = re.sub(r"[^A-Z0-9]", "", str(code or "").upper())
    if len(code) != 6: raise GErr(400, "Kod 6 belgidan iborat bo‘lsin.")
    import app_pay
    with _C["db"]() as c:
        me = c.execute("SELECT created_at, kind FROM app_account WHERE user_id=?", (uid,)).fetchone()
        if not me or me[1] not in ("solo", "paid"): raise GErr(403, "Bu amal faqat ilova hisobi uchun.")
        if c.execute("SELECT 1 FROM app_ref_use WHERE invitee=?", (uid,)).fetchone(): raise GErr(409, "Siz taklif kodini allaqachon kiritgansiz.")
        try:
            if (_now() - datetime.fromisoformat(me[0])).days >= REF_WINDOW_DAYS: raise GErr(400, "Taklif kodini faqat ro‘yxatdan o‘tgan dastlabki %d kun ichida kiritish mumkin." % REF_WINDOW_DAYS)
        except GErr: raise
        except Exception: pass
        r = c.execute("SELECT user_id FROM app_ref WHERE code=?", (code,)).fetchone()
        if not r: raise GErr(404, "Bunday kod topilmadi. Do‘stingizdan qayta so‘rang.")
        inv = int(r[0])
        if inv == uid: raise GErr(400, "O‘z kodingizni kirita olmaysiz.")
        done = c.execute("SELECT COUNT(*) FROM app_ref_use WHERE inviter=? AND rewarded=1", (inv,)).fetchone()[0]
        rew = 1 if done < REF_MAX else 0
        c.execute("INSERT INTO app_ref_use(invitee, inviter, at, rewarded) VALUES(?,?,?,?)", (uid, inv, _iso(), rew))
        try: app_pay._grant(c, uid, REF_DAYS, "Taklif bonusi")
        except app_pay.PayErr as e: raise GErr(e.status, e.msg)
        nm = c.execute("SELECT name, login FROM app_account WHERE user_id=?", (uid,)).fetchone()
        push(uid, "🎁 Bonus: +%d kun Premium" % REF_DAYS, "Do‘stingiz taklifi bilan qo‘shildingiz. Premium muddatingiz %d kunga uzaydi." % REF_DAYS, "gift", c)
        if rew:
            try:
                app_pay._grant(c, inv, REF_DAYS, "Taklif bonusi")
                first = ((nm[0] or "").strip().split(" ")[0] if nm and nm[0] else "Do‘stingiz")
                push(inv, "🎁 %s qo‘shildi: +%d kun" % (first, REF_DAYS), "Taklifingiz bilan yangi o‘quvchi keldi. Premium muddatingiz %d kunga uzaydi." % REF_DAYS, "gift", c)
            except Exception: pass
        c.commit()
    return {"ok": True, "days": REF_DAYS}


def ref_stats():
    with _C["db"]() as c:
        tot = c.execute("SELECT COUNT(*), COALESCE(SUM(rewarded),0) FROM app_ref_use").fetchone()
        top = c.execute("SELECT u.inviter, COUNT(*), a.name, a.login FROM app_ref_use u LEFT JOIN app_account a ON a.user_id=u.inviter GROUP BY u.inviter ORDER BY 2 DESC LIMIT 10").fetchall()
    return {"ok": True, "total": int(tot[0]), "rewarded": int(tot[1]), "top": [{"uid": r[0], "n": r[1], "name": r[2] or "", "login": r[3] or ""} for r in top]}


# ---------------------------------------------------------------- marshrutlash
def handle(path, body, uid, admin):
    """/api/ax/g/* -> (status, dict)."""
    body = body if isinstance(body, dict) else {}
    try:
        a = path.split("?")[0][len("/api/ax/g/"):]
        if a.startswith("admin/"):
            if not admin: return 403, {"ok": False, "error": "Faqat admin."}
            a = a[6:]
            if a == "pw/list": return 200, pw_list()
            if a == "pw/done": return 200, pw_done(body.get("id"))
            if a == "broadcast": return 200, broadcast(body.get("title"), body.get("body"))
            if a == "ref/stats": return 200, ref_stats()
            return 404, {"ok": False, "error": "Topilmadi."}
        if a == "inbox": return 200, inbox(uid)
        if a == "inbox/seen": return 200, inbox_seen(uid)
        if a == "ref": return 200, ref_state(uid)
        if a == "ref/use": return 200, ref_use(uid, body.get("code"))
    except GErr as e: return e.status, {"ok": False, "error": e.msg}
    return 404, {"ok": False, "error": "Topilmadi."}
