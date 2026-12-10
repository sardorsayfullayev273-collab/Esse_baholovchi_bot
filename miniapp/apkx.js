/* v146 — FAQAT APK: videodarslar (YouTube), bugungi reja, qidiruv, e'lonlar, kabinet, sozlamalar, admin boshqaruvi. */
(function () {
  'use strict';
  var U = window.APKU; if (!U || !document.documentElement.classList.contains('apkmode')) return;
  var $ = U.$, esc = U.esc, say = U.say, post = U.post;
  var ls = { g: function (k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }, s: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  function isAdmin() { try { return !!(typeof ME !== 'undefined' && ME && ME.is_admin); } catch (e) { return false; } }
  function fmtDate(s) { try { var d = new Date(s); return ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + d.getFullYear(); } catch (e) { return ''; } }
  function copy(t, okMsg) { try { navigator.clipboard.writeText(t).then(function () { say(okMsg || 'Nusxalandi.'); }, function () { prompt('Nusxalang:', t); }); } catch (e) { prompt('Nusxalang:', t); } }

  /* ---------- sahifa va varaq (sheet) yordamchilari ---------- */
  function mkPage(id, title) {
    var m = $(id); if (m) return m;
    m = document.createElement('main'); m.id = id; m.className = 'page hidden axPage';
    m.innerHTML = '<div class="axHead"><button type="button" class="axBack" aria-label="Orqaga">‹</button><h2></h2><span class="axHeadR"></span></div><div class="axBody"></div>';
    m.querySelector('h2').textContent = title; m.querySelector('.axBack').onclick = U.back;
    var app = document.querySelector('.app') || document.body; app.insertBefore(m, app.querySelector('nav') || null);
    return m;
  }
  function body(id) { return $(id).querySelector('.axBody'); }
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
    post('/api/ax/vid/list', {}).then(function (r) {
      if (!r || !r.ok) return err(b, r);
      V.items = r.items;
      if (!r.items.length) { b.innerHTML = '<div class="axEmpty">🎬 Hozircha videodars yo‘q.' + (isAdmin() ? '<br><small>Yuqoridagi «＋ Dars» tugmasi bilan YouTube havolasini qo‘shing.</small>' : '<br><small>Tez orada qo‘shiladi.</small>') + '</div>'; return; }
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
      if (!r.items.length) { b.innerHTML = '<div class="axEmpty">🔔 Hozircha e’lon yo‘q.</div>'; return; }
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
      '<h3 class="axCat">ℹ️ Ilova</h3><p class="axDesc">Versiya: ' + esc(String(U.versionCode || '—')) + '<br>Hisob: ' + esc((function () { try { return JSON.parse(ls.g('ms_app_prof', '{}')).login || ''; } catch (e) { return ''; } })()) + '</p>';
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
  var SETF = [['pay_title', 'Kirish ekrani sarlavhasi'], ['pay_text', 'To‘lov yo‘riqnomasi (matn)', 'ta'], ['pay_price', 'Narx (masalan: 99 000 so‘m / yil)'], ['pay_card', 'Karta raqami'], ['pay_owner', 'Karta egasi'], ['contact_user', 'Telegram username (@siz)'], ['contact_phone', 'Telefon raqami'],
    ['upd_latest_name', 'Eng yangi versiya nomi (1.2.0)'], ['upd_latest_code', 'Eng yangi versiya raqami (3)'], ['upd_min_code', 'Minimal versiya raqami (shundan eskilari majburiy yangilanadi)'], ['upd_url', 'APK yuklab olish havolasi'], ['upd_notes', 'Yangilanish haqida qisqa izoh', 'ta'], ['goal_read_min', 'Kunlik reja: o‘qish (daqiqa)'], ['goal_video_min', 'Kunlik reja: video (daqiqa)']];
  function renderAdSet() {
    var b = body('apkAdSet'); loading(b);
    post('/api/ax/admin/settings/get', {}).then(function (r) {
      if (!r || !r.ok) return err(b, r);
      b.innerHTML = '<p class="axDesc">Bu ma’lumotlar kirish ekranida va yangilanish oynasida ko‘rinadi.</p>' + SETF.map(function (f) { return '<label class="axLb">' + f[1] + (f[2] === 'ta' ? '<textarea data-k="' + f[0] + '" rows="3">' + esc(r.settings[f[0]] || '') + '</textarea>' : '<input data-k="' + f[0] + '" value="' + esc(r.settings[f[0]] || '') + '">') + '</label>'; }).join('') + '<button type="button" class="axGo" id="asS">Saqlash</button>';
      $('asS').onclick = function () { var d = {}; Array.prototype.forEach.call(b.querySelectorAll('[data-k]'), function (x) { d[x.getAttribute('data-k')] = x.value; }); post('/api/ax/admin/settings/set', d).then(function (r2) { say(r2 && r2.ok ? 'Saqlandi.' : ((r2 && r2.error) || 'Xatolik')); }); };
    });
  }

  /* ---------- 7. Bosh sahifa: reja, tugmalar ---------- */
  function planRow(ico, label, cur, goal) {
    var p = Math.min(100, Math.round(cur / Math.max(1, goal) * 100));
    return '<div class="axPR' + (p >= 100 ? ' ok' : '') + '"><span>' + ico + '</span><div><b>' + label + '</b><div class="axBar sm"><i style="width:' + p + '%"></i></div></div><em>' + (p >= 100 ? '✓' : cur + '/' + goal) + '</em></div>';
  }
  function renderPlan() {
    var g = document.querySelector('#home .grid'); if (!g) return;
    post('/api/ax/me', {}).then(function (r) {
      if (!r || !r.ok) return;
      var finish = function (testDone) {
        var c = $('apkPlan'); if (!c) { c = document.createElement('section'); c.id = 'apkPlan'; g.parentNode.insertBefore(c, $('apkResume') || g); }
        var all = r.today.read_min >= r.goals.read_min && r.today.video_min >= r.goals.video_min && testDone;
        c.innerHTML = '<div class="axPH"><b>📅 Bugungi reja</b>' + (r.streak ? '<span>🔥 ' + r.streak + ' kun</span>' : '') + '</div>' +
          planRow('📖', 'O‘qish', r.today.read_min, r.goals.read_min) + planRow('🎬', 'Video dars', r.today.video_min, r.goals.video_min) + planRow('📝', 'Bitta test', testDone ? 1 : 0, 1) +
          (all ? '<div class="axAll">🎉 Bugungi reja bajarildi! Barakalla!</div>' : '');
      };
      fetch('/api/streak').then(function (x) { return x.json(); }).then(function (s) { finish(!!(s && (s.done_today || (s.streak && s.streak.done_today)))); }).catch(function () { finish(false); });
    });
  }
  function homeExtras() {
    var g = document.querySelector('#home .grid'); if (!g) return;
    if (!g.querySelector('[data-sec="apkVideos"]')) {
      var b = document.createElement('button'); b.setAttribute('data-sec', 'apkVideos'); b.onclick = function () { openSection('apkVideos'); };
      b.innerHTML = '<b class="apkEm">🎬</b><strong>Videodarslar</strong><small>Darslarni ilovada ko‘ring</small>'; g.appendChild(b); b.style.order = 4;
    }
    if (!$('apkTop')) {
      var h = document.querySelector('header'); if (h) {
        var w = document.createElement('div'); w.id = 'apkTop';
        w.innerHTML = '<button type="button" id="apkSearchBtn" aria-label="Qidiruv">🔍</button><button type="button" id="apkBellBtn" aria-label="E’lonlar">🔔<i id="apkBellN" class="hidden"></i></button>';
        h.appendChild(w); $('apkSearchBtn').onclick = function () { openSection('apkSearch'); }; $('apkBellBtn').onclick = function () { openSection('apkNotices'); };
      }
    }
    if (!$('apkPf2')) {
      var p = $('profil'), bx = p && p.querySelector('.apkPf');
      if (bx) {
        var more = document.createElement('div'); more.className = 'apkPf'; more.id = 'apkPf2';
        more.innerHTML = '<button type="button" data-go="apkCabinet">📊 Mening natijalarim<small>Faollik va yutuqlar</small></button><button type="button" data-go="apkSettings">⚙️ Ko‘rinish<small>Qorong‘u rejim, shrift</small></button><button type="button" data-go="apkVideos" class="wideBtn">🎬 Videodarslar<small>Barcha darslar va ko‘rish holati</small></button>';
        more.onclick = function (e) { var x = e.target.closest('[data-go]'); if (x) openSection(x.getAttribute('data-go')); };
        bx.parentNode.insertBefore(more, bx);
      }
      var ub = p && p.querySelector('[data-apk-users]');
      if (ub) { ub.onclick = function () { openSection('apkAdmin'); }; ub.querySelector('strong').textContent = 'Ilova boshqaruvi'; ub.querySelector('small').textContent = 'Foydalanuvchilar, statistika, e’lon, sozlamalar'; }
    }
  }

  var PAGES = { apkVideos: ['🎬 Videodarslar', renderVideos], apkPlayer: ['Darslik', renderPlayer], apkSearch: ['🔍 Qidiruv', renderSearch], apkNotices: ['🔔 E’lonlar', renderNotices], apkCabinet: ['📊 Mening natijalarim', renderCabinet],
    apkSettings: ['⚙️ Ko‘rinish', renderSettings], apkAdmin: ['🛠 Ilova boshqaruvi', renderAdmin], apkBulk: ['📋 Ko‘p hisob yaratish', renderBulk], apkStats: ['📊 Statistika', renderStats], apkAdSet: ['⚙️ Sozlamalar', renderAdSet] };
  Object.keys(PAGES).forEach(function (id) { mkPage(id, PAGES[id][0]); U.pages[id] = PAGES[id][1]; });
  U.homeHooks.push(function () { try { renderPlan(); loadNotices(false); } catch (e) {} });
  setInterval(function () { if ($('apkPlayer') && $('apkPlayer').classList.contains('hidden') && V.timer) stopPlayer(true); }, 3000);

  function init() { homeExtras(); renderPlan(); loadNotices(true); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  setTimeout(homeExtras, 1500);   // profil sahifasi keyinroq tayyor bo'lsa
})();
