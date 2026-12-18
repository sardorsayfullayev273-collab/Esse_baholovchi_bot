"""v199: KUNLIK CHEMPIONAT — har kuni hamma uchun bir xil 10 ta savol, XP, seriya (streak) va darajalar (C ... A+).
Hamma narsa serverda: savollar, javoblarni tekshirish va vaqt (mijoz vaqtiga ishonilmaydi).
Marshrut: /api/ax/dc/*  (app_extra.handle orqali).  Faqat ilova a'zolari / admin."""
import os, json, time, random, datetime

_C = {"db": None}
N_Q = 10
RUN_MAX = 20 * 60          # boshlangan, lekin tugatilmagan urinish 20 daqiqadan keyin bekor
LEAGUES = [("C", 0), ("C+", 150), ("B", 400), ("B+", 800), ("A", 1400), ("A+", 2200)]
BANKS = ["imlo_bank.json", "dtm19_imlo.json", "dtm19_morf.json", "dtm19_sint.json", "dtm19_punk.json",
         "dtm19_leks.json", "dtm19_soz.json", "dtm19_usl.json"]
_BC = {"t": 0, "bank": None}


def configure(get_db):
    _C["db"] = get_db


def init():
    with _C["db"]() as c:
        c.execute("CREATE TABLE IF NOT EXISTS dc_play(user_id INTEGER, day TEXT, state TEXT, qs TEXT, started REAL, "
                  "correct INTEGER DEFAULT 0, secs INTEGER DEFAULT 0, points INTEGER DEFAULT 0, xp INTEGER DEFAULT 0, "
                  "PRIMARY KEY(user_id, day))")
        c.execute("CREATE TABLE IF NOT EXISTS dc_user(user_id INTEGER PRIMARY KEY, xp INTEGER DEFAULT 0, streak INTEGER DEFAULT 0, "
                  "best INTEGER DEFAULT 0, last_day TEXT, freeze_day TEXT, played INTEGER DEFAULT 0)")
        c.execute("CREATE INDEX IF NOT EXISTS dc_day ON dc_play(day, state)")
        c.commit()


# ---------------------------------------------------------------- vaqt (Toshkent UTC+5)
def _now():
    return datetime.datetime.utcnow() + datetime.timedelta(hours=5)


def today():
    return _now().strftime("%Y-%m-%d")


def _d(s):
    return datetime.datetime.strptime(s, "%Y-%m-%d").date()


def _week_start(day):
    d = _d(day)
    return (d - datetime.timedelta(days=d.weekday())).strftime("%Y-%m-%d")


def league_of(xp):
    cur, nxt = LEAGUES[0], None
    for i, (n, t) in enumerate(LEAGUES):
        if xp >= t:
            cur = (n, t)
            nxt = LEAGUES[i + 1] if i + 1 < len(LEAGUES) else None
    return {"name": cur[0], "idx": [x[0] for x in LEAGUES].index(cur[0]), "from": cur[1],
            "next": nxt[0] if nxt else None, "next_xp": nxt[1] if nxt else None}


# ---------------------------------------------------------------- savollar
def _bank():
    base = os.path.dirname(os.path.abspath(__file__))
    cands = [os.path.join(base, "miniapp"), base, os.path.join(base, "Books", "miniapp")]
    d = next((x for x in cands if os.path.exists(os.path.join(x, "imlo_bank.json"))), None)
    if not d:
        return []
    mt = os.path.getmtime(os.path.join(d, "imlo_bank.json"))
    if _BC["bank"] is not None and _BC["t"] == mt:
        return _BC["bank"]
    out = []
    for f in BANKS:
        p = os.path.join(d, f)
        if not os.path.exists(p):
            continue
        try:
            with open(p, encoding="utf-8") as fh:
                arr = json.load(fh)
        except Exception:
            continue
        for x in arr if isinstance(arr, list) else []:
            o = x.get("o") or []
            a = x.get("a")
            if x.get("t", "mc") != "mc" or len(o) < 2 or not isinstance(a, int) or not (0 <= a < len(o)) or not x.get("q"):
                continue
            out.append({"q": str(x["q"]), "m": "", "o": [str(t) for t in o], "a": a, "e": str(x.get("e") or ""), "c": x.get("c") or "til"})
    _BC["bank"], _BC["t"] = out, mt
    return out


