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


def configure(get_db, notify=None, send=None):
    _C["db"] = get_db; _C["notify"] = notify; _C["send"] = send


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
        c.execute("CREATE TABLE IF NOT EXISTS app_game_log(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, day TEXT NOT NULL, game TEXT NOT NULL, lv INTEGER DEFAULT 0, win INTEGER DEFAULT 0, correct INTEGER DEFAULT 0, wrong INTEGER DEFAULT 0, pts INTEGER DEFAULT 0, at TEXT NOT NULL)")
        c.execute("CREATE INDEX IF NOT EXISTS ix_agl_u ON app_game_log(user_id, day)")
        c.execute("CREATE INDEX IF NOT EXISTS ix_agl_d ON app_game_log(day)")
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
    return {"ok": True, "items": [{"id": r[0], "uid": r[1], "login": r[2], "at": r[3], "name": r[4] or "", "reg": r[5], "last": r[6], "tg": (r[7] == "tg")} for r in rows]}


def pw_send(uid, password):
    """Admin yangi parolni foydalanuvchiga BOT orqali yuboradi (faqat botga bog'langan, kind='tg' hisoblarga)."""
    uid = int(uid or 0); password = str(password or "").strip()
    if not uid or not password or len(password) > 64: raise GErr(400, "Ma‘lumot noto‘g‘ri.")
    if not _C.get("send"): raise GErr(503, "Bot orqali yuborish sozlanmagan.")
    with _C["db"]() as c:
        r = c.execute("SELECT login, kind FROM app_account WHERE user_id=?", (uid,)).fetchone()
    if not r: raise GErr(404, "Foydalanuvchi topilmadi.")
    if r[1] != "tg": raise GErr(400, "Bu hisob botga bog‘lanmagan — parolni qo‘lda (nusxa orqali) yuboring.")
    text = ("🔑 Parolingiz yangilandi\n\nLogin: " + r[0] + "\nYangi parol: " + password +
            "\n\nIlovaga kirgach, Profil → «Parolni almashtirish» orqali o‘zingizga qulay parolni o‘rnating. Parolni hech kimga bermang.")
    ok, err = _C["send"](uid, text)
    if not ok: raise GErr(502, "Yuborib bo‘lmadi" + (": " + err if err else "") + ". Parolni nusxa orqali yuboring.")
    return {"ok": True}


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

# ---------------------------------------------------------------- v214: yutuqlar (XP, kunlik vazifa, nishon, haftalik reyting)
DAY_PTS_CAP = 700            # kuniga eng ko'pi bilan shuncha ball (suiiste'molga qarshi)
MIN_GAP_S = 12               # ikki o'yin natijasi orasidagi eng kam vaqt
GAMES = ("castle", "poyga", "gift", "anagram", "blits", "chess")
TASKS = [  # (id, matn, belgi, maqsad, qiymat funksiyasi kaliti)
    ("t_castle", "Qal‘ada 10 ta to‘g‘ri javob", "🏰", 10),
    ("t_poyga", "Poygada 10 ta to‘g‘ri javob", "🐎", 10),
    ("t_win", "Bugun 1 ta g‘alaba qozoning", "🏆", 1),
]
TASK_BONUS = 50
LEVELS = [(0, "Yangi boshlovchi"), (150, "Mashqchi"), (500, "Bilimdon"), (1200, "Mohir"), (2500, "Ustoz"), (5000, "Mumtoz ustasi")]
BADGES = [
    ("first_win", "🏰", "Birinchi g‘alaba", "Birinchi marta g‘alaba qozoning"),
    ("w10", "🏆", "10 g‘alaba", "Jami 10 ta g‘alaba"),
    ("w50", "👑", "50 g‘alaba", "Jami 50 ta g‘alaba"),
    ("c100", "🎯", "100 to‘g‘ri", "Jami 100 ta to‘g‘ri javob"),
    ("c1000", "🎓", "1000 to‘g‘ri", "Jami 1000 ta to‘g‘ri javob"),
    ("perfect", "💎", "Beg‘ubor", "Birorta xatosiz g‘alaba"),
    ("both", "⚔️", "Ikki jangchi", "Qal‘ada ham, Poygada ham g‘alaba"),
    ("d3", "🔥", "3 kun ketma-ket", "3 kun ketma-ket o‘ynang"),
    ("d7", "🌟", "7 kun ketma-ket", "7 kun ketma-ket o‘ynang"),
    ("d14", "🚀", "14 kun ketma-ket", "14 kun ketma-ket o‘ynang"),
    ("task7", "📅", "7 kunlik reja", "Kunlik vazifalarni 7 marta to‘liq bajaring"),
    ("top3", "🥇", "Haftalik TOP-3", "Haftalik reytingda (kamida 5 ishtirokchi) eng yaxshi 3 talikka kiring"),
]


