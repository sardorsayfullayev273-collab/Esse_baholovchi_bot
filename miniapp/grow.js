/* v209 — FAQAT APK/veb-ilova (html.apkmode): oflayn xabari, 🔔 bildirishnomalar, referal (do'st taklif qilish), natijani ulashish rasmi,
   admin: parol so'rovlari va e'lon. Telegram Mini Appga tegmaydi. window.GROW. */
(function () {
  'use strict';
  var H = document.documentElement; if (!H.classList.contains('apkmode')) return;
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function say(m) { try { if (typeof notify === 'function') notify(m); else alert(m); } catch (e) { try { alert(m); } catch (x) {} } }
  function post(path, body) {
    return fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.json().catch(function () { return { ok: false, error: 'Server javobi noto‘g‘ri.' }; }); })
      .catch(function () { return { ok: false, error: 'Internetga ulanib bo‘lmadi.' }; });
  }
  function prof() { try { return JSON.parse(ls('ms_app_prof') || '{}') || {}; } catch (e) { return {}; } }
  function loggedIn() { return !!ls('ms_app_token'); }
  function isAdmin() { try { return !!(typeof ME !== 'undefined' && ME && ME.is_admin); } catch (e) { return false; } }
  function baseUrl() { var b = ls('ms_api_base') || location.origin || ''; return /^https?:/.test(b) ? b.replace(/\/$/, '') : 'https://esse-baholovchi-bot.onrender.com'; }
  function ago(s) { try { var m = Math.floor((Date.now() - new Date(s).getTime()) / 60000); if (m < 1) return 'hozir'; if (m < 60) return m + ' daq oldin'; if (m < 1440) return Math.floor(m / 60) + ' soat oldin'; return Math.floor(m / 1440) + ' kun oldin'; } catch (e) { return ''; } }

  /* ---------- 1. Oflayn xabari ---------- */
  var offEl = null, offOn = false;
  function setOff(v) {
    if (v === offOn) return; offOn = v;
    if (!offEl) { offEl = document.createElement('div'); offEl.id = 'gwOff'; offEl.setAttribute('role', 'status'); document.body.appendChild(offEl); }
    offEl.innerHTML = '📡 Internet yo‘q. Ba’zi bo‘limlar (AI esse, chempionat, to‘lov) ishlamaydi.<button type="button" id="gwOffX">Qayta urinish</button>';
    offEl.classList.toggle('on', v);
    var b = $('gwOffX'); if (b) b.onclick = function () { fetch('/api/ax/info', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }).then(function () { setOff(false); }).catch(function () {}); };
  }
  (function () {
    var _f = window.fetch;
    window.fetch = function (u, o) {
      var p = _f.apply(this, arguments);
      try {
        var url = typeof u === 'string' ? u : ((u && u.url) || '');
        if (url.indexOf('/api/') !== -1) p.then(function () { setOff(false); }, function (e) { if (!e || e.name !== 'AbortError') setOff(true); });
      } catch (e) {}
      return p;
    };
    window.addEventListener('offline', function () { setOff(true); });
    window.addEventListener('online', function () { setOff(false); pollInbox(); });
  })();

  /* ---------- 2. Qatlam (sheet) yordamchisi ---------- */
  var SH = null;
  function sheet(html, cls) {
    closeSheet();
    var d = document.createElement('div'); d.className = 'gwSh'; d.innerHTML = '<div class="gwBox ' + (cls || '') + '"><button type="button" class="gwX" aria-label="Yopish">✕</button>' + html + '</div>';
    document.body.appendChild(d); document.body.style.overflow = 'hidden';
    d.addEventListener('click', function (e) { if (e.target === d || e.target.closest('.gwX')) closeSheet(); });
    var fn = function () { closeSheet(true); };
    if (window.BackNav) { try { BackNav.push(fn); } catch (e) {} }
    SH = { el: d, fn: fn }; return d;
  }
  function closeSheet(fromNav) {
    if (!SH) return; var s = SH; SH = null;
    if (s.el.parentNode) s.el.parentNode.removeChild(s.el);
    document.body.style.overflow = '';
    if (!fromNav && window.BackNav) { try { BackNav.release(s.fn); } catch (e) {} }
  }

  /* ---------- 3. 🔔 Shaxsiy xabarlar: mavjud «E'lonlar» sahifasi va qo'ng'iroqcha ichida ---------- */
