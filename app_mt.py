"""v179: Mumtoz tahlil maktabi — bo'limlar, nazariya va testlar (ilova a'zolari uchun).
Ma'lumot: books/mt_data.json. Har bir bo'limda 1-test bepul, qolganlari Premium.
Marshrut: /api/ax/mt/*  (app_extra.handle orqali)."""
import os, json, time

_C = {"db": None}
_CACHE = {"mt": 0, "data": None}
_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "books", "mt_data.json")


class MtErr(Exception):
    def __init__(self, status, msg, extra=None):
        self.status, self.msg, self.extra = status, msg, extra or {}


def configure(get_db):
    _C["db"] = get_db


def init():
    with _C["db"]() as c:
        c.execute("CREATE TABLE IF NOT EXISTS mt_prog(user_id INTEGER, tid TEXT, best INTEGER, total INTEGER, tries INTEGER DEFAULT 0, at TEXT, PRIMARY KEY(user_id, tid))")
        c.commit()


def _find():
    base = os.path.dirname(os.path.abspath(__file__))
    if os.path.exists(_PATH):
        return _PATH
    # fayl boshqa papkada turgan bo'lsa ham topiladi (masalan Books/books/ yoki ildiz)
    roots = [base, os.path.dirname(base), os.getcwd()]
    seen = set()
    for r in roots:
        if not r or r in seen or not os.path.isdir(r):
            continue
        seen.add(r)
        d0 = r.rstrip(os.sep).count(os.sep)
        for dp, dn, fn in os.walk(r):
            if dp.count(os.sep) - d0 >= 3:
                dn[:] = []
            dn[:] = [x for x in dn if x not in (".git", "node_modules", "img", "__pycache__")]
            if "mt_data.json" in fn:
                return os.path.join(dp, "mt_data.json")
    return None


def _data():
    p = _find()
    if not p:
        return {"sections": []}
    m = os.path.getmtime(p)
    if _CACHE["data"] is None or m != _CACHE["mt"]:
        with open(p, encoding="utf-8") as f:
            _CACHE["data"] = json.load(f)
        _CACHE["mt"] = m
    return _CACHE["data"]


def _sec(sid):
    for s in _data().get("sections", []):
        if s["id"] == sid:
            return s
    raise MtErr(404, "Bo‘lim topilmadi.")


def _test(tid):
    for s in _data().get("sections", []):
        for t in s["tests"]:
            if t["id"] == tid:
                return s, t
    raise MtErr(404, "Test topilmadi.")


def _premium(uid, admin):
    if admin:
        return True
    try:
        import app_pay
        if app_pay.is_premium(uid):
            return True
    except Exception:
        pass
    try:
        import akademiya
        return bool(akademiya.has_access(uid, False))
    except Exception:
        return False


def _prog(uid):
    try:
        with _C["db"]() as c:
            rows = c.execute("SELECT tid,best,total FROM mt_prog WHERE user_id=?", (int(uid),)).fetchall()
        return {r[0]: (r[1], r[2]) for r in rows}
    except Exception:
        return {}


def home(uid, admin):
    pr = _prog(uid)
    d = _data()
    secs = d.get("sections", [])
    if not secs:
        return {"ok": False, "error": "Ma‘lumot fayli serverda topilmadi: books/mt_data.json «books» papkasiga yuklanganini tekshiring."}
    parts = []
    plist = d.get("parts") or [{"id": "_all", "title": "Bo‘limlar", "desc": "Barcha bo‘limlar", "icon": "📚"}]
    for p in plist:
        items = []
        for s in secs:
            if p["id"] != "_all" and s.get("part") != p["id"]:
                continue
            ts = s["tests"]
            items.append({"id": s["id"], "title": s["title"], "icon": s["icon"], "color": s["color"], "desc": s["desc"],
                          "kind": s.get("kind", "tests"), "cover": s.get("cover"),
                          "tests": len(ts), "q": sum(len(t["questions"]) for t in ts),
                          "done": sum(1 for t in ts if t["id"] in pr), "theory": len(s.get("theory") or [])})
        parts.append({"id": p["id"], "title": p["title"], "desc": p["desc"], "icon": p["icon"], "cover": p.get("cover"), "pos": p.get("pos"), "items": items})
    return {"ok": True, "premium": _premium(uid, admin), "parts": parts}