def _tday(d=None):
    return ((d or _now()) + timedelta(hours=5)).strftime("%Y-%m-%d")


def _week_start():
    t = _now() + timedelta(hours=5)
    return (t - timedelta(days=t.weekday())).strftime("%Y-%m-%d")


def _level(xp):
    cur = LEVELS[0]; nxt = None
    for i, (need, name) in enumerate(LEVELS):
        if xp >= need:
            cur = (need, name); nxt = LEVELS[i + 1] if i + 1 < len(LEVELS) else None
    return {"name": cur[1], "from": cur[0], "to": nxt[0] if nxt else None, "next": nxt[1] if nxt else None}


def _short(name, login):
    n = (name or "").strip().split()
    if n:
        return n[0] + (" " + n[1][0] + "." if len(n) > 1 and n[1] else "")
    return "…" + str(login or "")[-3:]


def _tasks_state(c, uid, day):
    r = c.execute("SELECT game, SUM(correct), SUM(win) FROM app_game_log WHERE user_id=? AND day=? AND game IN ('castle','poyga','gift','anagram','blits','chess') GROUP BY game", (uid, day)).fetchall()
    cc = {g: (a or 0) for g, a, b in r}; wins = sum((b or 0) for g, a, b in r)
    vals = {"t_castle": cc.get("castle", 0), "t_poyga": cc.get("poyga", 0), "t_win": wins}
    out = [{"id": t[0], "text": t[1], "ico": t[2], "goal": t[3], "cur": min(vals[t[0]], t[3]), "done": vals[t[0]] >= t[3]} for t in TASKS]
    bonus = bool(c.execute("SELECT 1 FROM app_game_log WHERE user_id=? AND day=? AND game='bonus'", (uid, day)).fetchone())
    return out, bonus


def _streak_days(c, uid):
    days = {r[0] for r in c.execute("SELECT DISTINCT day FROM app_game_log WHERE user_id=? AND game IN ('castle','poyga','gift','anagram','blits','chess') ORDER BY day DESC LIMIT 60", (uid,)).fetchall()}
    cur = datetime.strptime(_tday(), "%Y-%m-%d"); n = 0
    if cur.strftime("%Y-%m-%d") not in days: cur -= timedelta(days=1)
    while cur.strftime("%Y-%m-%d") in days: n += 1; cur -= timedelta(days=1)
    return n


def _week_rank(c, uid):
    ws = _week_start()
    rows = c.execute("SELECT user_id, SUM(pts) p FROM app_game_log WHERE day>=? GROUP BY user_id HAVING p>0 ORDER BY p DESC, MIN(at) ASC", (ws,)).fetchall()
    rank = None
    for i, r in enumerate(rows):
        if r[0] == uid: rank = i + 1; break
    return rows, rank


def _badges(c, uid, rank):
    g = c.execute("SELECT COALESCE(SUM(win),0), COALESCE(SUM(correct),0) FROM app_game_log WHERE user_id=? AND game IN ('castle','poyga','gift','anagram','blits','chess')", (uid,)).fetchone()
    wins, corr = g[0], g[1]
    perfect = c.execute("SELECT 1 FROM app_game_log WHERE user_id=? AND win=1 AND wrong=0 AND correct>=8 LIMIT 1", (uid,)).fetchone()
    wg = {r[0] for r in c.execute("SELECT DISTINCT game FROM app_game_log WHERE user_id=? AND win=1", (uid,)).fetchall()}
    st = _streak_days(c, uid)
    t7 = c.execute("SELECT COUNT(*) FROM app_game_log WHERE user_id=? AND game='bonus'", (uid,)).fetchone()[0]
    have = {"first_win": wins >= 1, "w10": wins >= 10, "w50": wins >= 50, "c100": corr >= 100, "c1000": corr >= 1000, "perfect": bool(perfect),
            "both": {"castle", "poyga"} <= wg, "d3": st >= 3, "d7": st >= 7, "d14": st >= 14, "task7": t7 >= 7, "top3": bool(rank and rank <= 3)}
    return have, st, wins, corr