var UNREAD = 0, firstPoll = true, base = 0, shown = null, obsB = null, persAt = 0;
function paintBell() {
  var el = $('apkBellN'); if (!el) return; var total = base + UNREAD;
  el.textContent = total > 9 ? '9+' : String(total); el.classList.toggle('hidden', !total);
  shown = el.textContent + '|' + el.classList.contains('hidden'); if (obsB) obsB.takeRecords();
}
function readBell() {
  var el = $('apkBellN'); if (!el) return;
  if (!obsB) { try { obsB = new MutationObserver(readBell); obsB.observe(el, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['class'] }); } catch (e) {} }
  var sig = el.textContent + '|' + el.classList.contains('hidden'); if (sig === shown) return;
  base = el.classList.contains('hidden') ? 0 : (parseInt(el.textContent) || 0); paintBell();
}
function setBadge(n) { UNREAD = n; readBell(); paintBell(); }
function pollInbox() {
  if (!loggedIn() || document.hidden) return;
  post('/api/ax/g/inbox', {}).then(function (r) {
    if (!r || !r.ok) return; var was = UNREAD; setBadge(r.unread || 0);
    if (r.unread && (firstPoll || r.unread > was)) { var top = r.items.filter(function (x) { return x.new; })[0]; if (top) say('🔔 ' + top.title); }
    firstPoll = false;
  });
}
var KIND = { pay: '💳', gift: '🎁', news: '📣', info: '🔔' };
function persBox() {
  var pg = $('apkNotices'); if (!pg || pg.classList.contains('hidden')) return;
  var box = $('gwPers');
  if (!box) { box = document.createElement('section'); box.id = 'gwPers'; var hd = pg.querySelector('.axHead'); if (hd && hd.nextSibling) pg.insertBefore(box, hd.nextSibling); else pg.insertBefore(box, pg.firstChild); persAt = 0; }
  if (Date.now() - persAt < 8000) return; persAt = Date.now();
  post('/api/ax/g/inbox', {}).then(function (r) {
    if (!r || !r.ok) return;
    box.innerHTML = '<div class="gwGift" id="gwGoRef"><b>🎁</b><span><strong>Do‘stingizni taklif qiling</strong><small>Ikkalangizga +3 kun Premium</small></span><em>›</em></div>' +
      (r.items.length ? '<h4 class="gwSecH">Shaxsiy xabarlar</h4>' + r.items.map(function (x) {
        return '<div class="gwIt' + (x.new ? ' new' : '') + '"><b>' + (KIND[x.kind] || '🔔') + '</b><div><strong>' + esc(x.title) + '</strong>' + (x.body ? '<p>' + esc(x.body) + '</p>' : '') + '<small>' + ago(x.at) + '</small></div></div>';
      }).join('') + '<h4 class="gwSecH">E‘lonlar</h4>' : '');
    $('gwGoRef').onclick = function () { openRef(); };
    if (r.unread) post('/api/ax/g/inbox/seen', {}).then(function () { setBadge(0); });
  });
}
function openInbox() { try { openSection('apkNotices'); } catch (e) {} }

