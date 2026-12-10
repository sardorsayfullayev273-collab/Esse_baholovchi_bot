# -*- coding: utf-8 -*-
"""v146 — APK qulayliklari (server): videodarslar (YouTube), e'lonlar, bugungi reja/faollik, qidiruv, statistika,
ommaviy hisob yaratish, to'lov yo'riqnomasi va yangilanish sozlamalari.
Barcha yo'llar /api/ax/*. Ommaviy: faqat `info`. Qolganlari — ilova a'zosi yoki admin; `admin/*` — faqat admin."""
import json, random, re, secrets
from datetime import datetime, timedelta, timezone

APP_ID_BASE = 7_000_000_000_000
_C = {"db": None}
_YT_ID = re.compile(r"^[A-Za-z0-9_-]{11}$")
_YT_URL = re.compile(r"(?:youtu\.be/|youtube(?:-nocookie)?\.com/(?:watch\?(?:[^#]*&)?v=|embed/|shorts/|live/|v/))([A-Za-z0-9_-]{11})")
SETTINGS = ("pay_title", "pay_text", "pay_card", "pay_owner", "pay_price", "contact_user", "contact_phone",
            "upd_min_code", "upd_latest_code", "upd_latest_name", "upd_url", "upd_notes", "goal_read_min", "goal_video_min")
DEFAULTS = {"pay_title": "Ilovaga kirish", "pay_text": "To‘lovni amalga oshiring va chekni adminga yuboring. Admin sizga login va parol beradi.",
            "goal_read_min": "10", "goal_video_min": "15", "upd_min_code": "0", "upd_latest_code": "0", "upd_url": "/miniapp/Milliy-sertifikat.apk"}


def configure(get_db): _C["db"] = get_db


def _now(): return datetime.now(timezone.utc)
def _iso(d=None): return (d or _now()).isoformat(timespec="seconds")
def _day(d=None): return (d or _now()).strftime("%Y-%m-%d")


def init():
    with _C["db"]() as c:
        c.execute("CREATE TABLE IF NOT EXISTS app_kv(k TEXT PRIMARY KEY, v TEXT NOT NULL DEFAULT '')")
        c.execute("CREATE TABLE IF NOT EXISTS app_video(id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, cat TEXT NOT NULL DEFAULT 'Darslar', yt TEXT NOT NULL, dur INTEGER NOT NULL DEFAULT 0, descr TEXT NOT NULL DEFAULT '', ord INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL)")
        c.execute("CREATE TABLE IF NOT EXISTS app_vprog(user_id INTEGER NOT NULL, vid INTEGER NOT NULL, pos REAL NOT NULL DEFAULT 0, pct INTEGER NOT NULL DEFAULT 0, done INTEGER NOT NULL DEFAULT 0, upd TEXT NOT NULL, PRIMARY KEY(user_id, vid))")
        c.execute("CREATE TABLE IF NOT EXISTS app_notice(id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', link TEXT NOT NULL DEFAULT '', pinned INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL)")
        c.execute("CREATE TABLE IF NOT EXISTS app_act(user_id INTEGER NOT NULL, day TEXT NOT NULL, k TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(user_id, day, k))")
        c.execute("CREATE INDEX IF NOT EXISTS ix_app_act_day ON app_act(day)")
        c.commit()


class AxErr(Exception):
    def __init__(self, status, msg): super().__init__(msg); self.status = status; self.msg = msg


# ---------------------------------------------------------------- sozlamalar
def _kv_all(c):
    d = dict(DEFAULTS)
    for k, v in c.execute("SELECT k, v FROM app_kv").fetchall():
        if k in SETTINGS: d[k] = v
    return d


def _int(v, dflt=0, lo=None, hi=None):
    try: x = int(float(v))
    except Exception: x = dflt
    if lo is not None: x = max(lo, x)
    if hi is not None: x = min(hi, x)
    return x


def info_public():
    with _C["db"]() as c: d = _kv_all(c)
    return {"ok": True,
            "pay": {"title": d["pay_title"], "text": d["pay_text"], "card": d.get("pay_card", ""), "owner": d.get("pay_owner", ""), "price": d.get("pay_price", ""),
                    "contact_user": d.get("contact_user", ""), "contact_phone": d.get("contact_phone", "")},
            "upd": {"min_code": _int(d["upd_min_code"]), "latest_code": _int(d["upd_latest_code"]), "latest_name": d.get("upd_latest_name", ""), "url": d.get("upd_url", ""), "notes": d.get("upd_notes", "")}}