def _hard(q):
    return len(q.get("q", "")) + 1.6 * len(q.get("m", "")) + 0.35 * sum(len(x) for x in q.get("o", []))


def _pick(day):
    """Berilgan kun uchun 10 ta savol (hamma uchun bir xil). Savollar kun bo'yicha deterministik tanlanadi."""
    rnd = random.Random(int(day.replace("-", "")) * 7919 + 13)
    pools = []
    try:
        import app_mt
        pools = [("bank", _bank()), ("nazar", app_mt._pool_nazar()), ("asar", app_mt._pool_asar())]
    except Exception:
        pools = [("bank", _bank())]
    pools = [(n, p) for n, p in pools if p]
    want = {"bank": 4, "nazar": 3, "asar": 3}
    chosen = []
    for n, p in pools:
        chosen += [dict(x) for x in rnd.sample(p, min(len(p), want.get(n, 3)))]
    allp = [x for _, p in pools for x in p]
    guard = 0
    while len(chosen) < N_Q and allp and guard < 500:
        guard += 1
        x = rnd.choice(allp)
        if all(x["q"] != y["q"] for y in chosen):
            chosen.append(dict(x))
    chosen = chosen[:N_Q]
    chosen.sort(key=_hard)                                  # yengildan qiyinga
    out = []
    for q in chosen:
        idx = list(range(len(q["o"])))
        rnd.shuffle(idx)
        out.append({"q": q["q"], "m": q.get("m", ""), "o": [q["o"][i] for i in idx], "a": idx.index(q["a"]),
                    "e": q.get("e", ""), "c": q.get("c", "")})
    return out


# ---------------------------------------------------------------- yordamchilar
def _premium(uid, admin):
    if admin:
        return True
    try:
        import app_pay
        return bool(app_pay.is_premium(uid))
    except Exception:
        return False


def _user(c, uid):
    r = c.execute("SELECT xp, streak, best, last_day, freeze_day, played FROM dc_user WHERE user_id=?", (uid,)).fetchone()
    if not r:
        return {"xp": 0, "streak": 0, "best": 0, "last_day": None, "freeze_day": None, "played": 0}
    return {"xp": r[0] or 0, "streak": r[1] or 0, "best": r[2] or 0, "last_day": r[3], "freeze_day": r[4], "played": r[5] or 0}


def _alive_streak(u, day):
    """Bugungi holatda seriya hali tirikmi (kecha o'ynalgan yoki bugun)."""
    if not u["last_day"]:
        return 0
    gap = (_d(day) - _d(u["last_day"])).days
    return u["streak"] if gap <= 1 else 0


def _expire(c, uid, day):
    """Tugatilmagan eski urinishlar: 20 daqiqadan keyin 0 ball bilan yopiladi (XP va seriyasiz)."""
    c.execute("UPDATE dc_play SET state='done', correct=0, points=0, xp=0, secs=? WHERE user_id=? AND state='run' AND started<?",
              (RUN_MAX, uid, time.time() - RUN_MAX))
    c.execute("UPDATE dc_play SET state='done', correct=0, points=0, xp=0, secs=? WHERE user_id=? AND state='run' AND day<?",
              (RUN_MAX, uid, day))


def _mask(login, uid):
    if login and str(login).startswith("N:"):
        return str(login)[2:]
    if not login:
        return "Foydalanuvchi"
    s = str(login)
    if len(s) <= 3:
        return s[0] + "••"
    return s[:2] + "•••" + s[-1:]


def _names(c, ids):
    if not ids:
        return {}
    q = ",".join("?" * len(ids))
    try:
        out = {}
        for u, lg, nm in c.execute("SELECT user_id, login, name FROM app_account WHERE user_id IN (%s)" % q, list(ids)).fetchall():
            try:
                import app_auth
                sn = app_auth.short_name(nm)
            except Exception:
                sn = ""
            out[u] = ("N:" + sn) if sn else lg
        return out
    except Exception:
        return {}


