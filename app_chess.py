# -*- coding: utf-8 -*-
"""v236 — Shaxmat + ona tili: jonli raqib (xotirada, bazasiz). /api/ax/chess/*
Server faqat navbat, soat (1 daqiqa + savolga to'g'ri javobga +30 s) va yurishlarni uzatadi. Yurishlar mijozda tekshiriladi."""
import random, threading, time

LOCK = threading.Lock()
GAMES = {}      # gid -> o'yin
USER = {}       # uid -> gid
QUEUE = {}      # uid -> (ism, vaqt)
CODES = {}      # kod -> (uid, ism, vaqt)
START_MS = 60000
BONUS_MS = 30000
GONE_S = 40       # raqib shuncha soniya so'rov yubormasa — chiqib ketgan deb hisoblanadi
Q_STALE = 12
_seq = [0]


def _now(): return time.time()
def _name(n):
    n = " ".join(str(n or "").split())[:18]
    return n or "O‘yinchi"


def _cleanup(t):
    for u in [u for u, (_, ts) in QUEUE.items() if t - ts > Q_STALE]: QUEUE.pop(u, None)
    for c in [c for c, v in CODES.items() if t - v[2] > 600]: CODES.pop(c, None)
    for g in [g for g, o in GAMES.items() if (o["done"] and t - o["end_ts"] > 300) or t - o["act"] > 1500]:
        o = GAMES.pop(g)
        for s in ("w", "b"):
            if USER.get(o[s]) == g: USER.pop(o[s], None)


def _new_game(a, an, b, bn, t):
    if random.random() < 0.5: a, an, b, bn = b, bn, a, an
    _seq[0] += 1
    gid = "%x%03x" % (int(t) % 0xffffff, _seq[0] % 4096)
    o = {"id": gid, "w": a, "b": b, "nm": {"w": an, "b": bn}, "moves": [], "turn": "w", "t": {"w": START_MS, "b": START_MS},
         "ts": t, "bon": {"w": 0, "b": 0}, "seen": {"w": t, "b": t}, "done": False, "res": None, "act": t, "end_ts": 0, "start": t}
    GAMES[gid] = o; USER[a] = gid; USER[b] = gid
    return o


def _side(o, uid): return "w" if o["w"] == uid else ("b" if o["b"] == uid else None)


def _finish(o, winner, why, t):
    if o["done"]: return
    o["done"] = True; o["res"] = {"winner": winner, "why": why}; o["end_ts"] = t


def _tick(o, t):
    """Yurish navbatidagi tomonning soatini hisoblab, vaqt tugagan/chiqib ketganlarni tekshiradi."""
    if o["done"]: return
    cur = o["turn"]; left = o["t"][cur] - (t - o["ts"]) * 1000
    if left <= 0:
        o["t"][cur] = 0; _finish(o, "b" if cur == "w" else "w", "time", t); return
    for s in ("w", "b"):
        if t - o["seen"][s] > GONE_S and t - o["start"] > 5:
            _finish(o, "b" if s == "w" else "w", "left", t); return


def _view(o, uid, t):
    me = _side(o, uid); tt = dict(o["t"])
    if not o["done"]:
        tt[o["turn"]] = max(0, tt[o["turn"]] - (t - o["ts"]) * 1000)
    return {"ok": True, "gid": o["id"], "you": me, "names": o["nm"], "moves": o["moves"], "turn": o["turn"],
            "t": {"w": int(tt["w"]), "b": int(tt["b"])}, "bon": o["bon"], "done": o["done"], "res": o["res"]}


def _err(msg, st=400): return st, {"ok": False, "error": msg}