FREE_THEORY = 2   # v195: har bir nazariya bo'limida bepul ochiq mavzular soni (qolgani Premium)
FREE_GALLERY = 2


def _theory(s, prem):
    th = s.get("theory") or []
    if prem: return th
    return [c if i < FREE_THEORY else {"h": c.get("h", ""), "lock": True} for i, c in enumerate(th)]


def _gallery(s, prem):
    g = s.get("gallery") or []
    return g if prem else g[:FREE_GALLERY]


def section(uid, admin, sid):
    s = _sec(sid)
    prem = _premium(uid, admin)
    pr = _prog(uid)
    tl = []
    for t in s["tests"]:
        b = pr.get(t["id"])
        tl.append({"id": t["id"], "title": t["title"], "sub": t.get("sub", ""), "n": len(t["questions"]),
                   "locked": bool(not prem and not t.get("free")), "free": bool(t.get("free")),
                   "big": bool(t.get("passage")), "best": b[0] if b else None, "total": b[1] if b else None})
    return {"ok": True, "id": s["id"], "part": s.get("part"), "kind": s.get("kind", "tests"), "title": s["title"], "icon": s["icon"], "color": s["color"], "desc": s["desc"],
            "premium": prem, "theory": _theory(s, prem), "gallery": _gallery(s, prem), "tests": tl}


def _gate(uid, admin, t):
    if not t.get("free") and not _premium(uid, admin):
        raise MtErr(403, "Bu test Premium obunachilar uchun.", {"locked": True})


def test_get(uid, admin, tid):
    s, t = _test(tid)
    _gate(uid, admin, t)
    qs = [{"n": q["n"], "text": q["text"], "options": q["options"], "matn": q.get("matn")} for q in t["questions"]]
    return {"ok": True, "id": t["id"], "sec": s["id"], "sec_title": s["title"], "title": t["title"], "sub": t.get("sub", ""),
            "passage": t.get("passage"), "questions": qs}


def check(uid, admin, tid, i, a):
    s, t = _test(tid)
    _gate(uid, admin, t)
    try:
        i = int(i); a = int(a)
    except Exception:
        raise MtErr(400, "Noto‘g‘ri so‘rov.")
    if i < 0 or i >= len(t["questions"]):
        raise MtErr(400, "Noto‘g‘ri savol.")
    q = t["questions"][i]
    return {"ok": True, "right": q["answer"], "correct": a == q["answer"], "izoh": q.get("izoh")}


def finish(uid, admin, tid, score, total):
    s, t = _test(tid)
    _gate(uid, admin, t)
    total = len(t["questions"]); score = max(0, min(int(score or 0), total))
    from datetime import datetime, timezone
    now = datetime.now(timezone.utc).isoformat(timespec="seconds")
    with _C["db"]() as c:
        r = c.execute("SELECT best FROM mt_prog WHERE user_id=? AND tid=?", (int(uid), tid)).fetchone()
        if r is None:
            c.execute("INSERT INTO mt_prog(user_id,tid,best,total,tries,at) VALUES(?,?,?,?,1,?)", (int(uid), tid, score, total, now))
        else:
            c.execute("UPDATE mt_prog SET best=?, total=?, tries=tries+1, at=? WHERE user_id=? AND tid=?", (max(score, r[0] or 0), total, now, int(uid), tid))
        c.commit()
    return {"ok": True}


# ---------------------------------------------------------------- Qal'a himoyasi (o'yin)
FREE_LV = 99   # v205: o'yinlar hammasi bepul


def _asar_path():
    base = os.path.dirname(os.path.abspath(__file__))
    for p in (os.path.join(base, "books", "asar_questions.json"), os.path.join(base, "asar_questions.json")):
        if os.path.exists(p):
            return p
    return None


def _clean(t):
    if isinstance(t, (list, tuple)):
        t = "\n".join(str(x) for x in t)
    return str(t or "").replace("**", "").replace(",,", "\n").strip()