def settings_get():
    with _C["db"]() as c: d = _kv_all(c)
    return {"ok": True, "settings": {k: d.get(k, "") for k in SETTINGS}}


def settings_set(data):
    n = 0
    with _C["db"]() as c:
        for k in SETTINGS:
            if k in data:
                v = str(data[k] if data[k] is not None else "").strip()[:2000]
                if k.startswith("upd_") and k.endswith("_code") or k.startswith("goal_"): v = str(_int(v, 0, 0, 100000))
                if k == "contact_user": v = v.lstrip("@").strip()[:64]
                c.execute("INSERT INTO app_kv(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", (k, v)); n += 1
        c.commit()
    return {"ok": True, "saved": n}


# ---------------------------------------------------------------- videodarslar (YouTube)
def yt_id(s):
    s = str(s or "").strip()
    if _YT_ID.match(s): return s
    m = _YT_URL.search(s)
    return m.group(1) if m else None


def vid_list(uid):
    with _C["db"]() as c:
        rows = c.execute("SELECT v.id, v.title, v.cat, v.yt, v.dur, v.descr, v.ord, COALESCE(p.pos,0), COALESCE(p.pct,0), COALESCE(p.done,0) FROM app_video v LEFT JOIN app_vprog p ON p.vid=v.id AND p.user_id=? ORDER BY v.ord, v.id", (int(uid),)).fetchall()
    return {"ok": True, "items": [{"id": r[0], "title": r[1], "cat": r[2], "yt": r[3], "dur": r[4], "desc": r[5], "ord": r[6], "pos": r[7], "pct": r[8], "done": bool(r[9])} for r in rows]}


def vid_save(d):
    t = str(d.get("title") or "").strip()[:160]
    y = yt_id(d.get("url") or d.get("yt"))
    if not t: raise AxErr(400, "Dars nomini yozing.")
    if not y: raise AxErr(400, "YouTube havolasi noto‘g‘ri. Masalan: https://youtu.be/XXXXXXXXXXX")
    cat = str(d.get("cat") or "Darslar").strip()[:60] or "Darslar"
    dur = _int(d.get("dur"), 0, 0, 1000); desc = str(d.get("desc") or "").strip()[:1500]; od = _int(d.get("ord"), 0, -100000, 100000)
    with _C["db"]() as c:
        vid = d.get("id")
        if vid:
            if not c.execute("SELECT 1 FROM app_video WHERE id=?", (int(vid),)).fetchone(): raise AxErr(404, "Dars topilmadi.")
            c.execute("UPDATE app_video SET title=?, cat=?, yt=?, dur=?, descr=?, ord=? WHERE id=?", (t, cat, y, dur, desc, od, int(vid)))
        else:
            if "ord" not in d or d.get("ord") in (None, ""): od = (c.execute("SELECT COALESCE(MAX(ord),0) FROM app_video").fetchone()[0] or 0) + 1
            vid = c.execute("INSERT INTO app_video(title,cat,yt,dur,descr,ord,created) VALUES(?,?,?,?,?,?,?)", (t, cat, y, dur, desc, od, _iso())).lastrowid
        c.commit()
    return {"ok": True, "id": int(vid)}


def vid_del(vid):
    with _C["db"]() as c:
        c.execute("DELETE FROM app_video WHERE id=?", (int(vid),)); c.execute("DELETE FROM app_vprog WHERE vid=?", (int(vid),)); c.commit()
    return {"ok": True}


def vid_prog(uid, d):
    vid = _int(d.get("id"), 0); pos = max(0.0, float(d.get("pos") or 0)); dur = max(0.0, float(d.get("dur") or 0)); ended = bool(d.get("ended"))
    with _C["db"]() as c:
        if not c.execute("SELECT 1 FROM app_video WHERE id=?", (vid,)).fetchone(): raise AxErr(404, "Dars topilmadi.")
        old = c.execute("SELECT pct, done FROM app_vprog WHERE user_id=? AND vid=?", (int(uid), vid)).fetchone()
        pct = min(100, int(round(pos / dur * 100))) if dur > 0 else 0
        if ended: pct = 100
        pct = max(pct, old[0] if old else 0); done = 1 if (pct >= 90 or (old and old[1])) else 0
        if ended or pct >= 98: pos = 0.0   # tugagan dars — keyingi safar boshidan
        c.execute("INSERT INTO app_vprog(user_id,vid,pos,pct,done,upd) VALUES(?,?,?,?,?,?) ON CONFLICT(user_id,vid) DO UPDATE SET pos=excluded.pos, pct=excluded.pct, done=excluded.done, upd=excluded.upd", (int(uid), vid, pos, pct, done, _iso()))
        c.commit()
    return {"ok": True, "pct": pct, "done": bool(done)}


