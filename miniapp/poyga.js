/* v191: POYGA — otliq bo'rilardan qochadi. To'siq oldida savol: to'g'ri javob = sakrab o'tadi, xato = to'siqqa uriladi, bo'rilar yaqinlashadi.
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
    var LV = 10, FREE = 3, MAXV = 'v200';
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
    function loadIm(n) { return new Promise(function (res) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { res(null); }; i.src = 'img/' + n + '?v=200'; }); }
    function loadImages() {
      if (IMP) return IMP;
      var list = [['sky', 'pg3_osmon.jpg'], ['mount', 'pg3_tog.webp'], ['ground', 'pg3_yer.webp'], ['ot1', 'pg3_ot1.webp'], ['ot2', 'pg3_ot2.webp'], ['ot3', 'pg3_ot3.webp'], ['w1', 'pg3_bori1.webp'], ['w2', 'pg3_bori2.webp'], ['log', 'pg3_log.webp'],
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
      stopLoop(); MG.unsub(); MG.info(''); MS.play('chase', 'poyga');
      var p = prog(), prem = !!STATE.prem;
      var h = '<div class="mgHero"><small>RIVOYAT</small><h2>🏇 Poyga</h2><p>Bo‘rilar ortingizdan quvmoqda! To‘siq oldida savolga to‘g‘ri javob bering — ot sakrab o‘tadi. Xato qilsangiz, to‘siqqa urilasiz va bo‘rilar yaqinlashadi. Yo‘lda C, C+, B, B+, A qal‘alarida dam olasiz, marra — A+ qal‘asi.</p></div>';
      h += '<div class="mgH3">Mavzu</div><div class="pgChips">' + CATS.map(function (k) { return '<button type="button" class="pgChip' + (CATSEL === k ? ' on' : '') + '" data-c="' + k + '">' + E(k === 'all' ? 'Aralash' : CATN[k]) + '</button>'; }).join('') + '</div>';
      h += '<div class="mgH3">Bosqichlar</div><div class="mgLv">';
      for (var i = 1; i <= LV; i++) {
        var pm = !prem && i > FREE, lock = i > p.done + 1 && !pm, s = p.stars[i] || 0;
        h += '<button type="button" class="mgLb' + (lock ? ' lock' : '') + (i === p.done + 1 ? ' cur' : '') + '" data-l="' + i + '" data-p="' + (pm ? 1 : 0) + '" data-k="' + (lock ? 1 : 0) + '">' + (pm ? '👑' : i) + '<small>' + (s ? '★'.repeat(s) + '☆'.repeat(3 - s) : (pm ? 'Premium' : lock ? '🔒' : '☆☆☆')) + '</small></button>';
      }
      h += '</div>' + (prem ? '' : '<button type="button" class="mgPrem" id="pgPrem">👑 Premium: barcha bosqichlar ochiladi</button>') +
        '<p class="mgNote">Bepul: 1–' + FREE + '-bosqich. Bosqich oshgan sari to‘siqlar ko‘p, bo‘rilar tezroq.</p>';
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
    var G = null, raf = 0, last = 0, cv = null, cx = null, W = 0, H = 0, DPR = 1, ro = null;
    function stopLoop() { cancelAnimationFrame(raf); raf = 0; G = null; if (ro) { try { ro.disconnect(); } catch (e) {} ro = null; } }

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

    function build(lv, cat, deck) {
      var P = params(lv), ev = [], x = 1.25, k, j, segStart = 0;
      for (j = 0; j < 6; j++) {
        for (k = 0; k < P.seg; k++) { ev.push({ t: 'ob', x: x, kind: 1 + ((j * 3 + k * 5 + lv) % 4), st: 'wait', fl: null, hit: false }); x += 1.18; }
        x += 0.35; ev.push({ t: 'cas', x: x, idx: j, st: 'wait', x0: segStart }); segStart = x + 1.1; x += 1.1;
      }
      var h = '<div class="pgWrap"><div class="pgField" id="pgF"><canvas id="pgC"></canvas>' +
        '<div class="pgHud"><button type="button" class="pgBack" id="pgBack">‹</button><div class="pgGapW"><span>🐺</span><div class="pgGap"><i id="pgGi"></i></div></div><div class="pgRt" id="pgRt">' +
        NAMES.map(function (n, i) { return '<b data-i="' + i + '">' + n + '</b>'; }).join('<s></s>') + '</div></div><div class="pgNx" id="pgNx"></div><div class="pgBn" id="pgBn"></div></div><div class="pgPn" id="pgPn"></div></div>';
      setBody(h, true);
      $('pgBack').onclick = function () { stopLoop(); menu(); };
      cv = $('pgC'); cx = cv.getContext('2d');
      G = { lv: lv, cat: cat, P: P, ev: ev, ei: 0, X: 0, v: 0.2, ph: 'run', t: 0, gap: 78, deck: deck, di: 0, q: null, qT: 0, qStart: 0, ok: 0, wrong: 0, streak: 0, best: 0, mist: [], parts: [], rt: 0, cas: -1, lp: null, dustT: 0, time: 0, shake: 0, flash: 0, over: false, rfr: 0, wfr: 0, tilt: 0, endT: 0, hoofT: 0, hoofN: 0, growlT: 3, nearAnn: -1 };
      fit(); hudUpd(); panelWait('🏇 Yo‘l ochiq… oldinda to‘siq!');
      try { ro = new ResizeObserver(function () { if ($('pgF')) fit(); }); ro.observe($('pgF')); } catch (e) {}
      MG.sub(function () { stopLoop(); menu(); });
      MG.info('🔥 0'); MS.play('chase', 'poyga');
      var gg0 = G; setTimeout(function () { if (G === gg0) { try { MS.sfx('howl'); } catch (e) {} } }, 1400);
      last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(loop);
      banner(lv + '-bosqich');
    }
    function fit() {
      var f = $('pgF'); if (!f || !cv) return;
      DPR = Math.min(2, window.devicePixelRatio || 1); W = f.clientWidth; H = f.clientHeight;
      if (W < 50 || H < 50) return;
      cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); cv.style.width = W + 'px'; cv.style.height = H + 'px';
      cx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }
    function banner(t, sub) { var b = $('pgBn'); if (!b) return; b.innerHTML = '<b>' + E(t) + '</b>' + (sub ? '<span>' + E(sub) + '</span>' : ''); b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }

    /* ------------------------------------------------ HUD / panel */
    function hudUpd() {
      if (!G || !$('pgGi')) return;
      var g = clamp(G.gap, 0, 100); var gi = $('pgGi'); gi.style.width = g + '%'; gi.style.background = g > 55 ? '#4ade80' : g > 28 ? '#fbbf24' : '#ef4444';
      var nx = $('pgNx'); if (nx) { var cs = null, left = 0; for (var q = G.ei; q < G.ev.length; q++) { var e = G.ev[q]; if (e.t === 'cas') { cs = e; break; } if (e.t === 'ob' && e.st !== 'done') left++; }
        nx.innerHTML = cs && G.ph !== 'win' ? '🏁 <b>' + (cs.idx + 1) + '-marra:</b> ' + NAMES[cs.idx] + ' qal‘asi' + (G.ph === 'rest' ? '' : ' • ' + (left > 0 ? left + ' ta savol qoldi' : 'yaqin!')) : ''; }
      var bs = document.querySelectorAll('#pgRt b');
      Array.prototype.forEach.call(bs, function (b, i) { b.className = i < G.cas + 1 ? 'on' : (i === G.cas + 1 ? 'nx' : ''); });
    }
    function panelWait(t) { var p = $('pgPn'); if (p) p.innerHTML = '<div class="pgWait">' + t + '</div>'; }
    function nextQ() {
      var g = G; if (!g) return;
      if (g.di >= g.deck.length) { g.deck = shuffle(g.deck); g.di = 0; }
      var src = g.deck[g.di++], idx = shuffle(src.o.map(function (_, i) { return i; }));
      g.q = { q: src.q, m: src.m || '', e: src.e, o: idx.map(function (i) { return src.o[i]; }), a: idx.indexOf(src.a), done: false, raw: src };
      g.qStart = g.time; g.qLeft = g.P.qt;
      var L = 'ABCDEF';
      $('pgPn').innerHTML = '<div class="pgTm"><i id="pgTi"></i></div>' + (g.q.m ? '<blockquote class="pgM">' + E(g.q.m) + '</blockquote>' : '') + '<div class="pgQt">' + E(g.q.q) + '</div><div class="pgOpts">' +
        g.q.o.map(function (t, i) { return '<button type="button" class="pgOpt" data-i="' + i + '"><b>' + L[i] + '</b><span>' + E(t) + '</span></button>'; }).join('') + '</div><div id="pgEx"></div>';
      Array.prototype.forEach.call($('pgPn').querySelectorAll('.pgOpt'), function (b) { b.onclick = function () { answer(+b.dataset.i); }; });
    }
    function answer(i) {
      var g = G; if (!g || !g.q || g.q.done || g.ph !== 'ask') return;
      var q = g.q; q.done = true;
      var opts = $('pgPn').querySelectorAll('.pgOpt');
      Array.prototype.forEach.call(opts, function (b, k) { b.disabled = true; if (k === q.a) b.classList.add('ok'); else if (k === i) b.classList.add('bad'); });
      var ok = i === q.a, ob = g.ev[g.ei];
      var ex = $('pgEx'); if (ex) ex.innerHTML = (ok ? '' : '<div class="pgAns">To‘g‘ri javob: <b>' + E(q.o[q.a]) + '</b></div>') + (q.e ? '<div class="pgExp">' + E(q.e) + '</div>' : '');
      try { MS.sfx(ok ? 'ok' : 'bad'); } catch (e) {}
      if (ok) {
        g.ok++; g.streak++; g.best = Math.max(g.best, g.streak); g.gap = Math.min(100, g.gap + 9 + Math.min(8, g.streak * 2));
        try { MS.sfx('jump'); } catch (e) {} pop('+' + (9 + Math.min(8, g.streak * 2)), '#7CFFB0'); if (g.streak === 3 || g.streak === 6 || g.streak === 10) banner('Ajoyib! 🔥' + g.streak, 'Ketma-ket to‘g‘ri javoblar'); g.ph = 'leap'; g.lp = { t: 0, dur: 1.05, x0: g.X, d: (obGapPx(ob) + obW(ob) + rW() * 0.35 + W * 0.06) / W };
      } else {
        g.wrong++; g.streak = 0; g.mist.push({ q: q.q, a: q.o[q.a], e: q.e });
        try { MS.sfx('neigh'); } catch (e) {} g.ph = 'crash'; g.lp = { t: 0, dur: 0.55, x0: g.X, d: Math.max(0.01, obGapPx(ob) / W) };
      }
      MG.info('🔥 ' + g.streak);
    }
    function timeout() {
      var g = G; if (!g || !g.q || g.q.done) return;
      var q = g.q; var opts = $('pgPn').querySelectorAll('.pgOpt');
      Array.prototype.forEach.call(opts, function (b) { b.disabled = true; });
      answer(-1); banner('Vaqt tugadi!');
    }

    /* ------------------------------------------------ geometry */
    var OBV = [null, { s: 1, f: 0 }, { s: 0.82, f: 1 }, { s: 1.12, f: 0 }, { s: 0.94, f: 1 }];
    function rW() { return H * 0.50; }
    function rX() { return W * 0.33; }
    function feetY() { return H * 0.87; }
    function obH(ev) { return H * 0.15 * OBV[ev.kind].s; }
    function obAsp(ev) { var im = IM && IM.log; return im ? im.width / im.height : 2.1; }
    function obW(ev) { return obH(ev) * obAsp(ev) * 0.9; }
    function obX(ev) { return rX() + (ev.x - G.X) * W; }
    function obGapPx(ev) { return obX(ev) - obW(ev) / 2 - (rX() + rW() * 0.36); }
    function casX(ev) { return rX() + (ev.x - G.X) * W; }

    /* ------------------------------------------------ update */
    function spawn(p) { G.parts.push(p); }
    function update(dt) {
      var g = G, P = g.P; g.time += dt;
      var ev = g.ev[g.ei], vmax = P.vmax;
      g.rfr += dt * (g.ph === 'rest' || g.ph === 'win' ? 4 : (6 + 9 * clamp(g.v / vmax, 0, 1.2))); g.wfr += dt * (10 + 5 * (1 - g.gap / 100));
      if (g.shake > 0) g.shake -= dt; if (g.flash > 0) g.flash -= dt;
      var ph = g.ph;
      // v200: ovoz — tuyoq tovushi tezlikka mos, bo'rilar yaqinlashsa irillaydi
      if ((ph === 'run' || ph === 'ask' || ph === 'cbrake' || ph === 'stumble') && g.v > 0.07) { g.hoofT -= dt; if (g.hoofT <= 0) { try { MS.sfx('hoof' + (g.hoofN++ % 3)); } catch (e) {} g.hoofT = clamp(0.34 - 0.21 * (g.v / vmax), 0.1, 0.34); } }
      if (g.gap < 32 && ph !== 'caught' && ph !== 'win' && ph !== 'rest') { g.growlT -= dt; if (g.growlT <= 0) { try { MS.sfx('growl'); } catch (e) {} g.growlT = 2.2 + Math.random() * 1.6; } }
      if (ph === 'run') {
        g.v += (vmax - g.v) * Math.min(1, dt * 2.4); g.X += g.v * dt; 
        if (ev && ev.t === 'ob' && ev.st === 'wait' && obGapPx(ev) <= W * 0.42) { ev.st = 'ask'; g.ph = 'ask'; nextQ(); }
        else if (ev && ev.t === 'cas' && ev.st === 'wait' && casX(ev) - rX() <= W * 0.46) { ev.st = 'brake'; g.ph = 'cbrake'; }
      } else if (ph === 'ask') {
        g.v *= Math.exp(-3.4 * dt); g.X += g.v * dt;
        g.qLeft -= dt; g.gap -= P.drain * dt;
        var ti = $('pgTi'); if (ti) { var f = clamp(g.qLeft / P.qt, 0, 1); ti.style.width = (f * 100) + '%'; ti.style.background = f > 0.5 ? '#4ade80' : f > 0.25 ? '#fbbf24' : '#ef4444'; }
        if (g.qLeft <= 0) timeout();
      } else if (ph === 'leap') {
        var L = g.lp; L.t += dt / L.dur; var t = clamp(L.t, 0, 1);
        g.X = L.x0 + L.d * ease(t); g.v = vmax * 0.6;
        if (t >= 1) { g.ph = 'run'; ev.st = 'done'; g.ei++; panelHold(); landFx(); nearCheck(); }
      } else if (ph === 'crash') {
        var C = g.lp; C.t += dt / C.dur; var tc = clamp(C.t, 0, 1);
        g.X = C.x0 + C.d * (tc * tc); g.v = 0.5;
        if (tc >= 1) {
          ev.st = 'done'; ev.hit = true; ev.fl = { t: 0, vx: 520, vy: -430, rot: 0 };
          g.gap -= P.pen; try { MS.sfx('hit'); } catch (e) {} pop('−' + Math.round(P.pen), '#ff6b6b'); g.shake = 0.35; g.flash = 0.35; g.ph = 'stumble'; g.lp = { t: 0 }; g.ei++;
          banner('To‘siqqa urildi!', 'Bo‘rilar yaqinlashdi');
          for (var i = 0; i < 12; i++) spawn({ x: rX() + rW() * 0.32, y: feetY() - H * 0.05, vx: 60 + Math.random() * 160, vy: -Math.random() * 190, life: 0, max: 0.5 + Math.random() * 0.3, r: 2 + Math.random() * 3, col: '#c8a778' });
          if (g.gap <= 0) caught();
        }
      } else if (ph === 'stumble') {
        g.lp.t += dt; g.tilt = Math.sin(clamp(g.lp.t / 0.8, 0, 1) * Math.PI) * -0.2; g.v = 0.14 + g.lp.t * 0.25; g.X += g.v * dt * 0.8;
        if (g.lp.t >= 0.8) { g.tilt = 0; g.ph = 'run'; g.v = 0.2; panelHold(); nearCheck(); }
      } else if (ph === 'cbrake') {
        g.v *= Math.exp(-3.2 * dt); g.X += g.v * dt;
        if (g.v < 0.025) { g.v = 0; var c = ev; c.st = 'rest'; g.cas = c.idx; g.rt = 0; g.ph = c.idx === 5 ? 'win' : 'rest'; hudUpd();
          if (c.idx === 5) { banner('6-marra: A+ qal‘asi!', 'Siz bo‘rilardan qutuldingiz'); g.flash = 0; try { MS.sfx('horn'); } catch (e) {} }
          else { banner((c.idx + 1) + '-marra: ' + NAMES[c.idx] + ' qal‘asi', 'Dam olasiz, suv ichasiz 💧'); try { MS.sfx('horn'); setTimeout(function () { MS.sfx('water'); }, 700); } catch (e) {} } panelWait(c.idx === 5 ? '🏆 Marra! Tabriklaymiz!' : '💧 ' + NAMES[c.idx] + ' qal‘asida dam olyapsiz…'); }
      } else if (ph === 'rest') {
        g.rt += dt; g.gap = Math.min(100, g.gap + dt * 60);
        if (Math.random() < dt * 7) spawn({ x: rX() + (Math.random() - 0.3) * rW() * 0.6, y: feetY() - H * 0.28, vx: (Math.random() - 0.5) * 20, vy: -30 - Math.random() * 30, life: 0, max: 1.2, r: 0, txt: '💧' });
        if (g.rt > 2.7) { g.ei++; g.ph = 'run'; g.v = 0.12; panelWait('🏇 Yo‘l davom etadi… to‘siq oldinda!'); }
      } else if (ph === 'win') {
        g.rt += dt;
        if (Math.random() < dt * 22) spawn({ x: Math.random() * W, y: H * 0.1 + Math.random() * H * 0.4, vx: (Math.random() - 0.5) * 40, vy: 20 + Math.random() * 40, life: 0, max: 1.6, r: 0, txt: ['✨', '⭐', '🎉'][Math.floor(Math.random() * 3)] });
        if (g.rt > 3.0 && !g.over) { g.over = true; finish(true); }
      } else if (ph === 'caught') {
        g.endT += dt; if (g.endT > 2.0 && !g.over) { g.over = true; finish(false); }
      }
      if ((ph === 'run' || ph === 'ask' || ph === 'stumble') && g.gap <= 0 && !g.over) caught();
      // chang
      var moving = g.v > 0.06 && ph !== 'caught';
      g.dustT -= dt; if (moving && g.dustT <= 0) { g.dustT = 0.06; spawn({ x: rX() - rW() * 0.1, y: feetY() - 2, vx: -60 - g.v * 200, vy: -10 - Math.random() * 30, life: 0, max: 0.45, r: 2 + Math.random() * 3, col: '#a58c6a' }); }
      for (var pi = g.parts.length - 1; pi >= 0; pi--) { var p = g.parts[pi]; p.life += dt; p.x += p.vx * dt; p.y += p.vy * dt; if (!p.txt) p.vy += 220 * dt; if (p.life > p.max) g.parts.splice(pi, 1); }
      // uloqtirilgan to'siq
      g.ev.forEach(function (e) { if (e.fl) { e.fl.t += dt; e.fl.vy += 900 * dt; e.fl.rot += dt * 9; if (e.fl.t > 1.2) e.fl.gone = true; } });
      hudUpd();
    }
    function pop(t, col) { var g = G; if (!g) return; g.parts.push({ x: rX() + rW() * 0.1, y: feetY() - H * 0.36, vx: 0, vy: -55, life: 0, max: 1.1, r: 0, txt: t, col: col, big: 1 }); }
    function landFx() {
      var g = G; if (!g) return; try { MS.sfx('land'); } catch (e) {}
      for (var i = 0; i < 9; i++) spawn({ x: rX() - rW() * 0.05 + Math.random() * rW() * 0.2, y: feetY() - 2, vx: -50 - Math.random() * 120, vy: -20 - Math.random() * 40, life: 0, max: 0.5 + Math.random() * 0.3, r: 2.5 + Math.random() * 3.5, col: '#b89a72' });
    }
    function nearCheck() {   // qal'aga yaqin qolganini sezdirish
      var g = G; if (!g) return; var left = 0, cs = null;
      for (var q = g.ei; q < g.ev.length; q++) { var e = g.ev[q]; if (e.t === 'cas') { cs = e; break; } if (e.t === 'ob' && e.st !== 'done') left++; }
      if (!cs || g.nearAnn === cs.idx || left > 1) return;
      if (left === 1) { g.nearAnn = cs.idx; banner((cs.idx + 1) + '-marra yaqin!', NAMES[cs.idx] + ' qal‘asiga bitta savol qoldi'); try { MS.sfx('horn'); } catch (e) {} }
    }
    function panelHold() { /* javobdan keyin oldingi savol va izoh panelda qoladi, keyingi to'siqda almashadi */ }
    function caught() {
      var g = G; if (!g || g.ph === 'caught') return;
      g.ph = 'caught'; g.gap = 0; g.endT = 0; g.v = 0; g.flash = 0.6; g.shake = 0.5;
      banner('Bo‘rilar yetib oldi!', ''); try { MS.sfx('growl'); setTimeout(function () { MS.sfx('neigh'); }, 250); } catch (e) {}
      panelWait('🐺 Bo‘rilar sizni quvib yetdi…');
    }

    /* ------------------------------------------------ chizish */
    function px(n) { return Math.round(n); }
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
    function frac(v) { return v - Math.floor(v); }
    function draw() {
      var g = G; if (!g || !cx || W < 50) return;
      var ph = g.ph, XW = g.X * W, fy = feetY(), rx = rX(), rw = rW();
      cx.save();
      if (g.shake > 0) cx.translate((Math.random() - 0.5) * 7 * g.shake * 3, (Math.random() - 0.5) * 5 * g.shake * 3);
      // osmon
      if (IM && IM.sky) { var sc = Math.max(W / IM.sky.width, H / IM.sky.height) * 1.06; cx.drawImage(IM.sky, (W - IM.sky.width * sc) / 2 - Math.sin(g.time * 0.04) * 6, -IM.sky.height * sc * 0.05, IM.sky.width * sc, IM.sky.height * sc); }
      else { var sg = cx.createLinearGradient(0, 0, 0, H); sg.addColorStop(0, '#1a1060'); sg.addColorStop(1, '#6a3ab0'); cx.fillStyle = sg; cx.fillRect(-10, -10, W + 20, H + 20); }
      // uzoq tog'lar (sekin parallaks)
      var mh = H * 0.36; tileX(IM && IM.mount, XW * 0.03, H * 0.80 - mh, mh, 1, true);
      var mg = cx.createLinearGradient(0, H * 0.50, 0, H * 0.80); mg.addColorStop(0, 'rgba(90,50,170,0)'); mg.addColorStop(1, 'rgba(110,60,190,.42)'); cx.fillStyle = mg; cx.fillRect(0, H * 0.50, W, H * 0.30);
      // zamin (daraxt, tosh, yo'l) — otliq bilan bir xil tezlikda
      var gh = H * 0.46, gy = fy - gh * 0.80;
      cx.fillStyle = '#4a3626'; cx.fillRect(0, gy + gh * 0.55, W, H);
      tileX(IM && IM.ground, XW * 0.95, gy, gh, 1, true);
      var dg = cx.createLinearGradient(0, gy + gh * 0.95, 0, H); dg.addColorStop(0, 'rgba(78,64,52,1)'); dg.addColorStop(1, '#2a1f18'); cx.fillStyle = dg; cx.fillRect(0, gy + gh * 0.96, W, H);
      // qal'alar: uzoqda kichik va xira, yaqinlashgan sari kattalashadi va ravshanlashadi
      g.ev.forEach(function (e) {
        if (e.t !== 'cas') return; var d = e.x - g.X, im = IM && IM['q' + e.idx]; if (!im) return;
        var sx, by, k, al = 1;
        if (d <= 0.48) { sx = casX(e); k = 1; by = fy - H * 0.012; }
        else {
          var seg = Math.max(1, e.x - e.x0 - 0.48), t = clamp(1 - (d - 0.48) / seg, 0, 1); if (d - 0.48 > seg + 0.6) return;
          k = lerp(0.34, 1, Math.pow(t, 1.25)); sx = rx + 0.48 * W; by = lerp(H * 0.745, fy - H * 0.012, Math.pow(t, 1.1)); al = lerp(0.72, 1, t);
        }
        if (sx < -W * 0.7 || sx > W * 1.7) return;
        var h = H * CASH[e.idx] * k, w = im.width * h / im.height;
        if (e.idx === 5) { var pul = 0.5 + 0.5 * Math.sin(g.time * 3); var rg = cx.createRadialGradient(sx, by - h * 0.55, 10, sx, by - h * 0.55, h * 0.95 + 20); rg.addColorStop(0, 'rgba(255,214,90,' + (0.26 + 0.14 * pul) * al + ')'); rg.addColorStop(1, 'rgba(255,214,90,0)'); cx.fillStyle = rg; cx.fillRect(sx - h * 1.2, by - h * 1.6, h * 2.4, h * 2.2); }
        cx.fillStyle = 'rgba(0,0,0,' + 0.3 * al + ')'; cx.beginPath(); cx.ellipse(sx, by + 2, w * 0.5, Math.max(2, h * 0.05), 0, 0, 7); cx.fill();
        cx.globalAlpha = al; cx.drawImage(im, sx - w / 2, by - h + h * 0.04, w, h); cx.globalAlpha = 1;
        if (k > 0.55) {   // qal'a nomi — yaqinlashganda ko'rinadi
          cx.globalAlpha = clamp((k - 0.55) / 0.3, 0, 1);
          cx.font = '800 ' + px(H * 0.05) + 'px Georgia,serif'; cx.textAlign = 'center'; var lb = (e.idx + 1) + '-marra · ' + NAMES[e.idx], tw = cx.measureText(lb).width + H * 0.06, ty = by + H * 0.016;
          cx.fillStyle = 'rgba(8,16,50,.78)'; cx.strokeStyle = '#d9a93a'; cx.lineWidth = 1.5; cx.beginPath(); if (cx.roundRect) cx.roundRect(sx - tw / 2, ty, tw, H * 0.07, H * 0.02); else cx.rect(sx - tw / 2, ty, tw, H * 0.07); cx.fill(); cx.stroke();
          cx.fillStyle = '#ffe08a'; cx.fillText(lb, sx, ty + H * 0.052); cx.globalAlpha = 1;
        }
      });
      // to'siqlar
      g.ev.forEach(function (e) {
        if (e.t !== 'ob') return; var sx = obX(e); if (sx < -W * 0.5 || sx > W * 1.4 || (e.fl && e.fl.gone)) return;
        var im = IM && IM.log; if (!im) return; var h = obH(e), w = h * im.width / im.height, flip = OBV[e.kind].f;
        cx.save();
        if (e.fl) { cx.globalAlpha = clamp(1 - e.fl.t / 1.1, 0, 1); cx.translate(sx + e.fl.vx * e.fl.t, fy - h / 2 + e.fl.vy * e.fl.t); cx.rotate(e.fl.rot); if (flip) cx.scale(-1, 1); cx.drawImage(im, -w / 2, -h / 2, w, h); }
        else { cx.fillStyle = 'rgba(0,0,0,.35)'; cx.beginPath(); cx.ellipse(sx, fy + 1, w * 0.44, h * 0.09, 0, 0, 7); cx.fill(); cx.translate(sx, fy - h + h * 0.06); if (flip) cx.scale(-1, 1); cx.drawImage(im, -w / 2, 0, w, h); }
        cx.restore();
      });
      drawWolves(g, rx, rw, fy);
      drawRider(g, rx, rw, H * 0.33, fy);
      // tezlik chiziqlari
      if (g.v > 0.3 && (ph === 'run' || ph === 'leap')) { cx.strokeStyle = 'rgba(255,255,255,.13)'; cx.lineWidth = 1.5; cx.beginPath(); for (var li = 0; li < 6; li++) { var lx = W * frac(li * 0.61 - g.time * (1.6 + 0.35 * li)), ly = H * (0.30 + 0.5 * frac(li * 0.37)), ll = W * (0.08 + 0.05 * frac(li * 0.9)); cx.moveTo(lx, ly); cx.lineTo(lx + ll, ly); } cx.stroke(); }
      // zarralar
      g.parts.forEach(function (p) {
        var a = 1 - p.life / p.max; cx.globalAlpha = clamp(a, 0, 1);
        if (p.txt) { if (p.big) { cx.font = '800 ' + px(H * 0.075) + 'px Georgia,serif'; cx.lineWidth = 4; cx.strokeStyle = 'rgba(0,0,30,.85)'; cx.textAlign = 'center'; cx.strokeText(p.txt, p.x, p.y); cx.fillStyle = p.col || '#fff'; cx.fillText(p.txt, p.x, p.y); } else { cx.font = px(H * 0.07) + 'px serif'; cx.textAlign = 'center'; cx.fillText(p.txt, p.x, p.y); } }
        else { cx.fillStyle = p.col || '#fff'; cx.beginPath(); cx.arc(p.x, p.y, p.r, 0, 7); cx.fill(); }
        cx.globalAlpha = 1;
      });
      // timqorong chaqqonlar
      if (!g.fly) { g.fly = []; for (var fi = 0; fi < 14; fi++) g.fly.push({ x: Math.random(), y: 0.45 + Math.random() * 0.4, p: Math.random() * 6.3, s: 0.4 + Math.random() }); }
      g.fly.forEach(function (f) { var fx = ((f.x * W - XW * 0.35 * f.s) % W + W) % W, fy2 = f.y * H + Math.sin(g.time * f.s + f.p) * H * 0.03, a = 0.35 + 0.45 * Math.sin(g.time * 2.2 * f.s + f.p); var fg = cx.createRadialGradient(fx, fy2, 0, fx, fy2, 7); fg.addColorStop(0, 'rgba(255,240,150,' + Math.max(0, a) + ')'); fg.addColorStop(1, 'rgba(255,240,150,0)'); cx.fillStyle = fg; cx.fillRect(fx - 7, fy2 - 7, 14, 14); });
      // vignetka
      var vg = cx.createRadialGradient(W / 2, H * 0.55, H * 0.35, W / 2, H * 0.55, Math.max(W, H) * 0.75); vg.addColorStop(0, 'rgba(0,0,10,0)'); vg.addColorStop(1, 'rgba(0,0,20,.45)'); cx.fillStyle = vg; cx.fillRect(0, 0, W, H);
      if (g.flash > 0) { cx.fillStyle = 'rgba(255,40,40,' + (g.flash * 0.7) + ')'; cx.fillRect(0, 0, W, H); }
      if (g.gap < 28 && g.ph !== 'win') { var a2 = 0.12 + 0.08 * Math.sin(g.time * 8); cx.fillStyle = 'rgba(200,0,0,' + a2 + ')'; cx.fillRect(0, 0, W, H); }
      cx.restore();
    }
    function drawRider(g, rx, rw, rh, fy) {
      var ph = g.ph, key = 'ot1', jy = 0, rot = 0, al = 1, sy = 1;
      var spd = clamp(g.v / g.P.vmax, 0, 1), phase = g.rfr * Math.PI / 2;
      if (ph === 'run' || ph === 'ask' || ph === 'cbrake' || ph === 'crash') { var amp = 0.35 + 0.65 * spd; jy = Math.abs(Math.sin(phase)) * H * 0.018 * amp; rot = Math.sin(phase - 0.6) * 0.04 * amp; sy = 1 + 0.018 * Math.sin(2 * phase) * amp; }
      if (ph === 'leap') { key = 'ot2'; var t = clamp(g.lp.t, 0, 1); jy = Math.sin(Math.PI * t) * H * 0.27; rot = -0.10 * Math.sin(Math.PI * t) + (t > 0.55 ? 0.12 * Math.sin(Math.PI * (t - 0.55) / 0.45) : 0); }
      if (ph === 'stumble') { key = 'ot3'; rot = 0; jy = Math.sin(clamp(g.lp.t / 0.8, 0, 1) * Math.PI) * H * 0.012; }
      if (ph === 'caught') { key = 'ot3'; var tt = clamp(g.endT / 1.2, 0, 1); rot = tt * 0.5; jy = -tt * H * 0.02; al = 1 - tt * 0.5; }
      if (ph === 'rest' || ph === 'win') jy = Math.abs(Math.sin(g.time * 2.2)) * H * 0.008;
      var im = IM && IM[key]; if (!im) return; var base = IM.ot1, k = rw / base.width, iw = im.width * k, ih = im.height * k;
      cx.save(); cx.globalAlpha = al;
      cx.fillStyle = 'rgba(0,0,0,.35)'; cx.beginPath(); cx.ellipse(rx, fy + 1, rw * 0.36 * (1 - jy / (H * 0.6)), rh * 0.06, 0, 0, 7); cx.fill();
      cx.translate(rx, fy - jy - ih * 0.45); cx.rotate(rot); cx.scale(1, sy); cx.drawImage(im, -iw / 2, -ih * 0.55, iw, ih);
      cx.restore();
    }
    function drawWolves(g, rx, rw, fy) {
      var i1 = IM && IM.w1, i2 = IM && IM.w2; if (!i1 || !i2) return; var ww = H * 0.36, wh = ww * i1.height / i1.width;
      var gp = clamp(g.gap, 0, 100) / 100, near = rx - rw * 0.5 + rw * 0.42, far = -ww * 0.1;
      var wr0 = lerp(near, far, gp);
      var cfg = [[0, 0.0, 0], [ww * 0.55, 0.035, 1], [ww * 1.05, -0.02, 0]];
      if (g.ph === 'caught') { var tt = clamp(g.endT / 0.9, 0, 1); wr0 = lerp(near, rx + rw * 0.1, tt); }
      cfg.sort(function (a, b) { return a[1] - b[1]; });
      cfg.forEach(function (c, ci) {
        var right = wr0 - c[0]; if (g.ph === 'caught') right = wr0 - c[0] * (1 - clamp(g.endT / 0.9, 0, 1) * 0.6);
        if (right < -ww || right - ww > W) return;
        var im = (Math.floor(g.wfr * 0.5 + c[2]) % 2) ? i2 : i1, lane = 1 + c[1] * 0.6, w = ww * lane, h = wh * lane;
        var y = fy + c[1] * H - (g.ph === 'caught' ? Math.sin(clamp(g.endT / 0.9, 0, 1) * Math.PI) * H * 0.12 : 0) - Math.abs(Math.sin(g.wfr * 0.9 + ci)) * H * 0.012;
        cx.fillStyle = 'rgba(0,0,0,.3)'; cx.beginPath(); cx.ellipse(right - w * 0.5, fy + c[1] * H + 1, w * 0.4, h * 0.07, 0, 0, 7); cx.fill();
        cx.save(); cx.translate(right, y); cx.scale(-1, 1); cx.drawImage(im, 0, -h, w, h); cx.restore();   // bo'rilar o'ngga qarab yuguradi
      });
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
      try { MS.sfx(win ? 'win' : 'lose'); } catch (e) {}
      cancelAnimationFrame(raf); raf = 0; G = null; if (ro) { try { ro.disconnect(); } catch (e) {} ro = null; }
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
