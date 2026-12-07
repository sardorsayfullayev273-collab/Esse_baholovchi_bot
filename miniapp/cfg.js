/* v140 — ILOVANI ADMIN BOSHQARISHI (mijoz qismi). Server sozlamasini (/api/cfg/get) bosh sahifa, menyu, matn va elementlarga qo‘llaydi;
   admin uchun boshqaruv oynasi (🧩) va vizual tahrirlash rejimi. Xato bo‘lsa — hech narsa buzilmaydi (try/catch, ?nocfg=1 — xavfsiz rejim).
   Matnlar faqat textContent orqali chiqariladi (XSS yo‘q). */
(function () {
  'use strict';
  if (/[?&]nocfg=1/.test(location.search)) return;
  var UA = navigator.userAgent || '', TGW = window.Telegram && window.Telegram.WebApp;
  var PLAT = (TGW && TGW.initData) ? 'tg' : (/MilliySertifikatApp/.test(UA) ? 'apk' : 'web');
  var BUILD = parseInt((UA.match(/MilliySertifikatApp\/(\d+)/) || [])[1] || '0', 10) || 0;
  var KEY = 'ms_cfg_v1', CFG = null, VER = 0, ADMIN = false, ED = null, EDIT = false, applying = false, BASE_TILES = null, TAB = 'tiles', SEL = null;
  var TILE_NAMES = { national: 'Diagnostik test', expert: 'Esse tekshirish', akad: 'Mumtoz tahlil maktabi', attestwin: 'Attestatsiya tayyorlov', dicts: 'Lug‘atlar', more: 'Boshqa imkoniyatlar', prepq: 'Kunlik savol va topshiriqlar', resq: 'Natijalarimiz', vdq: 'Ichki guruhlar uchun' };
  var NAV_NAMES = { home: 'Bosh', mashq: 'Mashq', foydali: 'Kurslar', mock: 'Mock', rating: 'Reyting', profil: 'Profil' };
  var TEXT_SEL = { brand_title: ['header .brand h1', 'Sarlavha (logo yonida)'], brand_sub: ['header .brand p', 'Kichik sarlavha'], hero_span: ['#home .hero > span', 'Bosh sahifa: kichik yozuv'], hero_h2: ['#home .hero h2', 'Bosh sahifa: asosiy sarlavha'], hero_p: ['#home .hero > p', 'Bosh sahifa: izoh'] };
  var $ = function (id) { return document.getElementById(id); };
  function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  function pOk(p) { return !p || p === 'all' || p === PLAT; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function dflt() { return { tiles: {}, custom_tiles: [], banners: [], pages: {}, nav: {}, texts: {}, rules: [], app: { min_build: 0, latest_build: 0, apk_url: '', update_text: '', open_signup: true, maintenance: { on: false, text: '', platform: 'all' } } }; }
  function h(tag, props, kids) { var e = document.createElement(tag); props = props || {}; Object.keys(props).forEach(function (k) { if (k === 'style') Object.assign(e.style, props[k]); else if (k === 'class') e.className = props[k]; else e[k] = props[k]; }); (kids || []).forEach(function (c) { if (c === null || c === undefined) return; e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); }); return e; }
  function css() {
    if ($('cfgCss')) return; var s = h('style', { id: 'cfgCss' });
    s.textContent = '.cfgHide{display:none!important}.cfgTile b .cfgIc{margin-right:6px}.cfgBn{margin:10px 14px;padding:12px 14px;border-radius:16px;display:flex;gap:10px;align-items:center;color:#fff;position:relative}.cfgBn p{margin:2px 0 0;font-size:13.5px;opacity:.92}.cfgBn b{font-size:15px}.cfgBn button{background:#fff;color:#0c4232;border:0;border-radius:12px;padding:8px 12px;font-weight:700;white-space:nowrap}.cfgBn .x{position:absolute;right:8px;top:4px;cursor:pointer;opacity:.7;font-style:normal}.cfgBn-green{background:#0f7a55}.cfgBn-gold{background:#b88400}.cfgBn-red{background:#b3261e}.cfgBn-blue{background:#1d5fbf}.cfgBn-dark{background:#1f2a26}' +
      '#cfgPage,#cfgAdmin{padding:14px 14px 110px}#cfgPage img{max-width:100%;border-radius:14px;margin:8px 0}#cfgPage p{white-space:pre-wrap;line-height:1.55}.cfgBtn{display:block;width:100%;margin:8px 0;padding:13px;border:0;border-radius:14px;background:#0f7a55;color:#fff;font-size:15px;font-weight:700}' +
      '#cfgMaint{position:fixed;inset:0;z-index:99998;background:#0c4232;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:28px;text-align:center}#cfgMaint button{margin-top:16px;padding:13px 22px;border:0;border-radius:14px;background:#f4b700;color:#0c2b20;font-weight:700;font-size:16px}' +
      '.cfgTabs{display:flex;gap:6px;overflow-x:auto;margin:8px 0}.cfgTabs button{border:1.5px solid #b9d6c9;background:#fff;border-radius:12px;padding:8px 11px;white-space:nowrap;font-size:13.5px}.cfgTabs button.on{background:#0f7a55;color:#fff;border-color:#0f7a55}' +
      '.cfgRow{background:#fff;border:1px solid #d7e8dd;border-radius:14px;padding:10px;margin:8px 0}.cfgRow input[type=text],.cfgRow input[type=number],.cfgRow input[type=date],.cfgRow select,.cfgRow textarea{width:100%;box-sizing:border-box;padding:10px;margin:4px 0;border:1.5px solid #cfe0d5;border-radius:10px;font-size:14.5px;font-family:inherit}.cfgRow label{font-size:12.5px;color:#5a6b61;display:block;margin-top:6px}.cfgLine{display:flex;gap:8px;align-items:center}.cfgLine>*{flex:1}.cfgLine .sm{flex:0 0 auto}.cfgSm{padding:7px 11px;border:1.5px solid #b9d6c9;background:#fff;border-radius:10px;font-size:14px}.cfgSm.del{color:#b3261e;border-color:#e3b5b1}' +
      '#cfgBar{position:sticky;bottom:84px;background:#fff;border-top:1px solid #d7e8dd;padding:10px 0;display:flex;gap:8px;z-index:5}#cfgBar button{flex:1;padding:12px;border-radius:12px;border:0;font-weight:700;font-size:14.5px}#cfgBar .pri{background:#0f7a55;color:#fff}#cfgBar .sec{background:#e8f3ec;color:#0c4232}' +
      '.cfgEditing *{cursor:crosshair!important}.cfgSelected{outline:3px solid #f4b700!important;outline-offset:2px}#cfgSheet{position:fixed;left:0;right:0;bottom:0;z-index:99997;background:#fff;border-radius:20px 20px 0 0;box-shadow:0 -8px 30px rgba(0,0,0,.28);padding:14px}#cfgSheet button{margin:4px 4px 0 0}';
    document.head.appendChild(s);
  }

  // ------------------------------------------------------------------ qo'llash
  function textNodeOf(el) { var n = Array.prototype.filter.call(el.childNodes, function (c) { return c.nodeType === 3 && c.nodeValue.trim(); }); return n.length ? n[0] : null; }
  function setText(el, v) { if (el.dataset.cfgT0 === undefined) { var tn = textNodeOf(el); el.dataset.cfgT0 = tn ? tn.nodeValue : el.textContent; } var tn2 = textNodeOf(el); if (tn2) tn2.nodeValue = v; else if (!el.children.length) el.textContent = v; }
  function resetAll() {
    Array.prototype.forEach.call(document.querySelectorAll('.cfgHide'), function (e) { e.classList.remove('cfgHide'); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-cfg-order]'), function (e) { e.style.order = ''; e.removeAttribute('data-cfg-order'); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-cfg-t0]'), function (e) { var tn = textNodeOf(e); if (tn) tn.nodeValue = e.dataset.cfgT0; else if (!e.children.length) e.textContent = e.dataset.cfgT0; e.removeAttribute('data-cfg-t0'); });
    Array.prototype.forEach.call(document.querySelectorAll('.cfgTile,#cfgBanners'), function (e) { e.remove(); });
  }
  function protectedEl(el) { return !!(el.closest && el.closest('#cfgAdmin,#cfgSheet,#cfgBar,#cfgMaint,#apkAuth')) || el.matches('html,body,.app,main') || (el.querySelector && (el.querySelector('header .brand .mark') || el.querySelector('#cfgAdminTile'))) || el.id === 'cfgAdminTile' || el.matches('header .brand .mark,header .brand'); }
  function setOrder(el, v) { el.style.order = String(v); el.setAttribute('data-cfg-order', '1'); }
  function runAction(a) {
    if (!a) return; var w = window.Telegram && window.Telegram.WebApp;
    try {
      if (a.type === 'url') { if (w && w.openLink) w.openLink(a.value); else window.open(a.value, '_blank'); }
      else if (a.type === 'tg') { if (w && w.openTelegramLink) w.openTelegramLink(a.value); else window.open(a.value, '_blank'); }
      else if (a.type === 'page') openPage(a.value);
      else if (a.type === 'section') { if (a.value === 'akad' && typeof window.openAkad === 'function') window.openAkad(); else if (typeof window.openSection === 'function') window.openSection(a.value); }
    } catch (e) { console.error('cfg action', e); }
  }
  function applyTexts() { Object.keys(TEXT_SEL).forEach(function (k) { var v = (CFG.texts || {})[k]; if (!v) return; var el = document.querySelector(TEXT_SEL[k][0]); if (el) setText(el, v); }); }
  function applyNav() {
    var n = CFG.nav || {};
    Array.prototype.forEach.call(document.querySelectorAll('.nav button[data-k]'), function (b) {
      var c = n[b.getAttribute('data-k')]; if (!c) return; if (c.show === false && b.getAttribute('data-k') !== 'home') b.classList.add('cfgHide');
      if (c.label) { var sp = b.querySelector('span'); if (sp) setText(sp, c.label); } if (c.order) setOrder(b, c.order);
    });
  }
  function applyTiles() {
    var grid = document.querySelector('#home .grid'); if (!grid) return;
    Object.keys(CFG.tiles || {}).forEach(function (k) {
      var c = CFG.tiles[k], b = grid.querySelector('button[data-sec="' + k + '"]'); if (!b) return;
      if (c.show === false || !pOk(c.platform)) b.classList.add('cfgHide'); if (c.order) setOrder(b, c.order);
      if (c.title) { var t = b.querySelector('strong') || b.querySelector('b'); if (t) setText(t, c.title); } if (c.sub) { var s = b.querySelector('small'); if (s) setText(s, c.sub); }
    });
    (CFG.custom_tiles || []).forEach(function (t) {
      if (t.show === false || !pOk(t.platform)) return;
      var b = h('button', { class: 'cfgTile', type: 'button' }, [h('b', {}, [h('span', { class: 'cfgIc' }, [t.icon || '⭐'])]), h('strong', {}, [t.title]), h('small', {}, [t.sub || ''])]);
      b.setAttribute('data-cfg-tile', t.id); b.addEventListener('click', function () { if (!EDIT) runAction(t.action); }); if (t.order) setOrder(b, t.order); grid.appendChild(b);
    });
    if (ADMIN) addAdminTile(grid);
  }
  function addAdminTile(grid) {
    if ($('cfgAdminTile')) return; var b = h('button', { id: 'cfgAdminTile', class: 'cfgTile', type: 'button' }, [h('b', {}, [h('span', { class: 'cfgIc' }, ['🧩'])]), h('strong', {}, ['Ilova boshqaruvi']), h('small', {}, ['Admin: tugmalar, bannerlar, sahifalar, menyu'])]);
    b.addEventListener('click', openAdmin); grid.appendChild(b); setOrder(b, 9999);
  }
  function dismissed(b) { return ls('ms_cfg_dis_' + b.id + '_' + (b.rev || 0)) === '1'; }
  function inWindow(b) { var now = Date.now(), f = b.from ? Date.parse(b.from.replace(' ', 'T')) : 0, t = b.to ? Date.parse(b.to.replace(' ', 'T')) : 0; return (!f || now >= f) && (!t || now <= t + (b.to.length <= 10 ? 86400000 : 0)); }
  function applyBanners() {
    var home = $('home'); if (!home) return; var list = (CFG.banners || []).filter(function (b) { return b.show !== false && pOk(b.platform) && inWindow(b) && !(b.dismissible !== false && dismissed(b)); });
    var upd = updateBanner(); if (upd) list.unshift(upd); if (!list.length) return;
    var box = h('div', { id: 'cfgBanners' }, list.map(function (b) {
      var el = h('div', { class: 'cfgBn cfgBn-' + (b.color || 'green') }, [h('div', { style: { flex: '1' } }, [b.title ? h('b', {}, [b.title]) : null, b.text ? h('p', {}, [b.text]) : null])]);
      if (b.btn && b.action) { var bt = h('button', { type: 'button' }, [b.btn]); bt.addEventListener('click', function () { if (!EDIT) runAction(b.action); }); el.appendChild(bt); }
      if (b.dismissible !== false) { var x = h('i', { class: 'x' }, ['✕']); x.addEventListener('click', function () { lsSet('ms_cfg_dis_' + b.id + '_' + (b.rev || 0), '1'); el.remove(); }); el.appendChild(x); }
      return el; }));
    home.insertBefore(box, home.firstChild);
  }
  function updateBanner() {
    var a = CFG.app || {}; if (PLAT !== 'apk' || !a.latest_build || BUILD >= a.latest_build) return null;
    return { id: 'upd', rev: a.latest_build, title: 'Ilovaning yangi versiyasi bor', text: a.update_text || 'Yangilash tavsiya etiladi.', btn: a.apk_url ? 'Yuklab olish' : '', action: a.apk_url ? { type: 'url', value: a.apk_url } : null, color: 'gold', dismissible: true };
  }
  function selMatches(sel) { try { return Array.prototype.slice.call(document.querySelectorAll(sel)); } catch (e) { return []; } }
  function applyRules() {
    (CFG.rules || []).forEach(function (r) {
      selMatches(r.sel).forEach(function (el) {
        if (protectedEl(el)) return;
        if (r.op === 'hide') el.classList.add('cfgHide'); else if (r.op === 'text') setText(el, r.val); else if (r.op === 'order') setOrder(el, parseInt(r.val, 10) || 0);
      });
    });
  }
  function applyApp() {
    var a = CFG.app || {}, m = a.maintenance || {}, old = $('cfgMaint'); if (old) old.remove();
    var block = null;
    if (m.on && pOk(m.platform) && !ADMIN) block = { t: m.text || 'Texnik ishlar olib borilmoqda. Birozdan keyin qayta urinib ko‘ring.', btn: 'Qayta urinish', fn: function () { location.reload(); } };
    else if (PLAT === 'apk' && a.min_build && BUILD < a.min_build) block = { t: a.update_text || 'Ilovani yangilash kerak.', btn: a.apk_url ? 'Yangilash' : '', fn: function () { runAction({ type: 'url', value: a.apk_url }); } };
    if (!block) return;
    var kids = [h('h2', {}, ['Milliy sertifikat akademiyasi']), h('p', {}, [block.t])]; if (block.btn) { var b = h('button', { type: 'button' }, [block.btn]); b.addEventListener('click', block.fn); kids.push(b); }
    document.body.appendChild(h('div', { id: 'cfgMaint' }, kids));
  }
  var obs = null, timer = null;
  function applyAll() {
    if (!CFG || applying) return; applying = true; if (obs) obs.disconnect();
    try { resetAll(); applyTexts(); applyNav(); applyTiles(); applyBanners(); applyRules(); applyApp(); } catch (e) { console.error('cfg', e); }
    if (BASE_TILES === null) { BASE_TILES = Array.prototype.map.call(document.querySelectorAll('#home .grid > button[data-sec]'), function (b) { return b.getAttribute('data-sec'); }); }
    applying = false; watch();
  }
  function watch() {
    if (!window.MutationObserver) return; if (!obs) obs = new MutationObserver(function (ms) {
      if (applying) return; var ext = ms.some(function (m) { return !(m.target.closest && m.target.closest('#cfgAdmin,#cfgSheet,#cfgBar,#cfgBanners,.cfgTile,#cfgMaint,#apkAuth')); });
      if (!ext) return; clearTimeout(timer); timer = setTimeout(applyAll, 400); });
    obs.observe(document.body, { childList: true, subtree: true, characterData: false });
  }

  // ------------------------------------------------------------------ o'z sahifalari
  function pageMain() { var m = $('cfgPage'); if (!m) { var any = document.querySelector('main'); m = h('main', { id: 'cfgPage', class: 'hidden' }); (any && any.parentNode ? any.parentNode : document.body).appendChild(m); } return m; }
  function openPage(id) {
    var p = (CFG && CFG.pages || {})[id]; if (!p) return; var m = pageMain(); m.innerHTML = '';
    var back = h('button', { class: 'back', type: 'button' }, ['‹ Orqaga']); back.addEventListener('click', function () { if (typeof window.goHome === 'function') window.goHome(); }); m.appendChild(back);
    m.appendChild(h('h2', {}, [p.title || '']));
    (p.blocks || []).forEach(function (b) {
      if (b.t === 'text') m.appendChild(h('p', {}, [b.v])); else if (b.t === 'h') m.appendChild(h('h3', {}, [b.v])); else if (b.t === 'sep') m.appendChild(h('hr'));
      else if (b.t === 'img' && /^https:\/\//.test(b.v)) m.appendChild(h('img', { src: b.v, alt: '' }));
      else if (b.t === 'btn') { var bt = h('button', { class: 'cfgBtn', type: 'button' }, [b.v || 'Ochish']); bt.addEventListener('click', function () { runAction(b.a); }); m.appendChild(bt); }
    });
    if (typeof window.openSection === 'function') window.openSection('cfgPage');
  }
  window.cfgOpenPage = openPage;

  // ------------------------------------------------------------------ yuklash
  function load() {
    var c = ls(KEY); if (c) { try { var o = JSON.parse(c); CFG = o.cfg; VER = o.ver || 0; applyAll(); } catch (e) {} }
    var f = (typeof window.apiFetch === 'function') ? window.apiFetch : window.fetch.bind(window), u = (typeof window.apiUrl === 'function') ? window.apiUrl('/api/cfg/get') : '/api/cfg/get';
    f(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ver: VER }) }).then(function (r) { return r.json(); }).then(function (d) {
      if (!d || !d.ok) return; if (!d.unchanged && d.cfg) { CFG = Object.assign(dflt(), d.cfg); VER = d.ver; lsSet(KEY, JSON.stringify({ ver: VER, cfg: CFG })); }
      if (!CFG) CFG = dflt(); applyAll();
    }).catch(function () { if (!CFG) { CFG = dflt(); } });
    var tries = 0, iv = setInterval(function () {   // admin ekanini ME dan bilamiz (app.js loadMe)
      tries++; var me = null; try { me = (typeof ME !== 'undefined') ? ME : null; } catch (e) {}
      if (me && me.ok !== undefined) { clearInterval(iv); if (me.is_admin) { ADMIN = true; if (CFG) applyAll(); } } else if (tries > 40) clearInterval(iv);
    }, 500);
  }
  // admin: logotip ustiga 5 marta bosish
  var taps = 0, tapT = null;
  document.addEventListener('click', function (e) {
    if (EDIT) return; var mk = e.target.closest && e.target.closest('header .brand .mark'); if (!mk) return; taps++; clearTimeout(tapT); tapT = setTimeout(function () { taps = 0; }, 1500);
    if (taps >= 5) { taps = 0; if (ADMIN) openAdmin(); }
  }, true);

  // ------------------------------------------------------------------ ADMIN oynasi
  function api(path, body) {
    var f = (typeof window.apiFetch === 'function') ? window.apiFetch : window.fetch.bind(window), u = (typeof window.apiUrl === 'function') ? window.apiUrl(path) : path;
    return f(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }).then(function (r) { return r.json(); });
  }
  function toast(m) { if (window.Telegram && window.Telegram.WebApp && window.Telegram.WebApp.showAlert) window.Telegram.WebApp.showAlert(m); else alert(m); }
  function adminMain() { var m = $('cfgAdmin'); if (!m) { var any = document.querySelector('main'); m = h('main', { id: 'cfgAdmin', class: 'hidden' }); (any && any.parentNode ? any.parentNode : document.body).appendChild(m); } return m; }
  function openAdmin() {
    api('/api/cfg/admin/get', {}).then(function (d) {
      if (!d.ok) { toast(d.error || 'Xatolik'); return; } ED = Object.assign(dflt(), d.cfg); VER = d.ver; EDIT = false; document.body.classList.remove('cfgEditing'); closeSheet(); render(); if (typeof window.openSection === 'function') window.openSection('cfgAdmin');
    });
  }
  window.cfgOpenAdmin = openAdmin;
  function order(list) { return list.slice().sort(function (a, b) { return (a.o - b.o) || (a.i - b.i); }); }
  function tileList() {
    var base = BASE_TILES || Object.keys(TILE_NAMES), items = [];
    base.forEach(function (k, i) { var c = ED.tiles[k] || {}; items.push({ kind: 'tile', key: k, o: c.order || 0, i: i }); });
    ED.custom_tiles.forEach(function (t, i) { items.push({ kind: 'custom', key: t.id, o: t.order || 0, i: 100 + i }); });
    return order(items);
  }
  function setTab(t) { TAB = t; render(); }
  function field(label, el) { return h('div', {}, [h('label', {}, [label]), el]); }
  function inp(val, on, ph, type) { var e = h('input', { type: type || 'text', value: val === undefined || val === null ? '' : val, placeholder: ph || '' }); e.addEventListener('input', function () { on(e.value); }); return e; }
  function area(val, on, ph, rows) { var e = h('textarea', { rows: rows || 3, placeholder: ph || '' }); e.value = val || ''; e.addEventListener('input', function () { on(e.value); }); return e; }
  function sel(val, opts, on) { var e = h('select'); opts.forEach(function (o) { var op = h('option', { value: o[0] }, [o[1]]); if (String(o[0]) === String(val)) op.selected = true; e.appendChild(op); }); e.addEventListener('change', function () { on(e.value); }); return e; }
  function chk(val, label, on) { var c = h('input', { type: 'checkbox' }); c.checked = !!val; c.addEventListener('change', function () { on(c.checked); }); return h('label', { style: { display: 'flex', gap: '8px', alignItems: 'center', fontSize: '14px', color: '#0d2b22' } }, [c, label]); }
  var PL = [['all', 'Hammasi'], ['apk', 'Faqat APK'], ['tg', 'Faqat Telegram'], ['web', 'Faqat veb']];
  var AT = [['', '— amal yo‘q —'], ['url', 'Havola (https)'], ['tg', 'Telegram havolasi'], ['page', 'O‘z sahifam'], ['section', 'Ichki bo‘lim']];
  function actionEd(a, set) {
    a = a || { type: '', value: '' }; var wrap = h('div');
    wrap.appendChild(field('Tugma amali', sel(a.type, AT, function (v) { var n = v ? { type: v, value: (a && a.value) || '' } : null; set(n); render(); })));
    if (a.type) wrap.appendChild(field(a.type === 'page' ? 'Sahifa identifikatori (Sahifalar bo‘limidagi)' : a.type === 'section' ? 'Bo‘lim nomi (masalan: mock, rating, videodars)' : 'Manzil', inp(a.value, function (v) { a.value = v; set(a); }, a.type === 'url' ? 'https://...' : a.type === 'tg' ? 'https://t.me/...' : '')));
    return wrap;
  }
  function move(list, i, d) { var j = i + d; if (j < 0 || j >= list.length) return; var t = list[i]; list[i] = list[j]; list[j] = t; }
  function renumber(items) { items.forEach(function (it, n) { var o = (n + 1) * 10; if (it.kind === 'tile') { ED.tiles[it.key] = Object.assign({ show: true, title: '', sub: '', platform: 'all' }, ED.tiles[it.key] || {}, { order: o }); } else { var t = ED.custom_tiles.filter(function (x) { return x.id === it.key; })[0]; if (t) t.order = o; } }); }
  function tabTiles(box) {
    box.appendChild(h('p', { class: 'muted' }, ['Bosh sahifa tugmalari. ▲▼ — joylashuv, ko‘z belgisi — ko‘rsatish/yashirish, ✏️ — nom va izoh.']));
    var items = tileList();
    items.forEach(function (it, idx) {
      var isT = it.kind === 'tile', c = isT ? (ED.tiles[it.key] || {}) : ED.custom_tiles.filter(function (x) { return x.id === it.key; })[0] || {}, shown = c.show !== false;
      var name = (c.title) || (isT ? TILE_NAMES[it.key] : '⭐ ' + c.title), row = h('div', { class: 'cfgRow' });
      var top = h('div', { class: 'cfgLine' }, [h('b', { style: { flex: '1' } }, [(shown ? '' : '🙈 ') + name + (isT ? '' : '  (yangi)')])]);
      var mk = function (txt, fn, cls) { var b = h('button', { class: 'cfgSm sm' + (cls ? ' ' + cls : ''), type: 'button' }, [txt]); b.addEventListener('click', fn); return b; };
      top.appendChild(mk(shown ? '👁' : '🙈', function () { if (isT) { ED.tiles[it.key] = Object.assign({ show: true, order: 0, title: '', sub: '', platform: 'all' }, ED.tiles[it.key] || {}); ED.tiles[it.key].show = !shown; } else c.show = !shown; render(); }));
      top.appendChild(mk('▲', function () { var a = items.slice(); move(a, idx, -1); renumber(a); render(); })); top.appendChild(mk('▼', function () { var a = items.slice(); move(a, idx, 1); renumber(a); render(); }));
      if (!isT) top.appendChild(mk('🗑', function () { ED.custom_tiles = ED.custom_tiles.filter(function (x) { return x.id !== it.key; }); render(); }, 'del'));
      row.appendChild(top);
      var det = h('details', {}, [h('summary', {}, ['✏️ Tahrirlash'])]);
      var tgt = isT ? function () { return (ED.tiles[it.key] = Object.assign({ show: true, order: 0, title: '', sub: '', platform: 'all' }, ED.tiles[it.key] || {})); } : function () { return c; };
      det.appendChild(field(isT ? 'Nomi (bo‘sh = asl nom)' : 'Nomi', inp(c.title, function (v) { tgt().title = v; }, isT ? TILE_NAMES[it.key] : '')));
      det.appendChild(field('Izoh (kichik yozuv)', inp(c.sub, function (v) { tgt().sub = v; })));
      if (!isT) { det.appendChild(field('Belgi (emoji)', inp(c.icon, function (v) { c.icon = v; }, '🎁'))); det.appendChild(actionEd(c.action, function (a) { c.action = a || { type: 'url', value: '' }; })); }
      det.appendChild(field('Kimga ko‘rinadi', sel(c.platform || 'all', PL, function (v) { tgt().platform = v; })));
      row.appendChild(det); box.appendChild(row);
    });
    var add = h('button', { class: 'cfgBtn', type: 'button' }, ['➕ Yangi tugma qo‘shish']); add.addEventListener('click', function () { ED.custom_tiles.push({ id: 'c' + Date.now().toString(36), title: 'Yangi tugma', sub: '', icon: '⭐', action: { type: 'url', value: 'https://' }, order: 0, platform: 'all', show: true }); render(); }); box.appendChild(add);
  }
  function tabBanners(box) {
    ED.banners.forEach(function (b, i) {
      var row = h('div', { class: 'cfgRow' }); row.appendChild(h('div', { class: 'cfgLine' }, [h('b', {}, [(b.show === false ? '🙈 ' : '') + (b.title || b.text || 'Banner').slice(0, 40)]), (function () { var d = h('button', { class: 'cfgSm sm del', type: 'button' }, ['🗑']); d.addEventListener('click', function () { ED.banners.splice(i, 1); render(); }); return d; })()]));
      var det = h('details', {}, [h('summary', {}, ['✏️ Tahrirlash'])]);
      det.appendChild(field('Sarlavha', inp(b.title, function (v) { b.title = v; }))); det.appendChild(field('Matn', area(b.text, function (v) { b.text = v; }, '', 3)));
      det.appendChild(field('Tugma yozuvi (ixtiyoriy)', inp(b.btn, function (v) { b.btn = v; }))); det.appendChild(actionEd(b.action, function (a) { b.action = a; }));
      det.appendChild(field('Rang', sel(b.color || 'green', [['green', 'Yashil'], ['gold', 'Oltin'], ['red', 'Qizil'], ['blue', 'Ko‘k'], ['dark', 'To‘q']], function (v) { b.color = v; })));
      det.appendChild(field('Boshlanish sanasi (ixtiyoriy)', inp(b.from, function (v) { b.from = v; }, '2026-12-20', 'date'))); det.appendChild(field('Tugash sanasi (ixtiyoriy)', inp(b.to, function (v) { b.to = v; }, '', 'date')));
      det.appendChild(field('Kimga ko‘rinadi', sel(b.platform || 'all', PL, function (v) { b.platform = v; })));
      det.appendChild(chk(b.show !== false, 'Ko‘rinsin', function (v) { b.show = v; })); det.appendChild(chk(b.dismissible !== false, 'Foydalanuvchi yopa olsin (✕)', function (v) { b.dismissible = v; }));
      det.appendChild(chk(false, 'Yopganlarga qayta ko‘rsatish (yangi versiya)', function (v) { if (v) b.rev = (b.rev || 0) + 1; })); row.appendChild(det); box.appendChild(row);
    });
    var add = h('button', { class: 'cfgBtn', type: 'button' }, ['➕ Yangi banner']); add.addEventListener('click', function () { ED.banners.push({ id: 'b' + Date.now().toString(36), title: 'Yangi banner', text: '', btn: '', action: null, color: 'green', from: '', to: '', platform: 'all', dismissible: true, show: true, rev: 0 }); render(); }); box.appendChild(add);
  }
  var BT = [['text', 'Matn'], ['h', 'Sarlavha'], ['img', 'Rasm (https)'], ['btn', 'Tugma'], ['sep', 'Chiziq']];
  function tabPages(box) {
    box.appendChild(h('p', { class: 'muted' }, ['O‘z sahifalaringiz. Ularni «Bosh sahifa» dagi yangi tugma yoki banner orqali ochasiz (amal: «O‘z sahifam»).']));
    Object.keys(ED.pages).forEach(function (pid) {
      var p = ED.pages[pid], row = h('div', { class: 'cfgRow' });
      row.appendChild(h('div', { class: 'cfgLine' }, [h('b', {}, [(p.title || pid) + '  [' + pid + ']']), (function () { var d = h('button', { class: 'cfgSm sm del', type: 'button' }, ['🗑']); d.addEventListener('click', function () { delete ED.pages[pid]; render(); }); return d; })()]));
      var det = h('details', {}, [h('summary', {}, ['✏️ Tahrirlash'])]); det.appendChild(field('Sahifa nomi', inp(p.title, function (v) { p.title = v; })));
      p.blocks.forEach(function (bl, i) {
        var r = h('div', { class: 'cfgRow' }); r.appendChild(h('div', { class: 'cfgLine' }, [h('b', {}, [(BT.filter(function (x) { return x[0] === bl.t; })[0] || ['', bl.t])[1]]),
          (function () { var u = h('button', { class: 'cfgSm sm', type: 'button' }, ['▲']); u.addEventListener('click', function () { move(p.blocks, i, -1); render(); }); return u; })(), (function () { var u = h('button', { class: 'cfgSm sm', type: 'button' }, ['▼']); u.addEventListener('click', function () { move(p.blocks, i, 1); render(); }); return u; })(),
          (function () { var u = h('button', { class: 'cfgSm sm del', type: 'button' }, ['✕']); u.addEventListener('click', function () { p.blocks.splice(i, 1); render(); }); return u; })()]));
        if (bl.t !== 'sep') r.appendChild(bl.t === 'text' ? area(bl.v, function (v) { bl.v = v; }, 'Matn', 4) : inp(bl.v, function (v) { bl.v = v; }, bl.t === 'img' ? 'https://...' : bl.t === 'btn' ? 'Tugma yozuvi' : 'Sarlavha'));
        if (bl.t === 'btn') r.appendChild(actionEd(bl.a, function (a) { bl.a = a; })); det.appendChild(r);
      });
      var ad = h('div', { class: 'cfgLine' }); BT.forEach(function (t) { var b = h('button', { class: 'cfgSm', type: 'button' }, ['+ ' + t[1]]); b.addEventListener('click', function () { p.blocks.push({ t: t[0], v: '', a: null }); render(); }); ad.appendChild(b); }); det.appendChild(ad);
      row.appendChild(det); box.appendChild(row);
    });
    var add = h('button', { class: 'cfgBtn', type: 'button' }, ['➕ Yangi sahifa']); add.addEventListener('click', function () { var id = 'p' + Date.now().toString(36); ED.pages[id] = { title: 'Yangi sahifa', blocks: [{ t: 'text', v: '', a: null }] }; render(); }); box.appendChild(add);
  }
  function tabNav(box) {
    var keys = Object.keys(NAV_NAMES); var cur = keys.map(function (k, i) { var c = ED.nav[k] || {}; return { k: k, o: c.order || 0, i: i }; }); cur = order(cur);
    cur.forEach(function (it, idx) {
      var k = it.k, c = ED.nav[k] = Object.assign({ show: true, label: '', order: 0 }, ED.nav[k] || {}); var row = h('div', { class: 'cfgRow' });
      var line = h('div', { class: 'cfgLine' }, [h('b', {}, [NAV_NAMES[k]]), k === 'home' ? h('span', { class: 'muted' }, ['(doim ko‘rinadi)']) : chk(c.show !== false, 'Ko‘rinsin', function (v) { c.show = v; })]);
      [['▲', -1], ['▼', 1]].forEach(function (d) { var b = h('button', { class: 'cfgSm sm', type: 'button' }, [d[0]]); b.addEventListener('click', function () { var a = cur.slice(); move(a, idx, d[1]); a.forEach(function (x, n) { ED.nav[x.k] = Object.assign({ show: true, label: '' }, ED.nav[x.k] || {}, { order: (n + 1) * 10 }); }); render(); }); line.appendChild(b); });
      row.appendChild(line); row.appendChild(field('Yozuv (bo‘sh = asl)', inp(c.label, function (v) { c.label = v; }, NAV_NAMES[k]))); box.appendChild(row);
    });
  }
  function tabTexts(box) { Object.keys(TEXT_SEL).forEach(function (k) { var el = document.querySelector(TEXT_SEL[k][0]); var row = h('div', { class: 'cfgRow' }); row.appendChild(field(TEXT_SEL[k][1], inp(ED.texts[k], function (v) { if (v) ED.texts[k] = v; else delete ED.texts[k]; }, (el && (el.dataset.cfgT0 || el.textContent)) || ''))); box.appendChild(row); }); }
  function tabElems(box) {
    box.appendChild(h('p', { class: 'muted' }, ['Vizual tahrirlash: ilovaning ISTALGAN elementini bosing — yashirish, matnini o‘zgartirish yoki joyini almashtirish mumkin. Bosh sahifadagi logotip va shu boshqaruv himoyalangan.']));
    var go = h('button', { class: 'cfgBtn', type: 'button' }, ['🎯 Tahrirlash rejimini yoqish']); go.addEventListener('click', startEdit); box.appendChild(go);
    ED.rules.forEach(function (r, i) { var row = h('div', { class: 'cfgRow' }); row.appendChild(h('div', { class: 'cfgLine' }, [h('div', {}, [h('b', {}, [{ hide: '🙈 Yashirish', text: '✏️ Matn', order: '↕️ Tartib' }[r.op] + (r.op === 'text' ? ': ' + r.val : r.op === 'order' ? ': ' + r.val : '')]), h('div', { class: 'muted', style: { fontSize: '12px', wordBreak: 'break-all' } }, [r.sel])]), (function () { var d = h('button', { class: 'cfgSm sm del', type: 'button' }, ['🗑']); d.addEventListener('click', function () { ED.rules.splice(i, 1); render(); }); return d; })()])); box.appendChild(row); });
  }
  function tabApp(box) {
    var a = ED.app, m = a.maintenance, row = h('div', { class: 'cfgRow' });
    row.appendChild(h('b', {}, ['📱 APK versiyasi'])); row.appendChild(field('Minimal versiya raqami (bundan eskilar ishlamaydi)', inp(a.min_build, function (v) { a.min_build = parseInt(v, 10) || 0; }, '0', 'number'))); row.appendChild(field('Eng yangi versiya raqami (eskilariga taklif)', inp(a.latest_build, function (v) { a.latest_build = parseInt(v, 10) || 0; }, '0', 'number')));
    row.appendChild(field('APK yuklab olish havolasi', inp(a.apk_url, function (v) { a.apk_url = v; }, 'https://...'))); row.appendChild(field('Yangilash xabari', inp(a.update_text, function (v) { a.update_text = v; }))); box.appendChild(row);
    var r2 = h('div', { class: 'cfgRow' }); r2.appendChild(h('b', {}, ['🛠 Texnik ishlar rejimi'])); r2.appendChild(chk(m.on, 'Yoqilgan (adminlardan boshqa hammaga to‘siq chiqadi)', function (v) { m.on = v; })); r2.appendChild(field('Xabar', area(m.text, function (v) { m.text = v; }, 'Texnik ishlar olib borilmoqda…', 3))); r2.appendChild(field('Kimga', sel(m.platform || 'all', PL, function (v) { m.platform = v; }))); box.appendChild(r2);
    var r3 = h('div', { class: 'cfgRow' }); r3.appendChild(h('b', {}, ['👤 Ro‘yxatdan o‘tish'])); r3.appendChild(chk(a.open_signup !== false, 'Ilovada kodsiz (Telegramsiz) ro‘yxatdan o‘tish ochiq', function (v) { a.open_signup = v; })); box.appendChild(r3);
  }
  function tabHist(box) {
    box.appendChild(h('p', { class: 'muted' }, ['Har saqlash yangi versiya. Istalganiga qaytish mumkin (oxirgi 30 ta).']));
    api('/api/cfg/admin/history', {}).then(function (d) { if (!d.ok) return; d.items.forEach(function (x, i) { var row = h('div', { class: 'cfgRow' }); var b = h('button', { class: 'cfgSm sm', type: 'button' }, ['↩️ Qaytarish']); b.addEventListener('click', function () { api('/api/cfg/admin/rollback', { id: x.id }).then(function (r) { toast(r.ok ? 'Qaytarildi (v' + r.ver + ')' : r.error); if (r.ok) openAdmin(); }); }); row.appendChild(h('div', { class: 'cfgLine' }, [h('div', {}, [h('b', {}, ['v' + x.id + (i === 0 ? '  (hozirgi)' : '')]), h('div', { class: 'muted', style: { fontSize: '12px' } }, [(x.at || '').replace('T', ' ').slice(0, 16) + ' • ' + (x.note || '')])]), i === 0 ? null : b])); box.appendChild(row); }); });
  }
  var TABS = [['tiles', '🏠 Bosh sahifa'], ['banners', '📢 Bannerlar'], ['pages', '📄 Sahifalar'], ['nav', '⬇️ Menyu'], ['texts', '✍️ Matnlar'], ['elems', '🎯 Elementlar'], ['app', '📱 APK/Server'], ['hist', '🕘 Tarix']];
  function render() {
    var m = adminMain(); m.innerHTML = ''; var back = h('button', { class: 'back', type: 'button' }, ['‹ Orqaga']); back.addEventListener('click', function () { CFG = Object.assign(dflt(), JSON.parse(ls(KEY) || '{"cfg":{}}').cfg || {}); applyAll(); if (typeof window.goHome === 'function') window.goHome(); }); m.appendChild(back);
    m.appendChild(h('h2', {}, ['🧩 Ilova boshqaruvi']));
    var tabs = h('div', { class: 'cfgTabs' }); TABS.forEach(function (t) { var b = h('button', { type: 'button', class: TAB === t[0] ? 'on' : '' }, [t[1]]); b.addEventListener('click', function () { setTab(t[0]); }); tabs.appendChild(b); }); m.appendChild(tabs);
    var box = h('div', { id: 'cfgBox' }); m.appendChild(box); ({ tiles: tabTiles, banners: tabBanners, pages: tabPages, nav: tabNav, texts: tabTexts, elems: tabElems, app: tabApp, hist: tabHist })[TAB](box);
    var bar = h('div', { id: 'cfgBar' }); var pv = h('button', { class: 'sec', type: 'button' }, ['👁 Ko‘rib chiqish']), sv = h('button', { class: 'pri', type: 'button' }, ['💾 E‘lon qilish']), rs = h('button', { class: 'sec', type: 'button' }, ['↺ Standart']);
    pv.addEventListener('click', function () { CFG = clone(ED); applyAll(); if (typeof window.goHome === 'function') window.goHome(); toast('Ko‘rib chiqish: o‘zgarishlar hali saqlanmagan.'); });
    sv.addEventListener('click', save); rs.addEventListener('click', function () { if (!confirm('Hamma sozlama standartga qaytariladi (versiya tarixda qoladi). Davom etasizmi?')) return; api('/api/cfg/admin/reset', {}).then(function (r) { if (r.ok) { toast('Standartga qaytarildi'); lsSet(KEY, null); location.reload(); } else toast(r.error); }); });
    bar.appendChild(pv); bar.appendChild(sv); bar.appendChild(rs); m.appendChild(bar);
  }
  function save() {
    api('/api/cfg/admin/save', { cfg: ED, note: 'admin paneli' }).then(function (r) {
      if (!r.ok) { toast(r.error || 'Saqlab bo‘lmadi'); return; } VER = r.ver; CFG = clone(ED); lsSet(KEY, JSON.stringify({ ver: VER, cfg: CFG })); applyAll(); toast('✅ E‘lon qilindi (v' + VER + '). Foydalanuvchilarda keyingi ochilishda ko‘rinadi.');
    });
  }

  // ------------------------------------------------------------------ vizual tahrirlash
  function selOf(el) {
    var parts = [], cur = el; while (cur && cur !== document.body && cur.nodeType === 1) {
      var tag = cur.tagName.toLowerCase();
      if (cur.id && !/^cfg|^apk/.test(cur.id)) { parts.unshift('#' + (window.CSS && CSS.escape ? CSS.escape(cur.id) : cur.id)); break; }
      var da = cur.getAttribute('data-sec') ? ['data-sec', cur.getAttribute('data-sec')] : cur.getAttribute('data-k') ? ['data-k', cur.getAttribute('data-k')] : null;
      if (da) { parts.unshift(tag + '[' + da[0] + '="' + da[1] + '"]'); break; }
      var i = 1, s = cur; while ((s = s.previousElementSibling)) if (s.tagName === cur.tagName) i++; parts.unshift(tag + ':nth-of-type(' + i + ')'); cur = cur.parentElement;
    }
    return parts.join(' > ');
  }
  function closeSheet() { var s = $('cfgSheet'); if (s) s.remove(); Array.prototype.forEach.call(document.querySelectorAll('.cfgSelected'), function (e) { e.classList.remove('cfgSelected'); }); SEL = null; }
  function startEdit() {
    EDIT = true; document.body.classList.add('cfgEditing'); if (typeof window.goHome === 'function') window.goHome();
    var bar = h('div', { id: 'cfgEditBar', style: { position: 'fixed', right: '8px', top: '8px', zIndex: '99998', background: '#f4b700', color: '#0c2b20', padding: '8px 10px 8px 14px', borderRadius: '18px', display: 'flex', gap: '8px', alignItems: 'center', fontWeight: '700', fontSize: '13px', boxShadow: '0 4px 16px rgba(0,0,0,.3)' } }, [h('span', {}, ['🎯 Elementni bosing'])]);
    var done = h('button', { class: 'cfgSm', type: 'button' }, ['Tugatish']); done.addEventListener('click', stopEdit); bar.appendChild(done); document.body.appendChild(bar);
  }
  function stopEdit() { EDIT = false; document.body.classList.remove('cfgEditing'); closeSheet(); var b = $('cfgEditBar'); if (b) b.remove(); TAB = 'elems'; render(); if (typeof window.openSection === 'function') window.openSection('cfgAdmin'); }
  function addRule(sel, op, val) { ED.rules = ED.rules.filter(function (r) { return !(r.sel === sel && r.op === op); }); ED.rules.push({ sel: sel, op: op, val: val === undefined ? '' : String(val) }); CFG = clone(ED); applyAll(); }
  function moveEl(el, dir) {
    var par = el.parentElement, cs = par && getComputedStyle(par); if (!par || !/flex|grid/.test(cs.display)) { toast('Bu joyda tartibni o‘zgartirib bo‘lmaydi (elementlar ketma-ket joylashgan). Yashirish yoki matnni o‘zgartirish mumkin.'); return; }
    var sibs = Array.prototype.filter.call(par.children, function (c) { return !protectedEl(c) || c === el; }).map(function (c, i) { return { el: c, o: parseInt(getComputedStyle(c).order, 10) || 0, i: i }; }); sibs = order(sibs);
    var idx = sibs.map(function (x) { return x.el; }).indexOf(el), j = idx + dir; if (j < 0 || j >= sibs.length) return;
    var t = sibs[idx]; sibs[idx] = sibs[j]; sibs[j] = t; sibs.forEach(function (x, n) { var s = selOf(x.el); if (s && !protectedEl(x.el)) { ED.rules = ED.rules.filter(function (r) { return !(r.sel === s && r.op === 'order'); }); ED.rules.push({ sel: s, op: 'order', val: String((n + 1) * 10) }); } });
    CFG = clone(ED); applyAll();
  }
  function openSheet(el) {
    closeSheet(); SEL = el; el.classList.add('cfgSelected'); var s = selOf(el), label = (el.textContent || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 50);
    var sh = h('div', { id: 'cfgSheet' }, [h('div', { style: { fontWeight: '700', marginBottom: '2px' } }, [label || el.tagName]), h('div', { class: 'muted', style: { fontSize: '11.5px', wordBreak: 'break-all', marginBottom: '6px' } }, [s])]);
    var btn = function (t, fn) { var b = h('button', { class: 'cfgSm', type: 'button' }, [t]); b.addEventListener('click', fn); sh.appendChild(b); };
    if (protectedEl(el)) sh.appendChild(h('div', { style: { color: '#b3261e', fontSize: '13px' } }, ['Bu element himoyalangan (logotip, boshqaruv).']));
    else {
      btn('🙈 Yashirish', function () { addRule(s, 'hide'); closeSheet(); }); btn('✏️ Matn', function () { var cur = (textNodeOf(el) || { nodeValue: el.textContent }).nodeValue; var v = prompt('Yangi matn:', (cur || '').trim()); if (v !== null && v.trim()) { addRule(s, 'text', v.trim()); closeSheet(); } });
      btn('⬆️', function () { moveEl(el, -1); closeSheet(); }); btn('⬇️', function () { moveEl(el, 1); closeSheet(); });
      if (ED.rules.some(function (r) { return r.sel === s; })) btn('↩️ Qoidani o‘chirish', function () { ED.rules = ED.rules.filter(function (r) { return r.sel !== s; }); CFG = clone(ED); applyAll(); closeSheet(); });
    }
    btn('✖ Yopish', closeSheet); document.body.appendChild(sh);
  }
  document.addEventListener('click', function (e) {
    if (!EDIT) return; var t = e.target; if (t.closest && t.closest('#cfgSheet,#cfgEditBar')) return;
    e.preventDefault(); e.stopPropagation(); var el = t.closest && (t.closest('button,a,section,.hmCard,h1,h2,h3,p,small,img,input,select,textarea,label,.card,[data-sec],[data-k]') || t); if (el) openSheet(el);
  }, true);

  function boot() { css(); load(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