# ---------------------------------------------------------------- e'lonlar
def notice_list():
    with _C["db"]() as c: rows = c.execute("SELECT id, title, body, link, pinned, created FROM app_notice ORDER BY pinned DESC, id DESC LIMIT 40").fetchall()
    return {"ok": True, "items": [{"id": r[0], "title": r[1], "body": r[2], "link": r[3], "pinned": bool(r[4]), "created": r[5]} for r in rows]}


def notice_save(d):
    t = str(d.get("title") or "").strip()[:140]; b = str(d.get("body") or "").strip()[:2000]; ln = str(d.get("link") or "").strip()[:300]
    if not t: raise AxErr(400, "Sarlavha yozing.")
    if ln and not re.match(r"^https?://", ln): raise AxErr(400, "Havola https:// bilan boshlansin.")
    with _C["db"]() as c:
        if d.get("id"): c.execute("UPDATE app_notice SET title=?, body=?, link=?, pinned=? WHERE id=?", (t, b, ln, 1 if d.get("pinned") else 0, int(d["id"])))
        else: c.execute("INSERT INTO app_notice(title,body,link,pinned,created) VALUES(?,?,?,?,?)", (t, b, ln, 1 if d.get("pinned") else 0, _iso()))
        c.commit()
    return {"ok": True}


def notice_del(nid):
    with _C["db"]() as c: c.execute("DELETE FROM app_notice WHERE id=?", (int(nid),)); c.commit()
    return {"ok": True}


# ---------------------------------------------------------------- faollik / bugungi reja
def act(uid, items):
    day = _day(); n_ok = 0
    with _C["db"]() as c:
        for it in (items or [])[:20]:
            k = str((it or {}).get("k") or ""); n = _int((it or {}).get("n"), 0, 0, 3600)
            if not n: continue
            if k in ("read", "video"): n = min(n, 300)
            elif k == "open": n = 1
            elif re.match(r"^sec:[\w-]{1,24}$", k) or k.startswith("doc:") or k.startswith("vid:"):
                k = k[:80]; n = 1
            else: continue
            c.execute("INSERT INTO app_act(user_id,day,k,n) VALUES(?,?,?,?) ON CONFLICT(user_id,day,k) DO UPDATE SET n=n+excluded.n", (int(uid), day, k, n)); n_ok += 1
        c.commit()
    return {"ok": True, "n": n_ok}


def me_stats(uid):
    today = _now(); days = [_day(today - timedelta(days=i)) for i in range(13, -1, -1)]
    with _C["db"]() as c:
        d = _kv_all(c)
        rows = c.execute("SELECT day, k, n FROM app_act WHERE user_id=? AND day>=? AND k IN ('read','video')", (int(uid), days[0])).fetchall()
        tot = dict(c.execute("SELECT k, SUM(n) FROM app_act WHERE user_id=? AND k IN ('read','video') GROUP BY k", (int(uid),)).fetchall())
        vdone, vtot = c.execute("SELECT (SELECT COUNT(*) FROM app_vprog WHERE user_id=? AND done=1), (SELECT COUNT(*) FROM app_video)", (int(uid),)).fetchone()
        act_days = {r[0] for r in c.execute("SELECT DISTINCT day FROM app_act WHERE user_id=? AND k IN ('read','video') AND n>=60", (int(uid),)).fetchall()}
    by = {}
    for dy, k, n in rows: by.setdefault(dy, {})[k] = n
    series = [{"d": dy, "read": round(by.get(dy, {}).get("read", 0) / 60), "video": round(by.get(dy, {}).get("video", 0) / 60)} for dy in days]
    streak = 0; cur = today
    if _day(cur) not in act_days: cur = cur - timedelta(days=1)
    while _day(cur) in act_days: streak += 1; cur -= timedelta(days=1)
    t = by.get(_day(today), {})
    return {"ok": True, "today": {"read_min": round(t.get("read", 0) / 60), "video_min": round(t.get("video", 0) / 60)},
            "goals": {"read_min": _int(d["goal_read_min"], 10, 1, 600), "video_min": _int(d["goal_video_min"], 15, 1, 600)},
            "series": series, "streak": streak, "total_read_min": round((tot.get("read") or 0) / 60), "total_video_min": round((tot.get("video") or 0) / 60),
            "videos_done": vdone or 0, "videos_total": vtot or 0}