def game_report(uid, body):
    uid = int(uid); game = str(body.get("game") or "")
    if game not in GAMES: raise GErr(400, "O‘yin noto‘g‘ri.")
    def _i(k, hi): 
        try: return max(0, min(hi, int(body.get(k) or 0)))
        except Exception: return 0
    lv, correct, wrong = _i("lv", 30), _i("correct", 80), _i("wrong", 80)
    win = 1 if body.get("win") else 0
    if correct + wrong < 3: return {"ok": True, "pts": 0, "skipped": True}
    day = _tday(); now = _iso()
    with _C["db"]() as c:
        last = c.execute("SELECT at FROM app_game_log WHERE user_id=? AND game IN ('castle','poyga','gift','anagram','blits','chess') ORDER BY id DESC LIMIT 1", (uid,)).fetchone()
        if last:
            try:
                if (_now() - datetime.fromisoformat(last[0])).total_seconds() < MIN_GAP_S: return {"ok": True, "pts": 0, "skipped": True}
            except Exception: pass
        used = c.execute("SELECT COALESCE(SUM(pts),0) FROM app_game_log WHERE user_id=? AND day=? AND game!='bonus'", (uid, day)).fetchone()[0]
        pts = correct * 10 + (40 + lv * 6 if win else 0) - wrong * 2
        pts = max(0, min(pts, max(0, DAY_PTS_CAP - used)))
        r0, rk0 = _week_rank(c, uid); rk0 = rk0 if len(r0) >= 5 else None
        b0, _, _, _ = _badges(c, uid, rk0)
        t0, bonus0 = _tasks_state(c, uid, day)
        c.execute("INSERT INTO app_game_log(user_id,day,game,lv,win,correct,wrong,pts,at) VALUES(?,?,?,?,?,?,?,?,?)", (uid, day, game, lv, win, correct, wrong, pts, now))
        t1, bonus1 = _tasks_state(c, uid, day)
        got_bonus = 0
        if all(t["done"] for t in t1) and not bonus1:
            c.execute("INSERT INTO app_game_log(user_id,day,game,lv,win,correct,wrong,pts,at) VALUES(?,?,'bonus',0,0,0,0,?,?)", (uid, day, TASK_BONUS, now)); got_bonus = TASK_BONUS
        r1, rk1 = _week_rank(c, uid); rk1 = rk1 if len(r1) >= 5 else None
        b1, _, _, _ = _badges(c, uid, rk1)
        c.commit()
    new_b = [{"id": b[0], "ico": b[1], "name": b[2]} for b in BADGES if b1.get(b[0]) and not b0.get(b[0])]
    done_now = [t0[i]["text"] for i in range(len(t1)) if t1[i]["done"] and not t0[i]["done"]]
    return {"ok": True, "pts": pts, "bonus": got_bonus, "new_badges": new_b, "tasks_done": done_now, "capped": pts == 0 and used >= DAY_PTS_CAP}


def hub(uid):
    uid = int(uid); day = _tday()
    with _C["db"]() as c:
        rows, rank = _week_rank(c, uid)
        tasks, bonus = _tasks_state(c, uid, day)
        have, st, wins, corr = _badges(c, uid, rank if len(rows) >= 5 else None)
        xp = c.execute("SELECT COALESCE(SUM(pts),0) FROM app_game_log WHERE user_id=?", (uid,)).fetchone()[0]
        wk = c.execute("SELECT COALESCE(SUM(pts),0) FROM app_game_log WHERE user_id=? AND day>=?", (uid, _week_start())).fetchone()[0]
        top = []
        for i, r in enumerate(rows[:20]):
            a = c.execute("SELECT name, login FROM app_account WHERE user_id=?", (r[0],)).fetchone()
            top.append({"rank": i + 1, "name": _short(a[0] if a else "", a[1] if a else ""), "pts": r[1], "me": r[0] == uid})
    return {"ok": True, "xp": xp, "level": _level(xp), "week_pts": wk, "rank": rank, "players": len(rows), "streak": st, "wins": wins, "correct": corr,
            "tasks": tasks, "bonus": TASK_BONUS, "bonus_got": bonus, "top": top,
            "badges": [{"id": b[0], "ico": b[1], "name": b[2], "hint": b[3], "have": bool(have.get(b[0]))} for b in BADGES]}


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
            if a == "pw/send": return 200, pw_send(body.get("uid"), body.get("password"))
            if a == "broadcast": return 200, broadcast(body.get("title"), body.get("body"))
            if a == "ref/stats": return 200, ref_stats()
            return 404, {"ok": False, "error": "Topilmadi."}
        if a == "inbox": return 200, inbox(uid)
        if a == "inbox/seen": return 200, inbox_seen(uid)
        if a == "ref": return 200, ref_state(uid)
        if a == "ref/use": return 200, ref_use(uid, body.get("code"))
        if a == "game": return 200, game_report(uid, body)
        if a == "hub": return 200, hub(uid)
    except GErr as e: return e.status, {"ok": False, "error": e.msg}
    return 404, {"ok": False, "error": "Topilmadi."}
