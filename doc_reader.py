# -*- coding: utf-8 -*-
"""v142 — ilova ichida PDF o'qish (Mutolaa kabi). Fayl Telegram omboridan (file_id) olinadi, serverda SAHIFA-RASMLARGA aylantiriladi
va ilovaga faqat rasm sifatida beriladi: foydalanuvchi PDF faylning o'zini olmaydi (saqlab, uzatib bo'lmaydi).
• Kirish huquqini bot-1-1.py tekshiradi, bu yerda — qisqa muddatli imzolangan «doc token» (foydalanuvchiga bog'langan).
• Disk keshi (vaqtinchalik papka): PDF + sahifa rasmlari, MAX_CACHE dan oshsa eng eskilari o'chadi. Render qayta ishga tushsa kesh tozalanadi — muammo emas.
• PyMuPDF (requirements.txt da allaqachon bor) yoki pypdfium2 + Pillow kerak. Hech biri bo'lmasa available() False — bot eski usulda (botga yuborish) davom etadi."""
import re, base64, collections, hashlib, hmac, json, os, queue, tempfile, threading, time, urllib.request

CACHE_DIR = os.path.join(tempfile.gettempdir(), "docr")
MAX_CACHE = int(os.getenv("DOCR_CACHE_MB", "400") or 400) * 1024 * 1024
MAX_PDF = 45 * 1024 * 1024
PAGE_W = int(os.getenv("DOCR_PAGE_W", "1000") or 1000)      # sahifa rasmining eni (piksel)
JPEG_Q = int(os.getenv("DOCR_JPEG_Q", "72") or 72)
TOKEN_TTL = 6 * 3600
_LOCK = threading.Lock()           # pypdfium2 oqim-xavfsiz emas
_DL_LOCK = threading.Lock()
_pdfium = None
_DOCS = collections.OrderedDict()   # ochiq hujjatlar (har sahifada qayta ochmaslik uchun) — eng ko'pi 2 ta
_Q = queue.Queue(); _PENDING = set(); _WORKER = []
_RENDERS = [0]


def _backends():
    """Mavjud PDF dvigatellari (tartib: PyMuPDF — Render'da allaqachon bor, so'ng pypdfium2)."""
    global _pdfium
    if _pdfium is not None: return _pdfium
    found = []
    try:
        from PIL import Image  # noqa
    except Exception:
        _pdfium = []; return _pdfium
    try:
        import fitz  # PyMuPDF
        found.append(("fitz", fitz))
    except Exception:
        try:
            import pymupdf as fitz
            found.append(("fitz", fitz))
        except Exception:
            pass
    try:
        import pypdfium2 as m
        found.append(("pdfium", m))
    except Exception:
        pass
    _pdfium = found
    return _pdfium


def available():
    return bool(_backends())


# ---------------------------------------------------------------- token
def _key(secret): return hashlib.sha256(("docr|" + str(secret)).encode()).digest()


def make_token(secret, uid, file_id, title=""):
    p = {"u": int(uid), "f": str(file_id), "t": str(title)[:80], "e": int(time.time()) + TOKEN_TTL}
    raw = base64.urlsafe_b64encode(json.dumps(p, ensure_ascii=False, separators=(",", ":")).encode()).decode().rstrip("=")
    sig = hmac.new(_key(secret), raw.encode(), hashlib.sha256).hexdigest()[:32]
    return raw + "." + sig


def read_token(secret, token, uid):
    """-> {'f': file_id, 't': title} yoki None (imzo noto'g'ri / muddat tugagan / boshqa foydalanuvchi)."""
    try:
        raw, sig = str(token).rsplit(".", 1)
        if not hmac.compare_digest(sig, hmac.new(_key(secret), raw.encode(), hashlib.sha256).hexdigest()[:32]): return None
        p = json.loads(base64.urlsafe_b64decode(raw + "=" * (-len(raw) % 4)).decode())
        if int(p["e"]) < time.time() or int(p["u"]) != int(uid): return None
        return {"f": p["f"], "t": p.get("t", "")}
    except Exception:
        return None


