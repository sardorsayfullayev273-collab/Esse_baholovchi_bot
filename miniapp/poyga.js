/* v203: POYGA — orqadan ko'rinish, 4 yo'lak. (v191) — otliq bo'rilardan qochadi. To'siq oldida savol: to'g'ri javob = sakrab o'tadi, xato = to'siqqa uriladi, bo'rilar yaqinlashadi.
   Yo'lda C, C+, B, B+, A qal'alari (dam olish, suv) va marrada A+ qal'asi. Savollar Qal'a himoyasi bilan bir xil bazadan. */
(function () {
  'use strict';
  var MG = null, CQ = null, started = false;
  function boot() {
    if (started) return true;
    MG = window.__mg; CQ = window.__csQ;
    if (!MG || !CQ) return false;
    started = true; init(); return true;
  }
  if (!boot()) { var tries = 0, iv = setInterval(function () { if (boot() || ++tries > 60) clearInterval(iv); }, 500); }

  function init() {
    var $ = function (i) { return document.getElementById(i); };
    var E = MG.E, LS = MG.LS, MS = MG.MS, STATE = MG.STATE;
    var LV = 10, FREE = 99, MAXV = 'v203';
    var NAMES = ['C', 'C+', 'B', 'B+', 'A', 'A+'];
    var CASH = [0.34, 0.36, 0.42, 0.50, 0.56, 0.66];   // qal'a balandligi (H ulushi)
    var CATN = { asar: 'Badiiy asarlar', imlo: 'Imlo', soz: 'So‘z yasalishi', morf: 'Morfologiya', sint: 'Sintaksis', punk: 'Punktuatsiya', leks: 'Leksikologiya', usl: 'Uslubiyat', nazar: 'Mumtoz adabiyot' };
    var CATS = ['all', 'nazar', 'asar', 'imlo', 'morf', 'sint', 'punk', 'leks', 'soz', 'usl'];
    var CATSEL = LS.g('pg_cat', 'all');
    function shuffle(a) { return MG.shuffle(a); }
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

    /* ------------------------------------------------ rasmlar */
    var IM = null, IMP = null;
    function loadIm(n) { return new Promise(function (res) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { res(null); }; i.src = 'img/' + n + '?v=203'; }); }
    function loadImages() {
      if (IMP) return IMP;
      var list = [['sky', 'pg3_osmon.jpg'], ['mount', 'pg3_tog.webp'], ['sc', 'pg4_sc.webp'], ['ot1', 'pg4_ot1.webp'], ['ot2', 'pg4_ot2.webp'], ['ot3', 'pg4_ot3.webp'], ['ot4', 'pg4_ot4.webp'], ['w1', 'pg4_bori1.webp'], ['w2', 'pg4_bori2.webp'], ['wo', 'pg4_boriO.webp'],
        ['q0', 'pg_q_c.webp'], ['q1', 'pg_q_cp.webp'], ['q2', 'pg_q_b.webp'], ['q3', 'pg_q_bp.webp'], ['q4', 'pg_q_a.webp'], ['q5', 'pg_q_ap.webp']];
      IMP = Promise.all(list.map(function (p) { return loadIm(p[1]); })).then(function (arr) { IM = {}; list.forEach(function (p, i) { IM[p[0]] = arr[i]; }); return IM; });
      return IMP;
    }

    /* ------------------------------------------------ progress */
    function prog() { var p = LS.g('pg_prog', null); if (!p || typeof p !== 'object') p = { done: 0, stars: {} }; if (!p.stars) p.stars = {}; return p; }
    function params(lv) {
      var seg = 5 + Math.floor(lv / 4);   // v200: marralar orasida kamida 5 ta savol
      return { seg: seg, n: seg * 6, pen: 36 + lv * 1.5, drain: 1.1 + lv * 0.15, vmax: 0.46 + lv * 0.018, qt: 22 - Math.floor(lv / 3) };
    }

    /* ------------------------------------------------ menyu */
    function setBody(h, game) { var b = $('mgBody'); if (!b) return; b.className = 'mgBody' + (game ? ' pg' : ''); b.innerHTML = h; b.scrollTop = 0; }
    function poyga() {
      stopLoop(); MG.open('Poyga', 'chase', 'poyga');
      setBody('<div class="mgLoad">Yuklanmoqda…</div>');
      Promise.all([STATE.prem === null ? MG.prem() : Promise.resolve(STATE.prem), loadImages()]).then(menu);
    }
    function menu() {
      try { MS.loopOff('run'); } catch (e) {} stopLoop(); MG.unsub(); MG.info(''); MS.play('chase', 'poyga');
      var p = prog(), prem = !!STATE.prem;
      var h = '<div class="mgHero"><small>RIVOYAT</small><h2>🏇 Poyga</h2><p>Bo‘rilar ortingizdan quvmoqda! Savol chiqqanda 4 ta yo‘lakda A, B, C, D darvozalari turadi — otni barmoq bilan surib (yoki ‹ › tugmalari bilan) to‘g‘ri javob darvozasidan o‘ting. Xato darvozaga urilsangiz, bo‘rilar yaqinlashadi. Yo‘lda C, C+, B, B+, A qal‘alarida dam olasiz, marra — A+ qal‘asi.</p></div>';
      h += '<div class="mgH3">Mavzu</div><div class="pgChips">' + CATS.map(function (k) { return '<button type="button" class="pgChip' + (CATSEL === k ? ' on' : '') + '" data-c="' + k + '">' + E(k === 'all' ? 'Aralash' : CATN[k]) + '</button>'; }).join('') + '</div>';
      h += '<div class="mgH3">Bosqichlar</div><div class="mgLv">';
      for (var i = 1; i <= LV; i++) {
        var pm = !prem && i > FREE, lock = i > p.done + 1 && !pm, s = p.stars[i] || 0;
        h += '<button type="button" class="mgLb' + (lock ? ' lock' : '') + (i === p.done + 1 ? ' cur' : '') + '" data-l="' + i + '" data-p="' + (pm ? 1 : 0) + '" data-k="' + (lock ? 1 : 0) + '">' + (pm ? '👑' : i) + '<small>' + (s ? '★'.repeat(s) + '☆'.repeat(3 - s) : (pm ? 'Premium' : lock ? '🔒' : '☆☆☆')) + '</small></button>';
      }
      h += '</div>' + '' +
        '<p class="mgNote">Barcha bosqichlar bepul. Bosqich oshgan sari savollar ko‘p, bo‘rilar tezroq.</p>';
      setBody(h);
      Array.prototype.forEach.call(document.querySelectorAll('.pgChip'), function (b) { b.onclick = function () { CATSEL = b.dataset.c; LS.s('pg_cat', CATSEL); menu(); }; });
      Array.prototype.forEach.call(document.querySelectorAll('.mgLb'), function (b) {
        b.onclick = function () {
          if (b.dataset.p === '1') return MG.goPrem();
          if (b.dataset.k === '1') { MG.say('Avval oldingi bosqichni tugating'); return; }
          start(+b.dataset.l);
        };
      });
      if ($('pgPrem')) $('pgPrem').onclick = MG.goPrem;
    }

    /* ------------------------------------------------ savollar */
    function loadQs(lv, cat) {
      var needSrv = cat === 'all' || cat === 'nazar' || cat === 'asar';
      return Promise.all([CQ.loadPool(), needSrv ? CQ.api('game', { lv: lv, cat: cat }) : Promise.resolve({ ok: true, qs: [] })]).then(function (rr) {
        var base = rr[0] || [], sv = rr[1];
        if (sv && sv.locked) { STATE.prem = false; LS.s('cs_prem', 0); return { locked: true }; }
        var raw = sv && sv.ok ? (sv.qs || []) : null;
        if (raw && raw.length && sv.premium) LS.s('cs_q_' + cat, raw.slice(0, 90));
        if (!raw && needSrv && LS.g('cs_prem', 0)) raw = LS.g('cs_q_' + cat, null);
        var extra = (raw || []).map(CQ.srvQ).filter(Boolean);
        if ((cat === 'nazar' || cat === 'asar') && !extra.length) return { err: 'Savollarni yuklab bo‘lmadi. Internetni tekshiring.' };
        var pool = (cat === 'nazar' || cat === 'asar') ? extra : base.concat(extra);
        var c = cat && cat !== 'all' ? pool.filter(function (q) { return q.c === cat; }) : pool;
        if (c.length < 8) c = pool;
        if (!c.length) return { err: 'Savollar topilmadi.' };
        if (lv <= 3) { var easy = c.filter(function (q) { return q.d <= 2; }); if (easy.length >= 30) c = easy; }
        return { deck: CQ.byLevel ? CQ.byLevel(c, lv, 10) : shuffle(c) };
      });
    }

    /* ------------------------------------------------ o'yin holati */
    var GLOW = null, VIG = null;
    var G = null, raf = 0, last = 0, cv = null, cx = null, W = 0, H = 0, DPR = 1, ro = null, kd = null;
    function stopLoop() { try { MS.loopOff('run'); } catch (e) {} cancelAnimationFrame(raf); raf = 0; G = null; if (ro) { try { ro.disconnect(); } catch (e) {} ro = null; } if (kd) { document.removeEventListener('keydown', kd); kd = null; } }

    function start(lv) {
      var cat = CATSEL;
      setBody('<div class="mgLoad">Yo‘l tayyorlanmoqda…</div>');
      Promise.all([loadQs(lv, cat), loadImages()]).then(function (rr) {
        var r = rr[0];
        if (r.locked) { MG.say('Bu bosqich Premium obunachilar uchun 👑'); return menu(); }
        if (r.err) { MG.say(r.err); return menu(); }
        build(lv, cat, r.deck);
      });
    }

    /* ------------------------------------------------ geometriya (perspektiva) */
    var F = 1.2, DR = 0.30, DW = 1.5, DG0 = 3.4, LOOP = 14, BW = 0.5, DMAX = 12;
    var LC = [['#ff7b6e', '#c62f25'], ['#6aaeff', '#1d5fd0'], ['#4be08a', '#128a46'], ['#ffd04d', '#d18a00']];
    var SCI = { tree1: [0, 0, 274, 218, 0.62], tree2: [282, 50, 274, 168, 0.5], bush: [564, 98, 94, 120, 0.22], rock1: [666, 160, 162, 58, 0.1], rock2: [836, 167, 133, 51, 0.09], rock3: [977, 144, 146, 74, 0.15], grass: [1131, 120, 70, 98, 0.1] };
    var SCK = ['tree1', 'tree2', 'bush', 'rock1', 'rock2', 'rock3', 'grass', 'tree1', 'tree2', 'bush'];
    function HY() { return H * 0.36; }
    function FY0() { return H; }
    function sOf(d) { return F / (F + d); }
    function yOf(d) { var s = sOf(d); return HY() + (FY0() - HY()) * s; }
    function UW() { return W * 0.235; }
    function xOf(lat, d) { return W / 2 + (lat - (G ? G.cam : 0)) * UW() * sOf(d); }
    function rh() { return H * 0.55 * sOf(DR); }

    function build(lv, cat, deck) {
      var P = params(lv), ev = [], j, k;
      for (j = 0; j < 6; j++) { for (k = 0; k < P.seg; k++) ev.push({ t: 'q', st: 'wait' }); ev.push({ t: 'cas', idx: j, st: 'wait' }); }
      var h = '<div class="pgWrap"><div class="pgField" id="pgF"><canvas id="pgC"></canvas>' +
        '<div class="pgHud"><button type="button" class="pgBack" id="pgBack">‹</button><div class="pgGapW"><span>🐺</span><div class="pgGap"><i id="pgGi"></i></div></div><div class="pgRt" id="pgRt">' +
        NAMES.map(function (n, i) { return '<b data-i="' + i + '">' + n + '</b>'; }).join('<s></s>') + '</div></div><div class="pgNx" id="pgNx"></div><div class="pgBn" id="pgBn"></div>' +
        '<div class="pgCt" id="pgCt"><button type="button" id="pgL" aria-label="Chap">‹</button><button type="button" id="pgGo" class="go off">Javob ›</button><button type="button" id="pgR" aria-label="O‘ng">›</button></div></div><div class="pgPn" id="pgPn"></div></div>';
      setBody(h, true);
      $('pgBack').onclick = function () { stopLoop(); menu(); };
      cv = $('pgC'); cx = cv.getContext('2d');
      var sc = []; for (k = 0; k < 20; k++) sc.push({ side: k % 2 ? 1 : -1, lat: 2.5 + ((k * 37) % 17) / 17 * 3.2, z: k * (LOOP / 20) + ((k * 53) % 7) * 0.05, kind: SCK[(k * 3 + lv) % SCK.length] });
      G = { lv: lv, cat: cat, P: P, ev: ev, ei: 0, Z: 0, sv: 0.4, ph: 'run', rt: 0, gap: 78, deck: deck, di: 0, q: null, qLeft: 0, ok: 0, wrong: 0, streak: 0, best: 0, mist: [], parts: [], cas: -1, time: 0, shake: 0, flash: 0, over: false, rfr: 0, wfr: 0, endT: 0, hoofT: 0, hoofN: 0, growlT: 3, nearAnn: -1,
        rp: 0.5, li: 2, NL: 4, cam: 0, surge: 0, gz: 99, gst: '', gates: false, commit: false, res: null, segDone: 0, cpk: 0.28, cK: 0, lite: false, fpsT: 0, fpsN: 0, sc: sc, lp: null, dustT: 0, sel: -1 };
      fit(); hudUpd(); panelWait('🏇 Yo‘l ochiq… oldinda darvozalar!');
      try { ro = new ResizeObserver(function () { if ($('pgF')) fit(); }); ro.observe($('pgF')); } catch (e) {}
      MG.sub(function () { stopLoop(); menu(); });
      MG.info('🔥 0'); MS.play('chase', 'poyga');
      bindInput();
      var gg0 = G; setTimeout(function () { if (G === gg0) { try { MS.sfx('howl'); } catch (e) {} } }, 1400);
      last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
      banner(lv + '-bosqich');
    }
    function fit() {
      var f = $('pgF'); if (!f || !cv) return;
      DPR = Math.min(2, window.devicePixelRatio || 1); W = f.clientWidth; H = f.clientHeight;
      if (W < 50 || H < 50) return;
      cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); cv.style.width = W + 'px'; cv.style.height = H + 'px';
      cx.setTransform(DPR, 0, 0, DPR, 0, 0); VIG = null;
    }
    function banner(t, sub) { var b = $('pgBn'); if (!b) return; b.innerHTML = '<b>' + E(t) + '</b>' + (sub ? '<span>' + E(sub) + '</span>' : ''); b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }

    /* ------------------------------------------------ boshqaruv: surish, tugmalar, klaviatura */
    function steer(dl) { var g = G; if (!g || g.ph === 'caught' || g.ph === 'win' || g.ph === 'rest') return; setLane(g.li + dl); }
    function setLane(i) {
      var g = G; if (!g) return; var n = g.gates && (g.ph === 'ask' || g.ph === 'dash') ? g.NL : 4;
      i = clamp(i, 0, n - 1); if (g.ph === 'dash') return;
      if (i !== g.li) { g.li = i; try { MS.sfx('hoof0'); } catch (e) {} }
    }
    function laneLat(i, n) { return i - (n - 1) / 2; }
    function curLane() { var g = G; return clamp(Math.round(g.rp + (g.NL - 1) / 2), 0, g.NL - 1); }
    function doCommit() { var g = G; if (!g || g.ph !== 'ask' || g.commit) return; g.commit = true; g.ph = 'dash'; }
    function bindInput() {
      var f = $('pgF'), sx = 0, sl = 0, on = false;
      f.addEventListener('pointerdown', function (e) { if (e.target.closest && e.target.closest('button')) return; on = true; sx = e.clientX; sl = G ? G.li : 0; try { f.setPointerCapture(e.pointerId); } catch (x) {} });
      f.addEventListener('pointermove', function (e) { if (!on || !G) return; var u = UW() * sOf(DR) * 0.85; setLane(sl + Math.round((e.clientX - sx) / u)); });
      var off = function () { on = false; }; f.addEventListener('pointerup', off); f.addEventListener('pointercancel', off);
      $('pgL').onclick = function () { steer(-1); }; $('pgR').onclick = function () { steer(1); }; $('pgGo').onclick = doCommit;
      kd = function (e) { if (!G) return; if (e.key === 'ArrowLeft') { steer(-1); e.preventDefault(); } else if (e.key === 'ArrowRight') { steer(1); e.preventDefault(); } else if ((e.key === 'Enter' || e.key === ' ') && G.ph === 'ask') { doCommit(); e.preventDefault(); } };
      document.addEventListener('keydown', kd);
    }

    /* ------------------------------------------------ HUD / panel */
    function leftQs() { var left = 0, cs = null; for (var q = G.ei; q < G.ev.length; q++) { var e = G.ev[q]; if (e.t === 'cas') { cs = e; break; } if (e.t === 'q' && e.st !== 'done') left++; } return { left: left, cs: cs }; }
    function hudUpd() {
      if (!G || !$('pgGi')) return;
      var g = clamp(G.gap, 0, 100); var gi = $('pgGi'); gi.style.width = g + '%'; gi.style.background = g > 55 ? '#4ade80' : g > 28 ? '#fbbf24' : '#ef4444';
      var nx = $('pgNx'); if (nx) { var r = leftQs(), cs = r.cs, left = r.left;
        nx.innerHTML = cs && G.ph !== 'win' ? '🏁 <b>' + (cs.idx + 1) + '-marra:</b> ' + NAMES[cs.idx] + ' qal‘asi' + (G.ph === 'rest' ? '' : ' • ' + (left > 0 ? left + ' ta savol qoldi' : 'yaqin!')) : ''; }
      var bs = document.querySelectorAll('#pgRt b');
      Array.prototype.forEach.call(bs, function (b, i) { b.className = i < G.cas + 1 ? 'on' : (i === G.cas + 1 ? 'nx' : ''); });
    }
    function panelWait(t) { var p = $('pgPn'); if (p) p.innerHTML = '<div class="pgWait">' + t + '</div>'; }
    function nextQ() {
      var g = G; if (!g) return;
      if (g.di >= g.deck.length) { g.deck = shuffle(g.deck); g.di = 0; }
      var src = g.deck[g.di++], idx = src.o.map(function (_, i) { return i; });
      if (idx.length > 4) { var wr = shuffle(idx.filter(function (i) { return i !== src.a; })).slice(0, 3); idx = wr.concat([src.a]); }
      idx = shuffle(idx);
      g.q = { q: src.q, m: src.m || '', e: src.e, o: idx.map(function (i) { return src.o[i]; }), a: idx.indexOf(src.a), done: false, raw: src };
      g.NL = clamp(g.q.o.length, 2, 4); g.qLeft = g.P.qt; g.commit = false; g.res = null;
      g.li = clamp(Math.round(g.rp + (g.NL - 1) / 2), 0, g.NL - 1); g.sel = -1;
      g.gates = true; g.gz = DG0; g.gst = 'in';
      var L = 'ABCD';
      $('pgPn').innerHTML = '<div class="pgTm"><i id="pgTi"></i></div>' + (g.q.m ? '<blockquote class="pgM">' + E(g.q.m) + '</blockquote>' : '') + '<div class="pgQt">' + E(g.q.q) + '</div><div class="pgOpts">' +
        g.q.o.map(function (t, i) { return '<button type="button" class="pgOpt" data-i="' + i + '"><b>' + L[i] + '</b><span>' + E(t) + '</span></button>'; }).join('') + '</div><div id="pgEx"></div>';
      Array.prototype.forEach.call($('pgPn').querySelectorAll('.pgOpt'), function (b) { b.onclick = function () { if (g.ph !== 'ask' || g.commit) return; g.li = +b.dataset.i; doCommit(); }; });
      g.ph = 'ask'; selUpd(true);
    }
    function selUpd(force) {
      var g = G; if (!g || !g.q) return; var cl = (g.ph === 'ask' || g.ph === 'dash') ? curLane() : -1; if (!force && cl === g.sel) return; g.sel = cl;
      Array.prototype.forEach.call(document.querySelectorAll('#pgPn .pgOpt'), function (b, i) { b.classList.toggle('sel', i === cl); });
      var go = $('pgGo'); if (go) { go.classList.toggle('off', g.ph !== 'ask' || g.commit); go.textContent = cl >= 0 ? 'Javob: ' + 'ABCD'[cl] + ' ›' : 'Javob ›'; go.style.background = cl >= 0 ? 'linear-gradient(135deg,' + LC[cl][0] + ',' + LC[cl][1] + ')' : ''; }
    }
    function evaluate() {
      var g = G; if (!g || !g.q || g.q.done) return; var q = g.q; q.done = true;
      var i = curLane(), ok = i === q.a, ev = g.ev[g.ei];
      var opts = $('pgPn').querySelectorAll('.pgOpt');
      Array.prototype.forEach.call(opts, function (b, k) { b.disabled = true; b.classList.remove('sel'); if (k === q.a) b.classList.add('ok'); else if (k === i) b.classList.add('bad'); });
      var ex = $('pgEx'); if (ex) ex.innerHTML = (ok ? '' : '<div class="pgAns">To‘g‘ri javob: <b>' + E(q.o[q.a]) + '</b></div>') + (q.e ? '<div class="pgExp">' + E(q.e) + '</div>' : '');
      g.res = { lane: i, ok: ok, t: 0 }; g.lp = { t: 0 };
      try { if (ok) MS.sfx('ok'); } catch (e) {}
      ev.st = 'done'; g.segDone++;
      if (ok) {
        g.ok++; g.streak++; g.best = Math.max(g.best, g.streak); var gain = 9 + Math.min(8, g.streak * 2); g.gap = Math.min(100, g.gap + gain);
        try { MS.sfx('jump'); setTimeout(function () { try { MS.sfx('neighS'); } catch (e) {} }, 260); } catch (e) {} pop('+' + gain, '#7CFFB0'); if (g.streak === 3 || g.streak === 6 || g.streak === 10) banner('Ajoyib! 🔥' + g.streak, 'Ketma-ket to‘g‘ri javoblar');
        g.ph = 'pass'; g.surge = 1;
        for (var k = 0; k < 16; k++) spawn({ x: xOf(laneLat(i, g.NL), DR), y: yOf(DR) - H * 0.18, vx: (Math.random() - 0.5) * 220, vy: -60 - Math.random() * 120, life: 0, max: 0.7 + Math.random() * 0.4, r: 2 + Math.random() * 2.5, col: k % 2 ? '#ffe08a' : '#7CFFB0', g: 1 });
      } else {
        g.wrong++; g.streak = 0; g.mist.push({ q: q.q, a: q.o[q.a], e: q.e });
        try { MS.sfx('fall'); } catch (e) {} g.gap -= g.P.pen; g.surge = -1; pop('−' + Math.round(g.P.pen), '#ff6b6b'); g.shake = 0.35; g.flash = 0.35; g.ph = 'crash';
        banner('Darvozaga urildingiz!', 'Bo‘rilar yaqinlashdi');
        for (var k2 = 0; k2 < 14; k2++) spawn({ x: xOf(laneLat(i, g.NL), DR) + (Math.random() - 0.5) * 40, y: yOf(DR) - H * 0.12, vx: (Math.random() - 0.5) * 300, vy: -40 - Math.random() * 200, life: 0, max: 0.6 + Math.random() * 0.4, r: 2.5 + Math.random() * 3, col: k2 % 2 ? '#8b5a2b' : LC[Math.min(i, 3)][0], g: 1 });
      }
      g.ei++; MG.info('🔥 ' + g.streak); selUpd(true);
    }

    /* ------------------------------------------------ update */
    function spawn(p) { if (G.parts.length < (G.lite ? 28 : 70)) G.parts.push(p); }
    function pop(t, col) { var g = G; if (!g) return; g.parts.push({ x: xOf(g.rp, DR), y: yOf(DR) - rh() * 0.9, vx: 0, vy: -55, life: 0, max: 1.1, r: 0, txt: t, col: col, big: 1 }); }
    function landFx() { var g = G; if (!g) return; try { MS.sfx('land'); } catch (e) {} for (var i = 0; i < 9; i++) spawn({ x: xOf(g.rp, DR) + (Math.random() - 0.5) * W * 0.12, y: yOf(DR), vx: (Math.random() - 0.5) * 120, vy: 30 + Math.random() * 60, life: 0, max: 0.5 + Math.random() * 0.3, r: 2.5 + Math.random() * 3.5, col: '#b89a72', g: 0 }); }
    function nearCheck() {
      var g = G; if (!g) return; var r = leftQs(), cs = r.cs;
      if (!cs || g.nearAnn === cs.idx || r.left > 1) return;
      if (r.left === 1) { g.nearAnn = cs.idx; banner((cs.idx + 1) + '-marra yaqin!', NAMES[cs.idx] + ' qal‘asiga bitta savol qoldi'); try { MS.sfx('horn'); } catch (e) {} }
    }
    function caught() {
      var g = G; if (!g || g.ph === 'caught') return;
      g.ph = 'caught'; g.gap = 0; g.endT = 0; g.flash = 0.6; g.shake = 0.5; g.gates = false; selUpd(true);
      banner('Bo‘rilar yetib oldi!', ''); try { MS.sfx('growl'); setTimeout(function () { MS.sfx('bark'); MS.sfx('groan'); }, 300); } catch (e) {}
      panelWait('🐺 Bo‘rilar sizni quvib yetdi…');
    }
    function update(dt) {
      var g = G, P = g.P; g.time += dt; var ph = g.ph;
      if (g.shake > 0) g.shake -= dt; if (g.flash > 0) g.flash -= dt;
      g.surge *= Math.exp(-dt * 1.6);
      g.fpsT += dt; g.fpsN++; if (g.fpsT > 2) { g.lite = g.fpsN / g.fpsT < 38; g.fpsT = 0; g.fpsN = 0; }
      // tezlik maqsadi
      var tv = 2.2;
      if (ph === 'ask') tv = 0.7; else if (ph === 'dash') tv = 3.6; else if (ph === 'pass') tv = 3.0; else if (ph === 'crash') tv = 0.9; else if (ph === 'rest' || ph === 'win') tv = 0; else if (ph === 'caught') tv = 0.2; else if (ph === 'carr') tv = g.cK > 0.93 ? 0 : (g.cK > 0.8 ? 0.6 : 2.4);
      g.sv += (tv - g.sv) * Math.min(1, dt * (ph === 'dash' ? 5 : 2.6)); g.Z += g.sv * dt;
      var vr = clamp(g.sv / 3, 0, 1.2);
      g.rfr += dt * (ph === 'rest' || ph === 'win' ? 2 : (4 + 10 * vr)); g.wfr += dt * (9 + 5 * (1 - g.gap / 100));
      // yo'lak bo'yicha siljish
      var n = g.gates && (ph === 'ask' || ph === 'dash') ? g.NL : 4, tl = laneLat(clamp(g.li, 0, n - 1), n);
      g.rp += (tl - g.rp) * Math.min(1, dt * 9); g.cam += (g.rp * 0.4 - g.cam) * Math.min(1, dt * 4);
      // ovoz
      /* v213: 3D burilish — kamera yo'lakka qarab egiladi (yo'l egrilanadi, ufq qiyshayadi) */
      { var nLn = g.gates && (ph === 'ask' || ph === 'dash') ? g.NL : 4, dlat = laneLat(clamp(g.li, 0, nLn - 1), nLn) - g.rp, ty = clamp(dlat * 0.16, -0.34, 0.34); if (ph === 'crash') ty = (g.yawC = g.yawC || (Math.random() < 0.5 ? -0.3 : 0.3)); else g.yawC = 0; if (ph === 'rest' || ph === 'win' || ph === 'caught') ty = 0;
        g.yaw = (g.yaw || 0) + (ty - (g.yaw || 0)) * Math.min(1, dt * (ph === 'crash' ? 9 : 4.5)); g.bob = (g.bob || 0) + dt * (4 + 8 * clamp(g.sv / 3, 0, 1)); }
      var _runN = (ph === 'run' || ph === 'ask' || ph === 'dash' || ph === 'pass' || ph === 'carr') && g.sv > 0.3, _lp = false;
      try { if (_runN) { _lp = MS.loopOn('run', clamp(0.85 + 0.35 * vr, 0.8, 1.25)); if (_lp) { g.neighT = (g.neighT == null ? 3 : g.neighT) - dt; if (g.neighT <= 0) { MS.sfx('neighS'); g.neighT = 5 + Math.random() * 5; } } } else MS.loopOff('run'); } catch (e) {}
      if (_runN && !_lp) { g.hoofT -= dt; if (g.hoofT <= 0) { try { MS.sfx('hoof' + (g.hoofN++ % 3)); } catch (e) {} g.hoofT = clamp(0.36 - 0.2 * vr, 0.12, 0.36); } }
      if (g.gap < 32 && ph !== 'caught' && ph !== 'win' && ph !== 'rest') { g.growlT -= dt; if (g.growlT <= 0) { try { MS.sfx('growl'); } catch (e) {} g.growlT = 2.2 + Math.random() * 1.6; } }
      // qal'a kattalashishi
      var r = leftQs(), segN = P.seg, kT = 0.28 + 0.34 * clamp(g.segDone / segN, 0, 1); if (ph === 'carr' || ph === 'rest' || ph === 'win') kT = 1.0;
      g.cpk += (kT - g.cpk) * Math.min(1, dt * (ph === 'carr' ? 1.1 : 1.6)); g.cK = g.cpk;
      if (ph === 'run') {
        g.rt += dt; var nx = g.ev[g.ei];
        if (nx && nx.t === 'q' && g.rt > 0.9) { nextQ(); }
        else if (nx && nx.t === 'cas') { g.ph = 'carr'; g.rt = 0; }
      } else if (ph === 'ask') {
        if (g.gst === 'in') { g.gz -= g.sv * dt * 1.6 + 0.3 * dt; if (g.gz <= DW) { g.gz = DW; g.gst = 'wait'; } }
        else { g.gz = DW + Math.sin(g.time * 2.2) * 0.015; g.qLeft -= dt; g.gap -= P.drain * dt;
          var ti = $('pgTi'); if (ti) { var f = clamp(g.qLeft / P.qt, 0, 1); ti.style.width = (f * 100) + '%'; ti.style.background = f > 0.5 ? '#4ade80' : f > 0.25 ? '#fbbf24' : '#ef4444'; }
          if (g.qLeft <= 0) { banner('Vaqt tugadi!'); doCommit(); } }
        selUpd(false);
      } else if (ph === 'dash') {
        g.gz -= Math.max(1.3, g.sv * 0.55) * dt; selUpd(false);
        if (g.gz <= DR) { g.gz = DR; evaluate(); }
      } else if (ph === 'pass') {
        g.lp.t += dt; g.gz -= g.sv * dt;
        if (g.lp.t >= 0.85) { g.ph = 'run'; g.rt = 0; g.gates = false; g.li = clamp(Math.round(g.rp + 1.5), 0, 3); landFx(); g.shake = 0.1; selUpd(true); nearCheck(); }
      } else if (ph === 'crash') {
        g.lp.t += dt; g.gz -= g.sv * dt;
        if (g.lp.t >= 1.0) { g.ph = 'run'; g.rt = -0.5; g.gates = false; g.li = clamp(Math.round(g.rp + 1.5), 0, 3); nearCheck(); selUpd(true); if (g.gap <= 0) caught(); }
      } else if (ph === 'carr') {
        g.rt += dt;
        if (g.cK > 0.96 && g.sv < 0.12) { var c = g.ev[g.ei]; c.st = 'rest'; g.cas = c.idx; g.rt = 0; g.segDone = 0; g.ph = c.idx === 5 ? 'win' : 'rest'; hudUpd();
          if (c.idx === 5) { banner('6-marra: A+ qal‘asi!', 'Siz bo‘rilardan qutuldingiz'); g.flash = 0; try { MS.sfx('horn'); } catch (e) {} }
          else { banner((c.idx + 1) + '-marra: ' + NAMES[c.idx] + ' qal‘asi', 'Dam olasiz, suv ichasiz 💧'); try { MS.sfx('horn'); setTimeout(function () { MS.sfx('water'); }, 700); } catch (e) {} }
          panelWait(c.idx === 5 ? '🏆 Marra! Tabriklaymiz!' : '💧 ' + NAMES[c.idx] + ' qal‘asida dam olyapsiz…'); }
      } else if (ph === 'rest') {
        g.rt += dt; g.gap = Math.min(100, g.gap + dt * 60);
        if (Math.random() < dt * 7) spawn({ x: xOf(g.rp, DR) + (Math.random() - 0.5) * W * 0.2, y: yOf(DR) - rh() * 0.7, vx: (Math.random() - 0.5) * 20, vy: -30 - Math.random() * 30, life: 0, max: 1.2, r: 0, txt: '💧' });
        if (g.rt > 2.7) { g.ei++; g.ph = 'run'; g.rt = 0; g.cpk = 0.28; panelWait('🏇 Yo‘l davom etadi… oldinda darvozalar!'); }
      } else if (ph === 'win') {
        g.rt += dt;
        if (Math.random() < dt * 22) spawn({ x: Math.random() * W, y: H * 0.1 + Math.random() * H * 0.4, vx: (Math.random() - 0.5) * 40, vy: 20 + Math.random() * 40, life: 0, max: 1.6, r: 0, txt: ['✨', '⭐', '🎉'][Math.floor(Math.random() * 3)] });
        if (g.rt > 3.0 && !g.over) { g.over = true; finish(true); }
      } else if (ph === 'caught') {
        g.endT += dt; if (g.endT > 2.2 && !g.over) { g.over = true; finish(false); }
      }
      if ((ph === 'run' || ph === 'ask' || ph === 'dash') && g.gap <= 0 && !g.over) caught();
      // chang
      g.dustT -= dt; if (g.sv > 0.5 && ph !== 'caught' && g.dustT <= 0) { g.dustT = g.lite ? 0.1 : 0.05; var rx = xOf(g.rp, DR), ry = yOf(DR); spawn({ x: rx + (Math.random() - 0.5) * rh() * 0.28, y: ry - 2, vx: (Math.random() - 0.5) * 90, vy: 25 + g.sv * 22 + Math.random() * 30, life: 0, max: 0.45 + Math.random() * 0.25, r: 2 + Math.random() * 3.5, col: Math.random() < 0.5 ? '#b59a74' : '#8d7656', g: 0 }); }
      for (var pi = g.parts.length - 1; pi >= 0; pi--) { var p = g.parts[pi]; p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (!p.txt && p.g) p.vy += 320 * dt; if (p.life > p.max) g.parts.splice(pi, 1); }
      hudUpd();
    }

    /* ------------------------------------------------ chizish */
    function px(n) { return Math.round(n); }
    function frac(v) { return v - Math.floor(v); }
    function tileX(im, scroll, y, h, alpha, mirror) {
      if (!im) return; var w = im.width * h / im.height; if (w < 10) return;
      var off = ((scroll % (2 * w)) + 2 * w) % (2 * w), x = -off, k = 0;
      cx.globalAlpha = alpha == null ? 1 : alpha;
      while (x < W) {
        var flip = mirror && (k % 2 === 1);
        if (flip) { cx.save(); cx.translate(x + w, 0); cx.scale(-1, 1); cx.drawImage(im, 0, y, w, h); cx.restore(); } else cx.drawImage(im, x, y, w, h);
        x += w; k++;
      }
      cx.globalAlpha = 1;
    }
    function quad(l0, s0, l1, s1, y0, y1) { var c = G.cam, u = UW(), h = W / 2; cx.moveTo(h + (l0 - c) * u * s0, y0); cx.lineTo(h + (l1 - c) * u * s0, y0); cx.lineTo(h + (l1 - c) * u * s1, y1); cx.lineTo(h + (l0 - c) * u * s1, y1); cx.closePath(); }
    function drawRoad(g) {
      var hy = HY(), fy0 = FY0();
      var gg = cx.createLinearGradient(0, hy, 0, H); gg.addColorStop(0, '#6a5898'); gg.addColorStop(0.22, '#5c6a3d'); gg.addColorStop(1, '#34431f'); cx.fillStyle = gg; cx.fillRect(0, hy - 1, W, H - hy + 2);
      var sF = sOf(DMAX), sB = sOf(90); cx.fillStyle = '#9d7c56'; cx.beginPath(); quad(-2.1, sB, 2.1, 1, hy + (fy0 - hy) * sB, fy0); cx.fill();
      var off = g.Z % (2 * BW), n = Math.ceil(DMAX / BW) + 2, k, d0, d1, s0, s1, y0, y1;
      cx.fillStyle = '#8f7049'; cx.beginPath();
      for (k = 0; k < n; k++) { if (k % 2) continue; d0 = k * BW - off; d1 = d0 + BW; if (d1 <= 0 || d0 > DMAX) continue; d0 = Math.max(0, d0); s0 = sOf(d0); s1 = sOf(d1); y0 = hy + (fy0 - hy) * s0; y1 = hy + (fy0 - hy) * s1; quad(-2.1, s1, 2.1, s0, y1, y0); }
      cx.fill();
      // yo'lak chiziqlari (qirqma)
      cx.fillStyle = 'rgba(255,240,200,.32)'; cx.beginPath();
      for (k = 0; k < n; k++) { if (k % 2) continue; d0 = k * BW - off; d1 = d0 + BW * 0.7; if (d1 <= 0 || d0 > DMAX) continue; d0 = Math.max(0, d0); s0 = sOf(d0); s1 = sOf(d1); y0 = hy + (fy0 - hy) * s0; y1 = hy + (fy0 - hy) * s1;
        for (var ln = -1; ln <= 1; ln++) quad(ln - 0.022, s1, ln + 0.022, s0, y1, y0); }
      cx.fill();
      // yo'l chetlari
      cx.fillStyle = 'rgba(70,45,25,.55)'; cx.beginPath(); quad(-2.16, sF, -2.06, 1, hy + (fy0 - hy) * sF, fy0); quad(2.06, sF, 2.16, 1, hy + (fy0 - hy) * sF, fy0); cx.fill();
      // tuman — ufqda xira
      var fg = cx.createLinearGradient(0, hy, 0, hy + H * 0.26); fg.addColorStop(0, 'rgba(120,95,175,.8)'); fg.addColorStop(1, 'rgba(120,95,175,0)'); cx.fillStyle = fg; cx.fillRect(0, hy - 1, W, H * 0.26 + 1);
    }
    function drawLaneGlow(g) {
      if (!g.gates || g.res || (g.ph !== 'ask' && g.ph !== 'dash')) return; var cl = curLane(), n = g.NL, lat = g.rp, d = Math.max(g.gz, DR), s0 = sOf(d), y0 = yOf(d);
      var gr = cx.createLinearGradient(0, y0, 0, H); gr.addColorStop(0, LC[cl][0]); gr.addColorStop(1, LC[cl][1]);
      cx.globalAlpha = 0.2 + 0.07 * Math.sin(g.time * 5); cx.fillStyle = gr; cx.beginPath(); quad(lat - 0.5, s0, lat + 0.5, 1, y0, H); cx.fill(); cx.globalAlpha = 1;
    }
    function drawCastle(g) {
      var c = null, q; for (q = g.ei; q < g.ev.length; q++) if (g.ev[q].t === 'cas') { c = g.ev[q]; break; } if (!c) return;
      var im = IM && IM['q' + c.idx]; if (!im) return; var k = g.cK, tt = clamp((k - 0.28) / 0.72, 0, 1);
      var by = lerp(HY() + H * 0.012, H * 0.70, Math.pow(tt, 1.6)), h = H * CASH[c.idx] * 0.85 * k, w = im.width * h / im.height, sx = W / 2 - g.cam * UW() * 0.18 * (1 - tt * 0.6);
      var al = lerp(0.72, 1, tt);
      if (c.idx === 5) { var pul = 0.5 + 0.5 * Math.sin(g.time * 3); var rg = cx.createRadialGradient(sx, by - h * 0.55, 8, sx, by - h * 0.55, h * 0.95 + 16); rg.addColorStop(0, 'rgba(255,214,90,' + (0.26 + 0.14 * pul) * al + ')'); rg.addColorStop(1, 'rgba(255,214,90,0)'); cx.fillStyle = rg; cx.fillRect(sx - h * 1.2, by - h * 1.6, h * 2.4, h * 2.2); }
      cx.fillStyle = 'rgba(0,0,0,' + 0.3 * al + ')'; cx.beginPath(); cx.ellipse(sx, by + 2, w * 0.5, Math.max(2, h * 0.05), 0, 0, 7); cx.fill();
      cx.globalAlpha = al; cx.drawImage(im, sx - w / 2, by - h + h * 0.04, w, h); cx.globalAlpha = 1;
      if (tt > 0.5) {
        cx.globalAlpha = clamp((tt - 0.5) / 0.3, 0, 1);
        cx.font = '800 ' + px(H * 0.046) + 'px Georgia,serif'; cx.textAlign = 'center'; var lb = (c.idx + 1) + '-marra · ' + NAMES[c.idx], tw = cx.measureText(lb).width + H * 0.06, ty = by - h - H * 0.075; if (ty < H * 0.1) ty = H * 0.1;
        cx.fillStyle = 'rgba(8,16,50,.78)'; cx.strokeStyle = '#d9a93a'; cx.lineWidth = 1.5; cx.beginPath(); if (cx.roundRect) cx.roundRect(sx - tw / 2, ty, tw, H * 0.065, H * 0.02); else cx.rect(sx - tw / 2, ty, tw, H * 0.065); cx.fill(); cx.stroke();
        cx.fillStyle = '#ffe08a'; cx.fillText(lb, sx, ty + H * 0.048); cx.globalAlpha = 1;
      }
    }
    function drawScenery(g) {
      var im = IM && IM.sc; if (!im) return; var arr = [], i, o, d, lim = g.lite ? 12 : g.sc.length;
      for (i = 0; i < lim; i++) { o = g.sc[i]; d = ((o.z - g.Z) % LOOP + LOOP) % LOOP; if (d < 0.04) continue; arr.push([d, o]); }
      arr.sort(function (a, b) { return b[0] - a[0]; });
      for (i = 0; i < arr.length; i++) {
        d = arr[i][0]; o = arr[i][1]; var s = sOf(d), a = SCI[o.kind], hh = H * a[4] * s * 1.15 * (o.kind.indexOf('tree') === 0 ? 1 : 1), ww = hh * a[2] / a[3], x = xOf(o.side * o.lat, d), y = yOf(d);
        if (x < -ww || x > W + ww) continue;
        cx.globalAlpha = clamp(1.25 - d / 11, 0.25, 1); cx.drawImage(im, a[0], a[1], a[2], a[3], x - ww / 2, y - hh, ww, hh);
      }
      cx.globalAlpha = 1;
    }
    function drawGates(g, front) {
      if (!g.gates) return; var n = g.NL, i, lat, d = g.gz, s, xc, yb, gw, gh, a = 1, pw, bh, by, col;
      if (front ? d > DR : d <= DR) return; if (d < -0.2) return;
      s = sOf(d); yb = yOf(d); gw = UW() * 0.9 * s; gh = UW() * 3.1 * s;
      if (d < DR) a = clamp(1 - (DR - d) / 0.45, 0, 1); if (a <= 0.02) return;
      for (i = 0; i < n; i++) {
        var broken = g.res && !g.res.ok && g.res.lane === i; if (broken) continue;
        lat = laneLat(i, n); xc = xOf(lat, d); col = LC[i]; var win = g.res && g.res.ok && i === g.res.lane;
        cx.save(); cx.globalAlpha = a;
        cx.fillStyle = col[0]; cx.globalAlpha = a * 0.22; cx.beginPath(); cx.ellipse(xc, yb, gw * 0.6, gw * 0.13, 0, 0, 7); cx.fill(); cx.globalAlpha = a;
        pw = Math.max(2, gw * 0.07); cx.fillStyle = '#6b4423'; cx.fillRect(xc - gw / 2 - pw / 2, yb - gh, pw, gh); cx.fillRect(xc + gw / 2 - pw / 2, yb - gh, pw, gh);
        bh = gh * 0.30; by = yb - gh; var gr = cx.createLinearGradient(0, by, 0, by + bh); gr.addColorStop(0, col[0]); gr.addColorStop(1, col[1]);
        cx.fillStyle = gr; cx.strokeStyle = win ? '#fff6b0' : '#e8c15a'; cx.lineWidth = Math.max(1, gw * (win ? 0.05 : 0.028)); cx.beginPath(); if (cx.roundRect) cx.roundRect(xc - gw / 2, by, gw, bh, bh * 0.22); else cx.rect(xc - gw / 2, by, gw, bh); cx.fill(); cx.stroke();
        cx.font = '800 ' + Math.max(8, px(bh * 0.74)) + 'px Georgia,serif'; cx.textAlign = 'center'; cx.lineWidth = Math.max(1.5, bh * 0.1); cx.strokeStyle = 'rgba(0,0,0,.55)'; cx.strokeText('ABCD'[i], xc, by + bh * 0.76); cx.fillStyle = '#fff'; cx.fillText('ABCD'[i], xc, by + bh * 0.76);
        if (win) { cx.globalAlpha = a * (0.35 + 0.25 * Math.sin(g.time * 14)); cx.fillStyle = '#ffe9a0'; cx.fillRect(xc - gw / 2, by - 2, gw, gh + 2); }
        cx.restore();
      }
    }
    function drawRider(g) {
      var ph = g.ph, key = 'ot3', jy = 0, rot = 0, al = 1, sy = 1, x = xOf(g.rp, DR), fy = yOf(DR), hh = rh(), spd = clamp(g.sv / 3, 0, 1), phase = g.rfr * Math.PI / 2;
      var lean = clamp((laneLat(clamp(g.li, 0, (g.gates && (ph === 'ask' || ph === 'dash') ? g.NL : 4) - 1), g.gates && (ph === 'ask' || ph === 'dash') ? g.NL : 4) - g.rp) * 0.16, -0.3, 0.3);
      if (ph !== 'rest' && ph !== 'win' && ph !== 'caught') { var amp = 0.35 + 0.65 * spd; key = Math.sin(phase) > 0 ? 'ot3' : 'ot4'; jy = Math.abs(Math.sin(phase)) * H * 0.016 * amp; sy = 1 + 0.02 * Math.sin(2 * phase) * amp; rot = lean; }
      if (ph === 'pass') { key = 'ot1'; var t = clamp(g.lp.t / 0.8, 0, 1); jy = Math.sin(Math.PI * t) * H * 0.13; rot = lean; }
      if (ph === 'crash') { key = 'ot2'; var tc = clamp(g.lp.t / 0.9, 0, 1); jy = Math.sin(Math.PI * Math.min(1, tc * 1.3)) * H * 0.04; rot = lean + Math.sin(Math.PI * tc) * 0.08; }
      if (ph === 'rest' || ph === 'win') { key = Math.sin(g.time * 3) > 0 ? 'ot3' : 'ot4'; jy = Math.abs(Math.sin(g.time * 2)) * H * 0.006; }
      if (ph === 'caught') { key = 'ot2'; var tw = clamp(g.endT / 1.2, 0, 1); al = 1 - tw * 0.4; jy = -tw * H * 0.02; }
      var im = IM && IM[key]; if (!im) return; var iw = hh * im.width / im.height;
      cx.save(); cx.globalAlpha = 0.38; cx.fillStyle = '#000'; cx.beginPath(); cx.ellipse(x, fy + 1, iw * 0.3 * (1 - jy / (H * 0.5)), hh * 0.05, 0, 0, 7); cx.fill();
      cx.globalAlpha = al; cx.translate(x, fy - jy); cx.rotate(rot); cx.scale(1, sy); cx.drawImage(im, -iw / 2, -hh * 0.98, iw, hh); cx.restore();
    }
    function drawWolves(g) {
      var i1 = IM && IM.w1, i2 = IM && IM.w2; if (!i1 || !i2) return;
      var p = 1 - clamp(g.gap, 0, 100) / 100, ct = g.ph === 'caught' ? clamp(g.endT / 0.9, 0, 1) : 0;
      var dw = lerp(-0.42, DR - 0.04, Math.pow(p, 0.85)), s = sOf(dw), fy = yOf(dw), ww = H * 0.25 * s;
      var cfg = [[-1.3, 0], [1.35, 1], [0.05, 2]];
      for (var ci = 0; ci < (g.gap < 45 || ct ? 3 : 2); ci++) {
        var c = cfg[ci], im = (Math.floor(g.wfr * 0.5 + c[1]) % 2) ? i2 : i1, w = ww * (ci === 2 ? 0.86 : 1), h = w * im.height / im.width, lat = c[0] * (1 - 0.3 * p) * (1 - ct * 0.5);
        var x = xOf(lat, dw), y = fy - Math.abs(Math.sin(g.wfr * 0.9 + ci * 1.7)) * H * 0.03 - ct * Math.sin(ct * Math.PI) * H * 0.12;
        cx.fillStyle = 'rgba(0,0,0,.3)'; cx.beginPath(); cx.ellipse(x, fy + 2, w * 0.36, h * 0.06, 0, 0, 7); cx.fill();
        cx.save(); cx.translate(x, y); if (c[0] > 0) cx.scale(-1, 1); cx.drawImage(im, -w / 2, -h, w, h); cx.restore();
      }
      if (g.ph === 'caught') { var wo = IM.wo; if (wo) { var hh = H * lerp(0.25, 1.15, ct * ct), wd = hh * wo.width / wo.height; cx.globalAlpha = clamp(ct * 1.6, 0, 1); cx.drawImage(wo, W / 2 - wd / 2, H * 1.02 - hh, wd, hh); cx.globalAlpha = 1; } }
    }
    function draw() {
      var g = G; if (!g || !cx || W < 50) return;
      var ph = g.ph, hy = HY();
      cx.save();
      if (g.shake > 0) cx.translate((Math.random() - 0.5) * 7 * g.shake * 3, (Math.random() - 0.5) * 5 * g.shake * 3);
      { var yw = g.yaw || 0, pvx = W / 2, pvy = yOf(DR), zs = 1 + Math.min(0.1, Math.abs(yw) * 0.28) + 0.012;
        cx.translate(pvx, pvy); cx.rotate(-yw * 0.2); cx.transform(1, 0, -yw * 0.55, 1, 0, 0); cx.scale(zs, zs); cx.translate(-pvx, -pvy + Math.sin(g.bob || 0) * H * 0.0022); }
      // osmon
      if (IM && IM.sky) { var sc = Math.max(W / IM.sky.width, hy * 1.3 / IM.sky.height) * 1.14; cx.drawImage(IM.sky, (W - IM.sky.width * sc) / 2 - Math.sin(g.time * 0.05) * (IM.sky.width * sc - W) * 0.4 - g.cam * 12, -IM.sky.height * sc * 0.06, IM.sky.width * sc, IM.sky.height * sc); }
      else { var sg = cx.createLinearGradient(0, 0, 0, H); sg.addColorStop(0, '#1a1060'); sg.addColorStop(1, '#6a3ab0'); cx.fillStyle = sg; cx.fillRect(-10, -10, W + 20, H + 20); }
      // uzoq tog'lar
      var mh = H * 0.27; tileX(IM && IM.mount, g.Z * 3 + g.cam * 26, hy - mh + 3, mh, 1, true);
      drawRoad(g);
      drawLaneGlow(g);
      drawCastle(g);
      drawScenery(g);
      drawGates(g, false);
      drawRider(g);
      drawWolves(g);
      drawGates(g, true);
      // tezlik chiziqlari (dash)
      if (g.sv > 2.6) { cx.strokeStyle = 'rgba(255,255,255,.14)'; cx.lineWidth = 1.4; cx.beginPath(); for (var li = 0; li < 9; li++) { var an = (li / 9 + frac(g.time * 2 + li * 0.37) * 0.04) * Math.PI * 2, r0 = H * (0.25 + 0.2 * frac(g.time * 3 + li * 0.61)), r1 = r0 + H * 0.16; cx.moveTo(W / 2 + Math.cos(an) * r0 * 1.2, H * 0.5 + Math.sin(an) * r0); cx.lineTo(W / 2 + Math.cos(an) * r1 * 1.2, H * 0.5 + Math.sin(an) * r1); } cx.stroke(); }
      // zarralar
      g.parts.forEach(function (p) {
        var a = 1 - p.life / p.max; cx.globalAlpha = clamp(a, 0, 1);
        if (p.txt) { if (p.big) { cx.font = '800 ' + px(H * 0.075) + 'px Georgia,serif'; cx.lineWidth = 4; cx.strokeStyle = 'rgba(0,0,30,.85)'; cx.textAlign = 'center'; cx.strokeText(p.txt, p.x, p.y); cx.fillStyle = p.col || '#fff'; cx.fillText(p.txt, p.x, p.y); } else { cx.font = px(H * 0.07) + 'px serif'; cx.textAlign = 'center'; cx.fillText(p.txt, p.x, p.y); } }
        else { cx.fillStyle = p.col || '#fff'; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 7); cx.fill(); }
        cx.globalAlpha = 1;
      });
      // vignetka
      if (!VIG || VIG.width !== Math.round(W) || VIG.height !== Math.round(H)) { VIG = document.createElement('canvas'); VIG.width = Math.round(W); VIG.height = Math.round(H); var vc = VIG.getContext('2d'), vg = vc.createRadialGradient(W / 2, H * 0.55, H * 0.35, W / 2, H * 0.55, Math.max(W, H) * 0.75); vg.addColorStop(0, 'rgba(0,0,10,0)'); vg.addColorStop(1, 'rgba(0,0,20,.45)'); vc.fillStyle = vg; vc.fillRect(0, 0, W, H); }
      cx.drawImage(VIG, 0, 0, W, H);
      if (g.flash > 0) { cx.fillStyle = 'rgba(255,40,40,' + (g.flash * 0.7) + ')'; cx.fillRect(0, 0, W, H); }
      if (g.gap < 28 && g.ph !== 'win') { var a2 = 0.12 + 0.08 * Math.sin(g.time * 8); cx.fillStyle = 'rgba(200,0,0,' + a2 + ')'; cx.fillRect(0, 0, W, H); }
      cx.restore();
    }
    function loop(now) {
      if (!G || !$('pgC')) { raf = 0; return; }
      var dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (!document.hidden) { update(dt); draw(); }
      if (G) raf = requestAnimationFrame(loop);
    }


    /* ------------------------------------------------ yakun */
    function finish(win) {
      var g = G; if (!g) return; var n = g.P.n, m = g.wrong, many = win && m > n * 0.6; if (many) win = false;
      var st = !win ? 0 : (m <= Math.floor(n * 0.1) ? 3 : m <= Math.floor(n * 0.3) ? 2 : 1);
      if (win) { var p = prog(); p.done = Math.max(p.done, g.lv); p.stars[g.lv] = Math.max(p.stars[g.lv] || 0, st); LS.s('pg_prog', p); }
      var lv = g.lv, mist = g.mist.slice(0, 12), best = g.best, ok = g.ok;
      try { window.GROW_REPORT && GROW_REPORT({ game: 'poyga', lv: lv, win: !!win, correct: ok, wrong: m, best: best }); } catch (e) {}
      try { MS.loopOff('run'); MS.sfx(win ? 'win' : 'lose'); } catch (e) {}
      cancelAnimationFrame(raf); raf = 0; G = null; if (ro) { try { ro.disconnect(); } catch (e) {} ro = null; } if (kd) { document.removeEventListener('keydown', kd); kd = null; }
      MG.info('');
      var h = '<div class="mgRes"><div style="font-size:44px">' + (win ? '🏰' : many ? '🏰' : '🐺') + '</div><h2>' + (win ? 'A+ qal‘asiga yetdingiz!' : many ? 'Marraga yetdingiz, lekin…' : 'Bo‘rilar yetib oldi') + '</h2>' + (win ? '<div class="mgStars">' + MG.stars(st) + '</div>' : '<p class="mgNote" style="text-align:center">' + (many ? 'Bosqichni o‘tish uchun kamida 40% savolga to‘g‘ri javob bering.' : 'Qayta urinib ko‘ring — qal‘alarda dam olib kuch yig‘ing.') + '</p>') +
        '<div class="mgKv"><div><b>' + ok + '</b><span>to‘g‘ri</span></div><div><b>' + m + '</b><span>xato</span></div><div><b>' + best + '</b><span>eng uzun seriya</span></div></div>' +
        (mist.length ? '<div class="mgH3" style="text-align:left">Takrorlang</div>' + mist.map(function (x) { return '<details class="mgDet"><summary>' + E(x.q.length > 90 ? x.q.slice(0, 90) + '…' : x.q) + '</summary><div class="mgV">' + E(x.a) + '</div>' + (x.e ? '<div class="mgE">' + E(x.e) + '</div>' : '') + '</details>'; }).join('') : '') +
        '<div class="mgBtns">' + (win && lv < LV ? '<button class="mgBtn" id="pgN">Keyingi bosqich ›</button>' : '') + (win ? '<button class="mgBtn" id="pgC" style="background:linear-gradient(135deg,#ffd45e,#e09a00)">🏅 A+ sertifikat</button>' : '') + '<button class="mgBtn g" id="pgA">Qayta o‘ynash</button><button class="mgBtn g" id="pgM">Bosqichlar</button></div></div>';
      setBody(h);
      if ($('pgN')) $('pgN').onclick = function () { var nx = lv + 1; if (!STATE.prem && nx > FREE) return MG.goPrem(); start(nx); };
      if ($('pgC')) $('pgC').onclick = function () { MG.cert({ game: 'Poyga', lv: lv, stars: st }); };
      $('pgA').onclick = function () { start(lv); }; $('pgM').onclick = menu;
    }

    window.openPoyga = poyga; window.__pg = function () { return G; };
    MG.registerGame(['poyga', '🏇', 'Poyga', 'Bo‘rilardan qoching', poyga]);
  }
})();
