/* v165 — premium kirish / ro'yxatdan o'tish (telefon + parol). apk.js yuklaydi; xato bo'lsa eski oddiy oyna ishlaydi.
   window.__apkAuthUI(ctx) -> overlay elementi.  ctx: { api(path, body, withTok), done(r, name), adminUrl(), openExt(url), msg } */
(function () {
  'use strict';
  function h(t, a, k) { var e = document.createElement(t); a = a || {}; Object.keys(a).forEach(function (n) { if (n === 'cls') e.className = a[n]; else if (n === 'html') e.innerHTML = a[n]; else e[n] = a[n]; }); (k || []).forEach(function (c) { e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); }); return e; }
  var PHONE_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f3c957" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/></svg>';
  var LOCK_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f3c957" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  var USER_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#f3c957" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.5-6 8-6s7 2 8 6"/></svg>';

  function fmtPhone(v) {   // 90 123 45 67
    var d = String(v || '').replace(/\D/g, ''); if (d.indexOf('998') === 0) d = d.slice(3); d = d.slice(0, 9);
    var o = d.slice(0, 2); if (d.length > 2) o += ' ' + d.slice(2, 5); if (d.length > 5) o += ' ' + d.slice(5, 7); if (d.length > 7) o += ' ' + d.slice(7, 9); return o;
  }
  function field(label, icon, input, extra) {
    var w = h('label', { cls: 'auF' }, [h('span', {}, [label])]);
    var box = h('div', { cls: 'auIn' }); box.innerHTML = icon; box.appendChild(input); if (extra) box.appendChild(extra); w.appendChild(box); return w;
  }

  window.__apkAuthUI = function (ctx) {
    var mode = 'in', busy = false;
    var wrap = h('div', { cls: 'auW' });
    wrap.appendChild(h('div', { cls: 'auTop' }, [h('div', { cls: 'auLogo', html: 'A<span style="color:#7a4b00">+</span>' }),
      h('div', {}, [h('h1', { html: 'Milliy sertifikat <span>A+</span>' }), h('p', {}, ['Imtihonga tayyorlov · Mumtoz tahlil maktabi'])]),
      h('img', { cls: 'auMas', src: 'img/mascot_hi.webp', alt: '' })]));

    var tIn = h('button', { type: 'button', cls: 'on' }, ['Kirish']), tUp = h('button', { type: 'button' }, ['Ro‘yxatdan o‘tish']);
    var tabs = h('div', { cls: 'auTabs' }, [tIn, tUp]);

    var phone = h('input', { type: 'text', inputMode: 'text', placeholder: 'Telefon yoki login', autocomplete: 'username', autocapitalize: 'none', maxLength: 30 });
    var pre = h('i', {}, ['+998']); pre.style.display = 'none';
    function numeric(v) { return /^[\d\s+()-]*$/.test(v) && /\d/.test(v); }
    phone.addEventListener('input', function () {
      var v = phone.value, up = mode === 'up';
      if (up || numeric(v)) { var d = v.replace(/\D/g, ''); if (up || d.length) { phone.value = fmtPhone(v); pre.style.display = 'block'; phone.inputMode = 'numeric'; return; } }
      pre.style.display = 'none';
    });
    var fPhone = field('Telefon raqam', PHONE_SVG, phone); fPhone.querySelector('.auIn').insertBefore(pre, phone);
    var fLabel = fPhone.querySelector('span');

    var name = h('input', { type: 'text', placeholder: 'Ism va familiya', autocomplete: 'name', maxLength: 60 });
    var fName = field('Ismingiz (majburiy)', USER_SVG, name); fName.style.display = 'none';
    var refIn = h('input', { type: 'text', placeholder: 'Masalan: K7M2QX', autocomplete: 'off', autocapitalize: 'characters', maxLength: 8 });
    var fRef = field('Taklif kodi (ixtiyoriy) — +3 kun Premium', USER_SVG, refIn); fRef.style.display = 'none';
    try { var _rq = new URLSearchParams(location.search).get('ref'); if (_rq) refIn.value = String(_rq).toUpperCase().slice(0, 8); } catch (e) {}

    var pass = h('input', { type: 'password', placeholder: 'Kamida 6 belgi', autocomplete: 'current-password', maxLength: 64 });
    var eye = h('button', { type: 'button' }, ['Ko‘rsat']);
    eye.addEventListener('click', function () { var s = pass.type === 'password'; pass.type = s ? 'text' : 'password'; eye.textContent = s ? 'Yashir' : 'Ko‘rsat'; });
    var fPass = field('Parol', LOCK_SVG, pass, eye);

    var code = h('input', { type: 'text', inputMode: 'numeric', maxLength: 6, placeholder: '6 xonali kod (botda /app)' });
    var fCode = field('Admin kodi', LOCK_SVG, code); fCode.className += ' auAdm';
    var adminMode = false;

    var msg = h('div', { id: 'apkMsg', cls: 'auMsg' }, [ctx.msg || '']);
    var go = h('button', { type: 'button', cls: 'auGo', id: 'apkGo' }, ['Kirish']);
    var hint = h('div', { cls: 'auHint' }, ['Bitta hisob — 2 ta qurilmada ishlaydi.']);

    var card = h('div', { cls: 'auCard' }, [tabs, fName, fPhone, fPass, fRef, fCode, msg, go, hint]);
    wrap.appendChild(card);
    wrap.appendChild(h('div', { cls: 'auPerks', html: '<div><b>🎁</b>Bepul boshlang<small>1 esse + kunlik mashq</small></div><div><b>🏆</b>A+ yo‘li<small>Ball va daraja</small></div><div><b>💎</b>Premium<small>To‘liq tayyorlov</small></div>' }));
    var fAdm = h('button', { type: 'button' }, ['Admin kirishi']), fHelp = h('button', { type: 'button' }, ['Parolni unutdim']);
    wrap.appendChild(h('div', { cls: 'auFoot' }, [fAdm, fHelp]));
    var ov = h('div', { id: 'apkAuth' }, [wrap]); document.body.appendChild(ov);

    function setMode(m) {
      mode = m; var up = m === 'up';
      fLabel.textContent = up ? 'Telefon raqam' : 'Telefon yoki login'; phone.placeholder = up ? '90 123 45 67' : 'Telefon yoki login'; phone.value = ''; pre.style.display = up ? 'block' : 'none'; phone.inputMode = up ? 'numeric' : 'text';
      tIn.className = up ? '' : 'on'; tUp.className = up ? 'on' : '';
      fName.style.display = up ? 'block' : 'none'; fRef.style.display = (up && !adminMode) ? 'block' : 'none';
      go.textContent = adminMode ? 'Admin sifatida bog‘lash' : (up ? 'Ro‘yxatdan o‘tish — bepul' : 'Kirish');
      pass.autocomplete = up ? 'new-password' : 'current-password'; msg.textContent = ''; msg.className = 'auMsg';
      hint.textContent = up ? 'Ro‘yxatdan o‘tish bepul. Premium keyinroq, xohlasangiz.' : 'Bitta hisob — 2 ta qurilmada ishlaydi.';
    }
    tIn.addEventListener('click', function () { setMode('in'); }); tUp.addEventListener('click', function () { adminMode = false; fCode.classList.remove('show'); setMode('up'); });
    fAdm.addEventListener('click', function () { adminMode = !adminMode; fCode.classList.toggle('show', adminMode); fAdm.textContent = adminMode ? 'Oddiy kirish' : 'Admin kirishi'; setMode('in'); });
    fHelp.addEventListener('click', function () {
      var raw = phone.value.trim();
      if (!raw) { fail('Avval yuqoridagi maydonga telefon raqamingizni yozing, so‘ng «Parolni unutdim»ni bosing.'); try { phone.focus(); } catch (e) {} return; }
      var lg = numeric(raw) ? '998' + raw.replace(/\D/g, '').replace(/^998/, '') : raw;
      fHelp.disabled = true; msg.className = 'auMsg'; msg.textContent = 'Yuborilmoqda…';
      ctx.api('/api/app/forgot', { login: lg }, false).then(function (r) {
        fHelp.disabled = false;
        if (r && r.ok) {
          msg.className = 'auMsg ok'; msg.textContent = r.msg || 'So‘rov yuborildi.';
          var b = h('button', { type: 'button', cls: 'auGo', style: 'margin-top:10px' }, ['✈️ Adminga Telegramda yozish']);
          b.addEventListener('click', function () { ctx.openExt(ctx.adminUrl()); }); msg.appendChild(b);
        } else msg.textContent = (r && r.error) || 'Xatolik. Qayta urinib ko‘ring.';
      }).catch(function () { fHelp.disabled = false; msg.textContent = 'Internetga ulanib bo‘lmadi.'; });
    });

    function fail(t) { msg.className = 'auMsg'; msg.textContent = t; go.disabled = false; busy = false; }
    go.addEventListener('click', function () {
      if (busy) return; busy = true; go.disabled = true; msg.textContent = '';
      var raw = phone.value.trim(), up = mode === 'up' && !adminMode, isNum = numeric(raw);
      var login = (up || (isNum && !adminMode)) ? '998' + raw.replace(/\D/g, '').replace(/^998/, '') : raw;
      if (up && login.length !== 12) return fail('Telefon raqamni to‘liq kiriting: 90 123 45 67');
      if (!raw) return fail('Telefon yoki loginni kiriting.');
      if (up && name.value.trim().length < 2) return fail('Ismingizni kiriting.');
      if (pass.value.length < 6) return fail('Parol kamida 6 belgi bo‘lsin.');
      var body = { login: login, password: pass.value, device: (navigator.platform || 'android') };
      if (up) body.name = name.value.trim();
      var path = up ? '/api/app/register' : '/api/app/login';
      if (adminMode) { body.code = code.value; path = '/api/app/register'; }
      ctx.api(path, body, false).then(function (r) {
        if (r && r.ok && r.token) { try { if (up && refIn.value.trim()) localStorage.setItem('ms_ref_pending', refIn.value.trim().toUpperCase()); } catch (e) {} msg.className = 'auMsg ok'; msg.textContent = 'Tayyor! Kirilmoqda…'; ctx.done(r, mode === 'up' ? name.value.trim() : ''); }
        else fail((r && r.error) || 'Xatolik. Qayta urinib ko‘ring.');
      }).catch(function () { fail('Internetga ulanib bo‘lmadi.'); });
    });
    [phone, pass, code, name].forEach(function (i) { i.addEventListener('keydown', function (e) { if (e.key === 'Enter') go.click(); }); });
    return ov;
  };
})();