/* ---------- 4. Referal ---------- */
  function refText(code) {
    return '📚 Milliy sertifikatga tayyorlov ilovasi: AI esse tekshiruvi, o‘yinlar, mumtoz tahlil, kunlik chempionat.\n\n' +
      'Ro‘yxatdan o‘tayotganda mening taklif kodimni kiriting: ' + code + ' — ikkalamizga +3 kun Premium 🎁\n\n👉 ' + baseUrl() + '/?app=1&ref=' + code + '\n🤖 Bot: @Esse_baholovchi_bot';
  }
  function shareText(text) {
    if (navigator.share) { navigator.share({ text: text }).catch(function () {}); return; }
    try { window.open('https://t.me/share/url?url=' + encodeURIComponent(baseUrl() + '/?app=1') + '&text=' + encodeURIComponent(text), '_blank'); } catch (e) { copy(text); }
  }
  function copy(t) { try { navigator.clipboard.writeText(t).then(function () { say('Nusxalandi.'); }, function () { prompt('Nusxalang:', t); }); } catch (e) { prompt('Nusxalang:', t); } }
  function openRef() {
    sheet('<h3>🎁 Do‘st taklif qilish</h3><div id="gwRef"><div class="gwEmpty">Yuklanmoqda…</div></div>', 'gwRefBox');
    post('/api/ax/g/ref', {}).then(function (r) {
      var B = $('gwRef'); if (!B) return;
      if (!r || !r.ok) { B.innerHTML = '<div class="gwEmpty">' + esc((r && r.error) || 'Xatolik') + '</div>'; return; }
      var fr = r.friends || [];
      B.innerHTML = '<div class="gwHow">Do‘stingiz ro‘yxatdan o‘tayotganda sizning kodingizni kiritsa, <b>ikkalangizga +' + r.days + ' kun Premium</b> beriladi. Eng ko‘pi bilan ' + r.max + ' ta do‘st uchun.</div>' +
        '<div class="gwCode"><small>Sizning kodingiz</small><b id="gwCodeV">' + esc(r.code) + '</b></div>' +
        '<div class="gwRow"><button type="button" class="gwBtn gold" id="gwShare">📤 Do‘stga yuborish</button><button type="button" class="gwBtn" id="gwCopy">📋 Kodni nusxalash</button></div>' +
        '<div class="gwStat"><div><b>' + fr.length + '</b><span>qo‘shilgan do‘st</span></div><div><b>+' + r.earned + '</b><span>kun bonus</span></div></div>' +
        (fr.length ? '<div class="gwFr">' + fr.map(function (f) { return '<div><span>👤 ' + esc(f.name) + '</span><small>' + ago(f.at) + (f.rewarded ? ' • +' + r.days + ' kun' : ' • limit') + '</small></div>'; }).join('') + '</div>' : '') +
        (r.can_enter ? '<div class="gwEnter"><b>Sizni kimdir taklif qildimi?</b><div class="gwRow"><input id="gwInCode" maxlength="8" placeholder="Taklif kodi" autocapitalize="characters" autocomplete="off"><button type="button" class="gwBtn" id="gwUse">Kiritish</button></div></div>' : '');
      $('gwShare').onclick = function () { shareText(refText(r.code)); };
      $('gwCopy').onclick = function () { copy(r.code); };
      if ($('gwUse')) $('gwUse').onclick = function () {
        var v = $('gwInCode').value.trim(); if (!v) return; $('gwUse').disabled = true;
        post('/api/ax/g/ref/use', { code: v }).then(function (x) { say(x && x.ok ? '🎁 +' + x.days + ' kun Premium qo‘shildi!' : ((x && x.error) || 'Xatolik')); if (x && x.ok) { openRef(); pollInbox(); } else $('gwUse').disabled = false; });
      };
    });
  }
  function usePending() {   // ro'yxatdan o'tishda kiritilgan kod
    var c = ls('ms_ref_pending'); if (!c || !loggedIn()) return;
    try { localStorage.removeItem('ms_ref_pending'); } catch (e) {}
    post('/api/ax/g/ref/use', { code: c }).then(function (x) { if (x && x.ok) { say('🎁 Taklif kodi qabul qilindi: +' + x.days + ' kun Premium!'); pollInbox(); } else if (x && x.error) say(x.error); });
  }

  /* ---------- 5. Natijani ulashish rasmi ---------- */
  function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function fit(ctx, text, maxW, size, weight) { var s = size; do { ctx.font = weight + ' ' + s + 'px system-ui,Roboto,Arial,sans-serif'; s -= 4; } while (ctx.measureText(text).width > maxW && s > 28); }
  function drawCard(o) {
    var W = 1080, Hh = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = Hh; var c = cv.getContext('2d');
    var g = c.createLinearGradient(0, 0, W, Hh); g.addColorStop(0, '#0f3a9e'); g.addColorStop(.55, '#0a2a78'); g.addColorStop(1, '#071a52'); c.fillStyle = g; c.fillRect(0, 0, W, Hh);
    c.globalAlpha = .12; c.fillStyle = '#fff'; c.beginPath(); c.arc(960, 120, 300, 0, 7); c.fill(); c.beginPath(); c.arc(60, 1180, 380, 0, 7); c.fill(); c.globalAlpha = 1;
    // bayroq
    var fx = 80, fy = 84, fw = 96, fh = 56; c.save(); rr(c, fx, fy, fw, fh, 8); c.clip(); c.fillStyle = '#0099b5'; c.fillRect(fx, fy, fw, fh / 3); c.fillStyle = '#fff'; c.fillRect(fx, fy + fh / 3, fw, fh / 3); c.fillStyle = '#1eb53a'; c.fillRect(fx, fy + 2 * fh / 3, fw, fh / 3);
    c.fillStyle = '#ce1126'; c.fillRect(fx, fy + fh / 3 - 2, fw, 2); c.fillRect(fx, fy + 2 * fh / 3, fw, 2); c.restore();
    c.fillStyle = '#f5c542'; c.textAlign = 'left'; c.font = '700 34px system-ui,Roboto,Arial,sans-serif'; c.fillText('MILLIY SERTIFIKAT', 200, 112); c.fillStyle = '#cdd8f6'; c.font = '500 28px system-ui,Roboto,Arial,sans-serif'; c.fillText('AKADEMIYASI', 200, 148);
    // halqa
    var cx = W / 2, cy = 560, R = 250; c.lineWidth = 26; c.strokeStyle = 'rgba(255,255,255,.14)'; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.stroke();
    var gg = c.createLinearGradient(cx - R, cy - R, cx + R, cy + R); gg.addColorStop(0, '#ffe08a'); gg.addColorStop(1, '#f0a800'); c.strokeStyle = gg; c.lineCap = 'round';
    c.beginPath(); c.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(.04, Math.min(1, o.pct == null ? 1 : o.pct))); c.stroke();
    c.textAlign = 'center'; c.fillStyle = '#fff'; fit(c, o.big, 380, 190, '800'); c.fillText(o.big, cx, cy + 40);
    c.fillStyle = '#cdd8f6'; c.font = '500 34px system-ui,Roboto,Arial,sans-serif'; c.fillText(o.bigSub || '', cx, cy + 100);
    c.fillStyle = '#fff'; fit(c, o.title, 900, 64, '800'); c.fillText(o.title, cx, 960);
    c.fillStyle = '#f5c542'; fit(c, o.name || '', 900, 46, '700'); c.fillText(o.name || '', cx, 1030);
    if (o.line) { c.fillStyle = '#cdd8f6'; fit(c, o.line, 900, 34, '500'); c.fillText(o.line, cx, 1085); }
    // pastki taklif bloki
    rr(c, 80, 1130, 920, 160, 28); c.fillStyle = 'rgba(255,255,255,.1)'; c.fill(); c.strokeStyle = 'rgba(245,197,66,.55)'; c.lineWidth = 3; c.stroke();
    c.fillStyle = '#fff'; c.font = '700 38px system-ui,Roboto,Arial,sans-serif'; c.fillText('Sen ham sinab ko‘r!  Taklif kodi: ' + (o.code || ''), cx, 1197);
    c.fillStyle = '#f5c542'; c.font = '600 30px system-ui,Roboto,Arial,sans-serif'; c.fillText('@Esse_baholovchi_bot  •  ' + baseUrl().replace(/^https?:\/\//, ''), cx, 1252);
    return cv;
  }
  function shareCard(o) {
    post('/api/ax/g/ref', {}).then(function (r) {
      o.code = (r && r.ok && r.code) || ''; o.name = o.name || prof().name || '';
      var cv = drawCard(o), text = (o.msg || '') + '\n\n' + (o.code ? refText(o.code) : '@Esse_baholovchi_bot');
      var d = sheet('<h3>📤 Natijani ulashish</h3><img class="gwPrev" alt="" src="' + cv.toDataURL('image/jpeg', .9) + '"><div class="gwRow"><button type="button" class="gwBtn gold" id="gwSendImg">📤 Ulashish</button><button type="button" class="gwBtn" id="gwSendTxt">✍️ Faqat matn</button></div><p class="gwTip">Rasm ochilmasa: rasmni bosib turing → «Saqlash».</p>', 'gwShBox');
      $('gwSendTxt').onclick = function () { shareText(text); };
      $('gwSendImg').onclick = function () {
        cv.toBlob(function (b) {
          try {
            var f = new File([b], 'natija.jpg', { type: 'image/jpeg' });
            if (navigator.canShare && navigator.canShare({ files: [f] })) { navigator.share({ files: [f], text: text }).catch(function () {}); return; }
          } catch (e) {}
          try { var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'natija.jpg'; document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 500); say('Rasm saqlandi. Endi uni Telegramga yuboring.'); } catch (e) { shareText(text); }
        }, 'image/jpeg', .92);
      };
    });
  }
  /* natija ekranlariga tugma qo'shish */
  function addShareBtns() {
    var rs = document.querySelector('.rsHero');
    if (rs && !hasBtn(rs)) {
      var d = window.__msRes || {}, lv = String(d.level || ''), sc = +(d.combined_score_75 != null ? d.combined_score_75 : d.score_75) || 0;
      mkBtn(rs, function () { shareCard({ big: lv || (sc + ''), bigSub: sc + ' / 75 ball', title: 'Diagnostik test natijasi', pct: sc / 75, line: d.subject || '', msg: '🎓 Diagnostik testda ' + (lv ? lv + ' daraja, ' : '') + sc + '/75 ball to‘pladim!' }); });
    }
    var es = document.querySelector('.esRes');
    if (es && !hasBtn(es)) {
      var h3 = es.querySelector('.esRT h3'), tp = es.querySelector('.esRT p'), m = /(\d+)/.exec(h3 ? h3.textContent : ''), sc2 = m ? +m[1] : 0;
      mkBtn(es, function () { shareCard({ big: sc2 + '', bigSub: '/ 75 ball', title: 'AI esse natijasi', pct: sc2 / 75, line: tp ? tp.textContent.slice(0, 60) : '', msg: '📝 Essem AI tekshiruvida ' + sc2 + '/75 ball oldi!' }); });
    }
    var dc = document.querySelector('.mgRes .dcRv');
    if (dc) {
      var rs2 = dc.closest('.mgRes'); if (rs2 && !rs2.querySelector('.gwShareBtn')) {
        var hh = rs2.querySelector('h2'), kv = rs2.querySelectorAll('.mgKv b'), pts = kv[0] ? kv[0].textContent : '', rk = kv[2] ? kv[2].textContent : '';
        var mm = /(\d+)\s*\/\s*(\d+)/.exec(hh ? hh.textContent : '') || [0, 0, 10];
        var btns = rs2.querySelector('.mgBtns'); var host = btns || rs2;
        var b = document.createElement('button'); b.type = 'button'; b.className = 'mgBtn gwShareBtn'; b.textContent = '📤 Natijani ulashish'; b.onclick = function () { shareCard({ big: mm[1] + '/' + mm[2], bigSub: pts + ' ball • bugungi o‘rin: ' + rk, title: 'Kunlik chempionat', pct: (+mm[1]) / Math.max(1, +mm[2]), msg: '🏆 Kunlik chempionatda ' + mm[1] + '/' + mm[2] + ' natija, bugungi o‘rnim: ' + rk + '!' }); };
        host.appendChild(b);
      }
    }
  }
  function hasBtn(el) { return !!(el.nextElementSibling && el.nextElementSibling.classList.contains('gwShareBtn')); }
  function mkBtn(after, fn) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'gwShareBtn'; b.innerHTML = '📤 Natijani ulashish'; b.onclick = fn;
    if (after.nextSibling) after.parentNode.insertBefore(b, after.nextSibling); else after.parentNode.appendChild(b);
  }

  /* ---------- 6. Admin: parol so'rovlari va e'lon ---------- */
  var admAt = 0;
  function admBox() {
    var pg = $('apkUsers'); if (!pg || pg.classList.contains('hidden') || !isAdmin()) return;
    var box = $('gwAdm');
    if (!box) {
      box = document.createElement('section'); box.id = 'gwAdm'; box.className = 'auCard gwAdm';
      var head = pg.querySelector('.axHead'); if (head && head.nextSibling) pg.insertBefore(box, head.nextSibling); else pg.appendChild(box);
      box.innerHTML = '<div class="gwAdmBt"><button type="button" id="gwRs">🎁 Referal statistikasi</button></div><div id="gwPw"></div>';
      $('gwRs').onclick = function () {
        post('/api/ax/g/admin/ref/stats', {}).then(function (r) { if (!r || !r.ok) return say((r && r.error) || 'Xatolik'); say('Referal: ' + r.total + ' ta taklif, ' + r.rewarded + ' tasi bonus oldi.' + (r.top && r.top[0] ? ' Eng faol: ' + (r.top[0].name || r.top[0].login) + ' (' + r.top[0].n + ')' : '')); });
      };
    }
    if (Date.now() - admAt < 15000) return; admAt = Date.now(); loadPw();
  }
  function loadPw() {
    post('/api/ax/g/admin/pw/list', {}).then(function (r) {
      var B = $('gwPw'); if (!B) return; if (!r || !r.ok || !r.items.length) { B.innerHTML = ''; return; }
      B.innerHTML = '<b class="gwPwH">🔑 Parol so‘rovlari (' + r.items.length + ')</b>' + r.items.map(function (x) {
        return '<div class="gwPwI" data-id="' + x.id + '" data-u="' + x.uid + '" data-l="' + esc(x.login) + '"><div><strong>' + esc(x.name || x.login) + '</strong><small>📱 ' + esc(x.login) + ' • so‘rov: ' + ago(x.at) + (x.last ? ' • oxirgi kirish: ' + ago(x.last) : ' • hali kirmagan') + '</small></div><button type="button" data-a="new">Yangi parol</button><button type="button" data-a="skip" class="g">✕</button></div>';
      }).join('');
      B.onclick = function (e) {
        var b = e.target.closest('button[data-a]'); if (!b) return; var it = b.closest('.gwPwI'), id = +it.getAttribute('data-id'), uid = +it.getAttribute('data-u'), lg = it.getAttribute('data-l');
        if (b.getAttribute('data-a') === 'skip') { post('/api/ax/g/admin/pw/done', { id: id }).then(function () { admAt = 0; admBox(); }); return; }
        if (!confirm(lg + ' uchun yangi parol yaratilsinmi? Eski parol ishlamay qoladi.')) return;
        post('/api/app/admin/reset', { uid: uid, password: '' }).then(function (x) {
          if (!x || !x.ok) return say((x && x.error) || 'Xatolik');
          var txt = 'Milliy sertifikat akademiyasi ilovasi\nLogin: ' + lg + '\nYangi parol: ' + x.password + '\n(Kirgach, Profil → Parolni almashtirish orqali o‘zingiznikini qo‘ying.)';
          it.innerHTML = '<div style="flex:1"><strong>✅ ' + esc(lg) + '</strong><small>Yangi parol: <b>' + esc(x.password) + '</b> — foydalanuvchiga yuboring</small></div><button type="button" id="gwPwCp">📋 Nusxalash</button>';
          $('gwPwCp').onclick = function () { copy(txt); }; copy(txt);
        });
      };
    });
  }

  /* ---------- ishga tushirish ---------- */
  window.GROW = { openInbox: openInbox, openRef: openRef, share: shareCard, poll: pollInbox };
  function tick() { try { readBell(); persBox(); } catch (e) {} try { addShareBtns(); } catch (e) {} try { admBox(); } catch (e) {} }
  setInterval(tick, 1200);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) pollInbox(); });
  setInterval(pollInbox, 120000);
  function start() { tick(); setTimeout(function () { usePending(); pollInbox(); }, 2500); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
