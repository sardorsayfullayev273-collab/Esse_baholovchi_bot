/* v139 — APK (Android ilova) rejimi. FAQAT APK ichida ishlaydi (User-Agent da «MilliySertifikatApp» bor).
   Telegram ichida (initData bor) yoki oddiy brauzerda — hech narsa qilmaydi, mavjud ishlash tartibi o‘zgarmaydi.
   1) Kirish oynasi: login-parol (Telegram kodi bilan bog‘lash yoki mustaqil hisob) → token.
   2) Barcha /api/ so‘rovlariga X-App-Token qo‘shiladi.
   3) window.Telegram.WebApp o‘rniga xavfsiz «stub» (Mini App kodi o‘zgarmay ishlashi uchun). */
(function () {
  'use strict';
  var TGW = window.Telegram && window.Telegram.WebApp;
  if (TGW && TGW.initData) return;                                   // Telegram ichida
  if (!/MilliySertifikatApp/.test(navigator.userAgent || '')) return; // oddiy brauzer
  document.documentElement.classList.add('apkmode');   // v141: ilova ko'rinishi (apkui.css/js) faqat shu rejimda
  var K = 'ms_app_token', KP = 'ms_app_prof', KA = 'ms_api_base';
  function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} }
  var q = new URLSearchParams(location.search);
  var base = (q.get('api') || window.MINIAPP_API_BASE || ls(KA) || '').replace(/\/$/, '');
  if (base) lsSet(KA, base);
  function tok() { return ls(K) || ''; }
  function prof() { try { return JSON.parse(ls(KP) || 'null') || {}; } catch (e) { return {}; } }
  function openExt(url) { try { location.href = url; } catch (e) {} }

  // ---------- Telegram.WebApp stub ----------
  var noop = function () {}, P = prof();
  var btn = { show: noop, hide: noop, onClick: noop, offClick: noop, setText: noop, enable: noop, disable: noop, showProgress: noop, hideProgress: noop, isVisible: false };
  window.Telegram = { WebApp: {
    initData: '', initDataUnsafe: { user: { id: P.uid || 0, first_name: P.login || '', username: P.login || '' } },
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

  // ---------- fetch: X-App-Token ----------
  var _f = window.fetch.bind(window);
  window.fetch = function (u, o) {
    var url = typeof u === 'string' ? u : ((u && u.url) || ''), isApi = url.indexOf('/api/') !== -1, t = tok();
    if (isApi && t) { o = Object.assign({}, o || {}); var h = new Headers(o.headers || (typeof u !== 'string' && u && u.headers) || {}); h.set('X-App-Token', t); o.headers = h; }
    return _f(u, o).then(function (r) {
      if (isApi && r.status === 401 && tok() && url.indexOf('/api/app/') === -1) { lsSet(K, null); lsSet(KP, null); showAuth('Seans tugadi. Qayta kiring.'); }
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
  var S = { box: { position: 'fixed', left: '0', top: '0', right: '0', bottom: '0', zIndex: '99999', background: '#0c4232', overflow: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', fontFamily: 'system-ui,Arial,sans-serif' },
    card: { background: '#fff', borderRadius: '22px', padding: '22px 18px', width: '100%', maxWidth: '380px', boxShadow: '0 10px 40px rgba(0,0,0,.35)' },
    inp: { width: '100%', boxSizing: 'border-box', padding: '13px 14px', margin: '6px 0', borderRadius: '12px', border: '1.5px solid #b9d6c9', fontSize: '16px' },
    btn: { width: '100%', padding: '14px', margin: '10px 0 4px', border: '0', borderRadius: '14px', background: '#0f7a55', color: '#fff', fontSize: '16px', fontWeight: '700' } };
  var overlay = null;
  function closeAuth() { if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay); overlay = null; }
  function showAuth(msg) {
    if (overlay) { setMsg(msg); return; }
    var reg = false, onReady = function () {
      var title = el('h2', { style: { margin: '6px 0 2px', color: '#0c4232', textAlign: 'center' } }, ['Milliy sertifikat akademiyasi']);
      var sub = el('p', { style: { margin: '0 0 8px', color: '#5a6b61', textAlign: 'center', fontSize: '14px' } }, ['Admin bergan login va parol bilan kiring']);
      var code = el('input', { id: 'apkCode', placeholder: 'Admin kodi (Telegramdagi botda /app)', inputMode: 'numeric', maxLength: 6 }); Object.assign(code.style, S.inp, { display: 'none' });
      var login = el('input', { id: 'apkLogin', placeholder: 'Login', autocapitalize: 'none', autocomplete: 'username' }); Object.assign(login.style, S.inp);
      var pass = el('input', { id: 'apkPass', placeholder: 'Parol', type: 'password', autocomplete: 'current-password' }); Object.assign(pass.style, S.inp);
      var msgEl = el('div', { id: 'apkMsg', style: { color: '#c0392b', fontSize: '14px', minHeight: '18px', margin: '4px 0' } }, [msg || '']);
      var go = el('button', { id: 'apkGo', type: 'button' }, ['Kirish']); Object.assign(go.style, S.btn);
      var hint = el('p', { id: 'apkHint', style: { color: '#5a6b61', fontSize: '13px', margin: '8px 0 2px', textAlign: 'center', lineHeight: '1.45' } }, ['Login va parolni to‘lovdan keyin admin beradi.']);
      var contact = el('button', { id: 'apkContact', type: 'button', style: { background: 'none', border: '0', color: '#0f7a55', fontSize: '14px', width: '100%', padding: '6px', fontWeight: '600' } }, ['Admin bilan bog‘lanish']);
      contact.addEventListener('click', function () { openExt(ADMIN_URL); });
      var sw = el('button', { id: 'apkSw', type: 'button', style: { background: 'none', border: '0', color: '#9aa8a0', fontSize: '12px', width: '100%', padding: '8px' } }, ['Admin kirishi']);
      sw.addEventListener('click', function () { reg = !reg; code.style.display = reg ? 'block' : 'none'; go.textContent = reg ? 'Admin sifatida bog‘lash' : 'Kirish'; sw.textContent = reg ? 'Oddiy kirish' : 'Admin kirishi'; setMsg(''); });
      go.addEventListener('click', function () {
        go.disabled = true; setMsg('');
        var body = { login: login.value, password: pass.value, device: (navigator.platform || 'android') };
        if (reg) body.code = code.value;
        api(reg ? '/api/app/register' : '/api/app/login', body, false).then(function (r) {
          go.disabled = false;
          if (r && r.ok && r.token) { lsSet(K, r.token); lsSet(KP, JSON.stringify({ uid: r.uid, login: r.login, kind: r.kind })); closeAuth(); location.reload(); }
          else setMsg((r && r.error) || 'Xatolik. Qayta urinib ko‘ring.');
        }).catch(function () { go.disabled = false; setMsg('Internetga ulanib bo‘lmadi.'); });
      });
      var card = el('div', { style: S.card }, [title, sub, code, login, pass, msgEl, go, hint, contact, sw]);
      overlay = el('div', { id: 'apkAuth', style: S.box }, [card]); document.body.appendChild(overlay);
    };
    if (document.body) onReady(); else document.addEventListener('DOMContentLoaded', onReady);
  }
  function setMsg(m) { var d = document.getElementById && document.getElementById('apkMsg'); if (d) d.textContent = m || ''; }

  // ---------- ilova ko'rinishi (v141): bosh sahifa, menyu, profil — apkui.js ----------
  function loadUI() {
    var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'apkui.css?v=143'; document.head.appendChild(l);
    var j = document.createElement('script'); j.src = 'apkui.js?v=143'; document.body.appendChild(j);
  }
  var ADMIN_URL = 'https://t.me/Sardor_Sayfullayev777';

  if (!tok()) { showAuth(''); }
  else if (document.body) loadUI(); else document.addEventListener('DOMContentLoaded', loadUI);
  window.apkLogout = function () { lsSet(K, null); lsSet(KP, null); location.reload(); };
})();