def _board(c, kind, day, uid, limit=20):
    if kind == "day":
        rows = c.execute("SELECT user_id, correct, secs, points FROM dc_play WHERE day=? AND state='done' AND points>0 "
                         "ORDER BY correct DESC, secs ASC, user_id ASC", (day,)).fetchall()
        items = [{"uid": r[0], "v": r[1], "sub": r[2], "pts": r[3]} for r in rows]
    elif kind == "week":
        ws = _week_start(day)
        rows = c.execute("SELECT user_id, SUM(points), COUNT(*) FROM dc_play WHERE day>=? AND day<=? AND state='done' AND points>0 "
                         "GROUP BY user_id ORDER BY SUM(points) DESC, user_id ASC", (ws, day)).fetchall()
        items = [{"uid": r[0], "v": r[1], "sub": r[2]} for r in rows]
    else:
        rows = c.execute("SELECT user_id, xp, streak FROM dc_user WHERE xp>0 ORDER BY xp DESC, user_id ASC").fetchall()
        items = [{"uid": r[0], "v": r[1], "sub": r[2]} for r in rows]
    mine = None
    for i, it in enumerate(items):
        it["rank"] = i + 1
        if it["uid"] == uid:
            mine = {"rank": i + 1, "v": it["v"], "sub": it["sub"]}
    top = items[:limit]
    nm = _names(c, [x["uid"] for x in top])
    out = []
    for it in top:
        lg = nm.get(it["uid"])
        d = {"rank": it["rank"], "name": "Admin" if (lg is None and it["uid"] < 7 * 10 ** 12) else _mask(lg, it["uid"]),
             "v": it["v"], "sub": it["sub"], "me": it["uid"] == uid}
        if kind == "all":
            d["lg"] = league_of(it["v"])["name"]
        out.append(d)
    return {"top": out, "me": mine, "n": len(items)}


# ---------------------------------------------------------------- API
def state(uid, admin):
    day = today()
    with _C["db"]() as c:
        _expire(c, uid, day)
        u = _user(c, uid)
        pl = c.execute("SELECT state, correct, secs, points, xp, started FROM dc_play WHERE user_id=? AND day=?", (uid, day)).fetchone()
        c.commit()
        left = (datetime.datetime.combine(_d(day) + datetime.timedelta(days=1), datetime.time()) - _now()).total_seconds()
        n_today = c.execute("SELECT COUNT(*) FROM dc_play WHERE day=? AND state='done' AND points>0", (day,)).fetchone()[0]
    prem = _premium(uid, admin)
    lg = league_of(u["xp"])
    out = {"ok": True, "day": day, "left": int(max(0, left)), "xp": u["xp"], "league": lg, "streak": _alive_streak(u, day),
           "best": u["best"], "played": u["played"], "premium": prem, "n_today": n_today,
           "leagues": [{"n": n, "xp": t} for n, t in LEAGUES],
           "freeze": bool(prem and (not u["freeze_day"] or (_d(day) - _d(u["freeze_day"])).days >= 7))}
    out["today"] = None if not pl else {"state": pl[0], "correct": pl[1], "secs": pl[2], "points": pl[3], "xp": pl[4]}
    return out


def start(uid, admin):
    day = today()
    with _C["db"]() as c:
        _expire(c, uid, day)
        r = c.execute("SELECT state, qs, started FROM dc_play WHERE user_id=? AND day=?", (uid, day)).fetchone()
        if r and r[0] == "done":
            return {"ok": False, "error": "Bugungi chempionatni allaqachon o‘ynadingiz. Ertaga yangi savollar!", "done": True}
        if r:
            qs = json.loads(r[1]); started = r[2]
        else:
            qs = _pick(day)
            if len(qs) < 5:
                return {"ok": False, "error": "Savollar hali tayyor emas."}
            started = time.time()
            c.execute("INSERT INTO dc_play(user_id, day, state, qs, started) VALUES(?,?,?,?,?)", (uid, day, "run", json.dumps(qs, ensure_ascii=False), started))
            c.commit()
    return {"ok": True, "day": day, "elapsed": int(time.time() - started), "limit": RUN_MAX,
            "qs": [{"q": x["q"], "m": x.get("m", ""), "o": x["o"], "c": x.get("c", "")} for x in qs]}


