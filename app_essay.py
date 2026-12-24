# -*- coding: utf-8 -*-
"""v151 — Ilova ichida AI esse tekshirish (/api/ax/essay/*). Botdagi tekshiruv mexanizmini qayta ishlatadi.
Ilova a'zosi: birinchi tekshiruv bepul, keyin kuniga PASS_DAILY_CAP ta (mini_extra a'zo-paketi). Admin: cheksiz."""
import json, threading, time
from datetime import datetime, timezone

_C = {}
_WORDS = lambda t: len([w for w in (t or "").split() if w.strip()])


def configure(**kw): _C.update(kw)
def _now(): return datetime.now(timezone.utc).isoformat(timespec="seconds")


def init():
    with _C["db"]() as c:
        c.execute("CREATE TABLE IF NOT EXISTS app_essay(id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, topic TEXT NOT NULL DEFAULT '', text TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'run', result TEXT NOT NULL DEFAULT '', err TEXT NOT NULL DEFAULT '', created TEXT NOT NULL, done TEXT NOT NULL DEFAULT '')")
        c.execute("CREATE INDEX IF NOT EXISTS ix_app_essay_u ON app_essay(user_id, id)")
        # server qayta ishga tushganda yarim qolgan ishlar: limit qaytariladi emas, shunchaki xato deb belgilanadi
        c.execute("UPDATE app_essay SET status='fail', err='Server qayta ishga tushdi. Qaytadan yuboring.' WHERE status='run'")
        c.commit()


def _limit(uid, is_admin):
    if is_admin: return {"unlimited": True, "left": 999}
    st = _C["status"](uid) or {}
    left = int(st.get("free_left", 0)) + int(st.get("pass_left", 0)) + int(st.get("credits", 0))
    return {"unlimited": False, "left": left, "cap": _C.get("cap", 5)}


def _pack(data):
    t24 = _C["total24"](data)
    sc = []
    for it in data.get("scores") or []:
        i = int(it.get("criterion", 0) or 0)
        errs = []
        for e in (it.get("errors") or [])[:30]:
            if isinstance(e, dict): errs.append({k: str(v)[:300] for k, v in e.items() if isinstance(v, (str, int, float))})
            else: errs.append({"text": str(e)[:300]})
        sc.append({"criterion": i, "name": it.get("name") or _C["names"].get(i, "Mezon %d" % i), "score": float(it.get("score", 0) or 0),
                   "error_count": int(it.get("error_count", len(errs)) or 0), "errors": errs, "reason": str(it.get("reason") or "")[:600]})
    imp = data.get("improvements") or []
    return {"total24": t24, "score75": _C["to75"](t24), "scores": sc, "summary": str(data.get("summary") or "")[:2000],
            "improvements": [str(x)[:400] if not isinstance(x, dict) else json.dumps(x, ensure_ascii=False)[:400] for x in imp][:12],
            "special": bool(data.get("_local_special"))}


def _run(jid, uid, topic, text, src):
    try:
        _C["set_uid"](uid)
        with _C["sem"]:
            data = _C["run_eval"](topic, text)
        res = _pack(data)
        with _C["db"]() as c:
            c.execute("UPDATE app_essay SET status='ok', result=?, done=? WHERE id=?", (json.dumps(res, ensure_ascii=False), _now(), jid)); c.commit()
        try:   # v163: natija «checks» jadvaliga ham yoziladi — shunda mock testiga esse bali avtomatik ulanadi (mavzu mock mavzusi bilan bir xil bo'lsa)
            if _C.get("on_ok"): _C["on_ok"](uid, topic, text, data)
        except Exception:
            try: _C["log"].exception("app essay on_ok")
            except Exception: pass
    except Exception as e:
        try: _C["log"].exception("app essay failed")
        except Exception: pass
        if src: 
            try: _C["refund"](uid, src)
            except Exception: pass
        with _C["db"]() as c:
            c.execute("UPDATE app_essay SET status='fail', err=?, done=? WHERE id=?", ("Tekshiruvda xatolik yuz berdi. Limitingiz qaytarildi, qayta urinib ko‘ring.", _now(), jid)); c.commit()


