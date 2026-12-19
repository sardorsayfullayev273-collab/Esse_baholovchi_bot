# -*- coding: utf-8 -*-
"""v146 — APK qulayliklari (server): videodarslar (YouTube), e'lonlar, bugungi reja/faollik, qidiruv, statistika,
ommaviy hisob yaratish, to'lov yo'riqnomasi va yangilanish sozlamalari.
Barcha yo'llar /api/ax/*. Ommaviy: faqat `info`. Qolganlari — ilova a'zosi yoki admin; `admin/*` — faqat admin."""
import hashlib, json, random, re, secrets
from datetime import datetime, timedelta, timezone

APP_ID_BASE = 7_000_000_000_000
_C = {"db": None}
_YT_ID = re.compile(r"^[A-Za-z0-9_-]{11}$")
_YT_URL = re.compile(r"(?:youtu\.be/|youtube(?:-nocookie)?\.com/(?:watch\?(?:[^#]*&)?v=|embed/|shorts/|live/|v/))([A-Za-z0-9_-]{11})")
SETTINGS = ("pay_title", "pay_text", "pay_card", "pay_owner", "pay_price", "contact_user", "contact_phone",
            "upd_min_code", "upd_latest_code", "upd_latest_name", "upd_url", "upd_notes", "goal_read_min", "goal_video_min", "exam_date", "exam_title", "roadmap", "banner_img", "banner_link", "banner_title")
DEFAULT_ROAD = [
    {"id": "diag", "title": "Diagnostik test", "desc": "Darajangizni aniqlang", "target": "national", "rule": "tests", "n": 1, "cat": ""},
    {"id": "video", "title": "Videodarslar", "desc": "Asosiy mavzularni ko‘rib chiqing", "target": "apkVideos", "rule": "videos", "n": 0, "cat": ""},
    {"id": "lit", "title": "Asarlar va g‘azallar", "desc": "Badiiy asarlar va g‘azal tahlilini o‘rganing", "target": "books", "rule": "manual", "n": 0, "cat": ""},
    {"id": "essay", "title": "Esse", "desc": "Esse yozish qo‘llanmasi va namunalar", "target": "essewin", "rule": "manual", "n": 0, "cat": ""},
    {"id": "mock", "title": "Mock imtihon", "desc": "Haqiqiy imtihon rejimida sinab ko‘ring", "target": "mock", "rule": "tests", "n": 3, "cat": ""},
]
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
        c.execute("CREATE TABLE IF NOT EXISTS app_score(user_id INTEGER NOT NULL, day TEXT NOT NULL, score REAL NOT NULL, PRIMARY KEY(user_id, day))")
        c.execute("CREATE TABLE IF NOT EXISTS app_profile(user_id INTEGER PRIMARY KEY, full_name TEXT NOT NULL DEFAULT '', job TEXT NOT NULL DEFAULT '', region TEXT NOT NULL DEFAULT '', district TEXT NOT NULL DEFAULT '', subj TEXT NOT NULL DEFAULT '', role TEXT NOT NULL DEFAULT '', upd TEXT NOT NULL DEFAULT '')")
        c.execute("CREATE TABLE IF NOT EXISTS app_road(user_id INTEGER NOT NULL, sid TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY(user_id, sid))")
        c.execute("CREATE TABLE IF NOT EXISTS app_mistake(user_id INTEGER NOT NULL, k TEXT NOT NULL, test TEXT NOT NULL DEFAULT '', qnum INTEGER NOT NULL DEFAULT 0, q TEXT NOT NULL DEFAULT '', user_ans TEXT NOT NULL DEFAULT '', correct TEXT NOT NULL DEFAULT '', correct_text TEXT NOT NULL DEFAULT '', expl TEXT NOT NULL DEFAULT '', wrong_n INTEGER NOT NULL DEFAULT 1, box INTEGER NOT NULL DEFAULT 0, due TEXT NOT NULL, mastered INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL, PRIMARY KEY(user_id, k))")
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


def _loads(v):
    try: return json.loads(v)
    except Exception: return []