# ---------------------------------------------------------------- kesh
def _h(file_id): return hashlib.sha1(str(file_id).encode()).hexdigest()
def _pdf_path(file_id): return os.path.join(CACHE_DIR, _h(file_id) + ".pdf")
def _img_path(file_id, n, w): return os.path.join(CACHE_DIR, "%s_%d_%d.jpg" % (_h(file_id), n, w))


def _prune():
    try:
        files = [(os.path.getatime(os.path.join(CACHE_DIR, x)), os.path.getsize(os.path.join(CACHE_DIR, x)), os.path.join(CACHE_DIR, x)) for x in os.listdir(CACHE_DIR)]
        total = sum(s for _, s, _ in files)
        for _, s, p in sorted(files):
            if total <= MAX_CACHE * 0.8: break
            try: os.remove(p); total -= s
            except Exception: pass
    except Exception:
        pass


def fetch_pdf(file_id, bot_token):
    """Telegram'dan faylni oladi (kesh bor bo'lsa — keshdan). -> yo'l. Xatoda RuntimeError(foydalanuvchiga ko'rsatiladigan matn)."""
    if str(file_id).startswith("local:"):   # v233: serverdagi tayyor PDF (esse_pdf/<nom>.pdf) — Telegramdan olinmaydi
        _nm = re.sub(r"[^a-z0-9_]", "", str(file_id)[6:].lower())
        _bd = os.path.dirname(os.path.abspath(__file__))
        _lp = next((p for p in (os.path.join(_bd, "esse_pdf", _nm + ".pdf"), os.path.join(_bd, _nm + ".pdf")) if _nm and os.path.isfile(p)), None)   # esse_pdf/ papkasi yoki repo ildizi
        if not _lp: raise RuntimeError("Qo‘llanma fayli serverda topilmadi.")
        return _lp
    os.makedirs(CACHE_DIR, exist_ok=True)
    pth = _pdf_path(file_id)
    if os.path.exists(pth) and os.path.getsize(pth) > 100:
        try: os.utime(pth, None)
        except Exception: pass
        return pth
    with _DL_LOCK:
        if os.path.exists(pth) and os.path.getsize(pth) > 100: return pth
        try:
            req = urllib.request.Request("https://api.telegram.org/bot%s/getFile" % bot_token, data=json.dumps({"file_id": file_id}).encode(), headers={"Content-Type": "application/json"})
            with urllib.request.urlopen(req, timeout=20) as r: j = json.loads(r.read().decode())
        except Exception as e:
            msg = ""
            try: msg = e.read().decode()[:200]
            except Exception: pass
            if "too big" in msg.lower(): raise RuntimeError("Fayl juda katta (20 MB dan oshiq). Admin faylni kichraytirishi kerak.")
            raise RuntimeError("Faylni olib bo‘lmadi. Birozdan keyin urinib ko‘ring.")
        if not j.get("ok") or not (j.get("result") or {}).get("file_path"): raise RuntimeError("Fayl topilmadi.")
        size = int((j["result"] or {}).get("file_size") or 0)
        if size > MAX_PDF: raise RuntimeError("Fayl juda katta.")
        tmp = pth + ".part%d" % os.getpid()
        try:
            with urllib.request.urlopen("https://api.telegram.org/file/bot%s/%s" % (bot_token, j["result"]["file_path"]), timeout=60) as r, open(tmp, "wb") as f:
                n = 0
                while True:
                    b = r.read(1 << 16)
                    if not b: break
                    n += len(b)
                    if n > MAX_PDF: raise RuntimeError("Fayl juda katta.")
                    f.write(b)
            os.replace(tmp, pth)
        except RuntimeError:
            try: os.remove(tmp)
            except Exception: pass
            raise
        except Exception:
            try: os.remove(tmp)
            except Exception: pass
            raise RuntimeError("Faylni yuklab bo‘lmadi. Birozdan keyin urinib ko‘ring.")
    _prune()
    return pth


