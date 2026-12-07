# -*- coding: utf-8 -*-
"""v140: ILOVANI ADMIN BOSHQARISHI (masofaviy sozlama). Admin Mini App / APK ichidan:
• bosh sahifa tugmalari: ko'rsatish/yashirish, tartib, nom/izoh, platforma (hammasi / APK / Telegram / veb);
• yangi (maxsus) tugmalar: havola, Telegram havolasi, o'z sahifasi yoki ichki bo'lim;  • bannerlar (muddat, rang, tugma);
• o'z sahifalari (matn, rasm, tugma bloklari);  • pastki menyu (ko'rsatish, nom, tartib);  • asosiy matnlar;
• ixtiyoriy element qoidalari (vizual tahrirlash: yashirish / matn / tartib);  • APK: minimal/yangi versiya, texnik ishlar rejimi, ro'yxatdan o'tish ochiq/yopiq.
Sozlama bazada VERSIYALANADI (oxirgi 30 ta) — istalgan versiyaga qaytish mumkin. Matnlar mijozda faqat textContent bilan chiqadi (XSS yo'q)."""
import json, re, time
from datetime import datetime, timezone

TILE_KEYS = ("national", "expert", "akad", "attestwin", "dicts", "more", "prepq", "resq", "vdq")
NAV_KEYS = ("home", "mashq", "foydali", "mock", "rating", "profil")
PLAT = ("all", "apk", "tg", "web")
COLORS = ("green", "gold", "red", "blue", "dark")
TEXT_KEYS = ("brand_title", "brand_sub", "hero_span", "hero_h2", "hero_p")
KEEP = 30
MAX_BYTES = 200_000
SLUG = re.compile(r"^[a-z0-9_]{2,30}$")
_C = {"db": None}; _cache = {"t": 0.0, "v": None}


def configure(get_db): _C["db"] = get_db


def default():
    return {"tiles": {}, "custom_tiles": [], "banners": [], "pages": {}, "nav": {}, "texts": {}, "rules": [],
            "app": {"min_build": 0, "latest_build": 0, "apk_url": "", "update_text": "", "open_signup": True, "maintenance": {"on": False, "text": "", "platform": "all"}}}


def init():
    with _C["db"]() as c:
        c.execute("CREATE TABLE IF NOT EXISTS app_cfg(id INTEGER PRIMARY KEY AUTOINCREMENT, data TEXT NOT NULL, by_user INTEGER, at TEXT NOT NULL, note TEXT)")
        c.commit()


class CfgErr(Exception):
    def __init__(self, msg, status=400): self.msg = msg; self.status = status


def _s(x, n):
    x = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", str(x if x is not None else "")).strip()
    return x[:n]
def _int(x, lo, hi, d=0):
    try: v = int(float(x))
    except Exception: return d
    return max(lo, min(hi, v))
def _bool(x, d=False): return d if x is None else (x is True or str(x).lower() in ("1", "true", "yes", "on"))
def _plat(x): x = str(x or "all"); return x if x in PLAT else "all"
def _slug(x, what="identifikator"):
    x = str(x or "").strip().lower()
    if not SLUG.match(x): raise CfgErr("%s: faqat lotin harf, raqam va _ (2–30 belgi)." % what)
    return x


def _action(a, optional=True):
    if not a or not isinstance(a, dict) or not a.get("type"):
        if optional: return None
        raise CfgErr("Tugma uchun amal tanlang.")
    t = str(a.get("type")); v = _s(a.get("value"), 300)
    if t == "url":
        if not re.match(r"^https://[^\s]+$", v): raise CfgErr("Havola https:// bilan boshlanishi kerak.")
    elif t == "tg":
        if not re.match(r"^(https://t\.me/|tg://)[^\s]+$", v): raise CfgErr("Telegram havolasi https://t.me/... ko'rinishida bo'lsin.")
    elif t in ("page", "section"): v = _slug(v, "Sahifa/bo'lim nomi")
    else: raise CfgErr("Noma'lum amal turi.")
    return {"type": t, "value": v}


def _date(x):
    x = _s(x, 25)
    if x and not re.match(r"^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2})?)?$", x): raise CfgErr("Sana YYYY-OO-KK ko'rinishida bo'lsin.")
    return x


