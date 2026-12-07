# -*- coding: utf-8 -*-
"""v137: (1) bepul esse natijasidan keyin to'lovga undovchi chiroyli rasm-xabar («yana bitta esse + ekspert qo'llanma»);
(2) aksiya: barcha foydalanuvchilarga BIR MARTALIK +1 bepul esse tekshiruvi (admin: /yana_bepul) va bosqichma-bosqich, push_guard orqali xabar.
Bonus hisobi mini_extra.essay_bonus da (quota_status/quota_consume bilan ishlaydi)."""
import io, logging, os, threading, time
from datetime import datetime, timezone

import result_cards as rc

log = logging.getLogger("essay_promo")
CAMP = os.getenv("FREE_BONUS_CAMP", "fb1")                    # aksiya kaliti: bir xil kalit bilan ikki marta berilmaydi
BONUS_N = int(os.getenv("FREE_BONUS_N", "1") or 1)
WAVE = int(os.getenv("FB_WAVE", "120") or 120)                # bir sikldagi eng ko'p xabar
CYCLE = int(os.getenv("FB_CYCLE_SEC", "420") or 420)
BLOCK_STOP = float(os.getenv("FB_BLOCK_STOP", "3.0") or 3.0)  # % — oshsa, avtomatik to'xtaydi
MIN_SAMPLE = int(os.getenv("FB_MIN_SAMPLE", "40") or 40)
SLEEP = 0.06
UPSELL_EVERY_H = int(os.getenv("UPSELL_EVERY_H", "24") or 24)
_C = {"send": None, "mark_block": None, "is_banned": None, "admin": 0, "db": None, "pg": None, "mx": None}
_lock = threading.Lock()


def configure(send, mark_block, is_banned, admin_id, get_db, mx, pg):
    _C.update(send=send, mark_block=mark_block, is_banned=is_banned, admin=admin_id, db=get_db, mx=mx, pg=pg)


def _get(k, d="0"):
    with _C["db"]() as c:
        r = c.execute("SELECT v FROM fb_kv WHERE k=?", (k,)).fetchone()
    return r[0] if r else d


def _set(k, v):
    with _C["db"]() as c:
        c.execute("INSERT OR REPLACE INTO fb_kv(k,v) VALUES(?,?)", (k, str(v))); c.commit()


def init():
    with _C["db"]() as c:
        c.execute("CREATE TABLE IF NOT EXISTS fb_push(user_id INTEGER PRIMARY KEY, sent_at TEXT, status TEXT)")
        c.execute("CREATE TABLE IF NOT EXISTS fb_kv(k TEXT PRIMARY KEY, v TEXT)")
        c.execute("CREATE TABLE IF NOT EXISTS guide_file(id INTEGER PRIMARY KEY CHECK(id=1), file_id TEXT NOT NULL, name TEXT, at TEXT)")
        c.execute("CREATE TABLE IF NOT EXISTS guide_sent(user_id INTEGER PRIMARY KEY, at TEXT NOT NULL)")
        c.execute("CREATE TABLE IF NOT EXISTS upsell_log(user_id INTEGER PRIMARY KEY, at TEXT NOT NULL)")
        c.commit()


def _now(): return datetime.now(timezone.utc)
def _iso(): return _now().isoformat(timespec="seconds")
def fmt(n): return f"{int(n):,}".replace(",", " ")


# ------------------------------------------------------------------ 1) to'lovga undovchi rasm-xabar
def upsell_due(uid):
    """Bir foydalanuvchiga UPSELL_EVERY_H soatda ko'pi bilan 1 marta."""
    with _C["db"]() as c:
        r = c.execute("SELECT at FROM upsell_log WHERE user_id=?", (int(uid),)).fetchone()
    if not r: return True
    try: return (_now() - datetime.fromisoformat(r[0])).total_seconds() >= UPSELL_EVERY_H * 3600
    except Exception: return True


def upsell_mark(uid):
    with _C["db"]() as c:
        c.execute("INSERT OR REPLACE INTO upsell_log(user_id,at) VALUES(?,?)", (int(uid), _iso())); c.commit()


# ------------------------------------------------------------------ esse bo'yicha ekspert qo'llanmasi (to'lovdan keyin avtomatik)
GUIDE_CAPTION = ("🎁 <b>BONUS: esse bo‘yicha ekspert qo‘llanmasi</b>\n\n"
                 "Esseni yozishdan oldin o‘qib chiqing — keyingi tekshiruvda ball o‘sishini ko‘rasiz.\n\n"
                 "🔒 Fayl faqat shaxsiy foydalanish uchun.")


def guide_set(file_id, name=""):
    with _C["db"]() as c:
        c.execute("INSERT OR REPLACE INTO guide_file(id,file_id,name,at) VALUES(1,?,?,?)", (str(file_id), str(name or "")[:120], _iso())); c.commit()


