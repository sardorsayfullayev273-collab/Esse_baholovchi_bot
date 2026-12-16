/* v190: Mashq o'yinlari — musiqa tizimi (MS), Bayt yig'ish, Juftlik topish.
   Musiqa: avval music/<nom>.mp3 (bo'lsa), bo'lmasa ilovaning o'zida sintez qilinadi. Nazariya bo'limlarida musiqa yo'q. */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); };
  function E(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  var LS = {
    g: function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    s: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function say(m) { try { if (window.notify) { window.notify(m); return; } } catch (e) {} try { alert(m); } catch (e) {} }

  /* ======================================================= MUSIQA */
  var MS = (function () {
    var ctx = null, master = null, noiseBuf = null, timer = null, mood = null, step = 0, nextT = 0, audio = null, cur = '', motif = null, bar = 0;
    var SYNTH = false, muted = !!LS.g('ms_mute', 0), floatOn = true, btn = null;
    var ROOT = 293.66;   // re (D)
    function hz(semi) { return ROOT * Math.pow(2, semi / 12); }
    var HIJAZ = [0, 1, 4, 5, 7, 8, 10, 12, 13, 16, 17, 19], RAST = [0, 2, 4, 5, 7, 9, 10, 12, 14, 16, 17, 19], NAH = [0, 2, 3, 5, 7, 8, 11, 12, 14, 15, 17, 19];
    /* kayfiyatlar: bpm, shkala, davullar (16 qadam: K=dum, T=tek, S=soft), melodiya ehtimoli, pad */
    var MOODS = {
      war:   { bpm: 98, sc: HIJAZ, dr: 'K..T..K.K.T.T..T', mel: 0.5, oct: -12, pad: 1, bass: 1 },
      fest:  { bpm: 136, sc: RAST, dr: 'K.TTK.T.K.TTK.TT', mel: 0.7, oct: 0, pad: 0, bass: 0 },
      calm:  { bpm: 64, sc: NAH, dr: '', mel: 0.28, oct: 0, pad: 1, bass: 0 },
      play:  { bpm: 104, sc: RAST, dr: 'S..S..S.S..S..S.', mel: 0.45, oct: 0, pad: 1, bass: 0 },
      sea:   { bpm: 62, sc: HIJAZ, dr: 'K...............', mel: 0.18, oct: -12, pad: 1, bass: 1 },
      boss:  { bpm: 122, sc: HIJAZ, dr: 'K.KTK.TTK.KTK.T.', mel: 0.6, oct: -12, pad: 1, bass: 1 },
      chase: { bpm: 152, sc: HIJAZ, dr: 'K.TKK.TKK.TKK.T.', mel: 0.65, oct: 0, pad: 0, bass: 1 }
    };
    function ensure() {
      if (ctx) return true;
      try {
        var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
        ctx = new AC(); master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5;
        var comp = ctx.createDynamicsCompressor(); master.connect(comp); comp.connect(ctx.destination);
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate); var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        return true;
      } catch (e) { return false; }
    }
    function env(g, t, a, d, v) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
    function kick(t, v) { var o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.14); env(g, t, 0.005, 0.28, v); o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.35); }
    function tek(t, v, f) { var s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; fl.type = 'bandpass'; fl.frequency.value = f || 2200; fl.Q.value = 1.2; env(g, t, 0.003, 0.07, v); s.connect(fl); fl.connect(g); g.connect(master); s.start(t); s.stop(t + 0.12); }
    function pluck(t, f, dur, v, type) { var o = ctx.createOscillator(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = type || 'triangle'; o.frequency.value = f; fl.type = 'lowpass'; fl.frequency.setValueAtTime(3200, t); fl.frequency.exponentialRampToValueAtTime(500, t + dur); env(g, t, 0.004, dur, v); o.connect(fl); fl.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05); }
    function pad(t, f, dur, v) { [0, 1].forEach(function (k) { var o = ctx.createOscillator(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = f * (k ? 1.006 : 0.994); fl.type = 'lowpass'; fl.frequency.value = 650; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + dur * 0.4); g.gain.linearRampToValueAtTime(0.0001, t + dur); o.connect(fl); fl.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.1); }); }
    function mkMotif(m) { var sc = m.sc, a = []; var idx = 3; for (var i = 0; i < 16; i++) { if (Math.random() < m.mel * (i % 4 === 0 ? 1.5 : 0.9)) { idx = Math.max(0, Math.min(sc.length - 1, idx + Math.floor(Math.random() * 5) - 2)); a.push(idx); } else a.push(-1); } return a; }
    function tick() {
      if (!ctx || !mood) return;
      var m = mood, dt = 60 / m.bpm / 4;
      while (nextT < ctx.currentTime + 0.18) {
        var s = step % 16, t = nextT;
        if (s === 0) { bar++; if (bar % 4 === 1 || !motif) motif = mkMotif(m); if (m.pad && bar % 2 === 1) { var base = m.sc[bar % 8 < 4 ? 0 : 3] + m.oct - 12; pad(t, hz(base), dt * 32, 0.05); pad(t, hz(base + 7), dt * 32, 0.035); } }
        var d = m.dr.charAt(s);
        if (d === 'K') kick(t, 0.55); else if (d === 'T') tek(t, 0.22, 2600); else if (d === 'S') tek(t, 0.1, 4200);
        if (m.bass && (s === 0 || s === 8)) pluck(t, hz(m.sc[0] + m.oct - 12), dt * 4, 0.16, 'sine');
        var n = motif[s]; if (n >= 0) pluck(t, hz(m.sc[n] + m.oct + (n > 7 ? 0 : 0)), dt * 3.2, 0.1, 'triangle');
        step++; nextT += dt;
      }
    }
    function ui() {
      if (!floatOn) { if (btn) btn.style.display = 'none'; return; }
      if (!btn) { btn = document.createElement('button'); btn.type = 'button'; btn.id = 'msMute'; btn.onclick = function () { api.toggle(); }; document.body.appendChild(btn); }
      btn.textContent = muted ? '🔇' : '🔊'; btn.style.display = cur ? 'flex' : 'none';
    }
    var api = {
      get muted() { return muted; },
      float: function (on) { floatOn = on; ui(); },
      play: function (name, file) {
        if (cur === name) return; api.stop(true); cur = name;
        var go = function () {
          if (cur !== name) return;
          if (!ensure()) { ui(); return; }
          try { ctx.resume(); } catch (e) {}
          mood = MOODS[name] || MOODS.play; step = 0; bar = 0; motif = null; nextT = ctx.currentTime + 0.1; clearInterval(timer); timer = setInterval(tick, 40); ui();
        };
        if (file) {   // tayyor mp3 bo'lsa — shuni ishlatamiz
          try {
            fetch('music/' + file + '.mp3', { method: 'HEAD' }).then(function (r) {
              if (cur !== name) return;
              if (r.ok) { audio = new Audio('music/' + file + '.mp3'); audio.loop = true; audio.volume = muted ? 0 : 0.6; audio.play().catch(function () {}); ui(); } else { ui(); }   // mp3 yo'q: sintez o'chirilgan (SYNTH=false)
            }).catch(function () { ui(); });
          } catch (e) { go(); }
        } else if (SYNTH) go();
        ui();
      },
      stop: function (keepCur) {
        clearInterval(timer); timer = null; mood = null;
        if (audio) { try { audio.pause(); } catch (e) {} audio = null; }
        if (!keepCur) cur = '';
        ui();
      },
      toggle: function () {
        muted = !muted; LS.s('ms_mute', muted ? 1 : 0);
        if (master) master.gain.value = muted ? 0 : 0.5;
        if (audio) audio.volume = muted ? 0 : 0.6;
        ui(); var bs = document.querySelectorAll('.msBtn'); Array.prototype.forEach.call(bs, function (b) { b.textContent = muted ? '🔇' : '🔊'; });
      },
      btnHtml: function () { return '<button type="button" class="msBtn" onclick="window.MS.toggle()">' + (muted ? '🔇' : '🔊') + '</button>'; }
    };
    document.addEventListener('visibilitychange', function () { if (!ctx) return; if (document.hidden) { try { ctx.suspend(); } catch (e) {} if (audio) audio.pause(); } else if (cur) { try { ctx.resume(); } catch (e) {} if (audio) audio.play().catch(function () {}); } });
    return api;
  })();
  window.MS = MS;

  /* ======================================================= UMUMIY OYNA */
  var ROOT = null, STATE = { prem: null, free: 2 };
  function getJ(f) { return fetch(f + '?v=190').then(function (r) { if (!r.ok) throw new Error(f); return r.json(); }); }
  function api(path) {
    if (typeof window.apiFetch !== 'function' || typeof window.apiUrl !== 'function') return Promise.resolve({ _none: true });
    return window.apiFetch(window.apiUrl('/api/ax/mt/' + path), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).then(function (r) { return r.json(); }).catch(function () { return {}; });
  }
  function prem() {
    return api('gstate').then(function (g) {
      if (g && g.ok) { STATE.prem = !!g.premium; LS.s('cs_prem', STATE.prem ? 1 : 0); } else if (g && g._none) STATE.prem = true; else STATE.prem = !!LS.g('cs_prem', 0);
      return STATE.prem;
    });
  }
  function root() {
    if (ROOT) return ROOT;
    ROOT = document.createElement('div'); ROOT.id = 'mgRoot'; document.body.appendChild(ROOT); return ROOT;
  }
  function open(title, mood, file) {
    var r = root(); r.classList.add('on'); document.body.style.overflow = 'hidden';
    r.innerHTML = '<div class="mgTop"><button type="button" class="mgX" id="mgX">✕</button><div class="mgTt" id="mgTt">' + E(title) + '</div><div id="mgInfo" class="mgInfo"></div>' + MS.btnHtml() + '</div><div class="mgBody" id="mgBody"></div>';
    $('mgX').onclick = close; MS.float(false);
    MS.play(mood, file);
  }
  function close() { MS.stop(); MS.float(true); if (ROOT) { ROOT.classList.remove('on'); ROOT.innerHTML = ''; } document.body.style.overflow = ''; }
  function body(h) { var b = $('mgBody'); b.innerHTML = h; b.scrollTop = 0; return b; }
  function info(h) { var i = $('mgInfo'); if (i) i.innerHTML = h; }
  function goPrem() { close(); try { window.openSection && window.openSection('apkPrem'); } catch (e) {} }
  function stars(n) { return [1, 2, 3].map(function (k) { return '<i class="' + (k <= n ? '' : 'off') + '">⭐</i>'; }).join(''); }

  /* ======================================================= BAYT YIG'ISH */
  var BY = { data: null, lv: 1, qi: 0, items: [], lives: 3, mist: 0, ok: 0, cur: null, step: 0, want: [], chips: [], pos: 0, wrongSan: [] };
  var BLV = 6, BPER = 5;
  function bayt() {
    open('Bayt yig‘ish', 'calm', 'bayt');
    body('<div class="mgLoad">⏳ Yuklanmoqda…</div>');
    Promise.all([getJ('bayt_data.json'), prem()]).then(function (r) { BY.data = r[0]; byMenu(); }).catch(function () { body('<div class="mgErr">Ma‘lumotni yuklab bo‘lmadi. Internetni tekshiring.</div>'); });
  }
  function byMenu() {
    var p = LS.g('mg_bayt', { done: 0, stars: {} }), h = '<div class="mgHero"><small>MUMTOZ • O‘YIN</small><h2>Bayt yig‘ish</h2><p>Aralash so‘zlardan baytni tartib bilan yig‘ing, keyin unda qaysi she’riy san’at borligini toping.</p></div><div class="mgH3">Bosqichlar</div><div class="mgLv">';
    for (var i = 1; i <= BLV; i++) {
      var pm = !STATE.prem && i > STATE.free, lock = i > p.done + 1 && !pm, s = p.stars[i] || 0;
      h += '<button type="button" class="mgLb' + (lock ? ' lock' : '') + (i === p.done + 1 ? ' cur' : '') + '" data-l="' + i + '" data-p="' + (pm ? 1 : 0) + '">' + (pm ? '👑' : lock ? '🔒' : i) + '<small>' + (pm ? 'Premium' : lock ? '' : '★★★'.slice(0, s) + '☆☆☆'.slice(0, 3 - s)) + '</small></button>';
    }
    h += '</div>' + (STATE.prem ? '' : '<button type="button" class="mgPrem" id="mgPrem">👑 Premium: barcha bosqichlar ochiladi</button>') + '<p class="mgNote">Har bosqichda 5 ta bayt. Bepul: 1–' + STATE.free + '-bosqich. Pastroq bosqichlarda baytlar qisqa, yuqorida uzunroq.</p>';
    body(h);
    info('');
    if ($('mgPrem')) $('mgPrem').onclick = goPrem;
    Array.prototype.forEach.call(document.querySelectorAll('.mgLb'), function (b) { b.onclick = function () { var l = +b.dataset.l; if (b.dataset.p === '1') return goPrem(); if (l > p.done + 1) return; byStart(l); }; });
  }
  function nw(it) { return it.l.join(' ').split(/\s+/).length; }
  function byStart(lv) {
    var all = BY.data.slice().sort(function (a, b) { return nw(a) - nw(b); }), n = all.length, per = Math.ceil(n / BLV);
    var lo = Math.max(0, Math.min(n - BPER, (lv - 1) * Math.floor((n - BPER) / (BLV - 1)))), pool = all.slice(lo, lo + Math.max(BPER + 3, per));
    BY.lv = lv; BY.items = shuffle(pool).slice(0, BPER); BY.qi = 0; BY.lives = 3; BY.mist = 0; BY.ok = 0; BY.wrongSan = [];
    byRound();
  }
  function toks(line) { var o = []; line.split(/\s+/).filter(Boolean).forEach(function (w) { if (/^[,.;:!?—–-]+$/.test(w) && o.length) o[o.length - 1] += w; else o.push(w); }); return o; }
  function byRound() {
    var it = BY.items[BY.qi]; BY.cur = it; BY.step = 0;
    var t0 = toks(it.l[0]), t1 = toks(it.l[1]); BY.want = t0.concat(t1); BY.cut = t0.length; BY.pos = 0;
    BY.chips = shuffle(BY.want.map(function (w, i) { return { w: w, i: i, used: false }; }));
    var tries = 0; while (tries++ < 5 && BY.chips.every(function (c, k) { return c.i === k; })) BY.chips = shuffle(BY.chips);
    info('Bayt ' + (BY.qi + 1) + '/' + BPER + ' &nbsp; ' + '❤️'.repeat(BY.lives));
    byDrawBuild();
  }
  function byDrawBuild() {
    var built = '', i;
    for (i = 0; i < BY.want.length; i++) { if (i === BY.cut) built += '<br>'; built += i < BY.pos ? '<span class="mgW ok">' + E(BY.want[i]) + '</span> ' : ''; }
    var h = '<div class="mgPaper"><div class="mgPh">1-bosqich • Baytni yig‘ing</div><div class="mgBuilt">' + (built || '<span class="mgHint">So‘zlarni birinchi so‘zdan boshlab, tartib bilan bosing…</span>') + '</div></div><div class="mgChips">' +
      BY.chips.map(function (c, k) { return '<button type="button" class="mgChip' + (c.used ? ' used' : '') + '" data-k="' + k + '"' + (c.used ? ' disabled' : '') + '>' + E(c.w) + '</button>'; }).join('') + '</div><p class="mgNote">Xatolar: ' + BY.mist + '</p>';
    body(h);
    Array.prototype.forEach.call(document.querySelectorAll('.mgChip'), function (b) { b.onclick = function () { byTap(+b.dataset.k, b); }; });
  }
  function byTap(k, el) {
    var c = BY.chips[k]; if (!c || c.used) return;
    if (c.w === BY.want[BY.pos]) { c.used = true; BY.pos++; if (BY.pos >= BY.want.length) { byDrawBuild(); setTimeout(bySan, 500); } else byDrawBuild(); }
    else {
      BY.mist++; el.classList.add('bad'); try { navigator.vibrate && navigator.vibrate(40); } catch (e) {}
      setTimeout(function () { el.classList.remove('bad'); var n = document.querySelector('.mgNote'); if (n) n.textContent = 'Xatolar: ' + BY.mist; }, 350);
    }
  }
  function bySan() {
    var it = BY.cur, names = []; BY.data.forEach(function (d) { if (names.indexOf(d.s) < 0 && d.s !== it.s) names.push(d.s); });
    var opts = shuffle([it.s].concat(shuffle(names).slice(0, 3)));
    var h = '<div class="mgPaper"><div class="mgPh">2-bosqich • Qaysi she’riy san’at?</div><div class="mgBuilt done">' + E(it.l[0]) + '<br>' + E(it.l[1]) + '</div></div><div class="mgOpts">' +
      opts.map(function (o, i) { return '<button type="button" class="mgOpt" data-o="' + E(o) + '"><b>' + 'ABCD'[i] + '</b><span>' + E(o) + '</span></button>'; }).join('') + '</div><div id="mgEx"></div>';
    body(h);
    Array.prototype.forEach.call(document.querySelectorAll('.mgOpt'), function (b) {
      b.onclick = function () {
        var ok = b.dataset.o === it.s; Array.prototype.forEach.call(document.querySelectorAll('.mgOpt'), function (x) { x.disabled = true; if (x.dataset.o === it.s) x.classList.add('ok'); else if (x === b) x.classList.add('bad'); });
        if (ok) BY.ok++; else { BY.lives--; BY.wrongSan.push(it); info('Bayt ' + (BY.qi + 1) + '/' + BPER + ' &nbsp; ' + ('❤️'.repeat(Math.max(0, BY.lives)) || '💔')); }
        $('mgEx').innerHTML = '<div class="mgExp"><b>' + E(it.s) + '.</b> ' + E(it.p) + '</div><button type="button" class="mgBtn" id="mgNext">' + (BY.lives <= 0 || BY.qi >= BPER - 1 ? 'Natija ›' : 'Keyingi bayt ›') + '</button>';
        $('mgNext').onclick = function () { BY.qi++; if (BY.lives <= 0 || BY.qi >= BPER) byEnd(); else byRound(); };
      };
    });
  }
  function byEnd() {
    var win = BY.lives > 0, st = !win ? 0 : (BY.mist <= 2 && BY.lives === 3) ? 3 : (BY.mist <= 6 && BY.lives >= 2) ? 2 : 1;
    if (win) { var p = LS.g('mg_bayt', { done: 0, stars: {} }); p.done = Math.max(p.done, BY.lv); p.stars[BY.lv] = Math.max(p.stars[BY.lv] || 0, st); LS.s('mg_bayt', p); }
    var h = '<div class="mgRes"><div style="font-size:44px">' + (win ? '📜' : '💔') + '</div><h2>' + (win ? 'Ajoyib, ' + BY.lv + '-bosqich tugadi!' : 'Bu safar bo‘lmadi') + '</h2><div class="mgStars">' + stars(st) + '</div>' +
      '<div class="mgKv"><div><b>' + BY.ok + '/' + BPER + '</b><span>san’at to‘g‘ri</span></div><div><b>' + BY.mist + '</b><span>yig‘ishda xato</span></div></div>' +
      (BY.wrongSan.length ? '<div class="mgH3" style="text-align:left">Takrorlang</div>' + BY.wrongSan.map(function (it) { return '<details class="mgDet"><summary>' + E(it.s) + '</summary><div class="mgV">' + E(it.l[0]) + '<br>' + E(it.l[1]) + '</div><div class="mgE">' + E(it.p) + '</div></details>'; }).join('') : '') +
      '<div class="mgBtns">' + (win && BY.lv < BLV ? '<button class="mgBtn" id="mgN">Keyingi bosqich ›</button>' : '') + '<button class="mgBtn g" id="mgA">Qayta o‘ynash</button><button class="mgBtn g" id="mgM">Bosqichlar</button></div></div>';
    body(h); info('');
    if ($('mgN')) $('mgN').onclick = function () { var nx = BY.lv + 1; if (!STATE.prem && nx > STATE.free) return goPrem(); byStart(nx); };
    $('mgA').onclick = function () { byStart(BY.lv); }; $('mgM').onclick = byMenu;
  }

  /* ======================================================= JUFTLIK TOPISH */
  var JF = { data: null, cat: 'sin', pairs: [], cards: [], open: [], found: 0, moves: 0, miss: 0, t0: 0, timer: 0, lock: false, lv: 1 };
  var JCAT = { sin: ['Sinonim', 'so‘z ↔ ma’nodosh', true], par: ['Paronim', 'so‘z ↔ ma’nosi', false], obraz: ['Badiiy asar obrazlari', 'obraz ↔ asar', false], all: ['Aralash', 'hammasidan', false] };
  var JLV = [6, 8, 10];
  function juft() {
    open('Juftlik topish', 'play', 'juft');
    body('<div class="mgLoad">⏳ Yuklanmoqda…</div>');
    Promise.all([getJ('juft_data.json'), prem()]).then(function (r) { JF.data = r[0]; jfMenu(); }).catch(function () { body('<div class="mgErr">Ma‘lumotni yuklab bo‘lmadi. Internetni tekshiring.</div>'); });
  }
  function jfMenu() {
    info('');
    var h = '<div class="mgHero"><small>XOTIRA • O‘YIN</small><h2>Juftlik topish</h2><p>Kartalarni oching va juftini toping. Kam urinish — ko‘p yulduz.</p></div><div class="mgH3">Mavzu</div><div class="mgCats">';
    Object.keys(JCAT).forEach(function (k) { var c = JCAT[k], lock = !STATE.prem && !c[2]; h += '<button type="button" class="mgCat" data-c="' + k + '" data-p="' + (lock ? 1 : 0) + '"><b>' + (lock ? '👑 ' : '') + E(c[0]) + '</b><span>' + E(c[1]) + '</span></button>'; });
    h += '</div>' + (STATE.prem ? '' : '<button type="button" class="mgPrem" id="mgPrem">👑 Premium: barcha mavzular ochiladi</button>') + '<p class="mgNote">Bepul: Sinonim. Har mavzuda 3 daraja: 6, 8 va 10 juft.</p>';
    body(h); if ($('mgPrem')) $('mgPrem').onclick = goPrem;
    Array.prototype.forEach.call(document.querySelectorAll('.mgCat'), function (b) { b.onclick = function () { if (b.dataset.p === '1') return goPrem(); jfLevels(b.dataset.c); }; });
  }
  function jfLevels(cat) {
    JF.cat = cat; var p = LS.g('mg_juft', {}), h = '<button type="button" class="mgBk" id="mgBk">‹ Mavzular</button><div class="mgH3">' + E(JCAT[cat][0]) + '</div><div class="mgLv three">';
    JLV.forEach(function (n, i) { var s = (p[cat + i] || 0); h += '<button type="button" class="mgLb" data-i="' + i + '">' + n + '<small>juft ' + ('★★★'.slice(0, s) + '☆☆☆'.slice(0, 3 - s)) + '</small></button>'; });
    h += '</div>'; body(h); $('mgBk').onclick = jfMenu;
    Array.prototype.forEach.call(document.querySelectorAll('.mgLb'), function (b) { b.onclick = function () { jfStart(+b.dataset.i); }; });
  }
  function short(t, n) { t = String(t); return t.length > n ? t.slice(0, n - 1) + '…' : t; }
  function jfPool(cat) {
    var d = JF.data, out = [];
    if (cat === 'sin' || cat === 'all') d.sin.forEach(function (x) { out.push({ a: x[0], b: x[1], g: 'sin:' + x[0].toLowerCase(), n: 'Sinonim' }); });
    if (cat === 'par' || cat === 'all') d.par.forEach(function (x) { out.push({ a: x[0], b: short(x[1], 30), g: 'par:' + x[2], n: x[2], full: x[1] }); });
    if (cat === 'obraz' || cat === 'all') d.obraz.forEach(function (x) { out.push({ a: x[0], b: x[1], g: 'ob:' + x[1], n: 'Asar: ' + x[1], full: x[2] }); });
    return out;
  }
  function jfStart(li) {
    var n = JLV[li], pool = shuffle(jfPool(JF.cat)), used = {}, pairs = [];
    for (var i = 0; i < pool.length && pairs.length < n; i++) { var p = pool[i]; if (used[p.g]) continue; used[p.g] = 1; pairs.push(p); }
    JF.lv = li; JF.pairs = pairs;
    var cards = []; pairs.forEach(function (p, k) { cards.push({ t: p.a, k: k, side: 'a' }); cards.push({ t: p.b, k: k, side: 'b' }); });
    JF.cards = shuffle(cards); JF.open = []; JF.found = 0; JF.moves = 0; JF.miss = 0; JF.lock = false; JF.t0 = 0; clearInterval(JF.timer); JF.timer = 0;
    var cols = n <= 6 ? 3 : 4, h = '<div class="mgJBar"><span id="mgJm">Urinish: 0</span><span id="mgJt">⏱ 0:00</span><span id="mgJf">0/' + n + '</span></div><div class="mgGrid c' + cols + '" id="mgGrid">' +
      JF.cards.map(function (c, k) { return '<button type="button" class="mgCard" data-k="' + k + '"><span class="in"><span class="bk"></span><span class="fr"><em>' + E(c.t) + '</em></span></span></button>'; }).join('') + '</div><div class="mgJBtns"><button type="button" class="mgBtn g" id="mgJq">Chiqish</button></div>';
    body(h); info('');
    $('mgJq').onclick = function () { clearInterval(JF.timer); jfLevels(JF.cat); };
    Array.prototype.forEach.call(document.querySelectorAll('.mgCard'), function (b) { b.onclick = function () { jfTap(+b.dataset.k, b); }; });
    jfBack();
  }
  function jfBack() { loadIm('img/juft_orqa.png').then(function (im) { if (im) { var st = document.getElementById('mgJs') || document.createElement('style'); st.id = 'mgJs'; st.textContent = '.mgCard .bk{background:url(img/juft_orqa.png) center/cover!important}.mgCard .fr{background:url(img/juft_old.png) center/cover!important}'; document.head.appendChild(st); } }); }
  function loadIm(src) { return new Promise(function (res) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { res(null); }; i.src = src; }); }
  function jfTap(k, el) {
    if (JF.lock || el.classList.contains('open') || el.classList.contains('done')) return;
    if (!JF.t0) { JF.t0 = Date.now(); JF.timer = setInterval(function () { var s = Math.floor((Date.now() - JF.t0) / 1000), t = $('mgJt'); if (t) t.textContent = '⏱ ' + Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); else clearInterval(JF.timer); }, 500); }
    el.classList.add('open'); JF.open.push(k);
    if (JF.open.length < 2) return;
    JF.moves++; $('mgJm').textContent = 'Urinish: ' + JF.moves;
    var a = JF.cards[JF.open[0]], b = JF.cards[JF.open[1]], ea = document.querySelector('.mgCard[data-k="' + JF.open[0] + '"]'), eb = el;
    if (a.k === b.k && a.side !== b.side) {
      JF.found++; $('mgJf').textContent = JF.found + '/' + JF.pairs.length; JF.open = [];
      setTimeout(function () { ea.classList.add('done'); eb.classList.add('done'); }, 250);
      if (JF.found >= JF.pairs.length) setTimeout(jfEnd, 900);
    } else {
      JF.miss++; JF.lock = true; try { navigator.vibrate && navigator.vibrate(30); } catch (e) {}
      setTimeout(function () { ea.classList.remove('open'); eb.classList.remove('open'); JF.open = []; JF.lock = false; }, 900);
    }
  }
  function jfEnd() {
    clearInterval(JF.timer); var n = JF.pairs.length, sec = Math.floor((Date.now() - JF.t0) / 1000), st = JF.moves <= n * 1.6 ? 3 : JF.moves <= n * 2.4 ? 2 : 1;
    var p = LS.g('mg_juft', {}), key = JF.cat + JF.lv; p[key] = Math.max(p[key] || 0, st); LS.s('mg_juft', p);
    var h = '<div class="mgRes"><div style="font-size:44px">🃏</div><h2>Hamma juftlik topildi!</h2><div class="mgStars">' + stars(st) + '</div><div class="mgKv"><div><b>' + JF.moves + '</b><span>urinish</span></div><div><b>' + JF.miss + '</b><span>xato</span></div><div><b>' + Math.floor(sec / 60) + ':' + ('0' + (sec % 60)).slice(-2) + '</b><span>vaqt</span></div></div>' +
      '<div class="mgH3" style="text-align:left">Juftliklar</div>' + JF.pairs.map(function (q) { return '<details class="mgDet"><summary>' + E(q.a) + ' ↔ ' + E(q.b) + '</summary>' + (q.full ? '<div class="mgE">' + E(q.full) + '</div>' : '') + '</details>'; }).join('') +
      '<div class="mgBtns">' + (JF.lv < 2 ? '<button class="mgBtn" id="mgN">Keyingi daraja ›</button>' : '') + '<button class="mgBtn g" id="mgA">Qayta o‘ynash</button><button class="mgBtn g" id="mgM">Mavzular</button></div></div>';
    body(h);
    if ($('mgN')) $('mgN').onclick = function () { jfStart(JF.lv + 1); };
    $('mgA').onclick = function () { jfStart(JF.lv); }; $('mgM').onclick = jfMenu;
  }

  /* ======================================================= KIRISH KARTALARI (Mashq sahifasi) */
  var GAMES = [['bayt', '📜', 'Bayt yig‘ish', 'She’riy san’atlar', bayt], ['juft', '🃏', 'Juftlik topish', 'Sinonim, paronim, obrazlar', juft]];
  window.openBayt = bayt; window.openJuft = juft;
  function inject() {
    var m = $('mashq'); if (!m || m.querySelector('.mgRow')) return;
    var row = document.createElement('div'); row.className = 'mgRow';
    row.innerHTML = GAMES.map(function (g) { return '<button type="button" class="mgEnt" data-g="' + g[0] + '"><i>' + g[1] + '</i><b>' + E(g[2]) + '</b><span>' + E(g[3]) + '</span></button>'; }).join('');
    var anchor = m.querySelector('.csEntry') || m.querySelector('.pgHead');
    if (anchor && anchor.nextSibling) m.insertBefore(row, anchor.nextSibling); else m.appendChild(row);
    Array.prototype.forEach.call(row.querySelectorAll('.mgEnt'), function (b) { b.onclick = function () { GAMES.forEach(function (g) { if (g[0] === b.dataset.g) g[4](); }); }; });
  }
  window.__mg = { MS: MS, LS: LS, E: E, shuffle: shuffle, say: say, open: open, close: close, body: body, info: info, goPrem: goPrem, stars: stars, STATE: STATE, prem: prem, registerGame: function (g) { GAMES.push(g); var r = document.querySelector('.mgRow'); if (r) r.remove(); inject(); } };
  inject(); setInterval(inject, 1300);

  /* ======================================================= MAVJUD O'YINLARGA MUSIQA */
  function hook(name, mood, file) {
    var f = window[name]; if (typeof f !== 'function' || f.__ms) return false;
    var w = function () { try { MS.play(mood, file); } catch (e) {} return f.apply(this, arguments); }; w.__ms = 1; window[name] = w; return true;
  }
  function hookQuit() {
    var f = window.gmQuit; if (typeof f !== 'function' || f.__ms) return;
    var w = function () { try { MS.stop(); } catch (e) {} return f.apply(this, arguments); }; w.__ms = 1; window.gmQuit = w;
  }
  [0, 700, 2500, 6000].forEach(function (t) { setTimeout(function () { hook('gmStart', 'play', 'juft'); hookQuit(); }, t); });
  window.__mgHooks = { castle: function (on) { if (on) { MS.float(false); MS.play('war', 'qala'); } else { MS.stop(); MS.float(true); } } };
})();
