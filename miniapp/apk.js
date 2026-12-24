/* v139 — APK (Android ilova) rejimi. FAQAT APK ichida ishlaydi (User-Agent da «MilliySertifikatApp» bor).
   Telegram ichida (initData bor) yoki oddiy brauzerda — hech narsa qilmaydi, mavjud ishlash tartibi o‘zgarmaydi.
   1) Kirish oynasi: login-parol (Telegram kodi bilan bog‘lash yoki mustaqil hisob) → token.
   2) Barcha /api/ so‘rovlariga X-App-Token qo‘shiladi.
   3) window.Telegram.WebApp o‘rniga xavfsiz «stub» (Mini App kodi o‘zgarmay ishlashi uchun). */
(function () {
  'use strict';
  var TGW = window.Telegram && window.Telegram.WebApp;
  var TG = !!(TGW && TGW.initData);                                   // Telegram ichida
  /* v219: Telegram Mini App ham ilova ko'rinishida (apkmode + tgmode) ochilishi mumkin.
     Rejim cfg.js dagi MINIAPP_NEWUI: 'off' — hech qachon; 'opt' (standart) — foydalanuvchi «✨ Yangi ko'rinish» tugmasi bilan o'zi yoqadi; 'all' — hammaga (⟲ Eski ko'rinishga qaytish mumkin).
     Kirish: Telegram imzosi (X-Init-Data) — login-parol so'ralmaydi, hisob Telegram ID bilan bir xil. */
  if (TG) {
    var NMODE = String(window.MINIAPP_NEWUI || 'opt'), NPICK = null;
    try { var _q = location.search; if (/[?&]ui=new\b/.test(_q)) localStorage.setItem('ms_newui', '1'); else if (/[?&]ui=old\b/.test(_q)) localStorage.setItem('ms_newui', '0'); NPICK = localStorage.getItem('ms_newui'); } catch (e) {}
    var NEWUI = NMODE !== 'off' && ((NMODE === 'all' && NPICK !== '0') || NPICK === '1');
    if (!NEWUI) {
      if (NMODE !== 'off') {
        var _pill = function () {
          try {
            var b = document.createElement('button'); b.type = 'button'; b.id = 'tgNewUi'; b.textContent = '✨ Yangi ko‘rinish';
            b.style.cssText = 'position:fixed;right:12px;bottom:76px;z-index:9990;border:0;border-radius:22px;padding:10px 16px;font:700 13px system-ui,sans-serif;background:#0c297d;color:#fff;box-shadow:0 6px 18px rgba(0,0,0,.28)';
            b.onclick = function () { try { localStorage.setItem('ms_newui', '1'); } catch (e) {} location.reload(); };
            document.body.appendChild(b);
          } catch (e) {}
        };
        if (document.body) _pill(); else document.addEventListener('DOMContentLoaded', _pill);
      }
      return;                                                         // eski Telegram ko'rinishi — hech narsa o'zgarmaydi
    }
  }
  var IN_APK = !TG && /MilliySertifikatApp/.test(navigator.userAgent || '');
  var WEB = false;   // v153: veb-ilova (PWA) — ?app=1 bilan ochilgan yoki bosh ekranga o'rnatilgan oddiy brauzer
  if (!IN_APK && !TG) {
    try {
      var _sa = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
      if (/[?&]app=1\b/.test(location.search) || localStorage.getItem('ms_webapp') === '1' || _sa) { WEB = true; localStorage.setItem('ms_webapp', '1'); }
    } catch (e) { WEB = /[?&]app=1\b/.test(location.search); }
    if (!WEB) return;                                                   // oddiy brauzer — hech narsa o'zgarmaydi
  }
  document.documentElement.classList.add('apkmode');
  if (TG) document.documentElement.classList.add('tgmode');
  /* v194: eski (bot) ko'rinishi miltillamasin — ilova tayyor bo'lguncha logotip ko'rsatiladi */
  var apkReady = function () { document.documentElement.classList.add('apkready'); };
  try {
    var _pre = document.createElement('style'); _pre.id = 'apkPre';
    _pre.textContent = 'html.apkmode:not(.apkready) body>.app,html.apkmode:not(.apkready) .nav,html.apkmode:not(.apkready) nav{visibility:hidden!important}html.apkmode:not(.apkready),html.apkmode:not(.apkready) body{background:#0a2a78!important}html.apkmode:not(.apkready):before{content:"A+";position:fixed;left:0;right:0;top:40%;text-align:center;color:#ffe08a;font:800 72px Georgia,serif;z-index:99999;animation:apkPul 1.2s ease-in-out infinite}html.apkmode:not(.apkready):after{content:"Yuklanmoqda…";position:fixed;left:0;right:0;top:calc(40% + 92px);text-align:center;color:#c9d4f5;font:600 14px sans-serif;z-index:99999}@keyframes apkPul{50%{opacity:.55}}';
    document.head.appendChild(_pre);
  } catch (e) {}
  setTimeout(apkReady, 7000);
  if (WEB) document.documentElement.classList.add('webapp');
  try { var _pf = JSON.parse(localStorage.getItem('ms_prefs') || '{}'); if (_pf.theme === 'dark' || (_pf.theme === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches)) document.documentElement.classList.add('apkdark'); if (_pf.font) document.documentElement.style.zoom = [1, 1.1, 1.2][_pf.font | 0] || 1; } catch (e) {}   // v141: ilova ko'rinishi (apkui.css/js) faqat shu rejimda
  var K = 'ms_app_token', KP = 'ms_app_prof', KA = 'ms_api_base';
  function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  var q = new URLSearchParams(location.search);
  var base = (q.get('api') || window.MINIAPP_API_BASE || ls(KA) || '').replace(/\/$/, '');
  if (base) { try { base = new URL(base).origin; } catch (e) { base = ''; try { localStorage.removeItem(KA); } catch (e2) {} } }   // v156: faqat domen (noto'g'ri ?api= qiymatidan himoya)
  if (base) lsSet(KA, base);
  function tok() { return ls(K) || ''; }
  function prof() { try { return JSON.parse(ls(KP) || 'null') || {}; } catch (e) { return {}; } }
  function openExt(url) { try { location.href = url; } catch (e) {} }

  // ---------- Telegram.WebApp stub ----------
  var noop = function () {}, P = prof();
  var btn = { show: noop, hide: noop, onClick: noop, offClick: noop, setText: noop, enable: noop, disable: noop, showProgress: noop, hideProgress: noop, isVisible: false };
  var STUB = { WebApp: {
    initData: '', initDataUnsafe: { user: { id: P.uid || 0, first_name: ((P.name || '').trim().split(/\s+/)[0]) || P.login || '', username: P.login || '' } },
    version: '8.0', platform: 'android', colorScheme: 'light', themeParams: {}, isExpanded: true, viewportHeight: window.innerHeight, viewportStableHeight: window.innerHeight,
    isVersionAtLeast: function () { return false; },
    ready: noop, expand: noop, close: noop, setHeaderColor: noop, setBackgroundColor: noop, setBottomBarColor: noop, enableClosingConfirmation: noop, disableClosingConfirmation: noop,
    disableVerticalSwipes: noop, enableVerticalSwipes: noop, requestFullscreen: noop, onEvent: noop, offEvent: noop, sendData: noop,
    BackButton: btn, MainButton: btn, SecondaryButton: btn, SettingsButton: btn,
    HapticFeedback: { impactOccurred: noop, notificationOccurred: noop, selectionChanged: noop },
    showAlert: function (m, cb) { try { alert(m); } catch (e) {} if (cb) cb(); },
    showConfirm: function (m, cb) { var r = false; try { r = confirm(m); } catch (e) {} if (cb) cb(r); },
    showPopup: function (p, cb) { var r = false; try { r = confirm((p && (p.message || p.title)) || ''); } catch (e) {} if (cb) cb(r ? 'ok' : 'cancel'); },
    openLink: function (u) { openExt(u); }, openTelegramLink: function (u) { openExt(u); },
    openInvoice: function (u, cb) { try { alert('Telegram Stars to‘lovi ilovada ishlamaydi. To‘lovni Telegramdagi botda amalga oshiring.'); } catch (e) {} if (cb) cb('cancelled'); },
    shareMessage: function (id, cb) { try { alert('Ulashish faqat Telegramda ishlaydi.'); } catch (e) {} if (cb) cb(false); },
    switchInlineQuery: noop
  } };
  if (!TG) window.Telegram = STUB;
  if (TG) { try { var _u = (TGW.initDataUnsafe || {}).user || {}; lsSet(KP, JSON.stringify({ uid: _u.id || 0, login: _u.username ? '@' + _u.username : 'id' + (_u.id || ''), kind: 'tg', name: [_u.first_name, _u.last_name].filter(Boolean).join(' ') })); } catch (e) {} }

  // ---------- fetch: X-App-Token ----------
  var _f = window.fetch.bind(window);
  window.fetch = function (u, o) {
    var url = typeof u === 'string' ? u : ((u && u.url) || ''), isApi = url.indexOf('/api/') !== -1, t = tok();
    if (isApi && t && !TG) { o = Object.assign({}, o || {}); var h = new Headers(o.headers || (typeof u !== 'string' && u && u.headers) || {}); h.set('X-App-Token', t); o.headers = h; }
    else if (isApi && TG) { o = Object.assign({}, o || {}); var h2 = new Headers(o.headers || (typeof u !== 'string' && u && u.headers) || {}); if (!h2.get('X-Init-Data')) h2.set('X-Init-Data', TGW.initData); o.headers = h2; }
    return _f(u, o).then(function (r) {
      if (isApi && r.status === 401 && !TG && tok() && url.indexOf('/api/app/') === -1) { lsSet(K, null); lsSet(KP, null); showAuth('Seans tugadi. Qayta kiring.'); }
      return r;
    });
  };
  function api(path, body, withTok) {
    var h = { 'Content-Type': 'application/json' }; if (withTok && tok()) h['X-App-Token'] = tok();
    return _f(base + path, { method: 'POST', headers: h, body: JSON.stringify(body || {}) }).then(function (r) { return r.json().catch(function () { return { ok: false, error: 'Server javobi noto‘g‘ri.' }; }); });
  }

  // ---------- kirish oynasi ----------
  function el(tag, props, kids) {
    var e = document.createElement(tag); props = props || {};
    Object.keys(props).forEach(function (k) { if (k === 'style') Object.assign(e.style, props[k]); else e[k] = props[k]; });
    (kids || []).forEach(function (c) { e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  var S = { box: { position: 'fixed', left: '0', top: '0', right: '0', bottom: '0', zIndex: '99999', background: '#0b1843', overflow: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', fontFamily: 'system-ui,Arial,sans-serif' },
    card: { background: '#fff', borderRadius: '22px', padding: '22px 18px', width: '100%', maxWidth: '380px', boxShadow: '0 10px 40px rgba(0,0,0,.35)' },
    inp: { width: '100%', boxSizing: 'border-box', padding: '13px 14px', margin: '6px 0', borderRadius: '12px', border: '1.5px solid #b8c2d7', fontSize: '16px' },
    btn: { width: '100%', padding: '14px', margin: '10px 0 4px', border: '0', borderRadius: '14px', background: '#0c297d', color: '#fff', fontSize: '16px', fontWeight: '700' } };
  var overlay = null;
  function closeAuth() { if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay); overlay = null; }
  function showAuth(msg) {
    setTimeout(function () { try { apkReady(); } catch (e) {} }, 400);   // v165: premium kirish oynasi (auth.js); yuklanmasa — eski oddiy oyna
    if (overlay) { setMsg(msg); return; }
    var ctx = { msg: msg || '', api: api, adminUrl: function () { return ADMIN_URL; }, openExt: openExt,
      done: function (r, name) {
        lsSet(K, r.token); lsSet(KP, JSON.stringify({ uid: r.uid, login: r.login, kind: r.kind, name: r.name || '' }));
        var fin = function () { closeAuth(); location.reload(); };
        if (name) api('/api/ax/profile/set', { full_name: name }, true).then(fin, fin); else fin();
      } };
    if (window.__apkAuthUI) { overlay = window.__apkAuthUI(ctx); return; }
    var go = function () {
      var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'auth.css?v=165'; document.head.appendChild(l);
      var sc = document.createElement('script'); sc.src = 'auth.js?v=201';
      sc.onload = function () { if (overlay) return; if (window.__apkAuthUI) overlay = window.__apkAuthUI(ctx); else legacyAuth(msg); };
      sc.onerror = function () { if (!overlay) legacyAuth(msg); };
      document.body.appendChild(sc);
    };
    if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
  }
  function legacyAuth(msg) {
    var reg = false, onReady = function () {
      var title = el('h2', { style: { margin: '6px 0 2px', color: '#0b1843', textAlign: 'center' } }, ['Milliy sertifikat akademiyasi']);
      var sub = el('p', { style: { margin: '0 0 8px', color: '#5a6b61', textAlign: 'center', fontSize: '14px' } }, ['Admin bergan login va parol bilan kiring']);
      var code = el('input', { id: 'apkCode', placeholder: 'Admin kodi (Telegramdagi botda /app)', inputMode: 'numeric', maxLength: 6 }); Object.assign(code.style, S.inp, { display: 'none' });
      var login = el('input', { id: 'apkLogin', placeholder: 'Login', autocapitalize: 'none', autocomplete: 'username' }); Object.assign(login.style, S.inp);
      var pass = el('input', { id: 'apkPass', placeholder: 'Parol', type: 'password', autocomplete: 'current-password' }); Object.assign(pass.style, S.inp);
      var eye = el('button', { id: 'apkEye', type: 'button', style: { background: 'none', border: '0', color: '#0c297d', fontSize: '13px', padding: '2px 4px', width: '100%', textAlign: 'right' } }, ['👁 Parolni ko‘rsatish']);
      eye.addEventListener('click', function () { var show = pass.type === 'password'; pass.type = show ? 'text' : 'password'; eye.textContent = show ? '🙈 Yashirish' : '👁 Parolni ko‘rsatish'; });
      var msgEl = el('div', { id: 'apkMsg', style: { color: '#c0392b', fontSize: '14px', minHeight: '18px', margin: '4px 0' } }, [msg || '']);
      var go = el('button', { id: 'apkGo', type: 'button' }, ['Kirish']); Object.assign(go.style, S.btn);
      var hint = el('p', { id: 'apkHint', style: { color: '#5a6b61', fontSize: '13px', margin: '8px 0 2px', textAlign: 'center', lineHeight: '1.45' } }, ['Login va parolni to‘lovdan keyin admin beradi.']);
      var contact = el('button', { id: 'apkContact', type: 'button', style: { background: 'none', border: '0', color: '#0c297d', fontSize: '14px', width: '100%', padding: '6px', fontWeight: '600' } }, ['Admin bilan bog‘lanish']);
      contact.addEventListener('click', function () { openExt(ADMIN_URL); });
      var payBtn = el('button', { id: 'apkPay', type: 'button', style: { background: '#f5b800', border: '0', color: '#2b1f00', fontSize: '15px', width: '100%', padding: '12px', fontWeight: '700', borderRadius: '12px', margin: '8px 0 2px' } }, ['💳 Qanday kirish mumkin?']);
      var payBox = el('div', { id: 'apkPayBox', style: { display: 'none', background: '#f3f6fa', border: '1px solid #ced6e3', borderRadius: '12px', padding: '12px', margin: '6px 0', color: '#0b1843', fontSize: '14px', lineHeight: '1.5', textAlign: 'left' } });
      payBtn.addEventListener('click', function () {
        if (payBox.style.display === 'block') { payBox.style.display = 'none'; return; }
        payBox.style.display = 'block'; payBox.textContent = '⏳ Yuklanmoqda…';
        api('/api/ax/info', {}, false).then(function (r) {
          if (!r || !r.ok) { payBox.textContent = 'Ma’lumot olinmadi. Internetni tekshiring.'; return; }
          var p = r.pay || {}; payBox.innerHTML = '';
          function line(t, bold) { var d = el('div', { style: { margin: '4px 0', fontWeight: bold ? '700' : '400', whiteSpace: 'pre-wrap' } }, [t]); payBox.appendChild(d); return d; }
          line(p.title || 'Ilovaga kirish', true); line(p.text || '');
          if (p.price) line('💰 Narx: ' + p.price, true);
          if (p.card) { line('💳 Karta: ' + p.card + (p.owner ? ' (' + p.owner + ')' : ''), true); var cp = el('button', { type: 'button', style: { border: '0', background: '#0c297d', color: '#fff', borderRadius: '10px', padding: '8px 12px', fontWeight: '700', margin: '4px 6px 4px 0' } }, ['📋 Karta raqamini nusxalash']); cp.addEventListener('click', function () { try { navigator.clipboard.writeText(String(p.card).replace(/\s+/g, '')).then(function () { cp.textContent = '✓ Nusxalandi'; }); } catch (e) { prompt('Nusxalang:', p.card); } }); payBox.appendChild(cp); }
          if (p.contact_user) { ADMIN_URL = 'https://t.me/' + p.contact_user; var tg = el('button', { type: 'button', style: { border: '0', background: '#229ed9', color: '#fff', borderRadius: '10px', padding: '8px 12px', fontWeight: '700', margin: '4px 6px 4px 0' } }, ['✈️ Telegramda yozish']); tg.addEventListener('click', function () { openExt(ADMIN_URL); }); payBox.appendChild(tg); }
          if (p.contact_phone) { var ph = el('button', { type: 'button', style: { border: '0', background: '#eef1f5', color: '#0b1843', borderRadius: '10px', padding: '8px 12px', fontWeight: '700', margin: '4px 0' } }, ['📞 ' + p.contact_phone]); ph.addEventListener('click', function () { openExt('tel:' + String(p.contact_phone).replace(/[^\d+]/g, '')); }); payBox.appendChild(ph); }
          line('Ketma-ketlik: 1) to‘lovni qiling, 2) chekni adminga yuboring, 3) admin sizga login va parol beradi.');
        }).catch(function () { payBox.textContent = 'Internetga ulanib bo‘lmadi.'; });
      });
      var sw = el('button', { id: 'apkSw', type: 'button', style: { background: 'none', border: '0', color: '#9aa8a0', fontSize: '12px', width: '100%', padding: '8px' } }, ['Admin kirishi']);
      sw.addEventListener('click', function () { reg = !reg; code.style.display = reg ? 'block' : 'none'; go.textContent = reg ? 'Admin sifatida bog‘lash' : 'Kirish'; sw.textContent = reg ? 'Oddiy kirish' : 'Admin kirishi'; setMsg(''); });
      go.addEventListener('click', function () {
        go.disabled = true; setMsg('');
        var body = { login: login.value, password: pass.value, device: (navigator.platform || 'android') };
        if (reg) body.code = code.value;
        api(reg ? '/api/app/register' : '/api/app/login', body, false).then(function (r) {
          go.disabled = false;
          if (r && r.ok && r.token) { lsSet(K, r.token); lsSet(KP, JSON.stringify({ uid: r.uid, login: r.login, kind: r.kind, name: r.name || '' })); closeAuth(); location.reload(); }
          else setMsg((r && r.error) || 'Xatolik. Qayta urinib ko‘ring.');
        }).catch(function () { go.disabled = false; setMsg('Internetga ulanib bo‘lmadi.'); });
      });
      var card = el('div', { style: S.card }, [title, sub, code, login, pass, eye, msgEl, go, hint, payBtn, payBox, contact, sw]);
      overlay = el('div', { id: 'apkAuth', style: S.box }, [card]); document.body.appendChild(overlay);
    };
    if (document.body) onReady(); else document.addEventListener('DOMContentLoaded', onReady);
  }
  function setMsg(m) { var d = document.getElementById && document.getElementById('apkMsg'); if (d) d.textContent = m || ''; }

  // ---------- ilova ko'rinishi (v141): bosh sahifa, menyu, profil — apkui.js ----------
  function loadUI() {
    try { var tc = document.querySelector('meta[name="theme-color"]'); if (tc) tc.setAttribute('content', '#0a2a78'); } catch (e) {}
    ['apkui.css', 'apkx.css', 'premium.css'].concat(WEB ? ['webapp.css'] : []).concat(['blue.css', 'pay.css', 'essekit.css', 'bookkit.css', 'mtkit.css', 'castle.css', 'mgames.css', 'poyga.css', 'dc.css', 'grow.css']).forEach(function (f) { var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = f + (f === 'apkx.css' ? '?v=222' : f === 'apkui.css' ? '?v=216' : f === 'dc.css' ? '?v=199' : f === 'grow.css' ? '?v=216' : f === 'essekit.css' ? '?v=208' : f === 'bookkit.css' ? '?v=176' : f === 'pay.css' ? '?v=172' : f === 'mtkit.css' ? '?v=183' : f === 'castle.css' ? '?v=195' : f === 'poyga.css' ? '?v=203' : f === 'mgames.css' ? '?v=221' : f === 'poyga.css' ? '?v=192' : '?v=166'); document.head.appendChild(l); });
    var left = 14 + (WEB ? 1 : 0);
    // v173: skriptlar parallel yuklanadi (tezroq), tartib saqlanadi (async=false)
    ['apkui.js?v=219', 'apkx.js?v=222', 'essekit.js?v=211', 'bookkit.js?v=178', 'mtkit.js?v=197', 'castle.js?v=221', 'mgames.js?v=221', 'poyga.js?v=216', 'sanat.js?v=205', 'dc.js?v=199', 'grow.js?v=221', 'testpro.js?v=165', 'pay.js?v=197', 'lang.js?v=165'].concat(WEB ? ['web.js?v=165'] : []).forEach(function (f) { var sc = document.createElement('script'); sc.src = f; sc.async = false; sc.onload = sc.onerror = function () { if (--left <= 0) setTimeout(apkReady, 350); }; document.body.appendChild(sc); });
  }
  var ADMIN_URL = 'https://t.me/Sardor_Sayfullayev777';
  var MY_CODE = (/MilliySertifikatApp\/(\d+)/.exec(navigator.userAgent || '') || [0, 0])[1] | 0;
  function updGate() {
    if (!MY_CODE) return;
    api('/api/ax/info', {}, false).then(function (r) {
      if (!r || !r.ok || !r.upd) return; var u = r.upd, url = u.url || '';
      if (r.pay && r.pay.contact_user) ADMIN_URL = 'https://t.me/' + r.pay.contact_user;
      var hard = u.min_code > MY_CODE, soft = !hard && u.latest_code > MY_CODE;
      if (!hard && !soft) return;
      if (soft && ls('ms_upd_seen') === String(u.latest_code)) return;
      var box = el('div', { id: 'apkUpd', style: { position: 'fixed', left: '0', top: '0', right: '0', bottom: hard ? '0' : 'auto', zIndex: '100050', background: hard ? 'rgba(11,24,67,.97)' : '#0b1843', color: '#fff', padding: hard ? '30px 22px' : '12px 14px', display: 'flex', flexDirection: hard ? 'column' : 'row', alignItems: 'center', justifyContent: 'center', textAlign: 'center', gap: '10px', fontFamily: 'system-ui,sans-serif' } });
      var msg = el('div', { style: { fontSize: hard ? '19px' : '14px', fontWeight: '700', lineHeight: '1.4' } }, [hard ? '🔄 Yangi versiya chiqdi' + (u.latest_name ? ' (' + u.latest_name + ')' : '') + '. Davom etish uchun ilovani yangilang.' : '✨ Ilovaning yangi versiyasi bor' + (u.latest_name ? ' (' + u.latest_name + ')' : '') + '.']);
      box.appendChild(msg); if (u.notes) box.appendChild(el('div', { style: { opacity: '.85', fontSize: '14px', whiteSpace: 'pre-wrap' } }, [u.notes]));
      if (url) {
        var full = url.charAt(0) === '/' ? (location.origin + url) : url;
        var go2 = el('button', { type: 'button', style: { border: '0', background: '#f5b800', color: '#2b1f00', borderRadius: '12px', padding: '12px 22px', fontWeight: '700', fontSize: '16px' } }, ['⬇️ Yangilash']);
        go2.addEventListener('click', function () { openExt(full); });
        var cp2 = el('button', { type: 'button', style: { border: '1px solid rgba(255,255,255,.5)', background: 'none', color: '#fff', borderRadius: '12px', padding: '10px 18px', fontWeight: '600' } }, ['📋 Havolani nusxalash (brauzerda oching)']);
        cp2.addEventListener('click', function () { try { navigator.clipboard.writeText(full).then(function () { cp2.textContent = '✓ Nusxalandi'; }); } catch (e) { prompt('Nusxalang:', full); } });
        box.appendChild(go2); box.appendChild(cp2);
      } else { box.appendChild(el('div', { style: { opacity: '.85' } }, ['Yangi versiyani admindan so‘rang.'])); }
      if (!hard) { var x = el('button', { type: 'button', style: { border: '0', background: 'rgba(255,255,255,.18)', color: '#fff', borderRadius: '10px', width: '34px', height: '34px', fontSize: '16px' } }, ['✕']); x.addEventListener('click', function () { lsSet('ms_upd_seen', String(u.latest_code)); box.remove(); }); box.appendChild(x); }
      document.body.appendChild(box);
    }).catch(function () {});
  }
  if (document.body) updGate(); else document.addEventListener('DOMContentLoaded', updGate);

  if (TG) { if (document.body) loadUI(); else document.addEventListener('DOMContentLoaded', loadUI); }
  else if (!tok()) { showAuth(''); }
  else if (document.body) loadUI(); else document.addEventListener('DOMContentLoaded', loadUI);
  window.apkLogout = function () { lsSet(K, null); lsSet(KP, null); location.reload(); };
})();