def guide_get():
    """(file_id, name) yoki None."""
    with _C["db"]() as c:
        r = c.execute("SELECT file_id, name FROM guide_file WHERE id=1").fetchone()
    return (r[0], r[1]) if r else None


def guide_clear():
    with _C["db"]() as c: c.execute("DELETE FROM guide_file"); c.commit()


def guide_was_sent(uid):
    with _C["db"]() as c: return c.execute("SELECT 1 FROM guide_sent WHERE user_id=?", (int(uid),)).fetchone() is not None


def guide_mark(uid):
    with _C["db"]() as c: c.execute("INSERT OR REPLACE INTO guide_sent(user_id,at) VALUES(?,?)", (int(uid), _iso())); c.commit()


def guide_status():
    g = guide_get()
    with _C["db"]() as c: n = c.execute("SELECT COUNT(*) FROM guide_sent").fetchone()[0]
    return (f"📎 Qo‘llanma: {'✅ ' + (g[1] or 'fayl') if g else '❌ yuklanmagan'}\nYuborilgan foydalanuvchilar: {n} ta\n\n"
            "Yuklash: PDF ni botga yuboring va izohiga /qollanma yozing (yoki faylga reply qilib /qollanma).\n"
            "/qollanma test — o‘zingizga yuborib ko‘rish\n/qollanma yubor <user_id> — qo‘lda yuborish\n/qollanma ochir — olib tashlash")


def upsell_caption(price, old=0, disc=0, offer="", auto_guide=False):
    p = f"<b>{fmt(price)} so‘m</b>" + (f"  <s>{fmt(old)}</s>  (−{disc}%)" if disc and old > price else "")
    return ("🎯 <b>Yana bitta esse — yana bir pog‘ona yuqoriga!</b>\n\n"
            "Yana 1 ta esseni tekshirtiring va <b>esse bo‘yicha ekspert qo‘llanmasiga</b> ega bo‘ling.\n\n"
            "✅ Tuzatilgan esseni qayta tekshirish: AI natijani oldingisi bilan taqqoslab, ball o‘sishini ko‘rsatadi.\n"
            "♾ Sotib olingan tekshiruvlar muddatsiz saqlanadi.\n"
            + ("📎 To‘lov tasdiqlangach qo‘llanma shu chatga avtomatik yuboriladi.\n" if auto_guide else "") + "\n"
            f"💳 1 ta esse — {p}\n" + (offer or "") + "\n👇 Pastdagi tugma orqali to‘lov qiling.")


_card_cache = {}


