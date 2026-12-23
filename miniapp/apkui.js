/* v141 — FAQAT APK (html.apkmode). Bosh sahifa, menyu va profilni ilova uchun qayta tuzadi;
   admin uchun «Ilova foydalanuvchilari» bo'limini qo'shadi. Telegram Mini App ga ta'sir qilmaydi. */
(function () {
  'use strict';
  if (!document.documentElement.classList.contains('apkmode')) return;
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function say(m) { try { if (typeof notify === 'function') notify(m); else alert(m); } catch (e) { alert(m); } }
  function post(path, body) {
    return fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.json().catch(function () { return { ok: false, error: 'Server javobi noto‘g‘ri.' }; }); })
      .catch(function () { return { ok: false, error: 'Internetga ulanib bo‘lmadi.' }; });
  }

  var ICONS = {
    home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/>', target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4"/>',
    clip: '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4h6v3H9z"/><path d="M9 14l2 2 4-4"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M8 7h7M8 11h5"/>', bookopen: '<path d="M2 5c3-1 7-1 10 1 3-2 7-2 10-1v14c-3-1-7-1-10 1-3-2-7-2-10-1z"/><path d="M12 6v14"/>',
    play: '<circle cx="12" cy="12" r="9"/><path d="M10 8.5v7l6-3.5z"/>', video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3z"/>',
    flame: '<path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>', route: '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7"/>', note: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>', search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>', pen: '<path d="M4 20l4-1 11-11a2.8 2.8 0 0 0-4-4L4 15z"/><path d="M14 6l4 4"/>',
    trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M5 5h3v3a3 3 0 0 1-3-3zM19 5h-3v3a3 3 0 0 0 3-3z"/><path d="M12 13v4M8 21h8M10 17h4"/>', cal: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', chev: '<path d="M9 6l6 6-6 6"/>', feather: '<path d="M20 4c-8 0-13 5-13 12v4"/><path d="M20 4c0 8-5 13-12 13"/><path d="M7 20l5-5"/>',
    abc: '<path d="M4 18l4-12 4 12M5.5 14h5"/><path d="M15 6v12h3a3 3 0 0 0 0-6h-3"/>', award: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14.5L7 21l5-3 5 3-1.5-6.5"/>', layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>', globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>'
  };
  function ic(n, sz, cls) { return '<svg class="axI' + (cls ? ' ' + cls : '') + '" width="' + (sz || 22) + '" height="' + (sz || 22) + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[n] || '') + '</svg>'; }
  var _vm = /MilliySertifikatApp\/(\d+)/.exec(navigator.userAgent || '');
  window.APKU = { $: $, esc: esc, say: say, post: post, ic: ic, icons: ICONS, pages: {}, homeHooks: [], versionCode: _vm ? +_vm[1] : 0,
    back: function () { if (typeof depth !== 'undefined' && depth > 0) history.back(); else window.goHome(); } };
  function runHomeHooks() { window.APKU.homeHooks.forEach(function (f) { try { f(); } catch (e) {} }); }

  /* ---------- 1. Bosh sahifa ---------- */
  var REMOVE = ['more', 'prepq', 'resq', 'expert', 'gazal', 'alifbo'];              // Boshqa imkoniyatlar, Kunlik savol, Natijalarimiz
  var ORDER = { national: 1, akad: 3, apkVideos: 4, essewin: 2, books: 6, gazal: 7, attestwin: 8, dicts: 9, alifbo: 10, vdq: 11 };
  function mk(sec, emoji, title, sub) {
    var b = document.createElement('button');
    b.setAttribute('data-sec', sec); b.setAttribute('data-apk', '1');
    b.onclick = function () { openSection(sec); };
    b.innerHTML = '<b class="apkEm">' + ic(emoji, 24) + '</b><strong>' + esc(title) + '</strong><small>' + esc(sub) + '</small>';
    return b;
  }
  function fixHome() {
    var g = document.querySelector('#home .grid'); if (!g) return;
    REMOVE.forEach(function (s) { var x = g.querySelector('[data-sec="' + s + '"]'); if (x) x.remove(); });
    if (!g.querySelector('[data-sec="essewin"]')) g.appendChild(mk('essewin', 'pen', 'Esse', 'Tekshirish • darslar • namunalar'));
    if (!g.querySelector('[data-sec="books"]')) g.appendChild(mk('books', 'book', 'Badiiy asarlar', 'Asarlar tahlili, testlar, ma’lumotlar'));
    var et = g.querySelector('[data-sec="essewin"]'); if (et) { var s1 = et.querySelector('strong'), s2 = et.querySelector('small'); if (s1) s1.textContent = 'Esse'; if (s2) s2.textContent = 'Tekshirish • darslar • namunalar'; }
    Array.prototype.forEach.call(g.children, function (x) { var k = x.getAttribute('data-sec'); x.style.order = ORDER[k] || 50; });
  }

  /* ---------- 2. Pastki menyu: Bosh · Mashq · Mock · Profil ---------- */
  function fixNav() {
    ['foydali', 'rating'].forEach(function (k) { var b = document.querySelector('.nav [data-k="' + k + '"]'); if (b) b.remove(); });
  }

  /* ---------- 3. Profil: reyting, parol, adminga murojaat, chiqish ---------- */
  function fixProfile() {
    var p = $('profil'); if (!p || p.querySelector('.apkPf')) return;
    var box = document.createElement('div'); box.className = 'apkPf';
    box.innerHTML =
      '<button type="button" data-a="rating">🏆 Reyting<small>Eng yaxshi natijalar</small></button>' +
      '<button type="button" data-a="ref">🎁 Do‘st taklif qilish<small>Ikkalangizga +3 kun Premium</small></button>' +
      '<button type="button" data-a="inbox">🔔 Xabarlar<small>To‘lov, bonus va yangiliklar</small></button>' +
      '<button type="button" data-a="contact">💬 Adminga murojaat<small>Savol va takliflar</small></button>' +
      (document.documentElement.classList.contains('tgmode')
        ? '<button type="button" data-a="oldui">⟲ Eski ko‘rinishga qaytish<small>Telegramdagi oldingi ko‘rinish</small></button>'
        : '<button type="button" data-a="passwd">🔑 Parolni almashtirish<small>Yangi parol o‘rnating</small></button>' +
          '<button type="button" data-a="logout" class="danger">🚪 Dasturdan chiqish<small>Hisobdan chiqasiz</small></button>');
    var sub = document.createElement('div'); sub.className = 'apkSub hidden';
    var after = $('accBody') || p.firstChild;
    if (after && after.parentNode) after.parentNode.insertBefore(box, after.nextSibling);
    if (box.parentNode) box.parentNode.insertBefore(sub, box);
    fetch('/api/app/me', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).then(function (r) { return r.json(); }).then(function (m) {
      if (!m || !m.ok || !m.expires_at) return;
      var d = new Date(m.expires_at), left = Math.ceil((d - new Date()) / 86400000);
      sub.innerHTML = '🗓 Obuna: <b>' + ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + d.getFullYear() + '</b> gacha' + (left > 0 ? ' (' + left + ' kun qoldi)' : '') + (left <= 7 ? '<br><small>Muddat tugayapti — admin bilan bog‘lanib uzaytiring.</small>' : '');
      sub.classList.toggle('warn', left <= 7); sub.classList.remove('hidden');
    }).catch(function () {});
    box.addEventListener('click', function (e) {
      var t = e.target.closest('button'); if (!t) return; var a = t.getAttribute('data-a');
      if (a === 'rating') openSection('rating');
      else if (a === 'ref') { if (window.GROW) GROW.openRef(); }
      else if (a === 'inbox') { if (window.GROW) GROW.openInbox(); }
      else if (a === 'oldui') { try { localStorage.setItem('ms_newui', '0'); } catch (x) {} location.reload(); }
      else if (a === 'contact') { var u = (typeof authorUser === 'function' && authorUser()) || 'Sardor_Sayfullayev777'; var cu = 'https://t.me/' + String(u).replace(/^@/, ''); try { if (document.documentElement.classList.contains('tgmode') && window.Telegram.WebApp.openTelegramLink) { window.Telegram.WebApp.openTelegramLink(cu); return; } } catch (x) {} location.href = cu; }
      else if (a === 'logout') { if (confirm('Dasturdan chiqasizmi? Qayta kirish uchun login va parol kerak bo‘ladi.')) { try { fetch('/api/app/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).catch(function () {}); } catch (x) {} setTimeout(function () { window.apkLogout && window.apkLogout(); }, 250); } }
      else if (a === 'passwd') {
        var o = prompt('Joriy parol:'); if (o === null) return; var n = prompt('Yangi parol (kamida 6 belgi):'); if (n === null) return;
        post('/api/app/passwd', { old: o, 'new': n }).then(function (r) { say(r && r.ok ? 'Parol almashtirildi.' : ((r && r.error) || 'Xatolik')); });
      }
    });
    var g = p.querySelector('.grid');
    if (g && !g.querySelector('[data-apk-users]')) {
      var ub = document.createElement('button'); ub.className = 'adminOnly hidden wide'; ub.setAttribute('data-apk-users', '1');
      ub.onclick = function () { openSection('apkUsers'); };
      ub.innerHTML = '<b class="apkEm">👥</b><strong>Ilova foydalanuvchilari</strong><small>Login-parol berish, muddat, bloklash</small>';
      g.appendChild(ub);
    }
  }

  /* ---------- 4. Olib tashlangan bo'limlarga yo'llar ---------- */
  var GONE = { more: 1, prep: 1, results: 1, foydali: 1, premium: 1, teacher: 1 };   // teacherStats — mock PDF ro'yxati ham shu konteynerda, yopmaymiz
  var _open = window.openSection, _goHome = window.goHome;
  var curSec = 'home', depth = 0, ignorePop = 0;
  /* v196: «qo'riqchi» yozuv — hech qachon bir zumda ilovadan chiqib ketmasin: bosh sahifada ikki marta bosilsa chiqadi */
  var exitArmed = 0, exitT = null;
  try { history.replaceState({ g: 1 }, ''); history.pushState({ s: 'home' }, ''); } catch (e) {}
  function pushNav(id, extra) { try { history.pushState(Object.assign({ s: id }, extra || {}), ''); depth++; } catch (e) {} }
  window.openSection = function (id) {
    if (GONE[id]) { window.goHome(); return; }
    if (RD) closeReader(true);
    var r = _open.apply(this, arguments);
    if (id === 'apkUsers') renderUsers();
    if (window.APKU.pages[id]) { try { window.APKU.pages[id](); } catch (e) { console.warn(e); } }
    if (id !== curSec) { curSec = id; pushNav(id); }
    try { document.querySelector('.app').scrollTop = 0; window.scrollTo(0, 0); } catch (e) {}
    return r;
  };
  window.goHome = function () {
    if (RD) closeReader(true);
    _goHome.apply(this, arguments); curSec = 'home';
    if (depth > 0) { var d = depth; depth = 0; ignorePop++; try { history.go(-d); } catch (e) { ignorePop--; } }
    try { renderResume(); } catch (e) {}
    runHomeHooks();
  };
  /* v192: qatlamlar (o'yin oynalari, ichki sahifalar) uchun «orqaga» steki */
  var LAY = [];
  window.BackNav = {
    push: function (fn) { LAY.push(fn); pushNav('bn'); return fn; },
    release: function (fn) { var i = LAY.indexOf(fn); if (i < 0) return; LAY.splice(i, 1); if (depth > 0) { ignorePop++; depth--; try { history.back(); } catch (e) { ignorePop--; } } },
    size: function () { return LAY.length; }
  };
  function innerBack() {                                // bo'lim ichidagi «‹ Orqaga» tugmasi (Mumtoz maktab, kutubxona va h.k.)
    try {
      var pg = document.querySelector('main.page:not(.hidden)'); if (!pg) return null;
      var bs = pg.querySelectorAll('button.back'); 
      for (var i = 0; i < bs.length; i++) { var b = bs[i]; if (b.offsetParent !== null && !b.disabled) return b; }
    } catch (e) {}
    return null;
  }
  window.addEventListener('popstate', function (e) {
    if (e.state && e.state.g) {                        // qo'riqchi yozuvga yetdik — bosh sahifa ostidagi chegara
      ignorePop = 0; depth = 0;
      if (exitArmed) { exitArmed = 0; try { history.back(); } catch (x) {} return; }
      exitArmed = 1; clearTimeout(exitT); exitT = setTimeout(function () { exitArmed = 0; }, 2500);
      try { history.pushState({ s: 'home' }, ''); } catch (x) {}
      if (curSec !== 'home') { try { _goHome.call(window); } catch (x) {} curSec = 'home'; try { renderResume(); runHomeHooks(); } catch (x) {} }
      else { try { say('Chiqish uchun yana bir marta bosing'); } catch (x) {} }
      return;
    }
    if (ignorePop > 0) { ignorePop--; return; }
    if (depth > 0) depth--;
    if (LAY.length) { var f = LAY.pop(); try { f(); } catch (x) { console.warn(x); } return; }
    if (RD) { closeReader(true); return; }            // ochiq PDF — «orqaga» uni yopadi
    var ib = curSec !== 'home' ? innerBack() : null;
    if (ib) { try { history.pushState({ s: curSec }, ''); depth++; } catch (x) {} ib.click(); return; }
    var st = (e.state && e.state.s) || 'home';
    if (st === curSec) return;
    curSec = st;
    if (st === 'home') _goHome.call(window); else _open.call(window, st);
    if (st === 'home') { try { renderResume(); } catch (x) {} runHomeHooks(); }
  });

  /* ---------- 5. Admin: ilova foydalanuvchilari ---------- */
  function ensureUsersPage() {
    if ($('apkUsers')) return;
    var m = document.createElement('main'); m.id = 'apkUsers'; m.className = 'page hidden';
    m.innerHTML =
      '<div class="axHead"><button type="button" class="axBack" onclick="APKU.back()">‹</button><h2>👥 Foydalanuvchilar</h2><span class="axHeadR"></span></div>' +
      '<section class="auCard"><b>Yangi foydalanuvchi</b>' +
      '<input id="auName" placeholder="Ism (ixtiyoriy)" autocomplete="off">' +
      '<input id="auLogin" placeholder="Login (lotin harf, raqam, 4–24 belgi)" autocapitalize="none" autocomplete="off">' +
      '<input id="auPass" placeholder="Parol (bo‘sh qoldirsangiz o‘zi yaratiladi)" autocomplete="off">' +
      '<div class="auRow2"><select id="auPrem"><option value="0">Bepul hisob</option><option value="1">Premium bilan</option></select><input id="auDays" placeholder="Premium muddati (kun)" inputmode="numeric" value="30"></div><div class="auRow2"><input id="auNote" placeholder="Izoh (ism, to‘lov sanasi)"></div>' +
      '<button class="auGo" id="auCreate" type="button">Hisob yaratish</button><div id="auResult"></div></section>' +
      '<section class="auCard"><div id="auChips" class="auChips"></div><input id="auQ" placeholder="🔍 Login yoki izoh bo‘yicha qidirish"><div id="auList"><div class="auEmpty">Yuklanmoqda…</div></div></section>';
    var appEl = document.querySelector('.app') || document.body; appEl.insertBefore(m, appEl.querySelector('nav') || null);
    $('auCreate').onclick = createUser;
    var t; $('auQ').oninput = function () { clearTimeout(t); t = setTimeout(loadUsers, 300); };
    $('auChips').onclick = function (e) { var b = e.target.closest('button[data-f]'); if (!b) return; UF = b.getAttribute('data-f'); loadUsers(); };
  }
  function renderUsers() { ensureUsersPage(); loadUsers(); }
  function fmtDate(s) { try { var d = new Date(s); return ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + d.getFullYear(); } catch (e) { return ''; } }
  function fmtDT(s) { try { return new Date(s).toLocaleString('ru-RU', { timeZone: 'Asia/Tashkent', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(',', ''); } catch (e) { return ''; } }
  function ago(s) { try { var m = Math.floor((Date.now() - new Date(s).getTime()) / 60000); if (m < 1) return 'hozir'; if (m < 60) return m + ' daq oldin'; if (m < 1440) return Math.floor(m / 60) + ' soat oldin'; return Math.floor(m / 1440) + ' kun oldin'; } catch (e) { return ''; } }
  function dayKey(s) { try { return new Date(s).toLocaleDateString('sv-SE', { timeZone: 'Asia/Tashkent' }); } catch (e) { return ''; } }
  var UF = 'all';
  function remindText(u) {
    var d = u.expires_at ? fmtDate(u.expires_at) : '';
    return 'Hurmatli ' + u.login + '! “Milliy sertifikat akademiyasi” ilovasiga obunangiz ' + (u.active ? d + ' da tugaydi' : (d ? d + ' da tugagan' : 'tugagan')) + '. Davom ettirish uchun to‘lovni amalga oshirib, chekni yuboring — muddatni darrov uzaytiramiz.';
  }
  function loadUsers() {
    post('/api/app/admin/list', { q: ($('auQ') && $('auQ').value) || '' }).then(function (r) {
      var L = $('auList'); if (!L) return;
      if (!r || !r.ok) { L.innerHTML = '<div class="auEmpty">' + esc((r && r.error) || 'Xatolik') + '</div>'; return; }
      var all = r.items, td = dayKey(new Date().toISOString()), cnt = { all: all.length, soon: 0, exp: 0, blk: 0, nw: 0, act: 0 };
      all.forEach(function (u) { if (u.created && dayKey(u.created) === td) cnt.nw++; if (u.last && dayKey(u.last) === td) cnt.act++; });
      all.forEach(function (u) { if (u.blocked) cnt.blk++; else if (!u.active) cnt.exp++; else if (u.days_left != null && u.days_left <= 7) cnt.soon++; });
      var ch = $('auChips'); if (ch) ch.innerHTML = [['all', 'Hammasi'], ['nw', '🆕 Bugun qo‘shilgan'], ['act', '🟢 Bugun kirgan'], ['soon', '⏳ Tugayotgan'], ['exp', '❌ Tugagan'], ['blk', '⛔ Bloklangan']].map(function (c) { return '<button type="button" data-f="' + c[0] + '" class="' + (UF === c[0] ? 'on' : '') + '">' + c[1] + ' <i>' + cnt[c[0]] + '</i></button>'; }).join('');
      var items = all.filter(function (u) { return UF === 'all' ? true : UF === 'nw' ? (u.created && dayKey(u.created) === td) : UF === 'act' ? (u.last && dayKey(u.last) === td) : UF === 'blk' ? u.blocked : UF === 'exp' ? (!u.blocked && !u.active) : (!u.blocked && u.active && u.days_left != null && u.days_left <= 7); });
      if (UF === 'act') items.sort(function (a, b) { return String(b.last).localeCompare(String(a.last)); });
      if (UF === 'soon') items.sort(function (a, b) { return (a.days_left || 0) - (b.days_left || 0); });
      r = { items: items, max_devices: r.max_devices };
      if (!r.items.length) { L.innerHTML = '<div class="auEmpty">' + (UF === 'all' ? 'Hozircha foydalanuvchi yo‘q.' : 'Bu bo‘limda hech kim yo‘q.') + '</div>'; return; }
      L.innerHTML = r.items.map(function (u) {
        var tag = u.blocked ? '<span class="auTag bad">Bloklangan</span>' : (!u.active ? '<span class="auTag bad">Muddati tugagan</span>' : (u.days_left != null && u.days_left <= 7 ? '<span class="auTag warn">' + u.days_left + ' kun qoldi</span>' : '<span class="auTag">Faol</span>'));
        var exp = u.expires_at ? ('Muddat: ' + fmtDate(u.expires_at) + (u.days_left != null && u.active ? ' (' + u.days_left + ' kun)' : '')) : 'Muddat: cheksiz';
        return '<div class="auItem" data-u="' + u.uid + '" data-l="' + esc(u.login) + '"><div class="auHead"><b>' + esc(u.name || u.login) + '</b>' + tag + '</div>' +
          (u.name ? '<div class="auMeta" style="margin-top:-2px">📱 ' + esc(u.login) + '</div>' : '') +
          '<div class="auMeta">📝 Ro‘yxatdan: <b>' + fmtDT(u.created) + '</b><br>🕒 Oxirgi kirish: <b>' + (u.last ? fmtDT(u.last) + '</b> (' + ago(u.last) + ')' : 'hali kirmagan</b>') + (u.logins ? ' • ' + u.logins + ' marta kirgan' : '') + '<br>' + exp + ' • qurilma: ' + u.devices + '/' + (r.max_devices || 2) + (u.note ? ' • ' + esc(u.note) : '') + '</div>' +
          '<div class="auAct"><button data-a="prem">' + (u.premium ? '👑 Premiumni olish' : '👑 Premium berish') + '</button><button data-a="ext">＋ Uzaytirish</button><button data-a="pw">🔑 Parol</button><button data-a="blk">' + (u.blocked ? '✅ Ochish' : '⛔ Bloklash') + '</button><button data-a="kick">📵 Chiqarish</button><button data-a="rem">📨 Eslatma</button><button class="d" data-a="del">🗑</button></div></div>';
      }).join('');
      L.onclick = function (e) {
        var b = e.target.closest('button[data-a]'); if (!b) return; var it = b.closest('.auItem'), uid = +it.getAttribute('data-u'), lg = it.getAttribute('data-l'), a = b.getAttribute('data-a');
        if (a === 'ext') { var d = prompt(lg + ': necha kunga uzaytiramiz?', '365'); if (!d) return; post('/api/app/admin/extend', { uid: uid, days: d }).then(function (x) { say(x.ok ? 'Muddat uzaytirildi.' : x.error); loadUsers(); }); }
        else if (a === 'pw') { var np = prompt(lg + ': yangi parol (bo‘sh — o‘zi yaratiladi):', ''); if (np === null) return; post('/api/app/admin/reset', { uid: uid, password: np }).then(function (x) { if (x.ok) showCred(lg, x.password, null); else say(x.error); }); }
        else if (a === 'blk') { var blocked = b.textContent.indexOf('Bloklash') >= 0; if (blocked && !confirm(lg + ' bloklansinmi? U darhol chiqib ketadi.')) return; post('/api/app/admin/block', { uid: uid, blocked: blocked }).then(function (x) { say(x.ok ? (blocked ? 'Bloklandi.' : 'Blok olindi.') : x.error); loadUsers(); }); }
        else if (a === 'kick') { post('/api/app/admin/kick', { uid: uid }).then(function (x) { say(x.ok ? 'Barcha qurilmalardan chiqarildi.' : x.error); loadUsers(); }); }
        else if (a === 'rem') { var uu = items.filter(function (x) { return x.uid === uid; })[0]; var tx = remindText(uu); if (navigator.share) navigator.share({ text: tx }).catch(function () {}); else { try { navigator.clipboard.writeText(tx).then(function () { say('Eslatma matni nusxalandi.'); }); } catch (e) { prompt('Nusxalang:', tx); } } }
        else if (a === 'prem') { var uu2 = items.filter(function (x) { return x.uid === uid; })[0], on = !(uu2 && uu2.premium), dd = 0; if (on) { dd = prompt('Necha kun Premium berilsin? (0 — cheksiz)', '30'); if (dd === null) return; } else if (!confirm(lg + ' Premiumdan chiqarilsinmi?')) return; post('/api/app/admin/premium', { uid: uid, on: on, days: dd }).then(function (x) { say(x.ok ? (on ? 'Premium berildi.' : 'Bepul holatga qaytarildi.') : x.error); loadUsers(); }); }
        else if (a === 'del') { if (!confirm(lg + ' butunlay o‘chirilsinmi?')) return; post('/api/app/admin/delete', { uid: uid }).then(function (x) { say(x.ok ? 'O‘chirildi.' : x.error); loadUsers(); }); }
      };
    });
  }
  function showCred(login, pass, exp) {
    var txt = 'Milliy sertifikat akademiyasi ilovasi\nLogin: ' + login + '\nParol: ' + pass + (exp ? '\nMuddat: ' + fmtDate(exp) + ' gacha' : '');
    var R = $('auResult'); if (!R) return;
    R.innerHTML = '<div class="auRes"><b>Tayyor!</b><br>Login: <b>' + esc(login) + '</b><br>Parol: <b>' + esc(pass) + '</b>' + (exp ? '<br>Muddat: ' + fmtDate(exp) + ' gacha' : '') +
      '<br><button type="button" id="auCopy">📋 Nusxalash</button><br><small>Parol faqat hozir ko‘rinadi — foydalanuvchiga yuboring.</small></div>';
    $('auCopy').onclick = function () { try { navigator.clipboard.writeText(txt).then(function () { say('Nusxalandi.'); }, function () { prompt('Nusxalang:', txt); }); } catch (e) { prompt('Nusxalang:', txt); } };
    R.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function createUser() {
    var b = $('auCreate'); b.disabled = true;
    post('/api/app/admin/create', { name: ($('auName') || {}).value || '', login: $('auLogin').value, password: $('auPass').value, days: $('auDays').value, note: $('auNote').value, premium: $('auPrem') && $('auPrem').value === '1' }).then(function (r) {
      b.disabled = false;
      if (r && r.ok) { showCred(r.login, r.password, r.expires_at); $('auLogin').value = ''; if ($('auName')) $('auName').value = ''; $('auPass').value = ''; $('auNote').value = ''; loadUsers(); }
      else say((r && r.error) || 'Xatolik');
    });
  }

  /* ---------- 6. PDF o'quvchi (Mutolaa kabi): fayl berilmaydi, faqat sahifa-rasmlar ko'rsatiladi ---------- */
  var RD = null;
  function wmUrl() {
    var who = '';
    try { who = (JSON.parse(localStorage.getItem('ms_app_prof') || '{}').login) || ''; } catch (e) {}
    var t = esc(who || 'Milliy sertifikat');
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="260" height="200"><text x="20" y="120" transform="rotate(-28 130 100)" font-family="Arial" font-size="20" fill="rgba(0,0,0,0.07)">' + t + '</text></svg>';
    return 'url("data:image/svg+xml;utf8,' + encodeURIComponent(svg) + '")';
  }
  function closeReader(fromNav) {
    if (!RD) return;
    var wasPushed = RD.pushed;
    try { localStorage.setItem(RD.key, String(Math.round((RD.box.scrollTop / Math.max(1, RD.box.scrollHeight - RD.box.clientHeight)) * 1000))); } catch (e) {}
    try { if (RD.last) { RD.last.p = RD.cur || 1; RD.last.n = RD.pages || 0; RD.last.t = Date.now(); localStorage.setItem('ms_last_doc', JSON.stringify(RD.last)); } } catch (e) {}
    if (RD.io) RD.io.disconnect();
    RD.urls.forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) {} });
    if (RD.el.parentNode) RD.el.parentNode.removeChild(RD.el);
    document.body.style.overflow = ''; RD = null;
    if (wasPushed && fromNav !== true && depth > 0) { ignorePop++; depth--; try { history.back(); } catch (e) { ignorePop--; } }
    try { renderResume(); } catch (e) {}
  }
  function openReader(key, title) {
    closeReader();
    var el = document.createElement('div'); el.id = 'apkReader';
    el.innerHTML = '<div class="rdBar"><button type="button" class="rdBack" aria-label="Orqaga">‹</button><span class="rdTitle"></span><span class="rdCnt"></span><button type="button" class="rdBm" aria-label="Xatcho‘p">🔖</button><button type="button" class="rdNt" aria-label="Tungi rejim">🌙</button><button type="button" class="rdZ" aria-label="Kattalashtirish">🔍</button></div><div class="rdBox"><div class="rdWait">📖 Yuklanmoqda…<small>Birinchi ochilishda bir necha soniya ketishi mumkin</small></div></div><div class="rdWm"></div>';
    el.querySelector('.rdTitle').textContent = title || 'Hujjat';
    el.querySelector('.rdWm').style.backgroundImage = wmUrl();
    try { if (localStorage.getItem('ms_rd_night') === '1') el.classList.add('rdNight'); } catch (e) {}
    document.body.appendChild(el); document.body.style.overflow = 'hidden';
    var box = el.querySelector('.rdBox');
    RD = { el: el, box: box, urls: [], io: null, key: 'rd:' + key, ratio: 1.414, zoom: 1, loaded: {}, queue: [], active: 0, lastTap: 0 };
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    el.querySelector('.rdBack').onclick = function () { closeReader(); };
    el.querySelector('.rdNt').onclick = function () { var on = el.classList.toggle('rdNight'); try { localStorage.setItem('ms_rd_night', on ? '1' : '0'); } catch (e) {} };
    RD.pushed = 1; pushNav(curSec, { r: 1 });
    return RD;
  }
  function fillReader(d) {
    var R = RD; if (!R) return; var box = R.box, cnt = R.el.querySelector('.rdCnt'), el = R.el;
    box.innerHTML = ''; cnt.textContent = '1/' + d.pages; R.pages = d.pages; R.cur = 1; R.token = d.token;
    if (d.title) el.querySelector('.rdTitle').textContent = d.title;
    function pageUrl(n, w) { return '/api/doc/page?t=' + encodeURIComponent(d.token) + '&n=' + n + (w ? '&w=' + w : ''); }
    var pages = [];
    for (var i = 0; i < d.pages; i++) {
      var pg = document.createElement('div'); pg.className = 'rdPg'; pg.setAttribute('data-n', i); pg.style.aspectRatio = '1 / 1.414';
      pg.innerHTML = '<span class="rdLoad">' + (i + 1) + '</span>'; box.appendChild(pg); pages.push(pg);
    }
    /* --- kattalashtirish: ikki barmoq, ikki marta bosish, tugma --- */
    function setZoom(z, cx, cy) {
      z = Math.max(1, Math.min(3.2, z)); var r = box.getBoundingClientRect(), px = cx == null ? r.width / 2 : cx - r.left, py = cy == null ? r.height / 2 : cy - r.top;
      var fx = (box.scrollLeft + px) / Math.max(1, box.scrollWidth), fy = (box.scrollTop + py) / Math.max(1, box.scrollHeight);
      R.zoom = z; var base = Math.min(box.clientWidth, 900);
      Array.prototype.forEach.call(box.querySelectorAll('.rdPg'), function (c) { if (z <= 1.001) { c.style.width = ''; c.style.maxWidth = ''; } else { c.style.width = (base * z) + 'px'; c.style.maxWidth = 'none'; } });
      box.scrollLeft = fx * box.scrollWidth - px; box.scrollTop = fy * box.scrollHeight - py;
    }
    function hiRes() {
      if (R.zoom < 1.35 || RD !== R) return; var br = box.getBoundingClientRect();
      pages.filter(function (pg) { var r = pg.getBoundingClientRect(); return r.bottom > br.top - 100 && r.top < br.bottom + 100 && pg.querySelector('img') && !pg.getAttribute('data-hi'); }).slice(0, 4).forEach(function (pg) {
        pg.setAttribute('data-hi', '1'); var n = +pg.getAttribute('data-n');
        fetch(pageUrl(n, 1600)).then(function (r) { if (!r.ok) throw 0; return r.blob(); }).then(function (b) { if (RD !== R) return; var u = URL.createObjectURL(b); R.urls.push(u); var im = pg.querySelector('img'); if (im) im.src = u; }).catch(function () { pg.removeAttribute('data-hi'); });
      });
    }
    el.querySelector('.rdZ').onclick = function () { setZoom(R.zoom < 1.2 ? 1.8 : (R.zoom < 2.4 ? 2.8 : 1)); setTimeout(hiRes, 200); };
    var pinch = null; function dist(t) { return Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY); }
    box.addEventListener('touchstart', function (e) { if (e.touches.length === 2) pinch = { d: dist(e.touches), z: R.zoom }; }, { passive: true });
    box.addEventListener('touchmove', function (e) { if (pinch && e.touches.length === 2) { e.preventDefault(); setZoom(pinch.z * dist(e.touches) / pinch.d, (e.touches[0].clientX + e.touches[1].clientX) / 2, (e.touches[0].clientY + e.touches[1].clientY) / 2); } }, { passive: false });
    box.addEventListener('touchend', function (e) { if (pinch && e.touches.length < 2) { pinch = null; setTimeout(hiRes, 150); } });
    box.addEventListener('click', function (e) {
      if (e.target.getAttribute && e.target.getAttribute('data-retry')) return;
      var now = Date.now();
      if (now - R.lastTap < 300) { clearTimeout(R.tapT); R.lastTap = 0; setZoom(R.zoom > 1.2 ? 1 : 2.2, e.clientX, e.clientY); setTimeout(hiRes, 200); return; }
      R.lastTap = now; R.tapT = setTimeout(function () { el.classList.toggle('rdHide'); }, 300);
    });
    /* --- sahifaga o'tish va xatcho'plar --- */
    function jump(n) { var t = box.querySelector('.rdPg[data-n="' + (n - 1) + '"]'); if (t) box.scrollTop = t.offsetTop - 6; }
    cnt.onclick = function () { var v = prompt('Sahifa raqami (1–' + d.pages + '):', String(R.cur || 1)); var n = parseInt(v, 10); if (n >= 1 && n <= d.pages) jump(n); };
    function bmGet() { try { return JSON.parse(localStorage.getItem('rdbm:' + R.key) || '[]'); } catch (e) { return []; } }
    function bmSet(a) { try { localStorage.setItem('rdbm:' + R.key, JSON.stringify(a)); } catch (e) {} }
    var bmBtn = el.querySelector('.rdBm');
    function bmMark() { bmBtn.classList.toggle('on', bmGet().indexOf(R.cur) >= 0); }
    bmBtn.onclick = function () {
      var old = el.querySelector('.rdPanel'); if (old) { old.remove(); return; }
      var p = document.createElement('div'); p.className = 'rdPanel';
      function draw() { var a = bmGet().sort(function (x, y) { return x - y; }), has = a.indexOf(R.cur) >= 0;
        p.innerHTML = '<div class="rdPH"><b>🔖 Xatcho‘plar</b><button type="button" data-x="1">✕</button></div><button type="button" class="rdAdd" data-t="1">' + (has ? '✓ ' + R.cur + '-sahifa xatcho‘pda — olib tashlash' : '＋ ' + R.cur + '-sahifani xatcho‘pga qo‘shish') + '</button>' +
          (a.length ? a.map(function (n) { return '<div class="rdBI"><button type="button" data-g="' + n + '">📄 ' + n + '-sahifa</button><button type="button" data-r="' + n + '">✕</button></div>'; }).join('') : '<div class="rdNo">Hali xatcho‘p yo‘q</div>'); }
      draw(); p.onclick = function (e) { var b = e.target.closest('button'); if (!b) return;
        if (b.getAttribute('data-x')) { p.remove(); return; }
        if (b.getAttribute('data-t')) { var a = bmGet(), i2 = a.indexOf(R.cur); if (i2 >= 0) a.splice(i2, 1); else a.push(R.cur); bmSet(a); draw(); bmMark(); return; }
        if (b.getAttribute('data-g')) { p.remove(); jump(+b.getAttribute('data-g')); return; }
        if (b.getAttribute('data-r')) { bmSet(bmGet().filter(function (x) { return x !== +b.getAttribute('data-r'); })); draw(); bmMark(); } };
      el.appendChild(p);
    };
    /* --- sahifalarni yuklash (bir vaqtda 3 ta) --- */
    var saved = 0; try { saved = parseInt(localStorage.getItem(R.key) || '0', 10) || 0; } catch (e) {}
    var restored = false;
    function restore() { if (restored || !saved) return; restored = true; setTimeout(function () { if (RD === R) box.scrollTop = (box.scrollHeight - box.clientHeight) * saved / 1000; }, 60); }
    function pump() {
      while (R.active < 3 && R.queue.length) {
        var pg = R.queue.shift(), n = +pg.getAttribute('data-n'); R.active++;
        (function (pg, n) {
          fetch(pageUrl(n)).then(function (r) { if (!r.ok) throw new Error('x'); return r.blob(); }).then(function (b) {
            if (RD !== R) return; var u = URL.createObjectURL(b); R.urls.push(u);
            var im = new Image(); im.draggable = false;
            im.onload = function () { if (RD !== R) return;
              if (!R.set) { R.ratio = im.naturalHeight / im.naturalWidth; R.set = 1; pages.forEach(function (p) { if (!p.querySelector('img')) p.style.aspectRatio = '1 / ' + R.ratio; }); }
              pg.style.aspectRatio = '1 / ' + (im.naturalHeight / im.naturalWidth); pg.innerHTML = ''; pg.appendChild(im); if (n === 0) restore(); if (R.zoom >= 1.35) hiRes(); };
            im.src = u;
          }).catch(function () { if (RD === R) { R.loaded[n] = 0; pg.innerHTML = '<span class="rdLoad err" data-retry="1">⚠️ Yuklanmadi — bosib qayta urining</span>'; } })
            .then(function () { R.active--; if (RD === R) pump(); });
        })(pg, n);
      }
    }
    function want(pg) { var n = +pg.getAttribute('data-n'); if (R.loaded[n]) return; R.loaded[n] = 1; R.queue.push(pg); pump(); }
    pages.forEach(function (p) { p.onclick = function (e) { if (e.target.getAttribute && e.target.getAttribute('data-retry')) { p.innerHTML = '<span class="rdLoad">…</span>'; want(p); } }; });
    R.io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) want(e.target); }); }, { root: box, rootMargin: '900px 0px' });
    pages.forEach(function (p) { R.io.observe(p); });
    var st; box.addEventListener('scroll', function () {
      var mid = box.scrollTop + box.clientHeight / 2, lo = 0;
      for (var k = 0; k < pages.length; k++) { if (pages[k].offsetTop <= mid) lo = k; else break; }
      cnt.textContent = (lo + 1) + '/' + d.pages; R.cur = lo + 1; bmMark();
      if (R.zoom >= 1.35) { clearTimeout(st); st = setTimeout(hiRes, 250); }
    }, { passive: true });
  }

  function renderResume() {
    var g = document.querySelector('#home .grid'); if (!g) return;
    var old = $('apkResume'); if (old) old.remove();
    var d = null; try { d = JSON.parse(localStorage.getItem('ms_last_doc') || 'null'); } catch (e) {}
    if (!d || !d.o || !d.title) return;
    var ago = Math.max(0, Math.round((Date.now() - (d.t || 0)) / 86400000));
    var b = document.createElement('button'); b.id = 'apkResume'; b.type = 'button';
    b.innerHTML = '<span>📖</span><div><small>Davom ettirish</small><b></b><em>' + (d.p ? d.p + (d.n ? '/' + d.n : '') + '-sahifa' : '') + (ago ? ' • ' + ago + ' kun oldin' : ' • bugun') + '</em></div><i>›</i>';
    b.querySelector('b').textContent = d.title;
    b.onclick = function () { openDoc(d.o); };
    g.parentNode.insertBefore(b, g);
  }
  var _busy = false;
  function openDoc(o) {
    if (_busy) return; _busy = true;
    var R = openReader(o.kind + ':' + o.id + ':' + (o.pdf || ''), '');   // darrov ochiladi — foydalanuvchi kutib qolmaydi
    post('/api/doc/open', o).then(function (r) {
      _busy = false;
      if (RD !== R) return;
      if (!r || !r.ok) { closeReader(); say((r && r.error) || 'Faylni ochib bo‘lmadi.'); return; }
      R.last = { o: o, title: r.title || '' }; fillReader(r);
    }).catch(function () { _busy = false; closeReader(); say('Internetga ulanib bo‘lmadi.'); });
  }
  window.apkOpenDoc = openDoc;
  window.sendGazalFile = function (id) { openDoc({ kind: 'bf', id: id }); };
  window.mockPdfSend = function (pid) { openDoc({ kind: 'mock', id: MPDFid, pdf: pid }); };

  /* ---------- 7. Telegramga xos matnlar ilovaga moslanadi ---------- */
  function fixText(root) {
    var list = root.querySelectorAll ? root.querySelectorAll('p.muted, em, small') : [];
    Array.prototype.forEach.call(list, function (n) {
      if (n.__apk) return; var t = n.textContent || '';
      if (/bot chatiga|bot ichida/.test(t) && !/botga o‘ting/.test(t)) {
        n.__apk = 1;
        if (/To‘lov karta/.test(t)) { n.style.display = 'none'; return; }
        if (/Video/.test(t)) n.textContent = 'Videoni bossangiz, u ilovaning o‘zida ochiladi.';
        else if (/Sotib olgach/.test(t)) n.textContent = 'Fayllar ilovaning o‘zida ochiladi.';
        else n.textContent = 'Faylni bossangiz, u ilovaning o‘zida ochiladi. 🔒 Yuklab olish va ulashish yopiq.';
      }
    });
  }
  try { new MutationObserver(function (ms) { ms.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1) fixText(n); }); }); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}

  /* ---------- 8. Narxlarni yashirish (ilovada bitta umumiy to'lov — hamma bo'lim ochiq). Ekspert/AI esse va mock aksiyasi, admin ekranlari — istisno ---------- */
  var KEEP = '#expert,#mock,#admin,#panel,#apkUsers,#teacher,#teacherStats,#testResults,#national,#nationalCreate,#apkAuth,#apkPrem,#apkPay,#apkPayAdm,#apkPayCfg,#apkPromo,#apkPremCard,#apkPremPf,#pmRibbon,.pmModal,.pmLb,.adminOnly';
  var PRICE_RE = /\s*(?:Narx(?:i)?\s*:?\s*)?[(•–—-]*\s*\d{1,3}(?:[\s\u00a0.,]\d{3})*\s*(?:so[‘'’ʻ`]?m|sum|UZS)\b\)?/gi;
  var BUY_RE = /Sotib olish|Xarid qilish|Obuna bo‘lish|To‘lov qilish|Obunani uzaytirish|Kartaga to‘lov/i;
  function stripPrices(root) {
    if (!root || !root.nodeType) return;
    var el = root.nodeType === 1 ? root : root.parentNode; if (!el || (el.closest && el.closest(KEEP))) return;
    var h0 = $('home');   // eskirgan reklama lavhalari («Kurslar: chuqur tayyorgarlik» va h.k.) — ilovada Kurslar bo'limi yo'q
    if (h0) Array.prototype.forEach.call(h0.children, function (c) { if (c.id === 'homeMock' || c.id === 'hero' || c.id === 'verBar' || c.id === 'akadHome' || c.classList.contains('grid') || c.classList.contains('hmCard') || c.id === 'apkPlan' || c.id === 'apkResume') return; if (/foydali|Kurslar:|prepq|openSection\('more'\)/.test(c.innerHTML || '')) c.style.display = 'none'; });
    var h = $('home');
    if (h && (root === document.body || h.contains(root) || root === h)) Array.prototype.forEach.call(h.children, function (c) {
      if (c.id === 'homeMock' || c.id === 'hero' || c.id === 'apkPremCard' || c.id === 'verBar' || c.id === 'akadHome' || c.classList.contains('grid') || c.classList.contains('hmCard')) return;
      if (/\d[\d\s]*\s*so[‘'’ʻ`]?m/i.test(c.textContent || '')) c.style.display = 'none';
    });
    var w = document.createTreeWalker(root.nodeType === 1 ? root : el, NodeFilter.SHOW_TEXT, null), n, batch = [];
    while ((n = w.nextNode())) { var p = n.parentNode; if (!p || /^(SCRIPT|STYLE|TEXTAREA|INPUT)$/.test(p.tagName)) continue; if (PRICE_RE.test(n.nodeValue)) batch.push(n); PRICE_RE.lastIndex = 0; }
    batch.forEach(function (t) { if (t.parentNode && t.parentNode.closest && t.parentNode.closest(KEEP)) return; t.nodeValue = t.nodeValue.replace(PRICE_RE, '').replace(/\(\s*\)/g, ''); });
    var scope = root.nodeType === 1 ? root : el;
    if (scope.querySelectorAll) Array.prototype.forEach.call(scope.querySelectorAll('button,a'), function (b) { if (!b.closest(KEEP) && BUY_RE.test(b.textContent || '')) b.style.display = 'none'; });
  }
  try { new MutationObserver(function (ms) { ms.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1 || n.nodeType === 3) stripPrices(n); }); }); }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}

  /* ---------- 9. Ekspert esse sahifasida: sovg'a qo'llanma ---------- */
  function addGuideCard() {
    var ex = $('expert'); if (!ex || ex.querySelector('.apkGuide')) return;
    var c = document.createElement('div'); c.className = 'apkGuide';
    c.innerHTML = '<span>📘</span><div><b>Esse bo‘yicha ekspert qo‘llanma</b><small>1 ta pullik esse tekshirganingizga sovg‘a</small></div><button type="button">Ochish</button>';
    c.querySelector('button').onclick = function () { openDoc({ kind: 'eguide' }); };
    var h = ex.querySelector('h2,h1,.title') || ex.firstElementChild;
    if (h && h.parentNode === ex) ex.insertBefore(c, h.nextSibling); else ex.insertBefore(c, ex.firstChild);
  }

  /* v201: ismi yo'q eski foydalanuvchidan bir marta ism so'raladi */
  function askName() {
    if ($('apkName')) return;
    var o = document.createElement('div'); o.id = 'apkName';
    o.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(4,10,40,.82);display:flex;align-items:center;justify-content:center;padding:20px';
    o.innerHTML = '<div style="width:100%;max-width:360px;background:#0f2260;border:1.5px solid #d9a93a;border-radius:20px;padding:20px;color:#fff;font-family:inherit"><div style="font-size:34px;text-align:center">👋</div><h3 style="margin:6px 0;text-align:center;font-family:Georgia,serif;color:#ffe08a">Ismingizni yozing</h3><p style="margin:0 0 12px;text-align:center;font-size:13px;color:#cfe0ff">Reyting va natijalarda ism ko‘rinadi.</p><input id="apkNameIn" maxlength="40" placeholder="Ism va familiya" autocomplete="name" style="width:100%;box-sizing:border-box;padding:12px;border-radius:12px;border:1px solid #5a74c8;background:#0b1a44;color:#fff;font-size:16px;font-family:inherit"><div id="apkNameErr" style="min-height:18px;color:#ff9a9a;font-size:12.5px;margin:6px 0"></div><button id="apkNameGo" type="button" style="width:100%;padding:12px;border:0;border-radius:12px;background:#e0a000;color:#1a1200;font-weight:800;font-size:15px;font-family:inherit;cursor:pointer">Saqlash</button></div>';
    document.body.appendChild(o);
    function go() { var v = ($('apkNameIn').value || '').trim(); if (v.length < 2) { $('apkNameErr').textContent = 'Ismingizni yozing.'; return; }
      post('/api/app/name', { name: v }).then(function (r) { if (r && r.ok) { post('/api/ax/profile/set', { full_name: r.name }); saveProfName(r.name); o.remove(); say('Rahmat, ' + r.name + '!'); } else $('apkNameErr').textContent = (r && r.error) || 'Xatolik'; }); }
    $('apkNameGo').onclick = go; $('apkNameIn').addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); });
  }
  function saveProfName(n) { try { var p = JSON.parse(localStorage.getItem('ms_app_prof') || '{}'); if (n && p.name !== n) { p.name = n; localStorage.setItem('ms_app_prof', JSON.stringify(p)); } } catch (e) {} }
  function checkName() { post('/api/app/me', {}).then(function (r) { if (r && r.ok && r.name) saveProfName(r.name); if (r && r.ok && r.needs_name) askName(); }); }
  setTimeout(checkName, 2500);
  function init() { fixHome(); fixNav(); fixProfile(); ensureUsersPage(); fixText(document.body); stripPrices(document.body); renderResume(); addGuideCard(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
