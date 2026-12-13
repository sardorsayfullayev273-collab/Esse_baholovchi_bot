/* v153 — veb-ilova (PWA): xizmat ishchisi, o'rnatish taklifi (Android/Chrome/PC/iPhone), keng ekran. Faqat veb rejimda (html.webapp) ishlaydi. */
(function () {
  'use strict';
  if (!document.documentElement.classList.contains('webapp')) return;
  var U = window.APKU || {}, esc = U.esc || function (s) { return String(s); };
  var KD = 'ms_inst_hide';
  function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  var standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  var ua = navigator.userAgent || '', ios = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var safari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  if (standalone) document.documentElement.classList.add('pwa');
  if ('serviceWorker' in navigator) { try { navigator.serviceWorker.register('sw.js').catch(function () {}); } catch (e) {} }
  var dp = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); dp = e; draw(); });
  window.addEventListener('appinstalled', function () { dp = null; lsSet(KD, String(Date.now() + 3650 * 864e5)); draw(); });
  function hidden() { return +(ls(KD) || 0) > Date.now(); }
  function draw() {
    var home = document.getElementById('home'), el = document.getElementById('webInstall');
    if (standalone || hidden() || !home) { if (el) el.remove(); return; }
    var html;
    if (dp) html = '<b>Ilovani o‘rnating</b><span>Telefon yoki kompyuteringizga o‘rnating — alohida ilova kabi tez ochiladi.</span><button type="button" data-a="i">O‘rnatish</button>';
    else if (ios) html = '<b>iPhone’ga o‘rnating</b><span>' + (safari ? 'Safari pastidagi <u>Ulashish</u> tugmasini bosing, so‘ng <u>«Bosh ekranga qo‘shish»</u>ni tanlang.' : 'Bu sahifani <u>Safari</u> brauzerida oching, keyin <u>Ulashish → Bosh ekranga qo‘shish</u> ni tanlang.') + '</span>';
    else return;
    if (!el) { el = document.createElement('section'); el.id = 'webInstall'; var g = home.querySelector('.grid'); if (g) g.parentNode.insertBefore(el, g); else home.insertBefore(el, home.firstChild); }
    el.innerHTML = html + '<button type="button" class="x" data-a="x" aria-label="Yopish">×</button>';
    el.onclick = function (e) {
      var a = e.target.closest('button'); if (!a) return; var k = a.getAttribute('data-a');
      if (k === 'x') { lsSet(KD, String(Date.now() + 14 * 864e5)); el.remove(); }
      if (k === 'i' && dp) { dp.prompt(); dp.userChoice && dp.userChoice.then(function () { dp = null; draw(); }); }
    };
  }
  if (U.homeHooks) U.homeHooks.push(function () { try { draw(); } catch (e) {} });
  setTimeout(draw, 1500);
})();