def make_upsell_card(price, old=0, disc=0):
    """1080x1350 (4:5) rasm: Telegram'da ochiq-oydin ko'rinadi. JPEG baytlarini qaytaradi."""
    key = (int(price), int(old or 0), int(disc or 0))
    if key in _card_cache: return _card_cache[key]
    from PIL import Image, ImageDraw
    W, H = rc.W, rc.H; F = rc.F
    img = Image.new("RGB", (W, H)); px = ImageDraw.Draw(img)
    top, bot = (5, 36, 28), (14, 92, 67)
    for y in range(H):
        t = y / (H - 1); px.line([(0, y), (W, y)], fill=tuple(int(top[i] + (bot[i] - top[i]) * t) for i in range(3)))
    ov = Image.new("RGBA", (W, H), (0, 0, 0, 0)); o = ImageDraw.Draw(ov)
    o.ellipse((-220, -240, 520, 500), fill=(255, 255, 255, 14)); o.ellipse((620, 820, 1320, 1520), fill=(244, 183, 0, 26)); o.ellipse((760, -160, 1260, 340), fill=(255, 255, 255, 10))
    img = Image.alpha_composite(img.convert("RGBA"), ov).convert("RGB"); d = ImageDraw.Draw(img)
    GOLD, CREAM, INK = (244, 183, 0), (255, 248, 226), (8, 40, 30)
    # tepa yorlig'i
    tag = "ESSE  •  EKSPERT QO‘LLANMA"; tw = d.textlength(tag, font=F(26, "b"))
    d.rounded_rectangle(((W - tw) / 2 - 34, 62, (W + tw) / 2 + 34, 122), radius=30, fill=GOLD)
    d.text((W / 2, 92), tag, font=F(26, "b"), fill=INK, anchor="mm")
    # sarlavha
    d.text((W / 2, 230), "Yana bitta esse —", font=F(84, "b"), fill=CREAM, anchor="mm")
    d.text((W / 2, 330), "yana bir pog‘ona", font=F(70, "b"), fill=GOLD, anchor="mm")
    d.text((W / 2, 410), "yuqoriga!", font=F(70, "b"), fill=GOLD, anchor="mm")
    # o'sish zinapoyasi (3 ustun) + strelka
    base = 835; xs = [150, 400, 650]; hs = [100, 185, 275]; labs = ["1-natija", "Tuzatish", "Ball o‘sishi"]
    for x, h, lb in zip(xs, hs, labs):
        d.rounded_rectangle((x, base - h, x + 230, base), radius=22, fill=(255, 255, 255) if lb != "Ball o‘sishi" else GOLD)
        d.text((x + 115, base - h / 2), lb, font=F(27, "b"), fill=INK, anchor="mm")
    d.line([(230, base - 140), (500, base - 235), (770, base - 330)], fill=CREAM, width=9)
    d.polygon([(805, base - 345), (728, base - 352), (778, base - 290)], fill=CREAM)
    # qo'llanma "kitobi"
    bx, by = 90, 872
    d.rounded_rectangle((bx, by, W - 90, by + 215), radius=34, fill=CREAM)
    d.rounded_rectangle((bx + 28, by + 24, bx + 28 + 130, by + 191), radius=14, fill=(14, 92, 67))
    d.rectangle((bx + 28, by + 24, bx + 44, by + 191), fill=GOLD)
    d.text((bx + 28 + 76, by + 92), "ESSE", font=F(30, "b"), fill=CREAM, anchor="mm"); d.text((bx + 28 + 76, by + 128), "QO‘LLANMA", font=F(17, "b"), fill=GOLD, anchor="mm")
    d.text((bx + 195, by + 56), "BONUS", font=F(24, "b"), fill=(14, 92, 67), anchor="lm")
    for i, ln in enumerate(rc.wrap(d, "Esse bo‘yicha ekspert qo‘llanmasiga ega bo‘ling", F(34, "b"), W - 180 - 195 - 40, 3)):
        d.text((bx + 195, by + 100 + i * 42), ln, font=F(34, "b"), fill=INK, anchor="lm")
    # narx
    py = 1115
    d.rounded_rectangle((90, py, W - 90, py + 110), radius=55, fill=GOLD)
    label = f"1 ta esse — {fmt(price)} so‘m"
    d.text((W / 2, py + 55), label, font=F(48, "b"), fill=INK, anchor="mm")
    has_d = bool(disc and old and old > price)
    if has_d:
        d.text((W / 2, py + 142), f"Oddiy narx {fmt(old)} so‘m  •  −{disc}% chegirma", font=F(28, "m"), fill=CREAM, anchor="mm")
    d.text((W / 2, 1312 if has_d else 1262), "Pastdagi tugma orqali to‘lov qiling", font=F(28), fill=(210, 232, 222), anchor="mm")
    buf = io.BytesIO(); img.save(buf, "JPEG", quality=90, optimize=True); data = buf.getvalue()
    if len(_card_cache) > 12: _card_cache.clear()
    _card_cache[key] = data
    return data


# ------------------------------------------------------------------ 2) aksiya: hammaga +1 bepul esse
ANNOUNCE_TEXT = ("🎁 <b>Sizga yana 1 ta BEPUL esse tekshiruvi ochildi!</b>\n\n"
                 "Esseni yuboring — ball, barcha xatolar va ularning izohini to‘liq olasiz.\n\n"
                 "✍️ Boshlash uchun pastdagi tugmani bosing.")


def announce_markup():
    return {"inline_keyboard": [[{"text": "✍️ Esseni tekshirtirish", "callback_data": "fb_go"}], [{"text": "🔕 Bunday xabar kerak emas", "callback_data": "rem_off"}]]}


def _all_ids():
    with _C["db"]() as c:
        rows = c.execute("SELECT user_id FROM (SELECT user_id FROM users UNION SELECT user_id FROM mini_users)").fetchall()
    ids = [int(r[0]) for r in rows]
    return [u for u in ids if u < 7_000_000_000_000 and not (_C["is_banned"] and _C["is_banned"](u))]   # 7e12+ — APK dagi mustaqil hisoblar (Telegram chati yo'q)


def grant_all():
    """Hammaga BIR MARTA +BONUS_N. Yangi berilganlar soni."""
    return _C["mx"].bonus_grant_many(_all_ids(), CAMP, BONUS_N)


def _counts():
    with _C["db"]() as c:
        r = c.execute("SELECT COUNT(*), SUM(status='ok'), SUM(status='blocked') FROM fb_push").fetchone()
        g = c.execute("SELECT COUNT(*) FROM essay_bonus_log WHERE camp=?", (CAMP,)).fetchone()[0]
    return int(r[0] or 0), int(r[1] or 0), int(r[2] or 0), int(g or 0)


def _notify_admin(text):
    try:
        if _C["admin"] and _C["send"]: _C["send"]("sendMessage", {"chat_id": _C["admin"], "text": text})
    except Exception: log.exception("fb notify_admin")


