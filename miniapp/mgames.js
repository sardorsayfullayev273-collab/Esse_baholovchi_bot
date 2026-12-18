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
    var A = null, need = false, curFile = '', VOL = 0.55;
    function elem() { if (!A) { A = new Audio(); A.loop = true; A.preload = 'auto'; try { A.setAttribute('playsinline', ''); A.setAttribute('webkit-playsinline', ''); } catch (e) {} A.addEventListener('error', function () { need = false; }); A.addEventListener('pause', function () { if (cur && curFile && !document.hidden && !stoppedByUs) need = true; }); } return A; }
    var stoppedByUs = false;
    function fire(a) { need = false; var p; try { p = a.play(); } catch (e) { need = true; return; } if (p && p.catch) p.catch(function () { need = true; }); }
    function kick() { if (cur && curFile && A && A.paused && !muted) fire(A); }
    ['pointerdown', 'touchend', 'click', 'keydown'].forEach(function (ev) { document.addEventListener(ev, function () { if (need || (cur && curFile && A && A.paused)) kick(); }, true); });
    setInterval(function () { if (cur && curFile && A && A.paused && !document.hidden && !muted) kick(); }, 4000);
    var api = {
      get muted() { return muted; },
      state: function () { return A ? { src: A.src, paused: A.paused, t: A.currentTime, err: !!A.error } : null; },
      float: function (on) { floatOn = on; ui(); },
      play: function (name, file) {
        if (cur === name && A && !A.paused) return;
        api.stop(true); cur = name; curFile = file || '';
        if (file) {
          var a = elem(); a.loop = true; a.volume = muted ? 0 : VOL;
          if (a.getAttribute('data-f') !== file) { a.setAttribute('data-f', file); a.src = 'music/' + file + '.mp3?v=192'; }
          try { a.currentTime = 0; } catch (e) {}
          fire(a);
        } else if (SYNTH) {
          if (!ensure()) { ui(); return; }
          try { ctx.resume(); } catch (e) {}
          mood = MOODS[name] || MOODS.play; step = 0; bar = 0; motif = null; nextT = ctx.currentTime + 0.1; clearInterval(timer); timer = setInterval(tick, 40);
        }
        ui();
      },
      stop: function (keepCur) {
        clearInterval(timer); timer = null; mood = null; need = false;
        stoppedByUs = true; if (A) { try { A.pause(); } catch (e) {} } stoppedByUs = false;
        if (!keepCur) { cur = ''; curFile = ''; }
        ui();
      },
      toggle: function () {
        muted = !muted; LS.s('ms_mute', muted ? 1 : 0);
        if (master) master.gain.value = muted ? 0 : 0.5;
        if (A) A.volume = muted ? 0 : VOL;
        ui(); var bs = document.querySelectorAll('.msBtn'); Array.prototype.forEach.call(bs, function (b) { b.textContent = muted ? '🔇' : '🔊'; });
      },
      /* qisqa effektlar (to'g'ri, xato, sakrash, zarba, g'alaba...) */
      sfx: function (k) {
        if (muted || !ensure()) return; try { ctx.resume(); } catch (e) {}
        var t = ctx.currentTime + 0.01;
        function tone(f0, f1, d, v, type, dl) { var o = ctx.createOscillator(), g = ctx.createGain(); o.type = type || 'sine'; var st = t + (dl || 0); o.frequency.setValueAtTime(f0, st); if (f1) o.frequency.exponentialRampToValueAtTime(f1, st + d); env(g, st, 0.01, d, v); o.connect(g); g.connect(master); o.start(st); o.stop(st + d + 0.05); }
        function swoosh(d, v, f0, f1) { var s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; fl.type = 'bandpass'; fl.Q.value = 2; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + d); env(g, t, 0.02, d, v); s.connect(fl); fl.connect(g); g.connect(master); s.start(t); s.stop(t + d + 0.1); }
        if (k === 'ok') { tone(784, 0, 0.22, 0.28, 'triangle'); tone(1175, 0, 0.3, 0.26, 'triangle', 0.09); }
        else if (k === 'bad') { tone(196, 110, 0.32, 0.3, 'sawtooth'); }
        else if (k === 'jump') { swoosh(0.35, 0.3, 500, 2400); tone(330, 660, 0.25, 0.14, 'sine'); }
        else if (k === 'hit') { tone(120, 45, 0.3, 0.6, 'sine'); swoosh(0.25, 0.35, 1800, 300); }
        else if (k === 'water') { tone(900, 1400, 0.12, 0.14, 'sine'); tone(1200, 1800, 0.12, 0.12, 'sine', 0.1); tone(1000, 1500, 0.14, 0.1, 'sine', 0.2); }
        else if (k === 'win') { [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, 0, 0.5, 0.22, 'triangle', i * 0.12); }); }
        else if (k === 'lose') { [392, 330, 262, 196].forEach(function (f, i) { tone(f, 0, 0.45, 0.22, 'triangle', i * 0.18); }); }
        else if (k === 'tick') { tone(1500, 0, 0.05, 0.1, 'square'); }
        else if (k === 'shoot') { swoosh(0.18, 0.25, 3000, 800); }
        else if (k === 'flip') { tone(600, 900, 0.07, 0.12, 'triangle'); }
        /* v200: Poyga uchun vaziyatga mos ovozlar */
        else if (k.indexOf('hoof') === 0) { var hk = +k.charAt(4) || 0; tone(95 - hk * 9, 48, 0.09, 0.2, 'sine'); swoosh(0.05, 0.12, 900 + hk * 250, 350); }
        else if (k === 'land') { tone(85, 40, 0.18, 0.4, 'sine'); swoosh(0.16, 0.2, 1200, 250); }
        else if (k === 'neigh') { var no = ctx.createOscillator(), ng = ctx.createGain(), nf = ctx.createBiquadFilter(); no.type = 'sawtooth'; nf.type = 'bandpass'; nf.frequency.value = 1500; nf.Q.value = 1.4; no.frequency.setValueAtTime(520, t); no.frequency.linearRampToValueAtTime(980, t + 0.16); no.frequency.linearRampToValueAtTime(640, t + 0.34); no.frequency.linearRampToValueAtTime(360, t + 0.6); var nl = ctx.createOscillator(), nlg = ctx.createGain(); nl.frequency.value = 24; nlg.gain.value = 38; nl.connect(nlg); nlg.connect(no.frequency); nl.start(t); nl.stop(t + 0.65); ng.gain.setValueAtTime(0.0001, t); ng.gain.exponentialRampToValueAtTime(0.26, t + 0.05); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.62); no.connect(nf); nf.connect(ng); ng.connect(master); no.start(t); no.stop(t + 0.65); }
        else if (k === 'growl') { var go = ctx.createOscillator(), gg = ctx.createGain(), gf = ctx.createBiquadFilter(); go.type = 'sawtooth'; go.frequency.setValueAtTime(95, t); go.frequency.linearRampToValueAtTime(70, t + 0.7); gf.type = 'lowpass'; gf.frequency.value = 520; var gl = ctx.createOscillator(), glg = ctx.createGain(); gl.frequency.value = 32; glg.gain.value = 0.12; gl.connect(glg); glg.connect(gg.gain); gl.start(t); gl.stop(t + 0.75); gg.gain.setValueAtTime(0.0001, t); gg.gain.exponentialRampToValueAtTime(0.2, t + 0.12); gg.gain.exponentialRampToValueAtTime(0.0001, t + 0.72); go.connect(gf); gf.connect(gg); gg.connect(master); go.start(t); go.stop(t + 0.75); swoosh(0.5, 0.06, 400, 200); }
        else if (k === 'howl') { var ho = ctx.createOscillator(), hg = ctx.createGain(); ho.type = 'sine'; ho.frequency.setValueAtTime(330, t); ho.frequency.exponentialRampToValueAtTime(620, t + 0.9); ho.frequency.exponentialRampToValueAtTime(420, t + 2.0); var hv = ctx.createOscillator(), hvg = ctx.createGain(); hv.frequency.value = 5.5; hvg.gain.value = 9; hv.connect(hvg); hvg.connect(ho.frequency); hv.start(t); hv.stop(t + 2.1); hg.gain.setValueAtTime(0.0001, t); hg.gain.exponentialRampToValueAtTime(0.12, t + 0.5); hg.gain.exponentialRampToValueAtTime(0.0001, t + 2.0); ho.connect(hg); hg.connect(master); ho.start(t); ho.stop(t + 2.1); }
        else if (k === 'horn') { [0, 0.28].forEach(function (dl, hi) { var ho2 = ctx.createOscillator(), ho3 = ctx.createOscillator(), hg2 = ctx.createGain(), hf = ctx.createBiquadFilter(); ho2.type = ho3.type = 'sawtooth'; var f0 = hi ? 392 : 294; ho2.frequency.value = f0; ho3.frequency.value = f0 * 1.005; hf.type = 'lowpass'; hf.frequency.value = 1300; var st2 = t + dl; hg2.gain.setValueAtTime(0.0001, st2); hg2.gain.exponentialRampToValueAtTime(0.17, st2 + 0.06); hg2.gain.exponentialRampToValueAtTime(0.0001, st2 + (hi ? 0.9 : 0.3)); ho2.connect(hf); ho3.connect(hf); hf.connect(hg2); hg2.connect(master); ho2.start(st2); ho3.start(st2); ho2.stop(st2 + 1); ho3.stop(st2 + 1); }); }
      },
      btnHtml: function () { return '<button type="button" class="msBtn" onclick="window.MS.toggle()">' + (muted ? '🔇' : '🔊') + '</button>'; }
    };
    document.addEventListener('visibilitychange', function () { if (document.hidden) { if (A) { stoppedByUs = true; try { A.pause(); } catch (e) {} stoppedByUs = false; } } else if (cur && curFile) { setTimeout(kick, 200); } });
    return api;
  })();
  window.MS = MS;

  /* ======================================================= UMUMIY OYNA */
  var ROOT = null, STATE = { prem: null, free: 2 };
  function offJ(f, v) {   /* v197: offlayn nusxa — internet bo'lmasa oxirgi yuklangan nusxa ishlatiladi */
    var k = 'ofl:' + f;
    return fetch(f + '?v=' + v).then(function (r) { if (!r.ok) throw new Error(f); return r.text(); })
      .then(function (t) { var j = JSON.parse(t); try { localStorage.setItem(k, t); } catch (e) {} return j; })
      .catch(function (e) { var t = null; try { t = localStorage.getItem(k); } catch (x) {} if (t) { try { return JSON.parse(t); } catch (y) {} } throw e; });
  }
  function getJ(f) { return offJ(f, 190); }
  window.__mg_offJ = offJ;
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
    $('mgX').onclick = function () { close(); }; MS.float(false);
    if (window.BackNav && !LTOK) LTOK = window.BackNav.push(function () { LTOK = null; close(true); });
    MS.play(mood, file);
  }
  var LTOK = null, SUBF = null, SUBT = null;
  function sub(fn) { SUBF = fn; if (window.BackNav && !SUBT) { SUBT = window.BackNav.push(function () { SUBT = null; var f = SUBF; SUBF = null; if (f) f(); }); } }
  function unsub() { SUBF = null; if (SUBT && window.BackNav) { var t = SUBT; SUBT = null; window.BackNav.release(t); } }
  function close(fromNav) { unsub(); if (LTOK && window.BackNav) { var t = LTOK; LTOK = null; if (!fromNav) window.BackNav.release(t); } MS.stop(); MS.float(true); if (ROOT) { ROOT.classList.remove('on'); ROOT.innerHTML = ''; } document.body.style.overflow = ''; }
  function body(h) { var b = $('mgBody'); b.innerHTML = h; b.scrollTop = 0; return b; }
  function info(h) { var i = $('mgInfo'); if (i) i.innerHTML = h; }
  function goPrem() { close(); setTimeout(function () { try { window.openSection && window.openSection('apkPrem'); } catch (e) {} }, 320); }
  function stars(n) { return [1, 2, 3].map(function (k) { return '<i class="' + (k <= n ? '' : 'off') + '">⭐</i>'; }).join(''); }


  /* ======================================================= A+ SERTIFIKAT */
  function who() {
    try { var p = JSON.parse(localStorage.getItem('ms_app_prof') || '{}'); var n = p.name || p.full_name || p.first_name || p.login; if (n) return String(n); } catch (e) {}
    try { var u = window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.initDataUnsafe && window.Telegram.WebApp.initDataUnsafe.user; if (u && u.first_name) return u.first_name + (u.last_name ? ' ' + u.last_name : ''); } catch (e) {}
    return 'O‘quvchi';
  }
  function certCanvas(o) {
    var W = 1600, H = 1130, c = document.createElement('canvas'); c.width = W; c.height = H; var x = c.getContext('2d');
    var g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#0a1b55'); g.addColorStop(0.5, '#0f2a7a'); g.addColorStop(1, '#091a4d'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    // naqsh (nuqtalar)
    x.fillStyle = 'rgba(255,214,120,.06)'; for (var i = 0; i < 90; i++) for (var j = 0; j < 64; j++) if ((i + j) % 2 === 0) { x.beginPath(); x.arc(i * 18 + 10, j * 18 + 10, 1.6, 0, 7); x.fill(); }
    var gold = x.createLinearGradient(0, 0, W, 0); gold.addColorStop(0, '#b8860b'); gold.addColorStop(0.5, '#ffe08a'); gold.addColorStop(1, '#b8860b');
    x.strokeStyle = gold; x.lineWidth = 10; x.strokeRect(34, 34, W - 68, H - 68); x.lineWidth = 3; x.strokeRect(58, 58, W - 116, H - 116);
    [[58, 58, 1, 1], [W - 58, 58, -1, 1], [58, H - 58, 1, -1], [W - 58, H - 58, -1, -1]].forEach(function (q) {
      x.save(); x.translate(q[0], q[1]); x.scale(q[2], q[3]); x.strokeStyle = gold; x.lineWidth = 4;
      x.beginPath(); x.moveTo(0, 90); x.quadraticCurveTo(0, 0, 90, 0); x.stroke(); x.beginPath(); x.moveTo(0, 60); x.quadraticCurveTo(0, 0, 60, 0); x.stroke();
      x.fillStyle = '#ffe08a'; x.beginPath(); x.arc(22, 22, 9, 0, 7); x.fill(); x.restore();
    });
    x.textAlign = 'center'; x.fillStyle = '#ffe08a';
    x.font = '600 34px Georgia,serif'; x.fillText('ESSE AKADEMIYASI  •  MILLIY SERTIFIKAT', W / 2, 150);
    x.font = '700 120px Georgia,serif'; x.fillStyle = gold; x.fillText('SERTIFIKAT', W / 2, 290);
    x.strokeStyle = gold; x.lineWidth = 3; x.beginPath(); x.moveTo(W / 2 - 260, 325); x.lineTo(W / 2 + 260, 325); x.stroke();
    x.fillStyle = '#d6dffa'; x.font = 'italic 40px Georgia,serif'; x.fillText('Ushbu sertifikat egasi', W / 2, 400);
    var nm = o.name || who(), fs = 110; x.fillStyle = '#fff'; do { x.font = 'italic 700 ' + fs + 'px Georgia,serif'; fs -= 4; } while (x.measureText(nm).width > W - 360 && fs > 40);
    x.fillText(nm, W / 2, 540);
    x.strokeStyle = 'rgba(255,224,138,.6)'; x.lineWidth = 2; x.beginPath(); x.moveTo(W / 2 - 440, 575); x.lineTo(W / 2 + 440, 575); x.stroke();
    x.fillStyle = '#d6dffa'; x.font = '40px Georgia,serif';
    x.fillText('«' + o.game + '» o‘yinida ' + o.lv + '-bosqichni', W / 2, 650); x.fillText('muvaffaqiyatli yakunlab, o‘z bilimini isbotladi', W / 2, 705);
    // yulduzlar
    for (var k = 0; k < 3; k++) { x.font = '70px serif'; x.fillStyle = k < (o.stars || 1) ? '#ffd23f' : 'rgba(255,255,255,.2)'; x.fillText('★', W / 2 - 80 + k * 80, 800); }
    // muhr
    var sx = W - 300, sy = H - 270, sr = 118;
    var sg = x.createRadialGradient(sx - 30, sy - 30, 10, sx, sy, sr); sg.addColorStop(0, '#ffe9a0'); sg.addColorStop(1, '#b07a00');
    x.fillStyle = sg; x.beginPath(); for (var a = 0; a < 40; a++) { var rr = a % 2 ? sr : sr - 12, an = a * Math.PI / 20; x.lineTo(sx + Math.cos(an) * rr, sy + Math.sin(an) * rr); } x.closePath(); x.fill();
    x.strokeStyle = '#7a5000'; x.lineWidth = 4; x.beginPath(); x.arc(sx, sy, sr - 26, 0, 7); x.stroke();
    x.fillStyle = '#4a2f00'; x.font = '800 92px Georgia,serif'; x.fillText('A+', sx, sy + 30); x.font = '700 22px Georgia,serif'; x.fillText('DARAJA', sx, sy + 66);
    // pastki qator
    var d = new Date(), ds = ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + d.getFullYear();
    x.textAlign = 'left'; x.fillStyle = '#ffe08a'; x.font = '30px Georgia,serif'; x.fillText('Sana: ' + ds, 140, H - 160);
    var no = 'EA-' + (Date.now() % 1000000) + '-' + Math.floor(Math.random() * 90 + 10); x.fillStyle = 'rgba(255,224,138,.8)'; x.font = '24px Georgia,serif'; x.fillText('№ ' + no, 140, H - 120);
    x.strokeStyle = '#ffe08a'; x.lineWidth = 2; x.beginPath(); x.moveTo(520, H - 165); x.lineTo(820, H - 165); x.stroke(); x.fillStyle = '#d6dffa'; x.font = 'italic 26px Georgia,serif'; x.textAlign = 'center'; x.fillText('Sardor Sayfullayev', 670, H - 125);
    return c;
  }
  var CERT_TOK = null;
  function cert(o) {
    var c = certCanvas(o || {}), url = c.toDataURL('image/jpeg', 0.92);
    var ov = document.createElement('div'); ov.id = 'mgCert'; ov.className = 'mgCert';
    ov.innerHTML = '<div class="mgCertBox"><div class="mgCertT">🏅 A+ sertifikat</div><img alt="Sertifikat" src="' + url + '"><p>Rasmni saqlash uchun «Saqlash» tugmasini bosing yoki rasmni bosib turing.</p><div class="mgBtns"><button class="mgBtn" id="mgCSave">⬇ Saqlash</button><button class="mgBtn g" id="mgCShare">↗ Ulashish</button><button class="mgBtn g" id="mgCX">Yopish</button></div></div>';
    document.body.appendChild(ov);
    function shut(fromNav) { if (ov.parentNode) ov.parentNode.removeChild(ov); if (CERT_TOK && window.BackNav) { var t = CERT_TOK; CERT_TOK = null; if (!fromNav) window.BackNav.release(t); } }
    if (window.BackNav) CERT_TOK = window.BackNav.push(function () { CERT_TOK = null; shut(true); });
    ov.querySelector('#mgCX').onclick = function () { shut(); };
    ov.querySelector('#mgCSave').onclick = function () { try { var a = document.createElement('a'); a.href = url; a.download = 'A+_sertifikat.jpg'; document.body.appendChild(a); a.click(); a.remove(); say('Saqlanmoqda… (yuklanmalar papkasi)'); } catch (e) { say('Rasmni bosib turib saqlang'); } };
    ov.querySelector('#mgCShare').onclick = function () {
      c.toBlob(function (b) { try { var f = new File([b], 'A+_sertifikat.jpg', { type: 'image/jpeg' }); if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f], title: 'A+ sertifikat' }); else say('Ulashish bu qurilmada qo‘llanmaydi — rasmni saqlab yuboring'); } catch (e) { say('Rasmni saqlab yuboring'); } }, 'image/jpeg', 0.92);
    };
    MS.sfx('win');
  }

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
    info(''); unsub(); clearInterval(JF.timer);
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
    sub(jfMenu);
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
    el.classList.add('open'); JF.open.push(k); MS.sfx('flip');
    if (JF.open.length < 2) return;
    JF.moves++; $('mgJm').textContent = 'Urinish: ' + JF.moves;
    var a = JF.cards[JF.open[0]], b = JF.cards[JF.open[1]], ea = document.querySelector('.mgCard[data-k="' + JF.open[0] + '"]'), eb = el;
    if (a.k === b.k && a.side !== b.side) {
      JF.found++; MS.sfx('ok'); $('mgJf').textContent = JF.found + '/' + JF.pairs.length; JF.open = [];
      setTimeout(function () { ea.classList.add('done'); eb.classList.add('done'); }, 250);
      if (JF.found >= JF.pairs.length) setTimeout(jfEnd, 900);
    } else {
      JF.miss++; JF.lock = true; setTimeout(function () { MS.sfx('bad'); }, 300); try { navigator.vibrate && navigator.vibrate(30); } catch (e) {}
      setTimeout(function () { ea.classList.remove('open'); eb.classList.remove('open'); JF.open = []; JF.lock = false; }, 900);
    }
  }
  function jfEnd() {
    clearInterval(JF.timer); var n = JF.pairs.length, sec = Math.floor((Date.now() - JF.t0) / 1000), st = JF.moves <= n * 1.6 ? 3 : JF.moves <= n * 2.4 ? 2 : 1;
    var p = LS.g('mg_juft', {}), key = JF.cat + JF.lv; p[key] = Math.max(p[key] || 0, st); LS.s('mg_juft', p);
    var h = '<div class="mgRes"><div style="font-size:44px">🃏</div><h2>Hamma juftlik topildi!</h2><div class="mgStars">' + stars(st) + '</div><div class="mgKv"><div><b>' + JF.moves + '</b><span>urinish</span></div><div><b>' + JF.miss + '</b><span>xato</span></div><div><b>' + Math.floor(sec / 60) + ':' + ('0' + (sec % 60)).slice(-2) + '</b><span>vaqt</span></div></div>' +
      '<div class="mgH3" style="text-align:left">Juftliklar</div>' + JF.pairs.map(function (q) { return '<details class="mgDet"><summary>' + E(q.a) + ' ↔ ' + E(q.b) + '</summary>' + (q.full ? '<div class="mgE">' + E(q.full) + '</div>' : '') + '</details>'; }).join('') +
      '<div class="mgBtns">' + (JF.lv < 2 ? '<button class="mgBtn" id="mgN">Keyingi daraja ›</button>' : '') + '<button class="mgBtn" id="mgC" style="background:linear-gradient(135deg,#ffd45e,#e09a00)">🏅 A+ sertifikat</button><button class="mgBtn g" id="mgA">Qayta o‘ynash</button><button class="mgBtn g" id="mgM">Mavzular</button></div></div>';
    body(h); MS.sfx('win');
    $('mgC').onclick = function () { cert({ game: 'Juftlik topish', lv: JF.lv + 1, stars: st }); };
    if ($('mgN')) $('mgN').onclick = function () { jfStart(JF.lv + 1); };
    $('mgA').onclick = function () { jfStart(JF.lv); }; $('mgM').onclick = jfMenu;
  }

  /* ======================================================= KIRISH KARTALARI (Mashq sahifasi) */
  var GAMES = [['bayt', '📜', 'Bayt yig‘ish', 'She’riy san’atlar', bayt], ['juft', '🃏', 'Juftlik topish', 'Sinonim, paronim, obrazlar', juft]];
  window.openBayt = bayt; window.openJuft = juft;
  function inject() {
    var m = $('mashq'); if (!m || m.querySelector('.mgRow')) return;
    Array.prototype.forEach.call(m.querySelectorAll('.pgBig'), function (x) { x.remove(); });
    var anchor = m.querySelector('.csEntry:not(.pgBig)') || m.querySelector('.pgHead');
    var big = null, pg = GAMES.filter(function (g) { return g[0] === 'poyga'; })[0];
    if (pg) {
      big = document.createElement('button'); big.type = 'button'; big.className = 'csEntry pgBig';
      big.innerHTML = '<img src="img/pg_karta.jpg?v=195" alt="" onerror="this.remove()"><div class="csEt"><small>O‘YIN</small><b>Poyga</b><span>Bo‘rilardan qoching, savollarga javob berib A+ qal‘aga yeting.</span><em>O‘ynash ›</em></div>';
      big.onclick = function () { pg[4](); };
    }
    var row = document.createElement('div'); row.className = 'mgRow';
    row.innerHTML = GAMES.filter(function (g) { return g[0] !== 'poyga'; }).map(function (g) { return '<button type="button" class="mgEnt" data-g="' + g[0] + '"><i>' + g[1] + '</i><b>' + E(g[2]) + '</b><span>' + E(g[3]) + '</span></button>'; }).join('');
    var ref = anchor && anchor.nextSibling;
    if (anchor) { if (big) m.insertBefore(big, ref); m.insertBefore(row, big ? big.nextSibling : ref); }
    else { if (big) m.appendChild(big); m.appendChild(row); }
    Array.prototype.forEach.call(row.querySelectorAll('.mgEnt'), function (b) { b.onclick = function () { GAMES.forEach(function (g) { if (g[0] === b.dataset.g) g[4](); }); }; });
  }
  window.__mg = { cert: cert, MS: MS, LS: LS, E: E, shuffle: shuffle, say: say, open: open, close: close, body: body, info: info, goPrem: goPrem, stars: stars, STATE: STATE, prem: prem, sub: sub, unsub: unsub, registerGame: function (g) { var k = -1; GAMES.forEach(function (x, i) { if (x[0] === g[0]) k = i; }); if (k >= 0) GAMES[k] = g; else GAMES.push(g); var r = document.querySelector('.mgRow'); if (r) r.remove(); inject(); } };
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