def _pool_nazar():
    out = []
    for s in _data().get("sections", []):
        for t in s.get("tests", []):
            if t.get("passage"):
                continue
            for q in t.get("questions", []):
                o = q.get("options") or []
                a = q.get("answer")
                if len(o) < 2 or not isinstance(a, int) or not (0 <= a < len(o)):
                    continue
                out.append({"q": _clean(q.get("text", "")), "m": _clean(q.get("matn", "")), "o": [_clean(t) for t in o], "a": a, "e": _clean(q.get("izoh", "")), "c": "nazar"})
    return out


def _pool_asar():
    p = _asar_path()
    if not p:
        return []
    try:
        with open(p, encoding="utf-8") as f:
            d = json.load(f)
    except Exception:
        return []
    out = []
    for work, arr in (d.items() if isinstance(d, dict) else []):
        for q in arr or []:
            o = q.get("options") or []
            a = q.get("answer")
            if isinstance(a, str) and len(a) == 1 and a.upper() in "ABCDEF":
                a = "ABCDEF".index(a.upper())
            if len(o) < 2 or not isinstance(a, int) or not (0 <= a < len(o)):
                continue
            out.append({"q": _clean(q.get("text", "")), "m": "", "o": [_clean(t) for t in o], "a": a, "e": _clean(q.get("explanation", "")), "c": "asar", "w": work})
    return out


def _hard(q):
    """Savol murakkabligi: matn/variantlar uzunligi (qisqa va matnsiz — oson)."""
    return len(q.get("q", "")) + 1.6 * len(q.get("m", "")) + 0.35 * sum(len(x) for x in q.get("o", []))


def _by_level(pool, lv, maxlv=10):
    """1-bosqich — eng oson savollar; bosqich oshgani sari qiyinlashadi (oyna siljiydi, oyna ichida aralash)."""
    import random
    if len(pool) < 12: random.shuffle(pool); return pool
    pool = sorted(pool, key=_hard)
    n = len(pool); f = max(0.0, min(1.0, (lv - 1) / float(max(1, maxlv - 1))))
    w = max(10, int(n * 0.45)); st = int((n - w) * f)
    win = pool[st:st + w]; random.shuffle(win)
    return win


def game(uid, admin, body):
    import random
    try:
        lv = int(body.get("lv") or 1)
    except Exception:
        lv = 1
    cat = str(body.get("cat") or "all")
    prem = _premium(uid, admin)
    if lv > FREE_LV and not prem:
        raise MtErr(403, "Bu daraja Premium obunachilar uchun.", {"locked": True})
    qs = []
    if cat in ("nazar", "all"):
        p = _by_level(_pool_nazar(), lv); qs += p[:(80 if cat == "nazar" else 40)]
    if cat in ("asar", "all"):
        p = _by_level(_pool_asar(), lv); qs += p[:(80 if cat == "asar" else 30)]
    return {"ok": True, "premium": prem, "free_lv": FREE_LV, "qs": qs}


def gstate(uid, admin):
    return {"ok": True, "premium": _premium(uid, admin), "free_lv": FREE_LV,
            "n_nazar": len(_pool_nazar()), "n_asar": len(_pool_asar())}


def handle(path, body, uid, admin):
    body = body if isinstance(body, dict) else {}
    try:
        a = path.split("?")[0][len("/api/ax/mt/"):]
        if a == "home": return 200, home(uid, admin)
        if a == "sec": return 200, section(uid, admin, str(body.get("id") or ""))
        if a == "test": return 200, test_get(uid, admin, str(body.get("id") or ""))
        if a == "check": return 200, check(uid, admin, str(body.get("id") or ""), body.get("i"), body.get("a"))
        if a == "game": return 200, game(uid, admin, body)
        if a == "gstate": return 200, gstate(uid, admin)
        if a == "finish": return 200, finish(uid, admin, str(body.get("id") or ""), body.get("score"), body.get("total"))
        return 404, {"ok": False, "error": "Topilmadi."}
    except MtErr as e:
        d = {"ok": False, "error": e.msg}; d.update(e.extra); return e.status, d
    except Exception:
        return 500, {"ok": False, "error": "Server xatosi."}
