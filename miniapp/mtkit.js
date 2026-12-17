/* v179 — «Mumtoz tahlil maktabi»: bo‘limlar (san’atlar, tabdil, janrlar, qit’a, 42/43/44-savol), nazariya + testlar.
   FAQAT ilova (APK/veb-ilova) rejimida. Telegram Mini App o‘zgarmaydi. Har bir bo‘limda 1-test bepul, qolganlari Premium.
   Eski pullik kurs (Sardor Sayfullayev) alohida tugma bilan saqlanadi. */
(function () {
  'use strict';
  if (!document.documentElement.classList.contains('apkmode')) return;
  var $ = function (i) { return document.getElementById(i); };
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function B(s) { return E(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); }
  function say(m) { try { if (window.notify) window.notify(m); } catch (e) {} }
  var ROOT_ID = 'mtSchool', OLD = null, S = { home: null, sec: null, tab: 'th', test: null, answers: [], correct: 0 };

  function req(path, body) {
    return apiFetch(apiUrl('/api/ax/mt/' + path), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.json().then(function (j) { j._s = r.status; return j; }); })
      .catch(function () { return { ok: false, error: 'Internetga ulanib bo‘lmadi.', _s: 0 }; });
  }
  function main() {
    var m = $(ROOT_ID);
    if (!m) { m = document.createElement('main'); m.id = ROOT_ID; m.className = 'page hidden mtPg'; var host = $('akad') ? $('akad').parentNode : document.querySelector('.app') || document.body; host.appendChild(m); }
    return m;
  }
  function show(html) { var m = main(); m.innerHTML = html; window.scrollTo(0, 0); try { m.scrollTop = 0; } catch (e) {} }
  function top(back, title, sub) {
    return '<button class="back" type="button" data-a="' + back + '">‹ ' + title + '</button>' + (sub || '');
  }

  /* ------------------------------------------------ BOSH SAHIFA: 3 qism */
  function cov(file, cls, pos) {
    return '<div class="mtCv ' + (cls || '') + '">' + (file ? '<img src="img/' + file + '" alt="" loading="lazy" onerror="this.remove()"' + (pos ? ' style="object-position:' + pos + '"' : '') + '>' : '') + '</div>';
  }
  function home() {
    S.test = null;
    show('<div class="mtHero"><small>Sardor Sayfullayev</small><h2>Mumtoz tahlil maktabi</h2><p>Nazariya, mashqlar va rasmiy imtihon topshiriqlari.</p></div><div class="mtLoad">⏳ Yuklanmoqda…</div>');
    req('home').then(function (d) {
      if (!d.ok) { show('<div class="mtErr">' + E(d.error || 'Xatolik') + '</div>'); return; }
      S.home = d;
      var h = '<div class="mtHero"><small>Sardor Sayfullayev</small><h2>Mumtoz tahlil maktabi</h2><p>Nazariya, mashqlar va rasmiy imtihon topshiriqlari.</p>' +
        (d.premium ? '' : '<span class="mtChip">🎁 Har bo‘limda 1 ta test bepul</span>') + '</div>';
      if (!d.parts || !d.parts.length) { show('<div class="mtErr">Bo‘limlar topilmadi. Serverga books/mt_data.json va app_mt.py yangi holda yuklanganini tekshiring.</div>'); return; }
      h += d.parts.map(function (p, i) {
        var n = 0, q = 0; p.items.forEach(function (x) { n += x.tests; q += x.q; });
        return '<button type="button" class="mtPart p' + (i + 1) + '" data-p="' + p.id + '">' + cov(p.cover, 'big', p.pos) +
          '<div class="mtPartT"><i>' + p.icon + '</i><b>' + E(p.title) + '</b><span>' + E(p.desc) + '</span>' + (n ? '<em>' + n + ' test • ' + q + ' savol</em>' : '<em>' + p.items.length + ' bo‘lim</em>') + '</div><u>›</u></button>';
      }).join('');
      if (!d.premium) h += '<button type="button" class="mtPrem" data-a="prem">👑 Premium olish — barcha testlar ochiladi</button>';
      show(h);
    });
  }
  function openPart(pid) {
    var d = S.home; if (!d) return home();
    var p = d.parts.filter(function (x) { return x.id === pid; })[0]; if (!p) return home();
    S.part = pid;
    var h = '<button class="back" type="button" data-a="home">‹ Mumtoz tahlil maktabi</button><div class="mtPh">' + cov(p.cover, 'wide', p.pos) + '<div><i>' + p.icon + '</i><b>' + E(p.title) + '</b><span>' + E(p.desc) + '</span></div></div>';
    h += '<div class="mtList">' + p.items.map(function (s, i) {
      var meta = s.kind === 'theory' ? (s.theory + ' ta mavzu') : (s.tests + ' test • ' + s.q + ' savol' + (s.done ? ' • ✅ ' + s.done + '/' + s.tests : ''));
      return '<button type="button" class="mtRow" data-s="' + s.id + '" style="--c:' + s.color + '">' + cov(s.cover, 'sq') + '<div><b>' + E(s.title) + '</b><span>' + E(s.desc) + '</span><em>' + meta + '</em></div><u>›</u></button>';
    }).join('') + '</div>';
    show(h);
  }

  /* ------------------------------------------------ BO'LIM */
  function openSec(id, tab) {
    show('<button class="back" type="button" data-a="part">‹ Orqaga</button><div class="mtLoad">⏳ Yuklanmoqda…</div>');
    req('sec', { id: id }).then(function (d) {
      if (!d.ok) { show('<button class="back" type="button" data-a="part">‹ Orqaga</button><div class="mtErr">' + E(d.error || 'Xatolik') + '</div>'); return; }
      S.sec = d; S.tab = d.kind === 'theory' ? (tab || 'th') : 'ts'; renderSec();
    });
  }
  function renderSec() {
    var d = S.sec, th = d.kind === 'theory';
    var h = '<button class="back" type="button" data-a="part">‹ ' + (S.part === 'th' ? 'Nazariya' : S.part === 'ex' ? 'Mashqlar' : 'Rasmiy testlar') + '</button>' +
      '<div class="mtSH" style="--c:' + d.color + '"><i>' + d.icon + '</i><div><b>' + E(d.title) + '</b><span>' + E(d.desc) + '</span></div></div>';
    if (th && d.gallery && d.gallery.length) {
      h += '<div class="mtTabs">' + [['th', '📘 Nazariya'], ['gl', '🖼 Infografika']].map(function (t) { return '<button type="button" data-t="' + t[0] + '" class="' + (S.tab === t[0] ? 'on' : '') + '">' + t[1] + '</button>'; }).join('') + '</div>';
    }
    h += '<div class="mtBody">' + (th ? (S.tab === 'gl' ? gallery(d) : theory(d)) : tests(d)) + '</div>';
    show(h);
  }
  function tests(d) {
    var prem = d.premium;
    return '<p class="mtNote">' + (prem ? '' : '🎁 1-test bepul. Qolganlari Premium obunachilar uchun 🔒') + '</p>' + d.tests.map(function (t, i) {
      return '<button type="button" class="mtT' + (t.locked ? ' lk' : '') + '" data-id="' + t.id + '" data-lk="' + (t.locked ? 1 : 0) + '"><span class="mtN">' + (i + 1) + '</span><div><b>' + E(t.title) + (t.free ? ' <u>BEPUL</u>' : '') + (t.big ? ' <s>📜 g‘azal</s>' : '') + '</b><small>' + E(t.sub || '') + ' • ' + t.n + ' savol' + '</small></div>' +
        (t.locked ? '<em>🔒</em>' : t.best != null ? '<em class="ok">✅ ' + t.best + '/' + t.total + '</em>' : '<em>›</em>') + '</button>';
    }).join('');
  }
  function theory(d) {
    var th = d.theory || []; if (!th.length) return '<p class="mtNote">Nazariya tez orada.</p>';
    var acc = d.id === 'san' || d.id === 'tab';
    var note = d.premium ? '' : '<p class="mtNote">🎁 Dastlabki ' + th.filter(function (x) { return !x.lock; }).length + ' ta mavzu bepul. Qolganlari Premium obunachilar uchun 🔒</p>';
    var h = note + (d.id === 'san' ? '<input class="mtSrch" type="search" placeholder="🔍 San’at nomini qidiring…" autocomplete="off">' : '');
    return h + '<div id="mtTh">' + th.map(function (c, i) { return card(c, i, acc); }).join('') + '</div>';
  }
  function verse(lines, title, cls) {
    return '<div class="mtVerse ' + (cls || '') + '">' + (title ? '<small>' + E(title) + '</small>' : '') + lines.map(function (l) { return '<div>' + B(l) + '</div>'; }).join('') + '</div>';
  }
  function card(c, i, acc) {
    if (c.lock) {
      var nm = String(c.h || ''), nn = nm.match(/^(\d+)\.\s*(.*)$/);
      return '<button type="button" class="mtCd mtLk" data-a="prem" data-k="' + E(nm.toLowerCase()) + '"><span class="mtNum">' + (nn ? nn[1] : (i + 1)) + '</span><b>' + E(nn ? nn[2] : nm) + '</b><u>🔒</u></button>';
    }
    var b = '';
    (c.p || []).forEach(function (p) { b += '<div class="mtRule"><span>Ta’rif</span><p>' + B(p) + '</p></div>'; });
    if (c.kv) b += '<div class="mtKv">' + c.kv.map(function (r) { return '<div><span>' + E(r[0]) + '</span><b>' + B(r[1]) + '</b></div>'; }).join('') + '</div>';
    if (c.table) b += '<div class="mtTb"><table><tr>' + c.table.head.map(function (x) { return '<th>' + E(x) + '</th>'; }).join('') + '</tr>' + c.table.rows.map(function (r) { return '<tr>' + r.map(function (x, k) { return k ? '<td>' + E(x) + '</td>' : '<th>' + E(x) + '</th>'; }).join('') + '</tr>'; }).join('') + '</table></div>';
    if (c.steps) b += '<ol class="mtSteps">' + c.steps.map(function (x) { return '<li>' + B(x) + '</li>'; }).join('') + '</ol>';
    if (c.ex) b += verse(c.ex.lines || [], c.ex.title || 'Misol') + (c.ex.note ? '<p class="mtNt">' + E(c.ex.note) + '</p>' : '');
    if (c.exs) c.exs.forEach(function (x, k) {
      b += '<div class="mtTbd"><div class="mtTbdH">Misol ' + (k + 1) + '</div>' + verse(x.bayt, 'Bayt', 'sm') + '<div class="mtArr">↓ tabdil</div><div class="mtPro">' + E(x.tabdil) + '</div></div>';
    });
    if (c.img) b += '<img class="mtIm" loading="lazy" src="img/' + c.img + '" data-g="' + c.img + '" alt="">';
    var num = String(c.h || '').match(/^(\d+)\.\s*(.*)$/), name = num ? num[2] : c.h;
    var badge = '<span class="mtNum">' + (num ? num[1] : (i + 1)) + '</span>';
    if (acc) return '<details class="mtCd" data-k="' + E((c.h || '').toLowerCase()) + '"><summary>' + badge + '<b>' + E(name) + '</b></summary><div class="mtCb">' + b + '</div></details>';
    return '<section class="mtCd"><div class="mtCh">' + badge + '<b>' + E(c.h) + '</b>' + (c.tag ? '<em>' + E(c.tag) + '</em>' : '') + '</div>' + b + '</section>';
  }
  function gallery(d) {
    return '<p class="mtNote">Rasmni bosing — kattalashadi. Chapga-o‘ngga o‘ting.</p><div class="mtGl">' + d.gallery.map(function (g, i) { return '<button type="button" data-v="' + i + '"><img loading="lazy" src="img/' + g + '" alt=""><span>' + (i + 1) + '</span></button>'; }).join('') + '</div>';
  }
  function viewer(list, i) {
    var o = document.createElement('div'); o.className = 'mtVw';
    function draw() { o.innerHTML = '<div class="mtVwT"><b>' + (i + 1) + ' / ' + list.length + '</b><button type="button" data-x="1">✕</button></div><div class="mtVwS"><img src="img/' + list[i] + '" alt=""></div><div class="mtVwB"><button type="button" data-n="-1">‹ Oldingi</button><button type="button" data-n="1">Keyingi ›</button></div>'; }
    draw(); document.body.appendChild(o);
    o.onclick = function (e) {
      var t = e.target.closest('button,img'); if (!t) return;
      if (t.dataset.x) { o.remove(); return; }
      if (t.dataset.n) { i = (i + +t.dataset.n + list.length) % list.length; draw(); return; }
      if (t.tagName === 'IMG') t.classList.toggle('z');
    };
  }

  /* ------------------------------------------------ TEST */
  function openTest(id) {
    show('<button class="back" type="button" data-a="sec">‹ Orqaga</button><div class="mtLoad">⏳ Test yuklanmoqda…</div>');
    req('test', { id: id }).then(function (d) {
      if (!d.ok) { if (d.locked) { renderSec(); window.openSection && window.openSection('apkPrem'); return; } show('<button class="back" type="button" data-a="sec">‹ Orqaga</button><div class="mtErr">' + E(d.error || 'Xatolik') + '</div>'); return; }
      S.test = d; S.answers = new Array(d.questions.length); S.correct = 0; S.done = 0; renderTest();
    });
  }
  function passage(p) {
    if (!p) return '';
    return '<div class="mtPs" id="mtPs"><div class="mtPsH"><b>📜 ' + E(p.title) + '</b><button type="button" data-a="pst">Yig‘ish</button></div><div class="mtPsB">' +
      p.lines.map(function (l, i) { var x = String(l).split('\n'); return '<div class="mtBy"><span>' + (i + 1) + '</span><p>' + E(x[0]) + (x[1] ? '<br>' + E(x[1]) : '') + '</p></div>'; }).join('') +
      ((p.lugat && p.lugat.length) ? '<div class="mtLg"><b>Lug‘at</b>' + p.lugat.map(function (w) { return '<span><i>' + E(w[0]) + '</i> — ' + E(w[1]) + '</span>'; }).join('') + '</div>' : '') + '</div></div>';
  }
  function renderTest() {
    var t = S.test, n = t.questions.length;
    var h = '<button class="back" type="button" data-a="sec">‹ ' + E(t.sec_title) + '</button><div class="mtTh"><b>' + E(t.title) + '</b><span>' + E(t.sub || '') + '</span></div>' +
      '<div class="mtBar"><div><i id="mtBi" style="width:0"></i></div><span id="mtBt">0 / ' + n + '</span></div>' + passage(t.passage);
    h += t.questions.map(function (q, i) {
      return '<div class="mtQ" id="mtQ' + i + '"><div class="mtQn">' + (i + 1) + '-savol</div>' +
        (q.matn ? '<div class="mtVerse sm">' + q.matn.map(function (l) { return '<div>' + B(l) + '</div>'; }).join('') + '</div>' : '') +
        '<div class="mtQt">' + B(q.text) + '</div><div class="mtOps">' + q.options.map(function (o, k) { return '<button type="button" data-q="' + i + '" data-o="' + k + '"><i>' + 'ABCDEF'.charAt(k) + '</i><span>' + B(o) + '</span></button>'; }).join('') + '</div><div class="mtEx hidden" id="mtEx' + i + '"></div></div>';
    }).join('') + '<div id="mtRes"></div>';
    show(h);
  }
  function answer(qi, oi, btn) {
    if (S.answers[qi] != null) return;
    S.answers[qi] = oi;
    var box = $('mtQ' + qi); box.classList.add('lock');
    req('check', { id: S.test.id, i: qi, a: oi }).then(function (d) {
      var bs = box.querySelectorAll('.mtOps button');
      if (!d.ok) { S.answers[qi] = null; box.classList.remove('lock'); say(d.error || 'Xatolik'); return; }
      bs.forEach(function (b, k) { b.disabled = true; if (k === d.right) b.classList.add('ok'); });
      if (!d.correct) bs[oi].classList.add('bad');
      else S.correct++;
      var ex = $('mtEx' + qi);
      ex.innerHTML = (d.correct ? '✅ <b>To‘g‘ri!</b>' : '❌ <b>Noto‘g‘ri.</b> To‘g‘ri javob: <b>' + 'ABCDEF'.charAt(d.right) + '</b>') + (d.izoh ? '<p>' + E(d.izoh) + '</p>' : '');
      ex.className = 'mtEx ' + (d.correct ? 'g' : 'r');
      S.done++;
      var n = S.test.questions.length;
      $('mtBi').style.width = Math.round(100 * S.done / n) + '%'; $('mtBt').textContent = S.done + ' / ' + n;
      if (S.done === n) finishTest();
    });
  }
  function finishTest() {
    var t = S.test, n = t.questions.length, sc = S.correct, p = Math.round(100 * sc / n);
    req('finish', { id: t.id, score: sc, total: n });
    var ts = S.sec ? S.sec.tests : [], idx = ts.findIndex(function (x) { return x.id === t.id; }), nx = ts[idx + 1];
    if (ts[idx]) { var b = ts[idx].best; ts[idx].best = Math.max(b == null ? 0 : b, sc); ts[idx].total = n; }
    var msg = p >= 90 ? 'Ajoyib! 🏆' : p >= 70 ? 'Yaxshi natija 👍' : p >= 50 ? 'Yomon emas, yana mashq qiling' : 'Nazariyani takrorlab, qayta urining';
    $('mtRes').innerHTML = '<div class="mtDone"><div class="mtSc">' + sc + '<small>/' + n + '</small></div><b>' + msg + '</b><span>' + p + '% to‘g‘ri</span>' +
      '<button type="button" class="pri" data-a="retry">🔁 Qayta yechish</button>' +
      (nx ? '<button type="button" data-id="' + nx.id + '" data-lk="' + (nx.locked ? 1 : 0) + '" class="nx">' + (nx.locked ? '🔒 ' : '') + 'Keyingi test: ' + E(nx.title) + '</button>' : '') +
      '<button type="button" data-a="th">📘 Nazariyani takrorlash</button><button type="button" data-a="sec">📝 Testlar ro‘yxati</button></div>';
    $('mtRes').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ------------------------------------------------ hodisalar */
  function onClick(e) {
    var m = main(), t = e.target.closest('[data-v]') || e.target.closest('button,img,summary'); if (!t || !m.contains(t)) return;
    var a = t.dataset.a;
    if (t.dataset.p) return openPart(t.dataset.p);
    if (t.dataset.s) { return openSec(t.dataset.s); }
    if (a === 'part') return S.part ? openPart(S.part) : home();
    if (a === 'home') return home();
    if (a === 'sec') { return S.sec ? renderSec() : home(); }
    if (a === 'th') { var MP = { xsan: 'san', xtab: 'tab', xjanr: 'janr', xqita: 'qita', q42: 'san', q43: 'qita', q44: 'janr', gaz: 'tab' }; S.part = 'th'; return openSec(MP[S.sec && S.sec.id] || (S.sec && S.sec.id) || 'tab'); }
    if (a === 'old') { LEG = true; setTimeout(function () { LEG = false; }, 2500); return typeof OLD === 'function' ? OLD() : home(); }
    if (a === 'prem') return window.openSection && window.openSection('apkPrem');
    if (a === 'retry') return openTest(S.test.id);
    if (a === 'pst') { var ps = $('mtPs'); ps.classList.toggle('c'); t.textContent = ps.classList.contains('c') ? 'Ochish' : 'Yig‘ish'; return; }
    if (t.dataset.t) { S.tab = t.dataset.t; return renderSec(); }
    if (t.dataset.id) { if (t.dataset.lk === '1') return window.openSection && window.openSection('apkPrem'); return openTest(t.dataset.id); }
    if (t.dataset.q != null) return answer(+t.dataset.q, +t.dataset.o, t);
    if (t.dataset.v != null) return viewer(S.sec.gallery, +t.dataset.v);
    if (t.tagName === 'IMG' && t.dataset.g) { var gl = (S.sec.gallery || []); var k = gl.indexOf(t.dataset.g); return viewer(gl.length ? gl : [t.dataset.g], k < 0 ? 0 : k); }
  }
  function onInput(e) {
    if (!e.target.classList.contains('mtSrch')) return;
    var q = e.target.value.trim().toLowerCase();
    Array.prototype.forEach.call(document.querySelectorAll('#mtTh .mtCd'), function (c) { c.style.display = !q || c.dataset.k.indexOf(q) >= 0 ? '' : 'none'; });
  }
  function boot() {
    var m = main(); if (m.__mt) return; m.__mt = 1; m.addEventListener('click', onClick); m.addEventListener('input', onInput);
  }

  /* ------------------------------------------------ kirish nuqtasi: «Mumtoz tahlil maktabi» kartasi */
  var LEG = false, WRAPPED = false;
  var HOOKED = false, F = function () { boot(); window.openSection(ROOT_ID); home(); };
  function hook() {
    if (window.openAkad === F) return;
    if (!HOOKED) { OLD = typeof window.openAkad === 'function' ? window.openAkad : null; HOOKED = true; }
    window.openAkad = F; window.mtOpen = F;
    if (!WRAPPED && typeof window.openSection === 'function') {
      WRAPPED = true; var _os = window.openSection;
      window.openSection = function (id) { if (id === 'akad' && !LEG) { boot(); var r = _os.call(this, ROOT_ID); home(); return r; } return _os.apply(this, arguments); };
    }
  }
  hook(); setTimeout(hook, 800); setTimeout(hook, 2500); setTimeout(hook, 6000);
})();