def _check_stop():
    att, _ok, bl, _g = _counts()
    if att >= MIN_SAMPLE and bl * 100.0 / att > BLOCK_STOP and _get("fb_on", "0") == "1":
        _set("fb_on", "0")
        _notify_admin(f"⚠️ Bonus xabarini yuborish AVTOMATIK TO‘XTADI: bloklash {bl * 100.0 / att:.1f}% (chegara {BLOCK_STOP}%). Holat: /yana_bepul holat")
        return True
    return False


def run_wave():
    if _get("fb_on", "0") != "1": return 0
    pg = _C["pg"]
    try:
        if pg is not None and not pg.in_window(): return 0
    except Exception: pass
    with _lock:
        with _C["db"]() as c:
            done = {int(r[0]) for r in c.execute("SELECT user_id FROM fb_push").fetchall()}
            granted = {int(r[0]) for r in c.execute("SELECT user_id FROM essay_bonus_log WHERE camp=?", (CAMP,)).fetchall()}
            left = {int(r[0]) for r in c.execute("SELECT user_id FROM essay_bonus WHERE n>0").fetchall()}
            optout = {int(r[0]) for r in c.execute("SELECT user_id FROM reminders WHERE optout=1").fetchall()}   # blokladi / «xabar kerak emas» degan
        cand = [u for u in _all_ids() if u in granted and u in left and u not in done and u not in optout]   # bonusi hali ishlatilmaganlargagina
        ids = (pg.allow_many(cand, "free_bonus", need_active=False) if pg is not None else cand)[:WAVE]
        sent = 0
        for uid in ids:
            if _get("fb_on", "0") != "1": break
            ok, code = _C["send"]("sendMessage", {"chat_id": uid, "text": ANNOUNCE_TEXT, "parse_mode": "HTML", "disable_notification": True, "reply_markup": announce_markup()})
            st = "ok" if ok else ("blocked" if code in (400, 403) else "err")
            with _C["db"]() as c:
                c.execute("INSERT OR REPLACE INTO fb_push(user_id,sent_at,status) VALUES(?,?,?)", (uid, _iso(), st)); c.commit()
            if ok:
                sent += 1
                try:
                    if pg is not None: pg.record(uid, "free_bonus")
                except Exception: pass
            elif st == "blocked":
                try: _C["mark_block"](uid)
                except Exception: pass
            if (sent + 1) % 10 == 0 or st != "ok":
                if _check_stop(): break
            time.sleep(SLEEP)
        _check_stop()
        return sent


def _loop():
    while True:
        try: run_wave()
        except Exception: log.exception("fb wave")
        time.sleep(CYCLE)


def start_thread():
    threading.Thread(target=_loop, daemon=True, name="fb_rollout").start()


def status_text():
    att, ok_n, bl, g = _counts()
    on = _get("fb_on", "0") == "1"
    return (f"🎁 Bonus «{CAMP}» (+{BONUS_N} bepul esse)\nBonus berilgan: {g} ta foydalanuvchi\n"
            f"Xabar: {'🟢 yuborilmoqda' if on else '⏸ to‘xtatilgan'} • urinish {att}, yetgan {ok_n}, bloklagan {bl}")


def admin(args):
    a = (args[0].lower() if args else "")
    if a == "ber":
        n = grant_all(); _set("fb_on", "1")
        return (f"✅ {n} ta foydalanuvchiga +{BONUS_N} bepul esse tekshiruvi berildi (qayta bersangiz takrorlanmaydi).\n"
                f"📨 Xabar bosqichma-bosqich yuboriladi (push_guard oynasida, har {CYCLE // 60} daqiqada ~{WAVE} tadan; bloklash {BLOCK_STOP}% dan oshsa o‘zi to‘xtaydi).\n\n" + status_text())
    if a == "toxta":
        _set("fb_on", "0"); return "⏸ Bonus xabari to‘xtatildi (bonuslar saqlanadi).\n\n" + status_text()
    if a == "davom":
        _set("fb_on", "1"); return "▶️ Bonus xabari davom ettirildi.\n\n" + status_text()
    if a == "holat": return status_text()
    return (f"🎁 HAMMAGA +{BONUS_N} BEPUL ESSE (bir martalik)\n\nHozir bonus olgan: {_counts()[3]} ta. Foydalanuvchilar: {len(_all_ids())} ta.\n\n"
            "/yana_bepul ber — hammaga bonus berish + xabarni yuborishni boshlash\n/yana_bepul holat — holat\n/yana_bepul toxta | davom — xabarni to‘xtatish / davom ettirish\n\n"
            "Bonus oddiy bepul tekshiruv tugagach ishlatiladi; ikkalasi ham tugagach to‘lov takliflari chiqadi.")