def clean(cfg):
    if not isinstance(cfg, dict): raise CfgErr("Sozlama noto'g'ri.")
    out = default()
    for k, v in (cfg.get("tiles") or {}).items():
        if k not in TILE_KEYS or not isinstance(v, dict): continue
        out["tiles"][k] = {"show": _bool(v.get("show"), True), "order": _int(v.get("order"), -99, 999, 0), "title": _s(v.get("title"), 60), "sub": _s(v.get("sub"), 90), "platform": _plat(v.get("platform"))}
    seen = set()
    for t in (cfg.get("custom_tiles") or [])[:30]:
        if not isinstance(t, dict): continue
        i = _slug(t.get("id"), "Tugma identifikatori")
        if i in seen: raise CfgErr("Tugma identifikatori takrorlandi: " + i)
        seen.add(i); title = _s(t.get("title"), 60)
        if not title: raise CfgErr("Tugma nomini yozing.")
        out["custom_tiles"].append({"id": i, "title": title, "sub": _s(t.get("sub"), 90), "icon": _s(t.get("icon"), 8), "action": _action(t.get("action"), optional=False),
                                    "order": _int(t.get("order"), -99, 999, 0), "platform": _plat(t.get("platform")), "show": _bool(t.get("show"), True)})
    seen = set()
    for b in (cfg.get("banners") or [])[:10]:
        if not isinstance(b, dict): continue
        i = _slug(b.get("id"), "Banner identifikatori")
        if i in seen: raise CfgErr("Banner identifikatori takrorlandi: " + i)
        seen.add(i)
        if not (_s(b.get("title"), 80) or _s(b.get("text"), 300)): raise CfgErr("Banner matnini yozing.")
        out["banners"].append({"id": i, "title": _s(b.get("title"), 80), "text": _s(b.get("text"), 300), "btn": _s(b.get("btn"), 30), "action": _action(b.get("action")),
                               "color": b.get("color") if b.get("color") in COLORS else "green", "from": _date(b.get("from")), "to": _date(b.get("to")), "platform": _plat(b.get("platform")),
                               "dismissible": _bool(b.get("dismissible"), True), "show": _bool(b.get("show"), True), "rev": _int(b.get("rev"), 0, 10 ** 6, 0)})
    for pid, p in list((cfg.get("pages") or {}).items())[:20]:
        if not isinstance(p, dict): continue
        pid = _slug(pid, "Sahifa identifikatori"); blocks = []
        for bl in (p.get("blocks") or [])[:40]:
            if not isinstance(bl, dict): continue
            t = str(bl.get("t") or "text")
            if t not in ("text", "h", "img", "btn", "sep"): continue
            v = _s(bl.get("v"), 2000)
            if t == "img" and not re.match(r"^https://[^\s]+$", v): raise CfgErr("Rasm havolasi https:// bilan boshlanishi kerak.")
            blocks.append({"t": t, "v": v, "a": _action(bl.get("a")) if t == "btn" else None})
        out["pages"][pid] = {"title": _s(p.get("title"), 80), "blocks": blocks}
    for k, v in (cfg.get("nav") or {}).items():
        if k in NAV_KEYS and isinstance(v, dict):
            out["nav"][k] = {"show": True if k == "home" else _bool(v.get("show"), True), "label": _s(v.get("label"), 14), "order": _int(v.get("order"), -99, 99, 0)}
    for k in TEXT_KEYS:
        t = _s((cfg.get("texts") or {}).get(k), 200)
        if t: out["texts"][k] = t
    for r in (cfg.get("rules") or [])[:120]:
        if not isinstance(r, dict): continue
        sel = _s(r.get("sel"), 200); op = str(r.get("op") or "")
        if not sel or op not in ("hide", "text", "order") or re.search(r"[<{};\\]", sel): continue
        out["rules"].append({"sel": sel, "op": op, "val": _s(r.get("val"), 200) if op != "order" else str(_int(r.get("val"), -99, 999, 0))})
    a = cfg.get("app") or {}; m = a.get("maintenance") or {}
    apk = _s(a.get("apk_url"), 300)
    if apk and not re.match(r"^https://[^\s]+$", apk): raise CfgErr("APK havolasi https:// bilan boshlanishi kerak.")
    out["app"] = {"min_build": _int(a.get("min_build"), 0, 10 ** 6, 0), "latest_build": _int(a.get("latest_build"), 0, 10 ** 6, 0), "apk_url": apk, "update_text": _s(a.get("update_text"), 200),
                  "open_signup": _bool(a.get("open_signup"), True), "maintenance": {"on": _bool(m.get("on")), "text": _s(m.get("text"), 300), "platform": _plat(m.get("platform"))}}
    if len(json.dumps(out, ensure_ascii=False)) > MAX_BYTES: raise CfgErr("Sozlama juda katta.")
    return out


