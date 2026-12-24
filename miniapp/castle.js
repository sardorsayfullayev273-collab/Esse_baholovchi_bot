/* v186: Qal'a himoyasi — savolga to'g'ri javob = o'q otiladi, xato = dushman yaqinlashadi.
   Savol manbasi: avval mashq_bank.json (admin tayyorlagan), bo'lmasa mavjud banklar. */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); };
  function E(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  var LS = {
    g: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    s: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  var CATN = { asar: 'Badiiy asarlar', imlo: 'Imlo', soz: 'So‘z yasalishi', morf: 'Morfologiya', sint: 'Sintaksis', punk: 'Punktuatsiya', leks: 'Leksikologiya', usl: 'Uslubiyat', nazar: 'Mumtoz adabiyot', tarix: 'Badiiy asarlar', matn: 'Matn bilan ishlash' };
  var FALLBACK = ['imlo_bank.json', 'ms_bank.json', 'dtm19_imlo.json', 'dtm19_morf.json', 'dtm19_sint.json', 'dtm19_punk.json', 'dtm19_leks.json', 'dtm19_soz.json', 'dtm19_usl.json'];   // mumtoz va badiiy asar savollari serverdan
  var LEVELS = 10, MAXHEART = 5, QTIME = 25;
  var POOL = null, POOLP = null, SRC = '';

  /* ------------------------------------------------ savollar */
  function norm(x, defc) {
    var q = x.q || x.text || x.question, o = x.o || x.options || x.variants, a = x.a != null ? x.a : (x.answer != null ? x.answer : x.correct);
    if (typeof a === 'string' && /^[A-Da-d]$/.test(a)) a = 'abcd'.indexOf(a.toLowerCase());
    if (typeof q !== 'string' || !Array.isArray(o) || o.length < 2 || o.length > 6) return null;
    a = parseInt(a, 10); if (!(a >= 0 && a < o.length)) return null;
    o = o.map(function (t) { return String(t); });
    if (q.length > 420 || o.some(function (t) { return t.length > 160 || !t.trim(); })) return null;
    return { q: q.trim(), o: o, a: a, e: String(x.e || x.izoh || x.explain || '').trim(), c: String(x.c || x.cat || defc || 'aralash'), d: x.d || 2 };
  }
  function offJ(f, v) {   /* v197: offlayn nusxa — internet bo'lmasa oxirgi yuklangan nusxa ishlatiladi */
    var k = 'ofl:' + f;
    return fetch(f + '?v=' + v).then(function (r) { if (!r.ok) throw new Error(f); return r.text(); })
      .then(function (t) { var j = JSON.parse(t); try { localStorage.setItem(k, t); } catch (e) {} return j; })
      .catch(function (e) { var t = null; try { t = localStorage.getItem(k); } catch (x) {} if (t) { try { return JSON.parse(t); } catch (y) {} } throw e; });
  }
  function getJ(f) { return offJ(f, 229); }
  function loadPool() {
    if (POOL) return Promise.resolve(POOL);
    if (POOLP) return POOLP;
    POOLP = Promise.all([getJ('mashq_bank.json'), getJ('ms_bank.json').catch(function () { return []; })]).then(function (rr) {
      var d = rr[0], arr = Array.isArray(d) ? d : (d.questions || d.items || []);
      arr = arr.concat(Array.isArray(rr[1]) ? rr[1] : []);
      var out = arr.map(function (x) { return norm(x); }).filter(Boolean).filter(function (q) { return q.c !== 'nazar' && q.c !== 'tarix'; });
      if (out.length < 20) throw new Error('kam');
      SRC = 'mashq_bank'; return out;
    }).catch(function () {
      return Promise.all(FALLBACK.map(function (f) { return getJ(f).catch(function () { return []; }); })).then(function (all) {
        var out = []; all.forEach(function (arr) { (arr || []).forEach(function (x) { if (x.t && x.t !== 'mc') return; var n = norm(x); if (n && n.o.length === 4 && n.c !== 'nazar' && n.c !== 'tarix') out.push(n); }); });
        SRC = 'fallback'; return out;
      });
    }).then(function (p) { POOL = p; return p; });
    return POOLP;
  }
  var PREM = null, FREE_LV = 99;
  function api(path, body) {
    if (typeof window.apiFetch !== 'function' || typeof window.apiUrl !== 'function') return Promise.resolve({ ok: false, _s: 0, _none: true });
    return window.apiFetch(window.apiUrl('/api/ax/mt/' + path), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.json().then(function (j) { j._s = r.status; return j; }); })
      .catch(function () { return { ok: false, _s: 0, error: 'Internetga ulanib bo‘lmadi.' }; });
  }
  function srvQ(x) {
    var o = (x.o || []).map(String), a = parseInt(x.a, 10);
    if (!x.q || o.length < 2 || !(a >= 0 && a < o.length)) return null;
    return { q: String(x.q), m: String(x.m || ''), o: o, a: a, e: String(x.e || ''), c: x.c || 'nazar', d: 2 };
  }
  function hardOf(q) { return String(q.q || '').length + 1.6 * String(q.m || '').length + 0.35 * (q.o || []).reduce(function (t, x) { return t + String(x).length; }, 0); }
  /* 1-bosqich — eng oson (qisqa, matnsiz) savollar; bosqich oshgani sari qiyinlashadi */
  function byLevel(c, lv, maxlv) {
    c = c.slice(); if (c.length < 12) return shuffle(c);
    c.sort(function (a, b) { return hardOf(a) - hardOf(b); });
    var n = c.length, f = Math.max(0, Math.min(1, (lv - 1) / ((maxlv || 10) - 1))), w = Math.max(10, Math.floor(n * 0.45)), st = Math.floor((n - w) * f);
    return shuffle(c.slice(st, st + w));
  }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* ------------------------------------------------ DOM */
  var root, cv, cx, W = 0, H = 0, DPR = 1, BG = null, FG = null, built = false;
  function build() {
    if (built) return; built = true;
    var st = document.createElement('style');
    st.textContent = '.csBk{background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.22);color:#fff;border-radius:12px;height:36px;padding:0 13px;font-size:14px;font-weight:700;cursor:pointer;font-family:inherit;margin-bottom:12px}';
    document.head.appendChild(st);
    root = document.createElement('div'); root.id = 'csRoot';
    root.innerHTML =
      '<div class="csTop"><button type="button" id="csX">✕</button><div class="csTt" id="csTt">Qal‘a himoyasi<small id="csSub"></small></div>' + (window.MS ? window.MS.btnHtml() : '') + '<div class="csHearts" id="csHe"></div></div>' +
      '<div class="csField" id="csField"><canvas id="csCv"></canvas><div class="csHud"><div id="csH1">⚔ 0</div><div id="csH2">🔥 0</div></div><div class="csBanner" id="csBn"></div></div>' +
      '<div class="csPanel" id="csPn"></div>' +
      '<div class="csScr" id="csMenu"></div><div class="csScr" id="csRes"></div>';
    document.body.appendChild(root);
    cv = $('csCv'); cx = cv.getContext('2d');
    $('csX').onclick = function () { stopGame(); showMenu(); };
    window.addEventListener('resize', function () { if (root.classList.contains('on')) { fit(); } });
    try { var rt = 0; new ResizeObserver(function () { clearTimeout(rt); rt = setTimeout(function () { if (root.classList.contains('on') && $('csField').offsetHeight > 50) fit(); }, 80); }).observe($('csField')); } catch (e) {}
  }
  function fit() {
    var f = $('csField'); if (!f) return;
    var r = f.getBoundingClientRect(); if (r.width < 50 || r.height < 50) return;
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = Math.round(r.width); H = Math.round(r.height);
    cv.width = W * DPR; cv.height = H * DPR;
    geom(); BG = mkBG(); FG = mkFG();
  }

  /* ------------------------------------------------ rasm: fon va qal'a */
  function off() { var c = document.createElement('canvas'); c.width = W * DPR; c.height = H * DPR; var x = c.getContext('2d'); x.setTransform(DPR, 0, 0, DPR, 0, 0); return [c, x]; }
  /* tayyor rasmlar (fon, qal'a, jangchilar). Yuklanmasa — kod bilan chizilgan variant ishlatiladi */
  var IM = { bg: null, cas: null, en: [], ok: false }, IMP = null;
  function loadIm(src) { return new Promise(function (res) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { res(null); }; i.src = src + '?v=214'; }); }
  function loadImages() {
    if (IMP) return IMP;
    IMP = Promise.all([loadIm('img/qala_fon1.jpg'), loadIm('img/qala_devor.webp'), loadIm('img/qala_fon2.jpg'), loadIm('img/qala_fon.jpg')].concat([1, 2, 3, 4, 5].map(function (n) { return loadIm('img/qd' + n + '.webp'); }))).then(function (r) {
      IM.bg = r[0]; IM.cas = r[1]; IM.bgs = [r[0], r[2] || r[0], r[3] || r[0]]; IM.en = r.slice(4);
      IM.ok = !!(IM.bg && IM.cas && IM.en.every(Boolean));
    });
    return IMP;
  }
  var CAS = null;
  function geom() {
    CAS = null; if (!IM.ok) return;
    var cs = Math.min(W / IM.cas.width, (H * 0.4) / IM.cas.height), ch = IM.cas.height * cs, crop = 0.06;
    CAS = { cs: cs, w: IM.cas.width * cs, h: ch, x: (W - IM.cas.width * cs) / 2, y: H - ch * (1 - crop) };
  }
  function HZ() { return H * 0.30; }
  function WT() { return CAS ? CAS.y + CAS.h * 0.36 : H * 0.74; }
  /* fon mavzusi: 1-4 kunduzgi dala, 5-8 tungi o'rmon, 9-10 sharq shahri */
  var BGH = [0.455, 0.54, 0.456];
  function theme() { var lv = (G && G.lv) || 1; return lv <= 4 ? 0 : lv <= 8 ? 1 : 2; }
  function roadX(d, lane) { var spread = W * (0.03 + 0.2 * d); return W / 2 + lane * spread * 1.0; }
  function ey(d) { return HZ() + 6 + (WT() - HZ() - 2) * Math.pow(d, 1.25); }
  function es(d) { return 0.34 + 0.84 * d; }
  var STARS = null;
  function mkBG() {
    var o = off(), c = o[0], x = o[1], hz = HZ(), i;
    if (IM.ok) {
      var th0 = theme(), bim = (IM.bgs && IM.bgs[th0]) || IM.bg, iw = bim.width, ih = bim.height, hf = BGH[th0];
      var sc = Math.max(W / iw, (H - hz) / (ih * (1 - hf)), hz / (ih * hf));
      var dw = iw * sc, dh = ih * sc, oy = hz - hf * dh;
      x.drawImage(bim, (W - dw) / 2, oy, dw, dh);
      return c;
    }
    var g = x.createLinearGradient(0, 0, 0, hz + 10);
    g.addColorStop(0, '#030a24'); g.addColorStop(0.55, '#0e2260'); g.addColorStop(1, '#3a62b8');
    x.fillStyle = g; x.fillRect(0, 0, W, hz + 12);
    if (!STARS) { STARS = []; for (i = 0; i < 60; i++) STARS.push([Math.random(), Math.random() * 0.85, Math.random() * 1.4 + 0.3, Math.random()]); }
    STARS.forEach(function (s) { x.globalAlpha = 0.4 + s[3] * 0.6; x.fillStyle = '#fff'; x.beginPath(); x.arc(s[0] * W, s[1] * hz, s[2] * 0.8, 0, 7); x.fill(); });
    x.globalAlpha = 1;
    /* oy */
    var mx = W * 0.8, my = hz * 0.32, mr = Math.min(W, H) * 0.07;
    var rg = x.createRadialGradient(mx, my, mr * 0.5, mx, my, mr * 3.2); rg.addColorStop(0, 'rgba(255,225,140,.45)'); rg.addColorStop(1, 'rgba(255,225,140,0)');
    x.fillStyle = rg; x.fillRect(mx - mr * 3.4, my - mr * 3.4, mr * 6.8, mr * 6.8);
    x.fillStyle = '#ffe08a'; x.beginPath(); x.arc(mx, my, mr, 0, 7); x.fill();
    x.fillStyle = '#0c1e58'; x.beginPath(); x.arc(mx + mr * 0.42, my - mr * 0.12, mr * 0.88, 0, 7); x.fill();
    /* uzoq shahar silueti */
    x.fillStyle = '#0a1a4a';
    x.beginPath(); x.moveTo(0, hz + 2);
    var sk = [[0.04, 18, 0], [0.12, 34, 1], [0.2, 22, 0], [0.3, 40, 2], [0.4, 20, 0], [0.55, 26, 1], [0.66, 44, 2], [0.76, 20, 0], [0.88, 32, 1], [0.97, 18, 0]];
    sk.forEach(function (s) { var bx = s[0] * W, h = s[1] * (H / 700), w = 22; x.lineTo(bx - w, hz + 2); x.lineTo(bx - w, hz - h * 0.6); if (s[2] === 1) { x.quadraticCurveTo(bx, hz - h * 1.35, bx + w, hz - h * 0.6); } else if (s[2] === 2) { x.lineTo(bx - 3, hz - h * 0.6); x.lineTo(bx - 2, hz - h * 1.5); x.lineTo(bx + 2, hz - h * 1.5); x.lineTo(bx + 3, hz - h * 0.6); x.lineTo(bx + w, hz - h * 0.6); } else { x.lineTo(bx + w, hz - h * 0.6); } x.lineTo(bx + w, hz + 2); });
    x.lineTo(W, hz + 2); x.closePath(); x.fill();
    /* yer */
    var gg = x.createLinearGradient(0, hz, 0, H); gg.addColorStop(0, '#46365a'); gg.addColorStop(0.35, '#6b5640'); gg.addColorStop(1, '#4a3a28');
    x.fillStyle = gg; x.fillRect(0, hz, W, H - hz);
    /* qum tepaliklari */
    x.fillStyle = 'rgba(40,26,50,.55)'; x.beginPath(); x.moveTo(0, hz + 4); x.quadraticCurveTo(W * 0.25, hz - 8, W * 0.5, hz + 6); x.quadraticCurveTo(W * 0.78, hz - 6, W, hz + 5); x.lineTo(W, hz + 22); x.lineTo(0, hz + 22); x.fill();
    /* yo'l */
    var tw = W * 0.07, bw = W * 0.98;
    var rd = x.createLinearGradient(0, hz, 0, WT()); rd.addColorStop(0, '#7b6a58'); rd.addColorStop(1, '#a8916c');
    x.fillStyle = rd; x.beginPath(); x.moveTo(W / 2 - tw, hz + 4); x.lineTo(W / 2 + tw, hz + 4); x.lineTo(W / 2 + bw / 2, H); x.lineTo(W / 2 - bw / 2, H); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(30,18,10,.55)'; x.lineWidth = 2; x.beginPath(); x.moveTo(W / 2 - tw, hz + 4); x.lineTo(W / 2 - bw / 2, H); x.moveTo(W / 2 + tw, hz + 4); x.lineTo(W / 2 + bw / 2, H); x.stroke();
    /* yo'l toshlari */
    x.strokeStyle = 'rgba(40,28,18,.22)'; x.lineWidth = 1;
    for (i = 1; i < 9; i++) { var d = i / 9, yy = ey(d), hw = tw + (bw / 2 - tw) * ((yy - hz) / (H - hz)); x.beginPath(); x.moveTo(W / 2 - hw, yy); x.lineTo(W / 2 + hw, yy); x.stroke(); }
    /* mash'allar */
    [0.18, 0.5, 0.82].forEach(function (d) { var yy = ey(d), s = es(d), hw = tw + (bw / 2 - tw) * ((yy - hz) / (H - hz)); [-1, 1].forEach(function (sd) { var px = W / 2 + sd * (hw + 6 * s), ph = 34 * s; x.fillStyle = '#2b1d12'; x.fillRect(px - 1.5 * s, yy - ph, 3 * s, ph); var fg = x.createRadialGradient(px, yy - ph - 3 * s, 1, px, yy - ph - 3 * s, 16 * s); fg.addColorStop(0, 'rgba(255,200,80,.9)'); fg.addColorStop(1, 'rgba(255,140,0,0)'); x.fillStyle = fg; x.fillRect(px - 17 * s, yy - ph - 20 * s, 34 * s, 34 * s); }); });
    return c;
  }
  function brick(x, x0, y0, w, h, base) {
    var g = x.createLinearGradient(0, y0, 0, y0 + h); g.addColorStop(0, base[0]); g.addColorStop(1, base[1]);
    x.fillStyle = g; x.fillRect(x0, y0, w, h);
    x.strokeStyle = 'rgba(40,28,14,.35)'; x.lineWidth = 1;
    var bh = Math.max(9, H * 0.028), r = 0;
    for (var yy = y0; yy < y0 + h; yy += bh, r++) { x.beginPath(); x.moveTo(x0, yy); x.lineTo(x0 + w, yy); x.stroke(); for (var xx = x0 + (r % 2 ? bh * 0.9 : 0); xx < x0 + w; xx += bh * 1.8) { x.beginPath(); x.moveTo(xx, yy); x.lineTo(xx, Math.min(yy + bh, y0 + h)); x.stroke(); } }
  }
  function mkFG() {
    if (IM.ok && CAS) { var o2 = off(); o2[1].drawImage(IM.cas, CAS.x, CAS.y, CAS.w, CAS.h); return o2[0]; }
    var o = off(), c = o[0], x = o[1], wt = WT(), tw = W * 0.2, th = H * 0.2, gold = '#e3b341', stone = ['#b79f72', '#8a7653'];
    /* devor */
    brick(x, 0, wt, W, H - wt, stone);
    /* ustki tishlar */
    var mw = W / 15, mh = H * 0.032;
    for (var i = 0; i < 15; i++) { if (i % 2 === 0) { brick(x, i * mw, wt - mh, mw, mh, ['#c3ab7c', '#9a845d']); } }
    /* soya chizig'i */
    var sh = x.createLinearGradient(0, wt, 0, wt + 14); sh.addColorStop(0, 'rgba(0,0,0,.35)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = sh; x.fillRect(0, wt, W, 14);
    /* minoralar */
    [0, W - tw].forEach(function (tx, k) {
      var ty = wt - th;
      brick(x, tx, ty, tw, th + (H - wt), ['#c4ac7d', '#8f7a55']);
      x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(k ? tx : tx + tw - 5, ty, 5, H - ty);
      /* qalqon naqsh chizig'i */
      x.fillStyle = gold; x.fillRect(tx, ty + th * 0.18, tw, 3); x.fillRect(tx, ty + th * 0.18 + 8, tw, 1.5);
      /* deraza */
      var wx = tx + tw / 2, wy = ty + th * 0.42;
      x.fillStyle = '#0b1636'; x.beginPath(); x.moveTo(wx - tw * 0.11, wy + th * 0.22); x.lineTo(wx - tw * 0.11, wy); x.quadraticCurveTo(wx, wy - th * 0.22, wx + tw * 0.11, wy); x.lineTo(wx + tw * 0.11, wy + th * 0.22); x.fill();
      x.strokeStyle = gold; x.lineWidth = 2; x.stroke();
      x.fillStyle = 'rgba(255,190,70,.5)'; x.fillRect(wx - tw * 0.07, wy + th * 0.02, tw * 0.14, th * 0.18);
      /* gumbaz */
      var dr = tw * 0.62, dy = ty - 2;
      var dg = x.createLinearGradient(wx - dr, dy - dr, wx + dr, dy); dg.addColorStop(0, '#2cc7c0'); dg.addColorStop(1, '#0e6f7e');
      x.fillStyle = dg; x.beginPath(); x.moveTo(wx - dr, dy); x.bezierCurveTo(wx - dr, dy - dr * 1.5, wx + dr, dy - dr * 1.5, wx + dr, dy); x.closePath(); x.fill();
      x.strokeStyle = gold; x.lineWidth = 2.5; x.stroke();
      x.fillStyle = gold; x.fillRect(wx - dr - 2, dy - 3, dr * 2 + 4, 6);
      x.fillStyle = gold; x.fillRect(wx - 1.5, dy - dr * 1.15 - 14, 3, 15); x.beginPath(); x.arc(wx, dy - dr * 1.15 - 15, 4, 0, 7); x.fill();
    });
    /* darvoza */
    var gx = W / 2, gw = W * 0.17, gt = wt + (H - wt) * 0.12;
    x.fillStyle = '#5a4630'; x.beginPath(); x.moveTo(gx - gw / 2 - 6, H); x.lineTo(gx - gw / 2 - 6, gt + gw * 0.5); x.quadraticCurveTo(gx, gt - gw * 0.55, gx + gw / 2 + 6, gt + gw * 0.5); x.lineTo(gx + gw / 2 + 6, H); x.fill();
    var wg = x.createLinearGradient(gx - gw / 2, 0, gx + gw / 2, 0); wg.addColorStop(0, '#3b2713'); wg.addColorStop(0.5, '#6b4a26'); wg.addColorStop(1, '#3b2713');
    x.fillStyle = wg; x.beginPath(); x.moveTo(gx - gw / 2, H); x.lineTo(gx - gw / 2, gt + gw * 0.5); x.quadraticCurveTo(gx, gt - gw * 0.4, gx + gw / 2, gt + gw * 0.5); x.lineTo(gx + gw / 2, H); x.fill();
    x.strokeStyle = gold; x.lineWidth = 3; x.stroke();
    x.strokeStyle = 'rgba(0,0,0,.45)'; x.lineWidth = 2; x.beginPath(); x.moveTo(gx, gt); x.lineTo(gx, H); x.stroke();
    x.strokeStyle = gold; x.lineWidth = 3; for (var k = 1; k < 4; k++) { var by = gt + (H - gt) * (k / 4) + gw * 0.25; x.beginPath(); x.moveTo(gx - gw / 2, by); x.lineTo(gx + gw / 2, by); x.stroke(); }
    x.fillStyle = gold; [[-1, 0.3], [1, 0.3], [-1, 0.62], [1, 0.62]].forEach(function (p) { x.beginPath(); x.arc(gx + p[0] * gw * 0.22, gt + (H - gt) * p[1] + gw * 0.25, 4, 0, 7); x.fill(); });
    /* devor markazi: oltin yarim oy */
    x.fillStyle = gold; x.beginPath(); x.arc(gx, wt + (H - wt) * 0.05 + 2, 9, 0, 7); x.fill(); x.fillStyle = '#8a7653'; x.beginPath(); x.arc(gx + 3.5, wt + (H - wt) * 0.05, 7.5, 0, 7); x.fill();
    return c;
  }

  /* ------------------------------------------------ jangchilar */
  var CLOAKS = [['#b0242c', '#5e0f1a'], ['#6b2fa0', '#321255'], ['#c26b13', '#6b3304'], ['#1f7f6a', '#0c3d33']];
  var TY = [{ h: 1.3, sp: 1, hp: 1 }, { h: 1.45, sp: 0.72, hp: 2 }, { h: 1.15, sp: 1.5, hp: 1 }, { h: 0.8, sp: 1.2, hp: 1, fly: 1 }];
  function soldier(x, px, py, h, ph, e) {
    if (IM.ok) {
      var ti = e.boss ? 4 : e.type, im = IM.en[ti], T = e.boss ? { h: 1.3 } : TY[e.type], dh = h * T.h, dw = dh * im.width / im.height, bob = Math.abs(Math.sin(ph)) * h * 0.035, lift = 0, fl = 1;
      if (T.fly) { lift = h * (0.55 + Math.sin(ph * 0.7) * 0.08); bob = 0; fl = 0.88 + 0.12 * Math.sin(ph * 2.2); }
      x.save(); x.translate(px, py);
      x.fillStyle = 'rgba(0,0,0,' + (T.fly ? 0.22 : 0.4) + ')'; x.beginPath(); x.ellipse(0, 0, (T.fly ? dw * 0.22 : dw * 0.3), dh * 0.04, 0, 0, 7); x.fill();
      x.rotate(Math.sin(ph) * (e.type === 2 && !e.boss ? 0.06 : 0.035)); x.translate(0, -lift); x.scale(fl, 1); x.drawImage(im, -dw / 2, -dh - bob, dw, dh);
      x.restore(); return;
    }
    var u = h / 100, boss = e.boss, cl = CLOAKS[e.col % CLOAKS.length], bob = Math.abs(Math.sin(ph)) * 2.2 * u, sw = Math.sin(ph) * 7 * u;
    x.save(); x.translate(px, py);
    x.fillStyle = 'rgba(0,0,0,.35)'; x.beginPath(); x.ellipse(0, 0, 22 * u, 5 * u, 0, 0, 7); x.fill();
    x.translate(0, -bob);
    /* oyoqlar */
    x.strokeStyle = '#201510'; x.lineWidth = 7 * u; x.lineCap = 'round';
    x.beginPath(); x.moveTo(-7 * u, -28 * u); x.lineTo(-7 * u + sw, -2 * u); x.moveTo(7 * u, -28 * u); x.lineTo(7 * u - sw, -2 * u); x.stroke();
    /* kiyim */
    var g = x.createLinearGradient(0, -66 * u, 0, -18 * u); g.addColorStop(0, cl[0]); g.addColorStop(1, cl[1]);
    x.fillStyle = g; x.beginPath(); x.moveTo(-15 * u, -64 * u); x.quadraticCurveTo(0, -70 * u, 15 * u, -64 * u); x.lineTo(21 * u, -18 * u + Math.sin(ph) * 1.5 * u); x.lineTo(-21 * u, -18 * u - Math.sin(ph) * 1.5 * u); x.closePath(); x.fill();
    x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 1.2 * u; x.stroke();
    x.fillStyle = '#e3b341'; x.fillRect(-18 * u, -42 * u, 36 * u, 4.5 * u);
    /* nayza */
    x.strokeStyle = '#6b4a26'; x.lineWidth = 3 * u; x.beginPath(); x.moveTo(20 * u, -20 * u); x.lineTo(24 * u, -112 * u); x.stroke();
    x.fillStyle = '#dfe6f2'; x.beginPath(); x.moveTo(24 * u, -128 * u); x.lineTo(20 * u, -111 * u); x.lineTo(28 * u, -111 * u); x.fill();
    x.fillStyle = cl[0]; x.beginPath(); x.moveTo(23 * u, -108 * u); x.lineTo(14 * u, -102 * u + sw * 0.4); x.lineTo(23 * u, -97 * u); x.fill();
    /* qalqon */
    x.fillStyle = '#e3b341'; x.beginPath(); x.arc(-19 * u, -42 * u, 15.5 * u, 0, 7); x.fill();
    var sg = x.createRadialGradient(-22 * u, -46 * u, 2 * u, -19 * u, -42 * u, 14 * u); sg.addColorStop(0, '#4a66c9'); sg.addColorStop(1, '#1b2a73'); x.fillStyle = sg; x.beginPath(); x.arc(-19 * u, -42 * u, 13 * u, 0, 7); x.fill();
    x.fillStyle = '#ffe08a'; x.beginPath(); x.arc(-19 * u, -42 * u, 6 * u, 0, 7); x.fill(); x.fillStyle = '#1b2a73'; x.beginPath(); x.arc(-17 * u, -43 * u, 5 * u, 0, 7); x.fill();
    /* bosh */
    x.fillStyle = '#3a2418'; x.beginPath(); x.arc(0, -76 * u, 10 * u, 0, 7); x.fill();
    x.fillStyle = '#ffd36b'; x.fillRect(-4.5 * u, -78 * u, 3 * u, 2.4 * u); x.fillRect(2 * u, -78 * u, 3 * u, 2.4 * u);
    /* dubulg'a */
    var hg = x.createLinearGradient(-11 * u, -92 * u, 11 * u, -78 * u); hg.addColorStop(0, '#e8edf7'); hg.addColorStop(1, '#7c879c');
    x.fillStyle = hg; x.beginPath(); x.moveTo(-12 * u, -78 * u); x.quadraticCurveTo(-11 * u, -92 * u, 0, -95 * u); x.quadraticCurveTo(11 * u, -92 * u, 12 * u, -78 * u); x.closePath(); x.fill();
    x.fillStyle = '#e3b341'; x.fillRect(-12.5 * u, -81 * u, 25 * u, 3 * u);
    x.beginPath(); x.moveTo(0, -95 * u); x.lineTo(0, -104 * u); x.lineWidth = 2.4 * u; x.strokeStyle = '#e3b341'; x.stroke();
    if (boss) { x.fillStyle = '#e3b341'; x.beginPath(); x.moveTo(-11 * u, -88 * u); x.lineTo(-20 * u, -104 * u); x.lineTo(-6 * u, -94 * u); x.fill(); x.beginPath(); x.moveTo(11 * u, -88 * u); x.lineTo(20 * u, -104 * u); x.lineTo(6 * u, -94 * u); x.fill(); }
    x.restore();
  }

  /* v192: "Ona tili va adabiyot" kitobi va kitobli himoyachi */
  function rrect(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.lineTo(a + w - r, b); x.quadraticCurveTo(a + w, b, a + w, b + r); x.lineTo(a + w, b + h - r); x.quadraticCurveTo(a + w, b + h, a + w - r, b + h); x.lineTo(a + r, b + h); x.quadraticCurveTo(a, b + h, a, b + h - r); x.lineTo(a, b + r); x.quadraticCurveTo(a, b, a + r, b); x.closePath(); }
  function book(x, cx0, cy0, w, rot) {
    var h = w * 1.3; x.save(); x.translate(cx0, cy0); x.rotate(rot || 0);
    x.fillStyle = 'rgba(0,0,0,.28)'; rrect(x, -w / 2 + w * 0.06, -h / 2 + h * 0.05, w, h, w * 0.06); x.fill();
    x.fillStyle = '#f1e6c8'; rrect(x, -w / 2 + w * 0.05, -h / 2 + h * 0.03, w, h, w * 0.05); x.fill();
    x.strokeStyle = 'rgba(120,90,40,.55)'; x.lineWidth = Math.max(0.6, w * 0.02); for (var i = 1; i < 4; i++) { x.beginPath(); x.moveTo(w / 2 + w * 0.01 - i * w * 0.012, -h / 2 + h * 0.07); x.lineTo(w / 2 + w * 0.01 - i * w * 0.012, h / 2 - h * 0.02); x.stroke(); }
    var g = x.createLinearGradient(-w / 2, 0, w / 2, 0); g.addColorStop(0, '#0a4d36'); g.addColorStop(0.5, '#12805a'); g.addColorStop(1, '#0d6a49');
    x.fillStyle = g; rrect(x, -w / 2, -h / 2, w, h, w * 0.06); x.fill();
    x.fillStyle = 'rgba(0,0,0,.28)'; x.fillRect(-w / 2, -h / 2, w * 0.1, h);
    x.strokeStyle = '#e3b341'; x.lineWidth = Math.max(0.7, w * 0.035); rrect(x, -w / 2 + w * 0.17, -h / 2 + h * 0.07, w * 0.74, h * 0.86, w * 0.04); x.stroke();
    x.fillStyle = '#e3b341'; x.beginPath(); x.arc(w * 0.04, -h * 0.17, w * 0.14, 0, 7); x.fill();
    x.fillStyle = '#0d6a49'; x.beginPath(); x.arc(w * 0.09, -h * 0.17, w * 0.115, 0, 7); x.fill();
    x.fillStyle = '#e3b341'; x.beginPath(); x.arc(w * 0.19, -h * 0.2, w * 0.035, 0, 7); x.fill();
    if (w > 22) { x.fillStyle = '#ffe9a8'; x.textAlign = 'center'; x.font = '800 ' + (w * 0.15) + 'px Georgia,serif'; x.fillText('ONA TILI', w * 0.06, h * 0.12); x.font = '700 ' + (w * 0.1) + 'px Georgia,serif'; x.fillText('VA ADABIYOT', w * 0.06, h * 0.27); }
    x.fillStyle = '#c4272f'; x.fillRect(w * 0.18, h / 2 - h * 0.02, w * 0.06, h * 0.13);
    x.restore();
  }
  function scholar(x, px, py, u, t) {
    var bob = Math.sin(t * 2.2) * 0.7 * u; x.save(); x.translate(px, py + bob);
    x.fillStyle = 'rgba(0,0,0,.3)'; x.beginPath(); x.ellipse(0, 0, 9 * u, 2.2 * u, 0, 0, 7); x.fill();
    var rg = x.createLinearGradient(-8 * u, 0, 8 * u, 0); rg.addColorStop(0, '#1d2a78'); rg.addColorStop(0.5, '#2f45b0'); rg.addColorStop(1, '#1b2766');
    x.fillStyle = rg; x.beginPath(); x.moveTo(-8.5 * u, 0); x.quadraticCurveTo(-9 * u, -16 * u, -5.5 * u, -26 * u); x.lineTo(5.5 * u, -26 * u); x.quadraticCurveTo(9 * u, -16 * u, 8.5 * u, 0); x.closePath(); x.fill();
    x.fillStyle = '#e3b341'; x.fillRect(-6 * u, -16 * u, 12 * u, 1.8 * u); x.fillRect(-0.9 * u, -26 * u, 1.8 * u, 26 * u);
    x.fillStyle = '#e0a868'; x.beginPath(); x.arc(0, -31 * u, 5.4 * u, 0, 7); x.fill();
    x.fillStyle = '#2a1608'; x.beginPath(); x.arc(0, -29.2 * u, 4.4 * u, 0.15, Math.PI - 0.15); x.fill();
    x.fillStyle = '#e0a868'; x.beginPath(); x.arc(0, -30.2 * u, 4.2 * u, 0.1, Math.PI - 0.1); x.fill();
    x.fillStyle = '#111a4a'; x.beginPath(); x.ellipse(0, -35 * u, 6 * u, 3.4 * u, 0, Math.PI, 0); x.fill(); x.fillRect(-6 * u, -35.4 * u, 12 * u, 2.3 * u);
    x.strokeStyle = '#fff'; x.lineWidth = 0.7 * u; x.beginPath(); x.moveTo(-5 * u, -37 * u); x.lineTo(5 * u, -37 * u); x.stroke();
    x.fillStyle = '#111'; x.fillRect(-2.4 * u, -31.6 * u, 1 * u, 1 * u); x.fillRect(1.4 * u, -31.6 * u, 1 * u, 1 * u);
    x.strokeStyle = '#7a4a1e'; x.lineWidth = 1.7 * u; x.beginPath(); x.arc(-10 * u, -17 * u, 13 * u, -1.15, 1.15); x.stroke();
    x.strokeStyle = '#ddd'; x.lineWidth = 0.5 * u; x.beginPath(); x.moveTo(-10 * u + 13 * u * Math.cos(-1.15), -17 * u + 13 * u * Math.sin(-1.15)); x.lineTo(-10 * u + 13 * u * Math.cos(1.15), -17 * u + 13 * u * Math.sin(1.15)); x.stroke();
    book(x, 9.5 * u, -15 * u, 11 * u, 0.22);
    x.fillStyle = '#e0a868'; x.beginPath(); x.arc(5 * u, -12.5 * u, 1.9 * u, 0, 7); x.fill();
    x.restore();
  }
  function archer(x, px, py, u, flap) {
    x.save(); x.translate(px, py);
    x.fillStyle = '#22307a'; x.beginPath(); x.moveTo(-8 * u, 0); x.lineTo(-6 * u, -24 * u); x.lineTo(6 * u, -24 * u); x.lineTo(8 * u, 0); x.fill();
    x.fillStyle = '#d9a35c'; x.beginPath(); x.arc(0, -29 * u, 5.5 * u, 0, 7); x.fill();
    x.fillStyle = '#f2f2f2'; x.beginPath(); x.ellipse(0, -34 * u, 7.5 * u, 4.5 * u, 0, Math.PI, 0); x.fill(); x.fillRect(-7.5 * u, -34.5 * u, 15 * u, 2.4 * u);
    x.strokeStyle = '#7a4a1e'; x.lineWidth = 2 * u; x.beginPath(); x.arc(-9 * u, -17 * u, 12 * u, -1.2, 1.2); x.stroke();
    x.restore();
  }
  function flag(x, px, py, u, t) {
    /* O'zbekiston bayrog'i: ko'k, oq, yashil; ingichka qizil chiziqlar; yarim oy va yulduzlar */
    x.strokeStyle = '#e3b341'; x.lineWidth = 2.6 * u; x.beginPath(); x.moveTo(px, py); x.lineTo(px, py - 44 * u); x.stroke();
    x.fillStyle = '#e3b341'; x.beginPath(); x.arc(px, py - 45 * u, 2.6 * u, 0, 7); x.fill();
    var w = 38 * u, h = 24 * u, y0 = py - 43 * u, N = 8;
    function wv(i, yy) { return y0 + yy + Math.sin(t * 4.5 + i * 0.85) * 2.4 * u * (i / N); }
    var bands = [[0, 0.36, '#0099b5'], [0.36, 0.385, '#ce1126'], [0.385, 0.615, '#ffffff'], [0.615, 0.64, '#ce1126'], [0.64, 1, '#1eb53a']];
    bands.forEach(function (b) {
      x.fillStyle = b[2]; x.beginPath();
      for (var i = 0; i <= N; i++) x.lineTo(px + w * i / N, wv(i, h * b[0]));
      for (i = N; i >= 0; i--) x.lineTo(px + w * i / N, wv(i, h * b[1]));
      x.closePath(); x.fill();
    });
    var cx0 = px + w * 0.13, cy0 = wv(1, h * 0.18), r = h * 0.12;
    x.fillStyle = '#fff'; x.beginPath(); x.arc(cx0, cy0, r, 0, 7); x.fill();
    x.fillStyle = '#0099b5'; x.beginPath(); x.arc(cx0 + r * 0.42, cy0, r * 0.86, 0, 7); x.fill();
    x.fillStyle = '#fff';
    [[3, 0.07], [4, 0.17], [5, 0.27]].forEach(function (rw, ri) { for (var k = 0; k < rw[0]; k++) { var sx = px + w * (0.27 + k * 0.045 + (5 - rw[0]) * 0.022), sy = wv(2, h * (rw[1] - 0.03 + 0.04)); x.fillRect(sx - 0.7 * u, sy - 0.7 * u, 1.6 * u, 1.6 * u); } });
  }

  /* ------------------------------------------------ o'yin holati */
  var G = null, raf = 0, last = 0, clock = 0;
  function params(lv) {
    return { n: 10 + Math.round(lv * 1.7), trav: 56 - lv * 2.0, gap: Math.max(4.2, 7.4 - lv * 0.3), minF: lv < 3 ? 2 : lv < 7 ? 3 : 4, bossHp: 2 + Math.floor(lv / 4) };
  }
  function prog() { var p = LS.g('cs_prog', null); if (!p || typeof p !== 'object') p = { done: 0, stars: {} }; if (!p.stars) p.stars = {}; return p; }

  function startGame(lv, cat) {
    var needSrv = cat === 'all' || cat === 'nazar' || cat === 'asar';
    Promise.all([loadPool(), (needSrv || (lv > FREE_LV && PREM === false)) ? api('game', { lv: lv, cat: needSrv ? cat : 'none' }) : Promise.resolve({ ok: true, qs: [] }), loadImages()]).then(function (rr) {
      var base = rr[0], sv = rr[1];
      if (sv && sv.locked) { PREM = false; LS.s('cs_prem', 0); lockMsg(); return; }
      var rawq = sv && sv.ok ? (sv.qs || []) : null;
      if (rawq && rawq.length && sv.premium) LS.s('cs_q_' + cat, rawq.slice(0, 90));
      if (!rawq && needSrv && LS.g('cs_prem', 0)) rawq = LS.g('cs_q_' + cat, null);   // internet yo'q: Premium foydalanuvchi uchun oxirgi saqlangan savollar
      var extra = (rawq || []).map(srvQ).filter(Boolean);
      if ((cat === 'nazar' || cat === 'asar') && !extra.length) { say('Savollarni yuklab bo‘lmadi. Internetni tekshiring.'); return; }
      var pool = (cat === 'nazar' || cat === 'asar') ? extra : base.concat(extra);
      var P = params(lv), cands = cat && cat !== 'all' ? pool.filter(function (q) { return q.c === cat; }) : pool;
      if (cands.length < 8) cands = pool;
      if (!cands.length) { say('Savollar topilmadi.'); return; }
      var easy = lv <= 3 ? cands.filter(function (q) { return q.d <= 2; }) : cands;
      if (easy.length >= 30) cands = easy;
      var en = [], i;
      for (i = 0; i < P.n; i++) en.push({ spawn: i * P.gap + (i >= 4 ? Math.floor(i / 4) * 2.5 : 0) + 1.2, d: 0, lane: [-1, 0, 1][(i * 7 + lv) % 3] * (i % 2 ? 0.6 : 1), hp: 1, max: 1, alive: false, dead: 0, col: (i + lv) % 4, type: 0, boss: false, pend: 0, ph: Math.random() * 6, wave: Math.floor(i / 4) + 1, sh: 0, spawned: false });
      var pool = lv < 2 ? [0, 0, 2] : lv < 4 ? [0, 2, 3, 0] : [0, 2, 3, 1, 0, 3];
      en.forEach(function (e, i) { e.type = pool[(i * 5 + lv) % pool.length]; e.hp = e.max = TY[e.type].hp; });
      en[en.length - 1].boss = true; en[en.length - 1].hp = en[en.length - 1].max = P.bossHp; en[en.length - 1].lane = 0; en[en.length - 1].col = 1;
      G = { lv: lv, cat: cat || 'all', P: P, hearts: MAXHEART, en: en, t: 0, ammo: [], proj: [], parts: [], streak: 0, best: 0, correct: 0, wrong: 0, mist: [], deck: byLevel(cands, lv), di: 0, q: null, locked: false, freeze: false, qs: 0, over: 0, shake: 0, flash: 0, wave: 0, kills: 0, endT: 0 };
      BG = mkBG(); $('csMenu').classList.remove('on'); $('csRes').classList.remove('on');
      $('csTt').firstChild.nodeValue = 'Qal‘a himoyasi'; $('csSub').textContent = lv + '-daraja';
      $('csPn').style.display = ''; $('csField').style.display = '';
      root.querySelector('.csTop').style.display = '';
      try { window.__mgHooks && window.__mgHooks.castle(true); } catch (e) {}
      csSubOn(); fit(); heartsUI(); hud(); nextQ();
      last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
      banner(lv + '-daraja');
    });
  }
  function say(m) { try { if (window.notify) { window.notify(m); return; } } catch (e) {} try { alert(m); } catch (e) {} }
  function lockMsg() { say('Bu daraja Premium obunachilar uchun 👑'); showMenu(); }
  var SFXT = {};
  function sfx(k, gap) { try { var n = performance.now(); if (gap && SFXT[k] && n - SFXT[k] < gap) return; SFXT[k] = n; window.MS && MS.sfx(k); } catch (e) {} }
  function stopGame() { cancelAnimationFrame(raf); raf = 0; G = null; }

  function heartsUI() { var h = ''; for (var i = 0; i < MAXHEART; i++) h += '<i class="' + (G && i < G.hearts ? '' : 'off') + '">❤️</i>'; $('csHe').innerHTML = h; }
  function hud() { if (!G) return; $('csH1').textContent = '⚔ ' + G.kills + ' / ' + G.en.length; $('csH2').textContent = '🔥 ' + G.streak; }
  function banner(t) { var b = $('csBn'); b.textContent = t; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }

  function nextQ() {
    var g = G; if (!g) return;
    if (g.di >= g.deck.length) { g.deck = shuffle(g.deck); g.di = 0; }
    var src = g.deck[g.di++], idx = shuffle(src.o.map(function (_, i) { return i; }));
    var q = { q: src.q, m: src.m || '', e: src.e, o: idx.map(function (i) { return src.o[i]; }), a: idx.indexOf(src.a), raw: src };
    g.q = q; g.locked = false; g.freeze = false; g.qStart = performance.now(); g.qs++;
    var L = 'ABCDEF';
    $('csPn').innerHTML = '<div class="csTimer"><i id="csTm"></i></div>' + (q.m ? '<div class="csMatn">' + E(q.m).replace(/\n/g, '<br>') + '</div>' : '') + '<p class="csQ">' + E(q.q).replace(/\n/g, '<br>') + '</p><div class="csOpts">' +
      q.o.map(function (t, i) { return '<button type="button" class="csOpt" data-i="' + i + '"><b>' + L[i] + '</b><span>' + E(t) + '</span></button>'; }).join('') + '</div><div id="csEx"></div>';
    Array.prototype.forEach.call($('csPn').querySelectorAll('.csOpt'), function (b) { b.onclick = function () { answer(+b.dataset.i); }; });
    $('csPn').scrollTop = 0;
  }
  function answer(i) {
    var g = G; if (!g || g.locked || g.over) return; g.locked = true;
    var q = g.q, ok = i === q.a, opts = $('csPn').querySelectorAll('.csOpt');
    Array.prototype.forEach.call(opts, function (b, k) { if (k === q.a) b.classList.add('ok'); else if (k === i) b.classList.add('bad'); });
    if (ok) {
      g.correct++; g.streak++; g.best = Math.max(g.best, g.streak); sfx('ok');
      var kind = g.streak % 5 === 0 ? 'cannon' : g.streak % 3 === 0 ? 'fire' : 'arrow';
      g.ammo.push(kind);
      if (kind !== 'arrow') banner(kind === 'cannon' ? 'To‘p zarbasi!' : 'Olov o‘qi!');
      setTimeout(function () { if (G === g && !g.over) nextQ(); }, 480);
    } else {
      g.wrong++; g.streak = 0; g.shake = 0.45; sfx('bad'); sfx('wall'); g.flash = 0.45; g.freeze = true;
      g.hearts = Math.max(0, g.hearts - 1); heartsUI(); burst(W / 2, WT(), '#ff5a3d', 16); banner(i < 0 ? 'Vaqt tugadi!' : 'Qal‘a zarba oldi!');
      var tgt = nearest(); if (tgt) tgt.d = Math.min(0.96, tgt.d + 0.08);
      if (g.hearts <= 0) end(false);
      try { navigator.vibrate && navigator.vibrate(60); } catch (e) {}
      g.mist.push({ q: q.q, a: q.o[q.a], p: i >= 0 ? q.o[i] : 'Vaqt tugadi', e: q.e });
      if (q.e) $('csEx').innerHTML = '<div class="csExp">' + E(q.e) + '</div>';
      var wait = q.e ? 2200 : 1500;
      g.skip = function () { if (G === g && !g.over && g.freeze) { g.skip = null; nextQ(); } };
      setTimeout(function () { if (g.skip) g.skip(); }, wait);
      $('csPn').onclick = function () { if (g.skip && performance.now() - g.qStart > 900) g.skip(); };
    }
    hud();
  }

  function alive() { return G.en.filter(function (e) { return e.alive && e.dead === 0; }); }
  function nearest(skip) { var a = alive().sort(function (p, q) { return q.d - p.d; }); return a[skip || 0] || null; }

  function launch(kind) {
    sfx(kind === 'cannon' ? 'cannon' : kind === 'fire' ? 'fireb' : 'shoot'); if (kind === 'cannon') G.zoom = 0.05;
    var g = G, n = kind === 'cannon' ? 3 : kind === 'fire' ? 2 : 1, i;
    for (i = 0; i < n; i++) g.proj.push({ kind: kind, delay: i * 0.07, t: 0, dur: kind === 'cannon' ? 0.28 : kind === 'fire' ? 0.2 : 0.15, started: false, from: null, to: null, tg: null });
  }
  function archerPos(k) {
    if (CAS) { var f = [[0.5, 0.33], [0.28, 0.4], [0.72, 0.4]][k % 3]; return [CAS.x + CAS.w * f[0], CAS.y + CAS.h * f[1] + 2]; }
    var wt = WT(); var xs = [W * 0.5, W * 0.27, W * 0.73]; return [xs[k % 3], wt - H * 0.012];
  }

  function update(dt) {
    var g = G; g.at = (g.at || 0) + dt;
    if (!g.freeze && !g.over) {
      g.t += dt;
      /* v213: maydonda kamida minF ta askar bo'lsin — savollarga tez javob berilsa, keyingi askar darhol chiqadi */
      var onF = g.en.filter(function (e) { return e.alive && e.dead === 0 && e.hp - e.pend > 0; }).length;
      if (onF < g.P.minF) { var nx = null; for (var qi = 0; qi < g.en.length; qi++) if (!g.en[qi].spawned) { nx = g.en[qi]; break; } if (nx && nx.spawn - g.t > 0.5) nx.spawn = g.t + 0.3; }
      g.en.forEach(function (e) {
        if (!e.spawned && g.t >= e.spawn) { e.spawned = true; e.alive = true; if (e.boss) { banner('Sarkarda!'); sfx('boss'); } else if (e.wave !== g.wave && (e.wave > 1 || g.en.indexOf(e) > 0)) { g.wave = e.wave; banner(e.wave + '-to‘lqin'); sfx('horn'); } else g.wave = e.wave; }
        if (e.alive && e.dead === 0) {
          e.d += dt / g.P.trav * (e.boss ? 0.8 : TY[e.type].sp); e.ph += dt * (e.boss ? 5 : 7); if (e.d > 0.82 && !e.warn) { e.warn = 1; sfx('drum', 400); }
          if (e.d >= 1) { e.d = 1; e.alive = false; e.dead = 0.001; e.hit = true; g.hearts = Math.max(0, g.hearts - (e.boss ? 2 : 1)); sfx('wall'); sfx('groan', 300); g.shake = 0.5; g.flash = 0.5; heartsUI(); burst(roadX(1, e.lane), WT(), '#ff6b3d', 14); try { navigator.vibrate && navigator.vibrate(90); } catch (x) {} if (g.hearts <= 0) end(false); }
        }
      });
    }
    /* o'q zaxirasi */
    if (g.ammo.length && !g.over) { var t = nearest(); if (t) { var free = alive().filter(function (e) { return e.hp - e.pend > 0; }); if (free.length) launch(g.ammo.shift()); } }
    /* snaryadlar */
    for (var i = g.proj.length - 1; i >= 0; i--) {
      var p = g.proj[i];
      if (!p.started) {
        p.delay -= dt; if (p.delay > 0) continue;
        var cands = alive().filter(function (e) { return e.hp - e.pend > 0; }).sort(function (a, b) { return b.d - a.d; });
        if (!cands.length) { g.proj.splice(i, 1); continue; }
        p.tg = cands[0]; p.tg.pend++; p.started = true; p.from = archerPos(Math.floor(Math.random() * 3));
      }
      p.t += dt; var k = Math.min(1, p.t / p.dur), tg = p.tg;
      var tx = roadX(tg.d, tg.lane), ty = ey(tg.d) - (tg.type === 3 && !tg.boss ? 95 : 55) * es(tg.d) * (H / 700);
      p.x = p.from[0] + (tx - p.from[0]) * k; p.y = p.from[1] + (ty - p.from[1]) * k - Math.sin(Math.PI * k) * H * (p.kind === 'cannon' ? 0.16 : 0.07);
      var k2 = Math.min(1, k + 0.03); p.ang = Math.atan2((p.from[1] + (ty - p.from[1]) * k2 - Math.sin(Math.PI * k2) * H * 0.07) - p.y, (p.from[0] + (tx - p.from[0]) * k2) - p.x);
      if (p.kind !== 'arrow' && Math.random() < 0.8) g.parts.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 20, vy: (Math.random() - 0.5) * 20, l: 0.35, m: 0.35, c: p.kind === 'cannon' ? '#9aa3b8' : '#ff9a1f', r: 3 });
      if (k >= 1) {
        tg.pend--; tg.hp--; tg.sh = 0.2; sfx('arrowhit', 60); g.shake = Math.max(g.shake, p.kind === 'cannon' ? 0.2 : 0); burst(tx, ty, p.kind === 'arrow' ? '#ffe08a' : '#ff8a1f', p.kind === 'cannon' ? 22 : 12);
        if (tg.hp <= 0) { tg.alive = false; tg.dead = 0.001; g.kills++; hud(); sfx('death', 120); }
        g.proj.splice(i, 1);
      }
    }
    g.en.forEach(function (e) { if (e.dead > 0) e.dead += dt; if (e.sh > 0) e.sh -= dt; });
    for (i = g.parts.length - 1; i >= 0; i--) { var q = g.parts[i]; q.l -= dt; if (q.l <= 0) { g.parts.splice(i, 1); continue; } q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 90 * dt; }
    if (g.shake > 0) g.shake -= dt; if (g.flash > 0) g.flash -= dt;
    { var tgn = nearest(), ty = tgn ? clamp2((roadX(tgn.d, tgn.lane) - W / 2) / W * 1.1, -0.2, 0.2) : 0; if (g.proj.length && g.proj[0].tg) ty = clamp2((roadX(g.proj[0].tg.d, g.proj[0].tg.lane) - W / 2) / W * 1.3, -0.24, 0.24); g.yaw = (g.yaw || 0) + (ty - (g.yaw || 0)) * Math.min(1, dt * 5); if (g.zoom > 0) g.zoom = Math.max(0, g.zoom - dt * 0.25); }
    /* savol vaqti */
    if (!g.locked && !g.over && g.q) { var el = (performance.now() - g.qStart) / 1000, tm = $('csTm'); if (tm) tm.style.transform = 'scaleX(' + Math.max(0, 1 - el / QTIME) + ')'; if (el >= QTIME) answer(-1); }
    /* g'alaba */
    if (!g.over && g.en.every(function (e) { return e.spawned && !e.alive; }) && !g.proj.length) { g.endT += dt; if (g.endT > 0.9) end(true); } else g.endT = 0;
  }
  function clamp2(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function burst(x, y, c, n) { for (var i = 0; i < n; i++) { var a = Math.random() * 6.28, s = 40 + Math.random() * 120; G.parts.push({ x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, l: 0.5 + Math.random() * 0.4, m: 0.9, c: c, r: 1.6 + Math.random() * 2.4 }); } }

  function render() {
    var g = G, x = cx; x.setTransform(DPR, 0, 0, DPR, 0, 0); x.clearRect(0, 0, W, H);
    x.save();
    if (g.shake > 0) x.translate((Math.random() - 0.5) * 9 * g.shake * 2, (Math.random() - 0.5) * 6 * g.shake * 2);
    { var yw = g.yaw || 0, pvx = W / 2, pvy = WT(), zs = 1.03 + Math.abs(yw) * 0.12 + (g.zoom || 0);
      x.translate(pvx, pvy); x.rotate(-yw * 0.14); x.transform(1, 0, -yw * 0.5, 1, 0, 0); x.scale(zs, zs); x.translate(-pvx, -pvy); }
    x.drawImage(BG, 0, 0, W, H);
    var arr = g.en.filter(function (e) { return e.spawned && (e.alive || (e.dead > 0 && e.dead < 0.5)); }).sort(function (a, b) { return a.d - b.d; });
    arr.forEach(function (e) {
      var s = es(e.d) * (e.boss ? 1.45 : 1), h = H * 0.2 * s, px = roadX(e.d, e.lane), py = ey(e.d);
      x.save();
      if (e.dead > 0) { var f = e.dead / 0.5; x.globalAlpha = 1 - f; x.translate(px, py); x.rotate(f * 0.9); x.translate(-px, -py + f * 10); }
      if (e.sh > 0) x.translate((Math.random() - 0.5) * 3, 0);
      soldier(x, px, py, h, e.ph, e);
      if (e.alive && (e.boss || (e.max > 1 && e.hp < e.max))) { var bw = h * 0.7, bx = px - bw / 2, by = py - h * (IM.ok ? 1.4 : 1.22); x.fillStyle = 'rgba(0,0,0,.6)'; x.fillRect(bx - 1, by - 1, bw + 2, 7); x.fillStyle = '#e53b3b'; x.fillRect(bx, by, bw * Math.max(0, e.hp) / e.max, 5); }
      x.restore();
    });
    x.drawImage(FG, 0, 0, W, H);
    /* qal'a ustidagi jonli narsalar */
    var u = H / 700, wt = WT(), th = H * 0.2, tw = W * 0.2;
    if (CAS) { /* rasmli qal'ada bayroqlar tayyor */ }
    else [0, W - tw].forEach(function (tx, ti) { var fx = tx + tw / 2; flag(x, fx, wt - th - tw * 0.62 * 1.1 - 2, u * 1.15, clock); });
    if (!CAS) for (var k = 0; k < 3; k++) { var ap = archerPos(k); archer(x, ap[0], ap[1] + 1, u * 1.15, 0); }
    else g.proj.forEach(function (p) { if (p.started && p.from && p.t < 0.09) { var fa = 1 - p.t / 0.09, fr = 15 * u * 1.4; x.save(); x.globalAlpha = fa * 0.9; var gr = x.createRadialGradient(p.from[0], p.from[1], 1, p.from[0], p.from[1], fr); gr.addColorStop(0, 'rgba(255,235,160,1)'); gr.addColorStop(1, 'rgba(255,190,60,0)'); x.fillStyle = gr; x.beginPath(); x.arc(p.from[0], p.from[1], fr, 0, 7); x.fill(); x.restore(); } });
    /* snaryadlar */
    g.proj.forEach(function (p) {
      if (!p.started) return;
      x.save(); x.translate(p.x, p.y); x.rotate(p.ang);
      if (p.kind === 'cannon') { var cg = x.createRadialGradient(-2, -2, 1, 0, 0, 9); cg.addColorStop(0, '#9aa3b8'); cg.addColorStop(1, '#1c2236'); x.fillStyle = cg; x.beginPath(); x.arc(0, 0, 8, 0, 7); x.fill(); }
      else {
        if (p.kind === 'fire') { var fg = x.createRadialGradient(0, 0, 1, 0, 0, 16); fg.addColorStop(0, 'rgba(255,200,60,.9)'); fg.addColorStop(1, 'rgba(255,100,0,0)'); x.fillStyle = fg; x.fillRect(-18, -18, 36, 36); }
        x.strokeStyle = '#7a4a1e'; x.lineWidth = 2.2; x.beginPath(); x.moveTo(-15, 0); x.lineTo(8, 0); x.stroke();
        x.fillStyle = '#e8edf7'; x.beginPath(); x.moveTo(14, 0); x.lineTo(6, -3.2); x.lineTo(6, 3.2); x.fill();
        x.fillStyle = '#e3b341'; x.beginPath(); x.moveTo(-15, 0); x.lineTo(-19, -3); x.lineTo(-11, 0); x.lineTo(-19, 3); x.fill();
      }
      x.restore();
    });
    g.parts.forEach(function (p) { x.globalAlpha = Math.max(0, p.l / p.m); x.fillStyle = p.c; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill(); });
    x.globalAlpha = 1; x.restore();
    if (g.flash > 0) { x.fillStyle = 'rgba(220,40,20,' + (g.flash * 0.5) + ')'; x.fillRect(0, 0, W, H); }
  }
  function loop(ts) {
    if (!G) return;
    var dt = Math.min(0.05, (ts - last) / 1000); last = ts; clock += dt;
    if (W < 10) fit();
    if (W >= 10) { update(dt); if (G) render(); }
    if (G) raf = requestAnimationFrame(loop);
  }

  /* ------------------------------------------------ yakun */
  function end(win) {
    var g = G; if (!g || g.over) return; g.over = 1; g.skip = null;
    var stars = win ? (g.hearts >= 4 ? 3 : g.hearts >= 2 ? 2 : 1) : 0;
    if (win) { var p = prog(); p.done = Math.max(p.done, g.lv); p.stars[g.lv] = Math.max(p.stars[g.lv] || 0, stars); LS.s('cs_prog', p); }
    var tot = g.correct + g.wrong, acc = tot ? Math.round(g.correct * 100 / tot) : 0;
    try { var st = LS.g('cs_stat', { games: 0, q: 0, ok: 0 }); st.games++; st.q += tot; st.ok += g.correct; LS.s('cs_stat', st); } catch (e) {}
    try { window.GROW_REPORT && GROW_REPORT({ game: 'castle', lv: g.lv, win: !!win, correct: g.correct, wrong: g.wrong, best: g.best }); } catch (e) {}
    try { window.MS && MS.sfx(win ? 'win' : 'lose'); } catch (e) {}
    setTimeout(function () {
      cancelAnimationFrame(raf);
      var h = '<div class="csRes"><div style="font-size:46px">' + (win ? '🏰' : '💥') + '</div><h2>' + (win ? 'Qal‘a himoya qilindi!' : 'Qal‘a qulab tushdi') + '</h2>' +
        '<p style="margin:0;color:#c9d4f5;font-size:13.5px">' + g.lv + '-daraja' + (win ? '' : ' — yana urinib ko‘ring') + '</p>' +
        '<div class="csStars">' + [1, 2, 3].map(function (n) { return '<i class="' + (n <= stars ? '' : 'off') + '">⭐</i>'; }).join('') + '</div>' +
        '<div class="csKv"><div><b>' + g.correct + '/' + tot + '</b><span>to‘g‘ri javob</span></div><div><b>' + acc + '%</b><span>aniqlik</span></div><div><b>' + g.best + '</b><span>eng uzun seriya</span></div></div>' +
        '<div class="csBtns">' + (win && g.lv < LEVELS ? '<button class="csBtn" data-a="next">Keyingi daraja ›</button>' : '<button class="csBtn" data-a="again">Qayta o‘ynash</button>') +
        (win ? '<button class="csBtn g" data-a="again">Qayta o‘ynash</button><button class="csBtn" data-a="cert" style="background:linear-gradient(135deg,#ffd45e,#e09a00);color:#2a1600">🏅 A+ sertifikat</button>' : '') + '<button class="csBtn g" data-a="menu">Darajalar</button></div>';
      if (g.mist.length) { h += '<div class="csMs"><div class="csH3">Xatolar tahlili (' + g.mist.length + ')</div>' + g.mist.slice(0, 15).map(function (m) { return '<details><summary>' + E(m.q.length > 110 ? m.q.slice(0, 110) + '…' : m.q) + '</summary><div class="ca">✅ ' + E(m.a) + '</div>' + (m.e ? '<div class="ce">' + E(m.e) + '</div>' : '') + '</details>'; }).join('') + '</div>'; }
      h += '</div>';
      var r = $('csRes'); r.innerHTML = h; r.classList.add('on'); r.scrollTop = 0;
      var lv = g.lv, cat = g.cat;
      Array.prototype.forEach.call(r.querySelectorAll('[data-a]'), function (b) { b.onclick = function () { var a = b.dataset.a; if (a === 'cert') { try { window.__mg.cert({ game: 'Qal‘a himoyasi', lv: lv, stars: stars }); } catch (e) {} return; } r.classList.remove('on'); if (a === 'next') startGame(lv + 1, cat); else if (a === 'again') startGame(lv, cat); else { stopGame(); showMenu(); } }; });
    }, win ? 500 : 900);
  }

  /* ------------------------------------------------ bosh ekran */
  var CATSEL = LS.g('cs_cat', 'all');
  function showMenu() {
    csSubOff(); stopGame(); build(); try { window.__mgHooks && window.__mgHooks.castle(false); } catch (e) {}
    $('csRes').classList.remove('on');
    $('csPn').style.display = 'none'; $('csField').style.display = 'none'; root.querySelector('.csTop').style.display = 'none';
    var m = $('csMenu'); m.classList.add('on');
    m.innerHTML = '<button type="button" class="csBk" id="csBack">‹ Orqaga</button><div class="csHero"><img src="img/mt_art.jpg" alt="" onerror="this.remove()"><div><small>MASHQ • O‘YIN</small><h2>Qal‘a himoyasi</h2><p>Savolga to‘g‘ri javob bering — o‘q otiladi. Xato qilsangiz, dushman qal‘aga yaqinlashadi.</p></div></div><div class="csLoad" style="color:#c9d4f5;font-size:13px">⏳ Savollar yuklanmoqda…</div>';
    $('csBack').onclick = closeCastle;
    Promise.all([loadPool(), api('gstate')]).then(function (rr) {
      var pool = rr[0], gs = rr[1];
      if (gs && gs.ok) { PREM = !!gs.premium; FREE_LV = 99; LS.s('cs_prem', PREM ? 1 : 0); } else if (gs && gs._none) { PREM = true; } else if (PREM == null) { PREM = !!LS.g('cs_prem', 0); }
      var cats = {}; pool.forEach(function (q) { cats[q.c] = (cats[q.c] || 0) + 1; });
      var keys = Object.keys(cats).filter(function (k) { return cats[k] >= 8; }).sort(function (a, b) { return cats[b] - cats[a]; });
      keys = ['nazar', 'asar'].concat(keys.filter(function (k) { return k !== 'nazar' && k !== 'asar'; }));
      if (CATSEL !== 'all' && keys.indexOf(CATSEL) < 0) CATSEL = 'all';
      var p = prog(), cur = Math.min(LEVELS, p.done + 1);
      var h = '<button type="button" class="csBk" id="csBack">‹ Orqaga</button><div class="csHero"><img src="img/mt_art.jpg" alt="" onerror="this.remove()"><div><small>MASHQ • O‘YIN</small><h2>Qal‘a himoyasi</h2><p>Savolga to‘g‘ri javob bering — o‘q otiladi. Xato qilsangiz, dushman qal‘aga yaqinlashadi.</p></div></div>';
      if (keys.length > 1) {
        h += '<div class="csH3">Mavzu</div><div class="csChips"><button type="button" class="csChip' + (CATSEL === 'all' ? ' on' : '') + '" data-c="all">Aralash</button>' + keys.map(function (k) { return '<button type="button" class="csChip' + (CATSEL === k ? ' on' : '') + '" data-c="' + E(k) + '">' + E(CATN[k] || k) + '</button>'; }).join('') + '</div>';
      }
      h += '<div class="csH3">Darajalar</div><div class="csLv">';
      for (var i = 1; i <= LEVELS; i++) {
        var prm = !PREM && i > FREE_LV, lock = i > p.done + 1 && !prm, s = p.stars[i] || 0;
        h += '<button type="button" class="csLb' + (lock ? ' lock' : '') + (i === cur ? ' cur' : '') + '" data-l="' + i + '" data-p="' + (prm ? 1 : 0) + '">' + (prm ? '👑' : lock ? '🔒' : i) + '<small>' + (prm ? 'Premium' : lock ? '' : '★★★'.slice(0, s) + '☆☆☆'.slice(0, 3 - s)) + '</small></button>';
      }
      h += '</div>' + '' + '<p class="csNote">Barcha darajalar bepul. Qal‘a 5 ta yurakka ega: xato javob yoki dushmanning devorga yetishi yurakni kamaytiradi. Ketma-ket 3 ta to‘g‘ri javob — olov o‘qi, 5 ta — to‘p zarbasi. Daraja oxirida sarkarda keladi.</p>';
      m.innerHTML = h; m.scrollTop = 0;
      $('csBack').onclick = closeCastle;
      if ($('csPrem')) $('csPrem').onclick = function () { closeCastle(); setTimeout(function () { try { window.openSection && window.openSection('apkPrem'); } catch (e) {} }, 320); };
      Array.prototype.forEach.call(m.querySelectorAll('.csChip'), function (b) { b.onclick = function () { CATSEL = b.dataset.c; LS.s('cs_cat', CATSEL); showMenu(); }; });
      Array.prototype.forEach.call(m.querySelectorAll('.csLb'), function (b) { b.onclick = function () { var l = +b.dataset.l; if (b.dataset.p === '1') { closeCastle(); try { window.openSection && window.openSection('apkPrem'); } catch (e) {} return; } if (l > p.done + 1) return; startGame(l, CATSEL); }; });
    });
  }
  var CTOK = null, CSUB = null;
  function csSubOn() { if (window.BackNav && !CSUB) CSUB = window.BackNav.push(function () { CSUB = null; showMenu(); }); }
  function csSubOff() { if (CSUB && window.BackNav) { var t = CSUB; CSUB = null; window.BackNav.release(t); } }
  function openCastle() { loadImages(); build(); root.classList.add('on'); document.body.style.overflow = 'hidden'; if (window.BackNav && !CTOK) CTOK = window.BackNav.push(function () { CTOK = null; closeCastle(true); }); showMenu(); }
  function closeCastle(fromNav) { csSubOff(); if (CTOK && window.BackNav) { var t0 = CTOK; CTOK = null; if (!fromNav) window.BackNav.release(t0); } stopGame(); try { window.__mgHooks && window.__mgHooks.castle(false); } catch (e) {} BG = FG = null; if (root) root.classList.remove('on'); document.body.style.overflow = ''; }
  document.addEventListener('visibilitychange', function () {
    if (!G || G.over) return;
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; G.hiddenAt = performance.now(); }
    else if (!raf) { var gap = performance.now() - (G.hiddenAt || performance.now()); if (G.qStart) G.qStart += gap; last = performance.now(); raf = requestAnimationFrame(loop); }
  });
  window.openCastle = openCastle;

  /* ------------------------------------------------ Mashq sahifasiga kirish kartasi */
  function inject() {
    var m = $('mashq'); if (!m || m.querySelector('.csEntry:not(.pgBig)')) return;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'csEntry';
    b.innerHTML = '<img src="img/mt_art.jpg" alt="" onerror="this.remove()"><div class="csEt"><small>O‘YIN</small><b>Qal‘a himoyasi</b><span>Savolga javob bering, qal‘ani dushmandan asrang.</span><em>O‘ynash ›</em></div>';
    b.onclick = openCastle;
    var head = m.querySelector('.pgHead');
    if (head && head.nextSibling) m.insertBefore(b, head.nextSibling); else m.insertBefore(b, m.firstChild);
  }
  window.__csQ = { byLevel: byLevel, loadPool: loadPool, api: api, srvQ: srvQ, norm: norm, book: book, rrect: rrect };
  inject(); setInterval(inject, 1200);
})();
