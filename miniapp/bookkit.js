/* v172 — «Badiiy asarlar»: qulay o‘qish moduli. FAQAT ilova (APK/veb-ilova) rejimida ishlaydi; Telegram Mini App o‘zgarmaydi.
   1) Asar sahifasi: muqova, Ma‘lumotlar / Testlar / PDF tugmalari, konspekt sahifalari (surib o‘qiladigan, kattalashtiriladigan ko‘rgich).
   2) «Ma‘lumotlar» — butun matn bir sahifada: qahramonlar kartalari, voqealar chizig‘i, muhim manbalar; yuqorida bo‘lim tugmalari,
      shrift/fon sozlamasi, tinglash (🔊), qolgan joyni eslab qolish.
   app.js dagi renderBookHome / openBookInfo funksiyalari ustiga yoziladi (asl funksiyalar boshqa bo‘limlar va Telegram uchun saqlanadi). */
(function () {
  'use strict';
  if (!document.documentElement.classList.contains('apkmode')) return;
  var $ = function (i) { return document.getElementById(i); };
  var KEY = 'ms_bk';
  function ld() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function sv(o) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function E(s) { return window.escapeHtml ? window.escapeHtml(s == null ? '' : String(s)) : String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function say(m) { try { if (window.notify) window.notify(m); else alert(m); } catch (e) {} }
  function gBP() { return typeof BP !== 'undefined' ? BP : null; }
  function gN() { return typeof BPn !== 'undefined' ? BPn : 0; }
  function gSEC() { return typeof BK_SEC !== 'undefined' ? BK_SEC : 'asar'; }
  var FS = [16, 18, 20, 22], BGS = ['paper', 'white', 'mint', 'night'];

  /* ---------------- matnni chiroyli ko‘rinishga keltirish ---------------- */
  var COL = ['#0f2e8d', '#b57a00', '#1f9d57', '#a63bb5', '#d83a2a', '#0b8bb5', '#6a4bd8', '#c2570c'];
  function inl(s) {
    var h = typeof window.bpRich === 'function' ? window.bpRich(s) : E(s);
    return h.replace(/«([^»<]{2,220})»/g, '<q>«$1»</q>');
  }
  function splitLabel(t) {
    var m = /^(.{2,70}?)\s[—–-]\s(.+)$/.exec(t) || /^([^:.]{2,60}):\s+(.+)$/.exec(t);
    return m ? { l: m[1].trim(), r: m[2].trim() } : null;
  }
  function fmt(key, txt) {
    var L = String(txt || '').replace(/\r/g, '').split('\n'), out = [], hint = '', first = true, mode = '', n = 0, hi = 0;
    function open(m, cls) { if (mode !== m) { if (mode) out.push('</div>'); out.push('<div class="' + cls + '">'); mode = m; } }
    function close() { if (mode) { out.push('</div>'); mode = ''; } }
    L.forEach(function (raw) {
      var t = raw.trim(); if (!t) return;
      var isB = /^[•·▪●*]\s*/.test(t) || /^[-–—]\s+/.test(t);
      if (first) {
        first = false;
        if (!isB && t.length < 100 && (/^[^\p{L}\d]/u.test(t) || t === t.toUpperCase())) { var pm = /\(([^)]{3,80})\)/.exec(t); if (pm) hint = pm[1]; return; }
      }
      n += t.split(/\s+/).length;
      var tx = t.replace(/^[•·▪●*]\s*/, '').replace(/^[-–—]\s+/, '');
      var st = /^(\d{1,2})\s*[-‑–]?\s*(qism|bob|bo‘lim|bo'lim|band)\b\.?:?\s*(.*)$/i.exec(t) || /^([IVXL]{1,6})\s+bob\b\.?:?\s*(.*)$/.exec(t);
      if (st) {
        open('tl', 'bkTl'); var num = st[1], rest = (st.length === 4 ? st[3] : st[2]) || '';
        out.push('<div class="bkSt" data-t="1"><i>' + E(num) + '</i><div>' + inl(rest) + '</div></div>'); return;
      }
      var nm = /^(\d{1,2})[.)]\s+(.*)$/.exec(t);
      if (nm && !isB) { open('tl', 'bkTl'); out.push('<div class="bkSt" data-t="1"><i>' + nm[1] + '</i><div>' + inl(nm[2]) + '</div></div>'); return; }
      if (isB) {
        var sp = splitLabel(tx);
        if (key === 'heroes' && sp) {
          open('hr', 'bkHr'); var c = COL[hi++ % COL.length], ch = (sp.l.replace(/[^\p{L}]/gu, '').charAt(0) || '•').toUpperCase();
          out.push('<div class="bkHc" data-t="1"><i style="background:' + c + '">' + E(ch) + '</i><div><b>' + E(sp.l) + '</b><p>' + inl(sp.r) + '</p></div></div>'); return;
        }
        if (sp && (sp.l.length > 42 || sp.l.split(/\s+/).length > 5)) sp = null;
        if (sp) { open('fc', 'bkFc'); out.push('<div class="bkFi" data-t="1"><b>' + E(sp.l) + '</b><p>' + inl(sp.r) + '</p></div>'); return; }
        open('ls', 'bkLs'); out.push('<div class="bkLi" data-t="1">' + inl(tx) + '</div>'); return;
      }
      close();
      if (t.length <= 60 && /:$/.test(t)) { out.push('<h4 class="bkH4">' + E(t.replace(/:$/, '')) + '</h4>'); return; }
      out.push('<p data-t="1">' + inl(t) + '</p>');
    });
    close();
    return { html: (hint ? '<p class="bkHint">' + E(hint) + '</p>' : '') + out.join(''), words: n };
  }

  /* ---------------- sozlamalar ---------------- */
  function cfg() { var s = ld(); return { fs: s.fs == null ? 1 : s.fs, bg: s.bg || 'paper', sans: !!s.sans, sp: s.sp || 1 }; }
  function applyCfg(el) { var c = cfg(); el.style.setProperty('--bkfs', FS[c.fs] + 'px'); el.setAttribute('data-bg', c.bg); el.classList.toggle('sans', c.sans); }
  function aaSheet() {
    var old = $('bkAa'); if (old) old.remove();
    var c = cfg(), w = document.createElement('div'); w.id = 'bkAa'; w.className = 'bkAa';
    function seg(arr, cur, a) { return '<div class="bkSeg">' + arr.map(function (x, i) { return '<button type="button" data-a="' + a + '" data-i="' + i + '" class="' + (i === cur ? 'on ' : '') + (a === 'bg' ? BGS[i] : '') + '">' + x + '</button>'; }).join('') + '</div>'; }
    w.innerHTML = '<div class="bkAaB"><div class="bkAaR"><span>Shrift o‘lchami</span>' + seg(['A', 'A+', 'A++', 'A+++'], c.fs, 'fs') + '</div>'
      + '<div class="bkAaR"><span>Fon</span>' + seg(['Qog‘oz', 'Oq', 'Yashil', 'Tun'], BGS.indexOf(c.bg), 'bg') + '</div>'
      + '<div class="bkAaR"><span>Shrift turi</span>' + seg(['Kitob (serif)', 'Oddiy'], c.sans ? 1 : 0, 'ft') + '</div>'
      + '<button type="button" class="bkAaX" data-a="x">Tayyor</button></div>';
    w.onclick = function (e) {
      if (e.target === w) { w.remove(); return; }
      var b = e.target.closest('button'); if (!b) return; var a = b.getAttribute('data-a'), i = +b.getAttribute('data-i'), s = ld();
      if (a === 'x') { w.remove(); return; }
      if (a === 'fs') s.fs = i; if (a === 'bg') s.bg = BGS[i]; if (a === 'ft') s.sans = !!i; sv(s);
      var rd = $('bkRd'); if (rd) applyCfg(rd); aaSheet();
    };
    document.body.appendChild(w);
  }

  /* ---------------- tinglash (🔊) ---------------- */
  var TT = { gen: 0, on: false, paused: false, el: null, vo: null };
  function voice() {
    try { var v = speechSynthesis.getVoices() || []; for (var i = 0; i < v.length; i++) if (/^uz/i.test(v[i].lang || '')) return v[i]; } catch (e) {}
    return null;
  }
  function sentences(t) {
    var parts = String(t).replace(/\s+/g, ' ').trim().split(/(?<=[.!?…])\s+/), out = [];
    parts.forEach(function (p) { while (p.length > 200) { var k = p.lastIndexOf(' ', 200); if (k < 60) k = 200; out.push(p.slice(0, k)); p = p.slice(k).trim(); } if (p) out.push(p); });
    return out;
  }
  function ttsStop() {
    TT.gen++; TT.on = false; TT.paused = false; try { speechSynthesis.cancel(); } catch (e) {}
    if (TT.el) { TT.el.classList.remove('bkSpk'); TT.el = null; }
    var b = $('bkLis'); if (b) b.remove();
  }
  function ttsRun(from) {
    var vo = voice();
    if (!vo) { say('Bu qurilmada o‘zbekcha ovoz topilmadi. Telefon sozlamalari → Matndan nutqqa (Google) → O‘zbek tilini yuklang.'); return; }
    var rd = $('bkRd'); if (!rd) return;
    var els = Array.prototype.slice.call(rd.querySelectorAll('[data-t]')), gen = ++TT.gen, i = Math.max(0, els.indexOf(from)), s = cfg();
    TT.on = true; TT.paused = false; TT.sp = s.sp;
    var bar = $('bkLis'); if (!bar) { bar = document.createElement('div'); bar.id = 'bkLis'; bar.className = 'bkLis'; document.body.appendChild(bar); }
    bar.innerHTML = '<button type="button" data-a="prev">⏮</button><button type="button" data-a="play">⏸</button><button type="button" data-a="next">⏭</button><button type="button" data-a="sp">' + TT.sp + '×</button><button type="button" data-a="x">✕</button>';
    var k = 0, q = [];
    function play(idx) {
      if (gen !== TT.gen) return;
      if (idx >= els.length) { ttsStop(); say('Tinglash tugadi ✓'); return; }
      i = idx; if (TT.el) TT.el.classList.remove('bkSpk'); TT.el = els[i]; TT.el.classList.add('bkSpk');
      try { TT.el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
      q = sentences(TT.el.innerText || TT.el.textContent || ''); k = 0; one();
    }
    function one() {
      if (gen !== TT.gen || TT.paused) return;
      if (k >= q.length) { play(i + 1); return; }
      var u = new SpeechSynthesisUtterance(q[k]); u.lang = vo.lang || 'uz-UZ'; u.voice = vo; u.rate = TT.sp; k++;
      u.onend = u.onerror = function () { if (gen === TT.gen && !TT.paused) one(); };
      try { speechSynthesis.speak(u); } catch (e) { ttsStop(); }
    }
    bar.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return; var a = b.getAttribute('data-a');
      if (a === 'x') { ttsStop(); return; }
      if (a === 'play') { if (TT.paused) { TT.paused = false; b.textContent = '⏸'; k = Math.max(0, k - 1); one(); } else { TT.paused = true; b.textContent = '▶'; try { speechSynthesis.cancel(); } catch (x) {} } return; }
      if (a === 'sp') { var Ls = [0.8, 1, 1.25, 1.5]; TT.sp = Ls[(Ls.indexOf(TT.sp) + 1) % Ls.length]; b.textContent = TT.sp + '×'; var st = ld(); st.sp = TT.sp; sv(st); return; }
      if (a === 'prev' || a === 'next') { try { speechSynthesis.cancel(); } catch (x) {} gen = ++TT.gen; TT.paused = false; var pb = bar.querySelector('[data-a=play]'); if (pb) pb.textContent = '⏸'; play(Math.max(0, i + (a === 'next' ? 1 : -1))); }
    };
    play(i);
  }

  /* ---------------- «Ma‘lumotlar» — uzluksiz o‘qish ---------------- */
  var origInfo = window.openBookInfo;
  var SPY = null;
  function infoKit(key) {
    var d = gBP(), box = $('bpBody'); if (!d || !box) return;
    ttsStop();
    var names = d.section_names || [], sec = d.sections || {}, secs = [], total = 0;
    names.forEach(function (x) { if (sec[x.key]) { var f = fmt(x.key, sec[x.key]); total += f.words; secs.push({ k: x.key, n: x.name, ic: x.icon, f: f }); } });
    var n = gN(), mins = Math.max(1, Math.round(total / 170)), s = ld(), pos = (s.pos || {})[n];
    var h = window.bpBack ? window.bpBack('Orqaga', 'renderBookHome(false)') : '<button class="back" onclick="renderBookHome(false)">‹ Orqaga</button>';
    h += '<div class="bkRd" id="bkRd"><div class="bkTop"><h2>' + E(d.title) + '</h2>' + (d.author ? '<p class="bkAu">✍️ ' + E(d.author) + '</p>' : '') + '<div class="bkMeta"><span>⏱ ~' + mins + ' daqiqa</span><span>📚 ' + secs.length + ' bo‘lim</span><span id="bkPc">0%</span></div><div class="bkPb"><i id="bkPi"></i></div></div>';
    if (!secs.length) {
      h += '<div class="bkEmpty">Bu asar bo‘yicha ma‘lumotlar hali kiritilmagan.</div>';
    } else {
      h += '<div class="bkNav" id="bkNav"><div class="bkCh" id="bkCh">' + secs.map(function (x) { return '<button type="button" data-k="' + x.k + '"><b>' + x.ic + '</b>' + E(x.n) + '</button>'; }).join('') + '</div><span class="bkTools"><button type="button" id="bkLs" title="Tinglash">🔊</button><button type="button" id="bkAaB" title="Ko‘rinish">Aa</button></span></div>';
      if (pos && pos.y > 300) h += '<button type="button" class="bkRes" id="bkRes">↩ Oxirgi joydan davom etish</button>';
      secs.forEach(function (x, i) {
        h += '<section class="bkSec" id="bks_' + x.k + '" data-k="' + x.k + '"><div class="bkSh"><i>' + x.ic + '</i><div><small>' + (i + 1) + ' / ' + secs.length + '</small><h3>' + E(x.n) + '</h3></div></div><div class="bkBody">' + x.f.html + '</div><div class="bkDone" data-k="' + x.k + '">✓ Bo‘lim o‘qildi</div></section>';
      });
      var c = d.counts || {}, nq = (c.closed || 0) + (c.open || 0), fl = d.files || [];
      h += '<div class="bkEnd"><b>Asar tahlili tugadi 🎉</b><p>Endi bilimingizni sinab ko‘ring.</p>'
        + (nq || d.is_admin ? '<button type="button" class="bkGo" onclick="openBookTests(false)">📝 Testlarni boshlash' + (nq ? ' (' + nq + ' ta savol)' : '') + '</button>' : '')
        + (fl.length ? '<button type="button" class="bkGh" onclick="sendGazalFile(' + fl[0].id + ')">📄 PDF ni ochish</button>' : '')
        + '<button type="button" class="bkGh" onclick="renderBookHome(false)">‹ Asar sahifasiga qaytish</button></div>';
    }
    h += '</div>' + (d.is_admin ? '<button class="bpGhost" type="button" onclick="editBookInfo()">✏️ Ma‘lumotlarni kiritish / tahrirlash</button>' : '') + (typeof window.pdfBlock === 'function' ? window.pdfBlock() : '');
    box.innerHTML = h;
    var rd = $('bkRd'); applyCfg(rd);
    window.scrollTo(0, 0);
    if (!secs.length) return;
    var nav = $('bkNav');
    function goSec(k) { var el = $('bks_' + k); if (!el) return; var off = (nav ? nav.offsetHeight : 0) + 8; window.scrollTo({ top: el.getBoundingClientRect().top + window.pageYOffset - off, behavior: 'smooth' }); }
    nav.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.id === 'bkAaB') { aaSheet(); return; }
      if (b.id === 'bkLs') { if (TT.on) { ttsStop(); return; } var p = document.elementFromPoint(window.innerWidth / 2, (nav.offsetHeight || 0) + 90), el = p && p.closest ? p.closest('[data-t]') : null; ttsRun(el || rd.querySelector('[data-t]')); return; }
      var k = b.getAttribute('data-k'); if (k) goSec(k);
    };
    var rs = $('bkRes'); if (rs) rs.onclick = function () { window.scrollTo({ top: pos.y, behavior: 'smooth' }); rs.remove(); };
    if (key) setTimeout(function () { goSec(key); }, 60);
    // scroll-spy + progress + eslab qolish
    if (SPY) window.removeEventListener('scroll', SPY);
    var seen = (s.seen || {})[n] || {}, tick = 0;
    SPY = function () {
      if (!$('bkRd')) { window.removeEventListener('scroll', SPY); SPY = null; return; }
      if (tick) return; tick = requestAnimationFrame(function () {
        tick = 0; var r = rd.getBoundingClientRect(), vh = window.innerHeight, tot = Math.max(1, r.height - vh), pc = Math.max(0, Math.min(100, Math.round(-r.top / tot * 100)));
        var pi = $('bkPi'), pt = $('bkPc'); if (pi) pi.style.width = pc + '%'; if (pt) pt.textContent = pc + '%';
        var cur = secs[0].k, line = (nav ? nav.offsetHeight : 0) + 60;
        secs.forEach(function (x) { var el = $('bks_' + x.k); if (!el) return; var b = el.getBoundingClientRect(); if (b.top <= line) cur = x.k; if (b.bottom < vh * 0.9 && b.bottom > 0 && !seen[x.k]) { seen[x.k] = 1; el.classList.add('done'); var st = ld(); st.seen = st.seen || {}; st.seen[n] = seen; sv(st); } });
        Array.prototype.forEach.call(nav.querySelectorAll('button[data-k]'), function (b) { var on = b.getAttribute('data-k') === cur; b.classList.toggle('on', on); if (on && b.scrollIntoView && !b.__v) { try { $('bkCh').scrollTo({ left: b.offsetLeft - 40, behavior: 'smooth' }); } catch (e) {} } });
        var st2 = ld(); st2.pos = st2.pos || {}; st2.pos[n] = { y: Math.round(window.pageYOffset), k: cur }; sv(st2);
      });
    };
    window.addEventListener('scroll', SPY, { passive: true });
    secs.forEach(function (x) { if (seen[x.k]) { var el = $('bks_' + x.k); if (el) el.classList.add('done'); } });
    SPY();
  }
  window.openBookInfo = function (key) {
    var d = gBP();
    if (!d || d.sec === 'esse' || !(d.section_names || []).length) return origInfo.apply(this, arguments);
    infoKit(key);
  };

  /* ---------------- konspekt ko‘rgichi (surib o‘qish, kattalashtirish) ---------------- */
  function viewer(list, i0) {
    var old = $('bkV'); if (old) old.remove();
    var V = document.createElement('div'); V.id = 'bkV'; V.className = 'bkV';
    V.innerHTML = '<div class="bkVt"><button type="button" data-a="x">✕</button><b id="bkVc"></b><button type="button" data-a="inv" title="Tungi rejim">🌙</button></div><div class="bkVs" id="bkVs"><img id="bkVi" alt=""><span class="bkVl" id="bkVl">⏳</span></div><button type="button" class="bkVp" data-a="prev">‹</button><button type="button" class="bkVn" data-a="next">›</button><div class="bkVh" id="bkVh">Suring ‹ › · ikki marta bosing — kattalashtirish</div>';
    document.body.appendChild(V); document.body.style.overflow = 'hidden';
    var img = $('bkVi'), st = $('bkVs'), i = i0 || 0, sc = 1, tx = 0, ty = 0, inv = false, load = 0;
    function ap(tr) { img.style.transition = tr ? 'transform .18s' : 'none'; img.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + sc + ')'; }
    function show(k) {
      i = Math.max(0, Math.min(list.length - 1, k)); sc = 1; tx = 0; ty = 0; ap(); var my = ++load;
      $('bkVc').textContent = (i + 1) + ' / ' + list.length; $('bkVl').style.display = 'block'; img.style.opacity = 0.25;
      var x = list[i];
      window.bookBlob(x.kind, x.id).then(function (u) { if (my !== load) return; img.onload = function () { $('bkVl').style.display = 'none'; img.style.opacity = 1; }; img.src = u; if (!img.complete) return; $('bkVl').style.display = 'none'; img.style.opacity = 1; }).catch(function () { $('bkVl').textContent = '⚠️'; });
      var nx = list[i + 1]; if (nx) window.bookBlob(nx.kind, nx.id).catch(function () {});
      var hh = $('bkVh'); if (hh && i > 0) hh.style.display = 'none';
    }
    function close() { V.remove(); document.body.style.overflow = ''; document.removeEventListener('keydown', kd); var s = ld(); s.vp = s.vp || {}; s.vp[gN()] = i; sv(s); }
    function kd(e) { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') show(i + 1); if (e.key === 'ArrowLeft') show(i - 1); }
    document.addEventListener('keydown', kd);
    V.onclick = function (e) {
      var b = e.target.closest('button'); if (!b) return; var a = b.getAttribute('data-a');
      if (a === 'x') close(); else if (a === 'prev') show(i - 1); else if (a === 'next') show(i + 1);
      else if (a === 'inv') { inv = !inv; img.style.filter = inv ? 'invert(1) hue-rotate(180deg)' : ''; V.classList.toggle('inv', inv); }
    };
    // sensorli boshqaruv
    var t0 = null, d0 = 0, s0 = 1, lastTap = 0, mv = false;
    function dist(a, b) { return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); }
    st.addEventListener('touchstart', function (e) {
      mv = false;
      if (e.touches.length === 2) { d0 = dist(e.touches[0], e.touches[1]); s0 = sc; t0 = null; }
      else if (e.touches.length === 1) { t0 = { x: e.touches[0].clientX, y: e.touches[0].clientY, tx: tx, ty: ty, t: Date.now() }; }
    }, { passive: true });
    st.addEventListener('touchmove', function (e) {
      e.preventDefault(); mv = true;
      if (e.touches.length === 2 && d0) { sc = Math.max(1, Math.min(5, s0 * dist(e.touches[0], e.touches[1]) / d0)); ap(); }
      else if (e.touches.length === 1 && t0) {
        var dx = e.touches[0].clientX - t0.x, dy = e.touches[0].clientY - t0.y;
        if (sc > 1.02) { tx = t0.tx + dx; ty = t0.ty + dy; } else { tx = dx; ty = 0; }
        ap();
      }
    }, { passive: false });
    st.addEventListener('touchend', function (e) {
      if (e.touches.length) return;
      if (d0) { d0 = 0; if (sc < 1.05) { sc = 1; tx = 0; ty = 0; } ap(true); return; }
      if (!t0) return; var dx = tx - t0.tx, now = Date.now();
      if (sc <= 1.02) {
        if (Math.abs(dx) > 70) { show(i + (dx < 0 ? 1 : -1)); t0 = null; return; }
        tx = 0; ty = 0; ap(true);
      }
      if (!mv || Math.abs(dx) < 8) {
        if (now - lastTap < 320) { sc = sc > 1.2 ? 1 : 2.6; if (sc === 1) { tx = 0; ty = 0; } ap(true); lastTap = 0; } else lastTap = now;
      }
      t0 = null;
    });
    st.addEventListener('dblclick', function () { sc = sc > 1.2 ? 1 : 2.6; if (sc === 1) { tx = 0; ty = 0; } ap(true); });
    st.addEventListener('wheel', function (e) { e.preventDefault(); sc = Math.max(1, Math.min(5, sc * (e.deltaY < 0 ? 1.12 : 0.89))); if (sc === 1) { tx = 0; ty = 0; } ap(); }, { passive: false });
    show(i);
  }

  /* ---------------- asar sahifasi ---------------- */
  var origHome = window.renderBookHome;
  window.renderBookHome = async function (reload) {
    var self = this, args = arguments;
    if (gSEC() !== 'asar') return origHome.apply(self, args);
    var box = $('bpBody'); if (!box) return origHome.apply(self, args);
    try {
      if (reload || !gBP()) { box.innerHTML = '<div class="word">⏳ Yuklanmoqda...</div>'; await window.loadBookDetail(); }
    } catch (e) { box.innerHTML = '<div class="result">❌ ' + E(e.message || 'Server bilan bog‘lanishda xatolik.') + '</div>'; return; }
    var d = gBP(); if (!d || d.sec !== 'asar') return origHome.call(self, false);
    ttsStop(); var nn = gN();
    var pics = [{ kind: 'img', id: nn }].concat((d.pics || []).map(function (id) { return { kind: 'pic', id: id }; }));
    var has = Object.keys(d.sections || {}).filter(function (k) { return d.sections[k]; }).length, c = d.counts || { closed: 0, open: 0 }, nq = (c.closed || 0) + (c.open || 0), fs = d.files || [];
    var sn = (d.section_names || []).length, s = ld(), seen = Object.keys(((s.seen || {})[nn]) || {}).length;
    var tiles = '';
    if (d.extra && (has || d.is_admin)) tiles += '<button type="button" class="bkTile" onclick="openBookInfo()"><b>📖</b><span>Ma‘lumotlar</span><small>' + (has ? 'Qahramonlar, voqealar, manbalar' : 'kiritilmagan') + (has && seen ? ' • ' + seen + '/' + (has) + ' o‘qildi' : '') + '</small></button>';
    if (d.extra && (nq || d.is_admin)) tiles += '<button type="button" class="bkTile" onclick="openBookTests(false)"><b>📝</b><span>Testlar</span><small>' + nq + ' ta savol</small></button>';
    fs.forEach(function (f) { tiles += '<button type="button" class="bkTile" onclick="sendGazalFile(' + f.id + ')"><b>📄</b><span>' + E(f.title) + '</span><small>' + (window.gzType ? window.gzType(f) : 'PDF') + (window.gzSize && window.gzSize(f.size) ? ' • ' + window.gzSize(f.size) : '') + '</small></button>'; });
    var sample = (d.sample && !d.is_admin) ? '<div class="gPrice bSample"><small>🆓 Bu — bepul namuna</small><b>' + window.fmtUzs((typeof BK !== 'undefined' && BK && BK.price) || 10000) + ' so‘m</b><em>Barcha asarlar: rasmli konspekt, ma‘lumotlar, testlar va PDF</em><button class="primaryAction gJoin" type="button" style="margin-top:10px" onclick="payByCard(\'books\',\'all\')">🔓 Barcha asarlarni ochish</button></div>' : '';
    var h = '<div class="bkHero"><div class="bkCv" id="bkCv"><span>📖</span></div><div class="bkHi"><h2>' + E(d.title) + '</h2>' + (d.author ? '<p class="bkAu">✍️ ' + E(d.author) + '</p>' : '') + '<div class="bkMeta"><span>🖼 ' + pics.length + ' sahifa</span>' + (nq ? '<span>📝 ' + nq + ' savol</span>' : '') + (sn && has ? '<span>📖 ' + has + ' bo‘lim</span>' : '') + '</div></div></div>'
      + (tiles ? '<div class="bkTiles">' + tiles + '</div>' : (d.extra ? '' : '<div class="word">📄 Bu asar bo‘yicha qo‘shimcha ma‘lumotlar tez orada qo‘shiladi. Hozircha rasmli konspektni ko‘ring.</div>'))
      + sample
      + '<h3 class="bkH3">🖼 Rasmli konspekt <small>' + pics.length + ' sahifa • bosing va suring</small></h3><div class="bkGal" id="bkGal">' + pics.map(function (x, i) { return '<button type="button" class="bkTh" data-i="' + i + '"><span>⏳</span><em>' + (i + 1) + '</em></button>'; }).join('') + '</div>'
      + (d.is_admin ? (window.pdfUploadForm ? window.pdfUploadForm() : '') + (fs.length ? '<button class="bpGhost" type="button" onclick="manageGazalFiles()">✏️ PDF ni boshqarish (nom, tartib, o‘chirish)</button>' : '') + '<p class="muted bpAdminNote">👑 PDF ni shu asarga yuklasangiz, u asar sahifasida tugma bo‘lib chiqadi. «Ma‘lumotlar» va «Testlar» ni «Boshqarish» orqali to‘ldirasiz.</p><button class="bpGhost" type="button" onclick="manageItem()">⚙️ Boshqarish: nom, muqova, rasmlar, o‘chirish</button>' : '');
    box.innerHTML = h;
    var last = ((s.vp || {})[nn]) | 0;
    var gal = $('bkGal'); if (gal) gal.onclick = function (e) { var b = e.target.closest('.bkTh'); if (b) viewer(pics, +b.getAttribute('data-i')); };
    var io = null; try { io = new IntersectionObserver(function (es) { es.forEach(function (en) { if (!en.isIntersecting) return; io.unobserve(en.target); var i = +en.target.getAttribute('data-i'), x = pics[i]; window.bookBlob(x.kind, x.id).then(function (u) { en.target.firstChild.outerHTML = '<img alt="" src="' + u + '">'; if (i === 0) { var cv = $('bkCv'); if (cv) cv.innerHTML = '<img alt="" src="' + u + '">'; } }).catch(function () {}); }); }, { rootMargin: '200px' }); } catch (e) {}
    Array.prototype.forEach.call(document.querySelectorAll('#bkGal .bkTh'), function (el) { if (io) io.observe(el); });
    if (pics[0]) window.bookBlob(pics[0].kind, pics[0].id).then(function (u) { var cv = $('bkCv'); if (cv) cv.innerHTML = '<img alt="" src="' + u + '">'; }).catch(function () {});
    if (last > 0 && last < pics.length) { var g = $('bkGal'); if (g) g.insertAdjacentHTML('beforebegin', '<button type="button" class="bkRes" id="bkVr">↩ Konspekt: ' + (last + 1) + '-sahifadan davom etish</button>'); var vr = $('bkVr'); if (vr) vr.onclick = function () { viewer(pics, last); }; }
    window.scrollTo(0, 0);
  };
  window.addEventListener('pagehide', ttsStop);
  document.addEventListener('visibilitychange', function () { if (document.hidden) { try { speechSynthesis.pause(); } catch (e) {} } else { try { speechSynthesis.resume(); } catch (e) {} } });
  // boshqa bo‘limga o‘tilganda tinglashni to‘xtatish
  var os = window.openSection; if (typeof os === 'function') window.openSection = function (id) { if (id !== 'bookPage') { ttsStop(); var v = $('bkV'); if (v) { v.remove(); document.body.style.overflow = ''; } } return os.apply(this, arguments); };
})();
