/* v146 — FAQAT APK: videodarslar (YouTube), bugungi reja, qidiruv, e'lonlar, kabinet, sozlamalar, admin boshqaruvi. */
(function () {
  'use strict';
  var U = window.APKU; if (!U || !document.documentElement.classList.contains('apkmode')) return;
  var $ = U.$, esc = U.esc, say = U.say, post = U.post;
  var ls = { g: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }, s: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  function isAdmin() { try { return !!(typeof ME !== 'undefined' && ME && ME.is_admin); } catch (e) { return false; } }
  var ic = U.ic;
  var SECICON = { national: 'target', mock: 'clip', apkVideos: 'video', books: 'book', gazal: 'feather', essewin: 'pen', attestwin: 'award', dicts: 'layers', mashq: 'target', expert: 'pen', alifbo: 'abc' };
  function ring(p, icon, label, val, done) {
    var C = 2 * Math.PI * 26;
    return '<div class="axRg' + (done ? ' ok' : '') + '"><div class="axRgW"><svg viewBox="0 0 64 64"><circle class="t" cx="32" cy="32" r="26"/><circle class="f" cx="32" cy="32" r="26" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - Math.min(100, p) / 100)).toFixed(1) + '" transform="rotate(-90 32 32)"/></svg><span class="axRgI">' + (done ? ic('check', 22) : ic(icon, 22)) + '</span></div><b>' + label + '</b><small>' + val + '</small></div>';
  }
  function fmtDate(s) { try { var d = new Date(s); return ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + d.getFullYear(); } catch (e) { return ''; } }
  function copy(t, okMsg) { try { navigator.clipboard.writeText(t).then(function () { say(okMsg || 'Nusxalandi.'); }, function () { prompt('Nusxalang:', t); }); } catch (e) { prompt('Nusxalang:', t); } }

  /* ---------- sahifa va varaq (sheet) yordamchilari ---------- */
  function mkPage(id, title) {
    var m = $(id); if (m) return m;
    m = document.createElement('main'); m.id = id; m.className = 'page hidden axPage';
    m.innerHTML = '<div class="axHead"><button type="button" class="axBack" aria-label="Orqaga">‹</button><h2></h2><span class="axHeadR"></span></div><div class="axBody"></div>';
    m.querySelector('h2').textContent = String(title).replace(/^[\u{1F000}-\u{1FFFF}\u2600-\u27BF\uFE0F\s]+/u, ''); m.querySelector('.axBack').onclick = U.back;
    var app = document.querySelector('.app') || document.body; app.insertBefore(m, app.querySelector('nav') || null);
    return m;
  }
  function body(id) { return $(id).querySelector('.axBody'); }
  U.mkPage = mkPage; U.body = body;
  function setHeadR(id, html) { var r = $(id).querySelector('.axHeadR'); r.innerHTML = html || ''; return r; }
  var SH = null;
  function sheet(title, html) {
    closeSheet();
    var o = document.createElement('div'); o.className = 'axSheetBg';
    o.innerHTML = '<div class="axSheet"><div class="axSheetH"><b></b><button type="button" class="axX">✕</button></div><div class="axSheetB"></div></div>';
    o.querySelector('b').textContent = title; o.querySelector('.axSheetB').innerHTML = html;
    o.onclick = function (e) { if (e.target === o) closeSheet(); }; o.querySelector('.axX').onclick = closeSheet;
    document.body.appendChild(o); SH = o; return o.querySelector('.axSheetB');
  }
  function closeSheet() { if (SH && SH.parentNode) SH.parentNode.removeChild(SH); SH = null; }
  function loading(el) { el.innerHTML = '<div class="axEmpty">⏳ Yuklanmoqda…</div>'; }
  function err(el, r) { el.innerHTML = '<div class="axEmpty">' + esc((r && r.error) || 'Xatolik. Qayta urinib ko‘ring.') + '</div>'; }

  /* ---------- faollik (bugungi reja va statistika uchun) ---------- */
  var pend = {};
  function act(k, n) { pend[k] = (pend[k] || 0) + (n || 1); }
  function flush() {
    var it = Object.keys(pend).map(function (k) { return { k: k, n: pend[k] }; }); if (!it.length) return; pend = {};
    try { fetch('/api/ax/act', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ items: it }), keepalive: true }).catch(function () {}); } catch (e) {}
  }
  setInterval(flush, 30000);
  document.addEventListener('visibilitychange', function () { if (document.hidden) flush(); });
  setInterval(function () { if (!document.hidden && $('apkReader')) act('read', 30); }, 30000);
  setInterval(function () {
    var r = $('apkReader'); if (r && !r.__c) { var t = (r.querySelector('.rdTitle') || {}).textContent || ''; if (t && t !== 'Hujjat') { r.__c = 1; act('doc:' + t.slice(0, 60)); } }
  }, 2000);
  var _os = window.openSection;
  window.openSection = function (id) { try { if (/^[\w-]{1,24}$/.test(id) && id !== 'home') act('sec:' + id); } catch (e) {} return _os.apply(this, arguments); };
  act('open', 1); setTimeout(flush, 4000);

  /* ---------- ko'rinish: qorong'u rejim va shrift ---------- */
  var PK = 'ms_prefs';
  function prefs() { try { return Object.assign({ theme: 'light', font: 0 }, JSON.parse(ls.g(PK, '{}'))); } catch (e) { return { theme: 'light', font: 0 }; } }
  function applyPrefs() {
    var p = prefs(), dark = p.theme === 'dark' || (p.theme === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('apkdark', !!dark);
    document.documentElement.style.zoom = [1, 1.1, 1.2][p.font | 0] || 1;
  }
  applyPrefs();

  /* ---------- 1. Videodarslar (YouTube) ---------- */
  var V = { items: [], cur: null, timer: 0, player: null, last: 0, lastPost: 0 };
  function ytReady(cb) {
    if (window.YT && YT.Player) return cb();
    if (!window.__ytq) {
      window.__ytq = []; var s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = function () { (window.__ytq || []).forEach(function (f) { f(true); }); window.__ytq = []; };
      document.head.appendChild(s);
      window.onYouTubeIframeAPIReady = function () { (window.__ytq || []).forEach(function (f) { f(); }); window.__ytq = []; };
    }
    window.__ytq.push(cb);
  }
  function renderVideos() {
    var b = body('apkVideos'); loading(b);
    setHeadR('apkVideos', isAdmin() ? '<button type="button" class="axPlus">＋ Dars</button>' : '');
    var pl = $('apkVideos').querySelector('.axPlus'); if (pl) pl.onclick = function () { videoForm(null); };
    if (!isAdmin()) { b.innerHTML = '<div class="axEmpty eF" style="padding:46px 18px"><div style="font-size:46px">🎬</div><b style="font-size:20px;display:block;margin:8px 0 4px">Tez orada</b><small>Videodarslar tez orada shu yerda paydo bo‘ladi.</small></div>'; return; }
    post('/api/ax/vid/list', {}).then(function (r) {
      if (!r || !r.ok) return err(b, r);
      V.items = r.items;
      if (!r.items.length) { b.innerHTML = '<div class="axEmpty eF">Hozircha videodars yo‘q.' + (isAdmin() ? '<br><small>Yuqoridagi «＋ Dars» tugmasi bilan YouTube havolasini qo‘shing.</small>' : '<br><small>Tez orada qo‘shiladi.</small>') + '</div>'; return; }
      var done = r.items.filter(function (x) { return x.done; }).length, cats = [], by = {};
      r.items.forEach(function (x) { if (!by[x.cat]) { by[x.cat] = []; cats.push(x.cat); } by[x.cat].push(x); });
      var h = '<div class="axSum"><b>' + done + '/' + r.items.length + '</b> dars ko‘rildi<div class="axBar"><i style="width:' + Math.round(done / r.items.length * 100) + '%"></i></div></div>';
      cats.forEach(function (c) {
        h += '<h3 class="axCat">' + esc(c) + '</h3>';
        by[c].forEach(function (x) {
          h += '<div class="axVid" data-id="' + x.id + '"><div class="axTh"><img loading="lazy" alt="" src="https://i.ytimg.com/vi/' + esc(x.yt) + '/mqdefault.jpg">' + (x.done ? '<span class="axOk">✓</span>' : '') + '</div>' +
            '<div class="axVi"><b>' + esc(x.title) + '</b><small>' + (x.dur ? x.dur + ' daqiqa' : 'Video') + (x.pct && !x.done ? ' • ' + x.pct + '%' : '') + '</small>' +
            (x.pct ? '<div class="axBar sm"><i style="width:' + x.pct + '%"></i></div>' : '') + '</div>' +
            (isAdmin() ? '<div class="axAdm"><button type="button" data-a="e">✏️</button><button type="button" data-a="d">🗑</button></div>' : '') + '</div>';
        });
      });
      b.innerHTML = h;
      b.onclick = function (e) {
        var card = e.target.closest('.axVid'); if (!card) return; var id = +card.getAttribute('data-id'), ab = e.target.closest('button[data-a]');
        var it = V.items.filter(function (x) { return x.id === id; })[0];
        if (ab) { e.stopPropagation(); if (ab.getAttribute('data-a') === 'e') videoForm(it); else if (confirm('«' + it.title + '» o‘chirilsinmi?')) post('/api/ax/admin/vid/del', { id: id }).then(function () { renderVideos(); }); return; }
        V.cur = id; openSection('apkPlayer');
      };
    });
  }
  function videoForm(it) {
    var cats = {}; V.items.forEach(function (x) { cats[x.cat] = 1; });
    var s = sheet(it ? 'Darsni tahrirlash' : 'Yangi videodars',
      '<input id="vfT" placeholder="Dars nomi" value="' + esc(it ? it.title : '') + '">' +
      '<input id="vfU" placeholder="YouTube havolasi (https://youtu.be/…)" value="' + (it ? 'https://youtu.be/' + esc(it.yt) : '') + '" autocapitalize="none">' +
      '<input id="vfC" list="vfCl" placeholder="Bo‘lim (masalan: Esse, G‘azal)" value="' + esc(it ? it.cat : '') + '"><datalist id="vfCl">' + Object.keys(cats).map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist>' +
      '<div class="axRow2"><input id="vfD" inputmode="numeric" placeholder="Davomiyligi (daqiqa)" value="' + (it && it.dur ? it.dur : '') + '"><input id="vfO" inputmode="numeric" placeholder="Tartib raqami" value="' + (it ? it.ord : '') + '"></div>' +
      '<textarea id="vfX" rows="3" placeholder="Qisqa tavsif (ixtiyoriy)">' + esc(it ? it.desc : '') + '</textarea><button type="button" class="axGo" id="vfS">Saqlash</button>');
    s.querySelector('#vfS').onclick = function () {
      var d = { id: it ? it.id : undefined, title: $('vfT').value, url: $('vfU').value, cat: $('vfC').value, dur: $('vfD').value, desc: $('vfX').value };
      if ($('vfO').value !== '') d.ord = $('vfO').value;
      post('/api/ax/admin/vid/save', d).then(function (r) { if (r && r.ok) { closeSheet(); say('Saqlandi.'); renderVideos(); } else say((r && r.error) || 'Xatolik'); });
    };
  }
  function stopPlayer(final) {
    if (V.timer) { clearInterval(V.timer); V.timer = 0; }
    if (final && V.player && V.cur && V.player.getCurrentTime) { try { sendProg(true); } catch (e) {} }
    if (V.player && V.player.destroy) { try { V.player.destroy(); } catch (e) {} } V.player = null;
  }
  function sendProg(force, ended) {
    var p = V.player; if (!p || !p.getCurrentTime || !V.cur) return;
    var pos = p.getCurrentTime() || 0, dur = (p.getDuration && p.getDuration()) || 0, now = Date.now();
    if (!force && now - V.lastPost < 14000) return; V.lastPost = now;
    post('/api/ax/vid/prog', { id: V.cur, pos: pos, dur: dur, ended: !!ended });
  }
  function renderPlayer() {
    var b = body('apkPlayer'); stopPlayer(false);
    var i = -1; V.items.forEach(function (x, k) { if (x.id === V.cur) i = k; });
    if (i < 0) { b.innerHTML = '<div class="axEmpty">Dars topilmadi.</div>'; return; }
    var it = V.items[i], prev = V.items[i - 1], next = V.items[i + 1]; act('vid:' + it.title.slice(0, 60));
    b.innerHTML = '<div class="axFrame"><div id="axYT"></div></div><h3 class="axPT"></h3><div class="axMeta"></div><p class="axDesc"></p>' +
      '<div class="axPlNav"><button type="button" id="axPrev"' + (prev ? '' : ' disabled') + '>‹ Oldingi</button><button type="button" id="axNext"' + (next ? '' : ' disabled') + '>Keyingi ›</button></div>' +
      '<button type="button" class="axMark" id="axMark">' + (it.done ? '✓ Ko‘rildi' : '✔ Ko‘rildi deb belgilash') + '</button>';
    b.querySelector('.axPT').textContent = it.title; b.querySelector('.axDesc').textContent = it.desc || '';
    b.querySelector('.axMeta').textContent = it.cat + (it.dur ? ' • ' + it.dur + ' daqiqa' : '');
    $('axPrev').onclick = function () { if (prev) { V.cur = prev.id; renderPlayer(); } };
    $('axNext').onclick = function () { if (next) { V.cur = next.id; renderPlayer(); } };
    $('axMark').onclick = function () { post('/api/ax/vid/prog', { id: it.id, pos: 0, dur: 1, ended: true }).then(function () { it.done = true; it.pct = 100; $('axMark').textContent = '✓ Ko‘rildi'; say('Belgilandi.'); }); };
    var start = (!it.done && it.pct < 95 && it.pos > 5) ? Math.floor(it.pos) : 0, el = $('axYT');
    function plain() { el.parentNode.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + esc(it.yt) + '?playsinline=1&rel=0&modestbranding=1&iv_load_policy=3' + (start ? '&start=' + start : '') + '" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>'; }
    var gave = false, to = setTimeout(function () { if (!gave) { gave = true; plain(); } }, 7000);
    ytReady(function (failed) {
      if (gave) return; gave = true; clearTimeout(to); if (failed) return plain();
      try {
        V.player = new YT.Player('axYT', { videoId: it.yt, host: 'https://www.youtube-nocookie.com', width: '100%', height: '100%',
          playerVars: { playsinline: 1, rel: 0, modestbranding: 1, iv_load_policy: 3, start: start, origin: location.origin },
          events: {
            onStateChange: function (e) {
              if (e.data === 1) { if (!V.timer) V.timer = setInterval(function () { if ($('apkPlayer').classList.contains('hidden')) { stopPlayer(true); return; } act('video', 5); sendProg(false); }, 5000); }
              else { if (V.timer && e.data !== 3) { clearInterval(V.timer); V.timer = 0; } if (e.data === 2) sendProg(true); if (e.data === 0) { sendProg(true, true); it.done = true; it.pct = 100; var m = $('axMark'); if (m) m.textContent = '✓ Ko‘rildi'; } }
            }
          } });
      } catch (x) { plain(); }
    });
  }

  /* ---------- 2. Qidiruv ---------- */
  function renderSearch() {
    var b = body('apkSearch'); if (b.querySelector('#axQ')) { $('axQ').focus(); return; }
    b.innerHTML = '<input id="axQ" class="axQ" placeholder="🔍 Kitob, dars, fayl nomi…" autocomplete="off" autocapitalize="none"><div id="axR"><div class="axEmpty">Kamida 2 ta harf yozing.</div></div>';
    var t; $('axQ').oninput = function () { clearTimeout(t); var q = this.value.trim(); if (q.length < 2) { $('axR').innerHTML = '<div class="axEmpty">Kamida 2 ta harf yozing.</div>'; return; } t = setTimeout(function () { doSearch(q); }, 300); };
    setTimeout(function () { $('axQ').focus(); }, 250);
  }
  function doSearch(q) {
    post('/api/ax/search', { q: q }).then(function (r) {
      var R = $('axR'); if (!R) return; if (!r || !r.ok) return err(R, r);
      var h = '';
      if (r.videos.length) { h += '<h3 class="axCat">🎬 Videodarslar</h3>' + r.videos.map(function (v) { return '<button type="button" class="axHit" data-t="v" data-id="' + v.id + '"><b>' + esc(v.title) + '</b><small>' + esc(v.cat) + '</small></button>'; }).join(''); }
      if (r.books.length) { h += '<h3 class="axCat">📚 Kitob va asarlar</h3>' + r.books.map(function (v) { return '<button type="button" class="axHit" data-t="b" data-id="' + v.id + '" data-sec="' + esc(v.sec) + '"><b>' + esc(v.title) + '</b><small>' + esc(v.author || '') + '</small></button>'; }).join(''); }
      if (r.files.length) { h += '<h3 class="axCat">📄 Fayllar</h3>' + r.files.map(function (v) { return '<button type="button" class="axHit" data-t="f" data-id="' + v.id + '"><b>' + esc(v.title) + '</b><small>' + esc(v.book) + '</small></button>'; }).join(''); }
      R.innerHTML = h || '<div class="axEmpty">Hech narsa topilmadi.</div>';
      R.onclick = function (e) {
        var x = e.target.closest('.axHit'); if (!x) return; var id = +x.getAttribute('data-id'), t = x.getAttribute('data-t');
        if (t === 'f') window.sendGazalFile(id);
        else if (t === 'b') { try { openBook(id, x.getAttribute('data-sec')); } catch (er) { say('Ochib bo‘lmadi.'); } }
        else { V.cur = id; var go = function () { openSection('apkPlayer'); }; if (V.items.length) go(); else post('/api/ax/vid/list', {}).then(function (rr) { if (rr && rr.ok) V.items = rr.items; go(); }); }
      };
    });
  }

  /* ---------- 3. E'lonlar ---------- */
  var NT = { items: [], seen: parseInt(ls.g('ax_seen', '0'), 10) || 0 };
  function updBell() {
    var n = NT.items.filter(function (x) { return x.id > NT.seen; }).length, i = $('apkBellN'); if (!i) return;
    i.textContent = n > 9 ? '9+' : String(n); i.classList.toggle('hidden', !n);
  }
  function loadNotices(toast) {
    post('/api/ax/notice/list', {}).then(function (r) {
      if (!r || !r.ok) return; NT.items = r.items; updBell();
      var fresh = r.items.filter(function (x) { return x.id > NT.seen; })[0];
      if (toast && fresh && !sessionStorage.getItem('ax_toast')) { try { sessionStorage.setItem('ax_toast', '1'); } catch (e) {} showToast('🔔 ' + fresh.title, function () { openSection('apkNotices'); }); }
    });
  }
  function showToast(t, fn) {
    var d = document.createElement('div'); d.className = 'axToast'; d.textContent = t; d.onclick = function () { d.remove(); fn && fn(); };
    document.body.appendChild(d); setTimeout(function () { d.remove(); }, 6000);
  }
  function renderNotices() {
    var b = body('apkNotices'); loading(b);
    setHeadR('apkNotices', isAdmin() ? '<button type="button" class="axPlus">＋ E’lon</button>' : '');
    var pl = $('apkNotices').querySelector('.axPlus'); if (pl) pl.onclick = function () { noticeForm(); };
    post('/api/ax/notice/list', {}).then(function (r) {
      if (!r || !r.ok) return err(b, r); NT.items = r.items;
      if (r.items.length) { NT.seen = Math.max.apply(null, r.items.map(function (x) { return x.id; })); ls.s('ax_seen', String(NT.seen)); updBell(); }
      if (!r.items.length) { b.innerHTML = '<div class="axEmpty eC">Hozircha e’lon yo‘q.</div>'; return; }
      b.innerHTML = r.items.map(function (x) {
        return '<div class="axNt' + (x.pinned ? ' pin' : '') + '" data-id="' + x.id + '"><div class="axNtH"><b>' + (x.pinned ? '📌 ' : '') + esc(x.title) + '</b><small>' + fmtDate(x.created) + '</small></div>' +
          (x.body ? '<p>' + esc(x.body).replace(/\n/g, '<br>') + '</p>' : '') + (x.link ? '<button type="button" class="axLink" data-l="' + esc(x.link) + '">Ochish ›</button>' : '') +
          (isAdmin() ? '<button type="button" class="axDel" data-d="1">🗑 O‘chirish</button>' : '') + '</div>';
      }).join('');
      b.onclick = function (e) {
        var l = e.target.closest('.axLink'); if (l) { location.href = l.getAttribute('data-l'); return; }
        var d = e.target.closest('.axDel'); if (d && confirm('E’lon o‘chirilsinmi?')) post('/api/ax/admin/notice/del', { id: +d.closest('.axNt').getAttribute('data-id') }).then(function () { renderNotices(); });
      };
    });
  }
  function noticeForm() {
    var s = sheet('Yangi e’lon', '<input id="nfT" placeholder="Sarlavha"><textarea id="nfB" rows="4" placeholder="Matn"></textarea><input id="nfL" placeholder="Havola (ixtiyoriy, https://…)" autocapitalize="none"><label class="axChk"><input type="checkbox" id="nfP"> 📌 Tepada mahkamlash</label><button type="button" class="axGo" id="nfS">E’lon qilish</button>');
    s.querySelector('#nfS').onclick = function () { post('/api/ax/admin/notice/save', { title: $('nfT').value, body: $('nfB').value, link: $('nfL').value, pinned: $('nfP').checked }).then(function (r) { if (r && r.ok) { closeSheet(); say('E’lon qilindi.'); renderNotices(); } else say((r && r.error) || 'Xatolik'); }); };
  }

  /* ---------- 4. Shaxsiy kabinet ---------- */
  function renderCabinet() {
    var b = body('apkCabinet'); loading(b);
    post('/api/ax/me', {}).then(function (r) {
      if (!r || !r.ok) return err(b, r);
      var mx = Math.max(1, Math.max.apply(null, r.series.map(function (s) { return s.read + s.video; })));
      var bars = r.series.map(function (s) { var t = s.read + s.video, hh = Math.round(t / mx * 100); return '<div class="axCol" title="' + s.d + ': ' + t + ' daq"><i style="height:' + Math.max(hh, t ? 6 : 2) + '%"></i><small>' + s.d.slice(8) + '</small></div>'; }).join('');
      b.innerHTML = '<div class="axStats"><div><b>' + r.streak + '</b><small>🔥 kun ketma-ket</small></div><div><b>' + r.total_read_min + '</b><small>📖 daqiqa o‘qildi</small></div><div><b>' + r.total_video_min + '</b><small>🎬 daqiqa video</small></div><div><b>' + r.videos_done + '/' + r.videos_total + '</b><small>✓ dars ko‘rildi</small></div></div>' +
        '<h3 class="axCat">So‘nggi 14 kun faolligi (daqiqa)</h3><div class="axChart">' + bars + '</div>' +
        '<h3 class="axCat">Natijalar</h3><button type="button" class="axBig" id="axRes">📈 Test natijalari tarixi<small>Yechgan testlar va ballaringiz</small></button>' +
        '<button type="button" class="axBig" id="axRat">🏆 Reyting<small>Eng yaxshi natijalar</small></button>';
      $('axRes').onclick = function () { openSection('results'); }; $('axRat').onclick = function () { openSection('rating'); };
    });
  }

  /* ---------- 5. Sozlamalar ---------- */
  function renderSettings() {
    var b = body('apkSettings'), p = prefs();
    function seg(name, opts, cur) { return '<div class="axSeg" data-n="' + name + '">' + opts.map(function (o) { return '<button type="button" data-v="' + o[0] + '" class="' + (String(cur) === String(o[0]) ? 'on' : '') + '">' + o[1] + '</button>'; }).join('') + '</div>'; }
    b.innerHTML = '<h3 class="axCat">🎨 Mavzu</h3>' + seg('theme', [['light', '☀️ Yorug‘'], ['dark', '🌙 Qorong‘u'], ['auto', '📱 Telefon']], p.theme) +
      '<h3 class="axCat">🔤 Shrift hajmi</h3>' + seg('font', [[0, 'Oddiy'], [1, 'Katta'], [2, 'Juda katta']], p.font) +
      '<h3 class="axCat">ℹ️ Ilova</h3><p class="axDesc">' + (isAdmin() ? 'APK versiya raqami: ' + esc(String(U.versionCode || '—')) + '<br>Ilova qatlami: ' + BUILD + '<br>' : '') + 'Hisob: ' + esc((function () { try { return JSON.parse(ls.g('ms_app_prof', '{}')).login || ''; } catch (e) { return ''; } })()) + '</p>';
    b.onclick = function (e) {
      var x = e.target.closest('.axSeg button'); if (!x) return; var n = x.parentNode.getAttribute('data-n'), pp = prefs(); pp[n] = n === 'font' ? +x.getAttribute('data-v') : x.getAttribute('data-v');
      ls.s(PK, JSON.stringify(pp)); applyPrefs(); Array.prototype.forEach.call(x.parentNode.children, function (c) { c.classList.toggle('on', c === x); });
    };
  }

  /* ---------- 6. Admin boshqaruvi ---------- */
  function renderAdmin() {
    body('apkAdmin').innerHTML = '<button type="button" class="axBig" data-go="apkUsers">👥 Foydalanuvchilar<small>Login-parol berish, muddat, bloklash</small></button>' +
      '<button type="button" class="axBig" data-go="apkBulk">📋 Ko‘p hisob yaratish<small>Ro‘yxatdan birdaniga login-parol</small></button>' +
      '<button type="button" class="axBig" data-go="apkVideos">🎬 Videodarslar<small>YouTube havolalarini qo‘shish</small></button>' +
      '<button type="button" class="axBig" data-go="apkNotices">🔔 E’lonlar<small>Barcha foydalanuvchilarga xabar</small></button>' +
      '<button type="button" class="axBig" data-go="apkStats">📊 Statistika<small>Faollik, mashhur bo‘limlar, faol bo‘lmaganlar</small></button>' +
      '<button type="button" class="axBig" data-go="apkAdSet">⚙️ Sozlamalar<small>To‘lov yo‘riqnomasi, yangilanish, kunlik reja</small></button>';
    body('apkAdmin').onclick = function (e) { var x = e.target.closest('[data-go]'); if (x) openSection(x.getAttribute('data-go')); };
  }
  function renderBulk() {
    var b = body('apkBulk');
    b.innerHTML = '<p class="axDesc">Har qatorga bitta foydalanuvchi: <b>Ism</b> yoki <b>Ism, login</b>. Parollar o‘zi yaratiladi.</p><textarea id="bkL" rows="7" placeholder="Ali Valiyev&#10;Dilnoza Karimova, dilnoza&#10;…"></textarea><div class="axRow2"><input id="bkD" inputmode="numeric" value="365" placeholder="Muddat (kun)"><span></span></div><button type="button" class="axGo" id="bkS">Hisoblarni yaratish</button><div id="bkR"></div>';
    $('bkS').onclick = function () {
      var rows = $('bkL').value.split('\n').map(function (l) { return l.trim(); }).filter(Boolean).map(function (l) { var p = l.split(','); return { name: p[0].trim(), login: (p[1] || '').trim() }; });
      if (!rows.length) { say('Ro‘yxat bo‘sh.'); return; }
      $('bkS').disabled = true;
      post('/api/ax/admin/bulk', { rows: rows, days: $('bkD').value }).then(function (r) {
        $('bkS').disabled = false; if (!r || !r.ok) return say((r && r.error) || 'Xatolik');
        var txt = r.items.filter(function (x) { return x.login; }).map(function (x) { return x.name + '\nLogin: ' + x.login + '\nParol: ' + x.password; }).join('\n\n');
        $('bkR').innerHTML = '<div class="axRes"><b>' + r.items.filter(function (x) { return x.login; }).length + ' ta hisob tayyor</b><button type="button" id="bkC">📋 Hammasini nusxalash</button><pre>' + esc(r.items.map(function (x) { return x.login ? x.name + ' — ' + x.login + ' / ' + x.password : x.name + ' — XATO: ' + x.error; }).join('\n')) + '</pre><small>Parollar faqat hozir ko‘rinadi. Nusxalab, har kimga alohida yuboring.</small></div>';
        $('bkC').onclick = function () { copy(txt, 'Hammasi nusxalandi.'); };
      });
    };
  }
  function renderStats() {
    var b = body('apkStats'); loading(b);
    post('/api/ax/admin/stats', {}).then(function (r) {
      if (!r || !r.ok) return err(b, r);
      function list(a, empty) { return a.length ? '<ul class="axLst">' + a.map(function (x) { return '<li><span>' + esc(x.k || x.title || x.login) + '</span><b>' + (x.n != null ? x.n : (x.viewers != null ? x.viewers + ' kishi • ' + x.avg + '%' : '')) + '</b></li>'; }).join('') + '</ul>' : '<div class="axEmpty sm">' + empty + '</div>'; }
      var mx = Math.max(1, Math.max.apply(null, r.series.map(function (s) { return s.u; }).concat([1])));
      b.innerHTML = '<div class="axStats"><div><b>' + r.total + '</b><small>👥 jami hisob</small></div><div><b>' + r.dau + '</b><small>bugun faol</small></div><div><b>' + r.wau + '</b><small>7 kunda faol</small></div><div><b>' + r.read_min_7d + '/' + r.video_min_7d + '</b><small>o‘qish/video daq (7 kun)</small></div></div>' +
        '<h3 class="axCat">Kunlik faol foydalanuvchilar</h3><div class="axChart">' + r.series.map(function (s) { return '<div class="axCol"><i style="height:' + Math.max(6, Math.round(s.u / mx * 100)) + '%"></i><small>' + s.d.slice(8) + '</small></div>'; }).join('') + '</div>' +
        '<h3 class="axCat">Mashhur bo‘limlar (7 kun)</h3>' + list(r.top_sections, 'Ma’lumot yo‘q') + '<h3 class="axCat">Ko‘p ochilgan fayllar</h3>' + list(r.top_docs, 'Ma’lumot yo‘q') + '<h3 class="axCat">Videodarslar</h3>' + list(r.top_videos, 'Ma’lumot yo‘q') +
        '<h3 class="axCat">⚠️ 7 kundan beri kirmaganlar</h3>' + (r.inactive.length ? '<ul class="axLst">' + r.inactive.map(function (x) { return '<li><span>' + esc(x.login) + (x.note ? ' • ' + esc(x.note) : '') + '</span><b>' + (x.gap == null ? 'kirmagan' : x.gap + ' kun') + '</b></li>'; }).join('') + '</ul>' : '<div class="axEmpty sm">Hamma faol 👍</div>');
    });
  }
  var SETF = [['banner_img', 'Bosh sahifa banneri: rasm havolasi (masalan: img/banner.jpg yoki https://…)'], ['banner_title', 'Banner sarlavhasi (ixtiyoriy)'], ['banner_link', 'Banner bosilganda ochiladigan bo‘lim (books, gazal, essewin, apkVideos, apkEssay, apkRoad…)'], ['exam_title', 'Imtihon nomi (masalan: Milliy sertifikat imtihoni)'], ['exam_date', 'Imtihon sanasi (2026-12-26 ko‘rinishida; bo‘sh = hisoblagich yo‘q)'], ['pay_title', 'Kirish ekrani sarlavhasi'], ['pay_text', 'To‘lov yo‘riqnomasi (matn)', 'ta'], ['pay_price', 'Narx (masalan: 99 000 so‘m / yil)'], ['pay_card', 'Karta raqami'], ['pay_owner', 'Karta egasi'], ['contact_user', 'Telegram username (@siz)'], ['contact_phone', 'Telefon raqami'],
    ['upd_latest_name', 'Eng yangi versiya nomi (1.2.0)'], ['upd_latest_code', 'Eng yangi versiya raqami (3)'], ['upd_min_code', 'Minimal versiya raqami (shundan eskilari majburiy yangilanadi)'], ['upd_url', 'APK yuklab olish havolasi'], ['upd_notes', 'Yangilanish haqida qisqa izoh', 'ta'], ['goal_read_min', 'Kunlik reja: o‘qish (daqiqa)'], ['goal_video_min', 'Kunlik reja: video (daqiqa)']];
  var SECS = [['national', 'Diagnostik test'], ['mock', 'Mock'], ['apkVideos', 'Videodarslar'], ['books', 'Badiiy asarlar'], ['gazal', 'Mumtoz adabiyot'], ['essewin', 'Esse bo‘limi'], ['attestwin', 'Attestatsiya'], ['dicts', 'Lug‘atlar'], ['mashq', 'Mashq'], ['expert', 'Esse tekshirish'], ['alifbo', 'Yangi alifbo']];
  function roadRow(st) {
    var r = document.createElement('div'); r.className = 'axRd';
    r.innerHTML = '<input class="t" placeholder="Bosqich nomi" value="' + esc(st.title || '') + '"><input class="d" placeholder="Qisqa izoh" value="' + esc(st.desc || '') + '">' +
      '<div class="axRow2"><select class="g">' + SECS.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === st.target ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select>' +
      '<select class="r"><option value="manual"' + (st.rule === 'manual' ? ' selected' : '') + '>Qo‘lda belgilash</option><option value="tests"' + (st.rule === 'tests' ? ' selected' : '') + '>Test soni</option><option value="videos"' + (st.rule === 'videos' ? ' selected' : '') + '>Videolar ko‘rilishi</option><option value="visits"' + (st.rule === 'visits' ? ' selected' : '') + '>Bo‘limga kirish soni</option></select></div>' +
      '<div class="axRow2"><input class="n" inputmode="numeric" placeholder="Soni (testlar uchun)" value="' + (st.n || '') + '"><input class="c" placeholder="Video bo‘limi (ixtiyoriy)" value="' + esc(st.cat || '') + '"></div>' +
      '<div class="axRdB"><button type="button" data-u="1">↑</button><button type="button" data-d="1">↓</button><button type="button" data-x="1">🗑</button></div>';
    r.setAttribute('data-id', st.id || ''); return r;
  }
  function renderAdSet() {
    var b = body('apkAdSet'); loading(b);
    post('/api/ax/admin/settings/get', {}).then(function (r) {
      if (!r || !r.ok) return err(b, r);
      b.innerHTML = '<p class="axDesc">Bu ma’lumotlar kirish ekranida, bosh sahifada va yangilanish oynasida ko‘rinadi.</p>' + SETF.map(function (f) { return '<label class="axLb">' + f[1] + (f[2] === 'ta' ? '<textarea data-k="' + f[0] + '" rows="3">' + esc(r.settings[f[0]] || '') + '</textarea>' : '<input data-k="' + f[0] + '" value="' + esc(r.settings[f[0]] || '') + '">') + '</label>'; }).join('') +
        '<h3 class="axCat">🗺 Yo‘l xaritasi bosqichlari</h3><p class="axDesc">Foydalanuvchi shu bosqichlar bo‘yicha boradi. Bo‘sh qoldirsangiz, standart bosqichlar chiqadi.</p><div id="rdEd"></div><button type="button" class="axGhost" id="rdAdd">＋ Bosqich qo‘shish</button><button type="button" class="axGo" id="asS">Saqlash</button>';
      var ed = $('rdEd'); (r.settings.roadmap || []).forEach(function (st) { ed.appendChild(roadRow(st)); });
      $('rdAdd').onclick = function () { ed.appendChild(roadRow({ rule: 'manual', target: 'national' })); };
      ed.onclick = function (e) { var row = e.target.closest('.axRd'); if (!row) return; if (e.target.closest('[data-x]')) row.remove(); else if (e.target.closest('[data-u]') && row.previousElementSibling) ed.insertBefore(row, row.previousElementSibling); else if (e.target.closest('[data-d]') && row.nextElementSibling) ed.insertBefore(row.nextElementSibling, row); };
      $('asS').onclick = function () {
        var d = {}; Array.prototype.forEach.call(b.querySelectorAll('[data-k]'), function (x) { d[x.getAttribute('data-k')] = x.value; });
        d.roadmap = Array.prototype.map.call(ed.children, function (row) { return { id: row.getAttribute('data-id') || '', title: row.querySelector('.t').value, desc: row.querySelector('.d').value, target: row.querySelector('.g').value, rule: row.querySelector('.r').value, n: row.querySelector('.n').value, cat: row.querySelector('.c').value }; }).filter(function (x) { return x.title.trim(); });
        post('/api/ax/admin/settings/set', d).then(function (r2) { say(r2 && r2.ok ? 'Saqlandi.' : ((r2 && r2.error) || 'Xatolik')); renderHomeX(); });
      };
    });
  }

  /* ---------- 6b. Testlar: natijani yozib borish, xatolar daftari ---------- */
  var _fetch = window.fetch;
  window.fetch = function (u, o) {
    var p = _fetch.apply(this, arguments);
    try {
      var url = String(typeof u === 'string' ? u : (u && u.url) || '').split('?')[0];
      if (/\/api\/simple\/submit$/.test(url)) p.then(function (r) { return r.clone().json(); }).then(function (d) {
        if (!d || !d.ok) return; act('test'); var code = ''; try { code = simpleTest.code; } catch (e) {}
        if (d.errors && d.errors.length) post('/api/ax/mistake/add', { test: code, items: d.errors }).then(function (r2) { if (r2 && r2.ok) { showToast('📓 ' + r2.n + ' ta xato Xatolar daftariga saqlandi', function () { openSection('apkMist'); }); setTimeout(renderHomeX, 800); } });
        setTimeout(renderHomeX, 1500);
      }).catch(function () {});
      else if (/\/api\/national\/submit$/.test(url)) p.then(function (r) { return r.clone().json(); }).then(function (d) { if (d && d.ok) { act('test'); setTimeout(renderHomeX, 1500); } }).catch(function () {});
    } catch (e) {}
    return p;
  };

  /* ---------- 6c. Imtihongacha hisoblagich + Yo'l xaritasi (bosh sahifa) ---------- */
  var HX = null;
  function examMsg(d) { return d <= 0 ? 'Imtihon bugun! Omad!' : d <= 3 ? 'Yakuniy takrorlash vaqti' : d <= 7 ? 'Xatolar daftarini takrorlang' : d <= 14 ? 'Mock testlarni yechib ko‘ring' : d <= 30 ? 'Zaif mavzularni mustahkamlang' : 'Barqaror tayyorgarlik davri'; }
  function placeHome() {
    var g = document.querySelector('#home .grid'); if (!g) return;
    ['apkBanner', 'apkExam', 'apkMistCard', 'apkResume'].forEach(function (id) { var e = $(id); if (e && e.parentNode === g.parentNode) g.parentNode.insertBefore(e, g); });
    /* v156: Bugungi reja va Sizning yo'lingiz — Mashq bo'limida */
    var mq = $('mashq'), anchor = $('mqGameHero');
    if (mq) ['apkPlan', 'apkRoadMini'].forEach(function (id) { var e = $(id); if (e && (e.parentNode !== mq)) mq.insertBefore(e, anchor && anchor.parentNode === mq ? anchor : null); });
    var pl = $('apkPlan'), rd = $('apkRoadMini'); if (pl && rd && pl.parentNode === mq && rd.parentNode === mq && pl.nextSibling !== rd) mq.insertBefore(pl, rd);
    try { renderTrain(g); } catch (e) {}
  }
  /* v161: bosh sahifa — Mashq kartasi, Diagnostik test va Mock yonma-yon; Mock pastki menyudan olindi */
  function renderTrain(g) {
    var nm = document.querySelector('.nav .navMock'); if (nm) nm.remove();
    var t = $('apkTrain');
    if (!t) {
      t = document.createElement('section'); t.id = 'apkTrain';
      t.innerHTML = '<button type="button" class="trM" data-go="mashq"><span><small>BO‘LIM</small><b>Mashq</b><em>Reja, o‘yinlar, xatolar daftari</em></span></button>' +
        '<div class="trP"><button type="button" class="trT" data-go="national"><img alt="" src="img/3d/check.webp"><b>Diagnostik test</b><small>45 topshiriq • daraja</small></button>' +
        '<button type="button" class="trT mk" data-go="mock"><img alt="" src="img/3d/bolt.webp"><b>Mock imtihon</b><small>Real imtihon sharoitida</small></button></div>';
      t.onclick = function (e) { var b = e.target.closest('[data-go]'); if (b) openSection(b.getAttribute('data-go')); };
    }
    if (t.parentNode !== g.parentNode || t.nextSibling !== g) g.parentNode.insertBefore(t, g);
    try { scoreMini(); } catch (e) {}
  }
  function renderHomeX() {
    var g = document.querySelector('#home .grid'); if (!g) return;
    post('/api/ax/home', {}).then(function (r) {
      if (!r || !r.ok) return; HX = r; try { renderBanner(r); } catch (e) {}
      var ex = $('apkExam');
      if (r.exam) {
        if (!ex) { ex = document.createElement('section'); ex.id = 'apkExam'; g.parentNode.insertBefore(ex, g); }
        var d = r.exam.days;
        ex.className = d <= 7 ? 'hot' : '';
        var pr = Math.max(4, Math.min(100, Math.round((60 - d) / 60 * 100)));
        ex.innerHTML = '<div class="axArc" style="--p:' + pr + '"><div><b>' + d + '</b><small>kun</small></div></div><div class="axExT"><small>Imtihongacha</small><b>' + esc(r.exam.title) + '</b><span>' + esc(examMsg(d)) + '</span></div><i>' + ic('chev', 22) + '</i>';
        ex.onclick = function () { openSection('apkRoad'); };
      } else if (ex) ex.remove();
      var rm = $('apkRoadMini'), st = r.road || [];
      if (st.length) {
        if (!rm) { rm = document.createElement('section'); rm.id = 'apkRoadMini'; g.parentNode.insertBefore(rm, g); }
        var nx = st.filter(function (x) { return x.id === r.next; })[0], done = st.filter(function (x) { return x.done; }).length;
        rm.innerHTML = '<div class="axPH"><div><small>Sizning yo‘lingiz</small><b>' + done + ' / ' + st.length + ' bosqich bajarildi</b></div><span class="axPct">' + Math.round(done / st.length * 100) + '%</span></div><div class="axNodes">' +
          st.map(function (x, k) { return (k ? '<u class="' + (st[k - 1].done ? 'ok' : '') + '"></u>' : '') + '<div class="axN ' + (x.done ? 'ok' : (x.id === r.next ? 'cur' : '')) + '" title="' + esc(x.title) + '">' + (x.done ? ic('check', 18) : ic(SECICON[x.target] || 'star', 18)) + '</div>'; }).join('') + '</div>' +
          (nx ? '<button type="button" class="axNext"><span><small>Keyingi qadam</small><b>' + esc(nx.title) + '</b></span>' + ic('chev', 20) + '</button>' : '<div class="axAll">Barcha bosqichlar bajarildi!</div>');
        rm.onclick = function (e) { var b = e.target.closest('.axNext'); if (b && nx) { e.stopPropagation(); openSection(nx.target || 'apkRoad'); } else openSection('apkRoad'); };
      } else if (rm) rm.remove();
      var mc = $('apkMistCard');
      if (r.mistakes && r.mistakes.total > 0) {
        if (!mc) { mc = document.createElement('section'); mc.id = 'apkMistCard'; g.parentNode.insertBefore(mc, g); }
        mc.className = r.mistakes.due ? 'due' : '';
        mc.innerHTML = '<span class="axMcI">' + ic('note', 22) + '</span><div><b>Xatolar daftari</b><small>' + (r.mistakes.due ? r.mistakes.due + ' ta savolni takrorlash vaqti keldi' : r.mistakes.total + ' ta savol saqlangan') + '</small></div><i>›</i>';
        mc.onclick = function () { openSection('apkMist'); };
      } else if (mc) mc.remove();
      placeHome();
    });
  }

  /* ---------- 6d. Yo'l xaritasi sahifasi ---------- */
  function renderRoad() {
    var b = body('apkRoad'); loading(b);
    post('/api/ax/home', {}).then(function (r) {
      if (!r || !r.ok) return err(b, r); HX = r;
      var h = '';
      if (r.exam) h += '<div class="axRoadEx' + (r.exam.days <= 7 ? ' hot' : '') + '"><b>' + r.exam.days + ' kun</b><span>' + esc(r.exam.title) + ' • ' + esc(r.exam.date) + '</span><small>' + esc(examMsg(r.exam.days)) + '</small></div>';
      h += '<div class="axRoad">' + r.road.map(function (x, i) {
        var cur = x.id === r.next;
        return '<div class="axStep' + (x.done ? ' ok' : '') + (cur ? ' cur' : '') + '"><div class="axNode">' + (x.done ? ic('check', 20) : ic(SECICON[x.target] || 'star', 20)) + '</div><div class="axStBody"><b>' + esc(x.title) + '</b>' + (x.desc ? '<small>' + esc(x.desc) + '</small>' : '') +
          (x.rule !== 'manual' ? '<div class="axBar sm"><i style="width:' + x.pct + '%"></i></div><small>' + x.pct + '%</small>' : '') +
          '<div class="axStAct">' + (x.target ? '<button type="button" class="axGo2" data-go="' + esc(x.target) + '">' + (x.done ? 'Qayta ochish' : (x.pct ? 'Davom etish' : 'Boshlash')) + ' ›</button>' : '') +
          (x.rule === 'manual' ? '<button type="button" class="axChk2" data-m="' + esc(x.id) + '" data-d="' + (x.done ? 0 : 1) + '">' + (x.done ? '↩ Bekor qilish' : '✔ Bajardim') + '</button>' : '') + '</div></div></div>';
      }).join('') + '</div>';
      b.innerHTML = h;
      b.onclick = function (e) {
        var g = e.target.closest('[data-go]'); if (g) { openSection(g.getAttribute('data-go')); return; }
        var m = e.target.closest('[data-m]'); if (m) post('/api/ax/road/mark', { id: m.getAttribute('data-m'), done: m.getAttribute('data-d') === '1' }).then(function () { renderRoad(); renderHomeX(); });
      };
    });
  }

  /* ---------- 6e. Xatolar daftari: ro'yxat va takrorlash (Leitner) ---------- */
  var MS = { items: [], queue: [], cur: null, shown: false, stats: { ok: 0, no: 0 } };
  function renderMist() {
    var b = body('apkMist'); loading(b);
    post('/api/ax/mistake/list', {}).then(function (r) {
      if (!r || !r.ok) return err(b, r); MS.items = r.items;
      var due = r.items.filter(function (x) { return x.is_due; });
      if (!r.items.length) { b.innerHTML = '<div class="axEmpty">📓 Daftar bo‘sh.<br><small>Test yechganingizda xato javoblar shu yerga avtomatik tushadi va vaqti-vaqti bilan takrorlanadi.</small>' + (r.mastered ? '<br><br>🏆 O‘zlashtirilgan: ' + r.mastered + ' ta' : '') + '</div>'; return; }
      b.innerHTML = '<div class="axStats"><div><b>' + due.length + '</b><small>takrorlash kerak</small></div><div><b>' + r.items.length + '</b><small>daftarda</small></div><div><b>' + r.mastered + '</b><small>🏆 o‘zlashtirildi</small></div><div><b>' + r.items.reduce(function (a, x) { return a + x.wrong; }, 0) + '</b><small>jami xato</small></div></div>' +
        '<button type="button" class="axGo" id="msGo"' + (due.length ? '' : ' disabled') + '>' + (due.length ? '▶ Takrorlashni boshlash (' + due.length + ')' : '✓ Bugun takrorlash shart emas') + '</button>' +
        '<button type="button" class="axGhost" id="msAll">Hammasini takrorlash</button><h3 class="axCat">Daftardagi savollar</h3>' +
        r.items.map(function (x) { return '<div class="axMi" data-k="' + x.k + '"><div class="axMq">' + esc(x.q || (x.num + '-savol')) + '</div><small>' + (x.test ? esc(x.test) + ' • ' : '') + x.wrong + ' marta xato • ' + (x.is_due ? 'bugun takrorlanadi' : 'keyingi: ' + esc(x.due)) + '</small><button type="button" class="axDel" data-del="1">🗑</button></div>'; }).join('');
      $('msGo').onclick = function () { startReview(due); }; $('msAll').onclick = function () { startReview(r.items.slice()); };
      b.onclick = function (e) { var d = e.target.closest('[data-del]'); if (d && confirm('Daftardan o‘chirilsinmi?')) post('/api/ax/mistake/del', { k: d.closest('.axMi').getAttribute('data-k') }).then(function () { renderMist(); renderHomeX(); }); };
    });
  }
  function startReview(list) {
    if (!list.length) return; MS.queue = list.slice(0, 30); MS.stats = { ok: 0, no: 0 }; var o = sheet('Takrorlash', ''); reviewNext(o);
  }
  function reviewNext(o) {
    var box = $('axRev') || null; var body_ = SH && SH.querySelector('.axSheetB'); if (!body_) return;
    if (!MS.queue.length) { body_.innerHTML = '<div class="axEmpty">🎉 Takrorlash tugadi!<br><b>' + MS.stats.ok + '</b> ta esladingiz, <b>' + MS.stats.no + '</b> ta yana takrorlanadi.</div><button type="button" class="axGo" id="rvX">Yopish</button>'; $('rvX').onclick = function () { closeSheet(); renderMist(); renderHomeX(); }; confetti(MS.stats.no === 0); return; }
    var x = MS.queue[0]; MS.cur = x;
    body_.innerHTML = '<div class="axRevN">Qoldi: ' + MS.queue.length + '</div><div class="axRevQ">' + esc(x.q || (x.num + '-savol')) + '</div><div id="rvA" class="axRevA hidden">' +
      '<div class="axRevOk">To‘g‘ri javob: <b>' + esc(x.correct) + (x.correct_text && x.correct_text !== x.correct ? ') ' + esc(x.correct_text) : '') + '</b></div>' + (x.user ? '<div class="axRevNo">Siz tanlagan edingiz: ' + esc(x.user) + '</div>' : '') + (x.expl ? '<div class="axRevEx">💡 ' + esc(x.expl) + '</div>' : '') + '</div>' +
      '<button type="button" class="axGo" id="rvShow">Javobni ko‘rish</button><div class="axRow2 hidden" id="rvBtns"><button type="button" class="axGhost" id="rvNo">✗ Yana takrorlayman</button><button type="button" class="axGo" id="rvYes" style="margin-top:0">✓ Esladim</button></div>';
    $('rvShow').onclick = function () { $('rvA').classList.remove('hidden'); $('rvBtns').classList.remove('hidden'); this.classList.add('hidden'); };
    function done(ok) { post('/api/ax/mistake/review', { k: x.k, ok: ok }); if (ok) MS.stats.ok++; else MS.stats.no++; MS.queue.shift(); reviewNext(); }
    $('rvYes').onclick = function () { done(true); }; $('rvNo').onclick = function () { done(false); };
  }

  /* ---------- 6f. Bayram effekti ---------- */
  function confetti(on) {
    if (on === false) return; var w = document.createElement('div'); w.className = 'axConf';
    var em = ['🎉', '✨', '⭐', '🎊', '🌟']; for (var i = 0; i < 26; i++) { var e = document.createElement('i'); e.textContent = em[i % em.length]; e.style.left = Math.round(Math.random() * 100) + '%'; e.style.animationDelay = (Math.random() * 0.6).toFixed(2) + 's'; e.style.fontSize = (16 + Math.round(Math.random() * 14)) + 'px'; w.appendChild(e); }
    document.body.appendChild(w); setTimeout(function () { w.remove(); }, 2600);
  }

  /* ---------- 6g. Oddiy test: bittalab yechish, savol xaritasi, natija ---------- */
  var SX = { i: 0, flags: {}, paged: true };
  function sxAnswered(q) { try { return !!simpleAnswers[String(q.number)]; } catch (e) { return false; } }
  function sxDecorate() {
    var root = $('simpleExam'), qs = $('sxQuestions'); if (!root || !qs || typeof simpleTest === 'undefined' || !simpleTest) return;
    var cards = Array.prototype.slice.call(qs.querySelectorAll('.qcard')), N = cards.length; if (!N) return;
    SX.i = 0; SX.flags = {};
    var bar = $('axSxBar'); if (bar) bar.remove();
    bar = document.createElement('div'); bar.id = 'axSxBar';
    bar.innerHTML = '<div class="axSxTop"><b id="axSxCnt"></b><button type="button" id="axSxMode">☰ Ro‘yxat</button><button type="button" id="axSxFlag">🚩</button></div><div class="axBar"><i id="axSxProg"></i></div><div class="axSxNav" id="axSxNav"></div>';
    qs.parentNode.insertBefore(bar, qs);
    var nav = $('axSxNav'); nav.innerHTML = cards.map(function (c, k) { return '<button type="button" data-i="' + k + '">' + (k + 1) + '</button>'; }).join('');
    var pn = $('axSxPN'); if (pn) pn.remove(); pn = document.createElement('div'); pn.id = 'axSxPN'; pn.innerHTML = '<button type="button" id="axSxPrev">‹ Oldingi</button><button type="button" id="axSxNext">Keyingi ›</button>'; qs.parentNode.insertBefore(pn, qs.nextSibling);
    function paint() {
      var ans = 0; simpleTest.questions.forEach(function (q, k) { var a = sxAnswered(q); if (a) ans++; var b = nav.children[k]; b.className = (k === SX.i && SX.paged ? 'cur ' : '') + (a ? 'ans ' : '') + (SX.flags[k] ? 'flag' : ''); });
      $('axSxCnt').textContent = SX.paged ? ('Savol ' + (SX.i + 1) + ' / ' + N) : ('Javob berilgan: ' + ans + ' / ' + N); $('axSxProg').style.width = Math.round(ans / N * 100) + '%';
      cards.forEach(function (c, k) { c.style.display = (!SX.paged || k === SX.i) ? '' : 'none'; });
      $('axSxPN').style.display = SX.paged ? 'flex' : 'none'; $('axSxPrev').disabled = SX.i === 0;
      $('axSxNext').textContent = SX.i === N - 1 ? 'Yakunlash ✓' : 'Keyingi ›'; $('axSxFlag').classList.toggle('on', !!SX.flags[SX.i]); $('axSxMode').textContent = SX.paged ? '☰ Ro‘yxat' : '▣ Bittalab';
    }
    function go(k) { SX.i = Math.max(0, Math.min(N - 1, k)); paint(); if (SX.paged) { var dp = cards[SX.i].querySelector('details.sxPass'); if (dp) dp.open = true; } if (SX.paged) { try { window.scrollTo(0, 0); } catch (e) {} } else { cards[SX.i].scrollIntoView({ behavior: 'smooth', block: 'center' }); } }
    nav.onclick = function (e) { var b = e.target.closest('button[data-i]'); if (b) go(+b.getAttribute('data-i')); };
    $('axSxPrev').onclick = function () { go(SX.i - 1); };
    $('axSxNext').onclick = function () { if (SX.i === N - 1) { var sb = $('sxSubmit'); if (sb) { SX.paged = false; paint(); sb.scrollIntoView({ behavior: 'smooth', block: 'center' }); } } else go(SX.i + 1); };
    $('axSxFlag').onclick = function () { SX.flags[SX.i] = !SX.flags[SX.i]; paint(); };
    $('axSxMode').onclick = function () { SX.paged = !SX.paged; paint(); if (!SX.paged) cards[SX.i].scrollIntoView({ block: 'center' }); };
    qs.addEventListener('click', function (e) { if (e.target.closest('.sopt')) { setTimeout(function () { paint(); if (SX.paged && SX.i < N - 1) setTimeout(function () { go(SX.i + 1); }, 380); }, 30); } });
    paint();
  }
  if (typeof window.renderSimple === 'function') { var _rs = window.renderSimple; window.renderSimple = function () { var r = _rs.apply(this, arguments); try { sxDecorate(); } catch (e) { console.warn(e); } return r; }; }
  function sxResultEnhance() {
    var el = $('sxResult'); if (!el) return; var sc = el.querySelector('.scoreBig'); if (!sc || el.querySelector('.axVerdict')) return;
    var pct = parseInt(sc.textContent, 10) || 0;
    var v = pct >= 85 ? ['🏆 A’lo natija!', 'Shu tezlikda davom eting.'] : pct >= 70 ? ['👍 Yaxshi natija', 'Xatolar ustida ishlasangiz, yana yuqori bo‘ladi.'] : pct >= 50 ? ['💪 O‘rtacha', 'Xatolarni takrorlang — keyingi safar yaxshiroq bo‘ladi.'] : ['📚 Takrorlash kerak', 'Qo‘rqmang: xatolar daftari sizga yordam beradi.'];
    var d = document.createElement('div'); d.className = 'axVerdict'; d.innerHTML = '<b>' + v[0] + '</b><span>' + v[1] + '</span><div class="axVBtns"><button type="button" data-a="mist">📓 Xatolar daftari</button><button type="button" data-a="again">🔁 Qayta yechish</button></div>';
    sc.parentNode.insertBefore(d, sc.nextSibling);
    d.onclick = function (e) { var b = e.target.closest('button'); if (!b) return; if (b.getAttribute('data-a') === 'mist') openSection('apkMist'); else { try { startSimple(simpleTest.code); } catch (x) {} } };
    if (pct >= 85) confetti(true);
  }
  try { var rsEl = $('sxResult'); if (rsEl) new MutationObserver(function () { sxResultEnhance(); }).observe(rsEl, { childList: true, subtree: true }); } catch (e) {}

  /* ---------- 6h. Milliy imtihon: savol xaritasi ---------- */
  if (typeof window.renderNationalQuestion === 'function') {
    var _rn = window.renderNationalQuestion;
    window.renderNationalQuestion = function () {
      var r = _rn.apply(this, arguments);
      try {
        var pr = $('nationalProgress'), tot = nationalTest.questions.length; if (!pr || tot < 2) return r;
        var old = $('axNatNav'); if (old) old.remove();
        var nav = document.createElement('div'); nav.id = 'axNatNav'; nav.className = 'axSxNav';
        nav.innerHTML = nationalTest.questions.map(function (q, k) { var a = nationalAnswers[String(k + 1)]; var has = Array.isArray(a) ? a.some(Boolean) : !!a; return '<button type="button" data-i="' + k + '" class="' + (k === nationalIndex ? 'cur ' : '') + (has ? 'ans' : '') + '">' + (k + 1) + '</button>'; }).join('');
        pr.parentNode.insertBefore(nav, pr.nextSibling);
        nav.onclick = function (e) { var b = e.target.closest('button[data-i]'); if (b) { nationalIndex = +b.getAttribute('data-i'); renderNationalQuestion(); } };
        var cur = nav.querySelector('.cur'); if (cur && cur.scrollIntoView) { var sl = nav.scrollLeft; nav.scrollLeft = Math.max(0, cur.offsetLeft - nav.clientWidth / 2); }
      } catch (e) {}
      return r;
    };
  }

  /* ---------- 6i. AI esse tekshirish (ilova ichida, darrov) ---------- */
  var ES = { topic: '', text: '', job: 0, timer: 0, view: 'write', topics: null, limit: null, mock: null, _pend: false };
  var _osE = window.openSection;
  window.openSection = function (id) { if (id === 'apkEssay') { if (!ES._pend) ES.mock = null; ES._pend = false; } return _osE.call(this, id); };
  U.essayWithTopic = function (t) { ES.mock = null; ES.topic = String(t || '').slice(0, 400); ES.text = ''; ES.res = null; ES.view = 'write'; ES.job = 0; ES._pend = true; openSection('apkEssay'); };
  U.essayForMock = function (m) { ES.mock = { code: m.test_code, topic: m.essay_topic || '' }; ES.topic = m.essay_topic || ''; ES.text = ''; ES.res = null; ES.view = 'write'; ES.job = 0; ES._pend = true; openSection('apkEssay'); };
  function wc(t) { return (String(t || '').trim().match(/\S+/g) || []).length; }
  function renderEssay() {
    clearTimeout(ES.timer); var b = body('apkEssay');
    setHeadR('apkEssay', '<button type="button" class="axPlus" id="esHist">Tarix</button>');
    $('esHist').onclick = function () { essayHistory(); };
    if (ES.job && ES.view === 'wait') { essayProgress(); return; }
    if (ES.view === 'result' && ES.res) { essayResult(ES.res); return; }
    essayWrite();
  }
  function essayWrite() {
    var b = body('apkEssay'); ES.view = 'write'; loading(b);
    post('/api/ax/essay/topics', {}).then(function (r) {
      if (!r || !r.ok) return err(b, r); ES.topics = r.topics; ES.limit = r.limit; ES.min = r.min || 40;
      var lim = r.limit.unlimited ? 'Admin: cheklovsiz' : 'Bugun yana ' + r.limit.left + ' ta tekshiruv';
      b.innerHTML = '<div class="esLim"><span>' + ic('pen', 16) + ' ' + lim + '</span><small>12 mezon • darrov natija</small></div>' +
        (ES.mock ? '<div class="esMockNote"><b>🎯 Mock esse</b><span>Esse mock mavzusida yoziladi. Tekshirilgach, bali mock natijangizga avtomatik qo‘shiladi.</span></div>' : '') + '<label class="axLb">Esse mavzusi</label><textarea id="esTopic" rows="3"' + (ES.mock ? ' readonly' : '') + ' placeholder="Mavzuni yozing yoki pastdan tanlang">' + esc(ES.topic) + '</textarea>' +
        (ES.mock ? '' : '<div class="esChips">') + (ES.mock ? '' : r.topics.slice(0, 6).map(function (t, i) { return '<button type="button" data-i="' + i + '">' + esc(t.length > 70 ? t.slice(0, 68) + '…' : t) + '</button>'; }).join('') + '</div>') +
        '<label class="axLb">Esse matni</label><textarea id="esText" rows="12" placeholder="Essengizni shu yerga yozing yoki joylang (lotin alifbosida)">' + esc(ES.text) + '</textarea>' +
        '<div class="esDoc"><button type="button" class="axBtn ghost" id="esDocBtn">📄 Word (.docx) yuklash</button><input type="file" id="esDocIn" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden><small>Rasm (surat) qabul qilinmaydi — faqat matn yoki Word.</small></div>' +
        '<div class="esWc" id="esWc"></div><button type="button" class="axBtn esGo" id="esGo">Tekshirishni boshlash</button><p class="axDesc">Matn kamida ' + ES.min + ' so‘z bo‘lishi kerak. Natija 24 ballik va 75 ballik tizimda beriladi.</p>';
      function upd() { ES.topic = $('esTopic').value; ES.text = $('esText').value; var n = wc(ES.text); $('esWc').textContent = n + ' so‘z' + (n < ES.min ? ' (kamida ' + ES.min + ')' : ''); $('esWc').className = 'esWc' + (n >= ES.min ? ' ok' : ''); }
      $('esTopic').oninput = upd; $('esText').oninput = upd; upd();
      $('esDocBtn').onclick = function () { $('esDocIn').click(); };
      $('esDocIn').onchange = function () {
        var f = this.files && this.files[0]; this.value = ''; if (!f) return;
        if (!/\.docx$/i.test(f.name)) { say('Faqat .docx (Word) fayl. Rasm va PDF qabul qilinmaydi.'); return; }
        if (f.size > 4500000) { say('Fayl juda katta (4 MB gacha).'); return; }
        var bt = $('esDocBtn'); bt.disabled = true; bt.textContent = 'O‘qilmoqda…';
        var fr = new FileReader();
        fr.onload = function () {
          post('/api/ax/essay/docx', { file: String(fr.result || '') }).then(function (rr) {
            bt.disabled = false; bt.textContent = '📄 Word (.docx) yuklash';
            if (!rr || !rr.ok) { say((rr && rr.error) || 'Word fayl o‘qilmadi.'); return; }
            $('esText').value = rr.text; upd(); say('Word matni joylandi ✅');
          });
        };
        fr.onerror = function () { bt.disabled = false; bt.textContent = '📄 Word (.docx) yuklash'; say('Fayl o‘qilmadi.'); };
        fr.readAsDataURL(f);
      };
      if (b.querySelector('.esChips')) b.querySelector('.esChips').onclick = function (e) { var x = e.target.closest('button'); if (!x) return; $('esTopic').value = ES.topics[+x.getAttribute('data-i')]; upd(); };
      $('esGo').onclick = function () {
        upd(); var btn = $('esGo'); btn.disabled = true; btn.textContent = 'Yuborilmoqda…';
        post('/api/ax/essay/start', { topic: ES.topic, text: ES.text }).then(function (rr) {
          btn.disabled = false; btn.textContent = 'Tekshirishni boshlash';
          if (!rr || !rr.ok) { say((rr && rr.error) || 'Xatolik.'); return; }
          ES.job = rr.id; ES.view = 'wait'; essayProgress();
        });
      };
    });
  }
  function essayProgress() {
    var b = body('apkEssay'), t0 = Date.now();
    var steps = ['Matn o‘qilmoqda…', 'Mezonlar bo‘yicha tahlil…', 'Xatolar qidirilmoqda…', 'Ball hisoblanmoqda…'];
    b.innerHTML = '<div class="esWait"><img class="esMs" alt="" src="img/3d/m_read.webp"><div class="esOrb"><i></i><i></i><i></i></div><h3 id="esStep">' + steps[0] + '</h3><p>Odatda 20–60 soniya. Sahifani yopmasangiz bo‘ldi.</p></div>';
    (function tick() {
      if (ES.view !== 'wait') return;
      var st = $('esStep'); if (st && !/^Navbatda/.test(st.textContent)) st.textContent = steps[Math.min(3, Math.floor((Date.now() - t0) / 9000))];
      post('/api/ax/essay/job', { id: ES.job }).then(function (r) {
        if (ES.view !== 'wait') return;
        if (!r || !r.ok) { if (r && r.error) { ES.view = 'write'; ES.job = 0; essayWrite(); say(r.error); return; } ES.timer = setTimeout(tick, 3000); return; }
        if (r.status === 'ok') { ES.res = r; ES.view = 'result'; ES.job = 0; essayResult(r); try { window.APKU.celebrate && window.APKU.celebrate(); } catch (e) {} return; }
        if (r.status === 'fail') { ES.view = 'write'; ES.job = 0; essayWrite(); say(r.error || 'Xatolik.'); return; }
        if (r.status === 'run' && r.ahead > 0) { var q = $('esStep'); if (q) q.textContent = 'Navbatda: oldingizda ' + r.ahead + ' ta esse • taxminan ' + (r.eta_min || 1) + ' daqiqa'; }
        var el = Date.now() - t0; ES.timer = setTimeout(tick, el < 60000 ? 2500 : el < 180000 ? 4500 : 7000);   // uzoq kutilsa so'rovlar siyraklashadi
      });
    })();
  }
  function essayResult(r) {
    var b = body('apkEssay'), R = r.result, C = 2 * Math.PI * 54, pct = Math.max(0, Math.min(1, R.total24 / 24));
    b.innerHTML = '<div class="esRes"><div class="esRing"><svg viewBox="0 0 128 128"><circle class="t" cx="64" cy="64" r="54"/><circle class="f" cx="64" cy="64" r="54" stroke-dasharray="' + C.toFixed(1) + '" stroke-dashoffset="' + (C * (1 - pct)).toFixed(1) + '"/></svg><div><b>' + R.total24 + '</b><small>/ 24</small></div></div>' +
      '<div class="esRT"><h3>' + R.score75 + ' ball <small>(75 ballik tizim)</small></h3><p>' + esc(r.topic || '') + '</p></div></div>' +
      (R.summary ? '<div class="esSum">' + esc(R.summary).replace(/\n/g, '<br>') + '</div>' : '') +
      '<h4 class="esH">Mezonlar bo‘yicha</h4><div class="esCr">' + R.scores.map(function (c) {
        var full = c.score >= 2, errs = (c.errors || []).map(function (e) { return '<li>' + esc(Object.keys(e).map(function (k) { return e[k]; }).join(' — ')) + '</li>'; }).join('');
        return '<div class="esC' + (full ? ' ok' : '') + '"><button type="button" class="esCh"><span>' + c.criterion + '. ' + esc(c.name) + '</span><b>' + c.score + '/2</b></button><div class="esCb hidden">' + (c.reason ? '<p>' + esc(c.reason) + '</p>' : '') + (errs ? '<ul>' + errs + '</ul>' : (c.reason ? '' : '<p>Xato topilmadi.</p>')) + '</div></div>';
      }).join('') + '</div>' +
      (R.improvements && R.improvements.length ? '<h4 class="esH">Qanday yaxshilash mumkin</h4><ul class="esImp">' + R.improvements.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
      (ES.mock ? '<div class="esMockOk">✅ Esse balingiz <b>' + R.score75 + '</b> (75 ballik) mockka ulandi. Endi mock testini topshiring — umumiy natija avtomatik hisoblanadi.<button type="button" class="axBtn" id="esMk">Mockka qaytish</button></div>' : '') +
      '<button type="button" class="axBtn" id="esNew">Yangi esse tekshirish</button>';
    b.querySelector('.esCr').onclick = function (e) { var h = e.target.closest('.esCh'); if (h) h.nextElementSibling.classList.toggle('hidden'); };
    $('esNew').onclick = function () { ES.mock = null; ES.topic = ''; ES.text = ''; ES.res = null; essayWrite(); };
    if ($('esMk')) $('esMk').onclick = function () { openSection('mock'); };
  }
  function essayHistory() {
    var b = body('apkEssay'); ES.view = 'hist'; clearTimeout(ES.timer); loading(b);
    post('/api/ax/essay/history', {}).then(function (r) {
      if (!r || !r.ok) return err(b, r);
      if (!r.items.length) { b.innerHTML = '<div class="axEmpty eF">Hali tekshiruv yo‘q.</div><button type="button" class="axBtn" id="esBk">Esse yozish</button>'; $('esBk').onclick = essayWrite; return; }
      b.innerHTML = '<button type="button" class="axBtn" id="esBk">＋ Yangi esse</button><div class="esHist">' + r.items.map(function (x) {
        return '<button type="button" data-id="' + x.id + '"' + (x.status === 'ok' ? '' : ' class="bad"') + '><span>' + esc(x.topic) + '</span><small>' + fmtDate(x.created) + '</small><b>' + (x.status === 'ok' ? x.score75 + ' ball' : x.status === 'run' ? '…' : '✕') + '</b></button>';
      }).join('') + '</div>';
      $('esBk').onclick = function () { ES.res = null; essayWrite(); };
      b.querySelector('.esHist').onclick = function (e) {
        var x = e.target.closest('button'); if (!x) return; var id = +x.getAttribute('data-id');
        post('/api/ax/essay/get', { id: id }).then(function (r2) {
          if (r2 && r2.ok && r2.status === 'ok') { ES.res = r2; ES.view = 'result'; essayResult(r2); } else if (r2 && r2.status === 'run') { ES.job = id; ES.view = 'wait'; essayProgress(); } else say((r2 && r2.error) || 'Natija mavjud emas.');
        });
      };
    });
  }

  /* ---------- 6h. ESSE — yagona bo'lim: Tekshirish • Darslar • Qo'llanmalar • Namunalar ---------- */
  var LESSONS = [
    { t: 'Esse qanday baholanadi', m: 3, c: [
      ['p', 'Esse <b>12 ta mezon</b> bo‘yicha tekshiriladi. Har bir mezon 0 dan 2 ballgacha, jami <b>24 ball</b>. Bu ball keyin 75 ballik tizimga o‘tkaziladi.'],
      ['l', ['Mazmun: publitsistik uslub, ikkala qarash, shaxsiy qarash, dalillar', 'Tuzilish: kirish–asosiy qism–xulosa, mantiqiy qurilish, izchillik', 'Til: imlo, punktuatsiya, qo‘shimchalar, so‘z qo‘llash, leksik boylik, sheva va parazit so‘zlar']],
      ['tip', 'Eng ko‘p ball mazmun va tuzilishda yo‘qotiladi. Avval ularni mustahkamlang, keyin imloga o‘ting.'] ] },
    { t: 'Esse tuzilishi: 3 qism', m: 4, c: [
      ['p', '<b>Kirish</b> — mavzuning dolzarbligi va muammo qo‘yiladi (2–3 gap). Savol bilan yoki hayotiy kuzatish bilan boshlash mumkin.'],
      ['p', '<b>Asosiy qism</b> — uchta xatboshi: 1) birinchi qarash va dalil; 2) ikkinchi (qarama-qarshi) qarash va dalil; 3) shaxsiy qarash va dalil.'],
      ['p', '<b>Xulosa</b> — fikrlar jamlanadi, shaxsiy qarash qisqa va aniq takrorlanadi. Yangi dalil keltirilmaydi.'],
      ['tip', 'Har bir xatboshi bitta fikrni ochsin. Bir xatboshida ikki fikr aralashsa, mantiqiy qurilish mezonida ball ketadi.'] ] },
    { t: 'Ikki qarash va shaxsiy qarash', m: 4, c: [
      ['p', 'Mavzuda munozarali masala bo‘ladi. Siz <b>ikkala tomonning</b> fikrini adolatli ko‘rsatib, keyin <b>o‘z nuqtai nazaringizni</b> bildirasiz.'],
      ['l', ['Bir tomon: «Ba’zilar … deb hisoblaydi, chunki …»', 'Ikkinchi tomon: «Boshqalar esa … fikrda, ularning asosiy dalili …»', 'Shaxsiy qarash: «Menimcha, …, chunki …»']],
      ['tip', 'Ikkinchi qarashni «zaif» qilib ko‘rsatmang. U ham dalil bilan yoziladi, aks holda «ikkala qarash» mezoni to‘liq ball bermaydi.'] ] },
    { t: 'Dalillash: fikr → sabab → misol', m: 5, c: [
      ['p', 'Dalilsiz fikr — da’vo, xolos. Har bir fikrni quyidagi zanjir bilan yozing: <b>Fikr → Sabab → Misol → Mini-xulosa</b>.'],
      ['l', ['Hayotiy misol: kundalik kuzatuv, yaqin odamlar tajribasi', 'Tarixiy va adabiy misol: shaxs, voqea, asar qahramoni', 'Raqam va fakt: statistika, ma’lum hodisa', 'Mantiqiy asos: «agar … bo‘lsa, demak …»']],
      ['tip', 'Misolni aniq yozing: «ko‘pchilik» o‘rniga aniq voqea yoki shaxsni keltiring. Aniqlik dalilni kuchaytiradi.'] ] },
    { t: 'Publitsistik uslub', m: 3, c: [
      ['p', 'Esse — ommaviy-publitsistik matn: ravon, fikrga boy, lekin so‘zlashuv tilidan uzoq.'],
      ['l', ['Gaplar ravon va to‘liq bo‘lsin', 'Ortiqcha his-hayajon, chaqiriq va savol belgilarini ko‘paytirmang', 'Hayotiy fikrni ilmiy-ommabop ohangda bayon qiling', 'Maqol va hikmatlarni o‘rinli, bitta-ikkitadan ishlating']],
      ['tip', 'Matnni «og‘zaki gapirayotgandek» emas, «gazetada chop etiladigandek» yozing.'] ] },
    { t: 'Qolip so‘zlar va bog‘lovchi iboralar', m: 3, c: [
      ['p', 'Fikrlar o‘rtasidagi bog‘lanish matnni izchil qiladi. Vazifasiga qarab tanlang:'],
      ['l', ['Qarama-qarshilik: biroq, aksincha, shunga qaramay, bunga zid ravishda', 'Sabab: chunki, shu sababli, zero, buning oqibatida', 'Misol: masalan, xususan, buni quyidagi holat tasdiqlaydi', 'Xulosa: demak, shunday qilib, yuqoridagilardan ko‘rinadiki, xulosa qilib aytganda']],
      ['tip', 'Bitta bog‘lovchini ketma-ket takrorlamang. Takror — «izchillik va fikrlar takrori» mezonida ball ketishiga olib keladi.'] ] },
    { t: 'Leksik boylik va takrordan qochish', m: 3, c: [
      ['p', 'Bir so‘z matnda 3–4 martadan ko‘p takrorlansa, uni sinonim yoki ibora bilan almashtiring.'],
      ['l', ['Muhim → ahamiyatli, zarur, birlamchi', 'Odamlar → kishilar, fuqarolar, jamiyat a’zolari', 'Yaxshi → foydali, samarali, ibratli', 'Parazit so‘zlar («yani», «xullas», «mana») va sheva so‘zlaridan butunlay voz keching']],
      ['tip', 'Qo‘llanmalar bo‘limidagi «Sinonimlar» fayli aynan shu uchun. Uni oldindan o‘qib chiqing.'] ] },
    { t: 'Imlo, punktuatsiya va qo‘shimchalar', m: 4, c: [
      ['p', 'Bu uch mezon — «oson ball». Qoidalarni bilsangiz, ularni qo‘ldan chiqarmaysiz.'],
      ['l', ['Imlo: qo‘shma so‘zlar, ajratib va qo‘shib yoziladigan so‘zlar, tutuq belgisi, bosh harf', 'Punktuatsiya: ega-kesim orasida, ergash gapdan oldin, kiritma va ajratilgan bo‘laklarda vergul', 'Qo‘shimchalar: egalik, kelishik va kesimlik qo‘shimchalarining to‘g‘ri qo‘llanishi']],
      ['tip', 'Yozib bo‘lgach, matnni bir marta faqat vergullarga qarab, bir marta faqat imloga qarab o‘qing.'] ] },
    { t: 'Topshirishdan oldingi 60 soniyalik tekshiruv', m: 1, c: [
      ['l', ['Kirishda muammo qo‘yilganmi?', 'Ikkala qarash va shaxsiy qarash bor-mi?', 'Har bir fikrga misol keltirilganmi?', 'Xulosa yangi dalilsiz, qisqami?', 'Bir xil so‘z ko‘p takrorlanmadimi?', 'Parazit va sheva so‘zlar yo‘qmi?']],
      ['tip', 'Hammasi «ha» bo‘lsa — «Tekshirish» bo‘limiga o‘ting va AI baholashini oling.'] ] }
  ];
  var EH = { tab: 'learn', cache: {} };
  function lessonsDone() { try { return JSON.parse(localStorage.getItem('ms_esse_done') || '[]'); } catch (e) { return []; } }
  function lessonMark(i) { var d = lessonsDone(); if (d.indexOf(i) < 0) d.push(i); try { localStorage.setItem('ms_esse_done', JSON.stringify(d)); } catch (e) {} }
  function renderEsse() {
    var b = body('apkEsse'); setHeadR('apkEsse', ''); var TM = { today: 'learn', check: 'write', lib: 'learn', prac: 'learn', sample: 'learn', guide: 'learn' }; if (TM[EH.tab]) EH.tab = TM[EH.tab];
    b.innerHTML = '<div class="eTabs">' + [['learn', 'O‘rganish'], ['write', 'Yozish']].map(function (t) { return '<button type="button" data-t="' + t[0] + '"' + (EH.tab === t[0] ? ' class="on"' : '') + '>' + t[1] + '</button>'; }).join('') + '</div><div id="eBody"></div>';
    b.querySelector('.eTabs').onclick = function (e) { var x = e.target.closest('button'); if (!x) return; EH.tab = x.getAttribute('data-t'); renderEsse(); };
        ({ today: function (el) { (U.eToday || esseCheck)(el); }, learn: function (el) { (U.eLearn || esseLearn)(el); }, write: function (el) { (U.eWrite || esseCheck)(el); } })[(EH.tab === 'today' ? 'learn' : EH.tab) || 'learn']($('eBody'));
  }
  function esseCheck(el) {
    loading(el);
    Promise.all([post('/api/ax/essay/stats', {}), post('/api/ax/essay/topics', {}), post('/api/ax/essay/history', {})]).then(function (a) {
      var s = a[0] || {}, t = a[1] || {}, h = a[2] || {}, lim = t.limit || {};
      var trend = (s.last != null && s.prev != null) ? (s.last >= s.prev ? '▲ ' : '▼ ') + Math.abs(s.last - s.prev).toFixed(1) : '';
      el.innerHTML = '<div class="eCenter"><b>🎓 Markaz o‘quvchilari uchun — BEPUL</b><span>Markazimizda o‘qiydiganlar esseni to‘lovsiz, to‘g‘ridan-to‘g‘ri ustozga yuboradi.</span><button type="button" id="eCtr">📨 Esseni adminga yuborish</button></div>' +
        '<div class="eCta"><div><small>SUN’IY INTELLEKT</small><b>Essengizni 12 mezon bo‘yicha tekshiring</b><span>Natija bir necha soniyada: ball, xatolar va tavsiyalar</span></div><button type="button" id="eGo">Esse yozish</button><em>' + (lim.unlimited ? 'Admin: cheklovsiz' : (lim.left != null ? 'Bugun yana ' + lim.left + ' ta tekshiruv' : '')) + '</em></div>' +
        '<div class="eStats"><div><b>' + (s.count || 0) + '</b><small>tekshiruv</small></div><div><b>' + (s.avg != null ? s.avg : '—') + '</b><small>o‘rtacha ball</small></div><div><b>' + (s.best != null ? s.best : '—') + '</b><small>eng yuqori</small></div></div>' + (trend ? '<p class="eTrend">So‘nggi natija oldingisiga nisbatan ' + trend + ' ball</p>' : '') +
        '<h4 class="esH">So‘nggi natijalar</h4>' + ((h.items || []).length ? '<div class="esHist">' + h.items.slice(0, 4).map(function (x) { return '<button type="button" data-id="' + x.id + '"><span>' + esc(x.topic) + '</span><small>' + fmtDate(x.created) + '</small><b>' + (x.status === 'ok' ? x.score75 + ' ball' : '…') + '</b></button>'; }).join('') + '</div>' : '<div class="axEmpty sm">Hali esse tekshirilmagan. Birinchisini yozing!</div>');
      $('eGo').onclick = function () { openSection('apkEssay'); };
      if ($('eCtr')) $('eCtr').onclick = function () { var m = 'Assalomu alaykum! Men markaz o‘quvchisiman, esse tekshirtirmoqchiman. Esseni shu yerga yuboraman (matn, rasm yoki PDF).'; try { contactAuthor(m); } catch (x) { location.href = 'https://t.me/Sardor_Sayfullayev777?text=' + encodeURIComponent(m); } };
      var hs = el.querySelector('.esHist'); if (hs) hs.onclick = function (e) { var x = e.target.closest('button'); if (!x) return; post('/api/ax/essay/get', { id: +x.getAttribute('data-id') }).then(function (r2) { if (r2 && r2.ok && r2.status === 'ok') { ES.res = r2; ES.view = 'result'; openSection('apkEssay'); } else say('Natija mavjud emas.'); }); };
    });
  }
  U.eSamples = function (el) { esseSamples(el); };
  function esseLearn(el) {
    var done = lessonsDone();
    el.innerHTML = '<div class="axSum"><b>' + done.length + '/' + LESSONS.length + '</b> dars o‘qildi<div class="axBar"><i style="width:' + Math.round(done.length / LESSONS.length * 100) + '%"></i></div></div><div class="eLs">' + LESSONS.map(function (l, i) {
      var lkL = i >= 3 && U.locked && U.locked();
      return '<div class="eL' + (done.indexOf(i) >= 0 ? ' ok' : '') + (lkL ? ' lkL' : '') + '" data-i="' + i + '"><button type="button" class="eLh"><i>' + (lkL ? '🔒' : (done.indexOf(i) >= 0 ? '✓' : i + 1)) + '</i><span><b>' + esc(l.t) + '</b><small>' + l.m + ' daqiqa o‘qish</small></span></button><div class="eLb hidden">' + l.c.map(function (x) {
        if (x[0] === 'p') return '<p>' + x[1] + '</p>'; if (x[0] === 'l') return '<ul>' + x[1].map(function (y) { return '<li>' + y + '</li>'; }).join('') + '</ul>';
        return '<div class="eTip"><b>Maslahat</b>' + x[1] + '</div>';
      }).join('') + '<button type="button" class="eDone">' + (done.indexOf(i) >= 0 ? 'O‘qilgan' : 'O‘qidim ✓') + '</button></div></div>';
    }).join('') + '</div>';
    el.querySelector('.eLs').onclick = function (e) {
      var card = e.target.closest('.eL'); if (!card) return; var i = +card.getAttribute('data-i');
      if (e.target.closest('.eDone')) { lessonMark(i); esseLearn(el); try { U.say('Dars o‘qilgan deb belgilandi'); } catch (x) {} return; }
      if (card.classList.contains('lkL')) { if (U.paywall) U.paywall('sec', 'essewin'); return; }
      if (e.target.closest('.eLh')) card.querySelector('.eLb').classList.toggle('hidden');
    };
  }
  function esseGuide(el) {
    el.innerHTML = '<button type="button" class="eBig" id="eGd"><i>' + ic('book', 22) + '</i><span><b>Ekspert esse qo‘llanmasi</b><small>Asosiy qo‘llanma — ilova ichida o‘qiladi</small></span><u>›</u></button><button type="button" class="eBig" id="eVd"><i>' + ic('video', 22) + '</i><span><b>Esse videodarslari</b><small>Qadamma-qadam tushuntirish</small></span><u>›</u></button>' + (isAdmin() ? '<button type="button" class="eBig sm" id="eAdmM"><i>' + ic('layers', 20) + '</i><span><b>Admin: materiallarni boshqarish</b></span><u>›</u></button>' : '') + '<h4 class="esH">Qo‘shimcha materiallar</h4><div id="eMat"><div class="axEmpty sm">⏳ Yuklanmoqda…</div></div>';
    $('eGd').onclick = function () { window.apkOpenDoc({ kind: 'eguide', id: 1 }); };
    $('eVd').onclick = function () { openSection('apkVideos'); };
    if ($('eAdmM')) $('eAdmM').onclick = function () { EH.raw = true; openSection('essewin'); EH.raw = false; };
    apiFetch(apiUrl('/api/books/list?sec=esse'), { cache: 'no-store' }).then(function (x) { return x.json(); }).then(function (r) {
      var m = $('eMat'); if (!m) return; var it = (r && r.items) || [];
      if (!it.length) { m.innerHTML = '<div class="axEmpty sm">Qo‘shimcha materiallar tez orada qo‘shiladi.</div>'; return; }
      m.innerHTML = it.map(function (x) { return '<button type="button" class="eBig sm" data-n="' + x.n + '"><i>' + ic('layers', 20) + '</i><span><b>' + esc(x.title || ('Material ' + x.n)) + '</b></span><u>›</u></button>'; }).join('');
      m.onclick = function (e) { var x = e.target.closest('button[data-n]'); if (!x) return; try { COLL.esse = r; openBook(+x.getAttribute('data-n'), 'esse'); } catch (er) { say('Ochib bo‘lmadi.'); } };
    }).catch(function () { var m = $('eMat'); if (m) m.innerHTML = '<div class="axEmpty sm">Yuklab bo‘lmadi.</div>'; });
  }
  U.eCheck = esseCheck;
  function esseSamples(el) {
    loading(el);
    post('/api/ax/esse/samples', {}).then(function (r) {
      if (!r || !r.ok) return err(el, r); EH.samples = r.items;
      el.innerHTML = (isAdmin() ? '<button type="button" class="axBtn" id="eAdd">＋ Namuna qo‘shish</button>' : '') + (r.items.length ? '<div class="eSm">' + r.items.map(function (x) {
        return '<button type="button" data-id="' + x.id + '"' + (x.lock ? ' class="lkC" data-lk="1"' : '') + '><b>' + (x.lock ? '🔒 ' : '') + esc(x.title) + '</b><small>' + esc(x.topic || '') + '</small>' + (x.score ? '<em>' + esc(x.score) + '</em>' : '') + '</button>';
      }).join('') + '</div>' : '<div class="axEmpty">📝 Namunaviy esselar tez orada qo‘shiladi.</div>');
      if ($('eAdd')) $('eAdd').onclick = function () { sampleForm(null); };
      var g = el.querySelector('.eSm'); if (g) g.onclick = function (e) { var x = e.target.closest('button'); if (!x) return; if (x.getAttribute('data-lk')) { if (U.paywall) U.paywall('sec', 'essewin'); return; } sampleView(+x.getAttribute('data-id')); };
    });
  }
  function sampleView(id) {
    var it = (EH.samples || []).filter(function (x) { return x.id === id; })[0]; if (!it) return; var el = $('eBody');
    el.innerHTML = '<button type="button" class="eBack">‹ Namunalar</button><article class="eArt"><small>NAMUNAVIY ESSE' + (it.score ? ' • ' + esc(it.score) : '') + '</small><h3>' + esc(it.title) + '</h3>' + (it.topic ? '<p class="eTopic">' + esc(it.topic) + '</p>' : '') + it.text.split(/\n+/).map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') + '</article>' +
      (it.note ? '<div class="eTip"><b>Nima uchun yaxshi yozilgan</b>' + esc(it.note).replace(/\n/g, '<br>') + '</div>' : '') +
      (isAdmin() ? '<div class="eAdm"><button type="button" id="eEd">✏️ Tahrirlash</button><button type="button" id="eDl">🗑 O‘chirish</button></div>' : '');
    el.querySelector('.eBack').onclick = function () { esseSamples(el); };
    if (isAdmin()) { $('eEd').onclick = function () { sampleForm(it); }; $('eDl').onclick = function () { if (confirm('O‘chirilsinmi?')) post('/api/ax/admin/esse/del', { id: id }).then(function () { esseSamples(el); }); }; }
  }
  function sampleForm(it) {
    var el = $('eBody'); it = it || {};
    el.innerHTML = '<button type="button" class="eBack">‹ Bekor qilish</button><label class="axLb">Sarlavha</label><input id="sfT" value="' + esc(it.title || '') + '"><label class="axLb">Mavzu</label><textarea id="sfP" rows="2">' + esc(it.topic || '') + '</textarea><label class="axLb">Ball (ixtiyoriy, masalan: 24/24)</label><input id="sfS" value="' + esc(it.score || '') + '"><label class="axLb">Esse matni</label><textarea id="sfX" rows="12">' + esc(it.text || '') + '</textarea><label class="axLb">Nima uchun yaxshi (ixtiyoriy)</label><textarea id="sfN" rows="4">' + esc(it.note || '') + '</textarea><button type="button" class="axBtn" id="sfOk">Saqlash</button>';
    el.querySelector('.eBack').onclick = function () { esseSamples(el); };
    $('sfOk').onclick = function () { post('/api/ax/admin/esse/save', { id: it.id || 0, title: $('sfT').value, topic: $('sfP').value, score: $('sfS').value, text: $('sfX').value, note: $('sfN').value }).then(function (r) { if (r && r.ok) esseSamples(el); else say((r && r.error) || 'Xatolik'); }); };
  }
  var _osH = window.openSection;
  window.openSection = function (id) { if (!EH.raw && (id === 'expert' || id === 'essewin' || id === 'esse')) id = 'apkEsse'; return _osH.call(this, id); };

  /* ---------- 6k. Nazariy ma'lumotlar (Mumtoz adabiyot) — shisha panelli premium fon ---------- */
  /* v158: Mumtoz tahlil maktabi — rasmli slaydlar (she'riy san'atlar, g'azal tahlili) + admin qo'shgan qismlar */
  var THEORY = [];
  function sv(inner) { return '<svg class="thSv" viewBox="0 0 240 140" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><linearGradient id="gA" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe9a8"/><stop offset="1" stop-color="#f2b632"/></linearGradient><linearGradient id="gB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#bfe0ff"/><stop offset="1" stop-color="#5b9be8"/></linearGradient><radialGradient id="gC" cx=".35" cy=".3"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#9ec7f7"/></radialGradient></defs>' + inner + '</svg>'; }
  var G = 'fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"';
  var ART_SVG = {
    tashbeh: sv('<circle cx="62" cy="70" r="34" fill="url(#gC)"/><circle cx="178" cy="70" r="30" fill="url(#gA)"/><path d="M100 70h38" ' + G + '/><path d="M130 62l8 8-8 8" ' + G + '/><text x="119" y="56" fill="#fff" font-size="13" font-weight="700" text-anchor="middle">kabi</text>'),
    istiora: sv('<circle cx="120" cy="64" r="36" fill="url(#gA)"/><path d="M70 40q50-30 100 0v78q-50-16-100 0z" fill="#ffffff55" stroke="#fff" stroke-width="2"/><path d="M90 50q30 30 60 0" ' + G + '/>'),
    mubolag: sv('<path d="M10 128L90 28l50 60 40-44 55 84z" fill="url(#gB)" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/><circle cx="214" cy="30" r="14" fill="url(#gA)"/><circle cx="26" cy="112" r="6" fill="#fff"/><path d="M26 118v10M20 124h12" ' + G + '/>'),
    tazod: sv('<circle cx="64" cy="70" r="32" fill="url(#gA)"/><path d="M168 38a32 32 0 1 0 0 64a24 24 0 1 1 0-64z" fill="url(#gC)"/><path d="M104 70h32M112 62l-8 8 8 8M128 62l8 8-8 8" ' + G + '/>'),
    tajnis: sv('<rect x="22" y="30" width="86" height="80" rx="14" fill="#ffffff2a" stroke="#fff" stroke-width="2"/><rect x="132" y="30" width="86" height="80" rx="14" fill="#ffffff2a" stroke="#fff" stroke-width="2"/><text x="65" y="78" fill="#fff" font-size="26" font-weight="800" text-anchor="middle">ot</text><text x="175" y="78" fill="#ffe9a8" font-size="26" font-weight="800" text-anchor="middle">ot</text><text x="65" y="100" fill="#fff" font-size="11" text-anchor="middle">hayvon</text><text x="175" y="100" fill="#fff" font-size="11" text-anchor="middle">ism</text><text x="120" y="75" fill="#fff" font-size="22" text-anchor="middle">=</text>'),
    talmeh: sv('<path d="M30 100l50-62 40 40 30-26 60 48z" fill="url(#gB)" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/><path d="M110 40c-8-14-26-6-18 8l18 18 18-18c8-14-10-22-18-8z" fill="url(#gA)" stroke="#fff" stroke-width="2"/><text x="120" y="128" fill="#fff" font-size="12" font-weight="700" text-anchor="middle">voqea · shaxs · afsona</text>'),
    husn: sv('<path d="M120 124V70" ' + G + '/><path d="M120 74c-30-4-44-30-34-52 14 10 26 20 34 34 8-14 20-24 34-34 10 22-4 48-34 52z" fill="url(#gA)" stroke="#fff" stroke-width="2"/><circle cx="120" cy="52" r="5" fill="#7a3b00"/><rect x="156" y="14" width="68" height="30" rx="14" fill="#ffffff33" stroke="#fff" stroke-width="2"/><text x="190" y="34" fill="#fff" font-size="13" font-weight="700" text-anchor="middle">chunki…</text>'),
    irsoli: sv('<rect x="48" y="22" width="144" height="96" rx="14" fill="#ffffff2a" stroke="#fff" stroke-width="2"/><text x="82" y="76" fill="url(#gA)" font-size="56" font-weight="800" font-family="Georgia,serif">“</text><path d="M110 56h62M110 74h50M110 92h58" ' + G + '/>'),
    tanosub: sv('<circle cx="120" cy="70" r="14" fill="url(#gA)"/><circle cx="56" cy="40" r="11" fill="url(#gC)"/><circle cx="188" cy="36" r="9" fill="#fff"/><circle cx="70" cy="108" r="9" fill="#fff"/><circle cx="182" cy="106" r="12" fill="url(#gC)"/><path d="M120 70L56 40M120 70l68-34M120 70L70 108M120 70l62 36" ' + G + '/>'),
    tashxis: sv('<path d="M120 128V84" stroke="#fff" stroke-width="5" stroke-linecap="round"/><circle cx="120" cy="58" r="34" fill="url(#gC)"/><circle cx="108" cy="52" r="4" fill="#0c3b6e"/><circle cx="132" cy="52" r="4" fill="#0c3b6e"/><path d="M106 68q14 12 28 0" ' + G + '/><path d="M20 40h50M30 56h36M24 72h44" ' + G + '/>'),
    iyhom: sv('<circle cx="120" cy="104" r="12" fill="url(#gA)"/><path d="M120 92V70M120 70L70 36M120 70l50-34" ' + G + '/><circle cx="64" cy="32" r="12" fill="url(#gC)"/><circle cx="176" cy="32" r="12" fill="url(#gA)"/><text x="120" y="130" fill="#fff" font-size="12" font-weight="700" text-anchor="middle">ikki ma’no</text>'),
    takrir: sv('<circle cx="52" cy="70" r="24" fill="url(#gA)"/><circle cx="120" cy="70" r="24" fill="url(#gA)" opacity=".8"/><circle cx="188" cy="70" r="24" fill="url(#gA)" opacity=".55"/><path d="M80 70h12M148 70h12" ' + G + '/>'),
    bayt: sv('<rect x="30" y="18" width="180" height="104" rx="14" fill="#ffffff26" stroke="#fff" stroke-width="2"/><path d="M52 44h136M52 62h136" stroke="#ffe9a8" stroke-width="4" stroke-linecap="round"/><path d="M52 90h136M52 108h110" ' + G + ' opacity=".6"/><text x="206" y="58" fill="#fff" font-size="11" text-anchor="end"></text>'),
    matla: sv('<rect x="30" y="18" width="180" height="104" rx="14" fill="#ffffff26" stroke="#fff" stroke-width="2"/><path d="M52 40h136M52 58h136" stroke="#ffe9a8" stroke-width="5" stroke-linecap="round"/><path d="M52 84h136M52 102h136" ' + G + ' opacity=".45"/><path d="M200 34q8 15 0 30" stroke="#ffe9a8" stroke-width="3" fill="none"/>'),
    maqta: sv('<rect x="30" y="18" width="180" height="104" rx="14" fill="#ffffff26" stroke="#fff" stroke-width="2"/><path d="M52 40h136M52 58h136" ' + G + ' opacity=".45"/><path d="M52 84h136M52 102h136" stroke="#ffe9a8" stroke-width="5" stroke-linecap="round"/><rect x="132" y="92" width="62" height="22" rx="11" fill="url(#gA)"/><text x="163" y="108" fill="#5a3a00" font-size="11" font-weight="800" text-anchor="middle">taxallus</text>'),
    qofiya: sv('<path d="M30 46h180M30 94h180" stroke="#fff" stroke-width="2.4" opacity=".5"/><rect x="132" y="30" width="46" height="30" rx="10" fill="url(#gA)"/><rect x="186" y="30" width="30" height="30" rx="10" fill="#ffffff3a" stroke="#fff" stroke-width="2"/><rect x="132" y="78" width="46" height="30" rx="10" fill="url(#gA)"/><rect x="186" y="78" width="30" height="30" rx="10" fill="#ffffff3a" stroke="#fff" stroke-width="2"/><text x="155" y="50" fill="#5a3a00" font-size="12" font-weight="800" text-anchor="middle">qofiya</text><text x="201" y="50" fill="#fff" font-size="11" font-weight="800" text-anchor="middle">radif</text><text x="155" y="98" fill="#5a3a00" font-size="12" font-weight="800" text-anchor="middle">qofiya</text><text x="201" y="98" fill="#fff" font-size="11" font-weight="800" text-anchor="middle">radif</text>'),
    reja: sv('<path d="M40 112V30" stroke="#fff" stroke-width="3" stroke-linecap="round"/><g fill="url(#gA)"><circle cx="40" cy="36" r="9"/><circle cx="40" cy="62" r="9"/><circle cx="40" cy="88" r="9"/></g><path d="M62 36h130M62 62h104M62 88h116" ' + G + '/>')
  };
  var SAN = [
    { k: /tashbeh/i, i: 'tashbeh', t: 'Tashbeh', d: 'Bir narsani boshqasiga o‘xshatish. Odatda «kabi, dek, singari» kabi vositalar keladi.', ex: 'Yuzi oy kabi charaqlar.' },
    { k: /istiora/i, i: 'istiora', t: 'Istiora', d: 'O‘xshatish vositasiz, bir narsa nomini boshqasi o‘rnida ko‘chma ma’noda qo‘llash.', ex: 'Oy pardaga kirdi (oy — go‘zal yor).' },
    { k: /mubolag/i, i: 'mubolag', t: 'Mubolag‘a', d: 'Narsa-hodisaning belgisini haddan ziyod bo‘rttirib tasvirlash.', ex: 'Shomi g‘am yog‘dirdimu ohim shafaqni su qilib — Navoiy' },
    { k: /tazod/i, i: 'tazod', t: 'Tazod', d: 'Ma’nosi bir-biriga zid so‘zlarni yonma-yon qo‘llash.', ex: 'Tashi oq, ichi qora.' },
    { k: /tajnis/i, i: 'tajnis', t: 'Tajnis', d: 'Shakli bir xil, ma’nosi har xil so‘zlarni (omonimlarni) qo‘llash.', ex: 'ot (hayvon) — ot (ism)' },
    { k: /talmeh/i, i: 'talmeh', t: 'Talmeh', d: 'Mashhur tarixiy yoki afsonaviy voqea, shaxsga ishora qilish.', ex: 'Farhod, Shirin, Majnun, Layli kabi nomlarga ishora.' },
    { k: /husni/i, i: 'husn', t: 'Husni ta’lil', d: 'Hodisaning haqiqiy sababi o‘rniga go‘zal, shoirona sabab keltirish.', ex: 'Lola yuragida dog‘ bor — u yor yuziga havas qilgan.' },
    { k: /irsoli/i, i: 'irsoli', t: 'Irsoli masal', d: 'Fikrni isbotlash uchun she’rda maqol yoki hikmatli gap keltirish.', ex: 'Yaxshi so‘z — jon ozig‘i.' },
    { k: /tanosub/i, i: 'tanosub', t: 'Tanosub', d: 'Ma’no jihatdan bir doiraga mansub so‘zlarni uyg‘un qo‘llash.', ex: 'oy, yulduz, osmon, tun' },
    { k: /tashxis/i, i: 'tashxis', t: 'Tashxis', d: 'Jonsiz narsa yoki tabiat hodisasiga insonga xos xususiyat berish (jonlantirish).', ex: 'Shamol shivirlab sirlarini aytdi.' },
    { k: /iyhom/i, i: 'iyhom', t: 'Iyhom', d: 'Ikki ma’noli so‘zni qo‘llash: yaqin ma’no ham, uzoq ma’no ham tushuniladi.', ex: '' },
    { k: /takrir/i, i: 'takrir', t: 'Takrir', d: 'Ta’sirni kuchaytirish uchun so‘z yoki iborani takrorlash.', ex: 'Kel, ey bahor, kel!' }
  ];
  var GAZ = [
    { i: 'bayt', t: 'Bayt va misra', d: 'G‘azal baytlardan tuziladi. Har bir bayt ikki misradan iborat va ma’no jihatdan nisbatan tugal bo‘ladi.', ex: '' },
    { i: 'matla', t: 'Matla’', d: 'G‘azalning birinchi bayti. Uning ikkala misrasi ham qofiyadosh bo‘ladi.', ex: '' },
    { i: 'maqta', t: 'Maqta’', d: 'G‘azalning oxirgi bayti. Unda odatda shoirning taxallusi keladi.', ex: 'Nomavu qosid bila topmas Navoiy dardi sharh — taxallus: Navoiy' },
    { i: 'qofiya', t: 'Qofiya va radif', d: 'Qofiya — misra oxiridagi uyg‘un tovushlar. Radif — qofiyadan keyin aynan takrorlanadigan so‘z yoki ibora.', ex: '' },
    { i: 'reja', t: 'Tahlil tartibi', d: '1) muallif va mavzu 2) matla’ va maqta’ 3) qofiya va radif 4) she’riy san’atlar 5) baytlar mazmuni 6) asosiy g‘oya.', ex: '' }
  ];
  var TH = { g: 'san', i: 0, bg: 'blue', parts: [], san: [], loaded: false, dir: 1 };
  var THBG = [['blue', 'Moviy'], ['violet', 'Binafsha'], ['green', 'Yashil'], ['gold', 'Qadimiy']];
  function fmtLine(t) { return esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); }
  function parsePart(text) {   // oddiy yozuv: bo'sh qator — yangi xatboshi; «- » — ro'yxat; «! » — maslahat; **qalin**
    var out = [], list = null;
    String(text || '').split(/\r?\n/).forEach(function (ln) {
      var t = ln.trim();
      if (/^[-•]\s+/.test(t)) { if (!list) { list = []; out.push(['l', list]); } list.push(fmtLine(t.replace(/^[-•]\s+/, ''))); return; }
      list = null; if (!t) return;
      if (/^!\s*/.test(t)) out.push(['tip', fmtLine(t.replace(/^!\s*/, ''))]); else out.push(['p', fmtLine(t)]);
    });
    return out;
  }
  function slide(x) {   // {i, t, d, ex} -> kontent
    var c = [['p', esc(x.d)]]; if (x.ex) c.push(['ex', esc(x.ex)]); return { t: x.t, ico: x.i, c: c };
  }
  function thTopics() {
    if (TH.g === 'san') return SAN.map(function (x) {
      var sv_ = TH.san.filter(function (y) { return x.k.test(y.art || ''); })[0];   // serverdagi (admin/Telegram) matn bo'lsa — o'sha ustun
      var s = slide(x); if (sv_ && sv_.text) s.c = parsePart(sv_.text); return s;
    });
    if (TH.g === 'gaz') return GAZ.map(slide);
    return TH.parts.map(function (x) { return { t: x.title, c: parsePart(x.text), id: x.id, raw: x }; });
  }
  function thLoad(cb) {
    Promise.all([post('/api/ax/school/parts', {}).catch(function () { return {}; }),
      apiFetch(apiUrl('/api/akad/theory'), { cache: 'no-store' }).then(function (r) { return r.json(); }).catch(function () { return {}; })]).then(function (a) {
      TH.parts = (a[0] && a[0].items) || []; TH.san = ((a[1] && a[1].items) || []).filter(function (x) { return !x.locked && x.text; }); TH.loaded = true; cb();
    });
  }
  function renderTheory() {
    setHeadR('apkTheory', isAdmin() ? '<button type="button" class="axPlus" id="thAdd">＋ Qism</button>' : '');
    if ($('thAdd')) $('thAdd').onclick = function () { thForm(null); };
    var b = body('apkTheory'); if (!TH.loaded) { loading(b); thLoad(drawTheory); } else drawTheory();
  }
  function drawTheory() {
    var b = body('apkTheory'); try { TH.bg = localStorage.getItem('ms_th') || 'blue'; } catch (e) {}
    if (!THBG.some(function (x) { return x[0] === TH.bg; })) TH.bg = 'blue';
    var groups = [['san', 'She’riy san’atlar'], ['gaz', 'G‘azal tahlili']]; if (TH.parts.length || isAdmin()) groups.push(['adm', 'Qo‘shimcha']);
    if (!groups.some(function (g) { return g[0] === TH.g; })) TH.g = 'san';
    var list = thTopics(); if (TH.i >= list.length) TH.i = Math.max(0, list.length - 1); var d = list[TH.i];
    var body_ = !d ? '<div class="axEmpty eB">Hozircha qism yo‘q.' + (isAdmin() ? '<br><small>Yuqoridagi «＋ Qism» tugmasi bilan qo‘shing.</small>' : '') + '</div>' :
      '<article class="thPanel thIn' + (TH.dir < 0 ? ' back' : '') + '"><small>MUMTOZ TAHLIL MAKTABI • ' + (TH.i + 1) + '/' + list.length + '</small>' + (d.ico && ART_SVG[d.ico] ? '<div class="thArt">' + ART_SVG[d.ico] + '</div>' : '') + '<h3>' + esc(d.t) + '</h3>' + d.c.map(function (x) {
        if (x[0] === 'p') return '<p>' + x[1] + '</p>'; if (x[0] === 'l') return '<ul>' + x[1].map(function (y) { return '<li>' + y + '</li>'; }).join('') + '</ul>';
        if (x[0] === 'ex') return '<div class="thEx"><b>Misol</b>' + x[1] + '</div>';
        return '<div class="thTip"><b>Maslahat</b>' + x[1] + '</div>';
      }).join('') + (isAdmin() && d.id ? '<div class="thAdm"><button type="button" data-e="1">✏️ Tahrirlash</button><button type="button" data-x="1">🗑 O‘chirish</button></div>' : '') +
      '<div class="thNav"><button type="button" data-n="-1"' + (TH.i ? '' : ' disabled') + '>‹ Oldingi</button><button type="button" data-n="1"' + (TH.i < list.length - 1 ? '' : ' disabled') + '>Keyingi ›</button></div></article>';
    b.innerHTML = '<div class="thWrap" style="background-image:url(img/th_' + TH.bg + '.jpg)">' +
      '<div class="thGrp">' + groups.map(function (g) { return '<button type="button" data-g="' + g[0] + '"' + (TH.g === g[0] ? ' class="on"' : '') + '>' + g[1] + '</button>'; }).join('') + '</div>' +
      '<div class="thTabs">' + list.map(function (x, i) { return '<button type="button" data-i="' + i + '"' + (i === TH.i ? ' class="on"' : '') + '>' + esc(x.t) + '</button>'; }).join('') + '</div>' + body_ +
      '<div class="thDots">' + THBG.map(function (x) { return '<button type="button" data-bg="' + x[0] + '" class="' + x[0] + (x[0] === TH.bg ? ' on' : '') + '" aria-label="' + x[1] + '"></button>'; }).join('') + '</div></div>';
    var on = b.querySelector('.thTabs .on'); if (on && on.scrollIntoView) { try { on.scrollIntoView({ inline: 'center', block: 'nearest' }); } catch (e) {} }
    function go(n) { var ni = Math.max(0, Math.min(list.length - 1, TH.i + n)); if (ni === TH.i) return; TH.dir = n; TH.i = ni; drawTheory(); }
    var sx = null; b.ontouchstart = function (e) { sx = e.touches[0].clientX; }; b.ontouchend = function (e) { if (sx == null) return; var dx = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(dx) > 60 && !e.target.closest('.thTabs')) go(dx < 0 ? 1 : -1); };
    b.onclick = function (e) {
      var t = e.target.closest('button'); if (!t) return;
      if (t.hasAttribute('data-e')) { thForm(d.raw); return; }
      if (t.hasAttribute('data-x')) { if (confirm('«' + d.t + '» o‘chirilsinmi?')) post('/api/ax/admin/school/del', { id: d.id }).then(function () { TH.i = 0; TH.loaded = false; renderTheory(); }); return; }
      if (t.hasAttribute('data-g')) { TH.g = t.getAttribute('data-g'); TH.i = 0; TH.dir = 1; }
      else if (t.hasAttribute('data-i')) { var ni = +t.getAttribute('data-i'); TH.dir = ni >= TH.i ? 1 : -1; TH.i = ni; }
      else if (t.hasAttribute('data-n')) { go(+t.getAttribute('data-n')); var w = b.querySelector('.thPanel'); if (w) w.scrollIntoView({ block: 'start' }); return; }
      else if (t.hasAttribute('data-bg')) { TH.bg = t.getAttribute('data-bg'); try { localStorage.setItem('ms_th', TH.bg); } catch (x) {} } else return;
      drawTheory();
    };
  }
  function thForm(it) {
    var b = body('apkTheory'); it = it || {};
    b.innerHTML = '<button type="button" class="eBack" id="thBk">‹ Bekor qilish</button><h4 class="esH">' + (it.id ? 'Qismni tahrirlash' : 'Yangi qism') + '</h4><label class="axLb">Sarlavha</label><input id="tfT" maxlength="120" value="' + esc(it.title || '') + '"><label class="axLb">Matn</label><textarea id="tfX" rows="14" placeholder="Oddiy matn yozing.&#10;- bilan boshlangan qator — ro‘yxat&#10;! bilan boshlangan qator — maslahat&#10;**shunday** — qalin">' + esc(it.text || '') + '</textarea><p class="axDesc">Bo‘sh qator — yangi xatboshi. Yangi qism «Asosiy nazariya» oxiriga qo‘shiladi.</p><button type="button" class="axBtn" id="tfOk">Saqlash</button>';
    $('thBk').onclick = drawTheory;
    $('tfOk').onclick = function () { post('/api/ax/admin/school/save', { id: it.id || 0, title: $('tfT').value, text: $('tfX').value }).then(function (r) { if (r && r.ok) { TH.loaded = false; if (!it.id) { TH.g = 'adm'; TH.i = 9999; } renderTheory(); } else say((r && r.error) || 'Xatolik'); }); };
  }
  // Mumtoz tahlil maktabi (akad.js) ichidagi «Nazariya kartalari» va yangi karta — ilovada shu sahifani ochadi (Telegram Mini App'dagi akad.js o'zgarmaydi)
  window.akadTheory = function () { TH.g = 'san'; TH.i = 0; TH.loaded = false; openSection('apkTheory'); };
  (function () {
    var tgt = null;
    function inject() {
      var r = document.getElementById('akadBody'); if (!r || !r.querySelector('.akHero') || r.querySelector('.thCardMine')) return;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'akCard thCardMine';
      b.innerHTML = '<div class="akRow"><b>📘 Nazariya</b><span class="akTag">Yangi</span></div><div class="muted" style="margin-top:6px">She’riy san’atlar va g‘azal tahlili — rasmli slaydlar.</div>';
      b.onclick = function () { window.akadTheory(); };
      var hero = r.querySelector('.akHero'); hero.insertAdjacentElement('afterend', b);
    }
    var mo = new MutationObserver(function () { inject(); });
    var t = setInterval(function () { var r = document.getElementById('akadBody'); if (r) { clearInterval(t); mo.observe(r, { childList: true }); inject(); } }, 500);
  })();

  /* ---------- 6j. Rasmli bannerlar va bo'lim sarlavhalari ---------- */
  // Rasm qo'yish: miniapp/img/hero_<bo'lim>.webp (yoki .jpg/.png). Rasm bo'lmasa — 3D uslubidagi chizma ko'rinadi.
  var HERO = {
    books: ['Badiiy asarlar', 'O‘zbek adabiyotining durdonalari: mazmun, obrazlar, testlar', 'book', ['#d9760b', '#f5a940']],
    gazal: ['Mumtoz adabiyot', 'G‘azal tahlili, she’riy san’atlar, tabdil', 'feather', ['#8a3fb5', '#c07be0']],
    essewin: ['Esse', 'Tekshirish, darslar, qo‘llanma va namunalar', 'pen', ['#0b0e92', '#3239c3']],
    apkEsse: ['Esse', 'Qo‘llanmalar, namunalar va yozish', 'pen', ['#0b0e92', '#3239c3']],
    attestwin: ['Attestatsiya tayyorlov', 'Darslar, testlar va manbalar', 'award', ['#2a6fd1', '#63a3f5']],
    dicts: ['Lug‘atlar', 'Paronim, sinonim, omonim — kartochkalar bilan', 'layers', ['#0f2e8d', '#2c53b6']],
    mashq: ['Mashq', 'Har kuni oz-ozdan — natija sezilarli', 'target', ['#5b4bd6', '#8f7cf0']],
    apkVideos: ['Videodarslar', 'Bosqichma-bosqich video kurs', 'video', ['#d6405a', '#f07a8c']],
    apkEssay: ['AI esse tekshiruvi', '12 mezon bo‘yicha darrov natija', 'pen', ['#0b0e92', '#3239c3']],
    akad: ['Mumtoz tahlil maktabi', 'Tabdil, she’riy san’atlar, nazariya va testlar', 'feather', ['#8a3fb5', '#c07be0']],
    apkTheory: ['Nazariya', 'Mumtoz tahlil maktabi darslari', 'book', ['#2a6fd1', '#63a3f5']],
    apkRoad: ['Yo‘l xaritasi', 'Imtihongacha bosqichma-bosqich', 'route', ['#0f2e8d', '#2c53b6']]
  };
  function illus(icon, c1, c2) {
    var id = 'g' + Math.random().toString(36).slice(2, 7);
    return '<svg class="axIl" viewBox="0 0 200 160" aria-hidden="true"><defs><linearGradient id="' + id + 'a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + c2 + '"/><stop offset="1" stop-color="' + c1 + '"/></linearGradient><linearGradient id="' + id + 'b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient><radialGradient id="' + id + 'c" cx=".35" cy=".3"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="' + c2 + '"/></radialGradient></defs>' +
      '<ellipse cx="108" cy="146" rx="62" ry="9" fill="#000" opacity=".22"/><g transform="translate(46 18) rotate(-8 60 60)"><rect x="6" y="10" width="112" height="112" rx="28" fill="#000" opacity=".18"/><rect width="112" height="112" rx="28" fill="url(#' + id + 'a)"/><rect width="112" height="60" rx="28" fill="url(#' + id + 'b)"/>' +
      '<g transform="translate(26 26) scale(2.5)" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" opacity=".96">' + (U.icons[icon] || '') + '</g></g>' +
      '<circle cx="30" cy="40" r="13" fill="url(#' + id + 'c)" opacity=".9"/><circle cx="176" cy="30" r="8" fill="url(#' + id + 'c)" opacity=".8"/><circle cx="168" cy="118" r="11" fill="url(#' + id + 'c)" opacity=".85"/></svg>';
  }
  function addHero(id) {
    var h = HERO[id], m = $(id); if (!h || !m) return;
    var host = m.classList.contains('axPage') ? m : m;
    if (m.querySelector('.axHero')) return;
    var d = document.createElement('div'); d.className = 'axHero'; d.style.setProperty('--h1', h[3][0]); d.style.setProperty('--h2', h[3][1]);
    d.innerHTML = '<div class="axHeroT"><small>' + (id === 'apkEssay' ? 'Sun’iy intellekt' : 'Bo‘lim') + '</small><b>' + esc(h[0]) + '</b><span>' + esc(h[1]) + '</span></div><div class="axHeroI">' + illus(h[2], h[3][0], h[3][1]) + '</div>';
    var anchor = m.querySelector('.axHead') || m.querySelector('.back'); if (anchor) anchor.insertAdjacentElement('afterend', d); else m.insertBefore(d, m.firstChild);
    var exts = ['webp', 'jpg', 'png'], k = 0, img = new Image();
    function tryNext() { if (k >= exts.length) return; img.src = 'img/hero_' + id + '.' + exts[k++]; }
    img.onload = function () { d.classList.add('hasImg'); d.style.setProperty('--himg', 'url(' + img.src + ')'); };
    img.onerror = tryNext; tryNext();
  }
  var _os2 = window.openSection;
  window.openSection = function (id) { if (!EH.raw && (id === 'expert' || id === 'essewin' || id === 'esse')) id = 'apkEsse'; var r = _os2.call(this, id); try { if (HERO[id]) setTimeout(function () { addHero(id); }, 0); } catch (e) {} return r; };
  function renderBanner(r) {
    var g = document.querySelector('#home .grid'); if (!g) return; var bn = r && r.banner, el = $('apkBanner');
    if (!bn) bn = { img: 'img/banner.webp', title: '', link: '' };
    if (!el) { el = document.createElement('section'); el.id = 'apkBanner'; g.parentNode.insertBefore(el, g); }
    el.innerHTML = '<img alt="" src="' + esc(bn.img) + '">' + (bn.title ? '<span>' + esc(bn.title) + '</span>' : '');
    try { g.style.setProperty('--bnimg', 'url("' + String(bn.img).replace(/["\\)]/g, '') + '")'); g.classList.add('hasBn'); } catch (e) {}   // v172: banner — bo‘limlar orqasidagi fon
    el.onclick = function () { if (bn.link) openSection(bn.link); };
    el.querySelector('img').onerror = function () { el.remove(); };
    try { renderMascot(); } catch (e) {}
  }
  /* v159: qahramon kartochkasi (bosh sahifa) */
  function renderMascot() {
    var g = document.querySelector('#home .grid'); if (!g) return;
    var m = $('apkMascot'), h = new Date().getHours(), day = Math.floor(Date.now() / 864e5);
    var hi = h < 5 ? 'Kech bo‘ldi, lekin bir mashq qilamizmi?' : h < 12 ? 'Xayrli tong! Bugun nimani o‘rganamiz?' : h < 18 ? 'Salom! Davom etamizmi?' : 'Xayrli kech! Bir oz mashq qilamizmi?';
    var tips = ['Har kuni 10 daqiqa — haftasiga 70 daqiqa.', 'Xato — o‘rganish belgisi. Tushuntirishni o‘qing.', 'Seriyani uzmang: bugungi kichik qadam ham hisobga o‘tadi.', 'Qiyin mavzuni ertalab takrorlang.'];
    if (!m) { m = document.createElement('section'); m.id = 'apkMascot'; }
    var bn = $('apkBanner'); if (bn && bn.parentNode) bn.insertAdjacentElement('beforebegin', m); else if (!m.parentNode) g.parentNode.insertBefore(m, g);
    m.innerHTML = '<img alt="" src="img/mascot_' + (day % 2 ? 'idea' : 'hi') + '.webp"><div class="mb"><b>' + hi + '</b><span>' + tips[day % tips.length] + '</span><button type="button">Mashqni boshlash</button></div>';
    m.querySelector('button').onclick = function () { openSection('mashq'); };
    m.querySelector('img').onerror = function () { m.querySelector('img').style.display = 'none'; };
  }

  /* ---------- 7. Bosh sahifa: reja, tugmalar ---------- */
  function planRow(ico, label, cur, goal) {
    var p = Math.min(100, Math.round(cur / Math.max(1, goal) * 100));
    return '<div class="axPR' + (p >= 100 ? ' ok' : '') + '"><span>' + ico + '</span><div><b>' + label + '</b><div class="axBar sm"><i style="width:' + p + '%"></i></div></div><em>' + (p >= 100 ? '✓' : cur + '/' + goal) + '</em></div>';
  }
  function renderPlan() {
    var g = document.querySelector('#home .grid'); if (!g) return;
    post('/api/ax/me', {}).then(function (r) {
      if (!r || !r.ok || !r.today || !r.goals) return;
      var finish = function (testDone) {
        testDone = testDone || (r.today.tests >= 1);
        var c = $('apkPlan'); if (!c) { c = document.createElement('section'); c.id = 'apkPlan'; g.parentNode.insertBefore(c, $('apkResume') || g); }
        var all = r.today.read_min >= r.goals.read_min && r.today.video_min >= r.goals.video_min && testDone;
        var rp = Math.round(r.today.read_min / Math.max(1, r.goals.read_min) * 100), vp = Math.round(r.today.video_min / Math.max(1, r.goals.video_min) * 100);
        c.innerHTML = '<div class="axPH"><div><small>Bugungi reja</small><b>' + (all ? 'Bajarildi!' : 'Kichik qadamlar — katta natija') + '</b></div>' + (r.streak ? '<span class="axFl">' + ic('flame', 16) + r.streak + ' kun</span>' : '') + '</div>' +
          '<div class="axRgs">' + ring(rp, 'bookopen', 'O‘qish', Math.min(r.today.read_min, 999) + '/' + r.goals.read_min + ' daq', rp >= 100) + ring(vp, 'video', 'Video', Math.min(r.today.video_min, 999) + '/' + r.goals.video_min + ' daq', vp >= 100) + ring(testDone ? 100 : 0, 'clip', 'Test', testDone ? '1/1' : '0/1', testDone) + '</div>' +
          (all ? '<div class="axAll">Bugungi reja to‘liq bajarildi. Barakalla!</div>' : '');
        try { placeHome(); } catch (e) {}
      };
      fetch('/api/streak').then(function (x) { return x.json(); }).then(function (s) { finish(!!(s && (s.done_today || (s.streak && s.streak.done_today)))); }).catch(function () { finish(false); });
    });
  }
  function homeExtras() {
    var g = document.querySelector('#home .grid'); if (!g) return;
    if (!g.querySelector('[data-sec="apkVideos"]')) {
      var b = document.createElement('button'); b.setAttribute('data-sec', 'apkVideos'); b.onclick = function () { openSection('apkVideos'); };
      b.innerHTML = '<b class="apkEm">' + ic('video', 24) + '</b><strong>Videodarslar</strong><small>Darslarni ilovada ko‘ring</small>'; g.appendChild(b); b.style.order = 4;
    }
    if (!$('apkTop')) {
      var h = document.querySelector('header'); if (h) {
        var w = document.createElement('div'); w.id = 'apkTop';
        w.innerHTML = '<button type="button" id="apkSearchBtn" aria-label="Qidiruv">' + ic('search', 20) + '</button><button type="button" id="apkBellBtn" aria-label="E’lonlar">' + ic('bell', 20) + '<i id="apkBellN" class="hidden"></i></button>';
        var ts = $('topStreak'); if (ts) w.insertBefore(ts, w.firstChild);
        var hi = document.createElement('div'); hi.id = 'apkHi'; w.appendChild(hi);
        h.appendChild(w); $('apkSearchBtn').onclick = function () { openSection('apkSearch'); }; $('apkBellBtn').onclick = function () { openSection('apkNotices'); };
      }
    }
    if (!$('apkPf2')) {
      var p = $('profil'), bx = p && p.querySelector('.apkPf');
      if (bx) {
        var more = document.createElement('div'); more.className = 'apkPf'; more.id = 'apkPf2';
        more.innerHTML = '<button type="button" data-go="apkRoad">🗺 Yo‘l xaritasi<small>Bosqichma-bosqich reja</small></button><button type="button" data-go="apkMist">📓 Xatolar daftari<small>Takrorlash kerak bo‘lgan savollar</small></button><button type="button" data-go="apkCabinet">📊 Mening natijalarim<small>Faollik va yutuqlar</small></button><button type="button" data-go="apkSettings">⚙️ Ko‘rinish<small>Qorong‘u rejim, shrift</small></button><button type="button" data-go="apkVideos" class="wideBtn">🎬 Videodarslar<small>Barcha darslar va ko‘rish holati</small></button>';
        more.onclick = function (e) { var x = e.target.closest('[data-go]'); if (x) openSection(x.getAttribute('data-go')); };
        bx.parentNode.insertBefore(more, bx);
      }
      var ub = p && p.querySelector('[data-apk-users]');
      if (ub) { ub.onclick = function () { openSection('apkAdmin'); }; ub.querySelector('strong').textContent = 'Ilova boshqaruvi'; ub.querySelector('small').textContent = 'Foydalanuvchilar, statistika, e’lon, sozlamalar'; }
    }
  }

  var PAGES = { apkVideos: ['🎬 Videodarslar', renderVideos], apkPlayer: ['Darslik', renderPlayer], apkSearch: ['🔍 Qidiruv', renderSearch], apkNotices: ['🔔 E’lonlar', renderNotices], apkCabinet: ['📊 Mening natijalarim', renderCabinet],
    apkSettings: ['⚙️ Ko‘rinish', renderSettings], apkRoad: ['🗺 Yo‘l xaritasi', renderRoad], apkMist: ['📓 Xatolar daftari', renderMist], apkAdmin: ['🛠 Ilova boshqaruvi', renderAdmin], apkBulk: ['📋 Ko‘p hisob yaratish', renderBulk], apkStats: ['📊 Statistika', renderStats], apkAdSet: ['⚙️ Sozlamalar', renderAdSet], apkEssay: ['✍️ Esse tekshirish', renderEssay], apkEsse: ['✍️ Esse', renderEsse], apkTheory: ['📖 Nazariy ma’lumotlar', renderTheory] };
  Object.keys(PAGES).forEach(function (id) { mkPage(id, PAGES[id][0]); U.pages[id] = PAGES[id][1]; });

  /* ---------- v161: profil ma'lumotlari (hammasi ixtiyoriy) ---------- */
  var PF = null, ROLE_L = { oquvchi: 'O‘quvchi', oqituvchi: 'O‘qituvchi', talaba: 'Talaba', boshqa: 'Boshqa' }, SUBJ_L = { majburiy: 'Majburiy fan uchun', asosiy: 'Asosiy fan uchun' };
  function pfCard() {
    var p = $('profil'); if (!p) return;
    var c = $('apkPfCard');
    if (!c) { c = document.createElement('button'); c.type = 'button'; c.id = 'apkPfCard'; c.onclick = function () { openSection('apkProf'); }; var host = $('accBody'); if (host && host.parentNode) host.parentNode.insertBefore(c, host); else p.appendChild(c); }
    post('/api/ax/profile/get', {}).then(function (r) {
      if (!r || !r.ok) { c.style.display = 'none'; return; }
      PF = r; c.style.display = '';
      var pr = r.profile, pct = Math.round(r.done / r.total * 100), nm = pr.full_name;
      var sub = [ROLE_L[pr.role], pr.region, SUBJ_L[pr.subj]].filter(Boolean).join(' • ');
      c.className = r.done >= r.total ? 'full' : '';
      c.innerHTML = '<span class="pcI">' + ic('user', 22) + '</span><div><b>' + esc(nm || 'Ma’lumotlarim') + '</b><small>' + esc(sub || 'Ism, kasb, viloyat va boshqalarni to‘ldiring') + '</small><div class="axBar sm"><i style="width:' + pct + '%"></i></div></div><em>' + r.done + '/' + r.total + '</em>';
      if (nm) { var pn = $('pfName'); if (pn) pn.textContent = nm; }
    });
  }
  function chips(name, map, cur) {
    return '<div class="pfChips" data-n="' + name + '">' + Object.keys(map).map(function (k) { return '<button type="button" data-v="' + k + '" class="' + (k === cur ? 'on' : '') + '">' + map[k] + '</button>'; }).join('') + '</div>';
  }
  function renderProf() {
    var b = body('apkProf'); loading(b);
    post('/api/ax/profile/get', {}).then(function (r) {
      if (!r || !r.ok) return err(b, r); PF = r; var p = r.profile;
      b.innerHTML = '<p class="axDesc">Hammasi ixtiyoriy. Ma’lumotlaringiz faqat sizga mos tavsiyalar va natijalar uchun ishlatiladi.</p>' +
        '<label class="axLb">Ism va familiya<input data-k="full_name" maxlength="80" autocomplete="name" value="' + esc(p.full_name) + '" placeholder="Masalan: Aziza Karimova"></label>' +
        '<div class="axLb">Siz kimsiz?' + chips('role', ROLE_L, p.role) + '</div>' +
        '<label class="axLb">Kasbi yoki o‘qish joyi<input data-k="job" maxlength="60" value="' + esc(p.job) + '" placeholder="Masalan: 11-sinf o‘quvchisi, ona tili o‘qituvchisi"></label>' +
        '<label class="axLb">Viloyat<select data-k="region"><option value="">Tanlang</option>' + r.regions.map(function (x) { return '<option' + (x === p.region ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select></label>' +
        '<label class="axLb">Tuman yoki shahar<input data-k="district" maxlength="60" value="' + esc(p.district) + '" placeholder="Masalan: Chilonzor tumani"></label>' +
        '<div class="axLb">Imtihonga qaysi fan bo‘yicha kirasiz?' + chips('subj', SUBJ_L, p.subj) + '</div>' +
        '<button type="button" class="axGo" id="pfSave">Saqlash</button>';
      b.onclick = function (e) { var x = e.target.closest('.pfChips button'); if (!x) return; var on = x.classList.contains('on'); Array.prototype.forEach.call(x.parentNode.children, function (y) { y.classList.remove('on'); }); if (!on) x.classList.add('on'); };
      $('pfSave').onclick = function () {
        var d = {}; Array.prototype.forEach.call(b.querySelectorAll('[data-k]'), function (x) { d[x.getAttribute('data-k')] = x.value; });
        Array.prototype.forEach.call(b.querySelectorAll('.pfChips'), function (g) { var on = g.querySelector('.on'); d[g.getAttribute('data-n')] = on ? on.getAttribute('data-v') : ''; });
        $('pfSave').disabled = true;
        post('/api/ax/profile/set', d).then(function (r2) { $('pfSave').disabled = false; if (r2 && r2.ok) { say('Saqlandi.'); PF = r2; pfCard(); U.back(); } else say((r2 && r2.error) || 'Xatolik'); });
      };
    });
  }
  mkPage('apkProf', 'Mening ma‘lumotlarim'); U.pages.apkProf = renderProf;
  var _os3 = window.openSection;
  window.openSection = function (id) { var r = _os3.apply(this, arguments); if (id === 'profil') { try { setTimeout(pfCard, 0); } catch (e) {} } return r; };
  /* ---------- v164: yagona tayyorgarlik balli (0–75) ---------- */
  var SC = null, SC_T = 0;
  function loadScore(cb, force) {
    if (!force && SC && Date.now() - SC_T < 20000) { cb && cb(SC); return; }
    post('/api/ax/score', {}).then(function (r) { if (r && r.ok) { SC = r; SC_T = Date.now(); } cb && cb(SC); });
  }
  function lvImg(s) { return '<img class="scB' + (s.empty ? ' off' : '') + '" alt="" src="img/3d/lv' + (Math.max(0, s.level_idx) + 1) + '.webp">'; }
  function scMsg(s) {
    if (s.empty) return 'Mashq qiling — ball shu yerda paydo bo‘ladi';
    if (s.next) return s.next.level + ' darajaga yana ' + s.next.need + ' ball';
    return 'Eng yuqori daraja — A+';
  }
  function scPct(s) { return Math.max(3, Math.min(100, Math.round(s.score / 75 * 100))); }
  function scoreMini() {
    var g0 = $('apkScore'); if (g0) g0.remove(); return;
    var g = document.querySelector('#home .grid'); if (!g) return;
    loadScore(function (s) {
      var c = $('apkScore');
      if (!s) { if (c) c.remove(); return; }
      if (!c) { c = document.createElement('button'); c.type = 'button'; c.id = 'apkScore'; c.onclick = function () { openSection('mashq'); }; }
      c.className = s.empty ? 'empty' : '';
      c.innerHTML = lvImg(s) + '<div><small>Tayyorgarlik balli' + (s.level ? ' • ' + s.level + ' daraja' : '') + '</small><b>' + (s.empty ? '—' : s.score) + '<i> / 75</i></b><div class="axBar sm"><i style="width:' + (s.empty ? 3 : scPct(s)) + '%"></i></div><span>' + esc(scMsg(s)) + '</span></div><em>›</em>';
      var t = $('apkTrain'); if (t && t.parentNode) t.parentNode.insertBefore(c, t);
    });
  }
  function scoreFull() {
    var m = $('mashq'); if (!m) return;
    loadScore(function (s) {
      var c = $('apkScoreFull'); if (!s) { if (c) c.remove(); return; }
      if (!c) { c = document.createElement('section'); c.id = 'apkScoreFull'; }
      var p = s.parts, o = p.official;
      c.innerHTML = '<div class="sfTop">' + lvImg(s) + '<div><small>Tayyorgarlik balli' + (s.level ? ' • ' + s.level + ' daraja' : '') + '</small><b>' + (s.empty ? '—' : s.score) + '<i> / 75</i></b><span>' + esc(scMsg(s)) + (s.delta7 != null && !s.empty ? ' • 7 kunda ' + (s.delta7 >= 0 ? '+' : '') + s.delta7 : '') + '</span></div></div>' +
        '<div class="axBar"><i style="width:' + (s.empty ? 3 : scPct(s)) + '%"></i></div>' +
        '<div class="sfGrid"><div><b>' + p.test.value + '</b><small>Mashq testlari<br>' + p.test.n + ' ta savol • ' + p.test.acc + '%</small></div>' +
        '<div><b>' + (p.essay.avg24 != null ? p.essay.value : '—') + '</b><small>Esse<br>' + (p.essay.avg24 != null ? p.essay.avg24 + '/24' : 'tekshirilmagan') + '</small></div>' +
        '<div><b>' + (o ? o.value : '—') + '</b><small>Rasmiy natija<br>' + (o ? esc(o.level || '') + ' • ' + esc(o.date) : 'topshirilmagan') + '</small></div></div>' +
        (s.tips && s.tips.length ? '<ul class="sfTips">' + s.tips.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
        '<button type="button" class="sfGo">Daraja yo‘lini ko‘rish ›</button>';
      c.querySelector('.sfGo').onclick = function () { openSection('apkRoad'); };
      var hero = m.querySelector('.axHero'), pl = $('apkPlan');
      if (pl && pl.parentNode === m) m.insertBefore(c, pl); else if (hero) hero.insertAdjacentElement('afterend', c); else m.appendChild(c);
    });
  }
  function scoreLadder(b) {
    loadScore(function (s) {
      if (!s) return; var c = $('apkLadder'); if (c) c.remove();
      c = document.createElement('section'); c.id = 'apkLadder';
      var nodes = s.levels.map(function (L, i) { var st = s.level_idx >= i ? 'ok' : (s.level_idx + 1 === i ? 'next' : ''); return '<div class="ldN ' + st + (L.n === 'A+' && !s.a_plus_open ? ' lock' : '') + '"><i>' + (L.n === 'A+' && !s.a_plus_open ? ic('lock', 16) : '') + '</i><b>' + L.n + '</b><small>' + L.at + '</small></div>'; }).join('<u></u>');
      c.innerHTML = '<h3>Daraja yo‘li</h3><div class="ldRow">' + nodes + '</div>' +
        '<p class="ldMsg' + (s.a_plus_open ? ' open' : '') + '">' + (s.a_plus_open ? '🎉 A+ yo‘li ochiq! Ballni 70 dan pastga tushirmang.' : 'A+ yo‘liga chiqish uchun <b>70 ball</b> kerak. Hozir: <b>' + (s.empty ? 0 : s.score) + '</b> — yana <b>' + s.a_plus_need + '</b> ball.' + (s.capped ? '<br><small>Diagnostik yoki mock topshirmaguncha ball 65 dan oshmaydi.</small>' : '')) + '</p>';
      var f = b.firstChild; if (f) b.insertBefore(c, f); else b.appendChild(c);
    });
  }
  U.scoreRefresh = function () { SC = null; scoreMini(); if ($('mashq') && !$('mashq').classList.contains('hidden')) scoreFull(); };
  var _os4 = window.openSection;
  window.openSection = function (id) {
    var r = _os4.apply(this, arguments);
    try { if (id === 'mashq') setTimeout(scoreFull, 50); else if (id === 'apkRoad') setTimeout(function () { var b = body('apkRoad'); var t = setInterval(function () { if (b.querySelector('.axRoad')) { clearInterval(t); scoreLadder(b); } }, 150); setTimeout(function () { clearInterval(t); }, 4000); }, 0); } catch (e) {}
    return r;
  };

  /* ---------- v163: Mock kartasida «1-qadam esse, 2-qadam test» ---------- */
  function mockSteps() {
    var box = $('mockBody'); if (!box) return; var pr = box.querySelector('.mkPromo'); if (!pr) return;
    var ms = (window._mocks || []).filter(function (x) { return x.status !== 'closed'; }).sort(function (x, y) { return new Date(x.opens_at) - new Date(y.opens_at); }), m = ms[0]; if (!m) return;
    var has = !!m.essay_topic, d = document.createElement('div'); d.className = 'mkSteps';
    d.innerHTML = '<b class="mkSH">Mock qadamlari</b>' +
      '<div class="mkSt"><i>1</i><div><b>Esse yozing va tekshirtiring</b><small>' + (has ? 'Mavzu: «' + esc(m.essay_topic) + '»' : 'Esse mavzusi tez orada e‘lon qilinadi') + '</small>' +
      (has ? '<button type="button" class="mkA" data-a="ai">✍️ Esseni ilovada tekshirish</button>' : '') +
      (has && m.expert_promo ? '<button type="button" class="mkA ghost" data-a="exp">👨‍🏫 Ekspertga yuborish</button>' : '') + '</div></div>' +
      '<div class="mkSt"><i>2</i><div><b>Mock testini topshiring</b><small>Test ochilganda yuqorida «Mockni boshlash» tugmasi chiqadi. Esse balingiz testga avtomatik ulanadi.</small></div></div>';
    d.onclick = function (e) { var x = e.target.closest('[data-a]'); if (!x) return; if (x.getAttribute('data-a') === 'ai') U.essayForMock(m); else if (typeof openMockExpert === 'function') openMockExpert(m.test_code); };
    pr.replaceWith(d);
  }
  (function () {
    var box = $('mockBody'); if (!box) return;
    try { new MutationObserver(function () { try { mockSteps(); } catch (e) {} }).observe(box, { childList: true, subtree: true }); } catch (e) {}
  })();
  function updHi() {
    var hi = $('apkHi'); if (!hi) return;
    var h2 = document.querySelector('#home .hero h2'), t = h2 && h2.textContent.trim();
    try { var p = JSON.parse(localStorage.getItem('ms_app_prof') || '{}'), nm = String(p.name || '').trim().split(/\s+/)[0]; if (nm) t = 'Salom, ' + nm; else if (!t && p.login) t = 'Salom, ' + p.login; } catch (e) {}
    if (t && hi.textContent !== t) hi.textContent = t;
  }
  setInterval(updHi, 1500);
  U.homeHooks.push(function () { try { updHi(); renderPlan(); renderHomeX(); loadNotices(false); renderMascot(); U.scoreRefresh(); } catch (e) {} });
  setInterval(function () { if ($('apkPlayer') && $('apkPlayer').classList.contains('hidden') && V.timer) stopPlayer(true); }, 3000);

  var BUILD = 'v223';
  function stampVer() {
    var vb = $('verBar'); if (!vb) return;
    function put() { if (!vb.querySelector('.axBuild')) vb.insertAdjacentHTML('beforeend', '<br><span class="axBuild">Ilova qatlami: ' + BUILD + '</span>'); }
    function vis() { var ad = isAdmin(); vb.style.display = ad ? '' : 'none'; if (ad) put(); }
    vis(); try { new MutationObserver(vis).observe(vb, { childList: true }); } catch (e) {} setInterval(vis, 2000);
  }
  function init() { homeExtras(); renderPlan(); renderHomeX(); loadNotices(true); stampVer(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  setTimeout(homeExtras, 1500);   // profil sahifasi keyinroq tayyor bo'lsa

  /* ---------- v159: 3D belgilar — seriya olovi va natija bayrami ---------- */
  (function () {
    var ts = null;
    function fixStreak() { ts = ts || $('topStreak'); if (ts && ts.innerHTML.indexOf('🔥') >= 0) ts.innerHTML = ts.innerHTML.replace('🔥', '<img class="flImg" alt="" src="img/3d/flame.webp">'); }
    var t = setInterval(function () { var e = $('topStreak'); if (e) { clearInterval(t); try { new MutationObserver(fixStreak).observe(e, { childList: true }); } catch (x) {} fixStreak(); } }, 700);
    var LV = ['C', 'C+', 'B', 'B+', 'A', 'A+'];
    var prev = window.msResultTop;
    if (typeof prev === 'function') window.msResultTop = function (d) {
      var h = prev.apply(this, arguments);
      try {
        var lv = String((d && d.level) || '').trim(), i = LV.indexOf(lv);
        var tier = i >= 3 ? 'win' : i >= 1 ? 'good' : 'try';
        var ms = tier === 'win' ? 'm_trophy' : tier === 'good' ? 'm_read' : 'm_sad';
        var txt = { win: ['Ajoyib natija!', 'Shu marrani ushlab turing. Zaif joylarni mustahkamlab, yuqoriga intiling.'], good: ['Yaxshi natija!', 'Yana bir oz mashq — keyingi daraja yaqin.'], 'try': ['Boshlanish yomon emas!', 'Har kuni oz-ozdan mashq qilsangiz, natija tez o‘sadi.'] }[tier];
        h = '<div class="rsHero rs' + tier + '" style="background-image:url(img/3d/r_' + (tier === 'try' ? 'try' : tier === 'good' ? 'good' : 'win') + '.webp)">' +
          '<img class="rsM" alt="" src="img/3d/' + ms + '.webp"><div class="rsT"><small>Daraja</small><b>' + (lv || '—') + '</b><span>' + txt[0] + '</span><em>' + txt[1] + '</em></div>' +
          (i >= 0 ? '<img class="rsB" alt="" src="img/3d/lv' + (i + 1) + '.webp">' : '') + '</div>' + h;
      } catch (e) {}
      return h;
    };
  })();
})();
