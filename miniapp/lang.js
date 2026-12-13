/* v155 — Alifbo tanlash: Lotin / Kirill / Yangi alifbo. Ilova matnlari tanlangan alifboga sahifani yangilamasdan o'tadi.
   Faqat ilova (APK/veb) rejimida ishlaydi. Asl (lotin) matn saqlanadi — istalgan paytda qaytish mumkin. */
(function () {
  'use strict';
  if (!document.documentElement.classList.contains('apkmode')) return;
  var KEY = 'ms_script', mode = 'lat';
  try { mode = localStorage.getItem(KEY) || 'lat'; } catch (e) {}
  if (['lat', 'cyr', 'new'].indexOf(mode) < 0) mode = 'lat';

  /* ---------- Lotin → Kirill ---------- */
  var KEEP = /^(PDF|AI|APK|PWA|ID|OK|YouTube|Telegram|Android|iPhone|iOS|Google|Chrome|Safari|WhatsApp|Instagram|Mini|App|Mock|URL|http|https|www)$/i;
  var VOW = 'aeiouAEIOUоОеЕ';
  function cyr(s) { return s.split(PROT).map(function (p, i) { return i % 2 ? p : cyr0(p); }).join(''); }
  function cyr0(s) {
    return s.replace(/[A-Za-z‘’ʻʼ'`´][A-Za-z‘’ʻʼ'`´]*/g, function (w) {
      if (KEEP.test(w)) return w;
      var o = '', i = 0, n = w.length;
      function isUp(c) { return c === c.toUpperCase() && c !== c.toLowerCase(); }
      function nextUp(j) { var c = w.charAt(j); return !!c && isUp(c); }
      function put(l, u, up, all) { o += up ? (all ? u : u.charAt(0).toUpperCase() + u.slice(1)) : l; }
      while (i < n) {
        var c = w.charAt(i), lc = c.toLowerCase(), nx = w.charAt(i + 1), ln = nx.toLowerCase(), up = isUp(c), apos = /[‘ʻ'`´]/.test(nx);
        var allUp = up && (isUp(nx) || (n > 2 && nextUp(i + 2)));
        var prev = o ? o.charAt(o.length - 1) : '';
        if ((lc === 'o' || lc === 'g') && /[‘ʻ'`´]/.test(nx)) { put(lc === 'o' ? 'ў' : 'ғ', lc === 'o' ? 'Ў' : 'Ғ', up); i += 2; continue; }
        if (lc === 's' && ln === 'h') { put('ш', 'Ш', up, allUp); i += 2; continue; }
        if (lc === 'c' && ln === 'h') { put('ч', 'Ч', up, allUp); i += 2; continue; }
        if (lc === 'y' && ln === 'o' && !/[‘ʻ'`´]/.test(w.charAt(i + 2))) { put('ё', 'Ё', up, allUp); i += 2; continue; }
        if (lc === 'y' && ln === 'u') { put('ю', 'Ю', up, allUp); i += 2; continue; }
        if (lc === 'y' && ln === 'a') { put('я', 'Я', up, allUp); i += 2; continue; }
        if (lc === 'y' && ln === 'e') { put('е', 'Е', up, allUp); i += 2; continue; }
        if (/[’ʼ'`´‘]/.test(c)) { if (o) o += (isUp(prev) && prev !== 'ъ' ? 'Ъ' : 'ъ'); i++; continue; }
        var M = { a: 'а', b: 'б', d: 'д', f: 'ф', g: 'г', h: 'ҳ', i: 'и', j: 'ж', k: 'к', l: 'л', m: 'м', n: 'н', o: 'о', p: 'п', q: 'қ', r: 'р', s: 'с', t: 'т', u: 'у', v: 'в', x: 'х', y: 'й', z: 'з', c: 'ц' };
        if (lc === 'e') { var ini = !o || /[аеёиоуўэюяЕАЁИОУЎЭЮЯ]/.test(prev); put(ini ? 'э' : 'е', ini ? 'Э' : 'Е', up); i++; continue; }
        if (M[lc]) { var cy = M[lc]; o += up ? cy.toUpperCase() : cy; i++; continue; }
        o += c; i++;
      }
      return o;
    });
  }
  /* ---------- Lotin → Yangi alifbo (G‘→Ğ, O‘→Ö, Sh→Ş, Ch→Ç) ---------- */
  var PROT = /(https?:\/\/\S+|www\.\S+|\S+@\S+\.\S+|[@#][A-Za-z0-9_]+)/g;
  function nw(t) {
    return t.split(PROT).map(function (p, i) {
      if (i % 2) return p;
      return p.replace(/([GgOo])[‘ʻʼ'`´’′]/g, function (m, c) { return { G: 'Ğ', g: 'ğ', O: 'Ö', o: 'ö' }[c]; })
        .replace(/([Ss])([Hh])/g, function (m, a) { return a === 'S' ? 'Ş' : 'ş'; }).replace(/([Cc])([Hh])/g, function (m, a) { return a === 'C' ? 'Ç' : 'ç'; });
    }).join('');
  }
  function conv(s) { if (mode === 'cyr') return cyr(s); if (mode === 'new') return nw(s); return s; }

  /* ---------- DOM ---------- */
  var SKIP = /^(SCRIPT|STYLE|TEXTAREA|INPUT|CODE|PRE|NOSCRIPT|SVG|CANVAS|IFRAME)$/;
  var orig = new WeakMap(), last = new WeakMap(), aorig = {}, busy = false, pending = false, aid = 0;
  function skipEl(el) { for (var e = el; e && e.nodeType === 1; e = e.parentElement) { if (SKIP.test(e.tagName.toUpperCase()) || e.hasAttribute('data-notr') || e.isContentEditable) return true; } return false; }
  function doText(n) {
    var p = n.parentElement; if (!p || skipEl(p)) return;
    var cur = n.data;
    if (last.has(n) && last.get(n) === cur) { var o0 = orig.get(n); var nv0 = conv(o0); if (nv0 !== cur) { n.data = nv0; last.set(n, nv0); } return; }
    orig.set(n, cur); var nv = conv(cur); last.set(n, nv); if (nv !== cur) n.data = nv;
  }
  var ATTR = ['placeholder', 'title', 'aria-label'];
  function doAttrs(el) {
    if (skipEl(el)) return;
    ATTR.forEach(function (a) {
      if (!el.hasAttribute(a)) return; var cur = el.getAttribute(a), k = el.__ak || (el.__ak = {}); var rec = k[a];
      if (rec && rec.c === cur) { var nv0 = conv(rec.o); if (nv0 !== cur) { el.setAttribute(a, nv0); rec.c = nv0; } return; }
      var nv = conv(cur); k[a] = { o: cur, c: nv }; if (nv !== cur) el.setAttribute(a, nv);
    });
  }
  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1 || skipEl(root)) return;
    doAttrs(root);
    var w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, { acceptNode: function (n) { return n.nodeType === 1 && skipEl(n) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; } });
    var n; while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doAttrs(n); }
  }
  var queue = new Set();
  function flush() {
    pending = false; busy = true;
    try { queue.forEach(function (n) { if (n.isConnected || n.nodeType === 3) walk(n); }); queue.clear(); setTitle(); } finally { busy = false; }
  }
  var origTitle = null;
  function setTitle() { if (origTitle === null) origTitle = document.title; var t = conv(origTitle); if (document.title !== t) document.title = t; }
  var mo = new MutationObserver(function (ms) {
    if (busy || mode === 'lat' && !hasConv) return;
    ms.forEach(function (m) {
      if (m.type === 'childList') m.addedNodes.forEach(function (n) { queue.add(n); });
      else if (m.type === 'characterData') queue.add(m.target);
      else if (m.type === 'attributes') queue.add(m.target);
    });
    if (!pending) { pending = true; requestAnimationFrame(flush); }
  });
  var hasConv = mode !== 'lat';
  mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTR });

  function apply(m) {
    mode = m; hasConv = hasConv || m !== 'lat';
    try { localStorage.setItem(KEY, m); } catch (e) {}
    document.documentElement.setAttribute('data-script', m);
    busy = true; try { walk(document.body); setTitle(); } finally { busy = false; }
    var bar = document.getElementById('apkLang'); if (bar) Array.prototype.forEach.call(bar.querySelectorAll('button'), function (b) { b.classList.toggle('on', b.getAttribute('data-l') === m); });
    try { document.documentElement.lang = m === 'cyr' ? 'uz-Cyrl' : 'uz'; } catch (e) {}
  }
  function bar() {
    if (document.getElementById('apkLang')) return;
    var host = document.querySelector('.app'); if (!host) { setTimeout(bar, 400); return; }
    var d = document.createElement('div'); d.id = 'apkLang'; d.setAttribute('data-notr', '1');
    d.innerHTML = '<span>Alifbo</span><div><button type="button" data-l="lat">Lotin</button><button type="button" data-l="cyr">Кирилл</button><button type="button" data-l="new">Yangi alifbo</button></div>';
    host.insertBefore(d, host.firstChild);
    d.onclick = function (e) { var b = e.target.closest('button'); if (b) apply(b.getAttribute('data-l')); };
    apply(mode);
  }
  window.APKLANG = { apply: apply, cyr: cyr, nw: nw, get mode() { return mode; } };
  bar();
})();