def submit(uid, admin, body):
    day = today()
    ans = body.get("answers")
    if not isinstance(ans, list):
        return {"ok": False, "error": "Javoblar topilmadi."}
    with _C["db"]() as c:
        r = c.execute("SELECT state, qs, started FROM dc_play WHERE user_id=? AND day=?", (uid, day)).fetchone()
        if not r:
            return {"ok": False, "error": "Avval chempionatni boshlang."}
        if r[0] == "done":
            return {"ok": False, "error": "Natija allaqachon qayd etilgan.", "done": True}
        qs = json.loads(r[1])
        secs = max(1, int(time.time() - r[2]))
        if secs > RUN_MAX + 30:
            c.execute("UPDATE dc_play SET state='done', correct=0, points=0, xp=0, secs=? WHERE user_id=? AND day=?", (RUN_MAX, uid, day))
            c.commit()
            return {"ok": False, "error": "Vaqt tugagan edi (20 daqiqa). Ertaga qayta urinib ko‘ring."}
        correct, review = 0, []
        for i, q in enumerate(qs):
            try:
                a = int(ans[i]) if i < len(ans) and ans[i] is not None else -1
            except Exception:
                a = -1
            ok = a == q["a"]
            correct += 1 if ok else 0
            review.append({"a": q["a"], "pick": a, "ok": ok, "e": q.get("e", "")})
        bonus = int(max(0, 300 - secs) / 300 * 100 * correct / max(1, len(qs)))
        points = correct * 100 + bonus
        u = _user(c, uid)
        prem = _premium(uid, admin)
        streak, froze = 1, False
        if u["last_day"]:
            gap = (_d(day) - _d(u["last_day"])).days
            if gap == 1:
                streak = u["streak"] + 1
            elif gap == 2 and prem and (not u["freeze_day"] or (_d(day) - _d(u["freeze_day"])).days >= 7):
                streak, froze = u["streak"] + 1, True      # Premium: 1 kunlik "muzlatish" (haftada 1 marta)
            elif gap == 0:
                streak = u["streak"]
        xp = 0
        if correct > 0:
            xp = points // 20 + min(streak, 7) * 3
            if prem:
                xp = int(xp * 1.2)
        before = league_of(u["xp"])
        new_xp = u["xp"] + xp
        after = league_of(new_xp)
        c.execute("UPDATE dc_play SET state='done', correct=?, secs=?, points=?, xp=? WHERE user_id=? AND day=?", (correct, secs, points, xp, uid, day))
        if correct > 0:
            c.execute("INSERT INTO dc_user(user_id, xp, streak, best, last_day, freeze_day, played) VALUES(?,?,?,?,?,?,1) "
                      "ON CONFLICT(user_id) DO UPDATE SET xp=?, streak=?, best=MAX(best, ?), last_day=?, freeze_day=COALESCE(?, freeze_day), played=played+1",
                      (uid, new_xp, streak, streak, day, day if froze else None, new_xp, streak, streak, day, day if froze else None))
        c.commit()
        rk = _board(c, "day", day, uid, limit=0)
    return {"ok": True, "correct": correct, "total": len(qs), "secs": secs, "points": points, "bonus": bonus, "xp": xp,
            "streak": streak if correct > 0 else 0, "froze": froze, "league": after, "up": after["idx"] > before["idx"],
            "rank": (rk["me"] or {}).get("rank"), "n": rk["n"], "review": review, "premium": prem}


def board(uid, admin, kind):
    kind = kind if kind in ("day", "week", "all") else "day"
    with _C["db"]() as c:
        out = _board(c, kind, today(), uid)
    out.update({"ok": True, "kind": kind})
    return out


def handle(path, body, uid, admin):
    body = body if isinstance(body, dict) else {}
    try:
        a = path.split("?")[0][len("/api/ax/dc/"):]
        if a == "state": return 200, state(uid, admin)
        if a == "start": return 200, start(uid, admin)
        if a == "submit": return 200, submit(uid, admin, body)
        if a == "board": return 200, board(uid, admin, str(body.get("kind") or "day"))
        return 404, {"ok": False, "error": "Topilmadi."}
    except Exception:
        return 500, {"ok": False, "error": "Server xatosi."}
