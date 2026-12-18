/* v199 — KUNLIK CHEMPIONAT (mijoz). Hamma narsa serverda: savollar, tekshirish, vaqt. Faqat onlayn. */
(function () {
  'use strict';
  var MG = null, started = false;
  function boot() { if (started) return true; MG = window.__mg; if (!MG) return false; started = true; init(); return true; }
  if (!boot()) { var tr = 0, iv = setInterval(function () { if (boot() || ++tr > 60) clearInterval(iv); }, 500); }

  function init() {
    var $ = function (i) { return document.getElementById(i); };
    var E = MG.E, LS = MG.LS, MS = MG.MS;
    var LG = ['C', 'C+', 'B', 'B+', 'A', 'A+'], LGF = ['c', 'cp', 'b', 'bp', 'a', 'ap'];
    var S = null, Q = null, tick = null, tab = 'day';
    function api(p, b) {
      if (typeof window.apiFetch !== 'function' || typeof window.apiUrl !== 'function') return Promise.resolve({ ok: false, _s: 0 });
      return window.apiFetch(window.apiUrl('/api/ax/dc/' + p), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b || {}) })
        .then(function (r) { return r.json().then(function (j) { j._s = r.status; return j; }); })
        .catch(function () { return { ok: false, _s: 0, off: true, error: 'Internetga ulanib bo‘lmadi.' }; });
    }
    function bdg(i, cls) { return '<span class="dcBdg l' + i + (cls ? ' ' + cls : '') + '"><img src="img/lg/' + LGF[i] + '.webp?v=199" alt="" onload="this.parentNode.classList.add(\'has\')" onerror="this.remove()"><b>' + E(LG[i]) + '</b></span>'; }
    function fmtLeft(s) { var h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return h + ' soat ' + m + ' daq'; }
    function setBody(h) { var b = $('mgBody'); if (!b) return; b.className = 'mgBody'; b.innerHTML = h; b.scrollTop = 0; }

    /* ---- Mashq sahifasidagi karta ---- */
    function cardHtml(s) {
      var last = s || LS.g('dc_last', null), li = last && last.league ? last.league.idx : 0, done = s && s.today && s.today.state === 'done';
      var sub = !last ? 'Har kuni 10 ta savol — hamma uchun bir xil. Seriya yig‘ing, C dan A+ gacha ko‘tariling.'
        : (done ? 'Bugun: ' + s.today.correct + '/10 • 🔥 ' + s.streak + ' kun • ' + s.xp + ' XP' : '🔥 ' + (last.streak || 0) + ' kunlik seriya • ' + (last.xp || 0) + ' XP');
      return '<div class="dcRow">' + bdg(li) + '<div class="dcTx"><small>HAR KUNI • REYTING</small><h3>Kunlik chempionat</h3><p>' + E(sub) + '</p><span class="dcGo' + (done ? ' done' : '') + '">' + (done ? 'Reytingni ko‘rish' : 'Bugungi o‘yinni boshlash ›') + '</span></div></div>';
    }
    function inject() {
      var m = $('mashq'); if (!m) return;
      var c = m.querySelector('.dcCard');
      if (!c) {
        var head = m.querySelector('.pgHead');
        c = document.createElement('button'); c.type = 'button'; c.className = 'dcCard'; c.innerHTML = cardHtml(null); c.onclick = open;
        if (head && head.nextSibling) head.parentNode.insertBefore(c, head.nextSibling); else m.insertBefore(c, m.firstChild);
        refreshCard();
      }
    }
    function refreshCard() {
      api('state').then(function (s) {
        if (!s || !s.ok) return; S = s; LS.s('dc_last', { xp: s.xp, streak: s.streak, league: s.league });
        var c = document.querySelector('.dcCard'); if (c) c.innerHTML = cardHtml(s);
      });
    }

    /* ---- Asosiy oyna ---- */
    function open() {
      stop(); MG.open('Kunlik chempionat', 'calm');
      setBody('<div class="mgLoad">Yuklanmoqda…</div>');
      api('state').then(function (s) {
        if (!s || !s.ok) { setBody('<div class="dcOff">📡 Chempionat uchun internet kerak.<br><small>Reyting va savollar serverda saqlanadi.</small><div class="mgBtns" style="margin-top:14px"><button class="mgBtn" id="dcR">Qayta urinish</button></div></div>'); if ($('dcR')) $('dcR').onclick = open; return; }
        S = s; LS.s('dc_last', { xp: s.xp, streak: s.streak, league: s.league }); home();
      });
    }
    function home() {
      stop(); var s = S, l = s.league, done = s.today && s.today.state === 'done';
      var pct = l.next_xp ? Math.max(3, Math.min(100, Math.round((s.xp - l.from) / (l.next_xp - l.from) * 100))) : 100;
      var h = '<div class="dcHero">' + bdg(l.idx, 'big') + '<h2>' + E(l.name) + ' daraja</h2>' +
        '<div class="dcBar"><i style="width:' + pct + '%"></i></div><div class="dcSub">' + (l.next ? s.xp + ' / ' + l.next_xp + ' XP — keyingisi: <b>' + E(l.next) + '</b>' : s.xp + ' XP — eng yuqori daraja! 🏆') + '</div></div>' +
        '<div class="dcLegs">' + LG.map(function (n, i) { return '<div class="' + (i === l.idx ? 'cur' : '') + '">' + bdg(i, 'sm') + '<br>' + (s.leagues[i] ? s.leagues[i].xp : '') + '</div>'; }).join('') + '</div>' +
        '<div class="dcStats"><div><b>🔥 ' + s.streak + '</b><span>kunlik seriya</span></div><div><b>' + s.best + '</b><span>eng uzun seriya</span></div><div><b>' + s.n_today + '</b><span>bugun o‘ynadi</span></div></div>';
      if (done) h += '<div class="mgRes" style="margin-bottom:10px"><div style="font-size:30px">✅</div><h2>Bugun: ' + s.today.correct + '/10</h2><div class="dcSub">' + s.today.points + ' ball • +' + s.today.xp + ' XP • ertangacha ' + E(fmtLeft(s.left)) + '</div></div>';
      else h += '<div class="mgBtns"><button class="mgBtn" id="dcGo">🏁 Bugungi chempionatni boshlash</button></div><div class="dcSub" style="text-align:center;margin-top:6px">10 ta savol • bitta urinish • tezroq javob = ko‘proq ball</div>';
      h += '<div class="dcSub" style="text-align:center;margin-top:8px">' + (s.premium ? '⭐ Premium: XP +20% va haftada 1 kunlik seriya muzlatish' : '⭐ Premium: XP +20% va seriyani muzlatish') + '</div>' +
        '<div class="dcTabs"><button data-k="day" class="on">Bugun</button><button data-k="week">Hafta</button><button data-k="all">Umumiy</button></div><div id="dcList" class="dcList"></div>';
      setBody(h);
      if ($('dcGo')) $('dcGo').onclick = begin;
      Array.prototype.forEach.call(document.querySelectorAll('.dcTabs button'), function (b) { b.onclick = function () { tab = b.dataset.k; Array.prototype.forEach.call(document.querySelectorAll('.dcTabs button'), function (x) { x.classList.toggle('on', x === b); }); loadBoard(); }; });
      tab = 'day'; loadBoard();
    }
    function loadBoard() {
      var el = $('dcList'); if (!el) return; el.innerHTML = '<div class="dcSub" style="text-align:center">Yuklanmoqda…</div>';
      var k = tab; api('board', { kind: k }).then(function (r) {
        el = $('dcList'); if (!el || k !== tab) return;
        if (!r.ok) { el.innerHTML = '<div class="dcSub" style="text-align:center">Reytingni yuklab bo‘lmadi.</div>'; return; }
        if (!r.top.length) { el.innerHTML = '<div class="dcSub" style="text-align:center">Hali hech kim o‘ynamagan — birinchi bo‘ling! 🥇</div>'; return; }
        var medal = ['🥇', '🥈', '🥉'];
        var h = r.top.map(function (x) {
          var v = k === 'day' ? x.v + '/10 <small>' + x.sub + ' s</small>' : k === 'week' ? x.v + ' ball <small>' + x.sub + ' kun</small>' : x.v + ' XP <small>' + (x.lg || '') + '</small>';
          return '<div class="dcIt' + (x.me ? ' me' : '') + '"><span class="rk">' + (medal[x.rank - 1] || x.rank) + '</span><span class="nm">' + E(x.me ? 'Siz' : x.name) + '</span><span class="vv">' + v + '</span></div>';
        }).join('');
        if (r.me && r.me.rank > r.top.length) h += '<div class="dcIt me"><span class="rk">' + r.me.rank + '</span><span class="nm">Siz</span><span class="vv">' + r.me.v + '</span></div>';
        el.innerHTML = h;
      });
    }

    /* ---- O'yin ---- */
    function begin() {
      setBody('<div class="mgLoad">Savollar tayyorlanmoqda…</div>');
      api('start').then(function (r) {
        if (!r.ok) { MG.say(r.error || 'Boshlab bo‘lmadi.'); if (r.done) open(); else home(); return; }
        Q = { qs: r.qs, i: 0, ans: [], t0: Date.now() - (r.elapsed || 0) * 1000 }; show();
      });
    }
    function stop() { if (tick) { clearInterval(tick); tick = 0; } }
    function show() {
      var q = Q.qs[Q.i], n = Q.qs.length;
      var h = '<div class="dcQh"><span>Savol ' + (Q.i + 1) + '/' + n + '</span><span id="dcT">⏱ 0:00</span></div><div class="dcBar" style="max-width:none"><i style="width:' + Math.round(Q.i / n * 100) + '%"></i></div>' +
        (q.m ? '<div class="dcM">' + E(q.m) + '</div>' : '') + '<div class="dcQ">' + E(q.q) + '</div><div class="mgOpts">' +
        q.o.map(function (o, k) { return '<button type="button" class="mgOpt dcOpt" data-k="' + k + '"><b>' + 'ABCDEFGH'.charAt(k) + '</b><span>' + E(o) + '</span></button>'; }).join('') + '</div>';
      setBody(h);
      stop(); tick = setInterval(function () { var s = Math.floor((Date.now() - Q.t0) / 1000), t = $('dcT'); if (t) t.textContent = '⏱ ' + Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); else stop(); }, 500);
      Array.prototype.forEach.call(document.querySelectorAll('.dcOpt'), function (b) {
        b.onclick = function () {
          if (Q.lock) return; Q.lock = true; b.classList.add('pick'); Q.ans.push(+b.dataset.k); try { MS.sfx('flip'); } catch (e) {}
          setTimeout(function () { Q.lock = false; Q.i++; if (Q.i < Q.qs.length) show(); else send(); }, 280);
        };
      });
    }
    function send(tries) {
      stop(); setBody('<div class="mgLoad">Natija hisoblanmoqda…</div>');
      api('submit', { answers: Q.ans }).then(function (r) {
        if (r.off && (tries || 0) < 3) { setTimeout(function () { send((tries || 0) + 1); }, 1500); return; }
        if (!r.ok) { setBody('<div class="dcOff">' + E(r.error || 'Xatolik') + '<div class="mgBtns" style="margin-top:14px"><button class="mgBtn" id="dcR">' + (r.off ? 'Qayta yuborish' : 'Orqaga') + '</button></div></div>'); $('dcR').onclick = r.off ? function () { send(0); } : open; return; }
        result(r);
      });
    }
    function result(r) {
      try { MS.sfx(r.correct >= 6 ? 'win' : 'ok'); } catch (e) {}
      var l = r.league;
      var h = '<div class="mgRes"><div style="font-size:42px">' + (r.correct >= 9 ? '🏆' : r.correct >= 6 ? '🎯' : '💪') + '</div><h2>' + r.correct + ' / ' + r.total + '</h2>' +
        '<div class="mgKv"><div><b>' + r.points + '</b><span>ball</span></div><div><b>+' + r.xp + '</b><span>XP</span></div><div><b>' + (r.rank || '–') + '</b><span>bugungi o‘rin' + (r.n ? ' / ' + r.n : '') + '</span></div></div>' +
        (r.streak ? '<div class="dcSub">🔥 Seriya: <b>' + r.streak + ' kun</b>' + (r.froze ? ' (Premium muzlatish ishlatildi ❄️)' : '') + '</div>' : '') +
        (r.up ? '<div class="dcUp">🎉 Yangi daraja: ' + E(l.name) + '!</div><div>' + bdg(l.idx, 'big') + '</div>' : '') +
        '<div class="dcRv"><div class="mgH3">Javoblar tahlili</div>' + r.review.map(function (x, i) {
          var q = Q.qs[i];
          return '<details><summary>' + (x.ok ? '<span class="g">✔</span>' : '<span class="r">✘</span>') + ' ' + (i + 1) + '. ' + E(q.q.slice(0, 70)) + (q.q.length > 70 ? '…' : '') + '</summary><div style="margin-top:6px">To‘g‘ri javob: <b>' + E(q.o[x.a]) + '</b>' + (!x.ok && x.pick >= 0 ? '<br>Sizniki: ' + E(q.o[x.pick] || '') : '') + (x.e ? '<br><span class="dcSub">' + E(x.e) + '</span>' : '') + '</div></details>';
        }).join('') + '</div><div class="mgBtns" style="margin-top:12px"><button class="mgBtn" id="dcH">🏅 Reytingni ko‘rish</button></div></div>';
      setBody(h); $('dcH').onclick = open; refreshCard();
    }
    window.openDaily = open;
    inject(); setInterval(inject, 1500);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) refreshCard(); });
  }
})();