def _get_doc(name, m, path):
    """Ochiq hujjat keshi (LOCK ichida chaqiriladi). Katta PDF ni har sahifada qayta o'qish — sekinlikning asosiy sababi edi."""
    key = (name, path)
    d = _DOCS.get(key)
    if d is not None:
        _DOCS.move_to_end(key); return d
    d = m.open(path) if name == "fitz" else m.PdfDocument(path)
    _DOCS[key] = d
    while len(_DOCS) > 2:
        _, old = _DOCS.popitem(last=False)
        try: old.close()
        except Exception: pass
    return d


def page_count(path):
    if not available(): raise RuntimeError("PDF o‘quvchi serverda o‘rnatilmagan.")
    for name, m in _backends():
        try:
            with _LOCK:
                d = _get_doc(name, m, path)
                return int(d.page_count) if name == "fitz" else len(d)
        except Exception:
            continue
    raise RuntimeError("Bu fayl PDF emas yoki buzilgan.")


def _render_with(name, m, path, n, w):
    from PIL import Image
    doc = _get_doc(name, m, path)
    if name == "fitz":
        if n < 0 or n >= doc.page_count: raise IndexError("oob")
        page = doc.load_page(n)
        z = w / float(page.rect.width or 595)
        pix = page.get_pixmap(matrix=m.Matrix(z, z), alpha=False)
        return Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
    if n < 0 or n >= len(doc): raise IndexError("oob")
    page = doc[n]
    try:
        pw = float(page.get_width() or 595)
        return page.render(scale=w / pw).to_pil().convert("RGB")
    finally:
        page.close()


def render_page(file_id, path, n, width=None):
    """n: 0-dan. -> JPEG baytlari (keshlanadi)."""
    w = max(480, min(int(width or PAGE_W), 1600)); ip = _img_path(file_id, n, w)
    if os.path.exists(ip):
        try: os.utime(ip, None)
        except Exception: pass
        with open(ip, "rb") as f: return f.read()
    if not available(): raise RuntimeError("PDF o‘quvchi serverda o‘rnatilmagan.")
    import io
    img = None; oob = False
    for name, m in _backends():
        try:
            with _LOCK: img = _render_with(name, m, path, n, w)
            break
        except IndexError:
            oob = True; break
        except Exception:
            continue
    if oob: raise RuntimeError("Sahifa topilmadi.")
    if img is None: raise RuntimeError("Sahifani ochib bo‘lmadi.")
    buf = io.BytesIO(); img.save(buf, "JPEG", quality=JPEG_Q); data = buf.getvalue()   # optimize=True ni olib tashladik — sekinlashtirardi
    try:
        os.makedirs(CACHE_DIR, exist_ok=True)
        tmp = ip + ".part%d" % os.getpid()
        with open(tmp, "wb") as f: f.write(data)
        os.replace(tmp, ip)
    except Exception:
        pass
    _RENDERS[0] += 1
    if _RENDERS[0] % 60 == 0: _prune()
    return data


# ---------------------------------------------------------------- oldindan tayyorlash (fon oqimi)
def _worker():
    while True:
        fid, path, n, w = _Q.get()
        try:
            if os.path.exists(path): render_page(fid, path, n, w)
        except Exception:
            pass
        finally:
            _PENDING.discard((fid, n, w))


def prefetch(file_id, path, pages, width=None):
    """Keyingi sahifalarni fonda tayyorlab qo'yadi — o'quvchi varaqlaganda ular tayyor turadi."""
    if not available(): return
    w = max(480, min(int(width or PAGE_W), 1600))
    if not _WORKER:
        t = threading.Thread(target=_worker, daemon=True); t.start(); _WORKER.append(t)
    for n in pages:
        k = (file_id, n, w)
        if k in _PENDING or os.path.exists(_img_path(file_id, n, w)): continue
        _PENDING.add(k); _Q.put((file_id, path, n, w))