# ---------------------------------------------------------------- qidiruv
_APOS = str.maketrans({"ʻ": "'", "ʼ": "'", "‘": "'", "’": "'", "`": "'", "´": "'", "‚": "'"})
_DROP = str.maketrans({"'": None})
def _norm(s): return str(s or "").translate(_APOS).translate(_DROP).casefold()   # g‘azal = gazal = g'azal


def search(q):
    qq = _norm(q).strip()
    if len(qq) < 2: return {"ok": True, "videos": [], "books": [], "files": []}
    out = {"ok": True, "videos": [], "books": [], "files": []}
    with _C["db"]() as c:
        for r in c.execute("SELECT id, title, cat, descr FROM app_video ORDER BY ord, id").fetchall():
            if qq in _norm(r[1]) or qq in _norm(r[2]) or qq in _norm(r[3]): out["videos"].append({"id": r[0], "title": r[1], "cat": r[2]})
        try:
            for r in c.execute("SELECT id, title, author, sec FROM books ORDER BY id DESC").fetchall():
                if qq in _norm(r[1]) or qq in _norm(r[2]): out["books"].append({"id": r[0], "title": r[1], "author": r[2], "sec": r[3]})
            for r in c.execute("SELECT f.id, f.title, b.title, b.sec FROM book_files f JOIN books b ON b.id=f.book_id ORDER BY f.id DESC").fetchall():
                if qq in _norm(r[1]) or qq in _norm(r[2]): out["files"].append({"id": r[0], "title": r[1] or "Fayl", "book": r[2], "sec": r[3]})
        except Exception:
            pass
    for k in ("videos", "books", "files"): out[k] = out[k][:15]
    return out


# ---------------------------------------------------------------- admin: ommaviy yaratish, statistika
def _slug(name):
    t = str(name or "").lower().translate(_APOS)
    tr = {"o‘": "o", "g‘": "g", "sh": "sh", "ch": "ch", "ў": "u", "қ": "q", "ғ": "g", "ҳ": "h", "ш": "sh", "ч": "ch", "ю": "yu", "я": "ya", "ё": "yo", "ж": "j"}
    for a, b in tr.items(): t = t.replace(a, b)
    t = re.sub(r"[^a-z0-9]+", "", t)
    return (t[:14] or "user")


def bulk_create(rows, days):
    import app_auth as aa
    out = []; rows = [r for r in (rows or []) if str(r.get("name") or r.get("login") or "").strip()][:200]
    if not rows: raise AxErr(400, "Ro‘yxat bo‘sh.")
    for r in rows:
        name = str(r.get("name") or r.get("login") or "").strip()
        base = re.sub(r"[^a-z0-9_.]", "", str(r.get("login") or "").lower()) or _slug(name)
        if len(base) < 3: base = (base + "user")[:6]
        res = None
        for _ in range(12):
            lg = (base + str(random.randint(10, 99)))[:24] if (not r.get("login") or _ > 0) else base
            try: res = aa.admin_create(lg, "", _int(r.get("days"), _int(days, 365), 0, 3650), name); break
            except aa.AuthErr as e:
                if e.status != 409: out.append({"name": name, "error": e.msg}); res = False; break
        if res is None: out.append({"name": name, "error": "Bo‘sh login topilmadi."})
        elif res: out.append({"name": name, "login": res["login"], "password": res["password"], "expires_at": res["expires_at"]})
    return {"ok": True, "items": out}


