/* v157 — FAQAT ILOVA/WEB (html.apkmode): (1) admin: PDF/Word fayldan test yaratish, (2) talabgor: zamonaviy test ko'rinishi.
   Telegram Mini App ga tegmaydi (apk.js faqat apkmode da yuklaydi). */
(function () {
  'use strict';
  var U = window.APKU; if (!U || !document.documentElement.classList.contains('apkmode')) return;
  var $ = U.$, esc = U.esc, say = U.say, post = U.post;
  function ls(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
  function lss(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  /* =====================================================================
     1) TALABGOR: zamonaviy test ko'rinishi
     ===================================================================== */
  var FLAGS = {};
  function flagKey() { try { return 'ms_tpflag_' + nationalTest.code; } catch (e) { return 'ms_tpflag_x'; } }
  function loadFlags() { try { FLAGS = JSON.parse(ls(flagKey(), '{}')) || {}; } catch (e) { FLAGS = {}; } }
  function saveFlags() { lss(flagKey(), JSON.stringify(FLAGS)); }
  function isAns(v) { return Array.isArray(v) ? v.some(function (x) { return String(x || '').trim(); }) : !!String(v == null ? '' : v).trim(); }

  function enhance() {
    var t = nationalTest; if (!t || !t.questions || !$('nationalAnswer')) return;
    var q = t.questions[nationalIndex]; if (!q) return;
    var page = $('nationalExam'); if (page) page.classList.add('tpOn');
    loadFlags();
    var ans = $('nationalAnswer'), n = nationalIndex + 1, total = t.questions.length;
    // 1. Variant kartochkalari
    if (q.type === 'Y1' || q.type === 'Y2') {
      var ot = q.option_texts || [];
      ans.classList.add('tpAns');
      ans.querySelectorAll('.nopt').forEach(function (b, i) {
        b.classList.add('tpOpt');
        if (ot[i]) { b.innerHTML = '<i class="tpK">' + esc(b.dataset.value) + '</i><span>' + esc(ot[i]) + '</span>'; }
        else b.classList.add('tpLet');
      });
    }
    // 2. Moslashtirish: izohlar ro'yxati
    if (q.type === 'Y2' && ((q.match_options && q.match_options.length) || q.group_text)) {
      var mo = (q.match_options || []).map(function (m) { return '<div class="tpMo"><b>' + esc(m.k) + '</b><span>' + esc(m.t) + '</span></div>'; }).join('');
      var box = document.createElement('div'); box.className = 'tpMatch';
      box.innerHTML = (q.group_text ? '<p>' + esc(q.group_text) + '</p>' : '') + (mo ? '<div class="tpMos">' + mo + '</div>' : '');
      ans.insertBefore(box, ans.firstChild);
    }
    // 3. Ochiq javob inputlari
    ans.querySelectorAll('input').forEach(function (i) { i.classList.add('tpIn'); });
    // 4. Bo'limlar (chips)
    var secs = t.sections || [];
    var head = $('nationalProgress');
    if (head) {
      var done = 0; for (var k = 1; k <= total; k++) if (isAns(nationalAnswers[String(k)])) done++;
      var cur = null; secs.forEach(function (s) { if (n >= s.from && n <= s.to) cur = s; });
      head.innerHTML = '<div class="tpTop"><b>' + n + ' / ' + total + '</b><span>' + done + ' ta javob berildi</span></div><div class="bar"><i style="width:' + Math.round(n / total * 100) + '%"></i></div>' +
        (secs.length ? '<div class="tpSecs">' + secs.map(function (s) { return '<button type="button" data-f="' + s.from + '" class="' + (s === cur ? 'on' : '') + '">' + esc(s.name) + ' ' + s.from + '–' + s.to + '</button>'; }).join('') + '</div>' : '');
      head.querySelectorAll('.tpSecs button').forEach(function (b) { b.onclick = function () { jump(+b.dataset.f); }; });
    }
    // 5. Belgilash (🚩) tugmasi
    var qn = $('nationalQuestion');
    if (qn && !qn.querySelector('.tpFlag')) {
      var fb = document.createElement('button'); fb.type = 'button'; fb.className = 'tpFlag' + (FLAGS[n] ? ' on' : ''); fb.textContent = FLAGS[n] ? '🚩 Belgilandi' : '🚩 Belgilash';
      fb.onclick = function () { if (FLAGS[n]) delete FLAGS[n]; else FLAGS[n] = 1; saveFlags(); enhance(); };
      qn.insertBefore(fb, qn.firstChild);
    }
    // 6. Savollar xaritasi
    var map = $('tpMap');
    if (!map) { map = document.createElement('div'); map.id = 'tpMap'; var tb = page && page.querySelector('.testOptions'); if (tb) tb.parentNode.insertBefore(map, tb.nextSibling); }
    if (map) {
      var h = '';
      for (var i = 1; i <= total; i++) h += '<button type="button" data-n="' + i + '" class="' + (i === n ? 'c ' : '') + (isAns(nationalAnswers[String(i)]) ? 'd ' : '') + (FLAGS[i] ? 'f' : '') + '">' + i + '</button>';
      map.innerHTML = '<div class="tpMapH">Savollar xaritasi <small>● javob berilgan · 🚩 belgilangan</small></div><div class="tpMapG">' + h + '</div>';
      map.querySelectorAll('button').forEach(function (b) { b.onclick = function () { jump(+b.dataset.n); }; });
    }
  }
  function collectOpen() {   // ochiq javob maydonlaridagi yozuvni saqlab qo'yamiz (xaritaga o'tishdan oldin)
    try {
      var q = nationalTest.questions[nationalIndex], k = String(nationalIndex + 1);
      if (q.type === 'O1' && $('nopen')) nationalAnswers[k] = $('nopen').value;
      else if (q.type === 'O1AB' && $('na')) nationalAnswers[k] = [$('na').value, ($('nb') || {}).value || ''];
    } catch (e) {}
  }
  function jump(n) { collectOpen(); nationalIndex = Math.max(0, Math.min(nationalTest.questions.length - 1, n - 1)); try { natSave(); } catch (e) {} renderNationalQuestion(); try { window.scrollTo(0, 0); } catch (e) {} }

  if (typeof window.renderNationalQuestion === 'function') {
    var orig = window.renderNationalQuestion;
    window.renderNationalQuestion = function () { var r = orig.apply(this, arguments); try { enhance(); } catch (e) { console.warn(e); } return r; };
  }
  // variant bosilganda xarita va hisoblagich yangilansin
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('#nationalAnswer .nopt')) setTimeout(function () { try { enhance(); } catch (x) {} }, 30); });

  /* =====================================================================
     2) ADMIN: PDF / Word fayldan test yaratish
     ===================================================================== */
  var SUBJ = {
    ona_tili: { name: 'Ona tili va adabiyot', lay: [[1, 32, 'Y1'], [33, 35, 'Y2'], [36, 39, 'O1'], [40, 44, 'O1AB'], [45, 45, 'O2']] },
    matematika: { name: 'Matematika', lay: [[1, 32, 'Y1'], [33, 35, 'Y2'], [36, 45, 'O1AB']] },
    tarix: { name: 'O‘zbekiston tarixi', lay: [[1, 32, 'Y1'], [33, 35, 'Y2'], [36, 45, 'O1AB']] }
  };
  function typeOf(sk, n) { var l = SUBJ[sk].lay; for (var i = 0; i < l.length; i++) if (n >= l[i][0] && n <= l[i][1]) return l[i][2]; return 'Y1'; }
  var S = { sk: 'ona_tili', title: '', essay: '', qs: null, draft: null, fname: '', open: {} };

  function ensurePage() {
    if ($('apkTestImp') || !U.mkPage) return;
    U.mkPage('apkTestImp', 'Fayldan test yaratish'); U.pages.apkTestImp = renderImp;
  }
  function renderImp() {
    var b = U.body('apkTestImp'); S.qs = S.qs || null;
    if (!S.qs) {
      b.innerHTML = '<div class="tpCard"><p class="axDesc">Tayyor test faylini (<b>PDF</b> yoki <b>Word .docx</b>) yuklang — savollar, variantlar va matnlar o‘zi ajratiladi. Word faylda to‘g‘ri javob <b>qalin (bold)</b> yozilgan bo‘lsa, u ham o‘zi aniqlanadi.</p>' +
        '<label class="tpL">Fan<select id="tiSk">' + Object.keys(SUBJ).map(function (k) { return '<option value="' + k + '"' + (k === S.sk ? ' selected' : '') + '>' + esc(SUBJ[k].name) + '</option>'; }).join('') + '</select></label>' +
        '<label class="tpL">Test nomi<input id="tiTitle" placeholder="Masalan: Milliy sertifikat testi – 1" value="' + esc(S.title) + '"></label>' +
        '<label class="tpDrop" id="tiDrop"><input type="file" id="tiFile" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden><span id="tiFn">📄 ' + (S.fname ? esc(S.fname) : 'Faylni tanlang (PDF yoki Word)') + '</span></label>' +
        '<button type="button" class="tpBtn" id="tiGo">🔍 Faylni o‘qish</button><div id="tiMsg" class="tpMsg"></div></div>';
      $('tiSk').onchange = function () { S.sk = this.value; };
      $('tiTitle').oninput = function () { S.title = this.value; };
      $('tiFile').onchange = function () { var f = this.files && this.files[0]; if (f) { S.file = f; S.fname = f.name; $('tiFn').textContent = '📄 ' + f.name; if (!S.title) { S.title = f.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' '); $('tiTitle').value = S.title; } } };
      $('tiGo').onclick = doParse; return;
    }
    renderReview();
  }
  function msg(t, bad) { var m = $('tiMsg'); if (m) { m.textContent = t || ''; m.className = 'tpMsg' + (bad ? ' bad' : ''); } }
  function doParse() {
    if (!S.file) { msg('Avval faylni tanlang.', 1); return; }
    if (!S.title.trim()) { msg('Test nomini yozing.', 1); return; }
    if (S.file.size > 6000000) { msg('Fayl juda katta (6 MB gacha).', 1); return; }
    msg('⏳ Fayl o‘qilmoqda…'); $('tiGo').disabled = true;
    var rd = new FileReader();
    rd.onload = function () {
      post('/api/ax/testimport/parse', { name: S.file.name, file: rd.result, subject_key: S.sk }).then(function (r) {
        $('tiGo') && ($('tiGo').disabled = false);
        if (!r || !r.ok) { msg((r && r.error) || 'Faylni o‘qib bo‘lmadi.', 1); return; }
        buildState(r); renderReview();
      }).catch(function () { $('tiGo') && ($('tiGo').disabled = false); msg('Internetga ulanib bo‘lmadi.', 1); });
    };
    rd.onerror = function () { msg('Faylni o‘qib bo‘lmadi.', 1); $('tiGo').disabled = false; };
    rd.readAsDataURL(S.file);
  }
  function buildState(r) {
    S.draft = r; S.qs = {};
    var by = {}; (r.questions || []).forEach(function (q) { by[q.n] = q; });
    for (var n = 1; n <= 45; n++) {
      var t = typeOf(S.sk, n), q = by[n];
      if (q) { q = JSON.parse(JSON.stringify(q)); q.type = t; }
      else q = { n: n, type: t, text: '', options: [], answer: '', flags: ['faylda topilmadi — qo‘lda kiriting'] };
      if (t === 'Y1') { var op = q.options || []; q.options = ['A', 'B', 'C', 'D'].map(function (L) { var f = op.filter(function (o) { return o.k === L; })[0]; return { k: L, t: f ? f.t : '' }; }); }
      if (t === 'O1') q.answers = q.answers || [];
      if (t === 'O1AB') { q.a_answers = q.a_answers || []; q.b_answers = q.b_answers || []; }
      S.qs[n] = q;
    }
    S.open = {};
  }
  function need(q) {
    if (q.type === 'Y1' || q.type === 'Y2') return !q.answer;
    if (q.type === 'O1') return !(q.answers && q.answers.length);
    if (q.type === 'O1AB') return !(q.a_answers && q.a_answers.length && q.b_answers && q.b_answers.length);
    return false;
  }
  function applyKey(txt) {
    var cnt = 0, m, re = /(?:^|[\s,;])(\d{1,2})\s*[-.:)=]?\s*([A-Fa-f])(?![A-Za-z0-9‘’'ʻ])/g;
    while ((m = re.exec(txt))) { var n = +m[1], q = S.qs[n]; if (q && (q.type === 'Y1' || q.type === 'Y2')) { var L = m[2].toUpperCase(); if (q.type === 'Y1' && 'ABCD'.indexOf(L) < 0) continue; q.answer = L; cnt++; } }
    txt.split('\n').forEach(function (ln) {
      var mm = ln.match(/^\s*(\d{2})\s*[-.:)=]\s*(.+)$/); if (!mm) return; var n = +mm[1], q = S.qs[n]; if (!q) return;
      if (q.type === 'O1') { q.answers = mm[2].split('/').map(function (x) { return x.trim(); }).filter(Boolean); cnt++; }
      else if (q.type === 'O1AB') {
        var s = mm[2], a, b, ab = s.match(/a\)\s*(.+?)\s*b\)\s*(.+)$/i);
        if (ab) { a = ab[1]; b = ab[2]; } else { var p = s.split(/\s*[;|]\s*/); a = p[0]; b = p[1] || ''; }
        q.a_answers = (a || '').split('/').map(function (x) { return x.trim(); }).filter(Boolean); q.b_answers = (b || '').split('/').map(function (x) { return x.trim(); }).filter(Boolean); cnt++;
      }
    });
    return cnt;
  }
  function renderReview() {
    var b = U.body('apkTestImp'), d = S.draft || {}, st = d.stats || {};
    var miss = 0, flagged = 0; for (var n = 1; n <= 45; n++) { var q = S.qs[n]; if (q.type !== 'O2' && need(q)) miss++; if (q.flags && q.flags.length) flagged++; }
    var hasEssay = S.qs[45] && S.qs[45].type === 'O2';
    var h = '<div class="tpCard"><div class="tpChips"><span class="tpC g">✓ ' + (st.found || 0) + ' ta savol topildi</span><span class="tpC ' + (miss ? 'w' : 'g') + '">' + (miss ? '⚠ javobi yo‘q: ' + miss + ' ta' : '✓ barcha javoblar bor') + '</span>' + (flagged ? '<span class="tpC w">🔎 tekshirish: ' + flagged + ' ta</span>' : '') + (st.passages ? '<span class="tpC">📖 ' + st.passages + ' ta matn</span>' : '') + '</div>' +
      ((d.warnings || []).map(function (w) { return '<div class="tpMsg bad">' + esc(w) + '</div>'; }).join('')) +
      '<p class="axDesc"><b>' + esc(S.title) + '</b> · ' + esc(SUBJ[S.sk].name) + ' · ' + (d.kind === 'docx' ? 'Word' : 'PDF') + '</p>';
    if (hasEssay) h += '<label class="tpL">45-topshiriq (esse) mavzusi<input id="tiEssay" placeholder="Esse mavzusini yozing (kamida 8 belgi)" value="' + esc(S.essay) + '"></label>';
    h += '<details class="tpKey"' + (miss > 5 ? ' open' : '') + '><summary>🗝 Javoblar kalitini bir yo‘la yopishtirish</summary><p class="axDesc">Test javoblari: <code>1B 2D 3A 4C …</code> (probel yoki vergul bilan). Ochiq javoblar alohida qatordan: <code>36 ravshan/oydin</code>, <code>40 a) haqiqat b) yerda</code>.</p><textarea id="tiKey" rows="5" placeholder="1B 2D 3A 4C 5C…&#10;36 ISH&#10;40 a) haqiqat b) yerda"></textarea><button type="button" class="tpBtn s" id="tiKeyGo">Kalitni qo‘llash</button><div id="tiKeyMsg" class="tpMsg"></div></details></div>';
    h += '<div id="tiRows">' + rowsHtml() + '</div>' +
      '<div class="tpBar"><button type="button" class="tpBtn s" id="tiBack">‹ Boshqa fayl</button><button type="button" class="tpBtn" id="tiMake">✅ Testni yaratish</button></div><div id="tiRes"></div>';
    b.innerHTML = h;
    if ($('tiEssay')) $('tiEssay').oninput = function () { S.essay = this.value; };
    $('tiKeyGo').onclick = function () { var c = applyKey($('tiKey').value); $('tiKeyMsg').textContent = c + ' ta javob qo‘llandi.'; $('tiRows').innerHTML = rowsHtml(); bindRows(); };
    $('tiBack').onclick = function () { S.qs = null; S.draft = null; renderImp(); };
    $('tiMake').onclick = doCreate;
    bindRows();
  }
  function rowsHtml() {
    var h = '';
    for (var n = 1; n <= 45; n++) {
      var q = S.qs[n], bad = q.type !== 'O2' && need(q), fl = q.flags && q.flags.length;
      var ex = (q.text || '').replace(/\s+/g, ' ').slice(0, 90) || (q.type === 'O2' ? 'Esse (alohida tekshiriladi)' : '—');
      h += '<div class="tpR' + (bad ? ' bad' : fl ? ' fl' : '') + '" data-n="' + n + '"><div class="tpRh"><b class="tpN">' + n + '</b><span class="tpEx">' + esc(ex) + '</span><button type="button" class="tpEd" data-ed="' + n + '">✏️</button></div>';
      if (fl) h += '<div class="tpFl">' + q.flags.map(esc).join(' · ') + '</div>';
      if (q.type === 'Y1' || q.type === 'Y2') {
        var L = q.type === 'Y1' ? ['A', 'B', 'C', 'D'] : ['A', 'B', 'C', 'D', 'E', 'F'];
        h += '<div class="tpKeys">' + L.map(function (x) { return '<button type="button" data-k="' + x + '" class="' + (q.answer === x ? 'on' : '') + '">' + x + '</button>'; }).join('') + '</div>';
      } else if (q.type === 'O1') h += '<input class="tpIn" data-o="a" placeholder="To‘g‘ri javob (bir nechta bo‘lsa «/» bilan)" value="' + esc((q.answers || []).join(' / ')) + '">';
      else if (q.type === 'O1AB') h += '<input class="tpIn" data-o="a" placeholder="a) javob" value="' + esc((q.a_answers || []).join(' / ')) + '"><input class="tpIn" data-o="b" placeholder="b) javob" value="' + esc((q.b_answers || []).join(' / ')) + '">';
      if (S.open[n]) {
        h += '<div class="tpEdit"><label>Savol matni<textarea data-t="1" rows="4">' + esc(q.text || '') + '</textarea></label>';
        if (q.type === 'Y1') h += q.options.map(function (o, i) { return '<label>' + o.k + ') variant<input data-opt="' + i + '" value="' + esc(o.t) + '"></label>'; }).join('');
        h += '</div>';
      }
      h += '</div>';
    }
    return h;
  }
  function bindRows() {
    var rows = $('tiRows'); if (!rows) return;
    rows.onclick = function (e) {
      var r = e.target.closest('.tpR'); if (!r) return; var n = +r.dataset.n, q = S.qs[n];
      var k = e.target.closest('[data-k]'); if (k) { q.answer = k.dataset.k; r.querySelectorAll('.tpKeys button').forEach(function (x) { x.classList.toggle('on', x === k); }); r.classList.remove('bad'); return; }
      var ed = e.target.closest('[data-ed]'); if (ed) { S.open[n] = !S.open[n]; rows.innerHTML = rowsHtml(); }
    };
    rows.oninput = function (e) {
      var r = e.target.closest('.tpR'); if (!r) return; var n = +r.dataset.n, q = S.qs[n], el = e.target;
      if (el.dataset.o) { var arr = el.value.split('/').map(function (x) { return x.trim(); }).filter(Boolean); if (q.type === 'O1') q.answers = arr; else if (el.dataset.o === 'a') q.a_answers = arr; else q.b_answers = arr; }
      else if (el.dataset.t) q.text = el.value;
      else if (el.dataset.opt != null) q.options[+el.dataset.opt].t = el.value;
    };
  }
  function doCreate() {
    var miss = []; for (var n = 1; n <= 45; n++) { var q = S.qs[n]; if (q.type !== 'O2' && need(q)) miss.push(n); }
    var hasEssay = S.qs[45] && S.qs[45].type === 'O2';
    if (miss.length) { say('Javobi yo‘q savollar: ' + miss.slice(0, 12).join(', ') + (miss.length > 12 ? '…' : '')); var r = document.querySelector('.tpR[data-n="' + miss[0] + '"]'); if (r && r.scrollIntoView) r.scrollIntoView({ block: 'center' }); return; }
    if (hasEssay && (S.essay || '').trim().length < 8) { say('Esse mavzusini yozing (kamida 8 belgi).'); if ($('tiEssay')) $('tiEssay').focus(); return; }
    var pass = (S.draft && S.draft.passages) || [], first = {}, out = [];
    for (var i = 1; i <= 45; i++) {
      var s = S.qs[i], o = { type: s.type, points: 1 };
      if ((s.text || '').trim()) o.text = s.text.trim();
      if (s.type === 'Y1') {
        o.options = ['A', 'B', 'C', 'D']; o.answer = s.answer;
        if (s.options.some(function (x) { return (x.t || '').trim(); })) o.option_texts = s.options.map(function (x) { return (x.t || '').trim(); });
        if (s.passage_ref != null && pass[s.passage_ref]) { if (first[s.passage_ref] == null) { first[s.passage_ref] = i; o.passage = pass[s.passage_ref]; } else o.passage_from = first[s.passage_ref]; }
      } else if (s.type === 'Y2') {
        o.options = ['A', 'B', 'C', 'D', 'E', 'F']; o.answer = s.answer;
        if (s.match_options && s.match_options.length) o.match_options = s.match_options;
        if (s.group_text) o.group_text = s.group_text;
      } else if (s.type === 'O1') o.answers = s.answers;
      else if (s.type === 'O1AB') { o.a_answers = s.a_answers; o.b_answers = s.b_answers; }
      else o.essay_from_bot = true;
      out.push(o);
    }
    var btn = $('tiMake'); btn.disabled = true; btn.textContent = '⏳ Saqlanmoqda…';
    post('/api/national/create', { title: S.title.trim(), questions: out, essay_topic: hasEssay ? S.essay.trim() : '', subject: SUBJ[S.sk].name, subject_key: S.sk, duration_min: 0, include_essay: true, deadline_hours: 0 }).then(function (r) {
      btn.disabled = false; btn.textContent = '✅ Testni yaratish';
      if (!r || !r.ok) { say((r && r.error) || 'Test yaratilmadi.'); return; }
      $('tiRes').innerHTML = '<div class="tpDone"><h3>✅ Test yaratildi!</h3><div class="tpCode">' + esc(r.code) + '</div><p>Talabgorlar testni shu kod bilan «Diagnostik test» bo‘limidan topadi.</p><button type="button" class="tpBtn s" id="tiCopy">📋 Kodni nusxalash</button></div>';
      $('tiCopy').onclick = function () { try { navigator.clipboard.writeText(r.code); say('Kod nusxalandi.'); } catch (e) { say(r.code); } };
      S.qs = null; S.draft = null; S.file = null; S.fname = ''; S.title = ''; S.essay = '';
      try { $('tiRes').scrollIntoView({ block: 'center' }); } catch (e) {}
    }).catch(function () { btn.disabled = false; btn.textContent = '✅ Testni yaratish'; say('Internetga ulanib bo‘lmadi.'); });
  }

  ensurePage();
  // admin panelga kirish tugmasi
  function addEntry() {
    var b = U.body && $('apkAdmin') && U.body('apkAdmin'); if (!b || b.querySelector('[data-go="apkTestImp"]')) return;
    var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'axBig'; btn.setAttribute('data-go', 'apkTestImp');
    btn.innerHTML = '📥 Fayldan test yaratish<small>PDF yoki Word — savollar va javoblar o‘zi o‘qiladi</small>';
    b.insertBefore(btn, b.firstChild);
  }
  var _ap = U.pages.apkAdmin; if (_ap) U.pages.apkAdmin = function () { var r = _ap.apply(this, arguments); try { addEntry(); } catch (e) {} return r; };
})();
