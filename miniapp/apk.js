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
      var sub = el('p', { style: { margin: '0 0 8px', color: '#5a6b61', textAlign: 'center', fontSize: '14px' } }, ['Login va parol bilan kiring']);
      var code = el('input', { id: 'apkCode', placeholder: 'Telegram kodi (botda /app yozing) — ixtiyoriy', inputMode: 'numeric', maxLength: 6 }); Object.assign(code.style, S.inp, { display: 'none' });
      var login = el('input', { id: 'apkLogin', placeholder: 'Login (lotin harf, raqam)', autocapitalize: 'none', autocomplete: 'username' }); Object.assign(login.style, S.inp);
      var pass = el('input', { id: 'apkPass', placeholder: 'Parol (kamida 6 belgi)', type: 'password', autocomplete: 'current-password' }); Object.assign(pass.style, S.inp);
      var msgEl = el('div', { id: 'apkMsg', style: { color: '#c0392b', fontSize: '14px', minHeight: '18px', margin: '4px 0' } }, [msg || '']);
      var go = el('button', { id: 'apkGo', type: 'button' }, ['Kirish']); Object.assign(go.style, S.btn);
      var sw = el('button', { id: 'apkSw', type: 'button', style: { background: 'none', border: '0', color: '#0f7a55', fontSize: '14px', width: '100%', padding: '8px' } }, ['Hisobingiz yo‘qmi? Ro‘yxatdan o‘tish']);
      var hint = el('p', { id: 'apkHint', style: { display: 'none', color: '#5a6b61', fontSize: '13px', margin: '4px 0' } }, ['Telegramdagi bot bilan bog‘lash uchun botda /app yozing va kodni kiriting — bepul tekshiruvlar va to‘lovlaringiz ilovada ham ko‘rinadi. Kodsiz ham ro‘yxatdan o‘tish mumkin.']);
      sw.addEventListener('click', function () { reg = !reg; code.style.display = reg ? 'block' : 'none'; hint.style.display = reg ? 'block' : 'none'; go.textContent = reg ? 'Ro‘yxatdan o‘tish' : 'Kirish'; sw.textContent = reg ? 'Hisobingiz bormi? Kirish' : 'Hisobingiz yo‘qmi? Ro‘yxatdan o‘tish'; setMsg(''); });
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
      var card = el('div', { style: S.card }, [title, sub, code, login, pass, msgEl, go, sw, hint]);
      overlay = el('div', { id: 'apkAuth', style: S.box }, [card]); document.body.appendChild(overlay);
    };
    if (document.body) onReady(); else document.addEventListener('DOMContentLoaded', onReady);
  }
  function setMsg(m) { var d = document.getElementById && document.getElementById('apkMsg'); if (d) d.textContent = m || ''; }

  // ---------- hisob tugmasi (chiqish, parol) ----------
  function addAccountButton() {
    var b = el('button', { id: 'apkAcc', type: 'button', title: 'Hisob' }, ['⚙']);
    Object.assign(b.style, { position: 'fixed', right: '10px', bottom: '92px', zIndex: '9990', width: '38px', height: '38px', borderRadius: '19px', border: '0', background: 'rgba(12,66,50,.78)', color: '#fff', fontSize: '18px' });
    b.addEventListener('click', function () {
      var p = prof(), act = prompt('Hisob: ' + (p.login || '') + '\n\n1 — Parolni almashtirish\n2 — Chiqish\n\nRaqamni kiriting:', '');
      if (act === '2') { api('/api/app/logout', {}, true).then(function () {}, function () {}); lsSet(K, null); lsSet(KP, null); location.reload(); }
      else if (act === '1') { var o = prompt('Joriy parol:'); if (o === null) return; var n = prompt('Yangi parol (kamida 6 belgi):'); if (n === null) return;
        api('/api/app/passwd', { old: o, 'new': n }, true).then(function (r) { alert(r && r.ok ? 'Parol almashtirildi.' : ((r && r.error) || 'Xatolik')); }); }
    });
    document.body.appendChild(b);
  }

  if (!tok()) { showAuth(''); }
  else if (document.body) addAccountButton(); else document.addEventListener('DOMContentLoaded', addAccountButton);
  window.apkLogout = function () { lsSet(K, null); lsSet(KP, null); location.reload(); };
})();
