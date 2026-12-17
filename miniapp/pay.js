/* v165 — FAQAT ilova/veb-ilova: bepul daraja + Premium (paywall, paketlar, chek bilan to'lov) va admin «To'lov arizalari».
   Server: /api/ax/pay/*  (app_pay.py). Mini App (Telegram) ga ta'sir qilmaydi. */
(function () {
  'use strict';
  var U = window.APKU; if (!U || !document.documentElement.classList.contains('apkmode')) return;
  var $ = U.$, esc = U.esc, say = U.say, post = U.post, ic = U.ic;
  var P = { st: null, plan: '', ctx: null, img: '', busy: false, last: '', promo: null };
  function dp(price) { var q = P.promo; if (!q || q.kind === 'days') return price; var d = q.kind === 'pct' ? Math.floor(price * q.value / 100) : q.value; return Math.max(1000, price - d); }
  function isAdmin() { try { return !!(typeof ME !== 'undefined' && ME && ME.is_admin); } catch (e) { return false; } }
  function money(n) { return String(Math.round(+n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
  function dateS(s) { try { var d = new Date(s); return ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + d.getFullYear(); } catch (e) { return ''; } }
  function ago(s) { try { var m = Math.round((Date.now() - new Date(s)) / 60000); if (m < 1) return 'hozir'; if (m < 60) return m + ' daqiqa oldin'; if (m < 1440) return Math.round(m / 60) + ' soat oldin'; return Math.round(m / 1440) + ' kun oldin'; } catch (e) { return ''; } }
  function phoneS(l) { var d = String(l || ''); return /^998\d{9}$/.test(d) ? '+998 ' + d.slice(3, 5) + ' ' + d.slice(5, 8) + ' ' + d.slice(8, 10) + ' ' + d.slice(10) : d; }
  function cardS(c) { var d = String(c || '').replace(/\s+/g, ''); return /^\d{16}$/.test(d) ? d.replace(/(\d{4})(?=\d)/g, '$1 ') : String(c || ''); }
  function copy(t, ok) { try { navigator.clipboard.writeText(t).then(function () { say(ok || 'Nusxalandi.'); }, function () { prompt('Nusxalang:', t); }); } catch (e) { prompt('Nusxalang:', t); } }
  function ext(u) { try { location.href = u; } catch (e) {} }
  function tgUrl() { var u = P.st && P.st.pay && P.st.pay.contact_user; return 'https://t.me/' + (u || 'Sardor_Sayfullayev777'); }
  var mkPage = U.mkPage, body = U.body;

  /* ---------- holat ---------- */
  function load(cb) {
    post('/api/ax/pay/state', {}).then(function (r) {
      if (r && r.ok && Array.isArray(r.plans)) {
        var was = P.st && P.st.premium, prevReq = P.st && P.st.req && P.st.req.status;
        P.st = r; if (!P.plan || !r.plans.some(function (p) { return p.id === P.plan; })) { var h = r.plans.filter(function (p) { return p.hot; })[0] || r.plans[0]; P.plan = h ? h.id : ''; }
        scan(); homeCard(); profCard();
        if (!was && r.premium && prevReq === 'new') celebrate();
        if ($('apkPrem') && !$('apkPrem').classList.contains('hidden')) renderPrem();
      }
      if (cb) cb(r);
    });
  }
  U.payState = function () { return P.st; }; U.payRefresh = load;
  /* v195: true/false; holat hali yuklanmagan bo'lsa null (shunda qulflamaymiz) */
  U.isPrem = function () { if (isAdmin()) return true; return P.st ? !!P.st.premium : null; };
  U.locked = function () { return U.isPrem() === false; };
  setInterval(function () { if (!document.hidden && P.st && P.st.req && P.st.req.status === 'new') load(); }, 20000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && P.st) load(); });

  /* ---------- qulflangan bo'limlar belgisi ---------- */
  function scan() {
    var st = P.st; if (!st) return;
    Array.prototype.forEach.call(document.querySelectorAll('.plk'), function (e) { e.classList.remove('plk'); });
    if (st.premium) return;
    st.locked.forEach(function (id) {
      Array.prototype.forEach.call(document.querySelectorAll('[data-sec="' + id + '"],[data-go="' + id + '"]'), function (e) { e.classList.add('plk'); });
    });
  }
  setInterval(function () { if (P.st && !P.st.premium) scan(); }, 2500);

  /* ---------- bo'limga kirishni nazorat qilish ---------- */
  var ribbonT = 0;
  function killRibbon() { var r = $('pmRibbon'); if (r) r.remove(); clearTimeout(ribbonT); }
  function ribbon(id) {
    killRibbon(); var nm = (P.st.locked_names || {})[id] || 'Bu bo‘lim';
    var r = document.createElement('div'); r.id = 'pmRibbon'; r.innerHTML = '<span>🔓 Namuna ko‘rinishi · «' + esc(nm) + '» to‘liq ochiq emas</span><button type="button">Premium</button><i>✕</i>';
    r.querySelector('button').onclick = function () { killRibbon(); paywall('sec', id); }; r.querySelector('i').onclick = killRibbon;
    document.body.appendChild(r); ribbonT = setTimeout(killRibbon, 14000);
  }
  var _os = window.openSection;
  window.openSection = function (id) {
    killRibbon(); var st = P.st;
    if (st && !st.premium && !isAdmin()) {
      if (st.locked.indexOf(id) >= 0) {
        if (st.preview_used.indexOf(id) < 0) {
          st.preview_used.push(id); post('/api/ax/pay/preview', { sec: id });
          var rr = _os.apply(this, arguments); setTimeout(function () { ribbon(id); }, 450); return rr;
        }
        return paywall('sec', id);
      }
      if (id === 'mashq' && st.quota.practice_used >= st.quota.practice_cap) return paywall('practice');
    }
    return _os.apply(this, arguments);
  };
  function paywall(kind, id) { P.ctx = { kind: kind, id: id || '' }; return window.openSection('apkPrem'); }
  U.paywall = paywall;

  /* ---------- fetch kuzatuvi: esse chegarasi, mashq chegarasi ---------- */
  var _f = window.fetch;
  window.fetch = function (u) {
    var url = typeof u === 'string' ? u : ((u && u.url) || ''), p = _f.apply(this, arguments);
    try {
      if (url.indexOf('/api/ax/essay/start') >= 0) p.then(function (r) { return r.clone().json(); }).then(function (j) { if (j && j.paywall) setTimeout(function () { paywall('essay'); }, 60); load(); }).catch(function () {});
      else if (/\/api\/(game|simple)\/submit/.test(url)) p.then(function () { setTimeout(afterPractice, 900); }).catch(function () {});
    } catch (e) {}
    return p;
  };
  function afterPractice() {
    load(function () {
      var st = P.st; if (!st || st.premium) return;
      if (st.quota.practice_used >= st.quota.practice_cap) {
        var k = 'pm_cap_' + new Date().toISOString().slice(0, 10); try { if (localStorage.getItem(k)) return; localStorage.setItem(k, '1'); } catch (e) {}
        modal('🎯', 'Bugungi bepul mashq tugadi', 'Siz bugun ' + st.quota.practice_used + ' ta savol yechdingiz. Premium bilan cheklovsiz davom eting — ertaga esa bepul savollar qaytadi.', 'Premium bilan davom etish', function () { paywall('practice'); });
      }
    });
  }

  /* ---------- umumiy modal ---------- */
  function modal(emoji, title, text, cta, fn) {
    var o = document.createElement('div'); o.className = 'pmModal';
    o.innerHTML = '<div class="pmMB"><div class="pmMe">' + emoji + '</div><h3>' + esc(title) + '</h3><p>' + esc(text) + '</p><button type="button" class="pmGold">' + esc(cta) + '</button><button type="button" class="pmGhost">Keyinroq</button></div>';
    o.onclick = function (e) { if (e.target === o) o.remove(); };
    o.querySelector('.pmGold').onclick = function () { o.remove(); fn(); }; o.querySelector('.pmGhost').onclick = function () { o.remove(); };
    document.body.appendChild(o);
  }
  function celebrate() {
    var o = document.createElement('div'); o.className = 'pmModal pmCel'; var dots = '';
    for (var i = 0; i < 26; i++) dots += '<s style="left:' + (Math.random() * 100).toFixed(1) + '%;animation-delay:' + (Math.random() * .9).toFixed(2) + 's;background:' + ['#f3c957', '#fff3c4', '#e0a000', '#8fb1ff'][i % 4] + '"></s>';
    o.innerHTML = dots + '<div class="pmMB"><img src="img/3d/crown.webp" alt=""><h3>Premium faol!</h3><p>Tabriklaymiz — barcha bo‘limlar ochildi.' + (P.st && P.st.until ? '<br>Muddat: <b>' + dateS(P.st.until) + '</b> gacha' : '') + '</p><button type="button" class="pmGold">Boshlaymiz</button></div>';
    o.querySelector('button').onclick = function () { o.remove(); window.goHome && window.goHome(); }; document.body.appendChild(o);
  }

  /* ---------- bosh sahifa va profildagi Premium kartasi ---------- */
  function cardHtml(slim) {
    var st = P.st;
    if (st.premium) {
      var t = st.forever ? 'Premium · cheksiz' : ('Premium · ' + st.days_left + ' kun qoldi');
      return '<div class="pmSlim"><img src="img/3d/crown.webp" alt=""><div><b>' + t + '</b><small>' + (st.until ? dateS(st.until) + ' gacha' : 'Barcha bo‘limlar ochiq') + '</small></div><i>›</i></div>';
    }
    var q = st.quota, pp = Math.min(100, Math.round(q.practice_used / Math.max(1, q.practice_cap) * 100)), ee = Math.min(100, Math.round(q.essay_used / Math.max(1, q.essay_cap) * 100));
    var min = st.plans.length ? Math.min.apply(null, st.plans.map(function (p) { return p.price; })) : 0;
    return '<div class="pmHome"><img class="pmHi" src="img/3d/crown.webp" alt=""><small>PREMIUM</small><b>A+ ga to‘liq yo‘l</b><span>A+ yo‘li · Mock · cheksiz mashq va esse</span>' +
      '<div class="pmMeters"><div><em>Mashq <b>' + Math.min(q.practice_used, q.practice_cap) + '/' + q.practice_cap + '</b></em><u><i style="width:' + pp + '%"></i></u></div><div><em>Esse <b>' + Math.min(q.essay_used, q.essay_cap) + '/' + q.essay_cap + '</b></em><u><i style="width:' + ee + '%"></i></u></div></div>' +
      '<div class="pmHb"><span>' + (min ? money(min) + ' so‘mdan' : '') + '</span><em>Ochish ›</em></div></div>';
  }
  function homeCard() {
    var st = P.st, old = $('apkPremCard'); if (old) old.remove();
    if (!st || isAdmin() || st.forever) return;
    var home = $('home'); if (!home) return;
    var anchor = $('apkScore') || $('apkTrain'); if (!anchor || !anchor.parentNode) return;
    var d = document.createElement('section'); d.id = 'apkPremCard'; d.innerHTML = cardHtml();
    d.onclick = function () { paywall('home'); }; anchor.parentNode.insertBefore(d, anchor);
  }
  U.homeHooks.push(function () { if (P.st) homeCard(); else load(); });
  function profCard() {
    var old = $('apkPremPf'); if (old) old.remove(); var st = P.st; if (!st || isAdmin() || st.forever) return;
    var pf = $('apkPfCard'); if (!pf || !pf.parentNode) return;
    var d = document.createElement('section'); d.id = 'apkPremPf'; d.innerHTML = cardHtml(); d.onclick = function () { paywall('profile'); }; pf.parentNode.insertBefore(d, pf);
  }
  var _os2 = window.openSection;
  window.openSection = function (id) { var r = _os2.apply(this, arguments); if (id === 'profil') setTimeout(function () { if (P.st) profCard(); else load(); }, 120); return r; };

  /* ---------- Premium sahifasi (paywall + holat) ---------- */
  mkPage('apkPrem', 'Premium'); U.pages.apkPrem = renderPrem;
  var PERKS = [['🗺', 'A+ yo‘li', 'Ball → daraja → A+ xaritasi'], ['🧪', 'Mock imtihonlar', 'Real imtihon sharoitida'], ['🎯', 'Cheksiz mashq', 'Har kuni xohlagancha'], ['✍️', 'Cheksiz AI esse tekshirish', 'Har safar batafsil tahlil'], ['🎓', 'Mumtoz tahlil maktabi', 'Sardor Sayfullayev darslari']];
  function heroText() {
    var c = P.ctx || {}, st = P.st, nm = (st.locked_names || {})[c.id];
    if (c.kind === 'sec' && nm) return ['«' + nm + '» Premium’da ochiq', 'Namunani ko‘rdingiz. To‘liq foydalanish uchun Premium oling.'];
    if (c.kind === 'essay') return ['Bepul esse tekshirish tugadi', 'Cheksiz tekshirish va batafsil tahlil Premium’da.'];
    if (c.kind === 'practice') return ['Bugungi bepul mashq tugadi', 'Premium bilan cheklovsiz mashq qiling.'];
    return ['Imtihonga to‘liq tayyorlaning', 'Premium bilan barcha bo‘limlar va cheksiz mashq.'];
  }
  /* ---------- Promokod (v172) ---------- */
  function promoBox() {
    if (P.promo && P.promo.kind !== 'days') return '<div class="pmPrOn"><span>🎟 <b>' + esc(P.promo.code) + '</b> · ' + esc(P.promo.label) + '</span><button type="button" id="pmPrX">✕ Olib tashlash</button></div>';
    return '<div class="pmPr"><input id="pmPrIn" maxlength="20" autocapitalize="characters" autocomplete="off" placeholder="🎟 Promokod bormi?"><button type="button" id="pmPrBt">Qo‘llash</button></div><div class="pmPrMsg" id="pmPrMsg"></div>';
  }
  function bindPromo() {
    var x = $('pmPrX'); if (x) x.onclick = function () { P.promo = null; renderPrem(); };
    var bt = $('pmPrBt'); if (!bt) return;
    function go() {
      var code = (($('pmPrIn') || {}).value || '').trim(); if (!code) return;
      bt.disabled = true; $('pmPrMsg').textContent = 'Tekshirilmoqda…'; $('pmPrMsg').className = 'pmPrMsg';
      post('/api/ax/pay/promo/check', { code: code, plan: P.plan }).then(function (r) {
        bt.disabled = false;
        if (!r || !r.ok) { $('pmPrMsg').textContent = (r && r.error) || 'Xatolik. Qayta urinib ko‘ring.'; $('pmPrMsg').className = 'pmPrMsg bad'; return; }
        if (r.kind === 'days') {
          modal('🎁', r.label, 'Promokod to‘g‘ri. Premium to‘lovsiz yoqiladi (hozirgi muddatga qo‘shiladi). Faollashtiramizmi?', 'Faollashtirish', function () {
            post('/api/ax/pay/promo/redeem', { code: code }).then(function (x) {
              if (x && x.ok) { say('✅ ' + x.days + ' kun Premium yoqildi!'); load(function () { renderPrem(); celebrate(); }); }
              else say((x && x.error) || 'Xatolik');
            });
          });
          return;
        }
        P.promo = { code: r.code, kind: r.kind, value: r.value, label: r.label }; renderPrem();
      });
    }
    bt.onclick = go; $('pmPrIn').onkeydown = function (e) { if (e.key === 'Enter') go(); };
  }
  function renderPrem() {
    var b = body('apkPrem'), st = P.st;
    if (!st) { b.innerHTML = '<div class="axEmpty">⏳ Yuklanmoqda…</div>'; load(); return; }
    var ht = heroText(), h = '';
    h += '<div class="pmHero"><img src="img/3d/crown.webp" alt=""><small>' + (st.premium ? 'PREMIUM FAOL' : 'PREMIUM') + '</small><h2>' + esc(st.premium ? (st.forever ? 'Cheksiz Premium' : st.days_left + ' kun qoldi') : ht[0]) + '</h2><p>' + esc(st.premium ? (st.until ? dateS(st.until) + ' gacha. Muddatni istalgan paytda uzaytirishingiz mumkin.' : 'Barcha bo‘limlar ochiq.') : ht[1]) + '</p></div>';
    var rq = st.req;
    if (rq && rq.status === 'new') h += '<div class="pmNote wait"><b>⏳ Arizangiz tekshirilmoqda</b><span>' + esc(rq.plan_title) + ' · ' + money(rq.amount) + ' so‘m. Odatda 1–2 soat ichida tasdiqlanadi — ilova o‘zi yangilanadi.</span><button type="button" id="pmTg">Admin bilan bog‘lanish</button></div>';
    else if (rq && rq.status === 'no') h += '<div class="pmNote no"><b>✖ Ariza tasdiqlanmadi</b><span>' + esc(rq.reason || 'Chek tasdiqlanmadi') + '. Qayta yuborishingiz mumkin.</span></div>';
    else if (rq && rq.status === 'ok' && !st.premium) h += '';
    if (!(rq && rq.status === 'new')) {
      h += '<h3 class="pmH">' + (st.premium ? 'Muddatni uzaytirish' : 'Paketni tanlang') + '</h3><div class="pmPlans">';
      st.plans.forEach(function (p) {
        var pm = Math.round(p.price / Math.max(1, p.days / 30));
        h += '<button type="button" class="pmPlan' + (P.plan === p.id ? ' on' : '') + (p.hot ? ' hot' : '') + '" data-id="' + esc(p.id) + '">' + (p.hot ? '<em>ENG FOYDALI</em>' : '') + '<span class="pmRd"></span><div><b>' + esc(p.title) + '</b><small>' + esc(p.note || (p.days + ' kun')) + '</small></div><strong>' + (dp(p.price) !== p.price ? '<s class="pmOld">' + money(p.price) + '</s>' : '') + money(dp(p.price)) + '<i> so‘m</i>' + (p.days >= 30 ? '<small>~' + money(pm) + ' / oy</small>' : '<small>' + p.days + ' kun</small>') + '</strong></button>';
      });
      h += '</div>';
      var pl = st.plans.filter(function (p) { return p.id === P.plan; })[0];
      h += promoBox();
      h += '<button type="button" class="pmGold big" id="pmGo"' + (pl ? '' : ' disabled') + '>' + (pl ? 'Davom etish · ' + money(dp(pl.price)) + ' so‘m' : 'Paket yo‘q') + '</button>';
    }
    h += '<h3 class="pmH">Nimalar ochiladi</h3><div class="pmCmp"><div class="pmCh"><span></span><b>Bepul</b><b class="g">Premium</b></div>';
    var q = st.quota;
    [['AI esse tekshirish', q.essay_cap + ' ta', 'Cheksiz'], ['Kunlik mashq', q.practice_cap + ' savol', 'Cheksiz'], ['A+ yo‘li', 'Namuna', 'To‘liq'], ['Mock imtihon', 'Namuna', 'To‘liq'], ['Mumtoz tahlil', 'Namuna', 'To‘liq'], ['Ball va daraja', '✓', '✓']].forEach(function (r) { h += '<div><span>' + r[0] + '</span><b>' + r[1] + '</b><b class="g">' + r[2] + '</b></div>'; });
    h += '</div><div class="pmPerks">' + PERKS.map(function (x) { return '<div><i>' + x[0] + '</i><b>' + x[1] + '</b><small>' + x[2] + '</small></div>'; }).join('') + '</div>';
    h += '<p class="pmFine">To‘lov kartaga o‘tkazma orqali: chek rasmini yuborasiz, admin tasdiqlaydi. Bitta hisob — 2 ta qurilmada ishlaydi. Savol bo‘lsa — <a id="pmTg2">adminga yozing</a>.</p>';
    b.innerHTML = h;
    var pls = b.querySelector('.pmPlans'); if (pls) pls.onclick = function (e) { var x = e.target.closest('.pmPlan'); if (!x) return; P.plan = x.getAttribute('data-id'); renderPrem(); };
    var g = $('pmGo'); if (g) g.onclick = function () { openSection('apkPay'); };
    bindPromo();
    var t1 = $('pmTg'), t2 = $('pmTg2'); if (t1) t1.onclick = function () { ext(tgUrl()); }; if (t2) t2.onclick = function () { ext(tgUrl()); };
  }

  /* ---------- To'lov sahifasi ---------- */
  mkPage('apkPay', 'To‘lov'); U.pages.apkPay = renderPay;
  function compress(file, cb) {
    var fr = new FileReader();
    fr.onload = function () {
      var im = new Image();
      im.onload = function () {
        var max = 1280, w = im.naturalWidth, hh = im.naturalHeight, k = Math.min(1, max / Math.max(w, hh)), q = 0.78, out = '';
        function go() { var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(hh * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); out = c.toDataURL('image/jpeg', q); }
        go(); var n = 0; while (out.length * 0.75 > 820000 && n++ < 6) { if (q > 0.5) q -= 0.1; else k *= 0.8; go(); }
        cb(out.length * 0.75 > 880000 ? null : out);
      };
      im.onerror = function () { cb(null); }; im.src = fr.result;
    };
    fr.onerror = function () { cb(null); }; fr.readAsDataURL(file);
  }
  function renderPay() {
    var b = body('apkPay'), st = P.st; if (!st) { b.innerHTML = '<div class="axEmpty">⏳ Yuklanmoqda…</div>'; load(function () { renderPay(); }); return; }
    var pl = st.plans.filter(function (p) { return p.id === P.plan; })[0];
    if (!pl) { b.innerHTML = '<div class="axEmpty">Paket tanlanmagan.</div><button type="button" class="pmGold big" id="pmBk">Paketlarga qaytish</button>'; $('pmBk').onclick = function () { openSection('apkPrem'); }; return; }
    if (st.req && st.req.status === 'new' && !P.sent) { openSection('apkPrem'); return; }
    var card = st.pay.card, own = st.pay.owner;
    var h = '<div class="pmSum"><div><small>TO‘LOV SUMMASI</small><b>' + money(dp(pl.price)) + ' <i>so‘m</i></b><span>' + esc(pl.title) + ' · ' + pl.days + ' kun' + (P.promo && P.promo.kind !== 'days' ? ' · 🎟 ' + esc(P.promo.code) + ' (' + money(pl.price) + ' o‘rniga)' : '') + '</span></div><button type="button" id="pmCa">Nusxalash</button></div>';
    h += '<div class="pmStep"><i>1</i><b>Kartaga o‘tkazing</b></div>';
    if (card) h += '<div class="pmCard"><small>KARTA RAQAMI</small><b id="pmCn">' + esc(cardS(card)) + '</b><span>' + esc(own || '') + '</span><button type="button" id="pmCc">📋 Nusxalash</button></div>';
    else h += '<div class="pmNote no"><b>Karta ma’lumoti kiritilmagan</b><span>Admin bilan bog‘laning — karta raqamini yuboradi.</span><button type="button" id="pmTg">Telegramda yozish</button></div>';
    h += '<div class="pmStep"><i>2</i><b>Chek rasmini yuklang</b></div>';
    h += '<label class="pmDrop' + (P.img ? ' has' : '') + '" id="pmDrop">' + (P.img ? '<img src="' + P.img + '" alt=""><em>Rasmni almashtirish</em>' : '<div class="pmDi">🧾</div><b>Chek rasmini tanlang</b><small>Ilova yoki bank skrinshoti — summa va sana ko‘rinsin</small>') + '<input type="file" accept="image/*" id="pmFile"></label>';
    h += '<input class="pmNoteIn" id="pmNote" maxlength="200" placeholder="Izoh (ixtiyoriy): kim nomidan o‘tkazdingiz?">';
    h += '<div class="pmStep"><i>3</i><b>Yuboring — admin tasdiqlaydi</b></div><button type="button" class="pmGold big" id="pmSend"' + (P.img ? '' : ' disabled') + '>To‘lov qildim — yuborish</button><div class="pmMsg" id="pmMsg"></div>';
    h += '<p class="pmFine">Odatda 1–2 soat ichida tasdiqlanadi. Tasdiqlangach Premium o‘zi yoqiladi — hech narsa kiritish shart emas.</p>';
    b.innerHTML = h;
    $('pmCa').onclick = function () { copy(String(dp(pl.price)), 'Summa nusxalandi.'); };
    if ($('pmCc')) $('pmCc').onclick = function () { copy(String(card).replace(/\s+/g, ''), 'Karta raqami nusxalandi.'); };
    if ($('pmTg')) $('pmTg').onclick = function () { ext(tgUrl()); };
    $('pmFile').onchange = function () {
      var f = this.files && this.files[0]; if (!f) return; $('pmMsg').textContent = 'Rasm tayyorlanmoqda…';
      compress(f, function (d) { if (!d) { $('pmMsg').textContent = 'Rasm o‘qilmadi yoki juda katta. Boshqa rasm tanlang.'; return; } P.img = d; var nt = $('pmNote') ? $('pmNote').value : ''; renderPay(); if ($('pmNote')) $('pmNote').value = nt; });
    };
    $('pmSend').onclick = function () {
      if (P.busy || !P.img) return; P.busy = true; this.disabled = true; $('pmMsg').textContent = 'Yuborilmoqda…';
      post('/api/ax/pay/submit', { plan: pl.id, promo: (P.promo && P.promo.kind !== 'days') ? P.promo.code : '', img: P.img, note: ($('pmNote') || {}).value || '', method: 'karta' }).then(function (r) {
        P.busy = false;
        if (r && r.ok) { P.img = ''; P.promo = null; P.sent = r.id; load(function () { renderSent(r.id); }); }
        else { $('pmMsg').textContent = (r && r.error) || 'Xatolik. Qayta urinib ko‘ring.'; $('pmSend').disabled = false; }
      });
    };
  }
  function renderSent(id) {
    var b = body('apkPay'); P.sent = 0;
    b.innerHTML = '<div class="pmDone"><img src="img/3d/check.webp" alt=""><h2>Ariza yuborildi</h2><p>Ariza raqami <b>#' + id + '</b>. Admin chekni tekshiradi, odatda 1–2 soat ichida. Tasdiqlansa ilova sizga xabar beradi va Premium o‘zi yoqiladi.</p><button type="button" class="pmGold big" id="pmOk">Tushunarli</button><button type="button" class="pmGhost" id="pmTg">Admin bilan bog‘lanish</button></div>';
    $('pmOk').onclick = function () { window.goHome && window.goHome(); }; $('pmTg').onclick = function () { ext(tgUrl()); };
  }

  /* ---------- ADMIN: to'lov arizalari ---------- */
  mkPage('apkPayAdm', 'To‘lov arizalari'); U.pages.apkPayAdm = renderAdm;
  var ADM = { tab: 'new' };
  function renderAdm() {
    var b = body('apkPayAdm');
    b.innerHTML = '<div class="pmTabs"><button type="button" data-t="new" class="' + (ADM.tab === 'new' ? 'on' : '') + '">Yangi</button><button type="button" data-t="all" class="' + (ADM.tab === 'all' ? 'on' : '') + '">Barchasi</button></div><div id="pmList"><div class="axEmpty">⏳ Yuklanmoqda…</div></div>';
    b.querySelector('.pmTabs').onclick = function (e) { var x = e.target.closest('button'); if (!x) return; ADM.tab = x.getAttribute('data-t'); renderAdm(); };
    post('/api/ax/pay/admin/list', { status: ADM.tab }).then(function (r) {
      var L = $('pmList'); if (!L) return; if (!r || !r.ok) { L.innerHTML = '<div class="axEmpty">' + esc((r && r.error) || 'Xatolik') + '</div>'; return; }
      if (!r.items.length) { L.innerHTML = '<div class="axEmpty">Yangi ariza yo‘q 🎉</div>'; return; }
      L.innerHTML = r.items.map(function (x) {
        var chip = x.status === 'ok' ? '<em class="ok">Tasdiqlandi</em>' : x.status === 'no' ? '<em class="no">Rad etildi</em>' : '<em class="nw">Yangi</em>';
        return '<div class="pmAd" data-id="' + x.id + '"><div class="pmAh"><span class="pmAv">' + esc(String(x.login || '?').slice(-2)) + '</span><div><b>' + esc(phoneS(x.login || x.uid)) + '</b><small>' + ago(x.created) + ' · ' + (x.method === 'click' ? 'Click' : 'Karta') + '</small></div>' + chip + '</div>' +
          '<div class="pmAp"><b>' + esc(x.plan_title) + '</b><span>' + x.days + ' kun</span><strong>' + money(x.amount) + ' so‘m</strong></div>' + (x.promo ? '<div class="pmAn">🎟 ' + esc(x.promo) + ' · asl narx ' + money(x.orig) + ' so‘m</div>' : '') + (x.note ? '<div class="pmAn">📝 ' + esc(x.note) + '</div>' : '') + (x.reason ? '<div class="pmAn">⚠️ ' + esc(x.reason) + '</div>' : '') +
          '<div class="pmAb">' + (x.has_img ? '<button type="button" data-a="img">🧾 Chek</button>' : '') + (x.status !== 'ok' ? '<button type="button" data-a="ok" class="ok">✓ Tasdiqlash</button>' : '') + (x.status === 'new' ? '<button type="button" data-a="no" class="no">✖</button>' : '') + '</div></div>';
      }).join('');
      L.onclick = function (e) {
        var bt = e.target.closest('button[data-a]'); if (!bt) return; var card = bt.closest('.pmAd'), id = +card.getAttribute('data-id'), a = bt.getAttribute('data-a'), who = card.querySelector('.pmAh b').textContent;
        if (a === 'img') { bt.disabled = true; post('/api/ax/pay/admin/img', { id: id }).then(function (x) { bt.disabled = false; if (!x || !x.ok) return say((x && x.error) || 'Rasm topilmadi'); lightbox(x.img); }); }
        else if (a === 'ok') { if (!confirm(who + ' uchun Premium yoqilsinmi?')) return; bt.disabled = true; post('/api/ax/pay/admin/approve', { id: id }).then(function (x) { say(x && x.ok ? 'Tasdiqlandi. Premium yoqildi.' : ((x && x.error) || 'Xatolik')); renderAdm(); }); }
        else if (a === 'no') { var rs = prompt('Rad etish sababi (foydalanuvchi ko‘radi):', 'Chekda summa yoki sana ko‘rinmayapti'); if (rs === null) return; post('/api/ax/pay/admin/reject', { id: id, reason: rs }).then(function (x) { say(x && x.ok ? 'Rad etildi.' : ((x && x.error) || 'Xatolik')); renderAdm(); }); }
      };
    });
  }
  function lightbox(src) { var o = document.createElement('div'); o.className = 'pmLb'; o.innerHTML = '<img src="' + src + '" alt=""><button type="button">✕</button>'; o.onclick = function () { o.remove(); }; document.body.appendChild(o); }

  /* ---------- ADMIN: promokodlar (v172) ---------- */
  mkPage('apkPromo', 'Promokodlar'); U.pages.apkPromo = renderPromo;
  var PA = { kind: 'days' };
  function pDate(s) { return s ? dateS(s) : 'muddatsiz'; }
  function renderPromo() {
    var b = body('apkPromo'), kinds = [['days', '🎁 Tekin kunlar'], ['pct', '％ Foiz chegirma'], ['sum', '💵 Summa chegirma']];
    var vl = PA.kind === 'days' ? ['Necha kun Premium?', '30'] : PA.kind === 'pct' ? ['Necha foiz? (1–95)', '30'] : ['Necha so‘m arzon?', '20000'];
    var h = '<div class="pmKinds">' + kinds.map(function (k) { return '<button type="button" data-k="' + k[0] + '" class="' + (PA.kind === k[0] ? 'on' : '') + '">' + k[1] + '</button>'; }).join('') + '</div>' +
      '<div class="pmCf"><div class="pmCr"><label>' + vl[0] + '<input id="ppV" inputmode="numeric" value="' + vl[1] + '"></label><label>Necha kishi ishlata oladi?<input id="ppM" inputmode="numeric" value="1"></label></div>' +
      '<div class="pmCr"><label>Necha kun amal qiladi? (0 = cheksiz)<input id="ppD" inputmode="numeric" value="30"></label><label>Nechta kod yaratilsin?<input id="ppN" inputmode="numeric" value="1"></label></div>' +
      '<input id="ppC" maxlength="20" autocapitalize="characters" placeholder="Kodning o‘zi (bo‘sh qolsa — avtomatik, masalan K7M2QX9A)"><input id="ppT" maxlength="60" placeholder="Izoh (faqat sizga: kimga / qaysi aksiya)">' +
      '<p class="axDesc">Umumiy aksiya kodi uchun «necha kishi» ga 0 yozing (cheksiz). Har foydalanuvchi bitta koddan faqat 1 marta foydalana oladi. Bir nechta kod yaratsangiz, har biri alohida bitta kishiga mo‘ljallanadi.</p><button type="button" class="axGo" id="ppGo">Kod yaratish</button></div><div id="ppNew"></div><h3 class="axCat">Barcha kodlar</h3><div id="ppList"><div class="axEmpty">⏳ Yuklanmoqda…</div></div>';
    b.innerHTML = h;
    b.querySelector('.pmKinds').onclick = function (e) { var x = e.target.closest('button'); if (!x) return; PA.kind = x.getAttribute('data-k'); renderPromo(); };
    $('ppGo').onclick = function () {
      var g = this; g.disabled = true;
      post('/api/ax/pay/admin/promo/create', { kind: PA.kind, value: $('ppV').value, max_uses: $('ppM').value, valid_days: $('ppD').value, count: $('ppN').value, code: $('ppC').value, note: $('ppT').value }).then(function (r) {
        g.disabled = false; if (!r || !r.ok) return say((r && r.error) || 'Xatolik');
        $('ppNew').innerHTML = '<div class="pmNew"><b>✅ Yaratildi — nusxalab yuboring:</b>' + r.codes.map(function (c) { return '<button type="button" data-c="' + esc(c) + '">' + esc(c) + ' 📋</button>'; }).join('') + (r.codes.length > 1 ? '<button type="button" data-all="1" class="all">Hammasini nusxalash</button>' : '') + '</div>';
        $('ppNew').onclick = function (e) { var x = e.target.closest('button'); if (!x) return; copy(x.getAttribute('data-all') ? r.codes.join('\n') : x.getAttribute('data-c'), 'Nusxalandi.'); };
        loadPL();
      });
    };
    loadPL();
  }
  function loadPL() {
    post('/api/ax/pay/admin/promo/list', {}).then(function (r) {
      var L = $('ppList'); if (!L) return; if (!r || !r.ok) { L.innerHTML = '<div class="axEmpty">' + esc((r && r.error) || 'Xatolik') + '</div>'; return; }
      if (!r.items.length) { L.innerHTML = '<div class="axEmpty">Hali kod yo‘q.</div>'; return; }
      L.innerHTML = r.items.map(function (x) {
        var st = !x.active ? '<em class="no">O‘chiq</em>' : x.expired ? '<em class="no">Muddati tugagan</em>' : (x.max && x.used >= x.max) ? '<em class="no">Limit tugadi</em>' : '<em class="ok">Faol</em>';
        return '<div class="pmAd" data-c="' + esc(x.code) + '"><div class="pmAh"><div><b class="pmCode" data-a="cp">' + esc(x.code) + ' 📋</b><small>' + esc(x.label) + (x.note ? ' · ' + esc(x.note) : '') + '</small></div>' + st + '</div>' +
          '<div class="pmAn">Ishlatildi: <b>' + x.used + (x.max ? ' / ' + x.max : ' (cheksiz)') + '</b> · amal qiladi: ' + esc(pDate(x.expires)) + '</div>' +
          '<div class="pmAb"><button type="button" data-a="us">👥 Kimlar</button><button type="button" data-a="tg">' + (x.active ? '⏸ O‘chirish' : '▶ Yoqish') + '</button><button type="button" data-a="del" class="no">🗑</button></div><div class="pmUs"></div></div>';
      }).join('');
      L.onclick = function (e) {
        var bt = e.target.closest('[data-a]'); if (!bt) return; var card = bt.closest('.pmAd'), code = card.getAttribute('data-c'), a = bt.getAttribute('data-a'), it = r.items.filter(function (q) { return q.code === code; })[0];
        if (a === 'cp') copy(code, 'Kod nusxalandi.');
        else if (a === 'tg') post('/api/ax/pay/admin/promo/toggle', { code: code, on: !it.active }).then(function () { loadPL(); });
        else if (a === 'del') { if (!confirm(code + ' kodi o‘chirilsinmi? (Berilgan Premium qoladi)')) return; post('/api/ax/pay/admin/promo/del', { code: code }).then(function () { loadPL(); }); }
        else if (a === 'us') post('/api/ax/pay/admin/promo/uses', { code: code }).then(function (u) { var box = card.querySelector('.pmUs'); box.innerHTML = (u && u.ok && u.items.length) ? u.items.map(function (z) { return '<div>' + esc(phoneS(z.login || z.uid)) + ' · ' + ago(z.at) + '</div>'; }).join('') : '<div>Hali ishlatilmagan.</div>'; });
      };
    });
  }

  /* ---------- ADMIN: paketlar va bepul daraja ---------- */
  mkPage('apkPayCfg', 'Paketlar va bepul daraja'); U.pages.apkPayCfg = renderCfg;
  function renderCfg() {
    var b = body('apkPayCfg'); b.innerHTML = '<div class="axEmpty">⏳ Yuklanmoqda…</div>';
    post('/api/ax/pay/admin/cfg/get', {}).then(function (r) {
      if (!r || !r.ok) { b.innerHTML = '<div class="axEmpty">' + esc((r && r.error) || 'Xatolik') + '</div>'; return; }
      var plans = r.plans.map(function (p) { return Object.assign({}, p); });
      function draw() {
        var h = '<h3 class="axCat">💎 Paketlar</h3>';
        plans.forEach(function (p, i) {
          h += '<div class="pmCf" data-i="' + i + '"><div class="pmCr"><input data-k="title" value="' + esc(p.title) + '" placeholder="Nomi" maxlength="30"><button type="button" data-x="del" class="pmDel">🗑</button></div>' +
            '<div class="pmCr"><label>Kun<input data-k="days" inputmode="numeric" value="' + p.days + '"></label><label>Narx (so‘m)<input data-k="price" inputmode="numeric" value="' + p.price + '"></label></div>' +
            '<input data-k="note" value="' + esc(p.note || '') + '" placeholder="Qisqa izoh (masalan: oyiga ~25 000 so‘m)" maxlength="90">' +
            '<div class="pmCr tg"><button type="button" data-x="on" class="' + (p.on ? 'on' : '') + '">' + (p.on ? '✓ Yoqilgan' : 'O‘chiq') + '</button><button type="button" data-x="hot" class="' + (p.hot ? 'on' : '') + '">' + (p.hot ? '⭐ Eng foydali' : '☆ Oddiy') + '</button><button type="button" data-x="till" class="' + (p.till ? 'on' : '') + '">' + (p.till ? '📅 Imtihon sanasigacha' : '📅 Kun bilan') + '</button></div></div>';
        });
        if (plans.length < 6) h += '<button type="button" class="pmAdd" id="pcAdd">＋ Paket qo‘shish</button>';
        h += '<h3 class="axCat">🔒 Premium bo‘limlar</h3><p class="axDesc">Tanlangan bo‘limlar bepul foydalanuvchiga faqat 1 marta (namuna) ochiladi.</p><div class="pmChips" id="pcLk">' +
          r.lockable.map(function (s) { return '<button type="button" data-s="' + s.id + '" class="' + (r.locked.indexOf(s.id) >= 0 ? 'on' : '') + '">' + esc(s.name) + '</button>'; }).join('') + '</div>' +
          '<h3 class="axCat">🎁 Bepul daraja</h3><div class="pmCr"><label>AI esse (jami)<input id="pcE" inputmode="numeric" value="' + r.free_essay + '"></label><label>Kunlik mashq (savol)<input id="pcPr" inputmode="numeric" value="' + r.free_practice + '"></label></div>' +
          '<button type="button" class="axGo" id="pcSave">Saqlash</button>';
        b.innerHTML = h;
        b.querySelectorAll('.pmCf input').forEach(function (inp) { inp.oninput = function () { var i = +inp.closest('.pmCf').getAttribute('data-i'), k = inp.getAttribute('data-k'); plans[i][k] = (k === 'days' || k === 'price') ? (+String(inp.value).replace(/\D/g, '') || 0) : inp.value; }; });
        b.querySelectorAll('.pmCf [data-x]').forEach(function (bt) { bt.onclick = function () { var i = +bt.closest('.pmCf').getAttribute('data-i'), x = bt.getAttribute('data-x'); if (x === 'del') { if (plans.length < 2) return say('Kamida bitta paket qolsin.'); plans.splice(i, 1); } else plans[i][x] = !plans[i][x]; draw(); }; });
        if ($('pcAdd')) $('pcAdd').onclick = function () { plans.push({ id: '', title: 'Yangi paket', days: 30, price: 49000, note: '', hot: false, on: true }); draw(); };
        $('pcLk').onclick = function (e) { var x = e.target.closest('button'); if (!x) return; var s = x.getAttribute('data-s'), i = r.locked.indexOf(s); if (i >= 0) r.locked.splice(i, 1); else r.locked.push(s); x.classList.toggle('on'); };
        $('pcSave').onclick = function () {
          post('/api/ax/pay/admin/cfg/set', { plans: plans, locked: r.locked, free_essay: $('pcE').value, free_practice: $('pcPr').value }).then(function (x) { say(x && x.ok ? 'Saqlandi.' : ((x && x.error) || 'Xatolik')); if (x && x.ok) load(); });
        };
      }
      draw();
    });
  }
  var _ap = U.pages.apkAdmin;
  if (_ap) U.pages.apkAdmin = function () {
    var r = _ap.apply(this, arguments);
    try {
      var b = body('apkAdmin'); if (!b || b.querySelector('[data-go="apkPayAdm"]')) return r;
      var d = document.createElement('div'); d.innerHTML = '<button type="button" class="axBig pmAdmBig" data-go="apkPayAdm">💳 To‘lov arizalari<small>Chekni ko‘rib, bir bosishda tasdiqlash <b id="pmBadge"></b></small></button><button type="button" class="axBig" data-go="apkPayCfg">💎 Paketlar va bepul daraja<small>Narx, muddat, qaysi bo‘lim pullik</small></button><button type="button" class="axBig" data-go="apkPromo">🎟 Promokodlar<small>Tekin Premium yoki chegirma kodlari yaratish</small></button>';
      while (d.lastChild) b.insertBefore(d.lastChild, b.firstChild);
      post('/api/ax/pay/admin/list', { status: 'new' }).then(function (x) { var bd = $('pmBadge'); if (bd && x && x.ok && x.new_count) { bd.textContent = x.new_count + ' ta yangi'; bd.className = 'pmBd'; } });
    } catch (e) {}
    return r;
  };

  load();
})();