def stats_admin():
    today = _now(); d0 = _day(today); d7 = _day(today - timedelta(days=6)); d14 = _day(today - timedelta(days=13))
    with _C["db"]() as c:
        def q1(sql, a=()): return c.execute(sql, a).fetchone()[0] or 0
        total = q1("SELECT COUNT(*) FROM app_account WHERE kind IN ('paid','solo')")
        dau = q1("SELECT COUNT(DISTINCT user_id) FROM app_act WHERE day=? AND k='open'", (d0,))
        wau = q1("SELECT COUNT(DISTINCT user_id) FROM app_act WHERE day>=? AND k='open'", (d7,))
        series = [{"d": r[0], "u": r[1]} for r in c.execute("SELECT day, COUNT(DISTINCT user_id) FROM app_act WHERE day>=? AND k='open' GROUP BY day ORDER BY day", (d14,)).fetchall()]
        def top(prefix, n=8):
            return [{"k": r[0][len(prefix):], "n": r[1]} for r in c.execute("SELECT k, SUM(n) s FROM app_act WHERE day>=? AND k LIKE ? GROUP BY k ORDER BY s DESC LIMIT ?", (d7, prefix + "%", n)).fetchall()]
        mins = c.execute("SELECT COALESCE(SUM(CASE WHEN k='read' THEN n END),0), COALESCE(SUM(CASE WHEN k='video' THEN n END),0) FROM app_act WHERE day>=?", (d7,)).fetchone()
        last = {r[0]: r[1] for r in c.execute("SELECT user_id, MAX(day) FROM app_act GROUP BY user_id").fetchall()}
        accs = c.execute("SELECT user_id, login, expires_at, blocked, note FROM app_account WHERE kind IN ('paid','solo')").fetchall()
        vids = [{"title": r[0], "viewers": r[1], "avg": round(r[2] or 0)} for r in c.execute("SELECT v.title, COUNT(p.user_id), AVG(p.pct) FROM app_video v LEFT JOIN app_vprog p ON p.vid=v.id GROUP BY v.id ORDER BY COUNT(p.user_id) DESC LIMIT 8").fetchall()]
    inactive = []
    for uid, lg, exp, blk, note in accs:
        if blk: continue
        ld = last.get(uid); gap = (today.date() - datetime.strptime(ld, "%Y-%m-%d").date()).days if ld else None
        if gap is None or gap >= 7: inactive.append({"login": lg, "note": note or "", "last": ld, "gap": gap})
    inactive.sort(key=lambda x: (x["gap"] is not None, -(x["gap"] or 0)))
    return {"ok": True, "total": total, "dau": dau, "wau": wau, "series": series, "top_sections": top("sec:"), "top_docs": top("doc:"), "top_videos": vids,
            "read_min_7d": round(mins[0] / 60), "video_min_7d": round(mins[1] / 60), "inactive": inactive[:40]}


# ---------------------------------------------------------------- marshrutlash
def handle(path, body, uid, admin):
    """-> (status, dict). uid — tekshirilgan foydalanuvchi (yoki None: faqat `info`)."""
    body = body if isinstance(body, dict) else {}
    try:
        p = path.split("?")[0]
        if p == "/api/ax/info": return 200, info_public()
        if uid is None: return 401, {"ok": False, "error": "Kirish kerak."}
        member = int(uid) >= APP_ID_BASE
        if not (member or admin): return 403, {"ok": False, "error": "Bu bo‘lim faqat ilova a’zolari uchun."}
        if p.startswith("/api/ax/admin/"):
            if not admin: return 403, {"ok": False, "error": "Faqat admin."}
            a = p[len("/api/ax/admin/"):]
            if a == "vid/save": return 200, vid_save(body)
            if a == "vid/del": return 200, vid_del(body.get("id"))
            if a == "notice/save": return 200, notice_save(body)
            if a == "notice/del": return 200, notice_del(body.get("id"))
            if a == "settings/get": return 200, settings_get()
            if a == "settings/set": return 200, settings_set(body)
            if a == "bulk": return 200, bulk_create(body.get("rows"), body.get("days", 365))
            if a == "stats": return 200, stats_admin()
            return 404, {"ok": False, "error": "Topilmadi."}
        if p == "/api/ax/vid/list": return 200, vid_list(uid)
        if p == "/api/ax/vid/prog": return 200, vid_prog(uid, body)
        if p == "/api/ax/notice/list": return 200, notice_list()
        if p == "/api/ax/act": return 200, act(uid, body.get("items"))
        if p == "/api/ax/me": return 200, me_stats(uid)
        if p == "/api/ax/search": return 200, search(body.get("q"))
    except AxErr as e: return e.status, {"ok": False, "error": e.msg}
    except (TypeError, ValueError): return 400, {"ok": False, "error": "So‘rov noto‘g‘ri."}
    return 404, {"ok": False, "error": "Topilmadi."}
