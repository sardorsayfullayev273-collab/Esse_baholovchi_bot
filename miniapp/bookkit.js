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
  var AT = 'info';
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
    ttsStop(); stopMus();
    var names = d.section_names || [], sec = d.sections || {}, secs = [], total = 0;
    names.forEach(function (x) { if (sec[x.key]) { var f = fmt(x.key, sec[x.key]); total += f.words; secs.push({ k: x.key, n: x.name, ic: x.icon, f: f }); } });
    var n = gN(), mins = Math.max(1, Math.round(total / 170)), s = ld(), pos = (s.pos || {})[n];
    AT = 'data';
    var h = heroHtml(d) + tabBar('data', d);
    h += '<div class="bkRd" id="bkRd"><div class="bkTop"><div class="bkMeta"><span>⏱ ~' + mins + ' daqiqa</span><span>📚 ' + secs.length + ' bo‘lim</span><span id="bkPc">0%</span></div><div class="bkPb"><i id="bkPi"></i></div></div>';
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
        + '<button type="button" class="bkGo" onclick="bkGoEx()">🎯 Aralash mashqlarga o‘tish</button></div>';
    }
    h += '</div>' + (d.is_admin ? '<button class="bpGhost" type="button" onclick="editBookInfo()">✏️ Ma‘lumotlarni kiritish / tahrirlash</button>' : '') + (typeof window.pdfBlock === 'function' ? window.pdfBlock() : '');
    box.innerHTML = h; bindTabs();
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
    if (key === '__edit') { return window.editBookInfo(); }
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

  /* ---------------- bitta asar sahifasi: faqat Infografika YOKI faqat Ma‘lumotlar ---------------- */
  var MODE = 'info';
  function stopMus() { try { if (window.EKSND) window.EKSND.stop(); } catch (e) {} }
  function heroHtml(d) {
    var fs = d.files || [], last = null; try { last = JSON.parse(localStorage.getItem('ms_last_doc') || 'null'); } catch (e) {}
    var pdf = fs.length ? '<div class="bkPdfs">' + fs.map(function (f, i) {
      var rs = last && last.o && last.o.kind === 'bf' && +last.o.id === +f.id && last.p > 1 ? last.p + '-sahifadan davom etish' : (window.gzType ? window.gzType(f) : 'PDF') + (window.gzSize && window.gzSize(f.size) ? ' • ' + window.gzSize(f.size) : '');
      return '<button type="button" class="bkPdf" onclick="bkPdf(' + f.id + ')"><i>📕</i><div><b>' + (fs.length > 1 ? E(f.title) : 'Kitobni o‘qish') + '</b><small>' + E(rs) + '</small></div><span>›</span></button>';
    }).join('') + '</div>' : '<div class="bkPdfNo">📕 Kitob (PDF) tez orada qo‘shiladi</div>';
    return '<div class="bkHero"><div class="bkCv" id="bkCv"><span>📖</span></div><div class="bkHi"><h2>' + E(d.title) + '</h2>' + (d.author ? '<p class="bkAu">✍️ ' + E(d.author) + '</p>' : '') + '</div></div>' + pdf;
  }
  window.bkPdf = function (id) { if (window.apkOpenDoc) window.apkOpenDoc({ kind: 'bf', id: id }); else say('Kitobni ochib bo‘lmadi.'); };
  function tabBar() { return ''; }
  function bindTabs() {
    var d = gBP(), cv = $('bkCv'); if (!d || !cv) return;
    window.bookBlob('img', gN()).then(function (u) { var c = $('bkCv'); if (c) c.innerHTML = '<img alt="" src="' + u + '">'; }).catch(function () {});
  }
  window.bkTab = function (t) {   // t: 'info' | 'data'
    var d = gBP(); if (!d) return;
    ttsStop(); stopMus(); var v = $('bkV'); if (v) { v.remove(); document.body.style.overflow = ''; }
    if (!d.extra && t === 'data') { say('🔒 Ma‘lumotlar obunachilar uchun. «Barcha asarlarni ochish» tugmasi infografika sahifasida.'); t = 'info'; }
    AT = t; if (t === 'data') infoKit(); else infoTab();
    window.scrollTo(0, 0);
  };
  window.bkGoEx = function () { ST.tab = 'ex'; window.openSection('books'); };

  function infoTab() {
    var d = gBP(), box = $('bpBody'); if (!d || !box) return; AT = 'info'; var nn = gN();
    var pics = [{ kind: 'img', id: nn }].concat((d.pics || []).map(function (id) { return { kind: 'pic', id: id }; }));
    var fs = d.files || [], s = ld(), last = ((s.vp || {})[nn]) | 0;
    var sample = (d.sample && !d.is_admin) ? '<div class="gPrice bSample"><small>🆓 Bu — bepul namuna</small><b>' + window.fmtUzs((typeof BK !== 'undefined' && BK && BK.price) || 10000) + ' so‘m</b><em>Barcha asarlar: infografika, ma‘lumotlar, mashqlar va PDF</em><button class="primaryAction gJoin" type="button" style="margin-top:10px" onclick="payByCard(\'books\',\'all\')">🔓 Barcha asarlarni ochish</button></div>' : '';
    var h = heroHtml(d) + sample
      + (last > 0 && last < pics.length ? '<button type="button" class="bkRes" id="bkVr">↩ ' + (last + 1) + '-sahifadan davom etish</button>' : '')
      + '<div class="bkGal" id="bkGal">' + pics.map(function (x, i) { return '<button type="button" class="bkTh" data-i="' + i + '"><span>⏳</span><em>' + (i + 1) + '</em></button>'; }).join('') + '</div><p class="bkTip">Sahifani bosing: suring, ikki marta bosib kattalashtiring.</p>'
      + (d.is_admin ? (window.pdfUploadForm ? window.pdfUploadForm() : '') + (fs.length ? '<button class="bpGhost" type="button" onclick="manageGazalFiles()">✏️ PDF ni boshqarish (nom, tartib, o‘chirish)</button>' : '') + '<button class="bpGhost" type="button" onclick="openBookInfo(\'__edit\')">✏️ Ma‘lumotlarni kiritish</button><button class="bpGhost" type="button" onclick="openBookEditor(\'closed\')">✏️ Test savollarini tahrirlash / qo‘shish</button><button class="bpGhost" type="button" onclick="manageItem()">⚙️ Boshqarish: nom, muqova, rasmlar, o‘chirish</button><p class="muted bpAdminNote">👑 Savol formati: «Savol / A) B) C) / Javob: B / Izoh: …». Ochiq test ilovada ko‘rsatilmaydi.</p>' : '');
    box.innerHTML = h; bindTabs();
    var gal = $('bkGal'); if (gal) gal.onclick = function (e) { var b = e.target.closest('.bkTh'); if (b) viewer(pics, +b.getAttribute('data-i')); };
    var vr = $('bkVr'); if (vr) vr.onclick = function () { viewer(pics, last); };
    var io = null; try { io = new IntersectionObserver(function (es) { es.forEach(function (en) { if (!en.isIntersecting) return; io.unobserve(en.target); var i = +en.target.getAttribute('data-i'), x = pics[i]; window.bookBlob(x.kind, x.id).then(function (u) { if (en.target.firstChild) en.target.firstChild.outerHTML = '<img alt="" src="' + u + '">'; }).catch(function () {}); }); }, { rootMargin: '200px' }); } catch (e) {}
    Array.prototype.forEach.call(document.querySelectorAll('#bkGal .bkTh'), function (el) { if (io) io.observe(el); });
  }

  /* ---------------- UMUMIY bo‘lim: Infografika / Ma‘lumotlar / Mashqlar (aralash) ---------------- */
  var ST = { tab: 'info' }, CTX = { back: null }, HER = null, HERt = 0;
  function secHost() { return $('bkSec'); }
  function canOpen(it) { var B = (typeof BK !== 'undefined') ? BK : null; return !!(B && (B.has_access || B.is_admin || it.free)); }
  function secTabs() {
    var T = [['info', '🖼', 'Infografika'], ['pdf', '📕', 'Kitoblar'], ['ex', '🎯', 'Mashqlar']];
    return '<div class="bkTabs" id="bkSTabs">' + T.map(function (t) { return '<button type="button" data-t="' + t[0] + '" class="' + (ST.tab === t[0] ? 'on' : '') + '"><b>' + t[1] + '</b><span>' + t[2] + '</span></button>'; }).join('') + '</div>';
  }
  function renderSec() {
    var h = secHost(); if (!h) return; stopMus();
    var B = BK, its = B.items || [];
    var body = '';
    if (ST.tab === 'info') {
      body = '<p class="bkTip2">Asarni tanlang — rasmli konspekt ochiladi.</p><div class="bkShelf" id="bkShelf">' + its.map(function (it) { return '<button type="button" class="bkBook" data-n="' + it.n + '"><div class="bkBt" id="bkt' + it.n + '"><span>⏳</span></div><b>' + E(it.title) + '</b><small>🖼 ' + ((it.pics || 0) + 1) + ' sahifa</small>' + (canOpen(it) ? '' : '<i class="bkLk">🔒</i>') + '</button>'; }).join('') + '</div>';
    } else if (ST.tab === 'pdf') {
      var lastD = null; try { lastD = JSON.parse(localStorage.getItem('ms_last_doc') || 'null'); } catch (e) {}
      var hasP = function (x) { return !!(x.fid || x.files); };
      var pits = its.slice().sort(function (a, b) { return (hasP(b) ? 1 : 0) - (hasP(a) ? 1 : 0); });
      body = '<p class="bkTip2">Asarning to‘liq matni — kitob kabi o‘qiladi.</p><div class="bkRows" id="bkRows">' + pits.map(function (it, i) {
        var rs = lastD && lastD.o && lastD.o.kind === 'bf' && +lastD.o.id === +it.fid && lastD.p > 1 ? '↩ ' + lastD.p + '-sahifadan davom etish' : '';
        return '<button type="button" class="bkRow" data-n="' + it.n + '" data-f="' + (it.fid || (it.files ? -1 : 0)) + '"><i>' + (i + 1) + '</i><div><b>' + E(it.title) + '</b><small>' + (it.author ? E(it.author) : '') + '</small><span class="bkBd">' + (hasP(it) ? '<em class="on">📕 Kitob (PDF)</em>' : '<em>📕 tez orada</em>') + (rs ? '<em class="on">' + rs + '</em>' : '') + '</span></div>' + (canOpen(it) ? '<u>›</u>' : '<u>🔒</u>') + '</button>';
      }).join('') + '</div>';
    } else {
      var nq = its.reduce(function (t, x) { return t + (canOpen(x) ? (x.qc || x.qn || 0) : 0); }, 0), nh = its.filter(function (x) { return canOpen(x) && x.has_info; }).length, locked = !(B.has_access || B.is_admin);
      function card(id, ico, name, desc, meta, ok, cls) { return '<button type="button" class="bxCard ' + cls + '" data-x="' + id + '"' + (ok ? '' : ' disabled') + '><i>' + ico + '</i><div><b>' + name + '</b><small>' + desc + '</small><u>' + meta + '</u></div><span>›</span></button>'; }
      body = '<div class="bxTop"><p>Hamma asarlardan aralash — qisqa va foydali topshiriqlar. Javob berasiz, natijani darhol ko‘rasiz.</p>' + (window.EKSND ? window.EKSND.btns() : '') + '</div><div class="bxList">'
        + card('mix', '🔀', 'Aralash test', 'Asar g‘oyasi, obrazlar va ramzlar bo‘yicha savollar — barcha asarlardan.', nq ? Math.min(15, nq) + ' ta savol' + (bestGet('mix') != null ? ' • eng yaxshi: ' + bestGet('mix') + '%' : '') : (locked ? '🔒 Obunachilar uchun' : 'Savollar tez orada qo‘shiladi'), nq > 0, 'g')
        + card('mix30', '🏆', 'Katta marafon', 'Barcha asarlardan aralash — chuqur sinov.', nq ? Math.min(30, nq) + ' ta savol' + (bestGet('mix30') != null ? ' • eng yaxshi: ' + bestGet('mix30') + '%' : '') : (locked ? '🔒 Obunachilar uchun' : 'Savollar tez orada qo‘shiladi'), nq >= 20, 'r')
        + card('who', '🧩', 'Kim bu?', 'Tavsifni o‘qing — qaysi qahramon ekanini toping.', nh ? '8 ta savol' + (bestGet('who') != null ? ' • eng yaxshi: ' + bestGet('who') + '%' : '') : (locked ? '🔒 Obunachilar uchun' : 'Ma‘lumotlar kiritilmagan'), nh >= 2, 'b')
        + card('which', '📚', 'Qaysi asardan?', 'Qahramon tavsifiga qarab asarni toping.', nh ? '8 ta savol' + (bestGet('which') != null ? ' • eng yaxshi: ' + bestGet('which') + '%' : '') : (locked ? '🔒 Obunachilar uchun' : 'Ma‘lumotlar kiritilmagan'), nh >= 2, 'v')
        + card('match', '🔗', 'Moslashtiring', 'Qahramonni o‘z asari bilan juftlang.', nh >= 3 ? '5 ta juft' + (bestGet('match') != null ? ' • eng yaxshi: ' + bestGet('match') + '%' : '') : (locked ? '🔒 Obunachilar uchun' : 'Ma‘lumotlar kiritilmagan'), nh >= 3, 't') + '</div>';
    }
    h.innerHTML = secTabs() + '<div id="bkBody">' + body + '</div>';
    $('bkSTabs').onclick = function (e) { var b = e.target.closest('button'); if (!b) return; ST.tab = b.getAttribute('data-t'); renderSec(); };
    var bd = $('bkBody');
    if (ST.tab === 'info') {
      var io = null; try { io = new IntersectionObserver(function (es) { es.forEach(function (en) { if (!en.isIntersecting) return; io.unobserve(en.target); var n = en.target.getAttribute('data-n'); window.bookBlob('thumb', +n).then(function (u) { var el = $('bkt' + n); if (el) el.innerHTML = '<img alt="" src="' + u + '">'; }).catch(function () {}); }); }, { rootMargin: '300px' }); } catch (e) {}
      Array.prototype.forEach.call(bd.querySelectorAll('.bkBook'), function (el) { if (io) io.observe(el); });
      $('bkShelf').onclick = function (e) { var b = e.target.closest('.bkBook'); if (b) bkOpen(+b.getAttribute('data-n'), 'info'); };
    } else if (ST.tab === 'pdf') {
      $('bkRows').onclick = function (e) {
        var b = e.target.closest('.bkRow'); if (!b) return; var n = +b.getAttribute('data-n'), f = +b.getAttribute('data-f'), it = its.filter(function (x) { return x.n === n; })[0];
        if (!f) { say('Bu asarning kitobi tez orada qo‘shiladi.'); return; }
        if (!canOpen(it)) { say('🔒 Kitoblar obunachilar uchun.'); return; }
        if (!window.apkOpenDoc) { say('Kitobni ochib bo‘lmadi.'); return; }
        if (f > 0) { window.apkOpenDoc({ kind: 'bf', id: f }); return; }
        window.apiFetch(window.apiUrl('/api/books/detail/' + n), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (r) {
          var fl = (r && r.files) || []; if (fl.length) window.apkOpenDoc({ kind: 'bf', id: fl[0].id }); else say('Bu asarning kitobi tez orada qo‘shiladi.');
        }).catch(function () { say('Server bilan bog‘lanishda xatolik.'); });
      };
    } else {
      CTX.back = renderSec;
      bd.querySelector('.bxList').onclick = function (e) {
        var b = e.target.closest('.bxCard'); if (!b || b.disabled) return; var x = b.getAttribute('data-x');
        try { if (window.EKSND) window.EKSND.unlock(); } catch (er) {}
        if (x === 'mix') runMix(15); else if (x === 'mix30') runMix(30); else getHeroes(function (pool) { if (x === 'who') runWho(pool); else if (x === 'which') runWhich(pool); else runMatch(pool); });
      };
    }
  }
  function bkOpen(n, mode) { MODE = mode; AT = mode; window.openBook(n); }

  /* ---------------- aralash mashqlar ---------------- */
  function heroParse(text, title) {
    var out = [];
    String(text || '').split('\n').forEach(function (raw) {
      var t = raw.trim(); if (!/^[•·▪●*]\s*/.test(t) && !/^[-–—]\s+/.test(t)) return;
      t = t.replace(/^[•·▪●*]\s*/, '').replace(/^[-–—]\s+/, ''); var sp = splitLabel(t);
      if (sp && sp.r.length > 25 && sp.l.split(/\s+/).length <= 5) out.push({ b: title, n: sp.l, t: sp.r });
    });
    return out;
  }
  function getHeroes(cb) {
    if (HER && Date.now() - HERt < 300000) return cb(HER);
    var h = secHost(); if (h) $('bkBody').innerHTML = '<div class="word">⏳ Yuklanmoqda...</div>';
    var viaDetail = function () {   // eski server: har asar tafsilotidan
      var its = ((typeof BK !== 'undefined' && BK && BK.items) || []).filter(function (x) { return x.has_info && canOpen(x); });
      return Promise.all(its.map(function (x) { return window.apiFetch(window.apiUrl('/api/books/detail/' + x.n), { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (d) { return { title: x.title, heroes: (d && d.sections && d.sections.heroes) || '' }; }).catch(function () { return { title: x.title, heroes: '' }; }); })).then(function (a) { return { items: a }; });
    };
    window.apiFetch(window.apiUrl('/api/books/heroes'), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('old'); return r.json(); }).then(function (r) { if (!r || !r.items) throw new Error('old'); return r; }).catch(viaDetail).then(function (r) {
      var pool = []; ((r && r.items) || []).forEach(function (it) { pool = pool.concat(heroParse(it.heroes, it.title)); });
      var nb = {}; pool.forEach(function (x) { nb[x.b] = 1; });
      if (pool.length < 4 || Object.keys(nb).length < 2) { say('Mashq uchun ma‘lumotlar yetarli emas.'); renderSec(); return; }
      HER = pool; HERt = Date.now(); cb(pool);
    }).catch(function () { say('Server bilan bog‘lanishda xatolik.'); renderSec(); });
  }
  function mask(desc, name) {
    var tk = name.split(/\s+/).filter(function (w) { return w.length >= 4; }).map(function (w) { return w.replace(/[^\p{L}]/gu, '').slice(0, Math.max(4, w.length - 2)); });
    var r = desc; tk.forEach(function (k) { if (k) r = r.replace(new RegExp(k + '\\p{L}*', 'giu'), '…'); });
    return r;
  }
  function short(t, m) { m = m || 150; if (t.length <= m) return t; var k = t.slice(0, m).lastIndexOf('. '); return k > 50 ? t.slice(0, k + 1) : t.slice(0, m - 3).replace(/\s+\S*$/, '') + '…'; }
  function shuf(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function fx(n) { try { if (window.EKSND) window.EKSND.fx(n); } catch (e) {} }
  function bestSet(kind, pct) { var s = ld(); s.ex = s.ex || {}; if (pct > (s.ex[kind] || 0)) s.ex[kind] = pct; sv(s); }
  function bestGet(kind) { return (ld().ex || {})[kind]; }
  function xbox() { return $('bkBody') || $('bkSec'); }

  function runner(o) {   // o: {title, items:[{q,opts,ctx?}], check(i,k)->Promise<{ok,right,expl}>, onEnd(pct,R), again}
    var box = xbox(), R = { i: 0, ok: 0, no: 0, ans: {}, lock: false }, n = o.items.length;
    try { if (window.EKSND) window.EKSND.music(true); } catch (e) {}
    function head() { return '<button type="button" class="back bxBk" id="bxBk">‹ Mashqlar</button><div class="bxHd"><b>' + E(o.title) + '</b>' + (window.EKSND ? window.EKSND.btns() : '') + '</div>'; }
    function bind() { var b = $('bxBk'); if (b) b.onclick = function () { stopMus(); renderSec(); }; }
    function top() { try { secHost().scrollIntoView({ block: 'start' }); window.scrollBy(0, -70); } catch (e) {} }
    function show() {
      if (R.i >= n) return end();
      var it = o.items[R.i]; R.lock = false;
      box.innerHTML = head() + '<div class="bxQ"><div class="bxPb"><i style="width:' + Math.round(R.i / n * 100) + '%"></i></div><small>' + (R.i + 1) + ' / ' + n + '</small>' + (it.ctx ? '<div class="bxCtx">' + it.ctx + '</div>' : '') + '<h3>' + it.q + '</h3><div class="bxOpts">' + it.opts.map(function (x, k) { return '<button type="button" class="bxO" data-k="' + k + '"><i>' + 'ABCDEF'.charAt(k) + '</i><span>' + x + '</span></button>'; }).join('') + '</div><div class="bxFb" id="bxFb"></div><button type="button" class="bxNx hid" id="bxNx">' + (R.i === n - 1 ? 'Natijani ko‘rish' : 'Keyingi →') + '</button></div>';
      bind();
      box.querySelector('.bxOpts').onclick = function (e) {
        var b = e.target.closest('.bxO'); if (!b || R.lock) return; R.lock = true; var k = +b.getAttribute('data-k'); b.classList.add('wait');
        o.check(R.i, k).then(function (r) {
          R.ans[R.i] = k; Array.prototype.forEach.call(box.querySelectorAll('.bxO'), function (x, j) { x.classList.add('lock'); x.classList.remove('wait'); if (j === r.right) x.classList.add('ok'); else if (j === k && !r.ok) x.classList.add('no'); });
          if (r.ok) R.ok++; else R.no++; fx(r.ok ? 'ok' : 'no');
          var fb = $('bxFb'); fb.className = 'bxFb ' + (r.ok ? 'g' : 'b'); fb.innerHTML = '<b>' + (r.ok ? 'To‘g‘ri! ✓' : 'Xato ✗') + '</b>' + (r.expl ? '<span>' + r.expl + '</span>' : '');
          var nx = $('bxNx'); nx.classList.remove('hid'); nx.onclick = function () { R.i++; show(); top(); }; setTimeout(function () { try { nx.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {} }, 60);
        }).catch(function () { R.lock = false; b.classList.remove('wait'); say('Server bilan bog‘lanishda xatolik.'); });
      };
    }
    function end() {
      stopMus(); var pct = Math.round(R.ok / n * 100); setTimeout(function () { fx(pct >= 50 ? 'done' : 'sad'); }, 150);
      if (o.onEnd) o.onEnd(pct, R);
      box.innerHTML = head() + '<div class="bxRes"><div class="bxRing" style="--p:' + pct + '"><b>' + R.ok + '/' + n + '</b></div><h2>' + (pct >= 80 ? 'Ajoyib! 🎉' : pct >= 50 ? 'Yaxshi, davom eting 💪' : 'Asarlarni yana o‘qib, qayta urinib ko‘ring 📖') + '</h2><button type="button" class="bkGo" id="bxAg">🔄 Yana (yangi aralash)</button><button type="button" class="bkGh2" id="bxIn">📕 Kitoblarni o‘qish</button><button type="button" class="bkGh2" id="bxEx">‹ Mashqlarga qaytish</button></div>';
      bind(); $('bxAg').onclick = function () { o.again(); }; $('bxIn').onclick = function () { ST.tab = 'pdf'; renderSec(); }; $('bxEx').onclick = function () { renderSec(); };
      top();
    }
    show(); top();
  }
  function runMix(cnt) {
    cnt = cnt || 15;
    var rich = typeof window.rich === 'function' ? window.rich : E, L = 'ABCDEF';
    xbox().innerHTML = '<div class="word">⏳ Yuklanmoqda...</div>';
    window.apiFetch(window.apiUrl('/api/books/mix?n=' + cnt), { cache: 'no-store' }).then(function (r) { var st = r.status; return r.json().then(function (j) { j.__st = st; return j; }, function () { return { __st: st }; }); }).then(function (r) {
      var qs = (r && r.items) || []; if (!qs.length) { say(r && r.__st === 404 ? 'Server hali yangilanmagan (bot-1-1.py). Yangilangach aralash test ishlaydi.' : ((r && r.error) || 'Hozircha savollar topilmadi.')); renderSec(); return; }
      runner({ title: cnt > 15 ? '🏆 Katta marafon' : '🔀 Aralash test', items: qs.map(function (x) { return { ctx: '📖 «' + E(x.title) + '»', q: rich(x.text), opts: x.options.map(function (o) { return rich(o); }) }; }),
        check: function (i, k) { return window.apiFetch(window.apiUrl('/api/books/qcheck'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ n: qs[i].n, number: qs[i].number, answer: L[k] }) }).then(function (r) { return r.json(); }).then(function (r) { if (!r || !r.ok) throw new Error('x'); return { ok: r.is_ok, right: L.indexOf(r.correct), expl: r.explanation ? rich(r.explanation) : '' }; }); },
        onEnd: function (pct) { bestSet(cnt > 15 ? 'mix30' : 'mix', pct); }, again: function () { runMix(cnt); } });
    }).catch(function () { say('Server bilan bog‘lanishda xatolik.'); renderSec(); });
  }
  function runWho(pool) {
    var pick = shuf(pool).slice(0, 8), items = pick.map(function (h) {
      var others = shuf(pool.filter(function (x) { return x.n !== h.n; })).slice(0, 3), opts = shuf([h].concat(others));
      return { q: 'Bu qaysi qahramon haqida?', ctx: E(mask(h.t, h.n)), opts: opts.map(function (x) { return E(x.n) + ' <small class="bxSm">«' + E(x.b) + '»</small>'; }), right: opts.indexOf(h), h: h };
    });
    runner({ title: '🧩 Kim bu?', items: items, check: function (i, k) { var it = items[i]; return Promise.resolve({ ok: k === it.right, right: it.right, expl: 'Bu — <b>' + E(it.h.n) + '</b>, «' + E(it.h.b) + '» asari qahramoni.' }); }, onEnd: function (p) { bestSet('who', p); }, again: function () { runWho(pool); } });
  }
  function runWhich(pool) {
    var titles = []; pool.forEach(function (x) { if (titles.indexOf(x.b) < 0) titles.push(x.b); });
    var pick = shuf(pool).slice(0, 8), items = pick.map(function (h) {
      var opts = shuf([h.b].concat(shuf(titles.filter(function (t) { return t !== h.b; })).slice(0, 3)));
      return { q: 'Bu qahramon qaysi asardan?', ctx: '<b>' + E(h.n) + '</b> — ' + E(short(h.t, 170)), opts: opts.map(E), right: opts.indexOf(h.b), h: h };
    });
    runner({ title: '📚 Qaysi asardan?', items: items, check: function (i, k) { var it = items[i]; return Promise.resolve({ ok: k === it.right, right: it.right, expl: '<b>' + E(it.h.n) + '</b> — «' + E(it.h.b) + '» asari qahramoni.' }); }, onEnd: function (p) { bestSet('which', p); }, again: function () { runWhich(pool); } });
  }
  function runMatch(pool) {
    var box = xbox(), seen = {}, pick = [];
    shuf(pool.filter(function (x) { return x.n.split(/\s+/).length >= 2; }).concat(shuf(pool))).forEach(function (x) { if (pick.length < 5 && !seen[x.b]) { seen[x.b] = 1; pick.push(x); } });
    if (pick.length < 3) { say('Mashq uchun ma‘lumot yetarli emas.'); renderSec(); return; }
    var right = shuf(pick.map(function (_, i) { return i; })), sel = -1, done = 0, bad = 0;
    try { if (window.EKSND) window.EKSND.music(true); } catch (e) {}
    box.innerHTML = '<button type="button" class="back bxBk" id="bxBk">‹ Mashqlar</button><div class="bxHd"><b>🔗 Moslashtiring</b>' + (window.EKSND ? window.EKSND.btns() : '') + '</div><p class="bxHint">Avval qahramonni, so‘ng u qaysi asardan ekanini bosing.</p><div class="bxM"><div class="bxL">' + pick.map(function (h, i) { return '<button type="button" data-i="' + i + '" class="bxMl">' + E(h.n) + '<small>' + E(short(mask(h.t, h.n), 70)) + '</small></button>'; }).join('') + '</div><div class="bxR">' + right.map(function (i) { return '<button type="button" data-i="' + i + '" class="bxMr">«' + E(pick[i].b) + '»</button>'; }).join('') + '</div></div><div id="bxMr"></div>';
    $('bxBk').onclick = function () { stopMus(); renderSec(); };
    box.querySelector('.bxM').onclick = function (e) {
      var l = e.target.closest('.bxMl'), r = e.target.closest('.bxMr');
      if (l && !l.classList.contains('ok')) { box.querySelectorAll('.bxMl').forEach(function (x) { x.classList.remove('sel'); }); l.classList.add('sel'); sel = +l.getAttribute('data-i'); return; }
      if (r && !r.classList.contains('ok')) {
        if (sel < 0) { say('Avval chapdan qahramonni tanlang.'); return; }
        var ri = +r.getAttribute('data-i');
        if (ri === sel) { r.classList.add('ok'); var lb = box.querySelector('.bxMl[data-i="' + sel + '"]'); lb.classList.remove('sel'); lb.classList.add('ok'); sel = -1; done++; fx('ok');
          if (done === pick.length) { stopMus(); var pct = Math.max(0, Math.round((pick.length - Math.min(bad, pick.length)) / pick.length * 100)); bestSet('match', pct); setTimeout(function () { fx(pct >= 50 ? 'done' : 'sad'); }, 150);
            $('bxMr').innerHTML = '<div class="bxRes"><div class="bxRing" style="--p:' + pct + '"><b>' + bad + '</b></div><h2>' + (bad === 0 ? 'Xatosiz! 🎉' : bad + ' ta xato bilan tugadi') + '</h2><button type="button" class="bkGo" id="bxAg">🔄 Yana</button><button type="button" class="bkGh2" id="bxEx">‹ Mashqlarga qaytish</button></div>';
            $('bxAg').onclick = function () { runMatch(pool); }; $('bxEx').onclick = function () { renderSec(); }; try { $('bxMr').scrollIntoView({ behavior: 'smooth' }); } catch (e2) {} } }
        else { bad++; fx('no'); r.classList.add('bad'); setTimeout(function () { r.classList.remove('bad'); }, 450); }
      }
    };
  }

  /* ---------------- ulash ---------------- */
  var origHome = window.renderBookHome, origTests = window.openBookTests, origLoad = window.loadBooks;
  window.renderBookHome = async function (reload) {
    var self = this, args = arguments;
    if (gSEC() !== 'asar') return origHome.apply(self, args);
    var box = $('bpBody'); if (!box) return origHome.apply(self, args);
    try {
      if (reload || !gBP()) { box.innerHTML = '<div class="word">⏳ Yuklanmoqda...</div>'; await window.loadBookDetail(); }
    } catch (e) { box.innerHTML = '<div class="result">❌ ' + E(e.message || 'Server bilan bog‘lanishda xatolik.') + '</div>'; return; }
    var d = gBP(); if (!d || d.sec !== 'asar') return origHome.call(self, false);
    window.bkTab('info');
  };
  window.openBookTests = async function (reload) {
    if (gSEC() === 'asar') { ST.tab = 'ex'; window.openSection('books'); return; }
    return origTests.apply(this, arguments);
  };
  window.loadBooks = async function () {
    var r = await origLoad.apply(this, arguments);
    try {
      var B = (typeof BK !== 'undefined') ? BK : null, g = $('bGrid');
      if (B && g && (B.ready || B.is_admin) && (B.items || []).length) {
        var h = $('bkSec'); if (!h) { h = document.createElement('div'); h.id = 'bkSec'; g.parentNode.insertBefore(h, g); }
        g.style.display = 'none'; var pg = $('books'); if (pg) pg.classList.add('bkOn'); renderSec();
      }
    } catch (e) {}
    return r;
  };
  window.addEventListener('pagehide', function () { ttsStop(); stopMus(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) { try { speechSynthesis.pause(); } catch (e) {} } else { try { speechSynthesis.resume(); } catch (e) {} } });
  var os = window.openSection; if (typeof os === 'function') window.openSection = function (id) { if (id !== 'bookPage') { ttsStop(); var v = $('bkV'); if (v) { v.remove(); document.body.style.overflow = ''; } } if (id !== 'books') stopMus(); return os.apply(this, arguments); };
})();
