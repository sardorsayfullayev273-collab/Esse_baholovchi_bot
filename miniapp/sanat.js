/* v192: SAN'AT USTASI — she'riy san'atlar bo'yicha tayyor baytlar. (eski «Bayt yig'ish» o'rniga)
   Topshiriq turlari: bayt→san'at, san'at→bayt, ta'rif→san'at, baytni to'ldirish. */
(function () {
  'use strict';
  var MG = null, started = false;
  function boot() { if (started) return true; MG = window.__mg; if (!MG) return false; started = true; init(); return true; }
  if (!boot()) { var tr = 0, iv = setInterval(function () { if (boot() || ++tr > 60) clearInterval(iv); }, 500); }

  function init() {
    var $ = function (i) { return document.getElementById(i); };
    var E = MG.E, LS = MG.LS, MS = MG.MS, STATE = MG.STATE, shuffle = MG.shuffle;
    var LV = 8, FREE = 2, DATA = null, G = null, tm = null;
    function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function setBody(h, game) { var b = $('mgBody'); if (!b) return; b.className = 'mgBody' + (game ? ' sn' : ''); b.innerHTML = h; b.scrollTop = 0; }
    function lastWord(line) { var w = line.replace(/[\s,.;:!?—–-]+$/g, '').split(/\s+/); return w[w.length - 1]; }
    function prog() { var p = LS.g('sn_prog', null); if (!p || typeof p !== 'object') p = { done: 0, stars: {} }; if (!p.stars) p.stars = {}; return p; }
    function params(lv) { return { n: 9 + lv, hearts: 3, qt: Math.max(13, 28 - lv * 2), types: lv <= 2 ? ['b2s', 'd2s'] : lv <= 4 ? ['b2s', 's2b', 'd2s', 'fill'] : ['b2s', 's2b', 'fill', 'd2s', 'fill', 's2b'] }; }

    function open() {
      stopTimer(); MG.open('San‘at ustasi', 'calm', 'bayt');
      setBody('<div class="mgLoad">Yuklanmoqda…</div>');
      Promise.all([DATA ? Promise.resolve(DATA) : (window.__mg_offJ ? window.__mg_offJ('bayt_data.json', 192) : fetch('bayt_data.json?v=192').then(function (r) { return r.json(); })), STATE.prem === null ? MG.prem() : Promise.resolve(STATE.prem)])
        .then(function (r) { DATA = r[0]; menu(); }).catch(function () { setBody('<div class="mgErr">Ma‘lumotni yuklab bo‘lmadi. Internetni tekshiring.</div>'); });
    }
    function menu() {
      stopTimer(); MG.unsub(); MG.info(''); G = null; MS.play('calm', 'bayt');
      var p = prog(), prem = !!STATE.prem;
      var h = '<div class="mgHero"><small>MUMTOZ • O‘YIN</small><h2>🐦 San‘at ustasi</h2><p>Bulbul sizga tayyor baytlarni o‘qib beradi. Baytdagi she’riy san’atni toping, san’atga mos baytni tanlang yoki baytni to‘ldiring. 3 ta jon bor — xato qilsangiz bittadan kamayadi.</p></div><div class="mgH3">Bosqichlar</div><div class="mgLv">';
      for (var i = 1; i <= LV; i++) {
        var pm = !prem && i > FREE, lock = i > p.done + 1 && !pm, s = p.stars[i] || 0;
        h += '<button type="button" class="mgLb' + (lock ? ' lock' : '') + (i === p.done + 1 ? ' cur' : '') + '" data-l="' + i + '" data-p="' + (pm ? 1 : 0) + '" data-k="' + (lock ? 1 : 0) + '">' + (pm ? '👑' : i) + '<small>' + (s ? '★'.repeat(s) + '☆'.repeat(3 - s) : (pm ? 'Premium' : lock ? '🔒' : '☆☆☆')) + '</small></button>';
      }
      h += '</div>' + (prem ? '' : '<button type="button" class="mgPrem" id="snPrem">👑 Premium: barcha bosqichlar ochiladi</button>') + '<p class="mgNote">Bepul: 1–' + FREE + '-bosqich. Bosqich oshgan sari savollar ko‘p va vaqt qisqa.</p>';
      setBody(h);
      if ($('snPrem')) $('snPrem').onclick = MG.goPrem;
      Array.prototype.forEach.call(document.querySelectorAll('.mgLb'), function (b) {
        b.onclick = function () { if (b.dataset.p === '1') return MG.goPrem(); if (b.dataset.k === '1') return MG.say('Avval oldingi bosqichni tugating'); start(+b.dataset.l); };
      });
    }

    /* ---------- savol yaratish ---------- */
    function others(it, n) { return shuffle(DATA.filter(function (d) { return d.s !== it.s; })).slice(0, n); }
    function makeQ(type, it) {
      var q = { type: type, it: it };
      if (type === 'b2s') { q.prompt = 'Bu baytda qaysi she’riy san’at bor?'; q.bayt = it.l; q.opts = shuffle([it.s].concat(others(it, 3).map(function (d) { return d.s; }))); q.ans = q.opts.indexOf(it.s); }
      else if (type === 'd2s') { q.prompt = 'Bu qaysi she’riy san’atning ta’rifi?'; q.def = it.p.length > 230 ? it.p.slice(0, 228) + '…' : it.p; q.opts = shuffle([it.s].concat(others(it, 3).map(function (d) { return d.s; }))); q.ans = q.opts.indexOf(it.s); }
      else if (type === 's2b') { q.prompt = '«' + it.s + '» san’ati qaysi baytda?'; var o = shuffle([it].concat(others(it, 3))); q.opts = o.map(function (d) { return d.l; }); q.ans = o.indexOf(it); q.bayts = true; }
      else { var lw = lastWord(it.l[1]), ds = others(it, 12).map(function (d) { return lastWord(d.l[1]); }).filter(function (w, i, a) { return w && w.toLowerCase() !== lw.toLowerCase() && a.indexOf(w) === i; }).slice(0, 3);
        if (ds.length < 3) return makeQ('b2s', it);
        q.prompt = 'Bayt oxiridagi so‘zni toping'; q.bayt = [it.l[0], it.l[1].slice(0, it.l[1].lastIndexOf(lw)).replace(/\s+$/, '') + ' ___']; q.opts = shuffle([lw].concat(ds)); q.ans = q.opts.indexOf(lw); q.fillWord = lw; }
      return q;
    }
    function start(lv) {
      var P = params(lv), items = [];
      var pool = shuffle(DATA.slice()); while (items.length < P.n) items = items.concat(shuffle(pool));
      items = items.slice(0, P.n);
      var qs = items.map(function (it, i) { return makeQ(P.types[i % P.types.length], it); });
      G = { lv: lv, P: P, qs: qs, i: 0, hearts: P.hearts, ok: 0, wrong: 0, streak: 0, best: 0, mist: [], left: 0, done: false };
      MG.sub(function () { stopTimer(); menu(); });
      MS.play('calm', 'bayt'); round();
    }
    var MASC_OK = ['Barakalla!', 'Zo‘r!', 'Ustoz bo‘lib ketdingiz!', 'Aynan shunday!', 'Ofarin!', 'Mumtoz zavq!'], MASC_BAD = ['Ehtiyot bo‘ling…', 'Hechqisi yo‘q, o‘rganamiz', 'Izohni o‘qib oling', 'Keyingisida albatta!'];
    function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
    function hearts() { var s = ''; for (var k = 0; k < G.P.hearts; k++) s += '<i class="' + (k < G.hearts ? '' : 'off') + '">❤️</i>'; return s; }
    function round() {
      var g = G, q = g.qs[g.i]; g.cur = q; g.done = false; g.left = g.P.qt;
      MG.info('🔥 ' + g.streak);
      var h = '<div class="snTop"><div class="snHe" id="snHe">' + hearts() + '</div><div class="snPr">' + (g.i + 1) + ' / ' + g.P.n + '</div></div><div class="snTm"><i id="snTi"></i></div>' +
        '<div class="snMasc"><div class="snBird" id="snBird">🐦</div><div class="snSay" id="snSay">' + (g.i === 0 ? 'Xush kelibsiz, ' + E(shortName()) + '!' : (g.streak >= 3 ? '🔥 ' + g.streak + ' ta ketma-ket!' : 'Diqqat bilan o‘qing…')) + '</div></div>' +
        '<div class="snPaper" id="snPaper"><div class="snPrm">' + E(q.prompt) + '</div>';
      if (q.bayt) h += '<div class="snBayt"><span>' + E(q.bayt[0]) + '</span><span>' + E(q.bayt[1]) + '</span></div>';
      if (q.def) h += '<div class="snDef">' + E(q.def) + '</div>';
      h += '</div><div class="snOpts' + (q.bayts ? ' b' : '') + '" id="snOpts">';
      q.opts.forEach(function (o, k) { h += '<button type="button" class="snOpt" data-k="' + k + '"><b>' + 'ABCD'[k] + '</b><span>' + (q.bayts ? '<em>' + E(o[0]) + '</em><em>' + E(o[1]) + '</em>' : E(o)) + '</span></button>'; });
      h += '</div><div id="snEx"></div>';
      setBody(h, true);
      Array.prototype.forEach.call(document.querySelectorAll('.snOpt'), function (b) { b.onclick = function () { answer(+b.dataset.k); }; });
      startTimer();
    }
    function shortName() { try { var p = JSON.parse(localStorage.getItem('ms_app_prof') || '{}'); return p.first_name || p.name || p.login || 'o‘quvchi'; } catch (e) { return 'o‘quvchi'; } }
    function startTimer() {
      stopTimer(); var g = G, t0 = performance.now(), tot = g.P.qt * 1000;
      tm = setInterval(function () {
        if (!G || G !== g || g.done) return stopTimer();
        var f = clamp(1 - (performance.now() - t0) / tot, 0, 1), ti = $('snTi'); if (!ti) return stopTimer();
        ti.style.width = (f * 100) + '%'; ti.style.background = f > 0.5 ? '#4ade80' : f > 0.25 ? '#fbbf24' : '#ef4444';
        if (f <= 0) { stopTimer(); answer(-1); }
      }, 100);
    }
    function stopTimer() { if (tm) { clearInterval(tm); tm = null; } }
    function say(t) { var s = $('snSay'); if (s) { s.textContent = t; s.classList.remove('pop'); void s.offsetWidth; s.classList.add('pop'); } }
    function answer(k) {
      var g = G; if (!g || g.done) return; g.done = true; stopTimer();
      var q = g.cur, ok = k === q.ans, opts = document.querySelectorAll('.snOpt');
      Array.prototype.forEach.call(opts, function (b, i) { b.disabled = true; if (i === q.ans) b.classList.add('ok'); else if (i === k) b.classList.add('bad'); });
      var pa = $('snPaper'), bird = $('snBird');
      if (ok) { g.ok++; g.streak++; g.best = Math.max(g.best, g.streak); say(pick(MASC_OK)); if (pa) pa.classList.add('good'); if (bird) bird.classList.add('hop'); sparks(); MS.sfx('ok'); }
      else {
        g.wrong++; g.streak = 0; g.hearts--; say(k < 0 ? 'Vaqt tugadi!' : pick(MASC_BAD)); if (pa) pa.classList.add('shake'); if (bird) bird.classList.add('sad'); MS.sfx('bad');
        try { navigator.vibrate && navigator.vibrate(50); } catch (e) {}
        g.mist.push({ s: q.it.s, l: q.it.l, p: q.it.p });
        var he = $('snHe'); if (he) he.innerHTML = hearts();
      }
      // to'ldirish: yashirin so'zni ko'rsatish
      if (q.fillWord) { var sp = document.querySelectorAll('.snBayt span')[1]; if (sp) sp.innerHTML = E(q.bayt[1].replace('___', '')) + '<u>' + E(q.fillWord) + '</u>'; }
      var ex = $('snEx');
      ex.innerHTML = '<div class="snExp"><b>' + E(q.it.s) + '</b><p>' + E(q.it.p) + '</p>' + (q.type === 's2b' || q.type === 'd2s' ? '<div class="snEb">' + E(q.it.l[0]) + '<br>' + E(q.it.l[1]) + '</div>' : '') + '</div><button type="button" class="mgBtn" id="snNext">' + (g.hearts <= 0 ? 'Natija' : g.i + 1 >= g.P.n ? 'Yakunlash' : 'Keyingi ›') + '</button>';
      $('snNext').onclick = next; ex.scrollIntoView && ex.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    function sparks() {
      var pa = $('snPaper'); if (!pa) return;
      for (var i = 0; i < 12; i++) { var s = document.createElement('i'); s.className = 'snSp'; s.textContent = ['✨', '⭐', '🌟'][i % 3]; s.style.setProperty('--dx', (Math.random() * 160 - 80) + 'px'); s.style.setProperty('--dy', (-40 - Math.random() * 90) + 'px'); s.style.left = (30 + Math.random() * 40) + '%'; pa.appendChild(s); setTimeout((function (el) { return function () { el.remove(); }; })(s), 1000); }
    }
    function next() {
      var g = G; if (!g) return;
      if (g.hearts <= 0) return finish(false);
      g.i++; if (g.i >= g.P.n) return finish(true);
      round();
    }
    function finish(win) {
      var g = G; stopTimer(); var m = g.wrong, n = g.P.n;
      var st = !win ? 0 : (m === 0 ? 3 : m <= Math.ceil(n * 0.2) ? 2 : 1);
      if (win) { var p = prog(); p.done = Math.max(p.done, g.lv); p.stars[g.lv] = Math.max(p.stars[g.lv] || 0, st); LS.s('sn_prog', p); }
      MS.sfx(win ? 'win' : 'lose'); MG.info('');
      var lv = g.lv, mist = g.mist.slice(0, 12), ok = g.ok, best = g.best;
      var h = '<div class="mgRes"><div style="font-size:46px">' + (win ? '📜' : '🐦') + '</div><h2>' + (win ? 'Ofarin, san’at ustasi!' : 'Jonlar tugadi') + '</h2>' + (win ? '<div class="mgStars">' + MG.stars(st) + '</div>' : '<p class="mgNote" style="text-align:center">Izohlarni takrorlab, yana urinib ko‘ring.</p>') +
        '<div class="mgKv"><div><b>' + ok + '/' + (ok + m) + '</b><span>to‘g‘ri</span></div><div><b>' + m + '</b><span>xato</span></div><div><b>' + best + '</b><span>eng uzun seriya</span></div></div>' +
        (mist.length ? '<div class="mgH3" style="text-align:left">Takrorlang</div>' + mist.map(function (x) { return '<details class="mgDet"><summary>' + E(x.s) + '</summary><div class="mgV">' + E(x.l[0]) + '<br>' + E(x.l[1]) + '</div><div class="mgE">' + E(x.p) + '</div></details>'; }).join('') : '') +
        '<div class="mgBtns">' + (win && lv < LV ? '<button class="mgBtn" id="snN">Keyingi bosqich ›</button>' : '') + (win ? '<button class="mgBtn" id="snC" style="background:linear-gradient(135deg,#ffd45e,#e09a00)">🏅 A+ sertifikat</button>' : '') + '<button class="mgBtn g" id="snA">Qayta o‘ynash</button><button class="mgBtn g" id="snM">Bosqichlar</button></div></div>';
      setBody(h);
      if ($('snN')) $('snN').onclick = function () { var nx = lv + 1; if (!STATE.prem && nx > FREE) return MG.goPrem(); start(nx); };
      if ($('snC')) $('snC').onclick = function () { MG.cert({ game: 'San‘at ustasi', lv: lv, stars: st }); };
      $('snA').onclick = function () { start(lv); }; $('snM').onclick = menu;
    }

    window.openBayt = open;
    MG.registerGame(['bayt', '🐦', 'San‘at ustasi', 'Tayyor baytlar, she’riy san’atlar', open]);
  }
})();
