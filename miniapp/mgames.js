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
        loadSamples();
        return true;
      } catch (e) { return false; }
    }
    /* v213: haqiqiy ovoz fayllari (ixtiyoriy): miniapp/snd/<nom>.mp3 bo'lsa — o'sha ishlatiladi, bo'lmasa sintez */
    var SAMPLES = {}, SNAMES = ['neigh', 'fall', 'howl', 'growl', 'cheer', 'aww', 'groan', 'death', 'cannon', 'arrowhit', 'shoot', 'wall', 'boss', 'gallop', 'ok', 'bad', 'win', 'lose', 'flip', 'pop', 'tap', 'gift', 'box', 'horn', 'water', 'land', 'jump', 'bark', 'run', 'move', 'capture', 'check', 'bulb', 'tick', 'star', 'unlock', 'levelup'];
    function loadSamples() { SNAMES.forEach(function (k) { try { fetch('snd/' + k + '.mp3?v=233').then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) { return new Promise(function (ok, no) { ctx.decodeAudioData(b, ok, no); }); }).then(function (buf) { SAMPLES[k] = buf; }).catch(function () {}); } catch (e) {} }); }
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
      /* v233: uzluksiz (takrorlanuvchi) ovoz — masalan otning oyoq tovushi. Fayl bo'lmasa false qaytaradi */
      loopOn: function (k, rate) {
        try {
          if (muted || !ensure() || !SAMPLES[k]) return false; ctx.resume();
          var L = MS._lp || (MS._lp = {}); var o = L[k];
          if (!o) { var s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = SAMPLES[k]; s.loop = true; g.gain.value = 0.0001; s.connect(g); g.connect(master); s.start(); g.gain.setTargetAtTime(0.55, ctx.currentTime, 0.12); o = L[k] = { s: s, g: g }; }
          if (rate) o.s.playbackRate.setTargetAtTime(rate, ctx.currentTime, 0.2);
          return true;
        } catch (e) { return false; }
      },
      loopOff: function (k) {
        try { var o = MS._lp && MS._lp[k]; if (!o) return; delete MS._lp[k]; o.g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.1); setTimeout(function () { try { o.s.stop(); } catch (e) {} }, 500); } catch (e) {}
      },
      sfx: function (k) {
        if (muted || !ensure()) return; try { ctx.resume(); } catch (e) {}
        var t = ctx.currentTime + 0.01;
        if (SAMPLES[k]) { try { var sb = ctx.createBufferSource(), sg = ctx.createGain(); sb.buffer = SAMPLES[k]; sg.gain.value = 0.9; sb.connect(sg); sg.connect(master); sb.start(t); } catch (e) {} return; }
        if (k === 'neighS') k = 'neigh'; else if (k === 'move') k = 'flip'; else if (k === 'capture') k = 'bad'; else if (k === 'bulb' || k === 'star' || k === 'unlock' || k === 'levelup') k = 'ok'; else if (k === 'tap' || k === 'tick' || k === 'check') k = 'pop';
        if (SAMPLES[k]) { try { var sb2 = ctx.createBufferSource(), sg2 = ctx.createGain(); sb2.buffer = SAMPLES[k]; sg2.gain.value = 0.9; sb2.connect(sg2); sg2.connect(master); sb2.start(t); } catch (e) {} return; }
        function tone(f0, f1, d, v, type, dl) { var o = ctx.createOscillator(), g = ctx.createGain(); o.type = type || 'sine'; var st = t + (dl || 0); o.frequency.setValueAtTime(f0, st); if (f1) o.frequency.exponentialRampToValueAtTime(f1, st + d); env(g, st, 0.01, d, v); o.connect(g); g.connect(master); o.start(st); o.stop(st + d + 0.05); }
        function swoosh(d, v, f0, f1) { var s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; fl.type = 'bandpass'; fl.Q.value = 2; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + d); env(g, t, 0.02, d, v); s.connect(fl); fl.connect(g); g.connect(master); s.start(t); s.stop(t + d + 0.1); }
        /* v213: jonli ovozlar — formantli sintez (ot, bo'ri, odam, jang) */
        function noise(d, v, type, f0, f1, q, dl) { var s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; s.loop = true; fl.type = type; fl.Q.value = q || 1; var st = t + (dl || 0); fl.frequency.setValueAtTime(f0, st); if (f1) fl.frequency.exponentialRampToValueAtTime(f1, st + d); g.gain.setValueAtTime(0.0001, st); g.gain.exponentialRampToValueAtTime(v, st + Math.min(0.02, d / 4)); g.gain.exponentialRampToValueAtTime(0.0001, st + d); s.connect(fl); fl.connect(g); g.connect(master); s.start(st); s.stop(st + d + 0.05); }
        /* voice: pts=[[vaqt,chastota],...], fm=[[formant,Q,kuch],...], vib=[Hz,chuqurlik], br=nafas shovqini */
        function voice(pts, fm, vol, o) {
          o = o || {}; var dl = o.dl || 0, st = t + dl, dur = pts[pts.length - 1][0];
          var osc = ctx.createOscillator(), amp = ctx.createGain(); osc.type = o.type || 'sawtooth';
          osc.frequency.setValueAtTime(pts[0][1], st);
          for (var i = 1; i < pts.length; i++) osc.frequency.linearRampToValueAtTime(pts[i][1], st + pts[i][0]);
          if (o.vib) { var lf = ctx.createOscillator(), lg = ctx.createGain(); lf.frequency.value = o.vib[0]; lg.gain.value = o.vib[1]; lf.connect(lg); lg.connect(osc.frequency); lf.start(st); lf.stop(st + dur + 0.1); }
          if (o.trem) { var tf = ctx.createOscillator(), tg = ctx.createGain(); tf.frequency.value = o.trem[0]; tg.gain.value = o.trem[1]; tf.connect(tg); tg.connect(amp.gain); tf.start(st); tf.stop(st + dur + 0.1); }
          var att = o.att || 0.04;
          amp.gain.setValueAtTime(0.0001, st); amp.gain.exponentialRampToValueAtTime(vol, st + att); amp.gain.setValueAtTime(vol, st + Math.max(att, dur * (o.hold || 0.6))); amp.gain.exponentialRampToValueAtTime(0.0001, st + dur);
          fm.forEach(function (f) { var bp = ctx.createBiquadFilter(), fg = ctx.createGain(); bp.type = 'bandpass'; bp.frequency.value = f[0]; bp.Q.value = f[1]; fg.gain.value = f[2]; osc.connect(bp); bp.connect(fg); fg.connect(amp); });
          amp.connect(master); osc.start(st); osc.stop(st + dur + 0.1);
          if (o.br) { var bs = ctx.createBufferSource(), bf = ctx.createBiquadFilter(), bg = ctx.createGain(); bs.buffer = noiseBuf; bs.loop = true; bf.type = 'bandpass'; bf.frequency.value = o.brf || 2400; bf.Q.value = 0.8; bg.gain.setValueAtTime(0.0001, st); bg.gain.exponentialRampToValueAtTime(vol * o.br, st + att); bg.gain.exponentialRampToValueAtTime(0.0001, st + dur); bs.connect(bf); bf.connect(bg); bg.connect(master); bs.start(st); bs.stop(st + dur + 0.1); }
        }
        function whinny(dl, sc, vol) { sc = sc || 1; vol = vol || 0.5;
          voice([[0, 520 * sc], [0.1, 1050 * sc], [0.2, 1480 * sc], [0.5, 1380 * sc], [0.7, 1100 * sc], [0.95, 640 * sc], [1.25, 430 * sc]], [[950, 5, 1.0], [2300, 6, 0.7], [3700, 7, 0.35]], vol, { dl: dl, vib: [17, 55 * sc], br: 0.5, brf: 3000, att: 0.05, hold: 0.55 });
          voice([[0, 360 * sc], [0.2, 700 * sc], [0.5, 690 * sc], [0.95, 330 * sc], [1.25, 220 * sc]], [[700, 4, 0.8], [1700, 5, 0.5]], vol * 0.5, { dl: dl, vib: [15, 30], att: 0.06, hold: 0.55 }); }
        var VX = {
          neigh: function () { whinny(0, 1, 0.45); },
          neighS: function () { voice([[0, 700], [0.12, 1300], [0.35, 1100], [0.55, 560]], [[950, 5, 1.0], [2300, 6, 0.7]], 0.32, { vib: [16, 40], br: 0.4, brf: 3000 }); },
          /* otning yiqilishi: qisqa qo'rqqan kishnash + tuyoq urilishi + chang */
          fall: function () { voice([[0, 760], [0.08, 1500], [0.28, 1700], [0.46, 900], [0.6, 520]], [[1000, 5, 1.0], [2500, 6, 0.7], [3800, 7, 0.3]], 0.42, { vib: [19, 70], br: 0.5, brf: 3200, att: 0.03, hold: 0.5 });
            tone(95, 38, 0.25, 0.55, 'sine', 0.38); noise(0.3, 0.35, 'lowpass', 900, 200, 0.7, 0.38); noise(0.5, 0.12, 'bandpass', 2500, 800, 0.6, 0.45);
            voice([[0, 330], [0.15, 250], [0.4, 180]], [[500, 3, 1.0], [1100, 4, 0.5]], 0.15, { dl: 0.7, br: 0.9, brf: 1800 }); },
          /* bo'ri uvlashi: ikki ovoz, sekin vibrato, nafas */
          howl: function () {
            voice([[0, 300], [0.5, 520], [1.1, 600], [1.8, 570], [2.5, 330]], [[520, 6, 1.0], [1150, 7, 0.55], [2300, 8, 0.15]], 0.28, { vib: [5.2, 7], br: 0.18, brf: 1500, att: 0.35, hold: 0.7, type: 'sawtooth' });
            voice([[0, 360], [0.6, 610], [1.2, 700], [1.9, 650], [2.6, 380]], [[560, 6, 1.0], [1250, 7, 0.5]], 0.16, { dl: 0.45, vib: [4.6, 8], att: 0.4, hold: 0.7 });
            voice([[0, 450], [0.5, 800], [1.0, 880], [1.5, 520]], [[700, 7, 1.0], [1500, 8, 0.4]], 0.07, { dl: 0.9, vib: [6, 9], att: 0.3 }); },
          growl: function () { voice([[0, 85], [0.35, 100], [0.7, 66]], [[300, 3, 1.0], [800, 4, 0.7], [1500, 5, 0.25]], 0.34, { trem: [31, 0.12], br: 0.45, brf: 700, att: 0.1, hold: 0.55 }); noise(0.6, 0.1, 'lowpass', 500, 200, 0.7); },
          bark: function () { voice([[0, 420], [0.08, 300], [0.2, 240]], [[650, 5, 1.0], [1500, 6, 0.5]], 0.26, { br: 0.5, brf: 1500, att: 0.01, hold: 0.3 }); },
          /* odam: olomon xursandchiligi (hurray + qarsak) */
          cheer: function () { [0, 0.07, 0.15, 0.04, 0.11].forEach(function (d, i) { var b = 190 + i * 37 + (i % 2 ? 40 : 0); voice([[0, b * 0.9], [0.18, b * 1.25], [0.55, b * 1.3], [1.1, b * 1.1], [1.5, b]], [[700, 4, 1.0], [1150, 5, 0.8], [2700, 6, 0.3]], 0.13, { dl: d, vib: [6 + i, 6], br: 0.4, brf: 2200, att: 0.12, hold: 0.7 }); });
            for (var i = 0; i < 26; i++) noise(0.05, 0.08 + Math.random() * 0.08, 'highpass', 2500 + Math.random() * 2500, 0, 0.8, 0.3 + i * 0.045 + Math.random() * 0.04); },
          /* odam: "voy" — afsus */
          aww: function () { [0, 0.06, 0.12].forEach(function (d, i) { var b = 230 - i * 22; voice([[0, b * 1.2], [0.3, b * 1.05], [0.9, b * 0.8]], [[480, 4, 1.0], [900, 5, 0.7], [2400, 6, 0.2]], 0.12, { dl: d, vib: [5, 5], br: 0.25, brf: 1500, att: 0.1 }); }); },
          groan: function () { voice([[0, 200], [0.35, 150], [0.6, 110]], [[450, 4, 1.0], [850, 5, 0.6]], 0.2, { vib: [6, 5], br: 0.3, brf: 1200, att: 0.05 }); },
          death: function () { voice([[0, 260], [0.12, 190], [0.3, 120]], [[600, 4, 1.0], [1100, 5, 0.6], [2400, 6, 0.2]], 0.2, { br: 0.5, brf: 1800, att: 0.015, hold: 0.4 }); tone(900, 500, 0.12, 0.08, 'square'); },
          boss: function () { voice([[0, 62], [0.4, 78], [1.0, 52]], [[220, 3, 1.0], [600, 4, 0.8], [1300, 5, 0.4]], 0.5, { trem: [24, 0.15], br: 0.5, brf: 600, att: 0.12, hold: 0.7 }); tone(48, 30, 0.9, 0.5, 'sine'); },
          /* jang */
          arrowhit: function () { tone(190, 70, 0.1, 0.5, 'sine'); noise(0.09, 0.3, 'bandpass', 1400, 600, 1.2); tone(1700, 1200, 0.04, 0.1, 'square'); },
          cannon: function () { tone(130, 28, 0.55, 0.9, 'sine'); noise(0.7, 0.55, 'lowpass', 1600, 120, 0.7); noise(0.12, 0.4, 'highpass', 2500, 0, 0.8); tone(70, 25, 0.8, 0.5, 'sine', 0.05); },
          fireb: function () { noise(0.45, 0.35, 'bandpass', 500, 2600, 1.3); noise(0.5, 0.14, 'highpass', 3000, 0, 0.8, 0.1); tone(220, 700, 0.3, 0.1, 'sawtooth'); },
          wall: function () { tone(70, 30, 0.35, 0.8, 'sine'); noise(0.5, 0.5, 'lowpass', 1200, 150, 0.8); for (var i = 0; i < 6; i++) tone(500 + Math.random() * 800, 200, 0.05, 0.1, 'square', 0.1 + i * 0.07 + Math.random() * 0.05); },
          drum: function () { tone(110, 45, 0.3, 0.7, 'sine'); noise(0.08, 0.2, 'bandpass', 900, 400, 1); },
          pop: function () { tone(300, 720, 0.1, 0.32, 'sine'); noise(0.07, 0.2, 'bandpass', 2200, 4200, 1); },
          gift: function () { [880, 1175, 1568, 2093, 2637].forEach(function (f, i) { tone(f, 0, 0.4, 0.14, 'triangle', i * 0.065); }); noise(0.5, 0.07, 'highpass', 5200, 0, 0.8, 0.1); },
          box: function () { tone(120, 55, 0.16, 0.6, 'sine'); tone(110, 50, 0.14, 0.5, 'sine', 0.13); noise(0.1, 0.18, 'lowpass', 700, 200, 0.8); },
          gallop: function () { tone(75, 40, 0.07, 0.35, 'sine'); tone(85, 40, 0.07, 0.3, 'sine', 0.11); noise(0.04, 0.12, 'bandpass', 1100, 400, 1, 0.01); noise(0.04, 0.1, 'bandpass', 1300, 500, 1, 0.12); }
        };
        if (k === 'ok') { tone(784, 0, 0.22, 0.28, 'triangle'); tone(1175, 0, 0.3, 0.26, 'triangle', 0.09); }
        else if (k === 'bad') { tone(311, 233, 0.28, 0.2, 'triangle'); tone(233, 156, 0.4, 0.2, 'triangle', 0.16); }
        else if (k === 'jump') { swoosh(0.35, 0.3, 500, 2400); tone(330, 660, 0.25, 0.14, 'sine'); }
        else if (k === 'hit') { tone(120, 45, 0.3, 0.6, 'sine'); swoosh(0.25, 0.35, 1800, 300); }
        else if (k === 'water') { tone(900, 1400, 0.12, 0.14, 'sine'); tone(1200, 1800, 0.12, 0.12, 'sine', 0.1); tone(1000, 1500, 0.14, 0.1, 'sine', 0.2); }
        else if (k === 'win') { [523, 659, 784, 1047, 1319].forEach(function (f, i) { tone(f, 0, 0.5, 0.22, 'triangle', i * 0.12); }); setTimeout(function () { try { api.sfx('cheer'); } catch (e) {} }, 350); }
        else if (k === 'lose') { [392, 330, 262, 196].forEach(function (f, i) { tone(f, 0, 0.45, 0.22, 'triangle', i * 0.18); }); setTimeout(function () { try { api.sfx('aww'); } catch (e) {} }, 300); }
        else if (k === 'tick') { tone(1500, 0, 0.05, 0.1, 'square'); }
        else if (k === 'shoot') { tone(260, 90, 0.14, 0.3, 'triangle'); tone(1100, 300, 0.1, 0.1, 'square'); swoosh(0.22, 0.22, 4200, 900); }
        else if (k === 'flip') { tone(600, 900, 0.07, 0.12, 'triangle'); }
        /* v200: Poyga uchun vaziyatga mos ovozlar */
        else if (k.indexOf('hoof') === 0) { var hk = +k.charAt(4) || 0; tone(95 - hk * 9, 48, 0.09, 0.2, 'sine'); swoosh(0.05, 0.12, 900 + hk * 250, 350); }
        else if (k === 'land') { tone(85, 40, 0.18, 0.4, 'sine'); swoosh(0.16, 0.2, 1200, 250); }
        else if (VX[k]) { VX[k](); }
        else if (k === 'horn') { [0, 0.28].forEach(function (dl, hi) { var ho2 = ctx.createOscillator(), ho3 = ctx.createOscillator(), hg2 = ctx.createGain(), hf = ctx.createBiquadFilter(); ho2.type = ho3.type = 'sawtooth'; var f0 = hi ? 392 : 294; ho2.frequency.value = f0; ho3.frequency.value = f0 * 1.005; hf.type = 'lowpass'; hf.frequency.value = 1300; var st2 = t + dl; hg2.gain.setValueAtTime(0.0001, st2); hg2.gain.exponentialRampToValueAtTime(0.17, st2 + 0.06); hg2.gain.exponentialRampToValueAtTime(0.0001, st2 + (hi ? 0.9 : 0.3)); ho2.connect(hf); ho3.connect(hf); hf.connect(hg2); hg2.connect(master); ho2.start(st2); ho3.start(st2); ho2.stop(st2 + 1); ho3.stop(st2 + 1); }); }
      },
      btnHtml: function () { return '<button type="button" class="msBtn" onclick="window.MS.toggle()">' + (muted ? '🔇' : '🔊') + '</button>'; }
    };
    document.addEventListener('visibilitychange', function () { if (document.hidden) { if (A) { stoppedByUs = true; try { A.pause(); } catch (e) {} stoppedByUs = false; } } else if (cur && curFile) { setTimeout(kick, 200); } });
    return api;
  })();
  window.MS = MS;

  /* ======================================================= UMUMIY OYNA */
  var ROOT = null, STATE = { prem: null, free: 99 };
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
    h += '</div>' + '' + '<p class="mgNote">Har bosqichda 5 ta bayt. Barcha bosqichlar bepul. Pastroq bosqichlarda baytlar qisqa, yuqorida uzunroq.</p>';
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
    Object.keys(JCAT).forEach(function (k) { var c = JCAT[k], lock = false; h += '<button type="button" class="mgCat" data-c="' + k + '" data-p="' + (lock ? 1 : 0) + '"><b>' + (lock ? '👑 ' : '') + E(c[0]) + '</b><span>' + E(c[1]) + '</span></button>'; });
    h += '</div>' + '' + '<p class="mgNote">Hamma mavzu bepul. Har mavzuda 3 daraja: 6, 8 va 10 juft.</p>';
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


  /* ======================================================= SOVG'A QUTISI (v216) — Juftlik topish o'rniga */
  var GB = { data: null, sm: null, cat: 'sin', lv: 0, q: [], i: 0, ok: 0, bad: 0, st: 0, best: 0, mist: [], lock: false };
  var GBCAT = { sin: ['Sinonim', 'so‘zning ma’nodoshi'], par: ['Paronim', 'so‘zning ma’nosi'], obraz: ['Badiiy asar obrazlari', 'obraz ↔ asar'], all: ['Aralash', 'hammasidan'] };
  var GBLV = [8, 12, 16], GBCOL = [['#ff5a6e', '#b3122e'], ['#4d8dff', '#1c4fc9'], ['#2ccf8d', '#0d8257']], GBGIFT = ['⭐', '💎', '🏆', '🪙', '🌟', '🎖️'];
  function gift() {
    open('Sovg‘a qutisi', 'play', 'juft');
    body('<div class="mgLoad">⏳ Yuklanmoqda…</div>');
    Promise.all([getJ('juft_data.json'), prem()]).then(function (r) { GB.data = r[0]; GB.sm = null; gbMenu(); }).catch(function () { body('<div class="mgErr">Ma‘lumotni yuklab bo‘lmadi. Internetni tekshiring.</div>'); });
  }
  function gbMenu() {
    info(''); unsub();
    var h = '<div class="mgHero"><small>SO‘Z BOYLIGI • O‘YIN</small><h2>🎁 Sovg‘a qutisi</h2><p>Savolda bitta so‘z chiqadi. 3 ta qutidan to‘g‘ri javobi borini oching — sovg‘a sizniki!</p></div><div class="mgH3">Mavzu</div><div class="mgCats">';
    Object.keys(GBCAT).forEach(function (k) { h += '<button type="button" class="mgCat" data-c="' + k + '"><b>' + E(GBCAT[k][0]) + '</b><span>' + E(GBCAT[k][1]) + '</span></button>'; });
    h += '</div><p class="mgNote">Hamma mavzu bepul. Har mavzuda 3 daraja: 8, 12 va 16 savol.</p>';
    body(h);
    Array.prototype.forEach.call(document.querySelectorAll('.mgCat'), function (b) { b.onclick = function () { gbLevels(b.dataset.c); }; });
  }
  function gbLevels(cat) {
    GB.cat = cat; var p = LS.g('mg_gift', {}), h = '<button type="button" class="mgBk" id="mgBk">‹ Mavzular</button><div class="mgH3">' + E(GBCAT[cat][0]) + '</div><div class="mgLv three">';
    GBLV.forEach(function (n, i) { var s = (p[cat + i] || 0); h += '<button type="button" class="mgLb" data-i="' + i + '">' + n + '<small>savol ' + ('★★★'.slice(0, s) + '☆☆☆'.slice(0, 3 - s)) + '</small></button>'; });
    h += '</div>'; body(h); $('mgBk').onclick = gbMenu;
    Array.prototype.forEach.call(document.querySelectorAll('.mgLb'), function (b) { b.onclick = function () { gbStart(+b.dataset.i); }; });
  }
  /* sinonim xaritasi: so'z -> {ma'nodoshlar} */
  function gbMap() {
    if (GB.sm) return GB.sm; var m = {};
    function add(a, b) { var k = a.toLowerCase(); (m[k] = m[k] || { w: a, s: {} }).s[b.toLowerCase()] = b; }
    GB.data.sin.forEach(function (p) { var a = String(p[0]).trim(), b = String(p[1]).trim(); if (!a || !b || a.toLowerCase() === b.toLowerCase()) return; add(a, b); add(b, a); });
    GB.sm = m; return m;
  }
  function gbMean(t) { var parts = String(t).split(','), r = parts[0].trim(); if (parts[1] && (r + ', ' + parts[1].trim()).length <= 34) r += ', ' + parts[1].trim(); return short(r, 38); }
  function gbPick(arr, n, bad) { var out = [], tries = 0; while (out.length < n && tries++ < 400) { var x = arr[Math.floor(Math.random() * arr.length)]; var k = String(x).toLowerCase(); if (bad[k]) continue; bad[k] = 1; out.push(x); } return out; }
  function gbMakeSin(m, keys, used) {
    for (var t = 0; t < 60; t++) {
      var k = keys[Math.floor(Math.random() * keys.length)], e = m[k]; if (used[k] || e.w.length > 20) continue;
      var parts = Object.keys(e.s).map(function (x) { return e.s[x]; }).filter(function (x) { return x.length <= 22; }); if (!parts.length) continue;
      var bad = {}; bad[k] = 1; Object.keys(e.s).forEach(function (x) { bad[x] = 1; var m2 = m[x]; if (m2) Object.keys(m2.s).forEach(function (y) { bad[y] = 1; }); });
      var pool = keys.filter(function (x) { return m[x].w.length <= 22; }).map(function (x) { return m[x].w; });
      var odd = parts.length >= 2 && Math.random() < 0.3, q;
      if (odd) {
        var two = shuffle(parts).slice(0, 2), non = gbPick(pool, 1, JSON.parse(JSON.stringify(bad))); if (non.length < 1) continue;
        var opts = shuffle([{ t: two[0], ok: 0 }, { t: two[1], ok: 0 }, { t: non[0], ok: 1 }]);
        q = { tag: 'SINONIM', w: e.w, p: '«' + e.w + '» ga sinonim BO‘LMAGAN so‘zni toping', o: opts.map(function (x) { return x.t; }), a: opts.findIndex(function (x) { return x.ok; }), e: e.w + ' ≈ ' + two[0] + ', ' + two[1] + '. «' + non[0] + '» ma’nodosh emas.' };
      } else {
        var one = parts[Math.floor(Math.random() * parts.length)], ds = gbPick(pool, 2, JSON.parse(JSON.stringify(bad))); if (ds.length < 2) continue;
        var o2 = shuffle([{ t: one, ok: 1 }, { t: ds[0], ok: 0 }, { t: ds[1], ok: 0 }]);
        q = { tag: 'SINONIM', w: e.w, p: '«' + e.w + '» so‘ziga sinonim (ma’nodosh) qaysi?', o: o2.map(function (x) { return x.t; }), a: o2.findIndex(function (x) { return x.ok; }), e: e.w + ' ≈ ' + parts.slice(0, 3).join(', ') };
      }
      used[k] = 1; return q;
    }
    return null;
  }
  function gbMakePar(used) {
    var P = GB.data.par; for (var t = 0; t < 60; t++) {
      var x = P[Math.floor(Math.random() * P.length)], key = 'p' + x[0].toLowerCase() + x[2]; if (used[key] || !x[1]) continue;
      var cor = gbMean(x[1]), bad = {}; bad[cor.toLowerCase()] = 1; var ds = [];
      var mate = P.filter(function (y) { return y[2] === x[2] && y[0] !== x[0]; })[0]; if (mate) { var mm = gbMean(mate[1]); if (!bad[mm.toLowerCase()]) { bad[mm.toLowerCase()] = 1; ds.push(mm); } }
      var pool = P.map(function (y) { return gbMean(y[1]); }); ds = ds.concat(gbPick(pool, 2 - ds.length, bad)); if (ds.length < 2) continue;
      var o = shuffle([{ t: cor, ok: 1 }, { t: ds[0], ok: 0 }, { t: ds[1], ok: 0 }]);
      used[key] = 1; return { tag: 'PARONIM', w: x[0], p: '«' + x[0] + '» so‘zining ma’nosi qaysi?', o: o.map(function (z) { return z.t; }), a: o.findIndex(function (z) { return z.ok; }), e: x[2] + ' — ' + x[0] + ': ' + x[1] };
    }
    return null;
  }
  function gbMakeOb(used) {
    var O = GB.data.obraz; for (var t = 0; t < 60; t++) {
      var x = O[Math.floor(Math.random() * O.length)], key = 'o' + x[0] + x[1]; if (used[key]) continue;
      var bad = {}; bad[x[1].toLowerCase()] = 1; var ds = gbPick(O.map(function (y) { return y[1]; }), 2, bad); if (ds.length < 2) continue;
      var o = shuffle([{ t: x[1], ok: 1 }, { t: ds[0], ok: 0 }, { t: ds[1], ok: 0 }]);
      used[key] = 1; return { tag: 'BADIIY ASAR', w: x[0], p: '«' + x[0] + '» qaysi asarning qahramoni?', o: o.map(function (z) { return z.t; }), a: o.findIndex(function (z) { return z.ok; }), e: x[0] + ' — «' + x[1] + '». ' + short(x[2] || '', 150) };
    }
    return null;
  }
  function gbBuild(cat, n) {
    var m = gbMap(), keys = Object.keys(m), used = {}, out = [], guard = 0;
    while (out.length < n && guard++ < n * 8) {
      var c = cat === 'all' ? (Math.random() < 0.5 ? 'sin' : Math.random() < 0.5 ? 'par' : 'obraz') : cat, q = c === 'sin' ? gbMakeSin(m, keys, used) : c === 'par' ? gbMakePar(used) : gbMakeOb(used);
      if (q) out.push(q);
    }
    return out;
  }
  function gbStart(li) {
    sub(function () { gbLevels(GB.cat); });
    GB.lv = li; GB.q = gbBuild(GB.cat, GBLV[li]); GB.i = 0; GB.ok = 0; GB.bad = 0; GB.st = 0; GB.best = 0; GB.mist = []; GB.lock = false;
    if (!GB.q.length) { body('<div class="mgErr">Savollar tuzilmadi.</div>'); return; }
    gbShow();
  }
  function gbShow() {
    var q = GB.q[GB.i], n = GB.q.length; GB.lock = false;
    info('<span class="gbInfo">' + (GB.i + 1) + '/' + n + (GB.st >= 2 ? ' • 🔥' + GB.st : '') + '</span>');
    var h = '<div class="gbBar"><i style="width:' + Math.round(GB.i / n * 100) + '%"></i></div><div class="gbQ"><small>' + E(q.tag) + '</small><div class="gbW">' + E(q.w) + '</div><div class="gbP">' + E(q.p) + '</div></div><div class="gbRow" id="gbRow">' +
      q.o.map(function (t, k) { var c = GBCOL[k]; return '<button type="button" class="gbBox" data-k="' + k + '" style="--i:' + k + ';--c1:' + c[0] + ';--c2:' + c[1] + '"><span class="gbG"><span class="gbBody"></span><span class="gbLid"><b class="bw"></b></span><span class="gbOut"></span></span><span class="gbTag">' + E(t) + '</span></button>'; }).join('') +
      '</div><div class="gbFb" id="gbFb"></div><div class="gbFoot"><button type="button" class="mgBtn g" id="gbQ">Chiqish</button></div>';
    body(h);
    $('gbQ').onclick = function () { gbLevels(GB.cat); };
    Array.prototype.forEach.call(document.querySelectorAll('.gbBox'), function (b) { b.onclick = function () { gbPickBox(+b.dataset.k); }; });
  }
  function gbSparks(box, n) {
    var g = box.querySelector('.gbG'); if (!g) return;
    for (var i = 0; i < n; i++) { var s = document.createElement('i'); s.className = 'gbSp'; var a = Math.random() * 6.28, d = 40 + Math.random() * 46; s.style.setProperty('--dx', Math.cos(a) * d + 'px'); s.style.setProperty('--dy', (Math.sin(a) * d - 24) + 'px'); s.style.background = ['#ffd45e', '#ff7b9c', '#6fe3ff', '#8dffb0', '#fff'][i % 5]; s.style.animationDelay = (Math.random() * 0.12) + 's'; g.appendChild(s); }
  }
  function gbOpenBox(b, good, emoji) { b.classList.add('open', good ? 'good' : 'bad'); var o = b.querySelector('.gbOut'); if (o) o.textContent = emoji; if (good) gbSparks(b, 16); }
  function gbPickBox(k) {
    if (GB.lock) return; GB.lock = true;
    var q = GB.q[GB.i], boxes = document.querySelectorAll('.gbBox'), good = k === q.a, b = boxes[k];
    try { MS.sfx('pop'); } catch (e) {}
    if (good) {
      GB.ok++; GB.st++; if (GB.st > GB.best) GB.best = GB.st;
      gbOpenBox(b, true, GBGIFT[Math.floor(Math.random() * GBGIFT.length)]); setTimeout(function () { try { MS.sfx('gift'); } catch (e) {} }, 120);
      var fb = $('gbFb'); fb.innerHTML = '<div class="gbOkMsg">✨ Barakalla! ' + (GB.st >= 3 ? '🔥 ' + GB.st + ' ta ketma-ket' : 'To‘g‘ri javob') + '</div>';
      setTimeout(gbNext, 1100);
    } else {
      GB.bad++; GB.st = 0; GB.mist.push(q); try { navigator.vibrate && navigator.vibrate(40); } catch (e) {}
      gbOpenBox(b, false, '💨'); setTimeout(function () { try { MS.sfx('box'); MS.sfx('bad'); } catch (e) {} }, 80);
      setTimeout(function () { gbOpenBox(boxes[q.a], true, '🎁'); try { MS.sfx('pop'); } catch (e) {} }, 750);
      setTimeout(function () { var fb = $('gbFb'); if (!fb) return; fb.innerHTML = '<div class="gbBadMsg"><b>To‘g‘ri javob: ' + E(q.o[q.a]) + '</b><span>' + E(q.e) + '</span><button type="button" class="mgBtn" id="gbNx">Davom etish ›</button></div>'; if ($('gbNx')) $('gbNx').onclick = gbNext; }, 1050);
    }
  }
  function gbNext() { if (!$('gbRow')) return; GB.i++; if (GB.i >= GB.q.length) gbEnd(); else gbShow(); }
  function gbEnd() {
    var n = GB.q.length, st = GB.bad <= Math.floor(n * 0.1) ? 3 : GB.bad <= Math.floor(n * 0.3) ? 2 : 1, win = GB.ok >= n * 0.6;
    var p = LS.g('mg_gift', {}), key = GB.cat + GB.lv; p[key] = Math.max(p[key] || 0, st); LS.s('mg_gift', p);
    try { window.GROW_REPORT && GROW_REPORT({ game: 'gift', lv: GB.lv + 1, win: win, correct: GB.ok, wrong: GB.bad, best: GB.best }); } catch (e) {}
    info('');
    var h = '<div class="mgRes"><div style="font-size:48px">🎁</div><h2>' + (win ? 'Sovg‘alar sizniki!' : 'Yana urinib ko‘ring') + '</h2><div class="mgStars">' + stars(win ? st : 0) + '</div><div class="mgKv"><div><b>' + GB.ok + '/' + n + '</b><span>to‘g‘ri</span></div><div><b>' + GB.bad + '</b><span>xato</span></div><div><b>' + GB.best + '</b><span>eng uzun seriya</span></div></div>' +
      (GB.mist.length ? '<div class="mgH3" style="text-align:left">Takrorlang</div>' + GB.mist.slice(0, 12).map(function (q) { return '<details class="mgDet"><summary>' + E(q.w) + '</summary><div class="mgV">' + E(q.o[q.a]) + '</div><div class="mgE">' + E(q.e) + '</div></details>'; }).join('') : '') +
      '<div class="mgBtns">' + (win && GB.lv < 2 ? '<button class="mgBtn" id="mgN">Keyingi daraja ›</button>' : '') + (win ? '<button class="mgBtn" id="mgC" style="background:linear-gradient(135deg,#ffd45e,#e09a00)">🏅 A+ sertifikat</button>' : '') + '<button class="mgBtn g" id="mgA">Qayta o‘ynash</button><button class="mgBtn g" id="mgM">Mavzular</button></div></div>';
    body(h); try { MS.sfx(win ? 'win' : 'lose'); } catch (e) {}
    if ($('mgC')) $('mgC').onclick = function () { cert({ game: 'Sovg‘a qutisi', lv: GB.lv + 1, stars: st }); };
    if ($('mgN')) $('mgN').onclick = function () { gbStart(GB.lv + 1); };
    $('mgA').onclick = function () { gbStart(GB.lv); }; $('mgM').onclick = gbMenu;
  }

  /* ======================================================= ANAGRAMMA (v221) */
  var AN = { data: null, lv: 0, q: [], i: 0, ok: 0, bad: 0, hint: 0, st: 0, best: 0, mist: [], slots: [], tiles: [], lock: false, fixed: [] };
  var ANLV = [['Oson', '4–5 harfli so‘zlar', 4, 5], ['O‘rta', '6–7 harfli so‘zlar', 6, 7], ['Qiyin', '8 va undan uzun', 8, 30]], ANN = 10;
  function tk(w) { return String(w).match(/[oOgG]‘|./g) || []; }
  function anagram() {
    open('Anagramma', 'play', 'juft');
    body('<div class="mgLoad">⏳ Yuklanmoqda…</div>');
    getJ('oyin_soz.json').then(function (d) { AN.data = d; anMenu(); }).catch(function () { body('<div class="mgErr">Ma‘lumotni yuklab bo‘lmadi. Internetni tekshiring.</div>'); });
  }
  function anMenu() {
    info(''); unsub(); var p = LS.g('mg_anagram', {});
    var h = '<div class="mgHero hasArt">' + pic('anagram') + art('anagram') + '<small>IMLO • SO‘Z BOYLIGI</small><h2>🔤 Anagramma</h2><p>Harflar aralashib ketgan. Ularni to‘g‘ri tartibda terib, so‘zni toping — imlosi ham yodingizda qoladi.</p></div><div class="mgH3">Daraja</div><div class="mgLv v">';
    ANLV.forEach(function (l, i) { var st = p['l' + i] || 0; h += '<button type="button" class="mgLb" data-i="' + i + '">' + E(l[0]) + '<small>' + E(l[1]) + ' ' + ('★★★'.slice(0, st) + '☆☆☆'.slice(0, 3 - st)) + '</small></button>'; });
    h += '</div><p class="mgNote">Har darajada ' + ANN + ' ta so‘z. Harfni bosing — katakka tushadi, katakni bossangiz qaytadi.</p>';
    body(h); Array.prototype.forEach.call(document.querySelectorAll('.mgLb'), function (b) { b.onclick = function () { anStart(+b.dataset.i); }; });
  }
  function anStart(lv) {
    var L = ANLV[lv], pool = AN.data.w.filter(function (w) { var n = tk(w).length; return n >= L[2] && n <= L[3]; });
    AN.lv = lv; AN.q = shuffle(pool).slice(0, ANN); AN.i = 0; AN.ok = 0; AN.bad = 0; AN.hint = 0; AN.st = 0; AN.best = 0; AN.mist = [];
    sub(anMenu); anShow();
  }
  function anShow() {
    var w = AN.q[AN.i], t = tk(w), sc, tries = 0; AN.lock = false;
    do { sc = shuffle(t.map(function (x, k) { return k; })); tries++; } while (tries < 20 && sc.every(function (k, j) { return t[k] === t[j]; }) && t.length > 1);
    AN.tiles = sc.map(function (k) { return { t: t[k], used: false }; }); AN.slots = t.map(function () { return -1; }); AN.fixed = t.map(function () { return false; });
    info('<b>' + (AN.i + 1) + '/' + AN.q.length + '</b> • ✅ ' + AN.ok);
    body('<div class="anBox"><div class="anQ">Harflardan so‘z tuzing</div><div class="anSl" id="anSl"></div><div class="anPl" id="anPl"></div><div id="anFb" class="anFb"></div>' +
      '<div class="anBt"><button type="button" class="mgBtn g" id="anCl">↺ Tozalash</button><button type="button" class="mgBtn g" id="anHt">💡 Maslahat</button><button type="button" class="mgBtn g" id="anSk">Keyingisi ›</button></div></div>');
    $('anCl').onclick = function () { if (AN.lock) return; AN.slots.forEach(function (k, j) { if (k >= 0 && !AN.fixed[j]) { AN.tiles[k].used = false; AN.slots[j] = -1; } }); anDraw(); };
    $('anHt').onclick = anHint; $('anSk').onclick = anSkip; anDraw();
  }
  function anDraw() {
    var sl = $('anSl'), pl = $('anPl'); if (!sl || !pl) return;
    sl.innerHTML = AN.slots.map(function (k, j) { return '<button type="button" class="anS' + (k >= 0 ? ' f' : '') + (AN.fixed[j] ? ' fx' : '') + '" data-j="' + j + '">' + (k >= 0 ? E(AN.tiles[k].t) : '') + '</button>'; }).join('');
    pl.innerHTML = AN.tiles.map(function (x, k) { return '<button type="button" class="anT' + (x.used ? ' u' : '') + '" data-k="' + k + '">' + E(x.t) + '</button>'; }).join('');
    Array.prototype.forEach.call(pl.querySelectorAll('.anT'), function (b) { b.onclick = function () { anPlace(+b.dataset.k); }; });
    Array.prototype.forEach.call(sl.querySelectorAll('.anS'), function (b) { b.onclick = function () { anTake(+b.dataset.j); }; });
  }
  function anPlace(k) {
    if (AN.lock || AN.tiles[k].used) return; var j = AN.slots.indexOf(-1); if (j < 0) return;
    AN.slots[j] = k; AN.tiles[k].used = true; try { MS.sfx('pop'); } catch (e) {} anDraw();
    if (AN.slots.indexOf(-1) < 0) anCheck();
  }
  function anTake(j) { if (AN.lock || AN.fixed[j] || AN.slots[j] < 0) return; AN.tiles[AN.slots[j]].used = false; AN.slots[j] = -1; anDraw(); }
  function anCheck() {
    var w = AN.q[AN.i], g = AN.slots.map(function (k) { return AN.tiles[k].t; }).join(''), fb = $('anFb');
    if (g === w) {
      AN.lock = true; AN.ok++; AN.st++; if (AN.st > AN.best) AN.best = AN.st; try { MS.sfx('ok'); } catch (e) {}
      Array.prototype.forEach.call(document.querySelectorAll('.anS'), function (b) { b.classList.add('good'); });
      if (fb) fb.innerHTML = '<div class="gbOkMsg">✨ To‘g‘ri: <b>' + E(w) + '</b>' + (AN.st >= 3 ? ' • 🔥 ' + AN.st + ' ta ketma-ket' : '') + '</div>';
      setTimeout(anNext, 1000);
    } else {
      AN.bad++; AN.st = 0; AN.lock = true; try { MS.sfx('bad'); navigator.vibrate && navigator.vibrate(40); } catch (e) {}
      Array.prototype.forEach.call(document.querySelectorAll('.anS:not(.fx)'), function (b) { b.classList.add('bad'); });
      if (fb) fb.innerHTML = '<div class="gbBadMsg"><span>Bu to‘g‘ri emas. Qayta urinib ko‘ring.</span></div>';
      setTimeout(function () { AN.slots.forEach(function (k, j) { if (k >= 0 && !AN.fixed[j]) { AN.tiles[k].used = false; AN.slots[j] = -1; } }); AN.lock = false; var f2 = $('anFb'); if (f2) f2.innerHTML = ''; anDraw(); }, 700);
    }
  }
  function anHint() {
    if (AN.lock) return; var w = tk(AN.q[AN.i]), j = -1;
    for (var x = 0; x < w.length; x++) { if (!AN.fixed[x]) { j = x; break; } }
    if (j < 0) return;
    if (AN.slots[j] >= 0) { AN.tiles[AN.slots[j]].used = false; AN.slots[j] = -1; }
    var k = -1; AN.tiles.forEach(function (t, i) { if (k < 0 && !t.used && t.t === w[j]) k = i; });
    if (k < 0) { AN.slots.forEach(function (s, jj) { if (k < 0 && s >= 0 && !AN.fixed[jj] && AN.tiles[s].t === w[j]) { k = s; AN.slots[jj] = -1; } }); }
    if (k < 0) return;
    AN.slots[j] = k; AN.tiles[k].used = true; AN.fixed[j] = true; AN.hint++; try { MS.sfx('pop'); } catch (e) {} anDraw();
    if (AN.slots.indexOf(-1) < 0) anCheck();
  }
  function anSkip() {
    if (AN.lock) return; AN.lock = true; AN.bad++; AN.st = 0; var w = AN.q[AN.i]; AN.mist.push(w); try { MS.sfx('bad'); } catch (e) {}
    var fb = $('anFb'); if (fb) fb.innerHTML = '<div class="gbBadMsg"><b>To‘g‘ri javob: ' + E(w) + '</b><button type="button" class="mgBtn" id="anNx">Davom etish ›</button></div>';
    if ($('anNx')) $('anNx').onclick = anNext;
  }
  function anNext() { if (!$('anSl')) return; AN.i++; if (AN.i >= AN.q.length) anEnd(); else anShow(); }
  function anEnd() {
    var n = AN.q.length, pen = AN.bad + AN.hint, st = pen <= Math.floor(n * 0.2) ? 3 : pen <= Math.floor(n * 0.6) ? 2 : 1, win = AN.ok >= Math.ceil(n * 0.6);
    var p = LS.g('mg_anagram', {}); p['l' + AN.lv] = Math.max(p['l' + AN.lv] || 0, win ? st : 0); LS.s('mg_anagram', p);
    try { window.GROW_REPORT && GROW_REPORT({ game: 'anagram', lv: AN.lv + 1, win: win, correct: AN.ok, wrong: Math.min(AN.bad, n), best: AN.best }); } catch (e) {}
    info('');
    var h = '<div class="mgRes"><div style="font-size:48px">🔤</div><h2>' + (win ? 'Barakalla!' : 'Yana urinib ko‘ring') + '</h2><div class="mgStars">' + stars(win ? st : 0) + '</div><div class="mgKv"><div><b>' + AN.ok + '/' + n + '</b><span>topilgan so‘z</span></div><div><b>' + AN.bad + '</b><span>xato</span></div><div><b>' + AN.hint + '</b><span>maslahat</span></div></div>' +
      (AN.mist.length ? '<div class="mgH3" style="text-align:left">O‘tkazilgan so‘zlar</div><div class="mgE" style="text-align:left">' + AN.mist.map(E).join(' • ') + '</div>' : '') +
      '<div class="mgBtns">' + (win && AN.lv < 2 ? '<button class="mgBtn" id="mgN">Keyingi daraja ›</button>' : '') + (win ? '<button class="mgBtn" id="mgC" style="background:linear-gradient(135deg,#ffd45e,#e09a00)">🏅 A+ sertifikat</button>' : '') + '<button class="mgBtn g" id="mgA">Qayta o‘ynash</button><button class="mgBtn g" id="mgM">Darajalar</button></div></div>';
    body(h); try { MS.sfx(win ? 'win' : 'lose'); } catch (e) {}
    if ($('mgC')) $('mgC').onclick = function () { cert({ game: 'Anagramma', lv: AN.lv + 1, stars: st }); };
    if ($('mgN')) $('mgN').onclick = function () { anStart(AN.lv + 1); };
    $('mgA').onclick = function () { anStart(AN.lv); }; $('mgM').onclick = anMenu;
  }

  /* ======================================================= IMLO BLITS (v221): to'g'ri yozilganmi? */
  var BL = { data: null, lv: 0, q: [], i: 0, ok: 0, bad: 0, st: 0, best: 0, lives: 3, mist: [], lock: false, t0: 0, tm: 0, ms: 0 };
  var BLLV = [['Oson', '12 so‘z • 7 soniya', 12, 7000], ['O‘rta', '20 so‘z • 5 soniya', 20, 5000], ['Qiyin', '30 so‘z • 4 soniya', 30, 4000]];
  function blits() {
    open('Imlo blits', 'play', 'juft');
    body('<div class="mgLoad">⏳ Yuklanmoqda…</div>');
    getJ('oyin_soz.json').then(function (d) { BL.data = d; blMenu(); }).catch(function () { body('<div class="mgErr">Ma‘lumotni yuklab bo‘lmadi. Internetni tekshiring.</div>'); });
  }
  function blMenu() {
    clearInterval(BL.tm); info(''); unsub(); var p = LS.g('mg_blits', {});
    var h = '<div class="mgHero hasArt">' + pic('blits') + art('blits') + '<small>IMLO • TEZKOR O‘YIN</small><h2>⚡ Imlo blits</h2><p>So‘z chiqadi — to‘g‘ri yozilganmi yoki xatomi? Vaqt tugamasidan javob bering. 3 ta jon bor ❤️</p></div><div class="mgH3">Daraja</div><div class="mgLv v">';
    BLLV.forEach(function (l, i) { var st = p['l' + i] || 0; h += '<button type="button" class="mgLb" data-i="' + i + '">' + E(l[0]) + '<small>' + E(l[1]) + ' ' + ('★★★'.slice(0, st) + '☆☆☆'.slice(0, 3 - st)) + '</small></button>'; });
    h += '</div><p class="mgNote">Xato javob yoki vaqt tugashi — bitta jon ketadi. Barcha so‘zdan jonlar bilan o‘tsangiz, daraja yutiladi.</p>';
    body(h); Array.prototype.forEach.call(document.querySelectorAll('.mgLb'), function (b) { b.onclick = function () { blStart(+b.dataset.i); }; });
  }
  function blStart(lv) {
    var L = BLLV[lv], ps = shuffle(BL.data.p).slice(0, L[2]);
    BL.lv = lv; BL.ms = L[3]; BL.ok = 0; BL.bad = 0; BL.st = 0; BL.best = 0; BL.lives = 3; BL.mist = []; BL.i = 0;
    BL.q = ps.map(function (x, i) { var good = (i % 2 === 0); return { s: good ? x[1] : x[0], good: good, r: x[1], w: x[0], h: x[2] || '' }; }); BL.q = shuffle(BL.q);
    sub(blMenu); blShow();
  }
  function blHearts() { var h = ''; for (var i = 0; i < 3; i++) h += i < BL.lives ? '❤️' : '🖤'; return h; }
  function blShow() {
    BL.lock = false; var q = BL.q[BL.i];
    info('<b>' + (BL.i + 1) + '/' + BL.q.length + '</b> ' + blHearts());
    body('<div class="blBox"><div class="blBar"><i id="blFill"></i></div><div class="blCard" id="blCard"><small>Bu so‘z qanday yozilgan?</small><b>' + E(q.s) + '</b></div><div id="blFb" class="anFb"></div>' +
      '<div class="blBt"><button type="button" class="blNo" id="blNo">❌ Xato</button><button type="button" class="blYes" id="blYes">✅ To‘g‘ri</button></div></div>');
    $('blYes').onclick = function () { blAns(true); }; $('blNo').onclick = function () { blAns(false); };
    BL.t0 = Date.now(); clearInterval(BL.tm);
    BL.tm = setInterval(function () {
      var f = $('blFill'); if (!f) { clearInterval(BL.tm); return; }
      var k = Math.min(1, (Date.now() - BL.t0) / BL.ms); f.style.width = (100 - k * 100) + '%'; f.className = k > 0.7 ? 'hot' : '';
      if (k >= 1 && !BL.lock) { clearInterval(BL.tm); blAns(null); }
    }, 60);
  }
  function blAns(say) {
    if (BL.lock) return; BL.lock = true; clearInterval(BL.tm); var q = BL.q[BL.i], good = say === q.good, card = $('blCard'), fb = $('blFb');
    if (good) {
      BL.ok++; BL.st++; if (BL.st > BL.best) BL.best = BL.st; try { MS.sfx('ok'); } catch (e) {}
      if (card) card.classList.add('good');
      if (fb) fb.innerHTML = '<div class="gbOkMsg">✨ To‘g‘ri' + (BL.st >= 3 ? ' • 🔥 ' + BL.st : '') + '</div>';
      setTimeout(blNext, 650);
    } else {
      BL.bad++; BL.st = 0; BL.lives--; BL.mist.push(q); try { MS.sfx('bad'); navigator.vibrate && navigator.vibrate(40); } catch (e) {}
      if (card) card.classList.add('bad'); info('<b>' + (BL.i + 1) + '/' + BL.q.length + '</b> ' + blHearts());
      var why = say === null ? '⏰ Vaqt tugadi. ' : '';
      var msg = q.good ? 'Bu so‘z <b>to‘g‘ri</b> yozilgan edi.' + (q.w ? ' Xato shakli: «' + E(q.w) + '».' : '') : 'Bu yerda <b>xato</b> bor. To‘g‘ri yozilishi: <b>' + E(q.r) + '</b>.' + (q.h ? ' ' + E(q.h) : '');
      if (fb) fb.innerHTML = '<div class="gbBadMsg"><span>' + why + msg + '</span><button type="button" class="mgBtn" id="blNx">Davom etish ›</button></div>';
      if ($('blNx')) $('blNx').onclick = blNext;
    }
  }
  function blNext() { if (!$('blCard')) return; BL.i++; if (BL.lives <= 0 || BL.i >= BL.q.length) blEnd(); else blShow(); }
  function blEnd() {
    clearInterval(BL.tm); var n = BL.q.length, win = BL.lives > 0 && BL.i >= n, st = BL.lives >= 3 ? 3 : BL.lives === 2 ? 2 : 1;
    var p = LS.g('mg_blits', {}); p['l' + BL.lv] = Math.max(p['l' + BL.lv] || 0, win ? st : 0); LS.s('mg_blits', p);
    try { window.GROW_REPORT && GROW_REPORT({ game: 'blits', lv: BL.lv + 1, win: win, correct: BL.ok, wrong: BL.bad, best: BL.best }); } catch (e) {}
    info('');
    var h = '<div class="mgRes"><div style="font-size:48px">⚡</div><h2>' + (win ? 'Zo‘r natija!' : 'Jonlar tugadi') + '</h2><div class="mgStars">' + stars(win ? st : 0) + '</div><div class="mgKv"><div><b>' + BL.ok + '</b><span>to‘g‘ri</span></div><div><b>' + BL.bad + '</b><span>xato</span></div><div><b>' + BL.best + '</b><span>eng uzun seriya</span></div></div>' +
      (BL.mist.length ? '<div class="mgH3" style="text-align:left">Takrorlang</div>' + BL.mist.slice(0, 12).map(function (q) { return '<details class="mgDet"><summary>' + E(q.good ? q.r : q.w) + '</summary><div class="mgV">To‘g‘ri: ' + E(q.r) + '</div>' + (q.h ? '<div class="mgE">' + E(q.h) + '</div>' : '') + '</details>'; }).join('') : '') +
      '<div class="mgBtns">' + (win && BL.lv < 2 ? '<button class="mgBtn" id="mgN">Keyingi daraja ›</button>' : '') + (win ? '<button class="mgBtn" id="mgC" style="background:linear-gradient(135deg,#ffd45e,#e09a00)">🏅 A+ sertifikat</button>' : '') + '<button class="mgBtn g" id="mgA">Qayta o‘ynash</button><button class="mgBtn g" id="mgM">Darajalar</button></div></div>';
    body(h); try { MS.sfx(win ? 'win' : 'lose'); } catch (e) {}
    if ($('mgC')) $('mgC').onclick = function () { cert({ game: 'Imlo blits', lv: BL.lv + 1, stars: st }); };
    if ($('mgN')) $('mgN').onclick = function () { blStart(BL.lv + 1); };
    $('mgA').onclick = function () { blStart(BL.lv); }; $('mgM').onclick = blMenu;
  }
  window.openAnagram = anagram; window.openBlits = blits;

  /* ======================================================= O‘YIN RASMLARI (SVG) — img/mg_<id>.jpg qo‘ysangiz o‘sha ko‘rinadi */
  function tile(x, y, r, ch, c1, c2) { return '<g transform="translate(' + x + ' ' + y + ') rotate(' + r + ')"><rect x="-17" y="-17" width="34" height="34" rx="8" fill="url(#' + c1 + ')" stroke="' + c2 + '" stroke-width="1.5"/><rect x="-14" y="-14" width="28" height="12" rx="6" fill="#fff" opacity=".22"/><text x="0" y="8" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="22" fill="#3a2500">' + ch + '</text></g>'; }
  function art(id) {
    var d = '<defs><linearGradient id="gG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe9a3"/><stop offset="1" stop-color="#e0a000"/></linearGradient><linearGradient id="gB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6fa8ff"/><stop offset="1" stop-color="#2a56d6"/></linearGradient><radialGradient id="gL" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffd45e" stop-opacity=".55"/><stop offset="1" stop-color="#ffd45e" stop-opacity="0"/></radialGradient></defs>', g = '';
    if (id === 'anagram') g = '<circle cx="80" cy="60" r="56" fill="url(#gL)"/>' + tile(40, 74, -14, 'A', 'gG', '#a67200') + tile(78, 44, 9, 'S', 'gG', '#a67200') + tile(112, 80, 16, 'O', 'gG', '#a67200') + tile(104, 30, -8, 'Z', 'gB', '#bcd3ff').replace('#3a2500', '#fff') + '<path d="M22 28 l4 8 8 4 -8 4 -4 8 -4 -8 -8 -4 8 -4z" fill="#ffe9a3"/>';
    else if (id === 'blits') g = '<circle cx="80" cy="60" r="52" fill="url(#gL)"/><circle cx="80" cy="60" r="38" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="8"/><circle cx="80" cy="60" r="38" fill="none" stroke="url(#gG)" stroke-width="8" stroke-linecap="round" stroke-dasharray="170 240" transform="rotate(-90 80 60)"/><path d="M88 26 L62 66 H80 L72 96 L100 52 H82 Z" fill="url(#gG)" stroke="#a67200" stroke-width="1.5" stroke-linejoin="round"/><g font-family="Georgia,serif" font-weight="700"><circle cx="30" cy="34" r="12" fill="#1f9d55"/><path d="M24 34 l5 5 9 -10" stroke="#fff" stroke-width="3.4" fill="none" stroke-linecap="round"/><circle cx="132" cy="92" r="12" fill="#d64545"/><path d="M127 87 l10 10 M137 87 l-10 10" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/></g>';
    else if (id === 'chess') { var q = ''; for (var r = 0; r < 4; r++) for (var c = 0; c < 6; c++) if ((r + c) % 2) q += '<rect x="' + (c * 22 + 14) + '" y="' + (r * 22 + 24) + '" width="22" height="22" fill="rgba(255,255,255,.16)"/>'; g = '<circle cx="86" cy="56" r="56" fill="url(#gL)"/><g transform="rotate(-8 80 60)">' + q + '<rect x="14" y="24" width="132" height="88" fill="none" stroke="#e0a000" stroke-width="2"/></g><text x="92" y="100" text-anchor="middle" font-size="86" fill="url(#gG)" stroke="#8a5d00" stroke-width="1.4" font-family="Arial,sans-serif">♞\uFE0E</text><text x="36" y="58" text-anchor="middle" font-size="30" fill="#fff" opacity=".85" font-family="Arial,sans-serif">♚\uFE0E</text>'; }
    return g ? '<svg class="mgArt" viewBox="0 0 160 120" aria-hidden="true">' + d + g + '</svg>' : '';
  }
  function pic(id) { return '<img class="mgPic" src="img/mg_' + id + '.jpg?v=1" alt="" onload="this.parentNode.classList.add(\'hasPic\')" onerror="this.remove()">'; }

  /* ======================================================= SHAXMAT + ONA TILI (bot bilan, to‘liq telefonda) */
  var CH = {}, CHLV = [['Oson', 'Bot sust o‘ynaydi', 1, 0.5], ['O‘rta', 'Bot o‘ylab o‘ynaydi', 2, 0.7], ['Qiyin', 'Bot kuchli', 3, 0.9]];
  var CHG = { P: '♟', N: '♞', B: '♝', R: '♜', Q: '♛', K: '♚' }, CHV = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 0 };
  var CHD = { N: [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]], B: [[-1, -1], [-1, 1], [1, -1], [1, 1]], R: [[-1, 0], [1, 0], [0, -1], [0, 1]] };
  CHD.Q = CHD.B.concat(CHD.R); CHD.K = CHD.Q;
  function chW(p) { return p && p === p.toUpperCase(); }
  function chStart() {
    var b = new Array(64), back = 'RNBQKBNR', i; for (i = 0; i < 64; i++) b[i] = '';
    for (i = 0; i < 8; i++) { b[i] = back[i].toLowerCase(); b[8 + i] = 'p'; b[48 + i] = 'P'; b[56 + i] = back[i]; }
    b.cr = 'KQkq'; b.ep = -1;   // rokirovka huquqlari va «o‘tishda olish» maydoni
    return b;
  }
  function chAtt(b, sq, by) {   // sq maydon by tomon tomonidan hujum ostidami
    var r = sq >> 3, c = sq & 7, k, d, rr, cc, p, w = by === 'w';
    var pr = w ? r + 1 : r - 1; if (pr >= 0 && pr < 8) { for (d = -1; d <= 1; d += 2) { cc = c + d; if (cc >= 0 && cc < 8 && b[pr * 8 + cc] === (w ? 'P' : 'p')) return true; } }
    for (k = 0; k < 8; k++) { rr = r + CHD.N[k][0]; cc = c + CHD.N[k][1]; if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === (w ? 'N' : 'n')) return true; }
    for (k = 0; k < 8; k++) { rr = r + CHD.K[k][0]; cc = c + CHD.K[k][1]; if (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === (w ? 'K' : 'k')) return true; }
    for (k = 0; k < 8; k++) {
      var dr = CHD.Q[k][0], dc = CHD.Q[k][1], diag = dr !== 0 && dc !== 0; rr = r + dr; cc = c + dc;
      while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) { p = b[rr * 8 + cc]; if (p) { var u = p.toUpperCase(); if (chW(p) === w && (u === 'Q' || (diag ? u === 'B' : u === 'R'))) return true; break; } rr += dr; cc += dc; }
    }
    return false;
  }
  function chPseudo(b, side) {
    var out = [], w = side === 'w', s, p, u, r, c, k, rr, cc, t, q;
    for (s = 0; s < 64; s++) {
      p = b[s]; if (!p || chW(p) !== w) continue; u = p.toUpperCase(); r = s >> 3; c = s & 7;
      if (u === 'P') {
        var dir = w ? -1 : 1, st = w ? 6 : 1, pr = w ? 0 : 7; rr = r + dir;
        if (rr >= 0 && rr < 8 && !b[rr * 8 + c]) { out.push({ f: s, t: rr * 8 + c, pr: rr === pr }); if (r === st && !b[(rr + dir) * 8 + c]) out.push({ f: s, t: (rr + dir) * 8 + c }); }
        for (k = -1; k <= 1; k += 2) { cc = c + k; if (cc < 0 || cc > 7 || rr < 0 || rr > 7) continue; q = b[rr * 8 + cc]; if (q && chW(q) !== w) out.push({ f: s, t: rr * 8 + cc, x: q, pr: rr === pr }); else if (!q && rr * 8 + cc === b.ep) out.push({ f: s, t: rr * 8 + cc, x: w ? 'p' : 'P', e: true }); }
      } else if (u === 'N' || u === 'K') {
        for (k = 0; k < 8; k++) { rr = r + CHD[u][k][0]; cc = c + CHD[u][k][1]; if (rr < 0 || rr > 7 || cc < 0 || cc > 7) continue; q = b[rr * 8 + cc]; if (!q || chW(q) !== w) out.push({ f: s, t: rr * 8 + cc, x: q }); }
        var cr = b.cr || '', home = w ? 60 : 4, op = w ? 'b' : 'w';
        if (u === 'K' && cr && s === home && !chAtt(b, s, op)) {   // rokirovka: shoh va ruh joyida, oraliq bo‘sh, shoh hujum ostidan o‘tmaydi
          if (cr.indexOf(w ? 'K' : 'k') >= 0 && b[home + 3] === (w ? 'R' : 'r') && !b[home + 1] && !b[home + 2] && !chAtt(b, home + 1, op) && !chAtt(b, home + 2, op)) out.push({ f: s, t: home + 2, c: 'K' });
          if (cr.indexOf(w ? 'Q' : 'q') >= 0 && b[home - 4] === (w ? 'R' : 'r') && !b[home - 1] && !b[home - 2] && !b[home - 3] && !chAtt(b, home - 1, op) && !chAtt(b, home - 2, op)) out.push({ f: s, t: home - 2, c: 'Q' });
        }
      } else {
        var ds = CHD[u];
        for (k = 0; k < ds.length; k++) { rr = r + ds[k][0]; cc = c + ds[k][1]; while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8) { q = b[rr * 8 + cc]; if (q) { if (chW(q) !== w) out.push({ f: s, t: rr * 8 + cc, x: q }); break; } out.push({ f: s, t: rr * 8 + cc }); rr += ds[k][0]; cc += ds[k][1]; } }
      }
    }
    return out;
  }
  function chDo(b, m) {
    var n = b.slice(), p = n[m.f], w = chW(p), u = p.toUpperCase(), cr = b.cr || '';
    n[m.t] = m.pr ? (w ? 'Q' : 'q') : p; n[m.f] = '';
    if (m.e) n[(m.f >> 3) * 8 + (m.t & 7)] = '';                                   // o‘tishda olish: raqib piyodasi olib tashlanadi
    if (m.c === 'K') { n[m.t - 1] = n[m.t + 1]; n[m.t + 1] = ''; } else if (m.c === 'Q') { n[m.t + 1] = n[m.t - 2]; n[m.t - 2] = ''; }   // rokirovka: ruh o‘tadi
    if (u === 'K') cr = cr.replace(w ? /[KQ]/g : /[kq]/g, '');
    [[56, 'Q'], [63, 'K'], [0, 'q'], [7, 'k']].forEach(function (x) { if (m.f === x[0] || m.t === x[0]) cr = cr.replace(x[1], ''); });
    n.cr = cr; n.ep = (u === 'P' && Math.abs(m.t - m.f) === 16) ? (m.f + m.t) / 2 : -1;
    return n;
  }
  function chKing(b, side) { var k = side === 'w' ? 'K' : 'k'; for (var i = 0; i < 64; i++) if (b[i] === k) return i; return -1; }
  function chLegal(b, side) {
    var opp = side === 'w' ? 'b' : 'w';
    return chPseudo(b, side).filter(function (m) { var n = chDo(b, m), k = chKing(n, side); return k >= 0 && !chAtt(n, k, opp); });
  }
  function chEval(b) {   // oq tomon nuqtai nazaridan
    var s = 0, i, p, v, r, c;
    for (i = 0; i < 64; i++) {
      p = b[i]; if (!p) continue; r = i >> 3; c = i & 7; v = CHV[p.toUpperCase()];
      var cen = 6 - (Math.abs(3.5 - r) + Math.abs(3.5 - c)) * 1.5; if (p.toUpperCase() === 'K') cen = 0;
      if (p.toUpperCase() === 'P') cen = (chW(p) ? 6 - r : r - 1) * 6;
      s += chW(p) ? v + cen : -(v + cen);
    }
    return s;
  }
  function chSearch(b, side, d, a, bt) {   // negamax (oq nuqtai nazaridan ball)
    if (d === 0) return side === 'w' ? chEval(b) : -chEval(b);
    var ms = chLegal(b, side), opp = side === 'w' ? 'b' : 'w', i, v, best = -1e9;
    if (!ms.length) { var k = chKing(b, side); return (k >= 0 && chAtt(b, k, opp)) ? -99999 - d : 0; }
    ms.sort(function (x, y) { return (y.x ? CHV[y.x.toUpperCase()] : 0) - (x.x ? CHV[x.x.toUpperCase()] : 0); });
    for (i = 0; i < ms.length; i++) { v = -chSearch(chDo(b, ms[i]), opp, d - 1, -bt, -a); if (v > best) best = v; if (best > a) a = best; if (a >= bt) break; }
    return best;
  }
  function chBot(b, side, depth) {
    var ms = chLegal(b, side), opp = side === 'w' ? 'b' : 'w', best = null, bv = -1e9, i, v;
    ms = shuffle(ms);
    for (i = 0; i < ms.length; i++) { v = -chSearch(chDo(b, ms[i]), opp, depth - 1, -1e9, 1e9) + (depth === 1 ? Math.random() * 60 : Math.random() * 4); if (v > bv) { bv = v; best = ms[i]; } }
    return best;
  }
  function chess() {
    open('Shaxmat + ona tili', 'play', 'juft');
    body('<div class="mgLoad">⏳ Yuklanmoqda…</div>');
    Promise.all([getJ('imlo_bank.json'), getJ('ms_bank.json').catch(function () { return []; })]).then(function (rr) { var d = (rr[0] || []).concat(rr[1] || []); CH.bank = (d || []).filter(function (q) { return q && q.o && q.o.length >= 3 && q.a != null; }); chMenu(); }).catch(function () { body('<div class="mgErr">Savollarni yuklab bo‘lmadi. Internetni tekshiring.</div>'); });
  }
  function chMenu() {
    chStop(); CH.fin = false; info(''); unsub(); var p = LS.g('mg_chess', {});
    var h = '<div class="mgHero hasArt">' + pic('chess') + art('chess') + '<small>SHAXMAT • IMLO</small><h2>♟ Shaxmat + ona tili</h2><p>Botga qarshi yoki <b>jonli raqib</b> bilan o‘ynang. Ikkalangizga <b>1 daqiqa</b> vaqt. Har <b>3 yurishdan</b> keyin savol: to‘g‘ri javob <b>+30 soniya</b>, xato yoki javobsiz — vaqt kamayaveradi.</p></div><div class="mgLv v">';
    CHLV.forEach(function (l, i) { var st = p['l' + i] || 0; h += '<button type="button" class="mgLb" data-i="' + i + '">' + E(l[0]) + '<small>' + E(l[1]) + ' ' + ('★★★'.slice(0, st) + '☆☆☆'.slice(0, 3 - st)) + '</small></button>'; });
    h += '</div><div class="mgSec">🌐 Jonli raqib bilan</div><div class="mgLv v"><button type="button" class="mgLb liveB" data-m="queue">Tasodifiy raqib<small>Hozir onlayn o‘yinchi bilan • 🌐</small></button><button type="button" class="mgLb liveB" data-m="code">Do‘st bilan<small>4 xonali kod orqali • 👥</small></button></div><p class="mgNote">To‘liq qoidalar: rokirovka va piyodani «o‘tishda olish» bor. Piyoda oxirgi qatorga yetsa, avtomatik farzinga aylanadi.</p>';
    body(h); Array.prototype.forEach.call(document.querySelectorAll('.mgLb[data-i]'), function (b) { b.onclick = function () { chBegin(+b.dataset.i); }; });
    Array.prototype.forEach.call(document.querySelectorAll('.liveB'), function (b) { b.onclick = function () { chLiveGo(b.dataset.m); }; });
  }
  /* ===== Jonli raqib (server: app_chess.py) ===== */
  function chLiveGo(mode, code) {
    chStop(); CH.fin = false; info(''); sub(chMenu);
    if (mode === 'code') {
      body('<div class="mgRes"><div style="font-size:44px">👥</div><h2>Do‘st bilan o‘ynash</h2><div class="mgBtns"><button class="mgBtn" id="chMk">🔑 Xona yaratish</button></div><p class="mgNote">yoki do‘stingiz yuborgan kodni kiriting:</p><input id="chCd" class="chCdIn" inputmode="numeric" maxlength="4" placeholder="0000" autocomplete="off"><div class="mgBtns"><button class="mgBtn g" id="chJn">Qo‘shilish</button></div></div>');
      $('chMk').onclick = function () { chLiveGo('create'); };
      $('chJn').onclick = function () { var v = ($('chCd').value || '').replace(/\D/g, ''); if (v.length !== 4) { $('chCd').focus(); return; } chLiveGo('join', v); };
      return;
    }
    CH.lmode = mode; body('<div class="mgLoad">⏳ Ulanmoqda…</div>');
    var pl = { name: myName() }; if (mode === 'join') pl.code = code;
    cpost(mode, pl).then(function (r) {
      if (!r || !r.ok) { body('<div class="mgErr">' + E((r && r.error) || 'Ulanib bo‘lmadi.') + '</div><div class="mgBtns"><button class="mgBtn g" id="mgM">Menyu</button></div>'); $('mgM').onclick = chMenu; return; }
      if (r.gid) chLiveStart(r); else chWait(mode, r.code);
    });
  }
  function chWait(mode, code) {
    CH.waiting = true; CH.wn = 0;
    body('<div class="mgRes"><div style="font-size:44px">' + (mode === 'create' ? '🔑' : '🔎') + '</div><h2>' + (mode === 'create' ? 'Xona kodi: <span class="chCode">' + E(code) + '</span>' : 'Raqib qidirilmoqda…') + '</h2><p class="mgNote">' + (mode === 'create' ? 'Kodni do‘stingizga yuboring. U «Do‘st bilan → Qo‘shilish» orqali kodni kiritadi.' : 'Boshqa o‘yinchi ham «Tasodifiy raqib» ni bosganda o‘yin boshlanadi.') + '</p><div class="mgBtns"><button class="mgBtn g" id="chWc">Bekor qilish</button></div></div>');
    $('chWc').onclick = function () { chMenu(); };
    clearInterval(CH.wi);
    CH.wi = setInterval(function () {
      CH.wn++;
      if (mode === 'queue' && CH.wn > 28) { clearInterval(CH.wi); CH.waiting = false; cpost('cancel', {}); body('<div class="mgRes"><div style="font-size:44px">😴</div><h2>Hozircha hech kim topilmadi</h2><p class="mgNote">Do‘stingizni «Do‘st bilan» orqali taklif qiling yoki botga qarshi o‘ynang.</p><div class="mgBtns"><button class="mgBtn" id="chRe">Qayta qidirish</button><button class="mgBtn g" id="mgM">Menyu</button></div></div>'); $('chRe').onclick = function () { chLiveGo('queue'); }; $('mgM').onclick = chMenu; return; }
      cpost('poll', {}).then(function (r) {
        if (!CH.waiting || !r || !r.ok) return;
        if (r.gid) { clearInterval(CH.wi); CH.waiting = false; chLiveStart(r); }
        else if (r.none) { clearInterval(CH.wi); CH.waiting = false; chLiveGo(mode === 'create' ? 'code' : mode); }
      });
    }, 1500);
  }
  function chLiveStart(r) {
    chStop(); CH.live = true; CH.gid = r.gid; CH.you = r.you; CH.nm = r.names; CH.lv = 2; CH.fin = false; CH.pe = 0; CH.bp = false;
    CH.b = chStart(); CH.turn = 'w'; CH.t = { w: r.t.w, b: r.t.b }; CH.n = { w: 0, b: 0 }; CH.ok = 0; CH.bad = 0; CH.ply = 0; CH.sel = -1; CH.legal = []; CH.last = null; CH.over = false; CH.q = null; CH.at = Date.now(); CH.log = '';
    body('<div class="chBox"><div class="chClk b" id="chCb"></div><div class="chBd" id="chBd"></div><div class="chClk w" id="chCw"></div><div class="chQ" id="chQ"></div><div class="chSt" id="chSt"></div><div class="mgBtns"><button type="button" class="mgBtn g" id="chRs">🏳 Taslim bo‘lish</button></div></div>');
    $('chRs').onclick = function () { if (!CH.over) { cpost('end', { gid: CH.gid, res: 'resign' }); chEnd('lose', 'Siz taslim bo‘ldingiz'); } };
    CH.tm = setInterval(chTick, 100); CH.pi = setInterval(chPoll, 1200); chDraw(); chInfo(); liveUp(r);
  }
  function chPoll() {
    if (!CH.live || CH.fin || CH.over) return; var g = CH.gid;
    cpost('poll', { gid: g }).then(function (r) {
      if (!CH.live || CH.fin || CH.gid !== g) return;
      if (!r || r.ok === false) { if (++CH.pe > 12) { chEnd('lose', 'Aloqa uzildi'); } return; }
      CH.pe = 0; if (r.none) { chEnd('draw', 'O‘yin topilmadi'); return; } liveUp(r);
    });
  }
  function liveUp(r) {
    if (!r || !r.t) return;
    if (!CH.bp) CH.t[CH.you] = r.t[CH.you]; CH.t[CH.you === 'w' ? 'b' : 'w'] = r.t[CH.you === 'w' ? 'b' : 'w']; CH.at = Date.now();
    while (CH.ply < r.moves.length && !CH.fin) {
      var mv = r.moves[CH.ply], side = CH.turn, mm = chLegal(CH.b, side).filter(function (x) { return x.f === mv[0] && x.t === mv[1]; })[0];
      if (!mm) { if (side !== CH.you) cpost('end', { gid: CH.gid, res: 'illegal' }); return; }
      chMove(mm, true);
    }
    if (r.done && !CH.fin) liveEnd(r);
  }
  function liveEnd(r) {
    var wn = r.res && r.res.winner, why = r.res && r.res.why, me = wn === CH.you, res = me ? 'win' : (wn ? 'lose' : 'draw');
    var msg = { mate: me ? 'Mat! Siz yutdingiz' : 'Mat! Raqib yutdi', time: me ? 'Raqibning vaqti tugadi' : 'Vaqtingiz tugadi', resign: me ? 'Raqib taslim bo‘ldi' : 'Siz taslim bo‘ldingiz', left: me ? 'Raqib o‘yindan chiqib ketdi' : 'Aloqa uzildi', illegal: me ? 'Raqib noqonuniy yurish qildi' : 'Noqonuniy yurish', draw: 'Pat — durang' }[why] || 'O‘yin tugadi';
    chEnd(res, msg);
  }
  function cpost(a, b) {
    var p = '/api/ax/chess/' + a;
    if (window.APKU && APKU.post) return APKU.post(p, b || {});
    return fetch(p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b || {}) }).then(function (r) { return r.json(); }).catch(function () { return { ok: false, error: 'Internetga ulanib bo‘lmadi.' }; });
  }
  function myName() {
    try { var p = JSON.parse(localStorage.getItem('ms_app_prof') || '{}'); if (p.name) return p.name; } catch (e) {}
    try { var u = window.Telegram && Telegram.WebApp && Telegram.WebApp.initDataUnsafe && Telegram.WebApp.initDataUnsafe.user; if (u && u.first_name) return u.first_name; } catch (e) {}
    return 'O‘yinchi';
  }
  function chStop() {
    if (CH.live && CH.gid && !CH.fin && !CH.over) { cpost('end', { gid: CH.gid, res: 'resign' }); }   // o‘yin o‘rtasida chiqib ketish = taslim
    if (CH.waiting) { CH.waiting = false; cpost('cancel', {}); }
    clearInterval(CH.wi); clearInterval(CH.tm); clearTimeout(CH.bt); clearTimeout(CH.qt); clearInterval(CH.qi); clearInterval(CH.pi); clearTimeout(CH.qb); CH.over = true; CH.live = false; CH.gid = null;
  }
  function chBegin(lv) {
    chStop(); sub(chMenu);
    CH.lv = lv; CH.live = false; CH.you = 'w'; CH.fin = false; CH.b = chStart(); CH.turn = 'w'; CH.t = { w: 60000, b: 60000 }; CH.n = { w: 0, b: 0 }; CH.ok = 0; CH.bad = 0; CH.ply = 0; CH.sel = -1; CH.legal = []; CH.last = null; CH.over = false; CH.q = null; CH.at = Date.now(); CH.log = '';
    body('<div class="chBox"><div class="chClk b" id="chCb"></div><div class="chBd" id="chBd"></div><div class="chClk w" id="chCw"></div><div class="chQ" id="chQ"></div><div class="chSt" id="chSt"></div><div class="mgBtns"><button type="button" class="mgBtn g" id="chRs">🏳 Taslim bo‘lish</button></div></div>');
    $('chRs').onclick = function () { if (!CH.over) chEnd('lose', 'Siz taslim bo‘ldingiz'); };
    CH.tm = setInterval(chTick, 100); chDraw(); chInfo();
  }
  function chInfo() { info((CH.live ? '<b>Jonli o‘yin</b>' : 'Daraja: <b>' + E(CHLV[CH.lv][0]) + '</b>') + ' • ✅ ' + CH.ok + ' ❌ ' + CH.bad); }
  function fmt(ms) { ms = Math.max(0, ms); var s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function chTick() {
    if (CH.over) return; var now = Date.now(), dt = now - CH.at; CH.at = now; CH.t[CH.turn] -= dt;
    if (CH.t[CH.turn] <= 0) { CH.t[CH.turn] = 0; chClk(); if (CH.live) return; chEnd(CH.turn === 'w' ? 'lose' : 'win', CH.turn === 'w' ? 'Vaqtingiz tugadi' : 'Botning vaqti tugadi'); return; }
    chClk();
  }
  function chClk() {
    var a = $('chCw'), c = $('chCb'); if (!a || !c) return;
    var me = CH.you || 'w', op = me === 'w' ? 'b' : 'w', nm = CH.live && CH.nm ? CH.nm : null;
    a.innerHTML = '<span>👤 ' + (nm ? E(nm[me]) + ' (siz)' : 'Siz') + '</span><b>' + fmt(CH.t[me]) + '</b>'; c.innerHTML = '<span>' + (nm ? '🧑 ' + E(nm[op]) : '🤖 Bot') + '</span><b>' + fmt(CH.t[op]) + '</b>';
    a.className = 'chClk w' + (CH.turn === me ? ' on' : '') + (CH.t[me] < 10000 ? ' low' : ''); c.className = 'chClk b' + (CH.turn === op ? ' on' : '') + (CH.t[op] < 10000 ? ' low' : '');
  }
  function chDraw() {
    var bd = $('chBd'); if (!bd) return; var h = '', i, p, r, c, dark, cls, k = chKing(CH.b, CH.turn), chk = k >= 0 && chAtt(CH.b, k, CH.turn === 'w' ? 'b' : 'w');
    for (var ii = 0; ii < 64; ii++) {
      i = CH.you === 'b' ? 63 - ii : ii; r = i >> 3; c = i & 7; p = CH.b[i]; dark = (r + c) % 2 === 1; cls = 'chSq ' + (dark ? 'd' : 'l');
      if (i === CH.sel) cls += ' sel'; if (CH.last && (CH.last.f === i || CH.last.t === i)) cls += ' lm';
      if (CH.legal.some(function (m) { return m.t === i; })) cls += p ? ' cap' : ' mv';
      if (chk && i === k) cls += ' chk';
      h += '<button type="button" class="' + cls + '" data-i="' + i + '">' + (p ? '<i class="' + (chW(p) ? 'pw' : 'pb') + '">' + CHG[p.toUpperCase()] + '\uFE0E</i>' : '') + '</button>';
    }
    bd.innerHTML = h; chClk();
    Array.prototype.forEach.call(bd.querySelectorAll('.chSq'), function (x) { x.onclick = function () { chClick(+x.dataset.i); }; });
    var st = $('chSt'); if (st) st.textContent = CH.over ? '' : (CH.turn === (CH.you || 'w') ? (chk ? '⚠️ Shoh xavfda! Yuringiz' : 'Sizning yuringiz') : (CH.live ? '⏳ Raqib o‘ylayapti…' : '🤖 Bot o‘ylayapti…'));
  }
  function chClick(i) {
    var me = CH.you || 'w'; if (CH.over || CH.turn !== me) return; var p = CH.b[i], m;
    if (CH.sel >= 0) { m = CH.legal.filter(function (x) { return x.t === i; })[0]; if (m) { chMove(m); return; } }
    if (p && chW(p) === (me === 'w')) { CH.sel = i; CH.legal = chLegal(CH.b, me).filter(function (x) { return x.f === i; }); try { MS.sfx('flip'); } catch (e) {} } else { CH.sel = -1; CH.legal = []; }
    chDraw();
  }
  function chMove(m, remote) {
    var side = CH.turn; CH.b = chDo(CH.b, m); if (CH.live && !remote) cpost('move', { gid: CH.gid, f: m.f, t: m.t }); CH.last = m; CH.sel = -1; CH.legal = []; CH.ply++; CH.n[side]++;
    try { MS.sfx(m.x ? 'capture' : 'move'); } catch (e) {}
    var opp = side === 'w' ? 'b' : 'w', ms = chLegal(CH.b, opp), k = chKing(CH.b, opp), chk = k >= 0 && chAtt(CH.b, k, side);
    CH.turn = opp; CH.at = Date.now(); chDraw();
    if (!ms.length && CH.live) { if (!remote) { cpost('end', { gid: CH.gid, res: chk ? 'mate' : 'draw' }); chEnd(chk ? 'win' : 'draw', chk ? 'Mat! Siz yutdingiz' : 'Pat — durang'); } return; }
    if (CH.live) { if (!remote && CH.n[side] % 3 === 0) chAsk(side); return; }
    if (!ms.length) { chEnd(chk ? (side === 'w' ? 'win' : 'lose') : 'draw', chk ? (side === 'w' ? 'Mat! Siz yutdingiz' : 'Mat! Bot yutdi') : 'Pat — durang'); return; }
    if (CH.ply >= 240) { chEnd('draw', 'Yurishlar ko‘payib ketdi — durang'); return; }
    if (CH.n[side] % 3 === 0) chAsk(side);
    if (opp === 'b') CH.bt = setTimeout(chBotMove, 900 + Math.random() * 700);
  }
  function chBotMove() {
    if (CH.over || CH.turn !== 'b') return; var m = chBot(CH.b, 'b', CHLV[CH.lv][2]); if (!m) return; chMove(m);
  }
  function chAsk(side) {
    var bank = CH.bank; if (!bank || !bank.length) return;
    if (side === 'b' && !CH.live) { var okb = Math.random() < CHLV[CH.lv][3]; clearTimeout(CH.qb); CH.qb = setTimeout(function () { if (!CH.over && okb) { CH.t.b += 30000; chClk(); } }, 2500 + Math.random() * 4000); return; }
    var q = bank[Math.floor(Math.random() * bank.length)], idx = shuffle(q.o.map(function (x, i) { return i; }));
    CH.q = { q: q, idx: idx, end: Date.now() + 20000, done: false }; chQDraw();
    clearInterval(CH.qi); CH.qi = setInterval(function () { if (!CH.q || CH.over) { clearInterval(CH.qi); return; } var left = CH.q.end - Date.now(); var bar = $('chQb'); if (bar) bar.style.width = Math.max(0, left / 200) + '%'; if (left <= 0) chAns(-1); }, 120);
  }
  function chQDraw() {
    var el = $('chQ'); if (!el || !CH.q) return; var q = CH.q.q;
    el.innerHTML = '<div class="chQh">❓ Savol: to‘g‘ri javobga <b>+30 soniya</b></div><div class="chQt">' + E(q.q) + '</div><div class="chQb"><i id="chQb"></i></div>' +
      CH.q.idx.map(function (k) { return '<button type="button" class="chQo" data-k="' + k + '">' + E(q.o[k]) + '</button>'; }).join('');
    Array.prototype.forEach.call(el.querySelectorAll('.chQo'), function (x) { x.onclick = function () { chAns(+x.dataset.k); }; });
  }
  function chAns(k) {
    if (!CH.q || CH.q.done) return; CH.q.done = true; clearInterval(CH.qi); var q = CH.q.q, good = k === q.a, el = $('chQ');
    if (good) { CH.ok++; if (!CH.over) { CH.t[CH.you || 'w'] += 30000; if (CH.live) { CH.bp = true; cpost('bonus', { gid: CH.gid }).then(function (rb) { CH.bp = false; if (rb && rb.ok && rb.t && CH.live) { CH.t[CH.you] = rb.t[CH.you]; CH.at = Date.now(); } }); } } try { MS.sfx('ok'); } catch (e) {} } else { CH.bad++; try { MS.sfx('bad'); } catch (e) {} }
    if (el) el.innerHTML = '<div class="chQr ' + (good ? 'y' : 'n') + '">' + (good ? '✅ To‘g‘ri! +30 soniya' : (k < 0 ? '⌛ Vaqt tugadi — vaqt qo‘shilmadi' : '❌ Xato — vaqt qo‘shilmadi')) + '</div>' + '';
    if (!good) { try { MS.sfx('bulb'); } catch (e) {} } if (!good) bulb(q.e || ('To‘g‘ri javob: «' + q.o[q.a] + '»'));
    CH.q = null; chInfo(); chClk(); clearTimeout(CH.qt); CH.qt = setTimeout(function () { var e2 = $('chQ'); if (e2 && !CH.q) e2.innerHTML = ''; }, 4500);
  }
  function chEnd(res, msg) {
    if (CH.over && CH.done) return; CH.over = true; CH.done = true; clearInterval(CH.tm); clearTimeout(CH.bt); clearInterval(CH.qi);
    var win = res === 'win', st = win ? (CH.ok >= 2 ? 3 : 2) : (res === 'draw' ? 1 : 0), p = LS.g('mg_chess', {}); clearInterval(CH.pi); CH.fin = true;
    if (!CH.live) { p['l' + CH.lv] = Math.max(p['l' + CH.lv] || 0, st); LS.s('mg_chess', p); }
    try { window.GROW_REPORT && GROW_REPORT({ game: 'chess', lv: CH.live ? 3 : CH.lv + 1, win: win, correct: CH.ok, wrong: CH.bad, best: 0 }); } catch (e) {}
    info(''); var el = $('chQ'); if (el) el.innerHTML = '';
    var h = '<div class="mgRes"><div style="font-size:48px">' + (win ? '🏆' : res === 'draw' ? '🤝' : '♟') + '</div><h2>' + E(msg) + '</h2><div class="mgStars">' + stars(st) + '</div><div class="mgKv"><div><b>' + CH.ok + '</b><span>to‘g‘ri javob</span></div><div><b>' + CH.bad + '</b><span>xato</span></div><div><b>' + Math.ceil(CH.ply / 2) + '</b><span>yurish</span></div></div>' +
      '<div class="mgBtns">' + (win && !CH.live && CH.lv < 2 ? '<button class="mgBtn" id="mgN">Keyingi daraja ›</button>' : '') + '<button class="mgBtn g" id="mgA">Qayta o‘ynash</button><button class="mgBtn g" id="mgM">Menyu</button></div></div>';
    body(h); try { MS.sfx(win ? 'win' : 'lose'); } catch (e) {}
    CH.done = false; if ($('mgN')) $('mgN').onclick = function () { chBegin(CH.lv + 1); };
    if (CH.live) { var lm = CH.lmode; $('mgA').onclick = function () { chLiveGo(lm === 'queue' ? 'queue' : 'code'); }; } else $('mgA').onclick = function () { chBegin(CH.lv); }; $('mgM').onclick = chMenu;
  }
  window.openChess = chess;

  /* 💡 qisqa izoh pufagi: xato javobdan keyin bir necha soniya ko‘rinadi */
  function bulb(txt, host) {
    var old = document.querySelector('.mgBulb'); if (old) old.remove(); if (!txt) return;
    var el = document.createElement('div'); el.className = 'mgBulb'; el.innerHTML = '<i>💡</i><span>' + E(txt) + '</span>';
    (host || document.getElementById('mgRoot') || document.body).appendChild(el);
    var t = setTimeout(function () { el.classList.add('out'); setTimeout(function () { el.remove(); }, 400); }, 4600);
    el.onclick = function () { clearTimeout(t); el.remove(); };
  }

  /* ======================================================= KIRISH KARTALARI (Mashq sahifasi) */
  var GAMES = [['bayt', '📜', 'Bayt yig‘ish', 'She’riy san’atlar', bayt], ['gift', '🎁', 'Sovg‘a qutisi', 'Sinonim, paronim, obrazlar', gift], ['anagram', '🔤', 'Anagramma', 'Harflardan so‘z tuzing', anagram], ['blits', '⚡', 'Imlo blits', 'To‘g‘ri yoki xato — tez javob', blits], ['chess', '♟', 'Shaxmat + ona tili', 'Har 3 yurishda savol, +30 soniya', chess]];
  window.openBayt = bayt; window.openJuft = gift; window.openGift = gift;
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
    row.innerHTML = GAMES.filter(function (g) { return g[0] !== 'poyga' && g[0] !== 'chess'; }).map(function (g) { return '<button type="button" class="mgEnt' + (art(g[0]) ? ' hasArt' : '') + '" data-g="' + g[0] + '">' + pic(g[0]) + art(g[0]) + '<i>' + g[1] + '</i><b>' + E(g[2]) + '</b><span>' + E(g[3]) + '</span></button>'; }).join('');
    var ch = GAMES.filter(function (g) { return g[0] === 'chess'; })[0], chb = null;
    if (ch) { chb = document.createElement('button'); chb.type = 'button'; chb.className = 'csEntry pgBig chBig'; chb.innerHTML = pic('chess') + art('chess') + '<div class="csEt"><small>YANGI • O‘YIN</small><b>Shaxmat + ona tili</b><span>Har 3 yurishda savol — to‘g‘ri javob +30 soniya</span><em>O‘ynash ›</em></div>'; chb.onclick = function () { ch[4](); }; }
    var ref = anchor && anchor.nextSibling;
    if (anchor) { var last = null; [big, chb].forEach(function (x) { if (x) { m.insertBefore(x, last ? last.nextSibling : ref); last = x; } }); m.insertBefore(row, last ? last.nextSibling : ref); }
    else { if (big) m.appendChild(big); if (chb) m.appendChild(chb); m.appendChild(row); }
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