def handle(path, body, uid, is_admin):
    p = path.rsplit("/", 1)[-1]
    uid = int(uid)
    if p == "topics":
        tp = list(_C["topics_fn"]())[:30]
        return 200, {"ok": True, "topics": tp, "limit": _limit(uid, is_admin), "min": _C.get("min_words", 40), "max": _C.get("max_words", 1500)}
    if p == "stats":
        with _C["db"]() as c:
            rows = c.execute("SELECT result FROM app_essay WHERE user_id=? AND status='ok' ORDER BY id DESC", (uid,)).fetchall()
        sc = []
        for (rs,) in rows:
            try: sc.append(float(json.loads(rs).get("score75") or 0))
            except Exception: pass
        return 200, {"ok": True, "count": len(sc), "avg": round(sum(sc) / len(sc), 1) if sc else None, "best": max(sc) if sc else None,
                     "last": sc[0] if sc else None, "prev": sc[1] if len(sc) > 1 else None}
    if p == "history":
        with _C["db"]() as c:
            rows = c.execute("SELECT id, topic, status, result, created FROM app_essay WHERE user_id=? ORDER BY id DESC LIMIT 30", (uid,)).fetchall()
        items = []
        for i, tp, st, rs, cr in rows:
            t24 = s75 = None
            if st == "ok" and rs:
                try: j = json.loads(rs); t24 = j.get("total24"); s75 = j.get("score75")
                except Exception: pass
            items.append({"id": i, "topic": tp[:140], "status": st, "total24": t24, "score75": s75, "created": cr})
        return 200, {"ok": True, "items": items}
    if p in ("job", "get"):
        jid = int(body.get("id") or 0)
        with _C["db"]() as c:
            r = c.execute("SELECT id, topic, text, status, result, err, created FROM app_essay WHERE id=? AND user_id=?", (jid, uid)).fetchone()
        if not r: return 404, {"ok": False, "error": "Topilmadi."}
        out = {"ok": True, "id": r[0], "topic": r[1], "status": r[3], "created": r[6], "words": _WORDS(r[2])}
        if r[3] == "ok": out["result"] = json.loads(r[4]); out["text"] = r[2]
        if r[3] == "fail": out["error"] = r[5]
        if r[3] == "run":
            out["limit"] = _limit(uid, is_admin)
            try:   # v197: navbat o'rni — oldingizda nechta esse tekshirilmoqda
                with _C["db"]() as c:
                    ahead = c.execute("SELECT COUNT(*) FROM app_essay WHERE status='run' AND id<?", (jid,)).fetchone()[0]
                par = max(1, int(_C.get("par", 4)))
                out["ahead"] = int(ahead); out["eta_min"] = max(1, int(((ahead // par) + 1) * 0.8 + 0.5))
            except Exception: pass
        return 200, out
    if p == "docx":   # v222: Word (.docx) -> oddiy matn (rasm yo'q, AI chaqirilmaydi)
        import base64, re as _re
        try:
            import qrich
            b64 = str(body.get("file") or "")
            if "," in b64[:80]: b64 = b64.split(",", 1)[1]
            raw = base64.b64decode(b64)
            txt, _w = qrich.docx_to_text(raw, uid, allow_images=False)
        except ValueError as e: return 400, {"ok": False, "error": str(e)}
        except Exception: return 400, {"ok": False, "error": "Word fayl o‘qilmadi. .docx formatda saqlab qayta yuklang."}
        txt = _re.sub(r"\[/?(?:b|i|u|sup|sub)\]", "", txt or "")
        txt = _re.sub(r"\[img[^\]]*\]", "", txt).strip()
        if len(txt) < 20: return 400, {"ok": False, "error": "Word fayl ichida matn topilmadi."}
        return 200, {"ok": True, "text": txt[:30000]}
    if p == "start":
        topic = str(body.get("topic") or "").strip()[:400]; text = str(body.get("text") or "").strip()
        if len(topic) < 8: return 400, {"ok": False, "error": "Esse mavzusini yozing yoki ro‘yxatdan tanlang."}
        if len(text) > 30000: return 400, {"ok": False, "error": "Matn juda uzun."}
        with _C["db"]() as c:   # bitta foydalanuvchida bir vaqtda bitta ish
            r = c.execute("SELECT id FROM app_essay WHERE user_id=? AND status='run' ORDER BY id DESC LIMIT 1", (uid,)).fetchone()
        if r: return 200, {"ok": True, "id": r[0], "resumed": True}
        msg = _C["precheck"](text)
        if msg: return 400, {"ok": False, "error": msg.replace("⚠️", "").strip()}
        if not is_admin and _C.get("gate"):   # v165: bepul darajada esse tekshirish soni cheklangan
            gm = _C["gate"](uid)
            if gm: return 200, {"ok": False, "paywall": True, "error": gm}
        src = None
        if not _C["local_special"](topic, text):   # AI kerak: limit yechiladi (maxsus holatlarda — yechilmaydi)
            if not is_admin:
                src = _C["consume"](uid)
                if not src: return 200, {"ok": False, "limit": True, "error": "Bugungi tekshiruvlar limiti tugadi. Ertaga qayta urinib ko‘ring."}
        with _C["db"]() as c:
            cur = c.execute("INSERT INTO app_essay(user_id, topic, text, created) VALUES(?,?,?,?)", (uid, topic, text, _now())); jid = cur.lastrowid; c.commit()
        threading.Thread(target=_run, args=(jid, uid, topic, text, src), daemon=True).start()
        return 200, {"ok": True, "id": jid}
    return 404, {"ok": False, "error": "Noma’lum yo‘l."}