def _clean_road(lst):
    out = []
    for i, st in enumerate((lst or [])[:12]):
        if not isinstance(st, dict): continue
        t = str(st.get("title") or "").strip()[:80]
        if not t: continue
        rule = st.get("rule") if st.get("rule") in ("manual", "tests", "videos", "visits") else "manual"
        tgt = re.sub(r"[^\w-]", "", str(st.get("target") or ""))[:24]
        out.append({"id": re.sub(r"[^\w-]", "", str(st.get("id") or "")) [:24] or ("s%d" % (i + 1)), "title": t, "desc": str(st.get("desc") or "").strip()[:160],
                    "target": tgt, "rule": rule, "n": _int(st.get("n"), 0, 0, 1000), "cat": str(st.get("cat") or "").strip()[:60]})
    ids = set()
    for st in out:   # takrorlanuvchi id larni tuzatamiz
        base = st["id"]; n = 2
        while st["id"] in ids: st["id"] = "%s%d" % (base, n); n += 1
        ids.add(st["id"])
    return out


def settings_get():
    with _C["db"]() as c: d = _kv_all(c)
    st = {k: d.get(k, "") for k in SETTINGS}; st["roadmap"] = _road_cfg(d)
    return {"ok": True, "settings": st}


def settings_set(data):
    n = 0
    with _C["db"]() as c:
        for k in SETTINGS:
            if k in data:
                v = str(data[k] if data[k] is not None else "").strip()[:2000]
                if k.startswith("upd_") and k.endswith("_code") or k.startswith("goal_"): v = str(_int(v, 0, 0, 100000))
                if k == "contact_user": v = v.lstrip("@").strip()[:64]
                if k == "exam_date":
                    if v and not re.match(r"^\d{4}-\d{2}-\d{2}$", v): raise AxErr(400, "Imtihon sanasi 2026-12-26 ko‘rinishida bo‘lsin.")
                if k == "roadmap": v = json.dumps(_clean_road(data[k] if isinstance(data[k], list) else _loads(v)), ensure_ascii=False) if (data[k] not in (None, "", [])) else ""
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
            elif k in ("open", "test"): n = 1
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
    with _C["db"]() as c2: tests_today = c2.execute("SELECT COALESCE(SUM(n),0) FROM app_act WHERE user_id=? AND day=? AND k='test'", (int(uid), _day(today))).fetchone()[0]
    return {"ok": True, "today": {"read_min": round(t.get("read", 0) / 60), "video_min": round(t.get("video", 0) / 60), "tests": int(tests_today or 0)},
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
            try: res = aa.admin_create(lg, "", _int(r.get("days"), _int(days, 365), 0, 3650), name, True); break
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


# ---------------------------------------------------------------- v161: profil (ixtiyoriy)
REGIONS = ("Toshkent shahri", "Toshkent viloyati", "Andijon", "Buxoro", "Farg‘ona", "Jizzax", "Xorazm", "Namangan", "Navoiy", "Qashqadaryo", "Qoraqalpog‘iston", "Samarqand", "Sirdaryo", "Surxondaryo")
SUBJ = ("majburiy", "asosiy")                       # majburiy fan (ona tili) yoki asosiy fan uchun kirgan
ROLES = ("oquvchi", "oqituvchi", "talaba", "boshqa")
_PF_FIELDS = ("full_name", "job", "region", "district", "subj", "role")


def _pf_row(c, uid):
    r = c.execute("SELECT full_name, job, region, district, subj, role FROM app_profile WHERE user_id=?", (int(uid),)).fetchone()
    return dict(zip(_PF_FIELDS, r)) if r else {k: "" for k in _PF_FIELDS}


def profile_get(uid):
    with _C["db"]() as c: p = _pf_row(c, uid)
    done = sum(1 for k in _PF_FIELDS if p[k])
    return {"ok": True, "profile": p, "done": done, "total": len(_PF_FIELDS), "regions": list(REGIONS), "subj": list(SUBJ), "roles": list(ROLES)}


def profile_set(uid, d):
    d = d if isinstance(d, dict) else {}
    with _C["db"]() as c:
        p = _pf_row(c, uid)
        def txt(k, n):
            if k in d: p[k] = re.sub(r"\s+", " ", str(d.get(k) or "")).strip()[:n]
        txt("full_name", 80); txt("job", 60); txt("district", 60)
        if "region" in d: p["region"] = d["region"] if d["region"] in REGIONS else ""
        if "subj" in d: p["subj"] = d["subj"] if d["subj"] in SUBJ else ""
        if "role" in d: p["role"] = d["role"] if d["role"] in ROLES else ""
        c.execute("INSERT INTO app_profile(user_id, full_name, job, region, district, subj, role, upd) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET full_name=excluded.full_name, job=excluded.job, region=excluded.region, district=excluded.district, subj=excluded.subj, role=excluded.role, upd=excluded.upd",
                  (int(uid), p["full_name"], p["job"], p["region"], p["district"], p["subj"], p["role"], _iso()))
    return profile_get(uid)


# ---------------------------------------------------------------- v164: yagona tayyorgarlik balli (0–75)
LEVELS = (("C", 46), ("C+", 50), ("B", 55), ("B+", 60), ("A", 65), ("A+", 70))   # rasmiy chegaralar (national_certificate.level_for bilan bir xil)
PRIOR_K = 20            # kam savol yechgan foydalanuvchi bahosi 50% ga qarab «tortiladi»
MIN_N = 40              # shuncha savoldan keyin amaliyot bahosi ishonchli deb hisoblanadi
NO_OFFICIAL_CAP = 65.0  # rasmiy (diagnostik/mock) natija bo'lmasa — A+ ga chiqib bo'lmaydi


def _t_from_acc(p):
    """To'g'ri javoblar ulushi -> 75 ballik test T-bali (national_certificate.fallback_t bilan bir xil: 0%->15, 60%->55, 100%->75)."""
    p = max(0.0, min(1.0, float(p)))
    return round(15 + 40 * (p / 0.6), 1) if p <= 0.6 else round(55 + 20 * ((p - 0.6) / 0.4), 1)


def _essay_t(total24):
    """24 ballik esse -> 75 ballik (UZBMB jadvali: T = 27 + 2*ball)."""
    return round(max(0.0, min(75.0, 27 + 2 * max(0.0, min(24.0, float(total24 or 0))))), 1)


def level_of(score):
    lv = None
    for name, at in LEVELS:
        if score >= at: lv = name
    return lv


def _q(c, sql, a=()):
    try: return c.execute(sql, a).fetchall()
    except Exception: return []


def score_get(uid):
    uid = int(uid); today = _now(); d45 = (today - timedelta(days=45)).isoformat(timespec="seconds")
    with _C["db"]() as c:
        cor = tot = 0
        for r in _q(c, "SELECT COALESCE(SUM(correct),0), COALESCE(SUM(total),0) FROM game_plays WHERE user_id=? AND created_at>=?", (uid, d45)): cor += r[0] or 0; tot += r[1] or 0
        for r in _q(c, "SELECT COALESCE(SUM(correct),0), COALESCE(SUM(total),0) FROM simple_attempts WHERE user_id=? AND created_at>=?", (uid, d45)): cor += r[0] or 0; tot += r[1] or 0
        for r in _q(c, "SELECT COALESCE(SUM(correct),0), COALESCE(SUM(total),0) FROM lh_topic WHERE user_id=?", (uid,)): cor += r[0] or 0; tot += r[1] or 0
        es = _q(c, "SELECT result FROM app_essay WHERE user_id=? AND status='ok' ORDER BY id DESC LIMIT 2", (uid,))
        off = _q(c, "SELECT diagnostic_score, level, created_at FROM national_attempts WHERE user_id=? AND diagnostic_score IS NOT NULL ORDER BY id DESC LIMIT 1", (uid,))
    acc = (cor + 0.5 * PRIOR_K) / (tot + PRIOR_K)
    t_val = _t_from_acc(acc)
    e24 = []
    for r in es:
        try: e24.append(float(json.loads(r[0]).get("total24")))
        except Exception: pass
    e_avg = round(sum(e24) / len(e24), 1) if e24 else None
    e_val = _essay_t(e_avg) if e_avg is not None else 0.0
    practice = round((t_val + e_val) / 2, 1)
    official = None
    if off and off[0][0] is not None:
        official = {"value": round(float(off[0][0]), 1), "level": off[0][1] or "", "date": str(off[0][2] or "")[:10]}
    if official: score = round(0.7 * official["value"] + 0.3 * practice, 1) if tot >= MIN_N else official["value"]
    else: score = practice
    capped = False
    empty = (not official) and tot < 10 and e_avg is None
    if empty: score = 0.0
    if not official and score > NO_OFFICIAL_CAP: score = NO_OFFICIAL_CAP; capped = True
    score = round(max(0.0, min(75.0, score)), 1)
    lv = level_of(score); idx = [n for n, _ in LEVELS].index(lv) if lv else -1
    nxt = None
    if idx < len(LEVELS) - 1:
        n2, at = LEVELS[idx + 1]; nxt = {"level": n2, "at": at, "need": round(at - score, 1)}
    tips = []
    if not official: tips.append("Diagnostik testni topshiring — A+ yo‘li rasmiy natija orqali ochiladi.")
    if e_avg is None: tips.append("Esse tekshirtiring. Esse bo‘lmasa ball %d dan oshmaydi." % int(round(t_val / 2)))
    if tot < MIN_N: tips.append("Yana %d ta savol yeching — shunda ball aniqroq bo‘ladi." % (MIN_N - tot))
    elif acc < 0.6: tips.append("To‘g‘ri javoblar ulushi %d%%. Xatolar daftarini takrorlang." % round(acc * 100))
    day = _day()
    with _C["db"]() as c:
        c.execute("INSERT INTO app_score(user_id, day, score) VALUES(?,?,?) ON CONFLICT(user_id, day) DO UPDATE SET score=excluded.score", (uid, day, score))
        old = c.execute("SELECT score FROM app_score WHERE user_id=? AND day<=? ORDER BY day DESC LIMIT 1", (uid, _day(today - timedelta(days=7)))).fetchone()
    a_open = score >= LEVELS[-1][1]
    return {"ok": True, "score": score, "level": lv, "level_idx": idx, "levels": [{"n": n, "at": at} for n, at in LEVELS], "next": nxt,
            "parts": {"test": {"value": t_val, "n": int(tot), "acc": round(acc * 100)}, "essay": {"value": e_val, "avg24": e_avg, "count": len(e24)}, "official": official, "practice": practice},
            "empty": empty, "confident": tot >= MIN_N, "capped": capped, "a_plus_open": a_open, "a_plus_need": None if a_open else round(LEVELS[-1][1] - score, 1),
            "delta7": round(score - float(old[0]), 1) if old else None, "tips": tips[:3]}


# ---------------------------------------------------------------- marshrutlash
# ---------------------------------------------------------------- esse namunalari (v152)
def _samples_get(c):
    r = c.execute("SELECT v FROM app_kv WHERE k='esse_samples'").fetchone()
    return _loads(r[0]) if r else []


FREE_SAMPLES = 1   # v195: bepul foydalanuvchi uchun ochiq namunalar soni


def _is_prem(uid, admin):
    if admin: return True
    try:
        import app_pay
        return bool(app_pay.is_premium(uid))
    except Exception: return False


def samples_list(uid=None, admin=False):
    with _C["db"]() as c: items = _samples_get(c)
    if not isinstance(items, list): items = []
    if not _is_prem(uid, admin):
        items = [x if i < FREE_SAMPLES else dict({k: v for k, v in x.items() if k not in ("text", "body", "essay", "note")}, lock=True) for i, x in enumerate(items)]
    return {"ok": True, "items": items}


def sample_save(b):
    title = str(b.get("title") or "").strip()[:140]; text = str(b.get("text") or "").strip()[:20000]
    if not title or len(text) < 50: raise AxErr(400, "Sarlavha va esse matnini kiriting.")
    it = {"title": title, "topic": str(b.get("topic") or "").strip()[:300], "text": text, "note": str(b.get("note") or "").strip()[:3000],
          "score": str(b.get("score") or "").strip()[:20]}
    with _C["db"]() as c:
        items = _samples_get(c)
        if not isinstance(items, list): items = []
        sid = int(b.get("id") or 0)
        if sid:
            for x in items:
                if x.get("id") == sid: it["id"] = sid; x.clear(); x.update(it); break
            else: raise AxErr(404, "Topilmadi.")
        else:
            it["id"] = max([x.get("id", 0) for x in items] + [0]) + 1; items.insert(0, it)
        c.execute("INSERT INTO app_kv(k,v) VALUES('esse_samples',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", (json.dumps(items, ensure_ascii=False),)); c.commit()
    return {"ok": True, "id": it["id"]}


def sample_del(sid):
    with _C["db"]() as c:
        items = [x for x in (_samples_get(c) or []) if x.get("id") != int(sid or 0)]
        c.execute("INSERT INTO app_kv(k,v) VALUES('esse_samples',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", (json.dumps(items, ensure_ascii=False),)); c.commit()
    return {"ok": True}


# ---------------------------------------------------------------- Mumtoz tahlil maktabi: admin qo'shgan nazariya qismlari (v155)
def _parts_get(c):
    r = c.execute("SELECT v FROM app_kv WHERE k='school_parts'").fetchone()
    v = _loads(r[0]) if r else []
    return v if isinstance(v, list) else []


def parts_list():
    with _C["db"]() as c: return {"ok": True, "items": _parts_get(c)}


def _parts_put(c, items):
    c.execute("INSERT INTO app_kv(k,v) VALUES('school_parts',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v", (json.dumps(items, ensure_ascii=False),)); c.commit()


def part_save(b):
    title = str(b.get("title") or "").strip()[:120]; text = str(b.get("text") or "").strip()[:20000]
    if not title or len(text) < 5: raise AxErr(400, "Sarlavha va matnni kiriting.")
    with _C["db"]() as c:
        items = _parts_get(c); sid = int(b.get("id") or 0)
        if sid:
            for x in items:
                if x.get("id") == sid: x["title"] = title; x["text"] = text; break
            else: raise AxErr(404, "Topilmadi.")
        else:
            sid = max([x.get("id", 0) for x in items] + [0]) + 1; items.append({"id": sid, "title": title, "text": text})
        _parts_put(c, items)
    return {"ok": True, "id": sid}


def part_del(pid):
    with _C["db"]() as c:
        _parts_put(c, [x for x in _parts_get(c) if x.get("id") != int(pid or 0)])
    return {"ok": True}


def handle(path, body, uid, admin):
    """-> (status, dict). uid — tekshirilgan foydalanuvchi (yoki None: faqat `info`)."""
    body = body if isinstance(body, dict) else {}
    try:
        p = path.split("?")[0]
        if p == "/api/ax/info": return 200, info_public()
        if uid is None: return 401, {"ok": False, "error": "Kirish kerak."}
        member = int(uid) >= APP_ID_BASE
        if not (member or admin): return 403, {"ok": False, "error": "Bu bo‘lim faqat ilova a’zolari uchun."}
        if p.startswith("/api/ax/g/"):   # v209: bildirishnomalar, referal, parol so'rovlari
            import app_grow
            return app_grow.handle(p, body, uid, admin)
        if p.startswith("/api/ax/dc/"):   # v199: Kunlik chempionat
            import app_dc
            return app_dc.handle(p, body, uid, admin)
        if p.startswith("/api/ax/mt/"):   # v179: Mumtoz tahlil maktabi bo'limlari
            import app_mt
            return app_mt.handle(p, body, uid, admin)
        if p.startswith("/api/ax/pay/"):   # v165: bepul daraja / Premium / to'lov arizalari
            import app_pay
            return app_pay.handle(p, body, uid, admin)
        if p.startswith("/api/ax/admin/"):
            if not admin: return 403, {"ok": False, "error": "Faqat admin."}
            a = p[len("/api/ax/admin/"):]
            if a == "vid/save": return 200, vid_save(body)
            if a == "vid/del": return 200, vid_del(body.get("id"))
            if a == "school/save": return 200, part_save(body)
            if a == "school/del": return 200, part_del(body.get("id"))
            if a == "esse/save": return 200, sample_save(body)
            if a == "esse/del": return 200, sample_del(body.get("id"))
            if a == "notice/save": return 200, notice_save(body)
            if a == "notice/del": return 200, notice_del(body.get("id"))
            if a == "settings/get": return 200, settings_get()
            if a == "settings/set": return 200, settings_set(body)
            if a == "bulk": return 200, bulk_create(body.get("rows"), body.get("days", 365))
            if a == "stats": return 200, stats_admin()
            return 404, {"ok": False, "error": "Topilmadi."}
        if p == "/api/ax/school/parts": return 200, parts_list()
        if p == "/api/ax/esse/samples": return 200, samples_list(uid, admin)
        if p == "/api/ax/vid/list": return 200, vid_list(uid)
        if p == "/api/ax/vid/prog": return 200, vid_prog(uid, body)
        if p == "/api/ax/notice/list": return 200, notice_list()
        if p == "/api/ax/act": return 200, act(uid, body.get("items"))
        if p == "/api/ax/me": return 200, me_stats(uid)
        if p == "/api/ax/home": return 200, home_data(uid)
        if p == "/api/ax/road/mark": return 200, road_mark(uid, body.get("id"), bool(body.get("done", True)))
        if p == "/api/ax/mistake/add": return 200, mistake_add(uid, body)
        if p == "/api/ax/mistake/list": return 200, mistake_list(uid)
        if p == "/api/ax/mistake/review": return 200, mistake_review(uid, body.get("k"), bool(body.get("ok")))
        if p == "/api/ax/mistake/del": return 200, mistake_del(uid, body.get("k"))
        if p == "/api/ax/search": return 200, search(body.get("q"))
        if p == "/api/ax/score": return 200, score_get(uid)
        if p == "/api/ax/profile/get": return 200, profile_get(uid)
        if p == "/api/ax/profile/set": return 200, profile_set(uid, body)
    except AxErr as e: return e.status, {"ok": False, "error": e.msg}
    except (TypeError, ValueError): return 400, {"ok": False, "error": "So‘rov noto‘g‘ri."}
    return 404, {"ok": False, "error": "Topilmadi."}


# ---------------------------------------------------------------- v148: imtihon hisoblagichi, yo'l xaritasi, xatolar daftari
def _road_cfg(d):
    raw = d.get("roadmap") or ""
    lst = _loads(raw) if raw else []
    return _clean_road(lst) if lst else [dict(x) for x in DEFAULT_ROAD]


def _exam_info(d):
    ds = (d.get("exam_date") or "").strip()
    if not ds: return None
    try: days = (datetime.strptime(ds, "%Y-%m-%d").date() - _now().date()).days
    except Exception: return None
    if days < 0: return None
    return {"title": d.get("exam_title") or "Imtihon", "date": ds, "days": days}


def home_data(uid):
    with _C["db"]() as c:
        d = _kv_all(c); road = _road_cfg(d)
        acts = dict(c.execute("SELECT k, SUM(n) FROM app_act WHERE user_id=? AND (k='test' OR k LIKE 'sec:%') GROUP BY k", (int(uid),)).fetchall())
        marked = {r[0] for r in c.execute("SELECT sid FROM app_road WHERE user_id=?", (int(uid),)).fetchall()}
        vids = c.execute("SELECT v.cat, COALESCE(p.done,0) FROM app_video v LEFT JOIN app_vprog p ON p.vid=v.id AND p.user_id=?", (int(uid),)).fetchall()
        today = _day()
        due = c.execute("SELECT COUNT(*) FROM app_mistake WHERE user_id=? AND mastered=0 AND due<=?", (int(uid), today)).fetchone()[0]
        total = c.execute("SELECT COUNT(*) FROM app_mistake WHERE user_id=? AND mastered=0", (int(uid),)).fetchone()[0]
    stages = []; nxt = None
    for st in road:
        pct = 0
        if st["rule"] == "manual": pct = 100 if st["id"] in marked else 0
        elif st["rule"] == "tests": pct = min(100, int(round((acts.get("test", 0) or 0) / max(1, st["n"] or 1) * 100)))
        elif st["rule"] == "visits": pct = min(100, int(round((acts.get("sec:" + st["target"], 0) or 0) / max(1, st["n"] or 1) * 100)))
        elif st["rule"] == "videos":
            pool = [x for x in vids if (not st["cat"] or x[0] == st["cat"])]
            pct = int(round(sum(1 for x in pool if x[1]) / len(pool) * 100)) if pool else 0
        done = pct >= 100
        if not done and nxt is None: nxt = st["id"]
        stages.append({**st, "pct": pct, "done": done})
    bn = None
    if (d.get("banner_img") or "").strip():
        bn = {"img": d["banner_img"].strip()[:500], "link": (d.get("banner_link") or "").strip()[:30], "title": (d.get("banner_title") or "").strip()[:80]}
    return {"ok": True, "exam": _exam_info(d), "road": stages, "next": nxt, "mistakes": {"due": due, "total": total}, "banner": bn}


def road_mark(uid, sid, done):
    sid = re.sub(r"[^\w-]", "", str(sid or ""))[:24]
    with _C["db"]() as c:
        if done: c.execute("INSERT OR IGNORE INTO app_road(user_id,sid,at) VALUES(?,?,?)", (int(uid), sid, _iso()))
        else: c.execute("DELETE FROM app_road WHERE user_id=? AND sid=?", (int(uid), sid))
        c.commit()
    return {"ok": True}


_INTERVALS = (1, 3, 7, 14, 30)


def mistake_add(uid, d):
    test = str(d.get("test") or "")[:40]; n = 0; today = _day()
    with _C["db"]() as c:
        for it in (d.get("items") or [])[:120]:
            q = str((it or {}).get("text") or "").strip()[:1500]; num = _int((it or {}).get("number"), 0, 0, 100000)
            if not q and not num: continue
            key = hashlib.sha1(("%s|%d|%s" % (test, num, q[:80])).encode("utf-8")).hexdigest()[:20]
            row = c.execute("SELECT wrong_n FROM app_mistake WHERE user_id=? AND k=?", (int(uid), key)).fetchone()
            vals = (str((it or {}).get("user") or "")[:300], str((it or {}).get("correct") or "")[:300], str((it or {}).get("correct_text") or "")[:600], str((it or {}).get("explanation") or "")[:900])
            if row: c.execute("UPDATE app_mistake SET wrong_n=wrong_n+1, box=0, due=?, mastered=0, user_ans=?, correct=?, correct_text=?, expl=? WHERE user_id=? AND k=?", (today,) + vals + (int(uid), key))
            else: c.execute("INSERT INTO app_mistake(user_id,k,test,qnum,q,user_ans,correct,correct_text,expl,wrong_n,box,due,mastered,created) VALUES(?,?,?,?,?,?,?,?,?,1,0,?,0,?)", (int(uid), key, test, num, q) + vals + (today, _iso()))
            n += 1
        c.commit()
    return {"ok": True, "n": n}


def mistake_list(uid):
    with _C["db"]() as c:
        rows = c.execute("SELECT k, test, qnum, q, user_ans, correct, correct_text, expl, wrong_n, box, due FROM app_mistake WHERE user_id=? AND mastered=0 ORDER BY due, wrong_n DESC LIMIT 400", (int(uid),)).fetchall()
        mastered = c.execute("SELECT COUNT(*) FROM app_mistake WHERE user_id=? AND mastered=1", (int(uid),)).fetchone()[0]
    today = _day()
    return {"ok": True, "mastered": mastered, "items": [{"k": r[0], "test": r[1], "num": r[2], "q": r[3], "user": r[4], "correct": r[5], "correct_text": r[6], "expl": r[7], "wrong": r[8], "box": r[9], "due": r[10], "is_due": r[10] <= today} for r in rows]}


def mistake_review(uid, key, ok):
    with _C["db"]() as c:
        r = c.execute("SELECT box FROM app_mistake WHERE user_id=? AND k=?", (int(uid), str(key)[:20])).fetchone()
        if not r: raise AxErr(404, "Savol topilmadi.")
        if ok:
            if r[0] >= len(_INTERVALS) - 1: c.execute("UPDATE app_mistake SET mastered=1, box=? WHERE user_id=? AND k=?", (len(_INTERVALS), int(uid), str(key)[:20])); mastered = True
            else:
                nb = r[0] + 1; c.execute("UPDATE app_mistake SET box=?, due=? WHERE user_id=? AND k=?", (nb, _day(_now() + timedelta(days=_INTERVALS[r[0]])), int(uid), str(key)[:20])); mastered = False
        else:
            c.execute("UPDATE app_mistake SET box=0, due=?, wrong_n=wrong_n+1 WHERE user_id=? AND k=?", (_day(), int(uid), str(key)[:20])); mastered = False
        c.commit()
    return {"ok": True, "mastered": mastered}


def mistake_del(uid, key):
    with _C["db"]() as c: c.execute("DELETE FROM app_mistake WHERE user_id=? AND k=?", (int(uid), str(key)[:20])); c.commit()
    return {"ok": True}