def get(use_cache=True):
    """(ver, cfg): oxirgi e'lon qilingan versiya (yo'q bo'lsa — standart, ver=0)."""
    if use_cache and _cache["v"] is not None and time.time() - _cache["t"] < 5: return _cache["v"]
    with _C["db"]() as c: r = c.execute("SELECT id, data FROM app_cfg ORDER BY id DESC LIMIT 1").fetchone()
    try: v = (int(r[0]), json.loads(r[1])) if r else (0, default())
    except Exception: v = (0, default())
    _cache.update(t=time.time(), v=v); return v


def _insert(c, cfg, uid, note):
    i = c.execute("INSERT INTO app_cfg(data,by_user,at,note) VALUES(?,?,?,?)", (json.dumps(cfg, ensure_ascii=False), int(uid or 0), datetime.now(timezone.utc).isoformat(timespec="seconds"), _s(note, 120))).lastrowid
    c.execute("DELETE FROM app_cfg WHERE id NOT IN (SELECT id FROM app_cfg ORDER BY id DESC LIMIT ?)", (KEEP,)); c.commit(); _cache["v"] = None
    return int(i)


def save(cfg, uid, note=""):
    with _C["db"]() as c: return _insert(c, clean(cfg), uid, note or "saqlandi")


def history():
    with _C["db"]() as c: rows = c.execute("SELECT id, at, by_user, note, length(data) FROM app_cfg ORDER BY id DESC").fetchall()
    return [{"id": r[0], "at": r[1], "by": r[2], "note": r[3], "size": r[4]} for r in rows]


def rollback(ver, uid):
    with _C["db"]() as c:
        r = c.execute("SELECT data FROM app_cfg WHERE id=?", (int(ver or 0),)).fetchone()
        if not r: raise CfgErr("Bunday versiya yo‘q.", 404)
        return _insert(c, clean(json.loads(r[0])), uid, "qaytarildi: #%d" % int(ver))


def reset(uid):
    with _C["db"]() as c: return _insert(c, default(), uid, "standartga qaytarildi")


def signup_open():
    try: return bool(get()[1]["app"].get("open_signup", True))
    except Exception: return True


def handle(path, body, uid, admin, query=None):
    """-> (status, dict). /api/cfg/get — hamma (kirgan) foydalanuvchi; /api/cfg/admin/* — faqat admin."""
    q = query or {}
    try:
        if path == "/api/cfg/get":
            qv = q.get("ver", 0); qv = (qv[0] if qv else 0) if isinstance(qv, list) else qv
            cv = _int((body or {}).get("ver", qv), 0, 10 ** 9, 0)
            ver, cfg = get()
            return 200, ({"ok": True, "ver": ver, "unchanged": True} if cv and cv == ver else {"ok": True, "ver": ver, "cfg": cfg})
        if not path.startswith("/api/cfg/admin/"): return 404, {"ok": False, "error": "Topilmadi."}
        if not admin: return 403, {"ok": False, "error": "Faqat admin."}
        a = path.rsplit("/", 1)[1]
        if a == "get": ver, cfg = get(use_cache=False); return 200, {"ok": True, "ver": ver, "cfg": cfg, "tile_keys": list(TILE_KEYS), "nav_keys": list(NAV_KEYS)}
        if a == "save": return 200, {"ok": True, "ver": save((body or {}).get("cfg"), uid, (body or {}).get("note", ""))}
        if a == "history": return 200, {"ok": True, "items": history()}
        if a == "rollback": return 200, {"ok": True, "ver": rollback((body or {}).get("id"), uid)}
        if a == "reset": return 200, {"ok": True, "ver": reset(uid)}
        return 404, {"ok": False, "error": "Topilmadi."}
    except CfgErr as e: return e.status, {"ok": False, "error": e.msg}