def handle(path, body, uid, admin):
    body = body if isinstance(body, dict) else {}
    a = path.split("?")[0][len("/api/ax/chess/"):]
    t = _now()
    with LOCK:
        _cleanup(t)
        gid = USER.get(uid)
        o = GAMES.get(gid) if gid else None
        if o and o["done"] and a in ("queue", "create", "join"):   # tugagan o'yin yangisiga xalaqit bermasin
            USER.pop(uid, None); o = None
        if a in ("queue", "create", "join"):
            nm = _name(body.get("name"))
            if o: return 200, _view(o, uid, t)
            if a == "queue":
                for u, (n2, ts) in list(QUEUE.items()):
                    if u != uid and t - ts <= Q_STALE:
                        QUEUE.pop(u, None); QUEUE.pop(uid, None); g = _new_game(u, n2, uid, nm, t); return 200, _view(g, uid, t)
                QUEUE[uid] = (nm, t); return 200, {"ok": True, "wait": True}
            if a == "create":
                code = None
                for _ in range(30):
                    c = "%04d" % random.randint(0, 9999)
                    if c not in CODES: code = c; break
                if not code: return _err("Hozir band, birozdan keyin urinib ko‘ring.")
                for c in [c for c, v in CODES.items() if v[0] == uid]: CODES.pop(c, None)
                CODES[code] = (uid, nm, t); return 200, {"ok": True, "wait": True, "code": code}
            code = str(body.get("code") or "").strip()
            v = CODES.get(code)
            if not v: return _err("Bunday kod topilmadi yoki muddati o‘tgan.")
            if v[0] == uid: return _err("Bu — sizning kodingiz. Do‘stingizga yuboring.")
            CODES.pop(code, None); g = _new_game(v[0], v[1], uid, nm, t); return 200, _view(g, uid, t)
        if a == "cancel":
            QUEUE.pop(uid, None)
            for c in [c for c, v in CODES.items() if v[0] == uid]: CODES.pop(c, None)
            return 200, {"ok": True}
        if a == "poll":
            if not o:
                if uid in QUEUE: QUEUE[uid] = (QUEUE[uid][0], t); return 200, {"ok": True, "wait": True}
                for c, v in CODES.items():
                    if v[0] == uid: CODES[c] = (v[0], v[1], t if t - v[2] < 600 else v[2]); return 200, {"ok": True, "wait": True, "code": c}
                return 200, {"ok": True, "none": True}
            s = _side(o, uid); o["seen"][s] = t; o["act"] = t; _tick(o, t); return 200, _view(o, uid, t)
        if not o or str(body.get("gid") or "") != o["id"]: return _err("O‘yin topilmadi.", 404)
        s = _side(o, uid); o["act"] = t; o["seen"][s] = t
        _tick(o, t)
        if a == "move":
            if o["done"]: return 200, _view(o, uid, t)
            if o["turn"] != s: return _err("Hozir sizning yuringiz emas.")
            try: f = int(body.get("f")); to = int(body.get("t"))
            except Exception: return _err("Noto‘g‘ri yurish.")
            if not (0 <= f < 64 and 0 <= to < 64 and f != to): return _err("Noto‘g‘ri yurish.")
            o["t"][s] = max(0, o["t"][s] - (t - o["ts"]) * 1000); o["ts"] = t
            o["moves"].append([f, to]); o["turn"] = "b" if s == "w" else "w"
            return 200, _view(o, uid, t)
        if a == "bonus":
            if o["done"]: return 200, _view(o, uid, t)
            mine = len(o["moves"][(0 if s == "w" else 1)::2])
            if o["bon"][s] < mine // 3:
                o["bon"][s] += 1
                if o["turn"] == s: o["t"][s] += BONUS_MS - 0       # yuring bo'lsa: soat hozir ham yurib turibdi
                else: o["t"][s] += BONUS_MS
            return 200, _view(o, uid, t)
        if a == "end":
            res = str(body.get("res") or "")
            if o["done"]: return 200, _view(o, uid, t)
            opp = "b" if s == "w" else "w"
            if res == "resign": _finish(o, opp, "resign", t)
            elif res in ("mate", "draw") and o["turn"] != s and o["moves"]:   # faqat oxirgi yurgan tomon e'lon qiladi
                _finish(o, s if res == "mate" else None, "mate" if res == "mate" else "draw", t)
            elif res == "illegal": _finish(o, s, "illegal", t)
            else: return _err("Noto‘g‘ri so‘rov.")
            return 200, _view(o, uid, t)
    return _err("Topilmadi.", 404)
