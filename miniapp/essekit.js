/* v166 — FAQAT APK/WEB: «Esse kutubxonasi» (o'qish tizimi) + mashqlar + amaliy ishlar.
   Kontent: miniapp/esse/*.json (statik, diskdan beriladi; serverda RAMga yuklanmaydi). Progress — telefonda (localStorage). */
(function () {
  'use strict';
  var U = window.APKU; if (!U || !document.documentElement.classList.contains('apkmode')) return;
  var $ = U.$, esc = U.esc, say = U.say, mkPage = U.mkPage, body = U.body;
  var V = '211';
  var LK = 'ms_ek';
  function st() { try { return Object.assign({ done: {}, last: null, bm: [], font: 1, bg: 'paper', serif: 1, stat: {}, wrong: [], days: {}, wd: {} }, JSON.parse(localStorage.getItem(LK) || '{}')); } catch (e) { return { done: {}, last: null, bm: [], font: 1, bg: 'paper', serif: 1, stat: {}, wrong: [], days: {}, wd: {} }; } }
  function save(s) { try { localStorage.setItem(LK, JSON.stringify(s)); } catch (e) {} }
  function fmt(s) { return esc(s == null ? '' : String(s)).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); }
  function today() { var d = new Date(Date.now() + 5 * 3600 * 1000); return d.toISOString().slice(0, 10); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* ---------- ma'lumot ---------- */
  var LIB = null, BK = {}, EXB = null;
  function jget(url) {
    function one(u) { return fetch(u + '?v=' + V).then(function (r) { if (!r.ok) throw 0; return r.json(); }); }
    return one(url).catch(function () { return one(url.replace(/^esse\//, '')); });   // esse/ papkasi bo'lmasa, miniapp/ ildizidan o'qiydi
  }
  function loadLib() { return LIB ? Promise.resolve(LIB) : jget('esse/lib.json').then(function (d) { LIB = d.books; return LIB; }); }
  function loadBook(id) { return BK[id] ? Promise.resolve(BK[id]) : jget('esse/' + id + '.json').then(function (d) { BK[id] = d; return d; }); }
  function loadEx() { return EXB ? Promise.resolve(EXB) : jget('esse/ex.json').then(function (d) { EXB = d; return d; }); }
  function bookMeta(id) { return (LIB || []).filter(function (b) { return b.id === id; })[0]; }
  function doneCount(b, s) { return ((s.done[b.id]) || []).length; }
  function fail(el) { el.innerHTML = '<div class="axEmpty">Yuklab bo‘lmadi. Internetni tekshirib, qayta urinib ko‘ring.<br><button type="button" class="axBtn" onclick="location.reload()">Qayta yuklash</button></div>'; }

  /* ---------- bloklar ---------- */
  function blk(b) {
    var t = b[0];
    if (t === 'p') return '<p>' + fmt(b[1]) + '</p>';
    if (t === 'h') return '<h4 class="ekH">' + fmt(b[1]) + '</h4>';
    if (t === 'l') return '<ul class="ekL">' + b[1].map(function (x) { return '<li>' + fmt(x) + '</li>'; }).join('') + '</ul>';
    if (t === 'n') return '<ol class="ekN">' + b[1].map(function (x) { return '<li>' + fmt(x) + '</li>'; }).join('') + '</ol>';
    if (t === 'tip') return '<div class="ekTip"><span>💡 Eslab qoling</span>' + fmt(b[1]) + '</div>';
    if (t === 'warn') return '<div class="ekWarn"><span>⚠️ Muhim</span>' + fmt(b[1]) + '</div>';
    if (t === 'ex') return '<div class="ekEx">' + (b[1] ? '<span>' + esc(b[1]) + '</span>' : '') + fmt(b[2]) + '</div>';
    if (t === 'x') {
      return '<div class="ekXw">' + (b[1] ? '<div class="ekX bad"><span>✗ Xato</span>' + fmt(b[1]) + '</div>' : '') + (b[2] ? '<div class="ekX why"><span>❓ Nega xato?</span>' + fmt(b[2]) + '</div>' : '') +
        (b[3] ? '<div class="ekX fix"><span>✎ Tuzatish</span>' + fmt(b[3]) + '</div>' : '') + (b[4] ? '<div class="ekX good"><span>✓ Yaxshiroq namuna</span>' + fmt(b[4]) + '</div>' : '') + '</div>';
    }
    if (t === 'flow') return '<div class="ekFlow">' + b[1].map(function (s, i) { var lb = String(s[0]); var num = /^\d+\s*[·.]/.test(lb) ? lb.split(/[·.]/)[0].trim() : String(i + 1); lb = lb.replace(/^\d+\s*[·.]\s*/, ''); return '<div class="ekFs"><i>' + esc(num) + '</i><div><b>' + fmt(lb) + '</b>' + (s[1] ? '<span>' + fmt(s[1]) + '</span>' : '') + '</div></div>'; }).join('') + '</div>';
    if (t === 'tbl') {
      var head = b[1], rows = b[2];
      if (head.length === 2 && /sinonim|muqobil|boyitilgan|variant|ifoda/i.test(head[1])) {
        return '<div class="ekSyn">' + rows.map(function (r) { var parts = String(r[1] || '').split(/[,;]\s*/).filter(Boolean); return '<div class="ekSr"><b>' + fmt(r[0]) + '</b><div>' + parts.map(function (p) { return '<span>' + esc(p) + '</span>'; }).join('') + '</div></div>'; }).join('') + '</div>';
      }
      return '<div class="ekTbl">' + rows.map(function (r) { return '<div class="ekTr">' + r.map(function (c, i) { return '<div' + (i === 0 ? ' class="k"' : '') + (head[i] ? ' data-h="' + esc(head[i]) + '"' : '') + '>' + fmt(c) + '</div>'; }).join('') + '</div>'; }).join('') + '</div>';
    }
    if (t === 'chk') return '<div class="ekChk">' + b[1].map(function (x) { return '<label><input type="checkbox"><i></i><span>' + fmt(x) + '</span></label>'; }).join('') + '</div>';
    if (t === 'topic') return '<div class="ekTopic"><i>' + b[1] + '</i><div><p>' + fmt(b[2]) + '</p><button type="button" data-topic="' + esc(b[2]) + '">✍️ Shu mavzuda yozish</button></div></div>';
    return '';
  }

  /* ---------- kutubxona (javon) ---------- */
  var KC = { d1: 1, d2: 2, d3: 3, d4: 4, d5: 5, atlas: 6, kop: 7, dalil: 8, leks: 9, syn: 10, mavzu: 11, soha: 12 };
  var RING = { d1: '?', d2: '≡', d3: '◎', d4: '✓', d5: '✦', atlas: 'A', kop: 'E', dalil: 'D', leks: 'P', syn: 'S', mavzu: 'M', soha: 'L' };
  var SHORT = { kop: 'Eng ko‘p xatolar', syn: 'Sinonimlar', soha: 'Soha lug‘atlari' };
  function fsz(t) { var L = Math.max.apply(null, t.split(/\s+/).map(function (w) { return w.length; })); return L > 10 ? ' style="font-size:' + Math.max(7.2, Math.min(11.2, 64 / (L * 0.62))).toFixed(1) + 'cqw"' : ''; }
  function cv3(b, cls, done) {
    var k = KC[b.id] || ((b.c - 1) % 12 + 1);
    return '<div class="ekCv3 ' + (cls || '') + '"><div class="b3"><div class="face k' + k + '"><i class="foil"></i><em>' + esc(b.n) + '</em><u class="gl">' + esc(RING[b.id] || '') + '</u><b' + fsz(SHORT[b.id] || b.t) + '>' + esc(SHORT[b.id] || b.t) + '</b><span>' + b.ch.length + ' bob</span>' + (done ? '<s class="rib"></s>' : '') + '</div><div class="pages"></div></div></div>';
  }
  function cover(b, s) {
    var n = b.ch.length, d = doneCount(b, s), pct = Math.round(d / n * 100);
    return '<button type="button" class="ekBk" data-b="' + b.id + '">' + (esLocked(b.id) ? '<span class="lkBg fr">1-BOB BEPUL</span>' : (APKU && APKU.locked && APKU.locked() ? '<span class="lkBg fr">BEPUL</span>' : '')) + cv3(b, '', pct >= 100) + '<div class="ekBt">' + esc(b.sub || '') + '</div><div class="ekPb"><i style="width:' + pct + '%"></i></div><small>' + (d + '/' + n + ' o‘qildi') + '</small></button>';
  }
  var LF = 'all';
  function renderLib(el) {
    el.innerHTML = '<div class="axEmpty">⏳ Yuklanmoqda…</div>';
    loadLib().then(function () {
      var s = st(), tot = 0, dn = 0;
      LIB.forEach(function (b) { tot += b.ch.length; dn += doneCount(b, s); });
      var last = s.last && bookMeta(s.last.b), h = '';
      h += '<div class="ekSearch"><input id="ekQ" type="search" placeholder="Bob yoki mavzu qidirish…" autocomplete="off"></div><div class="ekChips" id="ekChips">' + [['all', 'Hammasi'], ['dars', 'Darslar'], ['qol', 'Qo‘llanmalar'], ['new', 'O‘qilmagan'], ['bm', '★ Xatcho‘p']].map(function (c) { return '<button type="button" data-f="' + c[0] + '"' + (LF === c[0] ? ' class="on"' : '') + '>' + c[1] + '</button>'; }).join('') + '</div><div id="ekRes"></div><div id="ekMain">';
      if (last && last.ch[s.last.c]) {
        var pct = Math.round(doneCount(last, s) / last.ch.length * 100);
        h += '<div class="ekHero"><div class="ekHc">' + cv3(last, 'sm') + '</div><div class="ekHt"><small>O‘QIYAPMAN</small><b>' + esc(last.t) + '</b><span>' + (s.last.c + 1) + '-bob · ' + esc(last.ch[s.last.c][0]) + '</span><div class="ekPb w"><i style="width:' + pct + '%"></i></div></div></div><button type="button" class="ekGold" id="ekCont">Davom etish →</button>';
      } else {
        h += '<div class="ekHero intro"><div class="ekHt"><small>ESSE KUTUBXONASI</small><b>Nazariya + qo‘llanmalar</b><span>Har bir dars bob-bobga bo‘lingan. O‘qing, so‘ng darrov mashq qiling.</span></div></div>';
      }
      h += '<div class="ekStat"><div><b>' + dn + '/' + tot + '</b><small>bob o‘qildi</small></div><div><b>' + (s.days[today()] || 0) + '</b><small>bugungi mashq</small></div><div><b>' + (s.bm || []).length + '</b><small>xatcho‘p</small></div></div>';
      var gr = [['dars', 'Darslar'], ['qol', 'Qo‘llanmalar']];
      gr.forEach(function (g) { if (LF === 'bm' || (LF === 'dars' && g[0] !== 'dars') || (LF === 'qol' && g[0] !== 'qol')) return; var bs = LIB.filter(function (b) { return b.g === g[0] && (LF !== 'new' || !doneCount(b, s)); }); if (!bs.length) return; h += '<h3 class="ekSh">' + g[1] + '</h3><div class="ekShelf">' + bs.map(function (b) { return cover(b, s); }).join('') + '</div>'; });
      if (LF === 'bm' && !(s.bm || []).length) h += '<div class="axEmpty">Hozircha xatcho‘p yo‘q. O‘qish paytida ☆ ni bosing.</div>';
      if ((s.bm || []).length && (LF === 'all' || LF === 'bm')) {
        h += '<h3 class="ekSh">🔖 Xatcho‘plar</h3><div class="ekBm">' + s.bm.slice(0, 8).map(function (m) { var b = bookMeta(m.b); if (!b || !b.ch[m.c]) return ''; return '<button type="button" data-b="' + m.b + '" data-c="' + m.c + '"><b>' + esc(b.ch[m.c][0]) + '</b><small>' + esc(b.t) + '</small></button>'; }).join('') + '</div>';
      }
      h += '<div class="ekExtra"><button type="button" id="ekPdf"><i>📄</i><span><b>Ekspert esse qo‘llanmasi</b><small>PDF — ilova ichida o‘qiladi</small></span></button><button type="button" id="ekVid"><i>🎬</i><span><b>Videodarslar</b><small>Esse darslarining videolari</small></span></button></div></div>';
      el.innerHTML = h;
      var main = $('ekMain'), res = $('ekRes');
      el.onclick = function (e) {
        var fb = e.target.closest('#ekChips button'); if (fb) { LF = fb.getAttribute('data-f'); renderLib(el); return; }
        var c = e.target.closest('[data-b]');
        if (c && c.hasAttribute('data-c')) { openRead(c.getAttribute('data-b'), +c.getAttribute('data-c')); return; }
        if (c) { openBook(c.getAttribute('data-b')); return; }
        if (e.target.closest('#ekCont')) { openRead(s.last.b, s.last.c); return; }
        if (e.target.closest('#ekPdf')) { if (esLocked('pdf')) return esPay(); try { window.apkOpenDoc({ kind: 'eguide', id: 1 }); } catch (x) { say('Ochib bo‘lmadi.'); } return; }
        if (e.target.closest('#ekVid')) { openSection('apkVideos'); return; }
      };
      $('ekQ').oninput = function () {
        var q = this.value.trim().toLowerCase();
        if (q.length < 2) { res.innerHTML = ''; main.style.display = ''; return; }
        main.style.display = 'none'; var out = [];
        LIB.forEach(function (b) { b.ch.forEach(function (c, i) { if (c[0].toLowerCase().indexOf(q) >= 0 || b.t.toLowerCase().indexOf(q) >= 0) out.push([b, i, c]); }); });
        res.innerHTML = out.length ? '<div class="ekBm">' + out.slice(0, 40).map(function (o) { return '<button type="button" data-b="' + o[0].id + '" data-c="' + o[1] + '"><b>' + esc(o[2][0]) + '</b><small>' + esc(o[0].t) + ' · ' + o[2][1] + ' daq</small></button>'; }).join('') + '</div>' : '<div class="axEmpty">Hech narsa topilmadi.</div>';
      };
    }).catch(function () { fail(el); });
  }
  U.eLib = renderLib;

  /* ---------- kitob sahifasi ---------- */
  var CUR = { b: null, c: 0 };
  var FREE_ESSE = { d1: 1, kop: 1 };   // v195: bepul ochiq bitta qo'llanma («Eng ko'p xatolar»); qolganlari Premium
  var FREE_CH = { 'd1:3': 1, 'd4:5': 1 };   // v205: «Menga nima kerak?» dagi bepul boblar (Kirish, Imlo xatolari)
  function chLocked(b, c) { return esLocked(b) && c !== 0 && !FREE_CH[b + ':' + c]; }   // har bir qo'llanmaning 1-bobi namuna sifatida bepul
  function esLocked(id) { return !!(window.APKU && APKU.locked && APKU.locked() && !FREE_ESSE[id]); }
  function esPay() { try { say('🔒 Bu qo‘llanma Premium obunachilar uchun.'); } catch (x) {} if (window.APKU && APKU.paywall) APKU.paywall('sec', 'essewin'); }
  /* v233: Premium qo'llanmalar PDF ko'rinishida (sahifa-rasm, serverdan, faqat Premium). Bepul qo'llanmalar (FREE_ESSE) — avvalgidek bob-bob o'qiladi */
  function openBook(id) {
    if (!FREE_ESSE[id] && id !== 'kop') {
      if (esLocked(id)) return esPay();
      if (window.apkOpenDoc) { window.apkOpenDoc({ kind: 'esse', id: id }); return; }
    }
    CUR.b = id; openSection('apkBook');
  }
  function renderBook() {
    var el = body('apkBook'); el.innerHTML = '<div class="axEmpty">⏳ Yuklanmoqda…</div>';
    loadLib().then(function () {
      var b = bookMeta(CUR.b); if (!b) { el.innerHTML = '<div class="axEmpty">Kitob topilmadi.</div>'; return; }
      var s = st(), done = s.done[b.id] || [], mins = b.ch.reduce(function (a, c) { return a + (c[1] || 1); }, 0);
      var next = 0; for (var i = 0; i < b.ch.length; i++) { if (done.indexOf(i) < 0) { next = i; break; } if (i === b.ch.length - 1) next = 0; }
      if (s.last && s.last.b === b.id) next = s.last.c;
      var h = '<div class="ekBh">' + cv3(b, 'lg') + '<div class="ekBi"><small>' + (b.g === 'dars' ? b.n + '-DARS' : 'QO‘LLANMA') + '</small><b>' + esc(b.t) + '</b><span>' + esc(b.sub) + '</span></div></div>' +
        '<div class="ekMeta"><span>⏱ ~' + mins + ' daqiqa</span><span>📘 ' + b.ch.length + ' bob</span><span class="ok">✓ ' + done.length + ' o‘qilgan</span></div>' +
        '<div class="ekList">' + b.ch.map(function (c, i) {
          var isD = done.indexOf(i) >= 0, cur = s.last && s.last.b === b.id && s.last.c === i;
          return '<button type="button" data-c="' + i + '" class="' + (isD ? 'd' : '') + (cur ? ' cur' : '') + '"><i>' + (isD ? '✓' : (chLocked(b.id, i) ? '🔒' : (i + 1))) + '</i><span><b>' + esc(c[0]) + '</b><small>' + c[1] + ' daq' + (cur ? ' · o‘qiyapsiz' : '') + '</small></span><u>›</u></button>';
        }).join('') + '</div><button type="button" class="ekGold" id="ekGo">' + (done.length ? (done.length >= b.ch.length ? 'Qayta o‘qish' : 'Davom etish') : 'O‘qishni boshlash') + '</button>' +
        '<button type="button" class="ekGhost" id="ekPr">🎯 Shu kitob bo‘yicha mashq</button>';
      el.innerHTML = h;
      el.onclick = function (e) {
        var c = e.target.closest('.ekList button'); if (c) { openRead(b.id, +c.getAttribute('data-c')); return; }
        if (e.target.closest('#ekGo')) { openRead(b.id, done.length >= b.ch.length ? 0 : next); return; }
        if (e.target.closest('#ekPr')) { loadBook(b.id).then(function (bk) { var tg = {}; bk.ch.forEach(function (c) { (c.ex || []).forEach(function (t) { tg[t] = 1; }); }); startQuiz({ tags: Object.keys(tg), title: b.t }); }); }
      };
    }).catch(function () { fail(el); });
  }

  /* ---------- o'qish sahifasi ---------- */
  function openRead(b, c) { if (chLocked(b, c)) return esPay(); if (!FREE_ESSE[b] && c !== 0 && !FREE_CH[b + ':' + c] && window.apkOpenDoc) { window.apkOpenDoc({ kind: 'esse', id: b }); return; } CUR.b = b; CUR.c = c; openSection('apkRead'); }
  var FONTS = [16, 18, 20.5, 23];
  function applyRd(el) { var s = st(); el.setAttribute('data-bg', s.bg); el.style.setProperty('--ekfs', FONTS[s.font] + 'px'); el.classList.toggle('sans', !s.serif); }
  /* ---- ovoz (tinglash) ---- */
  var TT = { on: false, paused: false, gen: 0, el: null, sp: 1, queue: [], vo: null };
  function pickVoice() { try { var vs = speechSynthesis.getVoices() || []; return vs.filter(function (v) { return /^uz/i.test(v.lang); })[0] || null; } catch (e) { return null; } }
  function sentences(t) {
    t = t.replace(/[→➜➔]/g, ', ').replace(/[✓✗✕✦★☆◎≡]/g, ' ').replace(/\s+/g, ' ').trim(); if (!t) return [];
    var out = [], parts = t.match(/[^.!?…]+[.!?…]*/g) || [t];
    parts.forEach(function (p) { p = p.trim(); while (p.length > 200) { var k = p.lastIndexOf(' ', 200); if (k < 60) k = 200; out.push(p.slice(0, k)); p = p.slice(k).trim(); } if (p) out.push(p); });
    return out;
  }
  function ttsStop(keepBar) {
    TT.gen++; TT.on = false; TT.paused = false; try { speechSynthesis.cancel(); } catch (e) {}
    if (TT.el) { TT.el.classList.remove('ekSpk'); TT.el = null; }
    var bar = $('ekLis'); if (bar && !keepBar) bar.remove();
  }
  function ttsBar() {
    var bar = $('ekLis'); if (bar) return bar;
    bar = document.createElement('div'); bar.id = 'ekLis'; bar.className = 'ekLis';
    bar.innerHTML = '<button type="button" data-a="prev">⏮</button><button type="button" data-a="play" class="pl">⏸</button><button type="button" data-a="next">⏭</button><button type="button" data-a="sp" class="sp">1×</button><span id="ekLt">Tinglash</span><button type="button" data-a="x">✕</button>';
    document.body.appendChild(bar); return bar;
  }
  function ttsRun(rd, grow, startEl) {
    var vo = TT.vo = pickVoice();
    if (!vo) { say('Bu qurilmada o‘zbekcha ovoz topilmadi. Telefon sozlamalari → Matndan nutqqa (Google) → O‘zbek tilini yuklang.'); return; }
    var bar = ttsBar(), pl = bar.querySelector('.pl'); TT.on = true; TT.paused = false; pl.textContent = '⏸';
    var gen = ++TT.gen;
    function els() { return Array.prototype.slice.call(rd.querySelectorAll('.ekTitle,.ekBody>*')); }
    var cur = startEl || null;
    function nextEl() {
      var L = els(), i = cur ? L.indexOf(cur) + 1 : 0;
      if (i >= L.length) { if (grow()) { L = els(); } }
      return L[i] || null;
    }
    function play(el) {
      if (gen !== TT.gen) return;
      if (!el) { ttsStop(); say('Tinglash tugadi ✓'); return; }
      cur = el; if (TT.el) TT.el.classList.remove('ekSpk'); TT.el = el; el.classList.add('ekSpk');
      try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
      var q = sentences(el.innerText || el.textContent || ''), k = 0;
      TT.queue = q;
      function one() {
        if (gen !== TT.gen) return;
        if (k >= q.length) { play(nextEl()); return; }
        var u = new SpeechSynthesisUtterance(q[k]); u.lang = vo.lang || 'uz-UZ'; u.voice = vo; u.rate = TT.sp; k++;
        u.onend = function () { if (gen === TT.gen && !TT.paused) one(); }; u.onerror = function () { if (gen === TT.gen && !TT.paused) one(); };
        TT.resume = function () { k = Math.max(0, k - 1); one(); };
        try { speechSynthesis.speak(u); } catch (e) { ttsStop(); }
      }
      one();
    }
    TT.jump = function (d) { var L = els(), i = cur ? L.indexOf(cur) : -1; i = Math.max(0, i + d); try { speechSynthesis.cancel(); } catch (e) {} gen = ++TT.gen; TT.paused = false; pl.textContent = '⏸'; var t = L[i] || L[0]; if (d > 0 && !L[i] && grow()) t = els()[i]; play(t); };
    bar.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return; var a = b.getAttribute('data-a');
      if (a === 'x') { ttsStop(); return; }
      if (a === 'play') { if (TT.paused) { TT.paused = false; pl.textContent = '⏸'; TT.resume && TT.resume(); } else { TT.paused = true; pl.textContent = '▶'; try { speechSynthesis.cancel(); } catch (x) {} } return; }
      if (a === 'sp') { var L = [0.8, 1, 1.25, 1.5], i = (L.indexOf(TT.sp) + 1) % L.length; TT.sp = L[i]; b.textContent = TT.sp + '×'; var st2 = st(); st2.tts = TT.sp; save(st2); return; }
      if (a === 'prev') TT.jump(-1); if (a === 'next') TT.jump(1);
    };
    play(cur || els()[0]);
  }
  function renderRead() {
    var o0 = $('ekRd'); if (o0 && o0.__off) { try { o0.__off(); } catch (e) {} }
    var el = body('apkRead'); el.innerHTML = '<div class="axEmpty">⏳ Yuklanmoqda…</div>';
    Promise.all([loadLib(), loadBook(CUR.b)]).then(function () {
      var m = bookMeta(CUR.b), bk = BK[CUR.b]; var n = bk.ch.length, c0 = Math.max(0, Math.min(CUR.c, n - 1));
      var s = st(); s.last = { b: CUR.b, c: c0 }; save(s); if (s.tts) TT.sp = s.tts;
      var cur = c0, nx = c0, sects = [];
      var hr = $('apkRead').querySelector('.axHeadR');
      function bmOn() { return (st().bm || []).some(function (x) { return x.b === CUR.b && x.c === cur; }); }
      hr.innerHTML = '<button type="button" class="axPlus" id="ekLs">🔊</button><button type="button" class="axPlus" id="ekBm">☆</button><button type="button" class="axPlus" id="ekAa">Aa</button>';
      var h = '<div class="ekRd" id="ekRd"><div class="ekTop"><small id="ekTs"></small><div class="ekPb"><i id="ekRp" style="width:0"></i></div></div>' +
        (c0 > 0 ? '<button type="button" class="ekPrevTop" id="ekPrev">‹ Oldingi bob</button>' : '') + '<div id="ekCh"></div><div id="ekSent"></div></div>';
      el.innerHTML = h;
      var rd = $('ekRd'), box = $('ekCh'); applyRd(rd);
      function secHTML(i) {
        var ch = bk.ch[i];
        return '<section class="ekSec" data-c="' + i + '"><div class="ekKick">' + (i + 1) + '-BOB · ~' + ch.m + ' DAQIQA</div><h2 class="ekTitle">' + esc(ch.t) + '</h2><div class="ekBody">' + ch.b.map(blk).join('') + '</div>' +
          '<div class="ekEnd">' + ((ch.ex || []).length ? '<button type="button" class="ekMini" data-ex="' + i + '">🎯 Shu mavzuda mashq qilish</button>' : '') + (i < n - 1 ? '<div class="ekDiv"><span>' + (i + 2) + '-bob</span></div>' : '') + '</div></section>';
      }
      function grow() {
        if (nx >= n) return false;
        if (chLocked(CUR.b, nx)) {   // v208: bepul namunadan keyingi boblar yopiq — keyingi bobga o'tkazmaymiz
          if (!box.querySelector('.ekLockEnd')) { var lk = document.createElement('div'); lk.className = 'ekLockEnd'; lk.innerHTML = '<b>🔒 Keyingi boblar Premium uchun</b><span>Bu qo‘llanmaning 1-bobi namuna sifatida bepul. Davomini o‘qish uchun obuna bo‘ling.</span><button type="button" class="ekGold" id="ekUnlock">👑 Davomini ochish</button>'; box.appendChild(lk); }
          nx = n + 1; return false;
        }
        if (nx !== c0) return false;   // v231: boblar o‘z-o‘zidan ketma-ket ochilmaydi — faqat tanlangan bob; keyingisi tugma bilan
        var d = document.createElement('div'); d.innerHTML = secHTML(nx); var sec = d.firstChild; box.appendChild(sec); sects.push(sec); nx++;
        if (nx < n) {
          if (chLocked(CUR.b, nx)) { var lk2 = document.createElement('div'); lk2.className = 'ekLockEnd'; lk2.innerHTML = '<b>🔒 Keyingi boblar Premium uchun</b><span>Bu qo‘llanmaning 1-bobi namuna sifatida bepul. Davomini o‘qish uchun obuna bo‘ling.</span><button type="button" class="ekGold" id="ekUnlock">👑 Davomini ochish</button>'; box.appendChild(lk2); }
          else { var nb = document.createElement('div'); nb.className = 'ekFin'; nb.innerHTML = '<button type="button" class="ekGold" id="ekNext">Keyingi bob ›</button>'; box.appendChild(nb); }
          nx = n + 1; return true;
        }
        if (nx >= n) { var f = document.createElement('div'); f.className = 'ekFin'; f.innerHTML = '<b>🎉 Kitob tugadi</b><button type="button" class="ekGold" id="ekFin">🎯 Mashq qilish</button><button type="button" class="ekGhost" id="ekAgain">Boshidan o‘qish</button>'; box.appendChild(f); }
        return true;
      }
      grow();
      function mark(i) { var s2 = st(), d = s2.done[CUR.b] || []; if (d.indexOf(i) < 0) { d.push(i); s2.done[CUR.b] = d; s2.rdd = s2.rdd || {}; s2.rdd[today()] = (s2.rdd[today()] || 0) + 1; save(s2); } }
      var raf = 0;
      function onScroll() {
        if (raf) return; raf = requestAnimationFrame(function () {
          raf = 0; var vh = window.innerHeight || 700, sn = $('ekSent');
          var guard = 0; while (sn && nx < n && sn.getBoundingClientRect().top < vh + 900 && guard++ < 3) grow();
          var c = cur;
          sects.forEach(function (sec) {
            var r = sec.getBoundingClientRect(), i = +sec.getAttribute('data-c');
            if (r.top <= vh * 0.35 && r.bottom > vh * 0.35) c = i;
            if (r.bottom < vh * 0.95 && r.top < 0) mark(i);
            if (r.bottom < vh * 1.0 && sec.querySelectorAll('.ekBody>*').length < 4) mark(i);
          });
          if (i_last(sects) === n - 1 && $('ekFin') && $('ekFin').getBoundingClientRect().top < vh) mark(n - 1);
          if (c !== cur) { cur = c; var s3 = st(); s3.last = { b: CUR.b, c: cur }; save(s3); var bm = $('ekBm'); if (bm) bm.textContent = bmOn() ? '★' : '☆'; }
          var d = (st().done[CUR.b] || []).length;
          var ts = $('ekTs'); if (ts) ts.textContent = m.t + ' · ' + (cur + 1) + '/' + n; var p = $('ekRp'); if (p) p.style.width = Math.round(Math.max(d, cur) / n * 100) + '%';
        });
      }
      function i_last(a) { return a.length ? +a[a.length - 1].getAttribute('data-c') : -1; }
      var sc2 = document.querySelector('.app'); if (sc2) sc2.addEventListener('scroll', onScroll, { passive: true }); window.addEventListener('scroll', onScroll, { passive: true });
      rd.__off = function () { if (sc2) sc2.removeEventListener('scroll', onScroll); window.removeEventListener('scroll', onScroll); ttsStop(); };
      setTimeout(onScroll, 200); setTimeout(onScroll, 900);
      $('ekBm').textContent = bmOn() ? '★' : '☆';
      $('ekBm').onclick = function () { var s3 = st(), i = -1; (s3.bm || []).forEach(function (x, k) { if (x.b === CUR.b && x.c === cur) i = k; }); if (i >= 0) { s3.bm.splice(i, 1); say('Xatcho‘p olib tashlandi'); this.textContent = '☆'; } else { s3.bm = [{ b: CUR.b, c: cur }].concat(s3.bm || []).slice(0, 30); say('Xatcho‘pga qo‘shildi ★'); this.textContent = '★'; } save(s3); };
      $('ekAa').onclick = function () { openAa(rd); };
      $('ekLs').onclick = function () {
        if (TT.on) { ttsStop(); return; }
        if (!('speechSynthesis' in window)) { say('Bu qurilmada ovozli o‘qish yo‘q.'); return; }
        var go = function () { var cs = rd.querySelector('.ekSec[data-c="' + cur + '"]'); ttsRun(rd, grow, cs ? cs.querySelector('.ekTitle') : null); };
        if (!(speechSynthesis.getVoices() || []).length) { speechSynthesis.onvoiceschanged = function () { speechSynthesis.onvoiceschanged = null; go(); }; setTimeout(function () { if (!TT.on) go(); }, 700); } else go();
      };
      rd.onclick = function (e) {
        var t = e.target.closest('[data-topic]'); if (t) { try { U.essayWithTopic(t.getAttribute('data-topic')); } catch (x) { openSection('apkEssay'); } return; }
        var ex = e.target.closest('[data-ex]'); if (ex) { var i = +ex.getAttribute('data-ex'); startQuiz({ tags: bk.ch[i].ex, title: bk.ch[i].t }); return; }
        if (e.target.closest('#ekUnlock')) { esPay(); return; }
        if (e.target.closest('#ekPrev')) { openRead(CUR.b, c0 - 1); return; }
        if (e.target.closest('#ekNext')) { openRead(CUR.b, c0 + 1); try { window.scrollTo(0, 0); var ap = document.querySelector('.app'); if (ap) ap.scrollTop = 0; } catch (x) {} return; }
        if (e.target.closest('#ekFin')) { var tg = []; bk.ch.forEach(function (c) { (c.ex || []).forEach(function (x) { if (tg.indexOf(x) < 0) tg.push(x); }); }); startQuiz({ tags: tg.length ? tg : null, title: m.t }); return; }
        if (e.target.closest('#ekAgain')) { openRead(CUR.b, 0); return; }
      };
    }).catch(function () { fail(el); });
  }
  function openAa(rd) {
    var old = document.getElementById('ekAaP'); if (old) { old.remove(); return; }
    var s = st(), d = document.createElement('div'); d.id = 'ekAaP'; d.className = 'ekAa';
    d.innerHTML = '<div class="ekAaB"><div class="ekAaR"><span>Shrift o‘lchami</span><div class="seg" data-k="font">' + ['A', 'A', 'A', 'A'].map(function (x, i) { return '<button type="button" data-v="' + i + '" class="' + (s.font === i ? 'on' : '') + '" style="font-size:' + (12 + i * 3) + 'px">' + x + '</button>'; }).join('') + '</div></div>' +
      '<div class="ekAaR"><span>Orqa fon</span><div class="seg bgs" data-k="bg">' + [['white', 'Oq'], ['paper', 'Qog‘oz'], ['mint', 'Yashil'], ['night', 'Tun']].map(function (x) { return '<button type="button" data-v="' + x[0] + '" class="' + x[0] + (s.bg === x[0] ? ' on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="ekAaR"><span>Harf turi</span><div class="seg" data-k="serif"><button type="button" data-v="1" class="' + (s.serif ? 'on' : '') + '" style="font-family:Georgia,serif">Serif</button><button type="button" data-v="0" class="' + (!s.serif ? 'on' : '') + '">Sans</button></div></div><button type="button" class="ekGold" id="ekAaX">Tayyor</button></div>';
    d.onclick = function (e) {
      if (e.target === d || e.target.closest('#ekAaX')) { d.remove(); return; }
      var b = e.target.closest('.seg button'); if (!b) return; var k = b.parentNode.getAttribute('data-k'), v = b.getAttribute('data-v'), s2 = st();
      s2[k] = (k === 'font' || k === 'serif') ? +v : v; save(s2); applyRd(rd);
      [].forEach.call(b.parentNode.children, function (x) { x.classList.toggle('on', x === b); });
    };
    document.body.appendChild(d);
  }

  /* ---------- mashqlar markazi ---------- */
  var TYPES = [
    ['xato', 'Xatoni toping', 'Jumladagi xatoni va uning sababini toping', '🔎', 'c2'],
    ['sinonim', 'Sinonim almashtirish', 'Takrorlarsiz yozish uchun muqobil so‘zlar', '≈', 'c4'],
    ['kalit', 'Kalit so‘z — AYNAN nima?', 'Mavzudan chetlashmaslik mashqi', '🎯', 'c1'],
    ['dalil', 'Dalilmi yoki yo‘qmi?', 'Gapni dalil sifatida baholang', '⚖️', 'c3'],
    ['tartib', 'Tartibga soling', 'Xatboshi va esse qismlarini to‘g‘ri tartibda yig‘ing', '🧩', 'c5'],
    ['imlo', 'Esse so‘zlari imlosi', 'imkoniyat, innovatsiya, investitsiya…', '✍️', 'c6'],
    ['nol', '0 ball xavfi', 'Qaysi holatda esse 0 ball oladi?', '⛔', 'c2']
  ];
  var WK = { intro: ['Kirish yozish', 'Mavzuni sinonim va olmoshlar bilan o‘zgartirib kirish yozing', '✍️'], reason: ['Sabab topish', '8 yo‘nalishdan sabab toping', '🧭'], proof: ['Dalil yozish', 'BAJARUVCHI + QARASH = NATIJA', '🧱'], para: ['Xatboshi yozish', 'Asosiy qism tartibi bo‘yicha', '📝'], concl: ['Xulosa yozish', 'Bir tomonni yoqlang', '🏁'] };
  function qCount(ex, tag) { return ex.mcq.filter(function (m) { return m.tag === tag; }).length + ex.swipe.filter(function (m) { return m.tag === tag; }).length + ex.order.filter(function (m) { return m.tag === tag; }).length; }
  function renderPrac(el) {
    el.innerHTML = '<div class="axEmpty">⏳ Yuklanmoqda…</div>';
    loadEx().then(function (ex) {
      var s = st(), tot = 0, ok = 0; Object.keys(s.stat).forEach(function (k) { tot += s.stat[k][0] + s.stat[k][1]; ok += s.stat[k][0]; });
      var wdn = Object.keys(s.wd || {}).length;
      var h = '<div class="ekStat"><div><b>' + (s.days[today()] || 0) + '</b><small>bugungi mashq</small></div><div><b>' + (tot ? Math.round(ok / tot * 100) + '%' : '—') + '</b><small>to‘g‘ri javob</small></div><div><b>' + wdn + '</b><small>amaliy ish</small></div></div>';
      if ((s.wrong || []).length) h += '<button type="button" class="ekWrong" data-w="1"><i>📓</i><span><b>Xatolarim ustida ishlash</b><small>' + s.wrong.length + ' ta savol takrorlashni kutmoqda</small></span><u>›</u></button>';
      h += '<button type="button" class="ekPre" data-pre="1"><i>⏱</i><span><b>Imtihon oldi: 1 daqiqalik usul</b><small>Mavzu → pozitsiya → sabab → dalil, soniyalar bilan</small></span><u>›</u></button>';
      h += '<h3 class="ekSh">Tezkor mashqlar</h3><div class="ekPg">' + TYPES.map(function (t) {
        var c = qCount(ex, t[0]); var rs = s.stat[t[0]]; return '<button type="button" data-t="' + t[0] + '" class="' + t[4] + '"><em>' + t[3] + '</em><b>' + t[1] + '</b><small>' + t[2] + '</small><u>' + c + ' ta' + (rs ? ' · ' + Math.round(rs[0] / Math.max(1, rs[0] + rs[1]) * 100) + '%' : '') + '</u></button>';
      }).join('') + '</div>';
      h += '<h3 class="ekSh">Amaliy ishlar</h3><div class="ekWl">' + Object.keys(WK).map(function (k) {
        var n = ex.write.filter(function (w) { return w.kind === k; }).length; var dn = ex.write.filter(function (w) { return w.kind === k && (s.wd || {})[w.id]; }).length;
        return '<button type="button" data-wk="' + k + '"><i>' + WK[k][2] + '</i><span><b>' + WK[k][0] + '</b><small>' + WK[k][1] + '</small></span><u>' + dn + '/' + n + '</u></button>';
      }).join('') + '</div>';
      el.innerHTML = h;
      el.onclick = function (e) {
        var t = e.target.closest('[data-t]'); if (t) { startQuiz({ tags: [t.getAttribute('data-t')], title: TYPES.filter(function (x) { return x[0] === t.getAttribute('data-t'); })[0][1] }); return; }
        if (e.target.closest('[data-w]')) { startQuiz({ wrong: true, title: 'Xatolarim' }); return; }
        if (e.target.closest('[data-pre]')) { openSection('apkPre'); return; }
        var w = e.target.closest('[data-wk]'); if (w) { WS.kind = w.getAttribute('data-wk'); WS.list = null; WS.i = 0; openSection('apkWork'); return; }
      };
    }).catch(function () { fail(el); });
  }
  U.ePrac = renderPrac;
  function renderPracPage() { renderPrac(body('apkPrac')); }

  /* ---------- test (quiz) yurgizuvchisi ---------- */
  var Q = null;
  function mix(items, n) {
    var g = {}; shuffle(items).forEach(function (m) { (g[m.tag] = g[m.tag] || []).push(m); });
    var ks = shuffle(Object.keys(g)), out = [];
    while (out.length < n && ks.length) { ks = ks.filter(function (k) { return g[k].length; }); ks.forEach(function (k) { if (out.length < n && g[k].length) out.push(g[k].shift()); }); }
    return shuffle(out);
  }
  function startQuiz(o) {
    loadEx().then(function (ex) {
      var s = st(), items = [];
      if (o.wrong) {
        var w = s.wrong || [];
        ex.mcq.concat(ex.swipe, ex.order).forEach(function (m) { if (w.indexOf(m.id) >= 0) items.push(m); });
      } else {
        var tg = o.tags || null;
        ex.mcq.forEach(function (m) { if (!tg || tg.indexOf(m.tag) >= 0) items.push(Object.assign({ ty: 'mcq' }, m)); });
        ex.swipe.forEach(function (m) { if (!tg || tg.indexOf(m.tag) >= 0) items.push(Object.assign({ ty: 'swipe' }, m)); });
        ex.order.forEach(function (m) { if (!tg || tg.indexOf(m.tag) >= 0) items.push(Object.assign({ ty: 'order' }, m)); });
      }
      items.forEach(function (m) { if (!m.ty) m.ty = m.o ? 'mcq' : (m.items ? 'order' : 'swipe'); });
      if (!items.length) { say('Bu mavzu bo‘yicha mashq hali yo‘q.'); return; }
      Q = { items: mix(items, 8), i: 0, ok: 0, no: 0, title: o.title || 'Mashq', tags: o.tags, wrongRun: !!o.wrong, done: false, ans: false };
      openSection('apkQuiz');
    });
  }
  /* ---- tovush effektlari va musiqa (Web Audio, fayl shart emas) ---- */
  var SND = (function () {
    var ctx = null, mi = 0, mg = null;
    function C() { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } } if (ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} } return ctx; }
    function note(f, t0, dur, type, vol, dest) {
      var c = C(); if (!c) return; var o = c.createOscillator(), g = c.createGain(); o.type = type || 'sine'; o.frequency.value = f;
      var t = c.currentTime + (t0 || 0); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(dest || c.destination); o.start(t); o.stop(t + dur + 0.05);
    }
    function on(k) { var x = st(); return x[k] !== false; }
    var FX = {
      ok: function () { note(660, 0, .16, 'sine', .22); note(880, .09, .2, 'sine', .22); note(1320, .19, .3, 'sine', .16); },
      no: function () { note(220, 0, .22, 'triangle', .22); note(165, .13, .3, 'triangle', .22); },
      done: function () { [523, 659, 784, 1046].forEach(function (f, i) { note(f, i * .12, .34, 'sine', .2); }); note(1318, .52, .6, 'sine', .14); },
      sad: function () { [392, 330, 262].forEach(function (f, i) { note(f, i * .16, .3, 'triangle', .18); }); },
      tick: function () { note(1200, 0, .05, 'square', .06); },
      end: function () { note(880, 0, .12, 'sine', .2); note(1175, .13, .4, 'sine', .2); }
    };
    var SC = [261.6, 293.7, 329.6, 392, 440, 523.3, 392, 329.6];
    function startMusic() {
      var c = C(); if (!c || mg) return; mg = c.createGain(); mg.gain.value = 0.0001; mg.connect(c.destination); mg.gain.exponentialRampToValueAtTime(0.5, c.currentTime + 2);
      var step = function () {
        if (!mg) return; var f = SC[mi++ % SC.length] * (mi % 11 === 0 ? 0.5 : 1);
        note(f, 0, 3.2, 'sine', .07, mg); if (mi % 4 === 1) { note(f / 2, 0, 5, 'triangle', .05, mg); note(f * 1.5, .05, 4, 'sine', .035, mg); }
        mg.__t = setTimeout(step, 1700 + (mi % 3) * 350);
      }; step();
    }
    function stopMusic() { if (!mg) return; var g = mg; mg = null; clearTimeout(g.__t); try { g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + .5); } catch (e) {} setTimeout(function () { try { g.disconnect(); } catch (e) {} }, 700); }
    return {
      fx: function (n) { if (on('fx') && FX[n]) { C(); FX[n](); } },
      music: function (yes) { if (yes && st().mus !== false) startMusic(); else stopMusic(); },
      stop: stopMusic, unlock: C
    };
  })();
  window.EKSND = { fx: SND.fx, music: SND.music, stop: SND.stop, unlock: SND.unlock, btns: function () { return sndBtns(); } };
  document.addEventListener('visibilitychange', function () { if (document.hidden) SND.stop(); else if ($('ekQ2') || $('apkQuiz') && $('apkQuiz').offsetParent) SND.music(true); });
  document.addEventListener('click', function (e) {
    var b = e.target.closest('.ekSnd'); if (!b) return; var s2 = st(), k = b.getAttribute('data-k');
    s2[k] = k === 'mus' ? (s2.mus === false) : (s2.fx === false); save(s2);
    b.classList.toggle('on', k === 'mus' ? s2.mus !== false : s2.fx !== false); b.textContent = k === 'mus' ? (s2.mus ? '🎵' : '🎵') : (s2.fx !== false ? '🔔' : '🔕');
    if (k === 'mus') { SND.unlock(); SND.music(true); say(s2.mus ? 'Musiqa yoqildi 🎵' : 'Musiqa o‘chirildi'); } else { SND.unlock(); SND.fx('ok'); if (s2.fx === false) say('Tovushlar o‘chirildi'); }
  });
  function sndBtns() { var s = st(); return '<div class="ekSndW"><button type="button" class="ekSnd' + (s.fx !== false ? ' on' : '') + '" data-k="fx" title="Tovush effektlari">' + (s.fx !== false ? '🔔' : '🔕') + '</button><button type="button" class="ekSnd' + (s.mus !== false ? ' on' : '') + '" data-k="mus" title="Musiqa">🎵</button></div>'; }
  function rec(tag, good, id) {
    var s = st(); var a = s.stat[tag] || [0, 0]; a[good ? 0 : 1]++; s.stat[tag] = a; s.days[today()] = (s.days[today()] || 0) + 1;
    var w = s.wrong || []; var k = w.indexOf(id);
    if (good && k >= 0) w.splice(k, 1); if (!good && k < 0) w.push(id); s.wrong = w.slice(-60);
    var ks = Object.keys(s.days); if (ks.length > 40) { ks.sort(); delete s.days[ks[0]]; }
    save(s);
  }
  function renderQuiz() {
    var el = body('apkQuiz'); if (!Q) { el.innerHTML = '<div class="axEmpty">Mashq tanlanmagan.</div><button type="button" class="ekGold" onclick="openSection(\'apkEsse\')">Esse bo‘limiga</button>'; return; }
    var n = Q.items.length;
    if (Q.i >= n) {
      var pct = Math.round(Q.ok / n * 100); SND.stop(); setTimeout(function () { SND.fx(pct >= 50 ? 'done' : 'sad'); }, 150);
      el.innerHTML = '<div class="ekRes"><div class="ekRing" style="--p:' + pct + '"><b>' + Q.ok + '/' + n + '</b></div><h2>' + (pct >= 80 ? 'Ajoyib! 🎉' : pct >= 50 ? 'Yaxshi, davom eting 💪' : 'Mavzuni yana bir o‘qib chiqing 📖') + '</h2><p>' + esc(Q.title) + ' · ' + pct + '% to‘g‘ri</p>' +
        '<button type="button" class="ekGold" id="qAg">Yana mashq qilish</button>' + (Q.no ? '<button type="button" class="ekGhost" id="qWr">📓 Xatolarim ustida ishlash</button>' : '') + '<button type="button" class="ekGhost" id="qBk">Esse bo‘limiga</button></div>';
      $('qAg').onclick = function () { startQuiz({ tags: Q.tags, title: Q.title, wrong: Q.wrongRun }); };
      if ($('qWr')) $('qWr').onclick = function () { startQuiz({ wrong: true, title: 'Xatolarim' }); };
      $('qBk').onclick = function () { openSection('apkEsse'); };
      return;
    }
    var m = Q.items[Q.i]; Q.ans = false; SND.music(true);
    var h = '<div class="ekQh"><div class="ekPb"><i style="width:' + Math.round(Q.i / n * 100) + '%"></i></div><b>' + (Q.i + 1) + '/' + n + '</b>' + sndBtns() + '</div><div class="ekQc">';
    if (m.ty === 'mcq') {
      h += '<div class="ekQt">' + esc(m.q) + '</div>' + (m.ctx ? '<div class="ekQuote">' + fmt(m.ctx) + '</div>' : '') +
        '<div class="ekOpts">' + m.o.map(function (x, i) { return '<button type="button" class="ekOpt" data-i="' + i + '"><i></i><span>' + fmt(x) + '</span></button>'; }).join('') + '</div>';
    } else if (m.ty === 'swipe') {
      var yes = m.tag === 'nol' ? '⛔ Ha, 0 ball' : '✓ Dalil', no = m.tag === 'nol' ? '✓ Yo‘q' : '✕ Dalil emas';
      h += '<div class="ekQt">' + esc(m.q) + '</div><div class="ekSw" id="ekSw">' + fmt(m.t) + '</div><div class="ekYn"><button type="button" class="n" data-v="0">' + no + '</button><button type="button" class="y" data-v="1">' + yes + '</button></div>';
    } else {
      var idx = shuffle(m.items.map(function (_, i) { return i; }));
      Q.ord = { idx: idx, pick: [] };
      h += '<div class="ekQt">' + esc(m.q) + '</div><p class="ekHint">Gaplarni to‘g‘ri tartibda ketma-ket bosing. Xato bosilsa, qayta bosib bekor qiling.</p><div class="ekOrd" id="ekOrd">' + idx.map(function (k) { return '<button type="button" class="ekOi" data-k="' + k + '"><i></i><span>' + fmt(m.items[k][1]) + '</span></button>'; }).join('') + '</div><button type="button" class="ekGold" id="ekChk" disabled>Tekshirish</button>';
    }
    h += '<div class="ekFb" id="ekFb"></div><button type="button" class="ekGold hid" id="ekNx">' + (Q.i === n - 1 ? 'Natijani ko‘rish' : 'Keyingi →') + '</button></div>';
    el.innerHTML = h;
    function finish(good, expl) {
      if (Q.ans) return; Q.ans = true; if (good) Q.ok++; else Q.no++; rec(m.tag, good, m.id); SND.fx(good ? 'ok' : 'no');
      var fb = $('ekFb'); fb.className = 'ekFb ' + (good ? 'g' : 'b'); fb.innerHTML = '<b>' + (good ? 'To‘g‘ri! ✓' : 'Xato ✗') + '</b>' + (expl ? '<span>' + fmt(expl) + '</span>' : '') + (m.src && m.src !== 'Sinonimlar' ? '<small>Manba: ' + esc(m.src) + '</small>' : '');
      var nx = $('ekNx'); nx.classList.remove('hid'); nx.onclick = function () { Q.i++; renderQuiz(); try { window.scrollTo(0, 0); document.querySelector('.app').scrollTop = 0; } catch (e) {} };
      nx.scrollIntoView && setTimeout(function () { nx.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 60);
    }
    el.onclick = function (e) {
      var o = e.target.closest('.ekOpt'); if (o && m.ty === 'mcq' && !Q.ans) {
        var i = +o.getAttribute('data-i'); [].forEach.call(el.querySelectorAll('.ekOpt'), function (b, k) { b.classList.add('lock'); if (k === m.a) b.classList.add('ok'); else if (k === i) b.classList.add('no'); });
        finish(i === m.a, m.e); return;
      }
      var y = e.target.closest('.ekYn button'); if (y && !Q.ans) { var v = y.getAttribute('data-v') === '1'; $('ekSw').classList.add(v === m.a ? 'ok' : 'no'); finish(v === m.a, (m.a ? (m.tag === 'nol' ? 'Ha. ' : 'Dalil. ') : (m.tag === 'nol' ? 'Yo‘q. ' : 'Dalil emas. ')) + m.e); return; }
      var oi = e.target.closest('.ekOi'); if (oi && m.ty === 'order' && !Q.ans) {
        var k = +oi.getAttribute('data-k'), p = Q.ord.pick, at = p.indexOf(k);
        if (at >= 0) p.splice(at, 1); else p.push(k);
        [].forEach.call(el.querySelectorAll('.ekOi'), function (b) { var kk = +b.getAttribute('data-k'), a = p.indexOf(kk); b.classList.toggle('sel', a >= 0); b.querySelector('i').textContent = a >= 0 ? (a + 1) : ''; });
        $('ekChk').disabled = p.length !== m.items.length; return;
      }
      if (e.target.closest('#ekChk') && !Q.ans) {
        var p2 = Q.ord.pick, good = p2.every(function (k, i) { return k === i; });
        [].forEach.call(el.querySelectorAll('.ekOi'), function (b) { var kk = +b.getAttribute('data-k'); b.classList.add('lock'); b.classList.add(Q.ord.pick.indexOf(kk) === kk ? 'ok' : 'no'); b.querySelector('i').textContent = Q.ord.pick.indexOf(kk) + 1; var lb = document.createElement('small'); lb.textContent = m.items[kk][0]; b.querySelector('span').appendChild(lb); });
        $('ekChk').style.display = 'none';
        finish(good, good ? m.e : 'To‘g‘ri tartib: ' + m.items.map(function (x) { return x[0]; }).join(' → '));
      }
    };
  }

  /* ---------- amaliy ishlar ---------- */
  var WS = { kind: 'intro', list: null, i: 0 };
  var WT = {
    intro: { task: 'Mavzuni sinonim va olmoshlarni almashtirib, 2–3 jumlali kirish yozing. Mavzuni aynan ko‘chirmang, ikki qarashni ham tanishtiring va ikkalasiga ham og‘ib ketmaydigan umumiy gap qo‘shing.', ph: 'Kirishni shu yerga yozing…', min: 25,
      hint: [['1-qarash olmoshi', 'ayrimlar, ba’zilar, jamiyatimizning ayrim vakillari'], ['2-qarash olmoshi', 'boshqalar, qolganlar, boshqa toifa vakillari'], ['Kesim', 'deb hisoblamoq, ma’qul ko‘rmoq, manfaatli deb bilmoq, to‘g‘ri ekanligini aytmoq']],
      chk: ['Mavzuni aynan ko‘chirmadim (ayrim so‘zlarni sinonim bilan almashtirdim)', 'Olmosh va kesimlarni almashtirdim', 'Ikki qarash ham tanishtirilgan', '“Menimcha”, “Sizningcha”, so‘roq gap yo‘q', 'Hajmi 2–3 jumla'], ref: ['d1', 4] },
    reason: { task: 'Mavzu bo‘yicha 1-qarash tarafdorlari nega shu qarashni tanlagan? 8 yo‘nalishdan kamida 2 tasini tanlab, har biri uchun bitta aniq sabab yozing.', ph: 'Sabablarni shu yerga yozing (har bir yo‘nalishdan bittadan)…', min: 20,
      hint: [['SOG‘LIQ', 'Jismoniy yoki ruhiy holatga ta’siri qanday?'], ['NATIJADA', 'Uzoq muddatda qanday natijaga olib keladi?'], ['BILIM', 'Bilim va ko‘nikmalarga qanday ta’sir qiladi?'], ['KELAJAK', 'Kelajakda nimaga olib keladi?'], ['MABLAG‘', 'Xarajatni kamaytiradimi yoki oshiradimi?'], ['IMKONIYAT', 'Imkoniyat yaratadimi yoki cheklaydimi?'], ['VAQT', 'Vaqtni tejaydimi yoki behuda sarflaydimi?'], ['JAMIYAT', 'Odamlar munosabatiga qanday ta’sir qiladi?']],
      chk: ['Sabab “tarafdor nega shu qarashni tanlagan?” savoliga javob beradi', 'Sabab yuzaki emas, aniq', 'Mavzuning kalit so‘zi qatnashdi', 'Kamida 2 xil yo‘nalishdan foydalandim'], ref: ['d3', 0] },
    proof: { task: 'Mavzudagi 1-qarashga BAJARUVCHI + QARASH = NATIJA formulasi bilan dalil yozing, so‘ng “Bu shuni ko‘rsatadiki…” bilan izoh qo‘shing. Yaqinlaringizni misol qilmang.', ph: 'Dalil va izohni shu yerga yozing…', min: 25,
      hint: [['Formula', 'BAJARUVCHI + QARASH = NATIJA'], ['Namuna', 'Xitoyda onlayn ta’lim (qarash) rivojlangani uchun ta’lim tizimida yetakchi o‘rinlarda turadi (natija).'], ['Izoh', 'Bu shuni ko‘rsatadiki, …']],
      chk: ['Yaqin qarindosh/do‘stlarni yozmadim', 'Dalil natijaga qaratilgan', 'Ishonarsiz raqam yoki mutlaq da’vo yo‘q', 'Izoh (“Bu shuni ko‘rsatadiki…”) bor'], ref: ['d3', 2] },
    para: { task: 'Mavzudagi 1-qarash uchun asosiy qism xatboshisini yozing: umumiy gap → boshlovchi so‘z → sabab → sababni mustahkamlash → dalil.', ph: 'Xatboshini shu yerga yozing (3–4 gap)…', min: 40,
      hint: [['1', 'Umumiy gap: qarash tarafdorlarining asoslari bor'], ['2', 'Boshlovchi: Birinchidan, / Avvalo, / Chunki'], ['3', 'Sabab'], ['4', 'Sababni mustahkamlash'], ['5', 'Dalil: Masalan, …']],
      chk: ['Umumiy gap bilan boshladim', 'Boshlovchi so‘z bor', 'Sabab aniq', 'Mustahkamlash gapi bor', 'Dalil natijaga qaratilgan', '3–4 gap, ortiqcha gap yo‘q'], ref: ['d2', 1] },
    concl: { task: 'Xulosa yozing: ikki qarashdan birini yoqlang va kirishdagi savolga javob bering. Yangi dalil yoki raqam kiritmang.', ph: 'Xulosani shu yerga yozing…', min: 15,
      hint: [['Talab', 'Xulosa bir tomonni yoqlashi shart'], ['Kirish', 'Kirishdagi savolga xulosa javob bo‘lsin']],
      chk: ['Bir tomonni aniq yoqladim', 'Kirishdagi savolga javob bor', 'Yangi dalil/raqam kiritmadim', 'Savol bilan tugatmadim'], ref: ['d1', 7] }
  };
  function renderWork() {
    var el = body('apkWork'); el.innerHTML = '<div class="axEmpty">⏳ Yuklanmoqda…</div>';
    loadEx().then(function (ex) {
      var s = st(); if (!WS.list) { WS.list = ex.write.filter(function (w) { return w.kind === WS.kind; }); WS.i = Math.max(0, WS.list.findIndex(function (w) { return !(s.wd || {})[w.id]; })); }
      var w = WS.list[WS.i], T = WT[WS.kind], dr = (JSON.parse(localStorage.getItem('ms_ekd') || '{}'))[w.id] || '';
      var h = '<div class="ekQh"><div class="ekPb"><i style="width:' + Math.round((WS.i + 1) / WS.list.length * 100) + '%"></i></div><b>' + (WS.i + 1) + '/' + WS.list.length + '</b></div>' +
        '<div class="ekKick">' + esc(WK[WS.kind][0]).toUpperCase() + '</div><div class="ekQuote">' + fmt(w.topic) + '</div><div class="ekTask">' + fmt(T.task) + '</div>' +
        '<div class="ekHints"><b>Yordam</b>' + T.hint.map(function (x) { return '<div><span>' + esc(x[0]) + '</span>' + esc(x[1]) + '</div>'; }).join('') + '</div>' +
        '<textarea id="wkT" rows="7" placeholder="' + esc(T.ph) + '">' + esc(dr) + '</textarea><div class="ekWc" id="wkC"></div>' +
        '<div class="ekHints"><b>O‘zingizni tekshiring</b></div><div class="ekChk">' + T.chk.map(function (x) { return '<label><input type="checkbox"><i></i><span>' + fmt(x) + '</span></label>'; }).join('') + '</div>' +
        (w.model ? '<button type="button" class="ekGhost" id="wkM">👁 Namunani ko‘rish</button><div class="ekEx hid" id="wkMb"><span>Darsdagi namuna</span>' + fmt(w.model) + '</div>' : '<button type="button" class="ekGhost" id="wkR">📖 Qoidani qayta o‘qish</button>') +
        '<button type="button" class="ekGold" id="wkD">Bajardim ✓</button><div class="ekNav"><button type="button" id="wkP"' + (WS.i === 0 ? ' disabled' : '') + '>‹ Oldingi</button><button type="button" id="wkN"' + (WS.i >= WS.list.length - 1 ? ' disabled' : '') + '>Keyingi ›</button></div>' +
        '<button type="button" class="ekLink" id="wkE">✍️ Shu mavzuda to‘liq esse yozib, AI bilan tekshirish</button>';
      el.innerHTML = h;
      var ta = $('wkT');
      function wc() { var n = (ta.value.trim().match(/\S+/g) || []).length; $('wkC').textContent = n + ' so‘z' + (n < T.min ? ' (kamida ~' + T.min + ' so‘z yozing)' : ' ✓'); $('wkC').className = 'ekWc' + (n >= T.min ? ' ok' : ''); }
      ta.oninput = function () { wc(); try { var d = JSON.parse(localStorage.getItem('ms_ekd') || '{}'); d[w.id] = ta.value; var ks = Object.keys(d); if (ks.length > 60) delete d[ks[0]]; localStorage.setItem('ms_ekd', JSON.stringify(d)); } catch (e) {} }; wc();
      el.onclick = function (e) {
        if (e.target.closest('#wkM')) { $('wkMb').classList.toggle('hid'); return; }
        if (e.target.closest('#wkR')) { openRead(T.ref[0], T.ref[1]); return; }
        if (e.target.closest('#wkD')) { if ((ta.value.trim().match(/\S+/g) || []).length < 5) { say('Avval javobingizni yozing.'); return; } var s2 = st(); s2.wd = s2.wd || {}; s2.wd[w.id] = 1; s2.wdd = s2.wdd || {}; s2.wdd[today()] = (s2.wdd[today()] || 0) + 1; s2.days[today()] = (s2.days[today()] || 0) + 1; save(s2); say('Bajarildi! 👏'); if (WS.i < WS.list.length - 1) { WS.i++; renderWork(); try { window.scrollTo(0, 0); document.querySelector('.app').scrollTop = 0; } catch (x) {} } else { openSection('apkEsse'); } return; }
        if (e.target.closest('#wkP')) { WS.i--; renderWork(); return; }
        if (e.target.closest('#wkN')) { WS.i++; renderWork(); return; }
        if (e.target.closest('#wkE')) { try { U.essayWithTopic(w.topic); } catch (x) { openSection('apkEssay'); } }
      };
    }).catch(function () { fail(el); });
  }

  /* ---------- imtihon oldi: 1 daqiqalik usul ---------- */
  var PT = null;
  var PSTEPS = [[10, 'Mavzuning asosiy muammosini aniqlang'], [10, 'O‘z pozitsiyangizni tanlang'], [15, 'Birinchi sabab va unga mos hayotiy misolni toping'], [15, 'Ikkinchi sabab va boshqa turdagi dalilni toping'], [10, 'Ikkala dalil fikringizni qanday isbotlashini aniqlang']];
  function renderPre() {
    var el = body('apkPre'); if (PT && PT.iv) { clearInterval(PT.iv); }
    loadEx().then(function (ex) {
      var topic = ex.write[Math.floor(Math.random() * ex.write.length)].topic; PT = { topic: topic, t: 0, run: false, iv: 0 };
      el.innerHTML = '<div class="ekPreC"><small>1 DAQIQALIK USUL</small><div class="ekClock" id="pCl">01:00</div><p class="ekPreT">' + fmt(topic) + '</p><button type="button" class="ekGold" id="pGo">▶ Boshlash</button><button type="button" class="ekGhost" id="pNew">🔄 Boshqa mavzu</button></div>' +
        '<div class="ekPSteps" id="pSt">' + PSTEPS.map(function (x, i) { return '<div data-i="' + i + '"><i>' + (i + 1) + '</i><span><b>' + x[0] + ' soniya</b>' + esc(x[1]) + '</span></div>'; }).join('') + '</div>' +
        '<h3 class="ekSh">0 ball xavfi — yozishdan oldin</h3><div class="ekChk">' + ['Mavzudan chetlashmayman (kalit so‘zni topdim)', 'Kamida 100 so‘z yozaman', 'Faqat kirish emas: kirish + asosiy qism + xulosa', 'Lotin yozuvida yozaman', 'Hech narsani ko‘chirmayman'].map(function (x) { return '<label><input type="checkbox"><i></i><span>' + esc(x) + '</span></label>'; }).join('') + '</div>' +
        '<button type="button" class="ekLink" id="pEs">✍️ Shu mavzuda esse yozish</button>';
      el.onclick = function (e) {
        if (e.target.closest('#pNew')) { renderPre(); return; }
        if (e.target.closest('#pEs')) { try { U.essayWithTopic(PT.topic); } catch (x) { openSection('apkEssay'); } return; }
        if (e.target.closest('#pGo')) {
          if (PT.run) return; PT.run = true; PT.t = 0; var go = $('pGo'); go.textContent = 'Ketmoqda…'; go.disabled = true;
          PT.iv = setInterval(function () {
            PT.t++; var left = 60 - PT.t; if (left <= 5 && left > 0) SND.fx('tick'); if (!$('pCl')) { clearInterval(PT.iv); return; }
            $('pCl').textContent = '00:' + ('0' + Math.max(0, left)).slice(-2); var acc = 0, cur = PSTEPS.length;
            for (var i = 0; i < PSTEPS.length; i++) { acc += PSTEPS[i][0]; if (PT.t <= acc) { cur = i; break; } }
            [].forEach.call($('pSt').children, function (d, i) { d.className = i < cur ? 'done' : i === cur ? 'cur' : ''; });
            if (PT.t >= 60) { SND.fx('end'); clearInterval(PT.iv); PT.run = false; $('pCl').textContent = 'Tayyor ✓'; go.disabled = false; go.textContent = '↻ Qayta'; var s = st(); s.days[today()] = (s.days[today()] || 0) + 1; save(s); }
          }, 1000);
        }
      };
    });
  }

  /* ---------- ro'yxatdan o'tkazish ---------- */
  [['apkLib', '📚 Esse kutubxonasi', function () { renderLib(body('apkLib')); }], ['apkBook', 'Kitob', renderBook], ['apkRead', 'O‘qish', renderRead], ['apkPrac', '🎯 Esse mashqlari', renderPracPage], ['apkQuiz', 'Mashq', renderQuiz], ['apkWork', 'Amaliy ish', renderWork], ['apkPre', 'Imtihon oldi', renderPre]].forEach(function (p) { mkPage(p[0], p[1]); U.pages[p[0]] = p[2]; });
  /* sahifa yopilganda o'qish tinglovchilarini tozalash */
  var _os = window.openSection;

  /* ---- v171: Bugun / O'rganish / Yozish ---- */
  function dkey(off) { return new Date(Date.now() + 5 * 3600 * 1000 - off * 86400000).toISOString().slice(0, 10); }
  function actv(s, k) { return (s.days[k] || 0) > 0 || ((s.rdd || {})[k] || 0) > 0 || ((s.wdd || {})[k] || 0) > 0; }
  function streakOf(s) { var n = 0, i = actv(s, dkey(0)) ? 0 : 1; while (i < 400 && actv(s, dkey(i))) { n++; i++; } return n; }
  function nextChap(s) {
    var find = function (b, from) { var d = s.done[b.id] || []; for (var i = from; i < b.ch.length; i++) if (d.indexOf(i) < 0) return i; return -1; };
    var b = (s.last && bookMeta(s.last.b)) || LIB[0], c = find(b, s.last ? s.last.c : 0);
    if (c < 0) c = find(b, 0);
    if (c >= 0) return { b: b.id, c: c };
    for (var k = 0; k < LIB.length; k++) { c = find(LIB[k], 0); if (c >= 0) return { b: LIB[k].id, c: c }; }
    return null;
  }
  function weakOf(s) {
    var names = {}; TYPES.forEach(function (t) { names[t[0]] = t[1]; });
    return Object.keys(s.stat || {}).map(function (k) { var a = s.stat[k], n = a[0] + a[1]; return { k: k, n: n, p: n ? Math.round(a[0] / n * 100) : 0 }; })
      .filter(function (x) { return x.n >= 5 && names[x.k]; }).sort(function (a, b) { return a.p - b.p; }).slice(0, 2).map(function (x) { x.t = names[x.k]; return x; });
  }
  function renderToday(el) {
    el.innerHTML = '<div class="axEmpty">⏳ Yuklanmoqda…</div>';
    loadLib().then(function () {
      var s = st(), T = today(), nc = nextChap(s), nb = nc && bookMeta(nc.b), q = Math.min(8, s.days[T] || 0);
      var st1 = !nc || ((s.rdd || {})[T] || 0) >= 1, st2 = (s.days[T] || 0) >= 8, st3 = ((s.wdd || {})[T] || 0) >= 1, dn = (st1 ? 1 : 0) + (st2 ? 1 : 0) + (st3 ? 1 : 0);
      var sk = streakOf(s), dow = (new Date(Date.now() + 5 * 3600 * 1000).getUTCDay() + 6) % 7, WD = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'];
      var go = !st1 ? '1' : !st2 ? '2' : !st3 ? '3' : '0';
      var cta = { '1': 'Bobni o‘qish →', '2': 'Mashqni boshlash →', '3': 'Topshiriqni boshlash →', '0': '🎉 Qo‘shimcha mashq →' }[go];
      var h = '<div class="tdTop"><div><b>' + (dn === 3 ? 'Bugungi reja bajarildi' : 'Bugungi reja') + '</b><span>' + (dn === 3 ? 'Ajoyib! Xohlasangiz yana mashq qiling' : 'Bugun esse uchun ~12 daqiqa yetadi') + '</span></div><i class="tdSk"><svg width="14" height="16" viewBox="0 0 14 16"><path d="M7 0C8 4 12 5 12 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3C6 7 5 4 7 0z" fill="#f08a00"/></svg>' + sk + ' kun</i></div>' +
        '<div class="tdGoal"><div class="tdG"><div class="tdRing" style="--p:' + Math.round(dn / 3 * 360) + 'deg"><i>' + dn + '/3</i></div><div><b>Kunlik maqsad</b><span>' + (dn === 3 ? 'Maqsad bajarildi' : 'Yana ' + (3 - dn) + ' qadam qoldi') + '</span></div></div>' +
        '<div class="tdSt' + (st1 ? ' d' : '') + '"><u>' + (st1 ? '✓' : '') + '</u><span>' + (nc ? '1 bob o‘qing: ' + esc(nb.t) + ' · ' + (nc.c + 1) + '-bob' : 'Hamma bob o‘qilgan, takrorlang') + '</span><small>~3 daq</small></div>' +
        '<div class="tdSt' + (st2 ? ' d' : '') + '"><u>' + (st2 ? '✓' : '') + '</u><span>8 ta mashq savoli</span><small>' + q + '/8</small></div>' +
        '<div class="tdSt' + (st3 ? ' d' : '') + '"><u>' + (st3 ? '✓' : '') + '</u><span>1 ta amaliy topshiriq</span><small>~5 daq</small></div>' +
        '<button type="button" class="tdBtn" data-go="' + go + '">' + cta + '</button></div>';
      h += '<div class="tdCard"><b>Hafta</b><div class="tdWk">' + WD.map(function (d, i) { var k = dkey(dow - i); return '<div class="' + (actv(s, k) ? 'f' : '') + (i === dow ? ' t' : '') + '">' + d + '<i></i></div>'; }).join('') + '</div></div>';
      var wk = weakOf(s);
      h += '<div class="tdCard"><div class="tdH"><b>Zaif joylarim</b><button type="button" class="tdMini" data-pr="1">Mashq markazi →</button></div>' + (wk.length ? wk.map(function (x) { return '<button type="button" class="tdWr" data-weak="' + x.k + '"><span>' + esc(x.t) + '</span><div class="tdBar' + (x.p < 60 ? ' r' : '') + '"><i style="width:' + x.p + '%"></i></div><em>' + x.p + '%</em></button>'; }).join('') : '<div class="tdHint">Mashq qilganingizdan keyin zaif mavzularingiz shu yerda chiqadi.</div>') + '</div>';
      el.innerHTML = h;
      el.onclick = function (e) {
        var g = e.target.closest('[data-go]');
        if (g) { var v = g.getAttribute('data-go'); if (v === '1' && nc) openRead(nc.b, nc.c); else if (v === '3') { WS = { kind: 'intro', list: null, i: 0 }; openSection('apkWork'); } else startQuiz({}); return; }
        var w = e.target.closest('[data-weak]'); if (w) { startQuiz({ tags: [w.getAttribute('data-weak')], title: 'Zaif joylarim' }); return; }
        if (e.target.closest('[data-pr]')) openSection('apkPrac');
      };
    }).catch(function () { fail(el); });
  }
  U.eToday = renderToday;
  function renderLearn(el) {
    var tl = [['Kirishni yoza olmayman', '1-dars · Kirish qismi', '#dbe6ff', 'r:d1:3'], ['Dalil topolmayman', 'Dalil topish usullari', '#d5f3e8', 'b:dalil'], ['Imlo xatolarim ko‘p', '4-dars · Imlo xatolari', '#ffe1dc', 'r:d4:5'], ['So‘z boyligim kam', 'Sinonimlar · 8 soha', '#ece3ff', 'b:syn']];
    el.innerHTML = '<h3 class="ekSh" style="margin-top:2px">Menga nima kerak?</h3><div class="ndGrid">' + tl.map(function (t) { var q = t[3].split(':'), lk = q[0] === 'r' ? chLocked(q[1], +q[2]) : esLocked(q[1]); return '<button type="button" data-nd="' + t[3] + '" data-lk="' + (lk ? 1 : 0) + '">' + (lk ? '<em class="ndLk">🔒</em>' : '<em class="ndLk fr">BEPUL</em>') + '<i style="background:' + t[2] + '"></i><b>' + t[0] + '</b><small>' + t[1] + '</small></button>'; }).join('') + '</div>' +
      '<button type="button" class="ekPre" id="ndPr"><i>🎯</i><span><b>Mashq markazi</b><small>7 tur mashq, xatolarim, imtihon oldi</small></span><u>›</u></button><div id="ekLibW"></div><h3 class="ekSh">Namunalar</h3><div id="ekSmW"></div>';
    el.querySelector('.ndGrid').onclick = function (e) { var b = e.target.closest('[data-nd]'); if (!b) return; var p = b.getAttribute('data-nd').split(':'); if (b.getAttribute('data-lk') === '1') return esPay(); if (p[0] === 'r') openRead(p[1], +p[2]); else openBook(p[1]); };
    $('ndPr').onclick = function () { openSection('apkPrac'); };
    renderLib($('ekLibW')); if (U.eSamples) U.eSamples($('ekSmW'));
  }
  U.eLearn = renderLearn;
  var TOFF = 0, WV = 'main';
  function renderWrite(el) {
    el.innerHTML = '<div class="axEmpty">⏳ Yuklanmoqda…</div>';
    loadEx().then(function (ex) {
      var tops = []; ex.write.forEach(function (w) { if (tops.indexOf(w.topic) < 0) tops.push(w.topic); });
      var h0 = 0, T = today(); for (var i = 0; i < T.length; i++) h0 = (h0 * 31 + T.charCodeAt(i)) % 100003;
      var s = st(), WKK = ['intro', 'reason', 'proof', 'para', 'concl'];
      var tp = tops[(h0 + TOFF) % tops.length];
      var lk = !!(window.APKU && APKU.locked && APKU.locked());
      if (WV === 'rules') {
        el.innerHTML = '<button type="button" class="eBack" id="wvB">‹ Yozish</button><div class="wvHead"><i>🧱</i><div><b>Qoida asosida yozishni o‘rganing</b><small>Esse qismlarini bosqichma-bosqich mashq qiling</small></div></div><div class="wrList">' + WKK.map(function (k) { var w = WK[k], n = ex.write.filter(function (x) { return x.kind === k; }).length, d = ex.write.filter(function (x) { return x.kind === k && (s.wd || {})[x.id]; }).length; return '<button type="button" data-k="' + k + '"><i>' + w[2] + '</i><span><b>' + w[0] + '</b><small>' + esc(w[1]) + '</small></span><em>' + d + '/' + n + '</em></button>'; }).join('') + '</div>';
        $('wvB').onclick = function () { WV = 'main'; renderWrite(el); };
        el.querySelector('.wrList').onclick = function (e) { var b = e.target.closest('[data-k]'); if (!b) return; WS = { kind: b.getAttribute('data-k'), list: null, i: 0 }; openSection('apkWork'); };
        return;
      }
      if (WV === 'topics') {
        el.innerHTML = '<button type="button" class="eBack" id="wvB">‹ Yozish</button><div class="wvHead"><i>🎯</i><div><b>Ehtimoliy esse mavzulari</b><small>Mavzuni tanlang va esse yozing — AI tekshiradi</small></div></div><div id="wvT" class="axEmpty">⏳ Yuklanmoqda…</div>';
        $('wvB').onclick = function () { WV = 'main'; renderWrite(el); };
        jget('esse/topics.json').then(function (d) {
          var it = (d && (d.items || d)) || []; it = it.map(function (x) { return typeof x === 'string' ? { t: x } : x; }).filter(function (x) { return x && x.t; });
          var w = $('wvT'); if (!w) return;
          if (!it.length) { w.innerHTML = '<div style="font-size:42px">🎯</div><b>Tez orada</b><br><small>Ehtimoliy esse mavzulari tez orada shu yerda paydo bo‘ladi.</small>'; return; }
          w.className = 'wvTopics'; w.innerHTML = it.map(function (x, i) { return '<button type="button" data-i="' + i + '"><em>' + (i + 1) + '</em><span>' + esc(x.t) + '</span><u>Yozish ›</u></button>'; }).join('');
          w.onclick = function (ev) { var b = ev.target.closest('[data-i]'); if (!b) return; var t = it[+b.getAttribute('data-i')].t; try { U.essayWithTopic(t); } catch (er) { openSection('apkEssay'); } };
        }).catch(function () { var w = $('wvT'); if (w) w.innerHTML = '<b>Tez orada</b><br><small>Mavzular tez orada qo‘shiladi.</small>'; });
        return;
      }
      el.innerHTML = '<div class="wrTopic"><small>BUGUNGI MAVZU</small><p id="wrT">' + esc(tp) + '</p><div class="wrRow"><button type="button" class="a" id="wrGo">Shu mavzuda yozish</button><button type="button" id="wrNx">Boshqa mavzu ↻</button></div></div>' +
        '<div id="ewChk"></div><div class="wvCards"><button type="button" data-v="rules" class="' + (lk ? 'lkC' : '') + '"><i>🧱</i><b>' + (lk ? '🔒 ' : '') + 'Qoida asosida yozishni o‘rganing</b><small>Kirish, sabab, dalil, xatboshi, xulosa</small></button><button type="button" data-v="topics"><i>🎯</i><b>Ehtimoliy esse mavzulari</b><small>Mavzuni tanlang — esse yozing</small></button></div>';
      $('wrGo').onclick = function () { try { U.essayWithTopic(tp); } catch (e) { openSection('apkEssay'); } };
      $('wrNx').onclick = function () { TOFF++; renderWrite(el); };
      el.querySelector('.wvCards').onclick = function (e) { var b = e.target.closest('[data-v]'); if (!b) return; var v = b.getAttribute('data-v'); if (v === 'rules' && lk) { try { say('🔒 Bu bo‘lim Premium obunachilar uchun.'); } catch (x) {} if (APKU.paywall) APKU.paywall('sec', 'essewin'); return; } WV = v; renderWrite(el); };
      if (U.eCheck) U.eCheck($('ewChk'));
    }).catch(function () { fail(el); });
  }
  U.eWrite = renderWrite;

  window.openSection = function (id) { if (id !== 'apkQuiz') SND.stop(); var r = $('ekRd'); if (r && r.__off && id !== 'apkRead') { try { r.__off(); } catch (e) {} } if (PT && PT.iv && id !== 'apkPre') { clearInterval(PT.iv); PT.run = false; } return _os.apply(this, arguments); };
})();
